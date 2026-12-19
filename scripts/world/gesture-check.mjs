// Use fixed screen coordinates. Projecting the intended target and tapping
// its new position every run would hide framing and picking regressions.
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs"
import {createHash} from "node:crypto"
import {compareRuns} from "./compare.mjs"

function route(width,height){
  const pointer=(atMs,action,x,y,pointerId=1)=>({
    atMs,type:"pointer"+action,pointerId,pointerType:"touch",
    clientX:Math.round(width/2+x*height),clientY:Math.round(y*height)
  })
  const tap=(ms,x,y)=>[pointer(ms,"down",x,y),pointer(ms+40,"up",x,y)]
  return [
    {atMs:0,type:"station",archive:1,airing:1},
    ...tap(160,0,.62),...tap(735,-.048,.465),
    {atMs:1200,type:"station",archive:2,airing:2},
    {atMs:1350,type:"reaction",kind:"wow",group:true},
    pointer(1500,"down",.1,.35),pointer(1600,"move",.21,.44),pointer(1720,"up",.21,.44),
    pointer(2100,"down",-.1,.32),pointer(2110,"down",.1,.32,2),
    pointer(2180,"move",.2,.32,2),pointer(2190,"cancel",-.1,.32),
    {atMs:2500,type:"wheel",deltaY:58,deltaMode:0},
    pointer(3000,"down",-.18,.6),pointer(3100,"move",-.15,.49),pointer(3700,"up",-.15,.49)
  ]
}

const dir=mkdtempSync("runtime/world/gestures-")
try {
  const file=dir+"/step.wav", input=dir+"/input.json"
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(t\\,4)\\,0.015\\,0.5):d=44:s=44100",file])
  const pcm=execFileSync("ffmpeg",["-v","error","-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
  const recording=createHash("sha256").update(pcm).digest("hex")
  for(const [width,height,seconds] of [[320,512,40],[640,360,6]]){
    const size=width+"x"+height
    const tape={version:2,viewport:{width,height},seed:17,recording,events:route(width,height)}
    function run(fps,replay="",length=seconds){
      const cmd=["scripts/world/lab.mjs",file,"1",String(length),size,"directed","0"]
      const summary=JSON.parse(execFileSync(process.execPath,cmd,{encoding:"utf8",timeout:120000,
        env:{...process.env,CAPTURE:"",FILM:"0",WORLD_OUTPUT:dir,FPS:String(fps),COMMANDS:replay?"":input,REPLAY:replay}}))
      return JSON.parse(readFileSync(summary.out+"/report.json"))
    }
    writeFileSync(input,JSON.stringify(tape))
    const first=run(15)
    const at=sec=>first.samples[sec*15]
    assert.equal(first.samples[5].follow,"the lead")
    assert.equal(at(1).follow,"archive jelly 1#1")
    assert.equal(at(2).follow,null)
    assert.equal(at(2).airing,2)
    assert.ok(at(2).targets.some(t=>t.id==="archive jelly 1#2"))
    assert.ok(at(2).yaw<-.1 && at(3).dist<10)
    assert.equal(at(4).flight,"hover")
    if(seconds>=40){
      assert.equal(at(38).flight,"hover")
      assert.equal(at(39).flight,"guided")
    }
    for(const fps of [30,60]){
      const other=run(fps,first.summary.out+"/report.json")
      assert.deepEqual(compareRuns(first,other),null)
      for(const [i,a] of first.samples.entries()){
        const b=other.samples[i*fps/15]
        assert.deepEqual(a.music,b.music)
        assert.deepEqual(a.targets.map(x=>x.id),b.targets.map(x=>x.id))
        for(const [j,target] of a.targets.entries()){
          const [x,y]=target.position, [u,v]=b.targets[j].position
          assert.ok(Math.hypot((x-u)*width/2,(y-v)*height/2)<=1,"Projection drift at tick "+a.tick)
        }
      }
    }
    if(seconds===6){
      for(const event of tape.events.slice(1,3))event.clientX=10
      writeFileSync(input,JSON.stringify(tape))
      const changed=compareRuns(first,run(15))
      assert.equal(changed.tick,73)
      assert.equal(changed.commands.at(-1).type,"pointerup")
    }
    console.log(size+" gestures agree at 15, 30 and 60 fps over "+seconds+" seconds")
  }
} finally {rmSync(dir,{recursive:true,force:true})}
