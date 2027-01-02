// What the great tree stands on: a mossy island held together by its roots, with a knoll on which the gate of beams stands. Built in metres of the sea. Its roots are wood of the tree.
// how: what it is (a number over 900; the roots are wood of the tree and have their way from the first bud there), then
//   GROUND shade of the moon, how open it lies, way from the middle   GRASS way up the blade, shade, its own number   BEAM radius, way round, way along
import {facing} from "./night-blossom-tree.js"
export const GROUND = 997, GRASS = 998, BEAM = 999
export const MOONWARD = [.109, .566, -.817] // from here the moonlight comes over the ground: low, from behind the tree, so that the shadows come toward us
const sat = x => Math.max(0, Math.min(1, x)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, TAU = Math.PI * 2
const hash = (i, j) => { let n = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
const GATE = [-6.2, 10.5], WAY = Math.atan2(GATE[0] + 1, GATE[1]) // where the knoll is, and in which direction from the trunk
/** How far the island reaches in a direction (0 is toward us). */
export const rim = w => 14.2 + 4.6 * Math.exp(-(((w - WAY) / .62) ** 2)) + .8 * Math.sin(2 * w + 1) + .6 * Math.sin(3 * w + 4) + .45 * Math.sin(5 * w + 2) + .22 * Math.sin(11 * w)
const STONES = [[-13.4, 12.3, 1.1, .8], [.9, 12.1, 1.4, 1.0], [-9.3, 14.6, 1.0, .8], [-2.9, 14.7, 1.3, .9], [4.4, 9.2, 1.7, 1.0], [7.6, 5.6, 1.2, .8], [-10.6, 4.2, 1.6, .9], [-6.9, 15.7, .8, .6], [9.8, -2.2, 1.9, 1.2], [-12.5, -3.4, 2, 1.3]] // x z radius height
/** The height of the ground. */
export const height = (x, z) => {
  const u = Math.hypot(x + 1, z) / rim(Math.atan2(x + 1, z)), dx = Math.abs(x - GATE[0]), dz = z - GATE[1], knoll = 6.4 * (1 - ease(5.6, 11.5, dx)) * (dz > 0 ? 1 - ease(1.6, 6.8, dz) : 1 - ease(1.4, 10.6, -dz))
  let h = 1.2 - .5 * u * u + knoll + (noise(x * .45 + 9, z * .45 + 3) - .5) * .9 + (noise(x * 1.3, z * 1.3 + 7) - .5) * .28
  const t0 = h / 1.7 + 1.1 * noise(x * .28 + 2, z * .28 + 5), st = Math.floor(t0) + ease(.30, .92, t0 - Math.floor(t0)); h += (st - t0) * 1.7 * .8 * ease(1.9, 3.4, h) * (1 - ease(6.2, 7.2, h)) // ledges
  for (const [a, b, r, t] of STONES) { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (d < 1) h += t * Math.pow(1 - d, .6) }
  return -.7 + (h + .7) * Math.pow(1 - ease(.86, 1.001, u), .6) }

/** The picture of noise for ground and beams: n by n, it fits to itself. r fine, g and b how r rises along x and y, a coarse. Yields after each few rows. */
export function* grain(THREE, n = 256) {
  const wrap = (x, y, cells, seed) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), at = (a, b) => hash((a % cells) + seed, (b % cells) + seed * 3), a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
  const fine = new Float32Array(n * n), out = new Uint8Array(n * n * 4), SIZE = 8 // metres it covers on the ground
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const X = x / n, Y = y / n; fine[y * n + x] = .55 * wrap(X * 16, Y * 16, 16, 11) + .30 * wrap(X * 45, Y * 45, 45, 29) + .15 * wrap(X * 110, Y * 110, 110, 47) } if (y % 6 === 5) yield "the grain" }
  const byte = v => Math.max(0, Math.min(255, Math.round(v * 255))), step = 2 * SIZE / n
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const o = y * n + x; out.set([byte(fine[o]), byte(.5 + (fine[y * n + (x + 1) % n] - fine[y * n + (x + n - 1) % n]) / step / 12), byte(.5 + (fine[(y + 1) % n * n + x] - fine[(y + n - 1) % n * n + x]) / step / 12), byte(wrap(x / n * 8, y / n * 8, 8, 71) * .7 + .3 * wrap(x / n * 21, y / n * 21, 21, 5))], o * 4) } if (y % 12 === 11) yield "the grain" }
  const t = new THREE.DataTexture(out, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }

