import test from "node:test"
import assert from "node:assert/strict"
import {createScoreRows, alignScore} from "../public/sea/score-rows.js"

const silence = Object.freeze({kick:0,low:0,air:0,pres:0,beat:false,hitKick:0,hitSnare:0,hitSwell:0,build:0,after:0,level:0,intimacy:0,harmonic:0,spark:0,airy:0,gather:0,release:0,hush:0})
const rowsOf = (n, fields = {}) => Array.from({length:n}, (_,i) => Object.freeze({...silence,level:i/n,...fields[i]}))

test("one new row is the original object; merged skipped rows preserve pulses and newest continuous fields", () => {
  const rows = rowsOf(8, {2:{beat:true,kick:.9,hitKick:.8,hitSnare:.7,hitSwell:.6,release:.95,low:.1,after:.4}, 4:{kick:.1,low:.5,air:.6,pres:.7,gather:.8,build:.9,hush:.2,after:.3}})
  const heard = createScoreRows(silence)
  heard.begin(rows,0); assert.equal(heard.take(0),rows[0])
  heard.begin(rows,1); assert.equal(heard.take(1),rows[1])
  heard.begin(rows,4); assert.deepEqual(heard.take(4),{...rows[4],beat:true,kick:.9,hitKick:.8,hitSnare:.7,hitSwell:.6,release:.95})
  assert.equal(heard.take(4),rows[4])
  heard.begin(rows,5); assert.equal(heard.take(5),rows[5])
})

test("no replay on repeated or backdated indices; seek, pause and a span over one second reset", () => {
  const rows=rowsOf(200,{5:{beat:true},6:{beat:true},10:{beat:true},100:{beat:true}})
  const heard=createScoreRows(silence)
  heard.begin(rows,5); assert.equal(heard.take(5),rows[5]); assert.equal(heard.take(5).beat,false)
  heard.begin(rows,6); assert.equal(heard.take(4).beat,false); assert.equal(heard.take(6),rows[6])
  heard.begin(rows,30); heard.take(30); heard.begin(rows,5); assert.equal(heard.take(5),rows[5], "a real backwards audio jump starts a new span")
  heard.reset(); heard.begin(rows,12); assert.equal(heard.take(12),rows[12], "seek or pause merges nothing from before")
  heard.begin(rows,120); assert.equal(heard.take(120),rows[120], "more than one second never replays row 100")
  heard.reset(); const other=rowsOf(200,{121:{beat:true}}); heard.begin(other,122); assert.equal(heard.take(122),other[122], "another song does not merge the old span")
  heard.reset(rows,5); heard.begin(rows,6); assert.equal(heard.take(5).beat,false,"already delivered begin row is not replayed")
})

test("a fuller score of the same song in mid-play loses nothing and repeats nothing, and neither does a place that trembles by a row", () => {
  const some=rowsOf(60,{7:{beat:true},8:{release:1},10:{beat:true}}), fuller=some.map(r=>Object.freeze({...r}))
  const first=createScoreRows(silence); first.begin(some,10)
  assert.deepEqual([7,8,9,10].map(i=>first.take(i)),some.slice(7,11),"the first steps that catch up are what they always were")
  const heard=createScoreRows(silence); heard.begin(some,6); heard.take(6)
  heard.begin(fuller,10); const got=[7,8,9,10].map(i=>heard.take(i))
  assert.deepEqual(got.map(r=>[r.beat,r.release]),[[true,0],[false,1],[false,0],[true,0]])
  heard.begin(some,10); assert.equal(heard.take(10).beat,false,"the same place in other rows is no new beat")
  heard.begin(some,9); assert.equal(heard.take(9).beat,false); heard.begin(some,10); assert.equal(heard.take(10).beat,false)
  heard.begin(some,11); assert.equal(heard.take(11),some[11])
})

test("variable-rate bounded sampling carries each separated synthetic beat and release once", () => {
  let x=7; const random=()=>{x=Math.imul(x,1664525)+1013904223|0;return (x>>>0)/4294967296}
  const fields={}, events=[25,125,225,325,425]
  for(const row of events)fields[row]={release:1,beat:true,hitKick:1}
  const rows=rowsOf(480,fields), heard=createScoreRows(silence)
  let at=0, was=false, releases=0, beats=0
  while(at<rows.length) {
    heard.begin(rows,at); const row=heard.take(at)
    if(row.release>.05&&!was)releases++
    was=row.release>.05; beats+=+row.beat
    if(at===rows.length-1)break
    at=Math.min(rows.length-1,at+1+Math.floor(random()*15))
  }
  assert.equal(releases,events.length); assert.equal(beats,events.length)
})

test("one-second bounded long stall deliberately combines multiple beat pulses into one; returns silence past end", () => {
  const rows=rowsOf(61,{20:{beat:true},40:{beat:true},60:{hitKick:1}})
  const heard=createScoreRows(silence)
  heard.begin(rows,0); heard.take(0)
  heard.begin(rows,60); const merged=heard.take(60); assert.equal(merged.beat,true); assert.equal(merged.hitKick,1)
  heard.begin(rows,61); assert.equal(heard.take(61),silence)
})

