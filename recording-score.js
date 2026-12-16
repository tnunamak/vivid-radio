// Musical cues are optional. Never wait for a score to play or publish audio.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {execFile} = require("node:child_process");

function decode(file) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", ["-v","error","-xerror","-i",file,"-ac","1","-ar","8000","-f","s16le","-"],
      {encoding:"buffer",maxBuffer:16*1024*1024,timeout:30000},
      (err, out) => err ? reject(err) : resolve(out));
  });
}

function createScores(read = decode) {
  // Immutable masters can move between the live tank, library and shares.
  // Keep small cue lists only. Concurrent listeners share a single decode.
  const cache = new Map(), pending = new Map();
  let rebuilding = false;
  async function get(id, file, pcm, pcmSha256) {
    const {size,mtimeMs} = fs.statSync(file);
    const key = [id,path.basename(file),size,mtimeMs].join("/");
    if (cache.has(key)) return cache.get(key);
    if (pending.has(key)) return pending.get(key);
    if (!pcm && rebuilding) return null;
    if (!pcm) rebuilding = true;
    const task = (async () => {
      const {analyze} = await import("./runtime/world/core/score.mjs");
      const raw = pcm || await read(file);
      const digest = pcmSha256 || createHash("sha256").update(raw).digest("hex");
      const sheet = analyze(digest,new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(key,sheet);
      return sheet;
    })();
    pending.set(key,task);
    try { return await task; }
    finally { pending.delete(key); if (!pcm) rebuilding = false; }
  }
  return get;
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
