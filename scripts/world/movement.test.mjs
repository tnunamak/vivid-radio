import assert from "node:assert/strict"
import {test} from "node:test"
import {cast} from "../../runtime/world/core/cast.mjs"
import {momentsFor} from "../../runtime/world/core/direction.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {play,blank,DEFAULT,CALM} from "../../runtime/world/core/patch.mjs"
import sections from "../../public/section-timeline.js"

const sheet={
  version:1,recording:"f".repeat(64), durationMs:48000,
  arc:Array.from({length:96},(_,i)=>i<24?[130,140,0,30]:i<48?[212,40,0,100]:i<72?[160,178,0,60]:[220,93,0,118]),
  tone:Array.from({length:96},(_,i)=>i<24?[25,140]:i<48?[190,35]:i<72?[20,165]:[105,93]),
  lifts:[{atMs:12300,strength:1},{atMs:36000,strength:.62}],
  steps:{up:{at:[12040,36080],size:[32,20]},down:{at:[23980],size:[22]}}
}
const observe=(s=sheet,sections)=>{
  const at=cast(s,undefined,sections), read=reader(s)
  return t=>at(t,read(t)).movement
}
test("a recording with no lyrics or grid has an approach, one landing with the visitor and a changed register",()=>{
  const at=observe(), crest=momentsFor(sheet).find(m=>m.crest)
  assert.equal(crest.cueMs,12040)
  assert.equal(at(3000).draw,0)
  assert.ok(at(10500).draw>at(9000).draw)
  assert.equal(at(12039).arrival.until,.001)
  assert.equal(at(12040).arrival.since,0)
  assert.equal(at(12040).arrival.last,1)
  assert.equal(at(12040).draw,1)
  assert.ok(at(12240).draw<.45)
  assert.equal(at(13000).draw,0)
  assert.equal(at(12040).register,at(11000).register)
  assert.ok(at(15000).register<at(11000).register-.3)
  assert.equal(at(22000).register,at(15000).register)
  assert.ok(at(30000).register>at(22000).register+.3)
  assert.ok(at(36080).arrival.last<.8)
})

test("measured entrances hold their ground and a returning section remembers its first register",()=>{
  const lyrics="[Verse]\na\n[Chorus]\nb\n[Verse]\nc\n[Chorus]\nd"
  const timings=[1,12.04,24,36.08].map((start,i)=>({start,text:"abcd"[i],measured:true}))
  const timed=sections.sectionsOf(lyrics,{durationSec:48,timings})
  assert.ok(timed.every(s=>s.measured))
  const at=observe(sheet,timed)
  assert.equal(at(15000).register,at(43000).register)
  assert.equal(at(7000).register,at(30000).register)
  assert.notEqual(at(15000).register,at(30000).register)
  const guessed=sections.sectionsOf(lyrics)
  assert.ok(guessed.every(s=>!s.measured))
  assert.deepEqual(observe(sheet,guessed)(43000),observe()(43000))
})

test("a mid-verse crest has a gesture but cannot move the verse or anticipate the next section's register",()=>{
  const places=[
    {kind:"verse",measured:true,start:0,end:.5,lift:0},
    {kind:"chorus",measured:true,start:.5,end:1,lift:.8}
  ]
  const at=observe(sheet,places)
  assert.equal(at(12040).arrival.last,1)
  assert.equal(at(16000).register,at(8000).register)
  assert.equal(at(24000).register,at(8000).register)
  const close=observe(sheet,[{...places[0],end:13/48},{...places[1],start:13/48}])
  assert.equal(close(12040).arrival.last,1)
  assert.equal(close(13000).register,close(8000).register)
  assert.ok(close(15000).register<close(8000).register-.3)
})

test("a silent or bare recording promises no arrival and a seek cannot resurrect a spent gesture",()=>{
  const silent={...sheet,lifts:[],steps:undefined,arc:sheet.arc.map(()=>[0,0,0,0])}
  assert.equal(observe(silent)(12000),null)
  assert.equal(observe({...silent,arc:undefined,tone:undefined})(12000),null)
  const at=observe()
  for(const t of [42000,12020,36080,500,11980,12040,30200])assert.deepEqual(at(t),observe()(t))
})

test("the score reaches only the chosen water, and reducing motion clears every link",()=>{
  const read=reader(sheet), at=cast(sheet), out=blank(), step=play(DEFAULT)
  const sample=(time,options={},tick=step)=>{
    const r=read(time)
    tick(options.reduced?null:r,{time:time/1000,playing:true,reset:false,...options},1/60,out,null,null,options.reduced?null:at(time,r))
    return out
  }
  for(let ms=9000;ms<12040;ms+=10)sample(ms)
  assert.ok(out["water.draw"].value>.98)
  assert.equal(sample(12040)["water.arrival"].fresh,true)
  assert.equal(sample(13000,{reset:true})["water.arrival"].fresh,false)
  const silent=frame=>{
    for(const key of ["water.draw","water.arrival","water.register"])assert.equal(frame[key].source,null)
  }
  silent(sample(14500,{reduced:true}))
  silent(sample(14500,{},play(CALM)))
})
