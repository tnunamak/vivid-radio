// Whole-instance room: measure round bodies, in the lens, without drawing them.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {ASIDE, createAside} from "../public/sea/night-aside.js"
import {ALONE} from "../public/sea/night-her.js"
import {create as meadow} from "../public/sea/night-meadow.js"

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z), clamp = (v,a,b) => Math.max(a,Math.min(b,v))
const rng = seed => () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const mix = (a,b,k) => a+(b-a)*k, smooth = (a,b,v) => { const k=clamp((v-a)/(b-a),0,1); return k*k*(3-2*k) }
const WIDTH=390, HEIGHT=844, FPS=60

// The tangent bounds of a sphere in a perspective lens. A sphere crossing the eye takes the whole picture.
function screen(eye, middle, r, width=WIDTH,height=HEIGHT) {
  if (!(r>1e-9)) return null
  const p=middle.clone().applyMatrix4(eye.matrixWorldInverse), d=-p.z
  if(d+r<=eye.near)return null
  const tx=1/eye.projectionMatrix.elements[0],ty=1/eye.projectionMatrix.elements[5]
  if(Math.abs(p.x)>d*tx+r*Math.hypot(1,tx)||Math.abs(p.y)>d*ty+r*Math.hypot(1,ty))return null
  if(d<=r||d-r<eye.near)return {area:1,x:0,y:0}
  const slopes=(x,f)=>{const den=d*d-r*r,q=r*Math.sqrt(Math.max(0,d*d+x*x-r*r));return [f*(x*d-q)/den,f*(x*d+q)/den]}
  const [a,b]=slopes(p.x,eye.projectionMatrix.elements[0]),[c,e]=slopes(p.y,eye.projectionMatrix.elements[5])
  const l=Math.max(-1,a), h=Math.min(1,b), bottom=Math.max(-1,c), top=Math.min(1,e)
  if(h<=l||top<=bottom)return null
  return {area:(h-l)*(top-bottom)/4,x:clamp(p.x/d*eye.projectionMatrix.elements[0],-1,1)*width/2,y:clamp(p.y/d*eye.projectionMatrix.elements[5],-1,1)*height/2}
}
function eclipses(eye,she,herR,p,r){
  if(r<=1e-9)return false
  const a=she.clone().sub(eye.position), b=p.clone().sub(eye.position), L=a.length(), d=b.length()
  if(d<=r)return true
  if(b.dot(a)/L-r > L+herR)return false
  const angle=Math.acos(clamp(a.dot(b)/(L*d),-1,1))
  return angle < Math.asin(Math.min(1,herR/L))+Math.asin(Math.min(1,r/d))-1e-8
}
const pose=(eye,she,t)=>{
  eye.position.set(.22*Math.sin(t*1.8),2.6+.13*Math.sin(t*2.3),18-2*t-.5*t*t)
  const ahead=V(.06*Math.sin(t*.7),-.035+.03*Math.cos(t*.7),-1)
  eye.lookAt(eye.position.clone().add(ahead)); eye.updateMatrixWorld()
  she.copy(eye.position).addScaledVector(ahead.normalize(),9).add(V(.65,.10*Math.sin(t),0))
}
function measure(width=WIDTH,height=HEIGHT,seed=398117){
  const random=rng(seed), eye=new THREE.PerspectiveCamera(46,width/height,.1,400), she=V(), aside=createAside(THREE), herR=.85
  const things=Array.from({length:400},(_,i)=>{
    const size=mix(.1,3,random()), stand=i%3===0, fly=i%3===2
    const p=V(mix(-12,12,random()),mix(-3,9,random()),mix(-18,30,random()))
    const v=stand?V():V(mix(-1,1,random()),mix(-.6,.6,random()),mix(-1,1,random())).multiplyScalar(fly?4:1)
    return {p,v,size,old:null,now:null}
  })
  // Three that meet the glass directly or nearly so.
  things[0]={p:V(.65,2.6,14),v:V(0,0,4),size:1,old:null,now:null}
  things[1]={p:V(.69,2.6,14),v:V(0,0,3),size:.3,old:null,now:null}
  things[2]={p:V(-.2,2.4,16),v:V(.2,.1,3),size:.16,old:null,now:null}
  let plainArea=0, area=0, plainMove=0, move=0, plainCovers=0,covers=0, beforePairs=0,afterPairs=0,mostPairIncrease=0,newPairs=0,removedPairs=0,gliding=0,collapsed=0,unchanged=0,areaStep=0,plainAreaStep=0
  const a=[],b=[],r=[]
  for(let n=0;n<=240;n++){
    const t=n/FPS;pose(eye,she,t);aside.step(eye,she,herR)
    for(let i=0;i<things.length;i++){
      const f=things[i],p=f.p.clone().addScaledVector(f.v,t),s=aside.aside(p,f.size),newP=p.clone().add(V(s.x,s.y,s.z)),newR=f.size*s.w
      a[i]=p;b[i]=newP;r[i]=newR
      if(s.w===0)collapsed++;else if(s.x!==0||s.y!==0||s.z!==0)gliding++;else if(s.w===1)unchanged++
      const q=screen(eye,p,f.size,width,height),q2=screen(eye,newP,newR,width,height)
      if(q){plainArea=Math.max(plainArea,q.area);if(f.old)plainMove=Math.max(plainMove,Math.hypot(q.x-f.old.x,q.y-f.old.y));if(eclipses(eye,she,herR,p,f.size))plainCovers++}
      if(q2){area=Math.max(area,q2.area);if(f.now)move=Math.max(move,Math.hypot(q2.x-f.now.x,q2.y-f.now.y));if(eclipses(eye,she,herR,newP,newR))covers++}
      if(n){plainAreaStep=Math.max(plainAreaStep,Math.abs((q?.area??0)-(f.old?.area??0)));areaStep=Math.max(areaStep,Math.abs((q2?.area??0)-(f.now?.area??0)))}
      f.old=q;f.now=q2
      assert.ok(Number.isFinite(s.x+s.y+s.z+s.w)&&s.w>=0&&s.w<=1)
    }
    let before=0,after=0
    for(let i=0;i<things.length;i++)for(let j=i+1;j<things.length;j++){
      const sum=things[i].size+things[j].size,old=a[i].distanceToSquared(a[j])<sum*sum;if(old)before++
      const next=r[i]+r[j],now=r[i]>0&&r[j]>0&&b[i].distanceToSquared(b[j])<next*next;if(now)after++
      if(now&&!old)newPairs++;if(old&&!now)removedPairs++
    }
    beforePairs+=before;afterPairs+=after;mostPairIncrease=Math.max(mostPairIncrease,after-before)
  }
  return {plainArea,area,plainMove,move,plainCovers,covers,beforePairs,afterPairs,mostPairIncrease,newPairs,removedPairs,gliding,collapsed,unchanged,areaStep,plainAreaStep}
}

