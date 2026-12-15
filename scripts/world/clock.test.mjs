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
