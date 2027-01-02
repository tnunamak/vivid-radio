// The drawing of the great tree: its trunk and boughs by hand, as in an old ink painting, the clouds of blossom in layers with sky between them; twigs and blossoms grow from that.
// It is handed over in pieces (night-pieces.js).
// y 0 is the middle of the great picture, one unit is as high as the person who sits on the twig.
import {Numbers} from "./night-pieces.js"
export const SEAT = [-23, 5, 34]
// x y z radius, from the thick end
const S = SEAT, LIMBS = {
  trunk: {at: [[-3.4, -42, 1, 15], [-3.8, -36, 1, 12.6], [-4.6, -30, 1, 10.4], [-5.8, -22, .6, 9.0], [-7, -13, 0, 8.2], /* its foot stands in the ground of the island */ [1, 7, -2, 6.4], [10, 23, -3, 5.0], [8, 41, -4, 3.8], [-3, 56, -4, 2.8], [-6, 70, -3, 1.8], [1, 84, -2, .7]], ring: 16, step: 2.2},
  a: {from: "trunk", at: [[-7, -13, 0, 4.0], [-16, -3, 4, 3.2], [-27, 0, 8, 2.7], [-36, 9, 10, 2.1], [-48, 11, 10, 1.5], [-58, 18, 8, .7]]},
  b: {from: "trunk", at: [[1, 5, -2, 3.8], [14, 9, 4, 3.0], [26, 6, 8, 2.5], [36, 14, 8, 1.9], [47, 16, 6, 1.3], [58, 24, 4, .6]]},
  c: {from: "trunk", at: [[11, 25, -3, 3.2], [-3, 31, 2, 2.6], [-16, 29, 5, 2.1], [-26, 37, 5, 1.6], [-38, 41, 3, 1.1], [-47, 50, 2, .5]]},
  d: {from: "trunk", at: [[8, 42, -4, 2.6], [20, 46, -6, 2.0], [30, 43, -6, 1.6], [39, 52, -5, 1.1], [49, 56, -4, .5]]},
  e: {from: "trunk", at: [[-3, 56, -4, 2.0], [-14, 60, -7, 1.5], [-23, 58, -7, 1.1], [-32, 67, -6, .5]]},
  f: {from: "trunk", at: [[-6, 67, -3, 1.4], [6, 70, -5, 1.0], [17, 69, -5, .7], [25, 75, -4, .35]]},
  twig: {from: "trunk", ring: 22, step: .4, at: [[-3, -27, 2, 4.2], [-6.5, -20, 9, 2.9], [-10.5, -12.5, 17, 2.1], [-14.2, -5.2, 25.5, 1.55], [-18.2, .9, 31.5, 1.14], [S[0] + 2.1, S[1] - 1.5, 33.7, .96], [S[0], S[1] - .86, 34, .86], [S[0] - 2.1, S[1] - .52, 34, .66], [-28.6, 7.3, 33.8, .5], [-34, 7.0, 33, .34], [-39, 10, 32, .12]]}}
// the clouds: x y z, half width, half height, the limb that bears it
export const CLOUDS = [[4, 88, -2, 17, 8.5, "trunk"], [-13, 77, 3, 12, 6, "trunk"], [3, 60, 6, 12, 5.5, "trunk"], [-34, 73, -6, 16, 8, "e"], [-19, 62, -2, 10, 4.6, "e"], [29, 78, -4, 16, 7.6, "f"], [14, 72, 2, 9, 4.4, "f"],
  [54, 60, -4, 17, 8, "d"], [35, 52, 2, 13, 6, "d"], [21, 46, 5, 8, 3.8, "d"], [-50, 53, 2, 17, 8, "c"], [-32, 43, 7, 14, 6.4, "c"], [-13, 36, 10, 10, 4.6, "c"],
  [62, 30, 4, 18, 8, "b"], [45, 21, 10, 15, 6.6, "b"], [25, 14, 14, 11, 4.8, "b"], [-64, 27, 6, 17, 8, "a"], [-47, 18, 10, 14, 6, "a"], [15, 31, 8, 9, 4, "trunk"], [-38, 10.5, 32, 5, 2.3, "twig"], [-32, 7.2, 33, 3, 1.3, "twig"]]

