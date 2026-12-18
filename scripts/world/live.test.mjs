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


test("one active worker, eight queued jobs, shared calls and no extra mastering decode",async()=>{
  const reads=[]
  const get=createScores(file=>new Promise(resolve=>{reads.push(resolve)}),()=>{})
  const file="package.json"
  async function until(n){
    while(reads.length<n)await new Promise(resolve=>setImmediate(resolve))
  }
  const a=get("a",file), b=get("a",file)
  await until(1)
  const queued=Array.from({length:7},(_,i)=>get("other"+i,file))
  const pcm=Buffer.alloc(16000), master=get("master",file,pcm)
  // Let all seven metadata reads and the mastering request reach the queue.
  // A later overflow can never jump ahead of requests that are already waiting.
  await new Promise(resolve=>setTimeout(resolve,30))
  assert.equal(await get("overflow",file),null)
  assert.equal(reads.length,1)
  reads[0](Buffer.alloc(16000))
  assert.deepEqual(await a,await b)
  for(let i=1;i<=7;i++){
    await until(i+1)
    assert.equal(reads.length,i+1)
    reads[i](Buffer.alloc(16000))
  }
  const result=await master
  assert.equal(result.durationMs,1000)
  assert.equal(pcm.byteLength,0,"the independently owned PCM buffer must transfer, not copy")
  assert.deepEqual(await get("a",file),result)
  assert.equal(reads.length,8)
  assert.ok((await Promise.all(queued)).every(result=>result.durationMs===1000))
})

test("an unavailable score retries once after fifteen seconds but never on a changed selection",async()=>{
  for(const failure of [null,new Error("temporary")]){
    const pending=new Map(),calls=[]
    const timer={
      set(callback,ms){assert.equal(ms,15000);pending.set(callback,callback);return callback},
      clear(handle){pending.delete(handle)}
    }
    const live=liveDirection(async id=>{
      calls.push(id)
      if(id==="b"||calls.filter(x=>x===id).length>1)return {id,sheet}
      if(failure instanceof Error)throw failure
      return failure
    },null,timer)
    await live.select("a")
    assert.equal(live.reading("a",1),null)
    assert.equal(pending.size,1)
    const retry=[...pending.values()][0];pending.delete(retry);retry()
    await Promise.resolve()
    assert.ok(live.reading("a",1))
    assert.deepEqual(calls,["a","a"])
    await live.select("c")
    const stale=[...pending.values()][0]
    await live.select("b")
    assert.equal(pending.size,0)
    stale()
    assert.deepEqual(calls,["a","a","c","b"])
    assert.equal(live.reading("c",1),null)
  }
})
