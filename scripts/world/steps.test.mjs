import assert from "node:assert/strict"
import test from "node:test"
import {readSteps,steps} from "../../runtime/world/core/steps.mjs"

const signal=(amplitude,length=12000)=>Int16Array.from({length:length*8},
  (_,i)=>Math.round(amplitude(i/8)*Math.sin(i*Math.PI/20)))
const empty={up:{at:[],size:[]},down:{at:[],size:[]}}

test("an odd-time sustained rise and its mirror land within one frame",()=>{
  const up=steps(signal(t=>t<7370?1300:12000))
  assert.deepEqual(up.down,empty.down)
  assert.equal(up.up.at.length,1)
  assert.ok(Math.abs(up.up.at[0]-7370)<=20)
  assert.deepEqual(up.up.size,[38])
  const down=steps(signal(t=>t<7370?12000:1300))
  assert.deepEqual(down.up,empty.up)
  assert.equal(down.down.at.length,1)
  assert.ok(Math.abs(down.down.at[0]-7370)<=20)
  assert.deepEqual(down.down.size,[38])
})

test("one full-scale click against a steady quiet tone is not a step",()=>{
  const click=signal(()=>1)
  click[7370*8]=32767
  assert.deepEqual(steps(click),empty)
})

test("silence, a constant tone, short audio, and empty audio have empty lanes",()=>{
  for(const pcm of [new Int16Array(),new Int16Array(10000),signal(()=>3500),
    signal(t=>t<200?400:10000,399)])assert.deepEqual(steps(pcm),empty)
})

test("the reader rejects malformed or oversized lanes and owns its snapshot",()=>{
  const read=(at,size)=>readSteps({up:{at,size},down:{at:[],size:[]}},1000)
  for(const [at,size] of [
    [[400,300],[3,6]],[[1000],[6]],[[1,2,3,4,5,6],[1,2,3,4,5,6]],
    [[200],[0]],[[2.5],[3]],[[200],[256]],[[200],[]],
  ])assert.throws(()=>read(at,size),RangeError)
  const input={up:{at:[370],size:[40]},down:{at:[],size:[]}}
  const saved=readSteps(input,1000)
  input.up.at[0]=1
  assert.equal(saved.up.at[0],370)
  assert.ok(Object.isFrozen(saved.up.at))
})

test("score analysis, public validation and isolated optional-part failure keep the lane",async()=>{
  const {analyze,readScore}=await import("../../runtime/world/core/score.mjs")
  const pcm=signal(t=>t<7370?1300:12000), sheet=analyze("a".repeat(64),pcm)
  assert.deepEqual(sheet.steps,steps(pcm))
  assert.deepEqual(readScore(sheet).sheet.steps,sheet.steps)
  const broken=readScore({...sheet,steps:{...sheet.steps,up:{at:[1000,900],size:[30,30]}}})
  assert.deepEqual(broken.dropped,["steps"])
  assert.equal(broken.sheet.steps,undefined)
  assert.deepEqual(broken.sheet.arc,sheet.arc)
  assert.deepEqual(broken.sheet.hits,sheet.hits)
  assert.deepEqual(broken.sheet.tone,sheet.tone)
})
