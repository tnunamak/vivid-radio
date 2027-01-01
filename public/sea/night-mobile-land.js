// The pieces of land that hang on the mobile: five seasons, and the garden we stand in. All built by rule, merged, coloured by corner.
import {Numbers} from "./night-pieces.js"
const fract = x => x - Math.floor(x), hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453)
const LAMP = [1, .56, .2]

// Many small solid things in one mesh. glow: shines by itself; sway: how far the corner bends in the wind.
export class Kit {
  constructor(THREE) { this.THREE = THREE; this.pos = new Numbers(); this.nor = new Numbers(); this.col = new Numbers(); this.more = new Numbers(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.n = 0 }
  add(geo, at, size, color, {turn = [0, 0, 0], glow = 0, sway = 0, rough = 0, round = false} = {}) {
    const {THREE} = this, g = geo.index ? geo.toNonIndexed() : geo
    if (rough) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + rough * (hash(Math.round(x * 40) + Math.round(y * 40) * 1.7 + Math.round(z * 40) * 3.1 + this.n) - .5); p.setXYZ(i, x * k, y * k, z * k) } if (!round) g.computeVertexNormals() }
    this.m.compose(new THREE.Vector3(...at), this.q.setFromEuler(this.e.set(...turn)), new THREE.Vector3(...size)); g.applyMatrix4(this.m)
    const p = g.attributes.position, n = g.attributes.normal, v = .9 + .2 * hash(++this.n * 3.3)
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(color[0] * v, color[1] * v, color[2] * v); this.more.push(glow, typeof sway === "function" ? sway(p.getX(i), p.getY(i), p.getZ(i)) : sway) }
    g.dispose(); if (g !== geo) geo.dispose(); return this
  }
  tri(a, b, c, ca, cb, cc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
    this.pos.push(...a, ...b, ...c); this.nor.push(x, y, z, x, y, z, x, y, z); this.col.push(...ca, ...cb, ...cc); this.more.push(0, 0, 0, 0, 0, 0)
  }
  // leaves: small three-cornered petals strewn over a round crown, each lit as the crown is lit there
  strew(at, [w, h, d], count, size, low, high, sway = .3) {
    for (let i = 0; i < count; i++) {
      const y = 1 - 1.75 * hash(i * 1.37 + at[0]), a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), q = .86 + .24 * hash(i * 2.11), n = [Math.cos(a) * r, y, Math.sin(a) * r], c = [at[0] + n[0] * w * q, at[1] + y * h * q, at[2] + n[2] * d * q], s = size * (.6 + .9 * hash(i * 3.7)), k = Math.min(1, Math.max(0, .5 + .5 * y + .5 * (hash(i * 7.7) - .5))), v = low.map((l, j) => l + (high[j] - l) * k)
      for (let j = 0; j < 3; j++) { const t = j * 2.094 + i * 1.9; this.pos.push(c[0] + Math.cos(t) * s, c[1] + Math.sin(t) * s * .8, c[2] + Math.sin(t * 2 + i) * s * .6); this.nor.push(...n); this.col.push(...v); this.more.push(0, sway) }
    } return this
  }
  box(at, size, color, o) { return this.add(new this.THREE.BoxGeometry(1, 1, 1), at, size, color, o) }
  blob(at, size, color, o = {}) { return this.add(new this.THREE.IcosahedronGeometry(1, o.fine ?? 1), at, size, color, {rough: .22, ...o}) }
  cone(at, r, h, color, o = {}) { return this.add(new this.THREE.ConeGeometry(1, 1, o.sides ?? 7), at, [r, h, r], color, o) }
  post(at, r, h, color, o = {}) { return this.add(new this.THREE.CylinderGeometry(.75, 1, 1, o.sides ?? 6), at, [r, h, r], color, o) }
  roof(at, [w, h, d], color) { // the ridge runs along x
    const [x, y, z] = at, a = [x - w / 2, y, z + d / 2], b = [x + w / 2, y, z + d / 2], c = [x + w / 2, y, z - d / 2], e = [x - w / 2, y, z - d / 2], f = [x - w / 2, y + h, z], g = [x + w / 2, y + h, z], k = color
    this.tri(a, b, g, k, k, k); this.tri(a, g, f, k, k, k); this.tri(c, e, f, k, k, k); this.tri(c, f, g, k, k, k); this.tri(a, f, e, k, k, k); this.tri(b, c, g, k, k, k); this.tri(a, e, c, k, k, k); this.tri(a, c, b, k, k, k); return this
  }
  *build() {
    const {THREE} = this, g = new THREE.BufferGeometry()
    for (const [n, a, k] of [["position", this.pos, 3], ["normal", this.nor, 3], ["aColor", this.col, 3], ["aMore", this.more, 2]]) { g.setAttribute(n, new THREE.BufferAttribute(yield* a.array(), k)); yield "lists" } return g
  }
}

