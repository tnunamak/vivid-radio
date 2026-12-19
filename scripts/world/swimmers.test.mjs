import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import { readFileSync } from "node:fs"
import * as THREE from "three"

const runtime=vm.createContext({window:{}})
for(const name of ["swimmers","shoal"])
  vm.runInContext(readFileSync("public/"+name+".js","utf8"),runtime)
const dt=1/60, stroke=phase=>(1+Math.cos(phase))/2
const point=(x=0,y=0,z=0)=>({x,y,z})
const clone=x=>JSON.parse(JSON.stringify(x))

test("hiding and moving a mesh cannot alter the swimmer or its neighbours",()=>{
  function run(hidden,absent=false){
    const fish=[0,1,2].map(i=>({j:{group:new THREE.Group()}}))
    fish[1].j.group.position.x=.5
    fish[2].j.group.position.x=1.3
    const school=runtime.window.createShoal(THREE,fish)
    const origin=point(),v=point(0,0,-2), rider=fish[0].j
    if(absent)school.retire(fish[1].j)
    const result=[]
    for(let i=0;i<120;i++){
      if(hidden && i<90){
        const rig=fish[1].j.group
        rig.visible=false
        rig.position.set(80,90,100)
        rig.scale.setScalar(.01)
      }else fish[1].j.group.visible=true
      school.prepare(rider,origin,dt)
      origin.z+=dt*v.z
      school.update(origin,v,rider,i*dt,dt,{drives:{'swimmers.cruise':{value:.4}}},stroke)
      result.push(clone(school.state(fish[2].j)))
    }
    return result
  }
  assert.deepEqual(run(true),run(false))
  assert.notDeepEqual(run(true),run(true,true))
})
test("a checkpoint during handoff reproduces subsequent contacts and a second transfer",()=>{
  const source=runtime.createSwimmers(3),origin=point(),v=point(1,0,-2)
  for(let i=0;i<3;i++)source.spawn(i,point(i*.6,0,0),.83)
  function frame(sim,o,i){
    sim.prepare(i<10?0:i<60?1:2,o,dt)
    o.x+=dt*v.x;o.z+=dt*v.z
    sim.step(o,v,i*dt,dt,{drives:{'swimmers.cruise':{value:.7}}},stroke)
  }
  for(let i=0;i<17;i++)frame(source,origin,i)
  const saved=clone(source.snapshot()),second=runtime.createSwimmers(3),other=clone(origin)
  second.restore(saved)
  for(let i=17;i<180;i++){
    frame(source,origin,i);frame(second,other,i)
    assert.deepEqual(source.snapshot(),second.snapshot())
    assert.deepEqual(origin,other)
  }
  saved.bodies[0].x=NaN
  assert.throws(()=>second.restore(saved),/checkpoint/)
  assert.deepEqual(source.snapshot(),second.snapshot())
})
test("recycling a slot resets velocity and phase and cancels its old ride",()=>{
  const s=runtime.createSwimmers(1)
  s.spawn(0,point(),1)
  s.prepare(0,point(),dt)
  s.step(point(),point(9,1,2),0,dt,{},stroke)
  s.retire(0)
  assert.throws(()=>s.prepare(0,point(),dt),/absent/)
  s.spawn(0,point(1,2,3),.1)
  assert.equal(s.snapshot().rider,-1)
  assert.equal(s.body(0).phase,0)
  assert.equal(s.body(0).vx,.7)
  assert.equal(s.body(0).z,3)
})

test("a call travels neighbour to neighbour, cannot jump a gap, and never steers the rider",()=>{
  function run(middle,audience=false){
    const s=runtime.createSwimmers(4)
    for(const [i,x] of [0,4,8.9,17].entries())s.spawn(i,point(x),.5)
    if(!middle)s.retire(1)
    const arrival=[-1,-1,-1,-1],o=point()
    for(let i=0;i<150;i++){
      s.prepare(0,o,dt)
      s.step(o,point(),i*dt,dt,{drives:{'swimmers.relay':{fresh:!audience && i===0,strength:1}}},stroke,audience && i===0)
      for(let k=0;k<4;k++)if(s.body(k).glow>0 && arrival[k]<0)arrival[k]=i
      assert.equal(s.body(0).vx,0)
    }
    return arrival
  }
  const heard=run(true)
  assert.ok(heard[0]>0 && heard[1]>heard[0] && heard[2]>heard[1])
  assert.equal(heard[3],-1)
  assert.equal(run(false)[2],-1)
  assert.deepEqual(run(true,true),heard)
})
test("music changes and reduced motion clear a response, including pending echoes",()=>{
  for(const reduced of [true,false]){
    const s=runtime.createSwimmers(2)
    s.spawn(0,point(),1);s.spawn(1,point(4),1)
    s.prepare(0,point(),dt)
    for(let i=0;i<10;i++)s.step(point(),point(),i*dt,dt,{drives:{'swimmers.relay':{fresh:i===0,strength:1}}},stroke)
    assert.ok(s.body(0).glow>0)
    s.step(point(),point(),.2,reduced?0:dt,{reset:!reduced},stroke)
    for(let i=0;i<80;i++)s.step(point(),point(),.2+i*dt,dt,{},stroke)
    assert.equal(s.body(1).age,5)
    assert.equal(s.body(0).glow,0)
  }
})
