import test from "node:test"
import assert from "node:assert/strict"
import {laneMap,plotScore,fitScoreCurves,tickWindow,dueForReading,fetchScore,scoreStatus,inspectorClock} from "../../public/studio/score-inspector.mjs"
import {readScore,score} from "../../runtime/world/core/score.mjs"
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {spawnSync} from "node:child_process"
import {reader,upperBound} from "../../runtime/world/core/reading.mjs"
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
  const step=1-Math.exp(-.05/.25)
  assert.ok(Math.abs(heardDelay(0,.08,.12,100)-.16*step)<1e-12)
  assert.ok(Math.abs(heardDelay(0,3,2,100)-.5*step)<1e-12)
  assert.equal(heardDelay(.12,.2,.3,10),heardDelay(.12,.2,.3,.050))
  assert.equal(heardDelay(.12,0,0,10),heardDelay(.12,0,0,.050))
  const short=heardDelay(0,.08,.12,.016)
  assert.ok(short>0&&short<.02)
  assert.ok(heardDelay(short,0,0,.016)<short)
})
test("inspector clock restarts on visibility and playback resume",()=>{
  const page=new EventTarget(),audio=new EventTarget(),clock=inspectorClock(page,audio)
  assert.equal(clock.elapsed(16),0)
  assert.equal(clock.elapsed(32),.016)
  page.dispatchEvent(new Event("visibilitychange"))
  assert.equal(clock.elapsed(10000),0)
  assert.equal(clock.elapsed(10016),.016)
  audio.dispatchEvent(new Event("playing"))
  assert.equal(clock.elapsed(30000),0)
  assert.equal(clock.elapsed(30016),.016)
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


test("the inspector retains score lanes and names only malformed optional parts",()=>{
  const recording="a".repeat(64),duration=1000,lifts=[{atMs:200,strength:.5}]
  const arc=[[12,13,14,15],[20,21,22,23]],tone=[[100,101],[102,103]]
  const pulse={beats:[100,600],bars:[0]},hits={low:{at:[200],strength:[128]},mid:{at:[],strength:[]}}
  const bands=[[10,40,70,80],[40,60,90,40]]
  const base=score(recording,duration,lifts,arc,{tone,pulse,hits,bands})
  for(const part of ["pulse","tone","hits","bands"]){
    const got=readScore({...base,[part]:{malformed:true}})
    assert.deepEqual(got.dropped,[part])
    assert.equal(got.sheet[part],undefined)
    for(const key of ["lifts","arc","pulse","tone","hits","bands"].filter(k=>k!==part))
      assert.deepEqual(got.sheet[key],base[key])
    assert.match(scoreStatus(got.sheet,got.dropped),new RegExp("omitted: "+part))
  }
  assert.deepEqual(readScore(base).dropped,[])
  const fitted=fitScoreCurves(base,reader(base))
  assert.deepEqual(fitted[0].slice(6),[0,0,0,1],"band levels are plotted apart from arc and tone")
  assert.deepEqual(fitted[1].slice(6),[.25,.5,.5,.5])
  const old=score(recording,duration,lifts,arc,{tone,pulse,hits})
  assert.deepEqual(fitScoreCurves(old,reader(old))[0].slice(6),[null,null,null,null])
  assert.doesNotMatch(scoreStatus(base,[]),/omitted/)
})

test("pulse import will not overwrite a sidecar unless --force is present",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"pulse-write-"))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const master=join(dir,"master.wav"),tracker=join(dir,"tracker.json"),sidecar=join(dir,"pulse.json")
  await writeFile(master,clickWav(Buffer.alloc(2*22050*2),[]))
  await writeFile(tracker,JSON.stringify({beats:[0,.5,1,1.5],downbeats:[0]}))
  const run=(...flags)=>spawnSync(process.execPath,["scripts/world/score.mjs",master,"--pulse-from",tracker,...flags],{encoding:"utf8"})
  const first=run()
  assert.equal(first.status,0,first.stderr)
  await writeFile(tracker,JSON.stringify({beats:[.1,.6,1.1,1.6],downbeats:[.1]}))
  const refused=run()
  assert.equal(refused.status,1,refused.stderr)
  assert.ok(refused.stderr.includes(sidecar))
  assert.deepEqual(JSON.parse(await readFile(sidecar,"utf8")).beats,[0,500,1000,1500])
  const replaced=run("--force")
  assert.equal(replaced.status,0,replaced.stderr)
  assert.deepEqual(JSON.parse(await readFile(sidecar,"utf8")).beats,[100,600,1100,1600])
  assert.throws(()=>scoreArgs([master,"--force"]),/requires --pulse-from/)
})

test("score inspector puts ups and downs into distinct timed lanes",()=>{
  const sheet={durationMs:20000,lifts:[],steps:{up:{at:[6000],size:[128]},down:{at:[9000],size:[64]}}}
  const {marks}=laneMap(plotScore(sheet,[],[]),upperBound,6000)
  assert.deepEqual(marks,[{lane:5,kind:"up",x:1/3,strength:128/255},{lane:6,kind:"down",x:7/12,strength:64/255}])
})
