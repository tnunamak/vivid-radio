"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const src = fs.readFileSync(process.argv[2] || "server.js", "utf8");
const sourceSha = crypto.createHash("sha256").update(src).digest("hex");
const mutation = process.argv[3] || "none";
const expectedSrc = "3172555bed4eb9777322750830e03bffa91902e8c64e5f1619b3b5dfdc079e26";
if (mutation !== "none" && mutation !== "trim-scratch") throw Error("unknown mode");
function extract(name) {
  const re = new RegExp("^(?:async )?function " + name + "\\([\\s\\S]*?^\\}", "m");
  const s = src.match(re);
  if (!s) throw Error("Code mapping changed: " + name);
  return s[0];
}
function lines(re, label) {
  const s = src.match(re);
  if (!s) throw Error("Code mapping changed: " + label);
  return s[0];
}
const repair = lines(/^setInterval\(\(\) => \{\n  \/\/ a current whose files vanished[\s\S]*?^\}, 10000\);/m, "10-second media recovery");
const clock = lines(/^setInterval\(\(\) => \{ if \(hasListeners\(\)\) advanceTimeline\(\); \}, 1000\);$/m, "one-second presence tick");
const presence = lines(/^let lastSeen = 0;\nconst hasListeners = .*;$/m, "presence clock");
function create({ cur = null, start = 0, q = [], h = [], disk = {}, target = 2, now = 100000, listen=true } = {}) {
  let t = now, timers = {}, retired = [];
  const entries = new Map(Object.entries(disk).map(([id,o]) => [id,{...o}]));
  const lookup = p => {
    const [,id,name] = new RegExp("^/tracks/([^/]+)/(.+)$").exec(p) || [];
    return [entries.get(id), name];
  };
  const state = { current: cur ? {id:cur, startedAt:start} : null, queue:q.slice(), history:h.map((id,i)=>({id, airedAt:-i})), events:[] };
  const flight = [], waits=[];
  const ctx = {
    state, path:path.posix, TRACKS_DIR:"/tracks", CONFIG:{dataDir:"/data",songLenMin:1, historyLimit:1, queueTarget:target},
    fs:{
      readdirSync:()=>[...entries.keys()],
      existsSync:p=>{const [a,n]=lookup(p);return !!a&&(n==="meta.json"?a.meta!==false:!!a.playable);},
      statSync:p=>{const [a]=lookup(p);return {mtimeMs:a.mtime};},
      readFileSync:p=>{const [a,n]=lookup(p);if(!a||a.meta===false||n!=="meta.json")throw Error("missing");return JSON.stringify({title:a.title??"test", durationSec:a.dur, file:"audio.mp3"});},
      rmSync:p=>{const id=p.split("/").at(-1);retired.push(id);entries.delete(id);},
    },
    Date:class extends Date { static now(){return t;} },
    emit:()=>{}, saveState:()=>{},
    console:{error:()=>{}},
    setInterval:(f,ms)=>{timers[ms]=f;}, setTimeout:(f,ms)=>{waits.push({f,ms});},
    generateTrack:()=>new Promise(resolve=>flight.push({resolve, published:false})),
  };
  let advance = extract("advanceTimeline");
  if (mutation === "trim-scratch" && src.includes("if (keep.has(old) || kept.includes(old)) continue;")) {
    throw Error("scratch source was not mutated");
  }
  vm.createContext(ctx);
  vm.runInContext(advance + "\n" + extract("recordDirectory") + "\n" + extract("trackInfo") + "\n" + extract("trackOnDisk") + "\n" +
    extract("refillTank") + "\n" + presence + "\n" + repair + "\n" + clock + "\n" +
    "let inFlight=0, generating=false, lastError=null;\n" + extract("engineLoop") + "\n" +
    "globalThis.lab={advanceTimeline,refillTank,engineLoop,presence:t=>lastSeen=t,inFlight:()=>inFlight,generating:()=>generating};",
    ctx,{filename:"timeline-extracted.cjs"});
  if (listen) ctx.lab.presence(t);
  return {state,entries,timers,retired,flight,waits,...ctx.lab,now:n=>{t=n;}};
}
const picks = (xs,n) => n===0?[[]]:picks(xs,n-1).flatMap(q=>xs.map(x=>[x,...q]));
const playable = (dur=1,mtime=1) => ({playable:true, dur,mtime});
const codeHits = new Map();
let clockStates=0, trimStates=0, reservationStates=0;
function record(name, data) { if(!codeHits.has(name))codeHits.set(name,data); }
function trimReferences(l, test) {
  const ids=[l.state.current?.id,...l.state.queue,...l.state.history.map(h=>h.id)].filter(Boolean);
  if(ids.some(id=>!l.entries.has(id))) record("SOURCE_TRIM_REMOVES_REFERENCED_MEDIA",{...test,retired:l.retired,state:l.state});
}
async function reservations() {
  const q0=["a","b"];
  for (const count of [0,1,2]) for (const listen of [false,true]) for(const order of ["skip-first","release-first"]) {
    const l=create({q:q0.slice(0,count),listen});
    l.engineLoop(); l.engineLoop();
    if(order==="release-first"&&l.flight.length){const f=l.flight[0];f.published=true;l.state.queue.push("c");f.resolve(); await new Promise(setImmediate);}
    const w=l.waits.find(a=>a.ms===3000); if(w)w.f(); await new Promise(setImmediate);
    const pending=l.flight.filter(f=>!f.published).length;
    assert(l.state.queue.length+pending<=2,JSON.stringify({count,listen,order}));
    assert(listen||l.flight.length===0);
    for(const f of l.flight.filter(f=>!f.published)){f.published=true; l.state.queue.push("d"); f.resolve();}
    await new Promise(setImmediate);
    assert.equal(l.inFlight(),0);
    assert(l.state.queue.length<=2);
    reservationStates++;
  }
}
(async()=>{
  for (const dur of [1,2,undefined]) for (const elapsed of [0,999,1000,1999,2000,9000])
  for (const q of [[],["b"],["b","c"]]) for(const listen of [false,true]) {
    const now=100000, start=now-elapsed;
    const l=create({cur:"a",start,q,disk:{a:playable(dur),b:playable(),c:playable()},listen});
    if(dur===undefined) l.entries.get("a").dur=undefined;
    l.timers[1000]();
    const limit=(dur??1)*1000, switchTrack=listen&&elapsed>=limit&&q.length>0;
    assert.equal(l.state.current.id,switchTrack?"b":"a");
    assert.equal(l.state.current.startedAt,switchTrack?now:listen&&elapsed>=limit?now-elapsed%limit:start);
    assert.equal(l.state.queue.length,q.length-Number(switchTrack));
    clockStates++;
  }
  // A reachable duplicate: an archived song is re-aired from disk, then switches to a newly queued song.
  const reair=create({h:["a"],disk:{a:playable(1,2),b:playable(1,1)}});
  assert(reair.refillTank()); assert.equal(reair.state.current.id,"a");
  reair.state.queue.push("b"); // same synchronous publication effect as generateTrack
  reair.now(101000); reair.advanceTimeline();
  trimReferences(reair,{steps:["refill re-airs archived a","b is queued","advance switches to b; newer a remains in history"]});
  const ids=["a","b","c"];
  for(const current of ids)for(const q of [...picks(ids,1),...picks(ids,2)])
  for(const h of [...picks(ids,1),...picks(ids,2),...picks(ids,3)]) {
    const l=create({cur:current,start:0,q,h,disk:{a:playable(),b:playable(),c:playable()}});
    l.advanceTimeline();
    assert.equal(l.state.current.id,q[0]);
    assert.equal(l.state.history.length,1);
    trimReferences(l,{current,q,h});
    trimStates++;
  }
  await reservations();
  for(const cur of [null,"gone"]) {
    const l=create({cur,disk:{older:playable(1,1),newer:{playable:false,mtime:2}}});
    l.timers[10000]();
    if(l.state.current?.id!=="older")record("SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK",{
      initialCurrent:cur, older:"playable",newer:"metadata only", result:l.state.current
    });
  }
  const l=create({disk:{older:playable(1,1),newer:playable(1,2)}});
  assert(l.refillTank()); assert.equal(l.state.current.id,"newer");
  console.log("SOURCE SHA-256",sourceSha,sourceSha===expectedSrc?"PIN MATCH":"CANDIDATE",mutation);
  console.log(JSON.stringify({clockStates,trimStates,reservationStates,findings:[...codeHits]}));
  if(codeHits.size) process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=2;});