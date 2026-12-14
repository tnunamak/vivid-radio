import assert from "node:assert/strict"
import test from "node:test"
import {branchCommands, checkpointIndex} from "./branch.mjs"

const viewport={width:320,height:512},seed=17,recording="a".repeat(64)
const context={...viewport,seed,recording,seconds:2}
const header={version:2,viewport,seed,recording}
const p=(type,atMs,pointerId,x=1)=>({type,atMs,pointerId,pointerType:"touch",clientX:x,clientY:2})

test("checkpoint index requires an aligned sample with one after it",()=>{
  assert.equal(checkpointIndex(0,30,1),0)
  assert.equal(checkpointIndex(500,30,2),15)
  assert.equal(checkpointIndex(1000,15,2),15)
  assert.equal(checkpointIndex(1900,20,2),38)
  for(const args of [[-1,30,1],[1.5,30,1],[10,30,1],[1000,30,1],[1967,30,2],[0,25,1],[0,30,0],[0,30,61],[0,30,1.5],["0",30,1]])
    assert.throws(()=>checkpointIndex(...args),RangeError,JSON.stringify(args))
  assert.throws(()=>checkpointIndex(2000,60,2))
})

test("branching cancels an active two-finger gesture and does not mutate",()=>{
  const events=[p("pointerdown",10,1),p("pointerdown",20,2),p("pointermove",30,1,5),p("pointercancel",50,1),{atMs:80,code:"KeyW",down:true}]
  const input=structuredClone(events),tail=[p("pointermove",60,1)]
  assert.deepEqual(branchCommands(events,40,tail,context).map(e=>e.atMs),[10,20,30,60])
  assert.throws(()=>branchCommands(events,50,[p("pointermove",60,2)],context))
  assert.throws(()=>branchCommands(events,60,[p("pointermove",70,2)],context))
  const out=branchCommands(events,30,[p("pointermove",40,2,9),p("pointerup",50,1),p("pointerup",60,2)],context)
  assert.deepEqual(out.map(e=>e.atMs),[10,20,30,40,50,60])
  assert.deepEqual(events,input)
  assert.notEqual(out[0],events[0])
})

test("held pointers may move after the boundary; bad tails are rejected",()=>{
  const events=[p("pointerdown",10,1),p("pointerup",90,1)]
  const out=branchCommands({...header,events},10,[p("pointermove",11,1,7)],context)
  assert.deepEqual(out,[events[0],p("pointermove",11,1,7)])
  for(const tail of [[p("pointermove",10,1)],[p("pointermove",5,1)],[p("pointermove",11,1.5)],[{...p("pointermove",11,1),x:1}],
    [p("pointermove",3000,1)],[p("pointermove",12,1),p("pointermove",11,1)],[p("pointermove",11,9)],"x",[null]])
    assert.throws(()=>branchCommands(events,10,tail,context),undefined,JSON.stringify(tail))
  assert.throws(()=>branchCommands(events,-1,[],context))
  assert.throws(()=>branchCommands({...header,events},10,[],{...context,seed:1}))
})

test("no tail returns the validated original as a new array",()=>{
  const events=[p("pointerdown",10,1),p("pointerup",90,1)]
  const out=branchCommands({...header,events},10,undefined,context)
  assert.deepEqual(out,events)
  assert.notEqual(out,events)
  assert.deepEqual(branchCommands(events,10,undefined,context),events)
  assert.throws(()=>branchCommands([p("pointerup",10,1)],10,undefined,context))
})
