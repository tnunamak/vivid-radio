const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const http = require("node:http"), net = require("node:net");
const {spawn, spawnSync, execFileSync} = require("node:child_process");
const {setTimeout: delay} = require("node:timers/promises");

const hasFlock = process.platform === "linux" && spawnSync("flock", ["--help"]).status === 0;
const stopped = child => child.exitCode !== null || child.signalCode !== null
  ? Promise.resolve() : new Promise(resolve => child.once("exit", resolve));
const quietEnv = {PATH:process.env.PATH, NODE_ENV:"test", WORLD_PULSE:"0", WORLD_SCORES:"0",
  LIBRARY_LOOKUP:"off", MUSIC_SEARCH_URL:"http://127.0.0.1:9", JAM_SONGWRITER:"off", IDLE_QUEUE_TARGET:"0"};
const childLogs = child => {
  const logs = {text:""};
  child.stdout?.on("data", chunk => { logs.text += chunk; });
  child.stderr?.on("data", chunk => { logs.text += chunk; });
  return logs;
};
async function until(fn, label, ms=10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const result = await fn(); if (result) return result;
    await delay(35);
  }
  throw Error("Timed out: " + label);
}
const cleanups = new WeakMap();
function cleanup(t) {
  if (cleanups.has(t)) return cleanups.get(t);
  const owned = {children:[],roots:[]};
  cleanups.set(t,owned);
  t.after(async () => {
    // Stop the fronts before removing their lock inode or volume, also on failure.
    for (const child of owned.children.toReversed()) if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
    await Promise.race([Promise.all(owned.children.map(stopped)), delay(28000, undefined, {ref:false})]);
    for (const child of owned.children) if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    await Promise.all(owned.children.map(stopped));
    for (const root of owned.roots) fs.rmSync(root,{recursive:true,force:true});
  });
  return owned;
}
function tmp(t) {
  const root = fs.mkdtempSync(path.join("/tmp", "jam-front-"));
  cleanup(t).roots.push(root);
  return root;
}
function cleanupChild(t, child) { cleanup(t).children.push(child); }
const socketAllowed = async t => {
  const root = tmp(t), file = path.join(root,"probe.sock");
  const probe = net.createServer();
  const refusal = await new Promise(resolve => {
    probe.once("error", resolve);
    probe.listen(file, () => probe.close(() => resolve(null)));
  });
  if (refusal && ["EPERM","EACCES","EAFNOSUPPORT"].includes(refusal.code)) {
    t.skip("Unix socket unavailable: " + refusal.code); return false;
  }
  if (refusal) throw refusal;
  return true;
};

test("the kernel admits a successor only after the lock owner dies", {skip:!hasFlock && "Linux flock unavailable"}, async t => {
  const root = tmp(t), lock = path.join(root,"station.lock");
  // Test-only red control. The normal implementation has no no-lock mode.
  const start = () => {
    const script = "console.log('entered'); setInterval(()=>{},1000)";
    const child = process.env.FRONT_TEST_NO_LOCK === "1"
      ? spawn(process.execPath, ["-e",script]) : spawn("flock",["-F",lock,process.execPath,"-e",script]);
    cleanupChild(t,child);return {child,logs:childLogs(child)};
  };
  const old = start();
  await until(()=>old.logs.text.includes("entered"),"first entered");
  const next = start();
  await delay(200);
  assert.equal(spawnSync("flock",["-n",lock,"true"]).status,1,"kernel reports exclusive lock held");
  assert.doesNotMatch(next.logs.text,/entered/,"successor cannot enter");
  old.child.kill("SIGKILL");await stopped(old.child);
  await until(()=>next.logs.text.includes("entered"),"successor entered after death");
  assert.equal(spawnSync("flock",["-n",lock,"true"]).status,1);
});

