// The body of a cello as measured things: its outline, its two curved plates, its ribs with linings and blocks, and the exact f.
// z runs along the body, near the neck at NEAR, at the tail at NEAR-LONG; the back plate lies at y 0, the belly rests at y HIGH.
import {normals} from "./night-pieces.js"
export const NEAR = 14, LONG = 112, HIGH = 40, TAIL = NEAR - LONG, F_MID = -45, F_LONG = 38, F_SIDE = 10, SLIM = .87, TILT = .2
const CURVES = [ // half of the outline, neck to tail: half width, place along the body
  [[0, 0], [.13, 0], [.226, .07], [.226, .185]], [[.226, .185], [.226, .25], [.176, .27], [.196, .325]],
  [[.196, .325], [.148, .335], [.146, .39], [.148, .44]], [[.148, .44], [.150, .52], [.180, .590], [.252, .610]],
  [[.252, .610], [.232, .645], [.292, .690], [.292, .775]], [[.292, .775], [.292, .92], [.16, 1], [0, 1]]]
const bez = (p, t, k) => { const q = 1 - t; return q * q * q * p[0][k] + 3 * q * q * t * p[1][k] + 3 * q * t * t * p[2][k] + t * t * t * p[3][k] }
export function halfOutline(each) { const out = []; for (const c of CURVES) for (let i = c === CURVES[0] ? 0 : 1; i <= each; i++) out.push([bez(c, i / each, 0) * SLIM, bez(c, i / each, 1)]); return out }
const FINE = halfOutline(40)
export function widthAt(s) { for (let i = 1; i < FINE.length; i++) if (FINE[i][1] >= s) { const [a, b] = [FINE[i - 1], FINE[i]], d = b[1] - a[1]; return d < 1e-6 ? b[0] : a[0] + (b[0] - a[0]) * (s - a[1]) / d } return 0 }
export function edgeAt(x, s) { let best = 9; x = Math.abs(x); for (let i = 1; i < FINE.length; i++) { const [ax, as] = FINE[i - 1], bx = FINE[i][0] - ax, bs = FINE[i][1] - as, h = Math.max(0, Math.min(1, ((x - ax) * bx + (s - as) * bs) / (bx * bx + bs * bs + 1e-12))), dx = x - ax - bx * h, ds = s - as - bs * h; best = Math.min(best, dx * dx + ds * ds) } return Math.sqrt(best) }
export const arch = e => { const k = Math.min(1, e / .075); return k * k * (3 - 2 * k) }
export function* geometryOf(THREE, parts) { const g = new THREE.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["aUv", 3]]) if (parts[name]) g.setAttribute(name, new THREE.Float32BufferAttribute(parts[name], size)); if (parts.index) g.setIndex(parts.index); if (!parts.normal) { yield "a geometry"; yield* normals(THREE, g) } return g }
// One plate. aUv: how far across (-1 to 1), place along the body, distance from the edge.
export function* plate(THREE, nx, ny, y, rise, over) {
  const position = [], aUv = [], index = []
  for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .96 + .02)), ss = (s - .00099) / .99802, w = widthAt(Math.min(.9999, Math.max(.0001, ss))) + over / LONG
    for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1, x = k * w, e = edgeAt(Math.min(1, Math.abs(k)) * (w - over / LONG), ss); position.push(x * LONG, y + rise * arch(e), NEAR - (ss * (1 + 2 * over / LONG) - over / LONG) * LONG); aUv.push(k, ss, e * LONG) } if (j % 4 === 3) yield "a plate" }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  return yield* geometryOf(THREE, {position, aUv, index})
}
// The bass bar: one long spruce beam glued under the belly, thin at both ends. It moves and is painted as the belly is.
export function* bassBar(THREE, x, y) {
  const position = [], aUv = [], index = [], nx = 6, ny = 40
  for (let j = 0; j <= ny; j++) { const l = j / ny * 2 - 1, z = -43 + l * 36; for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1; position.push(x + k * 1.15, y + .4 - 2.1 * (1 - l * l) * (1 - Math.pow(Math.abs(k), 5)), z); aUv.push(0, .5, 12) } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  return yield* geometryOf(THREE, {position, aUv, index})
}
// A profile [inward, height] led once round the whole outline. aUv: way along the rib, height 0 to 1, 1 for a lining.
export function* sweep(THREE, each, profiles) {
  const half = halfOutline(each), ring = [...half.map(p => [p[0], p[1]]), ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], n = ring.length, position = [], aUv = [], index = []
  const inner = ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], dx = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dx, ds); return [-ds / l, dx / l] })
  for (const {profile, kind} of profiles) { const base = position.length / 3, m = profile.length; let way = 0
    for (let i = 0; i <= n; i++) { const p = ring[i % n], q = inner[i % n]; if (i) way += Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) * LONG; for (const [deep, y] of profile) { position.push(p[0] * LONG + q[0] * deep, y, NEAR - p[1] * LONG - q[1] * deep); aUv.push(way, y / HIGH, kind) } if (i % 40 === 39) yield "ribs" }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j; index.push(a, a + 1, a + m, a + m, a + 1, a + m + 1) } }
  return yield* geometryOf(THREE, {position, aUv, index})
}
export function* join(THREE, parts) { // [geometry, matrix, kind]; kind goes into the third number of aUv
  const position = [], normal = [], aUv = []
  for (const [raw, matrix, kind = 0] of parts) { const g = raw.index ? raw.toNonIndexed() : raw; if (matrix) g.applyMatrix4(matrix); const p = g.attributes.position, q = g.attributes.normal, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(q.getX(i), q.getY(i), q.getZ(i)); aUv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0, kind) } if (g !== raw) g.dispose(); raw.dispose(); yield "a join" }
  return yield* geometryOf(THREE, {position, normal, aUv})
}
// The f, drawn as a maker draws it: two eyes, and one line that swells in the middle and thins where it curls round to them. In lengths of the f; x points to the middle of the belly.
const LINE = [[.092, .352, .013], [.090, .425, .011], [.048, .476, .013], [.000, .452, .020], [-.022, .360, .028], [-.022, .190, .034], [0, 0, .037], [.022, -.190, .035], [.025, -.350, .029], [-.004, -.452, .021], [-.060, -.486, .014], [-.112, -.428, .012], [-.118, -.340, .014]]
export const F_BOX = [20, 48], F_FAR = 3
export function* fTexture(THREE) {
  const W = 144, D = 320, data = new Uint8Array(W * D), line = [], cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
  for (let i = 0; i < LINE.length - 1; i++) for (let k = 0; k < 7; k++) line.push([0, 1, 2].map(j => cat(LINE[Math.max(0, i - 1)][j], LINE[i][j], LINE[i + 1][j], LINE[Math.min(LINE.length - 1, i + 2)][j], k / 7) * F_LONG))
  line.push(LINE.at(-1).map(v => v * F_LONG))
  const eyes = [[.088, .340, .046], [-.114, -.326, .060]].map(e => e.map(v => v * F_LONG))
  for (let j = 0; j < D; j++) { if (j) yield "the f"; for (let i = 0; i < W; i++) { const x = ((i + .5) / W - .5) * F_BOX[0], y = ((j + .5) / D - .5) * F_BOX[1]; let best = 99
    for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], bx = b[0] - a[0], by = b[1] - a[1], h = Math.max(0, Math.min(1, ((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by))), d = Math.hypot(x - a[0] - bx * h, y - a[1] - by * h) - a[2] - (b[2] - a[2]) * h; if (d < best) best = d }
    for (const e of eyes) best = Math.min(best, Math.hypot(x - e[0], y - e[1]) - e[2])
    best = Math.min(best, Math.max((Math.abs(x) * .5 + Math.abs(y) * 1.6 - .95) / 1.68, Math.abs(x) - 1.95)) // the two small nicks that show where the bridge stands
    data[j * W + i] = Math.round(Math.max(0, Math.min(1, best / F_FAR * .5 + .5)) * 255) } }
  const t = new THREE.DataTexture(data, W, D, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t
}
// A whole instrument, one long with its body, neck up: for the ones that drift outside like clouds. aUv: across, along (0 to 1 on the body), kind: 0 wood, 1 front, 2 black wood.
export function* instrument(THREE) {
  const V = THREE.Matrix4, at = (x, y, z, rx = 0, ry = 0, rz = 0) => new V().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), parts = []
  const face = function* (side) { const position = [], aUv = [], index = [], nx = 10, ny = 34; for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .98 + .01)), w = widthAt(s) + .008; for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1; position.push(k * w, -s, side * (.075 + .035 * arch(edgeAt(Math.abs(k) * (w - .008), s)))); aUv.push(k * w, s, side > 0 ? 1 : 0) } } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; side > 0 ? index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) : index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) } return yield* geometryOf(THREE, {position, aUv, index}) }
  const half = halfOutline(6), ring = [...half, ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], position = [], aUv = [], index = []
  for (let i = 0; i <= ring.length; i++) { const p = ring[i % ring.length]; for (const z of [-.075, .075]) { position.push(p[0], -p[1], z); aUv.push(i * .1, p[1], 0) } } for (let i = 0; i < ring.length; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  const keep = [yield* face(1), yield* face(-1), yield* geometryOf(THREE, {position, aUv, index})]
  const board = new THREE.BoxGeometry(.07, .78, .022), neck = new THREE.CylinderGeometry(.024, .034, .40, 8), peg = new THREE.BoxGeometry(.045, .17, .05); parts.push([board, at(0, .03, .150, -.055), 2], [neck, at(0, .19, .100), 0], [peg, at(0, .445, .085, -.18), 0])
  for (const [x, y] of [[-.06, .40], [.06, .43], [-.06, .46], [.06, .49]]) parts.push([new THREE.CylinderGeometry(.007, .012, .10, 6), at(x, y, .08, 0, 0, Math.PI / 2), 2])
  class Snail extends THREE.Curve { getPoint(t, to = new THREE.Vector3()) { const a = t * Math.PI * 4.2 - 1.5, r = .062 * (1 - t * .86); return to.set(0, .565 + Math.sin(a) * r, .088 + Math.cos(a) * r) } }
  const snail = new THREE.TubeGeometry(new Snail(), 46, .017, 7); snail.scale(1.9, 1, 1); parts.push([snail, null, 0], [new THREE.BoxGeometry(.055, .30, .016), at(0, -.83, .150, .06), 2], [new THREE.BoxGeometry(.125, .085, .012), at(0, -.545, .150), 0])
  for (const x of [-.021, -.007, .007, .021]) parts.push([new THREE.BoxGeometry(.0028, 1.14, .0028), at(x, -.12, .182, -.02), 2])
  yield "far instruments"; const rest = yield* join(THREE, parts), all = {position: [], normal: [], aUv: []}
  for (const g of [...keep, rest]) { const f = g.index ? g.toNonIndexed() : g; for (const k in all) { const a = f.attributes[k].array; for (let i = 0; i < a.length; i++) all[k].push(a[i]) } if (f !== g) f.dispose(); g.dispose(); yield "far instruments" }
  return yield* geometryOf(THREE, all)
}

