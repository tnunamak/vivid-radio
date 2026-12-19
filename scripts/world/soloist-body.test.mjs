import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createHash} from "node:crypto"
import vm from "node:vm"
import test from "node:test"
import * as THREE from "three"

const world={}; world.window=world
const ctx=vm.createContext(world)
for(const f of ["swimmers","shoal","jellyfish","world-clock"])
  vm.runInContext(readFileSync(new URL("../../public/"+f+".js",import.meta.url),"utf8"),ctx)
const dt=1/60, origin={x:0,y:0,z:0}, velocity={x:0,y:0,z:0}
const stroke={source:"cycle",lock:1,count:1,land:.28,pull:18,tempo:120,spread:"unison",cycles:[{id:"bar",phase:.2,period:2,taps:4}]}
function school(){
  const sim=world.createSwimmers(2,0)
  sim.spawn(0,{x:0,y:0,z:-3},1.5)
  sim.spawn(1,{x:8,y:0,z:-3},.7)
  return sim
}
function tick(sim,i,drives={},reset=false){
  sim.step(origin,velocity,i*dt,dt,{drives,recording:"stroke-tape",reset},world.jellyStroke)
}
const peak=(sim)=>world.jellyStroke(sim.body(0).phase-.45)
function event(i,land,count=1){
  return {source:"lead.event",part:"voice",count,fresh:i===land,since:i>=land?(i-land)*1000*dt:Infinity,until:i<land?(land-i)*1000*dt:Infinity}
}
function frames(sim,drives){
  const digest=createHash("sha256"), dim=Array.from({length:360},(_,i)=>i)
  for(const i of dim){
    const input={stroke:{...stroke,cycles:[{...stroke.cycles[0],phase:(i%120)/120}]},...drives}
    tick(sim,i,input,i===0||i===180)
    digest.update(JSON.stringify(sim.snapshot())+"\n")
  }
  return digest.digest("hex")
}

test("rest controls preserve the pinned school and lead tape",()=>{
  const absent=frames(school(),{})
  assert.equal(absent,"247ccb90c2ad379427cbeccbf11941bb40270bd4b995465e595e7cb4882fd46a")
  assert.equal(frames(school(),{"soloist.arrive":{source:null},"soloist.swell":{source:null,value:0},
    "company.presence":{source:null,value:1},"place.turn":{source:null}}),absent)
})

test("the bell peaks at the selected musical event and the school remains on its own stroke",()=>{
  const sim=school(), control=school()
  let strongest=-1, heard=-1
  for(let i=0;i<83;i++){
    tick(sim,i,{stroke,"soloist.arrive":event(i,50)})
    tick(control,i,{stroke})
    if(peak(sim)>strongest){strongest=peak(sim);heard=i}
    assert.equal(sim.body(1).phase,control.body(1).phase)
  }
  assert.ok(Math.abs(heard-50)<=1)
  assert.ok(strongest>.99)
  assert.notEqual(sim.body(0).phase,control.body(0).phase)
})

test("a crowded event is skipped and losing a source does not cut a stroke",()=>{
  const sim=school(), values=[]
  for(let i=0;i<140;i++){
    const d=i<=50?event(i,50):i<=60?event(i,56,2):null
    tick(sim,i,{stroke,...(d?{"soloist.arrive":d}:{})})
    values.push([peak(sim),sim.body(0).phase])
  }
  assert.ok(values[50][0]>.99)
  assert.ok(values[56][0]<values[53][0])
  assert.ok(values[70][0]<values[62][0])
  const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
  assert.ok(Math.abs(angle(values[86][1]-values[85][1]))<.08)
})

test("quiet presence respects the depth and free-rate floors",()=>{
  const quiet={"company.presence":{source:"presence",value:0}}
  assert.equal(world.swimDepth({drives:quiet}),.55)
  assert.equal(world.swimDepth({drives:{"company.presence":{source:"presence",value:1}}}),1)
  const a=school(),b=school()
  for(let i=0;i<60;i++){tick(a,i,quiet);tick(b,i)}
  for(const id of [0,1]){
    const original=b.body(id).phase-b.body(id).seed
    assert.ok(Math.abs((a.body(id).phase-a.body(id).seed)/original-.75)<1e-12)
  }
})

