// A little moon held in a gilt bird cage. On the release the bars remember the tree they came from.
import {createHer, HER, ALONE} from "./night-her.js"
import {createFolk, folkBones, BONES} from "./night-folk.js"
export const about = {name:"cage", says:"a moon is let out of its golden cage, and the bars become the branches of a willow"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)), mix=(a,b,k)=>a+(b-a)*k, ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const TAU=2*Math.PI, SHUT=[-17,-5.2,-17,17,42,23], WIDE=[-20,-5.2,-20,20,44,23]
const VERT=`
attribute vec3 aTo,aNor; uniform float uMorph,uSway,uT; varying vec3 vP,vN,vC;
void main(){
 vec3 p=position,n=normal;
 #ifdef MORPH
 p=mix(p,aTo,uMorph); n=normalize(mix(n,aNor,uMorph)+vec3(.00001)); p.x+=uSway*sin(uT*.31+p.y*.12+p.z*.075)*(1.-smoothstep(5.,31.,p.y));
 #endif
 vec4 q=vec4(p,1.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
 #endif
 q=modelMatrix*q; vP=q.xyz;vN=normalize(mat3(modelMatrix)*n);vC=color;
 gl_Position=projectionMatrix*viewMatrix*q;
}`
const SOLID=HER+`
uniform vec3 uMoon; uniform float uBloom,uFar; varying vec3 vP,vN,vC;
void main(){vec3 n=normalize(vN),d=uMoon-vP;float r=dot(d,d); vec3 l=d*inversesqrt(r+.01);
 vec3 e=normalize(cameraPosition-vP),h=normalize(l+e+vec3(.0001));
 float lit=max(dot(n,l),0.), rim=pow(max(1.-max(dot(n,e),0.),0.),2.);
 float warm=1./(1.+r*.0035), grain=.91+.09*sin(vP.y*11.+sin(vP.x*7.)*2.+vP.z*9.);
 vec3 fill=vec3(.21,.28,.43)*(.25+.4*max(dot(n,normalize(vec3(-.5,.8,.4))),0.));
 vec3 c=vC*(fill+vec3(1.,.73,.36)*(lit*.95+.24)*warm+vec3(.39,.49,.73)*(.12+.3*uBloom)+her(vP,n))*grain;
 c+=vec3(.92,.66,.28)*pow(max(dot(n,h),0.),24.)*warm*.72+vC*rim*.07;
 #ifdef MORPH
 vec3 silk=vC*(.085+.32*lit)+vec3(.85,.62,.30)*rim*(.24+.58*max(0.,-dot(e,l)))+vec3(.42,.57,.76)*rim*.20; c=mix(c,silk,uBloom*.85);
 #endif
 gl_FragColor=vec4(c*uFar,1.);
}`
// Broad, irregular round maria on the sphere, rather than intersecting sine stripes.
const MARE=`float basin(vec3 n,vec3 d,float r){return smoothstep(r-.11,r+.08,dot(n,normalize(d)));} vec3 lunar(vec3 n){
 float a=max(basin(n,vec3(-.45,.45,.9),.80),basin(n,vec3(.12,.74,.66),.87));
 float b=max(basin(n,vec3(.64,.15,.78),.81),basin(n,vec3(.35,-.38,.85),.90));
 float c=basin(n,vec3(-.5,-.47,.73),.91);float seas=max(a*.76,max(b*.64,c*.52));
 float tiny=.035*basin(n,vec3(-.22,.02,.98),.97);return mix(vec3(.93,.90,.83),vec3(.43,.49,.58),seas)+tiny;}`;
const MOON=MARE+`uniform float uMoonLit;varying vec3 vP,vN,vC;void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float face=max(dot(n,e),0.);
 float side=max(dot(n,normalize(vec3(-.56,.64,.67))),0.);vec3 c=lunar(n)*mix(.34,1.,smoothstep(0.,.70,face))*(.76+.42*side);gl_FragColor=vec4(c*(1.16+.53*face)*uMoonLit,1.);}`;
