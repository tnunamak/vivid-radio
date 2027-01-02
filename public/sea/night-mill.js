// A mill that grinds stars into light. Its little stone tower, with the sails turning well above the door, is seen whole in the sea;
// the room opens into a landscape, the millstone is a hill of villages, and its four sails are the arms of the sky.
// Geometry is sewn into a few solid, coloured sheets; only stars and flour are points.
import {createHer, HER} from "./night-her.js"
import {createLeave, leaving} from "./night-leave.js"
import {createFolk} from "./night-folk.js"
import {BUNDLE, CHEST} from "./night-folk-pose.js"
export const about = {name:"mill", says:"a windmill grinds stars into shining flour, and its sails turn the arms of the Milky Way above a land of golden villages"}
const sat = x => Math.max(0,Math.min(1,Number.isFinite(x)?x:0)), ease = (a,b,x) => {const k=sat((x-a)/(b-a));return k*k*(3-2*k)}, soft = (a,b,x) => {const k=sat((x-a)/(b-a));return k*k*k*(k*(k*6-15)+10)}, mix = (a,b,k) => a+(b-a)*k, TAU = 2*Math.PI, AWAY = 95
const BOX = [-20,-3.5,-17,20,46.2,17], WIDE = [-21,-4,-18,21,47,18], GATE = [0,5,9.5]
const V = /* glsl */`attribute vec3 aColour; attribute vec2 aGlow; varying vec3 vP,vN,vC; varying vec2 vG;
void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=aColour; vG=aGlow; gl_Position=projectionMatrix*viewMatrix*p; }`
const F = /* glsl */`varying vec3 vP,vN,vC; varying vec2 vG; uniform float uRim,uRimY,uShade,uStone,uLight,uLit,uSink,uCover;
`+HER+`
void main(){
vec3 n=normalize(vN); float moon=max(dot(n,normalize(vec3(-.6,.85,.54))),0.);
vec3 d=vec3(0.,5.,4.5)-vP; float r=dot(d,d), glow=1./(1.+r*.024);
vec3 c=vC*(vec3(.25,.28,.36)+moon*vec3(.62,.55,.46)+vec3(.96,.46,.16)*glow*.88+her(vP,n)*1.6);
float awake=vG.y<0.?1.:smoothstep(vG.y,vG.y+.10,uLit);
if(vG.y>=0.)c*=mix(.10,1.,awake);c+=vC*vG.x*awake*(.58+uLight*.65); float course=1.-.15*(1.-smoothstep(.025,.095,abs(fract(vP.y+26.-uRimY+.5)-.5))); c*=mix(1.,mix(.50,1.,smoothstep(0.,12.,vP.y))*course,uStone)*uShade; c+=vec3(.94,.48,.19)*uRim*exp(-abs(vP.y-uRimY)*1.3);c*=mix(1.,mix(1.,.09,smoothstep(uRimY-3.,uRimY,vP.y)),uSink); gl_FragColor=vec4(c*uCover,uCover); }`
const PV = /* glsl */`attribute vec3 aColour; attribute float aSize,aPhase; uniform float uT,uHeight,uMotion,uAmount,uPoints; uniform vec3 uPourStart,uPourEnd;
varying vec3 vC; varying float vA;
void main(){ vec3 p=position; float d=fract(aPhase+uT*(uMotion>2.5?.14:uMotion>1.5?.009+.004*aSize:.018+.014*aSize)); if(uMotion>.5){ if(uMotion>3.5){p+=mix(uPourStart,uPourEnd,d)+vec3(0.,.35*sin(d*3.14159),0.);}else if(uMotion>2.5){p.y-=d*1.5;p.z+=d*.76;p.x+=sin(aPhase*53.+uT*.28)*.10;}else {p.y-=d*(uMotion>1.5?37.:4.6);p.x+=sin(aPhase*53.+uT*.28)*.38;p.z+=cos(aPhase*41.+uT*.24)*.25;} }
vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(aSize*uHeight*projectionMatrix[1][1]/max(2.,-q.z),1.2,10.);vC=aColour;
vA=uAmount*(.83+.17*sin(aPhase*57.+uT*.7));if(uMotion>.5)vA*=smoothstep(0.,.09,d)*(1.-smoothstep(.86,1.,d)); }`
const PF = /* glsl */`varying vec3 vC; varying float vA;
void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard;
float a=(1.-smoothstep(.17,1.,r))*(.48+.52*(1.-r)); gl_FragColor=vec4(vC*vA*a,0.); }`
const SV = "varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
const SF = /* glsl */`varying vec3 vP; uniform float uOpen; void main(){float y=normalize(vP).y; float b=smoothstep(-.28,.4,y);
vec3 c=mix(vec3(.008,.012,.026),vec3(.016,.020,.055),b)+vec3(.052,.025,.019)*exp(-abs(y+.02)*7.); gl_FragColor=vec4(c*uOpen,uOpen); }`
// The only soft surface of the sky is the one spiral plane: the light does not cover the lattice or the dark around it.
const AV = "varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
const AF = /* glsl */`varying vec2 vUV; uniform float uAmount,uKind;
void main(){vec2 p=vUV*2.-1.;vec3 c;float a;
if(uKind<.5){float r=length(p);if(r>1.)discard;float t=atan(p.y,p.x+1e-5);float arm=max(0.,.5+.5*cos(4.*(t-r*2.65)));arm=arm*arm*arm; a=arm*smoothstep(.025,.16,r)*(1.-smoothstep(.82,1.,r))*(.43+.20*(1.-r)); c=mix(vec3(1.,.61,.29),vec3(.27,.46,1.),smoothstep(.15,.86,r));}
else {a=(1.-smoothstep(.04,1.,abs(p.x)))*smoothstep(-1.,-.72,p.y)*(1.-smoothstep(.55,1.,p.y))*.12;c=vec3(1.,.61,.30);}
if(a*uAmount<.002)discard;gl_FragColor=vec4(c*a*uAmount,0.);}`
export function* create({THREE,random,seed,width,height,kept=[]}) {
  let n=(seed|0)||91; const rnd=typeof random==="function"?random:()=>{n=Math.imul(n^n>>>15,1|n);n^=n+Math.imul(n^n>>>7,61|n);return ((n^n>>>14)>>>0)/4294967296}
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(58,width/Math.max(1,height),.2,620), R=[], keep=x=>(R.push(x),kept.push(x),x), V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), v=x=>({value:x})
  const her=createHer(THREE,{tall:1.15,reach:6}), u={uT:v(0),uOpen:v(1),uHeight:v(height),uLight:v(.24),uLit:v(0),...her.u}
  const solid=()=>keep(new THREE.ShaderMaterial({uniforms:{...u,uRim:v(0),uRimY:v(26),uShade:v(1),uStone:v(0),uSink:v(0),uCover:v(1)},vertexShader:V,fragmentShader:F,side:THREE.FrontSide,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}))
  const finish=(g,m,parent=scene)=>{const o=new THREE.Mesh(keep(g),m);o.frustumCulled=false;parent.add(o);return o}
  const group=(parent=scene)=>{const g=new THREE.Group();parent.add(g);return g}
  const stone=solid(), shellM=solid(), capM=solid(), roomM=solid(), sailM=solid(), outside=group(), room=group(), land=group(), heaven=group(), rotor=group(outside), axle=group(room), quietProps=group(room); shellM.uniforms.uStone.value=1; outside.name="mill";room.name="room";land.name="plain";heaven.name="sky";rotor.name="sails";axle.name="wheel";quietProps.name="quiet foreground"
  // Each primitive has its normal and its winding carried with it; boxes and closed solids are front-sided.
  yield "materials"; const cube=keep(new THREE.BoxGeometry(1,1,1)), ball=keep(new THREE.SphereGeometry(1,12,8)); yield "little forms"; const drum=keep(new THREE.CylinderGeometry(1,1,1,96,1)), pin=keep(new THREE.CylinderGeometry(1,1,1,8,1));yield "round forms"; const hoop=keep(new THREE.TorusGeometry(1,.075,8,96));yield "hoop"
  const o=V3(), p=V3(), q=V3(), d=V3(), scale=V3(), Y=V3(0,1,0), Q=new THREE.Quaternion(), E=new THREE.Euler(), mat=new THREE.Matrix4(), normalM=new THREE.Matrix3(), C=new THREE.Color()
  const batch=()=>{const P=[],N=[],K=[],G=[];let count=0
    const vertex=(x,y,z,nx,ny,nz,c,glow,phase)=>{P.push(x,y,z);N.push(nx,ny,nz);K.push(c.r,c.g,c.b);G.push(glow,phase);count++}
    const primitive=(g,loc,sz,rot,col,glow=0,phase=-1)=>{C.set(col);mat.compose(o.set(...loc),rot instanceof THREE.Quaternion?rot:Q.setFromEuler(E.set(...rot)),scale.set(...sz));normalM.getNormalMatrix(mat);const a=g.attributes.position,b=g.attributes.normal,ix=g.index
      for(let j=0,l=ix?ix.count:a.count;j<l;j++){const i=ix?ix.getX(j):j;p.fromBufferAttribute(a,i).applyMatrix4(mat);q.fromBufferAttribute(b,i).applyMatrix3(normalM).normalize();vertex(p.x,p.y,p.z,q.x,q.y,q.z,C,glow,phase)}}
    const quad=(a,b,c,e,col,glow=0,phase=-1)=>{C.set(Array.isArray(col)?col[0]:col);p.set(...b).sub(o.set(...a));q.set(...c).sub(o);d.crossVectors(p,q).normalize();for(const s of [a,b,c,a,c,e]){let g=glow;if(Array.isArray(col)){let k=s===c||s===e?1:0;C.set(col[k]);g=glow[k]}vertex(...s,d.x,d.y,d.z,C,g,phase)}}
    const rod=(a,b,r,col,g=0)=>{const delta=V3(...b).sub(V3(...a)), mid=V3(...a).addScaledVector(delta,.5); primitive(pin,mid.toArray(),[r,delta.length(),r],new THREE.Quaternion().setFromUnitVectors(Y,delta.normalize()),col,g)}
    const geometry=()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3));g.setAttribute("aColour",new THREE.Float32BufferAttribute(K,3));g.setAttribute("aGlow",new THREE.Float32BufferAttribute(G,2));g.computeBoundingBox();g.computeBoundingSphere();return g}
    return {primitive,quad,rod,geometry,get count(){return count}}}
  const b=(a,loc,sz,col,rot=[0,0,0],glow=0,phase=-1)=>a.primitive(cube,loc,sz,rot,col,glow,phase)
  const ell=(a,loc,sz,col,rot=[0,0,0],glow=0)=>a.primitive(ball,loc,sz,rot,col,glow)
  const ring=(a,r,w,y,h,col,seg=96)=>{for(let i=0;i<seg;i++){const f=i*TAU/seg,t=(i+1)*TAU/seg, v=(r,a,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];const A=v(r,f,y),B=v(r,t,y),C=v(r,t,y+h),D=v(r,f,y+h),E=v(r-w,f,y),F=v(r-w,t,y),G=v(r-w,t,y+h),H=v(r-w,f,y+h);a.quad(A,B,C,D,col);a.quad(F,E,H,G,col);a.quad(D,C,G,H,col);a.quad(E,F,B,A,col)}}
  // The little hill, in a solid rounded edge, fading naturally into the old stone foot.
  let a=batch(); const hill=[[0,-3.2],[7,-3.2],[13,-2.7],[16,-1.65],[14.8,-.85],[10.6,0],[0,0]]
  for(let j=0;j<hill.length-1;j++){let [r,y]=hill[j],[s,h]=hill[j+1];for(let i=0;i<96;i++){let f=i*TAU/96,t=(i+1)*TAU/96,A=[r*Math.sin(f),y,r*Math.cos(f)],B=[r*Math.sin(t),y,r*Math.cos(t)],C=[s*Math.sin(t),h,s*Math.cos(t)],D=[s*Math.sin(f),h,s*Math.cos(f)];a.quad(A,B,C,D,[0x303a42,0x343d43,0x384540,0x465044,0x4a5548,0x565b49][j])}yield "round hill"}
  const hillM=solid(),hillMesh=finish(a.geometry(),hillM,outside)
  // The tapering masonry is a hollow room. Cut the door out of the same annulus, not a painted hole; its straight jambs are 7 m apart.
  const baseR=y=>10-.124*y, R0=10, edge=Math.asin(3.5/R0), angles=[-edge]; for(let i=1;i<=96;i++)angles.push(Math.asin(3.5*Math.sin(-Math.PI/2+i*Math.PI/96)/R0)); for(let i=1;i<=84;i++)angles.push(edge+(TAU-2*edge)*i/84)
  const cut=f=>Math.abs(Math.atan2(Math.sin(f),Math.cos(f)))<=edge+1e-5?6.5+Math.sqrt(Math.max(0,12.25-(Math.sin(f)*R0)**2)):0
  // Continuous stone blocks with the radial inner faces and a dark mortar seam in colour, no fine lattice or thin gaps.
  a=batch(); const tower=group(outside), colours=[0x929a9b,0x9ba2a2,0xa5a6a0];tower.name="stone tower"
  const courses=[0,6.5,10,26];for(let j=0;j<courses.length-1;j++){const y=courses[j],h=courses[j+1];for(let i=0;i<angles.length-1;i++){const f=angles[i],t=angles[i+1],front=i<96, c0=front?cut(f):0,c1=front?cut(t):0
      if(c0>=h&&c1>=h)continue;const yd=Math.min(h,Math.max(y,c0)),ye=Math.min(h,Math.max(y,c1)); const vert=(f,y,inner=0)=>[(baseR(y)-inner)*Math.sin(f),y,(baseR(y)-inner)*Math.cos(f)]
      const A=vert(f,yd),B=vert(t,ye),C=vert(t,h),D=vert(f,h),E=vert(f,yd,.92),F=vert(t,ye,.92),G=vert(t,h,.92),H=vert(f,h,.92),col=colours[Math.min(2,Math.floor((.5+.46*Math.sin(f*3+j*.115)) * 3))]
      a.quad(A,B,C,D,col);a.quad(F,E,H,G,0x605c56); if(yd!==y||ye!==y)a.quad(E,F,B,A,0x95867a)
      if(j===courses.length-2)a.quad(D,C,G,H,0x777d80);if(i%18===17)yield "part of a course"} if(j%2===1||j===courses.length-2){yield "course faces";finish(a.geometry(),shellM,tower);a=batch()} yield "stone course"}
  // Arch voussoirs and actual open wooden wings, recessed lamps behind the masonry.
  a=batch(); for(let i=0;i<14;i++){let f=i*Math.PI/14,t=(i+1)*Math.PI/14,ang=(f+t)*.5,x=3.73*Math.cos(ang),y=6.5+3.73*Math.sin(ang);b(a,[x,y,baseR(y)-.06],[.75,.72,.72],i%2?0xc0b3a0:0xa8a18f,[0,0,ang-Math.PI/2]);b(a,[x*.98,y-.04,baseR(y)+.27],[.32,.65,.14],0xa97b4c,[0,0,ang-Math.PI/2],.16);if(i%5===4)yield "arch stones"}
  for(const sign of [-1,1]){for(let j=0;j<6;j++)b(a,[sign*3.72,j+.5,baseR(j+.5)+.04],[.58,.96,.74],j%2?0xa6a098:0xb4b1a4)
    const hinge=V3(sign*3.42,0,9.36), turn=sign*.91;for(let j=0;j<6;j++){const xx=sign*(.22+j*.53);b(a,[hinge.x+xx*Math.cos(turn),3.0,hinge.z+xx*Math.sin(turn)],[.51,5.9-j*.03,.24],j%2?0x724d32:0x8a603d,[0,-turn,0])}for(const yy of [1.1,4.85])b(a,[hinge.x+sign*1.48*Math.cos(turn),yy,hinge.z+sign*1.48*Math.sin(turn)],[3.10,.24,.35],0x533d31,[0,-turn,0]);ell(a,[sign*3.95,4.2,8.95],[.36,.76,.43],0xeeb36a,[0,0,0],1.2);yield "wooden wing"}
  finish(a.geometry(),shellM,tower); yield "arch and wings"
  // Two deep glowing windows, with wood crosses and the pale frames that catch the light.
  a=batch();for(const [yy,ang] of [[13.3,-.48],[18.0,.61]]){const x=baseR(yy)*Math.sin(ang),z=baseR(yy)*Math.cos(ang)+.20;b(a,[x,yy,z],[1.6,2.35,.60],0x453e36,[0,ang,0]);b(a,[x,yy,z+.28],[1.15,1.92,.24],0xe5a15b,[0,ang,0],1.55);b(a,[x,yy,z+.46],[.12,2.04,.12],0x57422d,[0,ang,0]);b(a,[x,yy,z+.45],[1.24,.14,.12],0x57422d,[0,ang,0]);b(a,[x,yy-1.11,z+.40],[1.78,.2,.42],0xb7a58c,[0,ang,0])} finish(a.geometry(),shellM,tower);yield "two lit windows"
  // The gallery floor, its heavy ring and evenly spaced sturdy posts, and a low shingled cap.
  a=batch();ring(a,9.7,3.0,18.9,.58,0x614d41);yield "gallery floor";ring(a,9.65,.24,21.0,.24,0x9d7752);yield "gallery rail";ring(a,9.64,.20,20.18,.15,0x6a4e38);yield "gallery rail";finish(a.geometry(),shellM,tower);a=batch();yield "gallery rails geometry"
  for(let i=0;i<32;i++){const f=i*TAU/32,bx=Math.sin(f)*9.5,bz=Math.cos(f)*9.5;b(a,[bx,20.10,bz],[.23,1.86,.23],0x80674c,[0,f,0]);b(a,[Math.sin(f)*8.35,18.12,Math.cos(f)*8.35],[.31,1.85,.34],0x584c42,[.22,f,0]);if(i%8===7)yield "gallery posts"}finish(a.geometry(),shellM,tower);yield "gallery"
  const cap=group(outside);cap.name="whole roof"; const roof=[[6.9,25.7],[6.65,27],[5.8,28.6],[4.5,30.12],[2.8,31.25],[.25,32.2]]
  a=batch();for(let j=0;j<roof.length-1;j++){let [r,y]=roof[j],[s,h]=roof[j+1];for(let i=0;i<36;i++){const col=[0x4e4144,0x63504a,0x463b3c,0x75594b][Math.floor(rnd()*4)];for(let k=0;k<3;k++){const f=(i+.5*(j%2)+k/3)*TAU/36,t=f+TAU/108,pt=(r,y,f)=>[Math.sin(f)*r,y,Math.cos(f)*r];a.quad(pt(r,y,f),pt(r,y,t),pt(s,h,t),pt(s,h,f),col)}if(i%12===11)yield "roof strip"}yield "shingles"}finish(a.geometry(),capM,cap)
  a=batch();ell(a,[0,32.0,0],[.35,.65,.35],0x70513c);a.primitive(drum,[0,27.4,7.3],[.86,2.1,.86],[Math.PI/2,0,0],0x4e3e34);finish(a.geometry(),capM,cap)
  // Four stout lattices and their worn, scalloped cloth in solid panels. The outermost corner is 18.4 m from the hub; no lattice finer than .22 m.
  rotor.position.set(0,27.4,8.7);a=batch();a.primitive(drum,[0,0,0],[1.05,1.4,1.05],[Math.PI/2,0,0],0x96734d, .22);for(let k=0;k<4;k++){let f=k*Math.PI/2, pos=(x,y,z=0)=>[x*Math.cos(f)-y*Math.sin(f),x*Math.sin(f)+y*Math.cos(f),z]
    a.rod(pos(0,.7),pos(0,18.0),.25,0x715741);a.rod(pos(-.70,3.1,.04),pos(-.76,17.6,.04),.15,0x896f54);a.rod(pos(2.0,3.2,.04),pos(2.42,17.0,.04),.17,0x82664b)
    for(let j=0;j<8;j++){let y=3.2+j*1.82, w=mix(2.0,2.42,j/7);a.rod(pos(-.74,y,.11),pos(w,y,.11),.13,0x8c7256);if(j<7){let c=[0xc1b697,0xa99f8b,0xbdb199,0x9f9482][j%4], x=.20+.08*Math.sin(j*1.9), v=w-.18, y1=y+1.61, z=.10+.17*Math.sin(j*.8);a.quad(pos(x,y+.19,.10),pos(v,y+.19,z),pos(v+.05,y1,z+.10),pos(x,y1,.10),c,.07);a.quad(pos(v,y+.19,z-.09),pos(x,y+.19,.01),pos(x,y1,.01),pos(v+.05,y1,z+.01),c,.06)}if(j%2===1)yield "two lattice panels"} yield "one sail"}
  const sails=finish(a.geometry(),sailM,rotor)
  // Round stones, a shaft, a wooden wheel in the room, and the beams overhead. Nothing crosses the gate.
  axle.position.set(-2.5,6.8,-5.2);a=batch();a.primitive(hoop,[0,0,0],[4.5,4.5,4.5],[0,0,0],0x855e3d);yield "wheel rim";a.primitive(drum,[0,0,0],[.66,.80,.66],[Math.PI/2,0,0],0xa78252);for(let j=0;j<10;j++){let f=j*TAU/10; a.rod([0,0,0],[4.36*Math.cos(f),4.36*Math.sin(f),0],.18,0x916b44);ell(a,[4.5*Math.cos(f),4.5*Math.sin(f),0],[.30,.3,.31],0x9d7545);if(j%2===1)yield "wheel spokes"}finish(a.geometry(),roomM,axle);yield "wheel"
  const stones=group(room), top=group(stones);stones.name="millstones";top.name="upper stone";a=batch();a.primitive(drum,[0,.72,-2.7],[3.9,1.44,3.9],[0,0,0],0x777c79);yield "stone base";ring(a,3.95,.18,1.34,.18,0xa8a79a,96);finish(a.geometry(),roomM,stones)
  top.position.z=-2.7;a=batch();a.primitive(drum,[0,2.0,0],[3.73,.98,3.73],[0,0,0],0x8d8a7c);yield "upper stone";ring(a,3.75,.11,1.49,.12,0xf2b86b,96);yield "seam of light";ring(a,3.75,.16,2.46,.15,0xa9a495,96);yield "stone rim";a.primitive(drum,[0,2.65,0],[.74,1.1,.74],[0,0,0],0x594d3d)
  for(let j=0;j<12;j++){const f=j*TAU/12; a.rod([.9*Math.sin(f),2.51,.9*Math.cos(f)],[3.4*Math.sin(f+.33),2.51,3.4*Math.cos(f+.33)],.065,0xc1a879,.14)}finish(a.geometry(),roomM,top);yield "two stones"
  a=batch();for(const q of [-1,1]){b(a,[q*7.0,8.0,-3],[.95,16.0,.95],0x65513f);b(a,[q*6.4,10.0,0],[.86,.88,15.0],0x81654a);a.rod([q*7,12,-6],[q*4.9,15,-1],.35,0x72563e)}for(let k=0;k<3;k++)b(a,[0,11.4+k*4,-3.5],[12.8,.72,.86],0x816448);b(a,[4.7,.72,-4.1],[2.35,1.44,1.8],0x70533a);ell(a,[4.6,1.54,-4.2],[.78,.61,.62],0x86714c);const beams=finish(a.geometry(),roomM,room);beams.name="beams and bags";yield "beams and bags"
  // A work platform beside the stone, the dark beam near the lens, and a trough on the near edge of the second stone.
  a=batch();b(a,[-1.30,.55,-5.25],[5.30,1.10,5.3],0x574a3a);b(a,[1.04,2.87,-6.6],[1.45,.36,2.20],0x796047);for(const x of [.46,1.61])for(const z of [-5.8,-7.4])b(a,[x,1.46,z],[.19,2.91,.19],0x534235);finish(a.geometry(),roomM,quietProps).name="work platform";yield "platform";
  a=batch();b(a,[-1.36,3.5,-.10],[.48,7.1,.54],0x342d27);const foreBeam=finish(a.geometry(),roomM,quietProps);foreBeam.name="foreground beam";a=batch();b(a,[-1.35,1.18,-2.10],[3.55,.20,1.06],0x76573c);for(const z of [-2.64,-1.57])b(a,[-1.35,1.36,z],[3.55,.36,.15],0x543d2d);for(const x of [-3.12,.42])b(a,[x,1.36,-2.10],[.15,.36,1.07],0x543d2d);finish(a.geometry(),roomM,quietProps).name="trough";yield "the trough and foreground"
  // One shared rigged miller, carrying the sack, later looking up by the river. A light fawn coat reads as the working apron.
  const folk=yield* createFolk(THREE,{count:1,seed:seed||1,kinds:[4],glow:false}); scene.add(folk.group);folk.group.name="miller";folk.uniforms.uSide.value.set(-.25,.7,.7);folk.uniforms.uColour.value.set(1.30,.94,.57);folk.uniforms.uSky.value.set(.28,.27,.35);folk.uniforms.uRim.value.set(.30,.21,.10);
  const folkAt=[1.04,3.05,-6.6];folk.set(0,{at:folkAt,turn:.10,tall:1.45,kind:4,act:"carry",pace:0,coat:[.34,.24,.15],scarf:[.84,.70,.42],hair:[.11,.07,.045],skin:[.65,.42,.25],pixels:110});folk.step(0);yield "miller pose";const apronBatch=batch();apronBatch.quad([-.066,.60,.083],[.066,.60,.083],[.060,.79,.075],[-.060,.79,.075],0xd7c5a0);apronBatch.quad([-.112,.31,.111],[.112,.31,.111],[.082,.60,.083],[-.082,.60,.083],0xcdb78e);apronBatch.quad([-.097,.572,.089],[.097,.572,.089],[.09,.595,.09],[-.09,.595,.09],0x8e6e46);const apron=finish(apronBatch.geometry(),roomM,folk.group);apron.name="apron cloth";apron.matrixAutoUpdate=false;yield "the miller and apron"
  // The millstone that becomes the land: a dark rounded plain with curving gold channels, and villages set beside them.
  const landR=76, riverX=z=>1.8+3.5*Math.sin((z+15)*.046)+1.6*Math.sin(z*.106)-3.2*ease(8,32,z), riverHalf=z=>mix(1.25,1.75,ease(-80,45,z)), path=(z,side)=>[riverX(z)+side*riverHalf(z),.045,z];land.position.set(0,-.38,0);a=batch();a.primitive(drum,[0,-.40,-14],[landR,.80,landR],[0,0,0],0x293933);const plain=finish(a.geometry(),stone,land);plain.name="round plain";yield "the plain"
  // One continuous river follows the plain, from before the lens to the far rim. Two graded half-bands meet exactly along their shared centre.
  a=batch();const bend=j=>j<48?58-j/4:mix(46,-88,(j-48)/118);for(let j=0;j<166;j++){const near=bend(j),far=bend(j+1),k=ease(2,47,j),gold=[16,8,0].reduce((c,b)=>c|Math.round(mix(0x293933>>b&255,0xb58c58>>b&255,k))<<b,0);for(let m=0;m<2;m++){const l=m-1,h=l+1;a.quad(path(far,l),path(near,l),path(near,h),path(far,h),m?[gold,0x293933]:[0x293933,gold],m?[.95*k,0]:[0,.95*k])}if(j%12===11)yield "river reach"}const channels=finish(a.geometry(),stone,land);channels.name="river of light"
  const villageAt=[[-11,-32],[12,-43],[-14,-61]], villages=[];for(let k=0;k<3;k++){a=batch();const [vx,vz]=villageAt[k];for(let j=0;j<16;j++){const f=j*TAU/16,t=(j+1)*TAU/16,p=(r,a)=>[vx+Math.sin(a)*r,.020,vz+Math.cos(a)*r];a.quad(p(.1,t),p(.1,f),p(7.0,f),p(7.0,t),[0x4e4432,0x293933],[.16,0]);}for(let j=0;j<12;j++){let i=k*12+j,f=j*2.399,r=1.2+4.8*Math.sqrt(j/12),x=villageAt[k][0]+r*Math.cos(f),z=villageAt[k][1]+r*Math.sin(f),sz=[.68,.80,.92][k]*(.86+.32*(j<10?rnd():.5+.45*Math.sin(j*17+k*5))),ph=.12+.24*k+.014*j
      b(a,[x,.35*sz,z],[1.0*sz,1.0*sz,.82*sz],0x53554d,[0,0,0]);const y=.88*sz,peak=1.40*sz,h=.52*sz,w=.58*sz;let l=[x-h,y,z-w],rr=[x+h,y,z-w],t=[x,peak,z-w],L=[x-h,y,z+w],RR=[x+h,y,z+w],T=[x,peak,z+w];a.quad(l,L,T,t,0x463b37);a.quad(RR,rr,t,T,0x4e403a);a.quad(L,RR,T,T,0x594b43);a.quad(rr,l,t,t,0x594b43);b(a,[x-.22*sz,.5*sz,z+w+.012],[.18*sz,.22*sz,.025],0xf3c16d,[0,0,0],2.5,ph);b(a,[x+.23*sz,.5*sz,z+w+.012],[.18*sz,.22*sz,.025],0xf4b36b,[0,0,0],2.2,ph+.035)}
    const homes=finish(a.geometry(),stone,land);homes.name="village "+(k+1);villages.push(homes);yield "one village"}
  // Only two layers of light: discrete point stars and discrete flour. Add to colour, never to alpha.
  const stars=(arr,sz,co,phase,parent,motion)=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(arr,3));g.setAttribute("aSize",new THREE.Float32BufferAttribute(sz,1));g.setAttribute("aColour",new THREE.Float32BufferAttribute(co,3));g.setAttribute("aPhase",new THREE.Float32BufferAttribute(phase,1));g.computeBoundingSphere();const m=keep(new THREE.ShaderMaterial({uniforms:{...u,uMotion:v(motion),uAmount:v(0),uPoints:v(1),uPourStart:v(V3()),uPourEnd:v(V3())},vertexShader:PV,fragmentShader:PF,transparent:true,depthWrite:false,depthTest:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,toneMapped:false})),o=new THREE.Points(keep(g),m);o.frustumCulled=false;o.renderOrder=2;parent.add(o);return o}
  const lightset=()=>{const p=[],s=[],c=[],f=[];return {p,s,c,f,add:(x,y,z,r,col)=>{p.push(x,y,z);s.push(r);C.set(col);c.push(C.r,C.g,C.b);f.push(rnd())}}}
  const skyGroup=group(heaven);skyGroup.name="galactic sails";const galaxy=group(skyGroup), g=lightset(); const additive={transparent:true,depthWrite:false,depthTest:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,toneMapped:false};const air=kind=>keep(new THREE.ShaderMaterial({uniforms:{uAmount:v(0),uKind:v(kind)},vertexShader:AV,fragmentShader:AF,...additive}));const spiralPlane=finish(new THREE.PlaneGeometry(100,100),air(0),galaxy);spiralPlane.name="one spiral plane";spiralPlane.position.z=-1;spiralPlane.renderOrder=1.6;
  const shaftM=air(1), shaft=finish(new THREE.PlaneGeometry(.90,7.0),shaftM,quietProps);shaft.name="high window shaft";shaft.position.set(.80,6.2,-5.6);shaft.rotation.z=-.24;shaft.renderOrder=1.5;yield "light shaft"
  for(let arm=0;arm<4;arm++){for(let i=0;i<520;i++){let r=3+45*Math.pow(rnd(),.66), ang=arm*Math.PI*.5+.053*r+.17*(rnd()-.5)*(1+r/30), xx=Math.cos(ang)*r,yy=Math.sin(ang)*r;g.add(xx,yy,(rnd()-.5)*6,.11+.56*Math.pow(rnd(),3),[0xffd398,0xd0d5fd,0xf7ddab,0x9cb4e6][Math.floor(rnd()*4)])}yield "one spiral of stars"}
  const starsMesh=stars(g.p,g.s,g.c,g.f,galaxy,0);starsMesh.name="spiral stars";yield "the turning sky"
  const flour=lightset();for(let j=0;j<420;j++){let f=rnd()*TAU,r=3.65+.9*rnd();flour.add(Math.sin(f)*r,1.56+rnd()*1.1,Math.cos(f)*r-2.7,.014+.04*rnd(),0xf6c66e)}for(let j=0;j<90;j++)flour.add(3.65+(rnd()-.5)*.50,1.8+rnd()*1.65,-1.1+(rnd()-.5)*.6,.015+.035*rnd(),0xffdc82)
  const flourMesh=stars(flour.p,flour.s,flour.c,flour.f,room,1);flourMesh.name="door flour";const spark=lightset(),pour=lightset(),dust=lightset();for(let j=0;j<210;j++){let x=-1.45+(rnd()-.5)*3.05;spark.add(x,2.27+rnd()*.17,-2.65+(.10*rnd()),.021+.045*rnd(),0xffd080)}for(let j=0;j<85;j++){pour.add((rnd()-.5)*.14,(rnd()-.5)*.11,(rnd()-.5)*.13,.023+.034*rnd(),0xffd092)}for(let j=0;j<96;j++){let f=rnd();dust.add(1.62-1.65*f+(rnd()-.5)*.30,9.6-6.8*f,-5.6+(rnd()-.5)*.36,.028+.04*rnd(),0xffd6a0)}const seamFlour=stars(spark.p,spark.s,spark.c,spark.f,quietProps,3),starPour=stars(pour.p,pour.s,pour.c,pour.f,quietProps,4),beamDust=stars(dust.p,dust.s,dust.c,dust.f,quietProps,0);seamFlour.name="flour into trough";starPour.name="stars from sack";beamDust.name="dust in shaft";yield "flour and sack stream"
  const snow=lightset();for(let j=0;j<156;j++){let r=65*Math.sqrt(rnd()),f=rnd()*TAU;snow.add(Math.sin(f)*r,12+36*rnd(),Math.cos(f)*r-14,.16+.38*rnd(),0xffcb76);if(j%80===79)yield "quiet snow"}const snowMesh=stars(snow.p,snow.s,snow.c,snow.f,heaven,2);yield "snow points"
  const sky=finish(new THREE.SphereGeometry(290,16,12),keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:SV,fragmentShader:SF,side:THREE.BackSide,transparent:true,depthWrite:false,depthTest:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,toneMapped:false})),heaven);sky.renderOrder=1;yield "sky"
  // The exterior has a handful of stars caught in the cloth after the great moment, so it stays changed when it is left in the sea.
  const caught=lightset();for(let arm=0;arm<4;arm++)for(let i=0;i<36;i++){let y=3.4+13.8*rnd(),x=.15+1.55*rnd(),f=arm*Math.PI/2;caught.add(x*Math.cos(f)-y*Math.sin(f),x*Math.sin(f)+y*Math.cos(f),.35,.048+.065*rnd(),0xffd080)}
  const caughtMesh=stars(caught.p,caught.s,caught.c,caught.f,rotor,0);yield "light in the sails"
  // The hill is convex and front-sided; unlike the tower and cap, it never shows its own back.
  const outer=[hillMesh,...tower.children,...cap.children], within=[];for(const part of [stones,axle])part.traverse(o=>{if(o.isMesh)within.push(o)}) // the stone and the wheel stand in the door as soon as the tower does
  const way=createLeave(THREE,scene,{outside:[...outer,sails,caughtMesh,...within],solid:outer.slice(1),like:spiralPlane.material});kept.push(way.veil.geometry,way.veil.material);
  // Use the existing small air program unchanged. Its shaft's middle never discards; the veil's blend ignores source colour.
  // Inverse projection makes the air plane a full-screen veil, with a little overscan for rounding at the edge.
  Object.assign(way.veil.material,{vertexShader:AV,fragmentShader:AF,uniforms:{uAmount:v(1),uKind:v(1)}});way.veil.geometry.scale(1.002,1.002,1);const vi=way.veil.geometry.index.array;for(let i=0;i<vi.length;i+=3){const a=vi[i+1];vi[i+1]=vi[i+2];vi[i+2]=a} // inverse perspective reverses the model determinant, hence Three's front-face rule
  const veilUV=way.veil.geometry.attributes.uv;for(let i=0;i<veilUV.count;i++)veilUV.setXY(i,.5,.5);way.veil.matrixAutoUpdate=false;
  way.ready();for(const x of outer)for(const t of x.children)kept.push(t.material);yield "the closed room"
  heaven.visible=land.visible=caughtMesh.visible=quietProps.visible=folk.group.visible=false; let T=0,clock=-1,gone=-1,seenOwn=0,low=0,turn=.36,was=0,ready=false
  const aim=V3(), oldView=new THREE.Matrix4(), mapped=new THREE.Matrix4(), target=new THREE.PerspectiveCamera(), targetQ=new THREE.Quaternion(), corner=V3(), light=V3(), here=V3()
  const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.2,see(e,own,open,she){
    if(!ready)return
    if(clock>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0
    seenOwn=own
    if(gone>=0&&own<1){
      oldView.copy(e.matrixWorld)
      const fly=soft(0,5.6,gone)*(1-ease(8.5,11.5,gone)), hold=ease(0,3,gone)*(1-ease(8,10.4,gone)), fix=ease(.3,2.9,gone)*(1-ease(8,10.8,gone)) // and back: else the lens never lets go of it, and she is not free
      e.position.z+=AWAY*fly;e.position.y+=6*fly;e.position.x-=e.position.x*hold
      e.position.lerp(here.set(0,22,mix(106,123,soft(3,5.6,gone))),fix);target.position.copy(e.position);target.up.set(0,1,0);target.lookAt(0,21.5,0);targetQ.copy(target.quaternion);e.quaternion.slerp(targetQ,fix);e.updateMatrixWorld()
      // Undo the fly in the bounds that the sea uses, including the borrowed eye's direction; the next picture can be scissored safely.
      mapped.multiplyMatrices(oldView,e.matrixWorldInverse);const b=site.box;b[0]=b[1]=b[2]=Infinity;b[3]=b[4]=b[5]=-Infinity
      for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).applyMatrix4(mapped);for(let j=0;j<3;j++){b[j]=Math.min(b[j],corner.getComponent(j)-2.5);b[j+3]=Math.max(b[j+3],corner.getComponent(j)+2.5)}}
    }
    paint(own,open,gone>=0&&own<1?e.position:null)
    if(way.veil.visible){way.veil.matrix.multiplyMatrices(e.matrixWorld,e.projectionMatrixInverse);way.veil.matrixWorldNeedsUpdate=true}
    const at=u.uHerAt.value,l=u.uHerLight.value;if(she)at.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.1,her.radius,own));else at.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);l.set(light.x,light.y,light.z,1/Math.max(.01,at.w*6)**2);folk.uniforms.uHerAt.value.copy(at);folk.uniforms.uHerLight.value.copy(l)
  }}
  function paint(own,open,lens=null){
    const peak=clock<0?0:soft(.4,5.4,clock), leave=gone<0?0:ease(.3,3.0,gone), great=peak*(1-leave), left=gone>=0&&own<1, go=leaving(left?gone:-1,1.4), closed=left&&go.room>.002, inside=left?(closed?1:0):open, greatOpen=left?(closed?peak:0):great*inside, quiet=ease(.35,.90,own)*(1-leave)
    const fall=clock<0?0:soft(.1,2.2,clock)*(1-(gone<0?0:ease(.3,1.5,gone))) /* it stands again before it is seen again */, lift=clock<0?0:soft(.1,1.8,clock)*(1-leave), rise=clock<0?0:soft(.5,3.0,clock)*(1-leave)
    u.uOpen.value=inside;u.uLit.value=clock<0?0:ease(2.8,5.2,clock);u.uLight.value=.28+.25*peak+.08*low
    tower.position.y=-28*fall;tower.visible=fall<.995; shellM.uniforms.uRim.value=.90*Math.sin(Math.PI*fall);shellM.uniforms.uRimY.value=26+tower.position.y;shellM.uniforms.uSink.value=ease(.03,.72,fall)*(1-leave)
    cap.position.y=18*lift+47*rise;cap.visible=rise<.985;rotor.position.set(0,mix(27.4+18*lift,50,rise),mix(8.7,-58,rise));rotor.scale.setScalar(mix(1,1.34,rise));rotor.rotation.z=turn;sailM.uniforms.uShade.value=mix(1,.56,rise);rotor.visible=true
    // The close wheel half-hidden on the left; position change is confined to entry. The small room recedes whole, below the growing plain.
    axle.position.set(mix(-2.5,-4.3,quiet),mix(6.8,5.65,quiet)-12*fall,mix(-5.2,-5.0,quiet));axle.scale.setScalar(mix(1,.85,quiet));axle.visible=fall<.985
    stones.position.set(-1.30*quiet,1.30*quiet-5.8*fall,-3.50*quiet);stones.scale.setScalar(mix(1,.64,quiet));stones.visible=fall<.985
    beams.position.y=-19*fall;beams.visible=fall<.985;const up=gone<0?ease(.35,.85,own):1, low1=-3.4*(1-up);quietProps.position.y=-12*fall+low1;foreBeam.position.set(-5*(1-up),-low1,0);folk.group.position.y=low1; /* on the way in the trough and the deck with its miller rise out of the floor, and the post comes in from the side */quietProps.visible=quiet>.01&&fall<.985
    room.visible=fall<.985&&(!closed||go.out>.002);for(const o of room.children)if(o!==stones&&o!==axle&&o!==quietProps&&o!==beams&&o!==flourMesh)o.visible=!closed;if(closed)beams.visible=false;hillMesh.visible=great<.985
     for(const m of [hillM,shellM,capM,roomM]){m.uniforms.uCover.value=left?go.out:1;m.transparent=left&&go.out<.998;m.depthWrite=true}if(!left&&great>0){const floor=1-ease(.5,.98,great);hillM.uniforms.uCover.value=floor;hillM.transparent=floor<.998} /* the round floor dissolves into the plain */ sailM.transparent=false;
     if(left&&go.out<=.002){hillMesh.visible=tower.visible=cap.visible=false}
     if(closed){way.on(go.room,go.light,go.out);for(const x of outer.slice(1))x.renderOrder++;for(const x of within)x.renderOrder+=2}else way.off() // the convex hill writes its near depth after the twins, before their colour
    heaven.visible=greatOpen>.005;land.visible=greatOpen>.005;const spread=mix(mix(.055,.095,soft(.2,.9,clock)),1,peak);land.scale.set(spread,1,spread);for(const homes of villages)homes.scale.y=spread;sky.visible=left?closed:inside>.005&&great>.01
    skyGroup.position.copy(rotor.position);skyGroup.position.z-=2.5;const away=lens?mix(60.5,95,ease(0,.8,gone)):60.5;skyGroup.scale.setScalar((away+41)/101.5);if(lens){const far=(lens.z+away)/Math.max(1,lens.z-skyGroup.position.z);skyGroup.position.sub(lens).multiplyScalar(far).add(lens)} /* as she leaves it stays far behind the rim of the plain, in the line from the lens to the hub */;galaxy.rotation.z=turn;spiralPlane.visible=greatOpen>.005;spiralPlane.material.uniforms.uAmount.value=greatOpen*.76
    starsMesh.visible=greatOpen>.005;starsMesh.material.uniforms.uAmount.value=.96*greatOpen
    snowMesh.visible=greatOpen>.005;snowMesh.material.uniforms.uAmount.value=.72*greatOpen
    flourMesh.visible=fall<.985&&quiet<.65&&!closed;flourMesh.material.uniforms.uAmount.value=(.35+.3*low)*(1-fall)*(1-quiet)
    seamFlour.visible=starPour.visible=beamDust.visible=shaft.visible=quietProps.visible;seamFlour.material.uniforms.uAmount.value=.91*quiet*(1-fall);starPour.material.uniforms.uAmount.value=1.05*quiet*(1-fall);beamDust.material.uniforms.uAmount.value=.12*quiet*(1-fall);shaftM.uniforms.uAmount.value=.78*quiet*(1-fall)
    caughtMesh.visible=peak>0;caughtMesh.material.uniforms.uAmount.value=peak*.95
    folk.group.visible=quiet>.05||greatOpen>.05
    if(gone<0)for(let i=0;i<6;i++)site.box[i]=BOX[i]
  }
  return {scene,eye,place:site,
    step({dt,age,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;low+=(sat(m.low)-low)*Math.min(1,dt*2);if(clock<0&&sat(m.release)>.05&&was<=.05)clock=0;was=sat(m.release);if(clock>=0)clock+=dt;if(gone>=0)gone+=dt
      turn+=dt*TAU/60;rotor.rotation.z=turn;axle.rotation.z=-turn*.8;top.rotation.y=turn*.75;galaxy.rotation.z=turn
      const k=clock<0?0:soft(.5,5.2,clock), leave=gone<0?0:ease(.3,3.0,gone), great=k*(1-leave)
      eye.position.set(.12*Math.sin(T*.18)*(.3+great),mix(3.75,12,great),mix(4.5,41,great));aim.set(0,mix(3.15,23,great),mix(-5.5,-66,great));eye.lookAt(aim);eye.updateMatrixWorld();her.step(h,eye,dt);light.set(u.uHerLight.value.x,u.uHerLight.value.y,u.uHerLight.value.z);u.uT.value=T;ready=true;site.see(eye,1,1);const late=ease(.93,2.62,Math.max(0,clock))*(1-leave),walk=ease(.93,2.62,Math.max(0,clock)),floorY=land.position.y,deck=3.05+quietProps.position.y,delta=deck-floorY,feet=floorY+Math.max(0,delta)*ease(0,.12,delta),z=mix(-2,8,ease(3,5.2,clock)),x=(riverX(z)-riverHalf(z)-1.10)*land.scale.x,sideZ=z*land.scale.z,at=[mix(1.04,x,late),feet,mix(-6.6,sideZ,late)],depth=-here.set(...at).applyMatrix4(eye.matrixWorldInverse).z,desired=Math.max(1.45,Math.min(2.65,62*depth*2*Math.tan(eye.fov*Math.PI/360)/Math.max(1,height))),tall=mix(1.45,desired,ease(.92,2.62,clock)*(1-leave));
      folk.set(0,{at,turn:mix(.10,2.65,late),act:clock<.93?"carry":clock<2.62?"walk":"look up",pace:clock>.93&&clock<2.62?.8:0,tall,pixels:mix(110,60,walk),show:gone<0?1:1-leave});folk.people[0].now.y=feet;folk.step(T);const chest=CHEST*12,data=folk.data;apron.matrix.set(data[chest],data[chest+1],data[chest+2],data[chest+3],data[chest+4],data[chest+5],data[chest+6],data[chest+7],data[chest+8],data[chest+9],data[chest+10],data[chest+11],0,0,0,1);apron.matrixWorldNeedsUpdate=true;const bone=BUNDLE*12;starPour.material.uniforms.uPourStart.value.set(folk.data[bone+3],folk.data[bone+7]-quietProps.position.y,folk.data[bone+11]);starPour.material.uniforms.uPourEnd.value.set(stones.position.x,stones.position.y+2.70*stones.scale.y-quietProps.position.y,stones.position.z-2.7*stones.scale.z);starPour.material.uniforms.uAmount.value*=1-late
    },
    resize(w,h){width=w;height=h;u.uHeight.value=h;folk.high.value=h/2;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},
    dispose(){way.dispose();folk.dispose();for(const x of new Set(R))x.dispose()}}
}
