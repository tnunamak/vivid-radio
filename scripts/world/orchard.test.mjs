import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as THREE from "three"

// The orchard scripts are plain browser scripts hung off `window`; none of
// the planning, fruit, trip, or pilot math needs a GPU, so load them into a
// VM context exactly as the page would and exercise them headlessly. No
// shader source is asserted on.
const window={}
const context={window,console}
for(const file of ["pilot.js","orchard-tree.js","orchard-life.js","orchard.js"])
  runInNewContext(readFileSync("public/"+file,"utf8"),context)
window.createPilot=context.createPilot
const {site,fruit}=window.orchardPlan
const trip=window.orchardTrip
const near=(a,b,eps=1e-9)=>Math.abs(a-b)<=eps

test("grove sites keep their identity in every direction, negatives included",()=>{
  const cells=[[0,0,0],[1,0,0],[-1,0,0],[0,-1,0],[0,0,-1],[-3,-2,-5],[4,-7,9],
    [-100,57,-123],[1000,-1000,1000]]
  for(const [i,j,k] of cells){
    const first=site(7,i,j,k)
    // Identity: the same cell always plans the same grove, bit for bit,
    // however often or in whatever order it is asked for.
    site(7,i+1,j,k); site(99,i,j,k)
    assert.deepEqual(site(7,i,j,k),first)
    assert.equal(first.id,i+"/"+j+"/"+k)
    // The grove stays in its own cell's neighbourhood on every axis.
    assert.ok(Math.abs(first.y-(59*j+2.9))<=2.5,"y in cell "+first.id)
    assert.ok(Math.abs(first.z-(42*k-24))<=5.5,"z in cell "+first.id)
    // Rows lean across the airway: even k faces one way, odd k the other,
    // and the trunk stands off the airway centre on the matching side.
    const sign=(k&1)?1:-1
    assert.ok(Math.sign(first.x-52*i)===sign,"side of airway "+first.id)
    assert.ok(Math.abs(first.x-52*i)>10,"clear of the airway "+first.id)
    assert.ok(Math.abs(first.angle-(sign===1?Math.PI:0))<=.41,"facing "+first.id)
    assert.ok(first.scale>=.7&&first.scale<=1.61)
    assert.ok(Math.abs(first.tilt)<=.365)
    assert.ok([0,1,2].includes(first.form))
    assert.ok(first.phase>=0&&first.phase<1&&first.gold>=0&&first.gold<1)
    for(const value of Object.values(first))
      if(typeof value==="number")assert.ok(Number.isFinite(value))
  }
  // Distinct cells are distinct groves, across the origin included.
  const ids=new Set(),spots=new Set()
  for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)for(let k=-4;k<=4;k++){
    const s=site(7,i,j,k)
    ids.add(s.id); spots.add(s.x+","+s.y+","+s.z)
  }
  assert.equal(ids.size,9*7*9)
  assert.equal(spots.size,ids.size)
})

test("site variations actually vary, and the seed reseeds them",()=>{
  const forms=new Set(),scales=new Set(),phases=new Set()
  for(let i=-6;i<=6;i++)for(let k=-6;k<=6;k++){
    const s=site(1234,i,0,k)
    forms.add(s.form); scales.add(s.scale); phases.add(s.phase)
  }
  assert.deepEqual([...forms].sort(),[0,1,2])
  assert.ok(scales.size>100&&phases.size>100)
  // Same cell, different seed: a different grove, still in its cell.
  const a=site(1,-2,3,-4),b=site(2,-2,3,-4)
  assert.equal(a.id,b.id)
  assert.notDeepEqual({...a,id:0},{...b,id:0})
})

test("a released fruit lifts, spends, and regrows over the 23 second cycle",()=>{
  // Before release and at release: seated, at full power.
  assert.deepEqual({...fruit(-100)},{height:0,power:1})
  assert.deepEqual({...fruit(0)},{height:0,power:1})
  // Lift is monotonic to the full height at 10s and never snaps back.
  let previous=0
  for(let age=0;age<=30;age+=.1){
    const {height,power}=fruit(age)
    assert.ok(height>=previous-1e-12,"height monotonic at "+age)
    assert.ok(height>=0&&height<=32&&power>=0&&power<=1)
    previous=height
  }
  assert.ok(near(fruit(5).height,12))
  assert.equal(fruit(10).height,32)
  assert.equal(fruit(23).height,32)
  // Power holds while the fruit rises, is spent once it has arrived,
  // stays spent while the next bud matures, and is whole again at 23s --
  // the earliest the grove may release again.
  assert.equal(fruit(6).power,1)
  assert.ok(fruit(8).power<1&&fruit(8).power>0)
  assert.equal(fruit(10).power,0)
  assert.equal(fruit(15).power,0)
  assert.ok(near(fruit(19).power,.5))
  assert.equal(fruit(23).power,1)
  assert.equal(fruit(60).power,1)
  // No discontinuities anywhere in the cycle.
  for(let age=0;age<23;age+=.01){
    const a=fruit(age),b=fruit(age+.01)
    assert.ok(Math.abs(b.height-a.height)<.1,"height step at "+age)
    assert.ok(Math.abs(b.power-a.power)<.01,"power step at "+age)
  }
})

