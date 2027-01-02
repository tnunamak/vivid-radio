// Octa: far over a pale desert at blue hour hangs one dark flawless body of eight faces, and below it somebody stands with a lamp beside a tent.
// On the release it opens: panel behind panel comes out of it, each a dark mirror with a thin edge of gold, larger and larger, until the petals go round us
// and we float in a hall of them. Each shows the evening once more, with the one small person and the lamp. Then it folds itself together again, slowly.
// As a place in the sea the whole desert is drawn at S of its old measure, so its metres are the sea's: the stone itself is the place, 43 m high,
// hanging in the sea with gold along its twelve edges and a warm lamp in the gap where its front panels have slid apart, panel behind panel.
// The desert is not seen from outside but as faint blue-hour light through that gap; as she comes in the panels part further, one after another,
// and the quiet desert with its tents and the same stone again, smaller and far off, grows round her. While stay holds, the hall petals close
// over her from outside in and the eye backs out through the gap until the whole stone stands before it, front panels still open, gold in the gap.
// Her light falls on stone, sand and tents, and in the hall her stroke wakes the gold edges and the petals toward her.
import {PETALS_VERT, PETALS_FRAG, HEART_VERT, HEART_FRAG, petals} from "./night-octa-hall.js"
import {HER, createHer} from "./night-her.js"
const S = .35 // one scale round the whole scene: the stone is 11 m across, its middle 25 m up and 88 m beyond the gate