// A clod of earth: a low meadow on top, a lip of turf, and under it rock that runs out into points.
function* clod(kit, R, deep, turf, rock, tip, seed, around = 30) {
  const wob = (a, t) => 1 + .07 * Math.sin(a * 2 + seed) + .05 * Math.sin(a * 5 - seed * 2) + t * .22 * Math.sin(a * 4 + seed * 3) + t * .14 * Math.sin(a * 9 + seed), at = (a, r, y, t) => [Math.cos(a) * r * wob(a, t), y, Math.sin(a) * r * wob(a, t)]
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), shade = (c, s) => c.map(v => v * (.82 + .36 * hash(s + seed)))
  const rows = [], tops = [0, .35, .7, .93, 1]
  for (const f of tops) rows.push([f, R * .07 * (1 - f * f), 0, turf])
  const flat = rows.length; rows.push([1.02, -R * .07, 0, turf.map(v => v * .6)], [.93, -R * .13, .1, mix(rock, turf, .15)])
  const steps = 6; for (let i = 1; i <= steps; i++) { const t = i / steps; rows.push([.93 * Math.pow(1 - t * .985, .8) * (i % 2 ? 1.05 : .93), -R * .13 - deep * Math.pow(t, 1.15), t, mix(rock, tip, t)]) }
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < around; i++) {
    const a = i / around * Math.PI * 2, b = (i + 1) / around * Math.PI * 2, [f, y, t, c] = rows[r], [g, z, s, d] = rows[r + 1], jag = (q, t) => t * deep * .22 * Math.sin(q * 5 + seed * 5) * (t < 1 ? 1 : .3), A = at(a, f * R, y + jag(a, t), t), B = at(b, f * R, y + jag(b, t), t), C = at(a, g * R, z + jag(a, s), s), D = at(b, g * R, z + jag(b, s), s), k = (i + 1) % around, tint = (c, r, i) => r < flat ? c : shade(c, r * 31 + i), c1 = tint(c, r, i), c2 = tint(d, r + 1, i), c3 = tint(c, r, k), c4 = tint(d, r + 1, k)
    if (r) kit.tri(A, B, C, c1, c3, c2); kit.tri(B, D, C, c3, c4, c2); if (i % 30 === 29) yield "earth"
  }
}
const WOOD = [.1, .06, .045], WALL = [.5, .45, .4]
function house(kit, x, z, s, roof, light = LAMP, y = .3) {
  kit.box([x, y + 1.3 * s, z], [3.6 * s, 2.6 * s, 2.8 * s], WALL); kit.roof([x, y + 2.5 * s, z], [4.3 * s, 1.9 * s, 3.7 * s], roof); kit.box([x + 1.05 * s, y + 4 * s, z - .3 * s], [.5 * s, 1.5 * s, .5 * s], [.3, .2, .18])
  for (const dx of [-1.05, 1.05]) kit.box([x + dx * s, y + 1.5 * s, z + 1.42 * s], [.8 * s, .95 * s, .1], light, {glow: 2.6}); kit.box([x, y + .85 * s, z + 1.42 * s], [.75 * s, 1.7 * s, .1], WOOD)
  for (const dx of [-1.05, 1.05]) { kit.box([x + dx * s, y + 1.5 * s, z + 1.46 * s], [.07 * s, .95 * s, .08], WOOD); kit.box([x + dx * s, y + 1.55 * s, z + 1.46 * s], [.8 * s, .06 * s, .08], WOOD); kit.box([x + dx * s, y + .98 * s, z + 1.5 * s], [1 * s, .09 * s, .2], WOOD) }
  for (const dz of [-.1]) for (const k of [-1, 1]) kit.box([x + k * 1.82 * s, y + 1.5 * s, z + dz * s], [.1, .9 * s, .9 * s], light, {glow: 2.2})
}
function* tree(kit, x, z, s, leaf, second, y = .2) {
  kit.post([x, y + 1.2 * s, z], .28 * s, 2.6 * s, WOOD)
  for (const [dx, dy, dz, r] of [[0, 3.4, 0, 1.5], [1, 2.8, .3, 1.05], [-1, 2.9, -.1, 1.1], [.2, 2.9, .9, 1]]) kit.blob([x + dx * s, y + dy * s, z + dz * s], [r * s, r * .82 * s, r * s], dx ? leaf : second, {sway: .25, round: true}).strew([x + dx * s, y + dy * s, z + dz * s], [r * s * 1.02, r * .86 * s, r * s * 1.02], 48, .18 * s, leaf, second), yield "trees"
}
const fir = (kit, x, z, h, c, snow) => { kit.post([x, h * .1, z], .15, h * .3, WOOD); for (let i = 0; i < 3; i++) kit.cone([x, h * (.32 + i * .23), z], h * (.24 - i * .055), h * .42, i % 2 && snow ? snow : c, {sway: .06 * i}) }

