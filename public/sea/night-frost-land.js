// The land round the lake of night-frost.js: mountains with real slopes, a low cape with bare trees, and a house with one lit window.
const fract = x => x - Math.floor(x), smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v }
const ridged = (x, y) => { let sum = 0, size = .5, last = 1; for (let o = 0; o < 4; o++) { const e = noise(x, y) * 2 - 1; let r = 1.1 - Math.sqrt(e * e + .005); r *= r; sum += r * size * last; last = Math.min(1, r * 1.6); const t = x * 1.72 - y * 1.18 + 9.2; y = x * 1.18 + y * 1.72 + 3.7; x = t; size *= .42 } return sum }
// Where the summits stand: to the side (radians from straight ahead), how far, how high, how wide.
const PEAKS = [[-.185, 830, 262, 300], [.235, 900, 236, 330], [.045, 1060, 176, 300], [-.47, 840, 210, 320], [-.80, 900, 240, 360], [-1.1, 860, 190, 330], [.56, 820, 190, 300], [.86, 900, 250, 360], [1.15, 860, 190, 320]]
export const CAPE = {x: -31, z: -262}

export function* createMountains({THREE, seed}) {
  const across = 250, deep = 50, off = (seed % 61) * 1.7, tops = PEAKS.map(([a, r, h, w]) => [Math.sin(a) * r, -Math.cos(a) * r, h, w])
  const at = (x, z) => { let h = 0; const r = Math.hypot(x, z), bx = x + 46 * (noise(x / 120 + off, z / 120) - .5), bz = z + 46 * (noise(x / 120, z / 120 + off + 5) - .5); for (const [px, pz, top, w] of tops) { const d = Math.max(0, 1 - Math.hypot(bx - px, bz - pz) / w); h = Math.max(h, top * Math.pow(d, 1.25)) }
    const rock = ridged(x / 190 + off, z / 190 + 3); return (h * (.56 + .62 * rock) + 14 * rock) * smooth(430, 640, r) }
  const pos = new Float32Array((across + 1) * (deep + 1) * 3), nor = new Float32Array(pos.length), index = []
  for (let i = 0, k = 0; i <= across; i++) { if (i % 5 === 4) yield "mountains"; const u = i / across * 2 - 1, a = Math.sign(u) * Math.pow(Math.abs(u), 1.45) * 1.3; for (let j = 0; j <= deep; j++, k += 3) { const r = 430 + 680 * j / deep, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = at(x, z), e = 5, nx = at(x - e, z) - at(x + e, z), nz = at(x, z - e) - at(x, z + e), l = Math.hypot(nx, 2 * e, nz)
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; nor[k] = nx / l; nor[k + 1] = 2 * e / l; nor[k + 2] = nz / l
    if (i < across && j < deep) { const c = i * (deep + 1) + j, d = c + deep + 1; index.push(c, d, c + 1, d, d + 1, c + 1) } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); yield "mountains"; g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(index); return g
}

// One dark silhouette: cape, trees and house. uv.x tells snow (1) from wood (0).
export function* createCape({THREE, random}) {
  const pos = [], uv = [], tri = (a, b, c, s) => { pos.push(...a, ...b, ...c); uv.push(s, 0, s, 0, s, 0) }
  const mound = (x, z) => { const a = (x - CAPE.x) / 78, b = (z - CAPE.z) / 26 / Math.max(.05, 1 - Math.pow(Math.abs(a), 1.6) * .9), d = a * a + b * b; return d > 1 ? -.3 : 4.6 * Math.pow(1 - d, 1.4) * (.7 + .5 * noise(x * .07, z * .09)) + .02 }
  for (let i = 0; i < 52; i++) for (let j = 0; j < 12; j++) { if (!j && i % 8 === 7) yield "cape"; const c = (a, b) => { const x = CAPE.x - 78 + a * 3, z = CAPE.z - 26 + b * 52 / 12; return [x, mound(x, z), z] }; tri(c(i, j), c(i, j + 1), c(i + 1, j), 1); tri(c(i + 1, j), c(i, j + 1), c(i + 1, j + 1), 1) }
  const limb = (x, y, z, ang, len, wide, left) => { const X = x + Math.sin(ang) * len, Y = y + Math.cos(ang) * len, px = Math.cos(ang) * wide, py = -Math.sin(ang) * wide, e = .55
    tri([x - px, y - py, z], [x + px, y + py, z], [X + px * e, Y + py * e, z], 0); tri([x - px, y - py, z], [X + px * e, Y + py * e, z], [X - px * e, Y - py * e, z], 0)
    if (left <= 0) return; limb(X, Y, z, ang * .8 + .30 + random() * .3, len * .74, Math.max(.055, wide * .6), left - 1); limb(X, Y, z, ang * .8 - .28 - random() * .34, len * .78, Math.max(.055, wide * .6), left - 1); if (left > 2) limb(x + (X - x) * .6, y + (Y - y) * .6, z, ang + (random() < .5 ? -.8 : .8), len * .55, Math.max(.055, wide * .5), left - 2) }
  for (let i = 0; i < 26; i++) { const side = random(), x = CAPE.x + (side < .5 ? -8 - random() * 52 : 9 + Math.pow(random(), 1.4) * 42), z = CAPE.z + (random() - .5) * 20; limb(x, mound(x, z) - .2, z, (random() - .5) * .16, 2.5 + random() * 1.9, .24, 4); if (i % 4 === 3) yield "trees" }
  // the house: a front with a gable, and a chimney
  const hx = CAPE.x, hz = CAPE.z + 9, y = mound(hx, hz) - .3, box = (x0, x1, y0, y1, z, s) => { tri([x0, y0, z], [x1, y0, z], [x1, y1, z], s); tri([x0, y0, z], [x1, y1, z], [x0, y1, z], s) }
  box(hx - 4.4, hx + 4.4, y, y + 3.6, hz, 0); tri([hx - 5.1, y + 3.4, hz], [hx + 5.1, y + 3.4, hz], [hx, y + 7.1, hz], 0); box(hx + 2, hx + 2.9, y + 4, y + 7.6, hz - .1, 0)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(pos.length).fill(.577), 3))
  return {geometry: g, window: [hx - 1.5, y + 2, hz + .3]}
}
