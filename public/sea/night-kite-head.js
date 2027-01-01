// The head: thought of as a solid, carved once when the world is made, then painted by the place on it. Forward is +z, up is +y.
const len = Math.hypot, mix = (a, b, t) => a + (b - a) * t, cl = x => x < 0 ? 0 : x > 1 ? 1 : x
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }, cut = (a, b, k) => -join(-a, b, k)
const egg = (x, y, z, a, b, c, rx, ry, rz) => { x = (x - a) / rx; y = (y - b) / ry; z = (z - c) / rz; const q = len(x, y, z); return (q - 1) * Math.min(rx, ry, rz) }
const limb = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => { const vx = bx - ax, vy = by - ay, vz = bz - az, t = cl(((x - ax) * vx + (y - ay) * vy + (z - az) * vz) / (vx * vx + vy * vy + vz * vz)); return len(x - ax - vx * t, y - ay - vy * t, z - az - vz * t) - mix(r0, r1, t) }
function solid(x, y, z) {
  x = Math.abs(x)
  let d = egg(x, y, z, 0, .20, -.10, .92, .78, .95)                                         // the skull
  d = join(d, egg(x, y, z, .58, -.14, .30, .40, .36, .44), .22)                             // round cheeks
  d = join(d, limb(x, y, z, 0, -.02, .45, 0, -.06, 1.30, .56, .43), .30)                    // the long muzzle
  d = join(d, egg(x, y, z, .24, .24, 1.56, .24, .20, .25), .16)                             // nose
  d = join(d, limb(x, y, z, .16, -.24, 1.60, .56, -.20, .86, .13, .10), .10)                // upper lip, curling up at the corner
  d = join(d, limb(x, y, z, .56, -.20, .86, .80, -.02, .55, .10, .05), .10)
  d = join(d, limb(x, y, z, 0, -.58, .20, 0, -.80, 1.12, .40, .27), .18)                    // the lower jaw
  d = join(d, limb(x, y, z, 0, .52, .55, 0, .34, 1.25, .12, .10), .16)                      // ridge of the nose
  d = cut(d, egg(x, y, z, 0, -.47, 1.28, .46, .185, .86), .06)                              // the open mouth
  d = cut(d, egg(x, y, z, .26, .20, 1.82, .10, .07, .12), .05)                              // nostrils
  d = join(d, limb(x, y, z, .17, .80, .76, .60, .84, .62, .11, .13), .09)                   // brows, high and round
  d = join(d, limb(x, y, z, .60, .84, .62, .98, .52, .22, .13, .06), .09)
  d = cut(d, egg(x, y, z, .48, .44, .98, .32, .28, .26), .07)                               // the bed of the eye
  d = Math.min(d, len(x - .47, y - .43, z - .72) - .275)                                    // the eye
  d = join(d, egg(x, y, z, 0, 1.00, .22, .17, .26, .30), .14)                               // a jewel on the brow
  return d
}
// A skin over the solid: one point in every cell that the surface crosses.
function skin() {
  const h = .058, X = 22, Y = 42, Z = 56, x0 = -.029, y0 = -1.24, z0 = -1.12, f = new Float32Array((X + 1) * (Y + 1) * (Z + 1)), id = (i, j, k) => (i * (Y + 1) + j) * (Z + 1) + k
  for (let i = 0; i <= X; i++) for (let j = 0; j <= Y; j++) for (let k = 0; k <= Z; k++) f[id(i, j, k)] = solid(x0 + i * h, y0 + j * h, z0 + k * h)
  const P = [], N = [], A = [], I = [], cell = new Int32Array((X + 1) * (Y + 1) * (Z + 1)).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8)
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) for (let k = 0; k < Z; k++) {
    let inside = 0; for (let c = 0; c < 8; c++) { v[c] = f[id(i + (c >> 2), j + (c >> 1 & 1), k + (c & 1))]; if (v[c] < 0) inside++ } if (!inside || inside === 8) continue
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a >> 2, b >> 2, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a & 1, b & 1, t); n++ }
    x = x0 + (i + x / n) * h; y = y0 + (j + y / n) * h; z = z0 + (k + z / n) * h; const e = .012, gx = solid(x + e, y, z) - solid(x - e, y, z), gy = solid(x, y + e, z) - solid(x, y - e, z), gz = solid(x, y, z + e) - solid(x, y, z - e), g = len(gx, gy, gz) || 1
    const ao = cl(.25 + 2.1 * solid(x + gx / g * .16, y + gy / g * .16, z + gz / g * .16) / .16 * .36 + 1.1 * solid(x + gx / g * .42, y + gy / g * .42, z + gz / g * .42) / .42 * .36)
    cell[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx / g, gy / g, gz / g); A.push(ao)
  }
  const face = (a, b, c, d, turn) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; turn ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c) }
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) for (let k = 0; k < Z; k++) { const a = f[id(i, j, k)] < 0
    if (j && k && a !== f[id(i + 1, j, k)] < 0) face(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j - 1, k)], cell[id(i, j, k)], !a)
    if (i && k && a !== f[id(i, j + 1, k)] < 0) face(cell[id(i - 1, j, k - 1)], cell[id(i, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], a)
    if (i && j && a !== f[id(i, j, k + 1)] < 0) face(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i - 1, j, k)], cell[id(i, j, k)], !a) }
  const n = P.length / 3, m = I.length // and its other half
  for (let i = 0; i < n; i++) { P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N.push(-N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); A.push(A[i]) } for (let i = 0; i < m; i += 3) I.push(I[i] + n, I[i + 2] + n, I[i + 1] + n)
  return {P, N, A, I}
}
export function carve({THREE, u, random, keep, scene}) {
  const group = new THREE.Group(); group.visible = false; scene.add(group); Object.assign(u, {uSeen: {value: 0}, uBreath: {value: 0}})
  const {P, N, A, I} = skin(), K = P.length / 3, part = new Array(K).fill(0)
  // horns with one fork, and ears like leaves: tubes, painted as part 1 and 2
  const tube = (pts, r0, r1, flat, kind) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), M = 18, S = 9, fr = c.computeFrenetFrames(M), base = P.length / 3, p = new THREE.Vector3()
    for (let i = 0; i <= M; i++) { const t = i / M; c.getPointAt(t, p); const r = kind === 2 ? r0 * Math.sin(Math.PI * Math.min(1, .10 + t * .9)) + .01 : mix(r0, r1, Math.pow(t, .8)) * (1 + .09 * Math.sin(t * 46) * (1 - t)); for (let j = 0; j <= S; j++) { const w = j / S * 6.28318, cs = Math.cos(w), sn = Math.sin(w) * flat, a = fr.normals[i], b = fr.binormals[i], nx = a.x * cs + b.x * sn, ny = a.y * cs + b.y * sn, nz = a.z * cs + b.z * sn, q = len(nx, ny, nz) || 1; P.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); N.push(nx / q, ny / q, nz / q); A.push(.75 + .25 * t); part.push(kind + t * .99) } }
    for (let i = 0; i < M; i++) for (let j = 0; j < S; j++) { const a = base + i * (S + 1) + j, b = a + S + 1; I.push(a, b, a + 1, b, b + 1, a + 1) } }
  for (const s of [-1, 1]) {
    tube([[s * .36, .82, .02], [s * .52, 1.30, -.22], [s * .78, 1.72, -.62], [s * .86, 2.18, -.84], [s * .72, 2.56, -.86]], .145, .025, 1, 1)
    tube([[s * .66, 1.52, -.42], [s * 1.02, 1.72, -.44], [s * 1.26, 2.04, -.48]], .085, .02, 1, 1)
    tube([[s * .84, .34, -.20], [s * 1.28, .50, -.42], [s * 1.72, .44, -.74]], .25, .02, .35, 2)
  }
  const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("aHide", new THREE.Float32BufferAttribute(A, 1)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(I)
  const face = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute float aHide,aPart; varying vec3 vP,vN,vV; varying float vHide,vPart; void main(){ vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=normalize(cameraPosition-w.xyz); vHide=aHide; vPart=aPart; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP,vN,vV; varying float vHide,vPart; uniform float uSeen,uBreath,uT;
float ln(float d,float w){ float p=max(w,fwidth(d)*.7); return (1.-smoothstep(p*.5,p*1.3,abs(d)))*min(1.,w/p*1.2); }
void main(){
 vec3 N=normalize(vN); float f=abs(dot(N,normalize(vV))), up=.5+.5*N.y; vec3 p=vec3(abs(vP.x),vP.yz);
 vec3 ver=vec3(.86,.055,.022), saf=vec3(1.,.40,.060), cream=vec3(1.,.66,.30), jade=vec3(.06,.38,.22), gold=vec3(1.,.56,.14); vec3 c; float glow=1.;
 if(vPart>=2.){ float t=vPart-2.; c=mix(ver,saf,smoothstep(.1,.9,t)); c*=.75+.25*sin(t*40.); }
 else if(vPart>=1.){ float t=vPart-1.; c=mix(vec3(.55,.26,.09),cream,t)*(.72+.28*sin(t*46.)); glow=.72; }
 else {
  float eye=length(p-vec3(.47,.43,.72)), muzzle=smoothstep(.55,1.15,p.z);
  c=mix(saf,cream,muzzle*.75+.25*smoothstep(-.2,-.9,p.y));
  c=mix(c,ver,smoothstep(.10,-.45,p.z)*.85);                                                        // the back of the head, toward the body
  float brow=smoothstep(.62,.72,p.y-.10*p.z+.12*p.x)*smoothstep(.05,.30,p.z); c=mix(c,ver,brow);
  c=mix(c,gold*1.15,ln(p.y-.10*p.z+.12*p.x-.66,.022)*smoothstep(.1,.3,p.z));
  c=mix(c,ver,(1.-smoothstep(.36,.43,eye))*.85); c=mix(c,jade,ln(eye-.425,.030));                    // a red bed and a jade line about the eye
  vec2 k=vec2(p.z-.28,p.y+.14); float kr=length(k), ka=atan(k.y,k.x); float side=smoothstep(.55,.75,p.x);
  c=mix(c,ver,side*(1.-smoothstep(.02,.05,abs(kr-.05-.045*(ka+3.1416))-.018))*(1.-smoothstep(.33,.36,kr)));  // the scroll on the cheek
  float nose=1.-smoothstep(.25,.31,length((p-vec3(.24,.24,1.56))*vec3(1.,1.1,1.))); c=mix(c,ver,nose*.9); c=mix(c,jade,ln(length((p-vec3(.24,.24,1.56))*vec3(1.,1.1,1.))-.30,.022)*step(.05,p.y));
  float lip=1.-smoothstep(.05,.11,abs(p.y+.245-.14*smoothstep(1.,.5,p.z))); c=mix(c,ver,lip*step(.45,p.z)*.9);
  c=mix(c,ver*.8,ln(p.x*.9-.10-.16*fract(p.z*3.2),.018)*step(.32,p.y)*smoothstep(.75,.9,p.z)*(1.-nose));    // strokes across the ridge
  c=mix(c,gold*1.3,(1.-smoothstep(.22,.27,length(p-vec3(0.,1.02,.24))))); c=mix(c,jade,ln(p.y-.86,.03)*(1.-smoothstep(.15,.25,p.x))*step(0.,p.z));
  c=mix(c,ver,smoothstep(.0,.03,-.86-p.y+.10*sin(p.z*14.)*.5)*.8);
  // the soft light in the open mouth
  float in_=(1.-smoothstep(.75,1.02,length((p-vec3(0.,-.47,1.22))/vec3(.50,.215,.90))));
  c=mix(c,vec3(1.,.42,.10),in_); glow=mix(glow,2.1+.6*uBreath,in_);
  // the eye: warm, wide, half covered by a calm lid
  if(eye<.285){ vec3 e=(p-vec3(.47,.43,.72))/.275; vec3 g=normalize(vec3(-.10,-.16,.97)); float q=acos(clamp(dot(normalize(e),g),-1.,1.));
   float lid=smoothstep(.40,.46,e.y+.10*e.x); float iris=1.-smoothstep(.60,.66,q), pupil=1.-smoothstep(.30,.36,q);
   c=mix(vec3(1.,.80,.52),vec3(1.,.36,.05),iris); c=mix(c,vec3(.012,.006,.008),max(pupil,ln(q-.63,.035)*.8)); glow=1.45;
   float spark=1.-smoothstep(.10,.16,length(e.xy-vec2(.10,.17))); c=mix(c,vec3(1.,.9,.7),spark); glow+=spark*.8;
   c=mix(c,ver,lid); glow=mix(glow,.9,lid); c=mix(c,vec3(.05,.01,.008),ln(e.y+.10*e.x-.42,.05)); }
 }
 // a lamp inside carved, oiled paper: full where the wall faces us, deep in the folds, with a breath of evening on top
 float h=mix(.30,1.,vHide); vec3 L=c*(.20+.85*pow(f,1.25))*h*h*glow; L+=c*c*.25*(1.-h); L+=vec3(.05,.07,.12)*pow(1.-f,3.)*up;
 gl_FragColor=vec4(L*1.25*(.9+.2*uBreath),uSeen);
}`}))); face.renderOrder = 8; face.frustumCulled = false; group.add(face)
  // mane, beard and the two long whiskers: silk ribbons that stream back
  const RP = [], RA = [], RB = [], RI = [], ribbon = (x, y, z, dx, dy, dz, long, wide, hue) => { const b = RP.length / 3, M = 14, k = random(); for (let i = 0; i <= M; i++) for (const s of [-1, 1]) { RP.push(x, y, z); RA.push(dx, dy, dz, long); RB.push(i / M, s, wide, hue + Math.floor(k * 999)) } for (let i = 0; i < M; i++) { const a = b + i * 2; RI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  for (let i = 0; i < 40; i++) { const w = -.55 + 4.25 * (i + .5) / 40, x = Math.cos(w), y = Math.sin(w), j = random(); ribbon(x * .78, .14 + y * .72, -.42 - .2 * j, x * .95, y * .8 + .12, -.85 - .5 * j, 1.5 + 1.1 * random(), .085 + .05 * random(), i % 5 === 2 ? .9 : .15 + .5 * random()) }
  for (let i = 0; i < 9; i++) { const x = (i / 8 - .5); ribbon(x * .42, -1.02, .95 - .3 * Math.abs(x), x * .5, -1., .05, .95 + .5 * random() - .5 * Math.abs(x), .05, .6) }
  for (const s of [-1, 1]) ribbon(s * .40, .06, 1.50, s * 1.25, .10, -.15, 3.3, .040, .75)
  const rg = keep(new THREE.BufferGeometry()); rg.setAttribute("position", new THREE.Float32BufferAttribute(RP, 3)); rg.setAttribute("aGo", new THREE.Float32BufferAttribute(RA, 4)); rg.setAttribute("aBe", new THREE.Float32BufferAttribute(RB, 4)); rg.setIndex(RI)
  const mane = new THREE.Mesh(rg, keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 aGo,aBe; uniform float uT,uPix; varying float vS,vE,vHue,vSh; void main(){ float s=aBe.x,k=floor(aBe.w),hue=fract(aBe.w); vec3 d=normalize(aGo.xyz); float ph=k*.37+uT*2.3;
 vec3 q=position+d*aGo.w*s+vec3(0.,-.42*s*s*step(-.5,d.y),-1.05*s*s*aGo.w*.45); q+=vec3(sin(ph-s*5.2),cos(ph*.83-s*4.4),.4*sin(ph*.7-s*4.))*.20*s*aGo.w*.55;
 vec4 w=modelMatrix*vec4(q,1.); vec3 along=normalize(mat3(modelMatrix)*(d+vec3(0.,0.,-.9*s))), view=normalize(cameraPosition-w.xyz); float big=length(modelMatrix[0].xyz), px=length(cameraPosition-w.xyz)*uPix*.8;
 w.xyz+=normalize(cross(along,view))*aBe.y*max(px,aBe.z*big*(1.-.75*s*s)); vS=s; vE=aBe.y; vHue=hue; vSh=.5+.5*sin(ph-s*5.2); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vS,vE,vHue,vSh; uniform float uSeen; void main(){ vec3 c=mix(vec3(.90,.055,.022),vec3(1.,.42,.065),smoothstep(.25,.75,vHue)); c=mix(c,vec3(.07,.36,.21),step(.85,vHue)*.8); c=mix(c,vec3(1.,.55,.20),step(.7,vHue)*step(vHue,.8)); float e=abs(vE); gl_FragColor=vec4(c*(.42+.55*vSh)*(1.05-.45*vS)*(.75+.35*smoothstep(.5,.9,e)),uSeen*(1.-smoothstep(.72,1.,e))*(1.-smoothstep(.72,1.,vS))); }`}))); mane.renderOrder = 7; mane.frustumCulled = false; group.add(mane)
  const M = new THREE.Matrix4(), side = new THREE.Vector3(), up = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); let breath = 0
  return {step(dt, {at, front, roll, low, level, vis}) { group.visible = vis > .003; u.uSeen.value = vis; breath += (low - breath) * Math.min(1, dt * 1.5); u.uBreath.value = breath
    side.crossVectors(UP, front).normalize(); up.crossVectors(front, side); M.makeBasis(side, up, front); group.quaternion.setFromRotationMatrix(M); group.rotateZ(roll); group.position.copy(at); group.scale.setScalar(1.55) }}
}
