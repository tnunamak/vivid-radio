import assert from "node:assert/strict"
import test from "node:test"
import {HERE,THREE,make,paper,worldOf} from "./night/made.mjs"
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), sat=x=>Math.max(0,Math.min(1,x)), mix=(a,b,k)=>a+(b-a)*k, ss=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)}
// Exact CPU arithmetic from the two body vertex shaders, not an estimate from undeformed geometry.
function sway(p,u){
  const x=p.x,sleep=u.uSleep.value,b=1+(1+1.6*sleep)*u.uBreath.value*(.010+.012*Math.exp(-(((x+8)/34)**2)))
  p.y*=b;p.z*=b;const t=ss(-22,98,x)*(1-sleep)
  p.y+=u.uSwim.value*Math.sin(x*.040-u.uPhase.value)*t*9;p.z+=u.uSwim.value*Math.sin(x*.026-u.uPhase.value*.6+1)*t*7;return p
}
function wing(a,v,u){
  const pair=u.uPair.value,fold=u.uFold.value,flap=u.uFlap.value,T=u.uT.value
  const span=mix(44,28,pair)*mix(.05,1,fold), chord=mix(36,26,pair)*Math.max(0,1-Math.max(v,0)**1.35)**.90
  const lead=mix(3,36,pair)+mix(-3,2,pair)*Math.sin(v*2.4)+mix(34,30,pair)*v*v*mix(.35,1,fold),rib=Math.abs(Math.cos(v*v*3+v*11)),edge=-ss(.25,1,a)*9*(1-rib)**2*fold*(1-v),x=lead+a*chord+edge
  const base=mix(-1.38,mix(.66,.38,pair)+.12*Math.sin(flap-pair*.9),fold),tip=mix(.05,.14*Math.sin(flap-1.15-pair*.9)+.2,fold),root=15*(1-Math.min(1,(x-12)**2/2700))*mix(.72,.93,fold),an=base+tip*v
  let z=root*(1-.3*v)+span*v*Math.cos(an),y=mix(-1.6,-.2,fold)+span*(v*Math.sin(base)+tip*.62*v*v)
  y+=(Math.sin(v*6-T*.8+a*3)*.9+Math.sin(a*9-T*1.1+v*4)*.7*a)*v*fold-3*a*a*v*fold-2.6*(1-rib)*a*fold*ss(0,.2,v)
  y+=mix(1.5*Math.sin(a*25)*v,0,fold);z+=mix(1.1*Math.cos(a*25)*v,0,fold)
  return sway(V(x,y,z*u.uSide.value),u)
}
function silhouette(world,e){
  const box=[Infinity,Infinity,-Infinity,-Infinity], p=V(),q=V()
  world.scene.traverseVisible(o=>{
    const g=o.geometry,u=o.material?.uniforms;if(!g||!u)return
    const a=g.attributes.position
    if(g.attributes.aLie){const l=g.attributes.aLie;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).lerp(q.fromBufferAttribute(l,i),u.uSleep.value);record(sway(p,u).applyMatrix4(o.matrixWorld))}}
    else if(u.uSide&&u.uPair){for(let i=0;i<a.count;i++)record(wing(a.getX(i),a.getY(i),u).applyMatrix4(o.matrixWorld))}
  })
  function record(p){p.project(e);box[0]=Math.min(box[0],p.x);box[1]=Math.min(box[1],p.y);box[2]=Math.max(box[2],p.x);box[3]=Math.max(box[3],p.y)}
  return box
}

test("eye holds, coast passes, body and fins remain whole in two exit lenses",async()=>{
  const module=await worldOf(HERE,"leviathan"),{foretold}=await worldOf(HERE,"stage-guest")
  for(const [W,H] of [[412,892],[1280,720]]){
    const w=make(module,paper(),{seed:17,width:W,height:H,quality:{detail:.55}}).world
    let u,body,tri=0;w.scene.traverse(o=>{if(o.geometry?.attributes.aLie){u=o.material.uniforms;body=o}if(o.geometry)tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.geometry.isInstancedBufferGeometry?o.geometry.instanceCount:1)})
    assert.ok(tri<=120000);const eye=new THREE.PerspectiveCamera(52,W/H,.2,4000),she=V(0,4,30),snap=V(),targets=new Set([-24,-14,-7,-3,-2,0,1,2,2.5,3,4,5,6,8,10,12,16,17,17.5,18,19,24,26]),sizes=new Map()
    let peak=0
    for(let n=0;n<=64*60;n++){
      const t=n/60-37.5;w.step({dt:1/60,music:foretold(37.5,n)});peak=Math.max(peak,u.uWarning.value)
      if(t===-2)assert.ok(u.uWarning.value<.01)
      eye.copy(w.eye);if(t<=-14){eye.position.set(-4,8,t<-20?94:70);eye.lookAt(3,5,0);eye.updateMatrixWorld();w.place.see(eye,0,0,she.copy(snap))}else eye.updateMatrixWorld()
      if(t>=17){const g=t-17,k=1-ss(0,5,g);eye.position.set(8*g,7,50+g*8).lerp(w.eye.position,k);eye.lookAt(0,4,0);eye.updateMatrixWorld();w.place.see(eye,k,1-ss(.2,4,g),she.copy(snap))}
      if(!targets.has(t))continue
      const box=t<12&&t>-14?null:silhouette(w,eye),e=u.uE.value.clone().applyMatrix4(body.matrixWorld).project(eye)
      sizes.set(t,{box,eye:e.toArray(),pos:w.eye.position.clone(),open:u.uOpen.value,wing:u.uFold.value,warning:u.uWarning.value})
      if(box)assert.ok(box.every(Number.isFinite));if(t<=-14)assert.ok(box[2]-box[0]>.4)
      console.log(W,t,JSON.stringify({box:box?.map(v=>+v.toFixed(3)),eye:e.toArray().map(v=>+v.toFixed(3)),open:u.uOpen.value.toFixed(2),wing:u.uFold.value.toFixed(2),warning:u.uWarning.value.toFixed(2)}))
      if(t>=12&&t<17||t>=18){assert.ok(box.every(v=>Math.abs(v)<.98),`${W} crop at ${t}: ${box}`);assert.ok((box[2]-box[0])/2>.53,`${W} toy at ${t}: ${box}`)}
    }
    assert.ok(peak>.6);for(const t of [2.5,3,4,5,6]){const a=sizes.get(t);assert.ok(a.open>.99);assert.ok(Math.abs(a.eye[0])<.25&&Math.abs(a.eye[1])<.65);assert.ok(a.pos.distanceTo(sizes.get(3).pos)<.5)}
    assert.ok(sizes.get(8).wing<sizes.get(10).wing&&sizes.get(10).wing<sizes.get(12).wing)
    console.log("triangles",W,tri);w.dispose()
  }
})

test("lamp halos are premultiplied over pale water, not additive",async()=>{
 const w=make(await worldOf(HERE,"leviathan"),paper(),{quality:{detail:.55}}).world
 let lamp;w.scene.traverse(o=>{if(o.geometry?.attributes.aGlow)lamp=o.material})
 assert.equal(lamp.blendSrc,THREE.OneFactor);assert.equal(lamp.blendDst,THREE.OneMinusSrcAlphaFactor)
 assert.match(lamp.fragmentShader,/vec4\(c\*alpha,alpha\)/)
 w.dispose()
})
