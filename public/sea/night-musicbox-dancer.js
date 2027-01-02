// The dancer of the music box: a figure of porcelain and gold on the tip of one foot, built from soft tubes. One unit is her height, her toe stands in the origin, she looks along +z.
// Every part is a row of rings [x, y, z, half width, half depth, kind]; kind: 0 porcelain, 1 gold, 2 bodice, 3 hair.
import {Numbers, normals} from "./night-pieces.js"
const spline = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
function* tube(out, rows, around, fine, flat = null) {
  const n = (rows.length - 1) * fine, start = out.at.length / 3, P = []
  for (let i = 0; i <= n; i++) { if (i % 16 === 15) yield "dancer"; const s = Math.min(rows.length - 2, Math.floor(i / fine)), t = i / fine - s, r = k => rows[Math.max(0, Math.min(rows.length - 1, k))]; P.push([0, 1, 2, 3, 4].map(k => { const v = spline(r(s - 1)[k], r(s)[k], r(s + 1)[k], r(s + 2)[k], t); return k > 2 ? Math.max(.0004, v) : v }).concat(rows[t < .5 ? s : s + 1][5] ?? 0)) }
  let sx = 1, sy = 0, sz = 0
  for (let i = 0; i <= n; i++) { if (i % 8 === 7) yield "dancer"; const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
    if (flat) { [sx, sy, sz] = flat } // the side of the ring stays across the way it runs
    let d = sx * tx + sy * ty + sz * tz; sx -= d * tx; sy -= d * ty; sz -= d * tz; d = Math.hypot(sx, sy, sz) || 1; sx /= d; sy /= d; sz /= d; const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx
    for (let j = 0; j < around; j++) { const q = j / around * 6.28318, c = Math.cos(q) * p[3], s = Math.sin(q) * p[4]; out.at.push(p[0] + sx * c + ux * s, p[1] + sy * c + uy * s, p[2] + sz * c + uz * s); out.kind.push(p[5]) } }
  for (let i = 0; i < n; i++) { if (i % 8 === 7) yield "dancer"; for (let j = 0; j < around; j++) { const a = start + i * around + j, b = start + i * around + (j + 1) % around, c = a + around, d = b + around; out.index.push(a, c, b, b, c, d) } }
}
export function* bodyGeometry(THREE, fine = 1) {
  const o = {at: new Numbers(), kind: new Numbers(), index: new Numbers()}, A = Math.round(18 * fine), F = Math.max(2, Math.round(5 * fine)), X = [1, 0, 0]
  // the leg she stands on, turned a little outward; the other drawn up, its toe at the knee
  yield* tube(o, [[.028, .500, 0, .045, .045], [.028, .44, .002, .039, .041], [.021, .36, .006, .0305, .033], [.014, .272, .010, .0215, .0235], [.011, .235, .005, .0225, .0245], [.009, .185, -.004, .0235, .0265], [.006, .12, -.003, .0145, .0165], [.004, .078, 0, .0105, .013], [.003, .052, .006, .0125, .016, 1], [.001, .024, .007, .0105, .012, 1], [0, .002, .003, .0055, .006, 1]], A, F, X)
  yield* tube(o, [[-.026, .500, 0, .045, .045], [-.055, .462, .012, .038, .039], [-.112, .425, .034, .0300, .032], [-.172, .396, .056, .0225, .0235], [-.186, .372, .060, .022, .024], [-.158, .338, .055, .0225, .025], [-.108, .298, .046, .0165, .018], [-.070, .270, .040, .0105, .0125], [-.046, .256, .038, .0125, .0145, 1], [-.020, .240, .036, .010, .011, 1], [.002, .222, .034, .004, .004, 1]], A, F, [0, 0, 1])
  // the trunk, a long soft S, and the neck
  yield* tube(o, [[0, .462, 0, .050, .044, 2], [0, .500, -.004, .064, .054, 2], [0, .535, -.004, .055, .045, 2], [.001, .572, 0, .0375, .031, 2], [.002, .607, .004, .0395, .034, 2], [.003, .645, .008, .0485, .042, 2], [.003, .672, .006, .0515, .039, 0], [.003, .699, 0, .056, .029, 0], [.003, .715, -.003, .046, .023, 0], [.003, .728, -.003, .0225, .018, 0], [.003, .748, -.001, .0150, .0150, 0], [.001, .778, .004, .0126, .0134, 0], [-.002, .808, .006, .0135, .015, 0]], A + 4, F, X)
  // the head, bent a little to one side; hair, knot, and a small crown
  const nod = (x, y, z) => { const c = Math.cos(.16), s = Math.sin(.16); return [(c * x - s * y) * 1.16 - .001, .797 + (s * x + c * y) * 1.16, z * 1.16 + .010] }
  const round = function* (rows, a = A) { yield* tube(o, rows.map(([x, y, z, w, d, k]) => [...nod(x, y, z), w * 1.16, d * 1.16, k]), a, F, X) }
  yield* round([[0, -.014, .016, .004, .004], [0, -.008, .013, .0125, .013], [0, .004, .008, .0205, .0235], [0, .021, .004, .0258, .0305], [0, .040, 0, .0265, .0325], [0, .056, -.003, .0205, .026], [0, .064, -.004, .008, .010], [0, .0655, -.004, .001, .001]])
  yield* round([[0, .006, -.020, .006, .006, 3], [0, .016, -.012, .0225, .0235, 3], [0, .034, -.0065, .0284, .0305, 3], [0, .052, -.0030, .0252, .0305, 3], [0, .066, -.009, .014, .017, 3], [0, .0700, -.010, .001, .001, 3]])
  yield* round([[0, .050, -.030, .004, .004, 3], [0, .055, -.033, .0135, .0135, 3], [0, .067, -.036, .0165, .0165, 3], [0, .079, -.038, .0115, .0115, 3], [0, .084, -.039, .001, .001, 3]])
  yield* round([[0, .0520, -.003, .0262, .0318, 1], [0, .0555, -.002, .0262, .0318, 1], [0, .0590, -.002, .0236, .0290, 1]])
  // one arm rounded above her, the other opened to the side as if it lay on the air
  yield* tube(o, [[.030, .700, -.002, .016, .017], [.054, .706, 0, .0185, .0180], [.082, .726, .006, .0148, .0155], [.117, .772, .016, .0122, .0132], [.131, .818, .024, .0102, .0112], [.126, .862, .029, .0106, .0114], [.101, .910, .033, .0088, .0095], [.073, .942, .036, .0062, .0074, 1], [.066, .949, .036, .0062, .0074, 0], [.043, .968, .037, .0048, .0098], [.018, .982, .038, .0028, .0066], [-.004, .990, .039, .0009, .0014]], Math.max(8, A - 6), F, [0, 0, 1])
  yield* tube(o, [[-.030, .700, -.002, .016, .017], [-.054, .705, 0, .0185, .0180], [-.086, .701, .010, .0148, .0155], [-.136, .688, .030, .0122, .0132], [-.178, .689, .046, .0102, .0112], [-.216, .704, .058, .0104, .0112], [-.258, .728, .070, .0084, .0092], [-.287, .743, .077, .0060, .0072, 1], [-.294, .746, .078, .0060, .0072, 0], [-.316, .753, .084, .0046, .0096], [-.340, .751, .090, .0027, .0064], [-.360, .744, .095, .0009, .0014]], Math.max(8, A - 6), F, [0, 0, 1])
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* o.at.array(), 3)); yield "dancer"; g.setAttribute("aKind", new THREE.BufferAttribute(yield* o.kind.array(), 1)); yield "dancer"; g.setIndex(new THREE.BufferAttribute(yield* o.index.array(Uint16Array), 1)); yield "dancer"; yield* normals(THREE, g); return g
}
// Layers of tulle, widest and lowest last: position holds (angle, way outward 0..1, layer 0..1)
export function* skirtGeometry(THREE, layers = 6, around = 160, out = 9) {
  const at = new Numbers(), index = new Numbers(); for (let l = 0; l < layers; l++) { const s = at.length / 3; for (let i = 0; i <= out; i++) { for (let j = 0; j <= around; j++) at.push(j / around * 6.2831853, i / out, layers > 1 ? l / (layers - 1) : 0); yield "skirt" } for (let i = 0; i < out; i++) { for (let j = 0; j < around; j++) { const a = s + i * (around + 1) + j, c = a + around + 1; index.push(a, c, a + 1, a + 1, c, c + 1) } yield "skirt" } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* at.array(), 3)); yield "skirt"; g.setIndex(new THREE.BufferAttribute(yield* index.array(Uint16Array), 1)); return g
}
// Light in her own turned room: a warm great light above and to the left behind her, a rose one from the right, blue green from below
const LIGHT = `uniform vec3 uKey; uniform float uLit;
vec3 porcelain(vec3 n, vec3 e, vec3 tone, float gloss){ float k=dot(n,uKey), w=clamp(k*.62+.38,0.,1.), rim=pow(max(1.-clamp(dot(n,e),0.,1.),0.),2.6); vec3 h=normalize(uKey+e);
  vec3 c=tone*(vec3(1.,.80,.58)*w*w*1.28+vec3(.62,.15,.20)*(.04+.20*clamp(n.x*.9+.1,0.,1.))+vec3(.02,.13,.17)*clamp(.6-n.y*.5,0.,1.)*.8);
  c+=vec3(1.,.72,.46)*rim*(.45+1.20*clamp(k+.35,0.,1.)); return c+vec3(1.,.9,.74)*pow(clamp(dot(n,h),0.,1.),gloss)*.55; }`
