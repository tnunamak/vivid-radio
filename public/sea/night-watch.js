
// A watch made of brass worlds. The little seconds door is the way into the escapement; the spring releases a sky of turning lands.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
export const about = {name:"watch", says:"a pocket watch whose brass wheels rise into a sky of little turning worlds"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k=sat((x-a)/(b-a)); return k*k*(3-2*k) }, mix=(a,b,k)=>a+(b-a)*k
const TAU=2*Math.PI, GATE=[0,-3.3,5], BOX=[-40,-11,-30,19,39,7], WIDE=BOX.slice()
const VS = `varying vec3 p,n,w;
void main(){vec4 a=vec4(position,1.);vec3 N=normal;
#ifdef USE_INSTANCING
a=instanceMatrix*a; N=mat3(instanceMatrix)*N;
#endif
p=a.xyz; vec4 b=modelMatrix*a;w=b.xyz;n=normalize(mat3(modelMatrix)*N);gl_Position=projectionMatrix*viewMatrix*b;}`
const FS = `varying vec3 p,n,w;uniform vec3 uColor;uniform float uMetal,uGlow,uDial,uRoom,uBloom;uniform vec3 uRubyAt,uLampAt; ${HER}
void main(){vec3 N=normalize(n), E=normalize(cameraPosition-w), L=normalize(vec3(-.65,.8,.55));
float d=.17+.70*max(dot(N,L),0.), r=length(p.xy), bands=.51+.49*sin(r*15.+.15*sin(atan(p.y,p.x)*23.));
float spec=pow(max(dot(N,normalize(L+E)),0.),22.);
vec3 c=uColor*(d*(1.-uMetal*.65+uMetal*bands*.65)+uGlow)+vec3(1.,.76,.38)*spec*uMetal*.95+uColor*her(w,N);
 vec3 red=uRubyAt-w, warm=uLampAt-w, back=normalize(vec3(.4,.5,-.8));float rl=max(dot(N,normalize(red)),0.)/(1.+dot(red,red)*.012),ll=max(dot(N,normalize(warm)),0.)/(1.+dot(warm,warm)*.026),bl=pow(max(dot(N,back),0.),1.7);
 float glint=pow(max(dot(N,normalize(normalize(mix(warm,red,uBloom))+E)),0.),26.);vec3 light=vec3(.035,.035,.056)+vec3(1.,.49,.13)*ll*5.*(1.-uBloom)+vec3(1.4,.16,.075)*rl*3.5*uBloom+vec3(.09,.23,.60)*bl*.8;
 vec3 inside=uColor*(light*(.42+uMetal*bands*.58+(1.-uMetal)*.58)+uGlow)+vec3(1.,.56,.19)*glint*uMetal*(.3+bands*.7)+uColor*her(w,N);c=mix(c,inside,uRoom);
float rr=length(p.xy-vec2(0.,7.5)),a=atan(p.y-7.5,p.x);float cracks=(1.-smoothstep(.01,.055,abs(sin(a*9.+.042*rr*rr))))*smoothstep(10.,15.,rr);c*=1.-uDial*.27*cracks;
gl_FragColor=vec4(c,1.);}`
export function* create({THREE, random, width,height}){
 const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,1500), her=createHer(THREE,{tall:1.4}), owned=new Set();
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), exterior=new THREE.Group(), room=new THREE.Group();scene.add(exterior,room);
 const keep=o=>(owned.add(o),o), mat=(color,metal=0,glow=0)=>keep(new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...her.u,uColor:{value:new THREE.Color(color)},uMetal:{value:metal},uGlow:{value:glow},uDial:{value:0},uRoom:{value:0},uBloom:{value:0},uRubyAt:{value:new THREE.Vector3()},uLampAt:{value:new THREE.Vector3()}},toneMapped:false}));
 yield "scene";const brass=mat(0xba7733,1), rim=mat(0xe8bd75,1,.08), dark=mat(0x32202a,.6), white=mat(0xf4e1c4,.12,.28), blue=mat(0x15365e,.75,.06), jewel=mat(0xa51637,.5,.65), lamp=mat(0xffb44a,.2,1.8), green=mat(0x3e6651,.08), stone=mat(0x7e6870,.1), cool=mat(0x5a829b,.8,.16),windowLight=mat(0xffd99b,.08,1.3),roofPaint=mat(0x8e5445,.15,.15);
 yield "materials";const mesh=(g,m,parent,x=0,y=0,z=0)=>{const o=new THREE.Mesh(keep(g),m);o.position.set(x,y,z);parent.add(o);return o}
 const box=(x,y,z,m,parent,a=0,b=0,c=0)=>mesh(new THREE.BoxGeometry(x,y,z),m,parent,a,b,c);
 const disc=(r,h,m,parent,x,y,z)=>{const o=mesh(new THREE.CylinderGeometry(r,r,h,96),m,parent,x,y,z);o.rotation.x=Math.PI/2;return o};
 const ring=(r,t,m,parent,x,y,z)=>mesh(new THREE.TorusGeometry(r,t,6,96),m,parent,x,y,z);
 const sphere=(r,m,parent,x,y,z)=>{const ruby=parent.name==='door gear',o=mesh(new THREE.SphereGeometry(r,ruby?96:32,16),m,parent,x,y,z);if(ruby)o.rotation.x=Math.PI/2;return o};
 const dummy=new THREE.Object3D(), instances=(g,m,parent,items)=>{const o=new THREE.InstancedMesh(keep(g),m,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a=0,rx=0,ry=0]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,a,'ZYX');dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}parent.add(o);return o}
 const cy=7.5, R=17.4, zf=5;
 // Solid back, curved deep case, beaded rim and a true arch cut into the enamel.
 const backCase=disc(R,1.25,dark,exterior,0,cy,-6.5); yield "back";
 const side=mesh(new THREE.CylinderGeometry(R,R,11,96,1,true),brass,exterior,0,cy,-.5);side.rotation.x=Math.PI/2;yield "case";
 ring(R-.12,.68,rim,exterior,0,cy,zf);yield "front rim";ring(R-.3,.38,brass,exterior,0,cy,-6);yield "back rim";
 const dial=new THREE.Shape();dial.absarc(0,cy,R-1.05,0,TAU,false);
 const arch=new THREE.Path();arch.moveTo(-3.7,-7.8);arch.lineTo(-3.7,-1.7);arch.absarc(0,-1.7,3.7,Math.PI,0,true);arch.lineTo(3.7,-7.8);arch.closePath();dial.holes.push(arch);
 const enamel=mesh(new THREE.ShapeGeometry(dial,96),white,exterior,0,0,zf-.34);white.uniforms.uDial.value=1;yield "enamel";
 // Arch moulding and its deep jambs; a moving ruby bearing stands several metres inside the opening.
 const curve=new THREE.CurvePath();curve.add(new THREE.LineCurve3(V(-3.75,-7.8,zf),V(-3.75,-1.7,zf)));for(let i=0;i<96;i++){const a=Math.PI-i*Math.PI/96,b=a-Math.PI/96;curve.add(new THREE.LineCurve3(V(3.75*Math.cos(a),-1.7+3.75*Math.sin(a),zf),V(3.75*Math.cos(b),-1.7+3.75*Math.sin(b),zf)))}curve.add(new THREE.LineCurve3(V(3.75,-1.7,zf),V(3.75,-7.8,zf)));
 yield "arch path";mesh(new THREE.TubeGeometry(curve,104,.32,5,false),rim,exterior);yield "arch moulding";box(.45,6.2,2.6,brass,exterior,-3.7,-4.7,3.55);box(.45,6.2,2.6,brass,exterior,3.7,-4.7,3.55);yield "door";
 const marks=[];for(let i=0;i<60;i++){const a=i*TAU/60,major=i%5===0,r=major?13.8:15.45;const y=cy+r*Math.cos(a),x=r*Math.sin(a);if(y<2.6&&Math.abs(x)<4.3)continue;marks.push([x,y,5.02,major?.68:.22,major?2.45:.65,.30,-a])}marks.push([0,3.55,5.02,.68,1.1,.3,0]);
 const hourMarks=instances(new THREE.BoxGeometry(1,1,1),blue,exterior,marks);hourMarks.name="dial hours";yield "hours";
 const hands=new THREE.Group();hands.position.set(0,cy,5.04);exterior.add(hands);const h1=mesh(new THREE.BoxGeometry(.52,8.3,.26).translate(0,3.45,0),blue,hands), h2=mesh(new THREE.BoxGeometry(.26,12,.22).translate(0,5.1,0),blue,hands,0,0,.24);h1.rotation.z=-.56;h2.rotation.z=.75; sphere(.75,rim,hands,0,0,.42);yield "hands";
 const lid=new THREE.Group();lid.position.set(-17,cy,-1);lid.rotation.y=-.88;exterior.add(lid);disc(16.8,1.2,brass,lid,-16.8,0,0);yield "lid disc";ring(15.8,.55,rim,lid,-16.8,0,.7);yield "lid border";ring(12.7,.24,rim,lid,-16.8,0,.8);yield "lid engraving";
 ring(2.45,.65,rim,exterior,0,27,-.5);box(2.6,1.9,2.2,brass,exterior,0,25.25,-.5);const links=[];for(let i=0;i<4;i++){links.push([.8*Math.sin(i*.7),30+i*1.5,-.3,1,.8,.8,0])}instances(new THREE.TorusGeometry(1.35,.28,6,14),rim,exterior,links);yield "chain";
 // Real bevelled tooth outline, not separate cubes: two bevel loops, full thickness and inner bore. Four facets per tooth, rings share vertices along their length.
 function* gear(r,N){const p=[],ix=[],n=N*6,inner=r-Math.min(1.85,r*.32),levels=[[-.56,.17],[-.40,0],[.40,0],[.56,.17]];
  for(const [z,bevel] of levels){for(let j=0;j<n;j++){const f=j%6,a=j*TAU/n,tooth=Math.min(.56,r*.11),rad=r+(f===2||f===3?tooth:f===1||f===4?tooth*.75:-tooth*.7)-bevel;p.push(rad*Math.cos(a),rad*Math.sin(a),z)}yield 'gear bevel'}
  for(const z of [-.56,.56])for(let j=0;j<n;j++){const a=j*TAU/n;p.push(inner*Math.cos(a),inner*Math.sin(a),z)}
  for(let j=0;j<n;j++){const k=(j+1)%n;for(let l=0;l<3;l++){let o=l*n;ix.push(o+j,o+k,o+n+k,o+j,o+n+k,o+n+j)}
   ix.push(3*n+j,3*n+k,5*n+k,3*n+j,5*n+k,5*n+j, j,4*n+k,k,j,4*n+j,4*n+k,4*n+j,5*n+j,5*n+k,4*n+j,5*n+k,4*n+k)}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g};
 const tiny=new THREE.Group();tiny.name="door gear";tiny.position.set(0,-3.1,-2.5);exterior.add(tiny);mesh(yield* gear(3.2,24),rim,tiny,0,0,0);yield "seconds rim";
 const spokesSmall=[];for(let j=0;j<8;j++){const a=j*TAU/8;spokesSmall.push([1.6*Math.cos(a),1.6*Math.sin(a),.1,2.9,.30,.55,a])}instances(new THREE.BoxGeometry(1,1,1),rim,tiny,spokesSmall);sphere(.82,jewel,tiny,0,0,.65);ring(1.04,.11,lamp,tiny,0,0,.3);yield "seconds ruby";
 // Quiet: adjoining equal-pitch gears flank a narrow rising bridge. Keep the lower middle dark; the meeting of their teeth is above the lamp-holder.
 const definitions=[[-16,7,-38,12,40],[5,7,-38,9,30],[5,23.2,-38,7.2,24],[-16,26.2,-38,7.2,24]],wheels=[];
 const gable=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.6,-.6,0,.6,-.6,0,0,-.6,.75,-.6,.6,0,.6,.6,0,0,.6,.75],3));g.setIndex([0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2,0,3,4,0,4,1]);g.computeVertexNormals();return g};const lampAt=V(.55,2.0,-16.3),wheelMats=[];const inMat=(m,i)=>{const clone=keep(m.clone());clone.uniforms.uHerAt=her.u.uHerAt;clone.uniforms.uHerLight=her.u.uHerLight;clone.uniforms.uRoom.value=1;clone.uniforms.uLampAt.value=lampAt;wheelMats.push({clone,i});return clone};
 for(let i=0;i<definitions.length;i++){const [x,y,z,r,N]=definitions[i],g=new THREE.Group();g.name="wheel "+i;g.position.set(x,y,z);room.add(g);const base=mesh(yield* gear(r,N),inMat(i===0?brass:i===1?rim:cool,i),g);yield "wheel outline";
  const spokes=[],land=[],windows=[],trees=[],roof=[];for(let j=0;j<8;j++){const a=j*TAU/8;spokes.push([r*.48*Math.cos(a),r*.48*Math.sin(a),0,r*.82,.62,.88,a])}
  instances(new THREE.BoxGeometry(1,1,1),inMat(i===0?brass:i===1?rim:cool,i),g,spokes);sphere(i===1?1.4:1.05,inMat(jewel,i),g,0,0,.7);if(i===1)ring(1.22,.13,inMat(lamp,i),g,0,0,.61);yield "spokes and sun";
  for(let j=0;j<N;j++){const a=j*TAU/N;if(j%3===0){let h=(j%2?2.8:3.8)+random()*.8,rad=r-.28,ca=Math.cos(a),sa=Math.sin(a);land.push([rad*ca,rad*sa,.56+h/2,1.35,1.25,h,a]);roof.push([rad*ca,rad*sa,.56+h,1.26,1.26,1.12,a]);for(let k=0;k<2;k++){let u=(k-.5)*.55;windows.push([(rad-.71)*ca-u*sa,(rad-.71)*sa+u*ca,.56+h*.64,.08,.30,.46,a])}}else if(j%3===1){let t=r-.22;trees.push([t*Math.cos(a),t*Math.sin(a),1.48,.72,.72,.92,a])}}
  const houses=instances(new THREE.BoxGeometry(1,1,1),inMat(i===1?stone:cool,i),g,land),roofs=instances(gable(),inMat(roofPaint,i),g,roof);yield "houses and roofs";
  const lights=instances(new THREE.BoxGeometry(1,1,1),inMat(windowLight,i),g,windows),groves=instances(new THREE.SphereGeometry(1,8,6),inMat(green,i),g,trees);houses.name='houses '+i;roofs.name='roofs '+i;for(const o of [houses,roofs,lights,groves])o.visible=false;wheels.push({g,base,houses,roofs,lights,groves,x,y,z,r,N});yield "windows and round trees";
 }
 const bridge=new THREE.Group();bridge.name="bridge";room.add(bridge);const span=box(3.9,.4,13,dark,bridge,0,-3.2,-9.5);span.rotation.x=.47;box(4.1,.4,14,dark,bridge,0,.2,-20);const rails=[];for(let i=0;i<2;i++)for(let j=0;j<8;j++){const x=(i?1:-1)*1.98,z=-3-j*3,y=z>-15?mix(-5.4,.9,(-z-3)/12):1.1;rails.push([x,y,z,.18,1.1,.18,0])}instances(new THREE.BoxGeometry(1,1,1),brass,bridge,rails);yield "bridge";
 const folk=yield* createFolk(THREE,{count:1,seed:1,kinds:[4]});folk.group.name="crank attendant";room.add(folk.group);folk.uniforms.uColour.value.set(.80,.54,.29);folk.uniforms.uSky.value.set(.075,.095,.19);folk.uniforms.uSide.value.set(.7,.4,.6);folk.uniforms.uRim.value.set(.23,.36,.59);folk.high.value=height*.5;folk.set(0,{at:[.55,.42,-16.3],turn:-.7,tall:2.15,kind:4,act:"hold up a lantern",lamp:1,coat:[.22,.12,.075],show:1,pixels:100});yield "folk";
 const crank=ring(.67,.125,rim,room,1.25,1.3,-16.55);crank.name="crank";const shaft=box(.18,.93,.20,brass,room,1.25,.7,-16.55);yield "crank";
 // A deep field of ruby suns and distant round lands, only while her own sky is here.
 const far=new THREE.Group();far.name='far sky';room.add(far);let worlds=[],stars=[];for(let i=0;i<21;i++){let a=i*2.39996,r=45+i*3.5;worlds.push([r*Math.cos(a),12+r*.3*Math.sin(a),-65-i*9,1+(i%5)*.65,1+(i%5)*.65,1,0]);}instances(new THREE.TorusGeometry(2,.12,5,14),brass,far,worlds);yield "distant lands";
 const moon=disc(13,.45,white,far,0,41,-220);moon.name="dial moon";ring(13,.32,brass,far,0,41,-219.7);yield "dial moon";
 for(let i=0;i<92;i++){let r=.12+random()*.15;stars.push([(random()-.5)*400,(random()-.22)*250,-65-random()*500,r,r,r,0])}instances(new THREE.SphereGeometry(1,5,4),lamp,far,stars);yield "stars";
 const sky=mesh(new THREE.SphereGeometry(600,20,12),keep(new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,vertexShader:"varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec3 p;void main(){float t=smoothstep(-.3,.7,normalize(p).y);gl_FragColor=vec4(mix(vec3(.048,.025,.06),vec3(.009,.025,.095),t),1.); }"})),room);sky.renderOrder=50;yield "sky";
 let time=0, release=-1,gone=-1,seenOwn=0,show=0,turn=0,pulse=0,inT=0;const entry=V(0,-3.3,1), aim=V(0,1.4,-24),look=V(),outLook=V(-10,-4,-9);exterior.name='watch';room.name='interior';
 const visible=(own,open)=>{exterior.visible=own<.98||gone>=0;room.visible=own>.12&&open>.01&&gone<2.8;backCase.visible=own<.62||gone>=0;tiny.visible=own<.74||gone>=0;far.visible=sky.visible=room.visible&&show>.04&&own>=.98&&gone<0;folk.group.visible=room.visible&&show<.86&&gone<0;};
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.34,see(e,own,open,she){
  if(release>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;if(own<1||gone<0)seenOwn=own;visible(own,open);
  if(gone>=0&&own<1){const orig=e.position.clone(),oq=e.quaternion.clone(),back=1-ease(9,12,gone),fly=ease(0,3.65,gone)*back,hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone));exterior.visible=true;room.visible=room.visible&&gone<2.8;far.visible=false;sky.visible=room.visible&&open>.25;bridge.visible=crank.visible=shaft.visible=folk.group.visible=false;for(let i=0;i<wheels.length;i++){const w=wheels[i];w.g.visible=i===1&&gone<2.8;for(const o of [w.houses,w.roofs,w.lights,w.groves])o.visible=false;}
   exterior.updateMatrixWorld(true);const ext=new THREE.Box3().setFromObject(exterior),centre=ext.getCenter(V()),size=ext.getSize(V());const want=ext.max.z+(size.x*.5+2)*e.projectionMatrix.elements[0]*1.24;
   e.position.x=mix(e.position.x,centre.x,hold);e.position.y=mix(e.position.y,centre.y,fly);e.position.z=Math.max(orig.z+100*fly,mix(orig.z,want,ease(.2,2.8,gone)*back));e.lookAt(centre);e.quaternion.copy(oq.clone().slerp(e.quaternion,ease(0,2.8,gone)*back));e.updateMatrixWorld();
   // Crop is measured before the lens is moved. Include the actual moving lid, hands, door gear, chain and every instance in the old view coordinates, and pad for the next frame.
   const inverse=e.quaternion.clone().invert(),bounds=new THREE.Box3();for(let i=0;i<8;i++){const p=V(i&1?ext.max.x:ext.min.x,i&2?ext.max.y:ext.min.y,i&4?ext.max.z:ext.min.z).sub(e.position).applyQuaternion(inverse).applyQuaternion(oq).add(orig);bounds.expandByPoint(p)}bounds.expandByScalar(5.2);
   for(let j=0;j<3;j++){site.box[j]=bounds.min.getComponent(j);site.box[j+3]=bounds.max.getComponent(j)}
  }else if(gone<0)for(let i=0;i<6;i++)site.box[i]=BOX[i];
  if(she){const c=her.u.uHerAt.value;c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(c.w*her.reach)**2;}
 }};
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h*.5};resize(width,height);eye.position.copy(entry);eye.lookAt(aim);visible(0,0);
 return {scene,eye,place:site,resize,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));time+=dt;if(release<0&&(m.release>.06||m.after>.5))release=time;if(gone>=0)gone+=dt;
  const age=release<0?-1:time-release;show=ease(.2,4.2,age);pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*6);turn+=dt*(.13+.07*sat(m.low));tiny.rotation.z=-turn*1.8;h2.rotation.z=.75-turn*.11;lid.rotation.y=-.88-.07*show;
  if(seenOwn>.5&&gone<0)inT+=dt;
  // Main world stays in the upper centre, with smaller blue wheels behind it. Same pitch angular ratios, and no wall that cuts across the returning picture.
  const targets=[[-23,24,-112],[0,21,-75],[23,34,-112],[-6,49,-153]];
  for(let i=0;i<wheels.length;i++){const w=wheels[i],k=show*(1-ease(.3,3.8,gone)),a=targets[i];w.g.position.set(mix(w.x,a[0],k),mix(w.y,a[1],k),mix(w.z,a[2],k));w.g.scale.setScalar(mix(1,i===1?1.55:1.0,k));w.g.rotation.set(-58*Math.PI/180*k,0,(i===1||i===3?-1:1)*turn*40/w.N+(i===1?Math.PI/w.N:0),"XYZ");w.g.visible=gone<0?(i<2||k>.11):i===1&&gone<2.8;for(const o of [w.houses,w.roofs,w.lights,w.groves]){const lift=ease(.15,.72,k);o.visible=lift>.003&&(i===1||o!==w.groves)&&gone<0;o.scale.set(1,1,Math.max(.001,lift));o.position.z=.56*(1-lift);} }
  crank.rotation.z=turn*2;const lower=34*ease(.1,2.3,age)/* gone from behind her before the wheels are lands */;bridge.position.y=-lower;crank.position.y=1.3-lower;shaft.position.y=.7-lower;bridge.visible=crank.visible=shaft.visible=show<.86&&gone<0;const quiet=ease(0,4.6,inT),k=show,pull=ease(.0,6.5,age);const x=0.32*Math.sin(time*.145)*quiet*(1-k),y=mix(mix(-3.3,-1.7,quiet),27,k),z=mix(mix(1,.25,quiet),50,pull);
  eye.position.set(x,y,z);look.set(0,mix(1.4,-1.0,k),mix(-31,-75,k));eye.lookAt(look);eye.updateMatrixWorld();sky.position.copy(eye.position);her.step(h,eye,dt);
  folk.uniforms.uHerAt.value.copy(her.u.uHerAt.value);folk.uniforms.uHerLight.value.copy(her.u.uHerLight.value);folk.group.position.y=-lower;lampAt.set(.55,2.0-lower,-16.3);for(const {clone,i} of wheelMats){clone.uniforms.uBloom.value=show;clone.uniforms.uRubyAt.value.copy(wheels[i].g.position)}folk.set(0,{show:1-ease(.5,3.5,gone),pixels:Math.max(30,2.15*height/(2*Math.tan(eye.fov*Math.PI/360)*Math.max(1,eye.position.distanceTo(V(.55,.42,-16.3)))))});folk.step(time);
  // The stage does not call see() in the room: retain its great picture independent of music.after until genuine departure.
  if(gone<0&&seenOwn>.5)visible(1,1);else if(gone>=2.8){room.visible=false;exterior.visible=true;tiny.visible=backCase.visible=true;}
 },dispose(){folk.dispose();for(const a of owned)a.dispose()}};
}

