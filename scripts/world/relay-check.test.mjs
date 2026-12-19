import assert from "node:assert/strict"
import test from "node:test"
import {passage,sightlines} from "./relay-check.mjs"

const sheet={version:1,recording:"f".repeat(64),lifts:[],durationMs:13800,
  hits:{low:{at:[2000,4200,7700,10200,12400],strength:[220,220,220,220,220]},mid:{at:[],strength:[]}}}

test("a rehearsal keeps the recording clock, course, rests and trims without supplying any result",()=>{
  const tape={first:1,tide:true,layout:"shelf",choices:["rest",{path:"far",extend:false,offsetMs:84},"left"]}
  const {start,end,commands,plan}=passage(sheet,tape)
  assert.equal(start,2450)
  assert.equal(end,12620)
  assert.equal(plan.rules,3)
  assert.deepEqual(plan.spans,[2,2,4,3,2])
  assert.deepEqual(commands.map(c=>[c.atMs,c.path,c.extend,c.offsetMs,c.input]),[
    [4200,"rest",true,0,"key"],[7700,"far",false,84,"touch"],[10200,"left",true,0,"key"]])
  assert.equal(passage(sheet,{}).plan.rules,2)
  for(const invalid of [{first:-1},{first:4},{tier:5},{choices:[]},{layout:false},{tide:"yes"},
    {width:1000000},{choices:["sideways"]},{choices:[{path:"left",input:"wheel"}]},
    {choices:[{path:"left",extend:0}]},{hand:[[30,.6,.2],[30,.5,.1]]}])
    assert.throws(()=>passage(sheet,invalid))
})

const capture=()=>{
  const cue={id:"first",atMs:2000}
  const frame=ms=>({ms,cue,look:[0,0,-1],shown:[true,true,true],radii:[22,10,14],
    faces:[[0,-.1,.5],[-.5,.2,.6],[.6,.46,.7]]})
  return {events:[{outcome:"catch",cue,atMs:2050}],frames:[frame(1300),frame(1820),frame(1930)]}
}
test("the physical proof refuses a hidden or clipped bell, a late offer, an overlap and a camera snap",()=>{
  const measure=t=>sightlines(t,360,740)
  const result=measure(capture())
  assert.equal(result.seen,2)
  assert.ok(result.minClearance>70)
  assert.equal(result.maxTurn,0)
  const reject=(alter,reason)=>{
    const trace=capture()
    alter(trace.frames)
    assert.throws(()=>measure(trace),reason)
  }
  reject(rows=>{rows[0].shown[2]=false},/disappeared/)
  reject(rows=>{rows[1].radii[1]=91},/clipped/)
  reject(rows=>{rows[1].faces[2][0]=-.5},/unreadable/)
  reject(rows=>{rows[1].faces[0]=[-.48,.19,.29]},/overlapping/)
  reject(rows=>{rows[1].look=[.5,0,-Math.sqrt(.75)]},/abrupt/)
  reject(rows=>rows.shift(),/no clear preview/)
  reject(rows=>{rows[1].cue=null},/disappeared before/)
})
