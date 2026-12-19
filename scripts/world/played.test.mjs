import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"
import {blank,DEFAULT,play} from "../../runtime/world/core/patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {playedReport} from "./played.mjs"

const frameMs=1000/60,durationMs=24000
const beats=Array.from({length:durationMs/500},(_,i)=>i*500)
const free=beats.map((ms,i)=>ms+160+(i%3)*44)
const hits=at=>({low:{at,strength:at.map(()=>255)},mid:{at:[],strength:[]}})
const sheet=(notes,withPulse=true)=>({version:1,recording:"a".repeat(64),durationMs,lifts:[],
  arc:Array.from({length:durationMs/500},(_,i)=>[40+i*3,i,1,2]),
  ...(withPulse?{pulse:{beats,bars:beats.flatMap((_,i)=>i%4===0?[i]:[])}}:{}),
  ...(notes?{hits:hits(notes)}:{})})
const live=(ms,reset=false)=>({time:ms/1000,playing:true,reset,beat:false,count:0,pulse:0,bass:.4,mid:.3,air:.2,energy:.4,kick:0,level:.25})
const runtime={window:{}}
for(const name of ["jellyfish","swimmers"])runInNewContext(readFileSync("public/"+name+".js","utf8"),runtime)

function trace(input){
  const read=reader(input),step=play(DEFAULT),out=blank(), frames=[], bodies=runtime.createSwimmers(1)
  const zero={x:0,y:0,z:0}
  bodies.spawn(0,zero,1)
  for(let i=0;i<durationMs/frameMs;i++){
    const ms=i*frameMs,reading=read(ms)
    step(reading,live(ms),1/60,out)
    bodies.step(zero,zero,ms/1000,1/60,{drives:out,recording:input.recording},runtime.jellyStroke)
    const {phase,strokePeriod}=bodies.body(0)
    const value=runtime.jellyStroke(phase-.45)
    frames.push({ms,reading,drive:structuredClone(out),value,phase,strokePeriod})
  }
  return frames
}
const digest=frames=>createHash("sha256").update(JSON.stringify(frames.map(({drive})=>Object.fromEntries(Object.entries(drive).filter(([id])=>!["company.presence","place.turn","company.rise","company.heartbeat","company.drive","company.tone","water.arrival","water.draw","water.register","soloist.arrive","soloist.swell"].includes(id)))))).digest("hex")
const peaks=frames=>frames.filter(({value},i)=>i>0&&i+1<frames.length&&value>.8&&value>=frames[i-1].value&&value>frames[i+1].value)
const maxStep=frames=>Math.max(...frames.slice(1).map(({value},i)=>Math.abs(value-frames[i].value)))

