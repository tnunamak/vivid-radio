import {liveDirection} from "../../runtime/world/core/live.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import {trace,readArc,composeArc} from "../../runtime/world/core/arc.mjs"
import {arrange} from "../../runtime/world/core/migration.mjs"

test("pitch changes carry information independent of loudness",()=>{
  const pcm=Int16Array.from({length:16000},(_,i)=>Math.round((i<4000?7000:14000)*Math.sin(2*Math.PI*(i<8000?440:660)*i/8000)))
  const frames=trace(pcm)
  assert.ok(frames[1][0]>frames[0][0])
  assert.ok(frames[1][2]<5 && frames[2][2]>230 && frames[3][2]<5)
  assert.deepEqual(readArc(frames,2000),frames)
  assert.throws(()=>readArc(frames,1500))
  for(const v of [256,-1,NaN,.5,"3"])assert.throws(()=>readArc([[0,v,0,0,0,0]],500))
})
test("build before the rise, settle afterwards and recover the same phrase on seek",()=>{
  const read=composeArc(Array.from({length:80},(_,i)=>[i>=30&&i<55?240:40,90,45,25,0,0]))
  const before=read(12)
  assert.ok(before.build>.8 && before.intimacy>read(20).intimacy)
  assert.ok(read(30).after>.8 && read(39).after===0)
  assert.deepEqual(read(12),before)
  assert.equal(read(40),null)
  assert.equal(composeArc(),null)
})
test("reserve a single crossing for a strong interior crest, allow a quiet song to abstain",()=>{
  const visitors=strength=>[...arrange({durationMs:60000,recording:"a",lifts:[1000,17000,39000,58000].map((atMs,i)=>({atMs,strength:i===1?strength*.85:strength}))})].filter(([,v])=>v.visitor).map(([ms])=>ms)
  assert.deepEqual(visitors(.9),[39000])
  assert.deepEqual(visitors(.15),[])
})

test("a late join hears the contour between events and a track change clears it",async()=>{
  const sheet={version:1,recording:"a".repeat(64),durationMs:12000,lifts:[],
    arc:Array.from({length:24},(_,i)=>[i*10,0,0,0,0,0])}
  const live=liveDirection(async id=>id==="live"?{id,sheet}:null,"migration")
  await live.select("live")
  assert.equal(live.sample("live",9,false),null)
  assert.deepEqual(live.contour("live",9),composeArc(sheet.arc)(9))
  assert.equal(live.contour("live",12),null)
  await live.select("next")
  assert.equal(live.contour("live",9),null)
  assert.equal(live.contour("next",9),null)
})
