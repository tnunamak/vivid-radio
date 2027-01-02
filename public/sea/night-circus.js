// A travelling circus asleep on its island. At the release its canopy lifts like a flower and the high wire continues into the evening.
import {createHer, HER} from "./night-her.js"
import {createLeave} from "./night-leave.js"
import {sharing} from "./night-join.js"
import {createFolk, WIDE as FOLK_WIDE} from "./night-folk.js"
import {HAND, FRAME, BONES, folkBones} from "./night-folk-pose.js"
export const about = {name: "circus", says: "a striped tent on an island opens to an evening of tightrope walkers, each with a light, walking between the stars"}
const sat = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)), mix = (a,b,k) => a+(b-a)*k, ease = (a,b,v) => {const k=sat((v-a)/(b-a)); return k*k*(3-2*k)}, soft = (a,b,v) => {const k=sat((v-a)/(b-a));return k*k*k*(k*(k*6-15)+10)}
const TAU=2*Math.PI, GATE=[0,5,0], CLOSED=[-26,-4,-50,26,34.5,2], WIDE=[-29,-4,-53,29,35,5], MID=[0,14,-24]
const SOLID_V=`
#ifndef USE_INSTANCING_COLOR
attribute vec3 instanceColor;
#endif
varying vec3 vP,vN,vC;
void main(){vec4 p=instanceMatrix*vec4(position,1.);
 vP=(modelMatrix*p).xyz; vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
 vC=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*p;}`
const LIT=HER+`
varying vec3 vP,vN,vC;
uniform float uGlow,uExterior;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 vec3 lamp=vec3(0.,9.,-35.)-vP;float d=dot(lamp,lamp),warm=1./(1.+d*.009);
 float shade=.11+.22*max(dot(n,normalize(vec3(-.5,.7,.27))),0.);
 vec3 c=vC*(shade+vec3(1.,.52,.20)*warm*(.26+.70*max(dot(n,normalize(lamp)),0.)));
 if(vP.y<.5){vec3 e=normalize(cameraPosition-vP);float silk=exp(-abs(vP.x)*.19)*exp(-abs(vP.z+28.)*.055)*pow(max(1.-abs(dot(n,e)),0.),2.);
 c+=vec3(.24,.11,.055)*silk*(.5+.5*uGlow);}
 c=mix(c,vC*(.32+.37*warm)+vec3(.10,.038,.020),uExterior*.85);
 c+=vC*her(vP,n)*.55+max(vC-vec3(.85),0.)*1.2;gl_FragColor=vec4(c,1.);
}`
const CLOTH_F=HER+`
varying vec3 vP,vN,vC;varying vec2 vFold;
uniform float uGlow,uBloom,uExterior,uT,uReturn,uWalkerTall;
uniform vec3 uWalker;
float stroke(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float h=clamp(dot(p-a,d)/max(.001,dot(d,d)),0.,1.);return 1.-smoothstep(w,w+.025,length(p-a-d*h));}
float shadow(vec2 p,float phase){
 float head=1.-smoothstep(.095,.125,length(p-vec2(0.,.88)));
 float body=1.-smoothstep(.13,.18,length((p-vec2(0.,.60))*vec2(1.,.65)));
 float walk=.13*sin(phase),legs=max(stroke(p,vec2(0.,.46),vec2(walk,.03),.043),stroke(p,vec2(0.,.46),vec2(-walk,.03),.043));
 float pole=stroke(p,vec2(-.62,.62),vec2(.62,.62+.04*sin(phase)),.018);
 return max(max(head,body),max(legs,pole));
}
void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 p=vP,local=p-vec3(0.,0.,-24.);
 float s=vFold.x,f=vFold.y,rib=exp(-min(s,1.-s)*28.),fold=.60+.40*sin(3.14159*s);
 vec3 d=vec3(0.,9.,-35.)-p;float d2=dot(d,d),trans=1./(1.+d2*.0034);
 float foot=smoothstep(.3,8.,p.y),height=exp(-max(0.,p.y-10.)*.075);
 float weave=.95+.05*sin(s*118.+f*55.)*(1.-smoothstep(1.4,3.14,fwidth(s*118.+f*55.)));
 vec3 warm=mix(vec3(1.,.20,.07),vec3(1.,.64,.31),smoothstep(.18,.60,vC.g));
 vec3 lamp=vC*(.23+.66*trans)*mix(.75,1.,foot)+warm*trans*.28;
 lamp*=mix(.72,1.,fold)*(1.-.22*rib)*weave;
 vec3 inside=(vC*vec3(.11,.068,.080)+warm*trans*.11)*height*(.68+.32*fold)*(1.-.22*rib);
 inside+=vC*.08*abs(dot(n,normalize(d)))*height;
 float k=11./max(11.,p.z+35.),phase=uT*2.1;
 vec2 sh=(vec2(p.x*k,9.+(p.y-9.)*k)-uWalker.xy)/max(.1,uWalkerTall);
 float thrown=shadow(sh,phase)*smoothstep(-24.,-20.,p.z);
 float theta=atan(local.x,local.z+1e-5),a=theta*3.-uT*.42,around=atan(sin(a),cos(a));
 float remembered=shadow(vec2(around*1.5,(p.y-10.)/7.),phase+theta);
 lamp*=1.-.43*mix(thrown,remembered,uReturn);lamp+=warm*rib*.065*trans;
 vec3 c=mix(inside,lamp,uExterior);
 if(p.y<.3)c=mix(vec3(.033,.016,.022),vec3(.20,.083,.047),trans*.55);
 c+=vC*her(p,n)*.38;gl_FragColor=vec4(c,1.);
}`
const CLOTH_V=`
attribute vec3 aBloom,aBloomNormal,aTint;attribute vec2 aFold;
uniform float uBloom,uT;varying vec3 vP,vN,vC;varying vec2 vFold;
void main(){vec3 p=mix(position,aBloom,uBloom);vFold=aFold;
 float breath=.018*sin(uT*1.256637)+.007*sin(uT*.698)+.005*sin(uT*.369)+.003*sin(uT*.203);
 float live=smoothstep(.3,6.,p.y)*(1.-.55*uBloom);
 p.xz=vec2(0.,-24.)+(p.xz-vec2(0.,-24.))*(1.+breath*live);
 p.x+=.25*sin(uT*.571+p.y*.16)*live;p.y+=.22*sin(aFold.x*6.283+aFold.y*4.+uT*.72)*sin(aFold.y*3.14159)*live;
 vP=(modelMatrix*vec4(p,1.)).xyz;vN=normalize(mat3(modelMatrix)*mix(normal,aBloomNormal,uBloom));vC=aTint;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const SKY_V=`varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`
varying vec3 vP; uniform float uRoom,uBloom,uMoonY,uMoonX;
void main(){if(uRoom<.001)discard;vec3 p=normalize(vP);
 float g=exp(-abs(p.y-.05)*5.);float glow=exp(-5.*length(p-normalize(vec3(.15,.38,-1.))));
 vec3 c=mix(vec3(.008,.010,.034),vec3(.092,.036,.065),g*uBloom);
 vec3 ray=normalize(vP-cameraPosition), m=normalize(vec3(uMoonX,uMoonY,-105.)-cameraPosition);
 vec3 right=normalize(cross(vec3(0.,1.,0.),m));vec2 q=vec2(dot(ray,right),dot(ray,normalize(cross(m,right))))/.125;
 float rad=length(q); float aura=exp(-rad*rad*.60)*uBloom;
 c+=vec3(.18,.074,.025)*aura+vec3(.17,.083,.04)*glow*uBloom;
 float sea=smoothstep(.20,.75,sin(q.x*7.+sin(q.y*5.))*cos(q.y*8.-q.x*2.)*.5+.5);
 float limb=sqrt(max(0.,1.-rad*rad));
 vec3 moon=vec3(.98,.68,.40)*(.55+.26*limb+.14*clamp((q.x+q.y)*.5,0.,1.)-.14*sea);
 c=mix(c,moon,(1.-smoothstep(.984,1.002,rad))*step(0.,dot(ray,m))*uBloom);gl_FragColor=vec4(c*uRoom,uRoom);}`