/** Yields after each small piece; returns two geometries, the ground with its gate and the roots, in the tree's own measure: `unit` metres each, its 0 at `lift` metres. */
export function* island(THREE, T, clouds, unit, lift) {
  let at = [], normal = [], how = [], ix = []; const put = (x, y, z, a, b, c, h) => { at.push(x, y, z); normal.push(a, b, c); how.push(...h) }, M = q => [q[0] * unit, q[1] * unit + lift, q[2] * unit, q[3] * unit]
  // what stands between a place and the moon: the crown in soft pools, trunk, twig and posts
  const balls = []; for (const [x, y, z, rx, ry] of clouds) { const [a, b, c, r] = M([x, y, z, rx]); balls.push([a, b, c, r * .8, .42]) } for (const l of [T.trunk, T.twig]) for (let i = 0; i < l.length; i += 3) { const [a, b, c, r] = M(l[i]); balls.push([a, b, c, r, .5]) }
  for (const x of [-11.1, -1.3]) for (let y = 7.5; y < 16.5; y += .9) balls.push([x, y, GATE[1], .85, .5])
  const shade = (x, y, z) => { let s = 1; for (const [a, b, c, r, k] of balls) { const X = a - x, Y = b - y, Z = c - z, t = X * MOONWARD[0] + Y * MOONWARD[1] + Z * MOONWARD[2]; if (t < r * .5) continue; const d = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - t * t)); s *= 1 - k * (1 - ease(r * .55, r * 1.25 + t * .03, d)) } return s }

  // the ground: rings from the trunk to the rim, and under it back to a point
  const ROUND = 128, TOP = 56, UNDER = 20, grid = new Float32Array((TOP + UNDER + 1) * (ROUND + 1) * 3), long = new Float32Array((TOP + UNDER + 1) * (ROUND + 1))
  for (let j = 0; j <= TOP + UNDER; j++) { for (let i = 0; i <= ROUND; i++) { const w = i % ROUND / ROUND * TAU - Math.PI, R = rim(w), o = (j * (ROUND + 1) + i) * 3; let x, y, z
      if (j <= TOP) { const r = R * Math.pow(j / TOP, .66); x = -1 + r * Math.sin(w); z = r * Math.cos(w); y = height(x, z) }
      else { const v = (j - TOP) / UNDER, lump = noise(Math.sin(w) * 3 + 20, Math.cos(w) * 3 + v * 2.2) - .5, r = R * (1 - Math.pow(v, 1.5)) * (1 + .55 * lump * Math.sin(Math.PI * Math.min(1, v * 1.6))) + .32 * Math.sin(Math.PI * v) * Math.sin(13 * w + 5 * v); x = -1 + r * Math.sin(w) - .8 * v; z = r * Math.cos(w) + 2.4 * v * (1 - v); y = -.7 - 8.6 * Math.pow(v, .82) * (1 + 1.1 * lump * (1 - v)) }
      grid[o] = x; grid[o + 1] = y; grid[o + 2] = z; if (j) { const b = o - (ROUND + 1) * 3; long[o / 3] = long[b / 3] + Math.hypot(x - grid[b], y - grid[b + 1], z - grid[b + 2]) } } if (j % 8 === 7) yield "the ground" }
  const g3 = (j, i) => { const o = (Math.max(0, Math.min(TOP + UNDER, j)) * (ROUND + 1) + (i + ROUND) % ROUND) * 3; return [grid[o], grid[o + 1], grid[o + 2]] }
  for (let j = 0; j <= TOP + UNDER; j++) { for (let i = 0; i <= ROUND; i++) { const p = g3(j, i % ROUND), a = g3(j - 1, i), b = g3(j + 1, i), c = g3(j, i - 1), d = g3(j, i + 1), X = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Y = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; const l = Math.hypot(...n); if (j === 0 || l < 1e-5) n = [0, j ? -1 : 1, 0]; else { const s = Math.sign(j < TOP * .8 ? n[1] : n[0] * (p[0] + 1) + n[1] * (p[1] + 2) * (j > TOP ? 1 : .2) + n[2] * p[2]) || 1; n = n.map(v => v / l * s) }
      const under = j > TOP, e = 1.2, open = under ? .75 - .35 * (j - TOP) / UNDER : sat(1 - .5 * Math.max(0, (height(p[0] + e, p[2]) + height(p[0] - e, p[2]) + height(p[0], p[2] + e) + height(p[0], p[2] - e)) / 4 - p[1])); put(...p, ...n, [GROUND, under ? .10 : shade(p[0], p[1] + .1, p[2]), open, long[j * (ROUND + 1) + i]]) } if (j % 2) yield "the ground" }
  for (let j = 0; j < TOP + UNDER; j++) for (let i = 0; i < ROUND; i++) { const p = j * (ROUND + 1) + i; ix.push(p, p + 1, p + ROUND + 1, p + 1, p + ROUND + 2, p + ROUND + 1) } yield "the ground"

  // a round or hewn limb along points x y z radius; square: 0 round .. 1 hewn
  const limb = function* (way, ring, square, knots, tag, seed) { let nx = .3, ny = .1, nz = 1, d = 0; const o = at.length / 3, n = ring + 1
    for (let i = 0; i < way.length; i++) { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], q = way[i]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const L = Math.hypot(tx, ty, tz) || 1; tx /= L; ty /= L; tz /= L; if (i) d += Math.hypot(q[0] - way[i - 1][0], q[1] - way[i - 1][1], q[2] - way[i - 1][2])
      const k = nx * tx + ny * ty + nz * tz; nx -= k * tx; ny -= k * ty; nz -= k * tz; const N = Math.hypot(nx, ny, nz) || 1; nx /= N; ny /= N; nz /= N; const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, slope = (b[3] - a[3]) / L
      for (let j = 0; j <= ring; j++) { const w = j / ring * TAU, c = Math.cos(w), s = Math.sin(w), box = square ? 1 / Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), 1 / 7) : 1, r = q[3] * (1 + square * (box * .88 - 1)) * (1 + knots * (noise(9 + 1.2 * c + seed * 7, 9 + 1.2 * s + d * .8 + seed) - .5)), P = square ? [Math.sign(c) * Math.pow(Math.abs(c), 5), Math.sign(s) * Math.pow(Math.abs(s), 5)] : [c, s], l = Math.hypot(...P) || 1, C = P[0] / l, D = P[1] / l
        put(q[0] + (nx * c + bx * s) * r, q[1] + (ny * c + by * s) * r, q[2] + (nz * c + bz * s) * r, nx * C + bx * D - tx * slope, ny * C + by * D - ty * slope, nz * C + bz * D - tz * slope, tag(d, q[3], w)) } }
    for (let i = 0; i < way.length - 1; i++) for (let j = 0; j < ring; j++) { const p = o + i * n + j; ix.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) } }
  const along = (points, step) => { const v = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal"), n = Math.max(6, Math.round(v.getLength() / step)), out = []; for (let i = 0; i <= n; i++) { const t = i / n, p = v.getPoint(t), f = t * (points.length - 1), j = Math.min(points.length - 2, Math.floor(f)); out.push([p.x, p.y, p.z, points[j][3] + (points[j + 1][3] - points[j][3]) * (f - j)]) } return out }
  const closed = way => { const a = way[0], b = way.at(-1), end = (p, q) => { const d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...d) || 1; return [[.02, .86], [.06, .55], [.065, 0]].map(([s, k]) => [p[0] + d[0] / l * s * 3, p[1] + d[1] / l * s * 3, p[2] + d[2] / l * s * 3, p[3] * k]) }; return [...end(a, way[1]).reverse(), ...way, ...end(b, way.at(-2))] } // its ends are rounded off, not cut

  // the gate: two hewn posts that lean to each other, a tie beam through both, two braces, and over it a heavy beam that lifts at its ends
  const beam = (r0, seed) => [14, 1, .10, (d, r, w) => [BEAM, r0, w + seed * 3, d + seed * 31], seed]
  for (const s of [-1, 1]) { const x = GATE[0] + s * 4.95; yield* limb(closed(along([[x + s * .30, 5.6, GATE[1], 1.12], [x + s * .12, 9, GATE[1], 1.0], [x - s * .05, 13, GATE[1], .90], [x - s * .2, 16.5, GATE[1], .84]], .7)), ...beam(1, 1 + s)); yield "a post"
    yield* limb(closed(along([[x - s * .5, 12.4, GATE[1], .30], [x - s * 1.5, 13.5, GATE[1], .30], [x - s * 2.3, 14.85, GATE[1], .30]], .4)), ...beam(.3, 4 + s)) }
  yield* limb(closed(along([[GATE[0] - 6.6, 15.0, GATE[1], .42], [GATE[0], 14.9, GATE[1], .46], [GATE[0] + 6.6, 15.0, GATE[1], .42]], .8)), ...beam(.5, 7)); yield "the tie"
  yield* limb(closed(along([[GATE[0] - 8.0, 17.75, GATE[1], .62], [GATE[0] - 5.2, 17.05, GATE[1], .80], [GATE[0], 16.8, GATE[1], .88], [GATE[0] + 5.2, 17.05, GATE[1], .80], [GATE[0] + 8.0, 17.75, GATE[1], .62]], .7)), ...beam(.9, 11)); yield "the great beam"

  // the roots: out of the trunk, over the ground, over the rim, and under it into points
  const root = (w, seed) => (d, r, a) => [T.foot + d / unit, r / unit, a, d / unit + seed * 13]
  const ROOTS = [-2.75, -2.3, -1.9, -1.5, .25, .62, .98, 1.34, 1.8, 2.35, 2.95]
  const ground = [at, normal, how, ix]; at = []; normal = []; how = []; ix = []
  const over = function* (w0, k, big, from = 4) { // over the ground and the rim, and under it into a point
    const wind = s => w0 + .16 * Math.sin(s * .5 + k * 2.1) * Math.min(1, s / 6) + .03 * Math.sin(s * 1.9 + k), way = [[-1.2 + Math.sin(w0) * 1.5, 4.4, Math.cos(w0) * 1.5, .75 * big], [-1.1 + Math.sin(w0) * 2.5, 2.6, Math.cos(w0) * 2.5, .9 * big]]
    for (let s = from; ; s += .8) { const w = wind(s), R = rim(w); if (s > R - .5) break; const x = -1 + s * Math.sin(w), z = s * Math.cos(w), r = .85 * big * Math.pow(1 - s / (R + 9), 1.1); way.push([x, height(x, z) + r * .22 - .10 * (1 + Math.sin(s * 1.7 + k)), z, r]) }
    const w = wind(rim(w0)), R = rim(w), low = 6.5 + 5 * hash(k, 9), P = (r, y, rad, turn) => way.push([-1 + r * Math.sin(w + turn), y, r * Math.cos(w + turn), rad * big]), t = (hash(k, 3) - .5) * .5, r0 = way.at(-1)[3] / big
    P(R + .12, -.7, r0 * .95, 0); P(R * .97, -2.2, r0 * .8, t * .2); P(R * .82, -4.0, r0 * .6, t * .5); P(R * .72, -5.4, r0 * .4, t * .8); P(R * .66, -low + .4, r0 * .2, t); P(R * .63, -low - .9, .006, t * 1.3)
    yield* limb(along(way, .6), 8, 0, .34, root(w, k), k); yield "a root" }
  for (let k = 0; k < ROOTS.length; k++) { yield* over(ROOTS[k], k, .62 + .5 * hash(k, 5)); yield* over(ROOTS[k] + (k % 2 ? .22 : -.2), k + 20, .26 + .2 * hash(k, 6), 6 + 3 * hash(k, 7)) }
  for (let k = 0; k < 34; k++) { const w = k * 2.39996, v = .12 + .75 * hash(k, 21), R = rim(w) * (1 - Math.pow(v, 1.5)) * .97, y = -.7 - 8.6 * Math.pow(v, .82) + .5, x = -1 + R * Math.sin(w) - .8 * v, z = R * Math.cos(w) + 2.4 * v * (1 - v), long = 1.2 + 3.4 * hash(k, 8) * (1 - .5 * v), a = hash(k, 31) * TAU, b = .5 + .5 * hash(k, 4)
    yield* limb(along([[x, y, z, .13], [x + .2 * Math.cos(a), y - long * .35, z + .2 * Math.sin(a), .09], [x - b * Math.cos(a) * .6, y - long * .7, z - b * Math.sin(a) * .6, .05], [x - b * .3 * Math.cos(a), y - long, z - b * .3 * Math.sin(a), .004]], .5), 5, 0, .2, root(w, k), k); if (k % 4 === 3) yield "thin roots" }

  const roots = [at, normal, how, ix]; [at, normal, how, ix] = ground

  // grass, in tufts, thick on the knoll and along the rim
  let blades = 0; for (let k = 0; k < 5200 && blades < 2100; k++) { const w = hash(k, 51) * TAU - Math.PI, near = k % 3 === 0, R = rim(w), r = near ? R * (.86 + .1 * hash(k, 52)) : R * Math.sqrt(hash(k, 52)) * .97, x0 = near || k % 3 === 1 ? -1 + r * Math.sin(w) : GATE[0] + (hash(k, 53) - .5) * 14, z0 = near || k % 3 === 1 ? r * Math.cos(w) : GATE[1] + (hash(k, 54) - .6) * 8, tuft = noise(x0 * .9 + 40, z0 * .9); if (k % 40 === 39) yield "grass"; if (tuft < .46 || Math.hypot(x0 + 1, z0) < 3.6 || Math.hypot(x0 + 1, z0) > rim(Math.atan2(x0 + 1, z0)) * .97) continue
    const y0 = height(x0, z0), steep = Math.hypot(height(x0 + .3, z0) - y0, height(x0, z0 + .3) - y0) / .3; if (steep > 1.9) continue; const s = shade(x0, y0 + .2, z0), own = hash(k, 55)
    for (let b = 0; b < 3; b++) { const a = hash(k, 60 + b) * TAU, x = x0 + (hash(k, 70 + b) - .5) * .36, z = z0 + (hash(k, 80 + b) - .5) * .36, tall = (.34 + .62 * hash(k, 90 + b)) * (.5 + tuft), lean = .25 + .5 * hash(k, 100 + b), X = Math.cos(a), Z = Math.sin(a), o = at.length / 3, y = y0 - .08; blades++
      for (const [v, wd] of [[0, .034], [.55, .024]]) for (const q of [-1, 1]) put(x + Z * wd * q + X * lean * v * v * tall, y + v * tall, z - X * wd * q + Z * lean * v * v * tall, X * .4, .75, Z * .4 + .3, [GRASS, v, s, own]); put(x + X * lean * tall, y + tall * .93, z + Z * lean * tall, X * .5, .6, Z * .5 + .3, [GRASS, 1, s, own]); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4) } }
  yield "grass"
  const made = function* ([at, normal, how, ix]) { const n = at.length / 3, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = at[i * 3] / unit; P[i * 3 + 1] = (at[i * 3 + 1] - lift) / unit; P[i * 3 + 2] = at[i * 3 + 2] / unit } yield "the island"
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normal), 3)); yield "the island"; g.setAttribute("how", new THREE.BufferAttribute(new Float32Array(how), 4)); yield "the island"
    const flat = []; for (let i = 0; i < ix.length; i += 3) if (how[ix[i] * 4] === GRASS) flat.push(i); yield "the island" // a blade is seen from both sides: it is there twice
    const corners = new (n > 65535 ? Uint32Array : Uint16Array)(ix.length + flat.length * 3); corners.set(ix); yield "the island"; yield* facing(corners.subarray(0, ix.length), at, normal)
    flat.forEach((i, k) => { const o = ix.length + k * 3; corners[o] = corners[i]; corners[o + 1] = corners[i + 2]; corners[o + 2] = corners[i + 1] })
    g.setIndex(new THREE.BufferAttribute(corners, 1)); yield "the island"; return g }
  return {ground: yield* made([at, normal, how, ix]), roots: yield* made(roots)} }
