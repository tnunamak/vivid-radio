// An old gramophone holds a ballroom; the horn turns into the petals of a giant evening flower. All measures are metres.
import {createFolk} from "./night-folk.js"
import {createHer, HER} from "./night-her.js"
export const about = {name:"gramophone", says:"a wooden gramophone in the dark; its golden horn unfolds into a ballroom and a garden of flowers"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a,b,k) => a+(b-a)*k
const ease = (a,b,x) => {const k=sat((x-a)/(b-a)); return k*k*(3-2*k)}, soft = (a,b,x) => {const k=sat((x-a)/(b-a)); return k*k*k*(k*(6*k-15)+10)}
const TAU=2*Math.PI, GATE=[0,10,8], SHUT=[-33,-24,-25,17,23,20], WIDE=[-33,-24,-25,17,24,20], AWAY=100, PETALS=12
const V = `attribute vec3 color; varying vec3 vP,vC; void main(){vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz;vC=color;gl_Position=projectionMatrix*viewMatrix*p;}`
const FV = `attribute vec3 color;attribute vec4 aPlot;attribute float aLip;uniform float uT,uBeat,uBloom;varying vec3 vP,vC,vLocal;varying float vLip;void main(){
  float a=aPlot.w+.12*sin(uT*.42+aPlot.x*.19)+.08*uBeat;vec3 p=position*aPlot.z; p.y*=smoothstep(.02,.85,uBloom);if(aLip>.5){vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-vec3(aPlot.x,4.7,aPlot.y)));p=r*p.x+vec3(0.,p.y,0.);}
  p.x+=.18*p.y*sin(a); p.z+=.18*p.y*cos(a);
  p+=vec3(aPlot.x,4.7,aPlot.y);vP=p;vLocal=position;vLip=aLip;vC=color*(.62+.38*aPlot.z/2.9);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const F = HER + `varying vec3 vP,vC; uniform float uT,uBeat,uBloom,uOpen,uGone; 
