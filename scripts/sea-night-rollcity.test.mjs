import assert from "node:assert/strict"
import test from "node:test"
import {HERE,THREE,paper,make,worldOf} from "./night/made.mjs"
import {shadersOf} from "./night/shaders.mjs"
import {BACK,STEP,SEGS} from "../public/sea/night-rollcity-shaders.js"
import {GIRTH,R} from "../public/sea/night-rollcity-kit.js"

test("one street, readable red umbrella and a whole lantern town after departure",async()=>{
 const ts=[-24,-14,-7,-3,0,1,2,5,8,12,17,17.5,18,19,24], rows=[]
 for(const [width,height] of [[412,892],[1280,720]]){
  const {world:w}=make(await worldOf(HERE,"rollcity"),paper(),{quality:{detail:1},width,height})
  const red=w.scene.children.find(o=>o.geometry?.attributes.aKind&&!o.geometry.attributes.iO&&Array.from(o.geometry.attributes.aKind.array).includes(8)),u=red.material.uniforms,way=u.tWay.value.image.data,umb=w.scene.children.find(o=>o.geometry?.attributes.iO&&o.geometry.instanceCount===100),she=new THREE.Vector3(),ext=new THREE.PerspectiveCamera(60,width/height,.2,3000)
  assert.ok(red&&umb);assert.equal(umb.geometry.instanceCount,100);assert.ok(w.scene.children.some(o=>o.geometry?.attributes.iO&&o.geometry.instanceCount===18))
  const p=new THREE.Vector3(),C=new THREE.Vector3(),T=new THREE.Vector3(),N=new THREE.Vector3(),B=new THREE.Vector3()
  const music=t=>({release:t>=0&&t<.45?1:0,after:t>=0&&t<17?1:0,low:.3,level:.45,hitKick:0})
  let peak=0
  for(let n=-24*60;n<=24*60;n++){
   const t=n/60;w.step({dt:1/60,music:music(t)});let e=w.eye
   if(t < -7){e=ext;e.position.set(0,0,t<-18?150:85);e.lookAt(0,0,-20);e.updateMatrixWorld();w.place.see(e,0,0,she)}
   else if(t>=17){e=ext;const z=Math.min(1,(t-17)/7),own=1-z*z*(3-2*z);e.position.set(3,-5,35+65*z);e.lookAt(0,0,-16);e.updateMatrixWorld();w.place.see(e,own,own,she)}
   else w.place.see(e,1,1,she)
   let tri=0;w.scene.traverseVisible(o=>{if(o.isMesh){const g=o.geometry,nn=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count);tri+=nn/3*(g.isInstancedBufferGeometry?g.instanceCount:o.isInstancedMesh?o.count:1)}});peak=Math.max(peak,tri)
   if(!ts.includes(t))continue
   assert.ok(way.every(Number.isFinite));for(let i=1;i<SEGS;i++)assert.ok(way[i*4+2]<way[(i-1)*4+2])
   const actor=new THREE.Vector3().copy(red.position).add(new THREE.Vector3(0,2,0)).project(e),bounds=[Infinity,Infinity,-Infinity,-Infinity]
   for(let i=0;i<SEGS;i++){const s=BACK+i*STEP;if(s<u.uCut.value.x||s>u.uCut.value.y)continue;const o=i*4,a=o+SEGS*4,b=a+SEGS*4,k=way[o+3],ww=way[a+3];C.fromArray(way,o);T.fromArray(way,a).normalize();N.fromArray(way,b).normalize();B.crossVectors(T,N)
    for(let j=0;j<=24;j++){const x=(-GIRTH/2+j*GIRTH/24)*ww*(1-.6*u.uOpen.value),ang=x*k;p.copy(C).addScaledVector(N,-R+(1-Math.cos(ang))/k).addScaledVector(B,Math.sin(ang)/k).multiplyScalar(.5).project(e);if(p.z< -1||p.z>1)continue;bounds[0]=Math.min(bounds[0],p.x);bounds[1]=Math.min(bounds[1],p.y);bounds[2]=Math.max(bounds[2],p.x);bounds[3]=Math.max(bounds[3],p.y)}}
   if(t===-7)assert.equal(u.uChase.value,0);if(t===-3)assert.ok(u.uChase.value>.4&&u.uChase.value<1);if(t===0)assert.equal(u.uChase.value,1);if(t===5||t===12||t===17)assert.equal(u.uOpen.value,1);if(t===19||t===24)assert.ok(u.uOpen.value<.01);if(t===2||t===5||t===8||t===12||t===17){assert.ok(Math.abs(actor.x)<.9&&Math.abs(actor.y)<.9,JSON.stringify({t,actor:actor.toArray()}));assert.ok(u.uCanopy.value>.99)}
   if(t===8||t===12){assert.equal(umb.visible,true);assert.ok(u.uFloat.value>=t-.02)}
   if(t===19||t===24){assert.ok(bounds.every(x=>Math.abs(x)<=1.01),JSON.stringify({width,t,bounds}));assert.ok((bounds[3]-bounds[1])/2>.20&&(bounds[3]-bounds[1])/2<.60,JSON.stringify({width,t,bounds}))}
   rows.push({width,t,tri,bounds:bounds.map(x=>+x.toFixed(2)),actor:actor.toArray().map(x=>+x.toFixed(2)),open:+u.uOpen.value.toFixed(2),chase:+u.uChase.value.toFixed(2)})
  }
  assert.ok(peak<=120000,String(peak));console.log("peak",width,peak);w.dispose()
 }
 console.log(JSON.stringify(rows));assert.ok((await shadersOf("rollcity")).stops<=8)
})
