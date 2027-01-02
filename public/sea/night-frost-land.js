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

// The place in the sea: a piece broken out of a glacier, 30 m wide and 40 m high. Each of its three shards is what some planes leave over: [normal, a place on it], so every face is flat and large.
// The shader (BLOCK_FRAG) looks through the ice to the face behind: for that it is given eight planes, those through which one can look out. aEdge, aEdge2: how far it is to each edge of the face.
const SHARDS = [
  [[-.34, .06, .94, .4, 4.5, 6.3], [.46, -.05, .89, .4, 4.5, 6.3], [.10, .62, .78, 0, 15.5, 4.2], [-.80, .55, .20, -9, 14, 0], [.72, .68, .05, 8, 17, 0], [-.97, -.08, .15, -12, 2, 0], [-.75, -.10, .65, -10, 2, 2.6], [.96, -.18, -.10, 11, 3, 0], [-.10, -.62, .78, 0, -5.5, 4.6], [-.62, -.76, .20, -7, -9, 0], [.50, -.85, .15, 5, -11, 0], [.10, .05, -1, 0, 5, -12], [-.10, .55, -.80, 0, 21, -8]],
  [[.30, .10, .95, 12, 2, 3.2], [-.60, .05, .80, 9, 2, 3], [.90, .25, .20, 15.6, 2, 0], [.35, .85, .30, 13, 13, 0], [-.70, .70, .10, 10, 12.5, 0], [-1, 0, 0, 5, 0, 0], [.50, -.80, .30, 13, -7, 0], [-.40, -.90, 0, 10, -9, 0], [0, 0, -1, 0, 0, -8]],
  [[-.20, .20, .95, -11, -5, 5.6], [-.90, .15, .30, -15.6, -5, 0], [-.45, .85, .25, -12, 1, 0], [-.40, -.85, .25, -12, -10.5, 0], [.80, -.40, .44, -9.2, -5, 4.2], [1, 0, 0, -5.6, 0, 0], [0, -.60, .80, -11, -7.6, 5], [.50, .80, .20, -9, 2, 0], [0, 0, -1, 0, 0, -7]]]
const TRI = x => Math.abs(fract(x) - .5) * 4 - 1
/** The cleft, which the shader knows too: its middle and half its width at a height. */
export const cleft = (y, side) => { const k = smooth01((y + 1.6) / 12.6), w = 3.2 * Math.pow(Math.min(1, k / .10), .5) * Math.pow(Math.min(1, (1 - k) / .42), .62); return [.10 * (y - 4.5) + .35 * TRI(y * .09 + .2), w * (1 + .17 * TRI(y * .105 + (side < 0 ? .05 : .55)) + .06 * TRI(y * .31 + side * .2))] }
const smooth01 = x => Math.min(1, Math.max(0, x))

export function* createBlock({THREE}) {
  const shards = []
  for (const list of SHARDS) { const planes = list.map(([a, b, c, x, y, z]) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l, (a * x + b * y + c * z) / l] }), pos = [], nor = [], near = [], near2 = []
    planes.forEach((P, i) => { const n = new THREE.Vector3(P[0], P[1], P[2]), s = new THREE.Vector3(0, 1, 0).cross(n); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize(); const t = n.clone().cross(s), o = n.clone().multiplyScalar(P[3])
      let poly = [[-90, -90], [90, -90], [90, 90], [-90, 90]].map(([a, b]) => o.clone().addScaledVector(s, a).addScaledVector(t, b))
      planes.forEach((Q, j) => { if (j === i) return; const d = v => Q[0] * v.x + Q[1] * v.y + Q[2] * v.z - Q[3], out = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], da = d(a), db = d(b); if (da <= 0) out.push(a); if (da * db < 0) out.push(a.clone().lerp(b, da / (da - db))) } poly = out })
      poly = poly.filter((v, k) => v.distanceTo(poly[(k + 1) % poly.length]) > .01); const rows = poly.map((a, k) => { const b = poly[(k + 1) % poly.length], way = n.clone().cross(b.clone().sub(a)).normalize(); return v => way.dot(v) - way.dot(a) })
      for (let k = 1; k < poly.length - 1; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); for (let m = 0; m < 8; m++) (m < 4 ? near : near2).push(rows[m] ? Math.max(0, rows[m](v)) : 99) } })
    const g = new THREE.BufferGeometry(); for (const [name, list, size] of [["position", pos, 3], ["normal", nor, 3], ["aEdge", near, 4], ["aEdge2", near2, 4], ["uv", new Float32Array(pos.length / 3 * 2), 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    const out = planes.filter(P => P[2] < .62).sort((a, b) => a[2] - b[2]).slice(0, 8), four = k => [0, 4].map(i => new THREE.Vector4(...[0, 1, 2, 3].map(m => out[i + m]?.[k] ?? (k === 3 ? 999 : 0))))
    shards.push({geometry: g, planes: [0, 1, 2, 3].flatMap(four)}); yield "the block" }
  // The walls of the cleft: they run back from the front of the ice and close to a slit, 15 m in. uv: how deep, which side.
  const [A, B] = SHARDS[0].map(([a, b, c, x, y, z]) => ({x: a, y: b, z: c, w: a * x + b * y + c * z})), front = (x, y) => Math.min(...[A, B].map(P => (P.w - P.x * x - P.y * y) / P.z)), pos = [], uv = [], UP = 42, IN = 9
  const at = (i, j, side) => { const y = -1.6 + 12.6 * (i / UP) ** 2 * (3 - 2 * i / UP), k = j / IN, [m, w] = cleft(y, side), x0 = m + side * w, rough = Math.min(1, j) * (1 - k) * .8 * Math.min(1, w / 3) * TRI(y * .11 + j * .31 + side * .2), x = m + .5 * Math.sin(k * 2.6) * k + side * (w * (1 - Math.pow(k, 1.25)) + (w > .1 ? rough : 0)); return [x, y - .5 * k, (front(x0, y) - .01) * (1 - k) - 9.5 * k] }
  const ix = []; for (const side of [-1, 1]) for (let i = 0, o = pos.length / 3; i <= UP; i++) { for (let j = 0; j <= IN; j++) { pos.push(...at(i, j, side)); uv.push(j / IN, side); if (i < UP && j < IN) { const k = o + i * (IN + 1) + j, l = k + IN + 1; side < 0 ? ix.push(k, k + 1, l, l, k + 1, l + 1) : ix.push(k, l, k + 1, l, l + 1, k + 1) } } if (i % 9 === 8) yield "the cleft" }
  const cave = new THREE.BufferGeometry(); cave.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); cave.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  cave.setIndex(ix); cave.computeVertexNormals(); return {shards, cave}
}
