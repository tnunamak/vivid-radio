import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {mkdtemp,rm,writeFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import test from "node:test"
import * as arcCore from "../../runtime/world/core/arc.mjs"
import {analyze,readScore,score} from "../../runtime/world/core/score.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import fromFile from "../../recording-score.js"

const recording="a".repeat(64), durationMs=8000, tones=[60,300,1500,6000]
const keys=["kickLevel","lowLevel","presenceLevel","airLevel"]
const view=r=>keys.map(k=>r[k])
const spectra=(rate,signal)=>Int16Array.from({length:rate*durationMs/1000},(_,i)=>Math.round(32767*signal(i/rate)))
const stepped=(hz,t)=>Math.sin(2*Math.PI*hz*t)*(t<4?.009:.009*10**(12/20))
const older=spectra(8000,t=>.03*Math.sin(2*Math.PI*110*t)+stepped(300,t))
const original=analyze(recording,older)
const byteEncoding=p=>Math.round(255*Math.max(0,Math.min(1,(p+100)/100)))
const le=samples=>{
  const b=Buffer.alloc(samples.length*2)
  for(let i=0;i<samples.length;i++)b.writeInt16LE(samples[i],2*i)
  return b
}
const sheetWith=(bands)=>score(recording,durationMs,original.lifts,original.arc,{tone:original.tone,hits:original.hits,bands})

for(const [channel,hz] of tones.entries())test("a 12 dB step at "+hz+" Hz changes only "+keys[channel],()=>{
  const rate=arcCore.BAND_SAMPLE_RATE
  assert.ok(rate>18000,"Nyquist must cover the whole air band")
  const bytes=arcCore.measureBandLevels(spectra(rate,t=>stepped(hz,t)))
  assert.equal(bytes.length,durationMs/500)
  const span=(bytes[12][channel]-bytes[2][channel])*100/255
  assert.ok(Math.abs(span-12)<.55,span+" dB stored step")
  const read=reader(sheetWith(bytes))
  near(read(1000)[keys[channel]],0,.01)
  near(read(6000)[keys[channel]],1,.01)
  near(read(4000)[keys[channel]],.5,.01)
  for(const k of keys.filter((_,i)=>i!==channel))
    assert.ok(Math.abs(read(6000)[k]-read(1000)[k])<.05,k+" cross-talk")
})
const near=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<tolerance,a+" vs "+b)

test("band bytes encode the power mean on the fixed dBFS scale",()=>{
  const {BAND_SAMPLE_RATE:rate,measureBandLevels}=arcCore
  const silent=measureBandLevels(new Int16Array(rate/2))
  assert.deepEqual(silent,[[0,0,0,0]])
  const samples=Int16Array.from({length:rate/2},(_,i)=>Math.round(32767*.1*Math.sin(2*Math.PI*60*i/rate)))
  const bands=measureBandLevels(samples)[0]
  // A full slice of this narrow tone stays in the nine included kick bins.
  // Its RMS power is amplitude²/2, so the band mean divides by nine again.
  const expected=10*Math.log10(.1**2/(2*9))
  near(bands[0]*100/255-100,expected,.55)
})

test("missing or malformed band's bytes cannot change an old reading or remove its other tracks",()=>{
  const pulse={beats:Array.from({length:16},(_,i)=>500*i),bars:[0,4,8,12]}
  const expect=reader({...original,pulse})(1250)
  assert.deepEqual(view(expect),[null,null,null,null])
  const valid=Array.from({length:16},()=>[80,80,80,80])
  const enriched=sheetWith(valid), fresh=reader({...enriched,pulse})(1250)
  const omit=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!keys.includes(k)))
  assert.deepEqual(omit(fresh),omit(expect))
  const hash=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex")
  // The old encoded lanes stay byte-for-byte stable; their playhead interpolation changed.
  const {steps,...legacyScore}=original
  assert.equal(hash(legacyScore),"a771cd868062657dc2ba5766b35596d9a6bcb5f3dd7fd363b3a9adace78ef1ea")
  assert.deepEqual(readScore(original).sheet.steps,steps)
  assert.deepEqual(readScore(enriched).dropped,[])
  assert.deepEqual(readScore(enriched).sheet.bands,valid)
  assert.ok(Object.isFrozen(enriched.bands)&&Object.isFrozen(enriched.bands[0]))
  for(const bad of [valid.slice(2),valid.concat([[80,80,80,80],[80,80,80,80]]),[[0,0,0,0]],
    ...[-1,256,.5,NaN,"7"].map(value=>[[value,80,80,80],...valid.slice(1)])]){
    assert.throws(()=>sheetWith(bad),/band/i)
    const dropped=readScore({...enriched,bands:bad})
    assert.deepEqual(dropped.dropped,["bands"])
    assert.equal(dropped.sheet.bands,undefined)
    for(const k of ["lifts","arc","tone","hits","pulse"])assert.deepEqual(dropped.sheet[k],enriched[k])
  }
  assert.throws(()=>score(recording,durationMs,[],undefined,{bands:valid}),/band/i)
})

