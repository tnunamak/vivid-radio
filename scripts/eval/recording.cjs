// Local, read-only audit. Decode one file at a time. No model calls.
const fs = require("node:fs");
const path = require("node:path");
const {decode} = require("../../recording-score");
const {fileDigest, measurePcm, renderDigest, lyricEvidence} = require("../../studio-evidence");

function auditRecording(meta, pcm, record, fileSha256) {
  const master = measurePcm(pcm, true);
  const issues = [];
  if (record) {
    if (record.version !== 1) throw Error("Unknown studio evidence version");
    if (record.trackId !== meta.id || record.attempt !== meta.attempt || record.tuningAt !== meta.tuningAt)
      issues.push("identity");
    if (record.studioVersion !== meta.studioVersion) issues.push("studioVersion");
    const {model, duration, seed, sha256} = record.submitted;
    if (renderDigest({model, duration, seed, tags:meta.caption, lyrics:meta.lyrics}) !== sha256)
      issues.push("submitted");
    if (!record.observed.master.fileSha256 || !fileSha256) issues.push("missing-file-digest");
    else if (fileSha256 !== record.observed.master.fileSha256) issues.push("audio");
  }
  // Compare the interior to avoid measuring leading silence and the automatic fade.
  const levels = master.rmsDbfs3s.slice(1,-3).filter(Number.isFinite).sort((a,b)=>a-b);
  const q = p => levels[Math.floor(p*(levels.length-1))];
  return {
    id:meta.id, attempt:meta.attempt, title:meta.title,
    evidence: !record ? "legacy-or-missing" : issues.length ? "mismatch" : "verified",
    issues, plan: issues.length ? null : record?.plan ?? null,
    studioVersion: issues.length ? null : meta.studioVersion ?? null,
    renderer: issues.length ? null : record?.renderer ?? null,
    seed: issues.length ? null : record?.submitted.seed ?? null,
    lyrics: lyricEvidence(meta), seconds: +master.duration.toFixed(2),
    interiorSpreadDb: levels.length >= 10 ? +(q(.9)-q(.1)).toFixed(2) : null,
    sameDecode: record ? master.pcmSha256 === record.observed.master.pcmSha256 : null,
    recording: master.pcmSha256,
  };
}

async function main(dirs) {
  if (!dirs.length) throw Error("Supply one or more track directories");
  for (const dir of dirs) {
    const read = name => JSON.parse(fs.readFileSync(path.join(dir,name),"utf8"));
    const meta = read("meta.json");
    let record;
    try { record = read("studio.json"); } catch (e) { if (e.code !== "ENOENT") throw e; }
    const file = path.join(dir,meta.file);
    const row = auditRecording(meta, await decode(file), record, await fileDigest(file));
    console.log(JSON.stringify(row));
    if (row.issues.length) process.exitCode = 1;
  }
}
if (require.main === module) main(process.argv.slice(2)).catch(error=>{
  console.error(error.message);
  process.exitCode = 2;
});
module.exports = {auditRecording};