export const about = {name: "octa", says: "a dark eight-faced body over a desert at blue hour; it opens, panel behind panel, into a hall of mirror petals with edges of gold, and each shows the evening and one small lamp"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp01 = sat
const ease = x => { const k = clamp01(x); return k * k * (3 - 2 * k) }
const mix = (a, b, k) => a + (b - a) * k

// The analytic sky, shared by the dome and by every mirror face that reflects it.
const SKY=/*glsl*/`uniform float uT,uOpen,uGather,uSeed,uLevel;vec3 sky(vec3 d){d=normalize(d);float h=d.y;vec3 col=mix(vec3(.11,.09,.12),vec3(.02,.04,.1),smoothstep(0.,.18,h));col=mix(col,vec3(.004,.01,.034),smoothstep(.14,.65,h));vec2 az=normalize(d.xz+vec2(1e-5,0.));float toward=pow(max(dot(az,vec2(-.177,-.984)),0.),3.);float band=exp(-abs(h-.02)*9.);col+=vec3(.6,.26,.15)*band*(.25+.75*toward)*(1.-.35*uGather)*(.85+.30*uLevel);col+=vec3(.45,.16,.28)*exp(-abs(h-.09)*7.)*toward*.16;if(h<0.){vec3 desert=mix(vec3(.13,.1,.1),vec3(.035,.035,.06),smoothstep(0.,.25,-h));desert+=vec3(.30,.12,.08)*band*toward;col=mix(col,desert,1.-smoothstep(-.02,.01,h));}col=mix(col,vec3(.11,.095,.13),exp(-abs(h)*14.)*.35);col+=vec3(.22,.05,.10)*uOpen*pow(max(dot(d,vec3(0.,.242,-.97)),0.),18.);return col;}`

const PETAL_VERT = `
attribute vec4 aMeta;attribute vec3 aN;attribute vec3 aBary;attribute float aHalf;attribute float aTip;uniform vec4 uStages,uRings;uniform float uScale,uPart,uClose;
varying vec3 vWorld,vN,vBary,vLocal;varying vec4 vMeta;float pick(vec4 a,float i){return i<.5?a.x:i<1.5?a.y:i<2.5?a.z:a.w;}void main(){float ring=aMeta.x,side=aMeta.z,k=pick(uStages,ring),turn=pick(uRings,ring);
float pitch=ring<.5?(side>0.?1.93:1.97):ring<1.5?1.39:ring<2.5?1.68:1.55;float theta=side*(-pitch)*k;vec3 p=position,n=aN;float root=ring<.5?.7071:ring<1.5?.57:ring<2.5?.42:.30;
float tip=ring<.5?1.:ring<1.5?.79:ring<2.5?.55:.32;if(aTip>.5){vec3 h=vec3(0.,-root*.64,tip*.64*side);float fold=-side*.65*k;float cc=cos(fold),ss=sin(fold);p-=h;p.yz=mat2(cc,ss,-ss,cc)*p.yz;n.yz=mat2(cc,ss,-ss,cc)*n.yz;p+=h;}
vec3 axis=normalize(vec3(0.,-root,tip*side));float f=aHalf*k*(ring<.5?.075:.10+.028*ring);float fc=cos(f),fs=sin(f);p=p*fc+cross(axis,p)*fs+axis*dot(axis,p)*(1.-fc);n=n*fc+cross(axis,n)*fs+axis*dot(axis,n)*(1.-fc);
float c=cos(theta),s=sin(theta);p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;p.y+=root;if(ring>.5){float q=aMeta.w*.16;p.x+=aHalf*((12.-2.*aMeta.w)*smoothstep(q,q+.55,min(uPart,1.))+max(uPart-1.,0.)*(aMeta.w>3.5?7.:3.))/uScale*(1.-smoothstep(q,q+.55,uClose));}
p.z+=k*(ring<.5?-.045*side:ring<1.5?.085:ring<2.5?.25:.43);float phi=aMeta.y+turn*k+(ring<.5&&side<0. ? .785398*k : 0.);c=cos(phi);s=sin(phi);p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;
vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz/uScale;vN=normalize(mat3(modelMatrix)*n);vMeta=aMeta;vBary=aBary;vLocal=p;gl_Position=projectionMatrix*viewMatrix*w;
}`
const PETAL_FRAG = HER+SKY+`uniform float uHair,uHaze,uHeart;uniform vec3 uCenter,uCam;varying vec3 vWorld,vN,vBary,vLocal;varying vec4 vMeta;void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-vWorld),R=reflect(-V,N);float rg=vMeta.x,ot=step(.5,rg),nv=max(dot(N,V),0.),f=pow(1.-nv,2.7);vec3 col=vec3(.003,.006,.014)+sky(R)*vec3(.28,.43,.81)*(.46+1.04*f+.58*uOpen);float br=smoothstep(.55,1.8,length(vLocal.xy));col+=(vec3(.006,.014,.035)+vec3(.024,.054,.107)*br)*(.22+.31*f)*uOpen*(1.-ot);col+=vec3(.091,.118,.163)*pow(max(dot(R,vec3(-.175,.117,-.977)),0.),48.);vec3 H=uCenter-vWorld;float d=length(H),nl=dot(N,H/max(d,.001)),inn=pow(max(nl+.22,0.)/1.22,.8),tr=max(0.,-nl)*(.028+.054*rg);col+=vec3(.008,.017,.034)*ot*(1.+.82*max(N.y,0.));float dm=length(uCam-vWorld)*.35,nr=ot*clamp(1.6-dm*.02,0.,1.),a=atan(H.y,H.x+.001),sh=.58+.42*smoothstep(-.65,.75,cos(a*8.+rg*.83+uT*.06));col+=nr*(vec3(.028,.011,.006)*sh*sh*(1.-f*.7)-col*.38*(1.-f));float e=min(min(vBary.x,vBary.y),vBary.z);col+=vec3(.95,.52,.18)*(1.-smoothstep(0.,fwidth(e)*(1.4+1.2*nr)+1e-4,e))*mix(.1*(1.-.65*uOpen),mix(.3,.85,nr),ot);col+=uOpen*((vec3(.62,.16,.18)+vec3(.38,.32,.05)*rg/3.)*(inn+tr)*sh*uHeart*(.42+.23*rg)/(1.+d*d*.0006)+vec3(.12,.02,.052)*inn*.26);if(vMeta.w>1.5)col+=vec3(.013,.025,.047)+vec3(.16,.075,.045)*inn*uOpen+vec3(.09,.035,.018)*uHair*(1.-uOpen)*(1.-ot);vec3 hd=uHerAt.xyz-vWorld;float hl=length(hd);col+=her(vWorld,N)*(vec3(.55,.5,.55)+vec3(.4,.35,.25)*nr)+vec3(1.,.62,.34)*pow(max(dot(N,normalize(hd/max(hl,.001)+V)),0.),28.)*.55*nr/(1.+hl*hl*.00035);col=mix(col,vec3(.075,.075,.11),(1.-exp(-dm/.35*uHaze))*.33);gl_FragColor=vec4(col,1.);}`
function* createOcta({THREE,u}){
 const group=new THREE.Group(),P=[],N=[],B=[],M=[],HALF=[],TIP=[];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
 const tri=(a,b,c,meta,half,tip)=>{const n=norm(cross(sub(b,a),sub(c,a)));[a,b,c].forEach((v,i)=>{P.push(...v);N.push(...n);B.push(i===0?1:0,i===1?1:0,i===2?1:0);M.push(...meta);HALF.push(half);TIP.push(tip)})};
 for(let ring=0;ring<1;ring++)for(let i=0;i<8;i++){if(i%4===0)yield "petals";
  const side=ring===0&&i>=4?-1:1,angle=ring===0?(i%4)*Math.PI/2+Math.PI/4:i*Math.PI/4+((ring%2)*Math.PI/8);
  const root=[.7071,.57,.42,.30][ring],w=[.7071,.31,.22,.127][ring],z=[1.0,.79,.55,.32][ring],t=[.023,.027,.022,.017][ring];
  const A=[-w,0,0],mid=[0,0,0],C=[0,-root,z*side],D=[w,0,0],nn=norm(cross(sub(D,A),sub(C,A))),push=(p,k)=>p.map((x,j)=>x+nn[j]*t*k);
  const prism=(poly,half,tip)=>{const F=poly.map(p=>push(p,1)),R=poly.map(p=>push(p,-1));tri(...F,[ring,angle,side,0],half,tip);tri(R[2],R[1],R[0],[ring,angle,side,1],half,tip);for(let j=0;j<3;j++){const k=(j+1)%3;tri(F[j],R[j],F[k],[ring,angle,side,2],half,tip);tri(R[j],R[k],F[k],[ring,angle,side,2],half,tip)}};
  for(const half of [-1,1]){const left=half<0?A:mid,right=half<0?mid:D;
    if(ring===0){const L=left.map((x,j)=>mix(x,C[j],.64)),Q=right.map((x,j)=>mix(x,C[j],.64));prism([left,right,Q],half,0);prism([left,Q,L],half,0);prism([L,Q,C],half,1)}
    else prism([left,right,C],half,0);
  }
 }
 yield "petals";const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(P,3));geo.setAttribute("aN",new THREE.Float32BufferAttribute(N,3));geo.setAttribute("aBary",new THREE.Float32BufferAttribute(B,3));geo.setAttribute("aMeta",new THREE.Float32BufferAttribute(M,4));geo.setAttribute("aHalf",new THREE.Float32BufferAttribute(HALF,1));geo.setAttribute("aTip",new THREE.Float32BufferAttribute(TIP,1));
 const mat=new THREE.ShaderMaterial({uniforms:u,vertexShader:PETAL_VERT,fragmentShader:PETAL_FRAG,side:THREE.DoubleSide,toneMapped:false});
 const shell=new THREE.Mesh(geo,mat);shell.frustumCulled=false;group.add(shell);
 return {group,shell,dispose(){geo.dispose();mat.dispose()}};
}

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const DOME_FRAG = /* glsl */`
uniform float uRoom;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  vec3 col = sky(d);
  vec2 g = vec2(atan(d.x + .0001, -d.z), asin(clamp(d.y, -1., 1.))) * 90.;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash(id), hash(id + 11.17));
  float star = 1. - smoothstep(.02, .08, length(f - mix(vec2(.2), vec2(.8), k)));
  col += vec3(.22, .30, .42) * star * step(.97, k.x)
    * smoothstep(.18, .45, d.y) * (.35 + .45 * uGather);
  gl_FragColor = vec4(col, 1.) * uRoom;
}`

