// Rehearse a single cue with the recorded pose, before the station post pass.
import {chromium} from "playwright-core"
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs"
import {createHash} from "node:crypto"
import {execFileSync} from "node:child_process"
import assert from "node:assert/strict"
import {direction,momentsFor,present} from "../../runtime/world/core/direction.mjs"

const [path,at,audio]=process.argv.slice(2)
const lift=Number(at)
if(!path||!Number.isSafeInteger(lift))throw Error("Supply a lab report captured with OBSERVE=passageSchool and a lift time in ms")
const {summary,sheet,samples}=JSON.parse(readFileSync(path))
const {fps,viewport:{width,height},tier}=summary
const moment=momentsFor(sheet).find(c=>c.atMs===lift)
assert.ok(moment,"Unknown musical lift")
assert.equal(summary.observed,"passageSchool","Capture the palace school with OBSERVE=passageSchool")
assert.equal(summary.variant,"directed","Use the scored flight for this rehearsal")
if(audio){
  const pcm=execFileSync("ffmpeg",["-v","error","-threads","2","-i",audio,"-ac","1","-ar","8000","-f","s16le","-"],{maxBuffer:64*1024*1024})
  assert.equal(createHash("sha256").update(pcm).digest("hex"),sheet.recording,"Wrong recording")
}
const start=moment.cueMs/1000-2
const first=samples.findIndex(s=>s.time>=start-1e-6)
const frames=samples.slice(first,first+7*fps).map(s=>{
  assert.ok(s.subject?.visible,"Record a complete flight through the city")
  const cue=direction(sheet,sheet.recording,s.time*1000)
  return {...s.subject,fov:s.fov,age:s.time-moment.cueMs/1000,passage:present(cue,{manual:true,reduced:false,encounter:"passage"}).passage}
})
assert.ok(first>=0 && frames.length===7*fps && Math.abs(frames[0].age+2)<1/fps,"Need two seconds before and five after the lift")
const out=mkdtempSync("runtime/world/isolation-")
const scratch=mkdtempSync(out+"/frames-")
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",args:["--enable-gpu","--use-angle=gl"]})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
  for(const path of ["node_modules/three/build/three.min.js","public/passage-school.js","public/palace.js"])
    await page.addScriptTag({path})
  const moduleURL="data:text/javascript;base64,"+readFileSync("scripts/world/visibility.mjs").toString("base64")
  await page.evaluate(async ({width,height,tier,anchor,moduleURL})=>{
    const {measureVisibility}=await import(moduleURL)
    const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true})
    renderer.setSize(width,height)
    renderer.setClearColor(0x05060a)
    const camera=new THREE.PerspectiveCamera(58,width/height,.1,240)
    const root=new THREE.Group(), update=makePalace(THREE,root,30)
    const school=root.getObjectByName("passageSchool")
    const city=root.children.filter(o=>o!==school)
    const full=school.geometry
    // The production draw alternates banks. Retain the original attributes
    // and ordering when drawing each half, including the low-tier prefix.
    const banks=[0,1].map(bank=>{
      const g=full.clone()
      for(const attr of Object.values(g.attributes)){
        if(!attr.isInstancedBufferAttribute)continue
        const a=attr.array,n=attr.itemSize
        for(let i=0;i<attr.count/2;i++)a.copyWithin(i*n,(2*i+bank)*n,(2*i+bank+1)*n)
      }
      return g
    })
    const canvas=document.createElement("canvas")
    canvas.width=width*3;canvas.height=height
    const ctx=canvas.getContext("2d",{willReadFrequently:true})
    const matrix=new THREE.Matrix4()
    window.isolate=f=>{
      const row={age:f.age}
      for(const [column,name] of ["alone","city","moving"].entries()){
        const pose=column===2?f:anchor
        matrix.fromArray(pose.camera).decompose(camera.position,camera.quaternion,camera.scale)
        camera.fov=pose.fov
        camera.updateProjectionMatrix()
        school.geometry=full
        update(f.time,f.music,camera.position,f.passage,tier)
        const active=school.visible
        for(const mesh of city)mesh.visible=column!==0
        function draw(geo){
          school.visible=!!geo && active
          if(geo)school.geometry=geo
          renderer.render(root,camera)
          ctx.drawImage(renderer.domElement,column*width,0)
          return ctx.getImageData(column*width,0,width,height).data
        }
        const background=draw(null)
        row[name]=banks.map(g=>{
          g.instanceCount=full.instanceCount/2
          return measureVisibility(background,draw(g),width,height)
        })
        draw(full)
      }
      return {row,png:canvas.toDataURL().split(",")[1]}
    }
  },{width,height,tier,anchor:frames[0],moduleURL})
  const rows=[]
  for(const [i,frame] of frames.entries()){
    const {row,png}=await page.evaluate(f=>isolate(f),frame)
    assert.deepEqual(errors,[])
    rows.push(row)
    writeFileSync(scratch+"/"+i+".png",Buffer.from(png,"base64"))
  }
  const sound=audio?["-ss",String(frames[0].age+lift/1000),"-i",audio,"-map","0:v","-map","1:a","-c:a","aac"]:[]
  execFileSync("ffmpeg",["-v","error","-framerate",String(fps),"-i",scratch+"/%d.png",...sound,"-t","7","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-pix_fmt","yuv420p","-c:v","libx264","-threads","2",out+"/isolation.mp4"])
  writeFileSync(out+"/visibility.json",JSON.stringify({lift,width,height,fps,rows}))
  console.log(out)
}finally{await browser.close();rmSync(scratch,{recursive:true,force:true})}
