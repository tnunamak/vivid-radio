// The pieces of land that hang on the mobile: five seasons, and the garden we stand in. All built by rule, merged, coloured by corner.
import {Numbers} from "./night-pieces.js"
const fract = x => x - Math.floor(x), hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453)
const LAMP = [1, .56, .2]
// What a corner is made of goes where its glow would stand, below nought; the shader gives each its grain
const ROCK = -1, UP = -2, ALONG = -3 /* wood, by the way its grain runs */, TURF = -4, STONE = -5
const lattice = (x, y, z) => hash(x * 1.31 + y * 57.7 + z * 113.3), soft3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = t => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k), m = (a, b, t) => a + (b - a) * t, f = (b, c) => m(lattice(i, j + b, k + c), lattice(i + 1, j + b, k + c), u); return m(m(f(0, 0), f(1, 0), v), m(f(0, 1), f(1, 1), v), w) }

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
  /** A skin over rows of points, each row a closed ring of the same number: rows[r][i] = [x, y, z]. tint(r, i) gives [colour, what it is made of]. from, to: only the rows between these, for a great one that is made in pieces. */
  skin(rows, tint, from = 0, to = rows.length - 1) {
    const n = rows[0].length, nor = rows.map((row, r) => r < from || r > to ? null : row.map((p, i) => { const a = row[(i + n - 1) % n], b = row[(i + 1) % n], c = rows[Math.max(0, r - 1)][i], d = rows[Math.min(rows.length - 1, r + 1)][i], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1; return q.map(x => x / l) }))
    for (let r = from; r < to; r++) for (let i = 0; i < n; i++) for (const [a, b] of [[r, i], [r, i + 1], [r + 1, i], [r, i + 1], [r + 1, i + 1], [r + 1, i]]) { const k = b % n, [c, m, sway = 0] = tint(a, k); this.pos.push(...rows[a][k]); this.nor.push(...nor[a][k]); this.col.push(...c); this.more.push(m, sway) }
    return this
  }
  /** A limb along points, round, from one thickness to another. */
  tube(points, r0, r1, color, {sides = 5, made = 0, sway = () => 0} = {}) {
    const {THREE} = this, N = points.length, t = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), rows = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(N - 1, i + 1)], r = r0 + (r1 - r0) * i / (N - 1); t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); x.set(1, 0, .13).addScaledVector(t, -t.x - .13 * t.z).normalize(); y.crossVectors(t, x); return Array.from({length: sides}, (_, k) => { const q = -k / sides * 6.2832, c = Math.cos(q) * r, s = Math.sin(q) * r; return [p[0] + x.x * c + y.x * s, p[1] + x.y * c + y.y * s, p[2] + x.z * c + y.z * s] }) })
    return this.skin(rows, r => [color, made, sway(r / (N - 1))])
  }
  /** One blade or strand: a single three-cornered leaf from a foot to a tip. */
  leaf([x, y, z], [tx, ty, tz], w, turn, low, high, sway, n = [0, .8, -.6]) { const c = Math.cos(turn) * w, s = Math.sin(turn) * w; this.pos.push(x - c, y, z - s, x + c, y, z + s, tx, ty, tz); this.nor.push(...n, ...n, ...n); this.col.push(...low, ...low, ...high); this.more.push(TURF, 0, TURF, 0, TURF, sway) }
  box(at, size, color, o) { return this.add(new this.THREE.BoxGeometry(1, 1, 1), at, size, color, o) }
  blob(at, size, color, o = {}) { return this.add(new this.THREE.IcosahedronGeometry(1, o.fine ?? 1), at, size, color, {rough: .22, ...o}) }
  cone(at, r, h, color, o = {}) { return this.add(new this.THREE.ConeGeometry(1, 1, o.sides ?? 7), at, [r, h, r], color, o) }
  post(at, r, h, color, o = {}) { return this.add(new this.THREE.CylinderGeometry(.75, 1, 1, o.sides ?? 6), at, [r, h, r], color, o) }
  roof(at, [w, h, d], color) { // the ridge runs along x
    const [x, y, z] = at, a = [x - w / 2, y, z + d / 2], b = [x + w / 2, y, z + d / 2], c = [x + w / 2, y, z - d / 2], e = [x - w / 2, y, z - d / 2], f = [x - w / 2, y + h, z], g = [x + w / 2, y + h, z], k = color
    this.tri(a, b, g, k, k, k); this.tri(a, g, f, k, k, k); this.tri(c, e, f, k, k, k); this.tri(c, f, g, k, k, k); this.tri(a, f, e, k, k, k); this.tri(b, c, g, k, k, k); this.tri(a, e, c, k, k, k); this.tri(a, c, b, k, k, k); return this
  }
  *build() {
    // Packed, 24 bytes a corner: aSide holds the normal and how far it sways (-1 to 1), aColor the colour and what it is made of or how it glows (-8 to 8)
    const {THREE} = this, g = new THREE.BufferGeometry(), n = this.pos.length / 3, nor = yield* this.nor.array(), col = yield* this.col.array(), more = yield* this.more.array(), side = new Int8Array(n * 4), color = new Uint16Array(n * 4), unit = x => Math.max(0, Math.min(1, x))
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { side[i * 4 + k] = Math.round(nor[i * 3 + k] * 127); color[i * 4 + k] = Math.round(unit(col[i * 3 + k]) * 65535) } side[i * 4 + 3] = Math.round(Math.min(1, more[i * 2 + 1]) * 127); color[i * 4 + 3] = Math.round(unit(more[i * 2] / 16 + .5) * 65535); if (i % 16384 === 16383) yield "packing" }
    g.setAttribute("position", new THREE.BufferAttribute(yield* this.pos.array(), 3)); g.setAttribute("aSide", new THREE.BufferAttribute(side, 4, true)); g.setAttribute("aColor", new THREE.BufferAttribute(color, 4, true)); yield "lists"; return g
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
// The rock under the garden: one worn piece. Its layers stand out as ledges, ribs run down it, and it ends in several points; over its edge hangs the turf.
const AROUND = 76
function crag(R, deep) {
  const ring = (a, k, y, s) => soft3(Math.cos(a) * k + 9, y, Math.sin(a) * k + s), rim = a => 1 + .035 * Math.sin(a * 2 + 2.2) + .05 * (ring(a, 2.2, 0, 3) - .5)
  const at = (a, t) => { // t: 0 under the turf, 1 the lowest point there
    const long = deep * (.62 + .62 * ring(a, 1.5, 1, 20)), y = -1.5 - long * Math.pow(t, 1.12), layer = (y + 1.6 * ring(a, 1.1, y * .1, 40)) * .46, f = layer - Math.floor(layer), ledge = (f < .78 ? .5 - f * .9 : -.2 + (f - .78) * 3.2) * (1 - t * .5), rib = Math.abs(ring(a, 3.1, y * .07, 60) - .5) * 2
    const r = R * rim(a) * (.965 * Math.pow(Math.max(0, 1 - t * .97), .72)) * (1 - .30 * (1 - rib) * (.25 + t)) + .95 * ledge + .7 * (ring(a, 5, y * .6, 80) - .5); return [Math.cos(a) * Math.max(.1, r), y, Math.sin(a) * Math.max(.1, r)] }
  return {at, rim}
}
/** How far out the turf of the garden reaches there, a: the angle from +x towards +z. */
export const brink = a => HOME * crag(HOME, 17).rim(a)
function* homeland(kit, R, deep) {
  const {at, rim} = crag(R, deep), turf = [.050, .088, .050], earth = [.11, .075, .06], low = [.075, .065, .115], ring = f => Array.from({length: AROUND}, (_, i) => f(i / AROUND * Math.PI * 2, i)), flat = (f, y) => ring(a => { const r = f * R * rim(a); return [Math.cos(a) * r, y, Math.sin(a) * r] })
  kit.skin([0.001, .35, .7, .9, .985].map(f => flat(f, R * .07 * (1 - f * f))), () => [turf, TURF]); yield "turf"
  const drape = i => .35 + .8 * hash(i * 5.3) * hash(i * 1.9 + 4), lip = [flat(.985, R * .07 * .03), flat(1.018, -.10), ring((a, i) => { const r = 1.022 * R * rim(a); return [Math.cos(a) * r, -.18 - drape(i), Math.sin(a) * r] }), ring((a, i) => { const r = .955 * R * rim(a); return [Math.cos(a) * r, -.35 - drape(i) * .8, Math.sin(a) * r] }), ring(a => at(a, 0))]
  kit.skin(lip, r => r < 3 ? [r === 2 ? [.035, .070, .034] : turf, TURF] : [earth, ROCK]); yield "its edge"
  const rows = []; for (let j = 0; j <= 34; j++) { rows.push(ring(a => at(a, j / 34))); if (j % 9 === 8) yield "rock" }
  for (let j = 0; j < 34; j += 9) { kit.skin(rows, (r, i) => { const t = r / 34, v = .75 + .5 * hash(Math.floor(r / 3) * 7.1 + 2); return [[.215, .165, .160].map((c, k) => (c + (low[k] - c) * t) * v), ROCK] }, j, Math.min(34, j + 9)); yield "rock" }
  // grass and moss hang over the edge, and from the ledges; the longest strands move
  for (let i = 0; i < 1900; i++) { const over = i < 1500, clump = soft3(i * 2.39996 % 6.2832 * 5, 3, 1), a = i * 2.39996, t = over ? 0 : .04 + .55 * hash(Math.floor(i / 9) * 3.1), a1 = over ? a : Math.floor(i / 9) * 2.39996 + .17 * hash(i * 7.7) ** 1.5, p = over ? (r => [Math.cos(a) * r, -.04 - .3 * hash(i * 6.1), Math.sin(a) * r])(1.026 * R * rim(a)) : at(a1, t), l = over ? .25 + (.3 + 1.9 * clump * clump) * hash(i * 1.7) : .3 + 1.5 * hash(i * 2.3) ** 2, g = .55 + .7 * hash(i * 9.1), o = [Math.cos(a1), Math.sin(a1)]
    p[0] += o[0] * (over ? 0 : .10); p[2] += o[1] * (over ? 0 : .10); kit.leaf(p, [p[0] + o[0] * .10 + .1 * (hash(i * 4.4) - .5), p[1] - l, p[2] + o[1] * .10], .030 + .035 * hash(i * 8.8), a1 + 1.57, [.040 * g, .078 * g, .038 * g], [.060 * g, .105 * g, .048 * g], l * .10, [o[0], .1, o[1]]); if (i % 300 === 299) yield "moss" }
  // roots come out under the turf, creep down over the ledges, and let go of the rock where it draws back
  for (let i = 0; i < 20; i++) { const a0 = i * 2.39996 + .4, t0 = .02 + .45 * hash(i * 1.71), t1 = Math.min(.96, t0 + .18 + .3 * hash(i * 2.93)), free = (2 + 7 * hash(i * 4.9)) * (i % 5 ? 1 : 1.5), pts = []
    for (let j = 0; j < 6; j++) { const t = t0 + (t1 - t0) * j / 5, a = a0 + .06 * Math.sin(j * 1.3 + i), p = at(a, t); pts.push([p[0] + Math.cos(a) * .05, p[1], p[2] + Math.sin(a) * .05]) }
    const e = pts.at(-1), q = i * 1.7, end = Math.max(-26.5, e[1] - free); for (let j = 1; j <= 5; j++) { const f = j / 5; pts.push([e[0] + Math.sin(q + f * 3) * .5 * f, e[1] + (end - e[1]) * f, e[2] + Math.cos(q + f * 2.4) * .5 * f]) }
    kit.tube(pts, .13 + .13 * hash(i * 5.1), .025, i % 3 ? [.10, .072, .060] : [.065, .080, .050], {sides: 4, made: UP, sway: f => f > .5 ? (f - .5) * .5 : 0}); if (i % 8 === 7) yield "roots" }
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

// Seven distinct islands: meadow, well, old roof, snowy peak, lighthouse, bell ruin, terraced orchard.
export function* seasons(THREE) {
  const made = [], R = 6, terrace = (k, x, z, r, h, turf, rock) => { k.post([x, h / 2 - .2, z], r, h + .4, rock, {sides: 9}); k.post([x, h + .04, z], r * .78, .22, turf, {sides: 9}) }
  function* start(deep, turf, rock, tip, seed) { const k = new Kit(THREE); yield* clod(k, R, R * deep, turf, rock, tip, seed); made.push(k); return k }
  // Distinct silhouettes rather than the same orange house: meadow with kite, a well with
  // canopy, an old boat-shaped roof, winter and lighthouse. A person is a scale witness.
  const person=(k,x,z,y=.22)=>{k.post([x,y+.48,z],.20,.83,[.34,.105,.15],{sides:6});k.blob([x,y+1.02,z],[.15,.17,.15],[.50,.30,.24],{fine:0});}
  let k=yield* start(.55,[.15,.22,.13],[.22,.14,.13],[.1,.07,.13],1.3)
  person(k,-1.5,1.6);k.tube([[-1.4,1.5,1.6],[.5,3.2,.6],[2.9,6,-.2]],.025,.018,[.23,.13,.10],{sides:4})
  k.tri([2.9,7.25,-.2],[2.1,6.05,-.2],[3.7,6.05,-.2],[.64,.26,.18],[.50,.32,.13],[.66,.42,.18]);k.tri([2.1,6.05,-.2],[3.7,6.05,-.2],[2.9,4.75,-.2],[.71,.34,.30],[.55,.26,.16],[.50,.31,.24]);yield "kite"
  k=yield* start(.8,[.10,.18,.12],[.24,.15,.10],[.10,.07,.11],3.1);k.post([0,.40,-.3],1.25,.85,[.25,.22,.23],{sides:10});k.post([0,.87,-.3],1.04,.12,[.065,.080,.12],{sides:10});for(const x of [-1.15,1.15])k.post([x,1.9,-.3],.14,2.9,WOOD);k.roof([0,3.1,-.3],[3.0,.75,2.1],[.18,.12,.16]);person(k,1.9,1.7);yield "well"
  k=yield* start(1.05,[.29,.24,.12],[.23,.13,.09],[.11,.06,.1],5.7);k.box([-.2,1.35,-.5],[4.6,2.2,2.6],WALL);for(let i=0;i<7;i++){const x=-2.4+i*.8,r=1.4*(1-.52*(Math.abs(x)/2.8)**2);k.blob([x,2.6+.25*(x/2.5)**2,-.5],[.48,r*.62,r],[.19,.11,.15],{fine:1,round:true})}k.box([-.4,1.35,.82],[.8,.7,.12],LAMP,{glow:2.3});person(k,2.1,2.0);yield "old roof"
  k = yield* start(1.25, [.62, .68, .78], [.2, .18, .24], [.11, .1, .17], 7.9); k.add(new THREE.ConeGeometry(1, 1, 7, 3), [-1, 3.6, -1.6], [3.3, 7.4, 2.9], [.19, .18, .25], {rough: .2}); k.add(new THREE.ConeGeometry(1, 1, 7, 2), [-1, 5.95, -1.6], [1.55, 3.1, 1.4], [.66, .72, .82], {rough: .16}); house(k, 1.9, 2.1, .7, [.66, .72, .82]); fir(k, 3.9, -.4, 4.6, [.1, .19, .19], [.6, .68, .76]); fir(k, 4.3, 1.2, 3.2, [.1, .19, .19], [.6, .68, .76]); fir(k,-3.6,2.2,3.8,[.1,.19,.19],[.6,.68,.76]);person(k,0,2.9);yield "peak"
  k = yield* start(2.3, [.16, .2, .18], [.2, .16, .19], [.1, .08, .14], 9.2); k.post([.3, 3.6, 0], 1.35, 7.2, [.58, .53, .48], {sides: 10}); k.box([.3, 7.6, 0], [1.7, 1, 1.7], [1, .72, .34], {glow: 3.2}); k.cone([.3, 8.9, 0], 1.7, 1.8, [.26, .12, .16], {sides: 10}); k.box([.3, 1.1, 1.28], [.8, 1.7, .3], WOOD); for (const y of [3, 5]) k.box([.3, y, 1.16], [.4, .7, .2], LAMP, {glow: 2.4}); person(k,-2.0,2.0);yield "trees";house(k,-3,.8,.65,[.2,.2,.32])
  k=yield* start(.95,[.13,.17,.14],[.24,.18,.17],[.14,.10,.18],10.7);for(const x of [-1.45,1.45]) k.post([x,1.7,-.4],.34,3.4,[.29,.26,.26],{sides:7});const arch=[];for(let i=0;i<=9;i++){const a=i/9*Math.PI;arch.push([1.45*Math.cos(a),3.32+1.46*Math.sin(a),-.4])}k.tube(arch,.29,.29,[.29,.25,.27],{sides:7,made:STONE});k.post([0,3.65,-.4],.045,.72,WOOD);k.cone([0,3.23,-.4],.48,.67,[.78,.49,.19],{sides:9,glow:1.1});person(k,1.6,2.0);yield "bell ruin"
  k=yield* start(.66,[.16,.22,.14],[.23,.17,.12],[.12,.09,.13],12.1);for(let j=0;j<2;j++){const z=-.4-j*2.4,y=.37+j*.75;terrace(k,0,z,2.5-j*.35,y,[.20,.26,.13],[.25,.18,.12]);for(const x of [-1.25,1.15]){k.post([x,y+.61,z],.12,1.2,WOOD);k.blob([x,y+1.75,z],[.74,.95,.74],[.20,.34,.19],{fine:1,round:true})}}person(k,1.6,2.0);k.post([-1.8,1.0,2],.07,2.0,WOOD);k.box([-1.8,2.03,2],[.25,.35,.25],LAMP,{glow:2.2});yield "terraced orchard"
  const out=[];for(const m of made)out.push(yield* m.build());return out
}

// The garden at first light. We stand at its near edge (z = 15) and look over it against the sun; close behind the house the ground ends.
export const HOME = 16, TREE = [5.0, -4.4], LINE = {a: [-6.6, 5.7, 2.6], b: [4.8, 5.9, -4.2]}
// each sheet: from, to (along the line, 0 to 1) and how far it hangs down
export const SHEETS = [[.0, .215, 3.7], [.24, .435, 4.0], [.455, .635, 3.8], [.80, .955, 3.4]]
export function* garden(THREE, random) {
  const k = new Kit(THREE)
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
  const BEAM = [.112, .082, .070], GZ = 14.68
  for (const q of [-1, 1]) {
    k.tube([[q * 3.14, -.1, GZ], [q * 3.11, 1.2, GZ], [q * 3.06, 3.6, GZ + .03], [q * 3.08, 6, GZ], [q * 3.03, 8.1, GZ]], .36, .27, BEAM, {sides: 9, made: UP}); k.add(new THREE.IcosahedronGeometry(1, 1), [q * 3.14, .1, GZ], [.66, .42, .62], [.13, .125, .135], {rough: .3, round: true, glow: STONE})
    k.tube([[q * 2.98, 5.75, GZ], [q * 2.72, 6.5, GZ], [q * 2.1, 7.25, GZ]], .11, .10, BEAM, {sides: 6, made: UP}) // a brace
    k.post([q * 2.2, 6.98, GZ + .05], .02, .62, [.05, .04, .04]); for (const y of [6.68, 5.72]) k.add(new THREE.CylinderGeometry(y > 6 ? .7 : 1, y > 6 ? 1 : .8, 1, 8), [q * 2.2, y, GZ + .05], [.30, .11, .30], [.07, .045, .04]) // the lantern on its cord: a cap, a foot, paper between them, and ribs
    k.add(new THREE.SphereGeometry(1, 10, 7), [q * 2.2, 6.2, GZ + .05], [.37, .50, .37], LAMP, {glow: 2.3}); for (const y of [5.98, 6.2, 6.42]) k.add(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), [q * 2.2, y, GZ + .05], [y === 6.2 ? .378 : .345, .025, y === 6.2 ? .378 : .345], [.20, .09, .04])
  }
  k.tube([[-4.15, 8.22, GZ], [-2, 7.99, GZ], [0, 7.92, GZ], [2, 7.99, GZ], [4.15, 8.22, GZ]], .31, .31, BEAM, {sides: 9, made: ALONG}); for (const q of [-1, 1]) k.add(new THREE.SphereGeometry(1, 9, 5), [q * 4.15, 8.22, GZ], [.08, .31, .31], [.20, .13, .09]); k.tube([[-3.5, 7.28, GZ], [0, 7.22, GZ], [3.5, 7.28, GZ]], .15, .15, BEAM, {sides: 7, made: ALONG})
  for (const q of [-1, 1]) for (const y of [.8, 1.7]) k.box([q * 4.12, y, 14.39], [2.2, .14, .12], WOOD, {turn: [0, q * .28, 0]}); yield "gate"
  // grass: a blade is one bent leaf; the dew on it is a grain of light
  const blade = (x, z, h, c, tip) => { const y = top(x, z) - .03, q = random() * 6.283, w = (.026 + .02 * random()) * (z > 6 ? .6 : 1), bx = Math.cos(q), bz = Math.sin(q), lean = h * (.25 + .5 * random()), A = [x - bz * w, y, z + bx * w], B = [x + bz * w, y, z - bx * w], C = [x + bx * lean * .35 + bz * w * .7, y + h * .62, z + bz * lean * .35 - bx * w * .7], T = [x + bx * lean, y + h, z + bz * lean], at = k.more.length
    for (const [p, c0, s] of [[A, c, 0], [B, c, 0], [C, tip, h * .2], [A, c, 0], [C, tip, h * .2], [T, tip, h * .55]]) { k.pos.push(...p); k.nor.push(0, .8, -.6); k.col.push(...c0); k.more.push(0, s) } return T }
  // flat stones from the gate to the door, sunk in short grass
  const way = z => .9 + Math.sin(z * .3) * .8 - (z < 1 ? (1 - z) * .0 : 0), stones = []; for (let i = 0, z = 13.4; z > -6.2; i++) { const r = .40 + .20 * hash(i * 3.3); z -= r * .9; stones.push([way(z) * Math.min(1, 1.25 - z * .05) + (hash(i * 7.9) - .5) * .5, z, r]); z -= r * .9 + .16 + .2 * hash(i * 5.5) }
  stones.forEach(([x, z, r], i) => { const edge = f => Array.from({length: 11}, (_, j) => { const a = j / 11 * 6.2832, q = r * f * (1 + .13 * Math.sin(a * 2 + i) + .09 * Math.sin(a * 3 + i * 2)); return [x + Math.cos(a) * q * 1.18, 0, z + Math.sin(a) * q] }), lift = (ring, y) => ring.map(p => [p[0], top(x, z) + y, p[2]]), g = .8 + .4 * hash(i * 2.7); k.skin([lift(edge(.01), .085), lift(edge(.82), .08), lift(edge(.97), .045), lift(edge(1.02), -.06)], r => [[.120, .120, .138].map(c => c * g * (r > 1 ? .4 : 1)), STONE]) })
  const onStone = (x, z) => stones.some(([a, b, r]) => ((x - a) / 1.18) ** 2 + (z - b) ** 2 < r * r * .86); yield "path"
  for (let i = 0; i < 6500; i++) { if (i % 300 === 0) yield "short grass"; const near = i % 3 > 0, z = near ? 2 + 13 * Math.sqrt(random()) : -6 + 14 * random(), x = near ? (random() - .5) * 2 * Math.sqrt(Math.max(0, 15.6 * 15.6 - z * z)) * .95 : way(z) + (random() - .5) * 6; if (onStone(x, z) || x < X + W + .2 && z < Z + D + .2) continue
    const y = top(x, z) - .02, h = .09 + .16 * random(), q = random() * 6.283, f = .75 + .5 * random(); k.leaf([x, y, z], [x + Math.cos(q) * h * .6, y + h, z + Math.sin(q) * h * .6], .022 + .016 * random(), q + 1.57, [.030 * f, .060 * f, .036 * f], [.085 * f, .150 * f, .075 * f], h * .3) }
  for (let i = 0; i < 6500; i++) { if (i % 90 === 0) yield "grass"; const a = random() * 6.283, r = Math.sqrt(random()) * 15.4, x = Math.cos(a) * r * (i % 3 ? 1 : .55), z = Math.sin(a) * r, path = Math.abs(x - way(z)); if (path < .9 && (onStone(x, z) || i % 4) || x < X + W + .3 && x > X - W - .3 && z < Z + D && z > Z - D) continue
    const h = (.22 + .55 * random() * random() + (path > 3.5 ? .35 * random() : 0)) * (z > 6 ? .72 : 1), f = random(), t = blade(x, z, h, [.035, .06, .058], [.10 + .03 * f, .15 + .02 * f, .13]); if (f < .07) k.add(new THREE.OctahedronGeometry(1, 0), t, [.028, .028, .028], [1, .86, .78], {glow: 1.1, sway: h * .55}) }
  yield "grass"; const P = LINE.a; k.post([P[0], 3.2, P[2]], .09, 4.8, WOOD)
  // a gold bead where its threads meet
  k.blob([0, 17, 0], [.38, .38, .38], [1, .62, .24], {glow: 1.6, fine: 1}); yield* homeland(k, HOME, 17); /* last: what stands on it has been painted by then */ return yield* k.build()
}
// The sheets: u across and v down each one; the wind is in the shader.
export function sheets(THREE) { const p = [], s = [], ix = [], M = 18, N = 14
  SHEETS.forEach(([a, b, h], j) => { const o = p.length / 3; for (let y = 0; y <= N; y++) for (let x = 0; x <= M; x++) { p.push(x / M, y / N, 0); s.push(a, b, h, j * 1.7) } for (let y = 0; y < N; y++) for (let x = 0; x < M; x++) { const q = o + y * (M + 1) + x; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1) } })
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aSheet", new THREE.Float32BufferAttribute(s, 4)); g.setIndex(ix); return g }
// The somebody who hangs out the washing, seen from behind: a dark red dress with a narrow waist, a light apron tied at the back, a long plait. The arms are in two parts, so that they can reach and bend.
export function* somebody(THREE) {
  const body = new Kit(THREE), DRESS = [.40, .050, .065], SKIN = [.34, .19, .14], HAIR = [.060, .030, .026], LINEN = [.62, .58, .60]
  const shape = [[.02, .13], [.50, .10], [.475, .30], [.41, .58], [.315, .86], [.215, 1.04], [.150, 1.16], [.158, 1.26], [.195, 1.42], [.200, 1.52], [.145, 1.60], [.062, 1.65], [.052, 1.76]], N = 18
  body.skin(shape.map(([r, y]) => Array.from({length: N}, (_, i) => { const a = -i / N * 6.2832, f = y < 1 ? 1 + .09 * Math.sin(a * 6) * (1 - y) : 1, wide = y > 1.2 && y < 1.62 ? 1.12 : 1; return [Math.cos(a) * r * f * wide, y, Math.sin(a) * r * f * (y > 1.1 ? .66 : .84)] })), r => [shape[r][1] > 1.62 ? SKIN : DRESS, 0, Math.max(0, 1.02 - shape[r][1]) * .34])
  body.add(new THREE.TorusGeometry(1, .13, 5, 14), [0, 1.165, 0], [.157, .112, .35], LINEN, {turn: [1.5708, 0, 0]}); for (const q of [-1, 1]) body.tube([[0, 1.16, -.13], [q * .07, 1.0, -.20], [q * .10, .72, -.31]], .022, .034, LINEN, {sides: 4, sway: f => f * .12})
  body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.895, .015], [.118, .150, .130], SKIN); body.add(new THREE.SphereGeometry(1, 12, 9), [0, 1.925, -.022], [.138, .150, .140], HAIR); body.tube([[0, 1.90, -.13], [.01, 1.74, -.175], [.02, 1.52, -.17], [.03, 1.30, -.17], [.04, 1.12, -.20]], .050, .018, HAIR, {sides: 6, sway: f => f * f * .28})
  for (const x of [-.10, .10]) { body.post([x, .09, 0], .045, .30, SKIN); body.add(new THREE.SphereGeometry(1, 7, 5), [x, -.03, .05], [.055, .045, .12], [.08, .04, .035]) }
  yield "somebody"; const arm = new Kit(THREE), fore = new Kit(THREE); arm.add(new THREE.SphereGeometry(1, 8, 6), [0, .01, 0], [.072, .08, .072], DRESS); arm.tube([[0, 0, 0], [0, .17, .01], [0, .34, 0]], .064, .046, DRESS, {sides: 7}); fore.tube([[0, -.02, 0], [0, .15, 0], [0, .31, 0]], .042, .028, SKIN, {sides: 7}); fore.add(new THREE.SphereGeometry(1, 7, 6), [0, .36, .005], [.034, .065, .026], SKIN)
  const basket = new Kit(THREE); basket.post([0, .2, 0], .38, .4, [.4, .25, .12], {sides: 10, turn: [Math.PI, 0, 0]}); basket.blob([0, .42, 0], [.32, .16, .3], [.74, .74, .74])
  return {body: yield* body.build(), arm: yield* arm.build(), fore: yield* fore.build(), basket: yield* basket.build()}
}
