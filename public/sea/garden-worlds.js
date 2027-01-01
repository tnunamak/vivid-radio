// The worlds: what floats in the endless sea, and where.
//
// Each world is a living or familiar thing with one or two of its size, place, gravity or material changed. It is written as a
// distance function f(x,y,z): metres to its surface, negative inside. From that one rule come the solid form, its shade, the
// places where plants can root, and the clearance the camera and the animals steer by.
//
// Where: two endless lattices. Small worlds (radius 3 to 10 m) every 34 m, colossal ones (20 to 42 m) every 104 m.
// A cell's world depends on its coordinates and the seed alone, so any place can be visited in any order and is the same on return.
import {hash} from "./garden-forms.js"
import {composeWorld} from "./garden-compose.js"
import {STRANGE} from "./garden-strange.js"
import {SEASONS} from "./almanac.js"
const {sin, cos, abs, max, min, floor, exp, pow, sqrt, atan2, round, PI} = Math, TAU = PI * 2
const mix = (a, b, x) => a + (b - a) * x, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }, smax = (a, b, k) => -smin(-a, -b, k)
const box = (x, y, z, bx, by, bz) => { const dx = abs(x) - bx, dy = abs(y) - by, dz = abs(z) - bz; return hypot(max(dx, 0), max(dy, 0), max(dz, 0)) + min(max(dx, max(dy, dz)), 0) }
const seg = (x, y, z, ax, ay, az, bx, by, bz, r) => { const px = x - ax, py = y - ay, pz = z - az, ex = bx - ax, ey = by - ay, ez = bz - az
  const h = min(1, max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez))); return hypot(px - ex * h, py - ey * h, pz - ez * h) - r }

export function createNoise(seed) { // smooth, about -1..1
  const T = new Uint8Array(512); for (let i = 0; i < 256; i++) T[i] = i
  for (let i = 255; i > 0; i--) { const j = floor(hash(i, seed, 91) * (i + 1)), a = T[i]; T[i] = T[j]; T[j] = a } T.copyWithin(256, 0, 256)
  const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v) }
  return (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, e = y - j, d = z - k, u = f * f * f * (f * (f * 6 - 15) + 10), v = e * e * e * (e * (e * 6 - 15) + 10), w = d * d * d * (d * (d * 6 - 15) + 10)
    const I = i & 255, A = T[I] + (j & 255), B = T[I + 1] + (j & 255), a0 = T[A & 255] + (k & 255), a1 = T[A + 1 & 255] + (k & 255), b0 = T[B & 255] + (k & 255), b1 = T[B + 1 & 255] + (k & 255)
    return mix(mix(mix(g(T[a0], f, e, d), g(T[b0], f - 1, e, d), u), mix(g(T[a1], f, e - 1, d), g(T[b1], f - 1, e - 1, d), u), v), mix(mix(g(T[a0 + 1], f, e, d - 1), g(T[b0 + 1], f - 1, e, d - 1), u), mix(g(T[a1 + 1], f, e - 1, d - 1), g(T[b1 + 1], f - 1, e - 1, d - 1), u), v), w) }
}

// Materials the shader knows: 0 living rock, 1 petal, 2 shell, 3 masonry with windows, 4 planet, 5 lamp fruit, 6 cloth.
// A form is made of at most two of them; mat(x,y,z) says how much of the second. thin = its thinnest part, in metres.
// Cloth also has stripe(x,y,z): 0 in the middle of the band, 1 at its hem.
export const ROCK = 0, PETAL = 1, SHELL = 2, MASON = 3, PLANET = 4, FRUIT = 5, CLOTH = 6

