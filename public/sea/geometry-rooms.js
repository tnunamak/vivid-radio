// Eight rooms that are one room: a true four-dimensional cube, built as worn, living stone.
//
// The building lives on the skin of a ball in four dimensions, where a cube's eight cells are eight equal rooms. solid(q) is
// metres-like distance to its walls there. A turn through the fourth dimension is one 4x4 matrix, and the picture is the
// projection of the solid itself: columns, vaults and windows, not lines. So a room can swallow the others and pass
// through its own window, and every thickness stays true.
//
// The turn always carries the eye's far point from the middle of one room to the next through the middle of a window, so no
// column ever comes near that point and nothing grows without end.
import {FIRM, outline} from "./outline.js"
const {sin, cos, abs, max, min, sqrt, hypot, atan2, acos, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const EYE = 1.12, BULGE = .72, SIZE = 18, RIB = .040
const R3 = 1 / sqrt(3), R2 = 1 / sqrt(2), R6 = 1 / sqrt(6)
const WINDOWS = [f => .885 - .055 * cos(4 * f), f => .86 - .075 * cos(4 * f) - .035 * abs(sin(8 * f)), f => .87 - .06 * cos(4 * f) + .03 * abs(cos(12 * f))]

// Distance on the ball to the building. Sorting the sizes of the coordinates folds all 32 columns and 24 walls on to one.
const S4 = new Float64Array(4)
function solid(x, y, z, w, kind) {
  let a = abs(x), b = abs(y), c = abs(z), d = abs(w), t
  if (a < b) { t = a; a = b; b = t } if (c < d) { t = c; c = d; d = t } if (a < c) { t = a; a = c; c = t } if (b < d) { t = b; b = d; d = t } if (b < c) { t = b; b = c; c = t }
  const e = atan2(d, (a + b + c) * R3) / (PI / 6), p1 = (a - b) * R2, p2 = (a + b - 2 * c) * R6, psi = atan2(p1, p2)
  const ring = Math.exp(-(((e - .70) / .035) ** 2)) + .6 * Math.exp(-(((e - .63) / .02) ** 2)) + .7 * Math.exp(-((e / .05) ** 2))
  let f = hypot(p1, p2) - RIB * (.80 + .42 * e * e * e + .26 * ring + .20 * cos(psi * 6) * (1 - .8 * ring) + .10 * cos(psi * 18))
  const v = acos(min(1, (a + b + c + d) * .5)); f = smin(f, v - RIB * 1.6, .02)
  const m = (a + b) * .5, r = hypot(c, d) / m, W = WINDOWS[kind](atan2(d, c)), edge = (W - r) * m
  f = smin(f, smax(p1 - .0075, edge, .008), .026)
  return smin(f, hypot(p1, edge + .010) - .0125, .006)
}
// The projection, and the way back from a point in space to the ball.
const swell = (x, y, z, w) => { const X = x * x, Y = y * y, Z = z * z, W = w * w; return 1 - BULGE + BULGE * .5 / sqrt(sqrt(sqrt(X ** 4 + Y ** 4 + Z ** 4 + W ** 4))) }

const PLACE = /* glsl */`uniform mat4 uTurn4,uBase; 
vec3 fold4(vec4 q){vec4 s=q*q; s*=s; s*=s; vec4 y=uTurn4*(q*(${(1 - BULGE).toFixed(3)}+${(BULGE * .5).toFixed(3)}/pow(dot(s,vec4(1.)),.125))); return (uBase*vec4(y.xyz/(${EYE}-y.w),1.)).xyz;}
vec4 cross4(vec4 a,vec4 b,vec4 c){vec3 k=cross(b.xyz,c.xyz); return vec4(a.w*k+b.w*cross(c.xyz,a.xyz)+c.w*cross(a.xyz,b.xyz),-dot(a.xyz,k));}
`
const LIGHT = /* glsl */`
// What stands behind the lead, seen from here, steps into deep shade, or an orange bell is lost in an orange house. Close by it stands out by its size, and the house keeps its gold.
vec3 yields(vec3 c,vec3 q){ vec3 h=uHeroPos-cameraPosition,d=q-cameraPosition; float D=max(length(h),.1),z=dot(d,h)/D,off=length(d-h*(z/D))*D/max(z,.1),R=.7+.11*D,k=exp(-off*off/(R*R))*smoothstep(-.6,1.6,z-D)*mix(.30,.90,smoothstep(9.,20.,D));
  return mix(c,(dot(c,vec3(.3,.5,.2))*.42+.012)*vec3(.50,.42,1.55),k); }
uniform vec3 uRoom[8],uLamp[8]; uniform float uGlow[8]; uniform float uWake,uPulse;
// Distance takes red first. Something this large keeps part of its colour, or every far wall would be blue.
vec3 carry(vec3 c,vec3 p){float l=min(distance(p,cameraPosition),75.); return c*exp((uAbsorb-uAbsorb.z*.6)*l*.86);}`

// Rooms, by which way their middle lies: +x -x +y -y +z -z +w -w. Stone, then the light that lives inside.
const ROOMS = [[[1., .42, .16], [2.8, .85, .16]], [[.62, .22, .80], [1.5, .34, 2.6]], [[1., .66, .20], [2.9, 1.5, .24]], [[.95, .20, .40], [2.7, .30, .85]],
  [[.34, .58, .44], [.55, 1.35, .62]], [[1., .46, .40], [2.8, .8, .55]], [[1., .72, .46], [2.7, 1.5, .55]], [[.34, .30, .90], [.6, .45, 2.8]]]

export function createRooms({THREE, water, quality, random}) {
  const detail = quality.detail, ROUND = 8 * Math.round(18 * (detail < 1 ? .6 : 1)), DEEP = Math.round(28 * (detail < 1 ? .6 : 1))
  // One wall of one room, for each kind of window: the room is +w, the wall is toward +x, and (y,z) run across it.
  const sheets = WINDOWS.map((open, kind) => {
    const P = [], g = new Float64Array(4), q = new Float64Array(4), base = new Float64Array(4)
    const grad = () => { let l = 0; for (let i = 0; i < 4; i++) { const k = q[i], e = 4e-4; q[i] = k + e; let n = 1 / hypot(...q); const u = solid(q[0] * n, q[1] * n, q[2] * n, q[3] * n, kind); q[i] = k - e; n = 1 / hypot(...q); g[i] = (u - solid(q[0] * n, q[1] * n, q[2] * n, q[3] * n, kind)) / (2 * e); q[i] = k; l += g[i] * g[i] } l = sqrt(l) || 1; for (let i = 0; i < 4; i++) g[i] /= l; return l }
    for (let i = 0; i <= DEEP; i++) for (let j = 0; j < ROUND; j++) {
      const t = i / DEEP, a = j / ROUND * TAU, cy = cos(a), cz = sin(a), far = 1 / max(abs(cy), abs(cz)), W = open(atan2(min(abs(cy), abs(cz)), max(abs(cy), abs(cz))))
      const h = .024 * ss(0, .2, t) * (1 - .5 * ss(.22, .4, t)) + .075 * ss(.5, 1, t), r = mix(W - .01, far, t < .22 ? .1 * t : ss(0, 1, (t - .2) / .8) * .5 + .5 * (t - .2) / .8), k = mix(1, 1 - h, ss(.75, 1, t))
      q[0] = 1 - h; q[1] = r * cy * k; q[2] = r * cz * k; q[3] = 1 + h
      let n = 1 / hypot(...q); for (let i2 = 0; i2 < 4; i2++) q[i2] *= n
      for (let s = 0; s < 9; s++) { const l = grad(), f = solid(q[0], q[1], q[2], q[3], kind); for (let c = 0; c < 4; c++) q[c] -= g[c] * max(-.02, min(.02, f / max(l, .5))) * .8; n = 1 / hypot(...q); for (let c = 0; c < 4; c++) q[c] *= n }
      grad(); let ao = 0; for (const [d, w] of [[.012, .3], [.035, .35], [.09, .35]]) { for (let c = 0; c < 4; c++) base[c] = q[c] + g[c] * d; n = 1 / hypot(...base); ao += w * min(1, max(0, solid(base[0] * n, base[1] * n, base[2] * n, base[3] * n, kind) / d * 1.15)) }
      P.push(q[0], q[1], q[2], q[3], g[0], g[1], g[2], g[3], ao, t, a) }
    return P })
  const pos = [], nor = [], info = [], index = [], uv = []
  // A quiet, seamless roughness: swell of the stone, then chips.
  const ph = Array.from({length: 12}, () => random() * TAU)
  const wear = (x, y, z, w) => { const a = sin(x * 17 + 2 * sin(y * 11 + ph[0]) + ph[1]) * sin(z * 19 + 1.7 * sin(w * 13 + ph[2]) + ph[3]), b = sin(y * 41 + 2 * sin(w * 27 + ph[4])) * sin(x * 37 + z * 23 + ph[5]) * sin(w * 43 + 1.4 * sin(z * 31 + ph[6])), c = sin(x * 83 + ph[7] + 2 * a) * sin(y * 79 + ph[8] + 2 * b) * sin((z + w) * 71 + ph[9]); return a * .0016 + b * .0012 - .0040 * max(0, b * c * 2 - .22) }
  let face = 0
  for (let A = 0; A < 4; A++) for (let B = 0; B < 4; B++) { if (A === B) continue // A: the room's axis, B: the wall's
    const [C, D] = [0, 1, 2, 3].filter(i => i !== A && i !== B)
    for (const sa of [1, -1]) for (const sb of [1, -1]) {
      const kind = (min(A, B) * 5 + max(A, B) * 3 + (A < B ? sa * 2 + sb : sb * 2 + sa) + 9) % 3, P = sheets[kind], start = pos.length / 4, room = A * 2 + (sa < 0 ? 1 : 0)
      const perm = [B, C, D, A]; let odd = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (perm[i] > perm[j]) odd ^= 1; const flip = (odd ? -1 : 1) * sa * sb < 0
      const Q = [0, 0, 0, 0], N = [0, 0, 0, 0]
      for (let v = 0; v < P.length; v += 11) {
        Q[B] = P[v] * sb; Q[C] = P[v + 1]; Q[D] = P[v + 2]; Q[A] = P[v + 3] * sa; N[B] = P[v + 4] * sb; N[C] = P[v + 5]; N[D] = P[v + 6]; N[A] = P[v + 7] * sa
        const d = wear(...Q), e = .004; let l = 0; const G = Q.map((x, i) => { const T = Q.slice(); T[i] += e; return (wear(...T) - d) / e })
        const gn = G[0] * N[0] + G[1] * N[1] + G[2] * N[2] + G[3] * N[3], gq = G[0] * Q[0] + G[1] * Q[1] + G[2] * Q[2] + G[3] * Q[3]
        const M = N.map((n, i) => n - (G[i] - gn * n - gq * Q[i])); for (const m of M) l += m * m; l = 1 / sqrt(l)
        const X = Q.map((x, i) => x + N[i] * d), k = 1 / hypot(...X); pos.push(X[0] * k, X[1] * k, X[2] * k, X[3] * k); nor.push(M[0] * l, M[1] * l, M[2] * l, M[3] * l)
        const toward = max(0, (M[A] * sa * l) * .75 + .25), deep = ss(-.004, .004, d)
        info.push(P[v + 8] * (.55 + .45 * deep), toward, room, d * 160); uv.push(P[v + 10] / TAU, P[v + 9]) }
      for (let i = 0; i < DEEP; i++) for (let j = 0; j < ROUND; j++) { const a = start + i * ROUND + j, b = start + i * ROUND + (j + 1) % ROUND, c = a + ROUND, d = b + ROUND; flip ? index.push(a, b, c, b, d, c) : index.push(a, c, b, b, c, d) }
      face++ } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute("position", new THREE.Float32BufferAttribute(pos, 4)); shape.setAttribute("n4", new THREE.Float32BufferAttribute(nor, 4)); shape.setAttribute("info", new THREE.Float32BufferAttribute(info, 4)); shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index)

  const thin = [] // the same walls with every other line left out, for far away
  for (let f = 0; f < face; f++) { const start = f * ROUND * (DEEP + 1), way = index[f * ROUND * DEEP * 6 + 1] === start + 1; for (let i = 0; i < DEEP; i += 2) for (let j = 0; j < ROUND; j += 2) { const a = start + i * ROUND + j, b = start + i * ROUND + (j + 2) % ROUND, n = Math.min(2, DEEP - i) * ROUND, c = a + n, d = b + n; way ? thin.push(a, b, c, b, d, c) : thin.push(a, c, b, b, c, d) } }
  const turn = new THREE.Matrix4(), base = new THREE.Matrix4()
  const own = {uTurn4: {value: turn}, uBase: {value: base}, uRoom: {value: ROOMS.map(r => new THREE.Vector3(...r[0]))}, uLamp: {value: ROOMS.map(r => new THREE.Vector3(...r[1]))}, uGlow: {value: new Array(8).fill(1)}, uWake: {value: .5}, uPulse: {value: 0}, uGrain: {value: grain(THREE, random)}}
  const uniforms = {...water.uniforms, ...own}
  const stone = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + PLACE + /* glsl */`attribute vec4 q4,n4,info; varying vec3 p,n; varying vec4 I; varying vec2 st; varying vec3 at3; flat varying int room;
void main(){
  vec4 q=q4; p=fold4(q);
  vec4 m=abs(q)+abs(n4),a=m.x<=min(m.y,min(m.z,m.w))?vec4(1.,0.,0.,0.):m.y<=min(m.z,m.w)?vec4(0.,1.,0.,0.):m.z<=m.w?vec4(0.,0.,1.,0.):vec4(0.,0.,0.,1.);
  a=normalize(a-q*dot(a,q)-n4*dot(a,n4)); vec4 b=cross4(q,n4,a); const float e=.004;
  n=cross(fold4(q+a*e)-p,fold4(q+b*e)-p); if(dot(n,fold4(q+n4*e)-p)<0.)n=-n; n=normalize(n);
  I=info; st=uv; room=int(info.z+.5); at3=room<2?q.yzw:room<4?q.xzw:room<6?q.xyw:q.xyz; at3/=room<2?abs(q.x):room<4?abs(q.y):room<6?abs(q.z):abs(q.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
    fragmentShader: water.glsl + LIGHT + /* glsl */`uniform sampler2D uGrain; uniform mat4 uBase; varying vec3 p,n; varying vec4 I; varying vec2 st; varying vec3 at3; flat varying int room;
// Vast things need one lit edge and one deep shadow: the whole form shades itself, not only each surface.
vec3 vast(vec3 L,vec3 alb,vec3 N,vec3 V,vec3 q){ float side=dot(N,uSun),over=smoothstep(-.85,.55,dot(q,uSun)+.25*side),lit=smoothstep(-.35,.75,side); vec3 dark=mix(vec3(.20,.13,.36),vec3(.42,.40,.62),uPale);
  L*=mix(mix(dark,vec3(1.),.14),vec3(1.),over*mix(.35,1.,lit)); return L+(alb*.5+.25)*uSunColor*pow(clamp(1.-abs(dot(N,V)),0.,1.),2.5)*smoothstep(.05,.7,side)*over*.55; }
vec4 skin(vec3 x,vec3 w){return texture2D(uGrain,x.yz)*w.x+texture2D(uGrain,x.zx)*w.y+texture2D(uGrain,x.xy)*w.z;}
vec4 skin(vec3 x,vec3 w,float k,inout vec3 rise){ vec4 a=texture2D(uGrain,x.yz),b=texture2D(uGrain,x.zx),c=texture2D(uGrain,x.xy);
  rise+=k*${(SLOPE * 2).toFixed(1)}*(vec3(0.,a.gb-.5)*w.x+vec3(b.b-.5,0.,b.g-.5)*w.y+vec3(c.gb-.5,0.)*w.z); return a*w.x+b*w.y+c*w.z; }
// The cuts in the stone. None is drawn thinner than the picture can hold, or it comes out as a string of beads.
float carved(float t,float f,vec2 foot,out float carve,out float leaf){
  float w=1.6*foot.x,cut=abs(fract(t*9.)-.5),block=abs(fract(f*56.)-.5),joint=1.-.5/(1.+foot.y*foot.y*9.)*(1.-smoothstep(.0,max(.05,2.5*foot.y),.5-block)),roll=smoothstep(.0,max(.22,22.*foot.x),.5-cut);
  leaf=smoothstep(.0235+max(.0115,w),.0235-max(.0115,w),abs(t-abs(sin(f*6.2831853*28.))*.05-.36))+smoothstep(.014+max(.006,w),.014-max(.006,w),length(vec2((fract(f*56.+.5)-.5)*.11,t-.385)));
  carve=mix(roll,1.,smoothstep(.285-max(.015,w),.285+max(.015,w),t)*smoothstep(.60+max(.02,w),.60-max(.02,w),t))*mix(joint,1.,smoothstep(.315-max(.015,w),.315+max(.015,w),t)); return (carve-1.)*.22+min(leaf,1.)*.22; }
void main(){
  vec3 V=normalize(cameraPosition-p),N=normalize(n),rise=vec3(0.);
  vec3 dx=dFdx(p),dy=dFdy(p),G=cross(dx,dy); G*=dot(G,V)<0.?-1.:1.; if(dot(N,G)<0.)N=-N; // solid all through, so what is seen always faces us
  vec3 w=abs(normalize(cross(dFdx(at3),dFdy(at3))+1e-9)); w=pow(w,vec3(4.)); w/=w.x+w.y+w.z;
  vec4 A=skin(at3*1.9,w,1.9*.65,rise),B=skin(at3*6.7+.3,w,6.7*.35,rise); float h=A.r*.65+B.r*.35;
  // carving: rolls that follow the arch, the joints of its stones, and a running leaf cut into the flat of the wall
  float t=st.y,f=st.x,ft=fwidth(t),leaf=0.,carve=1.,sharp=clamp(1.5-ft*22.,0.,1.); vec2 foot=vec2(ft,min(fwidth(f),fwidth(fract(f+.5)))*56.);
  float cuts=carved(t,f,foot,carve,leaf)*sharp; h=mix(.5,h,.62)+cuts; rise*=.62;
  // relief from the height itself, by how it changes across the picture: asked of the formula one pixel on, never of the neighbours
  float c1,l1,cx=carved(t+dFdx(t),f+dFdx(f),foot,c1,l1)*sharp-cuts,cy=carved(t+dFdy(t),f+dFdy(f),foot,c1,l1)*sharp-cuts;
  vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*((dot(rise,dFdx(at3))+cx)*r1+(dot(rise,dFdy(at3))+cy)*r2); N=normalize(abs(det)*N-g*.30*clamp(1.6-length(fwidth(at3))*60.,0.,1.));
  float crack=smoothstep(.34,.16,h)*.2+(1.-carve)*.20*sharp,ao=clamp(I.x,0.,1.)*(1.-.55*crack);
  vec3 stone1=uRoom[room],lamp=uLamp[room];
  float lichen=smoothstep(.30,.95,A.a*.8+B.a*.35+.2*I.x-.12*I.w);
  vec3 alb=mix(vec3(1.,.78,.60),vec3(1.,.54,.50),smoothstep(.35,.7,A.a)); alb=mix(alb,stone1*1.15,.30+.38*lichen)*mix(.66,1.08,clamp(h,0.,1.)); alb*=mix(.5,1.,ao);
  vec3 L=seaLight(alb,N,V,p,.0,ao);
  L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.55); // the stone keeps its own colour in blue light
  L=vast(L,alb,N,V,(p-uBase[3].xyz)/25.);
  // it is lived in: leaf shaped windows by the hundred in the columns, some asleep
  { vec2 u=(w.x>.5?at3.yz:w.y>.5?at3.zx:at3.xy)*vec2(26.,17.); u+=.35*sin(u.yx*1.3+float(room)); float px=fwidth(u.x)+fwidth(u.y); vec2 id=floor(u); u=fract(u)-.5; vec3 e=fract(sin(vec3(dot(id,vec2(41.3,289.1)),dot(id,vec2(113.5,71.9)),dot(id,vec2(17.7,157.3)))+float(room)*2.1)*4375.85);
    float big=mix(.5,1.15,e.y); u=(u-.25*(e.yz-.5))*vec2(.36,.52)/big; float body=smoothstep(.012+px*.35,-.008,length(vec2(abs(u.x)+.11,u.y))-.165)*smoothstep(.60,.68,t)*smoothstep(1.6,.5,px); L*=1.-.35*body;
    L+=body*step(.62,e.x)*mix(vec3(3.2,1.25,.32),vec3(2.6,.55,.75),step(.9,e.x))*(.14+1.0*uWake*(.5+.5*e.z)+.35*uPulse); }
  float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.); L+=mix(vec3(.9,.25,.5),vec3(.3,.5,1.),A.a)*rim*.16*ao*dot(L,vec3(.4));
  L+=min(leaf,1.)*sharp*lamp*(.05+.30*uWake+.4*uPulse)*uGlow[room];
  L+=(alb+.06)*lamp*uGlow[room]*(.12+.24*uWake+.30*uPulse)*(.03+I.y*I.y*I.y)*ao; // the lamp lights the depth of its room and leaves the walls their shade
  gl_FragColor=vec4(yields(seaFog(carry(L,p),mix(cameraPosition,p,.22)),p),1.);
}`})
  shape.setAttribute("q4", shape.attributes.position); shape.deleteAttribute("position"); shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3)); shape.setDrawRange(0, index.length)
  shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
  // ---- a flower lives in every window. Its petals shut the room at night, and fold back when it wakes or when the lead comes near
  const PETALS = detail < 1 ? 26 : 38, petalShape = new THREE.InstancedBufferGeometry(), pp = [], pi = [], LONG = detail < 1 ? 6 : 8, WIDE = detail < 1 ? 2 : 4
  for (let i = 0; i <= LONG; i++) for (let j = 0; j <= WIDE; j++) pp.push(i / LONG, j / WIDE * 2 - 1, 0)
  for (let i = 0; i < LONG; i++) for (let j = 0; j < WIDE; j++) { const a = i * (WIDE + 1) + j, b = a + WIDE + 1; pi.push(a, b, a + 1, a + 1, b, b + 1) }
  petalShape.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3)); petalShape.setIndex(pi)
  const root = [], inward = [], across = [], mark = []; let window = 0
  for (let A = 0; A < 4; A++) for (let B = A + 1; B < 4; B++) for (const sa of [1, -1]) for (const sb of [1, -1]) {
    const [C, D] = [0, 1, 2, 3].filter(i => i !== A && i !== B), kind = (A * 5 + B * 3 + sa * 2 + sb + 9) % 3, side = random() < .5 ? -1 : 1, off = random(), hue = [0, 1, 0, 2, 0, 3][(A + B * 2 + (sa > 0 ? 1 : 0) + (sb > 0 ? 2 : 0)) % 6]
    for (let i = 0; i < PETALS; i++) { const f = (i + off) / PETALS * TAU, W = WINDOWS[kind](f) + .012, q = [0, 0, 0, 0], n = [0, 0, 0, 0], e = [0, 0, 0, 0]
      q[A] = sa; q[B] = sb; q[C] = W * cos(f); q[D] = W * sin(f); const l = hypot(...q); for (let k = 0; k < 4; k++) q[k] /= l
      n[A] = sa * side * R2; n[B] = -sb * side * R2; e[A] = sa * R2; e[B] = sb * R2; const d = e[A] * q[A] + e[B] * q[B]; let m = 0; for (let k = 0; k < 4; k++) { e[k] -= d * q[k]; m += e[k] * e[k] } for (let k = 0; k < 4; k++) e[k] /= sqrt(m)
      root.push(...q); inward.push(...e); across.push(...n); mark.push(random(), i / PETALS, hue, window) }
    window++ }
  for (const [name, list] of Object.entries({root, inward, across, mark})) petalShape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4))
  petalShape.instanceCount = root.length / 4
  const petal = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: FIRM + water.glsl + LIGHT + PLACE + /* glsl */`attribute vec4 root,inward,across,mark; varying vec3 p,n; varying vec4 I; varying vec2 st;
