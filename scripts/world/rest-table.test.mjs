import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import test from "node:test"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as patch from "../../runtime/world/core/patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"

const {DRIVES,DEFAULT,CALM,LEGACY,UNISON,blank,check,play,patchFor}=patch
const dt=1/60
const cue=(hush=1)=>({hush,gather:.25,release:.6,peak:.7})
const live=(time,more={})=>({time,playing:true,beat:false,count:0,pulse:0,accent:0,kick:0,
  reset:false,bass:.32,mid:.3,air:.2,energy:.4,...more})
const beats=Array.from({length:64},(_,i)=>i*500)
const bars=beats.flatMap((_,i)=>i%4===0?[i]:[])
const band=(at=[])=>({at,strength:at.map(()=>255)})
const sheet=(hits,extra={})=>({recording:"a".repeat(64),durationMs:32000,lifts:[],pulse:{beats,bars},hits,...extra})
const full={low:band(beats),mid:band()}
const quiet={low:band(),mid:band()}
const near=(actual,wanted,window=1e-6)=>assert.ok(Math.abs(actual-wanted)<window,actual+" vs "+wanted)
function atTime(read,ms,binder=DEFAULT,input){
  const out=blank(), step=play(binder)
  for(let frame=0;frame<=120;frame++){
    const t=ms/1000-2+frame*dt
    step(read(t*1000),live(t),dt,out,input)
  }
  return out
}

test("audible support thins cycles and bar/tap strengths without erasing count or live hits",t=>{
  const read=reader(sheet(quiet)), at=8000
  assert.equal(read(at).carried,0)
  const noDrums=atTime(read,at)
  near(noDrums.stroke.lock,0); near(noDrums["shoal.breath"].lock,0)
  assert.equal(noDrums.front.source,"bar")
  assert.equal(noDrums.front.count,5); near(noDrums.front.strength,0)
  assert.equal(noDrums["swimmers.relay"].count,17); near(noDrums["swimmers.relay"].strength,0)
  const partial=atTime(ms=>({...read(ms),carried:.3125}),at)
  near(partial.stroke.lock,.5); near(partial.front.strength,.5)
  const noHits=reader(sheet(undefined))
  assert.equal(noHits(at).carried,null)
  const unknown=atTime(noHits,at)
  near(unknown.stroke.lock,1); near(unknown.front.strength,1)
  const olderReading=atTime(ms=>{
    const {carried,...rest}=noHits(ms)
    return rest
  },at)
  near(olderReading.stroke.lock,1); near(olderReading.front.strength,1)
  // Thinning belongs to the pulse sources, so every table that reads them rests alike.
  const unison=atTime(read,at,UNISON)
  near(unison.stroke.lock,0); assert.equal(unison.front.source,"tap"); near(unison.front.strength,0)
  const fallback=atTime(()=>null,at)
  near(fallback.stroke.lock,0); assert.equal(fallback.front.source,"live.beat")
  const irregular=beats.map((x,i)=>x+(i%2?170:0))
  const irregularRead=reader(sheet(full,{pulse:{beats:irregular,bars}}))
  assert.equal(atTime(irregularRead,at).stroke.lock,0)
  const noPulse=reader(sheet(full,{pulse:undefined}))
  const noPulseFrame=atTime(noPulse,at)
  assert.equal(noPulseFrame.front.source,"lead"); near(noPulseFrame.front.strength,1)
  assert.equal(noPulseFrame.palace.source,"lead")
  const after=12500, returning=reader(sheet({low:band(beats.filter(x=>x>=after)),mid:band()}))
  const out=blank(), step=play(DEFAULT)
  let restoredAt=Infinity, playedAt=Infinity
  for(let frame=8*60;frame<=17*60;frame++){
    const time=frame*dt*1000
    const reading=returning(time)
    if(reading.played)playedAt=Math.min(playedAt,time)
    step(reading, live(frame*dt), dt, out)
    if(out.stroke.lock>=.9)restoredAt=Math.min(restoredAt,time)
  }
  assert.ok(Number.isFinite(playedAt)&&restoredAt<=playedAt+1800,"counted lock returns after the gate and its ordinary support ease")
  t.diagnostic("synthetic drums return at "+after+" ms; stroke reaches 90% at "+restoredAt.toFixed(1)+" ms")
})