// make(R, r, N) -> {f, ext: [x,y,z] half size, mat(x,y,z), grow(x,y,z,nx,ny,nz) 0..1 how readily plants take, fold}. r(n) = the world's own numbers, 0..1.
const FAMILIES = {
  // A garden on every side of a drifting stone. Its down is its own middle. (gravity)
  stone: {big: 0, make(R, r, N) {
    const a = R * .74, b = R * mix(.30, .74, r(1)), c = R * mix(.42, .74, r(2)), hole = r(3) < .45, tilt = r(4) * TAU, ox = cos(tilt), oz = sin(tilt), lumps = [0, 1, 2, 3].map(i => { const t = i * 2.4 + r(5) * 6, y = r(10 + i) * 1.8 - .9, q = sqrt(1 - y * y); return [cos(t) * q * a * .85, y * b * 1.15, sin(t) * q * c * .85, R * mix(.16, .36, r(20 + i))] }), s = 1.9 / sqrt(R)
    return {ext: [R * 1.2, R * 1.12, R * 1.2], f(x, y, z) {
      const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c); let d = k0 < .02 ? -b : k0 * (k0 - 1) / k1
      if (d > R * .6) return d * .8
      for (const l of lumps) d = smin(d, hypot(x - l[0], y - l[1], z - l[2]) - l[3], R * .3)
      const n = N(x * .3, y * .3, z * .3); d -= n * R * .24 + N(x * s, y * s * 1.7, z * s) * R * .07
      const l = (y + n * 1.6) * 1.1, e = l - floor(l); d += (ss(.0, .75, e) - ss(.75, 1, e)) * min(.5, R * .07) - .12     // ledges, worn into the stone in layers
      if (hole) d = smax(d, R * .24 - hypot(x * ox + z * oz - R * .28, y - b * .1 + n) - n * .5, R * .16)
      return d * .8 }, grow: () => 1, mats: [ROCK, ROCK], slow: 1.5, radial: 1, steep: 2.2, thin: 2}
  }},
  // A flower as wide as a stadium. It shuts at night, slowly, as something that heavy would. (size)
  bloom: {big: 1, make(R, r, N) {
    const n1 = 6 + floor(r(1) * 4), n2 = n1 + 2, rise = mix(.35, .8, r(2)), curl = mix(.35, .75, r(3)), bend = r(4) * TAU, len2 = mix(.62, .8, r(5)), slim = mix(.8, 1.05, r(6)), pointed = r(7), t0 = max(.15, R * .020)
    const layer = (x, y, z, rr, a, n, len, up, off) => { const q = TAU / n, th = (a + off) - round((a + off) / q) * q, L = R * len, s = min(1.25, rr / L), W = L * PI / n * slim * 1.22 * pow(max(s, .001), .72) * sqrt(max(0, 1 - pow(s, mix(5, 2.2, pointed)))), v = th * rr
      const y0 = L * (up * s - curl * s * s * s * .62) + .32 * v * v / (W + 1.5) + .012 * L * sin(s * 9 + th * 4) - .1 * L
      return smax(abs(y - y0) * .74 - t0 * (1.25 - .55 * s) - .05 * cos(v * 2.6), (abs(v) - W) * .62, .5) }
    return {ext: [R, R * 1.02, R], fold: R, f(x, y, z) {
      const l = hypot(x, y, z); if (l > R * 1.25) return l - R * 1.12
      const rr = hypot(x, z), a = atan2(z, x); let d = min(layer(x, y, z, rr, a, n1, .97, rise, 0), layer(x, y - R * .05, z, rr, a, n2, len2, rise * 1.35 + .1, .4))
      d = smin(d, hypot(x, (y - R * .02) * 1.35, z) * .85 - R * .17, R * .06)
      const h = -y / R, sx = x - sin(h * 2.4) * R * .16 * cos(bend), sz = z - sin(h * 2.4) * R * .16 * sin(bend); if (y < 0) d = smin(d, max(hypot(sx, sz) - R * (.045 + .06 * max(0, .3 - h) + .012 * sin(y * 1.3)), y < -R * .92 ? -R * .92 - y : -9) * .8, R * .07) // a stalk with nothing to stand on
      return d }, mats: [ROCK, PETAL], soft: 1, steep: 2.8, thin: t0 * 1.7, mat: (x, y, z) => max(ss(-R * .16, -R * .06, y), ss(R * .2, R * .3, hypot(x, z))),
      grow: (x, y, z, nx, ny) => { const rr = hypot(x, z) / R; return y < -R * .08 && rr < .25 ? .8 : rr < .2 ? .85 : ny > .25 ? .16 * ss(.75, .25, rr) + .32 * ss(.82, .95, rr) : .05 }}
  }},
  // A ribbed hall that is also a shell: walk in at the mouth and it winds away to nothing. (size, material)
  hall: {big: 1, make(R, r, N) {
    const b = mix(.135, .19, r(1)), k = mix(.40, .5, r(2)), ribs = 14 + floor(r(3) * 8), A = R / (1 + k) * .98, wall = max(.42, R * .032), flat = mix(.8, 1.15, r(4))
    return {ext: [R, R, R * .56 / min(1, flat)], f(x, y, z) {
      const q = hypot(x, y), a = atan2(y, x); let best = 1e9
      for (let n = 0; n < 4; n++) { const t = (a < 0 ? a + TAU : a) + n * TAU, c = A * exp(-b * t); if (c < R * .07 && n) break
        const u = q - c, w = z * flat, l = hypot(u, w), T = c * k, psi = abs(atan2(w, u)), beat = .5 + .5 * cos(t * ribs), rib = pow(beat, 5)
        let d = abs(l - T) - wall * (.55 + .45 * c / A) - rib * T * .085
        const gap = ss(.42, .1, beat), arch = min(psi - .5, 1.95 - psi) * T; d = smax(d, min(arch, (.52 - beat) * T * .9) * .8, .35 * wall) // tall windows between the ribs
        if (n === 0 && t < .3) d = max(d, (.3 - t) * q * .9)   // the mouth
        best = min(best, d) }
      return best * .72 }, mats: [SHELL, SHELL], thin: wall * 1.5, grow: (x, y, z, nx, ny, nz) => { const q = hypot(x, y); return .22 + .5 * ss(.1, .8, ny) + (N(x * .2, y * .2, z * .2) > .1 ? .35 : 0) }}
  }},
  // A planet small enough to swim around, with a ring of living stones. (size)
  planet: {big: 0, make(R, r, N) {
    const P = R * mix(.44, .54, r(1)), bands = 1 + floor(r(2) * 3), sea = mix(-.12, .1, r(3)), ring = []; for (let i = 0; i < bands; i++) ring.push([R * mix(.76, .97, bands === 1 ? .6 : i / (bands - 1)), R * mix(.022, .055, r(5 + i))])
    return {ext: [R * 1.06, R * .62, R * 1.06], spin: .03, f(x, y, z) {
      const l = hypot(x, y, z), rr = hypot(x, z), land = N(x * 2.1 / P, y * 2.1 / P, z * 2.1 / P) + .45 * N(x * 5 / P, y * 5 / P, z * 5 / P); let d = l - P - max(sea, land) * P * .17
      const a = atan2(z, x); for (const g of ring) { const lump = N(cos(a) * 7 + g[0], sin(a) * 7, 3) * .5 + .5, e = hypot(max(abs(rr - g[0]) - g[1] * (.4 + lump), 0), y - .12 * sin(a * 3 + g[0])) - .30 * (.35 + lump * 1.1) - .12 * N(x * 1.4, y * 1.4, z * 1.4); d = min(d, e) }
      return d * .85 }, mats: [ROCK, PLANET], slow: 1.5, thin: 1.2, radial: 1, core: P * (1 + sea * .17) + R * .006, mat: (x, y, z) => ss(R * .72, R * .64, hypot(x, y, z)), grow: (x, y, z) => { const l = hypot(x, y, z); return l > R * .68 ? 1 : N(x * 2.1 / P, y * 2.1 / P, z * 2.1 / P) + .45 * N(x * 5 / P, y * 5 / P, z * 5 / P) > sea + .02 ? .85 : 0 }}
  }},
  // A town that hangs in the water and grows both ways from its own middle, lamps lit, coral over the roofs. (place, gravity)
  towers: {big: .5, make(R, r, N) {
    const n = 9 + floor(r(1) * 6), T = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(2) * 6, q = R * .42 * sqrt((i + .3) / n), w = R * mix(.052, .098, r(30 + i)); T.push([cos(a) * q, sin(a) * q, w, R * mix(.5, .98, r(50 + i)) * (1 - .35 * q / R), R * mix(.12, .6, r(70 + i) ** 1.6), w * mix(.06, .5, r(90 + i) ** 2), r(110 + i) * 1.57]) }
    return {ext: [R * .62, R * 1.02, R * .62], f(x, y, z) {
      const m = hypot(x, y * 3.4, z); let d = (m - R * .47 - N(x * .4, y * .4, z * .4) * R * .07) * .5; const reach = hypot(x, z) - R * .55; if (reach > 2) return max(reach, .3)
      for (const t of T) { const dx = x - t[0], dz = z - t[1], far = hypot(dx, dz) - t[2] * 1.6; if (far > d) continue
        const L = y < 0 ? t[3] : t[4], v = abs(y) / L, w = t[2] * (v < .38 ? 1 : v < .68 ? .82 : v < .87 ? .62 : max(.05, (1 - v) * 3.6)) * (1 + .07 * ss(.9, 1, cos(y * 4.4))), c = cos(t[6]), s = sin(t[6]), X = abs(dx * c + dz * s) - w, Z = abs(dz * c - dx * s) - w
        const e = hypot(max(X + t[5], 0), max(Z + t[5], 0)) + min(max(X, Z) + t[5], 0) - t[5]
        d = min(d, max(e, abs(y) - L) * .85) }
      return d }, mats: [ROCK, MASON], slow: 1.6, thin: R * .06, windows: 1, mat: (x, y, z) => ss(R * .5, R * .62, hypot(x, y * 3.4, z)), grow: (x, y, z, nx, ny) => hypot(x, y * 3.4, z) < R * .56 ? 1 : abs(ny) > .5 ? .9 : .13 + (N(x * .45, y * .3, z * .45) > .18 ? .4 : 0)}
  }},
  // A bridge that closed into a ring and forgot which way was down. (gravity)
  bridge: {big: .45, make(R, r, N) {
    const n = 17 + 2 * floor(r(1) * 4), A = R * .72, turns = r(2) < .5 ? 1 : 2, tall = R * mix(.21, .27, r(3)), deep = R * .035 + .12, slab = max(.15, R * .013), phase = r(4) * TAU
    return {ext: [R * 1.06, R * .36, R * 1.06], f(x, y, z) {
      const rr = hypot(x, z), a = atan2(z, x), e = hypot(rr - A, y); if (e > tall * 2) return e - tall * 1.35
      const w = a * turns + phase, c = cos(w), s = sin(w), u = (rr - A) * c + y * s, v = -(rr - A) * s + y * c, q = TAU / n, t = (a - round(a / q) * q) * rr, half = q * A * .5
      let d = smax(abs(u) - tall, abs(v) - deep * (1 + .5 * ss(.72, .8, u / tall)), .12)
      const top = tall * .28, hw = half * .72, hole = u > top ? hypot(t, u - top) - hw : max(abs(t) - hw, -(u + tall * 1.2)); d = smax(d, -hole, .12)
      const small = half * .5, t2 = abs(abs(t) - half * .5), lane = hypot(t2, u - tall * .0 - top - hw - small * .2) - small * .32
      d = min(smax(d, -lane, .06), smax(abs(abs(u) - tall * 1.02) - slab, abs(v) - deep * 1.35, .08)) // a deck on both sides: neither is the top
      return (d + N(x * 1.1, y * 1.1, z * 1.1) * .05) * .8 }, mats: [MASON, MASON], thin: slab * 2, windows: 0, grow: (x, y, z) => N(x * .22, y * .22, z * .22) > -.05 ? .75 : .16}
  }},
  // A tree with a crown at each end. (gravity)
  tree: {big: .4, make(R, r, N) {
    const S = [], pads = [], grow = (x, y, z, dx, dy, dz, l, w, level, id) => { const bx = x + dx * l, by = y + dy * l, bz = z + dz * l; S.push([x, y, z, bx - x, by - y, bz - z, w, w * .68, 1 / (l * l)]); if (level === 2) pads.push([bx, by, bz, R * mix(.13, .21, hash(id, 1, 9))]); if (level > 1) return
      const kids = level ? 3 : 5; for (let i = 0; i < kids; i++) { const t = i / kids * TAU + hash(id, i, 3) * 2 + r(1) * 6, k = mix(.55, .95, hash(id, i, 5)), ex = cos(t) * k, ez = sin(t) * k, q = dy > 0 ? 1 : -1; let nx = dx * .6 + ex, ny = dy * .6 + q * .32 * (level < 2 ? 1 : .1), nz = dz * .6 + ez; const m = hypot(nx, ny, nz); grow(bx, by, bz, nx / m, ny / m, nz / m, l * mix(.66, .86, hash(id, i, 7)), w * .66, level + 1, id * 4 + i + 1) } }
    grow(0, 0, 0, .12, .99, 0, R * .34, R * .125, 0, 1); grow(0, 0, 0, -.1, -.99, .1, R * .34, R * .125, 0, 2)
    return {ext: [R * 1.02, R * 1.02, R * 1.02], f(x, y, z) { const far = hypot(x, y, z) - R * 1.05; if (far > 2) return far; let d = 1e9
      for (const s of S) { const px = x - s[0], py = y - s[1], pz = z - s[2], h = min(1, max(0, (px * s[3] + py * s[4] + pz * s[5]) * s[8])), e = hypot(px - s[3] * h, py - s[4] * h, pz - s[5] * h) - mix(s[6], s[7], h); if (e < d + 1) d = smin(d, e, R * .06) }
      for (const s of pads) { const e = hypot(x - s[0], (y - s[1]) * 2.1, z - s[2]) - s[3]; if (e < d + 1.5) d = smin(d, e * .6 + (e < 1 ? N(x * 6 / R, y * 6 / R, z * 6 / R) * R * .035 : 0), R * .05) }
      return (d + (d < 1 ? N(x * .9, y * .35, z * .9) * .014 * R : 0)) * .85 }, mats: [ROCK, ROCK], slow: 7, thin: R * .05, grow: (x, y, z) => mix(.25, 1, ss(.3, .62, hypot(x, y, z) / R))}
  }},
  // A fruit split open, its seeds still burning. (size, material)
  fruit: {big: .15, make(R, r, N) {
    const splits = 1 + floor(r(3) * 3), w = mix(.42, .62, r(1)) / (splits > 1 ? 1.35 : 1), Q = TAU / splits, lobes = 5 + floor(r(2) * 4), T = R * .13, seeds = []; for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + .5) / 46, q = sqrt(1 - y * y), a = i * 2.39996; seeds.push([cos(a) * q * R * .66, y * R * .66, sin(a) * q * R * .66, R * mix(.07, .13, r(10 + i))]) }
    return {ext: [R * 1.05, R * 1.2, R * 1.05], f(x, y, z) {
      const l = hypot(x, y, z), a = atan2(z, x); if (l > R * 1.5) return l - R * 1.25
      const rad = R * (.88 + .05 * cos(a * lobes) * sqrt(max(0, 1 - (y / (l + .01)) ** 2))); let d = abs(l - rad + T * .7) - T
      const turned = a + .35 * sin(y / R * 2.4), cut = (abs(turned - round(turned / Q) * Q) - w * sqrt(max(0, 1 - (y / R / .86) ** 2))) * max(.2, hypot(x, z)) ; d = smax(d, -cut * .8, R * .07)
      if (l < R * .95) for (const s of seeds) d = smin(d, hypot(x - s[0], y - s[1], z - s[2]) - s[3], .18)
      if (y > R * .7) d = smin(d, max(hypot(x - .2 * (y - R), z) - R * .06, y - R * 1.16) * .85, R * .1)
      return d * .85 }, mats: [ROCK, FRUIT], slow: 4, thin: T * 1.3, radial: 1, mat: (x, y, z) => ss(R * .80, R * .70, hypot(x, y, z)), grow: (x, y, z) => hypot(x, y, z) < R * .72 ? .04 : .9}
  }},
  // A mountain with a town in its heart: bare outside, terraces and lit windows within. (place, size)
  cavern: {big: 1, make(R, r, N) {
    const a = R * .95, b = R * mix(.68, .92, r(1)), c = R * .86, up = R * mix(-.02, .10, r(2)), st = R * .10, T = []; for (let i = 0; i < 9; i++) { const q = i * 2.39996 + r(3) * 6, l = R * .40 * sqrt((i + .4) / 9); T.push([cos(q) * l * 1.1, R * .26 + sin(q) * l * .8, R * mix(.028, .055, r(20 + i)), i % 3 === 2 ? -1 : 1, R * mix(.05, .42, r(40 + i))]) }
    const hollow = (x, y, z) => { const e = y / st, k = floor(e), t = y < up ? (k + ss(.62, 1, e - k)) * st : y; const way = max(hypot(x * .9 - R * .12 * sin(z * 2.2 / R), (t - up) * 1.25) - R * (.20 + .10 * ss(.5, 1, -z / R)), z - R * .3); return min(hypot(x * .84, (t - up) * 1.22, z - R * .44) - R * .56 - N(x * 2.6 / R, 7, z * 2.6 / R) * R * .09, way) } // a great mouth in front, and a way through to the back
    return {ext: [R * 1.12, R * 1.08, R * 1.05], f(x, y, z) {
      const l = hypot(x, y, z); if (l > R * 1.35) return l - R * 1.14
      const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c), n = N(x * 1.5 / R, y * 1.5 / R, z * 1.5 / R); let d = (k0 < .02 ? -b : k0 * (k0 - 1) / k1) - n * R * .24 - N(x * 4.6 / R, y * 7 / R, z * 4.6 / R) * R * .05
      if (d > R * .3) return d * .7
      d = smax(d, -hollow(x, y, z), R * .035)
      for (const t of T) { const lo = t[3] > 0 ? -R * .62 : up + R * .05, hi = t[3] > 0 ? -R * .28 + t[4] : R * .62, e = max(abs(x - t[0]), abs(z - t[1])) - t[2] * (1 + .10 * ss(.88, 1, cos(y * 3.2))), v = t[3] > 0 ? y - hi : hi - R * .30 - t[4] - y, cap = v + max(abs(x - t[0]), abs(z - t[1])) * .9; d = min(d, max(e, cap, t[3] > 0 ? lo - y : y - hi) * .8) }
      return d * .72 }, mats: [ROCK, MASON], windows: 1, slow: 2.4, thin: R * .05, calm: 1, mat: (x, y, z) => ss(R * .06, R * .02, hollow(x, y, z)), grow: (x, y, z, nx, ny) => hollow(x, y, z) < R * .04 ? (ny > .6 ? 1 : .04) : ny > .2 ? .5 : .08}
  }},
  // Sheets of cloth that lie folded on the water, one over another, and never settle. (material, gravity)
  folds: {big: .5, make(R, r, N) {
    const P = R * mix(.26, .36, r(1)), t0 = R * .009 + .05, k1 = mix(1.6, 2.6, r(2)) / R, k2 = mix(2.2, 3.6, r(3)) / R, p = r(4) * 6, A = R * mix(.18, .27, r(5))
    const wave = (x, y, z) => A * sin(x * k1 + p + 1.1 * sin(z * k1 * .8 + y * .9 / R)) + A * .62 * sin(z * k2 + x * k1 * .6 + p * 2 + y * 1.3 / R), rim = (i, a) => R * .98 * sqrt(max(.03, 1 - (i * P / R) ** 2)) * (.80 + .15 * sin(a * 2 + i * 2.4 + p) + .06 * sin(a * 5 - i * 2.3))
    return {ext: [R * 1.05, R * 1.22, R * 1.05], f(x, y, z) {
      const l = hypot(x, y, z); if (l > R * 1.4) return l - R * 1.25; const q = hypot(x, z), a = atan2(z, x), s = y - wave(x, y, z) * (.35 + .65 * q / R), i0 = round(s / P); let d = 1e9
      for (let i = i0 - 1; i <= i0 + 1; i++) { if (abs(i * P) > R * .97) continue; const e = rim(i, a), v = abs(s - i * P) * .74, u = (q - e) * .8; d = min(d, hypot(max(u, 0), v) - t0, hypot(u, v) - t0 * 1.25) }
      return smin(d, max(q - R * .06, abs(y) - R * .8), R * .08) * .8 }, mats: [CLOTH, CLOTH], slow: 2, thin: t0 * 2.2, stripe: (x, y, z) => { const q = hypot(x, z), s = y - wave(x, y, z) * (.35 + .65 * q / R); return min(1, (q / rim(round(s / P), atan2(z, x))) ** 2) }, grow: (x, y, z, nx, ny) => ny > .5 ? .55 : .05}
  }},
  // Rings inside rings, each at its own slant, with a small sun at the middle that none of them touch. (gravity)
  rings: {big: .7, make(R, r, N) {
    const n = 4 + floor(r(1) * 3), step = mix(.35, .75, r(2)), dir = r(3) * TAU, thin = R * .012 + .04, L = []; for (let i = 0; i < n; i++) { const t = .3 + i * step, q = dir + i * .5 * (r(4) - .3); L.push([sin(t) * cos(q), cos(t), sin(t) * sin(q), R * (.95 - i * .70 / n), R * mix(.05, .13, r(10 + i)) * (1 - .4 * i / n)]) }
    const hub = R * .13
    return {ext: [R, R, R], spin: .05, f(x, y, z) {
      const l2 = x * x + y * y + z * z, l = sqrt(l2); let d = l - hub * (1 + .25 * N(x * 5 / hub, y * 5 / hub, z * 5 / hub))
      for (const g of L) { const h = x * g[0] + y * g[1] + z * g[2], q = sqrt(max(0, l2 - h * h)), u = abs(q - g[3]), v = abs(h) - g[4]; d = min(d, hypot(u, max(v, 0)) - thin, hypot(u, v) - thin * 1.35) }
      return d * .92 }, mats: [CLOTH, ROCK], radial: 0, thin: thin * 2, mat: (x, y, z) => hypot(x, y, z) < hub * 1.5 ? 1 : 0, stripe: (x, y, z) => { let b = 1e9, s = 0; const l2 = x * x + y * y + z * z; for (const g of L) { const h = x * g[0] + y * g[1] + z * g[2], q = abs(sqrt(max(0, l2 - h * h)) - g[3]); if (q < b) { b = q; s = abs(h) / g[4] } } return min(1, s) }, grow: (x, y, z, nx, ny, nz) => abs(x * nx + y * ny + z * nz) > .7 * hypot(x, y, z) ? .7 : .03}
  }},
  // One ribbon with one side and no end. (material, gravity)
  ribbon: {big: .6, make(R, r, N) {
    const two = r(1) < .55, p = two ? 2 : 3, q = two ? 3 : 2, A = R * .60, B = R * .26, W = R * (two ? .15 : .13), t0 = R * .011 + .035, turn = (r(2) < .5 ? 1 : 3) / (2 * p), o = r(3) * TAU
    const kc = [], ks = [], hc = [], hs = [], turnBy = q / p + turn; for (let k = 0; k < p; k++) { const e = q * TAU * k / p, g = TAU * k * turnBy + o; kc.push(cos(e)); ks.push(sin(e)); hc.push(cos(g)); hs.push(sin(g)) }
    const near = (x, y, z) => { const rr = hypot(x, z) - A, a = atan2(z, x), C = cos(a * q / p), D = sin(a * q / p), E = cos(a * turnBy), F = sin(a * turnBy); let best = 1e9, side = 0; for (let k = 0; k < p; k++) { const u = rr - B * (C * kc[k] - D * ks[k]), v = y - B * (D * kc[k] + C * ks[k]), c = E * hc[k] - F * hs[k], n = F * hc[k] + E * hs[k], X = abs(u * c + v * n) - W, Y = abs(v * c - u * n), g = max(X, 0), d = min(sqrt(g * g + Y * Y) - t0, sqrt(X * X + Y * Y) - t0 * 1.35); if (d < best) { best = d; side = X / W + 1 } } near.side = side; return best }
    return {ext: [R * 1.03, R * .46, R * 1.03], f: (x, y, z) => { const l = hypot(x, y, z); return l > R * 1.3 ? l - R * 1.1 : near(x, y, z) * .62 }, mats: [CLOTH, CLOTH], slow: 1.3, steep: 1.8, thin: t0 * 2, stripe: (x, y, z) => { near(x, y, z); return min(1, near.side) }, grow: (x, y, z) => N(x * 3 / R, y * 3 / R, z * 3 / R) > .02 ? .8 : .04}
  }},
  // A door standing alone in the water, ajar, with nothing on either side but more water. (place)
  doorway: {big: .5, make(R, r, N) {
    const ajar = mix(.45, .95, r(1)), hinge = -R * .42, ca = cos(ajar), sa = sin(ajar)
    const frame = (x, y, z) => min(box(abs(x) - R * .42, y, z, R * .11, R * .64, R * .13),
      max(hypot(hypot(x, y - R * .48) - R * .42, z) - R * .11, R * .36 - y),
      box(x, y + R * .7, z, R * .58, R * .07, R * .32))
    const slab = (x, y, z) => { const dx = x - hinge, u = dx * ca + z * sa, w = -dx * sa + z * ca
      return min(box(u - R * .4, y, w, R * .4, R * .6, R * .038), hypot(u - R * .68, y, w - R * .07) - R * .055) }
    return {ext: [R * .88, R * 1.06, R * .85], f: (x, y, z) => min(frame(x, y, z), slab(x, y, z)) * .94,
      mats: [MASON, CLOTH], thin: R * .075, slow: 1.1, stripe: (x, y, z) => { const dx = x - hinge; return min(1, abs(dx * ca + z * sa) / (R * .8)) },
      mat: (x, y, z) => slab(x, y, z) < frame(x, y, z) ? 1 : 0, grow: (x, y, z, nx, ny) => ny > .6 ? .5 : .14}
  }},
  // An umbrella left open in the sea, and under it the rain falls up. (gravity, material)
  parasol: {big: .5, make(R, r, N) {
    const drops = []; for (let i = 0; i < 14; i++) { const a = i * 2.39996 + r(1) * 6, q = R * mix(.24, .8, r(10 + i)); drops.push([cos(a) * q, sin(a) * q, R * mix(-.62, -.2, r(30 + i)), R * mix(-.12, .18, r(50 + i))]) }
    const canopy = (x, y, z) => { const q = hypot(x, z), a = atan2(z, x), rim = R * .92 * (1 + .045 * sin(a * 9 + r(2) * 6)), y0 = R * (.56 - .4 * (q / R) ** 2)
      return smax(abs(y - y0) * .85 - R * .035, (q - rim) * .85, R * .04) }
    const rest = (x, y, z) => { let d = seg(x, y, z, 0, R * .56, 0, 0, -R * .72, 0, R * .045)
      d = min(d, max(hypot(hypot(x - R * .13, y + R * .72) - R * .13, z) - R * .04, y + R * .74)) // the crook of the handle
      for (const p of drops) { if (abs(x - p[0]) > R * .2 || abs(z - p[1]) > R * .2) continue
        d = min(d, seg(x, y, z, p[0], p[2], p[1], p[0], p[3], p[1], R * .017), hypot(x - p[0], y - p[3] - R * .05, z - p[1]) - R * .05) }
      return d }
    return {ext: [R * 1.02, R * .92, R * 1.02], f: (x, y, z) => min(canopy(x, y, z), rest(x, y, z)) * .92,
      mats: [CLOTH, ROCK], thin: R * .05, slow: 1.4, soft: 1, stripe: (x, y, z) => min(1, hypot(x, z) / R),
      mat: (x, y, z) => canopy(x, y, z) < rest(x, y, z) ? 0 : 1, grow: (x, y, z, nx, ny) => ny > .5 ? .55 : .06}
  }},
  // An egg cracked open, and inside it, instead of a bird, a small sun with a sprout growing out of it. (living, size)
  egg: {big: .4, make(R, r, N) {
    const wall = R * .09, a = R * .72, b = R * .92, c = R * .72, tilt = r(1) * TAU
    const shell = (x, y, z) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c)
      const d = k0 < .02 ? -b : k0 * (k0 - 1) / k1
      return smax(max(d, -(d + wall)), R * .44 - hypot(x - cos(tilt) * R * .3, y - R * .48, z - sin(tilt) * R * .3), R * .05) }
    const yolk = (x, y, z) => min(hypot(x, y + R * .2, z) - R * .42,
      seg(x, y, z, 0, R * .1, 0, R * .08, R * .52, 0, R * .035),
      hypot(x - R * .2, (y - R * .58) * 1.8, z) - R * .17, hypot(x + R * .05, (y - R * .66) * 1.8, z - R * .1) - R * .13)
    const nestRing = (x, y, z) => (hypot(hypot(x, z) - R * .6, (y + R * .84) * 1.7) - R * .14) * .8
    return {ext: [R * .88, R * 1.02, R * .88], f: (x, y, z) => min(shell(x, y, z), yolk(x, y, z), nestRing(x, y, z)) * .92,
      mats: [SHELL, FRUIT], thin: R * .08, slow: 1.1, mat: (x, y, z) => yolk(x, y, z) < shell(x, y, z) ? 1 : 0,
      grow: (x, y, z) => y < -R * .6 ? .8 : hypot(x, y + R * .2, z) < R * .5 ? .5 : .18}
  }},
  // A cloud that rains upward into itself, with a small sun caught behind it. (gravity, living)
  cloud: {big: .5, make(R, r, N) {
    const puffs = [[0, .08, 0, .52]]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r(1) * 6, q = R * mix(.38, .62, r(10 + i))
      puffs.push([cos(a) * q, R * mix(-.08, .3, r(20 + i)), sin(a) * q * .82, R * mix(.3, .46, r(30 + i))]) }
    puffs[0][3] = R * .52; puffs[0][1] = R * .1
    const drops = []; for (let i = 0; i < 12; i++) { const a = i * 2.39996 + r(2) * 6, q = R * mix(.15, .72, r(40 + i)); drops.push([cos(a) * q, sin(a) * q * .8, R * mix(-.95, -.68, r(60 + i))]) }
    const body = (x, y, z) => { let d = 1e9; for (const p of puffs) d = smin(d, hypot(x - p[0], (y - p[1]) * 1.35, z - p[2]) - p[3], R * .22)
      return max(d * .82 + N(x * 2.2 / R, y * 2.2 / R, z * 2.2 / R) * R * .05, -y - R * .44) }
    const sun = (x, y, z) => hypot(x - R * .58, y - R * .44, z + R * .34) - R * .3
    const rain = (x, y, z) => { let d = 1e9; for (const p of drops) { if (abs(x - p[0]) > R * .18 || abs(z - p[1]) > R * .18) continue
      d = min(d, seg(x, y, z, p[0], p[2], p[1], p[0], -R * .5, p[1], R * .016), hypot(x - p[0], y + R * .44, z - p[1]) - R * .045) } return d }
    return {ext: [R * 1.08, R * 1.02, R * .95], f: (x, y, z) => min(body(x, y, z), sun(x, y, z), rain(x, y, z)) * .94,
      mats: [PETAL, FRUIT], thin: R * .055, slow: 1.3, soft: 1, mat: (x, y, z) => sun(x, y, z) < body(x, y, z) ? 1 : 0,
      grow: (x, y, z, nx, ny) => ny > .4 ? .7 : .1}
  }},
}
export const KINDS = Object.keys(FAMILIES)
export const PLAIN_KINDS = ["stone", "bloom", "hall", "planet", "towers", "bridge", "tree", "fruit", "cavern", "folds", "rings", "ribbon"] // the dozen before composition
export const makeKind = (kind, R, r, N) => FAMILIES[kind].make(R, r, N)
export {composeWorld}
Object.assign(FAMILIES, STRANGE) // which of them float where in a season: SEASONS in almanac.js. Neighbours never share an entry
const LEAST = {bridge: 5.5, tree: 5, towers: 6.5, hall: 8, fruit: 3.2, bloom: 4.5, ribbon: 5.5, rings: 4.5, folds: 4.5, planet: 3.5, stone: 2.6, doorway: 5, parasol: 5, egg: 4, cloud: 4.5, foam: 4.5, urchin: 4, columns: 4.5, pagoda: 5, maze: 4.5, cascade: 5}
const NEAR = 34, FAR = 104, REACH = 13
export const ASIDE = 46 // metres, see settle()