const BEAM_V=`varying vec2 vUV; varying vec3 vP; void main(){vP=position;vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const BEAM_F=`
varying vec2 vUV; varying vec3 vP; uniform float uRoom,uBloom;
void main(){if(uRoom<.001)discard;float f=sin(3.14159*vUV.x); f*=f;
 float h=smoothstep(0.,.2,vUV.y)*(1.-smoothstep(.2,1.,vUV.y));
 vec3 c=mix(vec3(.95,.48,.18),vec3(.61,.28,.22),uBloom)*f*h*uRoom*.12;
 if(length(c)<.001)discard; gl_FragColor=vec4(c,0.);}`
const POINT_V=`
attribute vec3 aTint;attribute float aSize; uniform float uPix,uShine,uNear; varying vec3 vC;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);
 // As she leaves the lens goes back between the lamps of the door: each grows out of nothing.
 vC=aTint*mix(1.,smoothstep(4.,26.,-p.z),uNear)*uShine;
 gl_PointSize=clamp(aSize*uPix/max(1.,-p.z),1.,27.);gl_Position=projectionMatrix*p;}`
const POINT_F=`
varying vec3 vC;uniform float uExterior;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>=1.)discard;
 float a=exp(-r*5.)*(1.-smoothstep(.55,1.,r)),core=exp(-r*19.),alpha=a*clamp(max(vC.r,max(vC.g,vC.b)),0.,1.)*.82;
 vec3 ring=mix(clamp(vC*.57,0.,1.),vec3(.99,.86,.61),core);gl_FragColor=mix(vec4(vC*a,0.),vec4(ring*alpha,alpha),uExterior);}`
export function* create({THREE,random,seed,width,height}) {
 let rng=(seed|0)||17; random??=()=>{rng=Math.imul(rng,1664525)+1013904223|0;return (rng>>>0)/4294967296}
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(64,width/Math.max(1,height),.15,450), her=createHer(THREE,{tall:2.1,reach:5})
 const root=new THREE.Group();scene.add(root);
 const u={...her.u,uBloom:{value:0},uT:{value:0},uGlow:{value:0},uRoom:{value:1},uPix:{value:height*.8},uShine:{value:1},uNear:{value:0},uExterior:{value:1},uReturn:{value:0},uMoonY:{value:42},uMoonX:{value:0},uWalker:{value:V()},uWalkerTall:{value:2.5}}, roomBloom={value:0}, owned=[], color=(r,g,b)=>new THREE.Color().setRGB(r,g,b)
 const mat=(vertexShader,fragmentShader,more={})=>{const m=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,toneMapped:false,...more});owned.push(m);return m}
 const opaque={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},solid=mat(SOLID_V,LIT,opaque), clothMat=mat(CLOTH_V,CLOTH_F,{...opaque,side:THREE.DoubleSide,forceSinglePass:true});yield "materials";const additive={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
 const skyMat=mat(SKY_V,SKY_F,{...additive,side:THREE.BackSide}), beamMat=mat(BEAM_V,BEAM_F,{...additive,side:THREE.DoubleSide}), pointMat=mat(POINT_V,POINT_F,additive);skyMat.uniforms={...u,uBloom:roomBloom};beamMat.uniforms={...u,uBloom:roomBloom}
 // The column of light in the ring, and the dust in it, go little by little as the evening opens.
 const column={value:1},coneMat=beamMat.clone(),dustMat=pointMat.clone();coneMat.uniforms={...u,uBloom:roomBloom,uRoom:column};dustMat.uniforms={...u,uShine:column};owned.push(coneMat,dustMat)
 const add=(g,m,order=0)=>{const o=new THREE.Mesh(g,m);o.renderOrder=order;o.frustumCulled=false;root.add(o);owned.push(g);return o}
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=V(),S=V(),UP=V(0,1,0),D=V(),A=V(),B=V(),I=new THREE.Quaternion()
 const colors={red:color(.68,.13,.095),cream:color(.95,.72,.45),wood:color(.31,.15,.10),gold:color(.85,.44,.12),lamp:color(1.18,.86,.36),grass:color(.30,.19,.18),earth:color(.30,.15,.14),sand:color(.20,.13,.14),bench:color(.15,.07,.075),skin:color(.89,.52,.27),coat:color(.26,.09,.1),trouser:color(.17,.16,.19),rope:color(.94,.57,.25),star:color(1.25,.94,.52)}
 const shape=(g,n)=>{const o=new THREE.InstancedMesh(g,solid,n);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);o.count=0;o.frustumCulled=false;root.add(o);owned.push(g);return o}
 const balls=shape(new THREE.SphereGeometry(1,12,8),440);yield "spheres";const sticks=shape(new THREE.CylinderGeometry(1,1,1,8,1),770);yield "rods";const taper=shape(new THREE.CylinderGeometry(0,.62,1,16,1),64);yield "tapers";const blocks=shape(new THREE.BoxGeometry(1,1,1),150);yield "boxes";const rounds=shape(new THREE.CylinderGeometry(1,1,1,96,1),24);yield "rings";
 const sizes=[balls,sticks,taper,blocks,rounds], roomWires=new THREE.InstancedMesh(sticks.geometry,solid,160),wireColor=new THREE.Color();roomWires.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(160*3).fill(1),3);roomWires.count=0;roomWires.visible=roomWires.frustumCulled=false;root.add(roomWires)
 const ins=(o,p,q,s,c)=>{const i=o.count++;M.compose(p,q,s);o.setMatrixAt(i,M);o.setColorAt(i,c)}
 const ball=(p,s,c)=>ins(balls,V(...p),I,V(...s),c)
 const block=(p,s,a,c)=>{Q.setFromAxisAngle(UP,a);ins(blocks,V(...p),Q,V(...s),c)}
 const round=(p,s,c)=>ins(rounds,V(...p),I,V(...s),c)
 const rod=(a,b,r,c,o=sticks)=>{A.set(...a);B.set(...b);D.subVectors(B,A);const l=D.length();if(l<.001)return;Q.setFromUnitVectors(UP,D.multiplyScalar(1/l));ins(o,P.addVectors(A,B).multiplyScalar(.5),Q,S.set(r,l,r),c)}
 const pts=[], point=(x,y,z,size,r=1.2,g=.65,b=.25)=>pts.push([x,y,z,size,r,g,b])
 // The island is thick, grass above and dark rounded earth below. A real sand floor shows between the curtains.
 round([0,-1.5,-24],[24.8,2.5,24.8],colors.earth);round([0,-.15,-24],[24.9,.35,24.9],colors.grass);round([0,.09,-24],[15,.18,15],colors.sand);const pathP=[],pathC=[],pathN=[];for(let i=0;i<24;i++){const z=-11.4+i*.44,zz=z+.44,w=k=>3.45+.24*Math.sin(k*1.9)+.17*Math.sin(k*3.7);for(const [x,d] of [[-w(i),z],[-w(i+1),zz],[w(i),z],[w(i),z],[-w(i+1),zz],[w(i+1),zz]]){pathP.push(x,.105,d);pathC.push(.32,.21,.12);pathN.push(0,1,0)}};yield "island"
 for(let i=0;i<30;i++){const a=TAU*i/30, r=24.7; ball([r*Math.sin(a),-.35,r*Math.cos(a)-24],[.9,.6,.9],colors.grass);if(i%10===9)yield "grass"}
 const pole=(x,z,h)=>{rod([x,.1,z],[x,h,z],.135,colors.wood);ball([x,h,z],[.26,.26,.26],colors.lamp)}
 for(let i=0;i<32;i++) {const a=TAU*i/32,x=23.5*Math.sin(a),z=-24+23.5*Math.cos(a);if(Math.abs(x)>4.3||z<-10)pole(x,z,11);if(i%8===7)yield "stakes"}
 // The ribs carry the silk, with the lamp hung from one thin line behind the rope.
 rod([0,9,-35],[0,28,-35],.035,colors.wood);ball([0,9,-35],[.26,.36,.26],colors.lamp);yield "lamp";
 for(let ring=0;ring<2;ring++){const r=15+ring*3.2;for(let i=0;i<22;i++){const a=.36+(TAU-.72)*i/21;block([r*Math.sin(a),.35+ring*.8,-24+r*Math.cos(a)],[r*.19,.55,1.35],a,colors.bench)}yield "benches"}
 let base=sizes.map(o=>o.count)
 // A stitched canopy with actual curved striped walls. Each part has a second position raised and turned outward.
 const cp=pathP.slice(), bp=pathP.slice(), tint=pathC.slice(), folds=Array(pathP.length/3*2).fill(0), indices=Array.from({length:pathP.length/3},(_,i)=>i)
 const grid=(a,b,rows,cols,fn,shade)=>{const n=cp.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const f=i/rows,s=j/cols,t=mix(a,b,s),[p,q]=fn(t,f,s);cp.push(...p);bp.push(...q);folds.push(s,f);const k=.91+.09*Math.cos(s*TAU);tint.push(shade.r*k,shade.g*k,shade.b*k)}
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=n+i*(cols+1)+j;indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}}
 const stripe=i=>i%2?colors.cream:colors.red
 // At the opening seam a hem curls in and out along its length. The final reach
 // also clears the narrower portrait lens even for a sector curving far behind it.
 const spread=(sign,x,y,z,f,reach=mix(36,85,f))=>{const wave=(1-ease(.04,.36,Math.abs(x)))*(7*Math.sin(Math.PI*f)+3.8*Math.sin(TAU*f)),edge=.37*(Math.max(0,-z)+Math.max(0,y)*.30+8)+4;return [sign*Math.max(edge,Math.abs(x)*reach+26)+wave,y,z]}
 for(let i=0;i<32;i++){const a=TAU*i/32,b=TAU*(i+1)/32;grid(a,b,12,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24-2.25*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),ridge=8*x,hh=29+3.1*Math.abs(x);
 const p=[mix(r*x,ridge,f),mix(10.8,hh,f)-4.7*Math.sin(Math.PI*f)*(.45+.55*Math.sin(Math.PI*s))-.62*Math.sin(Math.PI*s)*(1-f)**4,-24+r*z*(1-f)];
 const q=spread(Math.sign(Math.sin((a+b)/2)),x,mix(8,3,f)+5*Math.sin(Math.PI*f)+1.2*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),-24+mix(36,72,f)*z,f);return [p,q]},stripe(i));yield "roof"}
 // Wall gap is eight metres wide, and remains unobstructed. No protruding arch.
 const gap=Math.asin(4.4/24)
 for(let i=0;i<32;i++){const a=mix(gap,TAU-gap,i/32),b=mix(gap,TAU-gap,(i+1)/32);grid(a,b,9,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24-1.8*Math.sin(Math.PI*s)*(.25+.75*Math.sin(Math.PI*f));
 return [[r*x,(10.8-.62*Math.sin(Math.PI*s))*f,-24+r*z],spread(Math.sign(Math.sin((a+b)/2)),x,mix(1,8,f)+2*Math.sin(Math.PI*f),-24+mix(54,36,f)*z,1-f,mix(54,36,f))]},stripe(i));yield "walls"}
 // Heavy gathered curtains on both actual sides of the gap, striped ivory fringe.
 for(const sign of [-1,1]){grid(0,1,12,8,(t,f,s)=>{const x=sign*(4.4-1.2*f-.54*Math.sin(s*TAU*3)*Math.sin(f*Math.PI)+1.1*s),y=10.4*f,z=-.62-.7*s+.13*Math.cos(s*TAU*4),swing=5.3*Math.sin(Math.PI*f)+2.7*Math.sin(TAU*f);return[[x,y,z],[x+sign*(mix(30,40,f)+swing),y*.40+3+1.2*Math.sin(TAU*f),z-20+2.2*Math.sin(Math.PI*f)]]},colors.red);yield "curtains"
 rod([sign*4.6,0,-.4],[sign*4.6,10.5,-.4],.14,colors.gold);point(sign*4.6,6.5,-.7,.35); }
 const clothG=new THREE.BufferGeometry();clothG.setAttribute("position",new THREE.Float32BufferAttribute(cp,3));clothG.setAttribute("aBloom",new THREE.Float32BufferAttribute(bp,3));clothG.setAttribute("aTint",new THREE.Float32BufferAttribute(tint,3));clothG.setAttribute("aFold",new THREE.Float32BufferAttribute(folds,2));clothG.setIndex(indices);yield "cloth arrays";// Compute both normals in bounded slices. The second set makes the opened silk catch light on its real curvature.
 const normals=function*(p){const n=new Float32Array(p.length);for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const j of [a,b,c]){n[j]+=x;n[j+1]+=y;n[j+2]+=z}if(i%768===765)yield "cloth normals"}for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;if(i%1536===1533)yield "cloth normals"}return n}
 clothG.setAttribute("normal",new THREE.BufferAttribute(yield* normals(cp),3));clothG.setAttribute("aBloomNormal",new THREE.BufferAttribute(yield* normals(bp),3));yield "cloth normals";const cloth=add(clothG,clothMat);cloth.name="silk lantern"
 // Little glints follow the hem, not a necklace of bulbs in the dark room.
 for(let i=0;i<48;i++){const a=TAU*i/48,x=23.9*Math.sin(a),z=-24+23.9*Math.cos(a);point(x,10.3,z,.48,.98,.58,.18);if(i%12===11)yield "hem";}
 base=sizes.map(o=>o.count)
 const sky=add(new THREE.SphereGeometry(300,16,12),skyMat,20);sky.visible=false;yield "evening"
 const iv=[],iuv=[],ii=[]; // broad tapering translucent curtains of light, not a flat triangle
 const beam=(a,b,wa,wb,axis=V(0,0,1))=>{const A=V(...a),B=V(...b),side=V().crossVectors(B.clone().sub(A),axis).normalize(),at=iv.length/3;
 for(let i=0;i<=8;i++){const k=i/8,p=A.clone().lerp(B,k),w=mix(wa,wb,k);for(let j=0;j<2;j++){const v=p.clone().addScaledVector(side,(j?1:-1)*w);iv.push(v.x,v.y,v.z);iuv.push(j,k)}if(i<8){const n=at+2*i;ii.push(n,n+1,n+2,n+1,n+3,n+2)}}}
 beam([0,9,-35],[0,.3,-27],.18,3.7);beam([-.1,9,-35],[.2,.3,-27],.12,2.4,V(1,0,0))
 const beamGeo=()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(iv,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(iuv,2));g.setIndex(ii);iv.length=iuv.length=ii.length=0;return g};const cone=add(beamGeo(),coneMat,22);cone.visible=false;yield "beam"
 // Seven rising paths beyond the near rope, seen in four depths. Far ones are lamps on a thread.
 const farPts=[];for(let i=0;i<48;i++){const x=(random()-.5)*180,y=24+random()*110,z=-68-random()*180;farPts.push([x,y,z,.13+random()*.25,.45,.32,.31]);if(i%16===15)yield "stars"}
 const routes=[{a:[-19,14,-24],b:[19,14,-24],hero:true},
   {a:[-17,17,-43],b:[17,22,-45]},{a:[-22,26,-57],b:[23,23,-61]},
   {a:[-30,39,-85],b:[32,44,-91]},{a:[-40,46,-115],b:[43,58,-120]},
   {a:[-52,69,-148],b:[56,64,-155]},{a:[-70,88,-192],b:[74,101,-205]},
   {a:[-88,113,-240],b:[95,131,-258]}]
 const travellers=[{route:0,t:0,body:0,start:9.65,tall:2.6,at:[0,14,-24],lamp:[0,0,0]}];
 for(let r=1;r<routes.length;r++){for(let i=0;i<6;i++)travellers.push({route:r,t:.14+i*.127,body:r<=5?travellers.length:-1,start:9.25+.14*((i+r*2)%9),tall:mix(2.45,3.3,r/7),at:[0,0,0],lamp:[0,0,0]});yield "the procession"}
 const firstFarLamp=farPts.length;for(const w of travellers)farPts.push([0,0,0,.65,0,0,0]);
 const pointGeo=(list,m=pointMat)=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(0,3)),3));g.setAttribute("aSize",new THREE.Float32BufferAttribute(list.map(p=>p[3]),1));g.setAttribute("aTint",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(4,7)),3));const p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=30;root.add(p);owned.push(g);return p}
 const outsideShine={value:1},lampMat=pointMat.clone(),centerMat=pointMat.clone();lampMat.uniforms={...u,uShine:outsideShine};centerMat.uniforms={...u,uShine:column};owned.push(lampMat,centerMat);const lamps=pointGeo(pts,lampMat),stars=pointGeo(farPts);stars.name="walkers and night";const centerLamp=pointGeo([[0,9,-35,2.1,1.4,.77,.27]],centerMat);stars.visible=false;yield "lamps and stars"
 const dustPts=[];for(let i=0;i<72;i++){const y=.6+random()*8,r=2.2*(1-y/10),a=random()*TAU;dustPts.push([Math.sin(a)*r,y,mix(-27,-35,y/9)+Math.cos(a)*r,.1+random()*.16,.39,.21,.095])}const dust=pointGeo(dustPts,dustMat);dust.visible=false;yield "dust"
 const folk=yield* createFolk(THREE,{count:31,seed,kinds:[0],glow:false,order:21}); // after the sky (20): while they fade in, the evening has to stand behind them
 root.add(folk.group);folk.high.value=height/2;folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;
 folk.parts[0].mesh.material.fragmentShader=folk.parts[0].mesh.material.fragmentShader.replace("if (vC.r < 0.) { gl_FragColor = vec4(0., 0., 0., vMore.x * vMore.x * .8 * there); return; }","if(vC.r<0.)discard;");
 folk.uniforms.uColour.value.set(.16,.11,.08);folk.uniforms.uSky.value.set(.045,.05,.08);folk.uniforms.uRim.value.set(.95,.52,.25);
 // The tent and its island never cease to be solid; only the evening beyond them is a room.
  const leave=createLeave(THREE,scene,{outside:[...sizes,cloth,lamps],solid:[],like:beamMat});leave.veil.material.forceSinglePass=true;yield* sharing([beamMat,coneMat,leave.veil.material]);leave.ready();yield "the way out"
  let T=0,clock=-1,gone=-1,seenOwn=0,bloom=0,room=1,heroX=-6,releaseX=-6
 const roomOf=g=>1-ease(1.4,3,g),lightOf=g=>1-.72*ease(.9,2.3,g)
 const localCounts=base.slice(),fullCounts=base.slice(),outerCounts=base.slice(),ext=new Float64Array(6)
 const grip={bones:new Float32Array(BONES*12),lamp:new Float32Array(3)},gripPose=new Float32Array(folk.people[0].pose.length),gripRoot={x:0,y:0,z:0,turn:0,tall:1,lamp:0,props:null,away:null,whirl:0,time:0}
 const compact=()=>mix(1,.80,ease(.6,3,gone)),bound=()=>{const k=compact();for(let i=0;i<6;i++)ext[i]=MID[i%3]+(WIDE[i]-MID[i%3])*k;return ext},resizeForm=()=>{const k=compact();root.scale.setScalar(k);root.position.set(...MID).multiplyScalar(1-k);root.updateMatrixWorld(true)}
 const original=V(),oldQ=new THREE.Quaternion(),inverse=new THREE.Quaternion(),corner=V(),target=V(),sheDelta=V()
 const site={gate:GATE,box:CLOSED.slice(),stay:false,glow:.2,see(e,own,open,she){
   // A restored eye is not a new departure; its compensated crop must survive.
   if(clock>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;if(own<1||gone<0)seenOwn=own;
   if(own<1&&gone>=0){const fly=soft(0,5.6,gone)*(1-ease(9,12,gone)),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),face=ease(0,3.8,gone)*(1-ease(9,12,gone));
     bound();original.copy(e.position);oldQ.copy(e.quaternion);e.position.x-=e.position.x*hold;e.position.y+=(14-e.position.y)*fly;e.position.z+=100*fly;
     const want=ext[5]+((ext[3]+1)*e.projectionMatrix.elements[0])*1.28;e.position.z=Math.max(e.position.z,mix(original.z,want,ease(.25,3.1,gone)*(1-ease(9,12,gone))));
     e.lookAt(...MID);e.quaternion.slerp(oldQ,1-face);e.updateMatrixWorld();
     inverse.copy(e.quaternion).invert();for(let i=0;i<6;i++)site.box[i]=i<3?Infinity:-Infinity;
     for(let i=0;i<8;i++){corner.set(ext[i&1?3:0],ext[i&2?4:1],ext[i&4?5:2]).sub(e.position).applyQuaternion(inverse).applyQuaternion(oldQ).add(original);for(let j=0;j<3;j++){const v=corner.getComponent(j);site.box[j]=Math.min(site.box[j],v);site.box[j+3]=Math.max(site.box[j+3],v)}}for(let j=0;j<3;j++){site.box[j]-=2.5;site.box[j+3]+=2.5}
     if(she)she.add(sheDelta.copy(e.position).sub(original))
   }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(CLOSED[i],WIDE[i],bloom)}
   room=gone<0?open:roomOf(gone)>.003?1:0;showRoom(own);if(she){const v=u.uHerAt.value;v.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));u.uHerLight.value.w=1/(Math.max(.01,v.w)*her.reach)**2}
 }}
 const showRoom=(own=1)=>{const left=gone>=0&&own<1,roomLeft=roomOf(gone),lightLeft=lightOf(gone),veiled=left&&room>.002&&(roomLeft<.998||lightLeft<.998),far=room>.003&&(gone>=0||roomBloom.value>.01);
   u.uRoom.value=room;u.uExterior.value=left?soft(.6,2.4,gone):1-ease(.08,.82,own);u.uReturn.value=soft(.6,2.4,gone);sky.visible=room>.001;
   column.value=room*(1-ease(.25,.92,roomBloom.value));cone.visible=dust.visible=centerLamp.visible=column.value>.003;outsideShine.value=left?soft(2.1,3,gone):u.uExterior.value;lamps.visible=outsideShine.value>.003;stars.visible=far;folk.group.visible=room>.003;roomWires.visible=veiled&&roomWires.count>0;
   const counts=veiled||left&&room<=.002?outerCounts:far?fullCounts:localCounts;for(let i=0;i<sizes.length;i++){sizes[i].count=counts[i];sizes[i].visible=counts[i]>0}
   if(veiled)leave.on(roomLeft,lightLeft);else leave.off()
 }
 const resize=(w,h)=>{height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uPix.value=h*.8;folk.high.value=h/2}
 resize(width,height);eye.position.set(0,5,-5);eye.lookAt(0,12,-27);eye.updateMatrixWorld();
 const at=(route,t,out)=>{const r=routes[route],wave=Math.sin(T*.57-t*TAU+route*.42)*Math.sin(Math.PI*t)*(.12+.42*roomBloom.value);out[0]=mix(r.a[0],r.b[0],t);out[1]=mix(r.a[1],r.b[1],t)-.6*Math.sin(Math.PI*t)+wave;out[2]=mix(r.a[2],r.b[2],t);return out}
 // Integral of the eased halt: walking stops one by one without the feet changing place.
 const integral=(t,a)=>{const x=(t-a)/.7;if(x<=0)return 0;if(x>=1)return t-a-.35;return .7*(x*x*x-.5*x*x*x*x)},walking=(t,start)=>Math.max(0,t-integral(t,start)+integral(t,start+3.8));
 const lineA=[0,0,0],lineB=[0,0,0],line=(route)=>{at(route,0,lineA);for(let j=1;j<=12;j++){at(route,j/12,lineB);rod(lineA,lineB,route===0?.055:.043,colors.rope);for(let k=0;k<3;k++)lineA[k]=lineB[k]}}
 const poseArgs=travellers.slice(0,31).map((w,i)=>({at:w.at,turn:i===0?Math.PI/2:Math.atan2(routes[w.route].b[0]-routes[w.route].a[0],routes[w.route].b[2]-routes[w.route].a[2]),tall:w.tall,act:"walk",pace:.55,pixels:i===0?130:32,show:0,lamp:i===0?0:1,coat:i===0?[.065,.032,.043]:[.045,.028,.042],skin:[.14,.072,.052]}));
 const handL=V(),handR=V(),middle=V(),direction=V(),poleA=[0,0,0],poleB=[0,0,0],polePoint=V()
 const poleAt=(j,out)=>{polePoint.copy(middle).addScaledVector(direction,j);polePoint.y-=.12*(j/2.5)**4;out[0]=polePoint.x;out[1]=polePoint.y;out[2]=polePoint.z}
 const hand=(i,side,out)=>{const n=(i*FOLK_WIDE+3*(HAND+side))*4,d=folk.data,x=(side?1:-1)*FRAME[0].shx,y=FRAME[0].sh-FRAME[0].ua-FRAME[0].fa;
   return out.set(d[n]*x+d[n+1]*y+d[n+3],d[n+4]*x+d[n+5]*y+d[n+7],d[n+8]*x+d[n+9]*y+d[n+11])}
 function step({dt,music:m={},her:h}){dt=Math.max(0,Math.min(.05,dt||0));T+=dt;u.uT.value=T;if(clock<0&&(m.release>.15||m.after>.5)){releaseX=heroX;clock=0}if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;u.uNear.value=ease(0,.45,gone);resizeForm();
   const opened=soft(0,3.2,clock),close=soft(.6,2.4,gone);bloom=opened*(1-close);u.uBloom.value=bloom;roomBloom.value=gone>=0?1:opened;u.uGlow.value+=(.24+.42*opened-u.uGlow.value)*Math.min(1,dt*2);
   const pre=ease(12,38,T),t=walking(Math.max(0,clock),travellers[0].start);heroX=clock<0?mix(-6,-1.5,pre):releaseX+Math.min(7.3,.70*t);
   u.uMoonY.value=mix(42,58,soft(1.2,14,clock));u.uMoonX.value=mix(0,8,soft(2,14,clock));
   if(gone<0){eye.position.set(heroX*.075,5+1.4*pre+1.6*opened,-5-1.8*pre+4.5*opened);target.set(heroX*.23,11.5+4.2*pre+5.5*opened,-29-8*opened);eye.lookAt(target);eye.updateMatrixWorld();room=1}else room=roomOf(gone)>.003?1:0;
   for(let i=0;i<sizes.length;i++)sizes[i].count=base[i];
   line(0);for(let i=0;i<sizes.length;i++)outerCounts[i]=sizes[i].count;
   const farOn=(gone>=0||opened>.01)&&room>.003;
   if(farOn)for(let r=1;r<routes.length;r++)line(r);
   for(let i=0;i<travellers.length;i++){const w=travellers[i],age=walking(Math.max(0,clock),w.start),f=i===0?sat((heroX+19)/38):sat(w.t+age*.011);
     at(w.route,f,w.at);const still=clock>w.start+.7&&clock<w.start+3.8,show=i===0?room:room*soft(.25+(.28*w.route),2.1+(.28*w.route),clock);
     if(w.body>=0){const cfg=poseArgs[w.body];cfg.act=still?"stand":"walk";cfg.show=show;cfg.tall=i===0?mix(2.65,4.75,opened):w.tall;cfg.pace=still?0:.58;folk.set(w.body,cfg)}
   }
   folk.step(T);const hero=folk.people[0].now;u.uWalker.value.set(hero.x,hero.y,hero.z);u.uWalkerTall.value=hero.tall;
   if(room>.003){const f=folk.people[0],a=f.now,tilt=.045*Math.sin(f.phase*TAU);gripPose.set(f.pose);gripPose[7]=Math.PI/2;for(let i=0;i<2;i++){const sign=i?1:-1,k=12+i*3;gripPose[k]=.12;gripPose[k+1]=.69+sign*.13*tilt;gripPose[k+2]=-sign*.13;gripPose[18+i*3]=0;gripPose[19+i*3]=-1;gripPose[20+i*3]=-sign}
     gripRoot.x=a.x;gripRoot.y=a.y;gripRoot.z=a.z;gripRoot.turn=f.turn;gripRoot.tall=a.tall;gripRoot.props=f.props;gripRoot.away=f.away;gripRoot.whirl=f.whirl;gripRoot.time=T;folkBones(gripPose,0,gripRoot,grip);folk.data.set(grip.bones,0);
     hand(0,0,handL);hand(0,1,handR);middle.copy(handL).add(handR).multiplyScalar(.5);direction.copy(handR).sub(handL).normalize();
     poleAt(-2.5,poleA);for(let j=-2;j<=2.51;j+=.5){poleAt(j,poleB);rod(poleA,poleB,.04,colors.gold);for(let k=0;k<3;k++)poleA[k]=poleB[k]}
   }
   const p=stars.geometry.attributes.position,c=stars.geometry.attributes.aTint,z=stars.geometry.attributes.aSize;
   for(let i=0;i<travellers.length;i++){const w=travellers[i],show=i===0?opened:room*soft(.25+.28*w.route,2.1+.28*w.route,clock);let x=w.at[0],y=w.at[1]+w.tall*.66,depth=w.at[2];
     if(w.body>=0&&folk.people[w.body].now.show>.004){const n=(w.body*FOLK_WIDE+BONES*3+6)*4;x=folk.data[n];y=folk.data[n+1];depth=folk.data[n+2]}if(i===0){x=hero.x;y=hero.y+hero.tall*.7;depth=hero.z}
     p.setXYZ(firstFarLamp+i,x,y,depth);z.setX(firstFarLamp+i,Math.min(1.2,5*Math.abs(depth-eye.position.z)/(height*.8)));c.setXYZ(firstFarLamp+i,1.32*show,.73*show,.22*show)}
   p.needsUpdate=c.needsUpdate=z.needsUpdate=true;
   for(let i=0;i<sizes.length;i++){fullCounts[i]=sizes[i].count;localCounts[i]=farOn?base[i]:fullCounts[i]}
   roomWires.count=0;if(room>.003){for(let i=outerCounts[1];i<fullCounts[1];i++){sticks.getMatrixAt(i,M);sticks.getColorAt(i,wireColor);roomWires.setMatrixAt(roomWires.count,M);roomWires.setColorAt(roomWires.count++,wireColor)}roomWires.instanceMatrix.needsUpdate=roomWires.instanceColor.needsUpdate=true}
   for(const o of sizes){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;o.visible=o.count>0}
   her.step(h,eye,dt);showRoom();if(gone<0)for(let i=0;i<6;i++)site.box[i]=mix(CLOSED[i],WIDE[i],bloom);
 }
 yield "ready";return {scene,eye,place:site,step,resize,dispose(){leave.dispose();roomWires.dispose();folk.dispose();for(const o of owned)o.dispose()}}
}