test("400 solid bodies make room in 241 pictures, and the close bodies cannot cover her",()=>{
  const m=measure();console.log("aside measure",JSON.stringify(m))
  assert.equal(m.covers,0)
  assert.ok(m.area<=.15,String(m.area))
  assert.ok(m.move<=30&&m.move<m.plainMove, String(m.move)+" / "+m.plainMove)
  assert.ok(m.afterPairs<=m.beforePairs)
  assert.equal(m.mostPairIncrease,0)
  assert.equal(m.newPairs,0)
  assert.ok(m.areaStep<.03&&m.areaStep<m.plainAreaStep,String(m.areaStep))
})
test("a wide lens with a different field of 400 things also leaves her room",()=>{
  const m=measure(844,390,398118);console.log("wide aside measure",JSON.stringify(m))
  assert.equal(m.covers,0)
  assert.ok(m.area<=.15,String(m.area))
  assert.ok(m.move<=30&&m.move<m.plainMove,String(m.move))
  assert.ok(m.afterPairs<=m.beforePairs)
  assert.equal(m.mostPairIncrease,0)
  assert.equal(m.newPairs,0)
  assert.ok(m.areaStep<.03&&m.areaStep<m.plainAreaStep,String(m.areaStep))
})
test("the exact axis, the soft edge, and the disabled room have no jump",()=>{
  const eye=new THREE.PerspectiveCamera(46,.46,.1,400);eye.position.set(0,0,10);eye.lookAt(0,0,0);eye.updateMatrixWorld()
  const she=V(0,0,1),aside=createAside(THREE);aside.step(eye,she,.8)
  const axis=V(0,0,5),held=aside.aside(axis,.5),r=held.clone()
  assert.equal(held,aside.aside(axis,.5))
  assert.deepEqual(r.toArray(),[0,0,0,0])
  for (const sign of [-1,1]) { const near=aside.aside(V(sign*1e-8,0,5),.5).clone();assert.ok(near.clone().sub(r).length()<1e-6) }
  const far=aside.aside(V(20,20,0),.5).clone();assert.ok(far.x===0&&far.y===0&&far.z===0&&far.w===1)
  const edge=2*(aside.u.uAsideEye.value.w+5*aside.u.uAsideRoom.value.x+.5)
  const inside=aside.aside(V(edge-1e-6,0,5),.5).clone(),outside=aside.aside(V(edge+1e-6,0,5),.5).clone()
  assert.ok(inside.sub(outside).length()<1e-5)
  const middle=V(.8,0,5),one=aside.aside(middle,.5).clone()
  eye.position.x+=1e-7;she.x+=1e-7;eye.updateMatrixWorld();aside.step(eye,she,.8)
  assert.ok(one.sub(aside.aside(middle,.5)).length()<1e-5)
  aside.step(eye,she,0)
  for(const p of [axis,V(0,0,10),V(99,-7,11)]){const a=aside.aside(p,3);assert.deepEqual(a.toArray(),[0,0,0,1]);const corner=V(1.25,-2.5,17.1),moved=corner.clone().add(V(a.x,a.y,a.z)).addScaledVector(corner.clone().sub(p),a.w-1);assert.deepEqual(moved.toArray(),corner.toArray())}
  assert.match(ASIDE,/if\(uAsideEye.w<=0\.\)return vec4\(0\.,0\.,0\.,1\.\)/)
})

