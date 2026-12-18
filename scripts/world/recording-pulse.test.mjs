import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,mkdir,readFile,writeFile,rm,readdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {test} from "node:test";
import {createRecordingPulse} from "../../recording-pulse.js";
import {createScores} from "../../recording-score.js";
import {attachPulse} from "../../runtime/world/core/score.mjs";

const digest=raw=>createHash("sha256").update(raw).digest("hex");
const reply=(status,value,headers={})=>({status,json:async()=>value,headers:{get:key=>headers[key]}});
const available=()=>reply(200,{data:{workflows:[{id:"music.analyze.beats"}]}});
const analyzed=()=>reply(200,{duration_seconds:2,beats:[.1,.6,1.1,1.6],downbeats:[.1]});
const success=()=>reply(200,{job_id:"job_1",status:"succeeded",results:[{output:"analysis"}]});
const queued=(status="queued")=>reply(202,{job_id:"job_1",status});

function fakeClock(){
  let now=1000;
  const timers=new Map();
  return {now:()=>now,set:(fn,ms)=>{const id={};timers.set(id,{fn,at:now+ms});return id;},clear:id=>timers.delete(id),
    run(ms){
      const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      assert.ok(next,"scheduled timer");
      assert.equal(next[1].at-now,ms);
      now=next[1].at;timers.delete(next[0]);next[1].fn();
    },soon:()=>Math.min(...[...timers.values()].map(t=>t.at-now))};
}
async function until(check){
  for(let i=0;i<1000;i++){
    if(check())return;
    await new Promise(resolve=>setTimeout(resolve,1));
  }
  assert.fail("condition never became true");
}
async function fixture(t,ids=["a"]){
  const dir=await mkdtemp(join(tmpdir(),"pulse-wiring-"));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  const location=new Map();
  for (const id of ids) {
    const sub=join(dir,id);
    await mkdir(sub);
    const file=join(sub,"audio.wav");
    await writeFile(file,id);
    location.set(id,{file,durationSec:2});
  }
  const calls=[], logs=[], clock=fakeClock();
  const side=(id,name="pulse.json")=>join(dirname(location.get(id).file),name);
  const build=({responses=[],queue=[],archive=ids,files,enabled=true,apiKey="fixture-key",list,locate}={})=>{
    let open=0;
    const worker=createRecordingPulse({enabled,apiKey,gatewayBase:"https://test.invalid",
      clock,files,logger:message=>logs.push(message),durationMs:async()=>2000,
      list:list??(include=>({queue,...(include?{archive}:{})})),locate:locate??(id=>location.get(id)),
      fetch:async (url,options)=>{
        assert.equal(++open,1);
        try {
          const route=new URL(url).pathname;
          calls.push({route,...options});
          const value=responses.shift();
          assert.ok(value,"unexpected gateway request "+route);
          return typeof value==="function"?await value(options):value;
        }finally{open--;}
      }});
    return worker;
  };
  const step=async(worker,ms,phase)=>{clock.run(ms);await until(()=>worker.status().phase===phase);};
  return {dir,location,calls,logs,clock,side,build,step};
}

test("immediate success keeps exactly the three score keys and invalidates a prepared score",async t=>{
  const f=await fixture(t);
  const file=f.location.get("a").file;
  const scores=createScores(async()=>Buffer.alloc(32000),()=>{});
  assert.equal((await scores("a",file)).pulse,undefined);
  const worker=f.build({responses:[available(),success(),analyzed()]});
  worker.note("a");
  worker.start();
  await f.step(worker,0,"gap");
  const written=JSON.parse(await readFile(f.side("a"),"utf8"));
  assert.deepEqual(Object.keys(written),["bars","beats","file"]);
  assert.deepEqual(attachPulse({durationMs:2000},written,digest("a")).pulse,{beats:[100,600,1100,1600],bars:[0]});
  const warmed=await scores("a",file);
  assert.deepEqual(warmed.pulse,{beats:[100,600,1100,1600],bars:[0]});
  assert.equal(f.calls[1].headers.Prefer,"wait=60");
  // A retry must start a new job: a stable key would replay a failed one.
  assert.equal(f.calls[1].headers["Idempotency-Key"],undefined);
  assert.equal(f.calls[1].body.get("inputs"),"{}");
  assert.equal(await f.calls[1].body.get("audio").text(),"a");
  assert.deepEqual(f.calls.map(c=>c.route),["/gateway/v1/workflows","/gateway/v1/workflows/music.analyze.beats/run","/gateway/v1/media/jobs/job_1/results/analysis"]);
  await f.step(worker,3000,"idle");
  assert.equal(f.clock.soon(),Infinity);
});

