// Musical cues are optional. Never wait for a score to play or publish audio.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {execFile} = require("node:child_process");

function decode(file, rate = 8000) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", ["-v","error","-xerror","-i",file,"-ac","1","-ar",String(rate),"-f","s16le","-"],
      {encoding:"buffer",maxBuffer:Math.ceil(16*1024*1024*rate/8000),timeout:30000},
      (err, out) => err ? reject(err) : resolve(out));
  });
}

// The validator limits how many beat and bar indexes can be useful. Bound the
// input too, and fingerprint the bytes rather than relying on file timestamps.
const MAX_PULSE_BYTES = 128 * 1024;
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
  let rebuilding = false;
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
    if (!pcm && rebuilding) return null;
    if (!pcm) rebuilding = true;
    const task = (async () => {
      const {analyze,attachPulse} = await import("./runtime/world/core/score.mjs");
      const raw = pcm || await read(file);
      const digest = pcmSha256 || createHash("sha256").update(raw).digest("hex");
      // The decoder names little-endian audio explicitly; the host may not.
      if (raw.length % 2) throw RangeError("Decoder returned incomplete PCM");
      const samples = new Int16Array(raw.length / 2);
      for (let i=0;i<samples.length;i++) samples[i]=raw.readInt16LE(i*2);
      let sheet = analyze(digest,samples);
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
    })();
    pending.set(key,task);
    try { return await task; }
    finally { pending.delete(key); if (!pcm) rebuilding = false; }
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
