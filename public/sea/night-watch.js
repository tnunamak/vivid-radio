
// A watch made of brass worlds. The little seconds door is the way into the escapement; the spring releases a sky of turning lands.
import {createHer, HER} from "./night-her.js"
import {createFolk} from "./night-folk.js"
import {createLookBack} from "./night-leave.js"
export const about = {name:"watch", says:"a pocket watch whose brass wheels rise into a sky of little turning worlds"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k=sat((x-a)/(b-a)); return k*k*(3-2*k) }, mix=(a,b,k)=>a+(b-a)*k
const TAU=2*Math.PI, GATE=[0,-3.3,5], BOX=[-40,-11,-30,19,39,7], WIDE=BOX.slice()
const VS = `varying vec3 p,n,w,o;
void main(){vec4 a=vec4(position,1.);vec3 N=normal;o=normal;
#ifdef USE_INSTANCING
a=instanceMatrix*a; N=mat3(instanceMatrix)*N;
#endif
p=a.xyz; vec4 b=modelMatrix*a;w=b.xyz;n=normalize(mat3(modelMatrix)*N);gl_Position=projectionMatrix*viewMatrix*b;}`
// The air in the watch and over it. b 0: the dark of the movement, a little lamplight low behind the wheels. b 1: night over a sea of cloud; m: towards the moon.
const AIR = `vec3 air(vec3 r,vec3 m,float b){float y=r.y,x=max(0.,1.-dot(r,m));
 vec3 dark=vec3(.007,.008,.020)+vec3(.060,.030,.016)*exp(-(r.x*r.x*5.+(y+.10)*(y+.10)*7.))+vec3(.010,.020,.050)*smoothstep(.0,.9,y+r.x*-.4);
 vec3 night=mix(mix(vec3(.050,.044,.110),vec3(.006,.011,.042),smoothstep(-.04,.42,y)),vec3(.020,.020,.062),smoothstep(-.02,-.38,y));
 return mix(dark,night+vec3(.10,.085,.075)*exp(-x*30.)+vec3(.030,.028,.048)*exp(-x*6.),b);}
`
const FS = `varying vec3 p,n,w,o;uniform vec3 uColor;uniform float uMetal,uGlow,uDial,uRoom,uBloom,uHaze,uAway;uniform vec3 uRubyAt,uLampAt,uMoonAt; ${HER}${AIR}
void main(){vec3 N=normalize(n), E=normalize(cameraPosition-w), L=normalize(vec3(-.65,.8,.55)), M=reflect(-E,N);
// a turned plate mirrors in rays from its middle, as the plates of a good watch do
vec2 q=abs(o.y)>.9?p.xz:p.xy;float plate=smoothstep(.9,.99,max(abs(o.y),abs(o.z)))*uMetal,ray=.5+.5*cos(2.*atan(q.y+1e-5,q.x+1e-5)-1.1+2.2*(E.x+E.y));
float lit=max(dot(N,L),0.),sheen=mix(smoothstep(-.1,.95,dot(M,L)),.15+.85*ray*ray,plate*.75),edge=1.-max(dot(N,E),0.);edge*=edge;
vec3 c=uColor*(.17+.70*lit*(1.-.45*uMetal)+uMetal*sheen*.62+uGlow)+vec3(1.,.76,.38)*pow(max(dot(N,normalize(L+E)),0.),30.)*uMetal*.55+uColor*her(w,N);
if(uRoom>.5){
 vec3 red=uRubyAt-w,warm=uLampAt-w,moon=normalize(uMoonAt-w),back=normalize(vec3(-.35,.62,-.70)),K=mix(back,moon,uBloom);
 float rr=dot(red,red),ww=dot(warm,warm),rl=max(dot(N,red*inversesqrt(rr+.01)),0.)/(1.+rr*.010),ll=max(dot(N,warm*inversesqrt(ww+.01)),0.)/(1.+ww*.020),behind=max(dot(N,K),0.),g=max(dot(N,normalize(normalize(mix(warm,red,uBloom))+E)),0.);g*=g;g*=g;g*=g;
 vec3 light=mix(vec3(.030,.034,.060),vec3(.135,.150,.27)*(.7+.3*N.y),uBloom)+vec3(1.,.50,.16)*ll*2.7*(1.-uBloom)+vec3(1.15,.44,.20)*rl*2.1*uBloom+mix(vec3(.16,.30,.62),vec3(.62,.64,.80),uBloom)*behind*mix(.9,.85,uBloom);
 c=uColor*(light*(1.+uMetal*.35*(mix(smoothstep(-.1,.9,dot(M,K)),ray*ray,plate)*2.-1.))+uGlow)+uColor*uMetal*smoothstep(.1,1.,dot(M,K))*mix(vec3(.10,.17,.34),vec3(.55,.55,.66),uBloom)+vec3(1.,.60,.26)*g*uMetal*(ll*1.5+rl*uBloom)
  +edge*mix(vec3(.07,.14,.30)*(.3+.7*behind),vec3(.16,.17,.27)*(.35+.65*behind),uBloom)+uColor*her(w,N);
 vec3 D=w-cameraPosition;float d=length(D);vec3 r=D/d;c=mix(c,air(r,normalize(uMoonAt-cameraPosition),uBloom),max(uAway,1.-(1.-smoothstep(-7.,-25.,w.y)*uBloom*step(.0001,uHaze))*exp(-d*uHaze)));}
float dd=length(p.xy-vec2(0.,7.5)),a=atan(p.y-7.5,p.x);float cracks=(1.-smoothstep(.01,.055,abs(sin(a*9.+.042*dd*dd))))*smoothstep(10.,15.,dd);c*=1.-uDial*.27*cracks;
gl_FragColor=vec4(c,1.);}`
const SKY = `varying vec3 p;uniform float uBloom,uOpen,uT,uDay;uniform vec3 uMoonAt;${AIR}
void main(){vec3 r=normalize(p),m=normalize(uMoonAt-cameraPosition),c=air(r,m,uBloom);
 if(r.y<-.015){float h=-r.y+.02;vec2 q=vec2(r.x*1.25,r.z*.9)/(h+.10)*1.9+vec2(uT*.020,0.);float a=sin(q.x*1.3+sin(q.y*.9)*1.4)+sin(q.y*1.7+sin(q.x*.8+1.)*1.3),b=sin(q.x*3.1+a*1.2+q.y*.7)+sin(q.y*3.7-a+q.x*.5),t=smoothstep(-1.6,2.6,a+.55*b*smoothstep(.02,.10,h));
  float to=exp(-abs(r.x/max(.05,-r.z)-m.x/max(.05,-m.z))*2.2);c=mix(c,mix(vec3(.010,.011,.040),vec3(.085,.080,.165)+vec3(.15,.12,.10)*to,t*t),uBloom*smoothstep(.02,.11,h)*.85);}
 else{vec2 g=r.xy/max(.15,-r.z)*24.,i=floor(g),f=g-i-.5;vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,71.9))))*43758.5);
  c+=uBloom*vec3(.80,.72,.58)*step(.60,h.z)*(1.-smoothstep(.02,.05+.06*(h.z-.6),length(f-(h.xy-.5)*.7)))*(.3+.7*h.x)*(.8+.2*sin(uT*.9+h.y*30.))*smoothstep(.02,.16,r.y)*step(.15,-r.z);}
 c=mix(vec3(.006,.007,.018),c,uDay);gl_FragColor=vec4(c*uOpen,uOpen);}`
