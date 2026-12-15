import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs"

const dir=mkdtempSync("runtime/world/overlap-")
try{
  const file=dir+"/step.wav", commands=dir+"/commands.json"
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i",
    "aevalsrc=sin(2*PI*110*t)*if(lt(t\\,4)\\,0.015\\,0.5):d=12:s=44100",file])
  const pcm=execFileSync("ffmpeg",["-v","error","-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
  const recording=createHash("sha256").update(pcm).digest("hex")
  const events=[3000,8100].map(atMs=>({atMs,type:"reaction",kind:"fire",group:true}))
  writeFileSync(commands,JSON.stringify({version:2,viewport:{width:320,height:512},recording,seed:17,events}))
  for(const tier of [0,2]){
    const {out}=JSON.parse(execFileSync(process.execPath,["scripts/world/lab.mjs",file,"1","10","320x512","directed",String(tier)],
      {env:{...process.env,WORLD_OUTPUT:dir,COMMANDS:commands,ENCOUNTER:"eclipse",FPS:"15",FILM:"0",LIGHT_FRAMES:"60,135"}}))
    const [during,after]=JSON.parse(readFileSync(out+"/lights.json")).map(x=>x.reaction)
    console.log({tier,during,after})
    assert.ok(during.gain<1 && during.dimmedLight>0 && during.dimmedLight<during.fullLight)
    assert.equal(after.gain,1)
    assert.ok(after.fullLight>0 && after.dimmedLight===after.fullLight)
  }
}finally{rmSync(dir,{recursive:true,force:true})}