test("runs a single job through two polls before running the next recording",async t=>{
  const f=await fixture(t,["older","newer","queued","noted"]);
  const worker=f.build({queue:["queued"],archive:["newer","older"],responses:[
    available(),queued(),queued("running"),success(),analyzed(),
    success(),analyzed(),success(),analyzed(),success(),analyzed(),
  ]});
  worker.note("noted");worker.start();
  f.clock.run(0);
  await until(()=>f.calls.length===2&&f.clock.soon()===2000);
  f.clock.run(2000);
  await until(()=>f.calls.length===3&&f.clock.soon()===2000);
  await f.step(worker,2000,"gap");
  for(let i=0;i<3;i++)await f.step(worker,3000,"gap");
  await f.step(worker,3000,"idle");
  const uploads=f.calls.filter(c=>c.method==="POST");
  assert.deepEqual(await Promise.all(uploads.map(c=>c.body.get("audio").text())),["noted","queued","newer","older"]);
  assert.deepEqual(f.calls.slice(2,5).map(c=>c.route),["/gateway/v1/media/jobs/job_1","/gateway/v1/media/jobs/job_1","/gateway/v1/media/jobs/job_1/results/analysis"]);
});

test("absence and authorization recheck on ten minutes; authorization logs once",async t=>{
  const f=await fixture(t);
  const worker=f.build({responses:[reply(200,[]),reply(401,{}),reply(403,{}),available(),success(),analyzed()]});
  worker.start();
  await f.step(worker,0,"absent");
  assert.deepEqual(f.calls.map(call=>call.route),["/gateway/v1/workflows"]);
  await f.step(worker,600000,"auth");
  await f.step(worker,600000,"auth");
  assert.equal(f.logs.length,1);
  assert.equal(f.calls.length,3);
  await f.step(worker,600000,"gap");
  assert.equal(worker.status().written,1);
});

test("a removed run route checks discovery again before uploading",async t=>{
  const f=await fixture(t);
  const worker=f.build({responses:[available(),reply(404,{}),reply(200,[]),available(),success(),analyzed()]});
  worker.start();
  await f.step(worker,0,"absent");
  await f.step(worker,600000,"absent");
  assert.equal(f.calls.filter(c=>c.method==="POST").length,1);
  await f.step(worker,600000,"gap");
  assert.equal(f.calls.filter(c=>c.method==="POST").length,2);
});

test("retryable failures back off, honor Retry-After, cap and reset after success",async t=>{
  const f=await fixture(t,["a","b"]);
  const failure=reply(200,{job_id:"job_1",status:"failed",failure:{retryable:true,message:"not public"}});
  const worker=f.build({responses:[available(),reply(503,{}),reply(429,{},{"Retry-After":"75"}),failure,
    ()=>{throw Error("not public");},failure,failure,failure,success(),analyzed(),failure]});
  worker.start();
  await f.step(worker,0,"retry");
  for(const gap of [30000,75000,120000,240000,480000,900000])await f.step(worker,gap,"retry");
  await f.step(worker,900000,"gap");
  await f.step(worker,3000,"retry");
  assert.equal(f.clock.soon(),30000);
  assert.deepEqual(f.logs,[]);
});

test("run timeout and the poll and result deadlines are bounded",async t=>{
  const f=await fixture(t);
  let aborted=0;
  const hang=({signal})=>new Promise((_,reject)=>signal.addEventListener("abort",()=>{aborted++;reject(Error("aborted"));},{once:true}));
  const worker=f.build({responses:[available(),hang,queued(),...Array.from({length:89},()=>queued("running")),success(),hang]});
  worker.start();
  f.clock.run(0);
  await until(()=>f.calls.length===2&&f.clock.soon()===90000);
  await f.step(worker,90000,"retry");
  assert.equal(aborted,1);
  f.clock.run(30000);
  await until(()=>f.calls.length===3&&f.clock.soon()===2000);
  for(let i=0;i<89;i++){
    f.clock.run(2000);
    await until(()=>f.calls.length===i+4&&f.clock.soon()===2000);
  }
  await f.step(worker,2000,"retry");
  f.clock.run(60000);
  await until(()=>f.calls.length===94&&f.clock.soon()===30000);
  await f.step(worker,30000,"retry");
  assert.equal(aborted,2);
});

