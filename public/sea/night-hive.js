// A woven skep in the dark, then the honeycomb of little lives. Every window is one opaque hexagon, not layers of fog.
import {createHer, HER} from "./night-her.js"
export const about={name:"hive",says:"a golden straw hive whose honeycomb opens into a night sky of tiny inhabited worlds"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},mix=(a,b,k)=>a+(b-a)*k,TAU=2*Math.PI
const GATE=[0,3,14],BOX=[-21,-4,-19,21,40,17]
const VERT=`varying vec3 p,n,w;void main(){vec4 a=vec4(position,1.);vec3 N=normal;
#ifdef USE_INSTANCING
a=instanceMatrix*a;N=mat3(instanceMatrix)*N;
#endif
p=position;vec4 b=modelMatrix*a;w=b.xyz;n=normalize(mat3(modelMatrix)*N);gl_Position=projectionMatrix*viewMatrix*b;}`
const STRAW=`varying vec3 p,n,w;uniform vec3 uColor;uniform float uBraid,uEm; ${HER}
void main(){vec3 N=normalize(n),E=normalize(cameraPosition-w);
float a=atan(p.x,p.z),row=p.y*3.6;float braid=.68+.32*sin(31.*a+3.*sin(row*.5));
float cord=.54+.46*smoothstep(-.75,.6,cos(row));float k=.3+.65*max(dot(N,normalize(vec3(-.52,.7,.45))),0.);
float rim=pow(max(1.-abs(dot(E,N)),0.),2.);float amber=.22+.22*sin(row*.28+a*3.);
vec3 c=uColor*(k*mix(1.,braid*cord,uBraid)+uEm+rim*.22+amber*.38*uBraid)+uColor*her(w,N);
gl_FragColor=vec4(c,1.);}`
const CELLS_V=`attribute float cell;varying float id;varying vec2 q;void main(){id=cell;q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
const CELLS_F=`varying float id;varying vec2 q;uniform float uReveal,uT;
float box(vec2 p,vec2 r){vec2 a=abs(p)-r;return 1.-smoothstep(-.02,.02,max(a.x,a.y));}
float disc(vec2 p,float r){return 1.-smoothstep(r-.015,r+.015,length(p));}
void main(){vec2 p=q;float hex=max(abs(p.x)*.866+abs(p.y)*.5,abs(p.y));if(hex>.866)discard;
float frame=smoothstep(.65,.71,hex);float side=.44+.56*smoothstep(-.8,.8,p.y);float reveal=smoothstep(fract(id*.071)*.7,fract(id*.071)*.7+.23,uReveal);
vec3 wax=mix(vec3(.15,.058,.028),vec3(.94,.57,.16),side);vec3 c=vec3(.08,.042,.028);float k=mod(id,8.);
if(k<.5){c=mix(vec3(.055,.12,.10),vec3(.18,.32,.19),p.y+.5);c+=vec3(.16,.28,.20)*disc(p-vec2(-.33,.03),.27);c+=vec3(.15,.19,.12)*disc(p-vec2(.32,-.08),.22);float drip=step(.92,fract((p.x+p.y*.16)*13.+uT*.3));c+=vec3(.30,.40,.50)*drip*.21;}
else if(k<1.5){c=vec3(.15,.075,.032);c+=vec3(.35,.19,.09)*box(p-vec2(0.,-.3),vec2(.62,.12));c+=vec3(.97,.48,.12)*box(p-vec2(.1,.22),vec2(.25,.25));c-=vec3(.3,.2,.08)*box(p-vec2(.1,.22),vec2(.018,.26));}
else if(k<2.5){c=mix(vec3(.18,.29,.46),vec3(.67,.75,.83),step(p.y,-.16));c+=vec3(.14,.17,.26)*box(p-vec2(-.42,.02),vec2(.15,.34));c+=vec3(.14,.17,.26)*box(p-vec2(.38,.04),vec2(.17,.39));c+=vec3(.36,.29,.12)*disc(p-vec2(.38,.16),.065);}
else if(k<3.5){c=mix(vec3(.07,.12,.24),vec3(.30,.20,.29),step(0.,p.y));c+=vec3(.78,.44,.19)*disc(p-vec2(.32,.28),.15);c+=vec3(.15,.14,.13)*step(abs(sin(p.y*26.+p.x*3.)),.1)*step(p.y,0.);}
else if(k<4.5){c=vec3(.16,.08,.06);c+=vec3(.40,.20,.12)*box(p-vec2(-.34,.07),vec2(.23,.6));c+=vec3(.74,.45,.23)*disc(p-vec2(.16,.08),.13);c+=vec3(.71,.55,.34)*box(p-vec2(.16,-.13),vec2(.23,.11));}
else if(k<5.5){c=vec3(.08,.11,.21);c+=vec3(.72,.55,.24)*disc(p-vec2(.15,.18),.27);c+=vec3(.19,.12,.23)*box(p-vec2(-.48,-.21),vec2(.19,.19));}
else if(k<6.5){c=vec3(.16,.065,.10);c+=vec3(.61,.30,.26)*disc(p-vec2(.0,.04),.31);c-=vec3(.28,.12,.16)*disc(p-vec2(.03,.07),.18);c+=vec3(.21,.18,.1)*box(p-vec2(0.,-.38),vec2(.4,.07));}
else{c=vec3(.035,.10,.14);c+=vec3(.17,.44,.45)*disc(p-vec2(-.22,.26),.11);c+=vec3(.21,.36,.27)*box(p-vec2(.15,-.25),vec2(.34,.13));}
vec3 closed=mix(vec3(.19,.09,.025),vec3(.57,.31,.11),side);c=mix(closed,c*1.15+vec3(.06,.025,.005),reveal);
gl_FragColor=vec4(mix(c,wax,frame),1.);}`
export function* create({THREE,random,width,height}){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,1300),her=createHer(THREE,{tall:1.3}),owned=new Set(),shell=new THREE.Group(),inner=new THREE.Group();scene.add(shell,inner);
 const keep=o=>(owned.add(o),o),paint=(c,b=0,e=0)=>keep(new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:STRAW,uniforms:{...her.u,uColor:{value:new THREE.Color(c)},uBraid:{value:b},uEm:{value:e}},toneMapped:false})),wood=paint(0x6b3c20,1),straw=paint(0xe2a857,1,.05),wax=paint(0xffc36c,.24,.14),dark=paint(0x332027),amber=paint(0xb86527,.25,.52),gold=paint(0xffb659,.05,1.2),rose=paint(0xc38f95,.02,.25),skin=paint(0xac865e),coat=paint(0x513846);
 yield "materials";
 const mesh=(g,m,pa,x=0,y=0,z=0)=>{const o=new THREE.Mesh(keep(g),m);o.position.set(x,y,z);pa.add(o);return o},box=(a,b,c,m,pa,x,y,z)=>mesh(new THREE.BoxGeometry(a,b,c),m,pa,x,y,z),ball=(r,m,pa,x,y,z)=>mesh(new THREE.SphereGeometry(r,10,8),m,pa,x,y,z),dummy=new THREE.Object3D();
 const tube=(points,r)=>{const p=[],n=[],idx=[];for(let i=0;i<points.length;i++){const t=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize(),u=V(0,0,1).cross(t).normalize(),v=t.clone().cross(u).normalize();for(let j=0;j<6;j++){const a=j*TAU/6,d=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));p.push(points[i].x+d.x*r,points[i].y+d.y*r,points[i].z+d.z*r);n.push(d.x,d.y,d.z);if(i){const l=(i-1)*6+j,b=(i-1)*6+(j+1)%6;idx.push(l,b,b+6,l,b+6,l+6)}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(idx);return g};
 const inst=(g,m,pa,items)=>{const o=new THREE.InstancedMesh(keep(g),m,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a=0]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,a);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}pa.add(o);return o};
 // The straw dome has a continuous curved path around a true hole: the edges are separate vertices following the doorway, not a flat mask.
 const rows=40,cols=52,pts=[],normals=[],ix=[];const radius=y=>{const k=sat((y+2)/34);return Math.max(.07,15.2*Math.pow(Math.max(0,1-k*k),.6))*(.94+.06*Math.sin(Math.PI*k))+.17*Math.sin(y*3.6)};for(let i=0;i<=rows;i++){const y=-2+34*i/rows,k=(y+2)/34,r=Math.max(.04,radius(y)),slope=(radius(y+.04)-radius(y-.04))/.08,opening=y<8.2?(y<3.2?4.2:4.2*Math.sqrt(Math.max(0,1-((y-3.2)/5)**2))):0;const start=Math.asin(Math.min(.96,opening/r));for(let j=0;j<=cols;j++){const a=start+(TAU-2*start)*j/cols;pts.push(r*Math.sin(a),y,r*Math.cos(a));const inv=1/Math.hypot(1,slope);normals.push(Math.sin(a)*inv,-slope*inv,Math.cos(a)*inv)}if(i%5===0)yield "woven rows";}
 for(let i=0;i<rows;i++){for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;ix.push(a,a+1,b+1,a,b+1,b)}if(i%8===0)yield "weave indices"}
 const geom=new THREE.BufferGeometry();geom.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));geom.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));geom.setIndex(ix);mesh(geom,straw,shell);yield "dome";
 const floor=mesh(new THREE.CylinderGeometry(14.4,13.8,.7,48),wood,shell,0,-2.1,0);yield "floor";
 const foot=mesh(new THREE.TorusGeometry(14.3,.5,6,48),wax,shell,0,-1.6,0);foot.rotation.x=Math.PI/2;yield "foot";
 const pt=(x,y)=>V(x,y,14.5-.05*Math.max(0,y-2)),archPoints=[pt(-4.2,-1.7),pt(-4.2,.8),pt(-4.2,3.2)];for(let i=1;i<12;i++){let a=Math.PI-i*Math.PI/12;archPoints.push(pt(4.2*Math.cos(a),3.2+5*Math.sin(a)))}archPoints.push(pt(4.2,3.2),pt(4.2,.8),pt(4.2,-1.7));yield "flight arch path";
 mesh(tube(archPoints,.65),wax,shell);yield "flight lip";
 const small=inst(new THREE.SphereGeometry(1,9,6),amber,shell,[[-7,4,11,.66,3.8,.55],[5.9,3.8,12,.55,2,.54],[10,1,9,.8,2.3,.8],[.6,12,11,.6,3.6,.45],[-4.5,16,9,.52,2,.48]]);yield "honey tears";
 const branchPath=[V(-20,35,-5),V(-10,35.5,-4),V(0,36,-3),V(11,37,-2),V(20,38,-4)];mesh(tube(branchPath,.85),wood,shell);yield "branch";
 const tie=box(.54,4.5,.6,wood,shell,0,34,0);const blooms=[];for(let i=0;i<25;i++){const x=-18+36*i/24,y=35.6+(x+18)*.06;blooms.push([x,y+.4+random(),-4+(random()-.5)*3,.65,.32,.64])}inst(new THREE.SphereGeometry(1,8,6),rose,shell,blooms);yield "blossom";
 const bees=new THREE.Group();shell.add(bees);const beeBody=inst(new THREE.SphereGeometry(1,10,8),gold,bees,[[-15,7,3,.8,.55,.55],[11,14,7,.7,.5,.5],[8,21,6,.6,.47,.47]]);inst(new THREE.SphereGeometry(1,6,5),dark,bees,[[-15.3,7,3,.24,.55,.55],[10.7,14,7,.23,.48,.49],[7.7,21,6,.18,.45,.47]]);inst(new THREE.SphereGeometry(1,8,6),wax,bees,[[-15,7.5,3.55,.6,.12,.5],[-15,7.5,2.45,.6,.12,.5],[11,14.45,7.5,.5,.12,.5],[11,14.45,6.5,.5,.12,.5],[8,21.4,6.48,.45,.1,.45],[8,21.4,5.52,.45,.1,.45]]);yield "dream bees";
 // Warm depth through the lip. A hollow ring and two lamps give the opening real things.
 const entryHall=new THREE.Group();shell.add(entryHall);const rear=mesh(new THREE.TorusGeometry(5.3,.55,6,24,Math.PI),amber,entryHall,0,1.5,7);box(.55,4,.55,wood,entryHall,-4,-.1,7);box(.55,4,.55,wood,entryHall,4,-.1,7);ball(.6,gold,entryHall,-3,1,3);ball(.6,gold,entryHall,3,1,3);yield "depth";
 const worldU={uReveal:{value:0},uT:{value:0}},cellMaterial=keep(new THREE.ShaderMaterial({vertexShader:CELLS_V,fragmentShader:CELLS_F,uniforms:worldU,toneMapped:false,side:THREE.DoubleSide})),N=288,cellGeo=keep(new THREE.PlaneGeometry(2,2));cellGeo.setAttribute("cell",new THREE.InstancedBufferAttribute(Float32Array.from({length:N},(_,i)=>i),1));const cells=new THREE.InstancedMesh(cellGeo,cellMaterial,N);cells.frustumCulled=false;inner.add(cells);yield "window program";
 const poses=[];for(let i=0;i<N;i++){const side=i<N/2?-1:1,j=i%(N/2),col=j%12,row=Math.floor(j/12),angle=(side*.23)+(col-5.5)*.09;poses.push({side,col,row,x:side*(9.2+.4*Math.cos(row)),y:1+row*2.35,z:10-(col+.5*(row%2))*2.78,theta:side*(Math.PI/2-.18),angle});if(i%48===47)yield "cell layout"}
 const path=box(6,.35,29,wood,inner,0,-1.8,-1);yield "hall floor";
 const ladder=inst(new THREE.BoxGeometry(1,1,1),wood,inner,[[-4.4,2.3,-9,.16,8,.22,0],[-3.4,2.3,-9,.16,8,.22,0],...Array.from({length:10},(_,i)=>[-3.9,-1.2+i*.73,-9,1.05,.14,.21,0])]);yield "ladder";
 const person=new THREE.Group();person.position.set(-3.9,1.4,-8.6);inner.add(person);box(.48,.65,.28,coat,person,0,.86,0);mesh(new THREE.CylinderGeometry(.25,.33,.48,8),coat,person,0,.47,0);ball(.17,skin,person,0,1.43,0);box(.12,.16,.12,skin,person,0,1.22,0);box(.14,.45,.15,dark,person,-.14,.17,0);box(.14,.45,.15,dark,person,.14,.17,0);const arm=box(.13,.47,.14,coat,person,.32,1.07,0);arm.rotation.z=-.8;box(.13,.45,.14,coat,person,-.32,1.01,0);ball(.16,gold,person,.51,1.19,.08);yield "person";
 const sky=mesh(new THREE.SphereGeometry(650,18,10),keep(new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:"varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec3 p;void main(){float k=smoothstep(-.5,.8,normalize(p).y);gl_FragColor=vec4(mix(vec3(.045,.015,.02),vec3(.018,.038,.095),k),1.);}",toneMapped:false})),inner);sky.renderOrder=50;yield "sky";
 let t=0,release=-1,gone=-1,seenOwn=0,reveal=0;
 const updateCells=(k,start=0,end=N)=>{for(let i=start;i<end;i++){const o=poses[i],a=(o.col-.5*(12-1))*.14,phi=.12+o.row*.105,R=35+12*(o.row%3),x=o.side*R*Math.cos(phi)*Math.cos(a),y=R*Math.sin(phi)+4,z=-32-R*Math.sin(a);dummy.position.set(mix(o.x,x,k),mix(o.y,y,k),mix(o.z,z,k));dummy.rotation.set(mix(0,-phi*.66,k),mix(o.theta,-o.side*(Math.PI/2-.43-a),k),0);const s=mix(1.4,2.2+.06*o.row,k);dummy.scale.set(s,s,s);dummy.updateMatrix();cells.setMatrixAt(i,dummy.matrix)}cells.instanceMatrix.needsUpdate=true};
 for(let i=0;i<N;i+=48){updateCells(0,i,i+48);yield "cells";}
 const show=(own,open)=>{shell.visible=own<.98;inner.visible=own>.12&&open>.01&&gone<4;entryHall.visible=!inner.visible;floor.visible=!inner.visible;sky.visible=inner.visible&&reveal>.025&&own>.96;};
 const site={gate:GATE.slice(),box:BOX.slice(),glow:.36,stay:false,see(e,own,open,she){if(release>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;seenOwn=own;show(own,open);if(gone>=0&&own<1){let fly=ease(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=5*fly,dz=92*fly;e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;const look=e.clone();look.lookAt(0,15,-1);e.quaternion.slerp(look.quaternion,ease(0,3.1,gone)*(1-ease(9,10.4,gone)));e.updateMatrixWorld();for(let i=0;i<6;i++)site.box[i]=BOX[i]-[dx,dy,dz][i%3];shell.visible=true;}else for(let i=0;i<6;i++)site.box[i]=BOX[i];if(she){her.u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(her.u.uHerAt.value.w*her.reach)**2;}}};
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()};resize(width,height);eye.position.set(0,3,10);eye.lookAt(0,5,-12);show(0,0);
 return {scene,eye,place:site,resize,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));t+=dt;if(release<0&&(m.release>.05||m.after>.5))release=t;if(gone>=0)gone+=dt;reveal=ease(.15,4.4,release<0?-1:t-release);const k=reveal*(1-ease(.3,3.8,gone));worldU.uReveal.value=reveal;worldU.uT.value=t;updateCells(k);arm.rotation.x=.33*Math.sin(t*.38);bees.position.set(.4*Math.sin(t*.16),.3*Math.sin(t*.13),.2*Math.cos(t*.19));eye.position.set(.14*Math.sin(t*.13),mix(3,14,reveal),mix(10,32,reveal));eye.lookAt(0,mix(5,18,reveal),mix(-12,-35,reveal));eye.updateMatrixWorld();sky.position.copy(eye.position);her.step(h,eye,dt);if(gone<0&&seenOwn>.5)show(1,1);if(gone>=4){inner.visible=false;shell.visible=true;entryHall.visible=floor.visible=true;}},dispose(){for(const o of owned)o.dispose()}};
}
