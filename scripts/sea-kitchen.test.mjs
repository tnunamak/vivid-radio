import test from "node:test"
import assert from "node:assert/strict"
import {createKitchen} from "../public/sea/kit-cook.js"

test("a failed worker submission settles exactly once and releases its callback", t => {
  let worker,stopped=0; const result=[]
  class FakeWorker {constructor(){worker=this}postMessage(){throw Error("fixture submission failure")}terminate(){stopped++}}
  const before=globalThis.Worker;globalThis.Worker=FakeWorker
  t.after(()=>{if(before===undefined)delete globalThis.Worker;else globalThis.Worker=before})
  const k=createKitchen(true);t.after(()=>k.dispose())
  k.cook({},.75,true,null,v=>result.push(v))
  assert.equal(result.length,1);assert.ok(result[0].wrong)
  assert.equal(k.busy,false);assert.equal(stopped,1)
  worker.onmessage?.({data:{id:1,dish:{}}});assert.equal(result.length,1)
})
