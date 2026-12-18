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

function analyzeOffThread(raw, digest) {
  return new Promise((resolve, reject) => {
    // FFmpeg's output owns its storage. Only copy caller-supplied pooled
    // buffers, which Node explicitly marks as not transferable.
    if ((isMarkedAsUntransferable?isMarkedAsUntransferable(raw.buffer):raw.buffer.byteLength===8192))
      raw=Uint8Array.from(raw);
    const worker = new Worker(path.join(__dirname,"recording-score-worker.js"),
      {workerData:{raw,digest},transferList:[raw.buffer]});
    let result;
    worker.once("message",message=>{result=message;});
    worker.once("error",reject);
    worker.once("exit",code=>{
      if(code||!result)reject(new Error("Score worker exited without a result ("+code+")"));
      else if(result.error)reject(new Error(result.error));
      else resolve(result.sheet);
    });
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

function createScores(read = decode, warn = console.warn) {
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
    const run = async () => {
      const {attachPulse} = await import("./runtime/world/core/score.mjs");
      let sheet = await analyzeOffThread(pcm || await read(file),pcmSha256);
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
    try { return await task; }
    finally { pending.delete(key); }
  }
  return async (id,file,pcm,pcmSha256) => {
    try { return await scoreFile(id,file,pcm,pcmSha256); }
    catch (error) { warnOnce(id+"/decode",error); return null; }
  };
}

const get = createScores();
function prepare(id,file,pcm,pcmSha256) {
  if (process.env.WORLD_SCORES !== "0")
    get(id,file,pcm,pcmSha256).catch(error=>console.warn("[jam] score unavailable",error.message));
}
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
      const sheet=await get(id,path.join(recordDirectory(id),track.file));
      if (!sheet) return res.status(204).end();
      res.json({id,sheet});
    } catch { res.status(204).end(); }
  });
}
module.exports={decode,prepare,install,createScores};
