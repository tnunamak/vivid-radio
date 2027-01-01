// Octa: a perfect thing that opens like a thought. Far over a pale desert at blue
// hour hangs one dark flawless body of eight faces, polished midnight glass mirroring
// the afterglow, with low dunes and a few tiny tents below it, one warm lamp lit.
// In the verse it turns a few degrees and hairlines show the faces are folded parts.
// On the release every face blooms outward, flap hinged on flap, into a vast geometric
// flower of deep blue over violet around one hot rose heart, and its broken light
// crosses the dunes. It keeps turning through itself, then closes smaller and changed.
// Nothing pops in: the body is first seen small and far in the haze, and we travel to it.
// Four rigid, nested, counterturning rings; the original outer eight faces hinge outward.

export const about = {name: "octa", says: "a dark eight-faced body over a desert at blue hour, unfolding into a geometric flower around a rose heart"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp01 = sat
const ease = x => { const k = clamp01(x); return k * k * (3 - 2 * k) }
const mix = (a, b, k) => a + (b - a) * k

// The analytic sky, shared by the dome and by every mirror face that reflects it.
const SKY = /* glsl */`
uniform float uT;
uniform float uOpen;
uniform float uGather;
uniform float uSeed;
uniform float uLevel;
vec3 sky(vec3 d){
  d = normalize(d);
  float h = d.y;
  vec3 col = mix(vec3(.105, .085, .115), vec3(.018, .038, .095), smoothstep(0., .18, h));
  col = mix(col, vec3(.004, .010, .034), smoothstep(.14, .65, h));
  vec2 az = d.xz / max(length(d.xz), 1e-5);
  float toward = pow(max(dot(az, normalize(vec2(-.18, -1.))), 0.), 3.);
  float band = exp(-abs(h - .015) * 9.);
  col += (vec3(.30, .11, .09) + vec3(.30, .15, .06)) * band
    * (.25 + .75 * toward) * (1. - .35 * uGather) * (.85 + .30 * uLevel);
  col += vec3(.45, .16, .28) * exp(-abs(h - .09) * 7.) * toward * .16;
  if(h < 0.){
    vec3 desert = mix(vec3(.13, .10, .10), vec3(.035, .035, .06), smoothstep(0., .25, -h));
    desert += vec3(.30, .12, .08) * band * toward;
    col = mix(col, desert, 1. - smoothstep(-.02, .01, h));
  }
  col = mix(col, vec3(.11, .095, .13), exp(-abs(h) * 14.) * .35);
  col += vec3(.22, .05, .10) * uOpen
    * pow(max(dot(d, normalize(vec3(0., .25, -1.))), 0.), 18.);
  return col;
}
`

const PETAL_VERT = `
attribute vec4 aMeta;attribute vec3 aN;attribute vec3 aBary;attribute float aHalf;attribute float aTip;
uniform vec4 uStages,uRings;
varying vec3 vWorld,vN,vBary,vLocal;varying vec4 vMeta;varying float vHalf;
float pick(vec4 a,float i){return i<.5?a.x:i<1.5?a.y:i<2.5?a.z:a.w;}
void main(){
 float ring=aMeta.x,side=aMeta.z,k=pick(uStages,ring),turn=pick(uRings,ring);
 float pitch=ring<.5?(side>0.?1.93:1.97):ring<1.5?1.39:ring<2.5?1.68:1.55;
 float theta=side*(-pitch)*k;vec3 p=position,n=aN;
 float root=ring<.5?.7071:ring<1.5?.57:ring<2.5?.42:.30;
 float tip=ring<.5?1.:ring<1.5?.79:ring<2.5?.55:.32;
 // Outer triangular end is a second real hinge, folded back so the opened leaf has a broad shoulder.
 if(aTip>.5){vec3 h=vec3(0.,-root*.64,tip*.64*side);float fold=-side*.65*k;float cc=cos(fold),ss=sin(fold);p-=h;p.yz=mat2(cc,ss,-ss,cc)*p.yz;n.yz=mat2(cc,ss,-ss,cc)*n.yz;p+=h;}
 // A real crease: the two rigid halves turn round their common hinge from base midpoint to tip.
 vec3 axis=normalize(vec3(0.,-root,tip*side));float f=aHalf*k*(ring<.5?.075:.10+.028*ring);
 float fc=cos(f),fs=sin(f);p=p*fc+cross(axis,p)*fs+axis*dot(axis,p)*(1.-fc);n=n*fc+cross(axis,n)*fs+axis*dot(axis,n)*(1.-fc);
 float c=cos(theta),s=sin(theta);p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;
 p.y+=root;
 // Each ring claims a different depth and slope, so it shades and reveals its neighbours.
 p.z+=k*(ring<.5?-.045*side:ring<1.5?.085:ring<2.5?.25:.43);
 float phi=aMeta.y+turn*k+(ring<.5&&side<0. ? .785398*k : 0.);
 c=cos(phi);s=sin(phi);
 p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;
 vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;vN=normalize(mat3(modelMatrix)*n);vMeta=aMeta;vBary=aBary;vHalf=aHalf;vLocal=p;gl_Position=projectionMatrix*viewMatrix*w;
}`
const PETAL_FRAG = SKY+`
uniform float uHair,uHaze,uHeart;uniform vec3 uCenter;
varying vec3 vWorld,vN,vBary,vLocal;varying vec4 vMeta;varying float vHalf;
void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vWorld),R=reflect(-V,N);
 float nv=clamp(dot(N,V),0.,1.),f=pow(abs(1.-nv),2.7);vec3 reflected=sky(R);
 vec3 col=vec3(.003,.006,.014)+reflected*vec3(.28,.43,.81)*(.46+1.04*f+.58*uOpen);
 float radial=length(vLocal.xy);float broad=smoothstep(.55,1.8,radial);
 col+=mix(vec3(.006,.014,.035),vec3(.030,.068,.142),broad)*(.22+.31*f)*uOpen*(1.-step(.5,vMeta.x));
 float glint=pow(max(dot(R,normalize(vec3(-.18,.12,-1.))),0.),48.);
 col+=vec3(.38,.49,.68)*glint*.24;
 vec3 H=uCenter-vWorld;float d=length(H),nl=dot(N,H/max(d,.001));
 // A thin glass face catches broad directional light, with modest transmission on inward rings.
 float ring=vMeta.x;float inner=pow(clamp((nl+.22)/1.22,0.,1.),.80);float transmission=max(0.,-nl)*(.028+.054*ring);
 float a=atan(H.y,H.x+.0001),shade=.58+.42*smoothstep(-.65,.75,cos(a*8.+ring*.83+uT*.06));
 vec3 warm=mix(vec3(.62,.16,.18),vec3(1.0,.48,.23),clamp(ring/3.,0.,1.));
 col+=warm*(inner+transmission)*shade*uOpen*uHeart*(.42+.23*ring)/(1.+d*d*.00059);
 col+=vec3(.12,.020,.052)*inner*uOpen*.26;
 float e=vHalf<0.?min(vBary.y,vBary.z):min(vBary.x,vBary.z),edge=1.-smoothstep(0.,.0015+1.2*fwidth(e),e);
 // Just two quiet cold hinge edges and a tiny warm seam, never a glowing outline.
 float selected=1.-step(vBary.z,min(vBary.x,vBary.y));
 // The physical thickness catches light; no artificial line on the subdivided broad faces.
 if(vMeta.w>1.5){col+=vec3(.013,.025,.047)+vec3(.16,.075,.045)*inner*uOpen;col+=vec3(.09,.035,.018)*uHair*(1.-uOpen)*(1.-step(.5,ring));}
 col=mix(col,vec3(.075,.075,.105),(1.-exp(-length(cameraPosition-vWorld)*uHaze))*.33);
 gl_FragColor=vec4(col,1.);
}`
const CORE_V=`varying vec3 vP,vN;void main(){vP=position;vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const CORE_F=`uniform float uT,uOpen,uHeart;varying vec3 vP,vN;void main(){vec3 n=normalize(vN),p=normalize(vP);float strand=.79+.21*sin(p.x*6.+p.y*4.+1.2*sin(p.z*5.-uT*.14));float f=pow(clamp(1.-abs(n.z),0.,1.),2.);vec3 c=mix(vec3(2.6,.54,.28),vec3(5.30,2.34,.96),strand*.52+.12*f);gl_FragColor=vec4(c*(.12+.88*uHeart),1.);}`
const CORE_HALO_V=`varying vec2 vP;void main(){vP=position.xy;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz)*.88;gl_Position=projectionMatrix*p;}`
const CORE_HALO_F=`varying vec2 vP;uniform float uOpen,uHeart;void main(){float r=dot(vP,vP);float g=exp(-r*24.)*(1.-smoothstep(.12,.25,r));gl_FragColor=vec4(vec3(.65,.20,.075)*g*uOpen*uHeart*.30,1.);}`
function* createOcta({THREE,u}){
 const group=new THREE.Group(),P=[],N=[],B=[],M=[],HALF=[],TIP=[];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
 const tri=(a,b,c,meta,half,tip)=>{const n=norm(cross(sub(b,a),sub(c,a)));[a,b,c].forEach((v,i)=>{P.push(...v);N.push(...n);B.push(i===0?1:0,i===1?1:0,i===2?1:0);M.push(...meta);HALF.push(half);TIP.push(tip)})};
 for(let ring=0;ring<4;ring++)for(let i=0;i<8;i++){if(i%4===0)yield "petals";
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
 yield "petals";const hg=new THREE.SphereGeometry(.24,32,20),hm=new THREE.ShaderMaterial({uniforms:u,vertexShader:CORE_V,fragmentShader:CORE_F,toneMapped:false});
 const heart=new THREE.Mesh(hg,hm);group.add(heart);
 const cg=new THREE.PlaneGeometry(1,1),cm=new THREE.ShaderMaterial({uniforms:u,vertexShader:CORE_HALO_V,fragmentShader:CORE_HALO_F,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const halo=new THREE.Mesh(cg,cm);halo.frustumCulled=false;halo.renderOrder=3;group.add(halo);
 return {group,heart,dispose(){geo.dispose();mat.dispose();hg.dispose();hm.dispose();cg.dispose();cm.dispose()}};
}

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const DOME_FRAG = /* glsl */`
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
  gl_FragColor = vec4(col, 1.);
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
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`

const GROUND_FRAG = /* glsl */`
uniform float uOpen;
uniform float uGather;
uniform float uLevel;
uniform float uTurn;
uniform float uKick;
uniform float uCalm;
uniform vec3 uLamp,uCenter;
uniform float uHeart;uniform vec4 uStages;
varying vec3 vWorld;
varying vec3 vNormal;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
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
  float dist = length(cameraPosition - vWorld);
  col = mix(col, vec3(.105, .090, .125), 1. - exp(-dist * .0022));
  gl_FragColor = vec4(col, 1.);
}`

const TENT_VERT = /* glsl */`
attribute float aShade;
varying vec3 vWorld;
varying float vShade;
void main(){
  vShade = aShade;
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const TENT_FRAG = /* glsl */`
uniform vec3 uLamp;
uniform float uCalm;
varying vec3 vWorld;
varying float vShade;
void main(){
  vec3 col = vec3(.030, .036, .058) * vShade;
  float ld = length(vWorld - uLamp);
  col += vec3(.80, .38, .14) * exp(-ld * ld / 55.) * (.30 + .25 * uCalm);
  gl_FragColor = vec4(col, 1.);
}`

const LAMP_VERT = /* glsl */`
varying vec2 vP;
void main(){
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  mv.xy += position.xy * 7.;
  gl_Position = projectionMatrix * mv;
}`

const LAMP_FRAG = /* glsl */`
uniform float uCalm;
uniform float uKick;
varying vec2 vP;
void main(){
  float r = length(vP) * 2.;
  float glow = exp(-r * r * 4.5);
  float core = exp(-r * r * 60.);
  vec3 col = vec3(.95, .48, .18) * glow * (.55 + .35 * uCalm + .25 * uKick)
    + vec3(2.6, 1.5, .65) * core;
  gl_FragColor = vec4(col, 1.);
}`

const HAZE_VERT = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const HAZE_FRAG = /* glsl */`
uniform float uApproach;
uniform float uOpen;
varying vec2 vUv;
void main(){
  float a = pow(abs(1. - vUv.y), 2.) * (.17 - .09 * uApproach) * (1. - .45 * uOpen);
  gl_FragColor = vec4(vec3(.115, .098, .132), a);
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

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 3200)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const lampPos = new THREE.Vector3(-24.6, 1.7, -164)
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uGather: {value: 0}, uLevel: {value: 0},
    uSeed: {value: (seed % 997) * .037}, uHair: {value: 0}, uSnare: {value: 0},
    uHaze: {value: .0016}, uHeart: {value: .4}, uShell: {value: 0},
    uStages: {value: new THREE.Vector4()}, uRings: {value: new THREE.Vector4()},
    uCenter: {value: new THREE.Vector3(0, 72, -252)},
    uTurn: {value: 0}, uKick: {value: 0}, uCalm: {value: 0},
    uApproach: {value: 0}, uLamp: {value: lampPos},
  }
  const resources = []
  const add = (geo, vs, fs, opts = {}) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs,
      fragmentShader: fs, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    scene.add(mesh); resources.push(geo, mat)
    return mesh
  }

  const dome = add(new THREE.SphereGeometry(1500, 40, 24), DOME_VERT, SKY + DOME_FRAG,
    {side: THREE.BackSide, depthWrite: false})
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
  add(groundGeo, GROUND_VERT, GROUND_FRAG)

  const tents = [tentGeometry(THREE, -27, -168, 2.8, .5),
    tentGeometry(THREE, 31, -196, 2.3, -.4), tentGeometry(THREE, -38, -215, 1.9, .9)]
  const tPos = [], tShade = []
  for (const t of tents) { tPos.push(...t.pos); tShade.push(...t.shade) }
  const tentGeo = new THREE.BufferGeometry()
  tentGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tPos), 3))
  tentGeo.setAttribute("aShade", new THREE.BufferAttribute(new Float32Array(tShade), 1))
  add(tentGeo, TENT_VERT, TENT_FRAG, {side: THREE.DoubleSide})

  const lamp = add(new THREE.PlaneGeometry(1, 1), LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  lamp.position.copy(lampPos); lamp.renderOrder = 5

  yield "ground"
  const octa = yield* createOcta({THREE, u, sky: SKY, detail, random})
  octa.group.rotation.order = "YXZ"
  scene.add(octa.group)

  for (const [y, z, h] of [[26, -150, 90], [34, -205, 110]]) {
    const haze = add(new THREE.PlaneGeometry(560, h), HAZE_VERT, HAZE_FRAG,
      {transparent: true, depthWrite: false})
    haze.position.set(0, y, z); haze.renderOrder = 6
  }

  const EMPTY={};let elapsed = 0, approach = 0, open = 0, peak = 0, releaseAge=-1, close=0, wasRelease = false
  let turn = .65 + (random() - .5) * .4, phase = 0, level = 0, gather = 0, calm = 0
  const target = new THREE.Vector3()
  octa.group.scale.setScalar(16);octa.group.position.set(0,72,-252);octa.group.rotation.set(.22,.10,0);eye.position.set(0,7,0);eye.lookAt(0,32,-240);dome.position.copy(eye.position);

  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const build = sat(m.build), after = sat(m.after), rel = sat(m.release)
      level += (sat(m.level) - level) * (1 - Math.exp(-dt * 2.2))
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.8))
      calm += (Math.max(sat(m.hush), sat(m.intimacy) * .7) - calm) * (1 - Math.exp(-dt * 1.2))
      const approachGoal = clamp01(build * .8 + gather * .35 + after * .9)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * .25))
      const relOn = rel > .15 || after > .7
      if(relOn&&!wasRelease){releaseAge=0;close=0}wasRelease=relOn;
      if(releaseAge>=0)releaseAge+=dt;
      // Keep the bloom through the ten-second reveal; begin closing when fullness actually falls.
      if(releaseAge>9.8&&after<.68)close=clamp01(close+dt*(.23+.11*(1.-after)));
      const age=Math.max(0,releaseAge),g0=ease(age/1.8)*(1.-ease((close-.44)/.56)),g1=ease((age-1.15)/1.85)*(1.-ease((close-.28)/.72)),g2=ease((age-2.25)/1.75)*(1.-ease((close-.12)/.88)),g3=ease((age-3.35)/1.65)*(1.-ease(close));
      open=(g0+g1+g2+g3)*.25;peak=Math.max(peak,open);
      const morph=peak*(1.-open);phase+=dt*(.25+.75*open);turn+=dt*(.013+.023*open+.012*build);
      const kick=sat(m.hitKick),snare=sat(m.hitSnare),swell=sat(m.hitSwell);
      u.uStages.value.set(g0,g1,g2,g3);u.uRings.value.set(.09*Math.sin(phase*.31),-.20-phase*.070,.18+phase*.088,-.13-phase*.103);
      u.uOpen.value = open; u.uGather.value = gather; u.uLevel.value = level
      u.uT.value = elapsed; u.uTurn.value = turn; u.uKick.value = kick
      u.uSnare.value = snare; u.uCalm.value = calm; u.uApproach.value = approach
      u.uHair.value = clamp01(build*.75+gather*.42+close*.30)*(1-open)
      u.uHeart.value = .21 + .72*ease((Math.max(0,releaseAge)-.5)/3.5)*(1.-.92*close)+.10*level
      u.uHaze.value = mix(.0016, .00065, approach)
      const s=(16+4.2*open)*(1-.12*morph)*(1-.015*gather*(1-open));
      octa.group.scale.setScalar(s);octa.group.position.set(0,72-3*approach+5*open,-252+39*approach);
      octa.group.rotation.y=.16*Math.sin(turn)+.25*open*Math.sin(phase*.20);octa.group.rotation.x=.24+.08*Math.sin(elapsed*.11)+.24*open;
      octa.group.rotation.z=.10*Math.sin(turn+1.7)+.06*open*Math.sin(phase*.17);octa.heart.scale.setScalar(.82+.16*open)
      u.uCenter.value.copy(octa.group.position)
      eye.position.set(3.2 * Math.sin(elapsed * .05) * (.4 + approach),
        7 + 4 * approach, -30 * approach)
      eye.lookAt(target.set(0, 32 + 12 * open, -240))
      dome.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { octa.dispose(); for (const r of resources) r.dispose() }}
}