test("air can be sounding even when the older narrow arc has no level",()=>{
  const pcm=spectra(arcCore.BAND_SAMPLE_RATE,t=>stepped(6000,t))
  const bands=arcCore.measureBandLevels(pcm), arc=bands.map(()=>[0,0,0,0])
  const read=reader(score(recording,durationMs,[],arc,{bands}))
  assert.equal(read(1000).level,null)
  near(read(1000).airLevel,0,.01)
  near(read(6000).airLevel,1,.01)
})

test("a two-decibel band keeps its readings near the middle, and a constant one is neutral",()=>{
  const bytes=Array.from({length:16},(_,i)=>[byteEncoding(i<8?-80:-78),40,60,80])
  const read=reader(sheetWith(bytes))
  for(let ms=0;ms<8000;ms+=31){
    const levels=view(read(ms))
    assert.ok(levels[0]>=.33&&levels[0]<=.67)
    assert.deepEqual(levels.slice(1),[.5,.5,.5])
  }
  assert.ok(read(800).kickLevel<.4)
  assert.ok(read(6500).kickLevel>.6)
  near(read(4000).kickLevel,.5,.01)
})

function wav(samples,rate){
  const raw=le(samples),wave=Buffer.alloc(raw.length+44)
  wave.write("RIFF"); wave.writeUInt32LE(wave.length-8,4); wave.write("WAVEfmt ",8)
  wave.writeUInt32LE(16,16); wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22)
  wave.writeUInt32LE(rate,24); wave.writeUInt32LE(rate*2,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34)
  wave.write("data",36); wave.writeUInt32LE(raw.length,40); raw.copy(wave,44)
  return wave
}

test("the independent bounded decode preserves original 8 kHz lanes byte for byte",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"jj-band-levels-r091-"))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=join(dir,"original.wav"), rate=24000
  await writeFile(file,wav(spectra(rate,t=>.03*Math.sin(2*Math.PI*110*t)+stepped(300,t)+stepped(6000,t)),rate))
  const base=await fromFile.decode(file)
  const baseline=analyze(recording,Int16Array.from({length:base.length/2},(_,i)=>base.readInt16LE(2*i)))
  const get=fromFile.createScores()
  const start=performance.now(), sheet=await get("fixture_on_disk",file,base,recording)
  assert.equal(sheet.bands,undefined,"the original sheet publishes before enrichment")
  assert.equal(JSON.stringify(sheet),JSON.stringify(baseline))
  const enriched=await eventually(async()=>{const x=await get("fixture_on_disk",file);return x.bands?x:null})
  const {bands,...surviving}=enriched
  assert.equal(JSON.stringify(surviving),JSON.stringify(baseline))
  assert.equal(bands.length,baseline.arc.length)
  assert.ok(reader(enriched)(6000).airLevel>.9)
  assert.equal(await get("fixture_on_disk",file),enriched,"the extra decode is cached with the score")
  t.diagnostic("local 8 s synthetic media: base worker + independent decode and band worker "+(performance.now()-start).toFixed(1)+" ms")
})

test("failed or unaligned optional decode keeps the ordinary worker result",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"jj-band-unaligned-r091-"))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=join(dir,"synthetic"); await writeFile(file,"fixture")
  for(const fault of [null,Buffer.alloc(16001),Buffer.alloc(48000*7+1),Buffer.alloc(48000*7),Buffer.alloc(48000*8-480)]){
    const warned=[]
    const readBands=async(candidate,rate)=>{
      assert.equal(candidate,file); assert.ok(rate>18000)
      if(fault===null)throw Error("fixture optional source unavailable")
      return fault
    }
    const get=fromFile.createScores(async()=>le(older),(_,message)=>warned.push(message),{readBands})
    const sheet=await get("r091_bad_bands",file,undefined,recording)
    assert.deepEqual(sheet,original)
    await eventually(()=>warned.length)
    assert.equal(warned.length,1)
  }
})

async function eventually(check){
  for(let i=0;i<800;i++){
    const x=await check()
    if(x)return x
    await new Promise(resolve=>setTimeout(resolve,5))
  }
  assert.fail("synthetic work did not settle")
}

test("silence and hiss never set the sounding band range or hide live fallback",()=>{
  const span=n=>[n,n,n,n], quiet=byteEncoding(-92), music=byteEncoding(-70)
  const zero=reader(sheetWith(Array.from({length:16},()=>span(0))))
  const hiss=reader(sheetWith(Array.from({length:16},()=>span(quiet))))
  assert.deepEqual(view(zero(1000)),[null,null,null,null])
  assert.deepEqual(view(hiss(1000)),[null,null,null,null])
  const separated=reader(sheetWith(Array.from({length:16},(_,i)=>span(i<4?quiet:i<12?music:0))))
  assert.deepEqual(view(separated(1000)),[0,0,0,0])
  assert.deepEqual(view(separated(4000)),[.5,.5,.5,.5])
  assert.deepEqual(view(separated(7000)),[0,0,0,0])
})

