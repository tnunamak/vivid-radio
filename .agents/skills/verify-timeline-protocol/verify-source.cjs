"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {DraftRejected} = require("../../../director");
const {metaWords, metaSignature, tuningScore, alike} = require("../../../library-match");
const src = fs.readFileSync(process.argv[2] || "server.js", "utf8");
const sourceSha = crypto.createHash("sha256").update(src).digest("hex");
const mutation = process.argv[3] || "none";
const expectedSrc = "cfa37bf7b25b6acaef74777a0c1c304f82aab09c974b18e14b5265e9a606a667";
if (!["none","trim-scratch","hold-scratch","counter-scratch"].includes(mutation)) throw Error("unknown mode");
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
const lastSeenDecl = lines(/^let lastSeen = 0;$/m, "lastSeen declaration");
const hasListenersDecl = lines(/^const hasListeners = .*;$/m, "hasListeners");
const archiveCacheDecl = lines(/^let archiveCache = .*;$/m, "archive cache");
lines(/^holdIdleClock\(Date\.now\(\)\);.*\nadvanceTimeline\(\);/m, "boot hold then catch-up");
const productionDecl = lines(/^const production = .*;$/m, "production counters");
const statusDecl = lines(/^let generating = .*;\nlet lastError = .*;\nlet lastErrorAt = .*;$/m, "studio status");
const reservationDecl = lines(/^let inFlight = .*;\nlet writingFor = .*;\nlet generation = .*$/m, "render reservation");
const GRACE = 90000;
function create({ cur = null, start = 0, q = [], h = [], disk = {}, target = 2, now = 100000, listen=true, lastSeen = null, resting = false } = {}) {
  let t = now, timers = {}, retired = [];
  const entries = new Map(Object.entries(disk).map(([id,o]) => [id,{...o}]));
  const lookup = p => {
    const [,id,name] = new RegExp("^/tracks/([^/]+)/(.+)$").exec(p) || [];
    return [entries.get(id), name];
  };
  const state = { current: cur ? {id:cur, startedAt:start} : null, queue:q.slice(), owed:[], directive:{text:""}, history:h.map((x,i)=>typeof x==="string"?{id:x, airedAt:-i}:x), events:[] };
  const flight = [], waits=[], saves=[], retries=[];
  const ctx = {
    metaWords, metaSignature, tuningScore, alike,
    // The switch itself is modelled in Break.tla and tested in maintenance.test.js.
    RETRY_MS:18000, maintenance:{closed:()=>resting,away:()=>resting?{planned:true,until:t+1}:null,failed:async()=>false,worked:()=>{},start:(_,f)=>resting?null:f()},
    catalog:{songs:()=>[...entries].map(([id,o])=>({...o.music,id}))},
    state, path:path.posix, TRACKS_DIR:"/tracks", AbortController, DraftRejected,
    CONFIG:{dataDir:"/data",songLenMin:1, historyLimit:1, queueTarget:target, idleGraceMs:GRACE, archiveScan:50},
    fs:{
      readdirSync:()=>[...entries.keys()],
      existsSync:p=>{if(/^\/tracks\/[^/]+$/.test(p))return entries.has(p.split("/").at(-1));const [a,n]=lookup(p);return !!a&&(n==="meta.json"?a.meta!==false:!!a.playable);},
      statSync:p=>{const [a]=lookup(p);if(!a||a.meta===false)throw Error("missing");return {mtimeMs:a.mtime};},
      readFileSync:p=>{const [a,n]=lookup(p);if(!a||a.meta===false||n!=="meta.json")throw Error("missing");return JSON.stringify({...a.music,title:a.title??"test", durationSec:a.dur, file:"audio.mp3"});},
      renameSync:(p,to)=>{const id=p.split("/").at(-1);assert.equal(to,"/data/library/"+id);retired.push(id);entries.delete(id);},
    },
    Date:class extends Date { static now(){return t;} },
    emit:()=>{}, saveState:()=>{saves.push(t);},
    setStage(stage, message){ if(stage==="retrying") retries.push(new Error(message)); },
    console:{error:()=>{}, log:()=>{}},
    setInterval:(f,ms)=>{timers[ms]=f;}, setTimeout:(f,ms)=>{waits.push({f,ms});},
    generateTrack:()=>new Promise(resolve=>flight.push({resolve, published:false})),
  };
  const advance = extract("advanceTimeline");
  if (mutation === "trim-scratch" && src.includes("if (keep.has(old) || kept.includes(old)) continue;")) throw Error("scratch source was not mutated");
  if (mutation === "hold-scratch" && src.includes("  holdIdleClock(now);\n  lastSeen = now;")) throw Error("scratch source was not mutated");
  vm.createContext(ctx);
  vm.runInContext([lastSeenDecl, hasListenersDecl, extract("holdIdleClock"), extract("markPresent"), archiveCacheDecl,
    extract("invalidateArchive"), extract("recordDirectory"), extract("trackInfo"), extract("trackOnDisk"), extract("archiveIds"),
    extract("reserveMeta"), extract("tuningProfile"),
    lines(/^const REPEAT_MS = .*;$/m,"break repeat window"), extract("breakPicks"), extract("reservePicks"), extract("dropUnplayableQueue"), extract("nextUp"), advance, repair, clock,
    productionDecl, statusDecl, reservationDecl, lines(/^const waiting = .*;$/m,"waiting line"), lines(/^const freePlay = .*;$/m,"free play"), lines(/^const nextTuning = .*;$/m,"next tuning"), lines(/^const asked = .*;$/m,"asked"), extract("answered"), extract("refused"), extract("rest"), extract("engineLoop"),
    "globalThis.lab={advanceTimeline,reservePicks,nextUp,holdIdleClock,markPresent,engineLoop,production,hasListeners,presence:v=>lastSeen=v,lastSeen:()=>lastSeen,inFlight:()=>inFlight,generating:()=>generating};"].join("\n"),
    ctx,{filename:"timeline-extracted.cjs"});
  ctx.lab.presence(lastSeen ?? (listen ? t : 0));
  return {state,entries,timers,retired,flight,waits,saves,retries,...ctx.lab,now:n=>{t=n;}};
}
const picks = (xs,n) => n===0?[[]]:picks(xs,n-1).flatMap(q=>xs.map(x=>[x,...q]));
const playable = (dur=1,mtime=1) => ({playable:true, dur,mtime});
const codeHits = new Map();
let clockStates=0, trimStates=0, reservationStates=0, holdStates=0;
function record(name, data) { if(!codeHits.has(name))codeHits.set(name,data); }
function trimReferences(l, test) {
  const ids=[l.state.current?.id,...l.state.queue,...l.state.history.map(h=>h.id)].filter(Boolean);
  if(ids.some(id=>!l.entries.has(id))) record("SOURCE_TRIM_REMOVES_REFERENCED_MEDIA",{...test,retired:l.retired,state:l.state});
}
async function reservations() {
  const q0=["a","b"];
  for (const count of [0,1,2]) for (const listen of [false,true]) { // A break admits nothing, whoever listens.
    const l=create({q:q0.slice(0,count),listen,resting:true});
    void l.engineLoop();
    for(let i=0;i<3;i++){await new Promise(setImmediate);l.waits.shift()?.f();}
    assert.equal(l.flight.length,0); assert.equal(l.inFlight(),0);
  }
  for (const count of [0,1,2]) for (const listen of [false,true]) for(const order of ["skip-first","release-first"]) {
    const l=create({q:q0.slice(0,count),listen});
    const workers=[l.engineLoop(),l.engineLoop()];
    async function settle() {
      // A retry is an unexpected failure in this all-success fixture.
      await Promise.race([...workers,new Promise(setImmediate)]);
      if(l.retries.length) throw l.retries[0];
    }
    function publish(f,id) {
      f.published=true;
      l.state.queue.push(id);
      l.production.completed++;
      f.resolve();
    }
    await settle();
    assert.equal(l.flight.length,Number(listen&&count<2));
    if(order==="release-first"&&l.flight.length){publish(l.flight[0],"c"); await settle();}
    const w=l.waits.find(a=>a.ms===3000); if(w)w.f(); await settle();
    const pending=l.flight.filter(f=>!f.published).length;
    assert(l.state.queue.length+pending<=2,JSON.stringify({count,listen,order}));
    assert(listen||l.flight.length===0);
    for(const f of l.flight.filter(f=>!f.published)) publish(f,"d");
    await settle();
    assert.equal(l.inFlight(),0);
    assert(l.state.queue.length<=2);
    reservationStates++;
  }
}
(async()=>{
  const now=100000;
  // The shared clock. Archive songs (b newest, then c, then a) follow when the queue is empty.
  for (const dur of [1,2,undefined]) for (const elapsed of [0,999,1000,1999,2000,9000])
  for (const q of [[],["b"],["b","c"]]) for (const archive of [false,true]) for(const listen of [false,true]) {
    const disk={a:playable(dur,1),...(q.length||archive?{b:playable(1,3),c:playable(1,2)}:{})};
    const l=create({cur:"a",start:now-elapsed,q,disk,listen});
    if(dur===undefined) l.entries.get("a").dur=undefined;
    l.timers[1000]();
    const limit=(dur??1)*1000, next=q[0]??(archive?"b":undefined);
    const hasNext=q.length>0||Object.keys(disk).length>1;
    const expired=listen&&elapsed>=limit, switchTrack=expired&&hasNext;
    assert.equal(l.state.current.id,switchTrack?next??"b":"a");
    assert.equal(l.state.current.startedAt,switchTrack?now:expired?now-elapsed%limit:now-elapsed);
    assert.equal(l.state.queue.length,q.length-Number(switchTrack&&q.length>0));
    assert.equal(l.state.history.length,Number(switchTrack));
    clockStates++;
  }
  // Changing the station should affect both the announced reserve and the
  // first real fallback. Tuning still cannot displace playable fresh audio.
  {
    const jazz={directive:"piano jazz",tags:"jazz, piano, brushed percussion",caption:"Sparse piano jazz trio"};
    const punk={directive:"garage punk",tags:"garage punk, distorted guitar",caption:"Fast garage punk"};
    const disk={a:{...playable(1,3),music:punk},b:{...playable(1,1),music:jazz}};
    const l=create({disk});
    for(const [music,id] of [[jazz,"b"],[punk,"a"],[jazz,"b"]]){
      l.state.directive={text:music.directive,at:100,sound:{tags:music.tags.split(", ")}};
      assert.equal(l.reservePicks(1)[0],id,"reserve must follow the current tuning");
    }
    l.advanceTimeline();
    assert.equal(l.state.current.id,"b");
    const fresh=create({disk,q:["a"]});
    fresh.state.directive=l.state.directive;
    fresh.advanceTimeline();
    assert.equal(fresh.state.current.id,"a");
  }
  // The best match can be deep in the rotation. Request length and
  // script must not decide whether a song is even considered.
  {
    const disk=Object.fromEntries(Array.from({length:25},(_,i)=>["other"+i,playable(1,i+2)]));
    disk.match={...playable(),music:{tags:"آرام، گیتار"}};
    const l=create({disk});
    l.state.directive={text:"گیتار آرام",at:100};
    assert.equal(l.reservePicks(1)[0],"match");
    assert.equal(l.reservePicks(5)[0],"match");
    l.entries.get("match").playable=false;
    assert.equal(l.reservePicks(1)[0],"other24");
  }
  // Reserve ranking: never-aired first (newest first), then least recently aired; unplayable and on-air/queued songs are skipped.
  {
    const disk={a:playable(1,3),b:playable(1,2),c:playable(1,1),m:{playable:false,mtime:9}};
    const l=create({cur:"a",q:["b"],h:[{id:"c",airedAt:500},{id:"c",airedAt:200}],disk});
    assert.equal(JSON.stringify(l.reservePicks(3)),"[\"c\"]"); assert.equal(l.reservePicks(0).length,0);
    const r=create({h:[{id:"a",airedAt:500},{id:"b",airedAt:100}],disk:{...disk}});
    assert.equal(JSON.stringify(r.reservePicks(4)),"[\"c\",\"b\",\"a\"]");
    r.advanceTimeline(); assert.equal(r.state.current.id,"c");
    const gone=create({q:["m","b"],disk}); gone.advanceTimeline();
    assert.equal(gone.state.current.id,"b"); assert.equal(gone.state.queue.length,0);
    // the only playable song loops; a metadata-only neighbour is not a successor
    const solo=create({cur:"a",start:now-2500,disk:{a:playable(1,1),m:{playable:false,mtime:9}}});
    assert.equal(solo.advanceTimeline(),false); assert.equal(solo.state.current.id,"a");
    assert.equal(solo.state.current.firstAir,false);
    assert.equal(solo.state.current.startedAt,now-500); assert.equal(solo.state.history.length,0);
  }
  // A reachable duplicate: an archived song airs again from the reserve, then the queue's song takes over.
  const reair=create({h:["a"],disk:{a:playable(1,2),b:playable(1,1)}});
  assert(reair.advanceTimeline()); assert.equal(reair.state.current.id,"a");
  reair.state.queue.push("b"); // same synchronous publication effect as generateTrack
  reair.now(101000); reair.advanceTimeline();
  trimReferences(reair,{steps:["reserve re-airs archived a","b is queued","advance switches to b; newer a remains in history"]});
  const ids=["a","b","c"];
  for(const current of ids)for(const q of [...picks(ids,0),...picks(ids,1),...picks(ids,2)])
  for(const h of [...picks(ids,1),...picks(ids,2),...picks(ids,3)]) {
    const l=create({cur:current,start:50000,q,h,disk:{a:playable(1,1),b:playable(1,2),c:playable(1,3)}});
    l.advanceTimeline();
    try{ if(q.length) assert.equal(l.state.current.id,q[0]); else assert.notEqual(l.state.current.id,current);}catch(e){console.error(JSON.stringify({current,q,h,after:l.state}));throw e;}
    assert.equal(l.state.history.length,1);
    trimReferences(l,{current,q,h});
    trimStates++;
  }
  // Idle hold: time with nobody tuned in is not spent from the song, on return or on boot, and only once.
  for (const idle of [0,1,30000,200000]) for (const mode of ["present","boot"]) {
    const away=GRACE+idle, start=now-away-5000;
    const l=create({cur:"a",start,disk:{a:playable(200,1)},lastSeen:now-away});
    assert.equal(l.hasListeners(),away<GRACE);
    if(mode==="present") l.markPresent(now); else l.holdIdleClock(now);
    if(l.state.current.startedAt!==Math.min(now,start+idle)){
      record("SOURCE_IDLE_TIME_EATS_SONG",{mode,idle,startedAt:l.state.current.startedAt,expected:Math.min(now,start+idle)});
      continue;
    }
    assert.equal(l.lastSeen(),mode==="present"?now:now-GRACE);
    const held=l.state.current.startedAt; l.holdIdleClock(now);
    assert.equal(l.state.current.startedAt,held);
    assert(!l.advanceTimeline()||idle<0);
    holdStates++;
  }
  { // never tuned in (lastSeen 0): nothing to hold
    const l=create({cur:"a",start:now-5000,disk:{a:playable(200,1)},lastSeen:0}); l.holdIdleClock(now);
    assert.equal(l.state.current.startedAt,now-5000);
  }
  await reservations();
  // 10-second recovery: a vanished current is replaced by the best playable song, never by metadata-only newest.
  for(const cur of [null,"gone"]) {
    const l=create({cur,disk:{older:playable(1,1),newer:{playable:false,mtime:2}}});
    l.timers[10000]();
    if(l.state.current?.id!=="older")record("SOURCE_NEWEST_METADATA_BLOCKS_PLAYABLE_FALLBACK",{
      initialCurrent:cur, older:"playable", newer:"metadata only", result:l.state.current
    });
    assert.equal(l.state.history.length,0);
  }
  for(const listen of [false,true]) { // unguarded by presence, unlike the 1-second tick
    const l=create({cur:"gone",q:["a"],disk:{a:playable(1,1)},listen});
    l.timers[10000](); assert.equal(l.state.current.id,"a"); assert.equal(l.state.queue.length,0);
  }
  const l=create({disk:{older:playable(1,1),newer:playable(1,2)}});
  assert(l.advanceTimeline()); assert.equal(l.state.current.id,"newer");
  console.log("SOURCE SHA-256",sourceSha,sourceSha===expectedSrc?"PIN MATCH":"CANDIDATE",mutation);
  console.log(JSON.stringify({clockStates,trimStates,reservationStates,holdStates,findings:[...codeHits]}));
  if(codeHits.size) process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=2;});
