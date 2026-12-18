import test from "node:test"
import assert from "node:assert/strict"
import {laneMap,plotScore,tickWindow,dueForReading,fetchScore} from "../../public/studio/score-inspector.mjs"
import {upperBound} from "../../runtime/world/core/reading.mjs"
import {heardDelay} from "../../runtime/world/core/heard.mjs"
import {scoreArgs,tickEvents,clickWav} from "./score.mjs"

test("score lanes use the fixed playhead and selected time window",()=>{
  const sheet={
    durationMs:20000,pulse:{beats:[1700,2000,6000,14000,14200],bars:[1,3]},
    hits:{low:{at:[6000],strength:[128]},mid:{at:[14200],strength:[255]}},
    lifts:[{atMs:6000,strength:.6}]
  }
  const fitted=Array.from({length:40},(_,i)=>[i<12?null:.5,null,null,null,null,null])
  const plot=plotScore(sheet,[2000,6000,14000],fitted)
  const {playhead,marks,curves}=laneMap(plot,upperBound,6000)
  assert.equal(playhead,1/3)
  assert.deepEqual(marks.filter(m=>m.kind==="beat").map(m=>m.x),[0,playhead,1])
  assert.deepEqual(marks.filter(m=>m.kind==="bar").map(m=>m.x),[0,1])
  assert.deepEqual(marks.find(m=>m.kind==="low"),{lane:2,kind:"low",x:playhead,strength:128/255})
  assert.equal(marks.some(m=>m.kind==="mid"),false)
  assert.deepEqual(marks.find(m=>m.kind==="lift"),{lane:4,kind:"lift",x:playhead,strength:.6})
  assert.deepEqual(marks.filter(m=>m.kind==="tap").map(m=>[m.lane,m.x]),[[1,0],[1,playhead],[1,1]])
  assert.deepEqual(curves[0].slice(7,10),[{x:3500/12000,value:null},{x:playhead,value:.5},{x:4500/12000,value:.5}])
  assert.ok(curves[1].every(p=>p.value===null))
  assert.ok(curves[0].length<=26,"the plot draws arc boundaries, not a per-frame reader scan")
  assert.deepEqual(laneMap({...plot,curves:[[.6,null,null,null,null,null]],durationMs:300},upperBound,0).curves[0],
    [{x:1/3,value:.6},{x:4300/12000,value:.6}])
})
test("look-ahead ignores old and previously scheduled beats and follows playback rate",()=>{
  const times=[900,990,1000,1100,1250,1280,1281]
  assert.deepEqual(tickWindow(times,upperBound,-1,1000,1),[2,4])
  assert.deepEqual(tickWindow(times,upperBound,4,1000,1),[4,4])
  assert.deepEqual(tickWindow(times,upperBound,4,1000,2),[4,6])
})
test("the inspection readout has its own five-per-second clock",()=>{
  assert.equal(dueForReading(199,0),false)
  assert.equal(dueForReading(200,0),true)
})
test("score fetch applies an abort signal with a ten-second deadline",async()=>{
  const signal=new AbortController().signal
  const response=await fetchScore("1234567890abcdef",(path,options)=>{
    assert.equal(path,"/api/score/1234567890abcdef")
    assert.equal(options.signal,signal)
    return "score"
  },ms=>{assert.equal(ms,10_000);return signal})
  assert.equal(response,"score")
})
test("speaker delay rejects bad inputs, leads by a margin and eases instead of jumping",()=>{
  assert.equal(heardDelay(0,undefined,undefined,1),0)
  assert.equal(heardDelay(NaN,-3,Infinity,1),0)
  assert.equal(heardDelay(.12,.07,.09,-1),.12)
  assert.equal(heardDelay(.12,.07,.09,Infinity),.12)
  assert.equal(heardDelay(0,.01,.029,100),0)
  assert.ok(Math.abs(heardDelay(0,.08,.12,100)-.16)<1e-12)
  assert.equal(heardDelay(0,3,2,100),.5)
  const short=heardDelay(0,.08,.12,.016)
  assert.ok(short>0&&short<.02)
  assert.ok(heardDelay(short,0,0,.016)<short)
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
