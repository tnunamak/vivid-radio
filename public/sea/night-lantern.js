// A lantern in the sea, and the many lanterns in its light. One metre here is one metre there.
import {createHer, HER} from "./night-her.js"
import {createFolk,BONES,INKS} from "./night-folk.js"
export const about = {name:"lantern", says:"a lamplighter walks through silk; the light changes sides, and behind the gauze are lanterns inside lanterns, lit from the heart outward"}
const PI = Math.PI, TAU = 2 * PI, sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*(3-2*k) }, soft = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*k*(k*(k*6-15)+10) }, mix = (a,b,k) => a+(b-a)*k
const FLOOR = -2, GATE = [0,3,17.9], OUTSIDE = [-19.2,-20,-19.2,19.2,27,19.2], WIDE = [-24,-24,-24,24,30,24], HALLS = 9
const rAt = y => 2.65 + 15.15 * Math.pow(Math.max(0, Math.sin(PI*sat((y+12)/34))), .76)
const mouth = y => .215 * ease(-4,-2,y) * (1-ease(8,10,y))
const rad = (y,a) => rAt(y) * (1+.018*Math.cos(a*24))
const along = (y,a) => [Math.sin(a)*rad(y,a),y,Math.cos(a)*rad(y,a)]
const VERT = `varying vec3 vP,vN; varying vec2 vUv;
void main(){vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
vP=(modelMatrix*p).xyz; vN=normalize(mat3(modelMatrix)*n); vUv=uv;
gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const CLOTH = HER+`
uniform float uT,uGauze,uReveal,uLayer,uPulse,uInner,uAlpha,uBack; uniform vec3 uLamp,uWalker;
varying vec3 vP,vN; varying vec2 vUv;
float softBird(vec2 p){ float body=1.-smoothstep(.012,.026,length(p*vec2(1.,1.7))); float wing=1.-smoothstep(.003,.012,abs(p.y+.024*abs(sin(p.x*34.))-.30*abs(p.x))); return max(body,wing*(1.-smoothstep(.040,.065,abs(p.x)))); }
void main(){
vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;
float y=vUv.y, wave=sin(vUv.x*118.+sin(y*16.)*.9), fold=.5+.5*wave;
float seam=smoothstep(.87,1.,cos(vUv.x*150.8));
float thread=.5+.5*sin(y*460.+sin(vUv.x*72.)*.3), silk=.83+.08*fold+.04*thread-.22*seam;
float a=fract(vUv.x+uT*.004), b=y-.46-.037*sin(a*6.283);
float branch=(1.-smoothstep(.004,.011,abs(b+.07*a)))*(1.-smoothstep(.19,.27,abs(a-.18)));
float birds=max(softBird(vec2(a-.11,b-.035)),softBird(vec2(a-.23,b-.022)));
float spread=1.35+.13*abs(vP.x); vec3 w=vP-uWalker; float across=w.z-.26*w.x; vec2 f=vec2(across/spread,(w.y-.95*spread)/spread); float body=1.-smoothstep(.82,1.25,length(f/vec2(.35,.66))); float head=1.-smoothstep(.78,1.24,length((f-vec2(0.,.75))/vec2(.20,.24))); float figure=max(body,head)*exp(-.04*w.x*w.x);
float shadow=1.-mix(.26*branch+.42*birds,.46*figure,uInner)*(1.-uGauze);
float low=y-.35, heart=exp(-low*low*21.), facing=abs(dot(n,normalize(cameraPosition-vP)));
float rim=.26+.74*sqrt(max(facing,0.)), lit=1./(1.+.055*dot(vP-uLamp,vP-uLamp));
vec3 gold=mix(vec3(1.,.38,.16),vec3(1.,.70,.40),heart);
vec3 cream=mix(vec3(.51,.23,.09),vec3(.95,.61,.26),uLayer);
vec3 warm=gold*(.26+.86*heart+.21*(1.-smoothstep(.04,.46,y)))*rim*(.62+.38*fold);
vec3 hall=cream*(.026+1.16*lit*(.30+.70*max(dot(n,normalize(uLamp-vP+vec3(.001))),0.))+.22*fold*lit)+uBack*vec3(.85,.31,.10)*exp(-.10*(vP.x*vP.x+(.9*vP.y-.8)*(.9*vP.y-.8)))*(.5+.5*fold);
vec3 c=mix(warm,hall,uInner)*silk*shadow+her(vP,n)*mix(gold,cream,uInner)*.22;
float hem=max(1.-smoothstep(.012,.055,min(vUv.x,1.-vUv.x)),1.-smoothstep(.01,.04,y));
float crease=smoothstep(.93,.995,fold); float a1=uAlpha*mix(1.,.05+.47*hem+.15*crease,uGauze);
c=mix(c,cream*(.22+.44*hem+.28*crease),uGauze*uInner);
if(a1<.004)discard;gl_FragColor=vec4(c*a1,a1);
}`
const WOOD = HER+`
uniform vec3 uTint,uLamp; uniform float uKind,uReveal,uPulse,uRoom;
varying vec3 vP,vN; varying vec2 vUv;
void main(){
vec3 n=normalize(vN); float light=1./(1.+.06*dot(vP-uLamp,vP-uLamp));
float grain=.70+.26*sin(vP.y*12.+sin(vP.z*2.)*2.+vP.x*3.);
if(uKind>.5 && uKind<1.5){float slat=fract(vP.x*.55+.5);grain=(.73+.18*sin(vP.z*3.+vP.x*17.))*(.55+.45*smoothstep(0.,.035,min(slat,1.-slat)));}
float rim=.32+.68*max(0.,dot(n,normalize(vec3(-.6,.8,.3))));
vec3 c=uTint*grain*(.28+.6*rim+1.2*light+.42*uReveal)+uTint*her(vP,n); if(uKind>.5&&uKind<1.5)c=mix(c,uTint*grain*(.036+2.45*light*light)+uTint*her(vP,n)*.36,uRoom);
gl_FragColor=vec4(c,1.);
}`
// The ten cutaway lanterns share one ordered draw: only the three inner silk
// walls have fractional alpha. All further walls are opaque lit silk, not stacked veils.
const RING_V=`attribute vec4 aLamp;attribute vec2 aWall;varying vec3 vP,vN,vColor;varying vec2 vUv,vWall;varying vec4 vLamp;
void main(){vec4 p=instanceMatrix*vec4(position,1.);vP=(modelMatrix*p).xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vColor=instanceColor;vUv=uv;vLamp=aLamp;vWall=aWall;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const RING_F=`uniform float uT;varying vec3 vP,vN,vColor;varying vec2 vUv,vWall;varying vec4 vLamp;
float bird(vec2 p){float b=1.-smoothstep(.012,.026,length(p*vec2(1.,1.7)));float w=1.-smoothstep(.004,.013,abs(p.y+.024*abs(sin(p.x*34.))-.30*abs(p.x)));return max(b,w*(1.-smoothstep(.040,.065,abs(p.x))));}
void main(){float y=vUv.y,phase=vUv.x*82.+.8*sin(y*8.+uT*.30),fold=.5+.5*sin(phase),fine=.5+.5*sin(y*133.+phase*.18);
vec3 d=vLamp.xyz-vP,n=-normalize(vN);float r2=dot(d,d),lit=1./(1.+r2*.055),low=exp(-3.1*y*y);
float az=dot(vP-vLamp.xyz,vec3(n.z,0.,-n.x)),spread=1.15+.07*sqrt(r2);vec2 p=vec2((az+.3)/spread,(vP.y-vLamp.y-.22)/spread);
float person=max(1.-smoothstep(.84,1.24,length(p/vec2(.34,.68))),1.-smoothstep(.82,1.22,length((p-vec2(0.,.69))/vec2(.19,.24))));
float a=fract(vUv.x+uT*.003),b=y-.50-.028*sin(a*6.283),branch=(1.-smoothstep(.003,.013,abs(b+.06*a)))*(1.-smoothstep(.20,.28,abs(a-.18))),birds=max(bird(vec2(a-.11,b-.035)),bird(vec2(a-.23,b-.022)));
float shadow=1.-.33*person*lit-.12*branch-.18*birds,shade=.67+.26*fold+.07*fine+.08*cos(phase),hem=1.-smoothstep(.012,.062,min(y,1.-y));
float face=.55+.45*max(dot(n,normalize(d+vec3(.01))),0.);vec3 col=vColor*(.035+.31*low+1.45*lit*low*face+.14*hem)*shade*shadow;
col=mix(vec3(.015,.013,.030),col,vLamp.w);float alpha=mix(1.,(.56+.24*lit)*vLamp.w,step(vWall.x,2.5));if(alpha<.004)discard;gl_FragColor=vec4(col*alpha,alpha);}`
const SKY_V = `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F = `uniform float uSky; varying vec3 vP; void main(){float y=normalize(vP).y; vec3 c=mix(vec3(.014,.013,.030),vec3(.16,.072,.12),smoothstep(-.25,.65,y)); gl_FragColor=vec4(c*uSky,uSky);}`
export function* create({THREE, random, seed, width, height}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(54,width/Math.max(1,height),.15,3600), owned=new Set(), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), U=x=>({value:x})
  let qseed=(seed|0)||11; const rnd=typeof random==="function"?random:()=>{qseed=(Math.imul(qseed,1664525)+1013904223)|0;return (qseed>>>0)/4294967296}
  const by=V(), her=createHer(THREE,{by,reach:5.5}), lampAt=V(1.3,.5,-7), u={...her.u,uT:U(0),uReveal:U(0),uPulse:U(0),uLamp:U(lampAt),uWalker:U(V()),uRoom:U(0)}, base={uniforms:u,vertexShader:VERT,toneMapped:false}
  yield "lens and companion"
  const mat=(opts)=>{const m=new THREE.ShaderMaterial({...base,...opts});owned.add(m);return m}
  const wood=(color,kind=0)=>mat({fragmentShader:WOOD,uniforms:{...u,uTint:U(new THREE.Color(color)),uKind:U(kind)}})
  const dark=wood(0x3e291e), carved=wood(0xa06a32,2), floorMat=wood(0x92694b,1);yield "wood light"
  const cloth=(layer,inner=0,over=false)=>mat({fragmentShader:CLOTH,side:THREE.DoubleSide,uniforms:{...u,uGauze:U(0),uLayer:U(layer),uInner:U(inner),uAlpha:U(1),uBack:U(0)},...(over?{transparent:true,forceSinglePass:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}:{})})
  const outerCloth=cloth(0), innerHullMat=cloth(.72,1,true), nearCloth=[cloth(.17,1),cloth(.51,1),cloth(.92,1)],backMat=cloth(.92,1);backMat.uniforms.uBack.value=1;yield "silk light"
  const outer=new THREE.Group(), inside=new THREE.Group(), far=new THREE.Group(), central=new THREE.Group();outer.name="outer";inside.name="lane";far.name="far halls";central.name="smallest hall";scene.add(outer,inside,far,central);yield "frames"
  const mesh=(parent,g,m,order=0)=>{owned.add(g);const o=new THREE.Mesh(g,m);o.renderOrder=order;parent.add(o);return o}
  const inst=(parent,g,m,n)=>{owned.add(g);const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;parent.add(o);return o}
  const dummy=new THREE.Object3D(), up=V(0,1,0), a=V(), b=V(), d=V(), hands=V(), put=(o,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const rod=(o,i,p,q,r)=>{a.set(...p); b.set(...q); d.subVectors(b,a);dummy.position.copy(a).addScaledVector(d,.5);const len=d.length();dummy.quaternion.setFromUnitVectors(up,d.normalize());dummy.scale.set(r,len,r);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const tube=new THREE.CylinderGeometry(1,1,1,6,1,false);owned.add(tube);yield "wood"
  function* sheet(rows,n,point,parent,m) {const p=[],uv=[],ix=[],normal=[];for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){p.push(...point(j/rows,i/n));uv.push(i/n,j/rows)}yield "silk rows"}
    const A=V(),B=V(),N=V(),sample=(j,i,k)=>p[3*(j*(n+1)+i)+k]
    for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){const l=Math.max(0,i-1),r=Math.min(n,i+1),b=Math.max(0,j-1),t=Math.min(rows,j+1);A.set(sample(j,r,0)-sample(j,l,0),sample(j,r,1)-sample(j,l,1),sample(j,r,2)-sample(j,l,2));B.set(sample(t,i,0)-sample(b,i,0),sample(t,i,1)-sample(b,i,1),sample(t,i,2)-sample(b,i,2));N.crossVectors(A,B).normalize();normal.push(N.x,N.y,N.z);if(j<rows&&i<n){const k=j*(n+1)+i;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}}if(j%2===1)yield "silk normals"}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);yield "silk mesh";return mesh(parent,g,m)}
  const hull=yield* sheet(34,96,(t,s)=>{const y=mix(-12,22,t),g=mouth(y);return along(y,mix(g,TAU-g,s))},outer,outerCloth);hull.name="onion";const innerHull=mesh(scene,hull.geometry,innerHullMat,1);innerHull.name="inside hull"
  // The door is a seam in the onion itself. Both sides have a doubled, turned-back silk edge, anchored above and below.
  const folds=[];for(const side of [-1,1]){const p=new THREE.Group();outer.add(p);p.position.set(side*3.55,3,16.8)
    const fold=yield* sheet(20,10,(t,s)=>{const y=mix(-3,9,t),w=Math.sin(PI*t),edge=side*(.25+2.5*s*w);return [edge,y-3,-.25-1.55*Math.sin(PI*s)*w-.8*s]},p,outerCloth);folds.push(p);yield "fold"}
  const beams=[];for(let i=0;i<24;i++){const a=i*TAU/24;for(let j=0;j<24;j++){const y=mix(-12,22,j/24),ny=mix(-12,22,(j+1)/24);if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<mouth((y+ny)/2)+.017)continue;beams.push([along(y,a),along(ny,a),.085])}yield "ribs"}
  for(const s of [-1,1])for(let j=0;j<16;j++){const y=mix(-4,10,j/16),ny=mix(-4,10,(j+1)/16);beams.push([along(y,s*mouth(y)),along(ny,s*mouth(ny)),.15])}
  const ribs=inst(outer,tube,dark,beams.length);for(let i=0;i<beams.length;i++){rod(ribs,i,...beams[i]);if(i%3===2)yield "bent ribs"}ribs.instanceMatrix.needsUpdate=true
  const lathe=(rows,n=96)=>new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),n)
  mesh(outer,lathe([[.05,22],[2.8,22],[3.0,22.3],[3.8,22.7],[3.45,23.2],[2.6,23.7],[1.6,24.4],[.42,24.7],[.05,24.7]]),carved);yield "carved cap"
  mesh(outer,lathe([[.04,-14],[1.3,-14],[2.6,-13.3],[3.2,-12.6],[3.1,-12],[.04,-12]]),carved);yield "foot"
  const threads=inst(outer,tube,carved,45);rod(threads,0,[0,24.5,0],[0,26.8,0],.13);rod(threads,1,[0,-13.9,0],[0,-15.8,0],.17)
  for(let i=2;i<45;i++){const w=i*2.39996,R=.22+.50*rnd(),x=R*Math.sin(w),z=R*Math.cos(w);rod(threads,i,[x*.28,-15.7,z*.28],[x,-18.5-1.1*rnd(),z],.027)}threads.instanceMatrix.needsUpdate=true;yield "tassel"
  const floor=mesh(outer,new THREE.CylinderGeometry(15.4,15.4,.22,96),floorMat);floor.position.y=FLOOR-.11
  // The lintel is the continuous fold, not an arch in front. Two lit bands retreat inside it and a small floor comes to the very seam.
  const threshold=mesh(outer,new THREE.BoxGeometry(6.7,.18,3.3),floorMat);threshold.position.set(0,FLOOR-.09,16)
  const rim=inst(outer,tube,carved,6);let ri=0;for(const s of [-1,1]){rod(rim,ri++,[s*3.6,FLOOR,17.5],[s*3.15,7.8,17.1],.12);rod(rim,ri++,[s*3.15,FLOOR,15.9],[s*2.7,7.5,15.2],.08);rod(rim,ri++,[s*3.6,2.1,17.5],[s*4.5,2.8,15.8],.09)}yield "threshold"
  // A lane, three hanging silk bays in perspective; close posts at the edge, a lit hem behind the keeper.
  const curtains=[];for(let i=0;i<3;i++)for(const side of [-1,1]){
    const z=[8.1,3.5,-1.9][i], x=[1.52,2.36,3.20][i], h=[7.8,8.6,10.2][i], panel=new THREE.Group();panel.position.set(side*x,FLOOR,z);inside.add(panel);panel.name="silk bay "+i+" "+side
    const m=nearCloth[i]; const skin=yield* sheet(18,26,(t,p)=>[side*(.20*Math.cos(p*10*PI)+.07*Math.sin(t*PI)*Math.sin(p*20*PI)+.35*p),h*t,-4.9*p],panel,m);skin.renderOrder=5-i;curtains.push({panel,side,x,z,m});yield "hanging silk"
  }
  const backPanel=yield* sheet(20,96,(t,p)=>[mix(-6.2,6.2,p),FLOOR+11*t,-7.1+.29*Math.cos(p*12*PI)+.08*Math.sin(t*PI)*Math.cos(p*24*PI)],inside,backMat);backPanel.name="closed back silk";backPanel.renderOrder=2
  const postsNear=inst(inside,tube,dark,8);let ni=0;for(const side of [-1,1])for(const [x,z,h] of [[1.06,7.7,8.1],[2.22,3.5,9],[3.28,-1.9,10.4],[4.08,-7,10]])rod(postsNear,ni++,[side*x,FLOOR,z],[side*x,FLOOR+h,z],x<1.2?.20:.11);postsNear.name="near posts";const edges=inst(inside,tube,carved,8);ni=0;for(const side of [-1,1])for(const [x,z,h] of [[1.06,7.7,8.1],[2.22,3.5,9],[3.28,-1.9,10.4],[4.08,-7,10]])rod(edges,ni++,[side*(x-.13),FLOOR,z+.12],[side*(x-.13),FLOOR+h,z+.12],.033);edges.name="lit post edges";yield "posts"
  // Two circles make the one round hall: the upper band sits around the person, and its ribs run down to a dark platform.
  const farMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}), farLamp=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});owned.add(farMat);owned.add(farLamp)
  const ringGeo=new THREE.TorusGeometry(1,.0028,3,96);ringGeo.rotateX(PI/2)
  const nearRingGeo=new THREE.TorusGeometry(1,.012,4,96);nearRingGeo.rotateX(PI/2)
  const ring0=inst(central,nearRingGeo,farMat,2);put(ring0,0,0,FLOOR+.08,0,6.65,5,6.65);put(ring0,1,0,4.8,0,6.65,5,6.65);ring0.setColorAt(0,new THREE.Color(1.10,.49,.16));ring0.setColorAt(1,new THREE.Color(1.38,.75,.32));ring0.name="hero circles"
  const ribs0=inst(central,tube,carved,32);let si=0;for(let j=4;j<12;j++){const a=(j+.5)*TAU/16;for(let k=0;k<4;k++){const t=k/4,t1=(k+1)/4,point=t=>[(6.65+.35*Math.sin(PI*t))*Math.sin(a),mix(FLOOR+.08,4.8,t),(6.65+.35*Math.sin(PI*t))*Math.cos(a)];rod(ribs0,si++,point(t),point(t1),.12)}if(j%4===3)yield "hero ribs"}ribs0.name="hero ribs"
  const dais=mesh(central,new THREE.CylinderGeometry(6.4,6.4,.20,96),floorMat);dais.position.y=FLOOR-.10;dais.name="hero floor";yield "small round hall"
  // Nine concentric galleries, including the arcs before us. A band has lit hems and a soft darker edge; the intervals grow geometrically.
  const farRod=new THREE.CylinderGeometry(1,1,1,4,1,true), rings=inst(far,ringGeo,farMat,HALLS), posts=inst(far,farRod,farMat,HALLS*12)
  rings.name="distant rings";posts.name="distant ribs"
  const wallGeo=new THREE.CylinderGeometry(1,1,1,96,3,true,PI/2,PI);const wallLight=new THREE.InstancedBufferAttribute(new Float32Array((HALLS+1)*4),4),wallKey=new THREE.InstancedBufferAttribute(new Float32Array((HALLS+1)*2),2);wallGeo.setAttribute("aLamp",wallLight);wallGeo.setAttribute("aWall",wallKey)
  const wallMat=mat({vertexShader:RING_V,fragmentShader:RING_F,side:THREE.BackSide,transparent:true,forceSinglePass:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});const walls=inst(far,wallGeo,wallMat,HALLS+1);walls.name="cutaway silk walls";walls.renderOrder=2;walls.setColorAt(0,new THREE.Color(1,1,1));yield "silk galleries"
  const folk=yield* createFolk(THREE,{count:HALLS+1,seed:(seed|0)+17,kinds:[0],glow:true,order:4});scene.add(folk.group);folk.group.name="keepers";yield "keepers"
  const lookP=V(), walkerAt=[.6,FLOOR,2.4], peopleAt=Array.from({length:HALLS},()=>[0,0,0]), peopleAngle=new Float32Array(HALLS), peopleR=new Float32Array(HALLS), peopleY=new Float32Array(HALLS), peopleTall=new Float32Array(HALLS), peopleShow=new Float32Array(HALLS)
  const farLamps=inst(far,new THREE.SphereGeometry(1,12,8),farLamp,HALLS);farLamps.name="distant lights"
  const gold=new THREE.Color(), inks=[[1.2,.63,.24],[.88,.40,.31],[.45,.27,.65],[.20,.32,.65]], colors=[],wallsR=[6.65],wallsY=[FLOOR],wallsH=[6.8],wallColors=[new THREE.Color(1.22,.62,.23)]
  for(let i=0;i<HALLS;i++){const k=i/(HALLS-1),R=6.65*1.6**(i+1),Y=FLOOR+R*(.003+.014*i),H=5.6+.012*R,c=Math.min(2.999,k*3),j=Math.floor(c),v=c-j,ink=inks[j].map((x,n)=>mix(x,inks[j+1][n],v));gold.setRGB(...ink);colors.push(gold.clone());wallColors.push(gold.clone());wallsR.push(R);wallsY.push(Y);wallsH.push(H)
    put(rings,i,0,Y+.08,0,R,Math.max(2,R*.055),R)
    for(let n=0;n<12;n++){const a=PI/2+(n+.5)*PI/12,x=Math.sin(a)*R,z=Math.cos(a)*R;rod(posts,12*i+n,[x,Y,z],[x,Y+H,z],Math.max(.07,R*.0009))}
    rings.setColorAt(i,gold);for(let n=0;n<12;n++)posts.setColorAt(12*i+n,gold.clone().multiplyScalar(.25))
    const a=PI+(i%2?-1:1)*(.02+.065*rnd()),x=Math.sin(a)*(R-.65),z=Math.cos(a)*(R-.65),tall=1.78
    peopleAt[i][0]=x;peopleAt[i][1]=Y;peopleAt[i][2]=z;peopleAngle[i]=a;peopleR[i]=R-.65;peopleY[i]=Y;peopleTall[i]=tall
    const L=.13;put(farLamps,i,x+.35,Y+tall*.62,z,L,L*1.3,L);farLamps.setColorAt(i,gold.clone().multiplyScalar(1.4));yield "ring and light"
  }
  const skyU=U(0), skyMat=mat({vertexShader:SKY_V,fragmentShader:SKY_F,uniforms:{uSky:skyU},side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
  const sky=mesh(scene,new THREE.SphereGeometry(3200,18,10),skyMat,30);yield "night"
  let T=0, released=-1, gone=-1, seenOwn=0, pulse=0, shown=0, looked=false, farHidden=false
  const target=V(0,2.8,-9), centre=V(0,3.5,0), original=V(), q=new THREE.Quaternion(), inverse=new THREE.Quaternion(), corner=V(), lo=V(), hi=V(), farEye=new THREE.PerspectiveCamera(), rawQ=new THREE.Quaternion()
  const resize=(w,h)=>{width=w;height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()};resize(width,height)
  const wake=i=>ease(i*.43,i*.43+1.12,released),appearance=(own,open)=>{const outside=gone>=0||own<.45, room=gone<0?open:0, clear=shown
    // The outside shell is a solid lantern. The resident shell loses light as one cloth rather than breaking into a net.
    hull.visible=outside;outer.visible=outside||clear<.60;innerHull.visible=false;innerHullMat.uniforms.uAlpha.value=1-clear;innerHullMat.uniforms.uGauze.value=clear
    inside.visible=gone<0&&(clear<.995||own<.45)
    backPanel.visible=gone<0&&clear<.985;backPanel.position.y=-12*ease(.04,.90,clear);edges.visible=postsNear.visible;for(let i=0;i<curtains.length;i++){const p=curtains[i],k=ease(.08*(i>>1),.77+.10*(i>>1),clear);p.panel.position.x=p.side*(p.x+8.6*k);p.m.uniforms.uGauze.value=0;p.m.uniforms.uAlpha.value=1;p.panel.visible=gone<0&&k<.995}
    postsNear.visible=edges.visible=gone<0&&clear<.60;central.visible=!outside&&room>.002&&wake(0)>.004;far.visible=central.visible;farMat.color.setScalar(wake(0));farLamp.color.setScalar(1);if(far.visible){let litHalls=0;for(let i=0;i<HALLS;i++){const k=wake(i+1),c=colors[i];if(k<.004)continue;litHalls++;gold.copy(c).multiplyScalar(k);rings.setColorAt(i,gold);gold.copy(c).multiplyScalar(1.6*k);farLamps.setColorAt(i,gold);gold.copy(c).multiplyScalar(k*.25);for(let n=0;n<12;n++)posts.setColorAt(12*i+n,gold)}rings.count=farLamps.count=litHalls;posts.count=litHalls*12;for(const o of [rings,posts,farLamps])o.instanceColor.needsUpdate=true;
    let number=0;for(let i=litHalls;i>=0;i--){const k=wake(i),p=i?peopleAt[i-1]:walkerAt,R=wallsR[i],Y=wallsY[i],H=wallsH[i];if(k<.004)continue;put(walls,number,0,Y+H/2,0,R,H,R);walls.setColorAt(number,wallColors[i]);if(i)wallLight.setXYZW(number,p[0]+.35,p[1]+1.1,p[2],k);else wallLight.setXYZW(number,lampAt.x,lampAt.y,lampAt.z,k);wallKey.setXY(number,i,R);number++}walls.count=number;walls.instanceMatrix.needsUpdate=walls.instanceColor.needsUpdate=wallLight.needsUpdate=wallKey.needsUpdate=true;}u.uRoom.value=outside?0:room*(1-clear);
    skyU.value=room*clear;sky.visible=!outside&&skyU.value>.002;sky.position.copy(eye.position)
    u.uReveal.value=shown;outerCloth.uniforms.uGauze.value=0;outerCloth.uniforms.uAlpha.value=1;for(let i=0;i<folds.length;i++)folds[i].rotation.y=(i?1:-1)*.30*shown
    // One keeper belongs to the physical lantern; remote keepers disappear from the draw instantly on a departure.
    folk.group.visible=true;if(gone>=0&&!farHidden){farHidden=true;for(let i=0;i<HALLS;i++)if(peopleShow[i]){folk.set(i+1,{show:0});folk.people[i+1].now.show=0;peopleShow[i]=0}folk.step(T)}
  }
  const site={gate:GATE.slice(),box:OUTSIDE.slice(),stay:false,glow:.2,
    see(e,own,open,she){if(she||e!==eye||own<1){if(released>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
      if(gone>=0&&own<1){const fly=soft(0,5.6,gone),hold=ease(0,3,gone)*(1-ease(9,10.4,gone)),frame=ease(.5,3.8,gone)
        original.copy(e.position);rawQ.copy(e.quaternion);e.position.z+=100*fly;e.position.y+=3*fly;e.position.x*=1-hold
        // Keep a minimum portrait distance through the first look back, including its front depth.
        const tan=1/Math.max(.01,e.projectionMatrix.elements[5]),wide=tan*e.aspect,dist=19.2+19.2/Math.max(.08,wide*.91)
        e.position.z=mix(e.position.z,Math.max(dist,e.position.z),frame*hold);e.position.y=mix(e.position.y,centre.y+3,hold)
        farEye.position.copy(e.position);farEye.lookAt(centre);q.copy(farEye.quaternion);e.quaternion.copy(rawQ).slerp(q,hold);e.updateMatrixWorld(true)
        // For the translation alone this is WIDE minus delta; turning the lens needs the equivalent rotated bounds too.
        inverse.copy(e.quaternion).invert();lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity)
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inverse).applyQuaternion(rawQ).add(original);lo.min(corner);hi.max(corner)}
        site.box.splice(0,6,lo.x,lo.y,lo.z,hi.x,hi.y,hi.z);looked=true
      }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i];looked=false}
      // The post-draw own=1 call must not undo the compensation before the next bounds() call.
      appearance(own,open);if(she&&own<1){u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.03,mix(1.1,her.radius,own)));u.uHerLight.value.w=1/(u.uHerAt.value.w*her.reach)**2}
      else u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,Math.max(.03,her.radius*her.here));folk.uniforms.uHerAt.value.copy(u.uHerAt.value);folk.uniforms.uHerLight.value.copy(u.uHerLight.value)}}
  return {scene,eye,place:site,resize,
    step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;pulse+=(sat(m.hitKick)-pulse)*Math.min(1,dt*4);if(released<0&&(sat(m.release)>.05||sat(m.after)>.5))released=0;if(released>=0)released+=dt;if(gone>=0)gone+=dt
      shown=released<0?0:soft(.10,3.1,released);const rise=released<0?0:soft(.45,10,released), retreat=released<0?0:soft(.35,4.7,released)
      eye.position.set(.16*Math.sin(T*.09),mix(1.8,14.0,rise),mix(13.2,29.0,retreat));target.set(0,mix(-5.6,-3.0,rise),mix(-9,0,rise));eye.fov=mix(54,76,rise);eye.updateProjectionMatrix();eye.lookAt(target);eye.updateMatrixWorld()
      // He walks away through the illuminated lane, above the jellyfish; then his little circle is seen from above.
      const before= Math.max(0,T-17), wz=mix(2.1- Math.min(3.8,before*.28),-1.35,rise);walkerAt[0]=.7+.18*Math.sin(T*.12);walkerAt[2]=wz;folk.set(0,{at:walkerAt,tall:1.78,turn:PI,kind:0,act:rise>.85?"stand":"walk",pace:rise>.85?0:.28,lamp:1,pixels:100,coat:[.14,.075,.055],scarf:[.49,.23,.10],show:1})
      lampAt.set(walkerAt[0]-.4,FLOOR+1.15,wz-.08);u.uWalker.value.set(...walkerAt);const nowFar=gone<0&&wake(1)>.004
      if(nowFar){for(let i=0;i<HALLS;i++){const a=peopleAngle[i]+Math.max(0,released)*.25/peopleR[i], R=peopleR[i],p=peopleAt[i];p[0]=Math.sin(a)*R;p[2]=Math.cos(a)*R
        // The people are all present on their particular rings; use the shared skin only for ones that resolve in the phone picture.
        lookP.set(...p).applyMatrix4(eye.matrixWorldInverse);const dots=peopleTall[i]*height/(Math.max(.2,-lookP.z)*2/eye.projectionMatrix.elements[5]);const nx=lookP.x*eye.projectionMatrix.elements[0]/Math.max(.2,-lookP.z),ny=lookP.y*eye.projectionMatrix.elements[5]/Math.max(.2,-lookP.z),on=wake(i+1)
        if(on||peopleShow[i]){folk.set(i+1,{at:p,turn:a+PI/2,tall:peopleTall[i],act:"walk",pace:.8,lamp:1,pixels:dots,show:on});if(!on)folk.people[i+1].now.show=0;peopleShow[i]=on}
        const L=.13;put(farLamps,i,p[0]+.35,p[1]+peopleTall[i]*.62,p[2],L,L*1.3,L)}farLamps.instanceMatrix.needsUpdate=true}
      u.uT.value=T;u.uPulse.value=pulse;by.set(0,mix(0,8,rise),mix(6,14,rise));her.step(h,eye,dt);folk.uniforms.uHerAt.value.copy(her.u.uHerAt.value);folk.uniforms.uHerLight.value.copy(her.u.uHerLight.value);folk.uniforms.uSide.value.set(-.45,.52,.72);folk.uniforms.uColour.value.set(.80,.42,.18).multiplyScalar(1-.35*shown);folk.uniforms.uSky.value.set(.25,.28,.39).multiplyScalar(.45+.65*shown);folk.uniforms.uRim.value.set(.68,.36,.16);folk.high.value=height*.5;folk.step(T);const l=BONES*12+INKS.length*4;lampAt.set(folk.data[l],folk.data[l+1],folk.data[l+2])
      if(!looked&&gone<0)for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i]
      appearance(1,1)
    },dispose(){folk.dispose();for(const o of owned)o.dispose()}}
}
