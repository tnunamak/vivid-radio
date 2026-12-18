import assert from "node:assert/strict"
import {test} from "node:test"
import {labPatch,replaySheet} from "./lab-patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"

test("paired replays can change only the patch, while a checkpoint cannot",()=>{
  assert.equal(labPatch(undefined,undefined,false),"sea")
  assert.equal(labPatch(undefined,{},false),"none")
  assert.equal(labPatch(undefined,{patch:"unison"},true),"unison")
  assert.equal(labPatch("unison",{patch:"sea"},false),"unison")
  assert.equal(labPatch("none",{patch:"sea"},false),"none")
  assert.throws(()=>labPatch("unison",{patch:"sea"},true),/original patch/)
  assert.throws(()=>labPatch("random",undefined,false),/WORLD_PATCH/)
})

test("the saved sheet restores its pulse and rejects another recording",()=>{
  const recording="a".repeat(64)
  const saved={version:1,recording,durationMs:2200,lifts:[],
    hits:{low:{at:[480],strength:[120]},mid:{at:[],strength:[]}},
    pulse:{beats:[250,750,1250,1750],bars:[0]}}
  const restored=replaySheet(saved,recording)
  assert.deepEqual(restored,saved)
  assert.equal(reader(restored)(750).tap.phase,0)
  assert.throws(()=>replaySheet(saved,"b".repeat(64)),/same recording/)
  assert.throws(()=>replaySheet({...saved,pulse:{...saved.pulse,beats:[750,250]}},recording),RangeError)
})