// One colossal cell in three is kept empty for the wonders that other parts build, and small worlds stay 50 m from its middle.
const wonder = (i, j, k) => (i + j + k + 1) % 3 === 0

export const WIDEST = 1.38 // no shape's bound is more than this many of its radius: a world far off is trusted for that before it is shaped
export function createAtlas(seed, season = 0) {
  const {small, vast: VAST, bent} = SEASONS[season % SEASONS.length] ?? SEASONS[0]
  const N = createNoise(seed), kept = new Map(); let clock = 0, most = 6000
  const make = (vast, i, j, k) => { // the world of one cell, or null where the water is open
    const L = vast ? 1 : 0, h = n => hash(i * 7 + n * 131, j * 11 - n * 17, k * 13 + seed * 29 + L * 977), size = vast ? FAR : NEAR
    if (vast && wonder(i, j, k)) return null
    if (h(1) > (vast ? .92 : .36)) return null // few small ones: the space between is what makes the one we look at large
    const table = vast ? VAST : small, spice = floor(hash(i >> 1, j >> 1, (k >> 1) + seed + L) * table.length), kind = table[((i + 2 * j + 4 * k + spice) % table.length + table.length) % table.length]
    let R = vast ? mix(20, 42, h(2) ** 1.3) : mix(1.8, 9.5, h(2) ** 1.2); if (kind === "bloom" && !vast) R = mix(4, 9.5, h(2)); R = max(R, LEAST[kind] ?? 0)
    const loose = size / 2 - R - 1.5, x = (i + (j & 1) * .5) * size + (h(3) * 2 - 1) * loose, y = j * size * .92 + (h(4) * 2 - 1) * loose, z = (k + (j & 1) * .5) * size + (h(5) * 2 - 1) * loose
    if (hypot(x, y, z) - R < REACH) return null                                     // every journey begins in open water
    if (!vast) { const I = round(x / FAR), J = round(y / FAR / .92); for (let c = J - 1; c <= J + 1; c++) for (let a = I - 1; a <= I + 1; a++) { const K = round(z / FAR); for (let b = K - 1; b <= K + 1; b++) { if (wonder(a, c, b) && hypot((a + (c & 1) * .5) * FAR - x, c * FAR * .92 - y, (b + (c & 1) * .5) * FAR - z) < 50 + R) return null; const v = locate(1, a, c, b); if (v && hypot(v.x - x, v.y - y, v.z - z) < v.R + R + 5) return null } } }
    // Rest it at its own slant. Planets, stones and rings may face anywhere. A flower mostly looks to the light.
    const free = kind === "bloom" || kind === "towers" || kind === "doorway" || kind === "parasol" || kind === "pagoda" || kind === "cascade" ? .5 : kind === "tree" || kind === "cavern" || kind === "folds" || kind === "egg" || kind === "cloud" || kind === "columns" ? .7 : 1.5, tilt = h(6) * free, dir = h(7) * TAU, yaw = h(8) * TAU, a = sin(tilt / 2), q = [a * cos(dir), 0, a * sin(dir), cos(tilt / 2)], t = [0, sin(yaw / 2), 0, cos(yaw / 2)]
    const w = {id: ((i + 2048) * 4096 + j + 2048) * 4096 + k + 2048 + (vast ? 6.9e10 : 0), cell: [vast, i, j, k], kind, x, y, z, R, seed: floor(h(9) * 1e6), focus: vast ? 1 : mix(.35, .9, R / 9.5), vast: L, phase: h(10) * TAU,
      home: [q[0] * t[3] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], q[1] * t[3] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], q[2] * t[3] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0], q[3] * t[3] - q[0] * t[0] - q[1] * t[1] - q[2] * t[2]],
      turn: [0, 0, 0, 1], at: [x, y, z], push: [0, 0, 0], open: 0, form: null, bound: 0, fur: min(1.3, .12 * R + .2), side: 0, state: 0, shown: 0, stirred: 0}
    const now = atlas.homes?.get(w.id); if (now) { w.first = [x, y, z]; [w.x, w.y, w.z] = now; w.at = [...now] } // forgotten and made again: it stands where it was set aside to, at once
    return w
  }
  // The director can choose a place from its moving centre. Make the form when the sea needs its surface.
  const shape = w => {
    if (!w || w.form) return w
    const R = w.R, composed = composeWorld(w.kind, R, n => hash(w.seed, n, 7), (k, Rr, off) => FAMILIES[k].make(Rr, n => hash(w.seed, n + off, 7), N), bent)
    const f = composed.form; w.form = f; w.recipe = composed.recipe
    w.bound = min(hypot(...f.ext.map(e => min(e, R * 1.2))) * .8 + R * .25, R * WIDEST)
    return w
  }
  // Ten bits per coordinate, and the sign for a giant. Outside that range keep the full address.
  const address = (vast, i, j, k) => {
    if (i < -512 || i >= 512 || j < -512 || j >= 512 || k < -512 || k >= 512) return (vast ? "v" : "") + i + "," + j + "," + k
    const n = ((i + 512) * 1024 + j + 512) * 1024 + k + 512
    return vast ? -1 - n : n
  }
  // Whoever holds a world brings it to the present again and again. Such a one is never forgotten: it would be made a second time, and stand in two seats of the garden, or be set aside in one list and not in the other.
  const held = w => w.kept || clock > 0 && Math.max(w.when ?? 0, w.stirred) > clock - 2
  const locate = (vast, i, j, k) => { const key = address(vast, i, j, k); let w = kept.get(key); if (w === undefined) { if (kept.size > most) { for (const [a, b] of kept) { if (!b || !held(b)) kept.delete(a); if (kept.size < 4000) break } most = Math.max(6000, kept.size + 2000) } kept.set(key, w = make(vast, i, j, k)) } return w }
  const cell = (vast, i, j, k) => shape(locate(vast, i, j, k)), again = w => locate(...w.cell) // the one that all others have now, for whoever has not looked at it for two seconds
  // Heavy things move slowly: a long bob and a few degrees of roll. A planet also turns.
  const move = (w, t, heavy, p) => {
    w.at[0] = w.x + w.push[0] + heavy * .9 * sin(t * .10 * heavy + p); w.at[1] = w.y + w.push[1] + heavy * 1.3 * sin(t * .17 * heavy + p * 2); w.at[2] = w.z + w.push[2] + heavy * .9 * cos(t * .12 * heavy + p)
  }
  const pose = (w, t) => { if (w.when === t) return w; shape(w); w.when = clock = t; const heavy = 1 / (1 + w.R * .09), p = w.phase; move(w, t, heavy, p)
    const a = .06 * sin(t * .15 * heavy + p), b = .06 * cos(t * .12 * heavy + p * 3), c = (w.form.spin ?? 0) * t * .5, sc = sin(c), cc = cos(c), h = w.home, T = w.turn
    const x = a * cc - b * sc * 0, y = sc, z = b * cc, k = 1 / hypot(x, y, z, cc), X = x * k, Y = y * k, Z = z * k, W = cc * k // home, then the small roll in its own frame
    T[0] = h[3] * X + h[0] * W + h[1] * Z - h[2] * Y; T[1] = h[3] * Y - h[0] * Z + h[1] * W + h[2] * X; T[2] = h[3] * Z + h[0] * Y - h[1] * X + h[2] * W; T[3] = h[3] * W - h[0] * X - h[1] * Y - h[2] * Z
    return w }
  // The cells that could have a world within reach, in the same order for both kinds of query.
  const scan = (x, y, z, near, all) => { const out = atlas.hidden, go = out?.size ? w => { if (!out.has(w.id)) all(w) } : all, reach = atlas.homes?.size ? near + ASIDE : near; for (let vast = 0; vast < 2; vast++) { const s = vast ? FAR : NEAR, j0 = Math.ceil((y - reach) / s / .92 - .5), j1 = floor((y + reach) / s / .92 + .5)
    for (let j = j0; j <= j1; j++) { const o = (j & 1) * .5; for (let i = Math.ceil((x - reach) / s - o - .5); i <= floor((x + reach) / s - o + .5); i++) for (let k = Math.ceil((z - reach) / s - o - .5); k <= floor((z + reach) / s - o + .5); k++) { const w = locate(vast, i, j, k); if (w) go(w) } } } }
  const each = (x, y, z, reach, go, wanted) => scan(x, y, z, reach, w => { if (!wanted || wanted(w)) go(shape(w)) })
  // A world brought to the time t. Only one that has been shaped also has its turn; of another the time is kept, for when it is shaped.
  const stir = (w, t) => { clock = t; if (w.form) pose(w, t); else { w.stirred = t; move(w, t, 1 / (1 + w.R * .09), w.phase) } return w }
  const centres = (x, y, z, reach, t, go) => scan(x, y, z, reach, w => go(stir(w, t)))
  const distance = (w, x, y, z) => { // metres from a point to this world's surface
    const T = w.turn, px = x - w.at[0], py = y - w.at[1], pz = z - w.at[2], l = hypot(px, py, pz); if (l > w.bound + 6) return l - w.bound; const far = ss(w.bound + 1, w.bound + 6, l)
    const a = -T[0], b = -T[1], c = -T[2], d = T[3], u = 2 * (b * pz - c * py), v = 2 * (c * px - a * pz), s = 2 * (a * py - b * px); let X = px + d * u + b * s - c * v, Y = py + d * v + c * u - a * s, Z = pz + d * s + a * v - b * u
    if (w.form.fold) { const q = hypot(X, Z) || 1e-4, a0 = foldAngle(w, l); let g = 0; for (let i = 0; i < 3; i++) g = -a0 * ss(-.35, -.02, (Y * cos(g) + q * sin(g)) / (l + .01)); const n = q * cos(g) - Y * sin(g); Y = Y * cos(g) + q * sin(g); X *= n / q; Z *= n / q }
    const d1 = w.form.f(X, Y, Z); return far ? mix(d1, l - w.bound, far) : d1 }
  // A small world stands elsewhere for a while, at most ASIDE from where it belongs, or goes home (spot = null). Its shape stays, so nothing is built anew. It is there at once, for whoever holds it in a list, and without what the ride had pushed it.
  const settle = (old, spot, t) => { const w = locate(...old.cell); w.first ??= [w.x, w.y, w.z]; if (spot) (atlas.homes ??= new Map()).set(w.id, spot); else atlas.homes?.delete(w.id); [w.x, w.y, w.z] = spot ?? w.first; w.push.fill(0); w.aside = undefined; w.when = -1; return stir(w, t) }
  const atlas = {hidden: null /* a Set of worlds that calm.js, if it is there, leaves out for a while; it counts up .changes */, homes: null /* and a Map of those that it has set aside */, settle, changes: 0, seed, season, N, cell, again, pose, stir, each, centres, distance}
  return atlas
}
export const foldAngle = (w, l) => (1 - w.open) * .95 * ss(w.R * .1, w.R * .6, l)