test("a cue ducks each supported drive kind in the same step but leaves the stroke and slow fields intact",()=>{
  const read=reader(sheet(full))
  const dry=atTime(read,8000), wet=atTime(read,8000,DEFAULT,cue())
  near(wet["rest.duck"].value,1)
  near(wet.front.strength,.1*dry.front.strength)
  near(wet.palace.strength,.1*dry.palace.strength)
  near(wet["shoal.breath"].lock,0)
  near(wet["swimmers.relay"].strength,0)
  near(wet.stroke.lock,dry.stroke.lock)
  near(wet["weather.energy"].value,dry["weather.energy"].value)
  near(wet["orchard.sap"].value,.6)
  const first=blank()
  play(DEFAULT)(read(8000),live(8),dt,first,cue())
  near(first.front.strength,.1) // Duck must resolve on its first tick.
  const selected=blank(), readOne=read(8000)
  play([{drive:"front",from:["bar"],duck:1}])(readOne,live(8),dt,selected,cue())
  near(selected.front.strength,1)
  const level=play([{drive:"chase.framing",from:["cue.peak"],duck:.5},{drive:"rest.duck",from:["cue.hush"]}])
  level(readOne,live(8),dt,selected,cue())
  near(selected["chase.framing"].value,.35)
  assert.deepEqual(atTime(read,8000,DEFAULT,null),dry)
  const fallbackCue=play([{drive:"chase.framing",from:["cue.gather","live.energy"]}])
  const out=blank()
  fallbackCue(readOne,live(8),dt,out)
  near(out["chase.framing"].value,.4)
  fallbackCue(readOne,live(0,{reset:true}),dt,out,cue())
  near(out["chase.framing"].value,.25)
})

test("duck is a bounded row field; self-duck and unknown extra fields cannot enter the table",()=>{
  for(const duck of [-.01,1.01,Infinity,NaN,"1",null,undefined])
    assert.throws(()=>check([{drive:"front",from:["bar"],duck}]),RangeError)
  assert.throws(()=>check([{drive:"rest.duck",from:["cue.hush"],duck:0}]),RangeError)
  for(const source of ["cue.hush","cue.gather"])
    assert.throws(()=>check([{drive:"chase.framing",from:["live.energy",source],duck:.4}]),/Invalid duck/)
  assert.throws(()=>check([{drive:"front",from:["bar"],duck:.5,extra:true}]),RangeError)
  assert.equal(check([{drive:"front",from:["bar"],duck:0}])[0].duck,0)
  assert.equal(check([{drive:"chase.framing",from:["low"],decay:7,duck:1}])[0].duck,1)
})

test("new defaults keep the named fast, bar, cue and rest relationships; busy remains available",()=>{
  const rows=new Map(DEFAULT.map(row=>[row.drive,row]))
  const mechanical=DEFAULT.filter(r=>["cycle","event"].includes(DRIVES[r.drive].kind)&&
    ["played.tap","played.cycle","low","low.accent","mid","cycle"].includes(r.from[0])).map(r=>r.drive).sort()
  assert.deepEqual(mechanical,["shoal.breath","stroke","swimmers.relay"])
  assert.deepEqual(rows.get("front"),{drive:"front",from:["played.bar","lead","low","live.beat"],duck:.9})
  for(const drive of ["palace","orrery","arbor","cetacean","pollinator"])
    assert.deepEqual(rows.get(drive),{drive,from:["played.bar","lead"],duck:.9})
  for(const drive of ["jellyfish.bellBeat","voyage.wakeAccent","voyage.wakeKick","migration.glowAccent"])
    assert.equal(rows.has(drive),false,drive+" rests")
  assert.deepEqual(rows.get("orchard.sap").from,["cue.release"])
  assert.deepEqual(rows.get("migration.spacing").from,["density"])
  assert.ok(DRIVES["migration.spacing"].direct)
  assert.equal(patchFor("busy"),patch.BUSY)
  assert.ok(patch.BUSY.some(row=>row.drive==="jellyfish.bellBeat"&&row.duck===.9))
  assert.equal(patchFor("none"),LEGACY)
  assert.deepEqual(CALM,DEFAULT.filter(row=>!["shoal.breath","motes.stir","lead.height","water.arrival","water.draw","water.register"].includes(row.drive)))
})