// The cello as it stands in the sea: 45 m from endpin to scroll, belly to +z, its right f-hole centred on the gate at (0, 9).
// aUv: metres across from the centreline, height, kind (10 belly, 11 back, 12 pale wood, 13 dark, 14 ribs and neck, 16 strings).
export const SHELL_X = -3.4, SHELL_TOP = 23, SHELL_LONG = 34 // centreline left of the gate, so the 6 m gate hole stands clear of it and of its fellow
const merge = function* (THREE, geos) {
  const position = [], normal = [], aUv = []
  for (const raw of geos) { const g = raw.index ? raw.toNonIndexed() : raw, p = g.attributes.position, q = g.attributes.normal, t = g.attributes.aUv
    for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(q.getX(i), q.getY(i), q.getZ(i)); aUv.push(t.getX(i), t.getY(i), t.getZ(i)) }
    if (g !== raw) g.dispose(); raw.dispose(); yield "the shell" }
  return yield* geometryOf(THREE, {position, normal, aUv})
}
function* shellPlate(THREE, belly) {
  const position = [], aUv = [], index = [], nx = 36, ny = 72
  for (let j = 0; j <= ny; j++) { const s = .5 - .5 * Math.cos(Math.PI * (j / ny * .96 + .02)), ss = Math.min(.9999, Math.max(.0001, (s - .00099) / .99802)), w = widthAt(ss) * SHELL_LONG * 1.12
    for (let i = 0; i <= nx; i++) { const k = i / nx * 2 - 1, x = SHELL_X + k * w, y = SHELL_TOP - ss * SHELL_LONG, e = edgeAt(Math.min(1, Math.abs(k)) * w / SHELL_LONG / 1.12, ss)
      position.push(x, y, belly ? 16 + 1.7 * arch(e) : 13.4 - 1.1 * arch(e)); aUv.push(x - SHELL_X, y, belly ? 10 : 11) } if (j % 6 === 5) yield "the shell" }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  return yield* geometryOf(THREE, {position, aUv, index})
}
export function* outer(THREE) {
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)
  const half = halfOutline(24), ring = [...half, ...half.slice(1, -1).reverse().map(p => [-p[0], p[1]])], n = ring.length
  const ribs = (() => { const position = [], aUv = [], index = [], layers = [[1, 16], [1.01, 14.7], [1, 13.4], [.94, 13.8], [.94, 15.8]]
    for (const [wide, z] of layers) for (let i = 0; i <= n; i++) { const p = ring[i % n], x = SHELL_X + p[0] * SHELL_LONG * 1.12 * wide, y = SHELL_TOP - p[1] * SHELL_LONG; position.push(x, y, z); aUv.push(x - SHELL_X, y, 14) }
    for (let l = 0; l < layers.length - 1; l++) for (let i = 0; i < n; i++) { const a = l * (n + 1) + i, b = a + n + 1; index.push(a, b, a + 1, a + 1, b, b + 1) }
    return {position, aUv, index} })()
  class Snail extends THREE.Curve { getPoint(t, to = new THREE.Vector3()) { const a = t * Math.PI * 4.2 - 1.5, r = 1.55 * (1 - t * .82); return to.set(0, 34.1 + Math.sin(a) * r, 15.3 + Math.cos(a) * r) } }
  const scroll = new THREE.TubeGeometry(new Snail(), 46, .48, 7); scroll.scale(1.7, 1, 1); scroll.translate(SHELL_X, 0, 0)
  const bellyParts = yield* join(THREE, [
    [new THREE.BoxGeometry(3.4, 1.7, .55), at(SHELL_X, 9, 17.95), 12], [new THREE.BoxGeometry(1.0, .8, .7), at(SHELL_X - 1.55, 8.2, 17.7), 12], [new THREE.BoxGeometry(1.0, .8, .7), at(SHELL_X + 1.55, 8.2, 17.7), 12], // the bridge stands between the holes, clear of the gate
    [new THREE.BoxGeometry(3.4, 6, .5), at(SHELL_X, -6.5, 17.45, -.08), 13],
    ...[-1.35, -.45, .45, 1.35].map(dx => [new THREE.BoxGeometry(.09, 37, .09), at(SHELL_X + dx, 12, 18.2, .035), 16])])
  const belly = yield* merge(THREE, [yield* shellPlate(THREE, true), bellyParts])
  const restParts = yield* join(THREE, [
    [new THREE.BoxGeometry(3.1, 10, 2.1), at(SHELL_X, 26.5, 15.7, .12), 14], [new THREE.BoxGeometry(2.7, 14, .7), at(SHELL_X, 25.6, 17.35, .10), 13],
    [new THREE.BoxGeometry(2.8, 4.6, 2), at(SHELL_X, 31.8, 15.4, .18), 14], [scroll, null, 14],
    ...[[-1, 30.6], [1, 31.4], [-1, 32.2], [1, 33]].map(([s, y]) => [new THREE.CylinderGeometry(.22, .22, 3.6, 6), at(SHELL_X + s * 1.6, y, 15.4, 0, 0, Math.PI / 2), 13]),
    [new THREE.CylinderGeometry(.16, .10, 3.4, 6), at(SHELL_X, -12.4, 14.9), 13],
    [new THREE.CylinderGeometry(.34, .34, 3.6, 8), at(-1, 6.5, 15, Math.PI / 2), 12], [new THREE.BoxGeometry(.7, 20, 1.1), at(SHELL_X - 3.3, 6, 15.7), 12]])
  const rest = yield* merge(THREE, [yield* shellPlate(THREE, false), yield* geometryOf(THREE, ribs), restParts])
  const beam = yield* join(THREE, [[new THREE.CylinderGeometry(3.4, 1.9, 9, 24, 1, true), at(0, 9, 21.8, Math.PI / 2), 17]]) // the light out of the gate hole, kind 17: aUv.y runs out along it
  return [belly, rest, beam]
}