test("courier trips fill at the sun, deliver at the bud, and return empty",()=>{
  assert.deepEqual({...trip(0)},{along:0,load:0,transfer:0})
  // Loaded before leaving, arrived by mid-cycle, still loaded on arrival.
  assert.equal(trip(.12).load,1)
  assert.equal(trip(.48).along,1)
  assert.equal(trip(.48).load,1)
  // The load transfers to the bud and is gone before the return leg ends.
  assert.equal(trip(.49).transfer,0)
  assert.equal(trip(.63).transfer,1)
  assert.equal(trip(.6).load,0)
  assert.equal(trip(.98).along,0)
  assert.deepEqual({...trip(1)},{along:0,load:0,transfer:1})
  // Every channel stays in range and moves without jumps; `along` rises
  // then falls exactly once, so a courier never teleports or doubles back.
  let peak=0,falling=false
  for(let phase=0;phase<=1;phase+=.002){
    const now=trip(phase),next=trip(Math.min(1,phase+.002))
    for(const key of ["along","load","transfer"]){
      assert.ok(now[key]>=0&&now[key]<=1,key+" in range at "+phase)
      assert.ok(Math.abs(next[key]-now[key])<.04,key+" step at "+phase)
    }
    if(now.along<peak-1e-9)falling=true
    if(falling)assert.ok(now.along<=peak+1e-9)
    peak=Math.max(peak,now.along)
  }
  assert.equal(peak,1)
})

test("the pilot rides a synthetic terrain guide and stops at its surface",()=>{
  const center=new THREE.Vector3(0,0,-30),radius=6
  let guided=0,touched=0
  const terrain={
    guide(p,out){guided++;out.set(0,0,p.z-10)},
    contact(p,v,r){
      const axis=p.clone().sub(center),min=radius+Math.min(1,r)*.7
      if(axis.length()>=min)return 0
      touched++
      axis.normalize();p.copy(center).addScaledVector(axis,min)
      const inward=v.dot(axis)
      if(inward<0){v.addScaledVector(axis,-inward*1.05);return Math.min(1,-inward*.18)}
      return 0
    }
  }
  const flight=window.createPilot(THREE,terrain)
  const controls={axis:new THREE.Vector3(),aim:new THREE.Quaternion(),
    sprint:false,thrust:1,radius:1}
  let impact=0
  for(let i=1;i<=600;i++){
    flight.step(i/60,1/60,.3,controls,false)
    impact=Math.max(impact,flight.impact)
    // Guided flight never ends a tick inside the solid.
    assert.ok(flight.origin.distanceTo(center)>=radius+.7-1e-9,
      "penetration at tick "+i)
    assert.ok([flight.origin.x,flight.origin.y,flight.origin.z].every(Number.isFinite))
  }
  assert.ok(guided>0,"terrain guide was consulted")
  assert.ok(touched>0,"terrain contact was reached")
  assert.ok(impact>0,"contact registered as impact")
  // With no terrain in the way the same pilot reports no contact at all.
  const clear=window.createPilot(THREE,{guide:(p,out)=>out.set(0,0,p.z-10),
    contact:()=>0})
  for(let i=1;i<=120;i++)clear.step(i/60,1/60,.3,controls,false)
  assert.equal(clear.impact,0)
  assert.ok(clear.origin.z<-5&&clear.distance>5)
})

const orchardFrame=(bass,air,kick=0)=>({drives:Object.fromEntries(Object.entries({
  "orchard.flight":bass,"orchard.travel":bass,"orchard.glow":bass,"orchard.air":air,"orchard.sap":kick,
}).map(([name,value])=>[name,{value}]))})

