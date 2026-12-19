import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {mkdtemp,writeFile,rm,symlink,unlink,readFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {readArc,traceBands} from "../../runtime/world/core/arc.mjs"
import {readPulse,fromTimes} from "../../runtime/world/core/pulse.mjs"
import {readHits,hits,maxHits} from "../../runtime/world/core/hits.mjs"
import {score,analyze} from "../../runtime/world/core/score.mjs"
import {reader,blank,tapBeats} from "../../runtime/world/core/reading.mjs"
import {liveDirection} from "../../runtime/world/core/live.mjs"
import {createScores} from "../../recording-score.js"
import {scoreArgs} from "./score.mjs"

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
    const first=name==="low"?1:0 // The first low burst is inside the warm-up.
    assert.equal(events.length,6-first,name)
    events.forEach((t,i)=>assert.ok(Math.abs(t-(i+first)*500-offset)<=20,name+" at "+t))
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
  const {arc,tone}=traceBands(pcm)
  assert.deepEqual(arc,[[194,22,127,25],[194,173,72,25]])
  assert.ok(tone[1][1]>tone[0][1])
  assert.ok(tone[0][0]>tone[1][0])
  assert.throws(()=>readArc([[194,22,127,25,0,0]],500),RangeError)
  assert.throws(()=>readArc([[0,0,,0]],500),RangeError)
  const song=analyze("demo",pcm)
  assert.equal(song.pulse,undefined)
  // An already open version-one reader must keep accepting scores after a deploy.
  const oldAccepts=({version,arc})=>version===1&&arc.every(slice=>slice.length===4)
  assert.equal(oldAccepts(song),true)
  assert.equal(oldAccepts({...song,arc:song.arc.map(slice=>[...slice,0,0])}),false)
  assert.deepEqual(song.tone,tone)
  assert.deepEqual(song.hits,hits(pcm))
})