test("skip survives restart, a known duration or size can avoid upload, and a new master is checked",async t=>{
  const f=await fixture(t,["long","large","a","b","c","d"]);
  f.location.get("long").durationSec=361;
  const stat=await import("node:fs/promises").then(fs=>fs.stat);
  const files={stat:async file=>file===f.location.get("large").file?{size:32*1024*1024+1,isFile:()=>true}:stat(file)};
  const rejected=reply(200,{job_id:"job_1",status:"failed",failure:{retryable:false}});
  let worker=f.build({files,responses:[available(),reply(413,{}),reply(422,{}),rejected,success(),reply(200,{beats:[.1],downbeats:[]})]});
  worker.start();
  await f.step(worker,0,"gap");
  for(let i=0;i<5;i++)await f.step(worker,3000,"gap");
  await f.step(worker,3000,"idle");
  assert.equal(worker.status().skipped,6);
  assert.deepEqual(JSON.parse(await readFile(f.side("long","pulse-skip.json"),"utf8")),{file:digest("long"),reason:"too_long"});
  assert.deepEqual(JSON.parse(await readFile(f.side("large","pulse-skip.json"),"utf8")),{file:digest("large"),reason:"too_large"});
  assert.equal(f.calls.filter(c=>c.method==="POST").length,4);
  worker=f.build({archive:["a"]});worker.start();
  await f.step(worker,0,"gap");await f.step(worker,3000,"idle");
  assert.equal(f.calls.filter(c=>c.method==="POST").length,4);
  await writeFile(f.location.get("a").file,"new master");
  const remastered=f.build({archive:["a"],responses:[available(),success(),analyzed()]});
  remastered.start();
  await f.step(remastered,0,"gap");await f.step(remastered,3000,"idle");
  assert.equal(f.calls.filter(c=>c.method==="POST").length,5);
  const existing=f.build({archive:["a"]});existing.start();
  await f.step(existing,0,"gap");
  assert.equal(existing.status().existing,1);
  assert.equal(f.calls.filter(c=>c.method==="POST").length,5);
});

test("throw before atomic rename never exposes a partial sidecar or throws into station calls",async t=>{
  const f=await fixture(t);
  const worker=f.build({responses:[available(),success(),analyzed()],files:{rename:async()=>{throw Error("inert fault");}}});
  assert.doesNotThrow(()=>worker.note("a"));
  assert.doesNotThrow(()=>worker.start());
  await f.step(worker,0,"retry");
  await assert.rejects(readFile(f.side("a")), {code:"ENOENT"});
  assert.deepEqual(await readdir(dirname(f.side("a"))),["audio.wav"]);
  const disabled=f.build({apiKey:"",list:()=>{throw Error("not called");}});
  assert.doesNotThrow(()=>disabled.start());
  assert.doesNotThrow(()=>disabled.note("a"));
  assert.equal(disabled.status().phase,"disabled");
});

test("a song whose own analysis keeps failing waits behind the other songs",async t=>{
  const f=await fixture(t,["stuck","fine"]);
  const failure=reply(200,{job_id:"job_1",status:"failed",failure:{retryable:true}});
  const worker=f.build({archive:["stuck","fine"],responses:[available(),failure,success(),analyzed(),failure]});
  worker.start();
  await f.step(worker,0,"retry");
  await f.step(worker,30000,"gap");
  // The other song got its beat on the next attempt; the stuck one is asked again only after it.
  assert.deepEqual(JSON.parse(await readFile(f.side("fine"),"utf8")).beats,[100,600,1100,1600]);
  await assert.rejects(readFile(f.side("stuck"),"utf8"),{code:"ENOENT"});
  await f.step(worker,3000,"retry");
  assert.equal(worker.status().last.id,"stuck");
  assert.equal(await f.calls.at(-1).body.get("audio").text(),"stuck");
});