const GROUND=HER+MARE+`uniform float uOpen,uBloom,uT,uPond,uMeadow,uMoonR,uMoonLit;uniform vec3 uMoon; varying vec3 vP,vN,vC;
void main(){if(uOpen<.002) discard;vec2 q=vP.xz;float d=length(q);float a=uOpen;if(uPond<.5) a*=1.-smoothstep(85.,110.,d);if(a<.002)discard;
 vec3 c;float k=1./(1.+dot(uMoon-vP,uMoon-vP)*.0025);
 if(uPond>.5){vec3 ray=normalize(vP-cameraPosition),refl=reflect(ray,vec3(0.,1.,0.));float w=sin(q.x*5.+sin(q.y*4.+uT*.35))+sin(q.y*8.+uT*.5);refl=normalize(refl+vec3(.008*w,0.,.005*sin(q.y*4.+uT*.5)));vec3 to=uMoon-vP;float along=dot(refl,to),r2=max(0.,dot(to,to)-along*along);float rr=max(.001,uMoonR*uMoonR),disc=(1.-smoothstep(rr*.8,rr*1.17,r2))*step(0.,along);vec3 n=normalize(refl*max(0.,along-sqrt(max(0.,rr-r2)))-to+vec3(.0001));float stripe=exp(-abs(q.x)*2.4)*(.12+.24*max(0.,sin(q.y*15.+sin(q.x*4.)+uT*.8)));c=vec3(.019,.039,.061)+uMoonLit*(disc*lunar(n)*.68*(1.-.86*uBloom)+vec3(.51,.58,.70)*stripe*(1.+1.1*uBloom));}
 else{vec2 tiles=abs(fract(q/1.7)-.5);float seam=smoothstep(.43,.49,max(tiles.x,tiles.y));float wear=.86+.14*sin(q.x*3.+sin(q.y*4.));vec3 stone=mix(vec3(.19,.15,.105)*wear,vec3(.037,.033,.032),seam);float tips=.5+.5*sin(q.x*7.+q.y*11.+sin(q.y*2.));c=mix(stone*mix(1.,.25,uMeadow*smoothstep(11.,18.,d)),vec3(.085,.15,.18)*(.65+.35*tips),uBloom);c*=.30+.70*k; c+=c*her(vP,vec3(0.,1.,0.));}
 gl_FragColor=vec4(c*a,a);}
`
const SKY=`uniform float uOpen,uBloom; varying vec3 vP,vN,vC;
void main(){float a=uOpen;if(a<.002)discard;vec3 r=normalize(vP-cameraPosition);float h=max(r.y,0.);vec3 c=mix(vec3(.027,.045,.063),vec3(.006,.012,.025),h);c+=vec3(.045,.07,.095)*uBloom*exp(-abs(r.y-.13)*4.);gl_FragColor=vec4(c*a,a);}`

