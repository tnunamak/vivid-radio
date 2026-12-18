import assert from "node:assert/strict"
import test from "node:test"
import {DRIVES,REST,SEA,UNISON,blank,check,play} from "../../runtime/world/core/patch.mjs"
import {blank as blankReading,reader} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const good=SEA[0]
const edit=(props={},cycle={})=>({...good,...props,cycle:{...good.cycle,...cycle}})
test("validate replayable patch data strictly by the published drive",()=>{
  assert.deepEqual(check(JSON.parse(JSON.stringify(SEA)),DRIVES),SEA)
  assert.deepEqual(check(JSON.parse(JSON.stringify(UNISON)),DRIVES),UNISON)
  assert.deepEqual(check([]),[])
  for(const patch of [
    null,{},[edit({drive:"flap"})],[edit({kind:"cycle"})],[good,good],
    [edit({}, {lane:"beat"})],[edit({}, {shape:"pulse"})],[edit({}, {sizes:[]})],
    [edit({}, {sizes:["tap","tap"]})],[edit({}, {sizes:["half-bar"]})],
    [edit({}, {spread:"random"})],[edit({land:-.001})],[edit({land:1.001})],[edit({land:NaN})],
    [edit({pull:0})],[edit({pull:Infinity})],[edit({pull:61})],
    [Object.create(good)],[{...good,get land(){throw Error("Must never evaluate getters")}}],
  ]) assert.throws(()=>check(patch),RangeError)
  assert.throws(()=>check([good],{stroke:{kind:"scalar",rest:0}}),RangeError)
  const changed=edit({}, {sizes:["tap"]})
  const step=play([changed])
  changed.cycle.sizes.push("bar")
  assert.equal(step(song(120,4)(1000),1,blank()).stroke.count,1)
})
const makePulse=(bpm,meter)=>({beats:Array.from({length:120},(_,i)=>Math.round(i*60000/bpm)),bars:Array.from({length:120/meter},(_,i)=>i*meter)})
const song=(bpm,meter,pulse=makePulse(bpm,meter))=>reader(score("fixture",120000,[],undefined,{pulse}))
const cycle=(out,id)=>out.stroke.cycles.slice(0,out.stroke.count).find(c=>c.id===id)
const circular=(a,b)=>Math.min(Math.abs(a-b),1-Math.abs(a-b))
const within=(got,want,eps=.001)=>assert.ok(Math.abs(got-want)<eps,got+" not near "+want)
test("aligned phases are continuous across a beat and a bar in four, three and six",()=>{
  const readOut=blankReading(),out=blank(),step=play(SEA)
  for(const meter of [4,3,6]){
    const at=song(120,meter)
    const songAt=ms=>step(at(ms,readOut),1/60,out)
    const compare=(event,eventKind)=>{
      songAt(event-.125)
      const before=out.stroke.cycles.slice(0,out.stroke.count).map(c=>[c.id,c.phase])
      songAt(event+.125)
      for(const [id,phase] of before)
        assert.ok(circular(phase,cycle(out,id).phase)<.001,meter+" "+eventKind+" discontinuity in "+id)
    }
    compare(meter*500+500,"beat")
    compare(meter*500,"bar")
    songAt(meter*500)
    assert.equal(cycle(out,"bar").phase,0)
    assert.equal(cycle(out,"bar").taps,meter)
    assert.equal(cycle(out,"two-bars").phase,.5)
    compare(meter*1000,"two bars")
    songAt(meter*1000)
    assert.equal(cycle(out,"two-bars").phase,0)
    if(meter===4){
      assert.equal(cycle(out,"two-taps").phase,0)
      songAt(meter*1000+500)
      assert.equal(cycle(out,"two-taps").phase,.5)
    }else assert.equal(cycle(out,"two-taps"),undefined)
  }
})

test("cycle phases stay continuous at pickup downbeats and when the last tracked bar ends",()=>{
  const step=play(SEA),out=blank(),buffer=blankReading()
  for(const bpm of [120,180])for(const meter of [4,3,6])for(const pickup of [1,2,3]){
    const beats=Array.from({length:48},(_,i)=>Math.round(i*60000/bpm))
    const bars=Array.from({length:4},(_,i)=>pickup+i*meter)
    const at=song(bpm,meter,{beats,bars})
    for(const event of [bars[0],bars.at(-1),bars.at(-1)+meter,bars.at(-1)+2*meter]){
      const before=step(at(beats[event]-.01,buffer),1/60,out).stroke
      const phases=before.cycles.slice(0,before.count).map(c=>[c.id,c.phase])
      const after=step(at(beats[event]+.01,buffer),1/60,out)
      assert.equal(phases.length,after.stroke.count,"same cycles across the downbeat")
      for(const [id,phase] of phases)
        assert.ok(circular(phase,cycle(after,id).phase)<.001,`discontinuous ${id}: ${bpm}/${meter} pickup ${pickup} event ${event}`)
    }
  }
})

test("timing follows the prepared thinned tap rather than raw beat; no meter adds no cycles",()=>{
  const pulse=makePulse(180,4),at=song(180,4,pulse),out=blank(),step=play(SEA)
  step(at(pulse.beats[5]),1/60,out)
  within(cycle(out,"tap").phase,.5)
  within(cycle(out,"tap").period,2/3)
  within(cycle(out,"bar").phase,.25)
  assert.equal(cycle(out,"bar").taps,2)
  step(at(pulse.beats[6]),1/60,out)
  assert.equal(cycle(out,"tap").phase,0)
  assert.equal(cycle(out,"bar").phase,.5)
  assert.equal(cycle(out,"two-taps").phase,.5)
  step(at(pulse.beats[118]),1/60,out)
  within(cycle(out,"tap").period,2/3,.003)
  assert.equal(cycle(out,"bar").taps,2)
  step(song(180,4,{...pulse,bars:[]})(4000),1/60,out)
  assert.equal(out.stroke.count,1)
  assert.equal(cycle(out,"tap").taps,1)
})

test("lock eases; a missing reading, missing tap, or unsteady grid immediately gives free motion",()=>{
  const step=play(SEA),out=blank(),at=song(120,4)
  const on=at(4000)
  assert.equal(on.steady,1)
  step(on,1/60,out)
  assert.ok(0<out.stroke.lock&&out.stroke.lock<1)
  for(let i=0;i<120;i++)step(on,1/60,out)
  assert.ok(out.stroke.lock>.9999)
  for(const absent of [null,reader(score("none",5000,[]))(4000),{...on,steady:0}]){
    step(on,1/60,out)
    assert.ok(out.stroke.lock>0)
    step(absent,1/60,out)
    assert.equal(out.stroke.lock,REST.stroke.lock)
  }
  step(on,1/60,out)
  assert.equal(play([])(on,1/60,out).stroke.lock,0)
})

test("steps reuse the frame, bank and slots even across nulls, meter changes and backward playback",()=>{
  const step=play(UNISON),out=blank(),bank=out.stroke.cycles,slots=bank.slice(),stroke=out.stroke
  const at=song(120,6),at2=song(120,4)
  for(let i=0;i<1000;i++){
    const reading=i%3===0?null:(i%3===1?at:at2)(8000-i)
    assert.equal(step(reading,1/60,out),out)
    assert.equal(out.stroke,stroke)
    assert.equal(out.stroke.cycles,bank)
    for(let j=0;j<slots.length;j++)assert.equal(bank[j],slots[j])
    assert.equal(out.stroke.spread,"unison")
  }
})
