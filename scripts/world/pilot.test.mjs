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