export const BODY_V = `attribute float aKind; varying vec3 vN,vE,vP; varying float vKind; uniform mat4 uTurn;
uniform float uTime; void main(){ vec3 b=position; float side=smoothstep(.07,.34,-b.x)*step(.64,b.y), high=smoothstep(.74,1.,b.y); b.y+=side*.030*sin(uTime*.9); b.z+=side*.020*sin(uTime*.7+1.); b.x+=high*.018*sin(uTime*.75+.6); b.z+=high*.014*sin(uTime*.6);
  vec4 p=uTurn*vec4(b,1.); vN=mat3(uTurn)*normal; vec4 w=modelMatrix*p; vE=cameraPosition-w.xyz; vP=position; vKind=aKind; gl_Position=projectionMatrix*viewMatrix*w; }`
export const BODY_F = `precision highp float; varying vec3 vN,vE,vP; varying float vKind;${LIGHT}
void main(){ vec3 n=normalize(vN), e=normalize(vE); if(dot(n,e)<0.) n=-n; float gold=1.-smoothstep(.25,.75,abs(vKind-1.)), dress=1.-smoothstep(.25,.75,abs(vKind-2.)), hair=smoothstep(2.4,2.8,vKind);
  float a=atan(vP.x,vP.z), lace=smoothstep(.86,.97,sin(a*7.+vP.y*190.)*.5+.5)*smoothstep(.3,.9,sin(vP.y*420.)*.5+.5), heart=.672+.012*cos(a*2.)*step(0.,vP.z)-.014*exp(-a*a*22.); float front=step(vP.y,.72)*step(.53,vP.y)*(1.-gold)*(1.-hair)*step(abs(vP.x),.055); dress=front*(1.-smoothstep(heart-.0012,heart+.0012,vP.y)); gold=max(gold,front*(1.-smoothstep(.0016,.0030,abs(vP.y-heart))));
  vec3 tone=vec3(.95,.85,.74); vec2 fp=vec2(vP.x+.008,vP.y-.826); float front2=step(.022,vP.z)*step(.80,vP.y)*step(vP.y,.87)*step(abs(vP.x),.03); float lips=front2*exp(-pow(abs(fp.x/.0055),2.)-pow(abs((fp.y+.006)/.0024),2.)), eyes=front2*(exp(-pow(abs((fp.x-.0125)/.0060),2.)-pow(abs((fp.y-.0165+fp.x*fp.x*30.)/.0016),2.))+exp(-pow(abs((fp.x+.0105)/.0060),2.)-pow(abs((fp.y-.0140+fp.x*fp.x*30.)/.0016),2.))); tone=mix(tone,vec3(.62,.07,.09),clamp(lips,0.,1.)*.9); tone=mix(tone,vec3(.13,.05,.05),clamp(eyes,0.,1.)*.85); tone=mix(tone,vec3(.60,.10,.17),dress); tone=mix(tone,vec3(.95,.52,.13),max(gold,dress*lace*.55)); tone=mix(tone,vec3(.20,.065,.05),hair);
  float under=smoothstep(.20,.47,vP.y)*step(vP.y,.535); vec3 c=porcelain(n,e,tone,mix(46.,20.,max(gold,hair))); c*=mix(vec3(1.),vec3(.52,.34,.36),under); gl_FragColor=vec4(c*uLit,1.); }`
