// Freeze one production rig. Subtract an unlit frame so an idle sparkle,
// the bell's silhouette or the normal stroke cannot satisfy the test.
import { chromium } from "playwright-core"
import assert from "node:assert/strict"

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
  args:["--enable-gpu","--use-angle=gl"]})
try {
  const page=await browser.newPage()
  const errors=[]
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())})
  for(const path of ["node_modules/three/build/three.min.js","public/shoal.js","public/jellyfish.js"])
    await page.addScriptTag({path})
  const result=await page.evaluate(()=>{
    const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-2,2,1.2,-3.8,.1,20)
    camera.position.z=8
    const renderer=new THREE.WebGLRenderer()
    renderer.setSize(240,300)
    const target=new THREE.WebGLRenderTarget(240,300)
    renderer.setRenderTarget(target)
    const rig=createJellyfish(THREE,scene,new THREE.Vector3(0,1,0),createTrail)(1,0x44c6e8,0xff7055,31,true)
    const pose={phase:0,amp:0,vx:0,vy:0,vz:0,glow:0}
    const music={snare:0,shimmer:0,swell:0}
    function draw(age,reduced=false,reset=false){
      rig.animate(0,1/60,Object.freeze({...pose,age}),music,
        {pressure:0,ripple:0,beatEnv:0,slowLevel:0,reduced,main:true})
      if(reset)rig.resetMotion()
      renderer.render(scene,camera)
      const pixels=new Uint8Array(240*300*4)
      renderer.readRenderTargetPixels(target,0,0,240,300,pixels)
      return pixels
    }
    function probe(visible,heights){
      for(const child of rig.group.children)child.visible=visible(child)
      const off=draw(5), frames=Array.from({length:29},(_,i)=>draw(i*.05))
      const dark=[draw(.45,true),draw(.45,false,true),frames.at(-1)].every(p=>p.every((v,i)=>off[i]===v))
      const peaks=heights.map(y=>{
        const row=Math.round((y+3.8)*60)
        const light=frames.map(p=>{
          let sum=0
          for(let i=(row-3)*960;i<(row+3)*960;i+=4)sum+=p[i+1]-off[i+1]
          return sum
        })
        return {ms:light.indexOf(Math.max(...light))*50,green:Math.max(...light)}
      })
      return {dark,peaks}
    }
    return [
      probe(o=>o===rig.bell,[.69,-.27]),
      probe(o=>o.isLineSegments,[-.16,-2.35]),
      probe(o=>o.geometry?.isBufferGeometry && o.geometry.type==="PlaneGeometry",[-.1,-1.65])
    ]
  })
  assert.deepEqual(errors,[])
  for(const {dark,peaks:[root,tip]} of result){
    assert.ok(dark && root.green>100 && tip.green>100 && root.ms+150<tip.ms,JSON.stringify(result))
  }
  for(const strand of result.slice(1))
    assert.ok(Math.abs(result[0].peaks[1].ms-strand.peaks[0].ms)<=100,JSON.stringify(result))
  console.log("Rendered answer peaks in milliseconds (bell, threads, arms)",result.map(r=>r.peaks.map(p=>p.ms)))
} finally {await browser.close()}
