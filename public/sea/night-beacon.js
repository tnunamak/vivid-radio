// Somebody lights the last lighthouse. The dark land of clouds answers, one slowly turning tower at a time.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
export const about={name:"beacon",says:"one candle climbs the lighthouse and lights a lens; hundreds of lamps answer across a land of clouds"}
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0)),mix=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k)},soft=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*k*(k*(6*k-15)+10)}
const TAU=2*Math.PI, GATE=[0,-12.5,8.8], SHUT=[-20,-24,-20,20,27,20], WIDE=[-20,-24,-20,20,27,20], AWAY=100
const V=`attribute vec3 color;varying vec3 vP,vC;void main(){vec4 q=modelMatrix*vec4(position,1.);vP=q.xyz;vC=color;gl_Position=projectionMatrix*viewMatrix*q;}`
const F=HER+`varying vec3 vP,vC;uniform float uBeat;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),d=vec3(-9.,22.,13.)-vP;float q=max(dot(n,normalize(d)),0.);float v=.22+.66*q;float seam=.84+.16*smoothstep(.05,.22,abs(fract(vP.y*.55)-.5));vec3 c=vC*v*seam+vC*her(vP,n)*.46+vC*.065*max(0.,n.y);gl_FragColor=vec4(c,1.);}`
const LENS_F=HER+`varying vec3 vP,vC;uniform float uBloom,uBeat;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),e=normalize(cameraPosition-vP);float r=1.-abs(dot(n,e)),on=smoothstep(vC.b*.45,.55+vC.b*.45,uBloom);vec3 c=vec3(.075,.13,.16)*(.5+r)+vec3(1.65,.84,.24)*on*(.5+.5*r+.05*uBeat);c+=her(vP,n)*.18;gl_FragColor=vec4(c,1.);}`
const SKY_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F=`uniform float uOpen,uBloom;varying vec3 vP;void main(){if(uOpen<.002)discard;vec3 n=normalize(vP);float h=smoothstep(-.08,.65,n.y);vec3 c=mix(vec3(.17,.12,.20),vec3(.025,.038,.105),h);vec2 g=vec2(atan(n.z,n.x),asin(clamp(n.y,-1.,1.)))*78.;float a=fract(sin(dot(floor(g),vec2(121.3,73.7)))*43758.54);float star=step(.989,a)*(1.-smoothstep(.05,.20,length(fract(g)-.5)))*smoothstep(.0,.3,n.y);gl_FragColor=vec4((c+vec3(.55,.61,.85)*star)*uOpen,uOpen);}`
const CLOUD_F=HER+`uniform float uOpen,uBloom,uT;varying vec3 vP,vC;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){float a=uOpen*smoothstep(.04,.65,uBloom);if(a<.002)discard;vec2 p=vP.xz*.025+vec2(uT*.009,0.);float q=cloud(p)*.7+cloud(p*2.2)*.3;float h=smoothstep(.3,.86,q);vec3 c=mix(vec3(.075,.085,.16),vec3(.42,.34,.41),h);c+=vec3(.09,.065,.026)*exp(-abs(vP.x)*.018);gl_FragColor=vec4(c*a,a);}`
const TOWER_V=`attribute vec3 color;attribute vec4 aTower;uniform float uBloom,uAge;varying vec3 vC;void main(){float k=smoothstep(aTower.w,aTower.w+2.8,uAge);vec3 p=position*vec3(aTower.z*.085,aTower.z,aTower.z*.085)+vec3(aTower.x,2.,aTower.y);vC=color*(.65+.35*k)+vec3(1.5,.81,.24)*k*step(.91,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const TOWER_F=`uniform float uOpen,uBloom;varying vec3 vC;void main(){float a=uOpen*smoothstep(.05,.8,uBloom);if(a<.002)discard;gl_FragColor=vec4(vC*a,a);}`
const BEAM_V=`attribute vec4 aTower;attribute vec2 aBeam;uniform float uT,uAge,uBloom;varying vec2 vQ;varying float vLight;
void main(){float isMain=step(aTower.z,0.),age=max(0.,uAge-aTower.w);float ang=mix(aBeam.x+uT*.20944,3.14159265+1.15*sin(uT*.20944),isMain),c=cos(ang),s=sin(ang);vec2 dir=vec2(s,c),side=vec2(c,-s);float len=aBeam.y;float y=mix(2.+aTower.z,24.,isMain);side*=cameraPosition.y>=y?1.:-1.;vec2 p=aTower.xy+dir*position.x*len+side*position.y*position.x*len*.16;vQ=position.xy;vLight=smoothstep(0.,3.,age)*mix(.48,.8,isMain);gl_Position=projectionMatrix*viewMatrix*vec4(p.x,y+position.x*-.5,p.y,1.);}`
const BEAM_F=`uniform float uOpen,uBloom;varying vec2 vQ;varying float vLight;void main(){float a=vLight*uOpen*uBloom*(1.-smoothstep(.25,1.,abs(vQ.y)))*smoothstep(0.,.06,vQ.x)*(1.-smoothstep(.18,1.,vQ.x));if(a<.002)discard;gl_FragColor=vec4(vec3(1.0,.57,.17)*a*.34,0.);}`
export function* create({THREE,random,width,height}){
 const scene=new THREE.Scene(),eye=new THREE.PerspectiveCamera(60,width/Math.max(1,height),.3,600),kept=[],keep=x=>(kept.push(x),x),her=createHer(THREE,{tall:1.2,reach:5}),v=x=>({value:x}),u={uT:v(0),uBeat:v(0),uBloom:v(0),uOpen:v(0),uAge:v(0),...her.u}
 const over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}
 const paint=(vert,frag,more={})=>keep(new THREE.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,toneMapped:false,side:THREE.FrontSide,...more}))
 const solid=paint(V,F),glass=paint(V,LENS_F),skyMat=paint(SKY_V,SKY_F,{...over,side:THREE.BackSide}),cloudMat=paint(V,CLOUD_F,{...over,depthWrite:true}),towerMat=paint(TOWER_V,TOWER_F,{...over,depthWrite:true}),beamMat=paint(BEAM_V,BEAM_F,{...over,side:THREE.FrontSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});yield "materials"
 const stone=[.68,.65,.58],red=[.54,.20,.18],dark=[.090,.085,.11],copper=[.28,.38,.34],gold=[1.7,.86,.23],blue=[.19,.30,.49],rockC=[.13,.12,.16]
 const B=()=>({p:[],c:[],i:[]}),push=(b,g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const P=g.attributes.position,ix=g.index,o=b.p.length/3,m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz)),q=new THREE.Vector3();for(let j=0;j<P.count;j++){q.fromBufferAttribute(P,j).applyMatrix4(m);b.p.push(q.x,q.y,q.z);b.c.push(...c)}if(ix)for(let j=0;j<ix.count;j++)b.i.push(o+ix.getX(j));else for(let j=0;j<P.count;j++)b.i.push(o+j);g.dispose()}
 const quad=(b,c,a,d,e,f,rev=false)=>{let o=b.p.length/3;for(const q of [a,d,e,f]){b.p.push(...q);b.c.push(...c)}if(rev)b.i.push(o,o+2,o+1,o,o+3,o+2);else b.i.push(o,o+1,o+2,o,o+2,o+3)}
 const finish=b=>{let g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(b.p,3));g.setAttribute("color",new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);return g}
 const show=(g,m,name,parent=scene)=>{let o=new THREE.Mesh(keep(g),m);o.name=name;o.frustumCulled=false;parent.add(o);return o}
 const cube=(b,c,x,y,z,w,h,d)=>push(b,new THREE.BoxGeometry(1,1,1),c,x,y,z,w,h,d)
 const cyl=(b,c,x,y,z,r1,r2,h,n=24,rx=0,rz=0)=>push(b,new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,1,1,1,rx,0,rz)
 const ball=(b,c,x,y,z,sx,sy,sz)=>push(b,new THREE.IcosahedronGeometry(1,1),c,x,y,z,sx,sy,sz)
 const torus=(b,c,x,y,z,r,t,rx=0)=>push(b,new THREE.TorusGeometry(r,t,5,36),c,x,y,z,1,1,1,rx)
 const point=(r,a,y)=>[r*Math.sin(a),y,r*Math.cos(a)]
 const radius=y=>mix(9,5.7,sat((y+17.7)/35.7))
 // Outer wall, genuinely cut around an arched doorway; two skins and jambs. Back remains closed.
 const outer=B(),N=64,levels=[-17.7,-4,3.5,10.5,18],col=[stone,red,stone,red]
 const door=a=>Math.abs(a)<.43?-9+4*Math.sqrt(Math.max(0,1-(a/.43)**2)):-17.7
 for(let j=0;j<N;j++){const a=-Math.PI+j*TAU/N,d=a+TAU/N;for(let k=0;k<4;k++){let lo=levels[k],hi=levels[k+1],ya=k===0?door(a):lo,yb=k===0?door(d):lo,c=col[k].map(v=>v*(.88+.12*random()));for(const side of [0,1]){const r=side?.85:0;quad(outer,c,point(radius(ya)-r,a,ya),point(radius(yb)-r,d,yb),point(radius(hi)-r,d,hi),point(radius(hi)-r,a,hi),!!side)}if(k===0&&(ya>lo||yb>lo))quad(outer,dark,point(radius(ya)-.85,a,ya),point(radius(yb)-.85,d,yb),point(radius(yb),d,yb),point(radius(ya),a,ya))}
 if(j%4===3)yield "wall courses"}
 // Basalt island on the sea, crooked cut stairs, blue windows in the masonry.
 for(let j=0;j<8;j++){let a=j*TAU/8;ball(outer,rockC,8*Math.sin(a),-20,8*Math.cos(a),10,3.0,9);yield "basalt"}
 for(let j=0;j<10;j++){let a=.95-j*.095,r=13-j*.43;cube(outer,stone,r*Math.sin(a),-18.1+j*.065,r*Math.cos(a),4.1,.42,1.8);yield "crooked stair"}
 for(let j=0;j<2;j++){let y=-.5+j*11,z=radius(y)+.04;cube(outer,dark,0,y,z,1.8,2.8,.2);cube(outer,gold,0,y,z+.14,1.08,1.95,.15);cube(outer,stone,0,y-1.5,z+.28,2.1,.3,.63);yield "windows"}
 // Warm stone spiral visible through the entrance and a small lamp in the actual depth.
 for(let j=0;j<9;j++){let a=-1.2-j*.22,r=5.4;cube(outer,stone,r*Math.sin(a),-17+j*.65,r*Math.cos(a),2.7,.5,3.2);yield "entry stairs"}ball(outer,gold,0,-11,-5.5,.55,.75,.55);yield "entry lamp"
 cyl(outer,stone,0,18.5,0,8.3,6.4,1.1,36);cyl(outer,copper,0,19.3,0,7.9,7.9,.5,36);yield "gallery"
 for(let j=0;j<20;j++){let a=j*TAU/20;cyl(outer,dark,7.8*Math.sin(a),20.4,7.8*Math.cos(a),.13,.13,2.0,8);if(j%4===3)yield "railing posts"}
 torus(outer,copper,0,21.5,0,7.8,.14,Math.PI/2);yield "rail"
 for(let j=0;j<10;j++){let a=j*TAU/10;cyl(outer,copper,5.6*Math.sin(a),22.6,5.6*Math.cos(a),.26,.26,5.7,10);if(j%2===1)yield "lantern mullions"}
 cyl(outer,copper,0,25.1,0,3.8,6.0,2.1,32);cyl(outer,copper,0,26.4,0,.26,3.8,.85,24);yield "cap"
 const shell=show(finish(outer),solid,"lighthouse");yield "lighthouse"
 const xl=B();for(let j=0;j<5;j++){torus(xl,[.2,.4,j/5],0,22.3,0,1+j*.64,.27);yield "outside glass"}const outsideLens=show(finish(xl),glass,"outside lens")
 const candleB=B();ball(candleB,gold,0,0,0,.24,.42,.24);const candle=show(finish(candleB),solid,"candle");candle.position.set(0,21.5,2);yield "candle"
 // Stair tower made wide enough for a portrait lens. Continuous step wedge follows the ascent; there is no flat stage.
 const TA=-Math.PI*.16, SPAN=TAU*1.55, COUNT=64,Y0=-16,Y1=15.5,R=9.4
 const stairsB=B();for(let j=0;j<COUNT;j++){let a=TA+j/COUNT*SPAN,d=TA+(j+1)/COUNT*SPAN,y=mix(Y0,Y1,j/COUNT),r=6.7,R1=11.8;let c=stone.map(v=>v*(.7+.3*random()));quad(stairsB,c,point(r,a,y),point(r,d,y),point(R1,d,y),point(R1,a,y),true);quad(stairsB,dark,point(r,a,y-.52),point(r,a,y),point(R1,a,y),point(R1,a,y-.52));quad(stairsB,stone,point(R1,a,y-.52),point(R1,a,y),point(R1,d,y),point(R1,d,y-.52));if(j%4===0)cyl(stairsB,copper,point(r,a,y)[0],y+.75,point(r,a,y)[2],.12,.12,1.5,8);if(j%4===3)yield "winding stair"}
 const stairs=show(finish(stairsB),solid,"winding stair");yield "stair"
 const wb=B();for(let j=0;j<48;j++){let a=j*TAU/48,d=a+TAU/48;for(let k=0;k<5;k++){let y=-18+k*8,hi=Math.min(16.5,y+8),c=k%2?red:stone;quad(wb,c,point(13,a,y),point(13,d,y),point(13,d,hi),point(13,a,hi),true)}if(j%4===3)yield "inner wall"}const wall=show(finish(wb),solid,"stair surround")
 const winB=B();for(let j=0;j<8;j++){let a=TA+j*.85,y=-13+j*4.0,r=12.75;const p=point(r,a,y);push(winB,new THREE.BoxGeometry(1,1,1),blue,...p,2.6,3.4,.15,0,a,0);if(j%3===2)yield "blue windows"}const windows=show(finish(winB),solid,"blue windows")
 const nearB=B();cyl(nearB,dark,0,0,0,.38,.52,5.8,12);ball(nearB,copper,0,2.9,0,.56,.56,.56);const near=show(finish(nearB),solid,"foreground rail");yield "foreground rail"
 const lensB=B();for(let j=0;j<10;j++){let r=.55+j*.38;torus(lensB,[.2,.4,j/10],0,0,0,r,.22+.04*j);yield "Fresnel glass"}ball(lensB,[.2,.4,0],0,0,0,.9,.9,.7);const lens=show(finish(lensB),glass,"great Fresnel lens");lens.position.set(0,24,-14)
 const platformB=B();cyl(platformB,stone,0,15.0,-10,13,12.5,.8,48);for(let j=0;j<18;j++){let a=j*TAU/18;cyl(platformB,copper,12.6*Math.sin(a),16.3,-10+12.6*Math.cos(a),.12,.12,2,8);if(j%3===2)yield "gallery railing"}torus(platformB,copper,0,17.3,-10,12.6,.14,Math.PI/2);const platform=show(finish(platformB),solid,"lantern gallery");yield "lantern gallery"
 const folk=yield* createFolk(THREE,{count:1,seed:Math.floor(random()*1e6),kinds:[0],glow:false});scene.add(folk.group);folk.group.name="keeper";folk.uniforms.uSide.value.set(-.6,.8,-.4);folk.uniforms.uColour.value.set(1.1,.72,.35);folk.uniforms.uRim.value.set(.45,.30,.16);folk.uniforms.uHerAt=u.uHerAt;folk.uniforms.uHerLight=u.uHerLight;folk.set(0,{at:[0,-16,-8],tall:3.9,kind:0,act:"walk",pace:1.1,lamp:.9,pixels:125})
 // Hundreds of needle towers and their individual soft beams, one instanced draw each.
 const T=240,attr=[],beam=[],clouds=show(new THREE.PlaneGeometry(680,680),cloudMat,"cloud land");clouds.rotation.x=-Math.PI/2;clouds.position.set(0,1,-70);clouds.renderOrder=1
 const sky=show(new THREE.SphereGeometry(520,24,12),skyMat,"night sky");sky.renderOrder=3
 for(let j=0;j<T;j++){let a=j*2.39996323,r=28+Math.sqrt((j+.2)/T)*255;attr.push(Math.cos(a)*r*.38,-65-Math.abs(Math.sin(a)*r),6+random()*17,1+j/T*9);beam.push(random()*TAU,15+random()*33);if(j%8===7)yield "tower plots"}
 const tb=B();cyl(tb,stone,0,.45,0,.65,1,.9,8);cyl(tb,gold,0,.94,0,.8,.8,.1,8);cyl(tb,copper,0,1.03,0,.15,.8,.08,8);const tg0=finish(tb),tg=new THREE.InstancedBufferGeometry();tg.index=tg0.index;for(const k of ["position","color"])tg.setAttribute(k,tg0.attributes[k]);tg.setAttribute("aTower",new THREE.InstancedBufferAttribute(new Float32Array(attr),4));tg.instanceCount=T;const towers=show(tg,towerMat,"answering towers");keep(tg0);yield "needle towers"
 const bg=new THREE.InstancedBufferGeometry();bg.setAttribute("position",new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));bg.setIndex([0,1,2,0,2,3]);bg.setAttribute("aTower",new THREE.InstancedBufferAttribute(new Float32Array([0,-14,0,0,...attr]),4));bg.setAttribute("aBeam",new THREE.InstancedBufferAttribute(new Float32Array([0,104,...beam]),2));bg.instanceCount=T+1;const beams=show(bg,beamMat,"quiet beams");beams.renderOrder=2;yield "beams"
 let clock=0,arrived=-1,climb=0,beat=0,since=-1,gone=-1,seenOwn=0,bl=0,was=0,lastExit=[0,0,0],ready=false;const aim=new THREE.Vector3(),q0=new THREE.Quaternion()
 const site={gate:GATE.slice(),box:SHUT.slice(),stay:false,glow:.30,see(e,own,open,she){
 if(!ready)return;if(since>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own;if(arrived<0&&gone<0&&own<1&&open>.72&&e.position.distanceTo(aim.set(...GATE))<16)arrived=clock
 const k=gone<0?0:soft(.25,3.0,gone),h=gone>=0?1-k:ease(.05,.93,own),showIn=sat(open)*(1-k),inside=h*showIn
 if(gone>=0&&own<1){const fly=.92*soft(0,3.2,gone)+.08*soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(7.2,10.4,gone)),dx=-e.position.x*hold,dy=5*fly,dz=Math.max(AWAY,112-e.position.z)*fly;lastExit=[dx,dy,dz];e.position.x+=dx;e.position.y+=dy;e.position.z+=dz;const w=ease(0,2.6,gone)*(1-ease(9.2,10.4,gone));q0.copy(e.quaternion);e.lookAt(aim.set(0,2,0));e.quaternion.slerp(q0,1-w);e.updateMatrixWorld();for(let j=0;j<6;j++)site.box[j]=WIDE[j]-lastExit[j%3]}
 else if(gone<0)for(let j=0;j<6;j++)site.box[j]=WIDE[j]
 shell.visible=outsideLens.visible=candle.visible=h<.97;u.uOpen.value=inside;u.uBloom.value=bl;u.uAge.value=Math.max(0,since)
 stairs.visible=wall.visible=windows.visible=inside>.01&&bl<.98;stairs.position.y=-40*bl;wall.position.y=windows.position.y=-53*bl;near.visible=inside>.01&&bl<.8;
 folk.group.visible=inside>.02;platform.visible=lens.visible=inside>.02&&climb>.87;clouds.visible=towers.visible=beams.visible=inside>.002&&bl>.02;sky.visible=inside>.002
 if(she){const p=u.uHerAt.value;p.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.05,mix(1.15,her.radius,own)));u.uHerLight.value.w=1/(p.w*her.reach)**2}
 }}
 return {scene,eye,place:site,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));clock+=dt;beat+=(sat(m.hitKick)+.35*sat(m.hitSwell)-beat)*(1-Math.exp(-dt*4));if(sat(m.release)>.04&&was<=.04&&since<0){since=0;gone=-1}was=sat(m.release);if(since>=0)since+=dt;if(gone>=0)gone+=dt
 bl=since<0?0:soft(.2,4.8,since);climb=Math.max(arrived<0?0:soft(0,7.0,clock-arrived),bl);let a=TA+SPAN*climb,py=mix(Y0,Y1,climb),c=mix(0,1,ease(.78,1,climb));let px=mix(R*Math.sin(a),-2.3,c),pz=mix(R*Math.cos(a),-8.6,c)
 const goal=ease(.2,2.5,Math.max(0,since));px=mix(px,-2.3,goal);pz=mix(pz,-8.6,goal);py=mix(py,15.45,goal);folk.set(0,{at:[px,py,pz],turn:mix(a+Math.PI/2,Math.PI,Math.max(c,goal)),tall:3.9,act:since>3?"look up":climb>.80?"hold up a lantern":"walk",lamp:mix(.9,.3,bl),pace:1.15,pixels:125});folk.step(clock)
 const oy=mix(mix(-12.5,19,climb),20.0,c),ox=0,oz=mix(1.8,10,c);eye.position.set(mix(ox,0,bl),mix(oy,21,bl),mix(oz,11,bl));const f=folk.people[0].now;aim.set(mix(f.x,0,Math.max(c,bl)),mix(f.y+.55,15.8,Math.max(c,bl)),mix(f.z,-14,Math.max(c,bl)));if(climb<.02)aim.set(0,-12,-7);eye.lookAt(aim);eye.updateMatrixWorld();near.position.set(-1.35,-1-8*bl,-5).applyQuaternion(eye.quaternion).add(eye.position);candle.position.set(.85*Math.sin(clock*.3),21.5,1.6);u.uT.value=clock;u.uBeat.value=beat;her.step(h,eye,dt);ready=true;site.see(eye,1,1)},resize(w,h){eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()},dispose(){folk.dispose();for(const o of new Set(kept))o.dispose()}}
}