const GROUND_VERT = /* glsl */`
varying vec3 vWorld;
varying vec3 vNormal;
float duneH(vec2 p){
  float d = max(-p.y, 0.);
  float amp = 1. + 4.5 * smoothstep(50., 450., d);
  float w = sin(p.x * .016 + p.y * .010 + 1.6 * sin(p.y * .005 + p.x * .003));
  float w2 = sin(p.x * .006 - p.y * .014 + 2.1);
  float h = amp * (pow(max(.5 + .5 * w,0.), 2.2) * .75 + pow(max(.5 + .5 * w2,0.), 3.) * .55);
  h += 1.7 * pow(abs(.5 + .5 * sin(p.x * .045 + 1.3)), 2.) * smoothstep(-70., 10., p.y);
  float flatK = smoothstep(7., 34., length(p - vec2(-27., -168.)))
    * smoothstep(7., 34., length(p - vec2(31., -196.)))
    * smoothstep(7., 34., length(p - vec2(-38., -215.)));
  return h * (.22 + .78 * flatK) - 1.2;
}
void main(){
  vec3 wp = position;
  wp.y = duneH(position.xz);
  float hx = duneH(position.xz + vec2(3., 0.)) - duneH(position.xz - vec2(3., 0.));
  float hz = duneH(position.xz + vec2(0., 3.)) - duneH(position.xz - vec2(0., 3.));
  vNormal = normalize(vec3(-hx, 6., -hz));
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(wp, 1.);
}`

