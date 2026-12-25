const fs = require("node:fs");
const path = require("node:path");
const {createHash, randomUUID} = require("node:crypto");

const WORKFLOW = "music.analyze.beats";
const ROOT = "/gateway/v1/";
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_SECONDS = 360;
const GAP = 3000, RECHECK = 600000, RESTING = 30000, INITIAL_BACKOFF = 30000, MAX_BACKOFF = 900000;
const MIME = {".wav":"audio/wav", ".flac":"audio/flac", ".mp3":"audio/mpeg", ".ogg":"audio/ogg"};
const unref = timer => { timer?.unref?.(); return timer; };
const digestOf = bytes => createHash("sha256").update(bytes).digest("hex");
const reason = (kind, detail, after = 0) => ({kind,detail,after});

async function deadline(clock, ms, action) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      new Promise((_,reject) => {timer=unref(clock.set(() => {
        controller.abort(); reject(Error("pulse operation timed out"));
      }, ms));}),
      Promise.resolve().then(() => action(controller.signal)),
    ]);
  } finally { clock.clear(timer); }
}
const pause = (clock, ms) => new Promise(resolve => unref(clock.set(resolve, ms)));

function hasWorkflow(value, depth = 0) {
  if (depth > 8 || !value || typeof value !== "object") return false;
  if (value.id === WORKFLOW) return true;
  return Object.values(value).some(item => hasWorkflow(item, depth + 1));
}
function retryAfter(reply, value, now) {
  const header = reply.headers?.get("Retry-After");
  const seconds = header && /^\d+$/.test(header) ? Number(header) :
    header ? (Date.parse(header)-now) / 1000 : value?.error?.retry_after_s;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
}
async function responseJson(response) {
  if (!response.body?.getReader) return response.json();
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if ((size += value.length) > 1024 * 1024) throw Error("pulse response too large");
      chunks.push(value);
    }
  } finally { void reader.cancel().catch(()=>{}); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

// Everything about the unreleased gateway wire format lives here.
function createGateway({fetch:send, gatewayBase, apiKey, clock}) {
  function get(route, ms, operation = {}) {
    return deadline(clock, ms, async signal => {
      const reply = await send(gatewayBase.replace(/\/$/,"") + ROOT + route, {
        ...operation, redirect:"error", signal, headers:{...operation.headers,Authorization:"Bearer "+apiKey},
      });
      let value;
      if (reply.status === 200 || reply.status === 202) {
        value=await responseJson(reply);
        return {value};
      }
      // A known HTTP refusal stays authoritative even if its body is unreadable.
      // Only retryable HTTP responses need a payload to check for a retry hint.
      if (![401,403,404,413,422].includes(reply.status)) {
        try {value=await responseJson(reply);} catch { /* HTTP status still applies */ }
      } else void reply.body?.cancel()?.catch(()=>{});
      if (reply.status === 404) return reason("absent","route_absent");
      if (reply.status === 401 || reply.status === 403) return reason("auth","access_refused");
      if (reply.status === 413 || reply.status === 422) return reason("skip","unusable_audio");
      return reason("retry","gateway_unavailable",retryAfter(reply,value,clock.now()));
    }).catch(() => reason("retry","transport_or_timeout"));
  }
  async function available() {
    const listed=await get("workflows",30000);
    return listed.kind ? listed : hasWorkflow(listed.value) ? {kind:"available"} : reason("absent","route_absent");
  }
  async function analyze(bytes, extension) {
    const body=new FormData();
    body.set("audio",new Blob([bytes],{type:MIME[extension]}),"recording"+extension);
    body.set("inputs","{}");
    // No idempotency key: a retry must start a new job, never replay a failed one.
    let reply=await get("workflows/"+WORKFLOW+"/run",90000,{method:"POST",body,headers:{Prefer:"wait=60"}});
    if (reply.kind) return reply;
    const id=reply.value?.job_id;
    if (typeof id!=="string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id))
      return reason("retry","unexpected_job_reply");
    const route="media/jobs/"+id, until=clock.now()+180000;
    while (["queued","running"].includes(reply.value?.status)) {
      const left=until-clock.now();
      if (left<=0) return reason("retry","job_poll_timeout");
      await pause(clock,Math.min(2000,left));
      if (clock.now()>=until) return reason("retry","job_poll_timeout");
      reply=await get(route,Math.min(30000,until-clock.now()));
      if (reply.kind) return reply;
      if (reply.value?.job_id!==id) return reason("retry","unexpected_job_reply");
    }
    if (reply.value?.status==="failed") {
      return reply.value.failure?.retryable===false ? reason("skip","unusable_audio") : reason("retry","job_failed");
    }
    if (reply.value?.status!=="succeeded" || !Array.isArray(reply.value.results) ||
        !reply.value.results.some(result=>result?.output==="analysis"))
      return reason("retry","job_result_unavailable");
    reply=await get(route+"/results/analysis",30000);
    if (reply.kind) return reply;
    const {beats,downbeats}=reply.value??{};
    return Array.isArray(beats)&&Array.isArray(downbeats) ? {kind:"found",beats,downbeats}
      : reason("retry","unexpected_analysis_reply");
  }
  return {available,analyze};
}

async function hashFile(file,signal) {
  const digest=createHash("sha256");
  for await(const bytes of fs.createReadStream(file,{signal,flags:fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)})) digest.update(bytes);
  return digest.digest("hex");
}
async function bytes(file, max, signal) {
  const chunks=[];
  let size=0;
  for await(const chunk of fs.createReadStream(file,{signal,end:max,flags:fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)})){
    if ((size+=chunk.length)>max) throw RangeError("pulse file too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const skipReasons = new Set(["too_large","too_long","unusable_audio","no_beats"]);
let core;
const loadCore = () => core ??= Promise.all([import("./runtime/world/core/pulse.mjs"),import("./runtime/world/core/score.mjs")])
  .then(([pulse,score])=>({...pulse,attachPulse:score.attachPulse})).catch(error=>{core=undefined;throw error;});

function createRecordingPulse({fetch=globalThis.fetch,gatewayBase,apiKey,enabled=true,locate,list,durationMs,start:begin=action=>action(),
    clock={now:Date.now,set:setTimeout,clear:clearTimeout},logger=console.warn, files={},
  } = {}) {
  const on=Boolean(enabled&&apiKey);
  const io={stat:fs.promises.lstat,hash:hashFile,bytes,write:fs.promises.writeFile,
    rename:fs.promises.rename,remove:fs.promises.unlink,...files};
  const gateway=createGateway({fetch,gatewayBase,apiKey,clock});
  // A song whose own analysis keeps failing waits behind the others.
  const noted=new Set(), settled=new Set(), later=new Set();
  const songTrouble=new Set(["job_failed","job_poll_timeout","job_result_unavailable","unexpected_job_reply",
    "unexpected_analysis_reply","local_processing_failed"]);
  let archive=null, active=false, started=false, timer=null, nextAttempt=null, reachable=false, authNoted=false;
  let backoff=INITIAL_BACKOFF, phase=on?"idle":"disabled", last=null;
  const counts={written:0,existing:0,skipped:0,retries:0};
  const ioWait=action=>deadline(clock,30000,action);
  async function json(file) {
    try {return JSON.parse((await ioWait(signal=>io.bytes(file,192*1024,signal))).toString("utf8"));}
    catch(error) {
      if(error.code==="ENOENT" || error instanceof SyntaxError || error instanceof RangeError)return null;
      throw error;
    }
  }
  async function write(file,value,audio,digest) {
    const tmp=file+"."+randomUUID()+".tmp";
    try {
      await ioWait(signal=>io.write(tmp,JSON.stringify(value)+"\n",{signal,flag:"wx",mode:0o600}));
      if (await ioWait(signal=>io.hash(audio,signal))!==digest) throw Error("recording changed");
      await ioWait(()=>io.rename(tmp,file));
    } finally { try {await ioWait(()=>io.remove(tmp));} catch { /* a temp file is never treated as a sidecar */ } }
  }
  async function processSong(recording) {
    const {file,durationSec}=recording;
    const ext=path.extname(file).toLowerCase();
    const stat=await ioWait(()=>io.stat(file));
    const oversized=stat.size>MAX_BYTES, tooLong=durationSec>MAX_SECONDS;
    const unusable=!MIME[ext]||!stat.isFile()||!stat.size;
    if(!stat.isFile())return reason("gone","missing_recording");
    const audio=oversized||tooLong||unusable?null:await ioWait(signal=>io.bytes(file,MAX_BYTES,signal));
    const digest=audio?digestOf(audio):await ioWait(signal=>io.hash(file,signal));
    const pulseFile=path.join(path.dirname(file),"pulse.json"), skipFile=path.join(path.dirname(file),"pulse-skip.json");
    const skip=await json(skipFile);
    const saveSkip=async detail=>{
      await write(skipFile,{file:digest,reason:detail},file,digest);
      return reason("skipped",detail);
    };
    if(skip?.file===digest&&skipReasons.has(skip.reason))return reason("skipped",skip.reason);
    if(oversized||tooLong||unusable)return saveSkip(oversized?"too_large":tooLong?"too_long":"unusable_audio");
    const ms=await ioWait(signal=>durationMs(recording,signal));
    if(!Number.isSafeInteger(ms)||ms<=0)throw Error("invalid recording duration");
    if(ms>MAX_SECONDS*1000)return saveSkip("too_long");
    const {attachPulse,fromTimes}=await ioWait(()=>loadCore()), sheet={durationMs:ms};
    const existing=await json(pulseFile);
    if (existing) {
      try {attachPulse(sheet,existing,digest);return reason("existing","pulse_present");}
      catch { /* Invalid or a pulse for older bytes. */ }
    }
    if (!reachable) {
      const route=await gateway.available();
      if(route.kind!=="available")return route;
      reachable=true;
      authNoted=false;
    }
    const reply=await gateway.analyze(audio,ext);
    if(reply.kind==="skip")return saveSkip(reply.detail);
    if(reply.kind!=="found")return reply;
    if(reply.beats.length<2)return saveSkip("no_beats");
    let pulse;
    try {
      const {bars,beats}=fromTimes(reply.beats,reply.downbeats,ms);
      pulse={bars,beats,file:digest};
      attachPulse(sheet,pulse,digest);
    } catch {return saveSkip("no_beats");}
    await write(pulseFile,pulse,file,digest);
    return reason("written","pulse_written");
  }
  function schedule(delay,state) {
    phase=state;
    nextAttempt=clock.now()+delay;
    timer=unref(clock.set(()=>{
      timer=null;nextAttempt=null;
      const turn=begin(tick);
      if(!turn) return schedule(RESTING,"resting");
      void turn.catch(()=>{}); // Never let an optional background job reject into the station.
    },delay));
  }
  function retry(outcome) {
    if(outcome.kind==="absent"||outcome.kind==="auth"){
      reachable=false;
      if(outcome.kind==="auth"&&!authNoted){
        authNoted=true;
        try {logger("[jam] beat finder access refused; checking again later");} catch { /* optional */ }
      }
      schedule(RECHECK,outcome.kind);
      return;
    }
    counts.retries++;
    schedule(Math.min(MAX_BACKOFF,Math.max(backoff,outcome.after??0)),"retry");
    backoff=Math.min(MAX_BACKOFF,backoff*2);
  }
  async function tick() {
    active=true;
    phase="working";
    try {
      const ready=id=>!settled.has(id)&&!later.has(id);
      let pending=ready;
      let id=[...noted].find(pending);
      if(id===undefined){
        const snapshot=await ioWait(signal=>list(false,signal));
        id=[...noted,...(snapshot.queue??[])].find(pending);
      }
      if(id===undefined){
        if(archive===null)archive=(await ioWait(signal=>list(true,signal))).archive??[];
        id=[...noted,...archive].find(pending);
      }
      if(id===undefined&&later.size){
        pending=id=>!settled.has(id);
        id=[...later].find(pending);
        later.clear();
      }
      if(id===undefined){phase="idle";archive=null;return;}
      const location=await ioWait(()=>locate(id));
      let outcome;
      try {outcome=location?await processSong(location):reason("gone","missing_recording");}
      catch(error){outcome=error.code==="ENOENT"?reason("gone","missing_recording"):reason("retry","local_processing_failed");}
      last={id,outcome:outcome.detail};
      if(["written","existing","skipped","gone"].includes(outcome.kind)){
        settled.add(id);noted.delete(id);
        if(outcome.kind!=="gone")counts[outcome.kind]++;
        if(outcome.kind==="written")backoff=INITIAL_BACKOFF;
        schedule(GAP,"gap");
      }else{
        if(outcome.kind==="retry"&&songTrouble.has(outcome.detail))later.add(id);
        retry(outcome);
      }
    }catch{
      last={outcome:"local_processing_failed"};
      retry(reason("retry","local_processing_failed"));
    }finally{active=false;}
  }
  function note(id) {
    if(!on || typeof id!=="string")return;
    try {
      settled.delete(id);noted.add(id);
      if(started&&!active&&timer===null)schedule(0,"scheduled");
    }catch{ /* The caller never awaits or relies on this pass. */ }
  }
  function start() {
    if(!on||started)return;
    started=true;
    try {schedule(0,"scheduled");}catch{ /* Optional facility. */ }
  }
  const status=()=>({phase,nextAttempt,last:last&&{...last},...counts});
  return {note,start,status};
}

module.exports={createRecordingPulse};
