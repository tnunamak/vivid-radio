// Compare two renders of one isolated attack. Keep the audio, score, camera,
// spectrum and other detectors intact. Silence only the kick and beat bus.
import {execFileSync} from "node:child_process"
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {measureVisibility} from "./visibility.mjs"

const dir=mkdtempSync("runtime/world/onset-")
const master=dir+"/attack.wav",control=dir+"/control.json"
const ff=args=>execFileSync("ffmpeg",["-v","error",...args],{maxBuffer:8*1024*1024})
function render(replay){
  const env={...process.env,ENCOUNTER:"migration",FPS:"60",FILM:"1",COMMANDS:"",REPLAY:replay,
    CHECKPOINT_MS:"",CAPTURE:"",WORLD_OUTPUT:dir+(replay?"/control":"/reference")}
  return JSON.parse(execFileSync(process.execPath,["scripts/world/lab.mjs",master,"1","3","320x512","candidate","0"],{env})).out
}
function frames(out){
  return ff(["-start_number","57","-i",out+"/%04d.png","-frames:v","9","-pix_fmt","rgba","-f","rawvideo","-"])
}
try{
  ff(["-f","lavfi","-i","aevalsrc=sin(2*PI*72*t)*0.76*exp(-15*t):s=44100:d=3","-af","adelay=2000",master])
  const ref=render("")
  const data=JSON.parse(readFileSync(ref+"/report.json"))
  const beat=data.tape.find(x=>x.hits.beat)
  assert.ok(beat && beat.time>=2 && beat.time<=2.08,"missing or late detected beat")
  for(const {hits} of data.tape){hits.beat=false;hits.kick=0}
  writeFileSync(control,JSON.stringify(data))
  const a=frames(ref),b=frames(render(control)),size=320*512*4
  const changes=Array.from({length:9},(_,i)=>measureVisibility(
    a.subarray(i*size,(i+1)*size),b.subarray(i*size,(i+1)*size),320,512).pixels)
  const first=changes.findIndex(n=>n>=8)
  assert.ok(first>=3 && first<=7,"early, missing or late pixel response "+changes)
  console.log({detectedMs:(beat.time-2)*1000,visibleMs:(first-3)*1000/60,changes})
}finally{rmSync(dir,{recursive:true,force:true})}
