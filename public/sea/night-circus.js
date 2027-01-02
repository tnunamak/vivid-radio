// A travelling circus asleep on its island. At the release its canopy lifts like a flower and the high wire continues into the evening.
import {createHer, HER} from "./night-her.js"
import {createLeave, leaving} from "./night-leave.js"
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
uniform float uGlow;
void main(){vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;
 vec3 lamp=vec3(0.,12.,-20.)-vP; float d=dot(lamp,lamp);
 float warm=max(dot(n,normalize(lamp)),0.)/(1.+d*.016);
 float side=.10+.42*max(dot(n,normalize(vec3(-.5,.7,.27))),0.);
 if(vP.y<.5&&length(vP.xz-vec2(0.,-24.))<15.1) side*=.16+.84*exp(-dot(vP.xz-vec2(0.,-24.),vP.xz-vec2(0.,-24.))*.055);
 vec3 c=vC*(side+vec3(1.,.62,.25)*(warm*1.7+.12*uGlow))+vC*her(vP,n)*1.35;
 c+=max(vC-vec3(.85),0.)*1.9;
 gl_FragColor=vec4(c,1.); }`
const CLOTH_F=HER+`
varying vec3 vP,vN,vC; uniform float uGlow,uBloom;
void main(){vec3 n=normalize(vN),l=normalize(vec3(-.5,.7,.27));if(!gl_FrontFacing)n=-n;
 float d=length(vP-vec3(0.,9.,-19.)), warm=1./(1.+d*d*.008);
 float eave=1.-.36*exp(-abs(vP.y-11.)*.55);
 vec3 c=vC*(.16+.44*max(dot(n,l),0.))*eave+vC*vec3(1.,.59,.22)*warm*(.3+.5*uGlow)+vC*her(vP,n);
 c=mix(c,vC*vec3(.82,.48,.26)*(.7+.3*max(dot(n,l),0.)),uBloom);gl_FragColor=vec4(c,1.);}`
const CLOTH_V=`
attribute vec3 aBloom,aBloomNormal,aTint; attribute vec2 aFold;
uniform float uBloom,uT; varying vec3 vP,vN,vC;
void main(){vec3 p=mix(position,aBloom,uBloom);
 p.y+=sin(aFold.x*13.+uT*.72)*sin(aFold.y*3.14159)*sin(aFold.x*3.14159)*.12;
 vP=(modelMatrix*vec4(p,1.)).xyz;vN=normalize(mat3(modelMatrix)*mix(normal,aBloomNormal,uBloom));vC=aTint;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
const SKY_V=`varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`
varying vec3 vP; uniform float uRoom,uBloom;
void main(){if(uRoom<.001)discard;vec3 p=normalize(vP);
 float g=exp(-abs(p.y-.05)*5.);float glow=exp(-5.*length(p-normalize(vec3(.15,.38,-1.))));
 vec3 c=mix(vec3(.016,.018,.052),vec3(.17,.069,.088),g*uBloom);
 vec3 ray=normalize(vP-cameraPosition), m=normalize(vec3(0.,40.,-100.)-cameraPosition);
 vec3 right=normalize(cross(vec3(0.,1.,0.),m));vec2 q=vec2(dot(ray,right),dot(ray,normalize(cross(m,right))))/.125;
 float rad=length(q); float aura=exp(-rad*rad*.60)*uBloom;
 c+=vec3(.18,.074,.025)*aura+vec3(.17,.083,.04)*glow*uBloom;
 float sea=smoothstep(.20,.75,sin(q.x*7.+sin(q.y*5.))*cos(q.y*8.-q.x*2.)*.5+.5);
 float limb=sqrt(max(0.,1.-rad*rad));
 vec3 moon=vec3(.93,.59,.31)*(.68+.17*limb+.15*clamp((q.x+q.y)*.5,0.,1.)-.15*sea);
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
varying vec3 vC;void main(){vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p);if(r>=1.)discard;
 float a=exp(-r*5.)*(1.-smoothstep(.55,1.,r));gl_FragColor=vec4(vC*a,0.);}`
export function* create({THREE,random,seed,width,height}) {
 let rng=(seed|0)||17; random??=()=>{rng=Math.imul(rng,1664525)+1013904223|0;return (rng>>>0)/4294967296}
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(64,width/Math.max(1,height),.15,450), her=createHer(THREE,{tall:2.1,reach:5})
 const root=new THREE.Group();scene.add(root);
 const u={...her.u,uBloom:{value:0},uT:{value:0},uGlow:{value:0},uRoom:{value:1},uPix:{value:height*.8},uShine:{value:1},uNear:{value:0}}, roomBloom={value:0}, owned=[], color=(r,g,b)=>new THREE.Color().setRGB(r,g,b)
 const mat=(vertexShader,fragmentShader,more={})=>{const m=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,toneMapped:false,...more});owned.push(m);return m}
 const opaque={blending:THREE.NoBlending},solid=mat(SOLID_V,LIT,opaque), clothMat=mat(CLOTH_V,CLOTH_F,{...opaque,side:THREE.DoubleSide,forceSinglePass:true});yield "materials";const additive={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
 const skyMat=mat(SKY_V,SKY_F,{...additive,side:THREE.BackSide}), beamMat=mat(BEAM_V,BEAM_F,{...additive,side:THREE.DoubleSide}), pointMat=mat(POINT_V,POINT_F,additive);skyMat.uniforms={...u,uBloom:roomBloom};beamMat.uniforms={...u,uBloom:roomBloom}
 // The column of light in the ring, and the dust in it, go little by little as the evening opens.
 const column={value:1},coneMat=beamMat.clone(),dustMat=pointMat.clone();coneMat.uniforms={...u,uBloom:roomBloom,uRoom:column};dustMat.uniforms={...u,uShine:column};owned.push(coneMat,dustMat)
 const add=(g,m,order=0)=>{const o=new THREE.Mesh(g,m);o.renderOrder=order;o.frustumCulled=false;root.add(o);owned.push(g);return o}
 const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), P=V(), S=V(), UP=V(0,1,0), D=V(), I=new THREE.Quaternion()
 const colors={red:color(.52,.076,.065),cream:color(.91,.63,.33),wood:color(.27,.116,.057),gold:color(.85,.44,.12),lamp:color(1.18,.86,.36),grass:color(.16,.24,.12),earth:color(.15,.12,.095),sand:color(.32,.21,.12),bench:color(.16,.095,.07),skin:color(.89,.52,.27),coat:color(.26,.09,.1),trouser:color(.17,.16,.19),rope:color(.94,.57,.25),star:color(1.25,.94,.52)}
 const shape=(g,n)=>{const o=new THREE.InstancedMesh(g,solid,n);o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);o.count=0;o.frustumCulled=false;root.add(o);owned.push(g);return o}
 const balls=shape(new THREE.SphereGeometry(1,12,8),440);yield "spheres";const sticks=shape(new THREE.CylinderGeometry(1,1,1,8,1),770);yield "rods";const taper=shape(new THREE.CylinderGeometry(0,.62,1,16,1),64);yield "tapers";const blocks=shape(new THREE.BoxGeometry(1,1,1),150);yield "boxes";const rounds=shape(new THREE.CylinderGeometry(1,1,1,96,1),24);yield "rings";
 const sizes=[balls,sticks,taper,blocks,rounds], roomWires=new THREE.InstancedMesh(sticks.geometry,solid,32),wireColor=new THREE.Color();roomWires.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(32*3).fill(1),3);roomWires.count=0;roomWires.visible=roomWires.frustumCulled=false;root.add(roomWires)
 const ins=(o,p,q,s,c)=>{const i=o.count++;M.compose(p,q,s);o.setMatrixAt(i,M);o.setColorAt(i,c)}
 const ball=(p,s,c)=>ins(balls,V(...p),I,V(...s),c)
 const block=(p,s,a,c)=>{Q.setFromAxisAngle(UP,a);ins(blocks,V(...p),Q,V(...s),c)}
 const round=(p,s,c)=>ins(rounds,V(...p),I,V(...s),c)
 const rod=(a,b,r,c,o=sticks)=>{const A=V(...a),B=V(...b);D.subVectors(B,A);const l=D.length();if(l<.001)return;Q.setFromUnitVectors(UP,D.multiplyScalar(1/l));ins(o,P.addVectors(A,B).multiplyScalar(.5),Q,S.set(r,l,r),c)}
 const pts=[], point=(x,y,z,size,r=1.2,g=.65,b=.25)=>pts.push([x,y,z,size,r,g,b])
 // The island is thick, grass above and dark rounded earth below. A real sand floor shows between the curtains.
 round([0,-1.5,-24],[24.8,2.5,24.8],colors.earth);round([0,-.15,-24],[24.9,.35,24.9],colors.grass);round([0,.09,-24],[15,.18,15],colors.sand);const pathP=[],pathC=[],pathN=[];for(let i=0;i<24;i++){const z=-11.4+i*.44,zz=z+.44,w=k=>3.45+.24*Math.sin(k*1.9)+.17*Math.sin(k*3.7);for(const [x,d] of [[-w(i),z],[-w(i+1),zz],[w(i),z],[w(i),z],[-w(i+1),zz],[w(i+1),zz]]){pathP.push(x,.105,d);pathC.push(.32,.21,.12);pathN.push(0,1,0)}};yield "island"
 for(let i=0;i<30;i++){const a=TAU*i/30, r=24.7; ball([r*Math.sin(a),-.35,r*Math.cos(a)-24],[.9,.6,.9],colors.grass);if(i%10===9)yield "grass"}
 const pole=(x,z,h)=>{rod([x,.1,z],[x,h,z],.23,colors.wood);ball([x,h,z],[.26,.26,.26],colors.lamp)}
 for(let i=0;i<32;i++) {const a=TAU*i/32,x=23.5*Math.sin(a),z=-24+23.5*Math.cos(a);if(Math.abs(x)>4.3||z<-10)pole(x,z,11);if(i%8===7)yield "stakes"}
 for(const x of [-10,10]){pole(x,-24,32);rod([x,31,-24],[x,34,-24],.11,colors.gold);yield "peaks"}
 // Back benches are low dark curved rings, leaving a quiet opening behind the listener.
 for(let ring=0;ring<3;ring++){const r=12.4+ring*3.2;for(let i=0;i<28;i++){const a=.36+(TAU-.72)*i/27;block([r*Math.sin(a),.6+ring*1.6,-24+r*Math.cos(a)],[r*.185,.85,2.0],a,colors.bench)}yield "benches"}
 for(const sign of [-1,1]){const x=sign*2.9,z=-13.5;rod([x,0,z],[x,18,z],.25,colors.wood);for(let i=0;i<32;i++){const a=i*TAU/12,b=(i+1)*TAU/12;rod([x+.43*Math.cos(a),3.4+i*.035,z+.43*Math.sin(a)],[x+.43*Math.cos(b),3.4+(i+1)*.035,z+.43*Math.sin(b)],.055,colors.rope)}yield 'coiled rope'}
 let base=sizes.map(o=>o.count)
 // A stitched canopy with actual curved striped walls. Each part has a second position raised and turned outward.
 const cp=pathP.slice(), bp=pathP.slice(), tint=pathC.slice(), folds=Array(pathP.length/3*2).fill(0), indices=Array.from({length:pathP.length/3},(_,i)=>i)
 const grid=(a,b,rows,cols,fn,shade)=>{const n=cp.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const f=i/rows,s=j/cols,t=mix(a,b,s),[p,q]=fn(t,f,s);cp.push(...p);bp.push(...q);folds.push(s,f);const k=.91+.09*Math.cos(s*TAU);tint.push(shade.r*k,shade.g*k,shade.b*k)}
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=n+i*(cols+1)+j;indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}}
 const stripe=i=>i%2?colors.cream:colors.red
 // At the opening seam a hem curls in and out along its length. The final reach
 // also clears the narrower portrait lens even for a sector curving far behind it.
 const spread=(sign,x,y,z,f,reach=mix(36,85,f))=>{const wave=(1-ease(.04,.36,Math.abs(x)))*(7*Math.sin(Math.PI*f)+3.8*Math.sin(TAU*f)),edge=.37*(Math.max(0,-z)+Math.max(0,y)*.30+8)+4;return [sign*Math.max(edge,Math.abs(x)*reach+26)+wave,y,z]}
 for(let i=0;i<32;i++){const a=TAU*i/32,b=TAU*(i+1)/32;grid(a,b,12,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24-1.1*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),ridge=10*x,hh=28+3.5*Math.abs(x),rr=mix(r,27,f);
 const p=[mix(r*x,ridge,f),mix(11,hh,f)-1.15*Math.sin(Math.PI*f)*Math.sin(Math.PI*s),-24+r*z*(1-f)];
 const q=spread(Math.sign(Math.sin((a+b)/2)),x,mix(30,82,f)+.8*Math.sin(Math.PI*s)*Math.sin(Math.PI*f),-24+mix(36,85,f)*z,f);return [p,q]},stripe(i));yield "roof"}
 // Wall gap is eight metres wide, and remains unobstructed. No protruding arch.
 const gap=Math.asin(4.4/24)
 for(let i=0;i<32;i++){const a=mix(gap,TAU-gap,i/32),b=mix(gap,TAU-gap,(i+1)/32);grid(a,b,9,4,(t,f,s)=>{const x=Math.sin(t),z=Math.cos(t),r=24-1.35*Math.sin(Math.PI*s)*Math.sin(Math.PI*f);
 return [[r*x,11*f,-24+r*z],spread(Math.sign(Math.sin((a+b)/2)),x,mix(47,30,f),-24+mix(54,36,f)*z,1-f,mix(54,36,f))]},stripe(i));yield "walls"}
 // Heavy gathered curtains on both actual sides of the gap, striped ivory fringe.
 for(const sign of [-1,1]){grid(0,1,12,8,(t,f,s)=>{const x=sign*(4.4-1.2*f-.54*Math.sin(s*TAU*3)*Math.sin(f*Math.PI)+1.1*s),y=10.4*f,z=-.62-.7*s+.13*Math.cos(s*TAU*4),swing=5.3*Math.sin(Math.PI*f)+2.7*Math.sin(TAU*f);return[[x,y,z],[x+sign*(mix(30,40,f)+swing),y+35+1.2*Math.sin(TAU*f),z-20+2.2*Math.sin(Math.PI*f)]]},colors.red);yield "curtains"
 rod([sign*4.6,0,-.4],[sign*4.6,10.5,-.4],.14,colors.gold);point(sign*4.6,6.5,-.7,.35); }
 for(const sign of [-1,1]){grid(0,1,5,8,(t,f,s)=>{const x=sign*10+sign*4.3*s,y=33.8-f*.65-.52*s+.28*Math.sin(s*TAU),z=-24+.6*Math.sin(s*Math.PI)*f;return[[x,y,z],[x,y,z]]},colors.red);yield "flags"}
 const clothG=new THREE.BufferGeometry();clothG.setAttribute("position",new THREE.Float32BufferAttribute(cp,3));clothG.setAttribute("aBloom",new THREE.Float32BufferAttribute(bp,3));clothG.setAttribute("aTint",new THREE.Float32BufferAttribute(tint,3));clothG.setAttribute("aFold",new THREE.Float32BufferAttribute(folds,2));clothG.setIndex(indices);yield "cloth arrays";// Compute both normals in bounded slices. The second set makes the opened silk catch light on its real curvature.
 const normals=function*(p){const n=new Float32Array(p.length);for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const j of [a,b,c]){n[j]+=x;n[j+1]+=y;n[j+2]+=z}if(i%768===765)yield "cloth normals"}for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;if(i%1536===1533)yield "cloth normals"}return n}
 clothG.setAttribute("normal",new THREE.BufferAttribute(yield* normals(cp),3));clothG.setAttribute("aBloomNormal",new THREE.BufferAttribute(yield* normals(bp),3));yield "cloth normals";const cloth=add(clothG,clothMat)
 // Lamps hang from the hem and the two upright edges of the doorway. Solid bulb + small soft halo.
 for(let i=0;i<88;i++){const a=TAU*i/88,x=23.9*Math.sin(a),z=-24+23.9*Math.cos(a);point(x,10.75,z,.7);if(i%8===7)yield "lamps"}
 for(const x of [-4.65,4.65])for(let i=0;i<10;i++)point(x,.9+i,-.65,.62)
 const lampMove=[];for(let i=0;i<16;i++){const a=TAU*i/16,x=Math.sin(a),z=Math.cos(a),h=28+3.5*Math.abs(x);for(let j=1;j<7;j++){const f=j/7,p=[mix(24*x,10*x,f),mix(11,h,f)+.08,-24+24*z*(1-f)],q=spread(Math.sign(x||1),x,mix(30,82,f)+.08,-24+mix(36,85,f)*z,f);lampMove.push({i:pts.length,p,q});point(...p,.38)}if(i%4===3)yield "seam lamps"}
 base=sizes.map(o=>o.count)
 // One dark connected ridge, and small individual canvas pavilions in three sizes.
 // The old cylinders/cones/lumps are omitted; this is one opaque cloth draw, shared shader.
 const fp=[],fc=[],fi=[],ff=[],triangle=(a,b,c,ca,cb=ca,cc=ca)=>{const j=fp.length/3;fp.push(...a,...b,...c);fc.push(...ca,...cb,...cc);ff.push(0,0,0,0,0,0);fi.push(j,j+1,j+2)},quad=(a,b,c,d,c1,c2=c1)=>{triangle(a,b,c,c1,c1,c2);triangle(a,c,d,c1,c2,c2)};
 const groundY=(x,row)=>13.15+row*4+1.1*Math.sin((x/8.8+2.5+row*6)*1.1),rows=[[-145,1,-5],[-134,1,0],[-126,1,0],[-118,1,0],[-104,.5,-2],[-90,0,0],[-82,0,0],[-74,0,0],[-65,0,-8]];
 for(let j=0;j<rows.length-1;j++){const [z,r,h]=rows[j],[zz,rr,hh]=rows[j+1];for(let i=0;i<24;i++){const x=-48+i*4,xx=x+4,base=[.038,.066,.15],top=[.053,.085,.19];quad([x,groundY(x,r)+h,z],[xx,groundY(xx,r)+h,z],[xx,groundY(xx,rr)+hh,zz],[x,groundY(x,rr)+hh,zz],base,top)}yield "distant ridge"}
 for(let i=0;i<12;i++){const row=Math.floor(i/6),x=(i%6-2.5)*8.8,z=-82-row*44,y=groundY(x,row),k=[.72,1.0,1.24][i%3]*(row?.83:1),R=3.1*k,H=2.9*k,roof=5.2*k,red=row?[.20,.24,.63]:[.51,.087,.079],pale=row?[.36,.52,.90]:[.79,.54,.29],dark=row?[.11,.16,.39]:[.25,.093,.09],lit=row?[1.05,.73,.38]:[1.65,.91,.35],point=(a,r,h)=>[x+Math.sin(a)*r,y+h,z+Math.cos(a)*r];
 for(let j=0;j<24;j++){const a=(j-.5)*TAU/24,b=(j+.5)*TAU/24,c=Math.floor(j/2)%2?pale:red;if(j!==0&&j!==1&&j!==23)quad(point(a,R,0),point(b,R,0),point(b,R,H),point(a,R,H),c);quad(point(a,R,H),point(b,R,H),point(b,R*.58,H+roof*.43),point(a,R*.58,H+roof*.43),c);triangle(point(a,R*.58,H+roof*.43),point(b,R*.58,H+roof*.43),[x,y+H+roof,z],c)}
 const w=R*.38,front=z+R*.78,doorH=H*.71;quad([x-w,y,front],[x+w,y,front],[x+w*.78,y+doorH,front],[x-w*.78,y+doorH,front],lit,[1.25,.66,.18]);quad([x-w,groundY(x-w,row)+.08,front],[x+w,groundY(x+w,row)+.08,front],[x+w*1.55,groundY(x+w*1.55,row)+.08,z+R*1.62],[x-w*1.55,groundY(x-w*1.55,row)+.08,z+R*1.62],lit,dark);yield "striped far tent"}
 const farG=new THREE.BufferGeometry();farG.setAttribute("position",new THREE.Float32BufferAttribute(fp,3));farG.setAttribute("aBloom",new THREE.Float32BufferAttribute(fp,3));farG.setAttribute("aTint",new THREE.Float32BufferAttribute(fc,3));farG.setAttribute("aFold",new THREE.Float32BufferAttribute(ff,2));farG.setIndex(fi);farG.computeVertexNormals();farG.setAttribute("aBloomNormal",farG.attributes.normal);const farMat=clothMat.clone();farMat.uniforms={...u,uBloom:roomBloom};owned.push(farMat);const farTents=add(farG,farMat);farTents.name="striped far tents";farTents.visible=false;yield "distant tents"
 const sky=add(new THREE.SphereGeometry(300,16,12),skyMat,20);sky.visible=false;yield "evening"
 const iv=[],iuv=[],ii=[]; // broad tapering translucent curtains of light, not a flat triangle
 const beam=(a,b,wa,wb,axis=V(0,0,1))=>{const A=V(...a),B=V(...b),side=V().crossVectors(B.clone().sub(A),axis).normalize(),at=iv.length/3;
 for(let i=0;i<=8;i++){const k=i/8,p=A.clone().lerp(B,k),w=mix(wa,wb,k);for(let j=0;j<2;j++){const v=p.clone().addScaledVector(side,(j?1:-1)*w);iv.push(v.x,v.y,v.z);iuv.push(j,k)}if(i<8){const n=at+2*i;ii.push(n,n+1,n+2,n+1,n+3,n+2)}}}
 beam([0,29,-24],[0,1,-24],.2,5.4);beam([-.2,29,-24],[.4,1,-23.8],.15,3.1,V(1,0,0))
 const beamGeo=()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(iv,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(iuv,2));g.setIndex(ii);iv.length=iuv.length=ii.length=0;return g};const cone=add(beamGeo(),coneMat,22);cone.visible=false;yield "beam"
 for(let i=0;i<6;i++){const x=-16+i*6.4;beam([x,19,-38],[x*2.5,84,-130],.45,5)}const afterBeams=add(beamGeo(),beamMat,22);afterBeams.visible=false;yield "evening beams"
 const farPts=[];for(let i=0;i<110;i++){const x=(random()-.5)*180,y=12+random()*100,z=-65-random()*140;farPts.push([x,y,z,.25+random()*.5,.78,.52,.31]);if(i%20===19)yield "stars"}
 // The wires actually join the lights. Beyond the canopy the landscape is full of smaller tents, not just points.
 const routes=[{a:[-19,14,-24],b:[19,14,-24],hero:true}]
 const ways=[[-23,38,-65,-6,40,-65],[5,43,-82,29,42,-82],[-32,55,-112,-11,54,-112],[8,59,-126,40,57,-126],[-42,58,-155,-13,60,-155],[15,71,-169,48,72,-169]]
 for(const w of ways){const a=w.slice(0,3),b=w.slice(3);routes.push({a,b});farPts.push([...a,1.2,1.1,.74,.3],[...b,1.1,1.1,.74,.3])}
 
 const pointGeo=(list,m=pointMat)=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(0,3)),3));g.setAttribute("aSize",new THREE.Float32BufferAttribute(list.map(p=>p[3]),1));g.setAttribute("aTint",new THREE.Float32BufferAttribute(list.flatMap(p=>p.slice(4,7)),3));const p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=30;root.add(p);owned.push(g);return p}
 const firstFarLamp=farPts.length;for(let i=1;i<routes.length;i++)farPts.push([0,0,0,.6,1.4,.75,.22]); const lamps=pointGeo(pts), stars=pointGeo(farPts);stars.visible=false;yield "lamps and stars"
 const exitMoon=pointGeo([[0,33,-48,2,1.1,.83,.48]]);exitMoon.visible=false;yield 'small moon';
 const dustPts=[];for(let i=0;i<72;i++){const y=3+random()*22,r=2.7*(1-y/29),a=random()*TAU;dustPts.push([Math.sin(a)*r,y,-24+Math.cos(a)*r,.1+random()*.16,.39,.21,.095])}const dust=pointGeo(dustPts,dustMat);dust.visible=false;yield "dust"
 const folk=yield* createFolk(THREE,{count:routes.length,seed,kinds:[0],glow:false,order:21}); // after the sky (20): while they fade in, the evening has to stand behind them
 root.add(folk.group);folk.high.value=height/2;folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;
 folk.uniforms.uColour.value.set(.16,.11,.08);folk.uniforms.uSky.value.set(.045,.05,.08);folk.uniforms.uRim.value.set(.95,.52,.25);
 const hand=(i,side)=>{const n=(i*FOLK_WIDE+3*(HAND+side))*4, d=folk.data, p=folk.people[i].now;
 const x=(side?1:-1)*FRAME[0].shx,y=FRAME[0].sh-FRAME[0].ua-FRAME[0].fa;
 return V(d[n]*x+d[n+1]*y+d[n+3],d[n+4]*x+d[n+5]*y+d[n+7],d[n+8]*x+d[n+9]*y+d[n+11])}
 // The tent and its island never cease to be solid; only the evening beyond them is a room.
  const leave=createLeave(THREE,scene,{outside:[...sizes,cloth,lamps,exitMoon],solid:[],like:beamMat});leave.veil.material.forceSinglePass=true;yield* sharing([beamMat,coneMat,leave.veil.material]);leave.ready();yield "the way out"
  let T=0,clock=-1, gone=-1, seenOwn=0, bloom=0, beat=0, was=0, room=1, wave=0, localCounts=base.slice(), fullCounts=base.slice(),outerCounts=base.slice()
 const grip={bones:new Float32Array(BONES*12),lamp:new Float32Array(3)}, gripPose=new Float32Array(folk.people[0].pose.length); const compact=()=>mix(1,.67,ease(.3,2.8,gone)), bound=()=>WIDE.map((v,i)=>MID[i%3]+(v-MID[i%3])*compact()), resizeForm=()=>{const k=compact();root.scale.setScalar(k);root.position.set(...MID).multiplyScalar(1-k);root.updateMatrixWorld(true)}
 const site={gate:GATE,box:CLOSED.slice(),stay:false,glow:.2,see(e,own,open,she){
 // The stage's restore calls see(eye,1,1); do not undo the compensated box or reset the exit clock there.
 if(clock>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5){gone=0} if(own<1||gone<0)seenOwn=own;
 if(own<1&&gone>=0){const fly=soft(0,5.6,gone)*(1-ease(9,12,gone)),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=(14-e.position.y)*fly;
 const ext=bound(),original=e.position.clone(), oldQ=e.quaternion.clone(), dz=100*fly; e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;
 // Fit the actual portrait lens conservatively as it finishes the pullback; the outside form is only 58 m wide.
 {const want=ext[5]+((ext[3]+1)*e.projectionMatrix.elements[0])*1.12;e.position.z=Math.max(e.position.z,mix(original.z,want,ease(.25,3.8,gone)*(1-ease(9,12,gone))));}
 e.lookAt(...MID);e.quaternion.copy(oldQ.clone().slerp(e.quaternion,ease(0,3.8,gone)*(1-ease(9,12,gone))));e.updateMatrixWorld();
 // Express the moved view's bounds in the original lens's coordinates: for translation alone this is WIDE minus the same displacement.
 const inverse=e.quaternion.clone().invert();for(let i=0;i<6;i++)site.box[i]=i<3?Infinity:-Infinity;for(let i=0;i<8;i++){const p=V(ext[i&1?3:0],ext[i&2?4:1],ext[i&4?5:2]).sub(e.position).applyQuaternion(inverse).applyQuaternion(oldQ).add(original);for(let j=0;j<3;j++){const v=p.getComponent(j);site.box[j]=Math.min(site.box[j],v);site.box[j+3]=Math.max(site.box[j+3],v)}} for(let j=0;j<3;j++){site.box[j]-=2.5;site.box[j+3]+=2.5}
 }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(CLOSED[i],WIDE[i],bloom)}
 room=gone<0?open:leaving(gone).room>.003?1:0;showRoom(own);if(she){const v=u.uHerAt.value;v.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.15,her.radius,own));u.uHerLight.value.w=1/(Math.max(.01,v.w)*her.reach)**2}
 }}
 const showRoom=(own=1)=>{const go=leaving(gone),left=gone>=0&&own<1,veiled=left&&room>.002&&(go.room<.998||go.light<.998),far=room>.003&&(gone>=0||bloom>.01);const moonK=ease(2.95,3.3,gone);exitMoon.visible=room<.002&&moonK>.001;if(exitMoon.visible){const a=exitMoon.geometry.attributes.aTint;a.setXYZ(0,1.1*moonK,.83*moonK,.48*moonK);a.needsUpdate=true}u.uRoom.value=room;sky.visible=room>.001;column.value=room*(1-ease(.45,.97,roomBloom.value));cone.visible=dust.visible=column.value>.003;stars.visible=afterBeams.visible=farTents.visible=far;folk.group.visible=room>.003;roomWires.visible=veiled&&roomWires.count>0;
    for(let i=0;i<sizes.length;i++){sizes[i].count=(veiled||left&&room<=.002?outerCounts:far?fullCounts:localCounts)[i];sizes[i].visible=sizes[i].count>0}
    if(veiled)leave.on(go.room,go.light,go.out);else{leave.off();solid.transparent=clothMat.transparent=false}}
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();u.uPix.value=h*.8;folk.high.value=h/2}
 resize(width,height);eye.position.set(0,5,-5);eye.lookAt(0,11,-25);eye.updateMatrixWorld()
 function step({dt,music:m={},her:h}){dt=Math.max(0,Math.min(.05,dt||0));T+=dt;u.uT.value=T;const kick=sat(Math.max(m.hitKick??0,m.beat?1:0));if(kick>.5&&was<=.5)beat++;was=kick;wave+=(beat-wave)*Math.min(1,dt*6);if(clock<0&&(m.release>.15||m.after>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;u.uNear.value=ease(0,.45,gone);resizeForm();
 bloom=ease(0,3.7,clock)*(1-leaving(gone).out);u.uBloom.value=bloom;roomBloom.value=gone>=0?1:bloom;const lap=lamps.geometry.attributes.position;for(const a of lampMove)lap.setXYZ(a.i,mix(a.p[0],a.q[0],bloom),mix(a.p[1],a.q[1],bloom),mix(a.p[2],a.q[2],bloom));lap.needsUpdate=true;u.uGlow.value+=((.2+.6*bloom+.1*sat(m.after))-u.uGlow.value)*Math.min(1,dt*2);
 if(gone<0){eye.position.set(0,5+1.6*bloom,-5+2.4*bloom);eye.lookAt(0,12+5*bloom,-27-10*bloom);eye.updateMatrixWorld();room=1}else room=leaving(gone).room>.003?1:0;
 // Keep the inside picture alive until the stage really leaves, then draw only the changed solid tent.
 for(let i=0;i<sizes.length;i++)sizes[i].count=base[i]
 const farOn=(gone>=0||bloom>.01)&&room>.003;rod(routes[0].a,routes[0].b,.07,colors.rope);outerCounts=sizes.map(o=>o.count);
 const heroX=.33+1.95*Math.sin(T*.22), heroTall=mix(2.55,4.8,roomBloom.value), heroY=14,heroZ=-24;
 folk.set(0,{at:[heroX,heroY,heroZ],turn:Math.PI/2,tall:heroTall,act:"walk",pace:.6,pixels:mix(94,150,roomBloom.value),show:room,coat:[.07,.035,.035]});
 if(farOn){for(let i=1;i<routes.length;i++){const o=routes[i];rod(o.a,o.b,.065,colors.rope)}
 rod([-19,14,-24],[-59,22,-56],.07,colors.rope);rod([19,14,-24],[57,22,-56],.07,colors.rope);
 }
 for(let i=1;i<routes.length;i++){const o=routes[i],t=.5+.11*Math.sin(T*.13+i*1.9);const z=mix(o.a[2],o.b[2],t), tall=(29+(i%3)*5)*(-z)/714;folk.set(i,{at:o.a.map((v,j)=>mix(v,o.b[j],t)),turn:Math.atan2(o.b[0]-o.a[0],o.b[2]-o.a[2]),tall,act:"walk",pace:.6,lamp:1,pixels:32,show:farOn?roomBloom.value:0,coat:[.035,.025,.035],skin:[.09,.055,.045]})}
 folk.step(T);if(farOn){const p=stars.geometry.attributes.position,s=stars.geometry.attributes.aSize;for(let i=1;i<routes.length;i++){const n=(i*FOLK_WIDE+BONES*3+6)*4;p.setXYZ(firstFarLamp+i-1,folk.data[n],folk.data[n+1],folk.data[n+2]);s.setX(firstFarLamp+i-1,5*Math.abs(folk.data[n+2]-eye.position.z)/(height*.8))}p.needsUpdate=s.needsUpdate=true}if(room>.003){const f=folk.people[0],a=f.now, tilt=.045*Math.sin(f.phase*TAU);gripPose.set(f.pose);gripPose[7]=Math.PI/2;for(let i=0;i<2;i++){const sign=i?1:-1,k=12+i*3;gripPose[k]=.12;gripPose[k+1]=.69+sign*.13*tilt;gripPose[k+2]=-sign*.13;gripPose[18+i*3]=0;gripPose[19+i*3]=-1;gripPose[20+i*3]=-sign}folkBones(gripPose,0,{x:a.x,y:a.y,z:a.z,turn:f.turn,tall:a.tall,lamp:0,props:f.props,away:f.away,whirl:f.whirl,time:T},grip);folk.data.set(grip.bones,0);
 const l=hand(0,0),r=hand(0,1),middle=l.clone().add(r).multiplyScalar(.5),d=r.clone().sub(l).normalize(),end=j=>middle.clone().addScaledVector(d,j).add(V(0,-.12*(j/2.5)**4,0)).toArray();for(let j=-2.5;j<2.49;j+=.5)rod(end(j),end(j+.5),.040,colors.gold)}
 fullCounts=sizes.map(o=>o.count);localCounts=farOn?base.slice():fullCounts.slice();roomWires.count=0;if(room>.003){for(let i=outerCounts[1];i<fullCounts[1];i++){sticks.getMatrixAt(i,M);sticks.getColorAt(i,wireColor);roomWires.setMatrixAt(roomWires.count,M);roomWires.setColorAt(roomWires.count++,wireColor)}roomWires.instanceMatrix.needsUpdate=roomWires.instanceColor.needsUpdate=true}
 for(const o of sizes){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.visible=o.count>0}
 // The inside draw does not call see; ensure it has its own sky, light and camera each step.
 her.step(h,eye,dt);showRoom();if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(CLOSED[i],WIDE[i],bloom)}
 // The exterior stays solid. A closing curtain never returns to its pre-release shape.
 }
 yield "ready";return {scene,eye,place:site,step,resize,dispose(){leave.dispose();roomWires.dispose();folk.dispose();for(const o of owned)o.dispose()}}
}
