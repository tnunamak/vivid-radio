// Standalone integration check. A new checkout needs no private recording.
import {compareRuns} from "./compare.mjs"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync,readFileSync,rmSync } from "node:fs"
import { join } from "node:path"

execFileSync(process.execPath,["scripts/world/answer.mjs"],{stdio:"inherit",timeout:30000})

const dir=mkdtempSync("runtime/world/check-")
try {
  const file=join(dir,"step.wav")
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(t\\,4)\\,0.015\\,0.5):d=9:s=44100",file])
  function run(variant,size="320x512",tier=2,fps=30,commands="",replay="",encounter="passage"){
    const cmd=["scripts/world/lab.mjs",file,"1","6",size,variant,String(tier)]
    const summary=JSON.parse(execFileSync(process.execPath,cmd,{encoding:"utf8",
      env:{...process.env,ENCOUNTER:encounter,FILM:"0",WORLD_OUTPUT:dir,FPS:String(fps),COMMANDS:commands,REPLAY:replay},timeout:120000}))
    const report=JSON.parse(readFileSync(join(summary.out,"report.json")))
    assert.equal(report.sheet.lifts[0].atMs,4000)
    assert.equal(report.samples.length,6*fps)
    assert.ok(report.samples.every(s=>s.calls>0 && s.calls<180 && s.triangles<1_200_000))
    return {
      file:join(summary.out,"report.json"),tape:report.tape, samples:report.samples,
      path:report.samples.map(s=>s.location),
      cues:report.frames.map(f=>f.cue), views:report.frames.map(f=>f.view),
      first:readFileSync(join(summary.out,"0000.png")),
      middle:readFileSync(join(summary.out,String(fps*3).padStart(4,"0")+".png")),
      last:readFileSync(join(summary.out,String(6*fps-1).padStart(4,"0")+".png"))
    }
  }
  const base=run("base"), directed=run("directed"), low=run("directed","640x360",0), calm=run("reduced")
  for(const r of [directed,low,calm])assert.deepEqual(r.cues,base.cues)
  assert.deepEqual(directed.path,base.path)
  assert.deepEqual(low.path,base.path)
  assert.ok(calm.path.every(p=>p.every(v=>v===0)))
  assert.ok(!base.last.equals(directed.last),"Releasing the flock must change the image")
  // The schools have gathered at the zero crossing. Isolate the lens
  // using the same direction with just the palace response removed.
  const unscored=run("unscored","320x512",2,30,"",directed.file)
  assert.ok(base.middle.equals(unscored.middle),"At the zero crossing, no previous lens offset should remain")
  assert.ok(!unscored.middle.equals(directed.middle),"The gather must reach the full scene")
  assert.deepEqual(unscored.samples.map(s=>[s.cameraPosition,s.cameraQuaternion,s.fov,s.location,s.contact]),
    directed.samples.map(s=>[s.cameraPosition,s.cameraQuaternion,s.fov,s.location,s.contact]))
  // With just the school removed, city lighting stays on time. One draw
  // must disappear at the reply. A null cue must leave identical pixels.
  const withoutSchool=run("unscored","320x512",2,30,"",directed.file,"school")
  assert.deepEqual(withoutSchool.views,directed.views)
  assert.ok(!withoutSchool.last.equals(directed.last))
  assert.equal(withoutSchool.samples.at(-1).calls,directed.samples.at(-1).calls-1)
  assert.equal(withoutSchool.samples[0].calls,directed.samples[0].calls)
  assert.ok(withoutSchool.first.equals(directed.first))
  const live=run("live","320x512",2,30,"",directed.file)
  assert.deepEqual(live.path,directed.path)
  assert.ok(live.middle.equals(unscored.middle) && live.last.equals(unscored.last),
    "Live scoring must match the lab with experimental encounters disabled")
  const candidate=run("candidate","320x512",2,30,"",directed.file)
  assert.ok(candidate.middle.equals(directed.middle) && candidate.last.equals(directed.last),"Live encounter differs from rehearsal")
  const eclipse=run("directed","320x512",2,30,"",directed.file,"eclipse")
  assert.ok(!unscored.middle.equals(eclipse.middle),"The eclipse must reach the full scene")
  assert.deepEqual(compareRuns(JSON.parse(readFileSync(directed.file)),JSON.parse(readFileSync(eclipse.file))),null)
  const turn="scripts/world/turn.json"
  const slow=run("directed","320x512",2,15,turn)
  const fast=run("directed","320x512",2,60,"",slow.file)
  assert.deepEqual(slow.tape,fast.tape)
  assert.equal(slow.samples.at(-1).flight,"hover")
  assert.ok(slow.samples.at(-1).yaw>1 && slow.samples.at(-1).location[1]>4)
  assert.notDeepEqual(slow.path.at(-1),base.path.at(-1))
  for(const [i,s] of slow.samples.entries()){
    for(const key of ["tick","flight","location","velocity","yaw","beat","answering"])
      assert.deepEqual(s[key],fast.samples[i*4][key],key+" drifted at tick "+s.tick)
  }
  console.log("Verified 2,070 frames, including 90 common turn samples at 15 and 60 fps.")
} finally {rmSync(dir,{recursive:true,force:true})}