test("the one-tick cue tail never crosses a reset, recording change, pause or reduced motion",()=>{
  const make=runInNewContext(readFileSync("public/world-clock.js","utf8")+";createPatchCue")
  const tail=make(), first=cue(), a=live(1)
  assert.equal(tail.read("a",a),null)
  tail.save("a",first)
  assert.deepEqual({...tail.read("a",a)},first)
  first.hush=.2
  assert.equal(tail.read("a",a).hush,1,"a reused direction frame cannot mutate the saved cue")
  for(const [recording,signal] of [["b",a],["a",live(1,{reset:true})],["a",live(1,{playing:false})],["a",live(1,{reduced:true})]])
    assert.equal(tail.read(recording,signal),null)
  tail.save("a",null)
  assert.equal(tail.read("a",a),null)
  const runtime=readFileSync("public/world.js","utf8")
  assert.match(runtime,/strokeStep\(tickReading,live,driveDt,driveOut,patchCue\.read\(tickRecording,live\),tickVoice,tickCast\)/)
  assert.match(runtime,/patchCue\.save\(tickRecording,playing&&!reduced\?intent\?\.cue\?\?null:null\)/)
})

test("busy adds lead fallback to the pinned old rows; legacy and unison retain their rows",()=>{
  const {BUSY}=patch
  const digest=rows=>createHash("sha256").update(JSON.stringify(rows)).digest("hex")
  // These hashes come from the clean 0f5c734 rows, projecting out only the two unread uniforms.
  assert.equal(digest(BUSY.filter(row=>!["rest.duck","company.presence","place.turn","company.rise","company.heartbeat","company.drive","company.tone","soloist.arrive","soloist.swell"].includes(row.drive)).map(({duck,unison,...row})=>({...row,from:row.from.filter(id=>id!=="lead"&&id!=="lead.stroke").map(id=>id.replace(/^played\./,""))}))),
    "d64a64502e1b04835e1962d334148e5081ac3ef0a8e798d6582aba178536a187")
  assert.equal(digest(UNISON),"d54862c2bc1e58f7a3b6383b595a8d094e08fcd9778939e65cad3385e10cc701")
  assert.equal(digest(LEGACY),"f777dd158bf651077077bf5d48d708e3fda832406ec9c235ebe7900ea2e95c15")
  const accents=["front","palace","orrery","arbor","cetacean","pollinator","jellyfish.bellBeat",
    "voyage.wakeAccent","voyage.wakeKick","migration.glowAccent","orchard.sap"]
  assert.deepEqual(BUSY.filter(row=>row.duck!==undefined).map(row=>row.drive).sort(),accents.sort())
  assert.ok(BUSY.filter(row=>row.duck!==undefined).every(row=>row.duck===.9))
})

test("unread water inputs stay out of the table, fallback and shader declarations",()=>{
  const voyage=readFileSync("public/voyage.js","utf8"),boot=readFileSync("public/world-clock.js","utf8")
  for(const id of ["voyage.waterLow","voyage.waterPulse"]){
    assert.equal(Object.hasOwn(DRIVES,id),false)
    assert.ok(patch.patchFor("busy").every(row=>row.drive!==id))
    assert.ok(!boot.includes(id))
  }
  assert.doesNotMatch(voyage,/\bfield\.(?:low|pulse)\b|\buniform[^;]*\b(?:low|pulse)\b/)
})

test("bass, air and energy follow the song's own range inside the live signal's range; mid stays live",()=>{
  const read=reader(sheet(full))
  const song=levels=>ms=>({...read(ms),...levels})
  const loud=atTime(song({kickLevel:1,airLevel:0,level:.5}),8000)
  assert.equal(loud["weather.low"].source,"prepared.bass"); near(loud["weather.low"].value,.93,1e-4)
  assert.equal(loud["weather.air"].source,"prepared.air"); near(loud["weather.air"].value,0,1e-4)
  assert.equal(loud["weather.energy"].source,"prepared.energy"); near(loud["weather.energy"].value,.47,1e-4)
  assert.equal(loud["weather.color"].source,"live.mid"); near(loud["weather.color"].value,.3,1e-4)
  assert.notEqual(loud["dome.energy"].source,"prepared.energy")
  const quietest=atTime(song({kickLevel:0,airLevel:1,level:0}),8000)
  near(quietest["weather.low"].value,.26,1e-4); near(quietest["weather.air"].value,.46,1e-4)
  near(quietest["weather.energy"].value,.29,1e-4)
  // A score without the band measurement falls back to the sound the page hears.
  const unmeasured=atTime(song({kickLevel:null,airLevel:null,level:null}),8000)
  assert.equal(unmeasured["weather.low"].source,"live.bass"); near(unmeasured["weather.low"].value,.32,1e-4)
  assert.equal(unmeasured["weather.air"].source,"live.air")
  assert.equal(unmeasured["weather.energy"].source,"live.energy")
  // The busy table keeps the previous order.
  assert.equal(atTime(song({kickLevel:1}),8000,patch.BUSY)["weather.low"].source,"live.bass")
})

