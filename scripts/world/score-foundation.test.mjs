import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {mkdtemp,writeFile,rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {readArc,trace} from "../../runtime/world/core/arc.mjs"
import {readPulse} from "../../runtime/world/core/pulse.mjs"
import {readHits,hits} from "../../runtime/world/core/hits.mjs"
import {score,analyze} from "../../runtime/world/core/score.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {liveDirection} from "../../runtime/world/core/live.mjs"
import {createScores} from "../../recording-score.js"

function bursts(ms,gain=1,period=500){
  let seed=3
  return Int16Array.from({length:ms*8},(_,i)=>{
    const pos=i%(period*8),off=period*4,span=Math.min(600,period*3)
    if(pos<span)return Math.round(gain*3000*Math.sin(2*Math.PI*60*pos/8000))
    if(pos>=off&&pos<off+span){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return Math.round(gain*3000*Math.sin(2*Math.PI*1500*(pos-off)/8000)*(2*seed/4294967296-1))
    }
    return 0
  })
}

test("known attacks stay in their band and survive an unclipped gain change",()=>{
  const nominal=hits(bursts(3000)),louder=hits(bursts(3000,2))
  for(const [name,offset] of [["low",0],["mid",250]]){
    const events=nominal[name].at
    assert.equal(events.length,6,name)
    events.forEach((t,i)=>assert.ok(Math.abs(t-i*500-offset)<=20,name+" at "+t))
    assert.deepEqual(louder[name].at,events)
    assert.ok(nominal[name].strength.every(v=>v>=1&&v<=255))
  }
  const held=Int16Array.from({length:8000},(_,i)=>Math.round(4000*Math.sin(2*Math.PI*60*i/8000)))
  assert.ok(hits(held).low.at.length<=1)
  assert.deepEqual(hits(held).mid.at,[])
  assert.deepEqual(hits(new Int16Array(8000)),{low:{at:[],strength:[]},mid:{at:[],strength:[]}})
  assert.deepEqual(readHits(nominal,3000),nominal)
})

test("arc retains its original bands and exposes bass and harmonic register",()=>{
  const pcm=Int16Array.from({length:8000},(_,i)=>Math.round(6000*Math.sin(2*Math.PI*(i<4000?110:880)*i/8000)))
  const arc=trace(pcm)
  assert.deepEqual(arc.map(s=>s.slice(0,4)),[[194,22,127,25],[194,173,72,25]])
  assert.ok(arc[1][5]>arc[0][5])
  assert.ok(arc[0][4]>arc[1][4])
  assert.throws(()=>readArc([[194,22,127,25]],500),RangeError)
  assert.throws(()=>readArc([[0,0,0,0,,0]],500),RangeError)
  const song=analyze("demo",pcm)
  assert.equal(song.pulse,undefined)
  assert.equal(song.arc[0].length,6)
  assert.deepEqual(song.hits,hits(pcm))
})

test("pulse and hit validators reject individual broken shapes and freeze copies",()=>{
  const pulse={beats:[250,750,1250],bars:[0,2],steady:.9}
  const parsed=readPulse(pulse,2000)
  assert.deepEqual(parsed,pulse)
  pulse.beats[0]=10
  assert.equal(parsed.beats[0],250)
  assert.throws(()=>parsed.beats[0]=10,TypeError)
  for(const fields of [{beats:[750,250]},{beats:[-1,500]},{beats:[250,300]},{beats:[0,2000]},
    {beats:[0,500.5]},{beats:[0]},{beats:Array(6001).fill(0)},{bars:[3]},{bars:[2,1]},
    {bars:[1.5]},{steady:1.1},{steady:NaN}]){
    assert.throws(()=>readPulse({beats:[250,750,1250],bars:[0],steady:.9,...fields},2000),RangeError)
  }
  const good={low:{at:[0,500],strength:[1,255]},mid:{at:[],strength:[]}}
  const h=readHits(good,1000)
  assert.deepEqual(h,good);assert.throws(()=>h.low.strength.push(2),TypeError)
  for(const fields of [{at:[500,0]},{at:[-1,500]},{at:[0,49]},{at:[0,1000]},{at:[0,500.5]},
    {strength:[1]},{strength:[0,255]},{strength:[1,256]},{strength:[1.1,255]}]){
    assert.throws(()=>readHits({...good,low:{...good.low,...fields}},1000),RangeError)
  }
})

const digest="a".repeat(64)
const fixture=score(digest,4000,[{atMs:500,strength:.75}],
  [10,20,30,40,50,60,70,80].map(n=>[n,n,n,7,n,n]),{
    pulse:{beats:[250,750,1250,1750,2250,2750,3250,3750],bars:[0,4],steady:.9},
    hits:{low:{at:[750,2750],strength:[255,64]},mid:{at:[1000,2750],strength:[128,255]}}
  })

test("reader brackets exact and fractional events and does not invent a final interval",()=>{
  const at=reader(fixture)
  assert.deepEqual(at(0).beat,{since:Infinity,until:.25,phase:0,last:0,next:1})
  assert.deepEqual(at(750).beat,{since:0,until:.5,phase:0,last:1,next:1})
  assert.deepEqual(at(1000).beat,{since:.25,until:.25,phase:.5,last:1,next:1})
  assert.deepEqual(at(1000).bar,{since:.75,until:1.25,phase:.375,last:1,next:1})
  assert.deepEqual([at(750).inBar,at(750).ofBar,at(750).tempo],[1,4,120])
  assert.deepEqual([at(2250).inBar,at(2250).ofBar],[0,0])
  assert.deepEqual(at(3800).beat,{since:.05,until:Infinity,phase:0,last:1,next:0})
  assert.equal(at(3800).tempo,0)
  const noBars=reader({...fixture,pulse:{...fixture.pulse,bars:[]}})(1000)
  assert.equal(noBars.bar,null)
  assert.equal(noBars.inBar,0)
})

test("reader eases percentile-scaled levels and random-access arcing works without a pulse",()=>{
  const {pulse,...rest}=fixture,at=reader(rest)
  assert.equal(at(0).level,0)
  assert.equal(at(3500).level,1)
  assert.equal(at(125).level,0)
  assert.ok(Math.abs(at(250).level-(15-13.5)/63)<1e-12)
  assert.equal(at(1250).spark,0)
  assert.equal(at(750).beat,null)
  assert.equal(at(2750).low.last,64/255)
  assert.equal(at(2750).density,1.5)
  const times=[2750,0,1510,750,3500]
  const ordered=new Map([...times].sort((a,b)=>a-b).map(t=>[t,at(t)]))
  assert.deepEqual(times.map(t=>at(t)),times.map(t=>ordered.get(t)))
  for(const t of [-1,NaN,Infinity,4000,4001])assert.equal(at(t),null)
})

test("master digest binds pulse, changes invalidate the cache, and invalid input stays optional",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"score-test-"))
  try{
    const file=join(dir,"master.flac"),sidecar=join(dir,"pulse.json"),master=Buffer.from("fixture master bytes")
    await writeFile(file,master)
    const fileHash=createHash("sha256").update(master).digest("hex"),warned=[]
    const read=createScores(async()=>Buffer.alloc(32000),(...args)=>warned.push(args))
    const pulse={file:fileHash,beats:[250,750],bars:[0],steady:.8}
    const put=obj=>writeFile(sidecar,JSON.stringify(obj))
    assert.equal((await read(digest,file)).pulse,undefined)
    await put(pulse)
    assert.deepEqual((await read(digest,file)).pulse,{beats:[250,750],bars:[0],steady:.8})
    await put({...pulse,beats:[250,850]})
    assert.deepEqual((await read(digest,file)).pulse.beats,[250,850])
    await put({...pulse,file:"b".repeat(64)})
    assert.equal((await read(digest,file)).pulse,undefined)
    assert.equal((await read(digest,file)).pulse,undefined)
    assert.equal(warned.length,1)
    await put({...pulse,beats:[750,250]})
    assert.equal((await read(digest,file)).pulse,undefined)
    assert.equal(warned.length,2)
    assert.equal(await read(digest,join(dir,"missing")),null)
  }finally{await rm(dir,{recursive:true,force:true})}
})

