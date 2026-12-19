import assert from "node:assert/strict"
import {test} from "node:test"
import {labPatch,labPatchNames,replaySheet,snapshotDrives} from "./lab-patch.mjs"
import {PATCHES} from "../../runtime/world/core/patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {momentsFor} from "../../runtime/world/core/direction.mjs"

test("paired replays can change only the patch, while a checkpoint cannot",()=>{
  assert.equal(labPatch(undefined,undefined,false),"default")
  assert.equal(labPatch(undefined,{},false),"legacy")
  assert.equal(labPatch(undefined,{patch:"unison"},true),"unison")
  assert.equal(labPatch("unison",{patch:"sea"},false),"unison")
  assert.equal(labPatch("none",{patch:"sea"},false),"none")
  assert.throws(()=>labPatch("unison",{patch:"sea"},true),/original patch/)
  assert.equal(labPatch("random",undefined,false),"default")
  assert.equal(labPatch("constructor",undefined,false),"default")
  assert.equal(labPatch("legacy",{patch:"none"},true),"legacy")
  for(const name of Object.keys(PATCHES))assert.equal(labPatch(name,undefined,false),name)
  assert.equal(labPatchNames,Object.keys(PATCHES).join("|"))
})

test("the saved sheet restores its pulse and rejects another recording",()=>{
  const recording="a".repeat(64)
  const saved={version:1,recording,durationMs:2200,lifts:[],
    hits:{low:{at:[480],strength:[120]},mid:{at:[],strength:[]}},
    pulse:{beats:[250,750,1250,1750],bars:[0]}}
  const restored=replaySheet(saved,recording)
  assert.deepEqual(restored,saved)
  const arc=Array.from({length:5},()=>[10,20,30,40]), bands=arc.map((_,i)=>[35,55,35,10+10*i])
  const audioLevels=replaySheet({...saved,arc,bands},recording)
  assert.deepEqual(audioLevels.bands,bands)
  assert.equal(reader(audioLevels)(2000).airLevel,.5)
  assert.equal(reader(restored)(750).tap.phase,0)
  assert.throws(()=>replaySheet(saved,"b".repeat(64)),/same recording/)
  assert.throws(()=>replaySheet({...saved,pulse:{...saved.pulse,beats:[750,250]}},recording),RangeError)
})

test("rehearsing a saved take keeps the measured entrance, including its exact landing",()=>{
  const recording="f".repeat(64)
  const saved={version:1,recording,durationMs:18000,lifts:[{atMs:9200,strength:1}],
    arc:Array.from({length:36},(_,i)=>[i<18?0:240,120,45,30]),
    steps:{up:{at:[9040],size:[48]},down:{at:[16120],size:[9]}}}
  assert.equal(momentsFor(saved)[0].cueMs,9040)
  const replay=replaySheet(saved,recording)
  assert.deepEqual(momentsFor(replay),momentsFor(saved))
  assert.deepEqual(replay.steps,saved.steps)
  assert.throws(()=>replaySheet({...saved,steps:{...saved.steps,up:{at:[18000],size:[48]}}},recording),RangeError)
})

test("drive traces capture per-tick source and event edges, not mutable frame references",()=>{
  const drives={stroke:{source:"cycle"},front:{source:"tap",fresh:true},pace:{source:"bass"},rest:{source:null,fresh:false}}
  const first=snapshotDrives(drives)
  drives.front.source="low";drives.front.fresh=false;drives.pace.source="live.bass"
  const next=snapshotDrives(drives)
  assert.deepEqual(first,{stroke:{source:"cycle"},front:{source:"tap",fresh:true},pace:{source:"bass"},rest:{source:null,fresh:false}})
  assert.deepEqual(next,{stroke:{source:"cycle"},front:{source:"low",fresh:false},pace:{source:"live.bass"},rest:{source:null,fresh:false}})
  assert.throws(()=>snapshotDrives(undefined),/did not provide its drive frame/)
})