vec4 leaf(vec2 u,vec4 side,float open){
  float L=.30*(.42+.62*mark.x*mark.x),s=u.x,a0=open*1.15-.12,k=mix(-.35,1.25+.5*mark.x,open)+1e-3;
  float X=L*(sin(a0+k*s)-sin(a0))/k,Z=L*(cos(a0)-cos(a0+k*s))/k,wide=.066*(.75+.5*mark.x)*pow(max(sin(3.14159*(.16+.80*pow(s,1.15))),0.),.75)*(1.+.035*sin(s*17.+mark.x*30.));
  Z+=(wide*u.y*u.y*.42+.012*sin(s*13.+u.y*4.+mark.x*40.+uTime*.35)*s*abs(u.y)+.006*mark.y)*1.;
  return normalize(root+inward*X+side*(u.y*wide)+across*Z);
}
void main(){
  vec4 side=cross4(root,inward,across); vec3 at=fold4(root); float near=max(smoothstep(15.,5.,distance(at,uHeroPos)),smoothstep(17.,7.,distance(at,cameraPosition)));
  float w=smoothstep(mark.x*.35,.45+mark.x*.4,uWake),open=clamp(max(w*.86,near)+.05*sin(uTime*.4+mark.w*2.+mark.y*6.)+.07*uPulse*w,0.,1.05);
  vec2 u=position.xy; vec4 q=leaf(u,side,open); p=fold4(q); float e=.02;
  n=cross(fold4(leaf(u+vec2(e,0.),side,open))-p,fold4(leaf(u+vec2(0.,e),side,open))-p); n/=max(length(n),1e-9);
  I=vec4(open,mark.xz,w); st=u; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`, fragmentShader: water.glsl + LIGHT + /* glsl */`varying vec3 p,n; varying vec4 I; varying vec2 st; uniform sampler2D uGrain; uniform mat4 uBase;
float fanOf(float s,float v){return abs(v)*(3.2+1.4*s)-s*5.5;} float forkOf(float s,float v){return abs(v)*13.-s*19.+sin(s*23.+v*14.)*.3;}
float veined(float s,float v,float fw,float w2){ float vd=abs(fract(fanOf(s,v)+.12*sin(s*31.+v*9.))-.5);
  return smoothstep(.10+fw,.02,vd)*min(1.,.35/fw)*(.35+.65*abs(v))+.45*smoothstep(.16+w2,.02,abs(fract(forkOf(s,v))-.5))*min(1.,.3/w2); }
float puffed(float s,float v,float fw,float w2){return (1.-veined(s,v,fw,w2)*.8)*.12+.15*sin(s*8.+v*v*3.+I.y*6.);}
void main(){
  vec3 V=normalize(cameraPosition-p),N=normalize(n); N*=dot(N,V)<0.?-1.:1.; float s=clamp(st.x,0.,1.),v=st.y;
  vec3 a=I.z<.5?vec3(.92,.05,.24):I.z<1.5?vec3(1.,.24,.08):I.z<2.5?vec3(.50,.08,.72):vec3(1.,.50,.08),b=I.z<.5?vec3(1.,.50,.42):I.z<1.5?vec3(1.,.66,.30):I.z<2.5?vec3(1.,.36,.62):vec3(1.,.80,.42);
  // veins leave the midrib and fork toward the edge
  float fw=fwidth(fanOf(s,v))+1e-4,w2=fwidth(forkOf(s,v))+1e-4,vein=veined(s,v,fw,w2),mid=exp(-v*v*60.)*(1.-s),spot=smoothstep(.60,.72,texture2D(uGrain,vec2(v*.7+I.y*5.,s*1.7)).a);
  a*=mix(vec3(1.),vec3(.8,.55,1.25),I.y); vec3 alb=mix(a,b,smoothstep(.35,1.1,s+.12*v*v)); alb*=1.-.15*vein*smoothstep(1.,.3,s)-.18*mid; alb*=.80+.42*texture2D(uGrain,vec2(v*.5,s*1.2)+I.y).r; alb=mix(alb,a*a*.7,spot*smoothstep(.6,.1,s)*.7);
  vec2 steep=(texture2D(uGrain,vec2(v*.35+I.y,s*.9)).gb-.5)*${(SLOPE * 2).toFixed(1)}*.35*vec2(.35,.9); float puff=puffed(s,v,fw,w2),px=puffed(s+dFdx(s),v+dFdx(v),fw,w2)-puff+dot(steep,vec2(dFdx(v),dFdx(s))),py=puffed(s+dFdy(s),v+dFdy(v),fw,w2)-puff+dot(steep,vec2(dFdy(v),dFdy(s))); vec3 dx=dFdx(p),dy=dFdy(p),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1);
  N=normalize(abs(det)*N-sign(det)*(px*r1+py*r2)*.20);
  float rim=smoothstep(.90,.99,max(abs(v),s)),thick=exp(-v*v*7.)*(1.-s*.7); alb=mix(alb,b,rim*.6);
  vec3 L=seaLight(alb,N,V,p,mix(1.,.35,thick),mix(.30,1.,smoothstep(0.,.5,s))*mix(1.,.72,thick)); L*=1.-.10*vein; L=mix(L,alb*dot(L/max(alb,.05),vec3(.4,.4,.2)),.45); L+=b*pow(1.-abs(dot(N,V)),3.)*(.08+.25*uWake); L*=mix(.34,1.,smoothstep(0.,.75,s))*mix(.72,1.08,I.y)*mix(.30,1.05,smoothstep(-.85,.55,dot((p-uBase[3].xyz)/25.,uSun)+.25*dot(N,uSun))); L+=alb*alb*(.08+.42*uWake+.35*uPulse)*(.08+.55*pow(s,3.))*(.4+.6*I.w)*2.;
  gl_FragColor=vec4(yields(seaFog(carry(L,p),mix(cameraPosition,p,.22)),p),1.);
}`})
  const object = new THREE.Group(), body = new THREE.Mesh(shape, stone); body.frustumCulled = false; object.add(outline(body))
  const flowers = new THREE.Mesh(petalShape, petal); flowers.frustumCulled = false; object.add(outline(flowers))
  const farShape = shape.clone(); for (const k in shape.attributes) farShape.setAttribute(k, shape.attributes[k]); farShape.setIndex(thin); farShape.setDrawRange(0, thin.length); farShape.boundingSphere = shape.boundingSphere
  const farBody = new THREE.Mesh(farShape, stone); farBody.frustumCulled = false; farBody.visible = false; object.add(outline(farBody))

  const centre = new THREE.Vector3(), spin = new THREE.Quaternion(), one = new THREE.Vector3(SIZE, SIZE, SIZE), rest = new THREE.Matrix4(), step4 = new THREE.Matrix4(), inverse = new THREE.Matrix4(), v = new THREE.Vector4(), p3 = new THREE.Vector3()
  // One quarter turn after another, each in a plane that holds the fourth direction. Then the pose is the same building again.
  let part = 0, axis = 0, along = 1
  const plane = (m, i, a) => { m.identity(); const e = m.elements, c = cos(a), s = sin(a); e[i * 5] = c; e[15] = c; e[12 + i] = s; e[i * 4 + 3] = -s; return m }
  return {
    object, own, size: SIZE * 1.42,
    place(x, y, z, q) { centre.set(x, y, z); spin.copy(q); base.compose(centre, spin, one); inverse.copy(base).invert() },
    turnBy(d) { part += d; while (part >= 1) { part -= 1; plane(step4, axis, along * PI / 2); rest.premultiply(step4); axis = (axis + 1) % 3 }
      const s = part * part * (3 - 2 * part); plane(step4, axis, along * mix(part, s, .7) * PI / 2); turn.multiplyMatrices(step4, rest)
      for (let i = 0; i < 8; i++) { const w = turn.elements[(i >> 1) * 4 + 3] * (i & 1 ? -1 : 1); own.uGlow.value[i] = .22 + .78 * ss(.92, -.1, w) } },
    far(yes, seen = true) { body.visible = seen && !yes; farBody.visible = seen && yes; body.userData.casting = false; farBody.userData.casting = !seen },
    // metres from a point in space to the nearest wall
    clear(x, y, z) {
      p3.set(x, y, z).applyMatrix4(inverse); const l = p3.lengthSq(); if (l > 9) return (sqrt(l) - 1.44) * SIZE
      let best = 99; const e = turn.elements, end = 2 * EYE / (l + 1) // on the line from the eye through this point, 0 and end are both outside the form
      const beyond = s => { const X = p3.x * s, Y = p3.y * s, Z = p3.z * s, W = EYE - s, r = hypot(X, Y, Z, W), n = 1 / r
        S4[0] = (e[0] * X + e[1] * Y + e[2] * Z + e[3] * W) * n; S4[1] = (e[4] * X + e[5] * Y + e[6] * Z + e[7] * W) * n; S4[2] = (e[8] * X + e[9] * Y + e[10] * Z + e[11] * W) * n; S4[3] = (e[12] * X + e[13] * Y + e[14] * Z + e[15] * W) * n
        return r - swell(S4[0], S4[1], S4[2], S4[3]) }
      let mid = 0, low = 9; for (let i = 1; i < 8; i++) { const g = beyond(end * i / 8); if (g < low) { low = g; mid = end * i / 8 } }
      for (let w = end / 16; low > 0 && w > end / 200; w *= .5) for (const m of [mid - w, mid + w]) { const g = beyond(m); if (g < low) { low = g; mid = m } }
      const miss = max(0, low)
      for (let side = 0; side < 2; side++) { // it goes in and comes out: two layers of the form lie over every point
        let a = mid, b = side * end; if (!miss) for (let i = 0; i < 9; i++) { const m = (a + b) * .5; if (beyond(m) < 0) a = m; else b = m }
        beyond(a); best = min(best, (solid(S4[0], S4[1], S4[2], S4[3], 0) * .75 + miss) * SIZE / max(a, .15)); if (miss) break }
      // from outside, the projection makes the way look longer than it is: no wall reaches past the ball, so never promise more than the way to the ball
      return l > 2.1 ? min(best, max(.3, (sqrt(l) - 1.44) * SIZE)) : best
    },
    dispose() { shape.dispose(); farShape.dispose(); stone.dispose(); petalShape.dispose(); petal.dispose(); own.uGrain.value.dispose() },
  }
}

// Weathered stone: height, and a broad patchiness for what grows on it. Repeats without a seam.
export const SLOPE = 24 // the steepest slope the grain can hold
export function grain(THREE, random) {
  const S = 256, H = new Float32Array(S * S), M = new Float32Array(S * S), T = Array.from({length: 4096}, random)
  const noise = (x, y, n, o) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => T[(((a % n) + n) % n * 57 + ((b % n) + n) % n * 131 + o * 397) & 4095]; return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v) }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5; const X = x / S, Y = y / S, bend = noise(X * 6, Y * 6, 6, 9) * .06; for (let n = 5, o = 0; n < 130; n *= 2, o++, a *= .55) v += a * abs(noise((X + bend) * n, (Y + bend) * n, n, o) * 2 - 1); H[y * S + x] = v
    M[y * S + x] = noise(X * 5, Y * 5, 5, 20) * .5 + noise(X * 11, Y * 11, 11, 21) * .3 + noise(X * 27, Y * 27, 27, 22) * .2 }
  const data = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { data[i * 4] = min(255, sqrt(H[i]) * 300); data[i * 4 + 3] = M[i] * 255 }
  // The slope of the height lies beside it, per unit of the picture, so relief needs no neighbours on the screen: those come in blocks of two by two.
  const slope = (a, b) => min(255, max(0, Math.round(127.5 + (data[a * 4] - data[b * 4]) / 255 * S / 2 / SLOPE * 127.5)))
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, l = (x + S - 1) % S, e = (x + 1) % S, d = (y + S - 1) % S, u = (y + 1) % S; data[i + 1] = slope(y * S + e, y * S + l); data[i + 2] = slope(u * S + x, d * S + x) }
  const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}