test("drift shifts cue and end coordinates without changing their projected audio times", () => {
  let offset=0; const cues=[{t:8},{t:16}], ends={t:30}
  const shift=seconds=>{for(const c of cues)c.t+=seconds;ends.t+=seconds}
  let world=0
  for(let n=1;n<=420;n++) {
    const audio=n/60
    if(n%4===0||n>360) {
      offset=alignScore(audio,world,offset,shift)
      for(let i=0;i<cues.length;i++) assert.ok(Math.abs(cues[i].t+offset-[8,16][i])<1e-9)
      assert.ok(Math.abs(ends.t+offset-30)<1e-9)
      world+=1/60
    }
  }
  assert.ok(Math.abs(7-world-offset)<.12+1/60)
})

test("actual fixed clock plus the merged reader preserves the earlier 1s/4s/20s Listen counterexample", async () => {
  const {readFileSync} = await import("node:fs"), {runInNewContext} = await import("node:vm")
  const clockFactory = runInNewContext(readFileSync("public/world-clock.js","utf8") + "\ncreateWorldClock")
  for (const listen of [1,4,20]) {
    const rows=rowsOf(421,{25:{release:1,beat:true},391:{release:1,beat:true}})
    const heard=createScoreRows(silence), clock=clockFactory()
    let world=0,offset=0,was=false,edges=0,beats=0
    const cues=[25/60,391/60], ends=7
    let shifted=[...cues], end=ends
    for (let i=0;i<=(listen+7)*60;i++) {
      const wall=i/60,a=Math.max(0,wall-listen),virtual=i<=360?i*.25:90+(i-360)
      const {steps}=clock.advance(virtual*1000/60)
      if (steps && wall>=listen) {
        offset=alignScore(a,world,offset,d=>{shifted=shifted.map(t=>t+d);end+=d})
        heard.begin(rows,Math.round(a*60))
        for(let j=0;j<steps;j++){
          const row=heard.take(Math.round((a-(steps-1-j)/60)*60))
          if(row.release>.05&&!was)edges++; was=row.release>.05; beats+=+row.beat
        }
        assert.ok(Math.abs(shifted[0]+offset-cues[0])<1e-9)
        assert.ok(Math.abs(end+offset-ends)<1e-9)
      }
      world+=steps/60
    }
    assert.equal(edges,2,`Listen at ${listen}`)
    assert.equal(beats,2,`Listen at ${listen}`)
    assert.ok(Math.abs(7-world-offset)<.12+4/60)
  }
})

test("actual clock drops backlog during irregular stalls but bounded separated pulses are retained", async () => {
  const {readFileSync} = await import("node:fs"), {runInNewContext} = await import("node:vm")
  const clockFactory = runInNewContext(readFileSync("public/world-clock.js","utf8") + "\ncreateWorldClock")
  const field={}, releaseRows=[60,540,1020,1500], beatRows=Array.from({length:14},(_,i)=>60+i*120)
  for(const at of beatRows)field[at]={beat:true}
  for(const at of releaseRows)field[at]={...field[at],release:1}
  const rows=rowsOf(1681,field), heard=createScoreRows(silence), clock=clockFactory()
  let state=7;const rng=()=>{state=Math.imul(state,1664525)+1013904223|0;return (state>>>0)/4294967296}
  let ms=0, virtual=0, world=0, offset=0, was=false, edges=0, beats=0, dropped=0
  while(ms<=28000) {
    const {steps,dropped:lost}=clock.advance(virtual); dropped+=lost
    const a=ms/1000
    if(steps) {
      offset=alignScore(a,world,offset,()=>{})
      heard.begin(rows,Math.round(a*60))
      for(let j=0;j<steps;j++){
        const r=heard.take(Math.round((a-(steps-1-j)/60)*60))
        if(r.release>.05&&!was)edges++; was=r.release>.05; beats+=+r.beat
      }
      world+=steps/60
    }
    if(ms===28000)break
    const gap=Math.min(28000-ms,rng()<.07?250+Math.floor(rng()*500):16+Math.floor(rng()*9))
    ms+=gap; virtual+=gap*(ms<6000?.12+.88*rng():1)
  }
  assert.ok(dropped>0,"must exercise actual capped clock backlog")
  assert.equal(edges,releaseRows.length)
  assert.equal(beats,beatRows.length)
})

test("music that plays keeps the sea going whatever the browser says of its buffer, and a row that comes twice strikes once",async()=>{
  const score=await import("../public/sea/score-rows.js")
  const media={paused:false,seeking:false,ended:false,readyState:2}
  assert.equal(score.audioRunning(media),true,"an iPhone may say 2 while the song plays");media.seeking=true;assert.equal(score.audioRunning(media),false);media.seeking=false
  media.ended=true;assert.equal(score.audioRunning(media),false)
  const rows=rowsOf(6,{2:{beat:false,hitKick:.9,hitSnare:.6,hitSwell:.5,release:.7}})
  const heard=createScoreRows(silence);heard.begin(rows,2);assert.equal(heard.take(2),rows[2])
  for(const i of [2,1]){const r=heard.take(i);assert.equal(r.hitKick,0);assert.equal(r.hitSnare,0);assert.equal(r.hitSwell,0);assert.equal(r.release,.7)}
  assert.equal(heard.take(3),rows[3])
})
