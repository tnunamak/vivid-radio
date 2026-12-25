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
test("60 Hz timestamp noise keeps one local step per tick",()=>{
  const clock=runtime.createWorldClock()
  for(let i=0;i<=600;i++) {
    const time=211.3+i*1000/60+(i===0?0:i%2?.5:-.5)
    const tick=clock.advance(time)
    if(i) assert.equal(tick.steps,1)
    assert.equal(tick.dropped,0)
  }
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
  const hits={beat:true,kick:1,snare:.4,swell:.3}
  let last
  const bind=live=>{last={...live};return null}
  const next=(time,key="live/a/1",playing=true,reduced=false)=>sample(key,time,1/60,playing,reduced,bands,hits,bind)
  const tick=next(1),signal=last
  hits.beat=false
  hits.kick=0
  bands.kick=0
  assert.ok(Object.isFrozen(tick))
  assert.equal(signal.beat,true)
  assert.equal(signal.kick,1)
  assert.ok(signal.bass>0)
  assert.throws(()=>{tick.count=0})
  next(1.02);assert.equal(last.count,1)
  assert.equal(next(1.04).reset,false)
  next(1.01);assert.equal(last.count,0)
  assert.equal(next(1.82).reset,true)
  assert.equal(next(1.83,"live/a/2").reset,true)
  hits.beat=true
  next(1.84,"live/a/2",false);assert.equal(last.pulse,0)
  next(1.85,"live/a/2",true,true);assert.equal(last.count,0)
})

test("regular attacks settle, a stronger attack or a rest restores contrast without inventing beats",()=>{
  const sample=runtime.createMusicFrame()
  let signals
  const bind=live=>{signals={...live};return null}
  const frame=(i,kick,playing=true,reduced=false)=>{
    sample("a",i/60,1/60,playing,reduced,{kick:.45,low:.2,pres:.2,air:.1},{beat:kick>0,kick,snare:0,swell:0},bind)
    return signals
  }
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
  assert.equal(sample.observedBeatCount(),8)
  assert.ok(frame(300,.8).accent>steady.accent*2)
  assert.equal(frame(301,1,false).accent,0)
  assert.equal(frame(302,1,true,true).accent,0)
  assert.equal(frame(0,0).accent,0)
})

