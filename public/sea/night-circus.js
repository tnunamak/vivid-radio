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
 vec3 lamp=vec3(0.,11.,-19.)-vP;float d=dot(lamp,lamp),warm=1./(1.+d*.009);
 float shade=.075+.13*max(dot(n,normalize(vec3(-.5,.7,.27))),0.);
 vec3 c=vC*(shade+vec3(1.,.52,.20)*warm*(.26+.70*max(dot(n,normalize(lamp)),0.)));
 if(vP.y<.5){c+=vC*vec3(1.,.65,.28)*warm*.85;vec3 e=normalize(cameraPosition-vP);float silk=exp(-abs(vP.x)*.19)*exp(-abs(vP.z+28.)*.055)*pow(max(1.-abs(dot(n,e)),0.),2.);
 c+=vec3(.36,.17,.065)*silk*(.5+.5*uGlow);}
 c=mix(c,vC*(.21+.55*warm)+vec3(.15,.062,.045),uExterior*.78);
 c+=vC*her(vP,n)*.55+max(vC-vec3(.85),0.)*1.2;gl_FragColor=vec4(c,1.);
}`
const CLOTH_F=HER+`
varying vec3 vP,vN,vC;varying vec2 vFold;
uniform float uGlow,uBloom,uExterior,uT,uReturn,uWalkerTall;
uniform vec3 uWalker;
float stroke(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float h=clamp(dot(p-a,d)/max(.001,dot(d,d)),0.,1.);return 1.-smoothstep(w,w+.025,length(p-a-d*h));}
float shadow(vec2 p,float phase){
 float head=1.-smoothstep(.086,.136,length(p-vec2(0.,.88)));
 float body=1.-smoothstep(.11,.18,length((p-vec2(0.,.60))*vec2(1.,.64)));
 float walk=.16*sin(phase),legs=max(stroke(p,vec2(-.05,.43),vec2(walk-.045,.02),.052),stroke(p,vec2(.05,.43),vec2(-walk+.045,.02),.052));
 float arms=max(stroke(p,vec2(-.09,.72),vec2(-.35,.59),.045),stroke(p,vec2(.09,.72),vec2(.35,.59),.045));
 float pole=stroke(p,vec2(-1.45,.54),vec2(1.45,.60+.045*sin(phase)),.035);
 return max(max(head,body),max(max(legs,arms),pole));
}
void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 p=vP,local=p-vec3(0.,0.,-24.);
 float s=vFold.x,f=vFold.y,rib=exp(-min(s,1.-s)*25.),fold=.58+.42*sin(3.14159265*s);
 vec3 d=vec3(0.,12.,-19.)-p;float d2=dot(d,d),trans=1./(1.+d2*.0028);
 float face=.54+.46*abs(dot(n,normalize(d))),foot=smoothstep(.1,9.,p.y),crown=exp(-max(0.,p.y-13.)*.075);
 float weave=.95+.05*sin(s*118.+f*55.)*(1.-smoothstep(1.4,3.14,fwidth(s*118.+f*55.)));
 float dye=smoothstep(.20,.55,vC.g);
 vec3 shade=mix(vec3(.34,.12,.17),vec3(.43,.22,.20),dye),warm=mix(vec3(.98,.39,.16),vec3(1.,.77,.40),dye);
 float luminous=trans*face*crown*mix(.58,1.,foot)*(.91+.09*uGlow);
 vec3 lamp=mix(shade,warm,luminous)*mix(.68,1.,fold)*(1.-.25*rib)*weave;
 lamp+=vec3(.20,.09,.026)*trans*foot*crown;
 vec3 inside=(vC*vec3(.11,.068,.080)+warm*trans*.13)*crown*(.68+.32*fold)*(1.-.22*rib);
 inside+=vC*.065*abs(dot(n,normalize(d)))*crown;
 float theta=atan(local.x,local.z+1e-5),phase=uT*2.1,centre=.55*sin(uT*.13);
 float one=atan(sin(theta-centre),cos(theta-centre));
 float thrown=shadow(vec2(one*2.65,(p.y-12.)/8.3),phase);
 float returned=thrown;
 if(uReturn>.01){float around=atan(sin(theta*5.-uT*.42),cos(theta*5.-uT*.42));returned=shadow(vec2(around*1.25,(p.y-12.8)/5.5),phase+theta*2.);}
 lamp*=1.-.66*mix(thrown,returned,uReturn)*smoothstep(.09,.24,luminous);
 vec3 c=mix(inside,lamp,uExterior);
 c+=vC*her(p,n)*.28;gl_FragColor=vec4(c,1.);
}`
const CLOTH_V=`
attribute vec3 aBloom,aBloomNormal,aTint;attribute vec2 aFold;
uniform float uBloom,uT,uClose;varying vec3 vP,vN,vC;varying vec2 vFold;
void main(){float foldOpen=uBloom*(1.-uClose*smoothstep(8.,27.,position.y));vec3 p=mix(position,aBloom,foldOpen);vFold=aFold;
 float breath=.018*sin(uT*1.256637)+.007*sin(uT*.698)+.005*sin(uT*.369)+.003*sin(uT*.203);
 float live=smoothstep(.3,6.,p.y)*(1.-.55*uBloom);
 p.xz=vec2(0.,-24.)+(p.xz-vec2(0.,-24.))*(1.+breath*live);
 p.x+=.25*sin(uT*.571+p.y*.16)*live;p.y+=.15*sin(p.x*.38+p.z*.32+uT*.72)*live;
 vP=(modelMatrix*vec4(p,1.)).xyz;vN=normalize(mat3(modelMatrix)*mix(normal,aBloomNormal,foldOpen));vC=aTint;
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
 vec3 ring=mix(clamp(vC*.57,0.,1.),vec3(.99,.86,.61),core);gl_FragColor=mix(vec4(vC*a+vec3(1.,.66,.25)*core*alpha,0.),vec4(ring*alpha,alpha),uExterior);}`
export function* create({THREE,random,seed,width,height}) {
 let rng=(seed|0)||17; random??=()=>{rng=Math.imul(rng,1664525)+1013904223|0;return (rng>>>0)/4294967296}
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(64,width/Math.max(1,height),.15,450), her=createHer(THREE,{tall:2.1,reach:5})
 const root=new THREE.Group();scene.add(root);
 const u={...her.u,uBloom:{value:0},uT:{value:0},uGlow:{value:0},uRoom:{value:1},uPix:{value:height*.8},uShine:{value:1},uNear:{value:0},uExterior:{value:1},uReturn:{value:0},uClose:{value:0},uMoonY:{value:42},uMoonX:{value:0},uWalker:{value:V()},uWalkerTall:{value:2.5}}, roomBloom={value:0}, owned=[], color=(r,g,b)=>new THREE.Color().setRGB(r,g,b)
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
 const sizes=[balls,sticks,taper,blocks,rounds], roomWires=new THREE.InstancedMesh(sticks.geometry,solid,240),wireColor=new THREE.Color();roomWires.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(240*3).fill(1),3);roomWires.count=0;roomWires.visible=roomWires.frustumCulled=false;root.add(roomWires)
 const ins=(o,p,q,s,c)=>{const i=o.count++;M.compose(p,q,s);o.setMatrixAt(i,M);o.setColorAt(i,c)}
 const ball=(p,s,c)=>ins(balls,V(...p),I,V(...s),c)
 const block=(p,s,a,c)=>{Q.setFromAxisAngle(UP,a);ins(blocks,V(...p),Q,V(...s),c)}
 const round=(p,s,c)=>ins(rounds,V(...p),I,V(...s),c)
 const rod=(a,b,r,c,o=sticks)=>{A.set(...a);B.set(...b);D.subVectors(B,A);const l=D.length();if(l<.001)return;Q.setFromUnitVectors(UP,D.multiplyScalar(1/l));ins(o,P.addVectors(A,B).multiplyScalar(.5),Q,S.set(r,l,r),c)}
 const pts=[], point=(x,y,z,size,r=1.2,g=.65,b=.25)=>pts.push([x,y,z,size,r,g,b])
 // The island is thick, grass above and dark rounded earth below. A real sand floor shows between the curtains.
 round([0,-1.5,-24],[24.8,2.5,24.8],colors.earth);round([0,-.15,-24],[24.9,.35,24.9],colors.grass);round([0,.09,-24],[24.1,.18,24.1],color(.46,.26,.10));const pathP=[],pathC=[],pathN=[];yield "island"
 for(let i=0;i<30;i++){const a=TAU*i/30,r=24.7;ball([r*Math.sin(a),-.35,r*Math.cos(a)-24],[.9,.6,.9],colors.grass);if(i%10===9)yield "grass"}
 // A short ladder beside the ring, free of the middle of the sky.
 for(const x of [-9.7,-8.9])rod([x,.2,-19],[x,6.5,-20],.09,colors.wood)
 for(let i=1;i<10;i++){const f=i/10;rod([-9.7,.2+6.3*f,-19-f],[-8.9,.2+6.3*f,-19-f],.065,colors.gold)}
 ball([0,11,-19],[.36,.48,.36],colors.lamp);yield "lamp and ladder";
 for(let ring=0;ring<2;ring++){const r=15+ring*3.2;for(let i=0;i<22;i++){const a=.36+(TAU-.72)*i/21;block([r*Math.sin(a),.35+ring*.8,-24+r*Math.cos(a)],[r*.19,.55,1.35],a,colors.bench)}yield "benches"}
 let base=sizes.map(o=>o.count)
 // A stitched canopy with actual curved striped walls. Each part has a second position raised and turned outward.
 const cp=pathP.slice(), bp=pathP.slice(), tint=pathC.slice(), folds=Array(pathP.length/3*2).fill(0), indices=Array.from({length:pathP.length/3},(_,i)=>i)
 const grid=(a,b,rows,cols,fn,shade)=>{const n=cp.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const f=i/rows,s=j/cols,t=j===0?a:j===cols?b:mix(a,b,s),[p,q]=fn(t,f,s);cp.push(...p);bp.push(...q);folds.push(s,f);const k=.91+.09*Math.cos(s*TAU);tint.push(shade.r*k,shade.g*k,shade.b*k)}
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=n+i*(cols+1)+j;indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}}
 const stripe=i=>i%2?colors.cream:colors.red
 // At the opening seam a hem curls in and out along its length. The final reach
 // also clears the narrower portrait lens even for a sector curving far behind it.
 const spread=(sign,x,y,z,f,reach=mix(36,85,f))=>{const wave=(1-ease(.04,.36,Math.abs(x)))*(7*Math.sin(Math.PI*f)+3.8*Math.sin(TAU*f)),edge=.37*(Math.max(0,-z)+Math.max(0,y)*.30+8)+4;return [sign*Math.max(edge,Math.abs(x)*reach+26)+wave,y,z]}
 for(let i=0;i<32;i++){const a=TAU*i/32,b=TAU*(i+1)/32;grid(a,b,12,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24.18-2.25*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),ridge=8*x,hh=29+3.1*Math.abs(x);
 const p=[mix(r*x,ridge,f),mix(10.45,hh,f)-4.7*Math.sin(Math.PI*f)*(.45+.55*Math.sin(Math.PI*s))-.62*Math.sin(Math.PI*s)*(1-f)**4,-24+r*z*(1-f)];
 const q=spread(Math.sign(Math.sin((a+b)/2)),x,mix(8,3,f)+5*Math.sin(Math.PI*f)+1.2*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),-24+mix(36,72,f)*z,f);return [p,q]},stripe(i));yield "roof"}
 // Wall gap is eight metres wide, and remains unobstructed. No protruding arch.
 const gap=Math.asin(4.4/24)
 for(let i=0;i<32;i++){const a=mix(gap,TAU-gap,i/32),b=mix(gap,TAU-gap,(i+1)/32);grid(a,b,9,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24.12-1.8*Math.sin(Math.PI*s)*Math.sin(Math.PI*f);
 return [[r*x,(11.20-.45*Math.sin(Math.PI*s))*f,-24+r*z],spread(Math.sign(Math.sin((a+b)/2)),x,mix(1,8,f)+2*Math.sin(Math.PI*f),-24+mix(54,36,f)*z,1-f,mix(54,36,f))]},stripe(i));yield "walls"}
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
 beam([0,11,-19],[0,.3,-23],.18,4.5);beam([-.1,11,-19],[.2,.3,-23],.12,3.4,V(1,0,0))
 const beamGeo=()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(iv,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(iuv,2));g.setIndex(ii);iv.length=iuv.length=ii.length=0;return g};const cone=add(beamGeo(),coneMat,22);cone.visible=false;yield "beam"
 // Seven rising paths beyond the near rope, seen in four depths. Far ones are lamps on a thread.
 const farPts=[[-8,0,-34,1.05,0,0,0],[8,-6,-70,1.9,0,0,0],[-13,-12,-125,2.8,0,0,0]];for(let i=0;i<48;i++){const x=(random()-.5)*180,y=24+random()*110,z=-68-random()*180;farPts.push([x,y,z,.13+random()*.25,.45,.32,.31]);if(i%16===15)yield "stars"}
 const routes=[{a:[-19,14,-24],b:[19,14,-24],hero:true},
   {a:[-17,17,-43],b:[17,22,-45]},{a:[-22,26,-57],b:[23,23,-61]},
   {a:[-30,39,-85],b:[32,44,-91]},{a:[-40,46,-115],b:[43,58,-120]},
   {a:[-52,69,-148],b:[56,64,-155]},{a:[-70,88,-192],b:[74,101,-205]},
   {a:[-88,113,-240],b:[95,131,-258]}]
 const travellers=[{route:0,t:0,body:0,start:11,tall:2.6,at:[0,14,-24],lamp:[0,0,0]}];
 for(let r=1;r<routes.length;r++){for(let i=0;i<6;i++)travellers.push({route:r,t:.14+i*.127,body:r<=5?travellers.length:-1,start:10.65+.12*((i+r*2)%9),tall:mix(2.7,1.8,r/7)*(1+.15*((i%3)-1)),at:[0,0,0],lamp:[0,0,0]});yield "the procession"}
 const firstFarLamp=farPts.length;for(const w of travellers)farPts.push([0,0,0,.65,0,0,0]);
 const pointGeo=(list,m=pointMat)=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(0,3)),3));g.setAttribute("aSize",new THREE.Float32BufferAttribute(list.map(p=>p[3]),1));g.setAttribute("aTint",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(4,7)),3));const p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=30;root.add(p);owned.push(g);return p}
 const outsideShine={value:1},lampMat=pointMat.clone(),centerMat=pointMat.clone();lampMat.uniforms={...u,uShine:outsideShine};centerMat.uniforms={...u,uShine:column};owned.push(lampMat,centerMat);const lamps=pointGeo(pts,lampMat),stars=pointGeo(farPts);stars.name="walkers and night";const centerLamp=pointGeo([[0,11,-19,2.5,1.4,.77,.27]],centerMat);stars.visible=false;yield "lamps and stars"
 const dustPts=[];for(let i=0;i<72;i++){const y=.6+random()*8,r=2.2*(1-y/10),a=random()*TAU;dustPts.push([Math.sin(a)*r,y,mix(-23,-19,y/9)+Math.cos(a)*r,.1+random()*.16,.39,.21,.095])}const dust=pointGeo(dustPts,dustMat);dust.visible=false;yield "dust"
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
   u.uRoom.value=room;u.uExterior.value=left?soft(.6,2.4,gone):1-ease(.08,.82,own);u.uReturn.value=soft(.40,1.05,gone);u.uClose.value=soft(.22,1.05,gone);sky.visible=room>.001;
   column.value=room*(1-ease(.25,.92,roomBloom.value));cone.visible=dust.visible=centerLamp.visible=column.value>.003;outsideShine.value=left?soft(2.1,3,gone):u.uExterior.value;lamps.visible=outsideShine.value>.003;stars.visible=far;folk.group.visible=room>.003;roomWires.visible=veiled&&roomWires.count>0;
   const counts=veiled||left&&room<=.002?outerCounts:far?fullCounts:localCounts;for(let i=0;i<sizes.length;i++){sizes[i].count=counts[i];sizes[i].visible=counts[i]>0}
   if(veiled)leave.on(roomLeft,lightLeft);else leave.off()
 }
 const resize=(w,h)=>{height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uPix.value=h*.8;folk.high.value=h/2}
 resize(width,height);eye.position.set(0,5,-5);eye.lookAt(0,12,-27);eye.updateMatrixWorld();
 const at=(route,t,out)=>{const r=routes[route],wave=Math.sin(T*.57-t*TAU+route*.42)*Math.sin(Math.PI*t)*(.12+.42*roomBloom.value);out[0]=mix(r.a[0],r.b[0],t);out[1]=mix(r.a[1],r.b[1],t)-.6*Math.sin(Math.PI*t)+wave;out[2]=mix(r.a[2],r.b[2],t);return out}
 // Integral of the eased halt: walking stops one by one without the feet changing place.
 const integral=(t,a)=>{const x=(t-a)/.7;if(x<=0)return 0;if(x>=1)return t-a-.35;return .7*(x*x*x-.5*x*x*x*x)},walking=(t,start)=>Math.max(0,t-integral(t,start)+integral(t,start+3.8));
 const lowerWires=[[[4.92,14,-24],[4.92,20.22,-44.29],.042],[[-20,1,-30],[14,8,-44],.035],[[-45,-12,-80],[31,7,-94],.03],[[-65,-21,-140],[55,16,-165],.028]];const lineA=[0,0,0],lineB=[0,0,0],line=(route)=>{at(route,0,lineA);for(let j=1;j<=12;j++){at(route,j/12,lineB);rod(lineA,lineB,route===0?.055:.043,colors.rope);for(let k=0;k<3;k++)lineA[k]=lineB[k]}}
 const poseArgs=travellers.slice(0,31).map((w,i)=>({at:w.at,turn:i===0?.24:(i%2?.32:-.26),tall:w.tall,act:"walk",pace:.55,pixels:i===0?130:32,show:0,lamp:i===0?0:1,coat:i===0?[.065,.032,.043]:[.045,.028,.042],skin:[.14,.072,.052]}));
 const handL=V(),handR=V(),middle=V(),direction=V(),poleA=[0,0,0],poleB=[0,0,0],polePoint=V(),heroNext=[0,0,0];let poleReach=1
 const poleAt=(j,out)=>{polePoint.copy(middle).addScaledVector(direction,j*poleReach);polePoint.y-=.075*poleReach*j**4;out[0]=polePoint.x;out[1]=polePoint.y;out[2]=polePoint.z}
 const hand=(i,side,out)=>{const n=(i*FOLK_WIDE+3*(HAND+side))*4,d=folk.data,x=(side?1:-1)*FRAME[0].shx,y=FRAME[0].sh-FRAME[0].ua-FRAME[0].fa;
   return out.set(d[n]*x+d[n+1]*y+d[n+3],d[n+4]*x+d[n+5]*y+d[n+7],d[n+8]*x+d[n+9]*y+d[n+11])}
 function step({dt,music:m={},her:h}){dt=Math.max(0,Math.min(.05,dt||0));T+=dt;u.uT.value=T;if(clock<0&&(m.release>.15||m.after>.5)){releaseX=heroX;clock=0}if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;u.uNear.value=ease(0,.45,gone);resizeForm();
   const opened=soft(0,3.2,clock),close=soft(.40,1.05,gone);bloom=opened*(1-close);u.uBloom.value=bloom;roomBloom.value=gone>=0?1:opened;u.uGlow.value+=(.28+.24*ease(23,30,T)+.30*opened-u.uGlow.value)*Math.min(1,dt*2);
   const pre=ease(12,38,T),t=walking(Math.max(0,clock),travellers[0].start);heroX=clock<0?mix(-6,-4.8,pre):releaseX+1.08*Math.min(9,t)+.48*ease(14,16,clock);
   u.uMoonY.value=mix(42,58,soft(1.2,14,clock));u.uMoonX.value=mix(0,8,soft(2,14,clock));
   if(gone<0){eye.position.set(heroX*.075,5+1.4*pre+1.6*opened,-5-1.8*pre+4.5*opened);target.set(heroX*.23,11.5+4.2*pre+5.5*opened,-29-8*opened);eye.lookAt(target);eye.updateMatrixWorld();room=1}else room=roomOf(gone)>.003?1:0;
   for(let i=0;i<sizes.length;i++)sizes[i].count=base[i];
   line(0);for(let i=0;i<sizes.length;i++)outerCounts[i]=sizes[i].count;
   const farOn=(gone>=0||opened>.01)&&room>.003;
   if(farOn){for(let r=1;r<routes.length;r++)line(r);for(const wire of lowerWires)rod(wire[0],wire[1],wire[2],colors.rope)}
   for(let i=0;i<travellers.length;i++){const w=travellers[i],age=walking(Math.max(0,clock),w.start),f=i===0?sat((heroX+19)/38):sat(w.t+age*.011);
     at(w.route,f,w.at);const climb=i===0?ease(9,11,clock):0;if(climb>0){at(1,sat((heroX+17)/34),heroNext);for(let j=0;j<3;j++)w.at[j]=mix(w.at[j],heroNext[j],climb)}const still=clock>w.start+.7&&clock<w.start+3.8,show=i===0?room:room*soft(.25+(.28*w.route),2.1+(.28*w.route),clock);
     if(w.body>=0){const cfg=poseArgs[w.body];cfg.act=still?"stand":"walk";cfg.show=show;cfg.tall=i===0?mix(mix(2.65,4.75,opened),3.3,climb):w.tall;cfg.pace=still?0:.43+.09*(i%4);folk.set(w.body,cfg)}
   }
   folk.step(T);const hero=folk.people[0].now;u.uWalker.value.set(hero.x,hero.y,hero.z);u.uWalkerTall.value=hero.tall;
   if(room>.003)for(let i=0;i<31;i++){const f=folk.people[i],a=f.now;if(a.show<.004)continue;
     const tilt=.055*Math.sin(f.phase*TAU);if(i<13){gripPose.set(f.pose);gripPose[7]=0;gripPose[8]=-tilt;
     for(let j=0;j<2;j++){const sign=j?1:-1,k=12+j*3;gripPose[k]=sign*.315;gripPose[k+1]=.635+sign*tilt;gripPose[k+2]=.035;gripPose[18+j*3]=sign*.65;gripPose[19+j*3]=-.8;gripPose[20+j*3]=-.2}
     gripRoot.x=a.x;gripRoot.y=a.y;gripRoot.z=a.z;gripRoot.turn=f.turn;gripRoot.tall=a.tall;gripRoot.lamp=0;gripRoot.props=f.props;gripRoot.away=f.away;gripRoot.whirl=f.whirl;gripRoot.time=T;folkBones(gripPose,0,gripRoot,grip);folk.data.set(grip.bones,i*FOLK_WIDE*4);
     hand(i,0,handL);hand(i,1,handR);middle.copy(handL).add(handR).multiplyScalar(.5);direction.copy(handR).sub(handL).normalize()}else{middle.set(a.x,a.y+.64*a.tall,a.z+.08*a.tall);direction.set(1,tilt,0).normalize()}poleReach=1.5*a.tall;
     poleAt(-1,poleA);const segments=i===0?8:3;for(let j=1;j<=segments;j++){poleAt(-1+2*j/segments,poleB);rod(poleA,poleB,i===0?.075:.046,colors.gold);for(let k=0;k<3;k++)poleA[k]=poleB[k]}
     poleAt(1,travellers[i].lamp);
   }
   const p=stars.geometry.attributes.position,c=stars.geometry.attributes.aTint,z=stars.geometry.attributes.aSize;
   for(let i=0;i<3;i++){const glow=opened*(.80+.20*Math.sin(T*.8+i));c.setXYZ(i,1.55*glow,.82*glow,.27*glow)}
   for(let i=0;i<travellers.length;i++){const w=travellers[i],show=i===0?opened:room*soft(.25+.28*w.route,2.1+.28*w.route,clock);let x=w.at[0],y=w.at[1]+w.tall*.66,depth=w.at[2];
     if(w.body>=0&&folk.people[w.body].now.show>.004){x=w.lamp[0];y=w.lamp[1];depth=w.lamp[2]}
     p.setXYZ(firstFarLamp+i,x,y,depth);z.setX(firstFarLamp+i,Math.min(3.8,(i===0?17:9)*Math.abs(depth-eye.position.z)/(height*.8)));const breath=.86+.14*Math.sin(T*.9+i*.7),greet=i===0?1-.9*ease(14,14.7,clock)*(1-ease(14.7,15.6,clock)):1;c.setXYZ(firstFarLamp+i,1.9*show*breath*greet,1.04*show*breath*greet,.34*show*breath*greet)}
   p.needsUpdate=c.needsUpdate=z.needsUpdate=true;
   for(let i=0;i<sizes.length;i++){fullCounts[i]=sizes[i].count;localCounts[i]=farOn?base[i]:fullCounts[i]}
   roomWires.count=0;if(room>.003){for(let i=outerCounts[1];i<fullCounts[1];i++){sticks.getMatrixAt(i,M);sticks.getColorAt(i,wireColor);roomWires.setMatrixAt(roomWires.count,M);roomWires.setColorAt(roomWires.count++,wireColor)}roomWires.instanceMatrix.needsUpdate=roomWires.instanceColor.needsUpdate=true}
   for(const o of sizes){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;o.visible=o.count>0}
   her.step(h,eye,dt);showRoom();if(gone<0)for(let i=0;i<6;i++)site.box[i]=mix(CLOSED[i],WIDE[i],bloom);
 }
 yield "ready";return {scene,eye,place:site,step,resize,dispose(){leave.dispose();roomWires.dispose();folk.dispose();for(const o of owned)o.dispose()}}
}
