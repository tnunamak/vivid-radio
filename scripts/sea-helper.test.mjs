import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks=registerHooks({resolve:(name,from,next)=>next(name==="/vendor/three-160.module.js"?"three":name,from)})
const {createHelper}=await import("../public/sea/helper.js");hooks.deregister()
for(const failPost of [false,true])test("helper falls back after "+(failPost?"postMessage failure":"messageerror"),t=>{
  let worker,stopped=0;const answers=[]
  class FakeWorker{constructor(){worker=this}postMessage(){if(failPost)throw Error("message rejected")}terminate(){stopped++}}
  const before=globalThis.Worker;globalThis.Worker=FakeWorker
  t.after(()=>{if(before===undefined)delete globalThis.Worker;else globalThis.Worker=before})
  const h=createHelper(true),input=new Float32Array(4096).fill(.5)
  h("grain",[input],v=>answers.push(v))
  if(!failPost){assert.equal(h.idle,false);worker.onmessageerror?.({})}
  assert.equal(h.idle,true);assert.equal(stopped,1);assert.equal(answers.length,1)
  assert.equal(answers[0].length,256*256*4)
  h.close();assert.equal(answers.length,1)
})