test("one frozen music frame carries freshly computed live drives, including fallback during lazy load",async()=>{
  const {blank,play,LEGACY}=await import("../../runtime/world/core/patch.mjs")
  const legacy=play(LEGACY), out=blank()
  const one=runtime.createMusicFrame(), two=runtime.createMusicFrame()
  let boot
  const bound=live=>legacy(null,live,1/60,out)
  const tap=live=>{boot=live;return null}
  for(let i=0;i<600;i++){
    const track=i<400?"a":"b",time=i===280?2:i/60,beat=i%18===0
    const bands={kick:.2+(i%13)/20,pres:.25,air:.3,low:.2}
    const hits={beat,kick:.07+(i%9)/12,snare:0,swell:0}
    const loading=one(track,time,1/60,i%79!==0,false,bands,hits,tap)
    const ready=two(track,time,1/60,i%79!==0,false,bands,hits,bound)
    assert.equal(Object.isFrozen(ready),true)
    assert.equal(ready.drives,out)
    assert.equal(ready.drives.pace.value,boot.bass)
    assert.equal(ready.drives.front.fresh,boot.beat)
    assert.equal(ready.drives.front.strength,boot.accent)
    assert.equal(ready.drives.palace.strength,boot.pulse)
    assert.equal(loading.drives.front.strength,ready.drives.front.strength)
    assert.equal(loading.drives.palace.strength,ready.drives.palace.strength)
    assert.equal(loading.drives.pace.value,ready.drives.pace.value)
    assert.deepEqual(Object.keys(loading.drives).sort(),Object.keys(ready.drives).sort())
    for(const id of Object.keys(ready.drives)){
      if(id==="orchard.sap"){
        assert.deepEqual({...loading.drives[id]},{source:null,known:false,value:0},"boot sap rests "+i)
        assert.equal(ready.drives[id].source,"live.kick","explicit legacy sap remains a kick "+i)
        assert.equal(ready.drives[id].value,boot.kick)
        continue
      }
      const shape=value=>JSON.stringify(value,Object.keys(value).concat(["id","phase","period","taps"]).sort())
      assert.equal(shape(loading.drives[id]),shape(ready.drives[id]),"legacy drive "+id+" tick "+i)
    }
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
    sample("synthetic",time,1/60,true,false,{kick:kick(time),pres:.25,air:.3,low:.2},
      {beat:i%30===0,kick:kick(time),snare:0,swell:0},live=>{
        const reading=read(time*1000,buffer)
        legacy(reading,live,1/60,liveOut)
        return fresh(reading,live,1/60,preparedOut)
      })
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

test("synthetic slow levels and attack comparisons keep wide replacements off established live paths",async t=>{
  const {SOURCES}=await import("../../runtime/world/core/patch.mjs")
  const {blank:blankReading,reader}=await import("../../runtime/world/core/reading.mjs")
  const {score}=await import("../../runtime/world/core/score.mjs")
  const kick=time=>.25+.16*Math.sin(time*1.3)+.34*Math.exp(-12*(time%0.5))
  const air=time=>.21+.08*Math.sin(time*2.1)
  const signal=time=>({kick:kick(time),low:.2,pres:.25,air:air(time)})
  const arc=Array.from({length:24},(_,i)=>{
    const average=key=>Array.from({length:30},(_,j)=>signal(i/2+j/60)[key]).reduce((a,b)=>a+b)/30
    return [Math.round(255*(average("kick")+average("low")+average("air"))/3),Math.round(255*average("air")),30,0]
  })
  const at=Array.from({length:24},(_,i)=>i*500)
  const strength=Array.from({length:24},(_,i)=>Math.round(255*(.52+.35*(1+Math.sin(i*.7))/2)))
  const read=reader(score("fixture",12000,[],arc,{hits:{low:{at,strength},mid:{at:[],strength:[]}}})), browser=runtime.createMusicFrame()
  const pairs={slow:["live.slow","level"],air:["live.air","air"],energy:["live.energy","level"],kick:["live.kick","low"],accent:["live.accent","low.accent"]}
  const samples=Object.fromEntries(Object.keys(pairs).map(key=>[key,[[],[]]]))
  const buffer=blankReading()
  for(let i=0;i<720;i++){
    const time=i/60, beat=i%30===0
    browser("fixture",time,1/60,true,false,signal(time),
      {beat,kick:strength[Math.floor(i/30)]/255*Math.exp(-7*(i%30)/60),swell:0,snare:0},m=>{
        const r=read(time*1000,buffer)
        if(i>=120)for(const [key,[live,prepared]] of Object.entries(pairs)){
          const p=SOURCES[prepared].read(r,m)
          samples[key][0].push(SOURCES[live].read(r,m))
          samples[key][1].push(typeof p==="number"?p:p.last*(SOURCES[prepared].gain??1)*Math.exp(-(key==="accent"?5.5:7)*p.since))
        }
        return null
      })
  }
  const round=n=>+n.toFixed(3)
  const describe=xs=>({range:round(Math.max(...xs)-Math.min(...xs)),
    travel:round(xs.slice(1).reduce((total,x,i)=>total+Math.abs(x-xs[i]),0))})
  for(const [key,traces] of Object.entries(samples)){
    const [native,prepared]=traces.map(describe)
    t.diagnostic(`${key}: live ${JSON.stringify(native)}; prepared ${JSON.stringify(prepared)}`)
    assert.ok(prepared.range>0&&native.range>0)
    if(["slow","air","energy"].includes(key))assert.ok(prepared.range>2*native.range,"normalized score is not a drop-in gain")
    if(key==="kick")assert.ok(Math.abs(prepared.range-native.range)<.05)
    if(key==="accent")assert.ok(prepared.travel<native.travel*1.5&&prepared.travel>native.travel*.5)
  }
})

test("the picture frame and its copies contain no raw music, including at lazy binding",()=>{
  const sample=runtime.createMusicFrame(),seen=[]
  const bands={kick:1,low:.2,pres:.5,air:.6},hits={beat:true,kick:1,snare:.4,swell:.3}
  const bind=signals=>{seen.push(signals);return null}
  const first=sample("recording",0,1/60,true,false,bands,hits,bind)
  const second=sample("recording",1/60,1/60,true,false,bands,hits,bind)
  assert.equal(seen[0],seen[1],"only the private binder scratch is reused")
  assert.equal(seen[0].time,1/60)
  assert.equal(seen[0].snare,.4)
  assert.ok(first!==second&&Object.isFrozen(first)&&Object.isFrozen(second))
  const expected=["drives","playing","recording","reduced","reset","time","track"]
  for(const frame of [first,second]){
    assert.deepEqual(Reflect.ownKeys(frame).sort(),expected)
    for(const key of ["bass","beat","pulse","count","accent","kick","snare","shimmer","swell","level","relay","live","signals"])
      assert.equal(Reflect.get({...frame},key),undefined,key)
    assert.equal(frame.drives["migration.glowAccent"].value,.4)
  }
})

test("boot landmark pulses and carried cycle samples cannot alias one another",async()=>{
  const {blank}=await import("../../runtime/world/core/patch.mjs")
  const sample=runtime.createMusicFrame()
  const {drives:boot}=sample("a",0,1/60,true,false,{kick:1,low:.2,pres:.5,air:.6},{beat:true,kick:1,snare:.4,swell:.3})
  const names=["palace","orrery","arbor","cetacean","pollinator"]
  assert.equal(new Set(names.map(name=>boot[name])).size,names.length)
  const palace=boot.palace.sample(12)
  assert.equal(palace.count,1)
  assert.equal(palace.since,0)
  assert.equal(boot.orrery.sample.legacyState.count,0)
  assert.equal(boot.cetacean.sample(12).level,1)
  assert.equal(Object.keys(boot.arbor).includes("sample"),false)
  const next=blank()
  boot["shoal.breath"].cycles[0].phase=.42
  runtime.carryBootDrives(next,boot)
  assert.equal(next["shoal.breath"].cycles[0].phase,.42)
  assert.notEqual(next["shoal.breath"].cycles,boot["shoal.breath"].cycles)
  assert.notEqual(next["shoal.breath"].cycles[0],boot["shoal.breath"].cycles[0])
  next["shoal.breath"].cycles[0].phase=.9
  assert.equal(boot["shoal.breath"].cycles[0].phase,.42)
})
