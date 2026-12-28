import test from "node:test"
import assert from "node:assert/strict"
import {liveDirection} from "../../runtime/world/core/live.mjs"
import {score} from "../../runtime/world/core/score.mjs"
import {EventEmitter} from "node:events"
import {spawnSync} from "node:child_process"
import {createLane, createScores} from "../../recording-score.js"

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


test("personal songs share the one worker with the radio, and the two take turns",{timeout:60000},async()=>{
  const lane=createLane(), order=[], reads=[], book=name=>createScores(file=>new Promise(done=>{order.push(name);reads.push(done)}),()=>{},{lane}), radio=book("radio"), own=book("own"), file="package.json"
  const step=()=>new Promise(done=>setImmediate(done)), until=async yes=>{while(!yes())await step()}
  const jobs=[own("a",file)]; await until(()=>reads.length===1)
  jobs.push(own("b",file)); await until(()=>own.waiting===1); jobs.push(radio("c",file)); await until(()=>radio.waiting===1)
  for(let i=0;i<20;i++)await step(); assert.equal(reads.length,1,"never two readings at once")
  for(let i=0;i<3;i++){await until(()=>reads.length===i+1);reads[i](Buffer.alloc(16000))}
  assert.ok((await Promise.all(jobs)).every(sheet=>sheet.durationMs===1000)); assert.deepEqual(order,["own","radio","own"])
  const late=[radio("d",file)]; await until(()=>reads.length===4); late.push(radio("e",file)); await until(()=>radio.waiting===1); late.push(radio("f",file)); await until(()=>radio.waiting===2); late.push(own("g",file)); await until(()=>own.waiting===1)
  for(let i=3;i<7;i++){await until(()=>reads.length===i+1);reads[i](Buffer.alloc(16000))}
  await Promise.all(late); assert.deepEqual(order.slice(3),["radio","own","radio","radio"],"a queue of the radio does not keep a personal song waiting")
})
test("one active worker, eight waiting jobs, shared calls and queued mastering re-decodes",{timeout:120000},async()=>{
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
  // Each request reads the disk before it queues, in no fixed order. Wait
  // until all eight are queued, so the overflow request finds the queue full.
  // A fixed sleep here once let it queue first, and the test waited for ever.
  while(get.waiting<8)await new Promise(resolve=>setImmediate(resolve))
  assert.equal(await get("overflow",file),null)
  assert.equal(reads.length,1)
  reads[0](Buffer.alloc(16000))
  assert.deepEqual(await a,await b)
  for(let i=1;i<=7;i++){
    await until(i+1)
    assert.equal(reads.length,i+1)
    reads[i](Buffer.alloc(16000))
  }
  await until(9)
  assert.equal(pcm.byteLength,16000,"the waiting PCM was not transferred")
  reads[8](Buffer.alloc(16000))
  const result=await master
  assert.equal(result.durationMs,1000)
  assert.deepEqual(await get("a",file),result)
  assert.equal(reads.length,9)
  const immediate=Buffer.alloc(16000)
  assert.deepEqual(await get("idle-master",file,immediate),result)
  assert.equal(immediate.byteLength,0,"the idle lane transfers its own PCM instead of re-decoding")
  assert.equal(reads.length,9)
  assert.ok((await Promise.all(queued)).every(result=>result.durationMs===1000))
})

test("a hung score worker is terminated, and the next recording is served",{timeout:4000},async()=>{
  const workers=[],warnings=[]
  const get=createScores(async()=>Buffer.alloc(16000),(_,warning)=>warnings.push(warning),{
    limitMs:120,
    workerFactory:()=>{
      const worker=Object.assign(new EventEmitter(),{stops:0,terminate(){this.stops++;return Promise.resolve(1)}})
      workers.push(worker)
      if(workers.length>1)setImmediate(()=>worker.emit("message",{sheet}))
      return worker
    }})
  const first=get("hang","package.json")
  while(!workers.length)await new Promise(resolve=>setImmediate(resolve))
  const next=get("next","package.json")
  const [a,b]=await Promise.all([first,next])
  assert.equal(a,null)
  assert.deepEqual(b,sheet)
  assert.deepEqual(workers.map(w=>w.stops),[1,1],"timeout and successful answer both terminate the worker")
  assert.deepEqual(warnings,["Score worker timed out after 120 ms"])
})

test("waiting score jobs release mastering PCM even before the active worker finishes",()=>{
  // An isolated Node process can force collection without a GC switch on the suite.
  const child=spawnSync(process.execPath,["--expose-gc","-e",`
    const assert=require("node:assert/strict"),{EventEmitter}=require("node:events");
    const {setTimeout:delay}=require("node:timers/promises"),{createScores}=require("./recording-score.js");
    (async()=>{
      const workers=[],reads=[],sheet={recording:"fixture",durationMs:1000};
      const get=createScores(async file=>{reads.push(file);return Buffer.alloc(16000)},()=>{},{
        limitMs:5000,workerFactory:()=>{
          const w=Object.assign(new EventEmitter(),{terminate(){}});
          workers.push(w);
          if(workers.length>1)setImmediate(()=>w.emit("message",{sheet}));
          return w;
        }});
      const first=get("active","package.json");
      while(!workers.length)await delay(1);
      let pcm=Buffer.alloc(16000);
      const weak=new WeakRef(pcm),pending=get("queued","package.json",pcm,"unused");
      pcm=null;
      let released=false;
      for(let i=0;i<40;i++){
        await delay(10);global.gc();
        if(!weak.deref()){released=true;break;}
      }
      workers[0].emit("message",{sheet});
      assert.equal(released,true,"queued promise retained the original PCM");
      assert.deepEqual(await first,await pending);
      assert.equal(reads.length,2);
    })().catch(error=>{console.error(error);process.exit(1)});
  `],{encoding:"utf8",timeout:8000})
  assert.equal(child.status,0,child.stderr||child.error?.message)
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

test("the live and rehearsal directions expose identical frozen cue amounts after arbitrary seeks",async()=>{
  const live=liveDirection(async id=>({id,sheet}),"migration")
  await live.select("a")
  const {direction,present}=await import("../../runtime/world/core/direction.mjs")
  const expected=present(direction(sheet,sheet.recording,4500),{manual:false,reduced:false})
  const first=live.sample("a",4.5,false)
  assert.deepEqual(first.cue,expected.cue)
  assert.ok(Object.isFrozen(first.cue))
  for(const t of [7.9,0,3,11,1.6,4.5,4,19])live.sample("a",t,false)
  assert.deepEqual(live.sample("a",4.5,false),first)
  assert.equal(live.sample("a",12,false),null)
})

test("a later fetch adds the band lane without taking the original picture away",async()=>{
  const pending=new Set(),calls=[]
  const plain=score("e".repeat(64),1000,[],[[20,0,0,0],[80,0,0,0]])
  const full={...plain,bands:[[60,60,60,60],[90,90,90,90]]}
  const live=liveDirection(async id=>{
    calls.push(id)
    return {id,sheet:calls.length===1?plain:full}
  },null,{set(fn,ms){assert.equal(ms,15000);pending.add(fn);return fn},clear:fn=>pending.delete(fn)})
  await live.select("a")
  assert.equal(live.reading("a",.75).level,1)
  assert.equal(live.reading("a",.75).kickLevel,null)
  assert.equal(pending.size,1)
  for(const fn of [...pending]){pending.delete(fn);fn()}
  await Promise.resolve()
  assert.equal(live.reading("a",.75).kickLevel,1)
  assert.equal(pending.size,0)
})
