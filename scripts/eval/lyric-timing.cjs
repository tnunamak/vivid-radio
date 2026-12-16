// Offline replay. Keep snapshots and transcripts private. Print only counts and ids.
// node scripts/eval/lyric-timing.cjs STATE CLIP_DIRECTORY MODEL-AND-WINDOW
const fs = require("node:fs");
const path = require("node:path");
const {plausible, timingFor, repair} = require("../../lyric-timing");
const count = lines => lines.filter(l=>l.measured).length;

function compare(state, read) {
  const tracks = [...new Map([state.current,...state.history].filter(t=>t?.timings?.length)
    .map(t=>[t.id,t])).values()];
  const results=[];
  for (const track of tracks) {
    const audio=read(track.id);
    if (!audio) continue;
    const clips=audio.filter(c=>plausible(c.text,c.end-c.start));
    const next=timingFor(track,clips);
    if (next.length!==track.timings.length) throw Error("Different written lines on "+track.id);
    const common=next.filter((l,i)=>l.measured && track.timings[i].measured);
    const close=next.filter((l,i)=>l.measured && track.timings[i].measured &&
      Math.abs(l.start-track.timings[i].start)<=2);
    const row={lines:next.length,original:count(track.timings),candidate:count(next),
      repaired:count(repair(track.timings,next)),common:common.length,withinTwoSeconds:close.length,
      rejected:audio.length-clips.length,unrelated:0,unrelatedMatches:0};
    for (const other of tracks) {
      if (other.id===track.id || other.timings.length<=10) continue;
      const control=timingFor(other,clips);
      row.unrelated+=control.length;
      row.unrelatedMatches+=count(control);
    }
    results.push({id:track.id,...row});
  }
  if (!results.length) throw Error("No paired transcripts");
  const totals={};
  for (const row of results) for (const [key,value] of Object.entries(row)) {
    if (key!=="id") totals[key]=(totals[key]||0)+value;
  }
  return {results,totals};
}

if (require.main===module) {
  const [snapshot,dir,suffix]=process.argv.slice(2);
  console.log(JSON.stringify(compare(JSON.parse(fs.readFileSync(snapshot)),id=>{
    const file=path.join(dir,id+"-"+suffix+".json");
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
  })));
}
module.exports={compare};
