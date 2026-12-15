// A run restored from a checkpoint must continue exactly like the original, and
// a replacement tail must change only what follows the checkpoint.
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs"
import {homedir} from "node:os"
import {createHash} from "node:crypto"
import {compareRuns} from "./compare.mjs"

const [width,height,seconds,fps,checkpointMs]=[320,512,6,15,2200]
const size=width+"x"+height
const pointer=(atMs,action,x,y,pointerId=1)=>({
  atMs,type:"pointer"+action,pointerId,pointerType:"touch",
  clientX:Math.round(width/2+x*height),clientY:Math.round(y*height)
})
const tap=(ms,x,y)=>[pointer(ms,"down",x,y),pointer(ms+40,"up",x,y)]
const events=[
  {atMs:0,type:"station",archive:1,airing:1},
  ...tap(160,0,.62),...tap(735,-.08,.5),
  {atMs:1200,type:"station",archive:2,airing:2},
  {atMs:1850,type:"reaction",kind:"fire",group:true},
  // Two fingers stay down across the checkpoint, so a pinch is in progress.
  pointer(1900,"down",-.1,.32),pointer(1910,"down",.1,.32,2),pointer(2100,"move",.2,.32,2),
  pointer(2300,"move",.16,.32,2),pointer(2400,"up",-.1,.32),pointer(2410,"up",.16,.32,2),
  pointer(3000,"down",-.18,.6),pointer(3100,"move",-.15,.49),pointer(3700,"up",-.15,.49),
  {atMs:4050,type:"reaction",kind:"heart",group:true},
  ...tap(4500,0,.62)
]
// Same fingers, different motion after the checkpoint, then a cancel.
const tail=[
  pointer(2300,"move",-.25,.32,2),pointer(2400,"cancel",-.1,.32)
]

const root=homedir()+"/.tmp"
mkdirSync(root,{recursive:true})
const dir=mkdtempSync(root+"/resume-check-")
try {
  const file=dir+"/step.wav"
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(t\\,4)\\,0.015\\,0.5):d=44:s=44100",file])
  const pcm=execFileSync("ffmpeg",["-v","error","-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
  const recording=createHash("sha256").update(pcm).digest("hex")
  const tape=dir+"/input.json", tailFile=dir+"/tail.json"
  writeFileSync(tape,JSON.stringify({version:2,viewport:{width,height},seed:17,recording,events}))
  writeFileSync(tailFile,JSON.stringify(tail))

  let runs=0
  function run(report,tailPath){
    const output=dir+"/out-"+runs++
    mkdirSync(output)
    const cmd=report?["scripts/world/lab.mjs","--resume",report,...(tailPath?[tailPath]:[])]
      :["scripts/world/lab.mjs",file,"1",String(seconds),size,"directed","0"]
    const env={...process.env,COMMANDS:"",REPLAY:"",FILM:"0",CAPTURE:"",
      WORLD_OUTPUT:output,FPS:String(fps),ENCOUNTER:process.env.ENCOUNTER||"passage"}
    delete env.CHECKPOINT_MS
    if(!report)Object.assign(env,{COMMANDS:tape,CHECKPOINT_MS:String(checkpointMs)})
    const summary=JSON.parse(execFileSync(process.execPath,cmd,{encoding:"utf8",timeout:120000,env,stdio:["ignore","pipe","pipe"]}))
    return summary.out+"/report.json"
  }
  const load=path=>JSON.parse(readFileSync(path,"utf8"))
  const resume=(path,tailPath)=>load(run(path,tailPath))

  const originalPath=run()
  rmSync(file) // Fresh browser sessions need the report alone.
  const original=load(originalPath)
  assert.ok(original.checkpoint?.digest,"The original run saves a checkpoint")
  const index=checkpointMs*fps/1000
  assert.equal(index,33)
  assert.ok(original.samples[index].pixelHash,"The checkpoint sample is hashed")

  // Same input after the checkpoint: every restored sample matches, pixels included.
  const same=resume(originalPath)
  assert.deepEqual(compareRuns(original,same),null)
  assert.equal(same.summary.continuation.firstChange,null)
  assert.equal(same.checkpoint.digest,original.checkpoint.digest)
  const view=samples=>samples.slice(index).map(({targets,music,cursor,pixelHash})=>({targets,music,cursor,pixelHash}))
  assert.deepEqual(view(same.samples),view(original.samples))

  // Same flight, omit only the second reaction. A digest with the wrong
  // inputs must fail, and a legitimate branch must change visible pixels.
  const noReply=dir+"/no-reply.json"
  writeFileSync(noReply,JSON.stringify(events.filter(c=>c.atMs>checkpointMs && c.type!=="reaction")))
  const silent=resume(originalPath,noReply)
  const firstReply=Math.ceil(4050*fps/1000)
  assert.deepEqual(view(silent.samples).slice(0,firstReply-index),view(original.samples).slice(0,firstReply-index))
  assert.ok(silent.samples.slice(firstReply).some((s,i)=>s.pixelHash!==original.samples[firstReply+i].pixelHash),
    "Removing the reaction must change the framebuffer")
  assert.deepEqual(silent.samples.map(s=>s.location),original.samples.map(s=>s.location))

  // A replacement tail leaves the prefix intact and changes the pinch at the first new move.
  const changed=resume(originalPath,tailFile)
  assert.equal(changed.samples[index].pixelHash,original.samples[index].pixelHash)
  const mismatch=compareRuns(original,changed)
  assert.ok(mismatch && mismatch.tick>original.samples[index].tick,"The tail changes later samples")
  assert.equal(mismatch.commands.at(-1).type,"pointermove")
  const first=changed.samples.findIndex((s,i)=>s.dist!==original.samples[i].dist || s.pan.some((n,j)=>n!==original.samples[i].pan[j]))
  assert.equal(first,Math.ceil(2300*fps/1000))
  const change=changed.summary.continuation.firstChange
  assert.equal(change.tick,changed.samples[first].tick)
  assert.ok(change.fields.includes("dist"))
  assert.ok(change.fields.includes("pixelHash"))

  // A checkpoint whose digest no longer matches must refuse to resume.
  const tampered=load(originalPath)
  tampered.commands.find(c=>c.type==="reaction").group=false
  const tamperedPath=dir+"/tampered.json"
  writeFileSync(tamperedPath,JSON.stringify(tampered))
  assert.throws(()=>run(tamperedPath),error=>/Checkpoint digest mismatch/.test(String(error.stderr)+error.message))
  console.log(size+" resumes from "+checkpointMs+"ms with the same samples and a diverging tail")
} finally {rmSync(dir,{recursive:true,force:true})}
