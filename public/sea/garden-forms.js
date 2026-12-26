// The plants. Each form is built three times from the same plan: asleep, half way and awake. The points match one to one,
// so the shader can pass smoothly between them. Units: about 1 tall, standing on the origin, growing along +y.
//
// form(m, q, o, v)  m = Mesh to fill | q = detail (0 far, 1 middle, 2 close) | o = 0 asleep .. 1 awake | v = variant number
// Per point: k = (t: 0 root..1 tip, tip: 0..1 how much it glows, thin: 0 rock..1 petal, ao: 0..1 open to the light), part = 0..1 per limb
const TAU = Math.PI * 2, GOLD = 2.39996323
const {sin, cos, sqrt, abs, max, min, floor, exp, pow} = Math
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const side = d => unit(cross(d, abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]))
const polar = (tilt, turn) => [sin(tilt) * cos(turn), cos(tilt), sin(tilt) * sin(turn)]
const steer = (d, tilt, turn) => { const a = side(d), b = cross(d, a); return unit(add(add([d[0] * cos(tilt), d[1] * cos(tilt), d[2] * cos(tilt)], a, sin(tilt) * cos(turn)), b, sin(tilt) * sin(turn))) }

export class Mesh {
  constructor() { this.p = []; this.k = []; this.part = []; this.i = [] }
  get n() { return this.p.length / 3 }
  v(p, t, tip, thin, ao, part) { this.p.push(p[0], p[1], p[2]); this.k.push(t, tip, thin, ao); this.part.push(part); return this.n - 1 }
  tri(a, b, c) { this.i.push(a, b, c) }
  // A round limb along points P with radii R. k(s) gives [t, tip, thin, ao] at s = 0..1. The end closes as a dome.
  tube(P, R, sides, k, part = 0, dome = 1) {
    const n = P.length, first = this.n
    let a
    const ring = (c, d, r, s) => { a = unit(add(a, d, -dot(a, d))); const b = cross(d, a), kk = k(s); for (let j = 0; j < sides; j++) { const w = j / sides * TAU; this.v(add(add(c, a, cos(w) * r), b, sin(w) * r), ...kk, part) } }
    let d = unit(add(P[1], P[0], -1)); a = side(d)
    for (let i = 0; i < n; i++) { d = unit(add(P[min(n - 1, i + 1)], P[max(0, i - 1)], -1)); ring(P[i], d, R[i], i / (n - 1)) }
    let rings = n; const end = P[n - 1], r = R[n - 1]
    if (dome > 1) { ring(add(end, d, r * .6), d, r * .8, 1); rings++ }
    const top = this.v(add(end, d, r * (dome ? 1 : .05)), ...k(1), part)
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const x = first + i * sides + j, y = first + i * sides + (j + 1) % sides; this.tri(x, x + sides, y); this.tri(y, x + sides, y + sides) }
    for (let j = 0; j < sides; j++) this.tri(first + (rings - 1) * sides + j, top, first + (rings - 1) * sides + (j + 1) % sides)
  }
  // f(u,v) -> [point, t, tip, thin, ao]. wrap joins u = 1 to u = 0.
  sheet(nu, nv, f, part = 0, wrap = false) {
    const first = this.n, w = nu + (wrap ? 0 : 1)
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) this.v(...f(i / nu, j / nv), part)
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * w + i, b = first + j * w + (i + 1) % w; this.tri(a, a + w, b); this.tri(b, a + w, b + w) }
  }
  ball(c, r, nu, nv, k, part, squash = 1) { this.sheet(nu, nv, (u, v) => { const a = u * TAU, b = v * Math.PI; return [[c[0] + sin(b) * cos(a) * r, c[1] + cos(b) * r * squash, c[2] + sin(b) * sin(a) * r], ...k(v)] }, part, true) }
  spike(a, b, r, k0, k1, part) { const d = unit(add(b, a, -1)), x = side(d), y = cross(d, x), f = this.n; for (let j = 0; j < 3; j++) this.v(add(add(a, x, cos(j * TAU / 3) * r), y, sin(j * TAU / 3) * r), ...k0, part); const e = this.v(b, ...k1, part); for (let j = 0; j < 3; j++) this.tri(f + j, e, f + (j + 1) % 3) }
  normals() { // smooth, weighted by area. Seams of wrapped shapes are already joined
    const {p, i} = this, n = new Float32Array(p.length)
    for (let f = 0; f < i.length; f += 3) { const a = i[f] * 3, b = i[f + 1] * 3, c = i[f + 2] * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const e of [a, b, c]) { n[e] += x; n[e + 1] += y; n[e + 2] += z } }
    for (let e = 0; e < n.length; e += 3) { const l = Math.hypot(n[e], n[e + 1], n[e + 2]) || 1; n[e] /= l; n[e + 1] /= l; n[e + 2] /= l }
    return n
  }
}
const pick = (q, far, middle, close) => [far, middle, close][q]
const line = (n, f) => Array.from({length: n + 1}, (_, i) => f(i / n))

