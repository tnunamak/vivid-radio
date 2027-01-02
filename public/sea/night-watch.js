
// A watch made of brass worlds. The little seconds door is the way into the escapement; the spring releases a sky of turning lands.
import {createHer, HER} from "./night-her.js"
export const about = {name:"watch", says:"a pocket watch whose brass wheels rise into a sky of little turning worlds"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k=sat((x-a)/(b-a)); return k*k*(3-2*k) }, mix=(a,b,k)=>a+(b-a)*k
const TAU=2*Math.PI, GATE=[0,-3.3,5], BOX=[-40,-11,-30,19,39,7], WIDE=BOX.slice()
const VS = `varying vec3 p,n,w;
void main(){vec4 a=vec4(position,1.);vec3 N=normal;
#ifdef USE_INSTANCING
a=instanceMatrix*a; N=mat3(instanceMatrix)*N;
#endif
p=a.xyz; vec4 b=modelMatrix*a;w=b.xyz;n=normalize(mat3(modelMatrix)*N);gl_Position=projectionMatrix*viewMatrix*b;}`
const FS = `varying vec3 p,n,w;uniform vec3 uColor;uniform float uMetal,uGlow; ${HER}
void main(){vec3 N=normalize(n), E=normalize(cameraPosition-w), L=normalize(vec3(-.65,.8,.55));
float d=.22+.62*max(dot(N,L),0.), r=length(p.xy), bands=.88+.12*sin(r*8.+.4*sin(atan(p.y,p.x)*19.));
float spec=pow(max(dot(N,normalize(L+E)),0.),22.);
vec3 c=uColor*(d*(1.-uMetal*.5+uMetal*bands*.5)+uGlow)+vec3(1.,.76,.38)*spec*uMetal*.85+uColor*her(w,N);
gl_FragColor=vec4(c,1.);}`
export function* create({THREE, random, width,height}){
 const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,1500), her=createHer(THREE,{tall:1.4}), owned=new Set();
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), exterior=new THREE.Group(), room=new THREE.Group();scene.add(exterior,room);
 const keep=o=>(owned.add(o),o), mat=(color,metal=0,glow=0)=>keep(new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...her.u,uColor:{value:new THREE.Color(color)},uMetal:{value:metal},uGlow:{value:glow}},toneMapped:false}));
 yield "scene";const brass=mat(0xba7733,1), rim=mat(0xe8bd75,1,.08), dark=mat(0x32202a,.6), white=mat(0xf4e1c4,.12,.28), blue=mat(0x15365e,.75,.06), jewel=mat(0xa51637,.5,.65), lamp=mat(0xffb44a,.2,1.8), green=mat(0x3e6651,.08), stone=mat(0x7e6870,.1), coat=mat(0x683a49,.1), skin=mat(0xc09362,.05);
 yield "materials";const mesh=(g,m,parent,x=0,y=0,z=0)=>{const o=new THREE.Mesh(keep(g),m);o.position.set(x,y,z);parent.add(o);return o}
 const box=(x,y,z,m,parent,a=0,b=0,c=0)=>mesh(new THREE.BoxGeometry(x,y,z),m,parent,a,b,c);
 const disc=(r,h,m,parent,x,y,z)=>{const o=mesh(new THREE.CylinderGeometry(r,r,h,48),m,parent,x,y,z);o.rotation.x=Math.PI/2;return o};
 const ring=(r,t,m,parent,x,y,z)=>mesh(new THREE.TorusGeometry(r,t,6,40),m,parent,x,y,z);
 const sphere=(r,m,parent,x,y,z)=>mesh(new THREE.SphereGeometry(r,12,9),m,parent,x,y,z);
 const dummy=new THREE.Object3D(), instances=(g,m,parent,items)=>{const o=new THREE.InstancedMesh(keep(g),m,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a=0]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,a);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}parent.add(o);return o}
 const cy=7.5, R=17.4, zf=5;
 // Solid back, curved deep case, beaded rim and a true arch cut into the enamel.
 const backCase=disc(R,1.25,dark,exterior,0,cy,-6.5); yield "back";
 const side=mesh(new THREE.CylinderGeometry(R,R,11,64,1,true),brass,exterior,0,cy,-.5);side.rotation.x=Math.PI/2;yield "case";
 ring(R-.12,.68,rim,exterior,0,cy,zf);yield "front rim";ring(R-.3,.38,brass,exterior,0,cy,-6);yield "back rim";
 const dial=new THREE.Shape();dial.absarc(0,cy,R-1.05,0,TAU,false);
 const arch=new THREE.Path();arch.moveTo(-3.7,-7.8);arch.lineTo(-3.7,-1.7);arch.absarc(0,-1.7,3.7,Math.PI,0,true);arch.lineTo(3.7,-7.8);arch.closePath();dial.holes.push(arch);
 mesh(new THREE.ShapeGeometry(dial,32),white,exterior,0,0,zf-.34);yield "enamel";
 // Arch moulding and its deep jambs; a moving ruby bearing stands several metres inside the opening.
 const curve=new THREE.CurvePath();curve.add(new THREE.LineCurve3(V(-3.75,-7.8,zf),V(-3.75,-1.7,zf)));for(let i=0;i<20;i++){const a=Math.PI-i*Math.PI/20,b=a-Math.PI/20;curve.add(new THREE.LineCurve3(V(3.75*Math.cos(a),-1.7+3.75*Math.sin(a),zf),V(3.75*Math.cos(b),-1.7+3.75*Math.sin(b),zf)))}curve.add(new THREE.LineCurve3(V(3.75,-1.7,zf),V(3.75,-7.8,zf)));
 yield "arch path";mesh(new THREE.TubeGeometry(curve,26,.32,5,false),rim,exterior);yield "arch moulding";box(.45,6.2,2.6,brass,exterior,-3.7,-4.7,3.55);box(.45,6.2,2.6,brass,exterior,3.7,-4.7,3.55);yield "door";
 const marks=[];for(let i=0;i<60;i++){const a=i*TAU/60;const major=i%5===0;const y=cy+14.9*Math.cos(a),x=14.9*Math.sin(a);if(y<2.6&&Math.abs(x)<4.3)continue;marks.push([x,y,4.73,major?.36:.12,major?1.8:.65,.14,-a])}
 instances(new THREE.BoxGeometry(1,1,1),blue,exterior,marks);yield "hours";
 const hands=new THREE.Group();hands.position.set(0,cy,5.04);exterior.add(hands);const h1=mesh(new THREE.BoxGeometry(.52,8.3,.26).translate(0,3.45,0),blue,hands), h2=mesh(new THREE.BoxGeometry(.26,12,.22).translate(0,5.1,0),blue,hands,0,0,.24);h1.rotation.z=-.56;h2.rotation.z=.75; sphere(.75,rim,hands,0,0,.42);yield "hands";
 const lid=new THREE.Group();lid.position.set(-17,cy,-1);lid.rotation.y=-.88;exterior.add(lid);disc(16.8,1.2,brass,lid,-16.8,0,0);yield "lid disc";ring(15.8,.55,rim,lid,-16.8,0,.7);yield "lid border";ring(12.7,.24,rim,lid,-16.8,0,.8);yield "lid engraving";
 ring(2.45,.65,rim,exterior,0,27,-.5);box(2.6,1.9,2.2,brass,exterior,0,25.25,-.5);const links=[];for(let i=0;i<4;i++){links.push([.8*Math.sin(i*.7),30+i*1.5,-.3,1,.8,.8,0])}instances(new THREE.TorusGeometry(1.35,.28,6,14),rim,exterior,links);yield "chain";
 // A separate compact seconds mechanism is visible from the sea, including on the way out.
 const tiny=new THREE.Group();tiny.position.set(0,-3.9,-1.8);exterior.add(tiny);ring(3.1,.42,brass,tiny,0,0,0);let small=[];for(let i=0;i<24;i++){let a=i*TAU/24;small.push([3.25*Math.cos(a),3.25*Math.sin(a),0,.7,.48,.65,a])}instances(new THREE.BoxGeometry(1,1,1),rim,tiny,small);sphere(.9,lamp,tiny,0,0,.4);yield "seconds";
 // Deep wheels: true gear pitches share .6 m tooth spacing in radius, adjacent wheels rotate at inverse tooth counts.
 const definitions=[[-10,7,-13,12,40],[11,7,-13,9,30],[11,23.2,-13,7.2,24]], wheels=[];
 for(let i=0;i<definitions.length;i++){const [x,y,z,r,N]=definitions[i],g=new THREE.Group();g.position.set(x,y,z);room.add(g);const base=ring(r-.6,.7,brass,g,0,0,0);yield "wheel rim";
  const teeth=[],spokes=[],land=[];for(let j=0;j<N;j++){const a=TAU*j/N;teeth.push([r*Math.cos(a),r*Math.sin(a),0,1.35,.75,1.5,a]);if(j%3===0){const h=.9+random()*1.5;land.push([(r+.75)*Math.cos(a),(r+.75)*Math.sin(a),.1,h,.72,.85,a]);}}
  instances(new THREE.BoxGeometry(1,1,1),rim,g,teeth);yield "teeth";
  for(let j=0;j<8;j++){const a=j*TAU/8;spokes.push([r*.48*Math.cos(a),r*.48*Math.sin(a),0,r*.82,.6,.88,a])}instances(new THREE.BoxGeometry(1,1,1),brass,g,spokes);sphere(1.25,jewel,g,0,0,.5);yield "bearing";
  const houses=instances(new THREE.BoxGeometry(1,1,1),stone,g,land), roofs=instances(new THREE.ConeGeometry(.65,1,4),green,g,land.map(([x,y,z,sx,sy,sz,a])=>[x+Math.cos(a)*sx*.5,y+Math.sin(a)*sx*.5,z,.7,.9,.7,a-Math.PI/2]));houses.visible=roofs.visible=false;wheels.push({g,base,houses,roofs,x,y,z,r,N});yield "lands";
 }
 const walkway=box(4.2,.34,21,dark,room,0,-7.7,-8.5);yield "bridge";
 const walker=new THREE.Group();walker.position.set(1,-7.4,-7);room.add(walker);const torso=box(.52,.74,.31,coat,walker,0,.91,0),skirt=mesh(new THREE.CylinderGeometry(.25,.36,.6,8),coat,walker,0,.53,0);
 sphere(.19,skin,walker,0,1.53,0);box(.16,.15,.15,skin,walker,0,1.32,0);
 const leg1=box(.14,.45,.18,dark,walker,-.13,.19,0),leg2=box(.14,.45,.18,dark,walker,.13,.19,0),arm=box(.13,.55,.15,coat,walker,.36,1.05,.1);arm.rotation.z=.5;box(.13,.55,.15,coat,walker,-.34,1.03,0);sphere(.18,lamp,walker,.48,.9,.15);yield "walker";
 const crank=ring(.8,.1,rim,room,2.03,-6.3,-7.3);yield "crank";
 // A deep field of ruby suns and distant round lands, only while her own sky is here.
 const far=new THREE.Group();room.add(far);let worlds=[],stars=[];for(let i=0;i<42;i++){let a=i*2.39996,r=45+i*3.5;worlds.push([r*Math.cos(a),12+r*.3*Math.sin(a),-65-i*9,1+(i%5)*.65,1+(i%5)*.65,1,0]);}instances(new THREE.TorusGeometry(2,.12,5,18),brass,far,worlds);instances(new THREE.SphereGeometry(.65,8,6),jewel,far,worlds);yield "distant lands";
 for(let i=0;i<200;i++){let r=.12+random()*.15;stars.push([(random()-.5)*400,(random()-.22)*250,-65-random()*500,r,r,r,0])}instances(new THREE.SphereGeometry(1,5,4),lamp,far,stars);yield "stars";
 const sky=mesh(new THREE.SphereGeometry(600,20,12),keep(new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,vertexShader:"varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec3 p;void main(){float t=smoothstep(-.3,.7,normalize(p).y);gl_FragColor=vec4(mix(vec3(.048,.025,.06),vec3(.009,.025,.095),t),1.); }"})),room);sky.renderOrder=50;yield "sky";
 let time=0, release=-1,gone=-1,seenOwn=0,show=0,turn=0,pulse=0;const entry=V(0,-3.3,1), aim=V(0,3,-16);
 const visible=(own,open)=>{exterior.visible=own<.98;room.visible=own>.12&&open>.01&&gone<4;backCase.visible=tiny.visible=!room.visible;far.visible=sky.visible=room.visible&&show>.04&&own>=.98;};
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.34,see(e,own,open,she){
  if(release>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;seenOwn=own;visible(own,open);
  if(gone>=0&&own<1){const fly=ease(0,5.6,gone), hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone));const dx=-e.position.x*hold,dy=6*fly,dz=100*fly;e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;
   if(gone<10.4){const q=ease(0,3.2,gone)*(1-ease(9,10.4,gone)),look=V(-10,12,-9),target=new THREE.Quaternion();const camera=e.clone();camera.lookAt(look);target.copy(camera.quaternion);e.quaternion.slerp(target,q)}
   e.updateMatrixWorld();for(let i=0;i<6;i++)site.box[i]=WIDE[i]-[dx,dy,dz][i%3];exterior.visible=true;room.visible=room.visible&&gone<3.8;
  }else for(let i=0;i<6;i++)site.box[i]=BOX[i];
  if(she){const c=her.u.uHerAt.value;c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(c.w*her.reach)**2;}
 }};
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()};resize(width,height);eye.position.copy(entry);eye.lookAt(aim);visible(0,0);
 return {scene,eye,place:site,resize,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));time+=dt;if(release<0&&(m.release>.06||m.after>.5))release=time;if(gone>=0)gone+=dt;
  const age=release<0?-1:time-release;show=ease(.2,4.2,age);pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*6);turn+=dt*(.13+.07*sat(m.low));tiny.rotation.z=-turn*1.8;h2.rotation.z=.75-turn*.11;lid.rotation.y=-.88-.07*show;
  const target=[[-23,8,-47],[18,15,-60],[4,40,-86]];for(let i=0;i<wheels.length;i++){const w=wheels[i],k=show*(1-ease(.3,3.8,gone));w.g.position.set(mix(w.x,target[i][0],k),mix(w.y,target[i][1],k),mix(w.z,target[i][2],k));w.g.scale.setScalar(1+k*(i===2?1.65:1.35));w.g.rotation.z=(i%2?-1:1)*turn*40/w.N+(i===1?Math.PI/w.N:0);w.houses.visible=w.roofs.visible=k>.28;}
  arm.rotation.x=.5*Math.sin(turn*5);crank.rotation.z=turn*2;leg1.rotation.x=.05*Math.sin(turn*4);leg2.rotation.x=-leg1.rotation.x;walker.position.y=-7.4+.04*Math.sin(turn*4);const drift=age<0?ease(0,7,time)*.04:0, k=show,farK=ease(1.5,6.8,age);
  eye.position.set(.2*Math.sin(time*.2)*drift,mix(-3.3,14,k),mix(1,29,farK));eye.lookAt(V(0,mix(3,14,k),mix(-16,-62,k)));eye.updateMatrixWorld();sky.position.copy(eye.position);her.step(h,eye,dt);
  // The stage does not call see() in the room: retain its great picture independent of music.after until genuine departure.
  if(gone<0&&seenOwn>.5)visible(1,1);else if(gone>=4){room.visible=false;exterior.visible=true;tiny.visible=backCase.visible=true;}
 },dispose(){for(const a of owned)a.dispose()}};
}
