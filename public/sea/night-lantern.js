// A lantern in the sea, and the many lanterns in its light. One metre here is one metre there.
import {createHer, HER} from "./night-her.js"
import {createFolk,BONES,INKS} from "./night-folk.js"
import {createLookBack} from "./night-leave.js"
export const about = {name:"lantern", says:"a lamplighter walks through silk; the light changes sides, and behind the gauze are lanterns inside lanterns, lit from the heart outward"}
const PI = Math.PI, TAU = 2 * PI, sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*(3-2*k) }, soft = (a,b,x) => { const k = sat((x-a)/(b-a)); return k*k*k*(k*(k*6-15)+10) }, mix = (a,b,k) => a+(b-a)*k
const FLOOR = -2, GATE = [0,3,17.9], OUTSIDE = [-19.2,-20,-19.2,19.2,27,19.2], WIDE = [-24,-24,-24,24,30,24], RINGS = 6
// Six round rooms of silk, one in the other. Seen from EYE their upper edges stand one above the other at these angles, and each room's gallery lies where the edge before it ends
const EYE = [0,9,24], SIZE = Array.from({length:RINGS},(_,i)=>5.5*1.55**i), EDGE = [-.2126,-.128,-.040,.056,.158,.262]
const HIGH = SIZE.map((R,i)=>EYE[1]-FLOOR+EDGE[i]*(EYE[2]+R)), FOOT = SIZE.map((R,i)=>i?EYE[1]-FLOOR+EDGE[i-1]*(EYE[2]+R):0)
const INK = [[1.25,.60,.22],[1.15,.42,.24],[.98,.28,.34],[.64,.22,.56],[.34,.22,.76],[.15,.30,.78]]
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
// The onion: silk over ribs, lit low from inside. uUp: how high it is drawn up round the hall when she leaves.
const CLOTH = HER+`
uniform float uUp; uniform vec3 uLamp; varying vec3 vP,vN; varying vec2 vUv;
void main(){ if(vP.y>uUp)discard;
vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;
float y=vUv.y, wave=sin(vUv.x*118.+sin(y*16.)*.9), fold=.5+.5*wave, seam=smoothstep(.87,1.,cos(vUv.x*150.8));
float silk=.86+.08*fold-.22*seam, low=y-.35, heart=exp(-low*low*21.), facing=abs(dot(n,normalize(cameraPosition-vP))), rim=.26+.74*sqrt(max(facing,0.));
vec3 gold=mix(vec3(1.,.38,.16),vec3(1.,.70,.40),heart);
vec3 c=gold*(.26+.86*heart+.21*(1.-smoothstep(.04,.46,y)))*rim*(.62+.38*fold)*silk+her(vP,n)*gold*.22;
c*=mix(vec3(1.),vec3(.62,.44,.30)*(.55+.45*fold),step(dot(vP.xz,cameraPosition.xz-vP.xz),0.));
float hem=exp(-max(uUp-vP.y,0.)*1.1)*step(vP.y,21.); c+=vec3(1.,.55,.22)*hem*.8;
gl_FragColor=vec4(c,1.);
}`
const WOOD = HER+`
uniform vec3 uTint,uLamp; uniform float uKind,uUp;
varying vec3 vP,vN; varying vec2 vUv;
void main(){ if(vP.y>uUp)discard;
vec3 n=normalize(vN); float light=1./(1.+.06*dot(vP-uLamp,vP-uLamp));
float grain=.80+.10*sin(vP.y*1.7+sin(vP.z*2.)*2.+vP.x*3.);
if(uKind>.5 && uKind<1.5){float slat=fract(vP.x*.55+.5);grain=(.73+.18*sin(vP.z*3.+vP.x*17.))*(.55+.45*smoothstep(0.,.035,min(slat,1.-slat)));}
float rim=.32+.68*max(0.,dot(n,normalize(vec3(-.6,.8,.3))));
vec3 c=uTint*grain*(.28+.6*rim+1.2*light)+uTint*her(vP,n);
gl_FragColor=vec4(c,1.);
}`
// All the silk inside, and the floor that shines under it, in one shader. aWhat: 0 a wall, 1 the floor, 2 a hanging veil; aRing: which room.
// uRoom: radius, height, gallery, light. uWalk: where its walker is (angle), which way he goes, height of its hem before us, which shadow he throws.
const LIGHT = `
vec3 silk(vec3 ink,float t,float pool,float shade){ float g=exp(-1.9*max(t,0.))*(.25+1.05*pool)*shade; return mix(ink*ink*.55,ink,min(g*1.3,1.))*(.045+.92*g)+vec3(1.,.82,.60)*ink*g*g*.50; }`
const SILK_V=`#define TAU 6.2831853
attribute vec2 aWhat; uniform vec4 uRoom[${RINGS}],uWalk[${RINGS}]; uniform vec3 uInk[${RINGS}]; uniform float uT,uWide;
varying vec3 vP,vInk; varying vec4 vS,vW; varying float vOn;
void main(){ int i=int(aWhat.y+.5); vec4 o=uRoom[i],w=uWalk[i]; vInk=uInk[i]; vOn=o.w; vW=w; vec3 p;
if(aWhat.x<.5){ float a=position.x,y=position.y,back=smoothstep(.05,.80,-cos(a)),x=a*16./TAU+.5*aWhat.y+.12*aWhat.y;
 float e=2.*(fract(x+.5)-.5),foot=o.z*back,h=mix(w.z,o.y,back); h-=(h-foot)*.20*back*(1.-abs(e))*(1.+abs(e));
 float r=o.x*(1.+.006*(1.15-y)*cos(TAU*7.*(fract(x+.5)-.5))*min(1.,abs(h)*8.)+.004*sin(a*3.+uT*.21+aWhat.y));
 p=vec3(sin(a)*r,${FLOOR.toFixed(1)}+y*h,cos(a)*r); vS=vec4(x+.5,(y*h-foot)/max(h-foot,.01),a,o.x); vW.z=max(h-foot,.5); }
else if(aWhat.x<1.5){ p=vec3(sin(position.x)*position.y*uWide,${FLOOR.toFixed(1)},cos(position.x)*position.y*uWide); vS=vec4(0.); }
else { float s=position.x,y=position.y; vec3 q=vec3(s*(1.-.10*sin(y*3.14)),y,.16*cos(s*22.)*(1.2-y)+.10*sin(s*5.+uT*.3)); p=(instanceMatrix*vec4(q,1.)).xyz; vS=vec4(s,y,0.,0.); }
vP=p; vW.w=aWhat.x<.5?w.w:aWhat.x; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vS.w=aWhat.x<.5?o.x:-aWhat.x; }`
const SILK_F=HER+LIGHT+`
uniform vec4 uRoom[${RINGS}],uWalk[${RINGS}]; uniform vec3 uInk[${RINGS}]; uniform sampler2D uShade; uniform vec3 uLamp; uniform float uT,uQuiet,uWide;
varying vec3 vP,vInk; varying vec4 vS,vW; varying float vOn;
float turned(float a){ return a-6.2831853*floor(a/6.2831853+.5); }
// what the floor shows of a wall: the line of sight thrown back, and where it meets the round wall
vec3 mirror(int i,vec3 P,vec3 d){ vec4 o=uRoom[i]; float A=max(dot(d.xz,d.xz),1e-4),B=dot(P.xz,d.xz),C=dot(P.xz,P.xz)-o.x*o.x,t=(-B+sqrt(max(B*B-A*C,0.)))/A; vec3 h=P+d*max(t,0.);
 float a=atan(h.x,h.z),s=turned(a-uWalk[i].x)*o.x/(.55*(o.y-o.z)+2.),y=(h.y+2.)/(o.y+.01); return silk(uInk[i],y*(1.-.15*uQuiet),1./(1.+s*s+uQuiet*(h.y-.4)*(h.y-.4)*.11),.82+.18*cos(a*24.))*step(0.,t)*o.w*(1.-.35*uQuiet); }
void main(){ vec3 c;
if(vS.w>0.){ float t=vS.y,f=fract(vS.x)-.5,q=(.5-sqrt(f*f+.006))*(1.+1.15*max(t,0.)*max(t,0.)),ph=q*44.+.5*sin(t*3.+uT*.16+vS.w);
 float fold=.64*(.5+.5*cos(ph))+.36*(.5+.5*cos(ph*.47+1.1*sin(ph*.21+vS.w))),shade=.40+.78*fold;
 float s=turned(vS.z-vW.x)*vS.w,k=mix(vW.z,4.9,uQuiet),n=s/(.62*k+1.3),up=t*vW.z-2.6,pool=1./(1.+n*n+uQuiet*(up*up*.10+.5*n*n));
 vec2 g=vec2(-s*vW.y/(k*.98)+mix(.95,.52,uQuiet),t*vW.z/(k*.98)+.02),b=vec2(s/(k*mix(1.25,1.05,uQuiet))+mix(.98,.66,uQuiet),(t*vW.z/k-mix(.30,.72,uQuiet))*.95); vec2 ga=step(abs(g-.5),vec2(.5)),ba=smoothstep(.5,.38,abs(b-.5));
 vec4 m=texture2D(uShade,g),e=texture2D(uShade,b); float dark=max(mix(m.r,m.b,step(.5,vW.w))*ga.x*ga.y*.78,e.g*ba.x*ba.y*.60);
 float rim=smoothstep(.955,.985,t)*(1.-smoothstep(.992,1.,t)*.5);
 c=silk(vInk,t*(1.-.22*uQuiet),pool,shade)*(1.-.30*uQuiet)*(1.-dark*(.55+.45*pool)); c=mix(vInk*.03,c,smoothstep(-.035,0.,t)); c+=vInk*(rim*.42+.9*smoothstep(.022,.0,abs(t+.004))*step(.5,vS.w-5.6)); c*=vOn;
 vec3 N=-vec3(sin(vS.z),0.,cos(vS.z)); c+=vInk*her(vP,gl_FrontFacing?N:-N)*.35; }
else if(vS.w>-1.5){ float r=length(vP.xz),x=log(max(r/5.5,.01))/.4382549; int i=int(clamp(ceil(x),0.,${RINGS-1}.)); vec3 V=normalize(vP-cameraPosition);
 float bd=vP.x*1.35,plank=fract(bd),seam=smoothstep(0.,.04,min(plank,1.-plank)),tone=fract(sin(floor(bd)*12.9)*43.7),grain=.5+.5*sin(vP.x*31.+tone*40.+sin(vP.z*.55+tone*9.)*1.8);
 vec3 d=normalize(vec3(V.x+.010*(tone-.5)+.002*sin(vP.z*3.+tone*30.),-V.y,V.z)); float up=1.+V.y,fr=.20+.75*up*up;
 vec4 o=uRoom[i]; c=mirror(0,vP,d); if(i>0)c=mix(c*uQuiet,mirror(i,vP,d),o.w*(1.-uQuiet)); c*=fr; float past=uQuiet*smoothstep(5.3,6.2,r); c+=past*fr*(vec3(.30,.125,.045)+vec3(.50,.25,.10)*exp(-(15.4-r)*.35));
 vec3 l=uLamp-vP; float ll=dot(l,l),near=1./(1.+.55*ll); vec3 body=vec3(.30,.135,.060)*(.72+.20*grain+.16*tone)*(.35+.65*seam);
 c+=body*vec3(1.,.66,.36)*(1.15*near+.05/(1.+.02*ll)*uQuiet); if(i>0){ float in0=5.5*pow(1.55,float(i-1)),a=uWalk[i].x; vec2 w=vP.xz-vec2(sin(a),cos(a))*(o.x*.87); c+=o.w*(uInk[i-1]*exp(-(r-in0)*(1.9/float(i)))*.20+uInk[i]*(body*2.2)/(1.+.4*dot(w,w))+uInk[i]*.010); }
 c*=(seam*.35+.65)*mix(.62,.9,uQuiet); c+=body*her(vP,vec3(0.,1.,0.))*1.6; float a=1.-smoothstep(.55,1.,r/uWide)*step(15.5,uWide); gl_FragColor=vec4(c*a,a); return; }
else { vec3 l=uLamp-vP; float ll=dot(l,l),ph=vS.x*22.,fold=.62*(.5+.5*cos(ph+.3*sin(vS.y*5.)))+.38*(.5+.5*cos(ph*.43+1.)),hem=smoothstep(.465,.495,abs(vS.x));
 c=vec3(1.05,.40,.15)*(.016+(1.15/(1.+.085*ll))*(.18+.82*fold)*(1.-.55*vS.y)+.30*hem/(1.+.02*ll)); c+=c*vec3(1.,.7,.4)*c.r*.35+vec3(.6,.3,.15)*her(vP,vec3(0.,0.,1.))*.5; }
gl_FragColor=vec4(c,1.); }`
const SKY_V = `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const SKY_F = `uniform float uSky; varying vec3 vP; void main(){float y=normalize(vP).y; vec3 c=mix(vec3(.010,.012,.035),vec3(.020,.030,.095),smoothstep(-.1,.45,y)); gl_FragColor=vec4(c*uSky,uSky);}`
// The shadows on the silk: drawn once from rods that grow thinner. Red: somebody with a lantern; green: a branch with two birds; blue: a woman with a parasol and a child.
const ROD = (x,y,r,X,Y,R=r)=>[x,y,r,X,Y,R]
const SHADOWS = [[ROD(.43,.025,.018,.45,.25,.032),ROD(.455,.02,.014,.425,.022),ROD(.31,.045,.016,.40,.25,.032),ROD(.335,.03,.013,.30,.05),ROD(.395,.20,.105,.43,.62,.058),ROD(.33,.17,.045,.40,.48,.05),ROD(.415,.66,.052,.45,.675,.05),ROD(.445,.70,.026,.455,.77,.024),ROD(.46,.825,.046,.465,.84,.044),ROD(.41,.862,.012,.53,.868,.010),ROD(.445,.875,.036,.475,.895,.030),ROD(.445,.655,.032,.55,.555,.024),ROD(.55,.555,.022,.655,.605,.015),ROD(.655,.605,.006,.655,.53,.004),ROD(.655,.49,.036,.655,.44,.036),ROD(.655,.535,.012,.655,.40,.012)],
 [ROD(0,.50,.022,.28,.47,.016),ROD(.28,.47,.016,.60,.53,.010),ROD(.60,.53,.010,.93,.49,.003),ROD(.22,.475,.009,.36,.33,.003),ROD(.47,.505,.008,.60,.66,.002),ROD(.72,.515,.007,.82,.39,.002),ROD(.10,.49,.009,.20,.64,.003),ROD(.365,.545,.034,.425,.575,.026),ROD(.445,.61,.020,.45,.612,.019),ROD(.462,.612,.007,.487,.605,.001),ROD(.345,.535,.014,.265,.50,.007),ROD(.38,.52,.004,.385,.49,.004),ROD(.655,.565,.027,.605,.595,.022),ROD(.590,.625,.017,.586,.627,.016),ROD(.576,.63,.006,.553,.64,.001),ROD(.67,.56,.012,.735,.515,.006),
  ...[[.33,.35,-.9],[.36,.33,-.3],[.29,.40,-2.2],[.60,.66,1.2],[.56,.62,.2],[.53,.58,2.4],[.82,.39,-.8],[.78,.43,.1],[.93,.49,.1],[.86,.50,1.0],[.80,.505,-.9],[.20,.64,1.1],[.16,.58,2.4],[.17,.60,.3],[.06,.49,1.3],[.25,.44,-1.9]].flatMap(([x,y,a])=>[ROD(x,y,.004,x+.026*Math.cos(a),y+.026*Math.sin(a),.014),ROD(x+.026*Math.cos(a),y+.026*Math.sin(a),.014,x+.062*Math.cos(a),y+.062*Math.sin(a),.001)])],
 [ROD(.40,.03,.10,.42,.30,.085),ROD(.42,.30,.085,.435,.58,.038),ROD(.435,.64,.036,.45,.65,.036),ROD(.445,.67,.020,.45,.73,.019),ROD(.455,.775,.040,.46,.785,.039),ROD(.415,.80,.026,.42,.81,.024),ROD(.44,.64,.022,.51,.60,.016),ROD(.51,.60,.016,.50,.72,.012),ROD(.50,.70,.005,.46,.985,.004),ROD(.43,.63,.022,.56,.42,.014),ROD(.56,.42,.014,.64,.36,.011),...Array.from({length:9},(_,i)=>{const a=PI*(.06+.11*i);return ROD(.465,.955,.014,.465+.245*Math.cos(a),.865+.085*Math.sin(a),.012)}),ROD(.235,.868,.007,.70,.868,.007),ROD(.68,.03,.045,.69,.24,.032),ROD(.69,.28,.024,.695,.29,.024),ROD(.70,.36,.030,.70,.365,.029),ROD(.68,.28,.012,.64,.35,.010)]]
export function* create({THREE, random, seed, width, height}) {
  const scene=new THREE.Scene(), eye=new THREE.PerspectiveCamera(54,width/Math.max(1,height),.15,3600), owned=new Set(), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), U=x=>({value:x})
  let qseed=(seed|0)||11; const rnd=typeof random==="function"?random:()=>{qseed=(Math.imul(qseed,1664525)+1013904223)|0;return (qseed>>>0)/4294967296}
  const by=V(), her=createHer(THREE,{by,reach:5.5}), lampAt=V(1.3,.5,-1), u={...her.u,uT:U(0),uUp:U(99),uLamp:U(lampAt)}, base={uniforms:u,vertexShader:VERT,toneMapped:false}
  yield "lens and companion"
  const mat=(opts)=>{const m=new THREE.ShaderMaterial({...base,...opts});owned.add(m);return m}
  const wood=(color,kind=0)=>mat({fragmentShader:WOOD,uniforms:{...u,uTint:U(new THREE.Color(color)),uKind:U(kind)}})
  const dark=wood(0x3e291e), carved=wood(0xa06a32,2), floorMat=wood(0x92694b,1);yield "wood light"
  const outerCloth=mat({fragmentShader:CLOTH,side:THREE.DoubleSide});yield "silk light"
  const outer=new THREE.Group(), inside=new THREE.Group();outer.name="outer";inside.name="silk rooms";scene.add(outer,inside);yield "frames"
  const mesh=(parent,g,m,order=0)=>{owned.add(g);const o=new THREE.Mesh(g,m);o.renderOrder=order;parent.add(o);return o}
  const inst=(parent,g,m,n)=>{owned.add(g);const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;parent.add(o);return o}
  const dummy=new THREE.Object3D(), up=V(0,1,0), a=V(), b=V(), d=V(), hands=V(), put=(o,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const rod=(o,i,p,q,r)=>{a.set(...p); b.set(...q); d.subVectors(b,a);dummy.position.copy(a).addScaledVector(d,.5);const len=d.length();dummy.quaternion.setFromUnitVectors(up,d.normalize());dummy.scale.set(r,len,r);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)}
  const tube=new THREE.CylinderGeometry(1,1,1,6,1,false);owned.add(tube);yield "wood"
  function* sheet(rows,n,point,parent,m) {const p=[],uv=[],ix=[],normal=[];for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){p.push(...point(j/rows,i/n));uv.push(i/n,j/rows)}yield "silk rows"}
    const A=V(),B=V(),N=V(),sample=(j,i,k)=>p[3*(j*(n+1)+i)+k]
    for(let j=0;j<=rows;j++){for(let i=0;i<=n;i++){const l=Math.max(0,i-1),r=Math.min(n,i+1),b=Math.max(0,j-1),t=Math.min(rows,j+1);A.set(sample(j,r,0)-sample(j,l,0),sample(j,r,1)-sample(j,l,1),sample(j,r,2)-sample(j,l,2));B.set(sample(t,i,0)-sample(b,i,0),sample(t,i,1)-sample(b,i,1),sample(t,i,2)-sample(b,i,2));N.crossVectors(A,B).normalize();normal.push(N.x,N.y,N.z);if(j<rows&&i<n){const k=j*(n+1)+i;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}}if(j%2===1)yield "silk normals"}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);yield "silk mesh";return mesh(parent,g,m)}
  const hull=yield* sheet(34,96,(t,s)=>{const y=mix(-12,22,t),g=mouth(y);return along(y,mix(g,TAU-g,s))},outer,outerCloth);hull.name="onion";
  const rib=(y,a)=>{const p=along(y,a),k=1+.10/Math.hypot(p[0],p[2]);return [p[0]*k,y,p[2]*k]}
  const beams=[];for(let i=0;i<24;i++){const a=i*TAU/24;for(let j=0;j<24;j++){const y=mix(-12,22,j/24),ny=mix(-12,22,(j+1)/24);if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<mouth((y+ny)/2)+.017)continue;beams.push([rib(y,a),rib(ny,a),.085])}yield "ribs"}
  for(const s of [-1,1])for(let j=0;j<16;j++){const y=mix(-4,10,j/16),ny=mix(-4,10,(j+1)/16);beams.push([along(y,s*mouth(y)),along(ny,s*mouth(ny)),.085])}
  const ribs=inst(outer,tube,dark,beams.length);for(let i=0;i<beams.length;i++){rod(ribs,i,...beams[i]);if(i%3===2)yield "bent ribs"}ribs.instanceMatrix.needsUpdate=true
  const lathe=(rows,n=96)=>new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),n)
  mesh(outer,lathe([[.05,22],[2.8,22],[3.0,22.3],[3.8,22.7],[3.45,23.2],[2.6,23.7],[1.6,24.4],[.42,24.7],[.05,24.7]]),carved);yield "carved cap"
  mesh(outer,lathe([[.04,-14],[1.3,-14],[2.6,-13.3],[3.2,-12.6],[3.1,-12],[.04,-12]]),carved);yield "foot"
  const threads=inst(outer,tube,carved,45);rod(threads,0,[0,24.5,0],[0,26.8,0],.13);rod(threads,1,[0,-13.9,0],[0,-15.8,0],.17)
  for(let i=2;i<45;i++){const w=i*2.39996,R=.22+.50*rnd(),x=R*Math.sin(w),z=R*Math.cos(w);rod(threads,i,[x*.28,-15.7,z*.28],[x,-18.5-1.1*rnd(),z],.027)}threads.instanceMatrix.needsUpdate=true;yield "tassel"
  const floor=mesh(outer,new THREE.CylinderGeometry(14.7,14.7,.22,96),floorMat);floor.position.y=FLOOR-.17
  // The lintel is the continuous fold, not an arch in front. Two lit bands retreat inside it and a small floor comes to the very seam.
  const threshold=mesh(outer,new THREE.BoxGeometry(6.7,.18,3.3),floorMat);threshold.position.set(0,FLOOR-.15,16)
  yield "threshold"
  // The shadows of the silk
  const N=128,pix=new Uint8Array(N*N*4),shadeMap=new THREE.DataTexture(pix,N,N);owned.add(shadeMap);shadeMap.magFilter=THREE.LinearFilter;shadeMap.minFilter=THREE.LinearMipmapLinearFilter;shadeMap.generateMipmaps=true
  for(let y=0;y<N;y++){for(let x=0;x<N;x++)for(let c=0;c<3;c++){const X=(x+.5)/N,Y=(y+.5)/N;let d=1;for(const s of SHADOWS[c]){const dx=s[3]-s[0],dy=s[4]-s[1],k=Math.max(0,Math.min(1,((X-s[0])*dx+(Y-s[1])*dy)/(dx*dx+dy*dy+1e-9)));d=Math.min(d,Math.hypot(X-s[0]-dx*k,Y-s[1]-dy*k)-s[2]-(s[5]-s[2])*k)}pix[4*(y*N+x)+c]=255*ease(.010,-.010,d)}if(y%2===1)yield "shadows"}shadeMap.needsUpdate=true
  const rooms=SIZE.map((R,i)=>new THREE.Vector4(R,HIGH[i],FOOT[i],0)), walks=SIZE.map((R,i)=>new THREE.Vector4(PI,i%2?-1:1,.3,i%2)), inks=INK.map(c=>V(...c))
  const silkU={...her.u,uT:u.uT,uLamp:u.uLamp,uRoom:U(rooms),uWalk:U(walks),uInk:U(inks),uShade:U(shadeMap),uQuiet:U(1),uWide:U(15.4)}
  const silkMat=mat({uniforms:silkU,vertexShader:SILK_V,fragmentShader:SILK_F,side:THREE.DoubleSide,transparent:true,forceSinglePass:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
  const grid=(n,m,at)=>{const p=new Float32Array((n+1)*(m+1)*3),ix=[];let k=0;for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const q=at(i/n,j/m);p[k++]=q[0];p[k++]=q[1];p[k++]=0;if(i<n&&j<m){const a=j*(n+1)+i;ix.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setIndex(ix);return g}
  const silk=(g,what,n,order)=>{const a=new Float32Array(n*2);for(let i=0;i<n;i++){a[2*i]=what;a[2*i+1]=what?0:i}g.setAttribute("aWhat",new THREE.InstancedBufferAttribute(a,2));const o=inst(inside,g,silkMat,n);for(let i=0;i<n;i++)o.setMatrixAt(i,dummy.matrix.identity());o.renderOrder=order;return o}
  const walls=silk(grid(288,8,(a,y)=>[a*TAU,y]),0,RINGS,2);walls.name="silk walls";yield "silk walls"
  const ground=silk(grid(96,14,(a,y)=>[a*TAU,y*y]),1,1,1);ground.name="shining floor";yield "shining floor"
  const veils=silk(grid(44,10,(a,y)=>[a-.5,y]),2,4,3);veils.name="hanging veils";yield "veils"
  const folk=yield* createFolk(THREE,{count:RINGS+1,seed:(seed|0)+17,kinds:[0,1],glow:true,order:4});scene.add(folk.group);folk.group.name="keepers";yield "keepers"
  const skyU=U(0), skyMat=mat({vertexShader:SKY_V,fragmentShader:SKY_F,uniforms:{uSky:skyU},side:THREE.BackSide,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
  const sky=mesh(scene,new THREE.SphereGeometry(3200,18,10),skyMat,0);yield "night"
  let T=0, released=-1, gone=-1, seenOwn=0, looked=false, farHidden=false
  const target=V(), centre=V(0,3.5,0), original=V(), q=new THREE.Quaternion(), inverse=new THREE.Quaternion(), corner=V(), lo=V(), hi=V(), farEye=new THREE.PerspectiveCamera(), rawQ=new THREE.Quaternion()
  const resize=(w,h)=>{width=w;height=h;eye.aspect=w/Math.max(1,h);eye.updateProjectionMatrix()};resize(width,height)
  const walkerAt=[.6,FLOOR,1], lookP=V(), others=Array.from({length:RINGS},()=>[0,0,0]), start=i=>.05+.55*i
  const appearance=(own,open)=>{const away=gone<0?0:ease(.1,2.3,gone), far=gone<0?0:ease(0,1.25,gone), near=gone<0?1:1-ease(0,1,gone), still=gone<0||away<.999, free=released<0?0:released
    // The onion is there until the silk falls. When she leaves it is drawn up round the hall from below, and the rooms sink behind it
    outer.visible=released<0||gone>=0;u.uUp.value=gone<0?99:mix(-15,28,ease(0,2.6,gone));floor.visible=threshold.visible=gone>=0
    inside.visible=still;ground.visible=gone<1.25;skyU.value=released<0?ease(.15,.95,open)*(1-ease(.6,1,own)):open*ease(0,.8,free)*(1-away);sky.visible=skyU.value>.002;sky.position.copy(eye.position)
    silkU.uQuiet.value=1-ease(.1,2.4,free);silkU.uWide.value=released<0?15.4:mix(95,16,ease(0,1.1,gone))
    let n=1;for(let i=0;i<RINGS;i++){const fall=released<0?0:soft(start(i),start(i)+2.3,free),on=i?ease(start(i-1)+.05,start(i-1)+1.5,free):1;if(on>.003&&(i<3||far<1))n=i+1;const down=1-(i<3?away:far)
      rooms[i].set(SIZE[i],mix(13+.40*(SIZE[i]+24),HIGH[i],i===RINGS-1?1:fall)*down+.01,FOOT[i]*down,on*(i<3?down:1));walks[i].z=((.45+.16*i)*ease(start(i)+.1,start(i)+1.8,free)-.06)*(i>1?near:1-away)/* to nothing, not to just under the floor: without the floor that edge would stand in the water as a dark line */}walls.count=n
    const part=released<0?0:soft(0,2.6,free);veils.visible=part<.999;if(veils.visible){for(let i=0;i<4;i++){const s=i%2?1:-1,b=i>>1;put(veils,i,s*((b?2.75:2.35)+(b?9:7)*part),FLOOR+.06+3*part,b?2.2:7.2,b?2.5:1.9,11,1,0,s*(b?-.50:-.62),0)}veils.instanceMatrix.needsUpdate=true}
    folk.group.visible=true;if(gone>=0&&!farHidden){farHidden=true;for(let i=1;i<=RINGS;i++)folk.set(i,{show:0})}
  }
  const lookBack=createLookBack(THREE);
  const site={gate:GATE.slice(),box:OUTSIDE.slice(),stay:false,glow:.2,
    see(e,own,open,she){if(she||e!==eye||own<1){if(released>=0&&gone<0&&own<seenOwn-1e-5&&seenOwn>.5)gone=0;seenOwn=own}
      if(gone>=0&&own<1){lookBack.from(e,gone);const fly=soft(0,5.6,gone),hold=ease(0,3,gone),frame=ease(.5,3.8,gone)
        original.copy(e.position);rawQ.copy(e.quaternion);e.position.z+=100*fly;e.position.y+=3*fly;e.position.x*=1-hold
        // Keep a minimum portrait distance through the first look back, including its front depth.
        const tan=1/Math.max(.01,e.projectionMatrix.elements[5]),wide=tan*e.aspect,dist=19.2+19.2/Math.max(.08,wide*.91)
        e.position.z=mix(e.position.z,Math.max(dist,e.position.z),frame*hold);e.position.y=mix(e.position.y,centre.y+3,hold)
        farEye.position.copy(e.position);farEye.lookAt(centre);q.copy(farEye.quaternion);e.quaternion.copy(rawQ).slerp(q,hold);lookBack.to(e,original,rawQ)
        // For the translation alone this is WIDE minus delta; turning the lens needs the equivalent rotated bounds too.
        inverse.copy(e.quaternion).invert();lo.set(Infinity,Infinity,Infinity);hi.set(-Infinity,-Infinity,-Infinity)
        for(let i=0;i<8;i++){corner.set(WIDE[i&1?3:0],WIDE[i&2?4:1],WIDE[i&4?5:2]).sub(e.position).applyQuaternion(inverse).applyQuaternion(rawQ).add(original);lo.min(corner);hi.max(corner)}
        site.box.splice(0,6,lo.x,lo.y,lo.z,hi.x,hi.y,hi.z);looked=true
      }else if(gone<0){for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i];looked=false}
      // The post-draw own=1 call must not undo the compensation before the next bounds() call.
      appearance(own,open);if(she&&own<1){u.uHerAt.value.set(mix(she.x,her.at.x,own),mix(she.y,her.at.y,own),mix(she.z,her.at.z,own),Math.max(.03,mix(1.1,her.radius,own)));u.uHerLight.value.w=1/(u.uHerAt.value.w*her.reach)**2}
      else u.uHerAt.value.set(her.at.x,her.at.y,her.at.z,Math.max(.03,her.radius*her.here));folk.uniforms.uHerAt.value.copy(u.uHerAt.value);folk.uniforms.uHerLight.value.copy(u.uHerLight.value)}}
  const placeOf=i=>{const R=SIZE[i]; return .46*.276*(EYE[2]+R)*(i%2?-1:1)*(1-.12*i)/R}
  return {scene,eye,place:site,resize,
    step({dt,music:m={},her:h}){dt=Math.min(.05,Math.max(0,dt||0));T+=dt;if(released<0&&(sat(m.release)>.05||sat(m.after)>.5))released=0;if(released>=0)released+=dt;if(gone>=0)gone+=dt
      const free=Math.max(0,released),rise=released<0?0:soft(.3,7.5,free),retreat=released<0?0:soft(.1,5.2,free)
      eye.position.set(mix(.16*Math.sin(T*.09),1.1*Math.sin(free*.10),rise),mix(1.5,EYE[1],rise),mix(13.2,EYE[2],retreat));target.set(0,mix(-.5,1.2,rise),mix(-9,0,rise));eye.fov=mix(54,62,rise);eye.updateProjectionMatrix();eye.lookAt(target);eye.updateMatrixWorld()
      // He walks through the silk with his lantern, and then round and round the smallest room
      const before=Math.max(0,T-17),turn=PI+.15+.018*before,wr=mix(1.1,2.6,rise);walkerAt[0]=.55+.5*Math.sin(T*.11)*(1-rise)+wr*Math.sin(turn)*rise;walkerAt[2]=mix(2.4-Math.min(3.2,before*.16),wr*Math.cos(turn),rise)
      folk.set(0,{at:walkerAt,tall:1.78,turn:mix(PI*.80,turn+PI/2,rise),kind:0,act:"walk",pace:.25,lamp:1,pixels:100,coat:[.12,.055,.035],scarf:[.55,.20,.07],show:1})
      const l=BONES*12+INKS.length*4
      if(gone<0){for(let i=0;i<RINGS;i++){const w=walks[i],dir=i%2?1:-1;w.x=i?PI-placeOf(i)+dir*.045*free/Math.sqrt(SIZE[i]):mix(PI+.16+.06*Math.sin(T*.13),turn,rise);w.y=dir
          const on=i&&released>=0?ease(start(i-1)+.3,start(i-1)+1.5,free):0;if(!i||(!on&&released<0))continue;const R=SIZE[i]*.955,p=others[i];p[0]=R*Math.sin(w.x);p[1]=FLOOR+FOOT[i]+.04;p[2]=R*Math.cos(w.x)
          folk.set(i,{at:p,turn:w.x+dir*PI/2,tall:1.9,kind:i%2,act:"walk",pace:.5,lamp:1,pixels:40,coat:[.03,.02,.03],show:on});if(!on)folk.people[i].now.show=0}
        // one more goes past quite near, on the floor before us
        const a=-.40+.030*free,on=released<0?0:ease(1.4,3.2,free);if(on){const p=others[0];p[0]=10.6*Math.sin(a);p[1]=FLOOR;p[2]=10.6*Math.cos(a);folk.set(RINGS,{at:p,turn:a+PI/2,tall:1.72,kind:1,act:"walk",pace:.32,lamp:1,pixels:90,coat:[.20,.06,.08],scarf:[.5,.28,.14],show:on})}}
      u.uT.value=T;by.set(0,mix(0,2.5,rise),mix(6,11,rise));her.step(h,eye,dt);folk.uniforms.uHerAt.value.copy(her.u.uHerAt.value);folk.uniforms.uHerLight.value.copy(her.u.uHerLight.value);folk.uniforms.uSide.value.set(-.35,.35,-.85);folk.uniforms.uColour.value.set(.62,.30,.12);folk.uniforms.uSky.value.set(.10,.07,.12);folk.uniforms.uRim.value.set(.85,.40,.16);folk.high.value=height*.5;folk.step(T);lampAt.set(folk.data[l],folk.data[l+1],folk.data[l+2])
      if(!looked&&gone<0)for(let i=0;i<6;i++)site.box[i]=OUTSIDE[i]
      appearance(1,1)
    },dispose(){folk.dispose();for(const o of owned)o.dispose()}}
}