// Five seasons, each an island of radius 6.
export function* seasons(THREE) {
  const made = [], R = 6
  function* start(turf, rock, tip, seed) { const k = new Kit(THREE); yield* clod(k, R, R * 1.15, turf, rock, tip, seed); made.push(k); return k }
  let k = yield* start([.15, .20, .12], [.22, .14, .13], [.1, .07, .13], 1.3); yield* tree(k, 1.9, -.6, 1.55, [.72, .3, .38], [.86, .46, .5]); yield* tree(k, -3.1, -2, .95, [.66, .24, .34], [.8, .4, .46]); yield "trees"; house(k, -2, 1, .85, [.26, .2, .3])
  k = yield* start([.085, .15, .10], [.24, .15, .1], [.1, .07, .11], 3.1); yield "trees"; house(k, 1, -.6, 1.1, [.5, .13, .07]); yield* tree(k, -2.9, .6, 1.25, [.06, .15, .10], [.12, .24, .14]); fir(k, 4, -2, 5, [.06, .19, .09]); fir(k, -1.4, -3.5, 6, [.05, .17, .09])
  k = yield* start([.36, .22, .07], [.23, .13, .09], [.11, .06, .1], 5.7); yield* tree(k, -1.6, -.4, 1.6, [.72, .24, .04], [.86, .42, .07]); yield* tree(k, 3, -1.6, 1.05, [.62, .13, .04], [.8, .24, .05]); yield "trees"; house(k, 2, 1.9, .7, [.3, .12, .08], [1, .42, .12])
  k = yield* start([.62, .68, .78], [.2, .18, .24], [.11, .1, .17], 7.9); yield "trees"; house(k, -.9, .3, 1.05, [.66, .72, .82]); fir(k, 3, -1, 6.4, [.1, .19, .19], [.6, .68, .76]); fir(k, 3.9, 1.7, 4, [.1, .19, .19], [.6, .68, .76]); fir(k, -3.9, -1.6, 5.2, [.1, .19, .19], [.6, .68, .76])
  k = yield* start([.16, .2, .18], [.2, .16, .19], [.1, .08, .14], 9.2); k.post([.3, 3.6, 0], 1.35, 7.2, [.58, .53, .48], {sides: 10}); k.box([.3, 7.6, 0], [1.7, 1, 1.7], [1, .72, .34], {glow: 3.2}); k.cone([.3, 8.9, 0], 1.7, 1.8, [.26, .12, .16], {sides: 10}); k.box([.3, 1.1, 1.28], [.8, 1.7, .3], WOOD); for (const y of [3, 5]) k.box([.3, y, 1.16], [.4, .7, .2], LAMP, {glow: 2.4}); yield "trees"; house(k, -3, .8, .65, [.2, .2, .32]); fir(k, 3.5, -.6, 6.6, [.05, .13, .12]); fir(k, 2.8, 2.5, 4.4, [.05, .13, .12])
  const out = []; for (const m of made) out.push(yield* m.build()); return out
}

