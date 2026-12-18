const fs = require("node:fs");
const path = require("node:path");

// Private to the studio volume. Never serialize an error response or a listener object.
function createStudioLog(dir, studioVersion) {
  const file = path.join(dir,"studio-log.json");
  let rows = [];
  try {
    const saved = JSON.parse(fs.readFileSync(file,"utf8"));
    if(Array.isArray(saved)) rows = saved.slice(-600);
  } catch (error) {
    if(error.code !== "ENOENT") console.warn("[studio] unreadable attempt history");
  }
  function append(type, tuning, attempt, fields={}) {
    const version=fields.studioVersion || (typeof studioVersion==="function" ? studioVersion() : studioVersion);
    const row={at:Date.now(),studioVersion:version,type,tuningAt:tuning.at,request:tuning.text,influence:tuning.influence,attempt};
    for(const key of ["recorderWaitMs","recordMs","coverMs","masterMs","transcribeMs",
      "stage","status","reason","voice","vocalRole","targetSec","durationSec",
      "previousAttempt","premise","effect","carry","change","pitch","arrangement","rhythm",
      "reading","direction","title","trackId","caption","lyricsLines","alignment","matchedLines","measuredSec","instrumental","failedWindows"]) {
      const value=fields[key];
      if(typeof value==="string") row[key]=value.slice(0,1100);
      else if(Number.isFinite(value)||typeof value==="boolean") row[key]=value;
    }
    rows.push(row);
    if(rows.length>600) rows.shift();
    try {
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(file+".tmp",JSON.stringify(rows),{mode:0o600});
      fs.renameSync(file+".tmp",file);
    } catch { console.warn("[studio] could not persist attempt history"); }
  }
  // Join only actual records in the rotation, never abandoned drafts.
  function premiseFor(track) {
    if (!track.attempt || track.tuningAt == null) return;
    return rows.findLast(row => row?.type==="written" && row.attempt===track.attempt &&
      row.tuningAt===track.tuningAt)?.premise;
  }
  return {append,premiseFor};
}
module.exports={createStudioLog};