// Full frame digests captured by building and running exact base 2949b030.
test("steady full drives preserve the exact base, and no hits preserve the old unknown path",()=>{
  const steady=trace(sheet(beats)), unknown=trace(sheet())
  assert.ok(steady.every(f=>f.reading.played===true))
  assert.ok(unknown.every(f=>f.reading.played===null))
  assert.equal(digest(steady),"1675f4e889bac98972e58d4ce5d3463cbafe0df64e6ae34289e202f11b9bf990")
  assert.equal(digest(unknown),"30aade3d8e90537ce2afc1a8c39459cbb645856ff8e22ace23cb3dd531a7c3ff")
})
test("free counted taps fall through; actual CPU bell peaks land on sparse prepared notes",()=>{
  const input=sheet(free),frames=trace(input), landed=peaks(frames)
  assert.ok(frames.every(f=>f.reading.played===false))
  assert.ok(landed.length>20)
  const notes=[...new Set(frames.flatMap(f=>f.drive.stroke.oneShot?[f.drive.stroke.oneShot.atMs]:[]))]
  assert.equal(landed.length,notes.length)
  assert.ok(notes.every((t,i)=>Math.abs(t-landed[i].ms)<=frameMs))
  assert.ok(notes.slice(1).every((t,i)=>t-notes[i]>=500))
  assert.ok(frames.some(f=>f.drive.front.source==="lead"&&f.drive["swimmers.relay"].source==="lead"))
  assert.deepEqual(playedReport({sheet:input}),{recording:input.recording,playedWindowShare:0,attackAlignedShare:1,strokesPerSecond:notes.length/24})
})
test("lead picks strength within its available span, even without a counted pulse",()=>{
  const input=sheet([100,225,560,700],false)
  input.hits.low.strength=[70,255,90,225]
  const at=reader(input)
  assert.equal(at(0).played,null)
  assert.equal(at(225).lead.since,0)
  assert.equal(at(225).oneShot.atMs,225)
  assert.equal(at(700).oneShot.atMs,700)
})
test("one move from free notes into the counted beat does not double a landing",()=>{
  const hybrid=[...free.filter(t=>t<12000),...beats.filter(t=>t>=12000)]
  const frames=trace(sheet(hybrid)), steady=trace(sheet(beats)), landed=peaks(frames)
  const changes=frames.filter((f,i)=>i>0&&f.reading.played!==frames[i-1].reading.played)
  assert.equal(changes.length,1)
  const switchAt=changes[0].ms
  assert.ok(changes[0].drive.stroke.lock<.02,"new counted source starts its handover from rest")
  const before=landed.findLast(f=>f.ms<switchAt),after=landed.find(f=>f.ms>=switchAt)
  assert.ok(after.ms-before.ms>=500-frameMs, `crossing gap ${after.ms-before.ms}`)
  assert.ok(maxStep(frames.filter(f=>Math.abs(f.ms-switchAt)<650))<=maxStep(steady)+1e-9)
})
test("losing drums finishes the active stroke and leaves space for the first isolated note",()=>{
  const reverse=[...beats.filter(t=>t<12000),...free.filter(t=>t>=12000)]
  const frames=trace(sheet(reverse)), steady=trace(sheet(beats)), landed=peaks(frames)
  const changes=frames.filter((f,i)=>i>0&&f.reading.played!==frames[i-1].reading.played)
  assert.equal(changes.length,1)
  const switchAt=changes[0].ms
  const previous=frames[frames.indexOf(changes[0])-1]
  assert.ok(previous.strokePeriod>0,"fixture must be in a counted stroke before removal")
  const turn=Math.PI*2
  const rest=.45+turn*Math.ceil((previous.phase-.45)/turn-1e-10)
  const continued=Math.min(rest,previous.phase+turn/(60*previous.strokePeriod))
  assert.ok(Math.abs(continued-changes[0].phase)<1e-9,"finish advances the outgoing phase; it does not snap to rest")
  const tail=landed.findLast(f=>f.drive.stroke.oneShot===null||f.drive.stroke.oneShot===undefined)
  const first=landed.find(f=>f.drive.stroke.oneShot)
  assert.ok(first.ms-tail.ms>=500-frameMs)
  assert.ok(maxStep(frames.filter(f=>Math.abs(f.ms-switchAt)<650))<=maxStep(steady)+1e-9)
})
test("hysteresis holds a played beat through middling support",()=>{
  const partial=beats.filter((t,i)=>t<7000||(t<17000?i%3!==0:t>=20000))
  const read=reader(sheet(partial))
  assert.equal(read(13000).played,true)
  assert.equal(read(19000).played,false)
})
test("seek resets a free stroke directly and a long quiet gap rests without freezing levels",()=>{
  const input=sheet(free.filter(t=>t<7000||t>16000)), frames=trace(input)
  const ms=frames[300].ms, at=reader(input), step=play(DEFAULT), out=blank()
  at(0);at(18000)
  const reading=at(ms)
  const linear=reader(input)(ms)
  assert.deepEqual(reading,linear)
  step(reading,live(ms,true),1/60,out)
  assert.deepEqual(out.stroke,frames[300].drive.stroke)
  const gap=frames.filter(f=>f.ms>9000&&f.ms<14000)
  assert.ok(gap.every(f=>f.drive.stroke.oneShot===null&&Math.abs(f.value)<1e-12))
  assert.ok(gap[0].drive["voyage.outpostCharge"].value!==gap.at(-1).drive["voyage.outpostCharge"].value)
})
