import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {createDrift} from "../../public/tide-drift.mjs"

function flight(width=390,height=844,seed=17) {
  const camera=new THREE.PerspectiveCamera(58,width/height,.1,240)
  camera.position.set(0,1.3,12)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const pose={origin:new THREE.Vector3(), center:new THREE.Vector3(), velocity:new THREE.Vector3(0,0,-3),
    steering:false, free:false, width, height, time:0, pulse:.5}
  const pool=createDrift(THREE,camera,seed)
  function step(dt=1/60) {
    pose.time+=dt
    pose.origin.addScaledVector(pose.velocity,dt)
    return pool.update(pose)
  }
  return {camera,pose,pool,step}
}

test("the first glass is in reach on a phone and across a wide horizon, with an open sightline to the guide",()=>{
  const sides=new Set()
  for(const [w,h] of [[320,640],[390,844],[700,340],[1366,768]])for(let s=1;s<=32;s++) {
    const {pool,step}=flight(w,h,s)
    for(let i=0;i<65;i++) step()
    const {x,y,r,visible}=pool.screen
    assert.ok(visible && r>=22 && x>r && x<w-r && y>r && y<h-r)
    assert.ok(Math.hypot(x-w/2,y-h/2)>r+28)
    assert.equal(pool.hit(x,y),true)
    assert.equal(pool.hit(x+2*r,y+2*r),false)
    sides.add(x>w/2)
  }
  assert.equal(sides.size,2)
})

test("a pool holds its bearing during a long look instead of jumping to another spot",()=>{
  const {pool,pose,step}=flight()
  pose.velocity.set(0,0,0)
  step()
  const here=pool.position.clone()
  for(let i=0;i<128;i++) {
    assert.equal(step(.25),false)
    assert.ok(pool.position.distanceTo(here)<.7)
  }
})

test("a glancing pass or letting go beside the lip cannot take over a swim",()=>{
  const {pool,pose,step}=flight()
  pose.free=true
  step()
  pose.origin.copy(pool.position).add(new THREE.Vector3(.75,0,0))
  pose.steering=true
  pose.velocity.set(-.5,0,-5)
  assert.equal(step(.001),false)
  pose.steering=false
  pose.velocity.set(-5,0,0)
  assert.equal(step(.001),false)
})

test("a guided rider or a stationary pilot can never start a game by passing a glass",()=>{
  const {pool,pose,step}=flight()
  step()
  pose.origin.copy(pool.position)
  pose.velocity.set(0,0,0)
  for(let i=0;i<300;i++) assert.equal(step(),false)
  pose.free=true
  for(let i=0;i<300;i++) assert.equal(step(),false)
})

test("swimming to the actual point works across frame rates, flying away never attracts it",()=>{
  for(const hz of [15,30,60,120]){
    const {pool,pose,step}=flight()
    step()
    pose.free=pose.steering=true
    const toward=pool.position.clone().sub(pose.origin).normalize()
    pose.velocity.copy(toward).multiplyScalar(3)
    let crossed=false
    for(let i=0;i<6*hz;i++)if(step(1/hz)){crossed=true;break}
    assert.ok(crossed)
    assert.ok(pool.position.distanceTo(pose.origin)<2.5)
    pose.velocity.negate()
    for(let i=0;i<hz*2;i++)assert.equal(step(1/hz),false)
  }
})

test("a tap approaches in space with a separate lens, without changing the pilot or watch camera",()=>{
  const {pool,step,camera,pose}=flight()
  step()
  const before=camera.matrixWorld.clone(), origin=pose.origin.clone()
  const lens=pool.lens(1)
  const at=pool.local.clone().project(lens)
  assert.ok(Math.hypot(at.x,at.y)<1e-4)
  assert.ok(lens.position.distanceTo(pool.local)<camera.position.distanceTo(pool.local)*.5)
  assert.deepEqual(camera.matrixWorld,before)
  assert.deepEqual(pose.origin,origin)
  assert.equal(pool.lens(0),camera)
  camera.rotateY(Math.PI)
  camera.updateMatrixWorld()
  step()
  assert.equal(pool.screen.visible,false)
  assert.equal(pool.hit(pool.screen.x,pool.screen.y),false)
})