export function* create({THREE, random, width,height}){
 const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(52,width/Math.max(1,height),.2,1500), her=createHer(THREE,{tall:1.4}), owned=new Set();
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), exterior=new THREE.Group(), room=new THREE.Group();scene.add(exterior,room);
 const keep=o=>(owned.add(o),o), mat=(color,metal=0,glow=0)=>keep(new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...her.u,uColor:{value:new THREE.Color(color)},uMetal:{value:metal},uGlow:{value:glow},uDial:{value:0},uRoom:{value:0},uBloom:{value:0},uRubyAt:{value:new THREE.Vector3()},uLampAt:{value:new THREE.Vector3()},uMoonAt:{value:MOON_AT},uHaze:{value:0},uAway:{value:0}},toneMapped:false}));
 const MOON_AT=V(10,70,-230);yield "scene";const brass=mat(0xba7733,1), rim=mat(0xe8bd75,1,.08), dark=mat(0x32202a,.6), white=mat(0xf4e1c4,.12,.28), blue=mat(0x15365e,.75,.06), jewel=mat(0xa51637,.5,.65), lamp=mat(0xffb44a,.2,1.8), green=mat(0x3e6651,.08), stone=mat(0x7e6870,.1), cool=mat(0x5a829b,.8,.16),windowLight=mat(0xffd99b,.08,1.3),roofPaint=mat(0x8e5445,.15,.15);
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
 {const g=new THREE.CylinderGeometry(R-.3,R-.3,11.2,96,1,true),k=g.index.array;for(let i=0;i<k.length;i+=3){const a=k[i];k[i]=k[i+1];k[i+1]=a}const a=g.attributes.normal.array;for(let i=0;i<a.length;i++)a[i]*=-1;const inner=mesh(g,dark,exterior,0,cy,-.5);inner.rotation.x=Math.PI/2;}yield "inside of the case"; // without it the sea shines in under the door
 ring(R-.12,.68,rim,exterior,0,cy,zf);yield "front rim";ring(R-.3,.38,brass,exterior,0,cy,-6);yield "back rim";
 const dial=new THREE.Shape();dial.absarc(0,cy,R-.45,0,TAU,false);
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
 function* gear(r,N,broad=0){const p=[],ix=[],n=N*6,inner=r-(broad||Math.min(1.85,r*.32)),levels=[[-.56,.17],[-.40,0],[.40,0],[.56,.17]];
  for(const [z,bevel] of levels){for(let j=0;j<n;j++){const f=j%6,a=j*TAU/n,tooth=Math.min(.56,r*.11),rad=r+(f===2||f===3?tooth:f===1||f===4?tooth*.75:-tooth*.7)-bevel;p.push(rad*Math.cos(a),rad*Math.sin(a),z)}yield 'gear bevel'}
  for(const z of [-.56,.56])for(let j=0;j<n;j++){const a=j*TAU/n;p.push(inner*Math.cos(a),inner*Math.sin(a),z)}
  for(let j=0;j<n;j++){const k=(j+1)%n;for(let l=0;l<3;l++){let o=l*n;ix.push(o+j,o+k,o+n+k,o+j,o+n+k,o+n+j)}
   ix.push(3*n+j,3*n+k,5*n+k,3*n+j,5*n+k,5*n+j, j,4*n+k,k,j,4*n+j,4*n+k,4*n+j,5*n+j,5*n+k,4*n+j,5*n+k,4*n+k)}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g};
 const tiny=new THREE.Group();tiny.name="door gear";tiny.position.set(0,-3.1,-2.5);exterior.add(tiny);mesh(yield* gear(3.2,24),rim,tiny,0,0,0);yield "seconds rim";
 const spokesSmall=[];for(let j=0;j<8;j++){const a=j*TAU/8;spokesSmall.push([1.6*Math.cos(a),1.6*Math.sin(a),.1,2.9,.30,.55,a])}instances(new THREE.BoxGeometry(1,1,1),rim,tiny,spokesSmall);sphere(.82,jewel,tiny,0,0,.65);ring(1.04,.11,lamp,tiny,0,0,.3);yield "seconds ruby";
 // Quiet: adjoining equal-pitch gears flank a narrow rising bridge. Keep the lower middle dark; the meeting of their teeth is above the lamp-holder.
 // Four wheels stand round the bridge; on the release each becomes a round town. N: teeth. at, size, lean: where it floats then, and how far it tips towards us.
 const definitions=[{x:-16,y:7,z:-38,r:12,N:40,at:[-9,6,7],size:.95,lean:-68},{x:5,y:7,z:-38,r:9,N:30,at:[-1,17,-46],size:1.95,lean:-60},{x:5,y:23.2,z:-38,r:7.2,N:24,at:[25,43,-112],size:1.5,lean:-64},{x:-16,y:26.2,z:-38,r:7.2,N:24,at:[-29,38,-128],size:1.7,lean:-62}],wheels=[];
 const gable=()=>{const P=[[-.6,-.6,0],[.6,-.6,0],[0,-.6,.8],[-.6,.6,0],[.6,.6,0],[0,.6,.8]],p=[];for(const k of [0,1,2,3,5,4,0,2,5,0,5,3,1,4,5,1,5,2,0,3,4,0,4,1])p.push(...P[k]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g};
 const lampAt=V(.55,2.0,-16.3),wheelMats=[],roomMats=[],made=new Map();
 const inMat=(m,i,haze=.0016)=>{const key=m.uuid+i+haze;if(made.has(key))return made.get(key);const clone=keep(m.clone()),q=clone.uniforms;q.uHerAt=her.u.uHerAt;q.uHerLight=her.u.uHerLight;q.uRoom.value=1;q.uLampAt.value=lampAt;q.uMoonAt.value=MOON_AT;q.uHaze.value=haze;if(i>=0)wheelMats.push({clone,i});roomMats.push(clone);made.set(key,clone);return clone};
 const deepMats=[brass,cool,rim].map(m=>inMat(m,-1,.0105));const plaster=mat(0xb9a392,.05),slate=mat(0x4c5f86,.15),copper=mat(0x9a5138,.35);
 for(let i=0;i<definitions.length;i++){const d=definitions[i],{x,y,z,r,N}=d,g=new THREE.Group(),metal=[brass,rim,cool,cool][i],broad=Math.min(3.3,r*.36);g.name="wheel "+i;g.position.set(x,y,z);room.add(g);mesh(yield* gear(r,N,broad),inMat(metal,i),g);yield "wheel outline";
  const spokes=[],plasterAt=[],slateAt=[],roofA=[],roofB=[],windows=[],trees=[],lamps=[],hub=r*.27;for(let j=0;j<8;j++){const a=j*TAU/8,m=(hub+r-broad)/2;spokes.push([m*Math.cos(a),m*Math.sin(a),0,r-broad-hub+.5,.62,.88,a])}
  instances(new THREE.BoxGeometry(1,1,1),inMat(metal,i),g,spokes);const drum=disc(hub,1.1,inMat(metal,i),g,0,0,0);sphere(i===1?1.25:1.0,inMat(jewel,i),g,0,0,.9);ring(i===1?1.3:1.05,.13,inMat(lamp,i),g,0,0,.62);yield "spokes and sun";
  // the houses: an outer row of all heights, a tower here and there, trees between them, and a low row by the inner edge; windows on both sides
  const house=(rad,a,w,deep,h,dark)=>{const ca=Math.cos(a),sa=Math.sin(a),put=(u,v,z)=>[(rad+u)*ca-v*sa,(rad+u)*sa+v*ca,z];(dark?slateAt:plasterAt).push([...put(0,0,.5+h/2),deep,w,h,a]);(dark?roofA:roofB).push([...put(0,0,.5+h),deep*.95,w*.95,w*.85,a]);
   for(let l=0;l<Math.max(1,Math.floor(h/1.15));l++)for(const side of [-1,1])for(const v of [-.24,.24])if(random()<.72)windows.push([...put(side*(deep/2+.01),v*w,.5+h-.55-l*1.05),.06,w*.20,.42,a])};
  const plots=Math.round(N*.9);for(let j=0;j<plots;j++){const a=(j+.35*random())*TAU/plots,k=random();if(k<.80)house(r-.85,a,1.15+.35*random(),1.2,(k<.12?4.2:1.5)+1.3*random(),random()<.45);else trees.push([(r-.9)*Math.cos(a),(r-.9)*Math.sin(a),1.5,.62,.62,1.0,a]);}
  for(let j=0;j<plots/3;j++){const a=(j+.5)*TAU/plots*3;j%3?lamps.push([(r-broad+.25)*Math.cos(a),(r-broad+.25)*Math.sin(a),1.35,.16,.16,.16,0]):house(r-broad+.45,a,.8,.7,.9+.5*random(),j%2);}
  const put=(G,m,list)=>{const o=instances(G,inMat(m,i),g,list);o.visible=false;return o},cube=new THREE.BoxGeometry(1,1,1);keep(cube);
  const town=[put(cube,plaster,plasterAt),put(cube,slate,slateAt),put(gable(),slate,roofA),put(gable(),copper,roofB)];yield "houses and roofs";
  town.push(put(cube,windowLight,windows),put(new THREE.SphereGeometry(1,9,7),green,trees),put(new THREE.SphereGeometry(1,8,6),lamp,lamps));wheels.push({...d,g,town,broad,drum});yield "windows, trees and lamps";
 }
 // The bridge: planks with gaps, a handrail on both sides.
 const bridge=new THREE.Group();bridge.name="bridge";room.add(bridge);const planks=[],rails=[];for(let j=0;j<22;j++){const z=-3.3-j*1.1,y=z>-15.2?mix(-6.2,.2,(-z-3.3)/11.9):.2;planks.push([0,y,z,4.1,.22,.92,0,z>-15.2?.47:0])}
 for(const x of [-1.98,1.98]){for(let j=0;j<9;j++){const z=-3.6-j*2.8,y=z>-15.2?mix(-6.2,.2,(-z-3.3)/11.9):.2;rails.push([x,y+.65,z,.13,1.3,.13,0])}rails.push([x,-1.75,-9.25,.12,.12,13.5,0,.49],[x,1.5,-20.6,.12,.12,10.9,0])}
 const wood=mat(0x8a7f74,.1);instances(new THREE.BoxGeometry(1,1,1),inMat(wood,1),bridge,planks);instances(new THREE.BoxGeometry(1,1,1),inMat(rim,1),bridge,rails);yield "bridge";
 // Behind: more of the movement, one wheel behind the other into the dark. Only their edges catch the cold light from above.
 const deep=new THREE.Group();deep.name="deep";room.add(deep);const deepWheels=[];for(const [x,y,z,r,N,ry,rx] of [[-5,19,-58,15,44,.25,.1],[19,-5,-62,15,44,-.35,0],[-25,-9,-66,17,48,.3,-.1],[17,27,-82,20,54,-.3,.2],[-31,24,-92,22,60,.5,0],[1,1,-112,30,72,0,.12]]){const g=mesh(yield* gear(r,N,r*.17),inMat(z<-80?cool:brass,-1,.0105),deep,x,y,z),arms=[];for(let j=0;j<6;j++){const a=j*TAU/6;arms.push([r*.42*Math.cos(a),r*.42*Math.sin(a),0,r*.84,r*.045,.8,a])}instances(new THREE.BoxGeometry(1,1,1),inMat(z<-80?cool:brass,-1,.0105),g,arms);disc(r*.13,1.3,inMat(rim,-1,.0105),g,0,0,0);g.rotation.set(rx,ry,0,"YXZ");deepWheels.push({g,N});yield "wheels in the dark";}
 const folk=yield* createFolk(THREE,{count:1,seed:1,kinds:[4]});folk.group.name="crank attendant";room.add(folk.group);const light=(f,a,b,c,d)=>{f.uniforms.uColour.value.set(...a);f.uniforms.uSky.value.set(...b);f.uniforms.uSide.value.set(...c);f.uniforms.uRim.value.set(...d);f.high.value=height*.5;f.uniforms.uHerAt.value=her.u.uHerAt.value;f.uniforms.uHerLight.value=her.u.uHerLight.value};
 light(folk,[.80,.54,.29],[.075,.095,.19],[.7,.4,.6],[.23,.36,.59]);folk.set(0,{at:[.55,.32,-16.3],turn:-.7,tall:2.15,kind:4,act:"hold up a lantern",lamp:1,coat:[.22,.12,.075],show:1,pixels:100});yield "folk";
 const crank=ring(.67,.125,inMat(rim,1),room,1.25,1.2,-16.55);crank.name="crank";const shaft=box(.18,.93,.20,inMat(brass,1),room,1.25,.6,-16.55);yield "crank";
 // The people of the two nearest towns. They stand on the wheel and turn with it: their group is a child of it, its up is the wheel's.
 const towns=[];for(const [i,count,kinds,tall] of [[0,6,[0,2,1,5],2.0],[1,5,[1,0],1.5]]){const f=yield* createFolk(THREE,{count,seed:i+3,kinds});f.group.rotation.x=Math.PI/2;f.group.visible=false;wheels[i].g.add(f.group);light(f,[.50,.46,.50],[.16,.18,.32],[.2,.7,-.5],[.55,.52,.66]);
  const people=[];for(let j=0;j<count;j++){const walks=j%3!==1,w={a:-Math.PI/2+(j-(count-1)/2)*(i?1.1:.52)+.2*random(),rad:wheels[i].r-wheels[i].broad+(walks?1.35:.95),pace:walks?(j%2?-.55:.5):0,tall:tall*(.94+.12*random()),act:walks?"walk":["wave","lantern"][i]??"stand",lamp:j%4===2?0:1};people.push(w);f.set(j,{at:[0,0,0],tall:w.tall,act:w.act,lamp:w.lamp,show:0,pixels:80})}
  towns.push({f,people,i});yield "people of the towns";}
 // A moon that is a dial, far out over the cloud; and wheels too far off to have names.
 const far=new THREE.Group();far.name='far sky';room.add(far);const ivory=mat(0xf6e6cc,0,.50),ink=mat(0x3b3550,.1,.02),moon=disc(30,.45,inMat(ivory,-1,0),far,MOON_AT.x,MOON_AT.y,MOON_AT.z);moon.name="dial moon";ring(30,.7,inMat(rim,-1,0),far,MOON_AT.x,MOON_AT.y,MOON_AT.z+.3);const strokes=[];for(let j=0;j<12;j++){const a=j*TAU/12;strokes.push([MOON_AT.x+25.5*Math.sin(a),MOON_AT.y+25.5*Math.cos(a),MOON_AT.z+.6,j%3?.7:1.3,j%3?3.6:5.2,.2,-a])}instances(new THREE.BoxGeometry(1,1,1),inMat(ink,-1,0),far,strokes);yield "dial moon";
 const moonHands=[];for(const [len,w] of [[13,1.2],[20,.8]]){const h=mesh(new THREE.BoxGeometry(w,len,.2).translate(0,len*.42,0),inMat(ink,-1,0),far,MOON_AT.x,MOON_AT.y,MOON_AT.z+.9);moonHands.push(h)}
 {const list=[];for(let i=0;i<9;i++){const a=i*2.39996+.6,x=(i%2?1:-1)*(24+i*9),s=1+(i%4)*.55;list.push([x,18+14*Math.sin(a)+i*2.2,-120-i*17,s,s,s,a,-1.05+.25*Math.sin(a*3),.3*Math.sin(a*5)])}instances(yield* gear(5,18),inMat(cool,-1,.0062),far,list);}yield "distant wheels";
 const skyU={uBloom:{value:0},uOpen:{value:1},uDay:{value:1},uT:{value:0},uMoonAt:{value:MOON_AT}},sky=mesh(new THREE.SphereGeometry(600,20,12),keep(new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,toneMapped:false,uniforms:skyU,vertexShader:"varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:SKY})),room);sky.renderOrder=-5;yield "sky";
 let time=0, release=-1,gone=-1,seenOwn=0,show=0,turn=0,pulse=0,inT=0;const entry=V(0,-3.3,1), aim=V(0,1.4,-24),look=V(),outLook=V(-10,-4,-9);exterior.name='watch';room.name='interior';
 let lower=0;const visible=(own,open)=>{exterior.visible=own<.98||gone>=0;room.visible=own>.02&&open>.004&&gone<4.8;// on the way in the back of the case draws together and the little wheel rises out of the way; nothing vanishes at once
  {const out=gone>=0,a=out?0:ease(.06,.66,own),b=out?0:ease(.22,.82,own);backCase.scale.setScalar(Math.max(.001,1-a));backCase.visible=a<.995;tiny.position.y=-3.1+11*b;tiny.visible=b<.995;}sky.visible=room.visible&&open>.004;// out: the towns go home before a night that still stands whole; then it goes as it is, violet and with its clouds
  skyU.uOpen.value=gone<0?ease(0,.36,open)*ease(.02,.45,own)/* she is in before it is there: it comes up, and not in one picture */:ease(0,.30,open)*(1-ease(2.7,4.7,gone));skyU.uDay.value=gone<0?ease(.34,1,open):1;far.visible=room.visible&&show>.04&&own>=.98&&gone<0;deep.visible=room.visible&&show<.97&&gone<0;folk.group.visible=room.visible&&lower<60&&gone<0;if(gone<0)bridge.position.y=-lower-9*(1-ease(.02,.5,own));/* the bridge rises into the door */};
 const lookBack=createLookBack(THREE);
 const site={gate:GATE.slice(),box:BOX.slice(),stay:false,glow:.34,see(e,own,open,she){
  if(release>=0&&gone<0&&seenOwn>.5&&own<seenOwn-1e-5)gone=0;if(own<1||gone<0)seenOwn=own;visible(own,open);
  if(gone>=0&&own<1){lookBack.from(e,gone);const orig=e.position.clone(),oq=e.quaternion.clone(),fly=ease(0,3.65,gone),hold=ease(0,3,gone);exterior.visible=true;far.visible=room.visible&&gone<1.3;bridge.visible=crank.visible=shaft.visible=folk.group.visible=deep.visible=false;for(let i=0;i<wheels.length;i++)wheels[i].g.visible=room.visible&&(i===1?gone<2.8:gone<1.58);
   // the closed watch grows out of the ruby in the middle of the great town, while the towns go home into it; it is never there all at once
   {const g=ease(.05,2.6,gone),r=wheels[1].g.position;exterior.scale.setScalar(Math.max(.001,g));exterior.position.set(r.x*(1-g),r.y*(1-g),(r.z+3)*(1-g));}
   exterior.updateMatrixWorld(true);const ext=new THREE.Box3().setFromObject(exterior),centre=ext.getCenter(V()),size=ext.getSize(V());const want=ext.max.z+(size.x*.5+2)*e.projectionMatrix.elements[0]*1.24;
   e.position.x=mix(e.position.x,centre.x,hold);e.position.y=mix(e.position.y,centre.y,fly);e.position.z=Math.max(orig.z+100*fly,mix(orig.z,want,ease(.2,2.8,gone)));e.lookAt(centre);e.quaternion.copy(oq.clone().slerp(e.quaternion,ease(0,2.8,gone)));lookBack.to(e,orig,oq);
   // Crop is measured before the lens is moved. Include the actual moving lid, hands, door gear, chain and every instance in the old view coordinates, and pad for the next frame.
   const inverse=e.quaternion.clone().invert(),bounds=new THREE.Box3();for(let i=0;i<8;i++){const p=V(i&1?ext.max.x:ext.min.x,i&2?ext.max.y:ext.min.y,i&4?ext.max.z:ext.min.z).sub(e.position).applyQuaternion(inverse).applyQuaternion(oq).add(orig);bounds.expandByPoint(p)}bounds.expandByScalar(5.2);
   for(let j=0;j<3;j++){site.box[j]=bounds.min.getComponent(j);site.box[j+3]=bounds.max.getComponent(j)}
  }else if(gone<0)for(let i=0;i<6;i++)site.box[i]=BOX[i];
  if(she){const c=her.u.uHerAt.value;c.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.1,mix(1.15,her.radius,own)));her.u.uHerLight.value.w=1/(c.w*her.reach)**2;}
 }};
 const resize=(w,h)=>{eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix();folk.high.value=h*.5;for(const t of towns)t.f.high.value=h*.5};resize(width,height);eye.position.copy(entry);eye.lookAt(aim);visible(0,0);
 return {scene,eye,place:site,resize,step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));time+=dt;if(release<0&&(m.release>.06||m.after>.5))release=time;if(gone>=0)gone+=dt;
  const age=release<0?-1:time-release;show=ease(.2,4.2,age);pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*6);turn+=dt*(.13+.07*sat(m.low));tiny.rotation.z=-turn*1.8;h2.rotation.z=.75-turn*.11;lid.rotation.y=-.88-.07*show;
  if(seenOwn>.5&&gone<0)inT+=dt;
  // The great town turns in the middle; a second one comes by low and near, two more stand high in the haze.
  const away=ease(0,1.2,gone);
  for(let i=0;i<wheels.length;i++){const w=wheels[i],k=ease(.2+[.5,0,.2,.35][i],4.2+[.9,0,.3,.6][i],age)*(1-ease(.3,3.8,gone)),d=Math.max(0,age-1);w.k=k;
   w.g.position.set(mix(w.x,w.at[0]+(i===0?-5+Math.min(16,d*.62):0),k),mix(w.y,w.at[1]+(i===0?0:.5*Math.sin(time*.23+i*2)),k),mix(w.z,w.at[2],k));w.g.scale.setScalar(mix(1,w.size,k));w.g.rotation.set(w.lean*Math.PI/180*k,(i===0?.10:.05*(i-1.5))*k,(i===1||i===3?-1:1)*turn*40/w.N*mix(1,.55,k)+(i===1?Math.PI/w.N:0),"XYZ");if(gone>=0&&i!==1){const h=ease(0,1.6,gone),m=wheels[1];w.g.position.set(mix(w.g.position.x,m.g.position.x,h),mix(w.g.position.y,m.g.position.y,h),mix(w.g.position.z,m.g.position.z,h));w.g.scale.multiplyScalar(Math.max(.001,1-h));}w.g.visible=room.visible&&(gone<0||i===1&&gone<2.8||gone<1.58);
   const lift=ease(.12,.80,k)*(1-away);for(const o of w.town){o.visible=lift>.003;o.scale.set(1,1,Math.max(.001,lift));o.position.z=.5*(1-lift);}}
  for(const {f,people,i} of towns){const w=wheels[i],on=ease(.70,.98,w.k)*(1-ease(0,.5,gone));f.group.visible=w.g.visible&&on>.01;if(!f.group.visible)continue;for(let j=0;j<people.length;j++){const q=people[j];q.a+=q.pace*dt/q.rad;const a=q.a;f.set(j,{at:[q.rad*Math.cos(a),.56,-q.rad*Math.sin(a)],turn:q.pace?a+(q.pace>0?Math.PI:0):a+Math.PI/2,pace:Math.abs(q.pace),show:on})}f.step(time)}
  for(let i=0;i<deepWheels.length;i++)deepWheels[i].g.rotation.z=(i%2?-1:1)*turn*14/deepWheels[i].N;moonHands[0].rotation.z=-.9-turn*.02;moonHands[1].rotation.z=.6-turn*.10;
  crank.rotation.z=turn*2;const fallen=Math.max(0,age-.15);lower=Math.min(70,9*fallen*fallen);bridge.position.y=-lower;crank.position.y=1.2-lower;shaft.position.y=.6-lower;bridge.visible=crank.visible=shaft.visible=room.visible&&lower<60&&gone<0;const quiet=ease(0,4.6,inT),k=show,pull=ease(.0,6.5,age);const x=0.32*Math.sin(time*.145)*quiet*(1-k),y=mix(mix(-3.3,-1.7,quiet),27,k),z=mix(mix(1,.25,quiet),50,pull);
  skyU.uT.value=time;skyU.uBloom.value=show;
  eye.position.set(x,y,z);look.set(0,mix(1.4,-1.0,k),mix(-31,-75,k));eye.lookAt(look);eye.updateMatrixWorld();sky.position.copy(eye.position);her.step(h,eye,dt);
  lampAt.set(.55,2.0-lower,-16.3);for(const m of roomMats){m.uniforms.uBloom.value=show;m.uniforms.uAway.value=away}{const thin=Math.max(away,ease(.10,.90,show));for(const m of deepMats)m.uniforms.uAway.value=thin;const s=Math.max(.001,1-ease(.12,.95,show));for(const d of deepWheels)d.g.scale.setScalar(s)}/* the wheels in the dark go off into the air, smaller and smaller, before they are left out */for(const {clone,i} of wheelMats){clone.uniforms.uRubyAt.value.copy(wheels[i].g.position);clone.uniforms.uAway.value=0}if(folk.group.visible){folk.group.position.y=-lower;folk.set(0,{show:1-ease(.6,2.2,age)});folk.step(time)}
  // The stage does not call see() in the room: retain its great picture independent of music.after until genuine departure.
  if(gone<0&&seenOwn>.5)visible(1,1);else if(gone>=4.8){room.visible=false;exterior.visible=true;tiny.visible=backCase.visible=true;}
 },dispose(){folk.dispose();for(const t of towns)t.f.dispose();for(const a of owned)a.dispose()}};
}