const ID = "a".repeat(16);
const bytes = Buffer.from(Array.from({length:256},(_,i)=>i)); // opaque bytes, not audio
function seed(root, recording=false) {
  const dir=path.join(root,"tracks",ID);
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"audio.flac"),bytes);
  fs.writeFileSync(path.join(dir,"meta.json"),JSON.stringify({id:ID,title:"Fixture",file:"audio.flac",durationSec:600}));
  const now=Date.now(), state={current:{id:ID,startedAt:now-2000},lastSeen:now,queue:[]};
  if(recording){
    state.directive={at:now,text:"fixture request",by:"fixture",open:true,readingVersion:6,influence:0};
    state.unfinished={at:now,text:"fixture request",id:"b".repeat(16),attempt:"c".repeat(16),
      song:{title:"Fixture take",caption:"Fixture",lyrics:"[Instrumental]",tags:["fixture"],templates:[],duration:65}};
  }else fs.writeFileSync(path.join(root,"maintenance.json"),JSON.stringify({owner:"fixture",until:now+600000}));
  fs.writeFileSync(path.join(root,"state.json"),JSON.stringify(state));return state;
}
async function front(t,root,{gateway="http://127.0.0.1:9",cwd=__dirname}={}) {
  const child=spawn(process.execPath,["front.js"],{cwd,env:{...quietEnv,DATA_DIR:root,PORT:"0",AZIZAM_BASE:gateway,AZIZAM_API_KEY:"fixture",QUEUE_TARGET:"1"}});
  const logs=childLogs(child);cleanupChild(t,child);
  const port=await until(()=>/front listening on :(\d+)/.exec(logs.text)?.[1], "front port");
  const url="http://127.0.0.1:"+port;
  const read=async(route,init)=>fetch(url+route,{signal:AbortSignal.timeout(4000),...init});
  const healthy=()=>read("/healthz").then(r=>r.status===200,()=>false);
  return {child,logs,url,read,healthy};
}
const backends = f => spawnSync("ps",["-o","pid=,args=","--ppid",String(f.child.pid)],{encoding:"utf8"}).stdout.trim().split("\n").map(line=>line.trim().split(/\s+/)).filter(parts=>path.basename(parts[1] || "")==="node" && parts.slice(2).join(" ")==="server.js").map(parts=>Number(parts[0]));
const stationOwner = f => backends(f).length === 1 ? backends(f)[0] : undefined;
const post = (f,route,body,listener)=>f.read(route,{method:"POST",headers:{"content-type":"application/json","x-jam-listener":listener},body:JSON.stringify(body)});
const stateOnDisk = root => JSON.parse(fs.readFileSync(path.join(root,"state.json")));

for (const hard of [false,true]) test(`two real fronts hand off likes and retunes under ${hard?"SIGKILL":"SIGTERM"}`, {skip:!hasFlock && "Linux flock unavailable",timeout:40000}, async t=>{
  if(!await socketAllowed(t))return;
  const root=tmp(t), initial=seed(root), a=await front(t,root);
  await until(a.healthy,"old healthy");
  const old=await until(()=>stationOwner(a),"old owns lock"), b=await front(t,root);
  await until(b.healthy,"successor health through old owner");
  assert.equal(backends(b).length,0,"new server.js is not running");
  assert.equal(spawnSync("flock",["-n",path.join(root,"station.lock"),"true"]).status,1);
  const range=await b.read("/audio/"+ID+"?replay=1",{headers:{range:"bytes=3-8"}});
  assert.equal(range.status,206);assert.equal(range.headers.get("content-range"),"bytes 3-8/256");
  assert.equal(range.headers.get("content-length"),"6");assert.deepEqual(Buffer.from(await range.arrayBuffer()),bytes.subarray(3,9));
  const answered=[];
  for(let i=0;i<4;i++){
    const listener="fixture-listener-"+String(i).padStart(4,"0");
    assert.equal((await post(i%2?a:b,"/api/likes",{id:ID,liked:true},listener)).status,200);
    answered.push(listener);
  }
  const tuned=await post(b,"/api/retune",{text:"fixture request",by:"fixture"},"fixture-listener-tune");
  assert.equal(tuned.status,200);
  const requestAt=(await tuned.json()).directive.at;
  if(hard){process.kill(old,"SIGKILL");await stopped(a.child);}else a.child.kill("SIGTERM");
  // Requests through the successor continue during the switch. State reads may
  // get their explicit 503 rather than use a delayed playhead.
  const writes=Array.from({length:6},(_,i)=>post(b,"/api/likes",{id:ID,liked:true},"fixture-later-"+String(i).padStart(4,"0")));
  const polls=Array.from({length:5},()=>b.read("/api/state?preview=1"));
  for(const reply of await Promise.all(polls))assert.ok([200,503].includes(reply.status));
  for(const [i,reply] of (await Promise.all(writes)).entries()){assert.equal(reply.status,200);answered.push("fixture-later-"+String(i).padStart(4,"0"));}
  await until(()=>stationOwner(b),"successor owns lock after death");
  await until(b.healthy,"successor serves");
  const saved=stateOnDisk(root);
  assert.equal(saved.likes[ID],answered.length);
  assert.equal(Object.values(saved.hearts).filter(ids=>ids.includes(ID)).length,answered.length);
  assert.equal(saved.directive.at,requestAt);assert.equal(saved.directive.text,"fixture request");
  assert.equal(saved.current.id,ID);assert.equal(saved.current.startedAt,initial.current.startedAt);
  assert.equal(backends(a).length,0);
  b.child.kill("SIGTERM");await stopped(b.child);
  if(!hard)await stopped(a.child);
});