const line = (at, step) => { // a smooth line through the points: x y z radius, and its length so far
  const out = []; let d = 0, L = null
  for (let i = 0; i < at.length - 1; i++) { const a = at[Math.max(0, i - 1)], b = at[i], c = at[i + 1], e = at[Math.min(at.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / step))
    for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t, q = [0, 1, 2, 3].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t3)); if (L) d += Math.hypot(q[0] - L[0], q[1] - L[1], q[2] - L[2]); q[3] = Math.max(.04, q[3]); q.push(d); out.push(q); L = q } }
  return out }
const nearest = (l, p) => { let b = 0, best = 1e9; l.forEach((q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) { best = d; b = i } }); return b }

/** list.sort((p, q) => p[k] - q[k]), so many at a time: short runs are sorted, then joined two by two; equals keep their order. */
export function* sorted(list, k, some = 1500) {
  let runs = []; for (let i = 0; i < list.length; i += some) { runs.push(list.slice(i, i + some).sort((p, q) => p[k] - q[k])); yield "a run" }
  while (runs.length > 1) { const next = []; for (let r = 0; r < runs.length; r += 2) { const A = runs[r], B = runs[r + 1]; if (!B) { next.push(A); continue } const out = new Array(A.length + B.length); let a = 0, b = 0
    for (let i = 0; i < out.length; i++) { out[i] = b >= B.length || a < A.length && A[a][k] <= B[b][k] ? A[a++] : B[b++]; if (i % 8000 === 7999) yield "two runs" } next.push(out); yield "two runs" } runs = next }
  return runs[0] ?? []
}

/** Turns each triangle so that the side its light is reckoned for is its front. Then the far side of the wood, which nobody sees, need not be painted. */
export function* facing(ix, at, normal) {
  for (let i = 0; i < ix.length; i += 3) { if (i % 9000 === 8997) yield "the faces"; const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], X = at[c] - at[a], Y = at[c + 1] - at[a + 1], Z = at[c + 2] - at[a + 2]
    if ((y * Z - z * Y) * (normal[a] + normal[b] + normal[c]) + (z * X - x * Z) * (normal[a + 1] + normal[b + 1] + normal[c + 1]) + (x * Y - y * X) * (normal[a + 2] + normal[b + 2] + normal[c + 2]) < 0) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k } }
}
/** Of the small blossoms of a whole crown in bloom, those that lie under others wherever the great picture is seen from get a size below zero. rows: x y z size .. kind, from far to near.
 *  Seen from each of the eyes they are laid on a grid from the nearest to the farthest, and what is left of a cell is what the next one can still show. */
export const EYES = [[-130, 10, 290], [-45, 15, 290], [40, 5, 290], [120, 15, 290]] // in units of the tree: the great picture and its turn, and the way the sea's lens goes as she leaves
export function* covered(rows, eyes = EYES, least = .07) {
  const CELL = .34, X = -105, Y = -45, W = 620, H = 440, left = new Float32Array(W * H), seen = new Uint8Array(rows.length)
  for (const [ex, ey, ez] of eyes) { left.fill(1)
    for (let i = rows.length - 1; i >= 0; i--) { if (i % 400 === 0) yield "what is covered"; const q = rows[i]; if (q[11] > .5) continue
      const k = ez / (ez - q[2]), x = (ex + (q[0] - ex) * k - X) / CELL, y = (ey + (q[1] - ey) * k - Y) / CELL, r = q[3] * k / CELL, x0 = Math.ceil(x - r - .5), x1 = Math.floor(x + r - .5), y0 = Math.ceil(y - r * .8 - .5), y1 = Math.floor(y + r * .8 - .5); if (x0 < 0 || y0 < 0 || x1 >= W || y1 >= H) { seen[i] = 1; continue }
      let all = 0, free = 0; for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) { const u = (a + .5 - x) / r, v = (b + .5 - y) / (r * .8), d = u * u + v * v; if (d >= 1) continue; const A = d < .25 ? 1 : (1 - d) * 1.33, o = b * W + a; all += A; free += A * left[o]; left[o] *= 1 - A }
      if (!all || free > least * all) seen[i] = 1 } }
  for (let i = 0; i < rows.length; i++) if (!seen[i] && rows[i][11] < .5) rows[i][3] = -rows[i][3]
}

