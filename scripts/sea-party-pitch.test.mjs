import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve:(name,from,next)=>next(name==="/vendor/three-160.module.js"?"three":name,from)})
const {keepPartyPitch}=await import("../public/sea/life-reef.js")
const V=(x,y,z)=>new THREE.Vector3(x,y,z)
test("normal swimming headings are unchanged and near-pole headings keep a finite horizontal basis",()=>{
  for(const y of [-1,-.999,-.5,0,.5,.999,1]){
    const x=Math.sqrt(1-y*y), original=V(x,y,0), dir=original.clone()
    keepPartyPitch(dir,V(1,0,0))
    assert.ok(Math.abs(dir.length()-1)<1e-12)
    if(Math.abs(y)<=.97)assert.deepEqual(dir.toArray(),original.toArray())
    else {assert.ok(Math.abs(dir.y)<=.97);assert.ok(dir.x>.24); assert.equal(dir.z,0)}
  }
  const dir=V(0,1,0);keepPartyPitch(dir,V(0,0,-1));
  assert.ok(dir.z<-.24);assert.equal(dir.x,0)
})