test("the replacement must pass its own startup trial; a broken release stays unhealthy", {skip:!hasFlock && "Linux flock unavailable",timeout:30000}, async t=>{
  if(!await socketAllowed(t))return;
  const root=tmp(t);seed(root);const a=await front(t,root);await until(a.healthy,"old healthy");
  // The candidate script has no dependencies and fails before any disk access.
  const broken=tmp(t);fs.copyFileSync(path.join(__dirname,"front.js"),path.join(broken,"front.js"));
  fs.writeFileSync(path.join(broken,"server.js"),"this is not valid javascript");
  const b=await front(t,root,{cwd:broken});
  await stopped(b.child);assert.equal(b.child.exitCode,1);
  assert.ok(await a.healthy());assert.ok(stationOwner(a));
  a.child.kill("SIGTERM");await stopped(a.child);
});

test("a waiting successor cannot remove a recording folder; a saved draft is resumed under one durable ID", {skip:!hasFlock && "Linux flock unavailable",timeout:60000}, async t=>{
  if(!await socketAllowed(t))return;
  if(spawnSync("ffmpeg",["-version"]).status!==0){t.skip("test-signal encoder unavailable");return;}
  const root=tmp(t), initial=seed(root,true);
  // A plain sine is a non-musical test signal; there is no actual model or song service.
  const tone=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=220:duration=65","-f","flac","pipe:1"],{maxBuffer:4000000});
  let requests=0;const received=[];
  const gateway=http.createServer(async(req,res)=>{
    let body="";for await(const chunk of req)body+=chunk;
    if(req.url.endsWith("/audio/generate")){
      received.push(JSON.parse(body));requests++;
      if(requests===1)return; // the first owner is interrupted while waiting
      res.end(tone);return;
    }
    res.writeHead(503).end(); // no real writer, image, score or transcription service
  });
  gateway.listen(0,"127.0.0.1");await new Promise(resolve=>gateway.once("listening",resolve));
  t.after(()=>{gateway.closeAllConnections();gateway.close();});
  const target="http://127.0.0.1:"+gateway.address().port;
  const a=await front(t,root,{gateway:target});await until(a.healthy,"old healthy");
  await until(()=>requests===1,"first take reached recorder");
  // Simulate an uncommitted personal take directory on the old owner's volume.
  // The real new station startup would remove it if it ran prematurely.
  const personal=path.join(root,"owner","stations","private-stations","d".repeat(16),"e".repeat(16));
  fs.mkdirSync(personal,{recursive:true});fs.writeFileSync(path.join(personal,"working"),"fixture");
  fs.writeFileSync(path.join(root,"owner","stations","private-stations.json"),JSON.stringify({version:1,stations:[]}));
  const b=await front(t,root,{gateway:target});await until(b.healthy,"new healthy through old");
  assert.equal(backends(b).length,0);assert.ok(fs.existsSync(personal));assert.equal(requests,1);
  a.child.kill("SIGTERM");
  await until(()=>stationOwner(b),"successor starts");
  await until(()=>requests>=2,"saved draft resumes");
  await until(()=>stateOnDisk(root).queue.includes(initial.unfinished.id),"one take queued",20000);
  const saved=stateOnDisk(root);
  assert.equal(saved.queue.filter(id=>id===initial.unfinished.id).length,1);
  assert.equal(saved.unfinished,undefined);assert.equal(saved.finished,1);
  assert.equal(received[0].lyrics,received[1].lyrics);assert.equal(received[0].tags,received[1].tags);
  assert.equal(fs.readdirSync(path.join(root,"tracks")).filter(id=>id===initial.unfinished.id).length,1);
  b.child.kill("SIGTERM");await stopped(b.child);await stopped(a.child);
});

