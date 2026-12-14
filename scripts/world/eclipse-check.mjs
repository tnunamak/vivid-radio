// Hold the ambient orbit, spectrum and camera still. Only the cue changes.
// Optionally compare rest frames to a previous version of the same rig.
import {chromium} from "playwright-core"
import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {writeFileSync} from "node:fs"

const base=process.argv[2]
const original=base && execFileSync("git",["show","--end-of-options",base+":public/orrery.js"],{encoding:"utf8"})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
  args:["--enable-gpu","--use-angle=gl"]})
try {
  const page=await browser.newPage(), errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
  await page.addScriptTag({path:"node_modules/three/build/three.min.js"})
  if(original)await page.addScriptTag({content:original+"\nwindow.original=window.makeOrrery"})
  await page.addScriptTag({path:"public/orrery.js"})
  const result=await page.evaluate(()=>{
    const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true})
    const size=256
    renderer.setSize(size,size)
    const camera=new THREE.PerspectiveCamera(58,1,.1,100)
    const music={bass:.4,mid:.5,air:.35,pulse:0,energy:.4}
    const sheet=document.createElement("canvas")
    sheet.width=size*4;sheet.height=size*3
    const ctx=sheet.getContext("2d")
    const views=[[-3,-7,26],[26,0,0],[0,0,-26],[0,26,0],[0,-26,0],[-26,0,0],[26,26,-26]]
    function rig(make){
      const root=new THREE.Group(),update=make(THREE,root,13)
      return (view,age,tier=2,variation=.14,strength=1)=>{
        camera.position.fromArray(view)
        camera.lookAt(0,0,0)
        update(10,music,camera.position,age===null?null:{age,strength},tier,variation)
        renderer.render(root,camera)
        if(renderer.info.render.calls!==6)throw Error("Draw count changed")
        return renderer.domElement.toDataURL()
      }
    }
    const reference=window.original && rig(window.original)
    const draw=rig(window.makeOrrery)
    const counts=()=>({...renderer.info.memory,programs:renderer.info.programs.length})
    const rest=views.map(v=>draw(v,null))
    if(reference)views.forEach((v,i)=>{
      if(reference(v,null)!==rest[i])throw Error("Original rest frame differs at "+i)
    })
    const before=counts()
    for(const [i,v] of views.entries()){
      const frames=[null,0,.65,2.2].map((age,j)=>{
        const png=draw(v,age)
        if(i<3)ctx.drawImage(renderer.domElement,j*size,i*size)
        return png
      })
      if(new Set(frames).size!==4)throw Error("Missing phase at "+i)
      if(draw(v,.65,2,.67)===frames[2])throw Error("No regional variation at "+i)
      if(draw(v,2.2,0)===frames[3])throw Error("Missing tier change at "+i)
      if(draw(v,2.2,0)===rest[i])throw Error("Missing low-tier ripple at "+i)
      if(draw(v,0)!==frames[1])throw Error("Seek left a trail at "+i)
      for(const png of [draw(v,null),draw(v,0,2,.5,0),draw(v,-2.4),draw(v,4.8)])
        if(png!==rest[i])throw Error("Residual cue at "+i)
    }
    const after=counts()
    renderer.dispose()
    return {before,after,png:sheet.toDataURL().split(",")[1]}
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(result.after,result.before)
  writeFileSync("runtime/world/eclipse.png",Buffer.from(result.png,"base64"))
  console.log("Seven viewpoints, six draws, stable resources",result.after)
} finally {await browser.close()}
