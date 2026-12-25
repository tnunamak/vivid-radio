// One unicorn, a long way off, galloping on nothing. It is modelled as a solid (soft joined volumes), skinned once into a mesh
// when the playroom is made, and run by the vertex shader. Mane and tail are bundles of long locks that trail in the current.
const TAU = Math.PI * 2
// Everything is in body lengths: forward is +x, up +y. Each part is a tapered rod [ax,ay,az, bx,by,bz, ra, rb]; limbs carry a number so that they can bend.
const RODS = [
  [-.42, .06, 0, .02, .02, 0, .235, .215], [.02, .02, 0, .42, .07, 0, .215, .235], // barrel
  [-.50, .10, 0, -.40, .02, 0, .20, .22], [.44, .10, 0, .52, .02, 0, .20, .17], // croup, chest
  [.46, .16, 0, .70, .52, 0, .175, .115], [.70, .52, 0, .80, .72, 0, .115, .095], // neck
  [.80, .72, 0, .90, .70, 0, .110, .098], [.90, .70, 0, 1.10, .53, 0, .088, .050], [1.08, .55, 0, 1.13, .50, 0, .055, .050], // head, nose, muzzle
  [.77, .80, .05, .755, .93, .075, .032, .008], [.77, .80, -.05, .755, .93, -.075, .032, .008], // ears
]
// hip, knee, ankle, hoof for each leg: [x, y, z, knee dx, dy, ankle dx, dy, hoof dx, dy], thick
const LEGS = [[.42, -.06, .12, .04, -.30, -.03, -.27, .06, -.09], [.42, -.06, -.12, .04, -.30, -.03, -.27, .06, -.09], [-.44, -.04, .13, -.02, -.30, -.13, -.25, .07, -.11], [-.44, -.04, -.13, -.02, -.30, -.13, -.25, .07, -.11]]
export function createUnicorn(ctx, uniforms, head) {
  const {THREE, quality} = ctx, rods = RODS.map(r => [...r, -1, 0])
  LEGS.forEach((l, n) => { const back = n > 1, [x, y, z, a, b, c, d, e, f] = l, K = [x + a, y + b, z * .92], A = [K[0] + c, K[1] + d, z * .9], H = [A[0] + e, A[1] + f, z * .9]; rods.push([x, y + .04, z * .75, ...K, back ? .165 : .125, back ? .070 : .062, n, 0], [...K, ...A, back ? .064 : .056, .036, n, 1], [...A, ...H, .038, .036, n, 2], [H[0], H[1], H[2], H[0] + .035, H[1] - .055, H[2], .038, .058, n, 3]) })
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
  const rod = (r, x, y, z) => { const bx = r[3] - r[0], by = r[4] - r[1], bz = r[5] - r[2], px = x - r[0], py = y - r[1], pz = z - r[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))), u = px - bx * t, v = py - by * t, w = pz - bz * t; return Math.sqrt(u * u + v * v + w * w) - r[6] - (r[7] - r[6]) * t }
  const solid = (x, y, z) => { let d = 9; for (const r of rods) d = smin(d, rod(r, x, y, z), r[8] < 0 ? .10 : .055); return d }
  // Surface nets: one point in every cell the skin passes through, joined to its neighbours.
  const step = quality.name === "phone" ? .040 : .030, lo = [-.78, -.92, -.36], N = [Math.ceil(2.0 / step), Math.ceil(1.95 / step), Math.ceil(.72 / step)], [nx, ny, nz] = N, f = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k)
  const B = 5, wide = B * step * .9 // whole blocks that lie clear of the skin need no closer look
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) { const mid = solid(lo[0] + (I + B / 2) * step, lo[1] + (J + B / 2) * step, lo[2] + (K + B / 2) * step), all = Math.abs(mid) > wide
    for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) f[at(i, j, k)] = all ? mid : solid(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step) }
  const point = new Int32Array(nx * ny * nz).fill(-1), P = [], G = [], L = [], ix = [], leg = (x, y, z) => { let best = 9, n = -1, part = 0; for (const r of rods) { const d = rod(r, x, y, z); if (d < best) { best = d; n = r[8]; part = r[9] } } return [n, part] }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, many = 0; const v = (a, b, c) => f[at(i + a, j + b, k + c)]
    for (let e = 0; e < 12; e++) { const d = e >> 2, u = e & 1, w = e >> 1 & 1, A = d === 0 ? [0, u, w] : d === 1 ? [u, 0, w] : [u, w, 0], B = A.slice(); B[d] = 1; const a = v(...A), b = v(...B); if (a < 0 !== b < 0) { const t = a / (a - b); sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; many++ } }
    if (!many) continue; const x = lo[0] + (i + sx / many) * step, y = lo[1] + (j + sy / many) * step, z = lo[2] + (k + sz / many) * step, h = .012; point[at(i, j, k)] = P.length / 3; P.push(x, y, z)
    const gx = solid(x + h, y, z) - solid(x - h, y, z), gy = solid(x, y + h, z) - solid(x, y - h, z), gz = solid(x, y, z + h) - solid(x, y, z - h), l = Math.hypot(gx, gy, gz) || 1; G.push(gx / l, gy / l, gz / l); const [n, part] = leg(x, y, z); L.push(n < 0 && y < -.12 && Math.abs(z) > .03 ? (x > 0 ? 0 : 2) + (z > 0 ? 0 : 1) : n, part)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = f[at(i, j, k)] < 0
    const quad = (b, p, q, r, s) => { if (a === b) return; p = point[p]; q = point[q]; r = point[r]; s = point[s]; if (Math.min(p, q, r, s) < 0) return; ix.push(p, q, r, p, r, s) }
    quad(f[at(i + 1, j, k)] < 0, at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)); quad(f[at(i, j + 1, k)] < 0, at(i - 1, j, k - 1), at(i, j, k - 1), at(i, j, k), at(i - 1, j, k)); quad(f[at(i, j, k + 1)] < 0, at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)) }
  const kind = Array(P.length / 3).fill(0), extra = Array(P.length).fill(0)
  // horn: a drawn-out twist of pearl
  const strip = (n, m, make) => { const o = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) make(i / n, j / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) } }
  strip(40, 10, (t, v) => { const a = v * TAU, r = .030 * (1 - t * .96) * (1 + .16 * Math.sin(a * 2 - t * 46)), d = [.50, .866], x = .925 + d[0] * t * .52, y = .775 + d[1] * t * .52; P.push(x - d[1] * Math.cos(a) * r, y + d[0] * Math.cos(a) * r, Math.sin(a) * r); G.push(-d[1] * Math.cos(a), d[0] * Math.cos(a), Math.sin(a)); L.push(-1, 0); kind.push(1); extra.push(t, v, 0) })
  // locks: the shader draws them out from their roots
  const locks = quality.name === "phone" ? 34 : 64
  for (let n = 0; n < locks; n++) { const h = (n * .618034) % 1, tail = n % 5 < 2, u = (n + .5) / locks, z = ((n * .7549) % 1 - .5) * (tail ? .05 : .07), x = tail ? -.665 : .52 + .28 * u + .10 * Math.max(0, u - .8) * 5 * .6, y = tail ? .16 + .03 * h : .42 + .44 * u
    strip(quality.name === "phone" ? 9 : 16, 2, (t, v) => { P.push(x, y, z); G.push(0, 0, 1); L.push(-1, 0); kind.push(tail ? 3 : 2); extra.push(t, v * 2 - 1, h) }) }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(G, 3)); g.setAttribute("iLeg", new THREE.Float32BufferAttribute(L, 2)); g.setAttribute("iPart", new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute("iLock", new THREE.Float32BufferAttribute(extra, 3)); g.setIndex(ix)
  const at3 = {value: new THREE.Vector3()}, way = {value: new THREE.Vector3(1, 0, 0)}, size = {value: 0}, run = {value: 0}
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...uniforms, uAt: at3, uWay: way, uSize: size, uRun: run}, vertexShader: /* glsl */`
uniform vec3 uAt,uWay; uniform float uSize,uRun,uTime; attribute vec2 iLeg; attribute float iPart; attribute vec3 iLock; varying vec3 vP,vN,vQ,vK; varying float vPart;
vec2 spin(vec2 p,vec2 o,float a){p-=o; float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y)+o;}
void body(inout vec3 p,inout vec3 n){
  float r=uRun; if(iLeg.x>-.5){ // each leg swings from the hip, folds at the knee as it comes forward, and flicks at the ankle
    bool back=iLeg.x>1.5; float ph=r+(back?2.6:0.)+mod(iLeg.x+.1,2.)*.55; vec2 hip=back?vec2(-.44,-.02):vec2(.42,-.04),knee=hip+(back?vec2(-.02,-.32):vec2(.04,-.32)),ank=knee+(back?vec2(-.13,-.25):vec2(-.03,-.27));
    float sw=(back?-.10:.12)+.80*sin(ph),fold=.95*max(cos(ph),0.)+.12,low=smoothstep(hip.y+.10,hip.y-.16,p.y),k=smoothstep(knee.y+.06,knee.y-.06,p.y),a=smoothstep(ank.y+.03,ank.y-.04,p.y);
    float f=(back?1.15:-1.45)*fold; p.xy=spin(p.xy,ank,a*f*.55); n.xy=spin(n.xy,vec2(0.),a*f*.55); p.xy=spin(p.xy,knee,k*f*(back?1.:1.)); n.xy=spin(n.xy,vec2(0.),k*f); p.xy=spin(p.xy,hip,low*sw); n.xy=spin(n.xy,vec2(0.),low*sw); }
  float nod=.10*sin(r+.6)*smoothstep(.35,.7,p.x+p.y*.5); p.xy=spin(p.xy,vec2(.46,.16),nod); n.xy=spin(n.xy,vec2(0.),nod); float bend=.07*sin(r+1.2)*p.x; p.y+=.05*sin(r*1.)-abs(p.x)*.05*cos(r+.4); p.xy=spin(p.xy,vec2(0.),.10*sin(r-.5)); n.xy=spin(n.xy,vec2(0.),.10*sin(r-.5));
}
void main(){
  vec3 p=position,n=normal; vPart=iPart; vK=iLock; vQ=position;
  if(iPart>1.5){ float t=iLock.x,h=iLock.z,tail=step(2.5,iPart),l=mix(.55,1.05,tail)*(.75+.5*h); body(p,n); float w=uRun*.9-t*4.+h*2.5;
    vec3 d=mix(vec3(-.86,.10+.22*h,0.),vec3(-.95,.30*(1.-1.6*t),0.),tail); p+=d*l*t+vec3(0.,.10*sin(w)+.05*sin(w*2.3+h*9.),(h-.5)*.34*t+.07*sin(w*1.3+h*5.))*t*l*1.3; p.y-=.22*t*t*l*(1.-tail*.2)-.10*sin(t*3.1)*l;
    float wide=(mix(.040,.055,tail))*sin(pow(min(t+.06,1.),.6)*3.0)*(1.1-.4*t); vec3 u=normalize(vec3(.25*sin(w),1.,.8*cos(w*.8+h*6.))); p+=u*wide*iLock.y; n=normalize(cross(u,d)+u*iLock.y*.6); }
  else body(p,n);
  vec3 F=normalize(uWay),S=normalize(cross(F,vec3(0.,1.,0.))),U=cross(S,F); mat3 M=mat3(F,U,S); vP=uAt+M*p*uSize; vN=M*n; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`, fragmentShader: head + /* glsl */`
varying vec3 vP,vN,vQ,vK; varying float vPart;
void main(){
  if(worldOf(vP)<.5)discard; vec3 d=vP-cameraPosition; float D=length(d); vec3 rd=d/D,N=normalize(vN); if(dot(N,rd)>0.)N=-N; float nv=clamp(-dot(N,rd),0.,1.); vec3 c=vec3(1.08,1.10,1.20),L=vQ;
  c=mix(c,vec3(.62,.42,.62),smoothstep(-.60,-.86,L.y)*step(vPart,.5)*.8); c=mix(c,vec3(.95,.56,.60),smoothstep(1.02,1.14,L.x)*step(vPart,.5)*.6); c*=.95+.10*vn(L*9.); if(uWhite>.5&&vPart<.5)c*=mix(vec3(.70,.55,.86),vec3(.96,.80,.90),smoothstep(-.4,.5,L.y));
  if(vPart<.5){float eye=length(vec3(L.x-.905,L.y-.705,abs(L.z)-.088)); c=mix(c,vec3(.03,.02,.06),smoothstep(.034,.024,eye));}
  else if(vPart<1.5)c=mix(vec3(1.,.72,.26),vec3(1.,.94,.80),.5+.5*sin(vK.y*12.566-vK.x*46.));
  else{float k=fract(vK.z*1.0+vK.x*.25); c=.55+.45*cos(6.2832*(k+vec3(.0,.36,.66))); c=mix(c*c,vec3(1.,.93,.88),.18+.25*vK.x); c*=.82+.30*sin(vK.y*7.+vK.z*30.);}
  vec3 lit=roomLit(c,N,rd,1.,.35+.65*clamp(N.y+.6,0.,1.),.25)*1.06; lit+=roomFar(reflect(rd,N))*.10*pow(1.-nv,3.)+vec3(1.,.75,.5)*pow(1.-nv,3.)*max(dot(N,sunDir())+.3,0.)*.5; lit+=c*uRoomPulse*.12*step(1.5,vPart);
  vec3 col=roomSeen(lit,rd,D*.62); if(uWorld<.5)col=toRoom(col,rd,gateHit(rd)); gl_FragColor=vec4(col,1.);
}`})); mesh.frustumCulled = false; mesh.renderOrder = -59; mesh.userData.shadow = false; mesh.visible = false
  return {mesh, at: at3.value, way: way.value, size, run, triangles: ix.length / 3, dispose() { g.dispose(); mesh.material.dispose() }}
}
