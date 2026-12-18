import test from "node:test"
import assert from "node:assert/strict"
import {seal,openCheckpoint,differences} from "./checkpoint.mjs"

function recording(){
  const report={version:2,sheet:{recording:"a".repeat(64)},commands:[{atMs:200,code:"KeyW",down:true}],
    summary:{start:0,seconds:1,warmup:0,fps:15,tier:0,variant:"directed",encounter:"eclipse",
      viewport:{width:320,height:512},info:{seed:17}},
    tape:[{time:0,pitch:.2}],samples:Array.from({length:15},(_,i)=>({
      tick:1+4*i,cursor:Number(i>=3),pixelHash:"0".repeat(64),targets:[],music:{bass:.1},gpu:4
    }))}
  report.checkpoint=seal(report,200)
  return JSON.parse(JSON.stringify(report))
}

test("the checkpoint binds the input history, score, settings and expected continuation",()=>{
  for(const change of [
    r=>r.tape[0].pitch=.3,r=>r.commands[0].code="KeyA",r=>r.sheet.recording="b".repeat(64),
    r=>r.summary.info.seed++,r=>r.summary.viewport.width++,r=>r.samples[3].targets.push({id:"other"}),
    r=>r.samples[4].music.bass++,r=>r.samples.at(-1).pixelHash="1".repeat(64)
  ]){
    const report=recording()
    change(report)
    assert.throws(()=>openCheckpoint(report),/digest mismatch/)
  }
  const report=recording()
  report.samples[3].gpu++
  assert.equal(openCheckpoint(report),200)
  report.samples[3].cursor=0
  assert.throws(()=>openCheckpoint(report),/Incomplete/)
})

test("the first change names pixel and picking differences independently of timings",()=>{
  const a=recording().samples[3]
  assert.deepEqual(differences(a,{...a,gpu:1}),[])
  assert.deepEqual(differences(a,{...a,targets:[{id:"other"}],pixelHash:"f".repeat(64)}),["targets","pixelHash"])
})

test("a new checkpoint binds the chosen patch while earlier checkpoints still open",()=>{
  const report=recording()
  assert.equal(openCheckpoint(report),200)
  report.summary.patch="sea"
  report.checkpoint=seal(report,200)
  assert.equal(openCheckpoint(report),200)
  report.summary.patch="unison"
  assert.throws(()=>openCheckpoint(report),/digest mismatch/)
})
