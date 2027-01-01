// What the song's building is made of. Every piece is a small pattern that is bent, on the card, onto the two arches it hangs
// between. An arch is one circular arc on each side, given by its length and by the angles at which it leaves the crown and meets
// the foot. So one rule gives a pointed nave, a round shell, a broad canopy and, unrolled, a wing.
import * as THREE from "/vendor/three-160.module.js"
<<<<<<< HEAD
import {lay, send} from "./gpu-upload.js"
=======
import {createSight} from "./song-sight.js"
>>>>>>> d42c1b0c
export const N = 256, ROWS = 6
const {sin, cos, PI, abs, hypot, floor} = Math

// stone in light, stone in shade, three glasses, growth, growth's tip
const PAINT = [
  [[1., .74, .60], [.40, .16, .42], [3.2, 1.20, .26], [.10, 1.55, 1.50], [2.6, .30, .75], [1., .22, .40], [1., .78, .38]],   // rose stone, amber and sea glass
  [[.30, .62, .72], [.10, .12, .42], [2.8, .22, 1.10], [3.0, 1.45, .20], [.55, .50, 3.0], [1., .42, .10], [1., .86, .40]],    // blue slate, magenta and gold glass
  [[.96, .42, .26], [.34, .07, .22], [.20, 1.9, 1.25], [3.1, 1.7, .35], [.50, .75, 2.9], [.35, .85, .62], [.85, 1., .55]],    // terracotta, jade glass
  [[.70, .56, .98], [.20, .10, .46], [.35, 2.1, .95], [3.1, .75, .22], [2.4, .35, 1.7], [.98, .30, .70], [1., .80, .92]],     // lilac, green and fire glass
]
const v3 = c => `vec3(${c.map(x => x.toFixed(3)).join(",")})`
const paints = `const vec3 PAINT[${PAINT.length * 7}]=vec3[${PAINT.length * 7}](${PAINT.flat().map(v3).join(",")});`