test("live reading obeys current selection, clearing and end-of-recording",async()=>{
  let resolve
  const live=liveDirection(id=>id==="good"?new Promise(r=>{resolve=r}):Promise.resolve(null))
  const loading=live.select("good")
  assert.equal(live.reading("good",1),null)
  resolve({id:"good",sheet:fixture})
  await loading
  assert.deepEqual(live.reading("good",1),reader(fixture)(1000))
  assert.equal(live.reading("other",1),null)
  assert.equal(live.reading("good",4),null)
  assert.equal(live.reading("good",NaN),null)
  await live.select("other")
  assert.equal(live.reading("good",1),null)
})

test("dense synthetic three-minute sheet records its real JSON size",()=>{
  const pcm=bursts(180000,1,200),song=analyze("dense",pcm)
  const beats=Array.from({length:360},(_,i)=>i*500),bars=Array.from({length:90},(_,i)=>4*i)
  const sheet=score(song.recording,song.durationMs,song.lifts,song.arc,{hits:song.hits,pulse:{beats,bars,steady:1}})
  assert.ok(sheet.hits.low.at.length>700&&sheet.hits.mid.at.length>700)
  console.log("DENSE SCORE bytes="+Buffer.byteLength(JSON.stringify(sheet))+" low="+sheet.hits.low.at.length+" mid="+sheet.hits.mid.at.length)
})