test("a one-slice decode boundary is trimmed or held without changing the old lanes",()=>{
  const bands=Array.from({length:16},(_,i)=>[50+i,60+i,70+i,80+i])
  const short=sheetWith(bands.slice(0,-1)),long=sheetWith([...bands,[0,0,0,0]])
  assert.deepEqual(short.bands,[...bands.slice(0,-1),bands.at(-2)])
  assert.deepEqual(long.bands,bands)
  for(const result of [short,long])assert.deepEqual(result.arc,original.arc)
  assert.throws(()=>sheetWith([...bands,[0,0,0,256]]),/band/i)
})

test("all half-second value lanes are centered and linear on both sides of an interior knot",()=>{
  const arc=[20,60,100,140,180,220].map(v=>[v,v,v,v]), tone=arc.map(([v])=>[v,v])
  const read=reader(score(recording,3000,[{atMs:1000,strength:.5}],arc,{tone,bands:arc}))
  for(const k of ["kickLevel","lowLevel","presenceLevel","airLevel","level","air","change","spark","bass","register","slowRegister"]){
    near(read(1000)[k],(read(750)[k]+read(1250)[k])/2,1e-9)
    near(read(1200)[k],read(1250)[k]-.1*(read(1250)[k]-read(750)[k]),1e-9)
    near(read(1300)[k],read(1250)[k]+.1*(read(1750)[k]-read(1250)[k]),1e-9)
    assert.equal(read(0)[k],read(250)[k])
    assert.equal(read(2999)[k],read(2750)[k])
  }
  assert.equal(read(999).lift.count,0);assert.equal(read(1000).lift.count,1)
})

test("optional decode never occupies the regular queue and a failed lane is retried after cooldown",async t=>{
  const file="package.json",raw=()=>le(older),starts=[]
  let time=1000, warnings=0
  const pending=[]
  const get=fromFile.createScores(async()=>raw(),()=>warnings++,{
    now:()=>time,readBands:async file=>{starts.push(file);return new Promise((resolve,reject)=>pending.push({resolve,reject}))}
  })
  t.after(()=>pending.forEach(x=>x.reject(Error("fixture cleanup"))))
  const original=await get("one",file)
  assert.equal(original.bands,undefined)
  await eventually(()=>pending.length)
  for(let i=0;i<10;i++)assert.equal((await get("other-"+i,file)).bands,undefined)
  assert.equal(starts.length,1)
  pending[0].reject(Error("temporary"))
  await eventually(()=>warnings)
  for(let i=0;i<12;i++)await get("one",file)
  assert.equal(starts.length,1,"polls cannot hammer a broken optional decoder")
  time+=15000
  assert.equal((await get("one",file)).bands,undefined)
  await eventually(()=>pending.length===2)
  pending[1].resolve(le(spectra(24000,t=>stepped(300,t))))
  const final=await eventually(async()=>{const s=await get("one",file);return s.bands?s:null})
  assert.deepEqual(final.arc,original.arc)
  assert.equal(starts.length,2)
})

test("an old optional decode cannot poison the cached sheet for rewritten media",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"jj-band-rewrite-"))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=join(dir,"fixture"), oldRaw=le(older), newRaw=le(new Int16Array(8000))
  await writeFile(file,"old")
  const jobs=[]
  let changed=false,warned=0
  const get=fromFile.createScores(async()=>changed?newRaw.slice():oldRaw.slice(),()=>warned++,{
    readBands:async()=>new Promise(resolve=>jobs.push(resolve))
  })
  const before=await get("changed",file,oldRaw.slice(),recording)
  assert.equal(before.bands,undefined)
  await eventually(()=>jobs.length)
  await writeFile(file,"replacement-wider")
  changed=true
  const current=await get("changed",file,newRaw.slice(),recording)
  assert.equal(current.durationMs,1000)
  jobs[0](le(spectra(24000,t=>stepped(300,t))))
  await eventually(()=>warned)
  assert.equal((await get("changed",file)).bands,undefined)
  await eventually(()=>jobs.length===2)
  jobs[1](Buffer.alloc(48000))
  const latest=await eventually(async()=>{const s=await get("changed",file);return s.bands?s:null})
  assert.deepEqual(latest.bands,[[0,0,0,0],[0,0,0,0]])
  assert.equal(latest.durationMs,1000)
})

test("the first score finishes while a deferred optional decoder is still held",async()=>{
  let held,seen=false
  const get=fromFile.createScores(async()=>le(older),()=>{},{
    readBands:()=>new Promise(resolve=>held=resolve)
  })
  const scorePromise=get("cold","package.json").then(s=>{seen=true;return s})
  await eventually(()=>held)
  const published=seen
  held(le(spectra(24000,t=>stepped(60,t))))
  await scorePromise
  assert.equal(published,true,"a deferred optional decoder may not delay the base score")
})