// A solid bent wire; every section has a consistent frame. The two shapes share the same rings.
function* wires(THREE,list,steps=12,sides=7){
 const pos=[],nor=[],to=[],nn=[],colors=[],ix=[],V=(x,y,z)=>new THREE.Vector3(x,y,z),up=V(0,1,0),across=V(1,0,0);
 for(let i=0;i<list.length;i++){const [closed,opened,r,c,r2=r]=list[i],o=pos.length/3;
  for(let j=0;j<=steps;j++){const s=j/steps,p=closed(s),q=opened(s),tan=closed(Math.min(1,s+.001)).sub(closed(Math.max(0,s-.001))).normalize(),t2=opened(Math.min(1,s+.001)).sub(opened(Math.max(0,s-.001))).normalize();
   const x=V(0,0,0).crossVectors(Math.abs(tan.y)>.95?across:up,tan).normalize(),z=V(0,0,0).crossVectors(tan,x),x2=V(0,0,0).crossVectors(Math.abs(t2.y)>.95?across:up,t2).normalize(),z2=V(0,0,0).crossVectors(t2,x2);
   for(let k=0;k<sides;k++){const a=TAU*k/sides,cs=Math.cos(a),sn=Math.sin(a),nx=x.x*cs+z.x*sn,ny=x.y*cs+z.y*sn,nz=x.z*cs+z.z*sn,mx=x2.x*cs+z2.x*sn,my=x2.y*cs+z2.y*sn,mz=x2.z*cs+z2.z*sn,w=r2*(1-.5*s);pos.push(p.x+nx*r,p.y+ny*r,p.z+nz*r);nor.push(nx,ny,nz);to.push(q.x+mx*w,q.y+my*w,q.z+mz*w);nn.push(mx,my,mz);colors.push(c[0],c[1],c[2]);}
  }for(let j=0;j<steps;j++)for(let k=0;k<sides;k++){const a=o+j*sides+k,b=o+j*sides+(k+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides);}
  // Flat caps, hidden at most junctions but essential for the ends of branches.
  for(let k=1;k<sides-1;k++){ix.push(o,o+k+1,o+k);const e=o+steps*sides;ix.push(e,e+k,e+k+1);}
  if(i%4===3)yield "willow wire";
 }
 const g=new THREE.BufferGeometry();for(const [n,a] of [["position",pos],["normal",nor],["aTo",to],["aNor",nn],["color",colors]]){g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));yield "wire attribute";}g.setIndex(ix);yield "wire index";return g;
}
export function* create({THREE, random, seed=1, width, height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.2,600),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),owned=[],v=value=>({value});
 const her=createHer(THREE,{tall:1.4,reach:7}),u={...her.u,uMoon:v(V(0,8,-2)),uMoonR:v(2.7),uMoonLit:v(1),uFar:v(1),uT:v(0),uMorph:v(0),uSway:v(0),uBloom:v(0),uOpen:v(1),uPond:v(0),uMeadow:v(0)};
 const gold=[.78,.45,.12],pale=[.92,.68,.27],dark=[.25,.13,.052],coat=[.085,.11,.14],skin=[.53,.36,.25];
 const mat=(fragment=SOLID,uniforms=u,more={})=>{const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:fragment,uniforms,vertexColors:true,toneMapped:false,side:THREE.FrontSide,...more});owned.push(m);return m};
 const farLight=v(0),farMoonLight=v(0),solid=mat(),farSolid=mat(SOLID,{...u,uFar:farLight}),bend=mat(SOLID,u,{defines:{MORPH:1}}),moonMat=mat(MOON),farMoonMat=mat(MOON,{...u,uMoonLit:farMoonLight}),over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
 const groundOver={...over,depthWrite:true},groundMat=mat(GROUND,u,groundOver),meadowMat=mat(GROUND,{...u,uMeadow:v(1)},groundOver),pondMat=mat(GROUND,{...u,uPond:v(1)},groundOver),skyMat=mat(SKY,u,{...over,side:THREE.BackSide});
 const mesh=(g,c,m=solid,parent=scene)=>{if(!g.attributes.color){const a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i++)a[i]=c[i%3];g.setAttribute("color",new THREE.BufferAttribute(a,3));}const o=new THREE.Mesh(g,m);o.frustumCulled=false;parent.add(o);owned.push(g);return o};
 const lathe=(rows,c,parent=scene)=>mesh(new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),Math.max(...rows.map(a=>a[0]))>=3?96:32),c,solid,parent);
 const torus=(r,t,y,c,parent=scene)=>{const a=mesh(new THREE.TorusGeometry(r,t,8,96),c,solid,parent);a.rotation.x=Math.PI/2;a.position.y=y;return a};
 const sphere=(r,x,y,z,c,m=solid,parent=scene)=>{const a=mesh(new THREE.SphereGeometry(r,m===moonMat?96:20,m===moonMat?48:12),c,m,parent);a.position.set(x,y,z);return a};
 const polar=(r,y,a)=>V(r*Math.sin(a),y,r*Math.cos(a)),cleft=a=>{const k=Math.round(a/Math.PI)*Math.PI,d=a-k;return k+Math.sign(d||1)*mix(.33,Math.PI*.5,Math.abs(d)/(Math.PI*.5));};
 yield "materials";const plinth=lathe([[.01,-3.8],[9,-3.8],[13.4,-3.3],[14,-2.65],[13.7,-2.15],[13,-1.9],[.01,-1.9]],dark);
 yield "plinth";const hoops=[];for(const [r,t,y,c] of [[13.2,.38,-1.8,gold],[13.15,.24,9.1,gold],[13.1,.22,20,pale]]){hoops.push(torus(r,t,y,c));yield "hoop";}
 const top=torus(2.15,.34,37.6,pale);top.rotation.x=0; const cap=lathe([[.04,33],[2.1,33],[2.7,34],[1.2,35.8],[.1,36.1]],pale);
 const bars=[];for(let i=0;i<38;i++){const a=i*TAU/38;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.29)continue;
  const closed=s=>{const y=34-35.9*s,r=s<.40?13.1*Math.sin(Math.PI*.5*s/.40):13.1;return polar(r,y,a)};
  const open=s=>polar(2+15.1*Math.sin(s*1.60),34-34.5*s+4*Math.sin(s*Math.PI),cleft(a)+.10*Math.sin(s*Math.PI));
  bars.push([closed,open,.18,i%3?pale:gold,.25]);}
 const barMesh=mesh(yield* wires(THREE,bars),gold,bend);barMesh.name="bars";yield "bars";
 // Real hinged door: frame and bars go sideways; its opening is part of the cage, not an arch.
 const door=new THREE.Group();door.position.set(3.55,-1.8,12.8);door.rotation.y=1.85;scene.add(door);
 const doorPieces=[],dv=(x,y,z=0)=>V(x,y,z);
 for(const [a,b] of [[[0,0],[-7.1,0]],[[-7.1,0],[-7.1,10]],[[-7.1,10],[0,10]],[[0,10],[0,0]]]){const f=s=>dv(mix(a[0],b[0],s),mix(a[1],b[1],s));doorPieces.push([f,f,.20,pale,.28]);}
 for(let i=1;i<6;i++){const f=s=>dv(-7.1*i/6,s*10);doorPieces.push([f,f,.17,gold,.2]);}
 mesh(yield* wires(THREE,doorPieces,4,7),gold,solid,door);
 // The cross rail at the door is divided: its front arc above the gate remains the lintel.
 const lint=[];for(let i=0;i<2;i++){const f=s=>polar(13.14,10.7, mix(i? .29:-.29,i?Math.PI:-Math.PI,s));lint.push([f,f,.23,pale,.23]);}
 const lintel=mesh(yield* wires(THREE,lint,32,7),pale,solid);yield "door";
 const perch=lathe([[.02,-1.8],[1.5,-1.8],[1.1,-1.45],[.33,-.8],[.29,5],[.9,5.5],[.01,5.7]],gold);perch.position.z=-2;
 const trunk=lathe([[.02,-1.9],[1.05,-1.9],[.73,2],[.52,9],[.42,18],[.46,28],[.10,34]],[.44,.29,.14]);trunk.name="trunk";trunk.position.set(-1.6,0,-.7);trunk.scale.setScalar(.001);trunk.visible=false;yield "perch";
 const moon=sphere(2.7,0,8,-2,[1,1,1],moonMat);moon.name="moon";yield "moon";
 const bowl=lathe([[.01,-1.8],[4.8,-1.8],[5,-1.6],[4.7,-1.25],[4.3,-1.2],[4.3,-1.55],[.01,-1.55]],gold);bowl.name="bowl";bowl.position.z=-4.6;
 const pond=mesh(new THREE.CircleGeometry(4.35,96),gold,pondMat);pond.name="pond";pond.rotation.x=-Math.PI/2;pond.position.set(0,-1.42,-4.6);pond.renderOrder=4;
 const tiles=mesh(new THREE.CircleGeometry(13,96),dark,groundMat);tiles.name="tiles";tiles.rotation.x=-Math.PI/2;tiles.position.y=-1.86;tiles.renderOrder=3;
 const meadow=mesh(new THREE.CircleGeometry(110,96),dark,meadowMat);meadow.name="meadow";meadow.rotation.x=-Math.PI/2;meadow.position.y=-1.95;meadow.renderOrder=2;
 const sky=mesh(new THREE.SphereGeometry(220,28,16),[1,1,1],skyMat);sky.name="sky";sky.renderOrder=9;yield "bowl and meadow";
 // The common folk, standing on the actual floor. Its own light uniforms share the sea companion.
 const folk=yield* createFolk(THREE,{count:1,seed,kinds:[0],glow:false,order:5});scene.add(folk.group);folk.group.name="person";folk.uniforms.uHerAt.value=her.u.uHerAt.value;folk.uniforms.uHerLight.value=her.u.uHerLight.value;folk.uniforms.uSide.value.set(.15,.8,-.6);folk.uniforms.uColour.value.set(.75,.68,.49);folk.uniforms.uSky.value.set(.13,.20,.27);folk.uniforms.uRim.value.set(.40,.49,.64);folk.high.value=height*.5;
 const gesture=new Float32Array(folk.people[0].pose.length),bones={bones:new Float32Array(BONES*12),lamp:new Float32Array(3)},bodyRoot={x:0,y:0,z:0,turn:0,tall:1.94,lamp:0,props:null,away:null,whirl:0,time:0};const where=V(-2.7,-1.85,2.5),stool=lathe([[.02,-1.86],[.48,-1.86],[.37,-1.76],[.25,-1.47],[.48,-1.39],[.5,-1.30],[.01,-1.30]],dark);stool.position.set(-2.7,0,2.5);yield "person";
 // Join rigid metal pieces for a single instanced bird.
 const join=parent=>{const pos=[],nor=[],col=[],idx=[],p=V(),n=V(),nm=new THREE.Matrix3();for(const o of [...parent.children]){if(!o.isMesh)continue;o.updateMatrix();nm.getNormalMatrix(o.matrix);const g=o.geometry,o1=pos.length/3,a=g.attributes.position,b=g.attributes.normal,c=g.attributes.color;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrix);n.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();pos.push(...p.toArray());nor.push(...n.toArray());col.push(c.getX(i),c.getY(i),c.getZ(i));}for(let i=0;i<g.index.count;i++)idx.push(o1+g.index.getX(i));parent.remove(o);}if(!idx.length)return;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);mesh(g,coat,solid,parent);};
 // Leaves and birds, little pieces of metal at the crossing points; one batch per kind.
 const icon=new THREE.SphereGeometry(1,8,5),icons=[],birds=[];for(let i=0;i<130;i++){const a=TAU*i/130,y=i%2?9.65:20.1;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.34&&y<11)continue;(i%11===0?birds:icons).push([13.1*Math.sin(a),y,13.1*Math.cos(a),a]);}
 const leaf=mesh(icon,pale);scene.remove(leaf);const foliage=new THREE.InstancedMesh(icon,solid,icons.length);scene.add(foliage);foliage.frustumCulled=false;const dummy=new THREE.Object3D();
 for(let i=0;i<icons.length;i++){const [x,y,z,a]=icons[i];dummy.position.set(x,y,z);dummy.rotation.set(.5*Math.sin(a*9),a,.62);dummy.scale.set(.3,.73,.1);dummy.updateMatrix();foliage.setMatrixAt(i,dummy.matrix);}yield "metal leaves";
 const bird=new THREE.Group();const bb=sphere(.36,0,0,0,pale,solid,bird);bb.scale.set(.62,.8,1.35);sphere(.19,0,.22,.34,pale,solid,bird);const beak=mesh(new THREE.ConeGeometry(.09,.23,5),gold,solid,bird);beak.rotation.x=Math.PI/2;beak.position.set(0,.19,.56);for(const sign of [-1,1]){const wing=sphere(.44,sign*.32,.08,-.07,gold,solid,bird);wing.scale.set(1.6,.11,.55);wing.rotation.z=sign*.42;}
 const tail=sphere(.39,0,.03,-.43,gold,solid,bird);tail.scale.set(.42,.14,1.25);join(bird);const littleBirds=new THREE.InstancedMesh(bird.children[0].geometry,solid,birds.length);scene.add(littleBirds);littleBirds.frustumCulled=false;for(let i=0;i<birds.length;i++){const [x,y,z,a]=birds[i];dummy.position.set(x,y,z);dummy.rotation.set(0,a+.7,0);dummy.scale.setScalar(1);dummy.updateMatrix();littleBirds.setMatrixAt(i,dummy.matrix);}yield "metal birds";
 // Three depth curtains of the willow, composed for the portrait lens. Endpoints deliberately cross both sides and a sparing lower-moon sector.
 const canopy=[],canopyLeaves=[];
 function* leavesFor(list,colors){
  const pos=[],nor=[],to=[],nn=[],col=[],ix=[];
  for(let i=0;i<list.length;i++){const [folded,f,,c]=list[i];for(let j=0;j<4;j++){const u=.46+j*.16+(i%5)*.012,p=f(Math.min(.99,u)),s=.15+.05*((i+j)%4),sign=j%2?-1:1;const dx=s*sign,dy=s*.45;let o=pos.length/3;const q=folded(u);
    // thin solid leaf (a six-vertex rhombic lozenge), attached to the curve in its local vertical plane
    for(const [x,y,z] of [[0,0,0],[dx*.5,-dy,.05],[dx,-dy*2,0],[dx*.5,-dy,-.05],[dx*.45,-dy-.12,0],[dx*.45,-dy+.12,0]]){pos.push(q.x,q.y,q.z);nor.push(0,0,1);to.push(p.x+x,p.y+y,p.z+z);nn.push(0,0,1);col.push(c[0]*.85,c[1]*1.06,c[2]*.94)}ix.push(o,o+1,o+4,o+1,o+2,o+4,o+2,o+3,o+4,o+3,o,o+4,o,o+5,o+1,o+1,o+5,o+2,o+2,o+5,o+3,o+3,o+5,o);}
   if(i%12===11)yield "leaf ribs";}
  const g=new THREE.BufferGeometry();for(const [n,a] of [["position",pos],["normal",nor],["aTo",to],["aNor",nn],["color",col]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));g.setIndex(ix);yield "leaf geometry";return g
 }
 for(let layer=0;layer<3;layer++){const list=[],colors=[[.18,.13,.08],[.72,.49,.19],[.50,.61,.72]],tone=colors[layer];for(let i=0;i<72;i++){
  const phase=random(),side=i%2?1:-1,z=-8-layer*17-4*random(),dist=18.3-z,screenX=i%9===0?.35+.30*random():side>0?.73+.24*random():.03+.24*random();
  const screenY=.35+.29*random(),tipX=(screenX*2-1)*dist*Math.tan(25*Math.PI/180)*(412/892),tipY=Math.max(.1,.5+dist*(.06+(1-screenY*2)*Math.tan(25*Math.PI/180))),r=[.10,.065,.038][layer]*(.9+.3*random());
  const f=s=>{const k=ease(0,.54,s),b=Math.sin(Math.PI*s),d=ease(.08,1,s);return V(mix(-1.6,tipX,k)+side*(1.3+.9*phase)*b, mix(33,tipY,d)+3.7*b, mix(-.7,z,ease(0,.66,s))+.8*Math.sin(s*Math.PI+phase)*b)};
  const folded=s=>V(-1.6+.18*Math.sin(i),33-.7*s,-.7+.2*Math.cos(i));list.push([folded,f,.001,tone,r]);}
  const m=mesh(yield* wires(THREE,list,14,5),gold,bend);m.name="canopy";m.visible=false;canopy.push(m);yield "curved boughs";
  const leaves=mesh(yield* leavesFor(list),gold,bend);leaves.name="willow leaves";leaves.visible=false;canopyLeaves.push(leaves);yield "leaves";}
 const distant=new THREE.Group();scene.add(distant);distant.name="far trees";const farWires=[],farMoons=[];for(let i=0;i<3;i++){const a=Math.PI+[-.18,.19,.34][i],r=90+7*i+6*random(),x=r*Math.sin(a),z=r*Math.cos(a);farMoons.push([x,17,z]);const t=s=>V(x,-1.9+24*s,z);farWires.push([t,t,.43,[.23,.33,.44],.43]);for(let j=0;j<36;j++){const th=TAU*j/36,spread=5+4*random(),tip=3+8*random(),f=s=>polar(.05+spread*ease(0,.55,s),mix(22,tip,ease(.1,1,s))+3.4*Math.sin(Math.PI*s),th).add(V(x,0,z));farWires.push([f,f,.11,[.4,.55,.72],.11]);}}
 mesh(yield* wires(THREE,farWires,10,4),gold,farSolid,distant);const fmGeo=new THREE.SphereGeometry(2.1,24,16),fm0=mesh(fmGeo,[1,1,1],farMoonMat);scene.remove(fm0);const fm=new THREE.InstancedMesh(fmGeo,farMoonMat,farMoons.length);distant.add(fm);for(let i=0;i<farMoons.length;i++){dummy.position.set(...farMoons[i]);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();fm.setMatrixAt(i,dummy.matrix);}distant.visible=false;yield "distant willows";
 // Feathers around the pond, laid on the floor, not floating planes.
 const featherGeo=new THREE.SphereGeometry(1,8,5);const f0=mesh(featherGeo,[.56,.48,.34]);scene.remove(f0);const feathers=new THREE.InstancedMesh(featherGeo,solid,36);scene.add(feathers);
 for(let i=0;i<36;i++){const a=TAU*random(),r=5.4+4*random();dummy.position.set(Math.sin(a)*r,-1.72,-2+Math.cos(a)*r);dummy.rotation.set(0,a,0);dummy.scale.set(.18,.035,.64);dummy.updateMatrix();feathers.setMatrixAt(i,dummy.matrix);}yield "feathers";
 let T=0,release=-1,gone=-1,seenOwn=0,bloom=0,pulse=0,close=0,frameHer=ALONE,interior=1;const target=V(0,18,0),before=V(),originalQ=new THREE.Quaternion(),delta=V(),corner=V(),inv=new THREE.Quaternion();
 const site={gate:[0,3.2,13.15],box:SHUT.slice(),stay:false,glow:.2,see(e,own,open,she){
  if(release>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own;
  const inside=open*(1-ease(.2,3.0,gone));u.uOpen.value=inside;tiles.visible=pond.visible=inside>.002;sky.visible=inside>.002;meadow.visible=inside>.002;canopy.forEach(m=>m.visible=inside>.01&&bloom>.015);canopyLeaves.forEach(m=>m.visible=inside>.01&&bloom>.24);farLight.value=ease(.6,3.7,release)*(1-ease(.15,1.1,gone));farMoonLight.value=.72*farLight.value;distant.visible=inside>.01&&farLight.value>.002;
  if(own<1&&gone>=0){before.copy(e.position);originalQ.copy(e.quaternion);const fly=.75*soft(0,3.6,gone)+.25*soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone));e.position.z+=98*fly;e.position.y+=7*fly;e.position.x*=1-hold;const saved=e.quaternion.clone();e.lookAt(target);e.quaternion.slerp(saved,1-ease(0,3,gone)*(1-ease(9.2,10.8,gone)));e.updateMatrixWorld();
   // Compensate the sea's pre-draw crop in its unmodified reference frame, including the re-aim.
   inv.copy(e.quaternion).invert();const box=site.box;for(let i=0;i<3;i++){box[i]=Infinity;box[i+3]=-Infinity;}
   for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(originalQ).add(before);for(let j=0;j<3;j++){const x=corner.getComponent(j);box[j]=Math.min(box[j],x);box[j+3]=Math.max(box[j+3],x);}}
  }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(SHUT[i],WIDE[i],bloom);}
  interior=own;composition(own);her.step(frameHer,e,0);
 }};
 function pose(){bloom=ease(.15,5.3,release);close=ease(.3,3.8,gone);u.uBloom.value=bloom;u.uMorph.value=bloom;u.uSway.value=(.34+.04*pulse)*bloom;u.uT.value=T;
  u.uMoonLit.value=1;
  cap.position.y=-1.2*bloom;
  top.position.y=37.6-2*bloom;
  for(let i=0;i<hoops.length;i++){const o=hoops[i];o.visible=i===0||bloom<.995;o.scale.setScalar(i===0?1:Math.max(.001,1-bloom));}
  lintel.visible=bloom<.99;lintel.scale.setScalar(Math.max(.001,1-bloom));door.scale.setScalar(Math.max(.001,1-bloom));door.visible=bloom<.995;foliage.visible=littleBirds.visible=bloom<.995;foliage.scale.setScalar(Math.max(.001,1-bloom));littleBirds.scale.copy(foliage.scale);
  trunk.scale.setScalar(Math.max(.001,bloom));trunk.position.x=-1.6*bloom*(1-close);trunk.visible=bloom>.002;perch.visible=bloom<.995;perch.scale.setScalar(Math.max(.001,1-bloom));
  const wide=bloom*(1-close),drift=wide*.22*Math.sin(T*.20);eye.position.set(drift,mix(-.62,.5,bloom),mix(11.85,18.3,bloom));const my=mix(4.55,28,bloom)-wide*6,mz=mix(-10.5,-2,bloom)-bloom*wide*55;const pitch=Math.atan2(my-eye.position.y,eye.position.z-mz)-Math.atan(.48*Math.tan(25*Math.PI/180));eye.lookAt(0,eye.position.y+Math.tan(pitch)*50,eye.position.z-50);eye.updateMatrixWorld();
 }
 function composition(own){
  const inside=ease(0,.98,own),wide=bloom*(1-close),leaving=gone>=0;
  const down=ease(.15,1.15,gone),up=ease(1.20,2.65,gone),big=wide*(1-down),small=leaving?up:1;
  const q=leaving&&gone>1.15?0:wide,scale=leaving&&gone>1.15?(2.1*small):mix(1,.74,inside)*(1-bloom)+bloom*mix(2.1,3.25,inside)*(1-down);
  moon.position.set(0,mix(mix(8,4.55,inside),28,bloom)-q*6,mix(-2,-10.5,inside)*(1-bloom)-bloom*(2+q*55));moon.scale.setScalar(Math.max(.001,scale));moon.visible=scale>.004;u.uMoonLit.value=leaving&&gone>1.15?small:1-down;u.uMoonR.value=2.7*scale;u.uMoon.value.copy(moon.position);
  const pondZ=mix(-4.6,5.5,inside*(1-bloom));bowl.position.z=pond.position.z=pondZ;bowl.position.y=-1.25*bloom;pond.position.y=-1.42-.46*bloom;pond.scale.setScalar(1+.25*bloom);bowl.visible=bloom<.78&&(!leaving||gone<2.8);perch.position.z=mix(-2,-10.5,inside*(1-bloom));
  // The quiet perch is shorter with the lowered moon; the outer model retains its photographed height.
  perch.scale.y=Math.max(.001,(1-bloom)*mix(1,.61,inside));perch.position.y=-1.8*(1-perch.scale.y);where.set(mix(-2.7,-1.52,inside),-1.85,mix(2.5,1.30,inside));stool.position.set(where.x,0,where.z);
  folk.group.visible=!(leaving&&gone>3.8);stool.visible=bloom<.995;
 }

 // Compose the folk engine’s sit and wave poses, using its analytic bone solver; only the head pitch and the second hand/elbow targets change.
 function gestureOf(){const f=folk.people[0],a=f.now,p=gesture;p.set(f.pose);const k=ease(.5,2.8,release);p[9]=mix(-.34,-.19,k);p[15]=mix(p[15],-p[12],k);p[16]=mix(p[16],p[13],k);p[17]=mix(p[17],p[14],k);p[21]=mix(p[21],-p[18],k);p[22]=mix(p[22],p[19],k);p[23]=mix(p[23],p[20],k);Object.assign(bodyRoot,{x:a.x,y:a.y,z:a.z,turn:f.turn,tall:a.tall,lamp:0,props:f.props,away:f.away,whirl:f.whirl,time:T});folkBones(p,f.kind,bodyRoot,bones);folk.data.set(bones.bones,0);}
 pose();site.see(eye,1,1);folk.set(0,{at:where.toArray(),turn:Math.PI+.35,tall:1.94,act:"sit",coat:[.13,.16,.23],pixels:100,lamp:0,show:1});folk.step(0);gestureOf();yield "ready";
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*3);if(release<0&&(m.release>.15||m.after>.5))release=0;if(release>=0)release+=dt;if(gone>=0)gone+=dt;frameHer=h??ALONE;pose();site.see(eye,1,1);her.step(h,eye,dt);folk.set(0,{at:where.toArray(),turn:Math.PI+.35,tall:1.94,act:release>.22?"wave":"sit",pixels:100,show:1});folk.step(T);gestureOf();},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h*.5;},dispose(){folk.dispose();for(const x of owned)x.dispose();}};
}