const GROUND_FRAG = HER + /* glsl */`
uniform float uOpen;
uniform float uGather;
uniform float uLevel;
uniform float uTurn;
uniform float uKick;
uniform float uCalm;
uniform vec3 uLamp,uCenter,uCam;uniform float uRoom,uOwn;
uniform float uHeart;uniform vec4 uStages;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCam - vWorld);
  vec3 sand = mix(vec3(.070, .058, .072), vec3(.165, .128, .115),
    clamp(vWorld.y / 7. + .38, 0., 1.));
  sand = mix(sand, vec3(.045, .042, .075), clamp((1. - N.y) * 2.2, 0., 1.));
  vec3 L = normalize(vec3(-.18, .12, -1.));
  float diff = max(dot(N, L), 0.);
  vec3 col = sand * (vec3(.20, .24, .38) + vec3(1.05, .52, .32) * diff * 1.15
    * (1. - .30 * uGather));
  col += vec3(.10, .12, .22) * pow(max(1. - max(dot(N, V), 0.),0.), 3.) * .35;
  // The flower's broken light, in slow shards across the dunes.
  vec2 q = vWorld.xz-uCenter.xz;
  float r = length(q);
  float ang = atan(q.y, q.x + .001);
  float gap=smoothstep(.24,.86,cos(ang*8.+uTurn*8.));
  float smaller=smoothstep(-.35,.65,cos(ang*8.-uTurn*4.+.38));
  float blades=gap*(.50+.50*smaller*uStages.z);
  vec3 broken=mix(vec3(.28,.075,.19),vec3(.85,.37,.18),smaller);
  float toViewer=smoothstep(-.2,.9,q.y/max(r,.001));
  col+=broken*blades*uOpen*uHeart*exp(-r/235.)*(.25+.54*smoothstep(14.,85.,r))*(.75+.25*toViewer);
  col*=1.-.19*uOpen*(1.-blades)*exp(-r/200.);
  float sh = exp(-pow(length((vWorld.xz-uCenter.xz) * vec2(.055,.025)), 2.));
  float mirror=exp(-pow(length((vWorld.xz-uCenter.xz+vec2(0.,-18.))*vec2(.065,.018)),2.));
  col+=vec3(.037,.052,.082)*mirror*(1.-uOpen)*.53;
  col *= 1. - .34 * sh * (1. - .5 * uOpen);
  float ld = length(vWorld.xz - uLamp.xz);
  col += vec3(.85, .42, .15) * exp(-ld * ld / 90.)
    * (.22 + .20 * uCalm + .14 * uKick);
  col += her(vWorld, N) * vec3(.90, .80, .70);
  vec2 gp = vWorld.xz - vec2(0., 8.6);
  col += vec3(.90, .45, .18) * exp(-dot(gp, gp) / 240.) * mix(.55, .16, uRoom);
  float dist = length(uCam - vWorld);
  col = mix(col, vec3(.105, .090, .125), 1. - exp(-dist * .0022));
  // No desert from outside: it is faint through the gap as she nears, and whole only once she is in.
  float a = uRoom * uRoom * mix(.10, 1., smoothstep(.05, .6, uOwn)) * mix(smoothstep(-4., 2., uCam.y), 1., uRoom);
  if(a < .004) discard;
  gl_FragColor = vec4(col, 1.) * a;
}`

