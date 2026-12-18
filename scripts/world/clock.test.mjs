import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"

const runtime=vm.createContext({})
vm.runInContext(readFileSync("public/world-clock.js","utf8"),runtime)

test("a minute of travel takes the same number of steps, including uneven frame intervals",()=>{
  for(const fps of [15,24,30,50,60,90,120,144]){
    const clock=runtime.createWorldClock()
    let n=0
    for(let i=0;i<=60*fps;i++){
      const {dt,steps,dropped}=clock.advance(211.3+i*1000/fps)
      assert.equal(dropped,0)
      if(dt>0)n+=steps
    }
    assert.equal(n,3600)
  }
  const clock=runtime.createWorldClock()
  clock.advance(0)
  const steps=[4,22,28,45,55,87,100].map(t=>clock.advance(t).steps)
  assert.equal(steps.reduce((a,b)=>a+b),6)
})
test("a stalled tab has a bounded recovery and a visibility change never teleports",()=>{
  const clock=runtime.createWorldClock()
  assert.equal(clock.advance(0).dt,0)
  const stall=clock.advance(10000)
  assert.equal(stall.steps,4)
  assert.equal(stall.dropped,596)
  assert.equal(clock.advance(10001).steps,0)
  clock.reset()
  assert.equal(clock.advance(40000).dt,0)
  assert.equal(clock.advance(39999).dt,0)
  assert.throws(()=>clock.advance(NaN))
})
test("a tick owns its signals independent of analyser buffers, pauses and other airings",()=>{
  const sample=runtime.createMusicFrame()
  const bands={kick:1,low:.2,pres:.5,air:.6}
  const hits={beat:true,kick:1,snare:.4,shimmer:.5,swell:.3}
  const next=(time,key="live/a/1",playing=true,reduced=false)=>sample(key,time,1/60,playing,reduced,bands,hits)
  const tick=next(1)
  hits.beat=false
  hits.kick=0
  bands.kick=0
  assert.ok(Object.isFrozen(tick))
  assert.equal(tick.beat,true)
  assert.equal(tick.kick,1)
  assert.ok(tick.bass>0)
  assert.throws(()=>{tick.count=0})
  assert.equal(next(1.02).count,1)
  assert.equal(next(1.04).reset,false)
  assert.equal(next(1.01).count,0)
  assert.equal(next(1.82).reset,true)
  assert.equal(next(1.83,"live/a/2").reset,true)
  hits.beat=true
  assert.equal(next(1.84,"live/a/2",false).pulse,0)
  assert.equal(next(1.85,"live/a/2",true,true).count,0)
})

test("regular attacks settle, a stronger attack or a rest restores contrast without inventing beats",()=>{
  const sample=runtime.createMusicFrame()
  const frame=(i,kick,playing=true,reduced=false)=>sample("a",i/60,1/60,playing,reduced,
    {kick:.45,low:.2,pres:.2,air:.1},{beat:kick>0,kick,snare:0,shimmer:0,swell:0})
  const first=frame(0,.8)
  let steady
  for(let i=1;i<=180;i++)steady=frame(i,i%30?0:.8)
  assert.equal(steady.count,7)
  assert.ok(steady.accent<first.accent*.5)
  for(let i=181;i<210;i++)frame(i,0)
  const accent=frame(210,1)
  assert.ok(accent.accent>steady.accent*2)
  let prior=accent
  for(let i=211;i<300;i++){
    const tick=frame(i,0)
    assert.ok(tick.accent<prior.accent)
    prior=tick
  }
  assert.equal(prior.count,8)
  assert.ok(frame(300,.8).accent>steady.accent*2)
  assert.equal(frame(301,1,false).accent,0)
  assert.equal(frame(302,1,true,true).accent,0)
  assert.equal(frame(0,0).accent,0)
})

test("one frozen music frame carries freshly computed live drives, including fallback during lazy load",async()=>{
  const {blank,play,LEGACY}=await import("../../runtime/world/core/patch.mjs")
  const legacy=play(LEGACY), out=blank()
  const one=runtime.createMusicFrame(), two=runtime.createMusicFrame()
  const bound=live=>legacy(null,live,1/60,out)
  for(let i=0;i<600;i++){
    const track=i<400?"a":"b",time=i===280?2:i/60,beat=i%18===0
    const bands={kick:.2+(i%13)/20,pres:.25,air:.3,low:.2}
    const hits={beat,kick:.07+(i%9)/12,snare:0,shimmer:0,swell:0}
    const loading=one(track,time,1/60,i%79!==0,false,bands,hits)
    const ready=two(track,time,1/60,i%79!==0,false,bands,hits,bound)
    assert.equal(Object.isFrozen(ready),true)
    assert.equal(ready.drives,out)
    assert.equal(ready.drives.pace.value,loading.bass)
    assert.equal(ready.drives.front.fresh,loading.beat)
    assert.equal(ready.drives.front.strength,loading.accent)
    assert.equal(ready.drives.palace.strength,loading.pulse)
    assert.equal(loading.drives.front.strength,ready.drives.front.strength)
    assert.equal(loading.drives.palace.strength,ready.drives.palace.strength)
    assert.equal(loading.drives.pace.value,ready.drives.pace.value)
  }
})

test("prepared bass changes the shape, rather than flattening a varying song into a constant",async t=>{
  const {blank,play,DEFAULT,LEGACY}=await import("../../runtime/world/core/patch.mjs")
  const {blank:blankReading,reader}=await import("../../runtime/world/core/reading.mjs")
  const {score}=await import("../../runtime/world/core/score.mjs")
  const kick=t=>.25+.16*Math.sin(t*1.3)+.34*Math.exp(-12*(t%0.5))
  const arc=Array.from({length:24},()=>[180,100,30,50])
  const tone=arc.map((_,i)=>[Math.round(255*Array.from({length:30},(_,j)=>kick(i/2+j/60)).reduce((a,b)=>a+b,0)/30),0])
  const read=reader(score("fixture",12000,[],arc,{tone})), buffer=blankReading()
  const liveOut=blank(),preparedOut=blank(),legacy=play(LEGACY),fresh=play(DEFAULT),sample=runtime.createMusicFrame()
  const livePace=[],preparedPace=[]
  for(let i=0;i<720;i++){
    const time=i/60
    const music=sample("synthetic",time,1/60,true,false,{kick:kick(time),pres:.25,air:.3,low:.2},
      {beat:i%30===0,kick:kick(time),snare:0,shimmer:0,swell:0})
    const reading=read(time*1000,buffer)
    legacy(reading,music,1/60,liveOut)
    fresh(reading,music,1/60,preparedOut)
    if(i>60){livePace.push(liveOut.pace.value);preparedPace.push(preparedOut.pace.value)}
  }
  const describe=xs=>({range:Math.max(...xs)-Math.min(...xs),
    travel:xs.slice(1).reduce((total,x,i)=>total+Math.abs(x-xs[i]),0)})
  const prior=describe(livePace),prepared=describe(preparedPace)
  assert.ok(prepared.range>prior.range,"prepared song range must not collapse")
  assert.ok(prepared.travel>0,"prepared motion keeps changing")
  assert.ok(preparedPace.some((value,i)=>Math.abs(value-livePace[i])>.4),"the control catches an accidental live-first row")
  t.diagnostic("Synthetic bass; live "+JSON.stringify(prior)+", prepared "+JSON.stringify(prepared))
})
