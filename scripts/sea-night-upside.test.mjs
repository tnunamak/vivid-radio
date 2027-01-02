// The three crowns and the uninterrupted gravity hand-off, on the actual CPU-side world.
// Scalars are synthetic; a renderer that draws nothing is enough for geometry/camera tests.
import assert from "node:assert/strict"
import test from "node:test"
import {THREE, HERE, make, paper, worldOf} from "./night/made.mjs"
const {CROWNS}=await worldOf(HERE,"upside-geo")

const RELEASE=24,dt=1/60,steps=60,clamp=x=>Math.min(1,Math.max(0,x))
const signal=t=>({release:t>=0&&t<1?1:0,after:t>=0?1:0,gather:clamp((t+6)/6),level:.4,build:.3,hitKick:0,hitSnare:0})
const plan=Array.from({length:50*steps},(_,n)=>signal(n*dt-RELEASE))
const V=(...p)=>new THREE.Vector3(...p), box=points=>{
  const v=[Infinity,Infinity,-Infinity,-Infinity]
  for(const p of points){v[0]=Math.min(v[0],p.x);v[1]=Math.min(v[1],p.y);v[2]=Math.max(v[2],p.x);v[3]=Math.max(v[3],p.y)}return v
}
const project=(p,eye)=>p.clone().project(eye)
function crowns(w,eye=w.eye){
  const u=w.scene.getObjectByName("upside-crowns").material.uniforms,k=u.uOpen.value,s=u.uSpin.value,c=Math.cos(s),sn=Math.sin(s),geo=w.scene.getObjectByName("upside-crowns").geometry,P=geo.attributes.position,col=geo.attributes.aCol,points=[]
  for(let i=0;i<P.count;i++){
    const tier=Math.round(col.getX(i))-1;if(tier<0)continue
    const [,r,,extra]=CROWNS[tier],scale=(r+extra*k)/r,x=P.getX(i)*scale,z=P.getZ(i)*scale
    points.push(project(V((x*c-z*sn)*1.5,-P.getY(i)*1.5,(x*sn+z*c)*1.5),eye))
  }return box(points)
}
function dancer(w,i,eye=w.eye){
  const o=w.scene.getObjectByName("upside-dancers"),u=o.material.uniforms,S=o.geometry.attributes.aSeat,a=S.getX(i)+u.uRound.value,r=S.getY(i)*u.uWide.value.x,feature=S.getZ(i)>=3.5,f=feature?u.uFlight.value:0
  const at=V(Math.cos(a)*r,-31,Math.sin(a)*r).lerp(u.uLanding.value,f);at.z+=Math.sin(Math.PI*f)*4
  const big=u.uBig.value+(1.32-u.uBig.value)*f,head=at.clone().add(V(-Math.sin(Math.PI*f)*1.8*big,Math.cos(Math.PI*f)*1.8*big,0))
  return {at,feet:project(at.clone().multiplyScalar(1.5),eye),head:project(head.multiplyScalar(1.5),eye)}
}
const count=w=>w.scene.children.reduce((n,o)=>n+(o.visible&&o.isMesh&&o.geometry.index?Math.min(o.geometry.drawRange.count,o.geometry.index.count)/3*(o.geometry.instanceCount??1):0),0)
const level=e=>V(0,1,0).applyQuaternion(e.quaternion.clone().invert())
const finite=a=>a.every(Number.isFinite)