const TENT_VERT = /* glsl */`
attribute float aShade;
varying vec3 vWorld;
varying float vShade;
void main(){
  vShade = aShade;
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const TENT_FRAG = HER + /* glsl */`
uniform vec3 uLamp;
uniform float uCalm, uRoom, uGateGlow;
varying vec3 vWorld;
varying float vShade;
void main(){
  vec3 col = vec3(.030, .036, .058) * vShade;
  float ld = length(vWorld - uLamp);
  col += vec3(.80, .38, .14) * exp(-ld * ld / 55.) * (.30 + .25 * uCalm);
  vec3 gd = vWorld - vec3(0., 10., 8.6);
  if(vShade < -.5){ // the lamp in the gap, and faint blue hour round it; premultiplied
    float g = exp(-dot(gd, gd) / 110.), b = exp(-dot(gd, gd) / 420.);
    gl_FragColor = vec4((vec3(1., .52, .20) * g * 1.35 + vec3(.10, .16, .34) * b) * uGateGlow, clamp(g * 1.2 + b * .55, 0., 1.) * uGateGlow); return;
  }
  col += vec3(.95, .48, .18) * exp(-dot(gd, gd) / 170.) * mix(.85, .25, uRoom);
  col += her(vWorld, normalize(vec3(0., .35, 1.))) * .7;
  gl_FragColor = vec4(col, 1.);
}`

const LAMP_VERT = /* glsl */`
uniform float uScale;
varying vec2 vP;
void main(){
  vP = position.xy * 11.;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  mv.xy += vP * uScale;
  gl_Position = projectionMatrix * mv;
}`

const LAMP_FRAG = /* glsl */`
uniform float uCalm, uKick, uT, uHerPulse;
varying vec2 vP;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
void main(){
  vec2 p = vP - vec2(-1.15, -.1); float w = .7 * fwidth(p.x);
  float man = min(min(seg(p, vec2(0., -1.9), vec2(0., .1), .52, .24), length(p - vec2(.02, .62)) - .30), seg(p, vec2(.1, -.1), vec2(1.1, .28), .11, .08));
  float a = 1. - smoothstep(-w, w, man), r = length(vP);
  vec3 col = (vec3(.012, .012, .026) + vec3(.55, .24, .08) * smoothstep(-.25, 0., man) * smoothstep(-.3, .6, p.x)) * a;
  col += (vec3(.95, .48, .18) * (1. + .35 * uHerPulse) * exp(-r * r * .33) * (.40 + .25 * uCalm + .15 * uKick) + vec3(3.2, 1.9, .85) * exp(-r * r * 9.)) * (1. - smoothstep(4., 5.5, r));
  gl_FragColor = vec4(col, a);
}`

const HAZE_VERT = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const HAZE_FRAG = /* glsl */`
uniform float uApproach;
uniform float uOpen, uRoom;
varying vec2 vUv;
void main(){
  float a = pow(abs(1. - vUv.y), 2.) * (.17 - .09 * uApproach) * (1. - .45 * uOpen) * uRoom;
  gl_FragColor = vec4(vec3(.115, .098, .132) * a, a);
}`

function tentGeometry(THREE, cx, cz, s, rot) {
  // A ridge tent: two roof slopes and two ends, sunk a little into the sand.
  const c = Math.cos(rot), sn = Math.sin(rot)
  const pt = (x, y, z) => [cx + (x * c + z * sn) * s, y * s - .4, cz + (-x * sn + z * c) * s]
  const A = pt(-1, 0, -1.4), B = pt(1, 0, -1.4), C = pt(1, 0, 1.4), D = pt(-1, 0, 1.4)
  const E = pt(0, 1.15, -1.4), F = pt(0, 1.15, 1.4)
  const faces = [[A, E, F, .85], [A, F, D, .85], [B, C, F, .45], [B, F, E, .45],
    [A, B, E, .62], [D, F, C, .55]]
  const pos = [], shade = []
  for (const [p, q2, r, sh] of faces) {
    pos.push(p[0], p[1], p[2], q2[0], q2[1], q2[2], r[0], r[1], r[2])
    shade.push(sh, sh, sh)
  }
  return {pos, shade}
}

function* stoneGeometry(THREE) {
  // The stone itself, in the sea's metres, drawn with the petal shader (ring 1): four eight-faced shells, each split down the middle and its
  // halves slid apart, so the gap is 6.4 m wide in the outer shell and narrower panel behind panel, with a last dark panel behind the lamp.
  // The outer shell is 43 m high, its middle at [0, 17, -18]; the gap's clear height is the whole diamond, far over 9 m. Positions are stored
  // in the old measure (and .57 low, which the vertex shader adds back for ring 1); aMeta.w is the shell, aHalf the side it slides to.
  const P = [], N = [], B = [], M = [], HALF = [], TIP = [], C = [0, 17, -18]
  const sub = (a, b) => a.map((x, i) => x - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const tri = (a, b, c, side, depth, normal) => {
    let n = normal || cross(sub(b.p, a.p), sub(c.p, a.p)); const l = Math.hypot(...n) || 1; n = n.map(x => x / l)
    for (const v of [a, b, c]) { P.push(v.p[0] / S, v.p[1] / S - .57, v.p[2] / S); N.push(...n); B.push(...v.b); M.push(1, 0, side, depth); HALF.push(side); TIP.push(0) }
  }
  const clip = (poly, side) => { // the half of a face on one side of x = 0, barycentric carried along so the gold stays on the true edges
    const out = []
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], da = side * a.p[0], db = side * b.p[0]
      if (da >= -1e-9) out.push(a)
      if ((da < 0) !== (db < 0)) { const k = da / (da - db); out.push({p: a.p.map((x, j) => x + (b.p[j] - x) * k), b: a.b.map((x, j) => x + (b.b[j] - x) * k)}) }
    }
    return out
  }
  const shells = [[21.5, 3.2], [17, 2.4], [13, 1.7], [9.5, 1.1]]
  for (let depth = 0; depth < shells.length; depth++) {
    const [r, half] = shells[depth]
    const T = [0, C[1] + r, C[2]], Bo = [0, C[1] - r, C[2]], L = [-r, C[1], C[2]], R = [r, C[1], C[2]], F = [0, C[1], C[2] + r], Bk = [0, C[1], C[2] - r]
    const faces = [[F, T, R], [F, R, Bo], [F, Bo, L], [F, L, T], [Bk, R, T], [Bk, Bo, R], [Bk, L, Bo], [Bk, T, L]]
    for (const side of [-1, 1]) {
      for (const face of faces) {
        const poly = clip(face.map((p, i) => ({p, b: [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0]})), side)
          .map(v => ({p: [v.p[0] + side * half, v.p[1], v.p[2]], b: v.b}))
        for (let i = 1; i + 1 < poly.length; i++) tri(poly[0], poly[i], poly[i + 1], side, depth)
      }
      // The cut face of the half, solid dark glass facing the gap, with a gold rim round its diamond edge.
      const rim = [T, F, Bo, Bk].map(p => [side * half, p[1], p[2]]), mid = {p: [side * half, C[1], C[2]], b: [1, 1, 1]}
      for (let i = 0; i < 4; i++) {
        const a = rim[i], b = rim[(i + 1) % 4]
        tri(mid, {p: a, b: [1, 1, 1]}, {p: b, b: [1, 1, 1]}, side, depth, [-side, 0, 0])
        const inA = a.map((x, j) => x + (mid.p[j] - x) * .25 / Math.hypot(...sub(mid.p, a))), inB = b.map((x, j) => x + (mid.p[j] - x) * .25 / Math.hypot(...sub(mid.p, b)))
        const gold = p => ({p, b: [0, 0, 0]})
        tri(gold(a), gold(inA), gold(b), side, depth, [-side, 0, 0]); tri(gold(inA), gold(inB), gold(b), side, depth, [-side, 0, 0])
      }
    }
    yield "the stone"
  }
  for (const side of [-1, 1]) { // the last panel, behind the lamp
    const x0 = side < 0 ? -5.5 : 0, x1 = side < 0 ? 0 : 5.5, quad = [[x0, 0, -32], [x1, 0, -32], [x1, 34, -32], [x0, 34, -32]]
    const plain = p => ({p, b: [1, 1, 1]}), gold = p => ({p, b: [0, 0, 0]}), mid = [(x0 + x1) / 2, 17, -32]
    tri(plain(quad[0]), plain(quad[1]), plain(quad[2]), side, 4, [0, 0, 1]); tri(plain(quad[0]), plain(quad[2]), plain(quad[3]), side, 4, [0, 0, 1])
    for (let i = 0; i < 4; i++) {
      const a = quad[i], b = quad[(i + 1) % 4]
      const inA = a.map((x, j) => x + (mid[j] - x) * .25 / Math.hypot(...sub(mid, a))), inB = b.map((x, j) => x + (mid[j] - x) * .25 / Math.hypot(...sub(mid, b)))
      tri(gold(a), gold(inA), gold(b), side, 4, [0, 0, 1]); tri(gold(inA), gold(inB), gold(b), side, 4, [0, 0, 1])
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("aN", new THREE.Float32BufferAttribute(N, 3))
  geo.setAttribute("aBary", new THREE.Float32BufferAttribute(B, 3)); geo.setAttribute("aMeta", new THREE.Float32BufferAttribute(M, 4))
  geo.setAttribute("aHalf", new THREE.Float32BufferAttribute(HALF, 1)); geo.setAttribute("aTip", new THREE.Float32BufferAttribute(TIP, 1))
  return geo
}

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), root = new THREE.Group(); root.scale.setScalar(S); scene.add(root)
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 3200)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const lampPos = new THREE.Vector3(-17.5, 2.2, -160)
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uLevel: {value: 0},
    uSeed: {value: (seed % 997) * .037}, uHair: {value: 0}, uSnare: {value: 0},
    uHaze: {value: .0016}, uHeart: {value: .4}, uShell: {value: 0},
    uStages: {value: new THREE.Vector4()}, uRings: {value: new THREE.Vector4()},
    uCenter: {value: new THREE.Vector3(0, 72, -252)},
    uTurn: {value: 0}, uKick: {value: 0}, uCalm: {value: 0},
    uApproach: {value: 0}, uLamp: {value: lampPos},
    uBloom: {value: 0}, uWake: {value: 0}, uFlow: {value: 0}, uSpin: {value: 0}, uWave: {value: 9}, uWaveOn: {value: 0}, uAxis: {value: new THREE.Vector3(0, 0, -1)},
    uRoom: {value: 1}, uOwn: {value: 1}, uPart: {value: 0}, uClose: {value: 0}, uGateGlow: {value: 0}, uScale: {value: S}, uCam: {value: new THREE.Vector3(0, 7, 0)},
    uHerPulse: {value: 0}, uHerDir: {value: new THREE.Vector3(0, 0, -1)},
  }
  const by = new THREE.Vector3(-2, 1.5, -28), her = createHer(THREE, {by, reach: 3}); Object.assign(u, her.u)
  const quietBy = new THREE.Vector3(-2, 1.5, -28), greatBy = new THREE.Vector3(0, 5, -45) // in the sea's metres; in the great picture she is still well over the desert
  const resources = []
  const add = (geo, vs, fs, opts = {}) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs,
      fragmentShader: fs, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    root.add(mesh); resources.push(geo, mat)
    return mesh
  }

  const dome = add(new THREE.SphereGeometry(1500, 40, 24), DOME_VERT, SKY + DOME_FRAG,
    {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  dome.renderOrder = -1
  yield "sky"

  const nx = Math.round(80 * detail) + 30, nz = Math.round(64 * detail) + 24
  const gPos = [], gIx = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++)
    gPos.push(-700 + 1400 * i / nx, 0, 30 - 980 * j / nz)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c2 = a + nx + 1, d = c2 + 1
    gIx.push(a, c2, b, b, c2, d)
  }
  const groundGeo = new THREE.BufferGeometry()
  groundGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(gPos), 3))
  groundGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(gIx), 1))
  add(groundGeo, GROUND_VERT, GROUND_FRAG,
    {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})

  const tents = [tentGeometry(THREE, -27, -168, 2.8, .5),
    tentGeometry(THREE, 31, -196, 2.3, -.4), tentGeometry(THREE, -38, -215, 1.9, .9)]
  const tPos = [], tShade = []
  for (const t of tents) { tPos.push(...t.pos); tShade.push(...t.shade) }
  const tentGeo = new THREE.BufferGeometry()
  tentGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tPos), 3))
  tentGeo.setAttribute("aShade", new THREE.BufferAttribute(new Float32Array(tShade), 1))
  const tentMesh = add(tentGeo, TENT_VERT, TENT_FRAG, {side: THREE.DoubleSide})

  const lamp = add(new THREE.PlaneGeometry(1, 1), LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  lamp.position.copy(lampPos); lamp.renderOrder = 5

  yield "ground"
  const octa = yield* createOcta({THREE, u, sky: SKY, detail, random})
  octa.group.rotation.order = "YXZ"
  root.add(octa.group)
  const stoneGeo = yield* stoneGeometry(THREE)
  const stone = new THREE.Mesh(stoneGeo, octa.shell.material) // the same dark glass and gold edges as the far stone, one program for both
  stone.frustumCulled = false; root.add(stone); resources.push(stoneGeo)
  // The lamp in the gap: a disc in the tent shader's glow, centred in the stone at [0, 17, -18] in the sea's metres. Its vertices sit round
  // [0, 10, 8.6] in the old measure, where that shader's glow is, and the mesh carries it the rest of the way.
  const glowGeo = new THREE.CircleGeometry(22, 24); glowGeo.translate(0, 10, 8.6)
  glowGeo.setAttribute("aShade", new THREE.Float32BufferAttribute(new Float32Array(glowGeo.attributes.position.count).fill(-1), 1))
  const glow = new THREE.Mesh(glowGeo, tentMesh.material) // the tents' own program; its rim is the colour of the panel behind it
  glow.frustumCulled = false; root.add(glow); resources.push(glowGeo)
  glow.position.set(0, 17 / S - 10, -18 / S - 8.6)

  const hazes = []
  for (const [y, z, h] of [[26, -150, 90], [34, -205, 110]]) {
    const haze = add(new THREE.PlaneGeometry(560, h), HAZE_VERT, HAZE_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
    haze.position.set(0, y, z); haze.renderOrder = 6; hazes.push(haze)
  }

  const hall = add(yield* petals(THREE), PETALS_VERT, PETALS_FRAG, {side: THREE.DoubleSide}); hall.renderOrder = 2; yield "the hall"
  const heart = add(new THREE.PlaneGeometry(2, 2), HEART_VERT, HEART_FRAG, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); heart.renderOrder = 8

  const EMPTY = {}; let elapsed = 0, approach = 0, since = -1, home = 0, was = false, turn = .65 + (random() - .5) * .4, level = 0, low = 0, gather = 0, calm = 0, flow = 0, spin = 0, wave = 99, swell = 0
  const target = new THREE.Vector3(), soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
  const atM = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), retreatEye = new THREE.Vector3(0, 15, 78), baseEye = new THREE.Vector3()
  let mine = null
  // As a place in the sea. Outside, only the stone stands there, its front panels open on the lamp; the desert, tents and far stone are not
  // drawn until she is near, and then only through the gap, for the panels hide the rest. Its own haze is almost nothing outside, for the
  // sea's lies before it. The hall is round the eye, so it is never drawn by the sea's lens.
  const site = {gate: [0, 7, 4], glow: 0, box: [-25, -5, -40, 25, 39, 5], stay: false,
    see(e, own, open, she) {
      if (!mine) return
      const room = open * (1 - ease((mine.retreat - .2) / .6)) // on the way back the desert gives way before the lens is out
      u.uOwn.value = own; u.uRoom.value = room; u.uCam.value.copy(e.position).divideScalar(S)
      u.uPart.value = mine.retreat > 0 ? 1 : ease((own - .08) / .72) + (own > .5 ? mine.slide || 0 : 0); u.uClose.value = mine.retreat
      u.uGateGlow.value = ease((e.position.z - 2) / 12); glow.visible = u.uGateGlow.value > .01 // the lamp in the gap, seen from outside it
      dome.visible = room > .01; for (const h of hazes) h.visible = room > .01
      tentMesh.visible = lamp.visible = (open > .01 || own > .01) && mine.retreat < .85
      octa.group.visible = mine.bloom < .9 && (open > .01 || own > .01)
      hall.visible = heart.visible = u.uBloom.value > .002 && own > .45
      u.uHaze.value = mix(.00025, mine.haze / S, own * open)
      if (she) atM.lerpVectors(she, mine.at, own); else atM.copy(mine.at)
      const radius = she ? mix(1.15, mine.radius, own) : mine.radius * mine.here
      u.uHerAt.value.set(atM.x / S, atM.y / S, atM.z / S, radius / S)
      u.uHerLight.value.set(mine.light[0] * mine.quarter, mine.light[1] * mine.quarter, mine.light[2] * mine.quarter, 1 / (radius / S * her.reach) ** 2)
      u.uHerPulse.value = mine.pulse * mine.quarter
      if (atM.distanceToSquared(e.position) > 1e-6) u.uHerDir.value.copy(atM).sub(e.position).normalize().applyQuaternion(tmpQ.copy(e.quaternion).invert())
      else u.uHerDir.value.set(0, 0, -1)
    }}
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
      const m = music || EMPTY, after = sat(m.after), rel = sat(m.release) > .05
      if (rel && !was && since < 0) { since = 0; home = 0; wave = 0 } was = rel
      if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - ease((after - .02) / .94); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) { since = -1; home = 0 } } } // while stay holds, nothing folds back
      const out = since >= 0, build = out ? 0 : sat(m.build), near = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k))
      level = near(level, sat(m.level), 2.2); low = near(low, sat(m.low), 1.6); gather = near(gather, out ? 0 : sat(m.gather), 1.8); calm = near(calm, Math.max(sat(m.hush), sat(m.intimacy) * .7), 1.2); approach = near(approach, clamp01(build * .8 + gather * .35 + (out ? .9 : 0)), .25); swell = near(swell, Math.max(sat(m.hitSwell), .5 * sat(m.hitKick)), 3)
      // The stone parts along its hairlines; then the hall comes out of it, and at the end goes back into it.
      const back = 1 - soft(0, 1, home), bloomRaw = out ? soft(.25, 2.9, since) * back : 0
      // While stay holds the great picture, the eye backs out through the gap: the hall petals close over her from outside in, panel behind
      // panel, the tents and lamp sink, the far stone closes and sinks, and the whole stone is left standing with gold in its gap.
      const retreat = site.stay && out ? ease((since - 7) / 9) : 0, bloom = bloomRaw * (1 - ease((retreat - .05) / .65))
      const part = (out ? ease((since - .05) / 1.1) * (1 - ease((home - .55) / .42)) : 0) * (1 - ease((retreat - .5) / .45))
      turn += dt * (.013 + .012 * build); flow += dt * (.010 + .016 * level + .05 * swell) * bloom; spin += dt * (.038 + .02 * low) * bloom; wave += dt; if (wave > 4.2 && since > 3) wave = 0
      u.uStages.value.set(part, 0, 0, 0); u.uRings.value.set(.09 * Math.sin(elapsed * .1), 0, 0, 0); u.uOpen.value = part; u.uGather.value = gather; u.uLevel.value = level; u.uT.value = elapsed; u.uTurn.value = turn; u.uKick.value = sat(m.hitKick); u.uCalm.value = calm; u.uApproach.value = approach
      u.uHair.value = clamp01(build * .75 + gather * .42) * (1 - part); u.uHeart.value = .21 + .7 * part; const haze = mix(.0016, .00065, approach)
      const sink = ease((retreat - .45) / .5), size = 16 * (1 - .015 * gather) * (1 + .25 * part) * (1 - .3 * sink); octa.group.scale.setScalar(size); octa.group.position.set(0, 72 - 3 * approach - 42 * sink, -252 + 39 * approach); octa.group.rotation.set(.24 + .08 * Math.sin(elapsed * .11), .16 * Math.sin(turn), .10 * Math.sin(turn + 1.7)); octa.group.visible = bloom < .9; u.uCenter.value.copy(octa.group.position)
      baseEye.set(3.2 * Math.sin(elapsed * .05) * (.4 + approach) * S, (7 + 4 * approach) * S, -30 * approach * S)
      tentMesh.position.y = -9 * ease((retreat - .3) / .45); lamp.position.y = lampPos.y - 9 * ease((retreat - .35) / .45)
      eye.position.lerpVectors(baseEye, retreatEye, retreat); eye.lookAt(target.set(0, mix(32 * S, 16, retreat), mix(-240 * S, -18, retreat))); eye.updateMatrixWorld(); dome.position.copy(eye.position).divideScalar(S)
      hall.visible = heart.visible = bloom > .002; u.uBloom.value = bloom; u.uWake.value = out ? ease((since - 1) / 8.5) : 0; u.uFlow.value = flow; u.uSpin.value = spin; u.uWave.value = -3.4 + 1.15 * wave; u.uWaveOn.value = (.45 + .55 * low) * ease(wave / .6) * (1 - ease((wave - 3) / 1.2)) * bloom
      u.uAxis.value.copy(octa.group.position).multiplyScalar(S).applyMatrix4(eye.matrixWorldInverse).normalize()
      by.lerpVectors(quietBy, greatBy, bloomRaw); her.step(h, eye, dt)
      mine = {haze, retreat, bloom, slide: out ? 0 : ease((build - .62) / .31), at: her.at.clone(), radius: her.radius, here: her.here, pulse: her.pulse, quarter: mix(1, .25, bloomRaw),
        light: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}
      site.see(eye, 1, 1)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { octa.dispose(); for (const r of resources) r.dispose() }}
}