// The building gives way. Round the one we follow the picture stays empty; so does the line from the lens to whatever is the subject now;
// and it keeps uGive metres from the lens. uStage = the subject and its radius, uStageOn = how much it counts, uBack = how far behind the lead stays clear.
const WAY = /* glsl */`uniform vec4 uStage; uniform vec3 uTrail; uniform float uGive,uBack,uStageOn,uSoft;
float beside(vec3 p,vec3 c,float r,float behind){ vec3 d=c-cameraPosition; float L=max(length(d),.01); d/=L; vec3 q=p-cameraPosition; float t=dot(q,d); return t<0.||t>L+behind?9.:length(q-d*t)/max(r*t/L,1e-3); }
float leadRoom(vec3 p){ return min(min(beside(p,uHeroPos,2.,uBack),beside(p,uTrail,2.,uBack)),beside(p,mix(uHeroPos,uTrail,.5),2.,uBack)); }
float room(vec3 p){ float a=smoothstep(1.35,2.1,leadRoom(p)),b=mix(1.,smoothstep(1.,1.35,beside(p,uStage.xyz,uStage.w,0.)),uStageOn); return a*b*smoothstep(uGive*.9,uGive*1.1,distance(p,cameraPosition)); }
float aside(vec3 p){ return smoothstep(1.35,2.1,leadRoom(p))*mix(1.,smoothstep(1.,1.35,beside(p,uStage.xyz,uStage.w,0.)),uStageOn); }
`
export const PLACE = /* glsl */`
uniform highp sampler2D uScore; attribute vec4 a,b; // a = arch, side, from, to along the arc.  b = what the piece needs
struct Arch{vec3 p,T,U,R; vec2 len,ang; float crown; vec4 m,g,k;};
Arch arch(int i){ Arch s; vec4 x=texelFetch(uScore,ivec2(i,0),0),y=texelFetch(uScore,ivec2(i,1),0),z=texelFetch(uScore,ivec2(i,2),0); s.m=texelFetch(uScore,ivec2(i,3),0); s.k=texelFetch(uScore,ivec2(i,4),0); s.g=texelFetch(uScore,ivec2(i,5),0);
  s.p=x.xyz; s.T=vec3(y.x,0.,y.y); vec3 R=vec3(-y.y,0.,y.x),U=vec3(0.,1.,0.); float c=cos(y.z),n=sin(y.z); s.R=R*c-U*n; s.U=U*c+R*n; s.len=z.xy; s.ang=z.zw; s.crown=y.w; return s; }
vec3 curve(Arch s,float side,float v,out vec3 t,out vec3 n){ float L=side>0.?s.len.x:s.len.y,A=s.ang.x,k=s.ang.y-A,q=A+k*v; t=s.R*side*cos(q)-s.U*sin(q); n=s.R*side*sin(q)+s.U*cos(q);
  return s.p+s.U*(s.crown-L*(cos(A)-cos(q))/k)+s.R*side*L*(sin(q)-sin(A))/k; }
int next(float i){return int(mod(i+1.,${N}.)+.5);}
float hash1(float x){return fract(sin(x*91.7+3.1)*4375.85);}
`
export const LOOK = /* glsl */`uniform sampler2D uGrain; uniform float uBeat; ${paints}
vec3 paint(float set,int i){return PAINT[int(set+.5)*7+i];}
// Something this large is seen from far, so the haze takes it slowly. At the very end it goes out into the distance.
vec3 farFog(vec3 c,vec3 p){ vec3 d=p-cameraPosition; float L=length(d); d/=max(L,1e-4); return mix(max(c,0.)*exp(-(uAbsorb*.10+uHaze*.10)*L)+seaScatter(d)*(1.-exp(-uHaze*L*mix(.13,.08,uPale))),seaScatter(d),max(smoothstep(165.,205.,L),uSoft)); }
// Near the lens every piece melts away grain by grain, so nothing is ever flown through and nothing pops.
void yield1(vec3 p){ if(leadRoom(p)<1.+.35*texture2D(uGrain,(p.xy+p.zz)*.12).r)discard; float melt=smoothstep(uGive*.95,uGive*1.3,distance(p,cameraPosition)); if(melt<.999){ float n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); n=mix(n,smoothstep(.25,.75,texture2D(uGrain,(p.xz+p.yy)*.05).r),.55); if(melt<=n+.001)discard; } }
// Grown stone: bands laid down one after another like the rings of a shell, folded, worn, and lit from within where it is thin.
// u = metres along and across the piece, so the bands and pits tell its size at any distance.
vec3 stone(vec3 p,vec3 N,vec3 V,vec2 u,float ao,float set,float seed,float glow){
  float px=max(length(dFdx(u)),length(dFdy(u))); vec4 A=texture2D(uGrain,u*vec2(.021,.027)+seed*.37); vec2 w=(A.rg-.5)*4.2; vec4 B=texture2D(uGrain,(u+w)*.11+seed*.11),C=texture2D(uGrain,(u+w*.4)*.55);
  float band=u.x*.24+w.x*.95+B.r*.8,ring=.5+.5*sin(band*6.2831853),fine=.5+.5*sin(band*44.+B.g*3.); ring=mix(ring,.5,smoothstep(.35,.9,px)); fine=mix(fine,.5,smoothstep(.06,.18,px));
  vec3 light=paint(set,0),shade=paint(set,1),warm=paint(set,5); float hall=(set-floor(set+.5))*2.5; light*=hall>0.?mix(vec3(1.),vec3(1.02,.66,.42),hall):mix(vec3(1.),vec3(.40,.46,.95),-hall); warm*=hall>0.?1.:1.+hall*.5; vec3 alb=mix(shade*1.25,light,smoothstep(.10,.72,ring*.55+A.r*.55)); alb=mix(alb,mix(light,vec3(1.,.95,.90),.35),smoothstep(.60,.86,B.r+.10*ring)*.6); alb=mix(alb,warm*.8,smoothstep(.60,.80,A.g+.10*ring-.03)*.28); alb*=.84+.16*fine+.16*(C.r-.4);
  float pit=smoothstep(.30,.20,C.g)*smoothstep(.5,.1,px); alb*=1.-.55*pit;
  vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1),H=ring*.07+fine*.012+B.r*.13+C.r*.035-pit*.05; vec3 M=normalize(abs(det)*N-sign(det)*(dFdx(H)*r1+dFdy(H)*r2)*clamp(1.2-px*1.4,.0,1.));
  vec3 L=seaLight(alb,M,V,p,.30,ao); float side=dot(M,uSun); // one lit edge and one deep shadow, or a vast thing has no size
  L*=mix(mix(vec3(.17,.13,.36),vec3(.33,.28,.52),uPale),vec3(1.22),smoothstep(-.35,.62,side)); float rim=pow(clamp(1.-abs(dot(M,V)),0.,1.),3.);
  L+=(.5+.5*cos(6.2831853*(band*.13+vec3(0.,.33,.62))))*rim*.20*(uSunColor*.35+.25)*ao; return L+(alb*.6+.2)*uSunColor*rim*smoothstep(0.,.7,side)*.45+warm*light*(1.-ao)*.25*(.3+uLife)*glow; }
`
const HASH = `float hash21(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*4375.85);}\n`

// Two pointed lights and a round one. The same drawing is cut in stone when near and painted when far.
const W = {hw: .165, spring: .46, foot: .94, tall: 2.3, eye: [.5, .20], r: .135}
const WINDOW = /* glsl */`float lancet(vec2 q,float x){ float d=abs(q.x-x),y=(${W.spring}-q.y)*${W.tall.toFixed(1)}; float s=y>0.?length(vec2(d+${W.hw},y))-${2 * W.hw}:d-${W.hw}; return max(s,(q.y-${W.foot})*${W.tall.toFixed(1)}); }
float opening(vec2 q){ return min(min(lancet(q,.27),lancet(q,.73)),length((q-vec2(${W.eye}))*vec2(1.,${W.tall.toFixed(1)}))-${W.r * 1.0}*1.35); }`

