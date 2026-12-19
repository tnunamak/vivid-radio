import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"

// Drive the production frame path up to the first scene update. No GL or
// wall clock is involved. A resize stands in for rebuilding the targets.
const source=readFileSync("public/world.js","utf8")
function view({width=374,fixedTier,orchard=false}={}){
  const helpers=source.slice(0,source.indexOf("async function mountWorld"))
  const init=source.slice(source.indexOf("  const scales ="),source.indexOf("  function resize()"))
  const frame=source.slice(source.indexOf("  function frame(now)"),source.indexOf("    if(hand.active)handleHand"))
  const resizes=[]
  const sample=runInNewContext(helpers+init+frame+"return tier;}frame",{
    orchard,innerWidth:width,host:{fixedTier},document:{},lost:false,dropped:0,
    clock:{advance:elapsed=>({elapsed,dropped:0})},resize(){resizes.push(true)}
  })
  return {sample,resizes}
}

test("three stalled frames lower rendering cost even when each takes over a quarter second",()=>{
  for(const gap of [100,230,250,300,450,1000]){
    const {sample,resizes}=view()
    assert.equal(sample(0),2)
    assert.equal(sample(gap),2)
    assert.equal(sample(gap),2)
    assert.equal(sample(gap),0)
    for(let i=0;i<150;i++)assert.equal(sample(gap),0)
    assert.equal(resizes.length,1)
  }
})

test("an isolated stall and tab changes cannot strip detail from an otherwise fluid picture",()=>{
  const {sample,resizes}=view()
  for(const dt of [0,980,17,300,350,0,400,17,900,17,300,320,17,16])assert.equal(sample(dt),2)
  for(let i=0;i<330;i++)assert.equal(sample(16),2)
  assert.equal(resizes.length,0)
})

test("recovery is gradual and stops at the device ceiling",()=>{
  for(const width of [374,1440]){
    const {sample,resizes}=view({width})
    for(let i=0;i<3;i++)sample(300)
    const ceiling=width<700?2:3
    for(let i=0;i<105*(ceiling+1);i++)
      assert.equal(sample(16),Math.min(ceiling,Math.floor((i+1)/105)))
    assert.equal(resizes.length,1+ceiling)
  }
})

test("a fixed film or benchmark ignores the capture speed at every tier",()=>{
  for(const fixedTier of [0,1,2,3]){
    const {sample,resizes}=view({fixedTier})
    for(let i=0;i<320;i++)assert.equal(sample(i<130?360:15),fixedTier)
    assert.equal(resizes.length,0)
  }
})

test("the existing cadence still steps down for a slower ordinary scene and the orchard",()=>{
  for(const orchard of [true,false]){
    const {sample}=view({orchard,width:900})
    const interval=orchard?36:105
    for(let i=1;i<interval;i++)assert.equal(sample(40),2)
    assert.equal(sample(40),1)
  }
})