test("front forwards range bytes, headers and a live stream without buffering", {skip:!hasFlock && "Linux flock unavailable",timeout:30000}, async t=>{
  if(!await socketAllowed(t))return;
  const root=tmp(t);seed(root);
  // Hold the real lock with a tiny synthetic owner that echoes request headers.
  const fixture=spawn("flock",["-F",path.join(root,"station.lock"),process.execPath,"-e",`
    const http=require('http');http.createServer((req,res)=>{
      if(req.url==='/healthz')return res.end('ok');
      if(req.url==='/echo'){res.setHeader('content-type','application/json');return res.end(JSON.stringify(req.headers));}
      if(req.url==='/range'){res.writeHead(206,{'content-range':'bytes 1-3/5','content-length':3});return res.end(Buffer.from([1,2,3]));}
      if(req.url==='/api/room'){res.writeHead(200,{'content-type':'text/event-stream'});res.write('data: ready\\n\\n');res.on('close',()=>console.log('upstream closed'));return;}
      res.end();
    }).listen(${JSON.stringify(path.join(root,"station.sock"))},()=>console.log('fixture ready'));
  `]);
  cleanupChild(t,fixture);const logs=childLogs(fixture);
  await until(()=>logs.text.includes("fixture ready"),"fake owner ready");
  const f=await front(t,root);await until(f.healthy,"front healthy");
  const headers=await(await f.read("/echo",{headers:{"x-forwarded-for":"192.0.2.1",cookie:"fictional=1",range:"bytes=1-3"}})).json();
  assert.equal(headers["x-forwarded-for"],"192.0.2.1");assert.equal(headers.cookie,"fictional=1");assert.equal(headers.range,"bytes=1-3");
  const range=await f.read("/range",{headers:{range:"bytes=1-3"}});
  assert.equal(range.status,206);assert.equal(range.headers.get("content-range"),"bytes 1-3/5");assert.equal(range.headers.get("content-length"),"3");assert.deepEqual(Buffer.from(await range.arrayBuffer()),Buffer.from([1,2,3]));
  const stream=await f.read("/api/room");const reader=stream.body.getReader();assert.match(Buffer.from((await reader.read()).value).toString(),/data: ready/);
  assert.doesNotMatch(logs.text,/upstream closed/);
  await reader.cancel();await until(()=>logs.text.includes("upstream closed"),"client close reached upstream");
  f.child.kill("SIGTERM");await stopped(f.child);
  fixture.kill("SIGTERM");await stopped(fixture);
});

