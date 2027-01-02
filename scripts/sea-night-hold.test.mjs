import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {createHold,HOLD_ERROR,HOLD_NEAR,HOLD_MAX,HOLD_WIDE} from "../public/sea/night-hold.js"

const W=824,H=1784,TW=Math.round(W*.7),TH=Math.round(H*.7),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),gate=V(0,3,0)
const corners=Array.from({length:8},(_,i)=>V(i&1?18:-18,i&2?23:-12,i&4?12:-28))
const eye=new THREE.PerspectiveCamera(54,W/H,.2,600),screen=[0,0,0,0],tmp=V(),look=V(),p=V(),q=V(),inv=new THREE.Matrix3()
const key={}, set=(z,t=0,sway=true)=>{eye.position.set(sway?.35*Math.sin(t*.8):0,3+(sway?.22*Math.sin(t*.73):0),z);look.set(sway?.65*Math.sin(t*.21):0,3+(sway?.33*Math.cos(t*.27):0),0);eye.lookAt(look);eye.updateMatrixWorld();return eye}
function bounds(){let l=9,r=-9,b=9,t=-9;for(const point of corners){tmp.copy(point).project(eye);l=Math.min(l,tmp.x);r=Math.max(r,tmp.x);b=Math.min(b,tmp.y);t=Math.max(t,tmp.y)}screen[0]=Math.max(-1,l-.02);screen[1]=Math.max(-1,b-.02);screen[2]=Math.min(1,r+.02);screen[3]=Math.min(1,t+.02);return screen}
const decide=(h,t,still=HOLD_MAX,k=key,w=W,allow=true)=>h.plan(eye,corners,gate,bounds(),t,w,H,TW,TH,still,k,allow)
const commit=(h)=>h.commit(eye,corners,gate,screen)
function errorOn(hold,saved){inv.copy(hold.warp).invert();let worst=0;for(let i=0;i<9;i++){const P=i<8?corners[i]:gate;p.copy(P).project(saved);q.copy(P).project(eye);if(Math.max(Math.abs(q.x),Math.abs(q.y))>1)continue;/* nobody sees it */p.z=1;p.applyMatrix3(inv);p.divideScalar(p.z);worst=Math.max(worst,Math.hypot((p.x-q.x)*W/2,(p.y-q.y)*H/2))}return worst}
test("plane homography maps the plane it is held by exactly under perspective, motion, skew and zoom",()=>{const h=createHold(THREE),saved=set(130,0,false).clone();saved.updateMatrixWorld();decide(h,0);commit(h)
  // Project a point on the saved eye's gate plane. The box reaches from 12 m before the gate to 28 m behind it: seen from 130 m the plane lies at 2/(1/118+1/158) m. This directly checks the analytic inverse lookup independent of inspect().
  eye.position.x=.1;eye.position.z-=.04;eye.lookAt(V(.2,3,0));eye.fov=54.02;eye.updateProjectionMatrix();eye.projectionMatrix.elements[8]+=.0001;eye.updateMatrixWorld();const a=decide(h,.01)
  assert(!a.fresh,a.reason);const z=130-2/(1/118+1/158);for(const P of [V(0,3,z),V(-8,6,z),V(9,-4,z)]){p.copy(P).project(eye);p.z=1;p.applyMatrix3(a.warp);p.divideScalar(p.z);q.copy(P).project(saved);assert(Math.hypot(p.x-q.x,p.y-q.y)<1e-6)}eye.fov=54;eye.updateProjectionMatrix()
})
test("25-second 130m to 20m path and each 100-picture window: retained errors <= 0.7 dots",()=>{const h=createHold(THREE),saved=eye.clone();let maxError=0,maxPrevious=0,draws=0,held=0,blend=0,counts={}
  for(let n=0;n<=1500;n++){const t=n/60;set(130-110*t/25,t);const a=decide(h,t);if(a.fresh){draws++;if(a.reason!=="direct"){saved.copy(eye);saved.updateMatrixWorld();commit(h)}}else{held++;const actual=errorOn(a,saved);maxError=Math.max(maxError,actual);assert(actual<=HOLD_ERROR+1e-5,`${n}: ${actual}`)}
    if(a.oldSlot>=0){blend++;maxPrevious=Math.max(maxPrevious,a.previousError);assert(a.mix===1/3||a.mix===2/3);assert((1-a.mix)*a.previousError+a.mix*a.error<=HOLD_ERROR+1e-5)}
    if(eye.position.distanceTo(gate)<=HOLD_NEAR)assert(a.fresh&&a.reason==="direct")
  }
  for(const distance of [130,100,70,50]){h.reset();let d=0,r=0,worst=0;for(let n=0;n<100;n++){let t=n/60;set(distance+3.3-4*t,t);const a=decide(h,t);if(a.fresh){d++;if(a.reason!=="direct"){saved.copy(eye);saved.updateMatrixWorld();commit(h)}}else{r++;worst=Math.max(worst,errorOn(a,saved));assert(worst<=HOLD_ERROR+1e-5)}}counts[distance]={draws:d,held:r,worst}}
  console.log(JSON.stringify({draws,held,blend,maxError,maxPrevious,counts}));assert(held>0&&draws<1501)
})
test("age, shorter still, zero still, distance, time reversal, box, identity, size and disable",()=>{const h=createHold(THREE);set(130,0,false);assert(decide(h,0).fresh);commit(h)
  assert(!decide(h,.099).fresh);assert.equal(decide(h,.100).reason,"age");commit(h)
  assert(!decide(h,.119,.02).fresh);assert.equal(decide(h,.120,.02).reason,"age");commit(h)
  assert.equal(decide(h,.121,0).reason,"age");commit(h)
  assert.equal(decide(h,.12).reason,"clock");commit(h)
  assert.equal(decide(h,.125,HOLD_MAX,{}).reason,"place");commit(h)
  assert.equal(decide(h,.13,HOLD_MAX,key,W+1).reason,"place");commit(h)
  assert.equal(decide(h,.14).reason,"size");commit(h)
  assert.equal(h.plan(eye,corners,gate,bounds(),.145,W,H,TW+1,TH,HOLD_MAX,key).reason,"size");commit(h);assert.equal(decide(h,.146).reason,"size");commit(h)
  corners[0].x-=.1;assert.equal(decide(h,.15).reason,"box");commit(h);corners[0].x+=.1
  set(45,0,false);assert.equal(decide(h,.16).reason,"direct")
  set(130,0,false);assert.equal(decide(h,.17,HOLD_MAX,key,W,false).reason,"direct")
})
test("parallax and edge invalidation; margin and three-picture premultiplied blend states",()=>{const h=createHold(THREE)
  set(130,0,false);decide(h,0);assert(h.cut[2]>(screen[2]-screen[0])*TW/2);commit(h)
  set(127,0,false);assert.equal(decide(h,.01).reason,"parallax")
  h.reset();set(130,0,false);eye.lookAt(V(27,3,0));eye.updateMatrixWorld();decide(h,0);commit(h);set(130,0,false);const turn=decide(h,.01);assert(turn.fresh&&["edge","geometry"].includes(turn.reason),turn.reason)
  h.reset();set(130,0,false);eye.fov=32;eye.updateProjectionMatrix();decide(h,0);commit(h);eye.fov=54;eye.updateProjectionMatrix();const wider=decide(h,.01);assert(wider.fresh&&wider.reason==="edge",wider.reason)
  h.reset();set(130,0,false);decide(h,0);commit(h)
  assert(!decide(h,.05).fresh);eye.lookAt(V(1.3,3,0));eye.updateMatrixWorld();let a=decide(h,.100);assert(a.fresh&&a.shift>1,a.reason);commit(h);assert.equal(a.mix,1/3);assert.notEqual(a.oldSlot,a.slot)
  a=decide(h,.116);assert(!a.fresh);assert.equal(a.mix,2/3);a=decide(h,.132);assert.equal(a.mix,1);assert.equal(a.oldSlot,-1)
  h.beforeEye(eye);assert(h.sameEye(eye));eye.position.x+=1;eye.updateMatrixWorld();assert(!h.sameEye(eye))
})
test("one output and scratch identities; no Three constructors after setup",()=>{let constructed=0;const measured={...THREE};for(const name of ["Vector3","Vector4","Matrix3","Matrix4"])measured[name]=class extends THREE[name]{constructor(...args){super(...args);constructed++}}
  const h=createHold(measured),allocated=constructed,refs=[h.cut,h.warp,h.oldWarp,h.rect,h.oldRect];for(let n=0;n<1000;n++){set(100,n/60);let a=decide(h,n/60);assert.equal(a,h);if(a.fresh&&a.reason!=="direct")commit(h);assert.equal(a.cut,refs[0]);assert.equal(a.warp,refs[1]);assert.equal(a.oldWarp,refs[2]);assert.equal(a.rect,refs[3]);assert.equal(a.oldRect,refs[4])}assert.equal(constructed,allocated)
})
test("a wider kept picture: the fresh one is laid on dot for dot, and of a place beyond the edge nothing is missing as the lens turns",()=>{
  const wide=HOLD_WIDE,all=[-1,-1,1,1],draw=[-1,-1,1,1],big=corners.map(c=>c.clone().multiplyScalar(3)),ask=(h,t,far)=>h.plan(eye,big,gate,all,t,W,H,Math.round(TW*far),Math.round(TH*far),HOLD_MAX,key,true,draw)
  for(const far of [1,wide]){const h=createHold(THREE);set(130,0,false);ask(h,0,far);h.commit(eye,big,gate,all,far)
    p.set(.4,-.9,1).applyMatrix3(h.warp);p.divideScalar(p.z);assert(Math.abs(p.x-.4/far)<1e-9&&Math.abs(p.y+.9/far)<1e-9)
    eye.lookAt(V(1.2,3,0));eye.updateMatrixWorld();const a=ask(h,.03,far);assert.equal(a.fresh,far===1);if(far===1)assert.equal(a.reason,"edge")
    else{const mid=V(0,3,130-2/(1/(130-36)+1/(130+84)));p.copy(mid).project(eye);p.z=1;p.applyMatrix3(a.warp);p.divideScalar(p.z);set(130,0,false);q.copy(mid).project(eye);assert(Math.hypot(p.x-q.x/far,p.y-q.y/far)<1e-6)}}
})
test("what cannot be kept is drawn as if nothing were kept: no reserve, no blend, no more dots than today",()=>{
  const all=[-1,-1,1,1],draw=[-1,-1,1,1],big=corners.map(c=>c.clone().multiplyScalar(3)),w=Math.round(TW*HOLD_WIDE),hh=Math.round(TH*HOLD_WIDE),h=createHold(THREE),ask=t=>h.plan(eye,big,gate,all,t,W,H,w,hh,HOLD_MAX,key,true,draw),area=()=>h.cut[2]*h.cut[3]
  set(130,0,false);assert(ask(0).fresh);assert.equal(area(),w*hh);h.commit(eye,big,gate,all,HOLD_WIDE)
  for(let n=1;n<5;n++){big[0].x-=1;const a=ask(n/60);assert.equal(a.reason,"box");h.commit(eye,big,gate,all,HOLD_WIDE);assert.equal(a.mix,1);assert(area()<TW*TH*1.01,`${area()/TW/TH}`)}
  assert.equal(ask(5/60).fresh,false,"it stands still again");eye.lookAt(V(1.2,3,0));eye.updateMatrixWorld();const a=ask(6/60);assert.equal(a.reason,"edge");assert.equal(area(),w*hh,"only its edge was missing: the reserve comes back");h.commit(eye,big,gate,all,HOLD_WIDE)
  h.live();assert(ask(7/60).fresh);assert(area()<TW*TH*1.01)
})