test("rhythmic support approaches its target in elapsed time and resets without borrowing the last song",t=>{
  const read=reader(sheet(full))
  for(const hz of [24,60,120]){
    const out=blank(), step=play(DEFAULT), delta=1/hz
    const feed=(t,target,more={})=>step({...read(t*1000),carried:.125+.375*target},live(t,more),delta,out)
    feed(8,0)
    near(out.front.strength,0)
    feed(8+delta,1)
    near(out.front.strength,1-Math.exp(-2*delta))
    for(let i=2;i<=hz;i++)feed(8+i*delta,1)
    near(out.front.strength,1-Math.exp(-2))
    feed(0,.25,{reset:true})
    near(out.front.strength,.25)
    feed(delta,1,{playing:false})
    near(out.front.strength,.25)
  }
  const out=blank(), step=play(DEFAULT)
  let previous=0
  for(let i=0;i<=300;i++){
    const t=8+i*dt, wanted=i*dt*.1
    step({...read(t*1000),carried:.125+.375*wanted},live(t),dt,out)
    assert.ok(out.front.strength>=previous,"slow drift must not reverse")
    previous=out.front.strength
  }
  assert.ok(.5-previous>.04&&.5-previous<.055,"small measured drift lag: "+(.5-previous))
  t.diagnostic("support lag at a 0.1-per-second ramp: "+(.5-previous).toFixed(4))
  const unchanged=blank(), separate=play(DEFAULT)
  separate({...read(8000),carried:.5},live(8),dt,unchanged)
  near(unchanged.front.strength,1)
  step({...read(13000),carried:.3125},live(13),0,out)
  near(out.front.strength,previous)
});

test("support does not re-scale a fired mark as the next pulse approaches",()=>{
  const read=reader(sheet(full)), out=blank(), step=play(DEFAULT)
  for(let i=-1;i<=30;i++){
    const t=8+i*dt
    step({...read(t*1000),carried:i<=0?.5:.125},live(t),dt,out,cue(i<=0?0:.7))
    if(i===0){assert.equal(out.front.fresh,true); near(out.front.eventStrength,1)}
    if(i>0){
      assert.equal(out.front.fresh,false)
      assert.equal(out.front.eventCount,1)
      near(out.front.eventStrength,1)
    }
  }
  assert.ok(out.front.strength<.4,"the continuously approaching support still drops")
});

test("an unloaded patch leaves Orchard sap at its declared rest even on a live kick",()=>{
  const make=runInNewContext(readFileSync("public/world-clock.js","utf8")+";createMusicFrame")
  const sample=make(), frame=sample("a",0,dt,true,false,{kick:1,low:.2,pres:.5,air:.6},{beat:true,kick:1,snare:.4,swell:.3})
  assert.ok(frame.drives["voyage.wakeKick"].value>0,"the fixture exercises raw kick")
  assert.deepEqual({...frame.drives["orchard.sap"]},{source:null,known:false,value:0})
});

test("each prepared-first bass, air and energy drive falls through to its own live source",()=>{
  const kinds={
    bass:["bloom.lowIntake","choir.low","voyage.wakeLow","pilot.contactBass","flock.flow",
      "orchard.flight","orchard.travel","orchard.glow","weather.low"],
    air:["voyage.waterAir","voyage.wakeAir","orchard.air","weather.air"],
    energy:["voyage.outpostCharge","chase.framing","weather.energy"]
  }
  for(const id of ["palace","orrery","arbor","cetacean","pollinator"]){
    kinds.bass.push(id+".turbulence")
    kinds.air.push(id+".sparkle")
    kinds.energy.push(id+".brightness")
  }
  const read=reader(sheet(full)), song=levels=>ms=>({...read(ms),...levels})
  for(const table of [DEFAULT,patch.CALM]){
    const fed=atTime(song({kickLevel:1,airLevel:0,level:.5}),8000,table)
    const empty=atTime(song({kickLevel:null,airLevel:null,level:null}),8000,table)
    for(const [kind,ids] of Object.entries(kinds)){
      assert.deepEqual(table.filter(row=>row.from[0]==="prepared."+kind).map(row=>row.drive).sort(),ids.sort())
      for(const id of ids){
        assert.equal(fed[id].source,"prepared."+kind,id)
        assert.equal(empty[id].source,"live."+kind,id)
      }
    }
  }
})
