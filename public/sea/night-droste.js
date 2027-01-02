// Droste: a gold-framed picture hangs on a dark green wall under its lamp. In it is a wood that stands in a room, and there hangs a picture, and in it a theatre,
// and in that a sky with somebody's bed, and in that a stairwell, and at its bottom lies the picture of this wall. While the song builds we lean toward it; on the release
// we fall, place after place, turning as we fall, and at the end stand before the first wall again. Somebody small with a lantern walks in every one, always nearer to the next
// picture, and in the last they turn round and look at us.
import {FALL_Y, FRAGS, GILDED, GROW, KINDS, LAMPS, VERT} from "./night-droste-shaders.js"
import * as P from "./night-droste-place.js"
import {createHer} from "./night-her.js"

export const about = {name: "droste", says: "a picture in a picture without end, and on the release we fall through every frame"}
const TERMINAL = 14, BACKS=[[.025,.10,.065],[.025,.065,.18],[.11,.015,.025],[.095,.11,.23],[.07,.12,.10]], PLACES = 5, AFAR = -.18, LEAN = 1.13 // in pictures: how far back we stand while it is quiet, and how close we lean before the fall
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = x => { const k = sat(x); return k * k * (3 - 2 * k) }

export function* create({THREE, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .2, 480)
  const her=createHer(THREE,{tall:2.3});const u = {...her.u,uAlpha:{value:1},uMost:{value:4},uOut:{value:0},uReturn:{value:0},uAct:{value:0},uEntry:{value:1},uMore:{value:1},uT: {value: 0}, uKick: {value: 0}, uLow: {value: 0}, uJourney:{value:0}, uA: {value: 1}, uPx: {value: 0}, uSeed: {value: (seed ?? 17) % 29}, uDepth: {value: 0}, uHere: {value: 0}, uLamp: {value: .8}, uTurn: {value: 0}, uHalf: {value: new THREE.Vector2()}, uRoll: {value: new THREE.Vector2(1, 0)}}
  const over={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},plane=new THREE.PlaneGeometry(2,2),made=[]
  // levels: how many places deep one sees. Each has a sheet for itself and one for the gold round its picture
  const frags=[...FRAGS,GILDED],sheet=(uniforms,lev,gold,inside)=>{const kind=lev%PLACES,o=new THREE.Mesh(plane,new THREE.ShaderMaterial({uniforms:{...uniforms,uGold:{value:gold},uLev:{value:lev},uKind:{value:kind},uCam:{value:0},uTint:{value:new THREE.Vector3(...LAMPS[kind])},uBackTint:{value:new THREE.Vector3(...BACKS[(kind+1)%PLACES])},uLight:{value:new THREE.Vector3(...LAMPS[kind].slice(3)).normalize()},uInside:{value:0},uTo:{value:new THREE.Matrix4().set(1,0,0,0, 0,1,0,0, 0,0,0,1, 0,0,0,1)},uFine:{value:0},uLast:{value:0},uRight:{value:new THREE.Vector4()},uUp:{value:new THREE.Vector4()},uMiddle:{value:new THREE.Vector4()}},vertexShader:VERT,fragmentShader:frags[gold?3:KINDS[kind]],side:THREE.DoubleSide,depthTest:!inside,depthWrite:false,transparent:true,...over}))
    o.frustumCulled=false;o.renderOrder=(inside?3:.2)+gold*(inside?.5:.05)+lev*.002;if(!inside){o.scale.set(13,17.65,1);o.position.set(0,16.65,18.08);o.onBeforeRender=(_,__,e)=>o.material.uniforms.uTo.value.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse).multiply(o.matrixWorld)}scene.add(o);made.push(o.material);return o}
  const sheets=function*(uniforms,from,n,inside){const all=[];for(let lev=from;lev<from+n;lev++){all.push({lev,place:sheet(uniforms,lev,0,inside),gold:sheet(uniforms,lev,1,inside)});yield "a picture in the picture"}return all}
  const room=yield* sheets(u,0,TERMINAL+1,true)
  const a0=26/35.3,half0=Math.min(1.15,Math.max(.62,.3+.7*a0)),artU={...u,uAct:{value:0},uAlpha:{value:0},uMost:{value:4},uA:{value:a0},uPx:{value:1.3/Math.max(1,height)},uDepth:{value:.77},uHere:{value:1},uHalf:{value:new THREE.Vector2(half0*GROW,GROW)},uRoll:{value:new THREE.Vector2(1,0)},uMore:{value:1}} // uMore: how many times larger than its canvas the painting lies on it
  const art=yield* sheets(artU,0,TERMINAL+1,false)
  const solid=new THREE.ShaderMaterial({uniforms:u,vertexShader:P.OUT_V,fragmentShader:P.OUT_F,side:THREE.DoubleSide,transparent:true,depthTest:true,depthWrite:true,...over})
  const outside=new THREE.Mesh(yield* P.frame(THREE),solid);outside.renderOrder=.1;made.push(solid)
  outside.visible=outside.frustumCulled=false;scene.add(outside);yield "the old golden frame"
  const snowU={...u,uOut:{value:0}},snowM=new THREE.ShaderMaterial({uniforms:snowU,vertexShader:P.OUT_V,fragmentShader:P.OUT_F,side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,...over})
  const snow=new THREE.Mesh(yield* P.flurry(THREE),snowM);snow.frustumCulled=snow.visible=false;snow.renderOrder=10;scene.add(snow);made.push(snowM);yield "the few flakes that come out"
  // Where the places lie on the picture, and their gold. Everything is measured on the wall of the outermost place still in sight, first; n places further in it is GROW^n as large
  const P0=FALL_Y*(1-GROW),lay=(o,mid,hx,hy,g,y,zoom,A,cos,sin)=>{const k=o.material.uniforms,Y=(y+g*mid-FALL_Y)/zoom,X=hx*g/zoom,H=hy*g/zoom;k.uRight.value.set(X*cos/A,-X*sin,hx,0);k.uUp.value.set(H*sin/A,H*cos,0,hy);k.uMiddle.value.set(Y*sin/A,Y*cos+FALL_Y,0,mid)}
  // The exterior is a fixed, unrolled canvas. Intersect each rectangle with it and trim the underlying texture coordinates by the same affine transform.
  const crop=(o)=>{const k=o.material.uniforms,c=k.uMiddle.value,r=k.uRight.value,h=k.uUp.value;for(let i=0;i<2;i++){const d=i?h:r;const x=c.getComponent(i),w=d.getComponent(i),lo=Math.max(-1,x-w),hi=Math.min(1,x+w);if(hi<=lo||w<1e-12){o.visible=false;return}c.addScaledVector(d,((lo+hi)*.5-x)/w);d.multiplyScalar((hi-lo)/(2*w))}}
  const where=(list,U,shown,first=Math.max(Math.floor(U.uDepth.value)-2,U.uHere.value),wider=1)=>{const d=U.uDepth.value,half=U.uHalf.value,near0=Math.pow(GROW,d-first),zoom=near0*wider,A=U.uA.value,{x:cos,y:sin}=U.uRoll.value
    let g=1,y=0,px=U.uPx.value*near0
    for(const {lev,place,gold} of list){const on=shown&&lev>=first;place.visible=gold.visible=on;if(!on)continue
      const last=lev===TERMINAL;const near=(lev-d)*Math.log(GROW);for(let face=0;face<2;face++){const o=face?gold:place,k=o.material.uniforms;k.uFine.value=Math.min(px,.045);k.uLast.value=last?1:0;k.uInside.value=smooth(-.9,.1,near);k.uCam.value=1-Math.exp(-Math.log(1+Math.exp(5*near))/5)}
      if(lev===first){const k=place.material.uniforms;k.uRight.value.set(1,0,zoom*A*cos,zoom*A*sin);k.uUp.value.set(0,1,-zoom*sin,zoom*cos);k.uMiddle.value.set(0,0,zoom*sin*FALL_Y,FALL_Y-zoom*cos*FALL_Y)}
      else lay(place,0,half.x/GROW*1.01,half.y/GROW*1.01,g,y,zoom,A,cos,sin)
      lay(gold,P0,half.x+.052+Math.min(px,.045)*1.5,half.y+.052+Math.min(px,.045)*1.5,g,y,zoom,A,cos,sin);if(list===art){crop(place);crop(gold)}y+=g*P0;g*=GROW;px/=GROW}}
  function resize(w, h) { const a = w / Math.max(1, h), half = Math.min(1.15, Math.max(.62, .3 + .7 * a)); eye.aspect = a; eye.updateProjectionMatrix(); u.uA.value = a; u.uPx.value = artU.uPx.value=1.3 / Math.max(1, h); u.uHalf.value.set(half * GROW, GROW) }
  resize(width, height)
  // depth: how many pictures we have gone through. from and to: the fall that is on
  let depth=AFAR,from=0,to=0,fell=0,age=0,speed=0,lean=AFAR,leanAim=AFAR,leanTarget=AFAR,seen=false,gone=-1,seenOwn=0,ready=false
  const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),WIDE=P.BOX,BACK=98,aim=V3(0,15,24),start=V3(),before=V3(),corner=V3(),min=V3(),max=V3(),lit=V3(),seenP=V3(),turn0=new THREE.Quaternion(),turn1=new THREE.Quaternion(),up=V3(0,1,0),matrix=new THREE.Matrix4(),oldProjectionInverse=new THREE.Matrix4(),oldTurn=new THREE.Quaternion();const rawPrev=new Float64Array(6);let havePrev=false
  const flat=new THREE.Quaternion(),HALF=17.65,MID=16.65,CANVAS=18.08 // the canvas: half its height, its middle and where it hangs
  const smooth=(a,b,x)=>ease((x-a)/(b-a)),soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(k*(k*6-15)+10)},mix=(a,b,k)=>a+(b-a)*k
  // go 0: the lens stands before the canvas so that what is painted on it is, dot for dot, the room itself. 1: it stands where it is. Between the two the frame grows or shrinks by the same part in every second
  const glide=(e,go,off)=>{const M=e.projectionMatrix.elements;artU.uMore.value=Math.pow(Math.max(1,e.aspect/a0),1-go)
    if(go<1){start.set(0,MID+HALF*FALL_Y*(1-1/artU.uMore.value),CANVAS);e.position.sub(start);const far=e.position.length(),near=HALF*M[5]/artU.uMore.value;e.position.multiplyScalar(go/far);e.position.z+=1-go;e.position.setLength(Math.exp(mix(Math.log(near),Math.log(far),go))).add(start);e.quaternion.slerp(flat,1-go)}
    M[8]*=off*go;M[9]*=off*go;e.projectionMatrixInverse.copy(e.projectionMatrix).invert();e.updateMatrixWorld()}
  const envelope=e=>{
    min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity)
    // Map the actual exterior envelope through the modified projection and back through the original sea projection, including its off-axis shift. Previous-frame union covers the stage's pre-draw cut.
    for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix).applyMatrix4(oldProjectionInverse).applyQuaternion(oldTurn).add(before);min.min(corner);max.max(corner)}
    for(let i=0;i<6;i++){const raw=i<3?min.getComponent(i)-3.6:max.getComponent(i-3)+3.6;site.box[i]=havePrev?(i<3?Math.min(raw,rawPrev[i]):Math.max(raw,rawPrev[i])):raw;rawPrev[i]=raw}havePrev=true}
  const site={gate:P.GATE.slice(),box:WIDE.slice(),stay:false,glow:.22,
    see(e,k,open,she){if(!ready)return;const mine=k<1
      if(mine&&gone<0){if(seen&&k<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=k}
      let dx=0,dy=0,dz=0
      if(mine&&gone>=0){const fly=1-soft(9.8,12,gone),hold=1-smooth(9.2,11.0,gone),face=1-smooth(9.6,11.0,gone),launch=soft(0,.80,gone),fit=34+19/(Math.tan(50*Math.PI/360)*Math.max(.1,eye.aspect))/.84
        before.copy(e.position);oldTurn.copy(e.quaternion);oldProjectionInverse.copy(e.projectionMatrixInverse)
        dx=-before.x*hold*launch;dy=5*fly*launch;const along=BACK*fly,more=Math.max(0,(fit-before.z)*face-along);dz=(along+more*smooth(0,3,more))*launch;e.position.set(before.x+dx,before.y+dy,before.z+dz)
        aim.x=4.5*face*smooth(1.1,2.8,gone);turn1.setFromRotationMatrix(matrix.lookAt(e.position,aim,up));e.quaternion.slerp(turn1,face*launch)
        // She leaves by drawing back out of the painting. At first the lens stands before the canvas so that what is painted on it is, dot for dot, the room that was round her
        glide(e,gone<.80?1-launch:mix(soft(.80,4.4,gone),smooth(.80,5.4,gone),smooth(.6,1.4,eye.aspect)),1-face*launch)
        dx=e.position.x-before.x;dy=e.position.y-before.y;dz=e.position.z-before.z
        envelope(e)}
      // And she comes in the same way: on the last 45 m the lens goes to where the painting is the room, and then it is the room
      const out=mine&&gone>=0;let come=0
      if(mine&&!out){come=k>0?1:Math.max(soft(45,12.5,corner.fromArray(P.GATE).distanceTo(e.position)),ease(open));if(come>.9999)come=1
        const lensCome=k>0?1-k:come;
        if(lensCome>0){before.copy(e.position);oldTurn.copy(e.quaternion);oldProjectionInverse.copy(e.projectionMatrixInverse);glide(e,1-lensCome,1);dx=e.position.x-before.x;dy=e.position.y-before.y;dz=e.position.z-before.z;envelope(e)}else havePrev=false}
      const ext=(out?gone>=.80:mine&&come<1)?1:0,seenRoom=1-ext
      u.uAlpha.value=seenRoom;u.uOut.value=ext;u.uReturn.value=out?smooth(.80,2.7,gone):0;artU.uAlpha.value=ext;u.uMost.value=mix(.45,4,seenRoom*seenRoom);artU.uMost.value=mix(.45,4,ext*ext) // a lamp goes out with its room
      where(room,u,seenRoom>.002);
      // The canvas returns from the green room to its bright wood; the next picture is still there.
      // From far off the wood fills the canvas; as she comes, the gold round it and the green wall come in from its edges, as they are in the room
      const settled=out&&gone>=1.6,turnBack=out?soft(.80,1.6,gone):0
      artU.uHere.value=settled?PLACES:0
      artU.uDepth.value=out?mix(u.uDepth.value,PLACES+1,turnBack):mix(1,u.uDepth.value,come)
      artU.uHalf.value.copy(u.uHalf.value);artU.uHalf.value.x=out?mix(u.uHalf.value.x,half0*GROW,turnBack):mix(half0*GROW,u.uHalf.value.x,come)
      artU.uRoll.value.set(1,0);if(out)artU.uMore.value=mix(artU.uMore.value,1,turnBack)
      const first=settled?PLACES+1:out?Math.max(0,Math.floor(artU.uDepth.value)-2):come>0?0:1
      where(art,artU,ext>.002,first,artU.uMore.value)
      outside.visible=ext>.002;solid.depthWrite=ext>.002
      const snowLight=seen?(out?1-smooth(.9,1.6,gone):smooth(.28,.8,from)*.35*(1-smooth(0,1.8,fell))+smooth(13,16,fell)):smooth(.28,.8,lean)*mix(.35,1,come);
      snowU.uOut.value=.65*snowLight;snow.visible=snowLight>.002
      const a=u.uHerAt.value,l=u.uHerLight.value;if(she){seenP.copy(she);seenP.x+=dx;seenP.y+=dy;seenP.z+=dz;seenP.lerp(her.at,k)}else seenP.copy(her.at);a.set(seenP.x,seenP.y,seenP.z,mix(1.15,her.radius,k));l.set(lit.x,lit.y,lit.z,1/(Math.max(.05,a.w)*her.reach)**2)
    }}
  return {
    scene, eye, resize,place:site,
    step({dt,music:m,her:h}) {
      age += dt; u.uT.value = age;u.uKick.value = Math.max(u.uKick.value * Math.exp(-dt * 6), sat(m.hitKick)); u.uLow.value = .12*Math.sin(age*.61)+.06*Math.sin(age*.29)
      const go = m.release > .05 || m.after > .5
      if (go && !seen) { seen = true; from = depth; to = PLACES * (Math.floor(Math.max(0, depth) / PLACES) + 1); fell = 0 }
      if(gone>=0)gone+=dt // the one great fall holds its last picture
      if (to > from) { // the fall: heavy at first, then faster and faster, and a long soft landing
        fell += dt; const want=(.16+.5*ease(fell/1.6)+.28*ease((fell-2)/3))*mix(.79,1,smooth(2.6,4.8,fell)),left = to - .13 + .011 * Math.min(fell,5) - depth; speed += (Math.min(want, left * 1.05) - speed) * Math.min(1, dt * 7); depth = Math.min(to-.075,depth+Math.max(0,speed)*dt)
        u.uTurn.value += (ease((depth - to + .36) / .22) - u.uTurn.value) * Math.min(1, dt * 1.4)
      } else { const want=AFAR+(.76-AFAR)*smooth(0,18,age)+.65*sat(m.build)+(LEAN-.89+Math.max(0,Math.log(eye.aspect/.92)/Math.log(1/GROW)))*ease(m.gather);leanTarget=Math.max(leanTarget,want,mix(AFAR,.76,smooth(0,18,age)));leanAim+=(leanTarget-leanAim)*Math.min(1,dt*.9);lean+=(leanAim-lean)*Math.min(1,dt*1.4);depth=lean }
      u.uJourney.value=seen?smooth(.10,1.07,from)*(1-smooth(2,7,fell))+smooth(8,16,fell):smooth(.10,1.07,lean);u.uDepth.value = depth+.50*smooth(8,16,fell);u.uAct.value=soft(9,12,fell)*(1-soft(13.2,16,fell));u.uEntry.value=seen?0:1; u.uLamp.value += (.72 + .22 * sat(m.level) + .2 * u.uTurn.value - u.uLamp.value) * dt * 1.5
      const k = to > from ? sat((depth - from) / (to - .11 - from)) : 0, roll = 2 * Math.PI * ease((k - .18) / .82) + .012 * Math.sin(age * .31) * ease(fell/.6) * (1 - k); u.uRoll.value.set(Math.cos(roll),Math.sin(roll));eye.position.set(0,mix(4.5,8,k),mix(23.5,60,k));eye.lookAt(0,mix(4.5,12,k),18);eye.updateMatrixWorld();her.step(h,eye,dt);lit.set(u.uHerLight.value.x,u.uHerLight.value.y,u.uHerLight.value.z);ready=true;site.see(eye,1,1)
    },
    dispose(){plane.dispose();outside.geometry.dispose();snow.geometry.dispose();for(const m of new Set(made))m.dispose()},
  }
}