test("pulse and hit validators reject individual broken shapes and freeze copies",()=>{
  const pulse={beats:[250,750,1250],bars:[0,2]}
  const parsed=readPulse(pulse,2000)
  assert.deepEqual(parsed,pulse)
  pulse.beats[0]=10
  assert.equal(parsed.beats[0],250)
  assert.throws(()=>parsed.beats[0]=10,TypeError)
  for(const fields of [{beats:[750,250]},{beats:[-1,500]},{beats:[250,300]},{beats:[0,2000]},
    {beats:[0,500.5]},{beats:[0]},{beats:Array(6001).fill(0)},{bars:[3]},{bars:[2,1]},
    {bars:[1.5]}]){
    assert.throws(()=>readPulse({beats:[250,750,1250],bars:[0],...fields},2000),RangeError)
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
  [10,20,30,40,50,60,70,80].map(n=>[n,n,n,7]),{
    tone:[10,20,30,40,50,60,70,80].map(n=>[n,n]),
    pulse:{beats:[250,750,1250,1750,2250,2750,3250,3750],bars:[0,4]},
    hits:{low:{at:[750,2750],strength:[255,64]},mid:{at:[1000,2750],strength:[128,255]}}
  })

test("reader brackets exact and fractional events with count and regular phase at the edges",()=>{
  const at=reader(fixture)
  assert.deepEqual(at(0).beat,{since:Infinity,until:.25,phase:.5,count:0})
  assert.deepEqual(at(750).beat,{since:0,until:.5,phase:0,count:2})
  assert.deepEqual(at(1000).beat,{since:.25,until:.25,phase:.5,count:2})
  assert.equal(at(1000).bar,null,"one reported span cannot establish a bar phase")
  const metered=reader(score(digest,8200,[],undefined,{pulse:{beats:Array.from({length:16},(_,i)=>250+i*500),bars:[0,4,8,12]}}))
  assert.deepEqual(metered(1000).bar,{since:.75,until:1.25,phase:.375,count:1})
  assert.deepEqual([metered(750).inBar,metered(750).ofBar,metered(750).tempo],[1,4,120])
  assert.deepEqual([metered(2250).inBar,metered(2250).ofBar],[0,4])
  assert.deepEqual(at(3800).beat,{since:.05,until:Infinity,phase:.1,count:8})
  assert.equal(at(3800).tempo,120)
  const noBars=reader({...fixture,pulse:{...fixture.pulse,bars:[]}})(1000)
  assert.equal(noBars.bar,null)
  assert.equal(noBars.inBar,0)
})

test("reader eases percentile-scaled levels and random-access arcing works without a pulse",()=>{
  const {pulse,...rest}=fixture,at=reader(rest)
  assert.equal(at(0).level,0)
  assert.equal(at(3750).level,1)
  assert.equal(at(125).level,0)
  assert.ok(Math.abs(at(500).level-(15-13.5)/63)<1e-12)
  assert.equal(at(1250).spark,null)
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
    const pulse={file:fileHash,beats:[250,750],bars:[0]}
    const put=obj=>writeFile(sidecar,JSON.stringify(obj))
    assert.equal((await read(digest,file)).pulse,undefined)
    await put(pulse)
    assert.deepEqual((await read(digest,file)).pulse,{beats:[250,750],bars:[0]})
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
  const pcm=bursts(180000,1,200),song=analyze(digest,pcm)
  const beats=Array.from({length:360},(_,i)=>i*500),bars=Array.from({length:90},(_,i)=>4*i)
  const sheet=score(song.recording,song.durationMs,song.lifts,song.arc,{tone:song.tone,hits:song.hits,pulse:{beats,bars}})
  assert.ok(sheet.hits.low.at.length>700&&sheet.hits.mid.at.length>700)
  console.log("DENSE SCORE bytes="+Buffer.byteLength(JSON.stringify(sheet))+" low="+sheet.hits.low.at.length+" mid="+sheet.hits.mid.at.length)
})

test("a malformed optional part does not remove unaffected cues, contour or valid other parts",async()=>{
  const render=async sheet=>{
    const live=liveDirection(async id=>({id,sheet}),"migration")
    await live.select("song")
    return {sample:live.sample("song",1,false),contour:live.contour("song",1),reading:live.reading("song",1)}
  }
  const {tone,pulse,hits,...base}=fixture
  const without=await render(base),full=await render(fixture)
  assert.ok(full.sample);assert.ok(full.contour)
  assert.deepEqual({sample:full.sample,contour:full.contour},{sample:without.sample,contour:without.contour})
  assert.deepEqual(await render({...fixture,pulse:{beats:[750,250],bars:[0]}}),await render({...base,tone,hits}))
  assert.deepEqual(await render({...fixture,pulse:{beats:Array(6001).fill(0),bars:[]}}),await render({...base,tone,hits}))
  assert.deepEqual(await render({...fixture,hits:{low:{at:Array(100).fill(0),strength:Array(100).fill(1)},mid:hits.mid}}),await render({...base,tone,pulse}))
  assert.deepEqual(await render({...fixture,tone:[[1,2]]}),await render({...base,hits,pulse}))
})

test("bar position carries meter outside tracked bar starts; event timing and buffers stay reusable",()=>{
  const beats=Array.from({length:12},(_,i)=>100+i*250)
  const pulse={beats,bars:[0,4,8]}
  assert.deepEqual(tapBeats(pulse),beats.filter((_,i)=>i%2===0))
  assert.deepEqual(tapBeats({...pulse,bars:[]}),beats.filter((_,i)=>i%2===0))
  assert.deepEqual(tapBeats({beats:beats.map(x=>x*2),bars:pulse.bars}),beats.map(x=>x*2))
  const triplets={beats,bars:[0,3,6,9]}
  assert.deepEqual(tapBeats(triplets),beats.filter((_,i)=>i%3===0))
  const make=(pulse,low)=>score(digest,4000,[],undefined,{pulse,hits:{low:{at:low,strength:low.map(()=>180)},mid:{at:[],strength:[]}}})
  const at=reader(make({beats:[...beats,3100],bars:[0,4,8,12]},[170,1090,2170]))
  const out=blank(),low=out.low,beat=out.beat,tap=out.tap
  assert.equal(at(0,out),out)
  assert.equal(out.beat,beat);assert.equal(out.tap,tap);assert.equal(out.low,low)
  assert.deepEqual([out.beat.count,out.beat.phase,out.inBar,out.ofBar],[0,.6,3,4])
  assert.equal(out.mid.since,Infinity);assert.equal(out.mid.until,Infinity)
  assert.deepEqual([out.mid.last,out.mid.next,out.mid.count],[0,0,0])
  assert.deepEqual([out.level,out.air,out.spark,out.bass,out.register],[null,null,null,null,null])
  assert.equal(at(100).steady,1);assert.equal(at(100).carried,3/7)
  assert.equal(at(2850).inBar,3);assert.equal(at(3350).inBar,0)
  assert.equal(at(3350).beat.phase,1);assert.equal(at(3350).tempo,240)
  assert.equal(at(1100,out).tap.count,3);assert.equal(at(599,out).tap.count,1)
  assert.notEqual(at(1100),at(1100))
  const irregular=reader(make({beats:[100,300,600,800,1100,1300,1600,1800,2100],bars:[]},[]))
  assert.equal(irregular(900).steady,0);assert.equal(irregular(900).carried,0)
  const noPulse=reader(score(digest,1000,[]))
  assert.equal(noPulse(400,out).beat,null)
  assert.equal(at(400,out).beat,beat)
  const silent=score(digest,2000,[],[[20,1,1,1],[40,1,1,1],[0,0,0,0],[20,1,1,1]],{tone:[[80,20],[100,120],[0,0],[40,30]]})
  const say=reader(silent)
  assert.equal(say(1000).register,say(1490).register)
  assert.equal(say(999).register,say(1000).register)
})

test("fast taps choose the fastest usable bar divisor, or the nearest rate when none fits",()=>{
  const timed=(bpm,meter,first=0)=>({
    beats:Array.from({length:24},(_,i)=>i*60000/bpm),
    bars:meter?Array.from({length:Math.floor((23-first)/meter)+1},(_,i)=>first+i*meter):[]
  })
  for(const [bpm,meter,keep,first=0] of [[170,4,1],[180,4,2],[200,3,3],[200,5,1],[400,0,4],[240,6,2],[180,4,2,3]]){
    const pulse=timed(bpm,meter,first)
    assert.deepEqual(tapBeats(pulse),pulse.beats.filter((_,i)=>(i-first)%keep===0),`${bpm} bpm / ${meter} beats / pickup ${first}`)
  }
})

test("foreign reading storage fails with a useful message",()=>{
  const read=reader(score(digest,1000,[]))
  for(const invalid of [{},{...blank()},null])
    assert.throws(()=>read(500,invalid),/Reading output must be created with blank\(\)/)
})

test("a quiet concurrent band still hits; a warm-up, DC step and linear fades do not",()=>{
  const n=24000
  const overlap=Int16Array.from({length:n},(_,i)=>{
    const p=i%4000
    return p<600?Math.round(12000*Math.sin(2*Math.PI*60*p/8000)+1500*Math.sin(2*Math.PI*1500*p/8000)):0
  })
  const expected=[500,1000,1500,2000,2500]
  assert.deepEqual(hits(overlap).low.at,expected)
  assert.deepEqual(hits(overlap).mid.at,expected)
  for(const input of [i=>i>=4050?5000:0,...[60,1500].map(hz=>i=>10000*(i/n)*Math.sin(2*Math.PI*hz*i/8000))]){
    assert.deepEqual(hits(Int16Array.from({length:n},(_,i)=>Math.round(input(i)))),
      {low:{at:[],strength:[]},mid:{at:[],strength:[]}})
  }
  const nHits=8001
  const low={at:Array.from({length:nHits},(_,i)=>i*50),strength:Array(nHits).fill(1)}
  assert.equal(maxHits(400001),8001)
  assert.equal(readHits({low,mid:{at:[],strength:[]}},400001).low.at.length,nHits)
  assert.throws(()=>readHits({low,mid:{at:[],strength:[]}},400000),RangeError)
})

test("the short final slice uses its samples, not half a second of implicit silence",()=>{
  const wave=Int16Array.from({length:4400},(_,i)=>Math.round(6000*Math.sin(2*Math.PI*440*i/8000)))
  const {arc,tone}=traceBands(wave)
  assert.equal(arc[1][0],arc[0][0])
  assert.ok(arc[1][3]<arc[0][3])
  assert.ok(tone[1][1]>0)
})

test("tracker times round, sort, prune, snap, and deduplicate instead of inventing beats",()=>{
  assert.deepEqual(fromTimes([1,0.2999,0.1,0.23,0.5099,2,0.999,NaN,-0.0001],
    [1.062,.302,.310,1.072,.8,-.01],2000),{beats:[100,300,510,999],bars:[1,3]})
  assert.throws(()=>fromTimes([0,.1],[],1000),RangeError)
  assert.equal(scoreArgs(["song.flac","--pulse-from","tracker.json"])["pulse-from"],"tracker.json")
  assert.throws(()=>scoreArgs(["song.flac","--pulse-from","tracker.json","--pulse","pulse.json"]),RangeError)
})

test("torn, oversized and symlink sidecars cannot remove the rest of the sheet",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"invalid-pulse-"))
  try{
    const file=join(dir,"master.flac"),sidecar=join(dir,"pulse.json"),elsewhere=join(dir,"elsewhere.json")
    await writeFile(file,"master")
    const fileHash=createHash("sha256").update("master").digest("hex"),warnings=[]
    const get=createScores(async()=>Buffer.alloc(32000),(...args)=>warnings.push(args))
    const base=await get("a",file)
    const valid=JSON.stringify({file:fileHash,beats:[250,750],bars:[0]})
    await writeFile(sidecar,valid.slice(0,-3))
    assert.deepEqual(await get("a",file),base)
    await writeFile(sidecar,Buffer.alloc(256*1024,32))
    assert.deepEqual(await get("a",file),base)
    await unlink(sidecar)
    await writeFile(elsewhere,valid)
    await symlink(elsewhere,sidecar)
    assert.deepEqual(await get("a",file),base)
    assert.ok(warnings.some(x=>String(x).includes("size")))
  }finally{await rm(dir,{recursive:true,force:true})}
})

test("a valid maximum pulse with one number per line survives the byte bound",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"large-pulse-"))
  try{
    const file=join(dir,"master.flac"),sidecar=join(dir,"pulse.json")
    const fileHash=createHash("sha256").update("fixture").digest("hex")
    await writeFile(file,"fixture")
    const beats=Array.from({length:6000},(_,i)=>i*200),bars=beats.map((_,i)=>i)
    const pretty=JSON.stringify({file:fileHash,beats,bars},null,4)
    assert.ok(Buffer.byteLength(pretty)>128*1024)
    await writeFile(sidecar,pretty)
    const get=createScores(async()=>Buffer.alloc(1200000*16))
    assert.equal((await get("a",file)).pulse.beats.length,6000)
  }finally{await rm(dir,{recursive:true,force:true})}
})