// Follow the meadow's own planted centres and the flower vertex arithmetic, with a made-up cue.
// The corners are those of the square head (a conservative area for its petals).
const fract=x=>x-Math.floor(x)
function noise(x,y) {
  const hash=(a,b)=>{a=fract(a*123.34);b=fract(b*345.45);const d=a*(a+34.345)+b*(b+34.345);return fract((a+d)*(b+d))}
  const i=Math.floor(x),j=Math.floor(y),f=fract(x),g=fract(y),k=f*f*(3-2*f),l=g*g*(3-2*g)
  return mix(mix(hash(i,j),hash(i+1,j),k),mix(hash(i,j+1),hash(i+1,j+1),k),l)
}
function boxOf(eye,corners){
  const xy=corners.map(p=>p.clone().applyMatrix4(eye.matrixWorldInverse))
  if(xy.every(p=>p.z>=-eye.near))return null
  if(xy.some(p=>p.z>=-eye.near))return {area:1,dots:Math.max(WIDTH,HEIGHT)}
  const pts=corners.map(p=>p.clone().project(eye)),left=Math.max(-1,Math.min(...pts.map(p=>p.x))),right=Math.min(1,Math.max(...pts.map(p=>p.x)))
  const bottom=Math.max(-1,Math.min(...pts.map(p=>p.y))),top=Math.min(1,Math.max(...pts.map(p=>p.y)))
  if(right<=left||top<=bottom)return null
  return {area:(right-left)*(top-bottom)/4,dots:Math.max((right-left)*WIDTH/2,(top-bottom)*HEIGHT/2)}
}
function meadowHeads(world,aside){
  const flower=world.scene.children.find(o=>o.geometry?.getAttribute("a")&&o.geometry?.getAttribute("c")&&o.geometry?.instanceCount>1000)
  const geo=flower.geometry,u=flower.material.uniforms,val=k=>u[k].value,eye=world.eye
  const [a,b,c]=["a","b","c"].map(k=>geo.getAttribute(k)),her=val("uHerAt"),right=val("uRight"),top=val("uTop"),up=V(.0001,1-top+.0001,-top+.0001).normalize()
  aside.step(eye,her,her.w)
  let nearest=null,largest=0,afterLargest=0,heads=0,kept=0,scaleSum=0
  const other=world.scene.children.find(o=>o!==flower&&o.geometry===geo)
  for(let i=0;i<geo.instanceCount;i++){
    if(b.getW(i)>4.5)continue
    const x=a.getX(i),z=a.getY(i),tall=a.getZ(i),size=a.getW(i),ax=Math.abs(x)
    if(![flower,other].some(mesh=>mesh?.visible&&z>=mesh.material.uniforms.uSlice.value.x&&z<mesh.material.uniforms.uSlice.value.y))continue
    const hair=smooth(22,62,ax)*top*(2.3*Math.sin(ax*.085-val("uFlow")+z*.03)+1.1*Math.sin(ax*.17-val("uFlow")*1.6+z*.06))
    const px=x+(x<0?-1:1)*val("uGap")*Math.exp(-ax/45)+val("uBreath")*x*.02,pz=z*(1+val("uBreath")*.008)+hair
    const waveSize=mix(6,26,top),w=noise((px*.8-pz*.6)/waveSize-val("uWind"),(px*.6+pz*.8)/waveSize/2.4+val("uWind")*.13)
    const lean=(w-.3)*(.22+.5*val("uGust"))+.03*Math.sin(val("uTime")*1.7+c.getX(i)*6.283)
    const d=V(px,tall,pz).distanceTo(eye.position),ahead=eye.position.z-pz,per=eye.projectionMatrix.elements[5]*val("uTall")*.5/Math.max(d,.2)
    const blur=clamp(.011*Math.abs(1/Math.max(d,.25)-1/4)*2.2+.0012*d*(1-top)*.35,0,.07)
    if(smooth(.25,.7,ahead)*smooth(.7,2.2,size*per*2)*(1-smooth(.55,1,val("uMelt")))<=.002)continue
    const foot=V(px,0,pz),head=V(px+(lean+(c.getY(i)-.5)*.24)*tall,tall*(1-.3*lean*lean),pz-lean*.3*tall),s=size*1.25+blur
    if(val("uPort")>=.5){const q=foot.clone().sub(eye.position),f=(39.5-eye.position.z)/Math.min(q.z,-1e-3),hx=eye.position.x+q.x*f,hy=eye.position.y+q.y*f-10.5;if(foot.z>38.9||hx*hx+hy*hy>250)continue}
    const middle=foot.clone().lerp(head,.5),radius=foot.distanceTo(head)/2+Math.SQRT2*s+.15*tall
    const points=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>head.clone().addScaledVector(right,x*s).addScaledVector(up,y*s)),before=boxOf(eye,points)
    if(!before)continue
    heads++
    const shift=aside.aside(middle,radius)
    const moved=points.map(p=>p.clone().sub(middle).multiplyScalar(shift.w).add(middle).add(V(shift.x,shift.y,shift.z))),after=shift.w>1e-9?boxOf(eye,moved):null
    largest=Math.max(largest,before.area);afterLargest=Math.max(afterLargest,after?.area??0);if(after)kept++;scaleSum+=shift.w
    const dist=head.distanceTo(eye.position)
    if(!nearest||dist<nearest.distance)nearest={distance:dist,id:i,oldDots:before.dots,newDots:after?.dots??0,oldArea:before.area,newArea:after?.area??0,scale:shift.w}
  }
  return {nearest,largest,afterLargest,heads,kept,meanScale:scaleSum/Math.max(1,heads)}
}
test("on paper, the meadow's planted heads at three moments of its own lens",()=>{
  const random=rng(12345),make=meadow({THREE,random,width:WIDTH,height:HEIGHT});let made
  do{made=make.next()}while(!made.done)
  const w=made.value,aside=createAside(THREE),at=new Set([-498,-438,42]),release=62,results=[]
  // Start when the synthetic stage sets out for this place. No song, just control values.
  for(let n=-2250;n<=42;n++){
    const t=n/FPS,age=release+t,on=((n%36)+36)%36
    const build=t<0?smooth(-14,-.4,t):0,gather=t<0?smooth(-4,-.4,t):0,after=t<0?0:1-smooth(10,16,t)
    const music={release:t>=0&&t<1.2?1-t/1.2:0,after,build,gather,low:.2+.35*(1-gather)+.3*after,level:.25+.3*(1-gather)+.35*after,hitSwell:t>=0?Math.exp(-t):0,hitKick:Math.exp(-on/6),kick:0}
    w.step({dt:1/FPS,age,music,her:ALONE})
    if(at.has(n)){const m=meadowHeads(w,aside);results.push(m);console.log("meadow",t,JSON.stringify(m))}
  }
  w.dispose()
  assert.equal(results.length,3)
  assert.ok(results.every(x=>x.nearest&&x.afterLargest<=.15))
})