async function direct(t, root, extra={}) {
  const child=spawn(process.execPath,["server.js"],{cwd:__dirname,env:{...quietEnv,DATA_DIR:root,PORT:"0",AZIZAM_BASE:"http://127.0.0.1:9",AZIZAM_API_KEY:"fixture",QUEUE_TARGET:"1",...extra}});
  cleanupChild(t,child);
  const logs=childLogs(child);
  const port=await until(()=>/Jellyfish Jam listening on :(\d+)/.exec(logs.text)?.[1],"direct server listening");
  return {child,read:(route,init)=>fetch("http://127.0.0.1:"+port+route,{signal:AbortSignal.timeout(4000),...init})};
}
test("red control: two uncoordinated direct servers must not lose accepted likes", {skip:process.env.FRONT_TEST_NO_LOCK!=="1" && "intentional no-lock red control"}, async t=>{
  const root=tmp(t);seed(root);
  const a=await direct(t,root),b=await direct(t,root);
  assert.equal((await post(a,"/api/likes",{id:ID,liked:true},"fixture-listener-one")).status,200);
  assert.equal((await post(b,"/api/likes",{id:ID,liked:true},"fixture-listener-two")).status,200);
  assert.equal(stateOnDisk(root).likes[ID],2,"both acknowledged likes must survive");
});
test("a completed master left before its queue save is recovered exactly once", async t=>{
  const root=tmp(t), initial=seed(root,true), pending=initial.unfinished;
  const dir=path.join(root,"tracks",pending.id);
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"audio.flac"),bytes);
  fs.writeFileSync(path.join(dir,"meta.json"),JSON.stringify({id:pending.id,title:"Fixture take",attempt:pending.attempt,tuningAt:pending.at,file:"audio.flac",durationSec:65}));
  fs.writeFileSync(path.join(root,"maintenance.json"),JSON.stringify({owner:"fixture",until:Date.now()+600000}));
  const a=await direct(t,root);
  const one=stateOnDisk(root);
  assert.equal(one.queue.filter(id=>id===pending.id).length,1);
  assert.equal(one.finished,1);assert.equal(one.unfinished,undefined);
  a.child.kill("SIGTERM");await stopped(a.child);
  const b=await direct(t,root);
  assert.equal(stateOnDisk(root).queue.filter(id=>id===pending.id).length,1);
  assert.equal(stateOnDisk(root).finished,1);
  b.child.kill("SIGTERM");await stopped(b.child);
});

test("a killed writer resumes the saved draft under the same ID on the direct development path", {timeout:30000}, async t=>{
  if(spawnSync("ffmpeg",["-version"]).status!==0){t.skip("test-signal encoder unavailable");return;}
  const root=tmp(t), initial=seed(root,true), pending=initial.unfinished;
  const tone=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=220:duration=65","-f","flac","pipe:1"],{maxBuffer:4000000});
  const requests=[];
  const gateway=http.createServer(async(req,res)=>{
    let body="";for await(const chunk of req)body+=chunk;
    if(req.url.endsWith("/audio/generate")){
      requests.push(JSON.parse(body));
      if(requests.length===1)return;
      return res.end(tone);
    }
    res.writeHead(503).end();
  });
  gateway.listen(0,"127.0.0.1");await new Promise(resolve=>gateway.once("listening",resolve));
  t.after(()=>{gateway.closeAllConnections();gateway.close();});
  const config={AZIZAM_BASE:"http://127.0.0.1:"+gateway.address().port};
  const a=await direct(t,root,config);
  await until(()=>requests.length===1,"first take waits");
  assert.equal(stateOnDisk(root).unfinished.id,pending.id);
  a.child.kill("SIGKILL");await stopped(a.child);
  const b=await direct(t,root,config);
  await until(()=>requests.length>=2,"resumed take sent");
  await until(()=>stateOnDisk(root).queue.includes(pending.id),"resumed take queued",20000);
  const saved=stateOnDisk(root);
  assert.equal(saved.queue.filter(id=>id===pending.id).length,1);
  assert.equal(saved.unfinished,undefined);assert.equal(saved.finished,1);
  assert.deepEqual(requests[0],requests[1]);
  assert.equal(fs.readdirSync(path.join(root,"tracks")).filter(id=>id===pending.id).length,1);
  b.child.kill("SIGTERM");await stopped(b.child);
});
