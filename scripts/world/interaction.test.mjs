import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {Vector3,Quaternion,Euler,MathUtils} from "three"

const load=(file,name)=>runInNewContext(readFileSync("public/"+file,"utf8")+";"+name)
const createPilot=load("pilot.js","createPilot"), createSwimmers=load("swimmers.js","createSwimmers")
const stroke=load("jellyfish.js","jellyStroke"), math={Vector3,Quaternion,Euler,MathUtils}
const dt=1/60

// Selected swimmer 0 -> 1 -> none -> 2 while the pilot steers, bumps the city and rides; slot 3 sits out of range.
function run({absent=false,gesture=true}={}){
  const flight=createPilot(math), school=createSwimmers(4)
  const controls={axis:new Vector3(0,0,-1),aim:new Quaternion(),sprint:true,thrust:1,radius:1}
  flight.origin.set(3.6,10.4,-9)
  for(let i=0;i<4;i++)school.spawn(i,new Vector3(i<3?.3*i:30,0,0),1)
  if(absent)school.retire(1)
  const trace=[]
  for(let i=0;i<200;i++){
    const selected=i<8?0:i<90?(absent?2:1):i<145?-1:2
    if(gesture&&i===125)controls.axis.set(.7,0,-.7).normalize() // steering turn
    if(i===90){const whale=flight.sites[4];assert.ok(whale.active);flight.ride("whale",whale.position)}
    if(i===145)flight.ride(null,new Vector3())
    school.prepare(selected,flight.origin,dt)
    controls.thrust=.76+.68*stroke(selected<0?0:school.body(selected).phase)
    flight.step(i*dt,dt,.32,controls,false)
    school.step(flight.origin,flight.velocity,i*dt,dt,{drives:{'swimmers.cruise':{value:.32},'swimmers.relay':{fresh:i===9,strength:1}}},stroke)
    const f=flight.snapshot()
    trace.push({tick:i,selected,impact:f.impact,collision:f.collision,v:f.velocity,o:f.origin,
      glow:[0,1,2,3].map(k=>school.body(k).glow),vx:[0,1,2,3].map(k=>school.body(k).vx)})
  }
  return trace
}
const first=(t,p)=>t.findIndex(p)
const pilotOnly=t=>t.map(({tick,selected,impact,collision,v,o})=>({tick,selected,impact,collision,v,o}))

test("contact, transfer and propagation show visible responses at separate moments",()=>{
  const t=run(), hit=first(t,s=>s.collision!==-1)
  assert.ok(hit>0,"solid contact happens")
  assert.ok(t.slice(0,hit).every(s=>s.impact===0) && t.slice(hit).some(s=>s.impact>0),"impact appears only after contact")
  const turned=first(t,s=>s.tick>125&&Math.abs(s.v.x)>.2)
  assert.ok(turned>125,"steering input bends the velocity")
  const heard=[0,1,2].map(k=>first(t,s=>s.glow[k]>.1))
  assert.ok(heard[1]>0 && heard[2]>heard[1],"the call reaches neighbours in order, before the impact")
  assert.ok(heard[2]<hit)
  assert.equal(t[199].glow[3],0,"a distant swimmer does not answer")
})

test("an absent neighbour changes only the school, and removing steering changes only the pilot's path",()=>{
  const full=run(), gap=run({absent:true}), still=run({gesture:false})
  assert.notDeepEqual(gap.map(s=>s.glow),full.map(s=>s.glow),"neighbour is observable in school")
  assert.ok(gap.every(s=>s.glow[1]===0),"retired slot never glows")
  assert.notDeepEqual(pilotOnly(still).map(s=>s.v),pilotOnly(full).map(s=>s.v),"control: steering matters")
  assert.deepEqual(still.map(s=>s.glow),full.map(s=>s.glow),"steering after contact leaves the school alone")
  assert.equal(first(still,s=>s.collision!==-1),first(full,s=>s.collision!==-1),"turn follows contact")
})
