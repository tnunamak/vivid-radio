// The two hands of evening cloud. One hand is a smooth distance field of a few round bones, turned into a mesh once; the fingers bend in the vertex shader.
// In the hand's own room x goes to the thumb, y to the fingertips, z out of the back of the hand. The palm is about one unit wide.
export const SUMS = /* glsl */`
float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;} float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y);
  float b=mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y);return mix(a,b,f.z);}
float cloud(vec3 p){return .66*n3(p)+.34*n3(p*2.13+4.7);}
`
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth01 = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k) }

// thumb, index, middle, ring, little finger: root at the wrist, knuckle, how far it is spread, how it curls at its three joints, its three lengths, its radii
const FINGERS = [
  null,
  {root: [.17, -.48, 0], knuckle: [.38, .44, .03], spread: .26, curl: [.20, .30, .25], long: [.42, .28, .21]},
  {root: [.06, -.50, .01], knuckle: [.13, .52, .05], spread: .06, curl: [.28, .36, .28], long: [.46, .31, .22]},
  {root: [-.06, -.50, .01], knuckle: [-.12, .47, .04], spread: -.13, curl: [.34, .40, .30], long: [.43, .29, .21]},
  {root: [-.17, -.48, 0], knuckle: [-.35, .35, .01], spread: -.37, curl: [.38, .40, .30], long: [.34, .22, .18]},
]
const RADII = [.112, .097, .084, .064]
const BONES = FINGERS.map(f => {
  if (!f) return {at: [[.55, .02, -.09], [.70, .32, -.18], [.74, .57, -.28]], r: [.135, .105, .070]}
  const at = [f.knuckle]; let c = 0
  for (let i = 0; i < 3; i++) { c += f.curl[i]; const p = at[i], l = f.long[i]; at.push([p[0] + Math.sin(f.spread) * Math.cos(c) * l, p[1] + Math.cos(f.spread) * Math.cos(c) * l, p[2] - Math.sin(c) * l]) }
  return {at, r: RADII}
})
/** Where each finger is hinged, and where its tip is, in the hand's own room. */
export const KNUCKLES = BONES.map(b => b.at[0]), TIPS = BONES.map(b => b.at[b.at.length - 1])
const PALM = [
  ...FINGERS.filter(f => f).map(f => [f.root, f.knuckle, .150, .122]),
  [[.16, -.40, -.03], [.55, .02, -.09], .170, .135], // the ball of the thumb
  [[0, -.52, 0], [0, -2.0, .10], .215, .330],          // the arm, which is lost in cloud
]
const bone = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp01((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)), ex = px - dx * h, ey = py - dy * h, ez = pz - dz * h; return Math.sqrt(ex * ex + ey * ey + ez * ez) - ra - (rb - ra) * h }
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
const finger = (x, y, z, b) => { let d = 9; for (let i = 0; i < b.at.length - 1; i++) d = melt(d, bone(x, y, z, b.at[i], b.at[i + 1], b.r[i], b.r[i + 1]), .03); return d }
function field(x, y, z) { // a finger melts into the palm, but never into its neighbour
  let palm = 9; for (const [a, b, ra, rb] of PALM) palm = melt(palm, bone(x, y, z, a, b, ra, rb), .16)
  let d = palm; for (const b of BONES) d = Math.min(d, melt(palm, finger(x, y, z, b), .10)); return d
}

/** The surface of the field as a mesh: one point in every cell it passes through, drawn onto it, and a square across every edge it cuts. aBone: which finger, how much it bends with it, how near the tip. */
export function handGeometry(THREE, size = .044) {
  const X0 = -.98, Y0 = -1.60, Z0 = -.95, nx = Math.ceil(2.06 / size) + 1, ny = Math.ceil(3.20 / size) + 1, nz = Math.ceil(1.45 / size) + 1, value = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[id(i, j, k)] = field(X0 + i * size, Y0 + j * size, Z0 + k * size)
  const which = new Int32Array(nx * ny * nz).fill(-1), at = [], normal = [], bones = [], index = [], e = .004
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0
    for (let c = 0; c < 8; c++) { const ci = c & 1, cj = (c >> 1) & 1, ck = (c >> 2) & 1, a = value[id(i + ci, j + cj, k + ck)]
      for (let axis = 0; axis < 3; axis++) { if ((c >> axis) & 1) continue; const b = value[id(i + ci + (axis === 0 ? 1 : 0), j + cj + (axis === 1 ? 1 : 0), k + ck + (axis === 2 ? 1 : 0))]; if ((a < 0) === (b < 0)) continue
        const t = a / (a - b); x += ci + (axis === 0 ? t : 0); y += cj + (axis === 1 ? t : 0); z += ck + (axis === 2 ? t : 0); n++ } }
    if (!n) continue
    x = X0 + (i + x / n) * size; y = Y0 + (j + y / n) * size; z = Z0 + (k + z / n) * size
    let gx = 0, gy = 0, gz = 1
    for (let turn = 0; turn < 3; turn++) { const d = field(x, y, z); gx = field(x + e, y, z) - field(x - e, y, z); gy = field(x, y + e, z) - field(x, y - e, z); gz = field(x, y, z + e) - field(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (turn < 2) { const go = Math.max(-size, Math.min(size, d)); x -= gx * go; y -= gy * go; z -= gz * go } }
    let best = 9, f = 1; for (let b = 0; b < 5; b++) { const d = finger(x, y, z, BONES[b]); if (d < best) { best = d; f = b } }
    const K = KNUCKLES[f], T = TIPS[f], dx = T[0] - K[0], dy = T[1] - K[1], dz = T[2] - K[2], along = ((x - K[0]) * dx + (y - K[1]) * dy + (z - K[2]) * dz) / (dx * dx + dy * dy + dz * dz)
    which[id(i, j, k)] = at.length / 3; at.push(x, y, z); normal.push(gx, gy, gz); bones.push(f, smooth01(-.10, .34, along), clamp01(along))
  }
  const square = (a, b, c, d) => { const p = which[a], q = which[b], r = which[c], s = which[d]; if (p < 0 || q < 0 || r < 0 || s < 0) return; index.push(p, q, r, p, r, s) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = value[id(i, j, k)] < 0
    if (a !== (value[id(i + 1, j, k)] < 0)) square(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k))
    if (a !== (value[id(i, j + 1, k)] < 0)) square(id(i - 1, j, k - 1), id(i, j, k - 1), id(i, j, k), id(i - 1, j, k))
    if (a !== (value[id(i, j, k + 1)] < 0)) square(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k)) }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [["position", at], ["normal", normal], ["aBone", bones]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), 3)); g.setIndex(index); return g
}