const buffer = (g, name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
function grid(nx, ny, wrap) { const P = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push(i / nx, j / ny, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = j * (nx + 1) + i; I.push(e, e + 1, e + nx + 1, e + nx + 1, e + 1, e + nx + 2) } const g = new THREE.InstancedBufferGeometry(); buffer(g, "position", P, 3); g.setIndex(I); return g }
function boxes(n) { // steps: slabs with a lip, x along, y up, z across. The fourth number is the middle of the step
  const P = [], M = [], I = []
  for (let s = 0; s < n; s++) { const face = (o, u, v) => { const e = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b); M.push((s + .5) / n, o[0] ? Math.sign(o[0]) : 0, o[1] ? Math.sign(o[1]) : 0, o[2] ? Math.sign(o[2]) : 0) } I.push(e, e + 1, e + 2, e + 2, e + 1, e + 3) }
    face([0, 1, 0], [1, 0, 0], [0, 0, 1]); face([0, -1, 0], [1, 0, 0], [0, 0, 1]); face([1, 0, 0], [0, 1, 0], [0, 0, 1]); face([-1, 0, 0], [0, 1, 0], [0, 0, 1]); face([0, 0, 1], [1, 0, 0], [0, 1, 0]); face([0, 0, -1], [1, 0, 0], [0, 1, 0]) }
  const g = new THREE.InstancedBufferGeometry(); buffer(g, "position", P, 3); buffer(g, "mid", M, 4); g.setIndex(I); return g }
function tracery(seg) { // bars along lines on the window, four sided, bent with the wall. position = place on the wall, off = sideways, up
  const P = [], O = [], I = [], bar = (pts, w) => { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)]; let dx = r[0] - q[0], dy = (r[1] - q[1]) * W.tall; const l = hypot(dx, dy) || 1; dx /= l; dy /= l
    for (const [s, h] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { P.push(p[0], p[1], 0); O.push(-dy * s * w, dx * s * w, h * w * 1.5, s * 2 + h) } if (i) { const e = P.length / 3 - 8; for (let k = 0; k < 4; k++) { const a = e + k, b = e + (k + 1) % 4; I.push(a, b, a + 4, a + 4, b, b + 4) } } } }
  for (const x of [.27, .73]) { const L = []; L.push([x - W.hw, W.foot], [x - W.hw, W.spring]); for (let i = 1; i <= seg; i++) { const a = i / seg * PI / 3; L.push([x + W.hw - 2 * W.hw * cos(a), W.spring - 2 * W.hw * sin(a) / W.tall]) } for (let i = seg - 1; i >= 0; i--) { const a = i / seg * PI / 3; L.push([x - W.hw + 2 * W.hw * cos(a), W.spring - 2 * W.hw * sin(a) / W.tall]) } L.push([x + W.hw, W.foot], [x - W.hw, W.foot]); bar(L, 1); bar([[x, W.foot], [x, W.spring - .1]], .55) }
  const C = [], D = []; for (let i = 0; i <= seg * 3; i++) { const a = i / seg / 3 * 2 * PI, r = W.r * 1.35, f = r * (.55 + .28 * abs(cos(a * 3))); C.push([W.eye[0] + r * cos(a), W.eye[1] + r * sin(a) / W.tall]); D.push([W.eye[0] + f * cos(a), W.eye[1] + f * sin(a) / W.tall]) } bar(C, 1); bar(D, .6)
  bar([[0, .985], [.5, .985], [1, .985]], 1.7); bar([[0, .02], [.5, .02], [1, .02]], 1.2)
  const g = new THREE.InstancedBufferGeometry(); buffer(g, "position", P, 3); buffer(g, "off", O, 4); g.setIndex(I); return g }
function blossom(petals, nx, ny) { const P = [], I = []; for (let k = 0; k < petals; k++) { const e = P.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push(j / ny, i / nx * 2 - 1, k); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = e + j * (nx + 1) + i; I.push(s, s + 1, s + nx + 1, s + nx + 1, s + 1, s + nx + 2) } } const g = new THREE.InstancedBufferGeometry(); buffer(g, "position", P, 3); g.setIndex(I); return g }

function grain() { // two seamless noises, made here
  const S = 128, d = new Uint8Array(S * S * 4), h = (x, y, k) => { const n = sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - floor(n) }
  const noise = (x, y, f, k) => { const X = x / S * f, Y = y / S * f, i = floor(X), j = floor(Y), u = X - i, v = Y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), m = n => (n % f + f) % f; const A = h(m(i), m(j), k), B = h(m(i + 1), m(j), k), C = h(m(i), m(j + 1), k), D = h(m(i + 1), m(j + 1), k); return (A + (B - A) * s) * (1 - t) + (C + (D - C) * s) * t }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 2; c++) { let v = 0, a = .5; for (let o = 0; o < 5; o++) { v += a * noise(x, y, 4 << o, o + c * 9); a *= .55 } d[(y * S + x) * 4 + c] = Math.min(255, v / 1.06 * 255) }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }

