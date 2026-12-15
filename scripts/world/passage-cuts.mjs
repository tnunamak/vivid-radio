// Three identical flights. Vary only the selected landmark's response to the score.
import {execFileSync} from "node:child_process"
import {randomInt} from "node:crypto"
import {mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {compareRuns} from "./compare.mjs"

const [file,start,size="390x844",encounter="passage",baseRef="HEAD",tape=""]=process.argv.slice(2)
if(!file || start===undefined)throw Error("Supply an audio file and a start about 11 seconds before a rise")
if(!["passage","eclipse","school","migration"].includes(encounter))throw Error("encounter must be passage, school, migration or eclipse")
const git=(...args)=>execFileSync("git",args,{encoding:"utf8"})
if(baseRef.startsWith("-"))throw Error("bad comparison base ref")
const base=git("rev-parse","--verify","--quiet","--end-of-options",baseRef+"^{commit}").trim()
const head=git("rev-parse","--verify","--end-of-options","HEAD^{commit}").trim()
const scope=["--","public","world"]
const changed=[...new Set([
  ...git("diff","--name-only","-z","--no-renames",base,...scope).split("\0"),
  ...git("ls-files","-z","--others","--exclude-standard",...scope).split("\0")
].filter(Boolean))].sort()
const dir=mkdtempSync("runtime/world/cuts-")
const variants=["directed","shifted","unscored"]
const key={}, metrics={}, elapsedMs={}, resources={}
let baseline, replay="", fps, tier, audioHash
try{
  for(const name of ["A","B","C"]){
    const [variant]=variants.splice(randomInt(variants.length),1)
    const args=["scripts/world/lab.mjs",file,start,"18",size,variant,"2"]
    const env={...process.env,REPLAY:replay,CAPTURE:"",COMMANDS:replay?"":tape,FILM:"1",WORLD_OUTPUT:dir,ENCOUNTER:encounter}
    const began=Date.now()
    const summary=JSON.parse(execFileSync(process.execPath,args,{encoding:"utf8",env}))
    elapsedMs[name]=Date.now()-began
    const path=summary.out+"/report.json"
    const report=JSON.parse(readFileSync(path))
    assert.equal(report.summary.encounter,encounter)
    assert.equal(summary.encounter,encounter)
    if(!baseline){baseline=report; replay=path; fps=report.summary.fps; tier=report.summary.tier}
    else assert.deepEqual(compareRuns(baseline,report,{differentCurrents:encounter==="migration"}),null)
    if(tape)assert.ok(report.samples.some(s=>s.flight!=="guided" && report.frames[s.tick-1-report.summary.warmup].cue?.age>=0 && report.frames[s.tick-1-report.summary.warmup].cue.age<.2),"No manual flight on a musical release")
    if(encounter==="school")assert.deepEqual(report.frames.map(f=>f.view),baseline.frames.map(f=>f.view),
      "The school control changed another part of the scene")
    // Check the delivered soundtrack too. The input digest cannot catch
    // a trimmed intro, missing stream or accidental audio processing.
    const hash=execFileSync("ffmpeg",["-v","error","-i",summary.out+"/film.mp4",
      "-map","0:a:0","-f","hash","-hash","sha256","-"],{encoding:"utf8"}).trim()
    assert.match(hash,/^SHA256=[0-9a-f]{64}$/)
    audioHash??=hash
    assert.equal(hash,audioHash,"Exported soundtracks differ")
    key[name]=variant
    metrics[name]=summary.medianAndP95
    resources[name]=summary.resources
    renameSync(summary.out+"/film.mp4",dir+"/"+name+".mp4")
    if(path!==replay)rmSync(summary.out,{recursive:true})
  }
  rmSync(baseline.summary.out,{recursive:true})
  writeFileSync(dir+"/key.json",JSON.stringify({key,metrics,elapsedMs,resources,audioHash,recording:baseline.sheet.recording,start,size,encounter,base,head,changed,fps,tier,commands:baseline.commands},null,2))
}catch(error){
  rmSync(dir,{recursive:true,force:true})
  throw error
}
console.log(dir)