test("the actual orchard world runs bounded in a VM, negatives included",()=>{
  const scene=new THREE.Scene()
  const world=window.createSunOrchard(THREE,scene,1234)
  const camera={position:new THREE.Vector3(),
    getWorldDirection:v=>v.set(0,0,-1)}
  const frame=orchardFrame(.4,.2)
  const run=(from,ticks,intent=null)=>{
    for(let i=0;i<ticks;i++)
      world.update(from+i/30,1/30,camera,frame,null,false,1,intent,null)
  }
  run(0,900)
  assert.ok(world.distance>50,"guided flight travelled")
  assert.ok([world.origin.x,world.origin.y,world.origin.z].every(Number.isFinite))
  const settled=scene.children.length
  assert.ok(settled>0&&settled<200,"bounded scene, got "+settled)
  // Teleport deep into negative coordinates and keep flying with a
  // migration cue firing: crowns recycle through the pool instead of
  // accumulating, and every lamp stays finite.
  world.origin.set(-520,-295,420)
  run(30,600,{migration:{age:.1,id:"cue",release:.5,prominence:1}})
  assert.ok([world.origin.x,world.origin.y,world.origin.z].every(Number.isFinite))
  assert.ok(scene.children.length<=settled,
    "pool did not grow: "+settled+" -> "+scene.children.length)
  for(const lamp of world.lamps)
    assert.ok(lamp.toArray().every(Number.isFinite))
  assert.ok(Number.isFinite(world.pilot.contact))
})

test("an empty cradle cannot fill the next courier, but a load already in flight arrives",()=>{
  const {hasPollen}=window.orchardPlan
  assert.equal(hasPollen(.3,.46),true)
  assert.equal(hasPollen(4,.46),false)
  assert.equal(hasPollen(12,.13),false)
  assert.equal(hasPollen(23,.13),true)
})

test("a release leaves the tree behind and follows its own light while lesser rises leave it attached",()=>{
  const scene=new THREE.Scene(),world=window.createSunOrchard(THREE,scene,17)
  const camera=new THREE.PerspectiveCamera()
  camera.position.set(0,2,12)
  const frame=orchardFrame(.3,.17)
  function run(t,id,prominence){
    for(let i=0;i<120;i++)world.update(t+i/60,1/60,camera,frame,null,false,2,
      {migration:{id,age:i/60,prominence,release:.6}},null)
  }
  const detached=()=>scene.children.filter(b=>b.name==="sun bough"&&b.visible&&b.material.uniforms.departure.value.length()>1)
  run(0,"small",.1)
  assert.equal(detached().length,0)
  run(2,"large",1)
  assert.equal(detached().length,1)
  const b=detached()[0], v=b.material.uniforms.departure.value
  const p=new THREE.Vector3(10,.3,0).add(v).multiplyScalar(b.scale.x).applyQuaternion(b.quaternion).add(b.position)
  assert.ok(world.lamps.some(l=>p.distanceTo(new THREE.Vector3(l.x,l.y,l.z))<1e-5))
  const before=v.length()
  world.update(5,1/60,camera,frame,null,false,2,null,null)
  assert.ok(v.length()>before)
})

test("real plans vary the star's silhouette and the number and flight of couriers",async()=>{
  const {compose}=await import("../../runtime/world/core/composition.mjs")
  const {design}=window.orchardPlan
  const shapes=new Set(),motions=new Set(),counts=new Set()
  for(let k=-50;k<50;k++){
    const crown=site(17,0,0,k),d=design(17,crown,compose)
    assert.deepEqual(d,design(17,crown,compose))
    assert.ok(d.pace>0 && d.count<=9 && d.count>=1)
    shapes.add(d.kind);motions.add(d.motion);counts.add(d.count)
  }
  assert.ok(shapes.size>=3 && motions.size>=4 && counts.size>=4)
  assert.equal(design(17,site(17,0,0,0),null),null)
})

test("the selected crown swells before zero and a seek lands in the star's travel",()=>{
  const scene=new THREE.Scene(),world=window.createSunOrchard(THREE,scene,17)
  const camera=new THREE.PerspectiveCamera()
  camera.position.set(0,2,12)
  const frame=orchardFrame(.3,.17)
  const cue=(t,age,id="lift")=>world.update(t,0,camera,frame,null,false,2,
    {migration:{id,age,prominence:1,cueWeight:1,gather:age<0?(1+age/2.4)**2:1,release:0}},null)
  const displacement=()=>Math.max(0,...scene.children.filter(b=>b.name==="sun bough"&&b.visible)
    .map(b=>b.material.uniforms.departure.value.length()))
  cue(9,-1); assert.ok(world.lamps.some(l=>l.w>1))
  assert.equal(displacement(),0)
  cue(10,0); assert.equal(displacement(),0)
  cue(10.025,.025); assert.ok(displacement()>0)
  cue(11,1); const normal=displacement()
  const otherScene=new THREE.Scene(),other=window.createSunOrchard(THREE,otherScene,17)
  other.update(11,0,camera,frame,null,false,2,
    {migration:{id:"lift",age:1,prominence:1,cueWeight:1,gather:0,release:.5}},null)
  const seek=Math.max(0,...otherScene.children.filter(b=>b.name==="sun bough"&&b.visible)
    .map(b=>b.material.uniforms.departure.value.length()))
  assert.ok(Math.abs(seek-normal)<1e-9 && seek>0)
})