export function* tree(THREE, random) {
  const at = new Numbers(), normal = new Numbers(), how = new Numbers(), ix = new Numbers(), r1 = (a, b) => a + (b - a) * random()
  const tube = function* (l, ring, far, knots) { // far(i): the way along the wood from the first bud
    const o = at.length / 3; let nx = 0, ny = 0, nz = 1; const turn = random() * 9
    for (let i = 0; i < l.length; i++) { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], q = l[i]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const T = Math.hypot(tx, ty, tz) || 1; tx /= T; ty /= T; tz /= T
      const k = nx * tx + ny * ty + nz * tz; nx -= k * tx; ny -= k * ty; nz -= k * tz; const N = Math.hypot(nx, ny, nz) || 1; nx /= N; ny /= N; nz /= N; const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, d = far(i)
      for (let j = 0; j <= ring; j++) { const w = j / ring * Math.PI * 2 + Math.PI /* the seam lies behind */, c = Math.cos(w), s = Math.sin(w), g = 1 + knots * (.10 * Math.sin(3 * w + q[4] * .30 + turn) + .08 * Math.sin(5 * w - q[4] * .17 + turn * 2) + .09 * Math.sin(q[4] * .9 / (.4 + q[3] * .3) + turn + w)), x = nx * c + bx * s, y = ny * c + by * s, z = nz * c + bz * s; at.push(q[0] + x * q[3] * g, q[1] + y * q[3] * g, q[2] + z * q[3] * g); normal.push(x, y, z); how.push(d, q[3], w, q[4]) } if (i % 24 === 23) yield "a tube" }
    const n = ring + 1; for (let i = 0; i < l.length - 1; i++) for (let j = 0; j < ring; j++) { const p = o + i * n + j; ix.push(p, p + 1, p + n, p + 1, p + n + 1, p + n) } yield "a tube" }

  const limb = {}; for (const k in LIMBS) limb[k] = {...LIMBS[k], l: line(LIMBS[k].at, LIMBS[k].step ?? 1.9)}
  yield "the limbs"
  const len = (k, p) => limb[k].l[nearest(limb[k].l, p)][4], bud = len("twig", [S[0] - 1.25, S[1] - .7, 34]), fork = len("trunk", LIMBS.twig.at[0])
  const far = {twig: s => Math.abs(s - bud), trunk: s => bud + Math.abs(s - fork)}
  for (const k of "abcdef") { const o = far.trunk(len("trunk", LIMBS[k].at[0])); far[k] = s => o + s }
  for (const k in limb) yield* tube(limb[k].l, limb[k].ring ?? 9, i => far[k](limb[k].l[i][4]), k === "twig" ? .8 : .6)

  // every cloud is a large one and some small ones beside and under it
  const all = []; for (const q of CLOUDS) { const [x, y, z, rx, ry, k] = q; if (k === "twig") { all.push(q); continue } all.push([x, y, z, rx * .74, ry * .80, k]); const n = rx > 11 ? 3 : 2, side = random() < .5 ? -1 : 1; for (let i = 0; i < n; i++) { const o = side * (i % 2 ? -1 : 1), f = r1(.30, .46); all.push([x + o * rx * r1(.62, .86), y - ry * r1(.35, 1.0) + (i === 2 ? ry * 1.5 : 0), z + r1(-3, 4), rx * f, ry * f * r1(.9, 1.15), k]) } }
  const grains = [] // x y z size  nx ny nz deep  d own phase kind
  for (const [x, y, z, rx, ry, k] of all) { const l = limb[k].l, end = [x, y - ry * .5, z], sub = l.slice(0, Math.max(3, Math.round(l.length * .97))); let i = nearest(sub, end); i = Math.max(1, i - Math.round(4 + rx * .25)); const b = l[i], d0 = far[k](b[4]), R = Math.min(b[3] * .62, .5 + rx * .07), m = (u, j) => b[j] + (end[j] - b[j]) * u, bend = r1(-.16, .16) * rx
    const way = line([[b[0], b[1], b[2], R], [m(.35, 0) + bend, m(.35, 1) - ry * .32, m(.35, 2), R * .8], [m(.7, 0) - bend * .6, m(.7, 1) + ry * .12, m(.7, 2), R * .6], [...end, R * .4]], 2.2); yield* tube(way, 5, i => d0 + way[i][4], .8); const D = d0 + way.at(-1)[4], phase = random() * 6.28
    const puffs = Math.round(5 + rx * .7)
    for (let p = 0; p < puffs; p++) { const w = p * 2.39996 + phase, q = Math.sqrt((p + .5) / puffs), R2 = rx * r1(.24, .36) * (1.1 - .35 * q), cx = x + Math.cos(w) * q * rx * .86, cz = z + Math.sin(w) * q * rx * .5, cy = y + ry * (1 - q * q) * r1(-.1, .75) - ry * .25 * q
      if (p % 2 === 0) { const o = way[Math.floor(way.length * r1(.5, .99))], h = [(o[0] + cx) / 2 + r1(-1, 1), (o[1] + cy) / 2 - r1(0, 1.4), (o[2] + cz) / 2, .2]; const t = line([[o[0], o[1], o[2], Math.max(.2, o[3] * .6)], h, [cx, cy + R2 * .3, cz, .08]], 2.8); yield* tube(t, 3, i => D + t[i][4], 0) }
      grains.push([cx, cy - R2 * .1, cz - R2 * .3, R2 * 1.25, 0, .2, 0, 1 - q, D + q * rx * .8, random(), phase, 1])
      for (let g = 0, n = Math.round(19 * Math.pow(R2, 1.3)); g < n; g++) { const ny = r1(-.55, 1), a = random() * 6.2832, s = Math.sqrt(1 - ny * ny), e = R2 * (random() < .12 ? r1(1, 1.35) : r1(.72, 1.02)), nx = Math.cos(a) * s, nz = Math.sin(a) * s; grains.push([cx + nx * e, cy + ny * e * .72, cz + nz * e, r1(.34, .70) * (k === "twig" ? 1.3 : 1), nx, ny, nz, Math.max(-1, Math.min(1, (cy + ny * e * .72 - y) / ry)), D + Math.hypot(cx + nx * e - x, cz + nz * e - z) * .8, random(), phase, 0]) } yield "a puff" } }
  // the near flowers, on thin shoots along the twig; the first is the bud beside the person.  x y z size  axis, turn  d own
  const flowers = [[S[0] - 1.28, S[1] + .02, 34.12, 1, .10, .97, .22, .4, 0, .5, 0, 0]], t = limb.twig.l, top = Math.round(t.length * .93)
  for (let i = Math.round(t.length * .45), f = 0; i < top; i += 1, f++) { const q = t[i], d = far.twig(q[4]); if (d < 4.7 || d > 11 && i % 2) continue; const w = f * 2.4, out = [(q[4] < bud ? 1 : -1) * (.45 + .4 * Math.cos(w * 1.7)), .55 + .6 * Math.sin(w), .75 * Math.cos(w)], L = r1(.9, 2.3) * (.6 + q[3] * .5), e = [0, 1, 2].map(j => q[j] + out[j] * (q[3] * .8 + L)), h = [0, 1, 2].map(j => q[j] + out[j] * (q[3] + L * .5) + r1(-.45, .45)), s = line([[q[0] + out[0] * q[3] * .6, q[1] + out[1] * q[3] * .6, q[2] + out[2] * q[3] * .6, .085], [...h, .055], [...e, .035]], .5)
    yield* tube(s, 5, j => d + s[j][4], 0); for (const [o, j] of [[e, 1], [h, .5]]) { const a = [out[0] * .6 + r1(-.4, .4), out[1] * .5 + r1(-.1, .5), .55 + r1(0, .6)], n = Math.hypot(...a); flowers.push([...o, r1(.42, .72) * (j < 1 ? .62 : 1), a[0] / n, a[1] / n, a[2] / n, random() * 6.28, d + L * j, random(), 0, 0]) } }
  const stalk = line([[S[0] - 1.32, S[1] - .42, 34.0, .13], [S[0] - 1.34, S[1] - .15, 34.1, .07], [S[0] - 1.28, S[1] + .05, 34.12, .09]], .08); yield* tube(stalk, 8, () => .1, 0)
  const order = yield* sorted(grains, 2) // the eye always looks along z: what is far is painted first
  yield* covered(order)
  const points = at.length / 3, g = new THREE.BufferGeometry(), put = function* (name, list, n) { g.setAttribute(name, new THREE.Float32BufferAttribute(yield* list.array(), n)); yield name }
  yield* put("position", at, 3); yield* put("normal", normal, 3); yield* put("how", how, 4)
  const corners = new (points > 65535 ? Uint32Array : Uint16Array)(ix.length); for (let i = 0; i < ix.blocks.length; i++) { corners.set(ix.blocks[i].subarray(0, ix.length - i * 8192), i * 8192); yield "a list" } // from long numbers to short ones is slow
  yield* facing(corners, g.attributes.position.array, g.attributes.normal.array); g.setIndex(new THREE.BufferAttribute(corners, 1)); yield "the order of the wood"
  return {wood: g, grains: order, flowers, trunk: limb.trunk.l, twig: limb.twig.l, foot: far.trunk(0) - 20} // foot: how far the first bud is from where the roots begin
}
