import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks=registerHooks({resolve:(name,from,next)=>next(name==="/vendor/three-160.module.js"?"three":name,from)})
const {createPictureQueue}=await import("../public/sea/live.js");hooks.deregister()
test("graphics fences from before a tab sleeps are drained but not timed as visible pictures",()=>{
  const finished=[],dropped=[],queue=createPictureQueue((pixels,ms)=>finished.push([pixels,ms]))
  queue.add("a",0,100);queue.rest();assert.equal(queue.size,1)
  assert.equal(queue.settle(800,()=>true,m=>dropped.push(m)),null)
  assert.deepEqual(finished,[[100,null]]);assert.deepEqual(dropped,["a"])
  queue.add("b",801,100);assert.equal(queue.settle(811,()=>true,m=>dropped.push(m)),10)
  queue.add("c",812,100);queue.rest();queue.add("d",1600,100)
  assert.equal(queue.settle(1605,m=>m==="c",()=>{}),null)
  assert.equal(queue.size,1)
  assert.equal(queue.settle(1610,()=>true,()=>{}),10)
  assert.deepEqual(finished.at(-1),[100,null])
})
