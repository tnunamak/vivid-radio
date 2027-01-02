// A stone that holds a cathedral. Its thick lip is cut from the same geode as its back.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
export const about={name:"geode",says:"a dull grey stone is a cathedral of crystal; one keeper wipes a crystal and the light runs from face to face"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const q=sat((x-a)/(b-a));return q*q*(3-2*q)},soft=(a,b,x)=>{const q=sat((x-a)/(b-a));return q*q*q*(q*(6*q-15)+10)}
const GATE=[0,4.2,18.0], BOX=[-23,-8,-23,23,39,23], TAU=Math.PI*2, CY=15
const STONE_V=`
attribute float aLevel; varying vec3 vP,vN; varying float vLevel;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vLevel=aLevel;gl_Position=projectionMatrix*viewMatrix*p;}`
const STONE_F=`
precision highp float; varying vec3 vP,vN; varying float vLevel; uniform float uWave,uOpen,uT,uLight; ${HER}
void main(){vec3 p=vP,n=normalize(vN),d=p-vec3(0.,15.,0.);float inner=step(1.01,vLevel),lip=step(.001,vLevel)*(1.-inner);
float pit=sin(p.x*4.7+sin(p.z*3.2))*sin(p.y*4.3+sin(p.x*2.9)),fine=sin(p.x*21.+p.z*7.)*sin(p.y*19.+p.z*12.);
float side=.28+.72*max(dot(n,normalize(vec3(-.58,.71,.40))),0.);
vec3 lamp=vec3(-2.25,7.0,.15)-p;float fall=1./(1.+.095*dot(lamp,lamp));float crack=exp(-abs(p.x-.35*sin(p.y*.44))*4.)*smoothstep(8.,17.,p.z);
float wave=smoothstep(0.,.25,uWave-length(p-vec3(0.,8.,-4.))*.024),vein=.5+.5*sin(length(d)*4.+p.y*.22+sin(p.x*.6+p.z*.3));
vec3 base=vec3(.16,.15,.16)*(side*(.84+.13*pit+.045*fine)+.12);
float band=vLevel*6.+.25*sin(p.y*3.+p.x);
vec3 agate=mix(vec3(.23,.19,.24),vec3(.75,.66,.55),smoothstep(.20,.72,fract(band)));
agate=mix(agate,vec3(.46,.22,.17),smoothstep(.70,.96,fract(band*.49)));
base=mix(base,agate*(side*.67+.36)+vec3(.24,.13,.40)*(.45+fall),lip);
base=mix(base,vec3(.11,.10,.14)*(side+.12)+vec3(.68,.30,.14)*fall*.48+vec3(.16,.08,.34)*wave*(.3+.7*vein),inner);
if(inner>.5&&uOpen>.01&&uWave>.5&&p.y>30.&&length(p.xz)<mix(.1,6.2,smoothstep(.5,1.2,uWave)))discard;
base+=crack*vec3(.35,.20,.70)*(.35+.65*uLight)+her(p,n)*.60;
gl_FragColor=vec4(base,1.);}`
const GEM_V=`
attribute vec4 aGem; varying vec3 vP,vN,vL; varying vec4 vGem; 
void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);mat3 a=mat3(instanceMatrix);vec3 sq=vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));vN=normalize(mat3(modelMatrix)*a*(normal/max(sq,vec3(.0001))));vP=p.xyz;vL=position;vGem=aGem;gl_Position=projectionMatrix*viewMatrix*p;}`
const GEM_F=`
precision highp float; varying vec3 vP,vN,vL;varying vec4 vGem;uniform float uT,uWave,uLight,uBeat; ${HER}
void main(){vec3 p=vP,n=normalize(vN), e=normalize(cameraPosition-p);float face=.24+.76*max(dot(n,normalize(vec3(-.44,.72,.38))),0.);
float wave=smoothstep(0.,.27,uWave-vGem.w),early=step(1.5,vGem.z),lit=max(min(vGem.z,1.)*.70*(1.-early),wave);
vec3 violet=vec3(.40,.19,.82),teal=vec3(.10,.59,.58),rose=vec3(.83,.24,.48);
vec3 tint=mix(violet,teal,smoothstep(.15,.65,vGem.x));tint=mix(tint,rose,smoothstep(.70,.95,vGem.x));
float edge=.42+.58*smoothstep(0.,.64,abs(dot(n,e))),tip=smoothstep(.72,.98,vL.y),core=.65+.35*sin(vL.y*3.14);
vec3 lamp=vec3(-1.6,7.0,1.2)-p;float fall=1./(1.+.095*dot(lamp,lamp));
vec3 dust=vec3(.19,.18,.20)*(.48+.73*face)+vec3(.37,.18,.08)*fall;
vec3 gem=tint*(.32+.91*face+core*.65)*edge+tint*tip*.30+vec3(.15,.10,.16)*core;
float wipe=early*exp(-abs(vL.y-.65-.035*sin(uT*.55))*mix(15.,5.,uLight))*.83*uLight;
vec3 c=mix(dust,gem,clamp(lit+wipe,0.,1.))+her(p,n)*.62+tint*uBeat*.035*lit;
gl_FragColor=vec4(c,1.);}`
const SKY_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`precision highp float; varying vec3 vP;uniform float uSky;void main(){if(uSky<.002)discard;vec3 n=normalize(vP);vec2 q=n.xz/max(.18,n.y);vec2 cell=floor(q*31.+.5);vec2 f=fract(q*31.+.5)-.5;
float star=(1.-smoothstep(.015,.065,length(f)))*step(.76,fract(sin(dot(cell,vec2(12.7,47.3)))*1387.1));vec3 c=vec3(.014,.023,.075)+star*vec3(.8,.66,.48);gl_FragColor=vec4(c*uSky,uSky);}`
// Latitudes measured from the eye of the stone. The opposing pole closes its back.
function* shell(THREE,inside){
 const p=[],ix=[],bands=[],N=72,M=34,C=new THREE.Vector3(0,CY,0),axis=new THREE.Vector3(0,-.515,.857).normalize(),up=new THREE.Vector3(0,axis.z,-axis.y),x=new THREE.Vector3(1,0,0),d=new THREE.Vector3();
 const a0=a=>1/Math.hypot(Math.cos(a)/.198,Math.sin(a)/.303)*(1-.18*Math.abs(Math.sin(a)*Math.cos(a)));
 const radius=(d,outer)=>outer?21+.57*Math.sin(d.x*11+d.z*7)*Math.sin(d.y*13)+.34*Math.sin(d.x*33+d.z*17)*Math.sin(d.y*25)+.5*d.x*d.y:18.8+.18*Math.sin(d.x*23+d.z*12)*Math.sin(d.y*17);
 const point=(j,i)=>{const a=i/N*TAU,t=mix(a0(a),Math.PI-.0001,j/M);d.copy(axis).multiplyScalar(Math.cos(t)).addScaledVector(x,Math.sin(t)*Math.cos(a)).addScaledVector(up,Math.sin(t)*Math.sin(a));return d.clone().multiplyScalar(radius(d,!inside)).add(C)};
 for(let j=0;j<=M;j++){for(let i=0;i<N;i++){const v=point(j,i);p.push(...v.toArray());bands.push(inside?2:0);}if(j%2===1)yield "stone rings";}
 const tri=(a,b,c,reverse)=>{if(reverse)ix.push(a,c,b);else ix.push(a,b,c)};
 for(let j=0;j<M;j++){for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=a+N,e=b+N;tri(a,c,b,inside);tri(b,c,e,inside);}if(j%3===2)yield "stone triangles";}
 // Make the lip as a closed, layered solid connecting the two curved surfaces.
 if(!inside){const start=p.length/3;for(let k=0;k<=6;k++){for(let i=0;i<N;i++){const a=i/N*TAU,t=a0(a);d.copy(axis).multiplyScalar(Math.cos(t)).addScaledVector(x,Math.sin(t)*Math.cos(a)).addScaledVector(up,Math.sin(t)*Math.sin(a));const r=mix(radius(d,true),radius(d,false),k/6);p.push(...d.clone().multiplyScalar(r).add(C).toArray());bands.push(.001+k/6*.999);}yield "agate band";}
 for(let k=0;k<6;k++)for(let i=0;i<N;i++){const a=start+k*N+i,b=start+k*N+(i+1)%N,c=a+N,e=b+N;tri(a,b,c,false);tri(b,e,c,false);}}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("aLevel",new THREE.Float32BufferAttribute(bands,1));g.setIndex(ix);g.computeVertexNormals();return g;
}
function crystal(THREE){const p=[],face=(a,b,c)=>p.push(...a,...b,...c),ring=(i,y,r)=>[Math.cos(i*TAU/6)*r,y,Math.sin(i*TAU/6)*r];for(let i=0;i<6;i++){const a=ring(i,0,1),b=ring(i+1,0,1),c=ring(i,.73,1),d=ring(i+1,.73,1);face(a,c,b);face(b,c,d);face(c,[0,1,0],d);face([0,0,0],a,b);}
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;}
export function* create({THREE,random,width,height}){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(56,width/Math.max(1,height),.25,600),things=[],keep=o=>(things.push(o),o),f=x=>({value:x}),by=V(0,4,9),her=createHer(THREE,{by,reach:5});
 const u={uT:f(0),uWave:f(0),uOpen:f(0),uSky:f(0),uLight:f(0),uBeat:f(0),...her.u};
 const material=(vs,fs,extra={})=>keep(new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,toneMapped:false,side:THREE.FrontSide,...extra}));
 const stone=material(STONE_V,STONE_F),gem=material(GEM_V,GEM_F);yield "programs";
 const outer=new THREE.Mesh(keep(yield* shell(THREE,false)),stone),inner=new THREE.Mesh(keep(yield* shell(THREE,true)),stone);
 outer.frustumCulled=inner.frustumCulled=false;scene.add(outer,inner);yield "shell";
 const g=crystal(THREE),m4=new THREE.Matrix4(),up=V(0,1,0),pos=V(),scale=V(),qt=Q(),axis=V(0,-.515,.857).normalize(); 
 const make=(rows)=>{const geo=keep(g.clone()),attr=new THREE.InstancedBufferAttribute(new Float32Array(rows.length*4),4);geo.setAttribute("aGem",attr);const mesh=new THREE.InstancedMesh(geo,gem,rows.length);mesh.frustumCulled=false;scene.add(mesh);for(let i=0;i<rows.length;i++){const r=rows[i];attr.setXYZW(i,...r.tint);m4.compose(r.p,r.q,r.s);mesh.setMatrixAt(i,m4);}mesh.instanceMatrix.needsUpdate=true;return mesh};
 const row=(p,dir,r,h,tint)=>({p,q:Q().setFromUnitVectors(up,dir.clone().normalize()),s:V(r,h,r),tint});
 const crystals=[],rim=[],centre=V(0,CY,0),d=V();
 for(let j=0;j<24;j++){const y=-.96+1.92*j/23,round=Math.round(74*Math.sqrt(1-y*y));for(let i=0;i<round;i++){const a=(i+.5*(j%2)+random()*.43)/round*TAU,dy=y+(random()-.5)*.045;
 d.set(Math.sin(a)*Math.sqrt(1-dy*dy),dy,Math.cos(a)*Math.sqrt(1-dy*dy));
 const p=d.clone().multiplyScalar(18.6).add(centre);if(d.dot(axis)>.91||p.y<-.8||(p.y>30&&Math.hypot(p.x,p.z)<8))continue;
 const h=2.5+3.1*random(),r=.42+.65*random();crystals.push(row(p,d.clone().negate().add(V((random()-.5)*.3,(random()-.5)*.2,(random()-.5)*.3)),r,h,[random(),random(),0,Math.min(.96,p.distanceTo(V(0,8,-4))*.024)]));}
 yield "crystal niches";}
 for(let i=0;i<34;i++){const a=i/34*TAU,t=1/Math.hypot(Math.cos(a)/.198,Math.sin(a)/.303),dy=V(0,axis.z,-axis.y),dir=axis.clone().multiplyScalar(Math.cos(t)).addScaledVector(V(1,0,0),Math.sin(t)*Math.cos(a)).addScaledVector(dy,Math.sin(t)*Math.sin(a));
 const p=dir.clone().multiplyScalar(19.15).add(centre);rim.push(row(p,axis.clone().sub(dir).multiplyScalar(2.3).addScaledVector(dir,-.7),.34+random()*.21,.65+random()*1.15,[random(),random(),.6,.2]));}yield "gate gems";
 const field=make(crystals);yield "crystal field";const lip=make(rim);yield "opening";
 const tall=row(V(.7,.2,-3.15),V(-.075,1,.035),2.9,12.8,[.12,.3,2,.03]),pillar=make([tall]);yield "the great crystal";
 const nearby=make([row(V(-4.25,-.7,6.0),V(.10,1,-.06),1.95,10.5,[.53,.2,0,.42]),row(V(4.3,-.6,4),V(-.2,1,0),1.5,8,[.83,.3,0,.30]),row(V(-4.5,-.7,-4),V(.23,1,.05),1.6,8,[.56,.4,0,.20]),row(V(3.6,-.6,-5.2),V(-.3,1,.1),1.8,9,[.85,.4,0,.22])]);yield "near crystal";
 // A natural ledge under the keeper and a low rough ground. No unbounded plane.
 const floorGeo=keep(new THREE.CylinderGeometry(1,1,1,48));const aa=new Float32Array(floorGeo.attributes.position.count);floorGeo.setAttribute("aLevel",new THREE.BufferAttribute(aa,1));const floor=new THREE.Mesh(floorGeo,stone);floor.position.set(0,-1.2,0);floor.scale.set(12,1,12);scene.add(floor);
 const ledge=new THREE.Mesh(floorGeo,stone);ledge.position.set(-1.75,3.25,-.65);ledge.scale.set(1.3,6.5,1.45);scene.add(ledge);yield "ledge";
 const folk=yield* createFolk(THREE,{count:1,seed:Math.floor(random()*1e8),kinds:[0],glow:false});keep(folk);scene.add(folk.group);folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;folk.uniforms.uSide.value.set(.6,.55,.8);folk.uniforms.uColour.value.set(1.25,.76,.37);folk.uniforms.uSky.value.set(.14,.12,.28);
 const clothGeo=keep(new THREE.BoxGeometry(.47,.48,.095)),clothLevel=new Float32Array(clothGeo.attributes.position.count).fill(.30);clothGeo.setAttribute("aLevel",new THREE.BufferAttribute(clothLevel,1));const cloth=new THREE.Mesh(clothGeo,stone);scene.add(cloth);
 const lantern=make([row(V(-2.25,6.55,.15),up,.22,.57,[.86,.3,1,0])]);yield "cloth and light";
 const sky=new THREE.Mesh(keep(new THREE.SphereGeometry(130,16,10)),material(SKY_V,SKY_F,{side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));sky.renderOrder=9;sky.visible=false;sky.frustumCulled=false;scene.add(sky);yield "night";
 let T=0,clock=-1,gone=-1,seen=0,beat=0,k=0,insideT=0,box=BOX.slice();const prev=V(),prevQ=Q(),aimQ=Q(),inv=Q(),off=V(),v=V(),aim=V(0,CY,0),look=V(),q=Q();
 const setBox=b=>{for(let i=0;i<6;i++)site.box[i]=b[i]};
 const configure=(e,own,open,she)=>{u.uOpen.value=sat(open)*(gone<0?1:1-ease(0,3.8,gone));u.uSky.value=u.uOpen.value*ease(.45,.95,u.uWave.value);sky.visible=u.uSky.value>.002;sky.position.copy(e.position);
 if(she){const a=u.uHerAt.value;a.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),mix(1.1,her.radius,own));u.uHerLight.value.w=1/Math.max(.01,a.w*her.reach)**2;}else{u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,her.radius*her.here);u.uHerLight.value.w=1/Math.max(.01,her.radius*her.reach)**2;}
 };
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.20,see(e,own,open,she){
 if(own<1&&gone<0&&clock>=0&&seen>.5&&own<seen-1e-5)gone=0;if(she||own<1)seen=own;
 if(own<1&&gone>=0){prev.copy(e.position);prevQ.copy(e.quaternion);const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(9.3,12.1,gone)),fit=23*e.projectionMatrix.elements[0]/.70+23;
 e.position.z+=86*fly;e.position.y+=5*fly;e.position.x*=1-hold;e.position.y=mix(e.position.y,15,hold);e.position.z=mix(e.position.z,Math.max(100,fit),hold);e.lookAt(aim);aimQ.copy(e.quaternion);e.quaternion.copy(prevQ).slerp(aimQ,hold);e.updateMatrixWorld();off.copy(e.position).sub(prev);inv.copy(e.quaternion).invert();box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(let i=0;i<8;i++){v.set(BOX[i&1?3:0],BOX[i&2?4:1],BOX[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(prevQ).add(prev);for(let j=0;j<3;j++){box[j]=Math.min(box[j],v.getComponent(j),BOX[j]-off.getComponent(j));box[j+3]=Math.max(box[j+3],v.getComponent(j),BOX[j+3]-off.getComponent(j));}}setBox(box);
 }else if(gone<0)setBox(BOX);configure(e,own,open,she);
 }};
 return {scene,eye,place:site,resize(w,h){width=w;height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();},step({dt,music:m,her:h}){
 dt=Math.min(.05,Math.max(0,dt||0));T+=dt;m??={};if(clock<0&&((m.release??0)>.15||(m.after??0)>.5))clock=0;if(clock>=0)clock+=dt;if(gone>=0)gone+=dt;beat+=(sat(m.hitKick)-beat)*Math.min(1,dt*5);k=clock<0?0:soft(.1,6.0,clock);const contract=gone<0?0:ease(.3,3.8,gone),b=k*(1-contract);
 u.uT.value=T;u.uWave.value=clock<0?0:1.55*ease(.2,6.3,clock);if(seen>.5&&gone<0)insideT+=dt;u.uLight.value=ease(0,9,insideT);u.uBeat.value=beat;
 pos.copy(tall.p);scale.set(mix(2.9,4.2,b),mix(12.8,20.0,b),mix(2.9,4.2,b));m4.compose(pos,tall.q,scale);pillar.setMatrixAt(0,m4);pillar.instanceMatrix.needsUpdate=true;
 eye.position.set(mix(.15*Math.sin(T*.23),.18*Math.sin(T*.11),k),mix(4.2,8.0,k),mix(12.5,15.3,k));look.set(0,mix(7.0,16.5,k),mix(-4.5,-4.0,k));eye.fov=mix(56,82,k);eye.updateProjectionMatrix();eye.lookAt(look);eye.updateMatrixWorld();by.set(0,mix(3.5,6,k),mix(8,8.5,k));her.step(h,eye,dt);
 const walk=ease(1.8,5.5,clock);folk.set(0,{at:[-1.75-.35*walk,6.51,-.6+.45*walk],turn:mix(2.2,.05,walk),tall:2.0,act:clock<1.5?"wave":"look up",pixels:160,show:1,coat:[.23,.12,.15],lamp:0});folk.high.value=height*.5;folk.step(T);
 const a=folk.data,at=7*12;cloth.position.set(a[at]*(-.104)+a[at+1]*.478+a[at+3],a[at+4]*(-.104)+a[at+5]*.478+a[at+7],a[at+8]*(-.104)+a[at+9]*.478+a[at+11]);cloth.rotation.set(0,.65,.22*Math.sin(T*1.5));cloth.scale.setScalar(1-ease(1.5,3,clock));cloth.visible=cloth.scale.x>.001;
 configure(eye,1,1,null);if(gone<0)setBox(BOX);
 },dispose(){for(const o of things)o.dispose?.();}};
}