export const HAND_VERT = SUMS + /* glsl */`
attribute vec3 aBone; uniform mat4 uHand; uniform vec3 uKnuckle[5]; uniform float uBend[5]; uniform float uTime,uSide;
varying vec3 vP,vN,vOwn; varying float vTip;
void main(){
  int f=int(aBone.x+.5); vec3 k=uKnuckle[f]; float a=uBend[f]*aBone.y,c=cos(a),s=sin(a);
  vec3 p=position+normal*(.050*(n3(position*3.4+vec3(uSide*5.,uTime*.05,0.))-.5)); // it billows a little
  vec3 q=p-k; p=k+vec3(q.x,c*q.y+s*q.z,c*q.z-s*q.y); vec3 n=vec3(normal.x,c*normal.y+s*normal.z,c*normal.z-s*normal.y);
  vOwn=position; vTip=aBone.z; vN=mat3(uHand)*n; vec4 w=uHand*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`
// Cloud: a soft relief, rose where the evening falls on it, grey and blue in its own shade, moonlight from far below.
export const HAND_FRAG = SUMS + /* glsl */`
uniform mat4 uHand; uniform vec3 uKey; uniform float uTime,uSide,uSize,uShow,uGlow,uPlay;
varying vec3 vP,vN,vOwn; varying float vTip;
void main(){
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN); if(dot(N,V)<0.)N=-N;
  vec3 q=vOwn*3.1+vec3(uSide*7.,uTime*.035,uTime*.02); float e=.24,m=cloud(q);
  vec3 g=vec3(cloud(q+vec3(e,0.,0.))-m,cloud(q+vec3(0.,e,0.))-m,cloud(q+vec3(0.,0.,e))-m);
  vec3 n=normalize(N-mat3(uHand)*g/uSize*1.05);
  float f=sat(dot(N,V)),key=sat(dot(n,uKey)*.68+.32),below=sat(dot(n,normalize(-vP))*.6+.4);
  vec3 c=vec3(.050,.050,.112)*(.65+.8*m);
  c+=vec3(.84,.31,.29)*key*key*(.50+.55*m)*.80;
  c+=vec3(.95,.58,.46)*key*key*key*key*.17;
  c+=vec3(.42,.54,.82)*below*below*.15;
  c+=vec3(.90,.34,.36)*sq(1.-f)*(.05+.20*key);              // the light goes through where it is thin
  c+=vec3(1.,.80,.68)*ss(.72,1.,vTip)*.20*uPlay;             // the threads shine on the fingertips
  float a=ss(.0,.34,f+.30*(m-.5))*ss(-1.30,-.40,vOwn.y+.55*(m-.5))*uShow;
  gl_FragColor=vec4(c*uGlow*a,a);
}`

export const FLAT_VERT = "varying vec2 v; void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}"
// The small picture of the hands is laid over the great one: its edge is torn a little by the air, made soft, and thin vapour stands round it. All measures are parts of the height.
export const LAY_FRAG = SUMS + /* glsl */`
uniform sampler2D uHands; uniform float uAspect,uTime; varying vec2 v;
void main(){
  vec2 one=vec2(1./uAspect,1.),at=v*vec2(uAspect,1.)*24.;
  vec2 torn=vec2(n3(vec3(at,uTime*.09)),n3(vec3(at+17.3,uTime*.08)))-.5;
  vec2 p=v+torn*one*.0075;
  vec4 c=texture2D(uHands,p)*.24,mist=vec4(0.);
  for(int i=0;i<8;i++){float a=float(i)*.7853982+.3;c+=texture2D(uHands,p+vec2(cos(a),sin(a))*one*.0026)*.095;}
  for(int i=0;i<6;i++){float a=float(i)*1.0471976+.8;mist+=texture2D(uHands,p+torn*one*.02+vec2(cos(a),sin(a))*one*.017)*.1666667;}
  gl_FragColor=c+mist*.24*(1.-c.a);
}`
