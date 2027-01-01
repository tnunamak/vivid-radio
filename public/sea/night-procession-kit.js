// Forms for the procession: the giant (one smooth skin drawn from a field of distances, with a crown of branches),
// the few kinds of lantern bearers, and the road they walk. Everything is made here once, from numbers.
const mix = (a, b, k) => a + (b - a) * k, clamp = x => x < 0 ? 0 : x > 1 ? 1 : x, soft = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const melt = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h) }
function curve(table, y) { // smooth values between rows [y, a, b, c]
  let i = 1; while (i < table.length - 1 && y > table[i][0]) i++
  const p = table[i - 1], q = table[i], k = soft(p[0], q[0], y); return [mix(p[1], q[1], k), mix(p[2], q[2], k), mix(p[3], q[3], k)]
}
function cone(x, y, z, a, b) { // a limb between two points [x,y,z,r]
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], h = clamp(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz))
  return Math.hypot(x - a[0] - ux * h, y - a[1] - uy * h, z - a[2] - uz * h) - mix(a[3], b[3], h)
}
// The giant stands upright here, x is forward, y up; 100 is about its height. Its bow and its step are bent in by the shader.
//             y   half depth, half breadth, where the middle lies
const TRUNK = [[41, 1.2, 2.2, -.2], [47, 3.4, 4.9, -.6], [55, 4.9, 6.5, -1.3], [66, 5.0, 6.4, -2.1], [75, 4.9, 6.3, -2.3], [82, 3.8, 4.7, -1.4], [89, 2.1, 2.3, -.1], [94, 2.5, 2.5, 0], [98.5, 3.15, 2.85, 0], [102.5, 2.75, 2.45, .2], [106, 1.6, 1.5, .5], [108.6, .3, .3, .7]]
const LEGS = [[[7.5, -1, 3.9, 2.1], [8.1, 7, 4, 1.35], [8.3, 27, 4.2, 1.8], [1.2, 52, 3.1, 3.1]], [[-7.5, -1, -3.9, 2.1], [-6, 7, -4, 1.35], [-.6, 27, -4.2, 1.8], [-1, 52, -3.1, 3.1]]]
const SLEEVES = [1, -1].map(s => [[-.6, 79, 4.6 * s, 1.9], [2.6, 63, 8.6 * s, 1.35], [6.2, 46, 9.2 * s, 1.15], [8.4, 30, 8.2 * s, .22]])
const limb = (x, y, z, p) => melt(melt(cone(x, y, z, p[0], p[1]), cone(x, y, z, p[1], p[2]), 1.6), cone(x, y, z, p[2], p[3]), 2.2)
function trunk(x, y, z) {
  const [a, b, c] = curve(TRUNK, y), dx = (x - c) / a, dz = z / b, l = Math.hypot(dx, dz), turn = Math.atan2(dz, dx), low = 1 - soft(40, 84, y)
  const fold = 1 + low * (.075 * Math.sin(turn * 9 + y * .03) + .06 * Math.sin(turn * 5 - y * .04 + 1))
  const side = (l - fold) * Math.min(a, b) * .86, hem = 41.5 - y
  return -melt(-side, -Math.max(hem, y - 108.7), 1.4)
}
const field = (x, y, z) => { const l = Math.min(limb(x, y, z, LEGS[0]), limb(x, y, z, LEGS[1])), s = z > 0 ? limb(x, y, z, SLEEVES[0]) : limb(x, y, z, SLEEVES[1]); return melt(melt(trunk(x, y, z), l, 6), s, 1.6) }
// A skin over the field: one point in each cell that the surface crosses, neighbours joined.
function* skin(cx, cy, cz) {
  const lo = [-14, -3.5, -14.5], nx = Math.ceil(30 / cx), ny = Math.ceil(121 / cy), nz = Math.ceil(29 / cz), at = (i, j, k) => i + nx * (j + ny * k), D = new Float32Array(nx * ny * nz).fill(9)
  const B = 4, reach = Math.hypot(cx, cy, cz) * B * .5 * 1.5 + 2; let done = 0
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const far = field(lo[0] + (i + 1.5) * cx, lo[1] + (j + 1.5) * cy, lo[2] + (k + 1.5) * cz); if (Math.abs(far) > reach) { if (far < 0) for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c)] = -9; continue }
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c)] = field(lo[0] + a * cx, lo[1] + b * cy, lo[2] + c * cz)
    if (++done % 12 === 0) yield "distances"
  }
  const pos = [], nor = [], way = [], idx = [], id = new Int32Array(nx * ny * nz).fill(-1)
  for (let k = 0; k < nz - 1; k++) { yield "points"; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0
    for (let axis = 0; axis < 3; axis++) for (let e = 0; e < 4; e++) {
      const a = e & 1, b = e >> 1, p = axis === 0 ? [0, a, b] : axis === 1 ? [a, 0, b] : [a, b, 0], d0 = D[at(i + p[0], j + p[1], k + p[2])], d1 = D[at(i + p[0] + (axis === 0), j + p[1] + (axis === 1), k + p[2] + (axis === 2))]
      if (d0 < 0 === d1 < 0) continue
      const h = d0 / (d0 - d1); n++; sx += p[0] + (axis === 0) * h; sy += p[1] + (axis === 1) * h; sz += p[2] + (axis === 2) * h
    }
    if (!n) continue
    const x = lo[0] + (i + sx / n) * cx, y = lo[1] + (j + sy / n) * cy, z = lo[2] + (k + sz / n) * cz, e = .35
    let gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e); const g = Math.hypot(gx, gy, gz) || 1
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / g, gy / g, gz / g)
    const t = trunk(x, y, z), l = limb(x, y, z, LEGS[0]), r = limb(x, y, z, LEGS[1]), s = limb(x, y, z, SLEEVES[z > 0 ? 0 : 1])
    way.push(soft(-3, 3, Math.min(t, r, s) - l), soft(-3, 3, Math.min(t, l, s) - r), soft(-2, 2, Math.min(t, l, r) - s) * (1 - soft(74, 80, y)), 0)
    if (++done % 100 === 0) yield "points"
  } }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) { if (k % 4 === 1) yield "skin"; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const d = D[at(i, j, k)] < 0
    if (d !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !d)
    if (d !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !d)
    if (d !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !d)
  } }
  return {pos, nor, way, idx}
}
// A tube along points [x, y, z, half depth, half breadth]; hem folds if asked.
function tube(S, pts, sides, more, fold = 0) {
  const base = S.pos.length / 3, n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
    let vx = -tx * tz, vy = -ty * tz, vz = 1 - tz * tz, m = Math.hypot(vx, vy, vz); if (m < .05) { vx = 1; vy = vz = 0; m = 1 } vx /= m; vy /= m; vz /= m
    const ux = ty * vz - tz * vy, uy = tz * vx - tx * vz, uz = tx * vy - ty * vx, taper = (a[3] - b[3]) / l
    for (let k = 0; k <= sides; k++) {
      const w = k / sides * Math.PI * 2, wave = fold ? 1 + fold * (1 - i / (n - 1)) ** 2 * Math.sin(w * 7 + i * .35) : 1, lean = fold ? -fold * 5 * (1 - i / (n - 1)) ** 2 * Math.cos(w * 7 + i * .35) : 0, c = Math.cos(w), s = Math.sin(w), ra = p[3] * wave, rb = p[4] * wave
      S.pos.push(p[0] + ux * c * ra + vx * s * rb, p[1] + uy * c * ra + vy * s * rb, p[2] + uz * c * ra + vz * s * rb)
      const e = c * p[4] - s * lean * p[3], f = s * p[3] + c * lean * p[4], q = Math.hypot(e, f) || 1, x = ux * e / q + vx * f / q + tx * taper, y = uy * e / q + vy * f / q + ty * taper, z = uz * e / q + vz * f / q + tz * taper, g = Math.hypot(x, y, z) || 1
      S.nor.push(x / g, y / g, z / g); more(S, p, i / (n - 1), k / sides)
      if (i && k) { const o = base + i * (sides + 1) + k, u = o - sides - 1; S.idx.push(u - 1, u, o, u - 1, o, o - 1) }
    }
  }
}
function* crown(S, random, sides, fine) { // branches that grow from the back of the head
  const mark = S => S.way.push(0, 0, 0, 1)
  function* grow(x, y, z, dx, dy, dz, long, r, deep) {
    const pts = [[x, y, z, r, r]], n = deep > 1 ? 5 : fine ? 4 : 2, bx = (random() - .5) * .22, by = .10 + random() * .10, turns = []
    for (let i = 1; i <= n; i++) { dx += bx * .5 - .05; dy += by * (deep > 1 ? 1 : .6); dz += (random() - .5) * .16; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; x += dx * long / n; y += dy * long / n; z += dz * long / n; const q = mix(r, r * .42, i / n); pts.push([x, y, z, q, q]); turns.push([x, y, z, dx, dy, dz, q]) }
    if (!deep) pts[n][3] = pts[n][4] = .03
    tube(S, pts, sides, mark); yield "branches"
    if (!deep) { const r = .13 + .24 * random() ** 2; tube(S, [[x, y - r, z, .02, .02], [x, y - r * .5, z, r * .85, r * .85], [x, y + r * .5, z, r * .85, r * .85], [x, y + r, z, .02, .02]], fine ? 4 : 3, S => S.way.push(0, 0, 0, 2)); return }
    const out = Math.sign(z) || 1
    for (const [i, s] of deep > 1 ? [[1, 1], [2, -1], [3, 1], [n - 1, -1], [n - 1, .6]] : fine ? [[1, 1], [n - 1, -1], [n - 1, .7]] : [[0, 1], [n - 1, -1]]) { const q = turns[i], w = .55 + random() * .35; yield* grow(q[0], q[1], q[2], q[3] - .1, q[4] + s * w * .75, q[5] + s * w * .8 * out, long * (.5 + random() * .2), q[6] * .8, deep - 1) }
  }
  for (const s of [1, -1]) { yield* grow(-1.5, 99, 1.2 * s, -.80, .05, .60 * s, 12.5, .62, 2); yield* grow(-1.7, 95.5, .6 * s, -.95, -.25, .2 * s, 8.5, .42, 1) }
}
function* shawl(S, random, n, sides, steps) { // long threads that hang from the shoulders, like a willow
  for (let i = 0; i < n; i++) {
    const w = (i + random() * .8) / n * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), long = 24 + 20 * random(), top = 83 - 9 * random() ** 2, pts = []
    for (let j = 0; j <= steps; j++) { const h = j / steps, out = .55 + .48 * Math.sqrt(h) + .22 * h, q = mix(.95, .05, h * h); pts.push([-1.6 + c * (4.6 * out + .6), top - long * h, s * (6.4 * out + .9), q * .6, q]) }
    const dim = .45 + .5 * random(); tube(S, pts, sides, S => S.way.push(0, 0, 1, dim)); if (i % 8 === 7) yield "threads"
  }
}
function* geometry(THREE, S, extra) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(S.pos, 3)); yield "lists"; g.setAttribute("normal", new THREE.Float32BufferAttribute(S.nor, 3))
  for (const [k, n] of extra) g.setAttribute(k, new THREE.Float32BufferAttribute(S[k], n)); yield "lists"; g.setIndex(S.idx); yield "lists"; return g
}
export function* giantGeometry(THREE, random, fine) { const S = yield* fine ? skin(.78, 1.5, .78) : skin(1.4, 3.6, 1.4); yield* crown(S, random, fine ? 5 : 3, fine); yield* shawl(S, random, fine ? 58 : 14, 3, fine ? 6 : 3); return yield* geometry(THREE, S, [["way", 4]]) }
// The bearers. paint: colour, then the part: 0 cloth, 1 and 2 legs, 3 wheel, 4 lantern, 5 window. x forward, about 5 high.
const NIGHT = [.20, .22, .34], PALE = [.42, .40, .46], WOOD = [.20, .13, .09]
const paint = (c, part) => (S, p, along, round) => { S.paint.push(c[0], c[1], c[2], part); S.grain.push(along, round) }
const empty = () => ({pos: [], nor: [], idx: [], paint: [], grain: []})
function lantern(S, x, y, z, r, fine) {
  const n = fine ? 9 : 5, pts = []; for (let i = 0; i <= n; i++) { const a = mix(.28, Math.PI - .28, i / n), q = Math.sin(a) ** .8 * r; pts.push([x, y - Math.cos(a) * r * 1.22, z, q, q]) }
  tube(S, pts, fine ? 12 : 6, paint([1, 1, 1], 4)); if (fine) for (const s of [1, -1]) tube(S, [[x, y + s * r * 1.1, z, r * .36, r * .36], [x, y + s * r * 1.34, z, r * .3, r * .3], [x, y + s * r * 1.36, z, .01, .01]], 8, paint(WOOD, 6))
}
const LAMPS = {walker: [2.35, 4.75, .25], low: [1.75, 1.95, -.75], house: [2.9, 3.35, 0], heron: [2.35, 4.45, 0]}
function bearer(kind, fine) {
  const S = empty(), a = fine ? 16 : 8, b = fine ? 8 : 4, L = LAMPS[kind], v = (x, y, z, r, q = r) => [x, y, z, r, q], stick = (...p) => tube(S, p, fine ? 5 : 3, paint(WOOD, 0))
  if (kind === "walker" || kind === "low") {
    const c = kind === "low" ? PALE : NIGHT
    tube(S, [v(-.25, .1, 0, 1.15, 1.02), v(-.2, .7, 0, 1.0, .9), v(-.12, 1.5, 0, .82, .76), v(-.02, 2.4, 0, .62, .64), v(.02, 3.2, 0, .50, .62), v(.08, 3.7, 0, .40, .56), v(.16, 4.0, 0, .27, .34), v(.27, 4.25, 0, .31, .29), v(.34, 4.55, 0, .33, .28), v(.26, 4.85, 0, .24, .20), v(.04, 5.15, 0, .11, .10), v(-.22, 5.35, 0, .015)], a, paint(c, 0), .10)
    const hand = kind === "low" ? [[.1, 3.55, -.45], [.75, 2.95, -.7], [1.5, 2.95, -.75]] : [[.1, 3.55, .45], [.75, 2.85, .6], [1.35, 3.05, .3]]
    tube(S, [v(...hand[0], .22, .2), v(...hand[1], .34, .2), v(hand[2][0] - .25, hand[2][1] - .22, hand[2][2], .50, .15), v(...hand[2], .42, .12), v(hand[2][0] + .02, hand[2][1] + .02, hand[2][2], .03)], b, paint(c, 0))
    const o = -Math.sign(hand[2][2]); tube(S, [v(.05, 3.5, .45 * o, .2), v(.12, 2.5, .72 * o, .27, .2), v(.22, 1.5, .78 * o, .36, .18), v(.28, 1.25, .76 * o, .03)], b, paint(c, 0))
    if (kind === "low") stick(v(1.5, 3, -.75, .03), v(L[0], L[1] + .6, L[2], .025)); else stick(v(1.2, .9, .3, .05), v(1.45, 3.4, .28, .05), v(1.62, 5.3, .26, .04), v(1.95, 5.75, .25, .035), v(2.35, 5.7, .25, .03), v(2.35, 5.3, .25, .02))
  } else if (kind === "house") {
    tube(S, [v(0, 1.0, 0, 1.25, 1.0), v(0, 1.05, 0, 1.45, 1.15), v(0, 2.2, 0, 1.5, 1.2), v(0, 3.1, 0, 1.62, 1.3)], 4, paint([.30, .22, .20], 7)); tube(S, [v(0, 2.98, 0, 2.15, 1.75), v(0, 3.25, 0, 1.85, 1.45), v(-.05, 4.0, 0, 1.0, .75), v(-.15, 4.9, 0, .42, .32), v(-.35, 5.7, 0, .02)], a, paint(NIGHT, 0), .03); tube(S, [v(-.95, 3.4, .35, .14), v(-1, 4.7, .35, .13), v(-1, 4.72, .35, .2), v(-1, 4.9, .35, .2)], b, paint(WOOD, 0))
    for (const s of [1, -1]) for (const x of [-.95, .95]) { const ring = []; for (let i = 0; i <= (fine ? 18 : 9); i++) { const w = i / (fine ? 18 : 9) * Math.PI * 2; ring.push([x + Math.cos(w) * .8, .8 + Math.sin(w) * .8, 1.42 * s, .09, .09]) } const from = S.pos.length; tube(S, ring, 4, paint(WOOD, 3)); for (let i = 0; i < 3; i++) { const w = i * Math.PI / 3, c = Math.cos(w) * .78, d = Math.sin(w) * .78; tube(S, [v(x - c, .8 - d, 1.42 * s, .045), v(x + c, .8 + d, 1.42 * s, .045)], 3, paint(WOOD, 3)) } for (let i = from / 3 * 4; i < S.paint.length; i += 4) S.paint[i] = x }
    stick(v(1.3, 4.0, 0, .05), v(2.2, 4.35, 0, .05), v(2.9, 4.2, 0, .04), v(2.9, 3.9, 0, .02))
  } else {
    tube(S, [v(-1.9, 2.55, 0, .03, .05), v(-1.2, 2.8, 0, .2, .26), v(-.45, 3.1, 0, .46, .48), v(.2, 3.45, 0, .46, .44), v(.6, 3.85, 0, .24, .22), v(.72, 4.3, 0, .14), v(.58, 4.8, 0, .11), v(.62, 5.3, 0, .11), v(.92, 5.62, 0, .15), v(1.2, 5.66, 0, .17, .14), v(1.45, 5.58, 0, .08, .07), v(2.45, 5.2, 0, .015)], fine ? 14 : 6, paint(PALE, 0))
    tube(S, [v(.85, 5.75, 0, .06), v(.3, 5.95, 0, .03), v(-.3, 5.85, 0, .005)], 4, paint(NIGHT, 0)); for (const s of [1, -1]) tube(S, [v(.15, .05, .2 * s, .05), v(-.1, 0.1, .2 * s, .045), v(-.25, 1.5, .2 * s, .07), v(-.1, 2.9, .2 * s, .13)], 4, paint(WOOD, s > 0 ? 1 : 2)); stick(v(2.35, 5.22, 0, .02), v(2.35, 4.95, 0, .02))
  }
  lantern(S, ...L, kind === "house" ? .44 : .46, fine); return S
}
export const KINDS = Object.keys(LAMPS), lampOf = k => LAMPS[k]
export function* bearerGeometry(THREE, kind, fine) { const S = bearer(kind, fine); yield "bearer"; return yield* geometry(THREE, S, [["paint", 4], ["grain", 2]]) }
// The road, measured in steps of equal length, so that nobody hurries in a bend: x, z and the way ahead, from far behind us to the horizon.
const ROAD = [[40, 420], [26, 320], [10, 225], [-16, 140], [-40, 66], [-38, 8], [-20, -40], [3, -76], [11, -112], [0, -166], [-22, -236], [-28, -320], [14, -412], [52, -520], [34, -650], [-64, -790], [-90, -950], [10, -1180], [90, -1500]]
export function* road(THREE, size = 512) {
  const line = new THREE.CatmullRomCurve3(ROAD.map(p => new THREE.Vector3(p[0], 0, p[1])), false, "centripetal"); line.arcLengthDivisions = 1200
  const long = line.getLength(); yield "road"; const data = new Float32Array(size * 4), p = new THREE.Vector3(), t = new THREE.Vector3()
  for (let i = 0; i < size; i++) { line.getPointAt(i / (size - 1), p); line.getTangentAt(i / (size - 1), t); data.set([p.x, p.z, -t.x, -t.z], i * 4); if (i % 128 === 127) yield "road" }
  const map = new THREE.DataTexture(data, size, 1, THREE.RGBAFormat, THREE.FloatType); map.minFilter = map.magFilter = THREE.NearestFilter; map.needsUpdate = true; return {map, long, size}
}
