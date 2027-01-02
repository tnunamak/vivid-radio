// The black wing of a grand piano opens on a still night; its golden strings rise into rain.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
export const about={name:"piano",says:"an old grand piano, its strings rise as golden rain over still water beneath a wing of stars"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(k*(6*k-15)+10)}
const GATE=[0,9,10], SHUT=[-27,-18,-14,27,24,14], WIDE=[-27,-18,-14,27,27,14], AWAY=100
const V=`attribute vec3 color;varying vec3 vP,vC;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vC=color;gl_Position=projectionMatrix*viewMatrix*p;}`
const F=HER+`varying vec3 vP,vC;uniform float uBeat;
void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),e=normalize(cameraPosition-vP),l=normalize(vec3(-13.,26.,9.)-vP);
float q=max(dot(n,l),0.),r=1.-abs(dot(n,e)),stripe=exp(-abs(vP.z+4.)*.12);float dark=1.-smoothstep(.04,.18,max(vC.r,max(vC.g,vC.b)));
vec3 c=vC*(.27+.75*q)+vC*her(vP,n)*.5+dark*(vec3(.038,.065,.13)*r*r+vec3(.27,.13,.032)*stripe*.42);c+=vC*.06*uBeat;gl_FragColor=vec4(c,1.);}`
const STR_V=`attribute vec4 aRail;attribute vec3 aRain;uniform float uBloom,uT,uBeat;varying vec3 vP,vC;varying vec2 vDrop;void main(){
float k=smoothstep(aRail.w*.45,.55+aRail.w*.45,uBloom);float th=k*1.5707963;float len=mix(aRail.z,aRain.z,k);
vec3 p=position;vec3 along=vec3(0.,sin(th),-cos(th));vec3 side=vec3(0.,cos(th),sin(th));vec3 base=mix(vec3(aRail.x,3.5,aRail.y),vec3(aRain.x,1.1,aRain.y),k);
p=base+vec3(p.x*mix(.18,.10,k),0.,0.)+side*p.z*.12+along*(p.y+.5)*len;
vP=p;vDrop=vec2(position.y+.5,aRail.w);vC=vec3(1.22,.68,.21)*(.7+.3*sin(uT*.8+aRail.w*9.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const STR_F=`uniform float uOpen,uBloom,uT;varying vec3 vP,vC;varying vec2 vDrop;void main(){float a=smoothstep(.002,.2,uOpen);if(a<.002)discard;float pulse=.65+.35*cos(vP.y*.22-uT*2.4);float drop=exp(-abs(vDrop.x-(1.-fract(uT*.42+vDrop.y*19.)))*48.)*uBloom;gl_FragColor=vec4(vC*(.6+.4*pulse+1.5*drop)*a,a);}`
const WATER_F=HER+`uniform float uOpen,uBloom,uT;varying vec3 vP,vC;void main(){if(uOpen<.002)discard;
float d=length(vP.xz-vec2(0.,-25.)),rings=pow(max(0.,.5+.5*cos(d*.78-uT*1.5)),16.)*exp(-d*.035);
vec2 cells=vP.xz/9.;float phase=fract(sin(dot(floor(cells),vec2(23.1,47.2)))*4137.3);float wave=fract(uT*.42+phase);float splash=exp(-abs(length(fract(cells)-.5)-wave*.47)*38.)*(1.-wave)*uBloom;float shine=exp(-abs(vP.x)*.22)*exp(-abs(vP.z+22.)*.027),rail=(.5+.5*cos(vP.x*2.4))*(1.-uBloom);
vec3 c=mix(vec3(.12,.063,.030),vec3(.013,.025,.065),uBloom)+vec3(.50,.28,.085)*(shine*.4+uBloom*rings*.16+rail*.05+splash*.08);
c+=her(vP,vec3(0.,1.,0.))*.14;gl_FragColor=vec4(c*uOpen,uOpen);}`
const WING_F=`varying vec3 vP,vC;void main(){vec2 p=vP.xy*.58,cell=floor(p),f=fract(p)-.5;float h=fract(sin(dot(cell,vec2(121.3,73.7)))*43758.54);float star=step(.88,h)*(1.-smoothstep(.04,.18,length(f)));vec3 c=vC*.24+vec3(.09,.10,.23)*smoothstep(10.,40.,vP.y)+vec3(.65,.76,1.)*star;gl_FragColor=vec4(c,1.);}`
const SKY_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`uniform float uOpen,uBloom;varying vec3 vP;void main(){if(uOpen<.002)discard;
vec3 n=normalize(vP);float h=smoothstep(-.1,.8,n.y);vec2 p=vec2(atan(n.z,n.x),asin(clamp(n.y,-1.,1.)))*95.;vec2 cell=floor(p), f=fract(p)-.5;
float s=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.54);float star=step(.984,s)*(1.-smoothstep(.06,.22,length(f)))*smoothstep(.0,.28,n.y)*uBloom;
vec3 c=mix(vec3(.14,.075,.11),vec3(.025,.033,.089),h)+vec3(.55,.62,.9)*star;gl_FragColor=vec4(c*uOpen,uOpen);}`
export function* create({THREE,random,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(60,width/Math.max(1,height),.3,500),kept=[],keep=x=>(kept.push(x),x),her=createHer(THREE,{tall:1.2,reach:5}),v=x=>({value:x}),u={uT:v(0),uBeat:v(0),uBloom:v(0),uOpen:v(0),...her.u}
 const paint=(vert,frag,more={})=>keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,toneMapped:false,side:THREE.FrontSide,...more})),over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
 const solid=paint(V,F),stringsMat=paint(STR_V,STR_F,{...over,depthWrite:true}),waterMat=paint(V,WATER_F,{...over,depthWrite:true}),wingMat=paint(V,WING_F),skyMat=paint(SKY_V,SKY_F,{...over,side:THREE.BackSide});yield "materials"
 const dark=[.025,.023,.035],black=[.040,.035,.044],gold=[1.16,.62,.22],felt=[.58,.045,.075],ivory=[1,.88,.65],blue=[.12,.17,.25],wood=[.15,.065,.038]
 const B=()=>({p:[],c:[],i:[]}),push=(b,g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const P=g.attributes.position,ix=g.index,o=b.p.length/3,m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz)),q=new THREE.Vector3()
 for(let j=0;j<P.count;j++){q.fromBufferAttribute(P,j).applyMatrix4(m);b.p.push(q.x,q.y,q.z);b.c.push(...c)}
 if(ix)for(let j=0;j<ix.count;j++)b.i.push(o+ix.getX(j));else for(let j=0;j<P.count;j++)b.i.push(o+j);g.dispose()}
 const finish=b=>{let g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(b.p,3));g.setAttribute("color",new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);return g}
 const show=(g,m,name,parent=scene)=>{const o=new THREE.Mesh(keep(g),m);o.name=name;o.frustumCulled=false;parent.add(o);return o}
 const cube=(b,c,x,y,z,w,h,d)=>push(b,new THREE.BoxGeometry(1,1,1),c,x,y,z,w,h,d)
 const cyl=(b,c,x,y,z,r1,r2,h,n=16,rx=0,rz=0)=>push(b,new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,1,1,1,rx,0,rz)
 const ball=(b,c,x,y,z,sx,sy,sz)=>push(b,new THREE.SphereGeometry(1,16,10),c,x,y,z,sx,sy,sz)
 const rod=(b,c,a,d,r)=>{const A=new THREE.Vector3(...a),D=new THREE.Vector3(...d),dir=D.clone().sub(A),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize()),e=new THREE.Euler().setFromQuaternion(q),mid=A.addScaledVector(dir,.5);push(b,new THREE.CylinderGeometry(r,r,dir.length(),8),c,...mid.toArray(),1,1,1,e.x,e.y,e.z)}
 // Closed grand-piano plan: straight hinge, shallow bass curve, rounded tail. The opening is under the lid itself.
 const outline=new THREE.Shape();outline.moveTo(-21,10);outline.lineTo(17,10);outline.bezierCurveTo(30,10,28,-4,15,-5);outline.bezierCurveTo(3,-6,4,-12,-9,-12);outline.lineTo(-21,-12);outline.closePath()
 const contour=outline.getPoints(9);if(contour[0].distanceToSquared(contour[contour.length-1])<1e-8)contour.pop();if(THREE.ShapeUtils.isClockWise(contour))contour.reverse();const faces=THREE.ShapeUtils.triangulateShape(contour,[]);yield "outline"
 const plan=depth=>{let p=[],ix=[],n=contour.length;for(const z of [0,depth])for(const q of contour)p.push(q.x,q.y,z);for(let [a,b,c]of faces){const A=contour[a],B=contour[b],C=contour[c];if((B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x)<0)[b,c]=[c,b];ix.push(a,c,b,a+n,b+n,c+n)}for(let i=0;i<n;i++){let j=(i+1)%n;ix.push(i,j,j+n,i,j+n,i+n)}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g}
 const b=B();push(b,plan(2.7),black,0,.4,0,1,1,1,-Math.PI/2);yield "case";push(b,plan(.20),gold,0,3.13,0,.96,.91,1,-Math.PI/2);yield "sound board"
 const edge=outline.getPoints(12).map(p=>[p.x,-p.y]);for(let i=0;i<edge.length-1;i++){const a=edge[i],d=edge[i+1];rod(b,dark,[a[0],3.1,a[1]],[d[0],3.1,d[1]],.53);rod(b,gold,[a[0],3.65,a[1]],[d[0],3.65,d[1]],.085);yield "rim"}
 for(const [x,z] of [[-18,-7],[-18,8],[18,-3]]){cyl(b,dark,x,-4,z,1.28,.85,8);cyl(b,black,x,-10,z,.75,1.0,5);ball(b,black,x,-13.1,z,1.2,1.2,1.2);cyl(b,gold,x,-14.4,z,.83,.83,.7);yield "turned leg"}
 cube(b,dark,-24,1.6,0,5,2.5,19);cube(b,felt,-24,3.0,0,4.8,.15,18.4)
 for(let i=0;i<30;i++){const z=-9+(i+.5)*.6;cube(b,ivory,-24.1,3.25,z,4.4,.47,.55);if(i%7!==2&&i%7!==6)cube(b,dark,-22.8,3.63,z+.25,1.9,.42,.35);if(i%5===4)yield "keys"}
 // Gold iron bars, tuning pins, grouped exterior string courses, red felt.
 for(let x=-18;x<21;x+=7){rod(b,gold,[x,3.62,-9],[x+2,3.62,9],.32);yield "iron frame"}
 for(let j=0;j<112;j++){const z=-8.8+17.6*j/111,end=20-Math.max(0,z-2)*1.7;rod(b,j%4===0?gold:[.58,.33,.12],[-20,3.94,z],[end,3.94,z*.82],.047);if(j%4===3)yield "strings"}
 cube(b,felt,-18,4.05,0,.6,.3,18);yield "felt"
 const propB=B();cyl(propB,gold,0,0,0,.24,.33,1);const prop=show(finish(propB),solid,"lid prop");prop.position.set(-9,9,7);yield "lid prop"
 const body=show(finish(b),solid,"outer piano");yield "body"
 const lidB=B();push(lidB,plan(.65),dark,0,0,0,1,1,1,-Math.PI/2);push(lidB,plan(.15),wood,0,-.17,0,.97,.94,1,-Math.PI/2);const lid=show(finish(lidB),solid,"raised lid");lid.geometry.translate(0,0,10);lid.position.set(0,3.9,-10);yield "lid"
 // Inner gold frame and a dark arched back. Near hammer on the left provides scale.
 const bridgeB=B();cube(bridgeB,wood,0,2.65,-23,12,1.7,60);for(const x of [-6,-3,3,6]){cube(bridgeB,gold,x,3.55,-23,.28,.38,60);yield "bridge rail"}
 for(let j=0;j<12;j++){cube(bridgeB,gold,0,3.3,3-j*4.7,12,.23,.4);yield "frame crossbar"}
 const bridge=show(finish(bridgeB),solid,"gold bridge");yield "bridge"
 const backB=B();cube(backB,blue,0,13,-47,40,21,2);for(let x=-18;x<=18;x+=6){cube(backB,dark,x,12,-45.7,.5,20,.6);cube(backB,gold,x,21,-45.5,.35,.35,2);yield "back rib"}const back=show(finish(backB),solid,"hall back");
 const wallsB=B();for(const x of [-15,15]){cube(wallsB,black,x,10,-22,2,20,52);for(let z=0;z>-46;z-=7){cube(wallsB,gold,x*.93,11,z,.4,18,.4);yield "wall bands"}}const walls=show(finish(wallsB),solid,"hall sides");yield "hall"
 const hammers=[];for(let j=0;j<8;j++){const h=B(),x=j%2?-4.0:4.0,z=-4-j*5.2;cube(h,wood,0,0,0,.65,5,.65);cube(h,felt,0,3.1,-.4,2.8,2.1,2.4);cube(h,gold,0,-2.4,0,1.4,.55,1.4);let o=show(finish(h),solid,"hammer "+j);o.position.set(x,6,z);hammers.push(o);yield "hammer"}
 // Once the frame rises it is a road of golden drops. A single instanced solid shape supplies all 180 courses.
 const src=new THREE.BoxGeometry(1,1,1),sg=new THREE.InstancedBufferGeometry();sg.index=src.index;sg.setAttribute("position",src.attributes.position);const rails=[],rain=[],N=180;for(let j=0;j<N;j++){let k=j/(N-1),a=j*2.39996323,r=13+Math.sqrt(k)*110;rails.push(-15+k*30,7,65,k);rain.push(Math.cos(a)*r,-24+Math.sin(a)*r,12+random()*23);if(j%24===23)yield "rain courses"}
 sg.setAttribute("aRail",new THREE.InstancedBufferAttribute(new Float32Array(rails),4));sg.setAttribute("aRain",new THREE.InstancedBufferAttribute(new Float32Array(rain),3));sg.instanceCount=N;const strings=show(sg,stringsMat,"rising strings");keep(src);yield "rising strings"
 // Small player and keys of light, on a rocky golden island. The pose is the shared seated folk; keys shift visually without sounding.
 const ib=B();cyl(ib,wood,0,2.6,0,6,5.2,1.6,32);cyl(ib,gold,0,3.38,0,5.94,5.94,.12,32);yield "island"
 cube(ib,dark,0,4.60,-1.45,6.8,1.10,2.2);cube(ib,gold,0,5.14,-.2,6.7,.22,1.2);cube(ib,black,0,4.8,1.0,2.2,.33,.85);for(const x of [-.86,.86])cube(ib,dark,x,4.15,1.0,.24,1.1,.24);yield "piano bench"
 for(let j=0;j<20;j++){cube(ib,ivory,-3.1+j*.326,5.25,.26,.29,.16,1.03);if(j%7!==2&&j%7!==6)cube(ib,black,-2.95+j*.326,5.38,-.05,.18,.18,.53);if(j%5===4)yield "island keys"}
 const island=show(finish(ib),solid,"piano island");island.position.z=-23;yield "piano island"
 const folk=yield* createFolk(THREE,{count:1,seed:Math.floor(random()*1e6),kinds:[0],glow:false});scene.add(folk.group);folk.group.name="pianist";folk.uniforms.uSide.value.set(-.7,.8,-.4);folk.uniforms.uColour.value.set(1.05,.72,.40);folk.uniforms.uRim.value.set(.65,.45,.18);folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;folk.set(0,{at:[0,3.52,-22],turn:Math.PI,tall:5.0,kind:0,act:"sit",pixels:120,coat:[.10,.15,.23]})
 const water=show(new THREE.PlaneGeometry(300,300),waterMat,"still water");water.rotation.x=-Math.PI/2;water.position.set(0,1,-25);water.renderOrder=1
 const sky=show(new THREE.SphereGeometry(240,24,12),skyMat,"star sky");sky.renderOrder=2
 // Wing with a curved edge, standing high over the distant island. The moon is below the rim, lit on the near hemisphere.
 const wingB=B();push(wingB,plan(.24),blue,0,0,0,1.6,1.6,1, -Math.PI/2);const wing=show(finish(wingB),wingMat,"night wing");wing.position.set(0,25,-78);wing.rotation.x=-Math.PI*.36;yield "night wing"
 const mb=B();ball(mb,[3.4,2.12,1.14],0,0,0,10.5,10.5,1.8);const moon=show(finish(mb),solid,"quiet moon");moon.position.set(0,17,-62);yield "moon"
 let clock=0,beat=0,since=-1,gone=-1,seenOwn=0,bl=0,was=0,lastExit=[0,0,0],ready=false;const aim=new THREE.Vector3(),q0=new THREE.Quaternion()
 const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.24,see(e,own,open,she){
 if(!ready)return;if(since>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own
 const k=gone<0?0:soft(.25,3.0,gone),h=gone>=0?1-k:ease(.05,.93,own),showIn=sat(open)*(1-k),inside=h*showIn
 if(gone>=0&&own<1){const fly=.92*soft(0,3.2,gone)+.08*soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=6*fly,dz=Math.max(AWAY,142-e.position.z)*fly;lastExit=[dx,dy,dz];e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;const a=ease(0,2.6,gone)*(1-ease(9.2,10.4,gone));q0.copy(e.quaternion);e.lookAt(aim.set(0,1,-1));e.quaternion.slerp(q0,1-a);e.updateMatrixWorld();for(let j=0;j<6;j++)site.box[j]=WIDE[j]-lastExit[j%3]}
 else if(gone<0)for(let j=0;j<6;j++)site.box[j]=mix(SHUT[j],WIDE[j],bl)
 body.visible=h<.97;lid.visible=h<.97;lid.rotation.x=-mix(.51,.69,bl);prop.visible=body.visible;const rise=17*Math.tan(-lid.rotation.x);prop.scale.y=rise;prop.position.y=3.9+rise*.5;u.uOpen.value=inside;u.uBloom.value=bl
 bridge.visible=inside>.01&&bl<.96;bridge.position.y=-5*bl;back.visible=walls.visible=inside>.01&&bl<.94;back.position.y=walls.position.y=24*bl;for(let j=0;j<hammers.length;j++){let o=hammers[j];o.visible=inside>.01&&bl<.96;o.position.y=6+.7*Math.sin(clock*.9+j*.78)*(.5+.5*beat)-11*bl}
 strings.visible=inside>.002;island.visible=inside>.01;folk.group.visible=inside>.01;water.visible=inside>.002;sky.visible=inside>.002;wing.visible=inside>.01&&bl>.02;moon.visible=wing.visible;wing.scale.setScalar(Math.max(.001,bl));moon.scale.setScalar(Math.max(.001,soft(.1,.9,bl)))
 if(she){const p=u.uHerAt.value;p.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.05,mix(1.15,her.radius,own)));u.uHerLight.value.w=1/(p.w*her.reach)**2}
 }}
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));clock+=dt;beat+=(sat(m.hitKick)+.35*sat(m.hitSwell)-beat)*(1-Math.exp(-dt*4));if(sat(m.release)>.04&&was<=.04&&since<0){since=0;gone=-1}was=sat(m.release);if(since>=0)since+=dt;if(gone>=0)gone+=dt
 bl=since<0?0:soft(.25,4.6,since);u.uT.value=clock;u.uBeat.value=beat;folk.step(clock);eye.position.set(.18*Math.sin(clock*.12)*bl,mix(9,12,bl),mix(5,10,bl));eye.lookAt(aim.set(0,mix(4.6,4.8,bl),-23));eye.updateMatrixWorld();her.step(h,eye,dt);ready=true;site.see(eye,1,1)},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){folk.dispose();for(const o of new Set(kept))o.dispose()}}
}