// Antler coral: blunt forking arms.
function antler(m, q, o, v) {
  const seg = pick(q, 1, 2, 5), sides = pick(q, 3, 6, 11), depth = 3
  const grow = (p, d, len, r, level, id, t0) => {
    const t1 = t0 + (1 - t0) * (level === depth ? 1 : .36), bend = steer(d, .5 * (hash(id, v, 1) - .3), hash(id, v, 2) * TAU), P = [p]
    for (let i = 1; i <= seg; i++) P.push(add(P[i - 1], unit(add(d, bend, i / seg * .7)), len / seg))
    const last = level === depth, r1 = last ? r * .8 : r * .8
    m.tube(P, P.map((_, i) => mix(r, r1, i / seg) * (last && i === seg ? 1.08 : 1)), sides, s => { const t = mix(t0, t1, s); return [t, last ? ss(.35, 1, s) : 0, .25 + .5 * t, mix(.25, 1, min(1, t * 1.5))] }, hash(id, 9), q === 2 ? 2 : 1)
    if (last) return
    const kids = level === 0 ? 3 : 2, end = P[seg], dir = unit(add(end, P[seg - 1], -1)), turn = hash(id, v, 3) * TAU
    for (let c = 0; c < kids; c++) grow(add(end, dir, -r1 * .5), unit(add(steer(dir, (.42 + .3 * hash(id, c, v)) * mix(.45, 1, o), turn + c / kids * TAU), [0, 1, 0], .22)), len * (.74 + .2 * hash(id, c, 5)), r1 * .86, level + 1, id * 4 + c + 1, t1)
  }
  for (let s = 0; s < 3; s++) grow([.05 * cos(s * 2.1), -.05, .05 * sin(s * 2.1)], polar((.35 + .3 * hash(s, v, 7)) * mix(.6, 1, o), s * TAU / 3 + v), .3, .062, 0, s + 1, 0)
}
// Sea fan: a flat tree that grows toward free space, so the net fills evenly and never crosses itself.
const fans = new Map()
function fanPlan(v) {
  if (fans.has(v)) return fans.get(v)
  const food = [], node = [{x: 0, y: 0, up: -1, kids: 0}]
  for (let i = 0; food.length < 620 && i < 6000; i++) { const x = (hash(i, v, 1) - .5) * 1.3, y = hash(i, v, 2) * 1.02 + .1, a = Math.atan2(x, y); if (Math.hypot(x / .62, (y - .56) / .47) < 1 + .1 * sin(a * 5 + v * 3) + .06 * sin(a * 13)) food.push([x, y]) }
  for (let i = 1; i < 5; i++) node.push({x: .01 * sin(i + v), y: i * .035, up: i - 1, kids: 0})
  for (let round = 0; round < 90 && food.length; round++) { const pull = new Map()
    for (let f = food.length - 1; f >= 0; f--) { let best = -1, d = 9; for (let j = 0; j < node.length; j++) { const e = Math.hypot(food[f][0] - node[j].x, food[f][1] - node[j].y); if (e < d) { d = e; best = j } }
      if (d < .032) { food.splice(f, 1); continue } const g = pull.get(best) ?? [0, 0]; g[0] += (food[f][0] - node[best].x) / d; g[1] += (food[f][1] - node[best].y) / d; pull.set(best, g) }
    for (const [j, g] of pull) { const l = Math.hypot(...g); if (l < .05 || node[j].kids > 2) continue; node[j].kids++; node.push({x: node[j].x + g[0] / l * .03, y: node[j].y + g[1] / l * .03, up: j, kids: 0}) } }
  const load = node.map(() => 1); for (let i = node.length - 1; i > 0; i--) load[node[i].up] += load[i]
  const next = node.map(() => []); for (let i = 1; i < node.length; i++) next[node[i].up].push(i)
  const limbs = [], open = [[0, null]]
  while (open.length) { let [i, from] = open.pop(); const c = from === null ? [] : [from]; for (;;) { c.push(i); const k = next[i].slice().sort((a, b) => load[b] - load[a]); for (const e of k.slice(1)) open.push([e, i]); if (!k.length) break; i = k[0] } if (c.length > 1) limbs.push(c) }
  const plan = {node, load, limbs}; fans.set(v, plan); return plan
}
function fan(m, q, o, v) {
  const {node, load, limbs} = fanPlan(v), curl = mix(5.2, .5, o), tight = mix(.62, 1, o)
  const at = i => { const {x, y} = node[i], w = x * tight, l = Math.hypot(x, y); return [sin(w * curl) / curl, y * mix(.9, 1, o), (1 - cos(w * curl)) / curl + .06 * sin(y * 5 + v) + .03 * sin(x * 9)] }
  limbs.forEach((c, id) => { if (q < 2 && c.length < pick(q, 5, 3)) return
    const keep = c.filter((_, i) => i === 0 || i === c.length - 1 || i % pick(q, 5, 3, 1) === 0), P = keep.map(at); if (P.length < 2) return
    const fat = pick(q, 1.9, 1.35, 1)
    m.tube(P, keep.map(i => (.0034 + .0016 * pow(load[i], .5)) * fat), q === 2 ? 5 : 3, s => { const i = keep[Math.round(s * (keep.length - 1))], t = clamp(node[i].y * .9 + abs(node[i].x) * .4); return [t, ss(40, 1, load[i]) * ss(.25, .9, t), .85, mix(.4, 1, t)] }, hash(id, v)) })
}
// Lamp lily (ours): nodding buds that lift and open around a lamp.
function lily(m, q, o, v) {
  for (let c = 0; c < 4; c++) { const a = c * GOLD + v, h = (1 - c * .17) * mix(.82, 1, o), out = .1 + .1 * c, seg = pick(q, 4, 8, 14), P = []
    let p = [cos(a) * .03, -.04, sin(a) * .03]; P.push(p)
    for (let s = 1; s <= seg; s++) { const x = s / seg; p = add(p, polar(out * 1.4 * x + mix(2.1, .35, o) * ss(.6, 1, x), a), h * .72 / seg); P.push(p) }
    m.tube(P, P.map((_, s) => mix(.017, .0095, s / seg)), pick(q, 3, 5, 8), s => [s * .6, 0, .6, mix(.3, 1, s)], hash(c, v))
    const d = unit(add(P[seg], P[seg - 1], -1)), x = side(d), y = cross(d, x), size = .27 - c * .025, petals = 8
    m.ball(add(P[seg], d, size * .3), size * mix(.13, .2, o), pick(q, 5, 8, 14), pick(q, 3, 5, 9), () => [.02, 0, .3, .55], .5, .8)
    for (let e = 0; e < petals; e++) { const b = e / petals * TAU + (e % 2) * .06, lay = e % 2 ? 1 : .84
      m.sheet(pick(q, 2, 4, 7), pick(q, 3, 6, 11), (u, w) => { const s = (u - .5) * 2, ang = mix(.95 - 1.45 * w, 1.05 + .42 * w * w, o), l = w * size * lay * mix(.95, 1.15, o), wd = .60 * pow(sin(min(1, .1 + w * .86) * Math.PI), .6), g = b + s * wd * mix(.95, .8, o)
        const rr = .013 + (o * sin(.55 + .55 * w) + (1 - o) * .42 * sin(w * 2.9)) * l * 1.0, ax = l * cos(ang * .72) + s * s * .02 * o + (1 - o) * l * .25
        return [add(add(add(P[seg], d, ax), x, cos(g) * rr), y, sin(g) * rr), .55 + .45 * w, ss(.75, 1, w) * .8 + .25 * ss(.4, 0, abs(s)) * w, 1, mix(.55, 1, w)] }, e / petals) } }
}
// Rain parasol (ours): ribs that spring outward and let down strings of light.
function parasol(m, q, o, v) {
  const seg = pick(q, 4, 8, 14), ribs = 11, H = mix(.78, .86, o)
  m.tube(line(seg, y => [.05 * sin(y * 3 + v) * y, y * H - .04, .02 * y]), line(seg, y => mix(.03, .016, y)), pick(q, 4, 6, 9), s => [s * .5, 0, .5, mix(.3, 1, s)], 0)
  const top = [.05 * sin(3 + v), H - .04, .02]
  for (let i = 0; i < ribs; i++) { const a = i / ribs * TAU + v, len = .46 + .12 * hash(i, v); let p = top; const P = [p]
    for (let s = 1; s <= seg; s++) { const x = s / seg; p = add(p, polar(mix(.1 + .12 * x, .75 + 1.35 * x * x, o), a), len * mix(.6, 1, o) / seg); P.push(p) }
    m.tube(P, P.map((_, s) => mix(.011, .0045, s / seg) * pick(q, 1.6, 1.2, 1)), pick(q, 3, 4, 8), s => [.5 + s * .3, 0, .8, 1], i / ribs)
    for (let g = 0; g < 2; g++) { const e = P[g ? seg : max(1, floor(seg * .62))], drop = (.17 + .2 * hash(i, g, v)) * mix(.12, 1, o), beads = 5
      if (q) m.tube([e, add(e, [0, -1, 0], drop)], [.0022, .0022], 3, s => [.8 + .2 * s, .2, 1, 1], i / ribs, 0)
      for (let b = 1; b <= beads; b++) { if (!q && b % 2) continue; m.ball(add(e, [0, -1, 0], drop * b / beads), (.005 + .0017 * b) * mix(.7, 1.1, o) * pick(q, 1.7, 1.15, 1), pick(q, 3, 5, 9), pick(q, 2, 3, 7), () => [.8 + .04 * b, 1.6, 1, 1], i / ribs, 1.2) } } }
}
// Spark globe (ours): a ball of hairs, each holding one light.
function globe(m, q, o, v) {
  const n = pick(q, 40, 90, 190), c = [.04 * sin(v), .66, 0], R = mix(.13, .31, o)
  m.tube(line(4, y => [c[0] * y, y * .6 - .04, .03 * sin(y * 3)]), [.028, .02, .018, .018, .03], pick(q, 3, 6, 9), s => [s * .5, 0, .5, mix(.3, 1, s)], 0)
  m.ball(c, .065, pick(q, 5, 8, 14), pick(q, 3, 5, 9), () => [.6, .35, .8, .6], .2)
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = sqrt(1 - y * y), a = i * GOLD, d = [cos(a) * r, y, sin(a) * r], l = R * (.82 + .25 * hash(i, v)), e = add(c, d, l)
    m.spike(add(c, d, .05), e, pick(q, .008, .0055, .0036), [.6, 0, .9, .6], [.9, .4, 1, 1], hash(i, 2)); m.ball(e, .0098 * pick(q, 1.7, 1.25, 1), pick(q, 3, 4, 6), pick(q, 2, 3, 4), () => [1, 1.5, 1, 1], hash(i, 2)) }
}
export const FORMS = {lily}