test("a stroke locked to the beat keeps the beat in a quiet passage",()=>{
  const quiet={"company.presence":{source:"presence",value:0}}
  const a=school(),b=school()
  for(let i=0;i<240;i++){
    const beat={...stroke,cycles:[{...stroke.cycles[0],phase:(i%120)/120}]}
    tick(a,i,{stroke:beat,...quiet});tick(b,i,{stroke:beat})
    assert.equal(a.body(1).phase,b.body(1).phase)
  }
})

test("the soloist swims forward to its waiting pose instead of jumping to it",()=>{
  const sim=school()
  for(let i=0;i<45;i++)tick(sim,i,{})
  const free=dt*(1.95+.41/(.3+1.5))
  // The part to follow appears while a stroke is under way; its next event is far off.
  const far={source:"lead.event",part:"voice",count:0,fresh:false,since:Infinity,until:9000}
  let waited=0
  for(let i=45;i<400;i++){
    const before=sim.body(0).phase
    tick(sim,i,{"soloist.arrive":far})
    const moved=sim.body(0).phase-before
    assert.ok(moved>=0&&moved<=free+1e-12,"frame "+i+" moved "+moved)
    if(moved===0)waited++
  }
  assert.ok(waited>100)
})

test("section entry answers once per section, not from a reset sample",()=>{
  const a=school()
  const turn=n=>({"place.turn":{source:"place",fresh:true,count:n,strength:.9}})
  tick(a,0,turn(1),true)
  assert.ok(a.body(0).age>0)
  tick(a,1,turn(1))
  assert.ok(a.body(0).age>0)
  tick(a,2,turn(2))
  assert.equal(a.body(0).age,0)
  tick(a,3,turn(2))
  assert.ok(a.body(0).age>0)
  tick(a,4,turn(3))
  assert.equal(a.body(0).age,0)
})

test("a phrase gently opens and lifts the real rig, and held position wins",()=>{
  const real=world.createJellyfish(THREE,new THREE.Scene(),new THREE.Vector3(1,1,0),world.createTrail)
  const lead=real(1.5,0xffaaaa,0xffffff,7,false)
  const shoal=world.createShoal(THREE,[{j:lead}],world.createSwimmers,lead)
  let last=0
  for(const [i,swell] of [0,.25,.5,.75,1].entries()){
    const music={drives:{"soloist.swell":{source:"lead.swell",value:swell}}}
    shoal.update(origin,velocity,lead,i*dt,dt,music,world.jellyStroke,null,false,null,false)
    assert.ok(Math.abs(lead.group.position.y-shoal.state(lead).y-.15*swell)<1e-12)
    lead.animate(i*dt,dt,shoal.state(lead),music,{pressure:0,ripple:0,soloOpening:swell})
    assert.ok(lead.bell.scale.x>=last && lead.bell.scale.x<=1.1)
    last=lead.bell.scale.x
  }
  assert.equal(last,1.1)
  shoal.update(origin,velocity,lead,6*dt,dt,{drives:{"soloist.swell":{source:"lead.swell",value:1}}},world.jellyStroke,null,false,null,true)
  assert.equal(lead.group.position.y,shoal.state(lead).y)
})

test("the same fixed simulation steps give the same phase across display refresh rates",()=>{
  const run=hz=>{
    const sim=school(), clock=world.createWorldClock(), out=[]
    let i=0
    clock.advance(0)
    for(let display=1;display<=hz*2;display++){
      const frame=clock.advance(display*1000/hz)
      assert.equal(frame.dropped,0)
      for(let step=0;step<frame.steps;step++){
        tick(sim,i,{stroke,"soloist.arrive":event(i,42)})
        out.push(sim.body(0).phase)
        i++
      }
    }
    assert.equal(out.length,120)
    return out
  }
  assert.deepEqual(run(15),run(60))
  assert.deepEqual(run(30),run(60))
})