test("three readable crowns, six seconds of gathering, the 3.5 second roll and one flight",async()=>{
  const module=await worldOf(HERE,"upside")
  for(const [width,height] of [[412,892],[1280,720]]){
    const {world:w}=make(module,paper(),{width,height,plan,quality:{detail:.55}}),u=w.scene.getObjectByName("upside-crowns").material.uniforms
    const versions=w.scene.children.map(o=>[o.material?.version,o.material?.side]),seen=new Map(),jerks=[];let previous=w.eye.quaternion.clone(),peak=0
    for(let n=0;n<=40*steps;n++){
      const t=n*dt-RELEASE
      w.step({dt,music:signal(t),her:null})
      if(t>=0&&t<=3.5)jerks.push(previous.angleTo(w.eye.quaternion))
      previous.copy(w.eye.quaternion)
      if(n%15===0){w.scene.onBeforeRender(null,w.scene,w.eye);peak=Math.max(peak,count(w))}
      if([-7,-3,0,1,2,5,8,10,12,16].some(x=>Math.abs(t-x)<.0001)){
        const d=dancer(w,8),bounds=crowns(w);assert.ok(finite(bounds)&&finite(d.head.toArray()))
        seen.set(Math.round(t),{bounds,up:u.uUp.value.toArray(),gather:u.uGather.value,flight:u.uFlight.value,p:d.at.toArray(),head:d.head.toArray(),feet:d.feet.toArray()})
      }
    }
    const pins=w.scene.getObjectByName("upside-candles").geometry.attributes.aPin;assert.equal(pins.count,30);assert.equal(new Set(Array.from({length:pins.count},(_,i)=>pins.getX(i))).size,3)
    assert.equal(w.scene.getObjectByName("upside-dancers").geometry.instanceCount,9);assert.equal(w.scene.getObjectByName("upside-glass").geometry.instanceCount,246)
    assert.ok(seen.get(-3).gather>.35);assert.ok(seen.get(0).gather>.95);assert.ok(seen.get(0).up[0]>.999)
    assert.ok(seen.get(1).up[0]>.7&&seen.get(2).up[0]<.3);assert.ok(seen.get(5).up[0]<-.999)
    assert.ok(Math.max(...jerks)<.035);assert.ok(seen.get(8).flight<1e-7);assert.ok(Math.abs(seen.get(8).feet[0])<.6);assert.ok(seen.get(10).flight>.45&&seen.get(10).flight<.55);assert.ok(seen.get(12).flight>1-1e-7)
    assert.ok(Math.abs(seen.get(12).p[1]+17.8)<1e-3)
    for(const t of [-3,0,5,8,12,16]){const [l,b,r,h]=seen.get(t).bounds;assert.ok(l>-.99&&r<.99&&b>-.99&&h<.99,`${width} at ${t}: ${[l,b,r,h]}`)}
    assert.ok(peak<=120000)
    // The real borrowed-eye hook: establish decreasing ownership and test the outside after the return has settled.
    const e=w.eye.clone(),she=V(0,-20,20)
    w.place.see(e,.99,.99,she);w.place.see(e,.98,.98,she)
    const departure=[]
    for(let n=0;n<=8*steps;n++){
      w.step({dt,music:signal(16+n*dt),her:null});e.copy(w.eye);e.updateMatrixWorld();she.set(0,-20,20);w.place.see(e,Math.max(0,.98-n/180),Math.max(0,.98-n/180),she)
      w.scene.onBeforeRender(null,w.scene,e);peak=Math.max(peak,count(w))
      if([0,30,60,120,180,420].includes(n)){
        const shell=w.scene.getObjectByName("upside-exterior"),pair=w.scene.getObjectByName("upside-pair"),outside=box([[-20,-46,-20],[20,-46,-20],[-20,11,-20],[20,11,-20],[-20,-46,20],[20,-46,20],[-20,11,20],[20,11,20]].map(p=>project(V(...p),e)))
        departure.push({gone:n*dt,up:level(e).toArray(),shell:shell.material.uniforms.uShell.value,pair:pair.visible,outside})
      }
      w.place.see(w.eye,1,1)
    }
    assert.ok(departure.find(p=>p.gone===2).up[1]>.96);assert.ok(departure.find(p=>p.gone===3).pair)
    assert.ok(peak<=120000);assert.deepEqual(w.scene.children.map(o=>[o.material?.version,o.material?.side]),versions)
    console.log(JSON.stringify({width,height,peak,seen:[...seen],departure}))
    w.dispose()
  }
})
