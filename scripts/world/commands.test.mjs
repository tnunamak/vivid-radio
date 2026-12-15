import assert from "node:assert/strict"
import test from "node:test"
import {normalizeCommands} from "./commands.mjs"
import {compareRuns} from "./compare.mjs"

const viewport={width:320,height:512},seed=17,recording="a".repeat(64)
const context={...viewport,seed,recording,seconds:1}
const header={version:2,viewport,seed,recording}
const down={type:"pointerdown",atMs:10,pointerId:1,pointerType:"touch",clientX:45,clientY:98}
const up={...down,type:"pointerup"}
test("gestures require matching context and keep input order within one millisecond",()=>{
  const events=[down,up]
  assert.deepEqual(normalizeCommands({...header,events},context),events)
  assert.throws(()=>normalizeCommands(events,context))
  for(const patch of [{seed:1},{recording:"b".repeat(64)},{viewport:{...viewport,width:512}},
    {events:[up,down]},{events:[down,{...up,pointerType:"pen"}]},
    {events:[down,{type:"blur",atMs:10},up]},{events:[{...down,name:"private"}]}])
    assert.throws(()=>normalizeCommands({...header,events,...patch},context))
})

test("diagnostics report only commands applied through the first failing tick",()=>{
  const sample={time:0,airing:1,flight:"guided",location:[1,2,3],velocity:[0,0,0],yaw:0,beat:0,
    answering:0,follow:null,pitch:0,dist:12,pan:[0,0],cameraPosition:[0,0,0],cameraQuaternion:[0,0,0,1],fov:58,contact:0}
  const report={version:2,summary:{info:{seed},viewport,start:0,warmup:0,seconds:1,fps:15},
    sheet:{recording},commands:[down,{...up,atMs:67}],samples:Array.from({length:15},(_,i)=>({...sample,tick:i*4+1}))}
  const other=structuredClone(report)
  other.samples[0].cameraQuaternion[3]=-1
  assert.equal(compareRuns(report,other),null)
  other.samples[0].answering=1
  assert.equal(compareRuns(report,other).field,"answering")
  assert.equal(compareRuns(report,other,{differentCurrents:true}),null)
  other.samples[1].follow="whale"
  assert.equal(compareRuns(report,other,{differentCurrents:true}).field,"follow")
  other.samples[0].answering=0
  assert.deepEqual(compareRuns(report,other),{tick:5,field:"follow",expected:null,actual:"whale",commands:[down]})
})

test("reaction tapes are anonymous and strict",()=>{
  const reaction={type:"reaction",atMs:5,kind:"heart",group:false}
  assert.deepEqual(normalizeCommands({...header,events:[reaction]},context),[reaction])
  for(const bad of [{kind:"love"},{group:"yes"},{name:"x"},{group:undefined}])
    assert.throws(()=>normalizeCommands({...header,events:[{...reaction,...bad}]},context))
  assert.throws(()=>normalizeCommands([reaction],context))
})