void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec3 L=normalize(vec3(-9.,25.,-34.)-vP);
  float warm=.17+.65*max(dot(N,normalize(vec3(-15.,12.,14.)-vP)),0.);float rim=.07+.14*max(dot(N,L),0.);
  vec3 C=vC*(warm+rim)+vC*her(vP,N)*.38;
  gl_FragColor=vec4(C,1.);
}`
const FIELD_F=HER+`varying vec3 vP,vC,vLocal;varying float vLip;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));vec2 p=vLocal.xy;vec3 c;if(vLip>.5){float r=length((p-vec2(0.,1.78))/vec2(.84,.35));float cup=1.-smoothstep(.90,1.,r),stem=step(abs(p.x),.055)*step(p.y,1.45);if(max(cup,stem)<.04)discard;float lip=smoothstep(.77,.94,r)*cup;c=mix(vec3(.075,.054,.024),vec3(.75,.30,.105),cup)+vec3(.62,.29,.075)*lip;}else{float lit=.18+.72*max(dot(n,normalize(vec3(-12.,18.,-42.)-vP)),0.);float q=atan(vLocal.z,vLocal.x),y=vLocal.y-1.;float rib=.73+.27*cos(q*24.);vec3 inside=mix(vec3(.83,.25,.045),vec3(.24,.085,.07),smoothstep(.15,.9,y))*rib;vec3 outside=vec3(.095,.036,.13)*rib;float lip=smoothstep(.99,1.11,y);c=mix(gl_FrontFacing?outside:inside,vec3(.74,.35,.12),lip)*lit+vec3(.23,.075,.025)*(1.-smoothstep(0.,.27,y));if(y<0.)c=vec3(.055,.046,.035)*lit;}c+=vC*her(vP,n)*.16;gl_FragColor=vec4(c,1.);}`
const HORN_F=HER+`varying vec3 vP,vC;uniform float uBeat,uBloom;void main(){
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec3 d=vec3(-3.,17.,-18.)-vP;
  float fall=1./(1.+dot(d,d)*.0018), lit=.18+.47*max(dot(N,normalize(d)),0.)*fall;
  float edge=.10+.17*max(dot(N,normalize(vec3(-.6,.9,.5))),0.); 
  float glow=smoothstep(7.,18.,vP.y)*uBloom, veins=.83+.17*cos(vP.x*.68+vP.z*.22);vec3 C=vC*(lit+edge)*(mix(1.,veins,uBloom)) +vC*her(vP,N)*.35+vC*(.06+.10*uBloom+.035*uBeat)*fall+vec3(.42,.15,.055)*glow;gl_FragColor=vec4(C,1.);
}`
const SKY_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`uniform float uOpen,uBloom;varying vec3 vP;void main(){if(uOpen<.002)discard;vec3 d=normalize(vP);float h=smoothstep(-.04,.8,d.y),k=exp(-abs(d.y+.03)*6.);
 vec3 c=mix(vec3(.12,.035,.060),vec3(.045,.032,.082),h)+vec3(.38,.14,.16)*k*uBloom;vec3 eyeRay=normalize(vP-cameraPosition),toSun=vec3(0.,10.,-75.)-cameraPosition;float rad=13./length(toSun),q=length(cross(eyeRay,normalize(toSun)));float sun=(1.-smoothstep(rad*.965,rad*1.015,q))*step(0.,dot(eyeRay,normalize(toSun)))*smoothstep(.08,.7,uBloom);c=mix(c,vec3(1.85,.69,.37),sun);gl_FragColor=vec4(c*uOpen,uOpen);}`
const GROUND_F=HER+`uniform float uOpen,uBloom,uGone;varying vec3 vP,vC;void main(){
 if(uOpen<.002)discard;float k=smoothstep(0.,1.,uBloom);
 float shine=exp(-vP.x*vP.x*.045)*exp(-abs(vP.z+23.)*.027);
 vec3 c=mix(vec3(.072,.026,.025),vec3(.043,.029,.057),k)+vec3(.24,.105,.046)*shine;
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
  const solid=paint(V,F), brass=paint(V,HORN_F), fieldPaint=paint(FV,FIELD_F,{side:THREE.DoubleSide}), groundPaint=paint(V,GROUND_F,{...over,depthWrite:true}), skyPaint=paint(SKY_V,SKY_F,{...over,side:THREE.BackSide}), dustPaint=paint(DUST_V,DUST_F,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor})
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
  const ring=(b,c,x,y,z,r,t,rx=0,ry=0,rz=0)=>push(b,new THREE.TorusGeometry(r,t,6,96),c,x,y,z,1,1,1,rx,ry,rz)
  // Lower, small table; a tall, bevelled oak cabinet. The record spins in its own local axes.
  let b=builder();yield "geometry setup";cylinder(b,dark,0,-17,-7,8.7,8.7,1.05,96);yield "table top";cylinder(b,wood,0,-19.0,-7,2.4,1.6,3.2,96);cylinder(b,dark,0,-21,-7,5.4,6.2,1.2,96);yield "table foot"
  cube(b,dark,0,-7.7,-7,22,16.5,15);cube(b,wood,0,-7.5,-7,21.6,15.6,14.6);cube(b,C(.33,.12,.045),0,.8,-7,22,.7,15.1);cube(b,dark,0,-15.8,-7,22.2,.5,15.3);yield "cabinet sides"
  for(let j=0;j<12;j++){const y=-14.8+j*1.23;for(const z of [-14.38,.38])cube(b,j%2?wood:C(.32,.13,.055),0,y,z,21.3,.25,.12);yield "wood grain"}
  for(const x of [-10.8,10.8])for(const z of [-14.1,.1]){cube(b,C(.28,.11,.045),x,-7.5,z,.8,15.5,.8);yield "corner moulding"}
  cylinder(b,gold,12.0,-7,-4,.24,.24,2.5,12,0,0,Math.PI/2);cylinder(b,gold,13.1,-6.1,-4,.23,.23,1.9,12);cylinder(b,wood,13.1,-5.16,-2.9,.44,.44,2.5,12,Math.PI/2);yield "crank"
  cylinder(b,gold,-4,2.0,-15,1.2,1.4,3.0,24);ball(b,gold,-4,3.3,-15,1.3,1.3,1.6);yield "horn foot"
  cylinder(b,gold,5.0,1.65,-12,.6,.6,1.8,16);cylinder(b,gold,2.7,2.20,-8,.22,.22,5.8,12,Math.PI/3,0,-Math.PI/4)
  cylinder(b,gold,0,1.22,-5,6.0,6.0,.23,96);yield "platter"
  const body=show(finish(b),solid);body.name="gramophone cabinet";body.rotation.y=-35*Math.PI/180;body.position.set(-16,0,-8);body.position.sub(new THREE.Vector3(0,0,-7).applyAxisAngle(new THREE.Vector3(0,1,0),body.rotation.y));yield "cabinet"
  b=builder();cylinder(b,dark,0,0,0,5.85,5.85,.19,96);yield "record";for(let j=0;j<6;j++){ring(b,C(.27,.13,.075),0,.11,0,2.0+j*.68,.035,Math.PI/2);yield "groove"}cylinder(b,wine,0,.15,0,1.40,1.40,.08,32);cube(b,cream,.38,.21,.27,.49,.035,.18);cylinder(b,gold,0,.34,0,.22,.22,.38,12);const record=show(finish(b),solid,body);record.name="turning record";record.position.set(0,1.44,-5);yield "record centre"
  // The horn has thickness. Every sector has a long rib, a folded curve and its turned-over lip. The same panels open into a radial flower.
  b=builder();const A=8,S=16
  const pos=[],small=[],hall=[],bloom=[],co=[],ix=[]
  const outward=t=>t; const add=(t,a,side,mid)=>{
    const thick=side*.16, curl=.7*ease(.94,1,t), p0=[-14.69,3.3,-16.84], p1=[-18.0,5.2,-12], p2=[-7.8,7.4,-3.5], p3=GATE, omt=1-t
    const c=p0.map((v,i)=>omt*omt*omt*v+3*omt*omt*t*p1[i]+3*omt*t*t*p2[i]+t*t*t*p3[i]), d=p0.map((v,i)=>3*omt*omt*(p1[i]-v)+6*omt*t*(p2[i]-p1[i])+3*t*t*(p3[i]-p2[i]))
    const yaw=Math.atan2(d[0],d[2]),pitch=Math.atan2(d[1],Math.hypot(d[0],d[2])),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
    const mouth=(r,extra)=>[c[0]+r*(cy*Math.cos(a)-sy*sp*Math.sin(a))+extra*sy*cp,c[1]+r*cp*Math.sin(a)+extra*sp,c[2]+r*(-sy*Math.cos(a)-cy*sp*Math.sin(a))+extra*cy*cp]
    const rib=.26*Math.pow(Math.max(0,Math.cos(PETALS*a)),7)*ease(.08,.96,t), lip=.58*ease(.91,1,t)
    small.push(...mouth(.92+5.1*t*t*t+.18*t*t*Math.cos(PETALS*a)+thick+lip+rib,0))
    const hh=.55+11.5*ease(0,.58,t)+.45*Math.cos(a*PETALS)*t+thick
    hall.push(Math.cos(a)*hh,10+Math.sin(a)*hh,-39+47*t+curl)
    const angle=mix(mid,a,.78), tip=.76+.24*Math.cos((a-mid)*PETALS*.5), far=3+13*t*tip, front=Math.max(0,Math.sin(a)), arch=5.5+Math.sin(Math.PI*t*.78)*(11-8*front*front)+side*.18+.55*t*tip, z=-35+Math.sin(angle)*far
    const sign=Math.cos(mid)>=0?1:-1, clear=3.1+1.4*(1-t)
    bloom.push(sign*(Math.abs(Math.cos(angle))*7.0*t*tip+clear),arch,z)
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
  b=builder();push(b,new THREE.TorusGeometry(6.65,.20,6,96),gold);const rim=show(finish(b),solid);rim.name="curled rim";rim.rotation.set(-Math.atan2(2.6,Math.hypot(7.8,11.5)),Math.atan2(7.8,11.5),0,"YXZ");rim.position.set(...GATE);yield "lip";b=builder();ball(b,cream,-14.69,3.3,-16.84,.92,.92,.92);const lamp=show(finish(b),solid);yield "throat lamp"
  b=builder();cylinder(b,wine,0,10,-39.25,1.25,1.25,.35,20,Math.PI/2);cylinder(b,cream,0,10,-39,1.1,1.1,.3,20,Math.PI/2);const heart=show(finish(b),brass);heart.name="hall light";yield "hall light"
  b=builder();const stem=new THREE.CatmullRomCurve3([new THREE.Vector3(-2.7,5.6,-9),new THREE.Vector3(-2.9,8.6,-9),new THREE.Vector3(-2.4,10.4,-9),new THREE.Vector3(-2.6,11.6,-9)]);push(b,new THREE.TubeGeometry(stem,14,.12,7,false),dark);yield "curved stem";for(let j=0;j<9;j++){let a=j*TAU/9,outer=j<5,pp=[],ii=[],R=outer?.94:.62,H=outer?.47:.68;for(let y=0;y<=10;y++){let t=y/10,rad=.12+R*t-.24*ease(.65,1,t);for(let x=0;x<=12;x++){let w=(x/6-1)*R*.58*Math.sin(Math.PI*t*.93),h=H*t+.20*t*t+.30*w*w;pp.push(-2.6+rad*Math.cos(a)-w*Math.sin(a),11.57+h,-9+rad*Math.sin(a)+w*Math.cos(a));if(y&&x){let i=y*13+x;ii.push(i,i-1,i-14,i,i-14,i-13,i,i-14,i-1,i,i-13,i-14)}}}let g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pp,3));g.setIndex(ii);push(b,g,outer?C(.42,.055,.09):C(.79,.13,.12));yield "rose petal"}ball(b,cream,-2.6,11.89,-9,.28,.32,.28);const nearLamp=show(finish(b),solid);nearLamp.name="foreground flower lamp";yield "flower lamp"
  // Sun lives in the sky fragment, with an analytic round feathered edge; no faceted globe.
  // The inside floor and its distant golden focus are not drawn into the open sea.
  b=builder();cylinder(b,C(.24,.10,.07),0,0,0,1,1,.22,96);const floor=show(finish(b),groundPaint);floor.position.set(0,5.6,-29);floor.scale.set(12,1,25);floor.renderOrder=1
  const ground=show(new THREE.PlaneGeometry(320,320),groundPaint);ground.name="evening ground";ground.rotation.x=-Math.PI/2;ground.position.set(0,4.65,-22);ground.renderOrder=1
  const sky=show(new THREE.SphereGeometry(280,24,12),skyPaint);sky.name="sky";sky.renderOrder=2;yield "floor and sky"
  // Shared skinned folk: paired dance, no bespoke bodies or extra glow program.
  const folk=yield* createFolk(THREE,{count:2,seed:Math.floor(random()*1e6),kinds:[0,1],glow:false});scene.add(folk.group);folk.group.traverse(o=>{if(o.isMesh)o.renderOrder=4});folk.group.name="dancers"
  folk.uniforms.uSide.value.set(0,.5,-1);folk.uniforms.uColour.value.set(1.25,.68,.34);folk.uniforms.uRim.value.set(.9,.36,.17);folk.uniforms.uSky.value.set(.10,.08,.12)
  folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight
  for(let i=0;i<2;i++)folk.set(i,{at:[i?.7:-.7,5.8,-24],tall:3.8,kind:i,act:"dance",partner:1-i,pixels:110,show:1})
  // Far flowers are cheap silhouettes; only the four large near mouths get 96 sections and a curled lip.
  const N=2000,plots=new Float32Array(N*4);yield "field storage";for(let i=0;i<N;i++){const a=i*2.39996323,r=9+Math.sqrt((i+.4)/N)*129;plots.set([Math.cos(a)*r+(random()-.5)*2,-25+Math.sin(a)*r+(random()-.5)*2,.70+random()*1.90,a],i*4);if(i%64===63)yield "field"}
  plots.set([-4.4,-12,3.1,0,4.4,-12,3.1,0,-11,-20,3.7,0,11,-20,3.7,0])
  function* flowers(sides,rows,first,count,name){const g=new THREE.InstancedBufferGeometry(),fp=[],fc=[],fi=[],lip=[],stride=sides+1
    if(sides<96){for(const [x,y]of [[-.86,0],[.86,0],[-.86,2.16],[.86,2.16]]){fp.push(x,y,0);fc.push(.75,.3,.12);lip.push(1)}fi.push(0,1,2,2,1,3)}else{for(let j=0;j<=rows;j++){let t=j/rows;for(let a=0;a<=sides;a++){const q=a/sides*TAU,rr=.11+.66*t*t*t+.065*ease(.72,1,t);fp.push(Math.cos(q)*rr,1+1.05*t+.06*ease(.85,1,t),Math.sin(q)*rr);fc.push(1.04*t+.3,.38*t+.11,.16+.16*(1-t));lip.push(0)}yield "flower ring"}
    for(let j=0;j<rows;j++)for(let a=0;a<sides;a++){const i=j*stride+a;fi.push(i,i+stride,i+1,i+1,i+stride,i+stride+1)}
    let k0=fp.length/3;for(let j=0;j<=1;j++)for(let a=0;a<=4;a++){const q=a/4*TAU;fp.push(.072*Math.cos(q),j*1.03,.072*Math.sin(q));fc.push(.20,.18,.07);lip.push(0)}
    for(let a=0;a<4;a++){let i=k0+a;fi.push(i,i+5,i+1,i+1,i+5,i+6)}
    }g.setAttribute("position",new THREE.Float32BufferAttribute(fp,3));g.setAttribute("color",new THREE.Float32BufferAttribute(fc,3));g.setAttribute("aLip",new THREE.Float32BufferAttribute(lip,1));g.setIndex(fi);g.setAttribute("aPlot",new THREE.InstancedBufferAttribute(plots.slice(first*4,(first+count)*4),4));g.instanceCount=count;yield "flower buffer";let o=show(g,fieldPaint);o.name=name;return o
  }
  const field=yield* flowers(6,2,4,N-4,"horn field"),nearField=yield* flowers(96,4,0,4,"near horn flowers")
  const dp=[],dc=[],D=380;for(let i=0;i<D;i++){dp.push(random()*TAU,4+random()*44,random()*19);dc.push(1.1,.65+random()*.25,.17)}
  const dustG=keep(new THREE.BufferGeometry());dustG.setAttribute("position",new THREE.Float32BufferAttribute(dp,3));dustG.setAttribute("color",new THREE.Float32BufferAttribute(dc,3));const dust=new THREE.Points(dustG,dustPaint);dust.frustumCulled=false;dust.renderOrder=3;scene.add(dust);yield "pollen"
  let clock=0,beat=0,since=-1,gone=-1,seenOwn=0,bl=0,was=0,inside=0,lastExit=[0,0,0],ready=false
  const aim=new THREE.Vector3(), here=new THREE.Vector3(), a=new THREE.Vector3(), q0=new THREE.Quaternion(), before=new THREE.Matrix4(), mapBox=new THREE.Matrix4(), corners=Array.from({length:8},()=>new THREE.Vector3())
  const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.23,
    see(e,own,open,she){
      if(!ready)return
      if(since>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0
      seenOwn=own
      const k=gone<0?0:soft(.3,3.0,gone), close=soft(14.65,18,since), exterior=1-(1-k)*(1-close)
      if(gone>=0&&own<1){
        const fly=.92*soft(0,3.2,gone)+.08*soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=6*fly,dz=Math.max(AWAY,120-e.position.z)*fly
        e.updateMatrixWorld();before.copy(e.matrixWorld);e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;lastExit=[dx,dy,dz]
        const w=ease(0,2.6,gone)*(1-ease(9.2,10.4,gone))
        q0.copy(e.quaternion);aim.set(-9,-1,-5);e.lookAt(aim);e.quaternion.slerp(q0,1-w);e.updateMatrixWorld()
        mapBox.multiplyMatrices(before,e.matrixWorldInverse);for(let j=0;j<8;j++)corners[j].set(WIDE[j&1?3:0],WIDE[j&2?4:1],WIDE[j&4?5:2]).applyMatrix4(mapBox);for(let j=0;j<3;j++){site.box[j]=Math.min(...corners.map(p=>p.getComponent(j)))-5;site.box[j+3]=Math.max(...corners.map(p=>p.getComponent(j)))+5}
      }else if(gone<0&&own<1){
        e.updateMatrixWorld();before.copy(e.matrixWorld);q0.copy(e.quaternion);const distance=e.position.distanceTo(here.set(...GATE)),look=ease(14,42,distance)*(1-own);e.position.x-=8*look;e.position.y+=18*look;e.position.z+=Math.max(0,64-distance)*look;e.lookAt(aim.set(-10,-1,-5));e.quaternion.slerp(q0,1-look);e.updateMatrixWorld();mapBox.multiplyMatrices(before,e.matrixWorldInverse);for(let j=0;j<8;j++)corners[j].set(SHUT[j&1?3:0],SHUT[j&2?4:1],SHUT[j&4?5:2]).applyMatrix4(mapBox);for(let j=0;j<3;j++){site.box[j]=Math.min(...corners.map(p=>p.getComponent(j)))-5;site.box[j+3]=Math.max(...corners.map(p=>p.getComponent(j)))+5}
      }
      // The stage calls see(e,1,1) to undo its temporary lens. This must not undo the compensated box.
      const hallK=(1-exterior)*(gone>=0?1:ease(.05,.93,own)), showIn=sat(open)*(1-exterior)*ease(.72,.96,hallK)
      const flower=bl*hallK,A=hp.array
      for(let j=0;j<A.length;j++)A[j]=mix(small[j],mix(hall[j],bloom[j],j%3===0?soft(0,.022,flower):flower),hallK)
      hp.needsUpdate=true;u.uOpen.value=showIn;u.uBloom.value=bl;u.uGone.value=k
      body.visible=hallK<.97;rim.visible=hallK<.92;lamp.visible=hallK<.92;horn.visible=true
      floor.visible=showIn>.001;floor.scale.set(mix(12,6.5,bl),1,mix(25,6.5,bl));floor.position.z=mix(-29,-25,bl);ground.visible=showIn>.001&&bl>.001;sky.visible=showIn>.001
      folk.group.visible=showIn>.02;heart.visible=showIn>.002&&bl<.98;nearLamp.position.y=-9*soft(.18,.85,bl);nearLamp.visible=showIn>.02&&bl<.85;nearField.visible=field.visible=showIn>.002&&bl>.02;dust.visible=showIn>.002&&bl>.002
      if(she){const P=u.uHerAt.value;P.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.05,mix(1.15,her.radius,own)));u.uHerLight.value.w=1/(P.w*her.reach)**2}
    }}
  return {scene,eye,place:site,
    step({dt,music:m={},her:h}){
      dt=Math.min(.05,Math.max(0,dt||0));clock+=dt;beat+=(sat(m.hitKick)+.35*sat(m.hitSwell)-beat)*(1-Math.exp(-dt*4))
      if(sat(m.release)>.04&&was<=.04&&since<0){since=0;gone=-1}was=sat(m.release);if(since>=0)since+=dt;if(gone>=0)gone+=dt
      bl=since<0?0:soft(.35,4.8,since);u.uT.value=clock;u.uBeat.value=beat
      const view=bl,drift=.35*Math.sin(clock*.12)*view,close=soft(14.65,18,since)
      for(let i=0;i<2;i++)folk.set(i,{at:[i?.7:-.7,5.8,-24],tall:mix(3.8,5.3,view),pixels:110})
      record.rotation.y=clock*.43;folk.step(clock)
      eye.position.set(mix(drift,-9,close),mix(mix(10,14,view),9,close),mix(mix(3,10,view),112,close));aim.set(-9*close,mix(mix(5.5,7,view),-1,close),mix(-24,-5,close));if(gone<0&&close>.999){for(let i=0;i<6;i++)site.box[i]=WIDE[i]+(i<3?-5:5)}eye.lookAt(aim);eye.updateMatrixWorld();her.step(h,eye,dt);ready=true
      site.see(eye,1,1)
    },resize(w,h){width=w;height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uPixel.value=h*.85},
    dispose(){folk.dispose();for(const x of new Set(kept))x.dispose()}
  }
}
