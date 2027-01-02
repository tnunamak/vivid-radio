// Octa: far over a pale desert at blue hour hangs one dark flawless body of eight faces, and below it somebody stands with a lamp beside a tent.
// On the release it opens: panel behind panel comes out of it, each a dark mirror with a thin edge of gold, larger and larger, until the petals go round us
// and we float in a hall of them. Each shows the evening once more, with the one small person and the lamp. Then it folds itself together again, slowly.
// As a place in the sea the whole desert is drawn at S of its old measure, so its metres are the sea's: the stone itself is the place, one tall
// eight-sided crystal 34 m wide and 44 m high, dark glass with deeper faces and fine gold edges inside every face, a slow light wandering in it,
// one face mirroring her as she comes, worn bright corners, and a tall pointed gap 6 m wide and 11 m high where two faces stand a little apart,
// its edges thick and lit from inside, panel behind panel. Through the gap one sees the evening desert itself, no lighter than her bell:
// violet sky rose at the horizon, dunes, the small crystal far off in the middle and somebody with a lamp walking towards it.
// As she comes in the panels part further, one after another, and the quiet desert with its tents grows round her, the same stone again
// hanging large in the upper half with a slow light wandering in it, soft ribs across the dunes. While stay holds, the hall petals close
// over her from outside in and the eye backs out through the gap until the whole stone stands before it, front panels still open, gold in the gap.
// Her light falls on stone, sand and tents, and in the hall her stroke wakes the gold edges and the petals toward her.
import {PETALS_VERT, PETALS_FRAG, HEART_VERT, HEART_FRAG, petals} from "./night-octa-hall.js"
import {HER, createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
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
const PETAL_FRAG = HER+SKY+`uniform float uHair,uHaze,uHeart,uGone,uFar;uniform vec3 uCenter,uCam;varying vec3 vWorld,vN,vBary,vLocal;varying vec4 vMeta;void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-vWorld),R=reflect(-V,N);float rg=vMeta.x,ot=step(.5,rg),nv=max(dot(N,V),0.),f=pow(max(1.-nv,0.),2.7);vec3 c=vec3(.003,.006,.014)+sky(R)*vec3(.28,.43,.81)*(.46+1.04*f+.58*uOpen);float br=smoothstep(.55,1.8,length(vLocal.xy));c+=(vec3(.006,.014,.035)+vec3(.024,.054,.107)*br)*(.22+.31*f)*uOpen*(1.-ot);c+=vec3(.091,.118,.163)*pow(max(dot(R,vec3(-.175,.117,-.977)),0.),48.);vec3 H=uCenter-vWorld;float d=length(H),nl=dot(N,H/max(d,.001)),inn=pow(max(nl+.22,0.)/1.22,.8),tr=max(0.,-nl)*(.028+.054*rg);c+=vec3(.008,.017,.034)*ot*(1.+.82*max(N.y,0.));float dm=length(uCam-vWorld)*.35,nr=ot*clamp(1.6-dm*.02,0.,1.),a=atan(H.y,H.x+.001),sh=.58+.42*smoothstep(-.65,.75,cos(a*8.+rg*.83+uT*.06));c+=nr*(vec3(.028,.011,.006)*sh*sh*(1.-f*.7)-c*.38*(1.-f));float lit=max(dot(N,normalize(vec3(-.72,.42,.55))),0.);lit*=lit;float one=max(ot,1.-uOpen);c=c*mix(1.,.20+.16*(1.-ot)+1.15*lit,one)+vec3(.030,.044,.085)*lit*one*(1.+.9*(1.-ot));float e=min(min(vBary.x,vBary.y),vBary.z),mx=max(max(vBary.x,vBary.y),vBary.z),cut=step(.9,e);
vec2 de=abs(vec2(dFdx(e),dFdy(e)));float fw=de.x+de.y,px=length(de),far=uFar*ot,lvl=min(floor(min(e,.34)/.085),4.),fr=fract(e/.085),cd=min(fr,1.-fr)*.085,ct=(1.-smoothstep(0.,mix(fw,px,far)*1.6+1e-4,cd))*step(.02,e)*(1.-cut);
c*=1.-.17*lvl*(1.-cut);c+=vec3(.95,.52,.18)*ct*mix(.10+ot*(vMeta.w>.2?.30:mix(.07,.22,lit))+.55*uGone,2.4,far)*(1.-.10*min(vMeta.w,4.))+vec3(.10,.18,.32)*far*lit;
vec3 wd=mix(uCenter,vec3(0.,48.57,-28.57),ot)+vec3(sin(uT*.11)*22.,sin(uT*.073+1.7)*16.,cos(uT*.091)*14.)*mix(.55,1.,ot)-vWorld;float wl=length(wd);
c+=vec3(.95,.55,.22)*pow(max(dot(N,wd/max(wl,.001)),0.),2.)*exp(-wl*wl*mix(.0035,.0012,ot))*mix(1.15,1.,ot)*(.45+.55*uOpen+.9*uGone);
vec3 hd=uHerAt.xyz-vWorld;float hl=length(hd),ht=max(dot(R,hd/max(hl,.001)),0.);c+=uHerLight.rgb*(pow(max(ht,0.),60.)*2.4+pow(max(ht,0.),8.)*.18)*ot;
float cr=smoothstep(.70,.98,mx)*(1.-cut);c=mix(c,c*1.55+vec3(.055,.045,.035),cr*.55*ot);c+=vec3(.85,.70,.48)*cr*(.08+.30*f)*ot;
c*=1.+.05*sin(dot(vLocal,vec3(37.,23.,41.)))*sin(dot(vLocal,vec3(-19.,43.,17.)))*exp(-dm*.08);
c+=vec3(.95,.52,.18)*(1.-smoothstep(0.,mix(fw*(1.4+1.2*nr),3.2*px,far)+1e-4,e))*mix(mix(.1*(1.-.65*uOpen),mix(.3,.85,nr),ot)+.65*uGone*ot,2.8,far)*(1.-.10*min(vMeta.w,4.));c+=uOpen*((vec3(.62,.16,.18)+vec3(.38,.32,.05)*rg/3.)*(inn+tr)*sh*uHeart*(.42+.23*rg)/(1.+d*d*.0006)+vec3(.12,.02,.052)*inn*.26);if(vMeta.w>1.5)c+=vec3(.013,.025,.047)+vec3(.16,.075,.045)*inn*uOpen+vec3(.09,.035,.018)*uHair*(1.-uOpen)*(1.-ot);c+=her(vWorld,N)*(vec3(.55,.5,.55)+vec3(.4,.35,.25)*nr)+vec3(1.,.62,.34)*pow(max(dot(N,normalize(hd/max(hl,.001)+V)),0.),28.)*.55*nr/(1.+hl*hl*.00035);c=mix(c,vec3(.075,.075,.11),(1.-exp(-dm/.35*uHaze))*.33);if(ot>.5&&abs(vMeta.z)<.5)c=mix(vec3(.050,.040,.078),c*vec3(.50,.52,.72),smoothstep(0.,.26,vBary.x)); // the small ones: dark children of it, with sand blown up their feet
 gl_FragColor=vec4(c,1.);}`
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
varying vec3 vDir, vAt;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  vAt = gl_Position.xyw;
}`

const DOME_FRAG = /* glsl */`
uniform float uSky, uRim;
varying vec3 vDir, vAt;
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
  // on the way out (uRim counts from 0 to 1) the evening goes from the edges of the picture inwards
  float rim = uRim * 1.6 - .6 * (1. - min(1., length(vAt.xy / vAt.z) * .7071));
  gl_FragColor = vec4(col, 1.) * uSky * (1. - smoothstep(0., 1., rim));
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
  // Soft ribs across the dunes, their spacing wandering so no two runs are alike; they fade before they are finer than two dots.
  float ribP = vWorld.x * .52 + vWorld.z * .17 + 2.3 * sin(vWorld.x * .021 + 1.1) + 1.5 * sin(vWorld.z * .033 - .6) + .8 * sin((vWorld.x + vWorld.z) * .047);
  float ribFade = exp(-length(uCam - vWorld) * .0045) * (1. - smoothstep(.7, 1.6, fwidth(ribP)));
  float rib = .5 + .5 * sin(ribP);
  col *= 1. + (.16 * rib * rib - .07 * (1. - rib)) * ribFade * smoothstep(-.5, 2.5, vWorld.y);
  col += vec3(.30, .13, .07) * pow(max(rib,0.), 6.) * ribFade * diff * .35;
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
uniform float uCalm, uRoom, uGateGlow, uT,uFar;
float segV(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
varying vec3 vWorld;
varying float vShade;
void main(){
  vec3 col = vec3(.030, .036, .058) * vShade;
  float ld = length(vWorld - uLamp);
  col += vec3(.80, .38, .14) * exp(-ld * ld / 55.) * (.30 + .25 * uCalm);
  vec3 gd = vWorld - vec3(0., 10., 8.6);
  if(vShade < -.5){ // through the gap, the evening desert itself, no lighter than her bell: violet sky rose at the hor, dunes, the small crystal far off in the middle, somebody with a lamp walking towards it
    vec2 p = gd.xy / 22.; float w = .8 * fwidth(p.x) + .002;
    float hor = -.06 + .03 * sin(p.x * 2.4 + .7);
    vec3 sky = mix(vec3(.30, .13, .20), vec3(.10, .07, .20), smoothstep(hor, hor + .34, p.y));
    sky = mix(sky, vec3(.025, .035, .11), smoothstep(.22, .85, p.y));
    sky += vec3(.16, .05, .07) * exp(-abs(p.y - hor - .05) * 9.);
    float dune = hor - .10 * (1. - p.x * p.x) - .05 * sin(p.x * 3.1 - .4);
    vec3 land = mix(vec3(.10, .065, .085), vec3(.035, .03, .06), smoothstep(dune, dune - .55, p.y));
    float ribP = p.x * 26. + 3. * sin(p.x * 4. + p.y * 3.);
    land *= 1. + .14 * sin(ribP) * (1. - smoothstep(.6, 1.4, fwidth(ribP))) * smoothstep(dune, dune - .2, p.y);
    vec3 col = mix(land, sky, smoothstep(dune - w, dune + w, p.y));
    float cry = abs(p.x) / .15 + abs(p.y - .20) / .36; // the small crystal, dark with a gold edge and a slow light in it
    float cryIn = 1. - smoothstep(1. - w * 3., 1., cry);
    vec3 cc = mix(vec3(.012, .02, .05), vec3(.05, .07, .13), smoothstep(-.2, .55, p.y));
    cc += vec3(.38, .20, .07) * exp(-pow(length(p - vec2(sin(uT * .13) * .07, .20 + sin(uT * .09 + 1.3) * .16)), 2.) * 90.);
    col = mix(col, cc, cryIn);
    col += vec3(.42, .24, .08) * (1. - smoothstep(0., w * 2.2, abs(cry - 1.))) * .8;
    float walk = fract(uT * .016); // he walks towards it, and is gone into the dark before he begins again
    vec2 feet = vec2(mix(-.46, -.10, walk), dune - .30 + .10 * walk);
    float sway = sin(uT * 1.7) * .006, stride = sin(uT * 3.4) * .022;
    vec2 q = p - feet;
    float man = segV(q, vec2(sway * .4, .115), vec2(sway, -.085), .026, .052);
    man = min(man, length(q - vec2(sway * .5, .155)) - .042);
    man = min(man, segV(q, vec2(sway * .45, .105), vec2(sway * .5, .125), .010, .009));
    man = min(man, segV(q, vec2(-.038, .100), vec2(.038, .100), .014, .014));
    man = min(man, segV(q, vec2(-.014, -.070), vec2(-.028 + stride, -.155), .012, .009));
    man = min(man, segV(q, vec2(.014, -.070), vec2(.028 - stride, -.155), .012, .009));
    man = min(man, segV(q, vec2(.034, .092), vec2(.088, .078), .009, .007));
    man = min(man, segV(q, vec2(-.034, .090), vec2(-.056 + sway, .010), .009, .007));
    float manA = (1. - smoothstep(-w, w, man)) * smoothstep(0., .08, walk) * (1. - smoothstep(.9, 1., walk));
    col = mix(col, vec3(.008, .008, .02), manA);
    vec2 lp = feet + vec2(.098, .072);
    float ld2 = length(p - lp);
    col += (vec3(.48, .24, .08) * exp(-ld2 * ld2 * 260.) + vec3(.30, .14, .04) * exp(-ld2 * ld2 * 26.)) * smoothstep(0., .08, walk) * (1. - smoothstep(.9, 1., walk));
    float rim = 1. - smoothstep(.72, 1., length(p));
    col = mix(vec3(.008,.012,.03),col+vec3(.40,.14,.035)*uFar,rim);
    gl_FragColor = vec4(col, 1.) * uGateGlow; return;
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
  float sway = sin(uT * 1.7) * .06, stride = sin(uT * 3.4);
  float man = seg(p, vec2(sway * .4, .28), vec2(sway, -1.30), .30, .58); // a long coat, flaring, its hem moving
  man = min(man, seg(p, vec2(-.44, -1.28), vec2(.44 + sway, -1.28), .16, .16));
  man = min(man, length(p - vec2(sway * .5, .62)) - .27); // head
  man = min(man, seg(p, vec2(sway * .45, .28), vec2(sway * .5, .48), .11, .10)); // neck
  man = min(man, seg(p, vec2(-.34, .24), vec2(.34, .24), .15, .15)); // shoulders
  man = min(man, seg(p, vec2(-.16, -1.15), vec2(-.30 + stride * .28, -1.92), .13, .10)); // legs that walk
  man = min(man, seg(p, vec2(.16, -1.15), vec2(.30 - stride * .28, -1.92), .13, .10));
  man = min(man, seg(p, vec2(-.30 + stride * .28, -1.92), vec2(-.12 + stride * .28, -1.96), .09, .07));
  man = min(man, seg(p, vec2(.30 - stride * .28, -1.92), vec2(.48 - stride * .28, -1.96), .09, .07));
  man = min(man, seg(p, vec2(.30, .18), vec2(1.05, .30), .10, .075)); // the arm that holds the lamp
  man = min(man, seg(p, vec2(-.32, .16), vec2(-.52 + sway, -.55), .10, .08));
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

const duneH = (x, z) => { // as in GROUND_VERT
  const s = (a, b, v) => ease((v - a) / (b - a)), amp = 1 + 4.5 * s(50, 450, Math.max(-z, 0)), w = Math.sin(x * .016 + z * .010 + 1.6 * Math.sin(z * .005 + x * .003)), w2 = Math.sin(x * .006 - z * .014 + 2.1)
  return amp * (Math.max(.5 + .5 * w, 0) ** 2.2 * .75 + Math.max(.5 + .5 * w2, 0) ** 3 * .55) + 1.7 * Math.abs(.5 + .5 * Math.sin(x * .045 + 1.3)) ** 2 * s(-70, 10, z) - 1.2
}
function avenue(THREE, random) {
  // Small double pyramids, half sunk in the sand, stand in two rows from the eye to the foot of the great one: its children, and the way to it
  const P = [], N = [], B = [], M = [], HALF = [], TIP = []
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1, row = i >> 1, z = -62 - 30 * row - 8 * random(), x = side * (15 + 4 * random()), w = 3.4 + 1.8 * random(), h = w * (1.9 + .5 * random()), y = duneH(x, z) - h * .06, turn = random() * 1.6, lean = (random() - .5) * .22
    const v = [[0, h, 0], [0, -h, 0], ...[0, 1, 2, 3].map(k => [Math.cos(turn + k * Math.PI / 2) * w, 0, Math.sin(turn + k * Math.PI / 2) * w])].map(([a, b, c]) => [x + a + b * lean, y + b - .57, z + c])
    for (let k = 0; k < 4; k++) for (const tip of [0, 1]) {
      const a = v[tip], b = v[2 + k], c = v[2 + (k + 1) % 4], p = b.map((q, j) => q - a[j]), q = c.map((o, j) => o - a[j]); let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
      const l = Math.hypot(...n) * (n[0] * (a[0] + b[0] + c[0] - 3 * x) + n[1] * (a[1] + b[1] + c[1] - 3 * y + 1.71) + n[2] * (a[2] + b[2] + c[2] - 3 * z) < 0 ? -1 : 1); n = n.map(o => o / l)
      for (const [o, e] of [[a, [1, 0, 0]], [b, [0, 1, 0]], [c, [0, 0, 1]]]) { P.push(...o); N.push(...n); B.push(...e); M.push(1, 0, 0, 0); HALF.push(0); TIP.push(0) }
    }
  }
  const geo = new THREE.BufferGeometry(); for (const [name, a, k] of [["position", P, 3], ["aN", N, 3], ["aBary", B, 3], ["aMeta", M, 4], ["aHalf", HALF, 1], ["aTip", TIP, 1]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(a, k))
  return geo
}

function* stoneGeometry(THREE) {
  // The stone itself, in the sea's metres, drawn with the petal shader (ring 1): one eight-faced shell, split down the middle and its
  // halves slid apart, and behind it the frames of the way in. The shell is one tall eight-sided stone
  // 34 m wide and 44 m high, its middle at [0, 17, -10]; cheeks of the same glass close the slit above and below a tall pointed gap
  // 6 m wide and 11 m high about the gate [0, 7, 4], each cheek sliding with its half as the panels part. Positions are stored
  // in the old measure (and .57 low, which the vertex shader adds back for ring 1); aMeta.w is the shell, aHalf the side it slides to.
  const P = [], N = [], B = [], M = [], HALF = [], TIP = [], C = [0, 17, -10]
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
  const shells = [[14, 22, 14, 3]]
  for (let depth = 0; depth < shells.length; depth++) {
    const [rx, ry, rz, half] = shells[depth]
    const T = [0, C[1] + ry, C[2]], Bo = [0, C[1] - ry, C[2]], L = [-rx, C[1], C[2]], R = [rx, C[1], C[2]], F = [0, C[1], C[2] + rz], Bk = [0, C[1], C[2] - rz]
    const faces = [[F, T, R], [F, R, Bo], [F, Bo, L], [F, L, T], [Bk, R, T], [Bk, Bo, R], [Bk, L, Bo], [Bk, T, L]]
    for (const side of [-1, 1]) {
      for (const face of faces) {
        const poly = clip(face.map((p, i) => ({p, b: [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0]})), side)
          .map(v => ({p: [v.p[0] + side * half, v.p[1], v.p[2]], b: v.b}))
        for (let i = 1; i + 1 < poly.length; i++) tri(poly[0], poly[i], poly[i + 1], side, depth)
      }
      // The cut face of the half, solid dark glass facing the gap, with a gold rim round its diamond edge.
      const rim = [T, F, Bo, Bk].map(p => [side * half, p[1], p[2]]), mid = {p: [side * half, C[1], C[2]], b: [.48, .48, .48]} // nested gold contours run in from the rim, so the cut face is glass with depth, not a flat slab
      for (let i = 0; i < 4; i++) {
        const a = rim[i], b = rim[(i + 1) % 4]
        tri(mid, {p: a, b: [.015, .015, .015]}, {p: b, b: [.015, .015, .015]}, side, depth, [-side, 0, 0])
        const inA = a.map((x, j) => x + (mid.p[j] - x) * .25 / Math.hypot(...sub(mid.p, a))), inB = b.map((x, j) => x + (mid.p[j] - x) * .25 / Math.hypot(...sub(mid.p, b)))
        const gold = p => ({p, b: [0, 0, 0]})
        tri(gold(a), gold(inA), gold(b), side, depth, [-side, 0, 0]); tri(gold(inA), gold(inB), gold(b), side, depth, [-side, 0, 0])
      }
      // The cheeks: glass closing the slit except for the pointed gap. The gap's half width follows w(y), 3 m at the gate's height and
      // nothing 5.5 m above and below it (less in the deeper shells); the cheek follows the front faces, its barycentric distance from
      // the gap's edge carrying the nested gold contours, and a thick wall turns back from the edge, lit from inside.
      const ratio = rx / 14, gy = 7, gh = 5.5 * ratio, gw = 3 * ratio
      const wAt = y => gw * Math.max(0, 1 - Math.abs((y - gy) / gh))
      const zAt = (x, y) => C[2] + rz * Math.max(-.2, 1 - Math.abs(x) / rx - Math.abs(y - C[1]) / ry)
      const ys = []; for (let i = 0; i <= 24; i++) ys.push(C[1] - ry + 2 * ry * i / 24); ys.push(gy - gh, gy, gy + gh); ys.sort((a, b) => a - b)
      const pt = (x, y, back = 0) => { const e = Math.min(.45, .06 + Math.max(0, Math.abs(x) - wAt(y)) * .14); return {p: [x, y, zAt(x, y) - back], b: [e, e, e]} }
      for (let i = 0; i + 1 < ys.length; i++) {
        const y0 = ys[i], y1 = ys[i + 1], ym = (y0 + y1) / 2, n = [side / rx, (ym < C[1] ? -1 : 1) / ry, 1 / rz]
        const a = pt(side * wAt(y0), y0), b = pt(side * half, y0), c = pt(side * half, y1), d = pt(side * wAt(y1), y1)
        if (half - wAt(ym) > .02) { tri(a, b, c, side, depth, n); tri(a, c, d, side, depth, n) }
        if (ym > gy - gh && ym < gy + gh) { // the thick edge of the gap, turning back into the dark
          const a2 = pt(side * wAt(y0), y0, 1.3), d2 = pt(side * wAt(y1), y1, 1.3)
          tri(a, a2, d2, side, depth, [-side, 0, 0]); tri(a, d2, d, side, depth, [-side, 0, 0])
        }
      }
    }
    yield "the stone"
  }
  // The way in: frames one behind the other, each a little narrower, every one with a hole of the stone's own shape. Gold lines follow the hole, and its thick edge turns back into the dark.
  for (let i = 1; i <= 6; i++) {
    const k = 1 - .075 * i, hw = 3 * k, hh = 5.5 * k, wide = 1.7, deep = i * .45
    for (const side of [-1, 1]) {
      // bent as the stone's own faces are, so that no frame comes out through them
      const at = (x, y, e, back = 0) => ({p: [side * x, 7 + y, C[2] + 14 * (1 - x / 14 - Math.abs(7 + y - C[1]) / 22) - .5 - 1.5 * i - back], b: [e, e, e]}), slope = Math.hypot(1, hw / hh), out = wide * slope, far = .02 + wide * .15
      const top = [at(0, hh, 0), at(hw, 0, 0), at(hw + out, 0, far), at(0, hh + out * hh / hw, far)], low = [at(0, -hh, 0), at(hw, 0, 0), at(hw + out, 0, far), at(0, -hh - out * hh / hw, far)]
      for (const q of [top, low]) {
        tri(q[0], q[1], q[2], side, deep, [side / 14, -1 / 22, 1 / 14]); tri(q[0], q[2], q[3], side, deep, [side / 14, -1 / 22, 1 / 14])
        const a = q[0], b = q[1], back = v => ({p: [v.p[0], v.p[1], v.p[2] - .9], b: [.05, .05, .05]}), up = q === top ? -1 : 1
        tri(a, b, back(b), side, deep, [-side * hh, up * hw, .25 * hh]); tri(a, back(b), back(a), side, deep, [-side * hh, up * hw, .25 * hh])
      }
    }
  }
  yield "the frames"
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
  const lampPos = new THREE.Vector3(-3.5, duneH(-3.5, -150) + 2.1, -150)
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uLevel: {value: 0},
    uSeed: {value: (seed % 997) * .037}, uHair: {value: 0}, uSnare: {value: 0},
    uHaze: {value: .0016}, uHeart: {value: .4}, uShell: {value: 0},
    uStages: {value: new THREE.Vector4()}, uRings: {value: new THREE.Vector4()},
    uCenter: {value: new THREE.Vector3(0, 72, -252)},
    uTurn: {value: 0}, uKick: {value: 0}, uCalm: {value: 0},
    uApproach: {value: 0}, uLamp: {value: lampPos},
    uBloom: {value: 0}, uWake: {value: 0}, uFlow: {value: 0}, uSpin: {value: 0}, uWave: {value: 9}, uWaveOn: {value: 0}, uAxis: {value: new THREE.Vector3(0, 0, -1)},
    uRoom: {value: 1}, uSky: {value: 1}, uRim: {value: 0}, uOwn: {value: 1}, uGone: {value: 0}, uFar: {value: 0}, uPart: {value: 0}, uClose: {value: 0}, uGateGlow: {value: 0}, uScale: {value: S}, uCam: {value: new THREE.Vector3(0, 7, 0)},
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
    gIx.push(a, b, c2, b, d, c2) // they look up: the other way round no dune is ever drawn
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
  const tentMesh = add(tentGeo, TENT_VERT, TENT_FRAG, {side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}) // see-through only so that the evening in the gap can share the program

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
  const wayGeo = avenue(THREE, random), way = new THREE.Mesh(wayGeo, octa.shell.material); way.frustumCulled = false; way.visible = false; root.add(way); resources.push(wayGeo); yield "the avenue"
  // The evening desert in the gap: a disc in the tent shader, centred behind the gate at [0, 10, -18] in the sea's metres. Its vertices sit round
  // [0, 10, 8.6] in the old measure, where that shader draws it, and the mesh carries it the rest of the way.
  const glowGeo = new THREE.CircleGeometry(22, 24); glowGeo.translate(0, 10, 8.6)
  glowGeo.setAttribute("aShade", new THREE.Float32BufferAttribute(new Float32Array(glowGeo.attributes.position.count).fill(-1), 1))
  const glowMat = tentMesh.material.clone(); Object.assign(glowMat, {uniforms: u, depthWrite: false}) // the tents' own program
  const glow = new THREE.Mesh(glowGeo, glowMat); glow.renderOrder = 4; resources.push(glowMat)
  glow.frustumCulled = false; root.add(glow); resources.push(glowGeo)
  glow.scale.setScalar(.55); glow.position.set(0, 5.8 / S - 5.5, -18.6 / S - 8.6 * .55) // so that the horizon, the small crystal and the one who walks there stand in the last frame

  const hazes = []
  for (const [y, z, h] of [[26, -150, 90], [34, -205, 110]]) {
    const haze = add(new THREE.PlaneGeometry(560, h), HAZE_VERT, HAZE_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
    haze.position.set(0, y, z); haze.renderOrder = 6; hazes.push(haze)
  }

  const hall = add(yield* petals(THREE), PETALS_VERT, PETALS_FRAG, {side: THREE.DoubleSide}); hall.renderOrder = 2; yield "the hall"
  const heart = add(new THREE.PlaneGeometry(2, 2), HEART_VERT, HEART_FRAG, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); heart.renderOrder = 8

  yield* sharing([lamp.material, ...hazes.map(h => h.material), heart.material]) // one program for the small lights, so the place stops a phone fewer times
  const EMPTY = {}; let elapsed = 0, approach = 0, since = -1, home = 0, was = false, turn = .65 + (random() - .5) * .4, level = 0, low = 0, gather = 0, calm = 0, flow = 0, spin = 0, wave = 99, swell = 0
  const target = new THREE.Vector3(), soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
  const atM = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), retreatEye = new THREE.Vector3(0, 15, 78), baseEye = new THREE.Vector3()
  let mine = null, gone = -1, seenOwn = 0 // seconds since she left, as the music box counts it
  // As a place in the sea. Outside, only the stone stands there, light in its pointed gap; the desert, tents and far stone are not
  // drawn until she is near, and then only through the gap, for the panels hide the rest. Its own haze is almost nothing outside, for the
  // sea's lies before it. The hall is round the eye, so it is never drawn by the sea's lens. On the way out, as the music box does it,
  // gone starts in see() when own first falls after the release, the lens it is given flies back and is held before the stone a while,
  // and the stone goes to its outside form still changed by the great moment: a half-open flower of glass, every petal with the same
  // depth and gold edge, whole, solid and lit by gone = 4, the inside's sky and ground gone by then.
  const AWAY = 112, SHUT = [-17.5, -6, -29, 17.5, 40, 5], WIDE = [-21, -6, -31, 21, 40, 6]
  const gateAt = new THREE.Vector3(0,7,4), site = {gate: gateAt.toArray(), glow: .2, box: SHUT.slice(), stay: false,
    see(e, own, open, she) {
      if (!mine) return
      if (own < 1) { if (since >= 0 && gone < 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
      const k = gone < 0 ? 0 : ease((gone - .3) / 3.5)
      if (own < 1 && gone >= 0) { // the sea's lens turns sideways with her: for a while the stone stays before it, then it lets it go
        const fly = soft(0, 5.6, gone), hold = ease(gone / 3) * (1 - ease((gone - 7.2) / 3.2)), dx = -e.position.x * hold, dy = 6 * fly, dz = AWAY * fly
        e.position.x += dx; e.position.y += dy; e.position.z += dz; e.updateMatrixWorld()
        for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz }
      } else if (gone < 0) for (let i = 0; i < 6; i++) site.box[i] = SHUT[i]
      // Screen-space barycentric gradients give a line width in real drawing-buffer dots; the far grade goes slowly between 66 and 23 m from the gate (ten seconds of her way), and never applies to the return.
      u.uFar.value = gone < 0 && since < 0 ? ease((e.position.distanceTo(gateAt)-23)/43)*(1-ease(own/.5)) : 0
      u.uGone.value = k
      const room = open * (1 - ease((mine.retreat - .2) / .6)) * (1 - k) * (gone < 0 ? 1 : ease((open - .12) / .12)) // the ground is gone before even an early sky fade
      u.uOwn.value = own; u.uRoom.value = room; u.uCam.value.copy(e.position).divideScalar(S)
      u.uPart.value = mine.retreat > 0 ? 1 : gone >= 0 ? mix(ease((own - .08) / .72), .20, k) : ease((own - .08) / .72) + (own > .5 ? (mine.slide || 0) + 2.6 * (mine.part || 0) : 0) + 9 * ease((own - .42) / .5); u.uClose.value = mine.retreat // after the release the stone's halves part out of the picture as the hall opens, so no flat slabs stand in it; on the way out they stand half open
      u.uGateGlow.value = Math.max(1 - ease((own - .01) / .17), k, ease((mine.retreat - .55) / .35)); glow.visible = u.uGateGlow.value > .01 // the evening desert in the gap, seen from outside it, and the lamps in it on the way out
      stone.visible = own < .985 || mine.retreat > 0 || gone >= 0 // its halves are far out of the picture by then
      way.visible = own > .5 && mine.retreat < .85 && k < .85 && mine.bloom < .95; way.position.y = -16 * (1 - ease((own - .5) / .42)) - 14 * ease((mine.retreat - .3) / .45) // they rise from the sand while the stone parts
      // The evening is a closed picture until the stone has closed (retreat reaches 1 at 16 s). Then uncover the sea, not two half pictures.
      // If a song ends early, let the sky go before the stage starts clipping to the stone's bounds.
      const sky = site.stay && since >= 0 && (gone >= 0 || own > .5)
        ? gone < 0 ? 1 : ease(open / .12)
        : Math.max(room, .5 * open * ease((mine.retreat - .1) / .5) * (1 - k))
      const rim = site.stay && since >= 0 && gone >= 0 ? sat(Math.min(gone, since - 16) / 1.3) : 0 // softly, in 1.3 s
      u.uSky.value = sky; u.uRim.value = rim; dome.visible = sky > (gone < 0 ? .01 : 0) && rim < 1
      for (const h of hazes) h.visible = room > .01
      tentMesh.visible = lamp.visible = (open > .01 || own > .01) && mine.retreat < .85 && k < .85
      octa.group.visible = mine.bloom < .9 && (open > .01 || own > .01) && k < .98
      hall.visible = heart.visible = u.uBloom.value > .002 && own > .45 && k < .9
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
      if (gone >= 0) gone += dt
      if (since >= 0) { since += dt; if (since > 4 && !site.stay && gone >= 0) { const back = 1 - ease((after - .02) / .94); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && after < .01) { since = -1; home = 0 } } } // nothing folds back by the clock: only when she leaves, however long she stays inside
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
      const sink = Math.max(ease((retreat - .45) / .5), gone < 0 ? 0 : ease((gone - .3) / 3.5)), quiet = out ? 1 - bloomRaw : 1, size = 16 * (1 - .015 * gather) * (1 + .25 * part) * (1 - .3 * sink) * (1 + 2.5 * quiet); octa.group.scale.setScalar(size); octa.group.position.set(0, 72 - 3 * approach - 42 * sink + 30 * quiet, -252 + 39 * approach - 44 * quiet); // in the quiet picture it hangs some three times as large in the upper half, and comes back to its opening measure as the blossom opens
      octa.group.rotation.set(.24 + .08 * Math.sin(elapsed * .11), .16 * Math.sin(turn), .10 * Math.sin(turn + 1.7)); octa.group.visible = bloom < .9; u.uCenter.value.copy(octa.group.position)
      baseEye.set(3.2 * Math.sin(elapsed * .05) * (.4 + approach) * S, (7 + 4 * approach) * S, -30 * approach * S)
      tentMesh.position.y = -9 * ease((retreat - .3) / .45); lamp.position.y = lampPos.y - 9 * ease((retreat - .35) / .45)
      eye.position.lerpVectors(baseEye, retreatEye, retreat); eye.lookAt(target.set(0, mix((32 + 15 * quiet) * S, 16, retreat), mix(-240 * S, -18, retreat))); eye.updateMatrixWorld(); dome.position.copy(eye.position).divideScalar(S)
      hall.visible = heart.visible = bloom > .002; u.uBloom.value = bloom; u.uWake.value = out ? ease((since - 1) / 8.5) : 0; u.uFlow.value = flow; u.uSpin.value = spin; u.uWave.value = -3.4 + 1.15 * wave; u.uWaveOn.value = (.45 + .55 * low) * ease(wave / .6) * (1 - ease((wave - 3) / 1.2)) * bloom
      u.uAxis.value.copy(octa.group.position).multiplyScalar(S).applyMatrix4(eye.matrixWorldInverse).normalize()
      by.lerpVectors(quietBy, greatBy, bloomRaw); her.step(h, eye, dt)
      mine = {haze, retreat, bloom, part, slide: out ? 0 : ease((build - .62) / .31), at: her.at.clone(), radius: her.radius, here: her.here, pulse: her.pulse, quarter: mix(1, .25, bloomRaw),
        light: [u.uHerLight.value.x, u.uHerLight.value.y, u.uHerLight.value.z]}
      site.see(eye, 1, 1)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { octa.dispose(); for (const r of resources) r.dispose() }}
}
