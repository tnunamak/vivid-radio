import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {Vector3,Quaternion,Euler,MathUtils} from "three"

const create=runInNewContext(readFileSync("public/pilot.js","utf8")+";createPilot")
const math={Vector3,Quaternion,Euler,MathUtils}
const tape=JSON.parse(readFileSync("scripts/world/crossing.json","utf8"))
const clone=value=>JSON.parse(JSON.stringify(value))

test("the next impact and handoff survive a checkpoint across sectors",()=>{
  const f=create(math)
  f.origin.fromArray(tape.origin)
  const controls={axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1}
  const dt=1/tape.hz
  let replay, time=0, first=-1, later=0
  for(let i=0;i<tape.ticks;i++){
    if([0,20,22,332,505,624].includes(i)){
      replay=create(math)
      replay.restore(clone(f.snapshot()))
    }
    const input=tape.commands.find(c=>c.tick===i)
    if(input?.axis)controls.axis.fromArray(input.axis)
    if(input?.sprint!==undefined)controls.sprint=input.sprint
    time+=dt
    for(const sim of [f,replay]){
      if(input && "mount" in input){
        const site=sim.sites[input.mount==="whale"?4:2]
        if(input.mount)assert.ok(site.active)
        sim.ride(input.mount,site.position)
      }
      sim.step(time,dt,0,controls,false)
    }
    assert.deepEqual(replay.snapshot(),f.snapshot(),"tick "+i)
    if(f.collision!==-1){
      if(first===-1)first=i
      if(i>624)later++
    }
    if(i===21){
      assert.equal(f.collision,0)
      assert.equal(f.impact,1)
      assert.equal(f.origin.z,-22)
    }
    if(i===332)assert.equal(f.snapshot().rider,"moth")
    if(i===505)assert.equal(f.snapshot().rider,"whale")
  }
  assert.equal(first,21)
  assert.ok(later>0)
  // Recorded from the integrated renderer before separating pilot motion.
  assert.ok(f.origin.distanceTo(new Vector3(-3.508699,7.129980,-449.897398))<.00001)
})

test("restoring a guided approach preserves steering through the open city",()=>{
  const f=create(math), replay=create(math)
  const controls={axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1}
  f.origin.set(6,3,-48)
  f.step(1,1/60,.4,controls,false)
  replay.restore(clone(f.snapshot()))
  for(let i=1;i<=410;i++){
    for(const sim of [f,replay])sim.step(1+i/60,1/60,.4,controls,false)
    assert.deepEqual(f.snapshot(),replay.snapshot())
  }
  assert.ok(f.origin.z<-67)
})

test("bad checkpoints are rejected before any flight state changes",()=>{
  const f=create(math)
  f.brake()
  const state=f.snapshot()
  for(const invalid of [{version:0},{velocity:{x:1}},{rider:"sun"},{impact:NaN},
    {hovering:true,free:false},{distance:-1},{collision:2},{approach:null}]){
    assert.throws(()=>f.restore({...state,...invalid}),/Invalid flight/)
    assert.deepEqual(f.snapshot(),state)
  }
})

test("school and pilot resume together inside a jellyfish transfer and a whale pickup",()=>{
  const makeSchool=runInNewContext(readFileSync("public/swimmers.js","utf8")+";createSwimmers")
  const stroke=runInNewContext(readFileSync("public/jellyfish.js","utf8")+";jellyStroke")
  const make=()=>({flight:create(math),school:makeSchool(3)})
  const original=make(), dt=1/60
  const controls={axis:new Vector3(0,0,-1),aim:new Quaternion(),sprint:true,thrust:1,radius:1}
  original.flight.origin.set(3.6,10.4,-9)
  original.school.step(original.flight.origin,original.flight.velocity,0,0,{},stroke)
  for(let i=0;i<3;i++)original.school.spawn(i,new Vector3(.3*i,0,0),1)
  let replay, contact=false, answered=false
  for(let i=0;i<200;i++){
    if(i===12 || i===93 || i===149){
      replay=make()
      replay.flight.restore(clone(original.flight.snapshot()))
      replay.school.restore(clone(original.school.snapshot()))
    }
    const selected=i<8?0:i<90?1:i<145?-1:2
    const music={drives:{'swimmers.cruise':{value:.32},'swimmers.relay':{fresh:i===9,strength:1}}}
    for(const {flight,school} of replay?[original,replay]:[original]){
      if(i===90){
        const whale=flight.sites[4]
        assert.ok(whale.active)
        flight.ride("whale",whale.position)
      }
      if(i===145)flight.ride(null,new Vector3())
      school.prepare(selected,flight.origin,dt)
      controls.thrust=.76+.68*stroke(selected<0?0:school.body(selected).phase)
      flight.step(i*dt,dt,.32,controls,false)
      school.step(flight.origin,flight.velocity,i*dt,dt,music,stroke)
    }
    if(!replay)continue
    assert.deepEqual(replay.flight.snapshot(),original.flight.snapshot())
    assert.deepEqual(replay.school.snapshot(),original.school.snapshot())
    contact ||= original.flight.collision===0
    answered ||= original.school.body(2).glow>.1
  }
  assert.ok(contact && answered)
})

// The calmest and the fiercest song once travelled within a tenth of each other's speed, so the journey said nothing
// of the song's character.
test("a driving song flies and a gentle one drifts, and a song of unknown character travels as it did",()=>{
  const source=readFileSync("public/pilot.js","utf8")
  const cruise=(character,low,make=create)=>{
    const f=make(math), controls={axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1}
    for(let i=0;i<20*60;i++)f.step(i/60,1/60,0,controls,false,{known:true,value:low},undefined,character)
    return f.velocity.length()
  }
  const song=value=>({known:true,value})
  // The way curves, so a settled speed sits a hair under its aim.
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.005*b,a+" "+b)
  // Unknown character, or none given: the old speeds exactly.
  for(const low of [0,.4,1]){
    near(cruise(undefined,low),2.77+1.91*low)
    near(cruise({known:false,value:.9},low),2.77+1.91*low)
    near(cruise({known:true,value:NaN},low),2.77+1.91*low)
  }
  // The middle song at its fullest travels as fast as every song did.
  near(cruise(song(.5),1),2.77+1.91)
  // From the gentlest to the most driving song the journey more than doubles its speed, and each step along the way is faster.
  assert.ok(cruise(song(1),1)>2*cruise(song(0),1))
  for(const low of [0,.5,1])for(let k=0;k<10;k++)assert.ok(cruise(song((k+1)/10),low)>cruise(song(k/10),low))
  assert.ok(cruise(song(0),1)>2.5&&cruise(song(1),1)<7)
  // When the song empties the journey slows to a glide, more than it once did, and never stops.
  for(const value of [0,.5,1]){
    const still=cruise(song(value),0), full=cruise(song(value),1)
    assert.ok(still<.4*full&&still>.9,still+" "+full)
  }
  assert.ok(2.77/(2.77+1.91)>.4)
  // A value out of range is held at the end of the range.
  near(cruise(song(7),1),cruise(song(1),1))
  near(cruise(song(-7),1),cruise(song(0),1))
  // Broken example: the stride the wrong way round makes the gentle song the fast one.
  const backwards=runInNewContext(source.replace("gentle:.62, driving:1.38","gentle:1.38, driving:.62")+";createPilot")
  assert.ok(cruise(song(1),1,backwards)<cruise(song(0),1,backwards))
  // The journey is given the song's character.
  assert.ok(readFileSync("public/voyage.js","utf8").includes('music.drives?.pace,music.drives?.["lead.height"],music.drives?.["company.drive"]);'))
})
