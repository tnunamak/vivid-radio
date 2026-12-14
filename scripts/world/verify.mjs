// Standalone integration check. A new checkout needs no private recording.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync,readFileSync,rmSync } from "node:fs"
import { join } from "node:path"

const dir=mkdtempSync("runtime/world/check-")
try {
  const file=join(dir,"step.wav")
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(t\\,4)\\,0.015\\,0.5):d=9:s=44100",file])
  function run(variant,size="320x512",tier=2){
    const cmd=["scripts/world/lab.mjs",file,"1","6",size,variant,String(tier)]
    const summary=JSON.parse(execFileSync(process.execPath,cmd,{encoding:"utf8",
      env:{...process.env,FILM:"0",WORLD_OUTPUT:dir},timeout:120000}))
    const report=JSON.parse(readFileSync(join(summary.out,"report.json")))
    assert.equal(report.sheet.lifts[0].atMs,4000)
    assert.equal(report.samples.length,180)
    assert.ok(report.samples.every(s=>s.calls>0 && s.calls<180 && s.triangles<1_200_000))
    return {
      path:report.samples.map(s=>s.location),
      cues:report.frames.map(f=>f.cue),
      middle:readFileSync(join(summary.out,"0090.png")),
      last:readFileSync(join(summary.out,"0179.png"))
    }
  }
  const base=run("base"), directed=run("directed"), low=run("directed","640x360",0), calm=run("reduced")
  for(const r of [directed,low,calm])assert.deepEqual(r.cues,base.cues)
  assert.deepEqual(directed.path,base.path)
  assert.deepEqual(low.path,base.path)
  assert.ok(calm.path.every(p=>p.every(v=>v===0)))
  assert.ok(!base.last.equals(directed.last),"Releasing the flock must change the image")
  assert.ok(base.middle.equals(directed.middle),"At the zero crossing, no previous lens offset should remain")
  console.log("Verified 720 frames across two views, three variants and two detail tiers.")
} finally {rmSync(dir,{recursive:true,force:true})}
