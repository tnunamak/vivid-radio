// The head: thought of as a solid, carved once when the world is made, then painted by the place on it. Forward is +z, up is +y.
const len = Math.hypot, mix = (a, b, t) => a + (b - a) * t, cl = x => x < 0 ? 0 : x > 1 ? 1 : x
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }, cut = (a, b, k) => -join(-a, b, k)
const egg = (x, y, z, a, b, c, rx, ry, rz) => { x = (x - a) / rx; y = (y - b) / ry; z = (z - c) / rz; const q = len(x, y, z); return (q - 1) * Math.min(rx, ry, rz) }
const limb = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => { const vx = bx - ax, vy = by - ay, vz = bz - az, t = cl(((x - ax) * vx + (y - ay) * vy + (z - az) * vz) / (vx * vx + vy * vy + vz * vz)); return len(x - ax - vx * t, y - ay - vy * t, z - az - vz * t) - mix(r0, r1, t) }
function solid(x, y, z) {
  x = Math.abs(x)
  let d = egg(x, y, z, 0, .22, -.14, .94, .74, .95)                                         // the skull
  d = join(d, egg(x, y, z, .60, -.16, .22, .36, .36, .46), .24)                             // cheeks
  d = join(d, egg(x, y, z, 0, -.02, .92, .56, .34, .82), .26)                               // the long broad muzzle
  d = join(d, egg(x, y, z, 0, .11, 1.56, .31, .14, .22), .14)                               // the tip of the nose, one broad carved form
  d = join(d, limb(x, y, z, .22, .13, 1.50, .40, .17, 1.28, .085, .05), .10)                 // its wings
  d = join(d, limb(x, y, z, 0, -.16, 1.70, .50, -.24, 1.12, .085, .09), .07)                // upper lip, curling up at the corner
  d = join(d, limb(x, y, z, .50, -.24, 1.12, .88, .02, .48, .09, .05), .08)
  d = join(d, egg(x, y, z, 0, -.74, .74, .48, .20, .74), .16)                               // the lower jaw, broad
  d = join(d, limb(x, y, z, 0, -.66, 1.42, .42, -.60, .98, .075, .07), .07)                 // lower lip
  d = join(d, limb(x, y, z, 0, .62, .50, 0, .24, 1.36, .13, .07), .12)                      // ridge of the nose
  d = join(d, egg(x, y, z, 0, -.50, .16, .66, .36, .52), .14)                               // the hinge of the jaw
  d = join(d, limb(x, y, z, .56, -.30, .40, .40, -.66, .78, .13, .10), .10)                 // the corner of the mouth
  d = cut(d, egg(x, y, z, 0, -.43, 1.28, .47, .175, .86), .05)                               // the open mouth
  d = cut(d, egg(x, y, z, .20, .02, 1.70, .075, .026, .10), .03)                             // nostrils
  d = join(d, limb(x, y, z, .13, .97, .74, .50, 1.01, .62, .07, .11), .07)                   // brows, rising from the nose in one wide arch
  d = join(d, limb(x, y, z, .50, 1.01, .62, .96, .62, .24, .11, .07), .07)
  d = join(d, limb(x, y, z, .96, .62, .24, 1.24, .58, -.14, .07, .02), .07)                 // and ending in a flame
  d = cut(d, egg(x, y, z, .47, .46, .98, .33, .30, .26), .06)                               // the bed of the eye
  d = Math.min(d, len(x - .46, y - .46, z - .70) - .295)                                    // the eye
  d = join(d, egg(x, y, z, 0, 1.00, .20, .15, .28, .28), .12)                               // a jewel on the brow
  for (let k = 0; k < 3; k++) d = join(d, limb(x, y, z, .80, -.22 - .17 * k, .24 - .14 * k, 1.18 - .08 * k, -.14 - .25 * k, -.30 - .12 * k, .10, .02), .08) // flames at the jaw
  return d
}
// A skin over the solid: one point in every cell that the surface crosses.
// The house-sized face uses the very same carving, but a through-cut instead of a painted mouth floor.
function outerSolid(x,y,z) {
  // Leave a band of paper all the way round the opening, including behind the jaw.
  const tunnel = (Math.hypot(x / .64, (y + .43) / .234) - 1) * .234
  const cheek = limb(Math.abs(x), y, z, .68, -.20, .38, .47, -.71, .80, .26, .19)
  return cut(join(solid(x, y, z), cheek, .13), tunnel, .028)
}
export function* skin(outside=false) {
  const field=outside?outerSolid:solid, h = outside?.078:.058, X = outside?18:23, Y = outside?34:45, Z = outside?42:56, x0 = -h/2, y0 = -1.24, z0 = -1.12, f = new Float32Array((X + 1) * (Y + 1) * (Z + 1)), id = (i, j, k) => (i * (Y + 1) + j) * (Z + 1) + k
  for (let i = 0; i <= X; i++) for (let j = 0; j <= Y; j++) { if (j % 3 === 2) yield "distances"; for (let k = 0; k <= Z; k++) f[id(i, j, k)] = field(x0 + i * h, y0 + j * h, z0 + k * h) }
  const P = [], N = [], A = [], I = [], cell = new Int32Array((X + 1) * (Y + 1) * (Z + 1)).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8)
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) { if (j % 3 === 2) yield "points"; for (let k = 0; k < Z; k++) {
    let inside = 0; for (let c = 0; c < 8; c++) { v[c] = f[id(i + (c >> 2), j + (c >> 1 & 1), k + (c & 1))]; if (v[c] < 0) inside++ } if (!inside || inside === 8) continue
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a >> 2, b >> 2, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a & 1, b & 1, t); n++ }
    x = x0 + (i + x / n) * h; y = y0 + (j + y / n) * h; z = z0 + (k + z / n) * h; const e = .012, gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), g = len(gx, gy, gz) || 1
    const ao = cl(.25 + 2.1 * field(x + gx / g * .16, y + gy / g * .16, z + gz / g * .16) / .16 * .36 + 1.1 * field(x + gx / g * .42, y + gy / g * .42, z + gz / g * .42) / .42 * .36)
    cell[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx / g, gy / g, gz / g); A.push(ao); if (A.length % 30 === 29) yield "points"
  } }
  const face = (a, b, c, d, turn) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; turn ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c) }
  yield "points"; for (let i = 0; i < X; i++) { if (i % 1 === 0) yield "skin"; for (let j = 0; j < Y; j++) for (let k = 0; k < Z; k++) { const a = f[id(i, j, k)] < 0
    if (j && k && a !== f[id(i + 1, j, k)] < 0) face(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j - 1, k)], cell[id(i, j, k)], !a)
    if (i && k && a !== f[id(i, j + 1, k)] < 0) face(cell[id(i - 1, j, k - 1)], cell[id(i, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], a)
    if (i && j && a !== f[id(i, j, k + 1)] < 0) face(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i - 1, j, k)], cell[id(i, j, k)], !a) } }
  yield "skin"; const n = P.length / 3, m = I.length // and its other half
  for (let i = 0; i < n; i++) { if(i%1000===999)yield "mirror"; P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N.push(-N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); A.push(A[i]) } for (let i = 0; i < m; i += 3) {if(i%6000===5997)yield "mirror indices"; I.push(I[i] + n, I[i + 2] + n, I[i + 1] + n)}
  return {P, N, A, I}
}
export function* carve({THREE, u, random, keep, scene}) {
  const group = new THREE.Group(); group.visible = false; scene.add(group); Object.assign(u, {uSeen: {value: 0}, uBreath: {value: 0}})
  const {P, N, A, I} = yield* skin(); yield "the other half"; const K = P.length / 3, part = new Array(K).fill(0)
  // horns with one fork, and ears like leaves: tubes, painted as part 1 and 2
  const tube = (pts, r0, r1, flat, kind) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), M = 18, S = 9, fr = c.computeFrenetFrames(M), base = P.length / 3, p = new THREE.Vector3()
    for (let i = 0; i <= M; i++) { const t = i / M; c.getPointAt(t, p); const r = kind === 2 ? r0 * Math.sin(Math.PI * Math.min(1, .10 + t * .9)) + .01 : mix(r0, r1, Math.pow(t, .8)) * (1 + .045 * Math.sin(t * 52) * (1 - t)); for (let j = 0; j <= S; j++) { const w = j / S * 6.28318, cs = Math.cos(w), sn = Math.sin(w) * flat, a = fr.normals[i], b = fr.binormals[i], nx = a.x * cs + b.x * sn, ny = a.y * cs + b.y * sn, nz = a.z * cs + b.z * sn, q = len(nx, ny, nz) || 1; P.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); N.push(nx / q, ny / q, nz / q); A.push(.75 + .25 * t); part.push(kind + t * .99) } }
    for (let i = 0; i < M; i++) for (let j = 0; j < S; j++) { const a = base + i * (S + 1) + j, b = a + S + 1; I.push(a, b, a + 1, b, b + 1, a + 1) } }
  for (const s of [-1, 1]) {
    tube([[s * .36, .82, .02], [s * .52, 1.30, -.22], [s * .78, 1.72, -.62], [s * .92, 2.30, -.86], [s * .74, 2.86, -.84]], .150, .025, 1, 1)
    tube([[s * .66, 1.52, -.42], [s * 1.02, 1.72, -.44], [s * 1.34, 2.20, -.46]], .085, .02, 1, 1)
    tube([[s * .84, .34, -.20], [s * 1.28, .50, -.42], [s * 1.72, .44, -.74]], .27, .02, .16, 2); yield "horns"
  }
  const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); yield "lists"; g.setAttribute("aHide", new THREE.Float32BufferAttribute(A, 1)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1)); g.setIndex(I)
  const face = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute float aHide,aPart; varying vec3 vP,vN,vV; varying float vHide,vPart; void main(){ vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=normalize(cameraPosition-w.xyz); vHide=aHide; vPart=aPart; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP,vN,vV; varying float vHide,vPart; uniform float uSeen,uBreath,uT;
float ln(float d,float w){ float p=max(w,fwidth(d)*.7); return (1.-smoothstep(p*.5,p*1.3,abs(d)))*min(1.,w/p*1.2); }
void main(){
 vec3 N=normalize(vN); float f=abs(dot(N,normalize(vV))), up=.5+.5*N.y; vec3 p=vec3(abs(vP.x),vP.yz);
 vec3 ver=vec3(.80,.036,.014), wine=vec3(.30,.010,.010), saf=vec3(1.,.27,.030), gold=vec3(1.,.50,.11), jade=vec3(.030,.20,.125), ink=vec3(.030,.006,.005); vec3 c; float glow=1.;
 if(vPart>=2.){ float t=vPart-2.; c=mix(ver,saf,smoothstep(.15,1.,t)); }
 else if(vPart>=1.){ float t=vPart-1.; c=mix(vec3(.50,.17,.045),vec3(1.,.62,.26),t)*(.80+.20*sin(t*52.)*(1.-t)); glow=.80; }
 else {
  float eye=length(p-vec3(.46,.46,.70)), muzzle=smoothstep(.70,1.20,p.z)*smoothstep(-.35,-.05,p.y);
  c=mix(ver,wine,(1.-smoothstep(-.60,.15,p.z))*.8); c=mix(c,saf,muzzle*.80);
  // gilded flames sweep back from the nose over the cheek, in even brush strokes
  float sweep=p.y*1.55-.62*p.z+.34*sin(p.z*2.6+p.x*1.5), st=abs(fract(sweep*2.3)-.5), on=smoothstep(.62,.74,eye+.25*step(.5,p.y))*(1.-smoothstep(1.05,1.35,p.z))*step(-.5,p.y);
  c=mix(c,gold,ln(st-.5+.02,.045)*on*.0+(1.-smoothstep(.035,.060+fwidth(st),st))*on*.85);
  float ridge=(1.-smoothstep(.10,.15,p.x))*smoothstep(.55,.75,p.z)*smoothstep(.17,.30,p.y); c=mix(c,gold,ridge*.8);
  c=mix(c,wine,ridge*(1.-smoothstep(.05,.09,abs(fract(p.z*5.+p.x*1.6)-.5)))*.7);
  float browAt=p.y-.99+.38*smoothstep(.45,1.,p.x); float brow=(1.-smoothstep(.10,.15,abs(browAt-.02)))*smoothstep(.10,.30,p.z+.25*p.x)*step(.60,p.y)*(1.-smoothstep(1.2,1.4,p.x));
  c=mix(c,gold*1.1,brow); c=mix(c,wine,brow*(1.-smoothstep(.04,.09,abs(fract(p.x*7.-p.y*3.)-.5)))*.75);
  c=mix(c,wine,(1.-smoothstep(.37,.44,eye))*.85); c=mix(c,gold,ln(eye-.335,.022)); c=mix(c,jade,ln(eye-.445,.020)*.9);
  float nose=(1.-smoothstep(.95,1.12,length((p-vec3(0.,.11,1.56))/vec3(.36,.17,.26)))); c=mix(c,mix(saf,ver,.45),nose*.85); c=mix(c,ink,(1.-smoothstep(.8,1.2,length((p-vec3(.20,.02,1.70))/vec3(.08,.030,.14))))*.9);
  float lipU=abs(p.y+.20-.22*(1.-smoothstep(.45,1.15,p.z))+.0*p.x), lip=(1.-smoothstep(.045,.085,lipU))*step(.45,p.z); c=mix(c,gold,lip*.9);
  float lipL=(1.-smoothstep(.06,.10,abs(p.y+.63)))*step(.75,p.z); c=mix(c,gold,lipL*.85);
  float jewel=1.-smoothstep(.85,1.05,length((p-vec3(0.,1.02,.22))/vec3(.17,.28,.28))); c=mix(c,vec3(1.,.42,.10),jewel); glow+=jewel*.35; c=mix(c,jade,(1.-jewel)*(1.-smoothstep(1.10,1.22,length((p-vec3(0.,1.02,.22))/vec3(.17,.28,.28))))*.9);
  // the soft light in the open mouth: deep red at the lips, gold far inside
  float in_=1.-smoothstep(.86,1.03,length((p-vec3(0.,-.43,1.22))/vec3(.50,.19,.90))); c=mix(c,mix(vec3(1.,.33,.05),vec3(.75,.05,.012),smoothstep(.55,1.45,p.z)),in_); glow=mix(glow,1.75+.7*uBreath,in_);
  // the eye: round and wide, amber with a dark gold-rimmed pupil; the lid rests lightly on it
  if(eye<.302){ vec3 e=(p-vec3(.46,.46,.70))/.295, g=normalize(vec3(-.16,-.13,.97)); float q=acos(clamp(dot(normalize(e),g),-1.,1.));
   float arch=e.y-.43+.42*e.x*e.x, lid=smoothstep(0.,.05,arch), iris=1.-smoothstep(.98,1.04,q), pupil=1.-smoothstep(.47,.53,q);
   c=mix(vec3(1.,.66,.36),mix(vec3(1.,.50,.09),vec3(.75,.13,.015),smoothstep(.46,1.02,q)),iris); c=mix(c,vec3(.010,.004,.005),max(pupil,ln(q-1.01,.035)*.9)); glow=1.5;
   float spark=1.-smoothstep(.09,.15,length(e.xy-vec2(.07,.10))); c=mix(c,vec3(1.,.85,.62),spark); glow+=spark;
   c=mix(c,ver,lid); glow=mix(glow,.9,lid); c=mix(c,gold,ln(arch-.03,.045)); }
 }
 // a lamp inside carved, oiled paper: full where the wall faces us, deep in the folds, with a breath of evening on top
 float h=mix(.30,1.,vHide); vec3 L=c*(.10+.80*pow(max(f,0.),1.6)+.16*up)*h*h*h*glow; L+=c*c*.10*(1.-h); L+=vec3(.05,.07,.12)*pow(max(1.-f,0.),3.)*up;
 gl_FragColor=vec4(L*1.12*(.9+.2*uBreath),uSeen);
}`}))); face.renderOrder = 8; face.frustumCulled = false; group.add(face)
  // mane, beard and the two long whiskers: silk ribbons that stream back
  yield "lists"; const RP = [], RA = [], RB = [], RI = [], ribbon = (x, y, z, dx, dy, dz, long, wide, hue) => { const b = RP.length / 3, M = 14, k = random(); for (let i = 0; i <= M; i++) for (const s of [-1, 1]) { RP.push(x, y, z); RA.push(dx, dy, dz, long); RB.push(i / M, s, wide, hue + Math.floor(k * 999)) } for (let i = 0; i < M; i++) { const a = b + i * 2; RI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  for (let i = 0; i < 64; i++) { const w = -.60 + 4.35 * (i + .5) / 64, x = Math.cos(w), y = Math.sin(w), j = random(); ribbon(x * .78, .14 + y * .72, -.42 - .2 * j, x * .95, y * .8 + .12, -.85 - .5 * j, 1.5 + 1.5 * random(), .050 + .040 * random(), i % 13 === 6 ? .9 : .10 + .58 * random()) }
  for (let i = 0; i < 15; i++) { const x = (i / 14 - .5); ribbon(x * .62, -.90, 1.05 - .3 * Math.abs(x), x * .5, -1., .05, .9 + .6 * random() - .6 * Math.abs(x), .032, .35 + .4 * random()) }
  for (const s of [-1, 1]) ribbon(s * .42, .10, 1.44, s * 1.15, .30, -.30, 3.5, .034, .75)
  yield "mane"; const rg = keep(new THREE.BufferGeometry()); rg.setAttribute("position", new THREE.Float32BufferAttribute(RP, 3)); rg.setAttribute("aGo", new THREE.Float32BufferAttribute(RA, 4)); rg.setAttribute("aBe", new THREE.Float32BufferAttribute(RB, 4)); rg.setIndex(RI)
  const mane = new THREE.Mesh(rg, keep(new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 aGo,aBe; uniform float uT,uPix; varying float vS,vE,vHue,vSh; void main(){ float s=aBe.x,k=floor(aBe.w),hue=fract(aBe.w); vec3 d=normalize(aGo.xyz); float ph=k*.37+uT*2.3;
 vec3 q=position+d*aGo.w*s+vec3(0.,-.42*s*s*step(-.5,d.y),-1.05*s*s*aGo.w*.45); q+=vec3(sin(ph-s*5.2),cos(ph*.83-s*4.4),.4*sin(ph*.7-s*4.))*.20*s*aGo.w*.55;
 vec4 w=modelMatrix*vec4(q,1.); vec3 along=normalize(mat3(modelMatrix)*(d+vec3(0.,0.,-.9*s))), view=normalize(cameraPosition-w.xyz); float big=length(modelMatrix[0].xyz), px=length(cameraPosition-w.xyz)*uPix*.8;
 w.xyz+=normalize(cross(along,view))*aBe.y*max(px,aBe.z*big*(1.-.75*s*s)); vS=s; vE=aBe.y; vHue=hue; vSh=.5+.5*sin(ph-s*5.2); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vS,vE,vHue,vSh; uniform float uSeen; void main(){ vec3 c=mix(vec3(.72,.030,.014),vec3(1.,.30,.035),smoothstep(.25,.75,vHue)); c=mix(c,vec3(.040,.20,.125),step(.85,vHue)*.9); c=mix(c,vec3(1.,.55,.20),step(.7,vHue)*step(vHue,.8)); float e=abs(vE); gl_FragColor=vec4(c*(.42+.55*vSh)*(.95-.30*vS)*(.75+.35*smoothstep(.5,.9,e)),uSeen*(1.-smoothstep(.72,1.,e))*(1.-smoothstep(.72,1.,vS))); }`}))); mane.renderOrder = 7; mane.frustumCulled = false; group.add(mane)
  const M = new THREE.Matrix4(), side = new THREE.Vector3(), up = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); let breath = 0
  return {step(dt, at, front, roll, low, vis) { group.visible = vis > .003; u.uSeen.value = vis; breath += (low - breath) * Math.min(1, dt * 1.5); u.uBreath.value = breath
    side.crossVectors(UP, front).normalize(); up.crossVectors(front, side); M.makeBasis(side, up, front); group.quaternion.setFromRotationMatrix(M); group.rotateZ(roll); group.position.copy(at); group.scale.setScalar(1.72) }}
}
