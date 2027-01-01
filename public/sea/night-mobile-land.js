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
  let k = yield* start([.2, .34, .13], [.22, .14, .13], [.1, .07, .13], 1.3); yield* tree(k, 1.9, -.6, 1.55, [.72, .3, .38], [.86, .46, .5]); yield* tree(k, -3.1, -2, .95, [.66, .24, .34], [.8, .4, .46]); yield "trees"; house(k, -2, 1, .85, [.26, .2, .3])
  k = yield* start([.13, .25, .09], [.24, .15, .1], [.1, .07, .11], 3.1); yield "trees"; house(k, 1, -.6, 1.1, [.5, .13, .07]); yield* tree(k, -2.9, .6, 1.25, [.12, .3, .09], [.19, .4, .12]); fir(k, 4, -2, 5, [.06, .19, .09]); fir(k, -1.4, -3.5, 6, [.05, .17, .09])
  k = yield* start([.36, .22, .07], [.23, .13, .09], [.11, .06, .1], 5.7); yield* tree(k, -1.6, -.4, 1.6, [.72, .24, .04], [.86, .42, .07]); yield* tree(k, 3, -1.6, 1.05, [.62, .13, .04], [.8, .24, .05]); yield "trees"; house(k, 2, 1.9, .7, [.3, .12, .08], [1, .42, .12])
  k = yield* start([.62, .68, .78], [.2, .18, .24], [.11, .1, .17], 7.9); yield "trees"; house(k, -.9, .3, 1.05, [.66, .72, .82]); fir(k, 3, -1, 6.4, [.1, .19, .19], [.6, .68, .76]); fir(k, 3.9, 1.7, 4, [.1, .19, .19], [.6, .68, .76]); fir(k, -3.9, -1.6, 5.2, [.1, .19, .19], [.6, .68, .76])
  k = yield* start([.16, .2, .18], [.2, .16, .19], [.1, .08, .14], 9.2); k.post([.3, 3.6, 0], 1.35, 7.2, [.58, .53, .48], {sides: 10}); k.box([.3, 7.6, 0], [1.7, 1, 1.7], [1, .72, .34], {glow: 3.2}); k.cone([.3, 8.9, 0], 1.7, 1.8, [.26, .12, .16], {sides: 10}); k.box([.3, 1.1, 1.28], [.8, 1.7, .3], WOOD); for (const y of [3, 5]) k.box([.3, y, 1.16], [.4, .7, .2], LAMP, {glow: 2.4}); yield "trees"; house(k, -3, .8, .65, [.2, .2, .32]); fir(k, 3.5, -.6, 6.6, [.05, .13, .12]); fir(k, 2.8, 2.5, 4.4, [.05, .13, .12])
  const out = []; for (const m of made) out.push(yield* m.build()); return out
}