// Turn a distance function into a closed smooth mesh, one point per crossed cube, looking only where the surface can be.
// A generator, so the work is spread over many steps.
// The grid it works in is lent, wiped where it was touched and used again, so a large world costs no large moment.
const lent = {V: new Float32Array(0), slot: new Int32Array(0), dirty: false}
export const reserve = n => { if (lent.V.length >= n) return; lent.V = new Float32Array(n).fill(1e3); lent.slot = new Int32Array(n).fill(-1); lent.dirty = false }
export function* carve(form, h, {sun}) {
  const f = form.f, B = 6, n = form.ext.map(e => Math.ceil((2 * e / h + 2) / B) * B), o = n.map(c => -c * h / 2), nx = n[0] + 1, ny = n[1] + 1, nz = n[2] + 1, live = []
  reserve(nx * ny * nz); if (lent.dirty) { lent.V.fill(1e3); yield; lent.slot.fill(-1); yield } lent.dirty = true; const {V, slot} = lent
  const half = B * h * .5, diag = half * 1.74 * (form.steep ?? 1.35), slice = 1500 / (form.slow ?? 1), few = Math.ceil(110 / (form.slow ?? 1)); let work = 0
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    if (++work > slice) { work = 0; yield }
    if (abs(f(o[0] + i * h + half, o[1] + j * h + half, o[2] + k * h + half)) > diag) continue
    live.push(i, j, k)
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const e = ((k + c) * ny + j + b) * nx + i + a; if (V[e] === 1e3) { V[e] = f(o[0] + (i + a) * h, o[1] + (j + b) * h, o[2] + (k + c) * h) || 1e-6; work++ } }
    if (work > slice) { work = 0; yield } }
  const P = [], sx = 1, sy = nx, sz = nx * ny
  for (let l = 0; l < live.length; l += 3) { if (l % 90 === 87) yield; for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
    const i = live[l] + a, j = live[l + 1] + b, k = live[l + 2] + c, e = k * sz + j * sy + i; let neg = 0, x = 0, y = 0, z = 0, m = 0
    for (let q = 0; q < 8; q++) if (V[e + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz] < 0) neg++
    if (!neg || neg === 8) continue
    for (let q = 0; q < 8; q++) for (let t = 1; t < 8; t <<= 1) if (!(q & t)) { const r = q | t, u = V[e + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz], v = V[e + (r & 1) + (r >> 1 & 1) * sy + (r >> 2) * sz]; if (u < 0 === v < 0) continue; const w = u / (u - v); x += (q & 1) + (t === 1 ? w : 0); y += (q >> 1 & 1) + (t === 2 ? w : 0); z += (q >> 2) + (t === 4 ? w : 0); m++ }
    slot[e] = P.length / 3; P.push(o[0] + (i + x / m) * h, o[1] + (j + y / m) * h, o[2] + (k + z / m) * h) } }
  yield
  const I = [], blocks = !form.fold && P.length >= 12000 ? [] : null, quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c) }
  for (let l = 0; l < live.length; l += 3) { if (l % 120 === 117) yield; const first = I.length; for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { const i = live[l] + a, j = live[l + 1] + b, k = live[l + 2] + c, e = k * sz + j * sy + i, s = V[e] < 0
    if (j && k && s !== V[e + sx] < 0) quad(slot[e - sy - sz], slot[e - sz], slot[e - sy], slot[e], !s)
    if (i && k && s !== V[e + sy] < 0) quad(slot[e - sx - sz], slot[e - sx], slot[e - sz], slot[e], !s)
    if (i && j && s !== V[e + sz] < 0) quad(slot[e - sx - sy], slot[e - sy], slot[e - sx], slot[e], !s) }
    if (blocks && I.length > first) blocks.push(I.length, o[0] + live[l] * h + (B - 1) * h / 2, o[1] + live[l + 1] * h + (B - 1) * h / 2, o[2] + live[l + 2] * h + (B - 1) * h / 2) }
  for (let l = 0; l < live.length; l += 3) { if (l % 600 === 597) yield; for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) { const e = ((live[l + 2] + c) * ny + live[l + 1] + b) * nx + live[l]; V.fill(1e3, e, e + B + 1); slot.fill(-1, e, e + B + 1) } } lent.dirty = false
  yield
  const count = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(count * 3), info = new Float32Array(count * 4); let radius2 = 0
  for (let v = 0; v < count; v++) { const e = v * 3, s = surface(form, pos[e], pos[e + 1], pos[e + 2], h, sun); pos[e] = s.x; pos[e + 1] = s.y; pos[e + 2] = s.z; nor[e] = s.nx; nor[e + 1] = s.ny; nor[e + 2] = s.nz
    radius2 = max(radius2, pos[e] * pos[e] + pos[e + 1] * pos[e + 1] + pos[e + 2] * pos[e + 2])
    info[v * 4] = s.ao; info[v * 4 + 1] = s.sun; info[v * 4 + 2] = form.mat ? form.mat(s.x, s.y, s.z) : 0; info[v * 4 + 3] = form.stripe ? form.stripe(s.x, s.y, s.z) : 0; if (v % few === few - 1) yield }
  // A block reaches one cell toward its neighbours. Surface settling can move each vertex another cell in any direction.
  const lightBlocks = blocks && {runs: new Float64Array(blocks), radius: Math.sqrt(3) * (B + 3) * h / 2}
  return {position: pos, normal: nor, info, index: count > 65535 ? new Uint32Array(I) : new Uint16Array(I), count, radius: sqrt(radius2), lightBlocks}
}
// Settle a point on to the surface, and learn which way it faces, how sheltered it is and whether the sun reaches it.
const S = {x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, ao: 1, sun: 1}
export function surface(form, x, y, z, h, sun) {
  const f = form.f, e = min(.09, h * .3)
  for (let n = 0; n < 2; n++) { const d = f(x, y, z); let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1e-6; S.nx = a / l; S.ny = b / l; S.nz = c / l; const step = max(-h, min(h, d / (l / (2 * e)))); if (n) break; x -= S.nx * step; y -= S.ny * step; z -= S.nz * step }
  let o = 0; for (const [d, w] of [[.35, .4], [1, .35], [2.6, .25]]) o += w * min(1, max(0, f(x + S.nx * d, y + S.ny * d, z + S.nz * d) / d * 1.25))
  let light = 1, t = max(.5, h); if (sun) for (let n = 0; n < 9 && t < 40; n++) { const d = f(x + S.nx * .3 + sun[0] * t, y + S.ny * .3 + sun[1] * t, z + S.nz * .3 + sun[2] * t); light = min(light, .5 + 3.5 * d / t); if (light <= 0) break; t += max(.4, d) }
  S.x = x; S.y = y; S.z = z; S.ao = .08 + .92 * o; S.sun = ss(0, 1, light); return S
}

