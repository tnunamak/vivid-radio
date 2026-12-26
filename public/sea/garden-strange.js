// Worlds with outlines of their own. The first sixteen kinds (garden-worlds.js) are round, or a sheet, or a tower. By eye that was some
// fourteen outlines, whatever was then bent or twisted. These are built in ways none of those is: foam
// without its bubbles, a sun of needles, a crowd of columns, roofs over roofs, a wall that is one endless wall, bowls that pour.
// Same rule as there: make(R, r, N) -> {f, ext, mats, thin, grow, ...}. No part is finer than about .045 R, or a giant comes out in rags.
const {sin, cos, abs, max, min, floor, sqrt, atan2, round, PI} = Math, TAU = PI * 2, GOLD = 2.39996
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c)
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const cone = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => { const px = x - ax, py = y - ay, pz = z - az, ex = bx - ax, ey = by - ay, ez = bz - az, h = min(1, max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez))); return hypot(px - ex * h, py - ey * h, pz - ez * h) - mix(r0, r1, h) }
const ROCK = 0, SHELL = 2, MASON = 3, PLANET = 4, FRUIT = 5
const around = (n, i) => { const y = 1 - 2 * (i + .5) / n, q = sqrt(1 - y * y), a = i * GOLD; return [cos(a) * q, y, sin(a) * q] }

