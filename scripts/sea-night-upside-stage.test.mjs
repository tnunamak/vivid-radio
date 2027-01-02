// Actual stage with the named Upside world and synthetic scalar cues; no visual rendering or music.
// Unlike the generic stage test, a place returns through "stays", not a portal's "home".
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE,card} from "./sea-calm-kit.mjs"
const {createSea}=await import("../public/sea/sea.js"),stage=await import("../public/sea/night-stage.js"),{TEST,WORLDS}=stage
const RELEASE=60,LONG=118,targets=[-24,-14,-7,-3,0,1,2,5,8,12,17,17.5,18,19,24],ramp=(a,b,t)=>{const k=Math.min(1,Math.max(0,(t-a)/(b-a)));return k*k*(3-2*k)}
const plan=Array.from({length:LONG*60},(_,n)=>{const t=n/60,full=ramp(RELEASE,RELEASE+.1,t)*(1-ramp(RELEASE+14,RELEASE+20,t));return {...SILENCE,level:.5+.4*full,low:.4,harmonic:.5,gather:t<RELEASE?ramp(RELEASE-6,RELEASE,t):0,release:t>=RELEASE&&t<RELEASE+1.2?1-(t-RELEASE)/1.2:0,after:full}})
function shellBox(w,e){
  const bounds=[Infinity,Infinity,-Infinity,-Infinity],p=new THREE.Vector3();let count=0
  for(const o of w.scene.children){
    if(o.name!=="upside-exterior"||!o.visible)continue
    const P=o.geometry.attributes.position,C=o.geometry.attributes.aCol,t=o.material.uniforms.uTime.value
    for(let i=0;i<P.count;i++){
      p.fromBufferAttribute(P,i);const f=ramp(16.8,29.8,-p.y),b=C.getZ(i)
      p.x+=b*f*f*Math.sin(t*.7+p.z*.3)*.55;p.z+=Math.abs(b)*f*Math.sin(t*.53+p.x*.7)*.45
      p.multiplyScalar(1.5).applyMatrix4(e.matrixWorldInverse);if(p.z>=-.5)continue
      p.applyMatrix4(e.projectionMatrix);count++;bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y);bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y)
    }
  }return count?bounds:null
}
const up=e=>new THREE.Vector3(0,1,0).applyQuaternion(e.quaternion.clone().invert()).y
const triangles=w=>w.scene.children.reduce((n,o)=>n+(o.visible&&o.isMesh&&o.geometry.index?Math.min(o.geometry.drawRange.count,o.geometry.index.count)/3*(o.geometry.instanceCount??1):0),0)
test("Upside returns upright to the actual sea lens",async()=>{
  let t=0,sea,w,made=0,gone=0,departure=null,cueAt=null,peak=0
  const states=[],rows=new Map(),exits=[],saved={name:TEST.name,at:TEST.at,calm:TEST.calm},entry=WORLDS.find(x=>x.name==="upside")
  const keep=WORLDS.splice(0,WORLDS.length,{...entry,load:async()=>{const m=await import("../public/sea/night-upside.js");return {*create(ctx){w=yield* m.create(ctx);made++;const dispose=w.dispose,draw=w.scene.onBeforeRender,step=w.step;w.step=f=>{if(cueAt===null&&f.music.release>.1)cueAt=t;step(f)}
    w.dispose=()=>{gone++;dispose()};w.scene.onBeforeRender=(...args)=>{draw?.(...args);const e=args[2],state=sea.water.night.state,u=w.scene.getObjectByName("upside-crowns").material.uniforms,d=t-RELEASE,shell=u.uShell.value,cs=w.scene.getObjectByName("upside-crowns").visible
      if(state==="away")return
      if(state==="stays"&&departure===null)departure=t
      peak=Math.max(peak,triangles(w))
      const mark=targets.find(x=>Math.abs(x-d)<.55);if(mark!==undefined&&(!rows.has(mark)||Math.abs(rows.get(mark).at-mark)>Math.abs(d-mark))){rows.set(mark,{at:d,state,up:up(e),shell,crowns:cs,flight:u.uFlight.value,entry:u.uNearGate.value,box:shell>.001?shellBox(w,e):null})}
      if(departure!==null&&state==="stays"&&Math.abs((t-departure)*2-Math.round((t-departure)*2))<.035&&t-departure<8.1)exits.push({dt:t-departure,up:up(e),shell,box:shell>.90?shellBox(w,e):null,pair:w.scene.getObjectByName("upside-pair").visible})
    };return w}}}})
  TEST.name="upside";TEST.at=null;TEST.calm=false
  try{
    sea=createSea({canvas:card(),width:412,height:892,quality:"phone",seed:2,plan})
    await sea.step(plan[0]);if(!sea.water.night)await sea.join({night:stage})
    sea.water.arc={__proto__:sea.water.arc,asked:[],moment:{get in(){return RELEASE-sea.water.uniforms.uTime.value},hold:6,size:1,song:1},claim(){return true}}
    for(let n=1;n<LONG*60;n++){t=n/60;sea.step(plan[n]);const state=sea.water.night.state;if(states.at(-1)!==state)states.push(state);if(n%2===0){sea.draw();await new Promise(setImmediate)}}
    assert.deepEqual(states,["away","approach","inside","stays","away"])
    assert.equal(made,1);assert.equal(gone,1);assert.ok(peak<=120000)
    const levelled=exits.filter(x=>x.dt>=2&&x.dt<=6&&x.shell>.9)
    assert.ok(levelled.length>=4,JSON.stringify(exits))
    assert.ok(levelled.every(x=>x.up>.96&&x.pair&&x.box&&x.box.every(b=>Math.abs(b)<.99)),JSON.stringify(levelled))
    assert.ok(cueAt!==null)
    console.log(JSON.stringify({states,cueAt,departure,peak,rows:[...rows],exits}))
  }finally{TEST.name=saved.name;TEST.at=saved.at;TEST.calm=saved.calm;WORLDS.splice(0,WORLDS.length,...keep);sea?.dispose()}
})