function hypot(a, b, c = 0, d = 0) { return Math.sqrt(a * a + b * b + c * c + d * d) }

// Keep one contiguous range in the original index, shared with the depth pass.
// The light needs the whole rock even when the lens sees only a sliver of it.
export function rockView(THREE, water, sees) {
  const centre = new THREE.Vector3(), point = new THREE.Vector3(), turn = new THREE.Quaternion(), views = new WeakMap()
  const range = (source, start, count) => {
    let view = views.get(source)
    if (!view) {
      view = new THREE.BufferGeometry()
      view.attributes = source.attributes; view.setIndex(source.index); view.boundingSphere = source.boundingSphere
      views.set(source, view)
      source.addEventListener("dispose", function release() { source.removeEventListener("dispose", release); view.dispose() })
    }
    view.setDrawRange(start, count)
    return view
  }
  const kept = (runs, i, scale, reach) => sees(point.fromArray(runs, i + 1).multiplyScalar(scale).applyQuaternion(turn).add(centre), reach)
  return (source, world, slack) => {
    const swell = Math.min(world.R * .035, 1.1), shown = world.drawn ?? world.shown, scale = shown > 0 ? shown * shown * (3 - 2 * shown) : 1
    centre.fromArray(world.at)
    const extent = source.userData.radius * scale + swell + slack
    const d = centre.distanceTo(water.uniforms.uHeroPos.value), motion = water.pulse?.reach(d - extent, d + extent) ?? 0
    if (!sees(centre, extent + motion)) return range(source, 0, 0)
    const blocks = source.userData.lightBlocks
    if (!blocks) return source // folded stone turns each vertex separately
    const {runs, radius} = blocks, reach = radius * scale + swell + slack + motion
    turn.fromArray(world.turn)
    let first = 0, last = runs.length - 4
    while (first <= last && !kept(runs, first, scale, reach)) first += 4
    if (first > last) return range(source, 0, 0)
    while (last > first && !kept(runs, last, scale, reach)) last -= 4
    if (!first && last === runs.length - 4) return source
    const start = first ? runs[first - 4] : 0
    return range(source, start, runs[last] - start)
  }
}

