import test from "node:test"
import assert from "node:assert/strict"
import {laneMap,tickWindow} from "../../public/studio/score-inspector.mjs"
import {scoreArgs,tickEvents,clickWav} from "./score.mjs"

test("score lanes use the fixed playhead and selected time window",()=>{
  const sheet={
    pulse:{beats:[1700,2000,6000,14000,14200],bars:[1,3]},
    hits:{low:{at:[6000],strength:[128]},mid:{at:[14200],strength:[255]}},
    lifts:[{atMs:6000,strength:.6}]
  }
  const {playhead,marks,curves}=laneMap(sheet,ms=>ms<6000?null:{level:.5},6000,3)
  assert.equal(playhead,1/3)
  assert.deepEqual(marks.filter(m=>m.kind==="beat").map(m=>m.x),[0,playhead,1])
  assert.deepEqual(marks.filter(m=>m.kind==="bar").map(m=>m.x),[0,1])
  assert.deepEqual(marks.find(m=>m.kind==="low"),{lane:1,kind:"low",x:playhead,strength:128/255})
  assert.equal(marks.some(m=>m.kind==="mid"),false)
  assert.deepEqual(marks.find(m=>m.kind==="lift"),{lane:3,kind:"lift",x:playhead,strength:.6})
  assert.deepEqual(curves[0].map(p=>p.value),[null,.5,.5,.5])
})
test("look-ahead ignores old and previously scheduled beats and follows playback rate",()=>{
  const times=[900,990,1000,1100,1250,1280,1281]
  assert.deepEqual(tickWindow(times,-1,1000,1),[2,4])
  assert.deepEqual(tickWindow(times,4,1000,1),[4,4])
  assert.deepEqual(tickWindow(times,4,1000,2),[4,6])
})
test("WAV clicks mark bar starts without changing PCM outside the tick",()=>{
  const marks=tickEvents({pulse:{beats:[100,600],bars:[0]}})
  assert.deepEqual(marks,[[100,1760],[600,880]])
  assert.throws(()=>tickEvents({},"beats"),RangeError)
  const raw=Buffer.alloc(2*22050),at=44+2*2205
  raw.writeInt16LE(291,4)
  const wav=clickWav(raw,marks)
  assert.equal(wav.toString("ascii",0,4),"RIFF")
  assert.equal(wav.readUInt32LE(24),22050);assert.equal(wav.readUInt16LE(22),1)
  assert.equal(wav.readUInt16LE(34),16);assert.equal(wav.readUInt32LE(40),raw.length)
  assert.deepEqual(wav.subarray(44,at),raw.subarray(0,at-44))
  assert.notEqual(wav.readInt16LE(at+2),0)
  assert.equal(raw.readInt16LE(at+2-44),0)
  assert.deepEqual(wav.subarray(-200),raw.subarray(-200))
  for(const args of [["a","--pulse"],["a","--json","--json"],["a","--ticks","beats"],
    ["a","--click","a"],["a","--click","b","--ticks","hat"],["a","b"]])assert.throws(()=>scoreArgs(args),RangeError)
})
