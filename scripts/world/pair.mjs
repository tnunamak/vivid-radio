// Same master, clock, viewport, input and quality. Each world keeps its own
// geography and guided camera. This is a comparison of experiences.
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from "node:fs"

const [master,start="auto",seconds="12",size="390x844",tier="2",seed="17"]=process.argv.slice(2)
if(!master)throw Error("Usage: npm run world:pair -- MASTER [start|auto] [seconds] [WxH] [tier] [seed]")
mkdirSync("runtime/world",{recursive:true})
const dir=mkdtempSync("runtime/world/pair-")
const env={...process.env,WORLD_OUTPUT:dir,FILM:"1",ENCOUNTER:"migration"}
for(const k of ["REPLAY","CAPTURE","CHECKPOINT_MS","OBSERVE"])delete env[k]
const runs=["0","1"].map(ORCHARD=>{
  const args=["scripts/world/lab.mjs",master,start,seconds,size,"directed",tier,seed]
  const {out}=JSON.parse(execFileSync(process.execPath,args,{env:{...env,ORCHARD},encoding:"utf8"}))
  const {summary,sheet,commands}=JSON.parse(readFileSync(out+"/report.json","utf8"))
  assert.equal(summary.world,ORCHARD==="1"?"orchard":"sea")
  for(let i=0;i<summary.fps*summary.seconds;i++)rmSync(out+"/"+String(i).padStart(4,"0")+".png")
  return {out,match:[sheet.recording,summary.start,summary.seconds,summary.viewport,summary.tier,
    summary.fps,summary.info.seed,commands]}
})
assert.deepEqual(runs[0].match,runs[1].match)
execFileSync("ffmpeg",["-v","error",...runs.flatMap(r=>["-i",r.out+"/film.mp4"]),
  "-filter_complex","[0:v][1:v]hstack=inputs=2[v]","-map","[v]","-map","0:a","-c:a","copy",
  "-c:v","libx264","-crf","16","-movflags","+faststart",dir+"/pair.mp4"])
console.log("Sea on left, Orchard on right",dir+"/pair.mp4")