// One form at one detail: three poses packed for the graphics card.
export function buildForm(THREE, form, q, v) {
  const poses = [0, .5, 1].map(o => { const m = new Mesh(); form(m, q, o, v); return m }), last = poses[2], n = last.n
  if (poses.some(m => m.n !== n)) throw Error("The poses of " + form.name + " do not match")
  const g = new THREE.InstancedBufferGeometry()
  poses.forEach((m, i) => { const nn = m.normals(), packed = new Int8Array(n * 4); for (let j = 0; j < n; j++) { for (let c = 0; c < 3; c++) packed[j * 4 + c] = Math.round(nn[j * 3 + c] * 127); packed[j * 4 + 3] = Math.round(m.part[j] * 127) }
    g.setAttribute(i === 2 ? "position" : "p" + i, new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute("n" + i, new THREE.BufferAttribute(packed, 4, true)) })
  g.setAttribute("k", new THREE.BufferAttribute(new Uint8Array(last.k.map((x, i) => i % 4 === 1 ? min(255, x * 100) : x * 255)), 4, true)) // tip light is stored at 100 per unit, since it may pass 1
  g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(last.i), 1) : new THREE.BufferAttribute(new Uint16Array(last.i), 1))
  return g
}

export function growPlants(THREE, look, room) {
  const {g, buffer} = look, b = new THREE.InstancedInterleavedBuffer(new Float32Array(room * 12), 12)
  b.setUsage(THREE.DynamicDrawUsage)
  if (buffer) {
    b.array.set(buffer.array)
    // Three releases only the attributes still attached at disposal. All three
    // instance fields share one buffer. The form and its index belong to both
    // the visible plants and their shadows, so keep them out of this disposal.
    const {attributes, index} = g
    g.attributes = {iPos: attributes.iPos}; g.index = null
    try { g.dispose() } finally { g.attributes = attributes; g.index = index }
  }
  look.buffer = b; look.room = room
  for (const [i, name] of ["iPos", "iTurn", "iMeta"].entries()) g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, 4, i * 4))
  delete g._maxInstanceCount // Three r160 keeps the capacity from the first binding
}

export {mix, ss, add, cross, unit, side, polar, pick, line, GOLD, TAU}
