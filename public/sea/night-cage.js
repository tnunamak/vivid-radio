// A little moon held in a gilt bird cage. On the release the bars remember the tree they came from.
import {createHer, HER, ALONE} from "./night-her.js"
export const about = {name:"cage", says:"a moon is let out of its golden cage, and the bars become the branches of a willow"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)), mix=(a,b,k)=>a+(b-a)*k, ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(10+k*(-15+6*k))}
const TAU=2*Math.PI, SHUT=[-16,-4,-16,16,40.2,21], WIDE=[-18,-4,-18,18,43,21]
const VERT=`
attribute vec3 aTo,aNor; uniform float uMorph,uSway,uT; varying vec3 vP,vN,vC;
void main(){
 vec3 p=position,n=normal;
 #ifdef MORPH
 p=mix(p,aTo,uMorph); n=normalize(mix(n,aNor,uMorph)+vec3(.00001)); p.x+=uSway*sin(uT*.53+p.y*.22+p.z*.12)*(1.-smoothstep(5.,31.,p.y));
 #endif
 vec4 q=vec4(p,1.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
 #endif
 q=modelMatrix*q; vP=q.xyz;vN=normalize(mat3(modelMatrix)*n);vC=color;
 gl_Position=projectionMatrix*viewMatrix*q;
}`
const SOLID=HER+`
uniform vec3 uMoon; uniform float uBloom; varying vec3 vP,vN,vC;
void main(){vec3 n=normalize(vN),d=uMoon-vP;float r=dot(d,d); vec3 l=d*inversesqrt(r+.01);
 vec3 e=normalize(cameraPosition-vP),h=normalize(l+e+vec3(.0001));
 float lit=max(dot(n,l),0.), rim=pow(max(1.-max(dot(n,e),0.),0.),2.);
 float warm=1./(1.+r*.0035), grain=.91+.09*sin(vP.y*11.+sin(vP.x*7.)*2.+vP.z*9.);
 vec3 fill=vec3(.21,.28,.43)*(.25+.4*max(dot(n,normalize(vec3(-.5,.8,.4))),0.));
 vec3 c=vC*(fill+vec3(1.,.73,.36)*(lit*.95+.24)*warm+vec3(.39,.49,.73)*(.12+.3*uBloom)+her(vP,n))*grain;
 c+=vec3(.92,.66,.28)*pow(max(dot(n,h),0.),24.)*warm*.72+vC*rim*.07;
 gl_FragColor=vec4(c,1.);
}`
const MOON=`varying vec3 vP,vN,vC; void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float face=max(dot(n,e),0.);
 float a=sin(n.x*13.+n.z*7.+sin(n.y*9.)),b=sin(n.y*19.-n.x*11.+sin(n.z*16.));
 float sea=smoothstep(-.6,.75,a*.65+b*.35),crater=.5+.5*sin(n.z*33.+n.x*28.+n.y*19.);
 vec3 c=mix(vec3(.42,.48,.57),vec3(.96,.91,.76),sea)*(.72+.20*crater+.20*face)*mix(.43,1.,smoothstep(0.,.65,face));
 gl_FragColor=vec4(c*(1.15+.8*face),1.);
}`
const GROUND=HER+`uniform float uOpen,uBloom,uT,uPond,uMeadow;uniform vec3 uMoon; varying vec3 vP,vN,vC;
void main(){if(uOpen<.002) discard;vec2 q=vP.xz;float d=length(q);float a=uOpen*mix(1.,uBloom,uMeadow);if(uPond<.5) a*=1.-smoothstep(85.,110.,d);if(a<.002)discard;
 vec3 c;float k=1./(1.+dot(uMoon-vP,uMoon-vP)*.0025);
 if(uPond>.5){float waves=sin(q.x*5.+sin(q.y*4.+uT*.35))+sin(q.y*8.+uT*.5);float spot=exp(-dot(q-vec2(0.,-1.),q-vec2(0.,-1.))*.065);c=vec3(.022,.047,.074)+spot*vec3(.42,.46,.50)*(.76+.18*waves);}
 else{vec2 tiles=abs(fract(q/1.7)-.5);float seam=smoothstep(.43,.49,max(tiles.x,tiles.y));float wear=.86+.14*sin(q.x*3.+sin(q.y*4.));vec3 stone=mix(vec3(.19,.15,.105)*wear,vec3(.037,.033,.032),seam);float tips=.5+.5*sin(q.x*7.+q.y*11.+sin(q.y*2.));c=mix(stone,vec3(.04,.105,.085)*(.65+.35*tips),uBloom);c*=.33+.67*k; c+=c*her(vP,vec3(0.,1.,0.));}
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
export function* create({THREE, random, width, height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(50,width/Math.max(1,height),.2,600),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),owned=[],v=value=>({value});
 const her=createHer(THREE,{tall:1.4,reach:7}),u={...her.u,uMoon:v(V(0,8,-2)),uT:v(0),uMorph:v(0),uSway:v(0),uBloom:v(0),uOpen:v(1),uPond:v(0),uMeadow:v(0)};
 const gold=[.78,.45,.12],pale=[.92,.68,.27],dark=[.25,.13,.052],coat=[.085,.11,.14],skin=[.53,.36,.25];
 const mat=(fragment=SOLID,uniforms=u,more={})=>{const m=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:fragment,uniforms,vertexColors:true,toneMapped:false,side:THREE.FrontSide,...more});owned.push(m);return m};
 const solid=mat(),bend=mat(SOLID,u,{defines:{MORPH:1}}),moonMat=mat(MOON),over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
 const groundOver={...over,depthWrite:true},groundMat=mat(GROUND,u,groundOver),meadowMat=mat(GROUND,{...u,uMeadow:v(1)},groundOver),pondMat=mat(GROUND,{...u,uPond:v(1)},groundOver),skyMat=mat(SKY,u,{...over,side:THREE.BackSide});
 const mesh=(g,c,m=solid,parent=scene)=>{if(!g.attributes.color){const a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i++)a[i]=c[i%3];g.setAttribute("color",new THREE.BufferAttribute(a,3));}const o=new THREE.Mesh(g,m);o.frustumCulled=false;parent.add(o);owned.push(g);return o};
 const lathe=(rows,c,parent=scene)=>mesh(new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),28),c,solid,parent);
 const torus=(r,t,y,c,parent=scene)=>{const a=mesh(new THREE.TorusGeometry(r,t,8,64),c,solid,parent);a.rotation.x=Math.PI/2;a.position.y=y;return a};
 const sphere=(r,x,y,z,c,m=solid,parent=scene)=>{const a=mesh(new THREE.SphereGeometry(r,20,12),c,m,parent);a.position.set(x,y,z);return a};
 const polar=(r,y,a)=>V(r*Math.sin(a),y,r*Math.cos(a));
 yield "materials";const plinth=lathe([[.01,-3.8],[9,-3.8],[13.4,-3.3],[14,-2.65],[13.7,-2.15],[13,-1.9],[.01,-1.9]],dark);
 yield "plinth";const hoops=[];for(const [r,t,y,c] of [[13.2,.38,-1.8,gold],[13.15,.24,9.1,gold],[13.1,.22,20,pale]]){hoops.push(torus(r,t,y,c));yield "hoop";}
 const top=torus(2.15,.34,37.6,pale);top.rotation.x=0; const cap=lathe([[.04,33],[2.1,33],[2.7,34],[1.2,35.8],[.1,36.1]],pale);
 const bars=[];for(let i=0;i<38;i++){const a=i*TAU/38;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.29)continue;
  const closed=s=>{const y=34-35.9*s,r=s<.40?13.1*Math.sin(Math.PI*.5*s/.40):13.1;return polar(r,y,a)};
  const open=s=>polar(2+15.1*Math.sin(s*1.60),34-34.5*s+4*Math.sin(s*Math.PI),a+.16*Math.sin(s*Math.PI));
  bars.push([closed,open,.18,i%3?pale:gold,.25]);}
 const barMesh=mesh(yield* wires(THREE,bars),gold,bend);yield "bars";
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
 const trunk=lathe([[.02,-1.9],[2,-1.9],[1.15,2],[.75,9],[.55,18],[.85,28],[.08,34]],dark);trunk.position.z=-.7;trunk.scale.setScalar(.001);trunk.visible=false;yield "perch";
 const moon=sphere(2.7,0,8,-2,[1,1,1],moonMat);yield "moon";
 const bowl=lathe([[.01,-1.8],[4.8,-1.8],[5,-1.6],[4.7,-1.25],[4.3,-1.2],[4.3,-1.55],[.01,-1.55]],gold);bowl.position.z=-4.6;
 const pond=mesh(new THREE.CircleGeometry(4.35,48),gold,pondMat);pond.rotation.x=-Math.PI/2;pond.position.set(0,-1.42,-4.6);pond.renderOrder=4;
 const tiles=mesh(new THREE.CircleGeometry(13,64),dark,groundMat);tiles.rotation.x=-Math.PI/2;tiles.position.y=-1.86;tiles.renderOrder=3;
 const meadow=mesh(new THREE.CircleGeometry(110,64),dark,meadowMat);meadow.rotation.x=-Math.PI/2;meadow.position.y=-1.95;meadow.renderOrder=2;
 const sky=mesh(new THREE.SphereGeometry(220,28,16),[1,1,1],skyMat);sky.renderOrder=9;yield "bowl and meadow";
 // Human proportions; separate continuous coat, neck/head and tapered arms, with a real seated/standing articulation.
 const man=new THREE.Group();man.position.set(-2.7,-1.85,2.5);scene.add(man);man.rotation.y=.32;
 const torso=new THREE.Group();man.add(torso);const body=lathe([[.01,0],[.43,0],[.39,.25],[.28,.64],[.27,.95],[.36,1.28],[.29,1.43],[.13,1.48],[.01,1.48]],coat,torso);
 const neck=sphere(.13,0,1.52,0,skin,solid,torso);neck.scale.y=1.28;const head=sphere(.23,0,1.79,0,skin,solid,torso);head.scale.set(.89,1.15,.92);const hair=sphere(.235,0,1.88,-.035,dark,solid,torso);hair.scale.set(.93,.72,.94);
 const limb=(parent,a,b,r1,r2,c)=>{const d=V(...b).sub(V(...a)),o=mesh(new THREE.CylinderGeometry(r2,r1,d.length(),9,1),c,solid,parent);o.position.copy(V(...a).add(V(...b)).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o};
 const arms=[],legs=[];for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*.31,1.30,0);torso.add(arm);limb(arm,[0,0,0],[side*.16,-.37,.03],.14,.115,coat);limb(arm,[side*.16,-.37,.03],[side*.25,-.59,-.23],.115,.08,coat);sphere(.085,side*.25,-.6,-.29,skin,solid,arm);arms.push(arm);
 const leg=new THREE.Group();leg.position.set(side*.16,.08,0);man.add(leg);limb(leg,[0,0,0],[0,-.42,.03],.14,.12,coat);limb(leg,[0,-.42,.03],[0,-.87,.08],.12,.1,dark);const shoe=sphere(.14,0,-.88,.17,dark,solid,leg);shoe.scale.set(.9,.65,1.65);legs.push(leg);}
 // Each rigid joint is one draw. Bake its little pieces in its own local frame, not its animated world pose.
 const join=parent=>{const pos=[],nor=[],col=[],idx=[],p=V(),n=V(),nm=new THREE.Matrix3();for(const o of [...parent.children]){if(!o.isMesh)continue;o.updateMatrix();nm.getNormalMatrix(o.matrix);const g=o.geometry,o1=pos.length/3,a=g.attributes.position,b=g.attributes.normal,c=g.attributes.color;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrix);n.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();pos.push(...p.toArray());nor.push(...n.toArray());col.push(c.getX(i),c.getY(i),c.getZ(i));}for(let i=0;i<g.index.count;i++)idx.push(o1+g.index.getX(i));parent.remove(o);}if(!idx.length)return;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);mesh(g,coat,solid,parent);};
 for(const joint of [torso,...arms,...legs]){join(joint);yield "joint";}
 const stool=lathe([[.02,-1.86],[.48,-1.86],[.37,-1.76],[.25,-1.47],[.48,-1.39],[.5,-1.30],[.01,-1.30]],dark);stool.position.set(-2.7,0,2.5);yield "person";
 // Leaves and birds, little pieces of metal at the crossing points; one batch per kind.
 const icon=new THREE.SphereGeometry(1,8,5),icons=[],birds=[];for(let i=0;i<130;i++){const a=TAU*i/130,y=i%2?9.65:20.1;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.34&&y<11)continue;(i%11===0?birds:icons).push([13.1*Math.sin(a),y,13.1*Math.cos(a),a]);}
 const leaf=mesh(icon,pale);scene.remove(leaf);const foliage=new THREE.InstancedMesh(icon,solid,icons.length);scene.add(foliage);foliage.frustumCulled=false;const dummy=new THREE.Object3D();
 for(let i=0;i<icons.length;i++){const [x,y,z,a]=icons[i];dummy.position.set(x,y,z);dummy.rotation.set(.5*Math.sin(a*9),a,.62);dummy.scale.set(.3,.73,.1);dummy.updateMatrix();foliage.setMatrixAt(i,dummy.matrix);}yield "metal leaves";
 const bird=new THREE.Group();const bb=sphere(.36,0,0,0,pale,solid,bird);bb.scale.set(.62,.8,1.35);sphere(.19,0,.22,.34,pale,solid,bird);const beak=mesh(new THREE.ConeGeometry(.09,.23,5),gold,solid,bird);beak.rotation.x=Math.PI/2;beak.position.set(0,.19,.56);for(const sign of [-1,1]){const wing=sphere(.44,sign*.32,.08,-.07,gold,solid,bird);wing.scale.set(1.6,.11,.55);wing.rotation.z=sign*.42;}
 const tail=sphere(.39,0,.03,-.43,gold,solid,bird);tail.scale.set(.42,.14,1.25);join(bird);const littleBirds=new THREE.InstancedMesh(bird.children[0].geometry,solid,birds.length);scene.add(littleBirds);littleBirds.frustumCulled=false;for(let i=0;i<birds.length;i++){const [x,y,z,a]=birds[i];dummy.position.set(x,y,z);dummy.rotation.set(0,a+.7,0);dummy.scale.setScalar(1);dummy.updateMatrix();littleBirds.setMatrixAt(i,dummy.matrix);}yield "metal birds";
 // Fine branches are a separate interior-only canopy. A dozen layers of line-work, but actual opaque tubes, not blended sheets.
 const canopy=[];for(let group=0;group<6;group++){const list=[];for(let i=0;i<196;i++){const a=TAU*random(),spread=14+61*random(),drop=15+26*random(),phase=random(),r=.035+.035*random();
   const f=s=>polar(1.8+spread*Math.sin(s*1.68),33-drop*s+5*Math.sin(s*Math.PI),a+.16*phase*s);const folded=s=>polar(.1+.8*s,33-.8*s,a);list.push([folded,f,.001,phase>.5?pale:gold,r]);}
  const m=mesh(yield* wires(THREE,list,5,4),gold,bend);m.visible=false;canopy.push(m);yield "fine boughs";}
 const distant=new THREE.Group();scene.add(distant);const farWires=[],farMoons=[];for(let i=0;i<7;i++){const a=TAU*(i+.7)/7,r=58+10*random(),x=r*Math.sin(a),z=r*Math.cos(a);farMoons.push([x,8.1,z]);const t=s=>V(x,-1.9+23*s,z);farWires.push([t,t,.5,dark,.5]);for(let j=0;j<13;j++){const th=TAU*j/13, f=s=>polar(.1+9*Math.sin(s*1.7),21.1-19*s+3*Math.sin(s*Math.PI),th).add(V(x,0,z));farWires.push([f,f,.16,pale,.16]);}}
 mesh(yield* wires(THREE,farWires,7,5),gold,solid,distant);const fmGeo=new THREE.SphereGeometry(2.1,16,10),fm0=mesh(fmGeo,[1,1,1],moonMat);scene.remove(fm0);const fm=new THREE.InstancedMesh(fmGeo,moonMat,farMoons.length);distant.add(fm);for(let i=0;i<farMoons.length;i++){dummy.position.set(...farMoons[i]);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();fm.setMatrixAt(i,dummy.matrix);}distant.visible=false;yield "distant willows";
 // Feathers around the pond, laid on the floor, not floating planes.
 const featherGeo=new THREE.SphereGeometry(1,8,5);const f0=mesh(featherGeo,[.56,.48,.34]);scene.remove(f0);const feathers=new THREE.InstancedMesh(featherGeo,solid,36);scene.add(feathers);
 for(let i=0;i<36;i++){const a=TAU*random(),r=5.4+4*random();dummy.position.set(Math.sin(a)*r,-1.72,-2+Math.cos(a)*r);dummy.rotation.set(0,a,0);dummy.scale.set(.18,.035,.64);dummy.updateMatrix();feathers.setMatrixAt(i,dummy.matrix);}yield "feathers";
 let T=0,release=-1,gone=-1,seenOwn=0,bloom=0,pulse=0,close=0,frameHer=ALONE;const target=V(0,18,0),before=V(),originalQ=new THREE.Quaternion(),delta=V(),corner=V(),inv=new THREE.Quaternion();
 const site={gate:[0,3.2,13.15],box:SHUT.slice(),stay:false,glow:.2,see(e,own,open,she){
  if(release>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own;
  const inside=open*(1-ease(.2,3.8,gone));u.uOpen.value=inside;tiles.visible=pond.visible=inside>.002;sky.visible=inside>.002;meadow.visible=inside>.002&&bloom>.002;canopy.forEach(m=>m.visible=inside>.01&&bloom>.015);distant.visible=inside>.01&&bloom>.015;distant.scale.setScalar(Math.max(.001,bloom));
  if(own<1&&gone>=0){before.copy(e.position);originalQ.copy(e.quaternion);const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone));e.position.z+=98*fly;e.position.y+=7*fly;e.position.x*=1-hold;const saved=e.quaternion.clone();e.lookAt(target);e.quaternion.slerp(saved,1-ease(0,3,gone)*(1-ease(9.2,10.8,gone)));e.updateMatrixWorld();
   // Compensate the sea's pre-draw crop in its unmodified reference frame, including the re-aim.
   inv.copy(e.quaternion).invert();const box=site.box;for(let i=0;i<3;i++){box[i]=Infinity;box[i+3]=-Infinity;}
   for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inv).applyQuaternion(originalQ).add(before);for(let j=0;j<3;j++){const x=corner.getComponent(j);box[j]=Math.min(box[j],x);box[j+3]=Math.max(box[j+3],x);}}
  }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=mix(SHUT[i],WIDE[i],bloom);}
  her.step(frameHer,e,0);
 }};
 function pose(){bloom=ease(.15,5.3,release);close=ease(.3,3.8,gone);u.uBloom.value=bloom;u.uMorph.value=bloom;u.uSway.value=(.18+.04*pulse)*bloom;u.uT.value=T;
  const wide=bloom*(1-close);moon.position.set(0,mix(8,32,bloom)+wide*23,-2-wide*25);moon.scale.setScalar(1+bloom*1.1+wide*3.2);u.uMoon.value.copy(moon.position);
  cap.position.y=-1.2*bloom;
  top.position.y=37.6-2*bloom;
  for(let i=0;i<hoops.length;i++){const o=hoops[i];o.visible=i===0||bloom<.995;o.scale.setScalar(i===0?1:Math.max(.001,1-bloom));}
  lintel.visible=bloom<.99;lintel.scale.setScalar(Math.max(.001,1-bloom));door.scale.setScalar(Math.max(.001,1-bloom));door.visible=bloom<.995;foliage.visible=littleBirds.visible=bloom<.995;foliage.scale.setScalar(Math.max(.001,1-bloom));littleBirds.scale.copy(foliage.scale);
  trunk.scale.setScalar(Math.max(.001,bloom));trunk.visible=bloom>.002;perch.visible=bloom<.995;perch.scale.setScalar(Math.max(.001,1-bloom));
  const stand=ease(.35,3.8,release);man.position.y=mix(-1.27,-.94,stand);torso.position.y=mix(.02,0,stand);torso.rotation.x=-.24*(1-stand)+.04*Math.sin(T*.55)*stand;
  for(let i=0;i<2;i++){legs[i].rotation.x=-1.20*(1-stand);arms[i].rotation.z=(i?1:-1)*mix(.14,1.05,stand);arms[i].rotation.x=mix(.25,1.12,stand);}
  const drift=wide*.5*Math.sin(T*.20);eye.position.set(drift,mix(3.2,6.2,bloom),7.1+wide*6);eye.lookAt(0,mix(6.4,20,bloom),mix(-3,-13,bloom));eye.updateMatrixWorld();
 }
 pose();site.see(eye,1,1);yield "ready";
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*3);if(release<0&&(m.release>.15||m.after>.5))release=0;if(release>=0)release+=dt;if(gone>=0)gone+=dt;frameHer=h??ALONE;pose();site.see(eye,1,1);her.step(h,eye,dt);},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();},dispose(){for(const x of owned)x.dispose();}};
}
