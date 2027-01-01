import {SCALE} from "./night-globe-glass.js"
import {HER} from "./night-her.js"
// The huge bare tree: limbs that divide five times, and where the many balls hang on it. Everything is laid out in the picture of the great moment:
// place(x, y, far) is the point that stands there x and y half picture-heights from the middle, so many units from the eye.
export function* grow(random, place, near) {
  let limbs = 0
  const pos = [], nor = [], tone = [], index = [], tips = []
  const tube = (points, radii, sides) => { const from = pos.length / 3; for (let i = 0; i < points.length; i++) { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = b.map((v, j) => v - a[j]), l = Math.hypot(...d) || 1; d.forEach((v, j) => d[j] = v / l); const u = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]
    let s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const k = Math.hypot(...s) || 1; s = s.map(v => v / k); const t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]]
    for (let j = 0; j < sides; j++) { const g = j / sides * 6.2832, c = Math.cos(g), e = Math.sin(g), n = [0, 1, 2].map(q => s[q] * c + t[q] * e); for (let q = 0; q < 3; q++) { pos.push(points[i][q] + n[q] * radii[i]); nor.push(n[q]) } } }
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < sides; j++) { const a = from + i * sides + j, b = from + i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides) } }
  // a limb wanders, rises, and bends down at its end under what hangs on it; in picture space: x right, y up, z towards the far
  const limb = function* (p, d, length, r, level) { if (++limbs % 24 === 0) yield "limbs"; const steps = level < 2 ? 9 : level < 4 ? 5 : 3, line = [p], radii = [r], dirs = [d]; let q = p, e = d; for (let i = 0; i < steps; i++) { const w = level ? .30 : .12; e = e.map(v => v + (random() - .5) * w); e[1] += level < 2 ? .035 : .05 - .05 * i; const l = Math.hypot(...e); e = e.map(v => v / l); q = q.map((v, j) => v + e[j] * length / steps); line.push(q); dirs.push(e); radii.push(r * (1 - .58 * (i + 1) / steps)) }
    tube(line.map(v => at(v)), radii, level < 2 ? 7 : level < 3 ? 5 : 3); if (level >= 2) tips.push({at: q, level}); if (level > 4) return
    const many = [7, 4, 3, 3, 2][level]; for (let c = 0; c < many; c++) { const k = level ? .35 + .65 * (c + .6) / many : .50 + .50 * (c + .5) / many, i = Math.min(steps, Math.round(k * steps)), a = c * 2.4 + random() * 1.1 + level, o = dirs[i], open = level ? .85 : 1.15, n = [o[0] + Math.cos(a) * open, o[1] + .28 * (random() - .2), o[2] + Math.sin(a) * open * .8], l = Math.hypot(...n); yield* limb(line[i], n.map(v => v / l), length * (level ? .58 : .50) * (.8 + .4 * random()), radii[i] * .66, level + 1) } }
  const HALF = .4142, at = ([x, y, z]) => place(x / (z * HALF), y / (z * HALF), z)
  yield* limb([10, -58, 78], [-.10, 1, 0], 72, 2.6, 0); yield* limb([-32, -88, 120], [.10, 1, 0], 112, 2.9, 0)
  // the bough right over us, from which the first ball hangs
  yield "limbs"; const bough = (list, r0, r1) => { const P = [], R = [], n = list.length - 1; for (let i = 0; i <= n * 5; i++) { const k = i / 5, j = Math.min(n - 1, Math.floor(k)), f = k - j, g = o => list[Math.max(0, Math.min(n, j + o))], c = [0, 1, 2].map(q => .5 * (2 * g(0)[q] + (g(1)[q] - g(-1)[q]) * f + (2 * g(-1)[q] - 5 * g(0)[q] + 4 * g(1)[q] - g(2)[q]) * f * f + (3 * g(0)[q] - g(-1)[q] - 3 * g(1)[q] + g(2)[q]) * f ** 3)); P.push(place(...c)); R.push(r0 + (r1 - r0) * i / (n * 5) + .006 * Math.sin(i * 2.3)) } tube(P, R, 7) }
  bough([[2.9, .62, 5.2], [1.75, .90, 5.3], [1.10, .98, 5.6], [.62, 1.02, 6.2], [.30, .935, 6.7], [.02, .945, 6.75], [-.24, .99, 7.0], [-.52, .955, 7.4], [-.80, 1.03, 7.8]], .25, .03)
  bough([[.34, .94, 6.7], [.24, .89, 6.5], [.17, .90, 6.3], [.10, .865, 6.2]], .05, .012); bough([[-.20, .985, 6.95], [-.28, .93, 6.8], [-.37, .935, 6.7], [-.44, .90, 6.6]], .038, .010); bough([[.60, 1.02, 6.2], [.50, .955, 6.0], [.455, .90, 5.9]], .05, .012)
  const thread = (a, b) => { const r = Math.max(.0055, .0006 * -a[2]); tube([a, b], [r, r * .05], 3) }, cap = (x, y, z, r) => { tube([[x, y - .05 * r, z], [x, y + .02 * r, z], [x, y + .035 * r, z], [x, y + .10 * r, z], [x, y + .11 * r, z]], [.15 * r, .135 * r, .075 * r, .06 * r, .001], 10) }
  const metal = pos.length / 3; for (const [i, [x, y, z, r]] of near.entries()) { cap(x, y + r, z, r); thread([x, y + r * 1.1, z], [x, y + r * 1.1 + (i ? 9 : .62), z]) }
  // the many
  let n0 = 0; const balls = []; for (const tip of tips) { if (++n0 % 60 === 0) yield "balls"; if (random() < (tip.level < 4 ? .5 : .24)) continue; const r = (.75 + 1.0 * random() * random()) * (tip.level < 4 ? 1.15 : .9), [x, y, z] = at(tip.at), drop = r + .4 + 1.6 * random(); balls.push([x, y - drop, z, r]); thread([x, y, z], [x, y - drop + r, z]) }
  yield "balls"; const free = (x, y, wide) => Math.hypot(x, y - .36) > .40 + wide && near.every(([, , , , sx, sy, s], i) => !i || Math.hypot(x - sx, y - sy) > s + wide * .6)
  for (let i = 0, n = 0; i < 1500 && n < 64; i++) { if (i % 100 === 99) yield "balls"; const z = 15 + 52 * random(), x = (random() - .5) * 3.4, y = (random() - .5) * 2.1, r = .7 + .6 * random(), wide = r / (z * HALF); if (!free(x, y, wide) || Math.hypot(x, (y + .48) * .8) < .30 + wide) continue; const p = place(x, y, z); balls.push([...p, r]); thread([p[0], p[1] + r, p[2]], [p[0], p[1] + r + 3 + p[2] * -.25, p[2]]); n++ }
  for (let i = 0; i < 380; i++) { const z = 80 + 170 * random(), x = (random() + random() - 1) * 2.6, y = (random() + random() - 1) * 1.15 - .05; balls.push([...place(x, y, z), .8 + 1.1 * random()]) }
  yield "balls"; const position = new Float32Array(pos); yield "lists"; const normal = new Float32Array(nor); yield "lists"
  return {position, normal, index: pos.length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index), metal, balls}
}
// The light of the balls on the bark, reckoned once; the colour says how much, the fourth value when that light goes on
export function* bark(tree, balls) {
  const {position: p, normal: n} = tree, N = p.length / 3, out = new Float32Array(N * 4), CELL = 6, bins = new Map(), key = (x, y, z) => (Math.floor(x / CELL) + 500) * 1e6 + (Math.floor(y / CELL) + 500) * 1e3 + Math.floor(z / CELL) + 500
  // every ball is put down in all the cells its light reaches, so that a place on the bark asks only the few that matter
  let laid = 0; for (const q of balls) { if (++laid % 15 === 0) yield "light"; const R = q[3] * 4.5; for (let x = q[0] - R; x < q[0] + R + CELL; x += CELL) for (let y = q[1] - R; y < q[1] + R + CELL; y += CELL) for (let z = q[2] - R; z < q[2] + R + CELL; z += CELL) { const k = key(x, y, z), l = bins.get(k); if (l) l.push(q); else bins.set(k, [q]) } }
  for (let i = 0; i < N; i++) { if (i % 700 === 0) yield "light"; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], l = bins.get(key(x, y, z)); if (!l) continue; let r = 0, g = 0, b = 0, when = 0, sum = 1e-4
    for (const q of l) { const dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, d2 = dx * dx + dy * dy + dz * dz, R2 = q[3] * q[3]; if (d2 > R2 * 20) continue; const k = R2 / (d2 + .1) * Math.max(.06, .25 + .75 * (dx * n[i * 3] + dy * n[i * 3 + 1] + dz * n[i * 3 + 2]) / Math.sqrt(d2)) * (1 - d2 / (R2 * 20)); r += q[4][0] * k; g += q[4][1] * k; b += q[4][2] * k; when += q[5] * k; sum += k }
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = when / sum }
  return out
}
export const TREE_VERT = `attribute vec4 aLight; attribute float aSink; uniform float uWave,uAway; varying vec3 vN,vW,vL,vB; varying float vFar,vSink; void main(){ vSink=smoothstep(0.,.42,uAway); vec3 pos=position; pos.y-=7.*aSink*vSink; vB=pos/${SCALE}.; vN=normal; vW=pos-cameraPosition; vL=aLight.rgb*smoothstep(0.,.6,uWave-aLight.a); vec4 m=viewMatrix*vec4(pos,1.); vFar=-m.z/${SCALE}.; gl_Position=projectionMatrix*m; }`
export const TREE_FRAG = HER + `uniform vec3 uFog; uniform float uWave,uOpen,uAway,uCap; varying vec3 vN,vW,vL,vB; varying float vFar,vSink;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
vec3 bark(vec2 q){ return vec3(noise(q)+.5*noise(q*2.3),noise(q+.3)-noise(q-.3),noise(q+vec2(0.,.4))-noise(q-vec2(0.,.4))); }
void main(){ float vis=max(max(uOpen,uCap),smoothstep(0.,.05,uAway)); if(vis<.01) discard; vec3 V=-normalize(vW); vec2 q0=vec2(vB.x+vB.z*.7,vB.y); vec3 b0=vFar<14.?bark(q0*vec2(4.,26.)):vec3(0.), b1=vFar>10.?bark(q0*vec2(2.2,.35)):vec3(0.), b=mix(b0,b1,smoothstep(10.,14.,vFar)); float g=b.x; vec3 N=normalize(vN+.9*vec3(b.yz,0.)); float f=1.-max(dot(N,V),0.); vec3 c=(vec3(.0075,.009,.016)*(.6+.4*N.y)+vL*vec3(.40,.30,.27)+her(vB,N)*vec3(.30,.26,.22))*(.35+.8*g)+vec3(.05,.10,.14)*f*f*(.25+.75*max(N.y,0.)); float k=1.-exp(-max(vFar-14.,0.)*.0060); c=mix(c,uFog*.55,k*.50)*(.55+.62*g)*(.35+.65*smoothstep(0.,2.4,uWave)); c*=1.-.93*vSink*(1.-uCap); gl_FragColor=vec4(c*vis,vis); }` // the branches sink into the dark first; the one cap stays