// The garden at first light. We stand at its near edge (z = 15) and look over it against the sun; close behind the house the ground ends.
export const HOME = 16, TREE = [5.0, -4.4], LINE = {a: [-6.6, 5.7, 2.6], b: [4.8, 5.9, -4.2]}
// each sheet: from, to (along the line, 0 to 1) and how far it hangs down
export const SHEETS = [[.0, .215, 3.7], [.24, .435, 4.0], [.455, .635, 3.8], [.80, .955, 3.4]]
export function* garden(THREE, random) {
  const k = new Kit(THREE); yield* clod(k, HOME, 17, [.060, .088, .070], [.23, .15, .12], [.1, .07, .13], 2.2, 52)
  const top = (x, z) => HOME * .07 * (1 - (x * x + z * z) / (HOME * HOME))
  // the house turns its gable to us
  const X = -3.5, Z = -10.2, W = 2.3, D = 3.2, Y = .7, E = 4.7, R = 8.3, WL = [.22, .22, .25], RF = [.10, .075, .09]
  k.box([X, (Y + E) / 2, Z], [W * 2, E - Y, D * 2], WL); k.tri([X - W, E, Z + D], [X + W, E, Z + D], [X, R - .15, Z + D], WL, WL, WL); k.tri([X + W, E, Z - D], [X - W, E, Z - D], [X, R - .15, Z - D], WL, WL, WL)
  const a = Math.atan2(R - E, W), long = Math.hypot(R - E, W) + .7; for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + .5) / 9; k.box([X + q * (W + .42) * (1 - t) , R + .1 - (R - E + .62) * (1 - t), Z], [long / 9 + .09, .17, D * 2 + .9 + .12 * hash(i * 3 + q)], RF, {turn: [0, 0, -q * a]}) }
  k.box([X + 1.15, 7.7, Z - .8], [.6, 2.3, .6], [.2, .14, .13]); k.box([X, 5.75, Z + D + .03], [.8, 1.15, .1], LAMP, {glow: 2.5}); k.box([X, 5.75, Z + D + .09], [.07, 1.15, .06], WOOD); k.box([X, 5.85, Z + D + .09], [.8, .06, .06], WOOD); k.box([X + 1.0, 2.5, Z + D + .03], [.95, 1.3, .1], LAMP, {glow: 2.5}); k.box([X + 1.0, 2.5, Z + D + .09], [.07, 1.3, .06], WOOD); k.box([X - .95, 1.95, Z + D + .03], [1, 2.5, .1], WOOD)
  yield "house" // one old tree at the right: a trunk that bends, boughs over the garden, leaves that hang
  const [tx, tz] = TREE, limb = (p, q, r0, r1, n = 5, sag = 0) => { for (let i = 0; i < n; i++) { const at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t], u = at(i / n), v = at((i + 1) / n), d = new THREE.Vector3(v[0] - u[0], v[1] - u[1], v[2] - u[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l))), r = r0 + (r1 - r0) * (i + .5) / n; k.post([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2], r, l * 1.12, WOOD, {turn: [e.x, e.y, e.z], sides: 7}) } }
  limb([tx + .1, .6, tz], [tx - .25, 6.3, tz], .74, .46, 6, 0); const ends = [[-5.6, 10.6, .6, 1.1], [-2.7, 11.6, -1.2, .6], [1.4, 12.2, .6, .2], [3.6, 10.1, -.6, .8], [-3.8, 9.3, 1.9, 1.0]]
  for (const [x, y, z, sag] of ends) { limb([tx - .25, 6, tz], [tx + x, y, tz + z], .33, .07, 6, sag); yield "boughs" }
  for (const [x, y, z] of ends) for (let i = 0; i < 6; i++) { const c = [tx + x * (.55 + .1 * i) + (hash(i + x) - .5) * 1.4, y - .5 + (hash(i * 3 + y) - .35) * 1.5, tz + z + (hash(i * 7 + x) - .5) * 2.4]; k.strew(c, [1.6, .8, 1.4], 330, .062, [.10, .075, .10], [.50, .27, .30], .35); yield "leaves" }
  // at the far rim tall thin trees stand in the mist
  for (const [x, z, h] of [[-9.6, -9.5, 9], [-7.6, -11.5, 11.5], [1.9, -14, 8.2], [3.1, -13.6, 11], [4.0, -13.4, 9], [7.9, -10.6, 10], [9.4, -9.2, 8]]) { k.post([x, 1, z], .16, 2.4, WOOD); k.blob([x, h * .55, z], [.55, h * .46, .55], [.07, .10, .09], {fine: 2, rough: .3, round: true, sway: .12}); yield "far trees" }
  // a fence round the rim, and in it at the front (+z) a gate: two tall posts, a beam over them, and a lantern hanging each side of the way in
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, b = (i + 1) / 36 * 6.2832, gap = q => Math.min(q, 6.2832 - q) < .21, at = q => [Math.sin(q) * 15, Math.cos(q) * 15]
    if (!gap(a)) { const [x, z] = at(a); k.box([x, 1.1, z], [.22, 2.4, .22], WOOD) }
    if (!gap(a) && !gap(b)) { const [x, z] = at((a + b) / 2); for (const y of [.8, 1.7]) k.box([x, y, z], [2.65, .14, .12], WOOD, {turn: [0, (a + b) / 2, 0]}) }
    if (i % 6 === 5) yield "fence" }
  for (const q of [-1, 1]) { k.box([q * 3.1, 4.1, 14.68], [.55, 8.2, .55], WOOD); k.box([q * 2.55, 7.15, 14.68], [1.7, .18, .3], WOOD, {turn: [0, 0, q * .62]}); k.box([q * 2.2, 6.85, 14.68], [.5, .7, .5], LAMP, {glow: 2.8}) }
  k.box([0, 7.9, 14.68], [7.4, .5, .6], WOOD); for (const q of [-1, 1]) for (const y of [.8, 1.7]) k.box([q * 4.12, y, 14.39], [2.2, .14, .12], WOOD, {turn: [0, q * .28, 0]}); yield "gate"
  // grass: a blade is one bent leaf; the dew on it is a grain of light
  const blade = (x, z, h, c, tip) => { const y = top(x, z) - .03, q = random() * 6.283, w = (.026 + .02 * random()) * (z > 6 ? .6 : 1), bx = Math.cos(q), bz = Math.sin(q), lean = h * (.25 + .5 * random()), A = [x - bz * w, y, z + bx * w], B = [x + bz * w, y, z - bx * w], C = [x + bx * lean * .35 + bz * w * .7, y + h * .62, z + bz * lean * .35 - bx * w * .7], T = [x + bx * lean, y + h, z + bz * lean], at = k.more.length
    for (const [p, c0, s] of [[A, c, 0], [B, c, 0], [C, tip, h * .2], [A, c, 0], [C, tip, h * .2], [T, tip, h * .55]]) { k.pos.push(...p); k.nor.push(0, .8, -.6); k.col.push(...c0); k.more.push(0, s) } return T }
  for (let i = 0; i < 9000; i++) { if (i % 90 === 0) yield "grass"; const a = random() * 6.283, r = Math.sqrt(random()) * 15.4, x = Math.cos(a) * r * (i % 3 ? 1 : .55), z = Math.sin(a) * r, path = Math.abs(x - .9 - Math.sin(z * .3) * .8) + (z > 5 ? .4 : 0); if (path < .75 || x < X + W + .3 && x > X - W - .3 && z < Z + D && z > Z - D) continue
    const h = (.22 + .55 * random() * random() + (path > 3.5 ? .35 * random() : 0)) * (z > 6 ? .72 : 1), f = random(), t = blade(x, z, h, [.035, .06, .058], [.10 + .03 * f, .15 + .02 * f, .13]); if (f < .07) k.add(new THREE.OctahedronGeometry(1, 0), t, [.028, .028, .028], [1, .86, .78], {glow: 1.1, sway: h * .55}) }
  yield "grass"; const P = LINE.a; k.post([P[0], 3.2, P[2]], .09, 4.8, WOOD)
  // roots hang from the rock, so from far off the island ends in them and not in a point; and a gold bead where its threads meet
  for (let i = 0; i < 44; i++) { const a = i * 2.39996, r = 2 + 11 * hash(i * 1.71), x = Math.cos(a) * r, z = Math.sin(a) * r, top = -3 - 9 * (1 - r / 14), long = Math.min(9 + 13 * hash(i * 2.93) + (i % 7 === 0 ? 6 : 0), top + 28 - 2.4 * hash(i * 8.3))
    k.post([x + (hash(i * 3.7) - .5) * 2.2, top - long / 2, z + (hash(i * 4.3) - .5) * 2.2], .10 + .16 * hash(i * 5.1), long, i % 3 ? [.13, .09, .06] : [.08, .11, .06], {turn: [(hash(i * 6.7) - .5) * .22, 0, (hash(i * 7.9) - .5) * .22], sway: .04})
    if (i % 8 === 7) yield "roots" }
  k.blob([0, 17, 0], [.38, .38, .38], [1, .62, .24], {glow: 1.6, fine: 1}); return yield* k.build()
}
// The sheets: u across and v down each one; the wind is in the shader.
export function sheets(THREE) { const p = [], s = [], ix = [], M = 18, N = 14
  SHEETS.forEach(([a, b, h], j) => { const o = p.length / 3; for (let y = 0; y <= N; y++) for (let x = 0; x <= M; x++) { p.push(x / M, y / N, 0); s.push(a, b, h, j * 1.7) } for (let y = 0; y < N; y++) for (let x = 0; x < M; x++) { const q = o + y * (M + 1) + x; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1) } })
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aSheet", new THREE.Float32BufferAttribute(s, 4)); g.setIndex(ix); return g }
// The somebody who hangs out the washing: a dark red dress, arms on the line.
export function* somebody(THREE) {
  const body = new Kit(THREE), DRESS = [.42, .055, .07], SKIN = [.30, .17, .13]
  body.cone([0, .85, 0], .52, 1.5, DRESS, {sides: 12, sway: (x, y) => Math.max(0, .9 - y) * .3}); body.add(new THREE.SphereGeometry(1, 10, 8), [0, 1.35, 0], [.25, .36, .2], DRESS); body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.9, 0], [.19, .23, .2], SKIN); body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.97, -.05], [.225, .22, .21], [.07, .035, .03]); body.add(new THREE.SphereGeometry(1, 8, 6), [.02, 2.2, -.1], [.12, .12, .12], [.07, .035, .03])
  for (const x of [-.1, .1]) body.post([x, .15, 0], .055, .5, SKIN)
  yield "somebody"; const arm = new Kit(THREE); arm.post([0, .36, 0], .06, .75, SKIN)
  const basket = new Kit(THREE); basket.post([0, .2, 0], .38, .4, [.4, .25, .12], {sides: 10, turn: [Math.PI, 0, 0]}); basket.blob([0, .42, 0], [.32, .16, .3], [.74, .74, .74])
  return {body: yield* body.build(), arm: yield* arm.build(), basket: yield* basket.build()}
}