export const SKIRT_V = `varying vec3 vN,vE; varying vec3 vS; uniform mat4 uTurn; uniform float uTime,uFly;
vec3 tulle(vec3 s){ float l=s.z, r=s.y, a=s.x, R=mix(.175,.285,l), f=r*r; 
  float fold=sin(a*17.+l*9.)*.55+sin(a*29.-l*5.+1.)*.45, wide=sin(a*3.+uTime*.9+l)*.5+sin(a*2.-uTime*.6)*.5;
  float rad=.045+(R-.045)*r*(1.+.035*fold*r), y=.532-.010*l+.020*r*(1.-l)-f*mix(.004,.115,l)*(1.-.45*uFly)+f*(.0105*fold+.011*wide); return vec3(sin(a)*rad,y,cos(a)*rad); }
void main(){ vec3 s=position, p=tulle(s), q=tulle(s+vec3(.02,0.,0.))-p, o=tulle(s+vec3(0.,.04,0.))-p; vN=mat3(uTurn)*normalize(cross(o,q)); vec4 w=modelMatrix*(uTurn*vec4(p,1.)); vE=cameraPosition-w.xyz; vS=s; gl_Position=projectionMatrix*viewMatrix*w; }`
export const SKIRT_F = `precision highp float; varying vec3 vN,vE,vS;${LIGHT}
void main(){ vec3 n=normalize(vN), e=normalize(vE); float face=abs(dot(n,e)); if(dot(n,e)<0.) n=-n; float r=vS.y, l=vS.z;
  float hem=smoothstep(.955,.985,r), dots=smoothstep(.80,.97,r)*smoothstep(.55,.8,sin(vS.x*64.)*.5+.5)*.5, thread=.86+.14*sin(vS.x*150.);
  vec3 tone=mix(vec3(.70,.19,.23),vec3(1.,.84,.70),r*.70+.30*(1.-l)); tone=mix(tone,vec3(1.,.60,.18),max(hem,dots)); float through=clamp(.5-dot(n,uKey)*.5,0.,1.);
  vec3 c=porcelain(n,e,tone,24.)*.80*thread+tone*vec3(1.,.55,.38)*through*.26; float a=mix(.84,.36,r)+.30*(1.-face); a=clamp(max(a,max(hem*.95,dots)),0.,.96);
  gl_FragColor=vec4(c*uLit*a,a); }`
export function* dancer(THREE, fine = 1) {
  const u = {uTurn: {value: new THREE.Matrix4()}, uTime: {value: 0}, uFly: {value: 0}, uLit: {value: 1}, uKey: {value: new THREE.Vector3(-.55, .62, -.18).normalize()}}, group = new THREE.Group(); const body = yield* bodyGeometry(THREE, fine); yield "dancer"; const skirt = yield* skirtGeometry(THREE, 6, Math.round(170 * fine), 8)
  const bm = new THREE.ShaderMaterial({uniforms: u, vertexShader: BODY_V, fragmentShader: BODY_F, side: THREE.DoubleSide, toneMapped: false, transparent: true, blending: THREE.NoBlending}), sm = new THREE.ShaderMaterial({uniforms: u, vertexShader: SKIRT_V, fragmentShader: SKIRT_F, side: THREE.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  const a = new THREE.Mesh(body, bm), b = new THREE.Mesh(skirt, sm); a.frustumCulled = b.frustumCulled = false; group.add(a, b); return {u, group, body: a, skirt: b, dispose() { body.dispose(); skirt.dispose(); bm.dispose(); sm.dispose() }}
}
