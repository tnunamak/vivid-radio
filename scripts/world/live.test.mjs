import test from "node:test"
import assert from "node:assert/strict"
import {liveDirection} from "../../runtime/world/core/live.mjs"
import {score} from "../../runtime/world/core/score.mjs"
import {createScores} from "../../recording-score.js"

const sheet=score("d".repeat(64),20000,[{atMs:4000,strength:1}])

test("a late join sees the current phrase, a manual camera stays put and a seek leaves no tail",async()=>{
  const live=liveDirection(async id=>({id,sheet}))
  await live.select("a")
  const release=live.sample("a",4.6,false)
  assert.ok(release.light>0 && release.flock>0 && release.lens>0)
  assert.deepEqual(live.sample("a",4.6,true),{...release,lens:0})
  assert.equal(live.sample("b",4.6,false),null)
  assert.equal(live.sample("a",12,false),null)
  assert.ok(live.sample("a",3,false).flock<0)
  assert.deepEqual(live.sample("a",4.6,false),release)
})

test("old loads cannot replace the new song or a later replay of the same song",async()=>{
  const answers=[]
  const live=liveDirection(()=>new Promise(resolve=>answers.push(resolve)))
  const first=live.select("a"), second=live.select("b"), replay=live.select("a")
  answers[2]({id:"a",sheet})
  await replay
  answers[1]({id:"b",sheet})
  answers[0]({id:"a",sheet:{...sheet,lifts:[]}})
  await Promise.all([first,second])
  assert.ok(live.sample("a",4.6,false).light>0)
  await live.select("")
  assert.equal(live.sample("a",4.6,false),null)
})

test("wrong recordings, bad scores and unavailable analysis leave live audio in charge",async()=>{
  for(const response of [null,{id:"x",sheet},{id:"a",sheet:{...sheet,version:2}},
      {id:"a",sheet:{...sheet,lifts:[{atMs:4000,strength:4}]}},new Error("offline")]){
    const live=liveDirection(async()=>{if(response instanceof Error)throw response;return response})
    await live.select("a")
    assert.equal(live.sample("a",4.6,false),null)
  }
})

test("one shared decode, one archive job at a time, no extra decode on mastering",async()=>{
  let reads=0, finish
  const get=createScores(()=>{reads++;return new Promise(resolve=>{finish=resolve})})
  const file="package.json", raw=Buffer.alloc(16000)
  const a=get("a",file), b=get("a",file)
  assert.equal(await get("other",file),null)
  const master=await get("master",file,raw)
  assert.equal(master.durationMs,1000)
  finish(raw)
  assert.deepEqual(await a,await b)
  assert.deepEqual(await get("a",file),master)
  assert.equal(reads,1)
})
