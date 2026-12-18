// Rehearse a collection of finished masters without making live requests.
// Compare the real score loader to the same flight with just the crossing
// disabled. Coverage measures visibility, not preference or timing quality.
import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {readFileSync,rmSync,mkdtempSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {analyze} from "../../runtime/world/core/score.mjs"
import {arrange} from "../../runtime/world/core/migration.mjs"
import {momentsFor} from "../../runtime/world/core/direction.mjs"
import {compareRuns} from "./compare.mjs"
import {measureVisibility} from "./visibility.mjs"

const files=process.argv.slice(2)
if(!files.length)throw Error("Supply one or more local masters")
const dir=mkdtempSync("runtime/world/migrations-")
const ff=args=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{maxBuffer:32*1024*1024})
const pixels=path=>ff(["-i",path,"-pix_fmt","rgba","-f","rawvideo","-"])
const seen=new Set()
try{
  for(const [i,file] of files.entries()){
    const pcm=ff(["-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
    const id=createHash("sha256").update(pcm).digest("hex")
    assert.ok(!seen.has(id),"Duplicate recording")
    seen.add(id)
    const sheet=analyze(id,new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2))
    const plan=Array.from(arrange(sheet),([atMs,parts])=>({atMs,...parts}))
    const chosen=plan.filter(x=>x.sails||x.vault).sort((a,b)=>b.prominence-a.prominence)[0]
    const start=Math.max(0,Math.min((sheet.durationMs-6000)/1000,chosen?(momentsFor(sheet).find(x=>x.atMs===chosen.atMs)?.cueMs??chosen.atMs)/1000-2:0))
    const [width,height]=i%4<2?[320,512]:[512,320]
    const tier=i%2?2:0,manual=i%3===1
    const tape=dir+"/turn.json"
    writeFileSync(tape,JSON.stringify([{atMs:250,code:"KeyW",down:true},{atMs:500,code:"ArrowLeft",down:true},
      {atMs:690,code:"ArrowLeft",down:false},{atMs:2900,code:"KeyW",down:false}]))
    function run(variant,replay=""){
      const env={...process.env,ENCOUNTER:"migration",FPS:"15",FILM:"0",WORLD_OUTPUT:dir,
        COMMANDS:manual&&!replay?tape:"",REPLAY:replay,CAPTURE:"",CHECKPOINT_MS:""}
      const {out}=JSON.parse(execFileSync(process.execPath,["scripts/world/lab.mjs",file,String(start),"6",width+"x"+height,variant,String(tier)],{env,timeout:90000}))
      const path=out+"/report.json"
      return {path,report:JSON.parse(readFileSync(path)),image:pixels(out+"/0045.png")}
    }
    const a=run("candidate"),b=run("live",a.path)
    assert.deepEqual(compareRuns(a.report,b.report,{differentCurrents:true}),null)
    assert.equal(a.report.sheet.recording,id)
    if(manual)assert.ok(a.report.samples.some(s=>s.flight!=="guided"))
    const answers=a.report.samples.filter((s,j)=>s.answering!==b.report.samples[j].answering).length
    const extra=Math.max(...a.report.samples.map((s,j)=>s.calls-b.report.samples[j].calls))
    const draws=Math.max(...a.report.samples.map(s=>s.choirDraws))
    assert.ok(draws<=2,"Unbounded draw cost "+draws)
    const {coverage}=measureVisibility(a.image,b.image,width,height)
    if(!plan.length)assert.equal(coverage,0)
    if(chosen){
      assert.ok(draws>0,"Selected voice never drew")
      assert.ok(coverage>0,"Release invisible")
    }
    console.log(JSON.stringify({id:id.slice(0,10),tier,manual,width,height,start,cues:plan.length,
      sails:chosen?.sails,vault:chosen?.vault,draws,extra,answers,coverage,gpu:a.report.summary.medianAndP95.gpu}))
  }
} finally {rmSync(dir,{recursive:true,force:true})}