// The garden. We stand at its near edge (z = 15) and look over it; the bridge at the far side ends in the air.
export const HOME = 16
export function* garden(THREE, random) {
  const k = new Kit(THREE); yield* clod(k, HOME, 17, [.085, .17, .085], [.23, .15, .12], [.1, .07, .13], 2.2, 52)
  const top = (x, z) => HOME * .07 * (1 - (x * x + z * z) / (HOME * HOME))
  house(k, -3.1, -6, 1.6, [.4, .135, .1], LAMP, 1)
  yield "house"; for (let r = 0; r < 9; r++) for (let c = 0; c < 15; c++) { if (c === 14) yield "roof"; const t = (r + .5) / 9, s = 1.6, g = hash(r * 17 + c); k.box([-3.1 + (c - 7 + (r % 2 ? .25 : -.25)) * .47, 1 + 2.5 * s + 1.9 * s * t + .07, -6 + 1.85 * s * (1 - t) + .05], [.44, .1, .52], [.34 + .16 * g, .12 + .05 * g, .09 + .03 * g], {turn: [.8, 0, (g - .5) * .06]}) }
  k.box([-3.1, 1 + 4.42 * 1.6, -6], [7.1, .16, .3], [.3, .11, .08]); k.box([-2.1, 3.9, -3.6], [.24, .36, .24], LAMP, {glow: 2.2})
  for (const x of [-5.7, -4.7, -1.5, -.5]) k.blob([x, 1.3, -2.5], [.75, .6, .55], [.1, .22, .1]).blob([x + .1, 1.75, -2.4], [.45, .3, .4], x < -3 ? [.72, .34, .42] : [.7, .56, .3], {sway: .2})
  yield "house" // one old blossoming tree at the right
  const X = 5, Z = -5.6; k.post([X, 3, Z], .62, 5, WOOD, {turn: [0, 0, .1]}); k.post([X - 1.5, 6, Z + .3], .3, 4, WOOD, {turn: [0, 0, .85]}); k.post([X + 1.2, 6, Z], .3, 4, WOOD, {turn: [0, 0, -.7]})
  for (let i = 0; i < 74; i++) { if (i % 6 === 5) yield "old tree"; const a = i * 2.4, r = 3.9 * Math.sqrt(i / 74), s = .8 + .55 * hash(i * 1.9), up = hash(i * 5.3) * (1 - r * .12); k.blob([X + Math.cos(a) * r, 7.2 + up * 3 - r * .18, Z + Math.sin(a) * r * .85], [s * 1.15, s * .7, s], [.5 + .32 * up, .27 + .3 * up, .34 + .27 * up], {rough: .3, round: true, sway: .25}) }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 3.5 * Math.sqrt(i / 16); k.strew([X + Math.cos(a) * r, 8.9 - r * .55 + (i % 3) * .4, Z + Math.sin(a) * r * .85], [1.9, 1.35, 1.7], 180, .125, [.56, .31, .38], [.9, .64, .63]); yield "blossoms" }
  // the bridge that ends in the air
  for (let i = 0; i < 17; i++) { if (i % 6 === 5) yield "bridge"; const z = -11.5 - i * .75, y = .95 + 1.5 * Math.sin(i / 22 * Math.PI); k.box([1.1, y, z], [2.5, .16, .6], [.3, .17, .1]); if (i % 3 === 0) for (const s of [-1, 1]) k.box([1.1 + s * 1.2, y + .7, z], [.13, 1.5, .13], [.24, .13, .08]); for (const s of [-1, 1]) k.box([1.1 + s * 1.2, y + 1.35, z], [.12, .12, .82], [.32, .18, .1], {turn: [(i - 11) * .025, 0, 0]}) }
  k.box([-.1, 2.9, -11.5], [.42, .5, .42], LAMP, {glow: 2.4})
  k.box([2.3, 3.9, -23.3], [.42, .5, .42], LAMP, {glow: 3.4}); k.post([2.3, 2.9, -23.3], .07, 1.8, WOOD)
  // stepping stones to the door and to the bridge
  for (let i = 0; i < 12; i++) { const t = i / 11, x = 1.6 * Math.sin(t * 3.4) + t * .6, z = 12 - t * 22; k.add(new THREE.CylinderGeometry(1, 1.08, 1, 9), [x, top(x, z) + .03, z], [.5 + .22 * hash(i), .12, .34 + .1 * hash(i * 3)], [.2, .215, .21], {turn: [0, i * 1.3, 0]}) }
  // grass, flowers
  for (let i = 0; i < 1650; i++) { if (i % 50 === 0) yield "grass"; const a = random() * 6.283, r = Math.sqrt(random()) * 15, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x - .4) < 1.9 || x < .6 && x > -7.6 && z < -2.6 && z > -8.4) continue; const h = .3 + random() * random() * 1, f = random(), y = top(x, z); k.cone([x, y + h * .42, z], .06, h, [.07 + f * .09, .17 + f * .13, .08], {sides: 3, turn: [(random() - .5) * .5, random() * 3, (random() - .5) * .5], sway: (px, py) => Math.max(0, py - y) * .5}); if (f < .14) k.blob([x, y + h, z], [.11, .1, .11], f < .05 ? [.86, .7, .34] : f < .1 ? [.8, .76, .78] : [.66, .36, .6], {fine: 0, sway: .4 * h}) }
  yield "grass" // the washing line
  const LY = 4.1, LZ = -2.6; k.post([-.9, 2.5, LZ], .09, 3.5, WOOD); k.post([5.4, 2.5, LZ], .09, 3.5, WOOD); k.box([2.25, LY, LZ], [6.3, .035, .035], [.5, .46, .4])
  const cloth = [[-.25, 1.15, 1.9, [.72, .74, .74]], [3.45, 1.05, 1.5, [.8, .6, .26]], [4.65, 1.1, 1.95, [.76, .74, .7]]]
  for (const [x, w, h, c] of cloth) k.add(new THREE.PlaneGeometry(1, 1, 5, 6), [x + .05, LY - h / 2, LZ], [w, h, 1], c, {sway: (px, py) => 10 + (LY - py) * .5}).add(new THREE.PlaneGeometry(1, 1, 5, 6), [x + .05, LY - h / 2, LZ - .02], [w, h, 1], c, {turn: [0, Math.PI, 0], sway: (px, py) => 10 + (LY - py) * .5})
  yield "washing"; return yield* k.build()
}
// The somebody who hangs out the washing: a yellow dress, arms on the line.
export function* somebody(THREE) {
  const body = new Kit(THREE), DRESS = [.86, .52, .12], SKIN = [.42, .24, .17]
  body.cone([0, .85, 0], .52, 1.5, DRESS, {sides: 12, sway: (x, y) => Math.max(0, .9 - y) * .3}); body.add(new THREE.SphereGeometry(1, 10, 8), [0, 1.35, 0], [.25, .36, .2], DRESS); body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.9, 0], [.19, .23, .2], SKIN); body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.97, -.05], [.225, .22, .21], [.07, .035, .03]); body.add(new THREE.SphereGeometry(1, 8, 6), [.02, 2.2, -.1], [.12, .12, .12], [.07, .035, .03])
  for (const x of [-.1, .1]) body.post([x, .15, 0], .055, .5, SKIN)
  yield "somebody"; const arm = new Kit(THREE); arm.post([0, .36, 0], .06, .75, SKIN)
  const basket = new Kit(THREE); basket.post([0, .2, 0], .38, .4, [.4, .25, .12], {sides: 10, turn: [Math.PI, 0, 0]}); basket.blob([0, .42, 0], [.32, .16, .3], [.74, .74, .74])
  return {body: yield* body.build(), arm: yield* arm.build(), basket: yield* basket.build()}
}
