import assert from "node:assert/strict"
import test from "node:test"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as THREE from "three"

const ctx={window:{}}
for(const file of ["swimmers","bloom"])
  runInNewContext(readFileSync("public/"+file+".js","utf8"),ctx)
const world=readFileSync("public/world.js","utf8")
runInNewContext(world.slice(0,world.indexOf("async function mountWorld")),ctx)

test("a free handoff cannot brush a flower at the previous swimmer's location",()=>{
  const dt=1/60
  function crossing(distance,stale){
    const garden=ctx.window.createBloomField(THREE,17)
    const air=new THREE.Vector3(0,0,100),zero=new THREE.Vector3()
    garden.update(zero,air,air,{},0,()=>0)
    const flower=garden.sites.find(s=>s.visible&&!s.x&&!s.y&&!s.z)
    const origin=flower.position.clone()
    const school=ctx.createSwimmers(2,0)
    school.spawn(0,zero,1);school.spawn(1,{x:distance,y:0,z:0},1)
    school.prepare(0,origin,dt)
    const pilot={center:zero.clone(),radius:1,velocity:new THREE.Vector3(0,0,-3)}
    const center=school.prepare(1,origin,dt)
    ctx.placePilotContact(pilot,stale?zero:center,1,null,true)
    garden.update(origin,pilot.center,air,{playing:true},dt,()=>0,pilot)
    pilot.center.copy(center)
    garden.update(origin,pilot.center,air,{playing:true,drives:{front:{fresh:true,strength:1}}},dt,()=>0,pilot)
    return flower.bond?.swimmer
  }
  assert.equal(crossing(10,true),1,"a stale centre falsely crediting the distant swimmer")
  assert.equal(crossing(10,false),undefined)
  assert.equal(crossing(1,false),1)
})