export const STRANGE = {
  // Foam whose bubbles are gone: only the lines where they touched are left, and in a few cells a light. (material)
  foam: {make(R, r) {
    const lobes = 1 + floor(r(1) * 4), L = [], P = [], w = R * mix(.030, .050, r(2)), spin = r(3) * TAU, lay = r(4) < .5
    for (let i = 0; i < lobes; i++) { const a = spin + i * TAU / lobes, q = lobes === 1 ? 0 : R * .46, k = R * (lobes === 1 ? .92 : mix(.34, .50, r(5 + i))); L.push(lay ? [cos(a) * q, (r(9 + i) - .5) * R * .5, sin(a) * q, k] : [cos(a) * q * .7, sin(a) * q, (r(9 + i) - .5) * R * .4, k]) }
    const n = round(mix(12, 22, r(14)) / lobes); L.forEach((l, j) => { for (let i = 0; i < n; i++) { const [x, y, z] = around(n, i), e = l[3] * mix(.40, .86, r(20 + j * 30 + i)); P.push([l[0] + x * e, l[1] + y * e, l[2] + z * e]) } P.push(l) })
    const lit = P.filter((p, i) => i % 4 === 1), hull = (x, y, z) => { let d = 1e9; for (const l of L) d = smin(d, hypot(x - l[0], y - l[1], z - l[2]) - l[3], R * .12); return d }
    const lamps = (x, y, z) => { let d = 1e9; for (const p of lit) d = min(d, hypot(x - p[0], y - p[1], z - p[2]) - R * .085); return d }
    return {ext: [0, 1, 2].map(q => max(...L.map(l => abs(l[q]) + l[3])) + R * .07), f(x, y, z) {
      const h = hull(x, y, z); if (h > R * .35) return h - R * .1
      let a = 1e9, b = 1e9, c = 1e9; for (const p of P) { const d = hypot(x - p[0], y - p[1], z - p[2]); if (d < a) { c = b; b = a; a = d } else if (d < b) { c = b; b = d } else if (d < c) c = d }
      const inside = max(hypot(c - a, b - a) * .5 - w, h), rim = hypot((b - a) * .5, h) - w * 1.25
      return min(smin(inside, rim, w), lamps(x, y, z)) * .82 }, mats: [SHELL, FRUIT], slow: 2.4, thin: w * 1.7, mat: (x, y, z) => lamps(x, y, z) < R * .02 ? 1 : 0, grow: () => .10}
  }},
  // A small sun in a cage of bone, and out of the cage go needles longer than itself. (living, size)
  urchin: {make(R, r) {
    // Needles all round, or only in a wheel, or only upward like a crown, or in two brushes at the poles.
    const way = floor(r(4) * 4), fat = r(3), n = 14 + floor(r(1) * [26, 14, 18, 16][way]), core = R * mix(.24, .50, fat), wall = R * .055, bent = (r(5) - .5) * 1.3, S = []
    for (let i = 0; i < n; i++) { let [x, y, z] = around(n, i); y = [y, y * .16, y * .62 + .42, (y < 0 ? -1 : 1) * (.8 + abs(y))][way]; const l = hypot(x, y, z), k = max(core * 1.35, R * mix(mix(.45, .75, fat), 1, r(20 + i) ** mix(.4, 1.6, r(8)))); S.push([x / l, y / l, z / l, k]) }
    const holes = Array.from({length: 20}, (_, i) => around(20, i)), hole = core * mix(.26, .34, r(6)), sun = core * .46
    return {ext: [R * 1.03, R * (way === 1 ? .66 : 1.03), R * 1.03], f(x, y, z) {
      const l = hypot(x, y, z), a = bent * max(0, l / R - .4), c = cos(a), s = sin(a), X = x * c - z * s, Z = x * s + z * c; let d = abs(l - core) - wall
      if (d < R * .2) { let g = 1e9; for (const h of holes) { const t = x * h[0] + y * h[1] + z * h[2]; if (t > 0) g = min(g, sqrt(max(0, l * l - t * t))) } d = smax(d, hole - g, wall) }
      let q = null, top = -9; for (const e of S) { const t = X * e[0] + y * e[1] + Z * e[2]; if (t > top) { top = t; q = e } }
      const t = min(q[3], max(core, top)), needle = hypot(X - q[0] * t, y - q[1] * t, Z - q[2] * t) - R * mix(.062, .024, (t - core) / (q[3] - core))
      return min(smin(d, needle, R * .07), l - sun) * .80 }, mats: [SHELL, FRUIT], slow: 2, steep: 1.7, thin: R * .048, radial: 1, mat: (x, y, z) => hypot(x, y, z) < sun * 1.4 ? 1 : 0, grow: (x, y, z) => { const l = hypot(x, y, z); return l > core * .8 && l < core * 1.3 ? .8 : .05 }}
  }},
  // Columns of stone in a crowd, shoulder to shoulder, each of its own height, above and below. (gravity)
  columns: {make(R, r) {
    const w = R * mix(.090, .125, r(1)), top = floor(r(2) * 4), foot = floor(r(4) * 3), wide = mix(.50, .74, r(5)), turn = r(3) * TAU, C = []
    for (let q = -5; q <= 5; q++) for (let p = -5; p <= 5; p++) { const x = (p + q * .5) * w * 1.80, z = q * w * 1.56, k = hypot(x, z) / R / wide; if (k > 1) continue
      const i = (q + 5) * 11 + p + 5, along = (x * cos(turn) + z * sin(turn)) / R / wide, hi = [1.02 - .98 * k ** .8, .06 + .92 * k ** 3, .50 + .50 * along, .48 + .46 * sin(k * 8 + turn)][top] + (r(20 + i) - .5) * .20, lo = [.95 - .85 * k ** .7, .16, .45 - .42 * along][foot] * mix(.75, 1.2, r(150 + i)); C.push([x, z, max(.07, min(1, hi)) * R, -max(.09, min(1, lo)) * R]) }
    return {ext: [R * .84, R * 1.04, R * .84], f(x, y, z) {
      const e = hypot(x, z) - R * .86; if (e > R * .3) return e; let d = 1e9; for (const c of C) { const X = abs(x - c[0]), Z = abs(z - c[1]); if (X - w * 1.2 > d || Z - w * 1.2 > d) continue
        const side = max(X, X * .5 + Z * .866) - w * .84, end = max(y - c[2], c[3] - y); d = min(d, max(side, end) + .1 * w * ss(-w * .2, 0, side) * ss(-w * .2, 0, end)) }
      return d * .9 }, mats: [ROCK, MASON], windows: 1, slow: 2.4, thin: w * 1.3, mat: (x, y, z) => ss(R * .02, -R * .06, y), grow: (x, y, z, nx, ny) => ny > .6 ? .9 : ny < -.6 ? .5 : .06}
  }},
  // Roofs over roofs, each corner turned up; and its reflection hangs below it, as solid as itself. (place)
  pagoda: {make(R, r) {
    const sides = [3, 4, 5, 6][floor(r(1) * 4)], n = 3 + floor(r(2) * 3), Q = TAU / sides, up = mix(.10, .24, r(3)), body = mix(.34, .5, r(4)), twin = r(5) < .55 ? 1 : mix(.35, .6, r(5)), slim = min(mix(.60, .86, r(6)), .92 * cos(Q / 2)), turn = (r(7) - .5) * .5, T = []
    let y = .06; for (let i = 0; i < n; i++) { const k = i / n, h = .92 / n * mix(1.15, .85, k); T.push([y * R, h * R, R * slim * mix(1, .30, k ** .8)]); y += h }
    const half = (x, y, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const t = T[i], a = atan2(z, x) + turn * i, b = a - round(a / Q) * Q, q = hypot(x, z), u = q * cos(b), v = abs(q * sin(b)), corner = min(1, v / max(.01, t[2] * Math.tan(Q / 2))), h = y - t[0]
        const wall = max(u - t[2] * body, -h, h - t[1] * .72), s = min(1.2, u / t[2]), eave = t[1] * (.98 - .52 * s ** .75) + R * up * corner * corner * s * s * .55, roof = max(abs(h - eave) * .78 - R * .026, u - t[2]); d = min(d, wall, roof) }
      const top = T[n - 1][0] + T[n - 1][1]; return min(d, cone(x, y, z, 0, top * .9, 0, 0, R * 1.02, 0, R * .045, R * .022)) }
    return {ext: [R * min(1.05, slim * 1.12 / cos(Q / 2)), R * 1.07, R * min(1.05, slim * 1.12 / cos(Q / 2))], f(x, y, z) { const l = hypot(x, y, z); if (l > R * 1.5) return l - R * 1.25; const base = max(hypot(x, z) - R * slim * .62, abs(y) - R * .07); return min(half(x, y, z), half(x, -y / twin, z) * twin, base) * .72 }, mats: [MASON, ROCK], windows: 1, slow: 2.4, steep: 1.9, thin: R * .048, mat: (x, y) => abs(y) < R * .075 ? 1 : 0, grow: (x, y, z, nx, ny) => abs(y) < R * .09 ? .9 : ny > .5 ? .28 : .03}
  }},
  // One wall that is never pierced and has no edge, folded until it fills a room: two mazes that never meet, one on each side of it. (material)
  maze: {make(R, r) {
    const form = floor(r(3) * 4), k = mix(...[[5.2, 7.4], [6.2, 8.4], [5.6, 7.6], [7.4, 9]][form], r(1)) / R, t = mix(.26, .40, r(2)), o = [r(4) * 6, r(5) * 6, r(6) * 6], other = r(7) < .45, drift = r(8) < .5 ? .35 / R : 0
    const hull = [(x, y, z) => hypot(x, y, z) - R * .92, (x, y, z) => max(abs(x), abs(y), abs(z)) - R * .64, (x, y, z) => max(hypot(x, z) - R * (.34 + .5 * (y / R) ** 2), abs(y) - R * .92), (x, y, z) => hypot(hypot(x, z) - R * .60, y) - R * .34][form]
    return {ext: [[.95, .95, .95], [.66, .66, .66], [.80, .95, .80], [.97, .37, .97]][form].map(e => e * R), f(x, y, z) {
      const h = hull(x, y, z); if (h > R * .25) return h * .8; const g = k * (1 + drift * y), a = x * g + o[0], b = y * g + o[1], c = z * g + o[2], w = other ? cos(a) + cos(b) + cos(c) : sin(a) * cos(b) + sin(b) * cos(c) + sin(c) * cos(a)
      return smax((abs(w) - t) / (k * 1.75), h, R * .03) * .85 }, mats: [SHELL, ROCK], slow: 1.6, thin: max(R * .05, t * .9 / k), mat: (x, y, z) => ss(-R * .10, -R * .02, hull(x, y, z)) * .0, grow: (x, y, z, nx, ny) => hull(x, y, z) > -R * .06 ? .5 : ny > .5 ? .30 : .04}
  }},
  // Bowls on a winding stem, each full to its lip and pouring into the next. (gravity)
  cascade: {make(R, r) {
    const n = 7 + floor(r(1) * 5), turns = mix(1.1, 2.3, r(2)) * (r(3) < .5 ? -1 : 1), B = [], grow = r(4) < .5; for (let i = 0; i < n; i++) { const k = i / (n - 1), a = k * turns * TAU + r(5) * TAU, q = R * mix(.52, .30, grow ? 1 - k : k), w = R * mix(.17, .36, grow ? k : 1 - k); B.push([cos(a) * q, R * mix(.72, -.72, k), sin(a) * q, w]) }
    const pool = (x, y, z) => { let d = 1e9; for (const b of B) d = min(d, max(hypot(x - b[0], (y - b[1]) * 1.25, z - b[2]) - b[3] * .90, y - b[1] - b[3] * .02)); return d }
    const rest = (x, y, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const b = B[i], px = x - b[0], py = y - b[1], pz = z - b[2], l = hypot(px, py * 1.25, pz) - b[3]; if (l < d + b[3]) { const shell = smax(abs(l + R * .028) * .8 - R * .028, py - b[3] * .10, R * .02); d = min(d, shell) } d = smin(d, cone(x, y, z, 0, b[1] - R * .2, 0, b[0], b[1] - b[3] * .78, b[2], R * .05, R * .028), R * .06)
          if (i < n - 1) { const c = B[i + 1], ex = c[0] - b[0], ez = c[2] - b[2], e = hypot(ex, ez) || 1, sx = b[0] + ex / e * b[3], sz = b[2] + ez / e * b[3]; d = min(d, cone(x, y, z, sx, b[1] + b[3] * .06, sz, mix(sx, c[0], .55), c[1], mix(sz, c[2], .55), R * .030, R * .026)) } }
      return smin(d, cone(x, y, z, 0, R * .95, 0, 0, -R * .98, 0, R * .035, R * .07), R * .05) }
    return {ext: [R * .98, R * 1.04, R * .98], f(x, y, z) { const l = hypot(x, y, z); if (l > R * 1.5) return l - R * 1.25; return min(rest(x, y, z), pool(x, y, z)) * .84 }, mats: [SHELL, PLANET], core: 1e9, slow: 3, thin: R * .046, mat: (x, y, z) => pool(x, y, z) < rest(x, y, z) + R * .004 ? 1 : 0, grow: (x, y, z, nx, ny) => pool(x, y, z) < R * .03 ? .16 : .14}
  }},
}