// The reef was carved a block at a time. Send the light only the blocks that touch its picture.
export function rockShadows(THREE, world) {
  const centre = new THREE.Vector3(), point = new THREE.Vector3(), turn = new THREE.Quaternion(), pictures = new WeakMap()
  let visible = []
  return (source, texel, sees, picture) => {
    const blocks = source.userData.lightBlocks
    if (!blocks) return source
    const {runs, radius} = blocks, shown = world.drawn ?? world.shown
    const scale = shown > 0 ? shown * shown * (3 - 2 * shown) : 1
    centre.fromArray(world.at); turn.fromArray(world.turn)
    const reach = radius * scale + Math.min(world.R * .035, 1.1) + texel + .02 + centre.length() * 1e-6
    let lights = pictures.get(source), selected = lights?.[picture]
    const previous = selected?.blocks, margin = 16 * texel // half a snapped step of this light
    visible.length = 0
    let next = 0, leaves = 0, enters = false
    for (let i = 0; i < runs.length; i += 4) {
      point.fromArray(runs, i + 1).multiplyScalar(scale).applyQuaternion(turn).add(centre)
      const kept = previous?.[next] === i
      if (kept) next++
      if (sees(point, reach + margin)) {
        visible.push(i)
        if (previous && !kept && sees(point, reach)) enters = true
      } else if (kept) leaves++
    }
    if (visible.length * 4 === runs.length) return source
    // Add a newly needed block at once. Keep a few departing blocks until their removal is worth an upload.
    if (previous && !enters && leaves <= previous.length / 8) return selected.geometry
    if (!selected) {
      const geometry = new THREE.BufferGeometry(), index = new THREE.BufferAttribute(new source.index.array.constructor(source.index.count), 1)
      index.setUsage(THREE.DynamicDrawUsage)
      for (const [name, attr] of Object.entries(source.attributes)) geometry.setAttribute(name, attr)
      geometry.boundingSphere = source.boundingSphere
      geometry.setIndex(index)
      geometry.setDrawRange(0, 0)
      if (!lights) { lights = []; pictures.set(source, lights) }
      selected = lights[picture] = {geometry, blocks: []}
      const release = () => { geometry.dispose(); source.removeEventListener("dispose", release) }
      source.addEventListener("dispose", release)
    }
    const geometry = selected.geometry
    const from = source.index.array, to = geometry.index.array; let end = 0
    for (const block of visible) {
      const start = block ? runs[block - 4] : 0, stop = runs[block]
      to.set(from.subarray(start, stop), end); end += stop - start
    }
    geometry.setDrawRange(0, end)
    if (end) { geometry.index.clearUpdateRanges(); geometry.index.addUpdateRange(0, end); geometry.index.needsUpdate = true }
    const used = selected.blocks; selected.blocks = visible; visible = used
    return geometry
  }
}
