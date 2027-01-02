// An old gramophone holds a ballroom; the horn turns into the petals of a giant evening flower. All measures are metres.
import {createFolk} from "./night-folk.js"
import {createHer, HER} from "./night-her.js"
export const about = {name:"gramophone", says:"a wooden gramophone in the dark; its golden horn unfolds into a ballroom and a garden of flowers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a,b,k) => a+(b-a)*k
const ease = (a,b,x) => {const k=sat((x-a)/(b-a)); return k*k*(3-2*k)}, soft = (a,b,x) => {const k=sat((x-a)/(b-a)); return k*k*k*(k*(6*k-15)+10)}
const TAU=2*Math.PI, GATE=[0,10,8], SHUT=[-19,-21,-24,17,25,15], WIDE=[-20,-21,-24,20,28,17], AWAY=100, PETALS=12
const V = `attribute vec3 color; varying vec3 vP,vC; void main(){vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz;vC=color;gl_Position=projectionMatrix*viewMatrix*p;}`
const FV = `attribute vec3 color;attribute vec4 aPlot;uniform float uT,uBeat,uBloom;varying vec3 vP,vC;void main(){
  float a=aPlot.w+.12*sin(uT*.42+aPlot.x*.19)+.08*uBeat;vec3 p=position*aPlot.z; p.y*=smoothstep(.02,.85,uBloom);
  p.x+=.18*p.y*sin(a); p.z+=.18*p.y*cos(a);
  p+=vec3(aPlot.x,4.7,aPlot.y);vP=p;vC=color*(.62+.38*aPlot.z/2.9);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const F = HER + `varying vec3 vP,vC; uniform float uT,uBeat,uBloom,uOpen,uGone; 
void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec3 L=normalize(vec3(-9.,25.,-34.)-vP);
  float warm=.22+.52*max(dot(N,L),0.);float rim=.10+.20*max(dot(N,normalize(vec3(2.,8.,6.))),0.);
  vec3 C=vC*(warm+rim)+vC*her(vP,N)*.38;
  gl_FragColor=vec4(C,1.);
}`
const HORN_F=HER+`varying vec3 vP,vC;uniform float uBeat,uBloom;void main(){
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec3 d=vec3(-3.,17.,-18.)-vP;
  float fall=1./(1.+dot(d,d)*.0018), lit=.18+.47*max(dot(N,normalize(d)),0.)*fall;
  float edge=.10+.17*max(dot(N,normalize(vec3(-.6,.9,.5))),0.); 
  vec3 C=vC*(lit+edge)+vC*her(vP,N)*.35+vC*(.06+.10*uBloom+.035*uBeat)*fall;gl_FragColor=vec4(C,1.);
}`
const SKY_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`uniform float uOpen,uBloom;varying vec3 vP;void main(){if(uOpen<.002)discard;vec3 d=normalize(vP);float h=smoothstep(-.04,.8,d.y),k=exp(-abs(d.y+.03)*6.);
 vec3 c=mix(vec3(.12,.035,.060),vec3(.045,.032,.082),h)+vec3(.38,.14,.16)*k*uBloom;gl_FragColor=vec4(c*uOpen,uOpen);}`
const GROUND_F=HER+`uniform float uOpen,uBloom,uGone;varying vec3 vP,vC;void main(){
 if(uOpen<.002)discard;float r=length(vP.xz-vec2(0.,-20.)),k=smoothstep(0.,1.,uBloom);
 vec2 t=abs(fract(vP.xz*.27)-.5);float seam=smoothstep(.42,.49,max(t.x,t.y))*(1.-k);
 float bands=.5+.5*cos(r*1.26);float shine=exp(-abs(vP.x)*.62)*exp(-abs(vP.z+23.)*.035);
 vec3 c=mix(vec3(.14,.045,.043),vec3(.075,.05,.085),k)+vec3(.32,.17,.075)*(shine*(.42+.25*bands)+seam*.13);
 c+=her(vP,vec3(0.,1.,0.))*.19;gl_FragColor=vec4(c*uOpen,uOpen);
}`
const DUST_V=`attribute vec3 color;uniform float uT,uBeat,uBloom,uPhase,uPixel;varying vec3 vC;void main(){
 float p=position.z+uT*.14,a=position.x+uT*(.16+position.y*.003);float r=position.y+2.*sin(p);
 vec3 q=vec3(cos(a)*r,4.9+mod(p,19.),-19.+sin(a)*r);vC=color;
 vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPixel*(.26+.08*uBeat)/max(-v.z,1.),1.,5.);
}`
const DUST_F=`uniform float uOpen,uBloom;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5);if(r>.5||uOpen<.002||uBloom<.002)discard;float a=(1.-smoothstep(.12,.5,r))*uOpen*uBloom;gl_FragColor=vec4(vC*a,0.);}`
export function* create({THREE,random,width,height,quality}){
  const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(60,width/Math.max(1,height),.3,400),kept=[],keep=x=>(kept.push(x),x),v=x=>({value:x}),her=createHer(THREE,{tall:1.2,reach:5})
  const u={uT:v(0),uBeat:v(0),uBloom:v(0),uOpen:v(0),uGone:v(0),uPhase:v(0),uPixel:v(height*.85),...her.u}
  const over={transparent:true, depthWrite:false, blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
  const paint=(vert,frag,more={})=>keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,toneMapped:false,side:THREE.FrontSide,...more}))
  const solid=paint(V,F), brass=paint(V,HORN_F), fieldPaint=paint(FV,F,{side:THREE.DoubleSide}), groundPaint=paint(V,GROUND_F,{...over,depthWrite:true}), skyPaint=paint(SKY_V,SKY_F,{...over,side:THREE.BackSide}), dustPaint=paint(DUST_V,DUST_F,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor})
  yield "materials"
  const C=(r,g,b)=>[r,g,b],wood=C(.22,.072,.034),dark=C(.075,.029,.025),gold=C(1.48,.78,.26),wine=C(.62,.062,.085),cream=C(1.05,.64,.42)
  // Combine many physical pieces, including the fine wood moulding, into one draw. Colors travel with vertices.
  const builder=()=>({p:[],c:[],i:[]}), push=(b,g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{
    const P=g.attributes.position,ix=g.index,o=b.p.length/3,m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz)),q=new THREE.Vector3()
    for(let j=0;j<P.count;j++){q.fromBufferAttribute(P,j).applyMatrix4(m);b.p.push(q.x,q.y,q.z);b.c.push(...c)}
    if(ix)for(let j=0;j<ix.count;j++)b.i.push(o+ix.getX(j));else for(let j=0;j<P.count;j++)b.i.push(o+j)
    g.dispose()
  }
  const finish=b=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(b.p,3));g.setAttribute("color",new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);return g}
  const show=(g,m,parent=scene)=>{const o=new THREE.Mesh(keep(g),m);o.frustumCulled=false;parent.add(o);return o}
  const cube=(b,c,x,y,z,w,h,d)=>push(b,new THREE.BoxGeometry(1,1,1),c,x,y,z,w,h,d)
  const cylinder=(b,c,x,y,z,r1,r2,h,n=20,rx=0,ry=0,rz=0)=>push(b,new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,1,1,1,rx,ry,rz)
  const ball=(b,c,x,y,z,sx,sy,sz)=>push(b,new THREE.SphereGeometry(1,12,8),c,x,y,z,sx,sy,sz)
  const ring=(b,c,x,y,z,r,t,rx=0,ry=0,rz=0)=>push(b,new THREE.TorusGeometry(r,t,6,32),c,x,y,z,1,1,1,rx,ry,rz)
  // Table, feet, cabinet and beaded rails. The black record rests on a gold platter; bent crank on the near side.
  let b=builder();yield "geometry setup";cylinder(b,dark,0,-12.5,-7,7.2,7.2,1.25,32);yield "table top";cylinder(b,dark,0,-13.2,-7,7.1,6.9,.3,40);yield "table edge";cylinder(b,wood,0,-16.0,-7,2.8,1.8,6,24);yield "table stem";cylinder(b,wood,0,-19.6,-7,5.7,6.7,1.65,32);yield "table foot"
  cube(b,dark,0,-9.5,-7,16,5.7,15);cube(b,wood,0,-9.35,-7,15.6,4.8,14.8);cube(b,wood,0,-6.8,-7,16.1,.5,15.3);cube(b,dark,0,-12.0,-7,16.2,.55,15.2);yield "cabinet sides"
  for(let j=0;j<8;j++){const y=-11.6+j*.62;for(const z of [-14.45,.45])cube(b,j%2?wood:C(.29,.10,.042),0,y,z,15.3,.22,.10);yield "wood grain"}
  for(const x of [-7.8,7.8])for(const z of [-14.3,.3]){cube(b,wood,x,-9.4,z,.75,5.7,.75);cylinder(b,dark,x,-12.0,z,.65,.45,.55,12);yield "cabinet foot"}
  cylinder(b,gold,0,-6.45,-5,6.0,6.0,.28,40);yield "platter";cylinder(b,dark,0,-6.2,-5,5.85,5.85,.19,40);yield "record"
  for(let j=0;j<6;j++){ring(b,C(.27,.13,.075),0,-6.09,-5,2.0+j*.68,.035,Math.PI/2);yield "groove"}
  cylinder(b,wine,0,-6.06,-5,1.40,1.40,.08,24);cylinder(b,gold,0,-5.86,-5,.22,.22,.38,12);yield "record centre"
  cylinder(b,gold,9.0,-9.0,-4,.24,.24,2.5,12,0,0,Math.PI/2);cylinder(b,gold,10.1,-8.1,-4,.23,.23,1.9,12);cylinder(b,wood,10.1,-7.16,-2.9,.44,.44,2.5,12,Math.PI/2);yield "crank"
  // Cast brass elbow and needle arm.
  cylinder(b,gold,-4,-4.1,-15,1.2,1.4,4.8,24);ball(b,gold,-4,-1.8,-16,1.3,1.3,1.6);yield "horn foot"
  cylinder(b,gold,5.0,-5.25,-12,.6,.6,2.1,16);cylinder(b,gold,2.7,-4.5,-8,.22,.22,5.8,12,Math.PI/3,0,-Math.PI/4)
  const body=show(finish(b),solid);body.name="gramophone cabinet";body.rotation.y=-50*Math.PI/180;body.position.set(-7,0,-12);body.position.sub(new THREE.Vector3(0,0,-7).applyAxisAngle(new THREE.Vector3(0,1,0),body.rotation.y));yield "cabinet"
  // The horn has thickness. Every sector has a long rib, a folded curve and its turned-over lip. The same panels open into a radial flower.
  b=builder();const A=7,S=16
  const pos=[],small=[],hall=[],bloom=[],flared=[],co=[],ix=[]
  const outward=t=>t; const add=(t,a,side,mid)=>{
    const r=.92+11.6*t*t*t+.38*t*t*Math.cos(PETALS*a), thick=side*.16
    const rad=r+thick+1.15*ease(.91,1,t), rib=.40*Math.pow(Math.max(0,Math.cos(PETALS*a)),7)*ease(.08,.96,t), q=rad+rib
    const curl=.7*ease(.94,1,t), z=-21+29*t+curl, cx=mix(-2,0,soft(0,1,t))-5*Math.sin(Math.PI*t), cy=-1.8+11.8*soft(0,1,t)
    small.push(cx+q*Math.cos(a),cy+q*Math.sin(a),z)
    const hh=.55+11.5*ease(0,.58,t)+.45*Math.cos(a*PETALS)*t+thick
    hall.push(Math.cos(a)*hh,10+Math.sin(a)*hh,-39+47*t+curl)
    const angle=mix(mid,a,.78), far=4+25*t, front=Math.max(0,Math.sin(a)), arch=5.5+Math.sin(Math.PI*t*.72)*(16-14*front*front)+side*.2
    bloom.push(Math.cos(angle)*far,arch,-25+Math.sin(angle)*far)
    const rr=.92+14.1*t*t*t+.54*t*t*Math.cos(PETALS*a)+thick+1.15*ease(.91,1,t)
    flared.push(cx+rr*Math.cos(a),cy+rr*Math.sin(a),z+outward(t))
    const base=side===1?wine:gold, stripe=.24+.76*Math.pow(Math.max(0,Math.cos(PETALS*a)),4), along=.57+.43*t
    co.push(base[0]*stripe*along,base[1]*stripe*along,base[2]*stripe*along)
  }
  for(let k=0;k<PETALS;k++){
    const start=pos.length/3
    for(let side of [1,-1]){for(let s=0;s<=S;s++){for(let a=0;a<=A;a++){const t=s/S,th=(k+(a/A))*TAU/PETALS;add(t,th,side,(k+.5)*TAU/PETALS);pos.push(0,0,0)}if(s%4===3)yield "petal folds"}yield "petal skin"}
    const N=(S+1)*(A+1),at=(side,s,a)=>start+side*N+s*(A+1)+a
    for(let side=0;side<2;side++)for(let s=0;s<S;s++)for(let a=0;a<A;a++){let p=at(side,s,a),q=p+1,r=at(side,s+1,a),w=r+1;if(side===0)ix.push(p,q,r,q,w,r);else ix.push(p,r,q,q,r,w)}
    for(let a=0;a<A;a++){let p=at(0,S,a),q=p+1,r=at(1,S,a),w=r+1;ix.push(p,r,q,q,r,w)}
    yield "petal"
  }
  const hornG=new THREE.BufferGeometry(), hp=new THREE.Float32BufferAttribute(small,3);hp.setUsage(THREE.DynamicDrawUsage);hornG.setAttribute("position",hp);hornG.setAttribute("color",new THREE.Float32BufferAttribute(co,3));hornG.setIndex(ix);const horn=show(hornG,brass);horn.name="horn petals";yield "horn"
  b=builder();ring(b,gold,0,0,0,13.7,.29);const rim=show(finish(b),solid);rim.position.set(0,10,8.72);yield "lip";b=builder();ball(b,cream,-2,-1.8,-21,1.05,1.05,1.05);const lamp=show(finish(b),solid);yield "throat lamp"
  b=builder();cylinder(b,wine,0,10,-39.25,1.25,1.25,.35,20,Math.PI/2);cylinder(b,cream,0,10,-39,1.1,1.1,.3,20,Math.PI/2);const heart=show(finish(b),brass);heart.name="hall light";yield "hall light"
  b=builder();cylinder(b,dark,-2.6,8.5,-9,.18,.35,5.8,12);cylinder(b,wine,-2.6,11.7,-9,.95,.24,1.2,12);ball(b,gold,-2.6,11.72,-9,.5,.45,.5);const nearLamp=show(finish(b),solid);nearLamp.name="foreground flower lamp";yield "flower lamp"
  b=builder();ball(b,C(3.3,1.32,.72),0,10,-75,13,13,1);const moon=show(finish(b),solid);moon.name="rose sun";yield "rose sun"
  // The inside floor and its distant golden focus are not drawn into the open sea.
  b=builder();cylinder(b,C(.24,.10,.07),0,0,0,1,1,.22,48);const floor=show(finish(b),groundPaint);floor.position.set(0,5.6,-29);floor.scale.set(12,1,36.5);floor.renderOrder=1
  const ground=show(new THREE.PlaneGeometry(320,320),groundPaint);ground.name="evening ground";ground.rotation.x=-Math.PI/2;ground.position.set(0,4.65,-22);ground.renderOrder=1
  const sky=show(new THREE.SphereGeometry(280,24,12),skyPaint);sky.name="sky";sky.renderOrder=2;yield "floor and sky"
  // Shared skinned folk: paired dance, no bespoke bodies or extra glow program.
  const folk=yield* createFolk(THREE,{count:2,seed:Math.floor(random()*1e6),kinds:[0,1],glow:false});scene.add(folk.group);folk.group.name="dancers"
  folk.uniforms.uSide.value.set(0,.5,-1);folk.uniforms.uColour.value.set(1.25,.68,.34);folk.uniforms.uRim.value.set(.9,.36,.17);folk.uniforms.uSky.value.set(.10,.08,.12)
  folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight
  for(let i=0;i<2;i++)folk.set(i,{at:[i?.7:-.7,5.8,-24],tall:3.8,kind:i,act:"dance",partner:1-i,pixels:110,show:1})
  // Thousands of small trumpets, stem and corolla in one low-poly instanced solid draw.
  const g=new THREE.InstancedBufferGeometry(), fp=[],fc=[],fi=[]
  for(let j=0;j<=3;j++)for(let a=0;a<=7;a++){const t=j/3,q=a/7*TAU,rr=.11+.68*t*t*t*(1+.13*Math.cos(4*q));fp.push(Math.cos(q)*rr,1.0+1.05*t,Math.sin(q)*rr);fc.push(1.04*t+.3,.38*t+.11,.16+.16*(1-t))}
  for(let j=0;j<3;j++)for(let a=0;a<7;a++){const i=j*8+a;fi.push(i,i+8,i+1,i+1,i+8,i+9)}
  // stems, 4-sided, solid; no alpha layers and no per-frame instance upload
  let k0=fp.length/3;for(let j=0;j<=1;j++)for(let a=0;a<=4;a++){const q=a/4*TAU;fp.push(.072*Math.cos(q),j*1.03,.072*Math.sin(q));fc.push(.20,.18,.07)}
  for(let a=0;a<4;a++){let i=k0+a;fi.push(i,i+5,i+1,i+1,i+5,i+6)}
  const N=2000,plots=new Float32Array(N*4);yield "field storage";for(let i=0;i<N;i++){const a=i*2.39996323,r=9+Math.sqrt((i+.4)/N)*129;plots.set([Math.cos(a)*r+(random()-.5)*2,-25+Math.sin(a)*r+(random()-.5)*2,.70+random()*1.90,a],i*4);if(i%64===63)yield "field"}
  plots.set([-4.4,-12,3.1,0,4.4,-12,3.1,0,-11,-20,3.7,0,11,-20,3.7,0]);
  g.setAttribute("position",new THREE.Float32BufferAttribute(fp,3));yield "field positions";g.setAttribute("color",new THREE.Float32BufferAttribute(fc,3));g.setIndex(fi);yield "field colors";g.setAttribute("aPlot",new THREE.InstancedBufferAttribute(plots,4));g.instanceCount=N;yield "instance buffer";const field=show(g,fieldPaint);field.name="horn field";yield "flowers"
  const dp=[],dc=[],D=380;for(let i=0;i<D;i++){dp.push(random()*TAU,4+random()*44,random()*19);dc.push(1.1,.65+random()*.25,.17)}
  const dustG=keep(new THREE.BufferGeometry());dustG.setAttribute("position",new THREE.Float32BufferAttribute(dp,3));dustG.setAttribute("color",new THREE.Float32BufferAttribute(dc,3));const dust=new THREE.Points(dustG,dustPaint);dust.frustumCulled=false;dust.renderOrder=3;scene.add(dust);yield "pollen"
  let clock=0,beat=0,since=-1,gone=-1,seenOwn=0,bl=0,was=0,inside=0,lastExit=[0,0,0],ready=false
  const aim=new THREE.Vector3(), here=new THREE.Vector3(), a=new THREE.Vector3(), q0=new THREE.Quaternion()
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.23,
    see(e,own,open,she){
      if(!ready)return
      if(since>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0
      seenOwn=own
      const k=gone<0?0:soft(.3,3.0,gone), exterior=gone>=0?k:0
      if(gone>=0&&own<1){
        const fly=.92*soft(0,3.2,gone)+.08*soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=6*fly,dz=Math.max(AWAY,110-e.position.z)*fly
        e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;lastExit=[dx,dy,dz]
        const w=ease(0,2.6,gone)*(1-ease(9.2,10.4,gone))
        q0.copy(e.quaternion);aim.set(0,2,-4);e.lookAt(aim);e.quaternion.slerp(q0,1-w);e.updateMatrixWorld()
        for(let j=0;j<6;j++)site.box[j]=WIDE[j]-lastExit[j%3]
      }else if(gone<0)for(let j=0;j<6;j++)site.box[j]=mix(SHUT[j],WIDE[j],bl)
      // The stage calls see(e,1,1) to undo its temporary lens. This must not undo the compensated box.
      const showIn=sat(open)*(1-exterior), hallK=gone>=0?1-exterior:ease(.05,.93,own)
      const flower=bl*hallK,out=bl*(1-hallK),A=hp.array
      for(let j=0;j<A.length;j++)A[j]=mix(mix(small[j],flared[j],out),mix(hall[j],bloom[j],flower),hallK)
      hp.needsUpdate=true;u.uOpen.value=showIn;u.uBloom.value=bl;u.uGone.value=k
      body.visible=hallK<.97;rim.visible=hallK<.92;rim.scale.setScalar(1+.18*out);rim.position.z=8.72+out;lamp.visible=hallK<.92;horn.visible=true
      floor.visible=showIn>.001;floor.scale.set(mix(12,6.5,bl),1,mix(36.5,6.5,bl));floor.position.z=mix(-29,-25,bl);ground.visible=showIn>.001&&bl>.001;sky.visible=showIn>.001
      folk.group.visible=showIn>.02;heart.visible=hallK>.03&&bl<.98;nearLamp.position.y=-9*soft(.18,.85,bl);nearLamp.visible=showIn>.02&&bl<.85;moon.scale.setScalar(Math.max(.001,soft(.08,.7,bl)));moon.position.set(0,10*(1-moon.scale.x),-75*(1-moon.scale.x));moon.visible=showIn>.02&&bl>.02;field.visible=showIn>.002&&bl>.02;dust.visible=showIn>.002&&bl>.002
      if(she){const P=u.uHerAt.value;P.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.05,mix(1.15,her.radius,own)));u.uHerLight.value.w=1/(P.w*her.reach)**2}
    }}
  return {scene,eye,place:site,
    step({dt,music:m={},her:h}){
      dt=Math.min(.05,Math.max(0,dt||0));clock+=dt;beat+=(sat(m.hitKick)+.35*sat(m.hitSwell)-beat)*(1-Math.exp(-dt*4))
      if(sat(m.release)>.04&&was<=.04&&since<0){since=0;gone=-1}was=sat(m.release);if(since>=0)since+=dt;if(gone>=0)gone+=dt
      bl=since<0?0:soft(.35,4.8,since);u.uT.value=clock;u.uBeat.value=beat
      const view=bl,drift=.35*Math.sin(clock*.12)*view
      for(let i=0;i<2;i++)folk.set(i,{at:[i?.7:-.7,5.8,-24],tall:mix(3.8,5.3,view),pixels:110})
      folk.step(clock)
      eye.position.set(drift,mix(10,14,view),mix(3,10,view));aim.set(0,mix(5.5,7,view),-24);eye.lookAt(aim);eye.updateMatrixWorld();her.step(h,eye,dt);ready=true
      site.see(eye,1,1)
    },resize(w,h){width=w;height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uPixel.value=h*.85},
    dispose(){folk.dispose();for(const x of new Set(kept))x.dispose()}
  }
}
