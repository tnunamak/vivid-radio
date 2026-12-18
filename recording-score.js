// Musical cues are optional. Never wait for a score to play or publish audio.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {execFile} = require("node:child_process");
const {Worker, isMarkedAsUntransferable} = require("node:worker_threads");

function decode(file, rate = 8000) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", ["-v","error","-xerror","-i",file,"-ac","1","-ar",String(rate),"-f","s16le","-"],
      {encoding:"buffer",maxBuffer:Math.ceil(16*1024*1024*rate/8000),timeout:30000},
      (err, out) => err ? reject(err) : resolve(out));
  });
}

// The validator limits how many beat and bar indexes can be useful. Bound the
// input too, and fingerprint the bytes rather than relying on file timestamps.
// At most 6,000 entries in each lane, up to seven decimal digits per
// time, four per index, plus comma/newline and eight spaces of indentation.
// The slack covers the object keys, digest, and outer formatting.
const MAX_PULSE_BYTES = 6000 * ((7 + 10) + (4 + 10)) + 1024;
const MAX_WAITING = 8;

const spawnWorker = (file,options) => new Worker(file,options);
const workerLimitMs = 45000;
function analyzeOffThread(raw, digest, workerFactory, limitMs, bandsDurationMs) {
  return new Promise((resolve, reject) => {
    // FFmpeg's output owns its storage. Only copy caller-supplied pooled
    // buffers, which Node explicitly marks as not transferable.
    if ((isMarkedAsUntransferable?isMarkedAsUntransferable(raw.buffer):raw.buffer.byteLength===8192))
      raw=Uint8Array.from(raw);
    const worker = workerFactory(path.join(__dirname,"recording-score-worker.js"),
      {workerData:{raw,digest,bandsDurationMs},transferList:[raw.buffer]});
    let settled=false;
    const timer=setTimeout(()=>finish(new Error("Score worker timed out after "+limitMs+" ms")),limitMs);
    function finish(error,sheet,exited=false){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      if(!exited){
        try { Promise.resolve(worker.terminate()).catch(()=>{}); } catch { /* already stopping */ }
      }
      if(error)reject(error);
      else resolve(sheet);
    }
    worker.once("message",result=>{
      if(result?.error)finish(new Error(result.error));
      else {
        const analysis=bandsDurationMs===undefined?result?.sheet:result?.bands;
        if(!analysis)finish(new Error("Score worker returned no result"));
        else finish(null,analysis);
      }
    });
    worker.once("error",finish);
    worker.once("exit",code=>finish(new Error("Score worker exited without a result ("+code+")"),undefined,true));
  });
}
async function pulseSidecar(file) {
  let handle;
  try {
    handle = await fs.promises.open(path.join(path.dirname(file), "pulse.json"),
      fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > MAX_PULSE_BYTES) throw RangeError("Invalid pulse sidecar size or type");
    const data = Buffer.alloc(MAX_PULSE_BYTES + 1);
    let offset = 0;
    while (offset < data.length) {
      const {bytesRead} = await handle.read(data, offset, data.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset > MAX_PULSE_BYTES) throw RangeError("Invalid pulse sidecar size");
    const raw = data.subarray(0, offset);
    return {key:createHash("sha256").update(raw).digest("hex"), raw};
  } catch (error) {
    return error.code === "ENOENT" ? {key:"none"} : {key:"unreadable",error};
  } finally { if (handle) await handle.close().catch(()=>{}); }
}

async function fileDigest(file) {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

function createScores(read = decode, warn = console.warn, {workerFactory=spawnWorker,limitMs=workerLimitMs,readBands=read===decode?decode:null}={}) {
  // Concurrent listeners share a decode; a changed sidecar must never reuse
  // a cached pulse (including the cached absence of one).
  const cache = new Map(), pending = new Map(), warned = new Set();
  const waiting = [];
  let active = false;
  function drain(){
    if(active||!waiting.length)return;
    active=true;
    const {run,resolve,reject}=waiting.shift();
    run().then(resolve,reject).finally(()=>{active=false;drain();});
  }
  function warnOnce(key, error) {
    if (warned.has(key)) return;
    if (warned.size >= 256) warned.delete(warned.values().next().value);
    warned.add(key);
    try { warn("[jam] score:",error.message); } catch { /* warnings cannot affect playback */ }
  }
  async function scoreFile(id,file,pcm,pcmSha256) {
    const {size,mtimeMs} = await fs.promises.stat(file);
    const sidecar = await pulseSidecar(file);
    const key = [id,path.basename(file),size,mtimeMs,sidecar.key].join("/");
    if (cache.has(key)) return cache.get(key);
    if (pending.has(key)) return pending.get(key);
    if (waiting.length >= MAX_WAITING) return null;
    // Keep mastering PCM only when this job takes the idle lane. Neither
    // the queued closure nor a suspended caller needs to retain it.
    if(active||waiting.length){pcm=undefined;pcmSha256=undefined;}
    const run = async () => {
      const {attachPulse,attachBandLevels} = await import("./runtime/world/core/score.mjs");
      let sheet = await analyzeOffThread(pcm || await read(file),pcmSha256,workerFactory,limitMs);
      if(readBands){
        try {
          // Sequential and independent: the original 8 kHz worker has already
          // finished. Extra PCM never reaches its arc, tone, hits or lift detector.
          const {BAND_SAMPLE_RATE}=await import("./runtime/world/core/arc.mjs");
          const bands=await analyzeOffThread(await readBands(file,BAND_SAMPLE_RATE),undefined,workerFactory,limitMs,sheet.durationMs);
          const after=await fs.promises.stat(file);
          if(after.size!==size||after.mtimeMs!==mtimeMs)throw RangeError("Recording changed during band analysis");
          sheet=attachBandLevels(sheet,bands);
        } catch(error) { warnOnce(key+"/bands",error); }
      }
      if (sidecar.error) warnOnce(key,sidecar.error);
      else if (sidecar.raw) {
        try {
          // Hash the delivered master file, not the separately decoded PCM.
          const digest = await fileDigest(file);
          const after = await fs.promises.stat(file);
          if (after.size!==size || after.mtimeMs!==mtimeMs) throw RangeError("Recording changed during analysis");
          sheet = attachPulse(sheet,JSON.parse(sidecar.raw.toString("utf8")),digest);
        } catch (error) { warnOnce(key,error); }
      }
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(key,sheet);
      return sheet;
    };
    const task = new Promise((resolve,reject)=>{waiting.push({run,resolve,reject});});
    pending.set(key,task);
    drain();
    return task.finally(()=>pending.delete(key));
  }
  const get = (id,file,pcm,pcmSha256) => scoreFile(id,file,pcm,pcmSha256).catch(error=>{
    warnOnce(id+"/decode",error);return null;
  });
  // How many requests wait behind the active one; tests wait on it instead of on time.
  return Object.defineProperty(get,"waiting",{get:()=>waiting.length});
}

const get = createScores();
function prepare(id,file,pcm,pcmSha256) {
  if (process.env.WORLD_SCORES !== "0")
    get(id,file,pcm,pcmSha256).catch(error=>console.warn("[jam] score unavailable",error.message));
}
const recordingFile = (track,recordDirectory,id) => path.join(recordDirectory(id),track.file);
function install(app,trackInfo,recordDirectory) {
  app.use("/api/direction-v1",require("express").static(path.join(__dirname,"runtime/world/core")));
  app.get("/api/score/:id", async (req,res)=>{
    const {id} = req.params;
    res.set("Cache-Control","no-store");
    if (!/^[a-f0-9]{16}$/.test(id)) return res.sendStatus(400);
    if (process.env.WORLD_SCORES === "0") return res.status(204).end();
    try {
      const track=trackInfo(id);
      if (!track) return res.sendStatus(404);
      const sheet=await get(id,recordingFile(track,recordDirectory,id));
      if (!sheet) return res.status(204).end();
      res.json({id,sheet});
    } catch { res.status(204).end(); }
  });
}
module.exports={decode,prepare,install,createScores,recordingFile};