export function createForms({water, quality}, score) {
  const phone = quality.name === "phone", own = {uScore: {value: score}, uGrain: {value: grain()}, uBeat: {value: 0}, uStage: {value: new THREE.Vector4()}, uTrail: {value: new THREE.Vector3()}, uGive: {value: 24}, uBack: {value: 45}, uStageOn: {value: 0}, uSoft: {value: 0}}, uniforms = {...water.uniforms, ...own}, group = new THREE.Group(), sets = {}, sight = createSight(own, water)
  const add = (name, geometry, most, vertex, fragment, shadow = true) => {
    const A = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), B = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute("a", A); geometry.setAttribute("b", B); geometry.instanceCount = 0
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: water.glsl + WAY + PLACE + vertex, fragmentShader: water.glsl + WAY + HASH + LOOK + fragment}))
    mesh.frustumCulled = false; mesh.visible = false; mesh.userData.shadow = shadow; group.add(mesh); const s = sets[name] = {mesh, A, B, n: 0, most, seen: false, of: []}
    mesh.userData.sift = sees => { for (let i = 0; i < s.of.length; i += 2) if (!s.of[i + 1] || sight.casts(s.of[i], s.of[i + 1], sees)) return true; return false } }

  // THE RIB. A thread of light first; stone climbs it from the foot, with a glowing edge where it sets.
  const RIB = [/* glsl */`varying vec3 p,n; varying vec4 u,m; varying float hot,inn;
// A rib is a line: it may cross the subject that the walls give way to, or the kick that opens it is heard and not seen.
float slim(vec3 p){ return smoothstep(1.35,2.1,leadRoom(p))*mix(1.,mix(.75,1.,smoothstep(1.,1.35,beside(p,uStage.xyz,uStage.w,0.))),uStageOn)*smoothstep(uGive*.9,uGive*1.1,distance(p,cameraPosition)); }
void main(){ Arch s=arch(int(a.x)); vec3 t,o; float v=mix(a.z-.012,a.w+.035,position.x),f=position.y*6.2831853; p=curve(s,a.y,v,t,o); float set=smoothstep(0.,.35,s.k.y*1.35-(1.-v)),L=a.y>0.?s.len.x:s.len.y;
  // a bundle of shafts, thick at the foot, with a collar where each window ends
  vec3 w=(v-vec3(.36,.72,1.))*vec3(26.,26.,18.),h=exp(-w*w); /* never pow() of what can be negative: many cards answer with no number, and the whole rib is gone */ float knot=h.x+h.y+1.3*h.z,thick=(.20+.42*s.m.x+.25*b.x)*mix(.72+.45*v*v+.38*knot,.62*pow(max(1.02-v,.0),.7)+.05,s.g.w),r=mix(max(.014,distance(p,cameraPosition)*.0006),thick,set)*slim(p)*b.w*sqrt(max(1.-pow(smoothstep(.985,1.036,v),2.),0.));
  float lobes=1.+.20*cos(f*5.); vec2 c=vec2(cos(f),sin(f)*1.45)*lobes; p+=(s.T*c.x+o*c.y)*r; n=normalize(s.T*cos(f)*1.45+o*sin(f)-(s.T*-sin(f)+o*cos(f))*.9*sin(f*5.)*-.6);
  inn=smoothstep(.1,-.9,sin(f))*s.k.x*s.m.w; hot=smoothstep(.0,.25,set)*(1.-smoothstep(.55,1.,set)); u=vec4(f*r*1.2,v*L,set,s.k.z); m=vec4(s.k.w,s.g.zw,s.m.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 u,m; varying float hot,inn;
void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float set=floor(m.x+.5); vec3 g=paint(set,2),c=stone(p,N,V,u.yx*vec2(1.,1.4),.55+.45*clamp(abs(cos(u.x)),0.,1.),m.x,u.w,1.);
  float bead=pow(.5+.5*sin(u.y*.8-uTime*1.1+u.w*40.),24.); vec3 thread=mix(paint(set,1)*.30,g,bead*(.35+.4*uLife)); c=mix(thread,c,smoothstep(.15,.8,u.z))+g*hot*hot*.35;c*=1.+g*(inn*(.25+.75*uLife+.5*m.y)+m.y*.25)*smoothstep(.6,1.,u.z)*.8; gl_FragColor=vec4(farFog(c,p),1.); }`]
  const row = (j, nv) => j > nv - 4 ? [1, .990, .974, .955][nv - j] : j / (nv - 3) * .955
  const tube = (nv, nf) => { const g = grid(nf, nv), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXY(i, row(floor(i / (nf + 1)), nv), (i % (nf + 1)) / nf); return g }
  add("rib", tube(phone ? 22 : 36, phone ? 10 : 15), 160, ...RIB); add("ribFar", tube(22, 5), 512, ...RIB)

  // THE WALL between two arches: vault, stained glass, or bare web.
  add("wall", grid(4, phone ? 5 : 8), 2048, /* glsl */`varying vec3 p,n; varying vec4 u,m,k; varying vec2 q;
void main(){ Arch s=arch(int(a.x)),r=arch(next(a.x)); vec3 t,o,t2,o2; q=position.xy; float grown=clamp((min(s.g.y,r.g.y)*1.35-.12-a.z)/(a.w-a.z),0.,1.),set=smoothstep(0.,1.,grown); float v=mix(a.z,a.w,q.y*set); float web=step(2.5,b.x); v-=mix(.055,.075*step(.99,a.w),max(web,s.g.w))*sin(3.14159*q.x)*q.y*q.y*q.y; vec3 A=curve(s,a.y,v,t,o),B=curve(r,a.y,v,t2,o2);
  float half1=mix(.5-.5*set,.5,0.)*0.,e=q.x<.5?q.x*set:1.-(1.-q.x)*set; e=q.x; vec3 along=B-A; float W=length(along); p=mix(A,B,e); vec3 O=normalize(mix(o,o2,e)),Tv=normalize(mix(t,t2,e)); float rise=(b.z)*W*sin(3.14159*e); p+=O*(rise-.05); 
  float L=mix(a.y>0.?s.len.x:s.len.y,a.y>0.?r.len.x:r.len.y,e); n=normalize(O-normalize(along+1e-4)*b.z*3.14159*cos(3.14159*e)); u=vec4(e*W,v*L,W,L*(a.w-a.z)); n+=0.; m=vec4(s.k.w,mix(s.g.z,r.g.z,e),mix(s.m.y,r.m.y,e),mix(s.m.z,r.m.z,e)); k=vec4(b.x,b.y,set,v);
  vec3 mid=.5*(curve(s,a.y,(a.z+a.w)*.5,t,o)+curve(r,a.y,(a.z+a.w)*.5,t2,o2)); float w=smoothstep(0.,.6,aside(p)*b.w); w*=mix(smoothstep(.1,.4,aside(mid)),1.,web); p=mix(A,p,w); k.z*=step(.01,w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, WINDOW + /* glsl */`varying vec3 p,n; varying vec4 u,m,k; varying vec2 q;
void main(){ if(k.z<.01)discard; yield1(p); float seed=floor(k.y*64.+.5); vec3 V=normalize(cameraPosition-p),N=normalize(n); float inside=smoothstep(.05,-.05,dot(N,V)); if(dot(N,V)<0.)N=-N; float set=floor(m.x+.5),kind=floor(k.x+.5); float px=length(fwidth(q));
  float edge=min(min(q.x,1.-q.x)*u.z,.8),ao=.45+.55*smoothstep(0.,.8,edge); vec3 c=stone(p,N,V,u.xy,ao,m.x,k.y,1.); c*=mix(1.18,.62,smoothstep(.0,1.05,k.w)); float open=0.; vec2 cell; float lead=0.,dome=0.,through=1.;
  if(kind<.5){ // the vault: coffers, each with a small eye of light where the high notes were
    vec2 g=vec2(q.x*3.,q.y*1.6+k.y*3.); g.y+=.5*mod(floor(g.x),2.); vec2 f=fract(g)-.5; float w=fwidth(g.x)+fwidth(g.y)*.4,on=step(hash21(floor(g)+seed),.25+m.z*1.1),d=abs(f.x)-.30*(1.-4.6*f.y*f.y); c*=mix(.62,1.,smoothstep(0.,.10,d+.02))*(1.+.18*smoothstep(.10,.0,abs(d-.06))); open=smoothstep(w*.5,-w*.5,d)*on; cell=floor(g)+7.; lead=smoothstep(.04+w,.02,abs(f.x))*.7*clamp(1.3-w*2.,0.,1.); dome=.4; }
  else if(kind<1.5){ float d=opening(q); open=smoothstep(px*.6,-px*.6,d); vec2 g=vec2(q.x*7.,q.y*13.); g=vec2(g.x+g.y,g.x-g.y)*.7; vec2 bend=.25*sin(g.yx*1.3+k.y*6.); g+=bend; cell=floor(g); vec2 f=abs(fract(g)-.5); float w=fwidth(g.x)+fwidth(g.y); lead=smoothstep(.43-w*.4,.47+w*.2,max(f.x,f.y))*clamp(1.4-w,0.,1.); c*=mix(.5,1.,smoothstep(0.,.10,d)); dome=1.-clamp(-d*4.,0.,1.); }
  else if(kind>2.5){ // a feather: a quill, long panes that lie to one side, and a light that runs out to the tip with each beat
    vec2 g=vec2(q.x*2.+k.w*3.+k.y*5.,k.w*17.+abs(q.x-.5)*1.6); g+=.22*sin(g.yx*1.7+k.y*9.); cell=floor(g); vec2 f=abs(fract(g)-.5); float w=fwidth(g.x)+fwidth(g.y); lead=smoothstep(.40-w*.4,.47+w*.2,max(f.x,f.y))*clamp(1.4-w,0.,1.); open=smoothstep(.02,.06,q.x)*smoothstep(.98,.94,q.x)*.94; dome=.0; through=1.25+1.5*pow(.5+.5*sin(k.w*7.-uTime*2.2+seed*.02),6.)*(.35+uLife); }
  else { vec2 g=vec2(q.x*3.,q.y*6.),f=fract(g)-.5; float w=fwidth(g.x)+fwidth(g.y),d=abs(f.x)+abs(f.y); open=smoothstep(.34+w,.34-w,d)*.85; cell=floor(g); }
  c*=1.+paint(set,2)*inside*(.2+.65*uLife+.4*m.y)*(.4+.6*smoothstep(.2,1.,k.w));
  // glass: each pane is a moment's colour, warm where the voice was, bright where the high notes were
  float h=hash21(cell+seed*3.),blur=clamp(px*22.-.8,0.,1.); vec3 A=paint(set,2),B=paint(set,3),C=paint(set,4); float mood=clamp(m.w*1.3+.25*sin(k.w*9.+k.y*5.),0.,1.); vec3 one=mix(mix(B,C,step(.55,h)),A,step(h,mood*.75+.08)),mean=mix(mix(B,C,.45),A,mood*.75+.08); vec3 g=mix(one*(.55+.9*fract(h*7.3)),mean,blur);
  float through1=pow(max(dot(-V,uSun),0.),2.); vec3 lit=g*through*(.34+.95*uLife+.80*m.y+.35*m.z+through1*.5)*(1.-.88*lead)*mix(1.,.55,dome*step(.5,kind)); vec4 G=texture2D(uGrain,u.xy*vec2(.05,.13)+cell*.31),H=texture2D(uGrain,u.xy*.45+G.rg*.5); lit*=mix(1.,(.35+1.25*G.r)*(.72+.56*H.g),clamp(1.6-px*30.,0.,1.)); lit=mix(lit,lit.brg*1.1,smoothstep(.5,.75,G.g)*.35); lit+=pow(1.-abs(dot(N,V)),4.)*.12*uSunColor; // old glass: streaked, uneven, with seeds in it
  c=mix(c,lit,open); c=mix(c,mean*(.35+.6*uLife),smoothstep(.93,1.,q.y)*(1.-smoothstep(.9,1.,k.z))); gl_FragColor=vec4(farFog(c,p),1.); }`)

  // THE LACE: the window's own stone bars, only near.
  const BAR = [/* glsl */`attribute vec4 off; varying vec3 p,n; varying vec4 u;
void main(){ Arch s=arch(int(a.x)),r=arch(next(a.x)); vec3 t,o,t2,o2; float e=position.x,v=mix(a.z,a.w,position.y)-.055*sin(3.14159*e)*position.y*position.y*position.y,set=smoothstep(.35,1.,min(s.g.y,r.g.y)*1.5-.45-(1.-v)*.3); vec3 A=curve(s,a.y,v,t,o),B=curve(r,a.y,v,t2,o2),along=normalize(B-A+1e-4),O=normalize(mix(o,o2,e)),Tv=normalize(mix(t,t2,e)); float W=distance(A,B); p=mix(A,B,e)+O*(b.z*W*sin(3.14159*e)-.05);
  vec3 side=along*off.x+Tv*off.y; float w=b.x*set*room(p)*b.w; p+=side*w+O*off.z*w; n=normalize(side+O*off.z*.7+1e-5); u=vec4(e*W,v*8.,s.k.w,b.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 u; void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; gl_FragColor=vec4(farFog(stone(p,N,V,u.xy,.95,u.z,u.w,0.)*1.15,p),1.); }`]
  add("lace", tracery(phone ? 3 : 5), 512, ...BAR)

  // SPIRES up and ROOTS down: tiers that taper, with rows of tiny lit windows. b = length, width, lean toward the wall's own outward, fade
  const spike = (nh, na) => { const g = grid(na, nh), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXY(i, floor(i / (na + 1)) / nh, (i % (na + 1)) / na); return g }
  const SPIRE = [/* glsl */`varying vec3 p,n; varying vec4 u,m;
void main(){ Arch s=arch(int(a.x)); vec3 t,o; vec3 at=curve(s,a.y,a.z,t,o); float down=a.w,set=smoothstep(.45,1.,s.g.y),y=position.x,f=position.y*6.2831853,g=smoothstep(0.,1.,clamp(set*1.6-y*.6,0.,1.)); vec3 up=normalize(mix(s.U*sign(down+.001),mix(o,t,step(down,0.)),b.z)),X=normalize(cross(up,s.T+up.yzx*.01)),Z=cross(X,up);
  float tier=y*5.2+.15,step1=fract(tier),r=b.y*(pow(1.-y,1.28)*(1.08-.34*step1)+.20*exp(-step1*7.)*(1.-y*.8)*step(.02,1.-y)+.13*exp(-(y-.965)*(y-.965)*1444.)); if(down<0.)r=b.y*(pow(1.-y,1.25)*(1.+.22*sin(y*17.+a.x))+.0); float star=1.+(down<0.?.10:.10+.16*exp(-step1*8.))*cos(f*6.); r*=star*g; float H=b.x*g*b.w*room(at); 
  p=at+up*(y*H-.6*b.y)+(X*cos(f)+Z*sin(f))*r*room(at); p-=s.T*b.z*b.x*g*.55*y*y; p+=X*down*.02*b.x*sin(y*3.+a.x)*y*(down<0.?3.:0.); n=normalize(X*cos(f)+Z*sin(f)+up*b.y/b.x*1.2); u=vec4(f/6.2831853,y*b.x,b.xy); m=vec4(s.k.w,s.g.z,down,a.x+a.y*3.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 u,m;
void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float set=floor(m.x+.5),y=u.y/u.z; vec3 c=stone(p,N,V,vec2(u.x*u.w*6.3,u.y),.62+.38*cos(u.x*37.7)*.6+.3*fract(y*5.2+.15)-.2,m.x,m.w*.1,1.);
  vec2 g=vec2(u.x*12.,u.y/1.05),id=floor(g)+floor(m.w+.5)*3.,f=fract(g)-.5; float w=fwidth(g.x)+fwidth(g.y),on=step(hash21(id),.62),d=max(abs(f.x)-.13,abs(f.y)-.27); if(f.y>.1)d=max(d,length(vec2(abs(f.x)+.13,(f.y-.1)*1.1))-.26); float open=smoothstep(w*.4,-w*.4,d)*clamp(1.6-w*.8,.0,1.)*step(0.,m.z)*step(y,.80)*step(1.1,u.w)*step(.16,fract(y*5.2+.15));
  c=mix(c,mix(paint(set,2),paint(set,3),step(.8,hash21(id*1.7+5.)))*(.10+on*(.35+.5*uLife+.7*m.y)),open); c+=paint(set,2)*smoothstep(.93,1.,y)*(.5+1.5*m.y); gl_FragColor=vec4(farFog(c,p),1.); }`]
  add("spire", spike(phone ? 14 : 23, phone ? 12 : 20), 200, ...SPIRE); add("spireFar", spike(9, 8), 1024, ...SPIRE)

  // THE STAIR that runs through all of it. Every beat is a few steps. b = width, seed, -, fade
  add("stair", boxes(5), 300, /* glsl */`attribute vec4 mid; varying vec3 p,n; varying vec4 u,m;
void main(){ Arch s=arch(int(a.x)),r=arch(next(a.x)); vec3 t,o; vec3 A=.5*(curve(s,1.,1.,t,o)+curve(s,-1.,1.,t,o)),B=.5*(curve(r,1.,1.,t,o)+curve(r,-1.,1.,t,o)); float e=mid.x,g=smoothstep(e*.5,e*.5+.4,s.g.y+s.g.x*.35); vec3 along=B-A,T=normalize(along+1e-4),R=normalize(mix(s.R,r.R,e)),U=normalize(cross(R,T)); if(dot(U,s.U)<0.)U=-U; U=normalize(mix(U,s.U,.7));
  vec3 c=mix(A,B,e); c+=U*(-.6+.12*sin(uTime*.5+a.x*1.3+e*4.))*g; float W=length(along)*.092*g,H=.16*g*room(c)*b.w; vec3 x=T-U*dot(T,U); x=normalize(x); p=c+x*position.x*W+U*position.y*H+R*position.z*b.x*g*.5*smoothstep(0.,.5,room(c))*b.w*(1.-.10*abs(position.x)); n=mid.y*x+mid.z*U+mid.w*R; u=vec4(position,e); m=vec4(s.k.w,s.g.z,b.xy); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 u,m;
void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float set=floor(m.x+.5); vec3 c=stone(p,N,V,vec2(u.z*m.z*.5,u.x*.5+u.y*.3+u.w*7.+m.w*9.),1.,m.x,m.w,0.); vec2 e=vec2(abs(u.z)*m.z*.5-m.z*.41,u.x*.22); float w=length(fwidth(e)),rim=smoothstep(.075+w,.075-w,length(e))*step(.5,u.y)*clamp(1.6-w*9.,0.,1.); c=mix(c,paint(set,2)*(.5+.5*uLife+.8*m.y),rim); gl_FragColor=vec4(farFog(c,p),1.); }`)

  // LAMPS on long threads, hung by the high notes. a = arch, across, height below the crown, -.  b = size, seed, along, fade
  const drop = grid(7, 7); add("lamp", drop, 1024, /* glsl */`varying vec3 p,n; varying vec4 m;
void main(){ Arch s=arch(int(a.x)); vec3 t,o; vec3 at=curve(s,1.,0.,t,o); float g=smoothstep(.3,.9,s.g.y); vec3 c=at+s.R*a.y-s.U*(a.z*g+.2)+s.T*b.z; c+=(s.R*sin(uTime*.4+b.y*9.)+s.T*cos(uTime*.33+b.y*5.))*.12*a.z*.2; float y=position.y,f=position.x*6.2831853,far=distance(c,cameraPosition),size=max(b.x,far*.0016)*g*room(c)*b.w*(1.+.35*s.g.z);
  float r=sin(y*3.14159)*mix(1.,.55,y)*.5; p=c+(s.R*cos(f)+s.T*sin(f))*r*size+vec3(0.,(y-.5)*1.7*size,0.); n=normalize(s.R*cos(f)+s.T*sin(f)+vec3(0.,(y-.5)*2.,0.)); m=vec4(s.k.w,s.g.z,b.y,y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 m; void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); float set=floor(m.x+.5),f=abs(dot(N,V)); vec3 g=mix(paint(set,2),paint(set,3),step(.7,fract(m.z*7.))); float cap=smoothstep(.80,.90,m.w)+smoothstep(.12,.05,m.w); vec3 c=g*(.45+.8*uLife+1.*m.y)*(.12+1.5*f*f*f)+vec3(1.,.85,.6)*pow(f,7.)*(.8+m.y); c=mix(c,seaLight(paint(set,1),N,V,p,0.,1.),min(cap,1.)); gl_FragColor=vec4(farFog(c,p),1.); }`, false)

  // GROWTH where a voice sang: flowers that sit on the ribs. b = size, seed, inside or outside, fade
  const FLOWER = [/* glsl */`varying vec3 p,n; varying vec4 m,u;
vec3 petal(vec2 s,float k,float open,float seed,float size){ float ring=k<7.?0.:1.,A=k*2.39996+seed*6.,w=.46*sin(3.14159*min(1.,s.x*.84+.08))*(1.-.25*s.x),c=open*(.35+1.05*s.x)*(1.-.45*ring); float R=size*(1.-.32*ring)*(.85+.3*hash1(k+seed)); float x=R*s.x*sin(c)+.06*size,y=R*s.x*cos(c)+.18*size*s.y*s.y*w-.03*size*sin(s.x*9.+seed*8.)*abs(s.y); vec2 d=vec2(cos(A),sin(A)),q=vec2(-d.y,d.x); vec2 g=d*x+q*s.y*w*R; return vec3(g.x,y,g.y); }
void main(){ Arch s=arch(int(a.x)); vec3 t,o; vec3 at=curve(s,a.y,a.z,t,o); o*=b.z; float g=smoothstep(.55+.3*b.y,1.,s.g.y),thick=(.20+.42*s.m.x)*1.2; vec3 up=normalize(o+s.T*(b.y-.5)*1.6+s.U*.25),X=normalize(cross(up,t+up.yzx*.1)),Z=cross(X,up); at+=o*thick*.8+s.T*(b.y-.5)*thick; float open=mix(.35,1.25,clamp(uLife*.8+.35*s.g.z+.25*uPres,0.,1.))+.08*sin(uTime*.5+b.y*20.),size=b.x*g*room(at)*b.w; vec2 q=position.xy; float k=position.z;
  vec3 P=petal(q,k,open,b.y,size),A=petal(q+vec2(.03,0.),k,open,b.y,size),B=petal(q+vec2(0.,.05),k,open,b.y,size); vec3 h=cross(A-P,B-P); h=length(h)>1e-12?normalize(h):vec3(0.,1.,0.); p=at+X*P.x+up*P.y+Z*P.z; n=X*h.x+up*h.y+Z*h.z; m=vec4(s.k.w,s.g.z,b.y,0.); u=vec4(q,k,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`varying vec3 p,n; varying vec4 m,u;
void main(){ yield1(p); vec3 V=normalize(cameraPosition-p),N=normalize(n); if(dot(N,V)<0.)N=-N; float set=floor(m.x+.5),x=clamp(u.x,0.,1.); vec3 A=paint(set,5),B=paint(set,6); if(fract(m.z*5.)>.72){A=paint(set,4)*.34;B=mix(B,vec3(1.),.4);} vec3 alb=mix(A*A,mix(A,B,x*x),.35+.65*x)*(.86+.14*cos(u.y*(15.-7.*x))); vec3 c=seaLight(alb,N,V,p,.75,.55+.45*x)+B*A*pow(1.-x,2.)*(.3+1.1*uLife+m.y)+alb*.10; gl_FragColor=vec4(farFog(c,p),1.); }`]
  add("bloom", blossom(12, phone ? 2 : 4, phone ? 3 : 5), 400, ...FLOWER); add("bloomFar", blossom(9, 2, 2), 1024, ...FLOWER)

<<<<<<< HEAD
  return {group, own, sets,
    begin() { for (const k in sets) sets[k].n = 0 },
    put(name, a0, a1, a2, a3, b0, b1, b2, b3) { const s = sets[name], e = s.n * 4; if (s.n >= s.most) return; s.n++; lay(s.A, e, a0, a1, a2, a3); lay(s.B, e, b0, b1, b2, b3) },
    end() { for (const k in sets) { const s = sets[k]; s.mesh.visible = s.n > 0; s.mesh.geometry.instanceCount = s.n; if (s.n) { send(s.A, s.n); send(s.B, s.n) } } },
=======
  return {group, own, sets, sight,
    begin() { for (const k in sets) { const s = sets[k]; s.n = s.of.length = 0; s.seen = false } },
    see(name, a, x) { const s = sets[name]; s.of.push(a, x); s.seen = s.seen || !x || sight.shows(a, x) }, // x = null: surely
    put(name, a0, a1, a2, a3, b0, b1, b2, b3) { const s = sets[name], e = s.n * 4; if (s.n >= s.most) return; s.n++; const A = s.A.array, B = s.B.array; A[e] = a0; A[e + 1] = a1; A[e + 2] = a2; A[e + 3] = a3; B[e] = b0; B[e + 1] = b1; B[e + 2] = b2; B[e + 3] = b3 },
    end() { for (const k in sets) { const s = sets[k]; s.mesh.visible = s.n > 0 && (s.seen || !s.mesh.layers.mask) /* while its shader waits it stands by, so that its turn comes */; s.mesh.userData.casting = s.n > 0 && !s.mesh.visible; s.mesh.geometry.instanceCount = s.n; if (!s.n) continue; for (const x of [s.A, s.B]) { x.clearUpdateRanges(); x.addUpdateRange(0, s.n * 4); x.needsUpdate = true } } },
>>>>>>> d42c1b0c
    dispose() { for (const k in sets) { sets[k].mesh.geometry.dispose(); sets[k].mesh.material.dispose() } own.uGrain.value.dispose() }}
}
