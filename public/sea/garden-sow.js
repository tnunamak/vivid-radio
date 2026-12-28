// What grows on a world, and the shade it casts on the ground under it. A page's helper does this beside the page, right after it
// carves the world (garden-carver.js); a film, and a page without a helper, do it on the page, a little in each step (garden.js).
// The same code, so the same plants in the same places.
import {hash} from "./garden-forms.js"

const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

/** kinds: for each plant kind its size, room and whether it is known or stands upright. noise: the atlas's. amount: how much grows. */
export function createSower(THREE, {kinds: KINDS, noise, amount}) {
  const NAMES = Object.keys(KINDS), q0v = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3()
  function* sow(w, solid, guests) {
    const {position: P, normal: M, info: F, index: I} = solid, f = w.form, plants = NAMES.map(() => []), tris = I.length / 3, sums = new Float64Array(tris), scale = w.vast ? 2.2 : mix(.45, .95, ss(2, 9, w.R)), growth = (guests?.from ?? w).growth, own = (guests?.from ?? w).families
    let area = 0; for (let t = 0; t < tris; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; sums[t] = area += .5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); if (t % 6000 === 5999) yield }
    const grid = new Map(), G = 2.2 * scale, key = (x, y, z) => (Math.floor(x / G) + 500) * 1e6 + (Math.floor(y / G) + 500) * 1e3 + Math.floor(z / G) + 500, known = mix(.5, 1, ss(2.5, 16, w.R)); let done = 0
    const wide = 1.7 / w.R + .02, off = w.seed % 50, bare = .40 - growth.cover * (w.vast ? .62 : .80) * mix(.8, 1.15, hash(w.seed, 4, 5)); // where the noise is above this, things grow
    const limit = Math.min(w.vast ? 7 : 2.6, w.R * .20 + .12), thinOut = amount < 1 ? Math.sqrt(amount) : 1
    for (const [gap, small, most] of guests ? [[1.5, 0, 110], [.9, 1, 130], [.9, 2, 60]] : [[1.5, 0, 420], [.8, 1, 1100], [.9, 2, 520]]) {
      const name = growth.kinds[small === 2 ? 1 : 0], kind = KINDS[name], i = NAMES.indexOf(name), base = kind.known ? known * (w.vast ? 1.25 : 1) : scale, n = Math.min(most * 9, area / (gap * base) ** 2 * 1.6) * thinOut; let taken = 0
      for (let e = 0; e < n && taken < most * thinOut; e++) {
        if (e % 160 === 159) yield
        const r = (small + (guests ? 5 : 0)) * 100000 + e, at = hash(r, w.seed, 1) * area; let lo = 0, hi = tris - 1; while (lo < hi) { const m = lo + hi >> 1; sums[m] < at ? lo = m + 1 : hi = m }
        let u = hash(r, w.seed, 2), v = hash(r, w.seed, 3); if (u + v > 1) { u = 1 - u; v = 1 - v } const s = 1 - u - v, a = I[lo * 3], b = I[lo * 3 + 1], c = I[lo * 3 + 2], at3 = (A, o, n) => A[a * n + o] * s + A[b * n + o] * u + A[c * n + o] * v
        let x = at3(P, 0, 3), y = at3(P, 1, 3), z = at3(P, 2, 3), nx = at3(M, 0, 3), ny = at3(M, 1, 3), nz = at3(M, 2, 3); const k = Math.hypot(nx, ny, nz); if (k < .6) continue; nx /= k; ny /= k; nz /= k
        if (guests && Math.hypot(x - guests.x, y - guests.y, z - guests.z) > guests.reach) continue
        if (hash(r, w.seed, 4) > (guests ? .6 : f.grow(x, y, z, nx, ny, nz))) continue
        if (!guests && noise(x * wide + off, y * wide, z * wide) + .30 * noise(x * wide * 3.1, y * wide * 3.1 + off, z * wide * 3.1) < bare + (small === 2 ? .04 : 0)) continue
        if (kind.upright && !f.radial && Math.abs(ny) < .55) continue
        const d = f.f(x, y, z); x -= nx * d; y -= ny * d; z -= nz * d
        const l = Math.hypot(x, y, z) || 1
        let size = Math.min(kind.known ? 9 : limit, mix(kind.size[0], kind.size[1], Math.pow(hash(r, w.seed, 7), small ? 2.2 : 1)) * (small && !kind.known ? .66 : 1.1) * base); if (f.soft && !kind.known) size *= .62
        const space = kind.room * size, X = Math.floor(x / G), Y = Math.floor(y / G), Z = Math.floor(z / G); let free = true
        for (let q = 0; q < 27 && free; q++) { const list = grid.get(key((X + q % 3 - 1 + .5) * G, (Y + Math.floor(q / 3) % 3 - 1 + .5) * G, (Z + Math.floor(q / 9) - 1 + .5) * G)); if (list) for (let m = 0; m < list.length; m += 4) if ((list[m] - x) ** 2 + (list[m + 1] - y) ** 2 + (list[m + 2] - z) ** 2 < (list[m + 3] + space) ** 2 * .32) { free = false; break } }
        if (!free) continue
        const cell = key(x, y, z), list = grid.get(cell); list ? list.push(x, y, z, space) : grid.set(cell, [x, y, z, space])
        dir.set(nx, ny, nz); if (f.radial) dir.lerp(q0v.set(x / l, y / l, z / l), kind.upright ? .9 : .4).normalize(); else if (kind.upright) dir.lerp(q0v.set(0, Math.sign(ny), 0), .85).normalize()
        q1.setFromUnitVectors(up, dir); q1.multiply(q2.setFromAxisAngle(up, hash(r, w.seed, 8) * 6.283))
        const near = noise(x * .16 / scale, y * .16 / scale + w.seed % 31, z * .16 / scale), roll = hash(r, w.seed, 9), family = small === 2 ? own[2] : own[near + (roll - .5) * .12 > .04 ? 1 : 0], sink = .04 * size
        plants[i].push(x - dir.x * sink, y - dir.y * sink, z - dir.z * sink, size, q1.x, q1.y, q1.z, q1.w, family + (guests ? 10 : 0), hash(r, w.seed, 11), hash(r, w.seed, 12) * .98, w.slot + Math.min(.97, at3(F, 1, 4) * .95), hash(r, w.seed, 13) < .5 ? 0 : 1)
        if (name === "house" && !small && hash(r, w.seed, 14) < .62) for (let j = 1, tall = 1 + Math.floor(hash(r, w.seed, 15) ** 1.4 * (w.vast ? 10 : 4)), last = plants[i].length - 13; j <= tall; j++) { const o = plants[i].slice(last, last + 13), up_ = size * .50 * j * (1 - .018 * j); o[0] += dir.x * up_; o[1] += dir.y * up_; o[2] += dir.z * up_; o[3] = size * (1 - .045 * j); o[10] = o[10] * .3 + j; plants[i].push(...o) } // a tower: house on house
        if (size > .45 && !guests) (w.feet ??= []).push(x, y, z, Math.max(.35, space * 1.2))
        taken++; if (++done % 30 === 0) yield
      }
      yield
    }
    return plants
  }
  function* shadeFeet(w, solid, patient) { // what stands on a surface darkens it
    if (!w.feet) return; const {position: P, info: F} = solid, cells = new Map(), C = 1.6, key = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + z + 500
    for (let v = 0; v < P.length; v += 3) { const k = key(Math.floor(P[v] / C), Math.floor(P[v + 1] / C), Math.floor(P[v + 2] / C)), l = cells.get(k); l ? l.push(v) : cells.set(k, [v]); if (v % 9000 === 8997) yield }
    let seen = 0 // a wide foot looks at many points, so a page rests by those; a film keeps its old count, so that its worlds stand in the same picture
    for (let e = 0; e < w.feet.length; e += 4) { const [x, y, z, r] = [w.feet[e], w.feet[e + 1], w.feet[e + 2], w.feet[e + 3]], n = Math.ceil(r / C); if (patient ? seen > 12000 : e % 100 === 96) { seen = 0; yield }
      for (let c = -n; c <= n; c++) for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const l = cells.get(key(Math.floor(x / C) + a, Math.floor(y / C) + b, Math.floor(z / C) + c)); if (!l) continue; seen += l.length; for (const v of l) { const d = Math.hypot(P[v] - x, P[v + 1] - y, P[v + 2] - z) / r; if (d < 1) { const o = v / 3 * 4 + 2, k = F[o] > .5 ? 1 : 0; F[o] = k + (1 - (1 - (F[o] - k) * 4) * (.45 + .55 * d * d)) * .25 } } } } }
  return {sow, shadeFeet}
}
