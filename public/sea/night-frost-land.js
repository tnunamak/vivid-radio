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

// The place in the sea: one great block of clear old ice, 36 m wide and tall, with a high cave in its front. The shell is a rounded
// stone (soft, broken edges, never a box), the cave a tube of thick blue walls ending in ice, and deep in it the being: stretched
// out as a slow long light before the release, curled up asleep on the way back (the shader mixes the two by uCurl).
// aKind: 0 shell, 1 cave wall, 2 cave back, 3 the being. uv: along, round. aMid: the being's curled middle line.
export function* createBlock({THREE}) {
  const pos = [], uv = [], kind = [], mid = [], index = []
  const push = (p, u, v, k, m = p) => { pos.push(...p); uv.push(u, v); kind.push(k); mid.push(...m); return pos.length / 3 - 1 }
  const tri = (a, b, c) => index.push(a, b, c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d) }
  const rough = (x, y, z) => (noise(x * .16 + 9, y * .16 + z * .05) - .5) * 1.5 + (noise(x * .52, y * .52 + 4) - .5) * .45
  // the shell: rounded-rectangle rings from the front face to the back, swelling a little between, so the edges are soft
  const ring = (z, s) => { const pts = [], R = 7 * s, hx = 18 * s - R, hy = 18 * s - R, cy = 4; for (const [cx, cyy, a0] of [[hx, cy + hy, 0], [-hx, cy + hy, Math.PI / 2], [-hx, cy - hy, Math.PI], [hx, cy - hy, Math.PI * 1.5]])
    for (let i = 0; i < 10; i++) { const a = a0 + i / 10 * Math.PI / 2, x = cx + Math.cos(a) * R, y = cyy + Math.sin(a) * R, d = rough(x, y, z) * .35; pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d, z + rough(y, x, z) * .18]) } return pts }
  const layers = [[5, .93], [4.1, .995], [1.5, 1], [-2, 1], [-6, .99], [-9.6, .96], [-11, .88]], rings = []
  for (const [z, s] of layers) { rings.push(ring(z, s).map(p => push(p, 0, (p[1] + 14) / 36, 0))); yield "the block" }
  for (let l = 0; l < rings.length - 1; l++) for (let i = 0; i < 40; i++) { const j = (i + 1) % 40; quad(rings[l][i], rings[l][j], rings[l + 1][j], rings[l + 1][i]) }
  // front and back faces: grids inside the rounded outline. The cave mouth is cut in the shader, so its rim is smooth and lit
  const face = (z, s, flip) => { const n = 44, grid = new Map(), R = 7 * s
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * 18 * s, y = 4 + (j / n * 2 - 1) * 18 * s, qx = Math.max(Math.abs(x) - (18 * s - R), 0), qy = Math.max(Math.abs(y - 4) - (18 * s - R), 0)
      if (qx * qx + qy * qy > R * R) continue; const mouth = Math.hypot(x / 4.6, (y - 4.5) / 6.2), d = rough(x, y, z) * Math.min(1, Math.max(0, mouth - .8)); grid.set(i + j * 100, push([x, y, z + (flip ? -d : d) * .55], 0, (y + 14) / 36, 0)) }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = grid.get(i + j * 100), b = grid.get(i + 1 + j * 100), c = grid.get(i + 1 + (j + 1) * 100), d = grid.get(i + (j + 1) * 100); if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) flip ? quad(a, d, c, b) : quad(a, b, c, d) } }
  face(5, .93, false); yield "the block"; face(-11, .88, true); yield "the block"
  // the cave: rings of a tall opening, widening a little then closing to the ice at its back
  const cave = [[5, 3, 4.5, 4.5], [3.4, 3.45, 4.85, 4.5], [1.4, 3.75, 5.15, 4.45], [-.8, 3.85, 5.25, 4.4], [-2.8, 3.6, 5, 4.35], [-4.2, 3.1, 4.4, 4.25], [-5, 2.7, 3.9, 4.2]], tube = []
  for (let l = 0; l < cave.length; l++) { const [z, hx, hy, cy] = cave[l], row = []
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = .62, x = Math.sign(c) * Math.pow(Math.abs(c), e) * hx, y = cy + Math.sign(s) * Math.pow(Math.abs(s), e) * hy
      row.push(push([x + rough(x, y, z) * .10, y + rough(y, x, z) * .10, z], l / (cave.length - 1), i / 48, 1)) } tube.push(row); yield "the cave" }
  for (let l = 0; l < tube.length - 1; l++) for (let i = 0; i < 48; i++) { const j = (i + 1) % 48; quad(tube[l][i], tube[l + 1][i], tube[l + 1][j], tube[l][j]) }
  const backC = push([0, 4.2, -5.05], 1, .5, 2)
  for (let i = 0; i < 48; i++) tri(backC, tube.at(-1)[(i + 1) % 48], tube.at(-1)[i])
  const block = new THREE.BufferGeometry()
  block.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); block.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  block.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1)); block.setAttribute("aMid", new THREE.Float32BufferAttribute(mid, 3)); block.setIndex(index); block.computeVertexNormals(); yield "the block"
  // the being curled: a tapering tube wound in a flat spiral, its head raised at the middle, asleep in the cave
  const p2 = [], uv2 = [], kind2 = [], mid2 = [], ix2 = [], N = 150, M = 8, centre = [0, 3.55, -4.25]
  const along = s => { const a = .6 + s * Math.PI * 3.35, r = 2.35 * (1 - s * .68); return [centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r * .72 + .55 * Math.pow(s, 6), centre[2] + .35 * Math.sin(s * 9)] }
  for (let i = 0; i <= N; i++) { if (i % 38 === 37) yield "the being"; const s = i / N, c = along(s), c1 = along(Math.min(1, s + .01)), tan = [c1[0] - c[0], c1[1] - c[1], c1[2] - c[2]], tl = Math.hypot(...tan) || 1
    const side = [tan[1] / tl, -tan[0] / tl, 0], up = [0, 0, 1], rad = .13 + .30 * Math.sin(Math.PI * Math.min(1, .12 + s * .95)) * (1 - s * .35)
    for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, ox = (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * rad, oy = (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * rad, oz = Math.sin(a) * rad
      p2.push(c[0] + ox, c[1] + oy, c[2] + oz); uv2.push(s, j / M); kind2.push(3); mid2.push(...c) } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix2.push(a, b, a + 1, a + 1, b, b + 1) }
  const coil = new THREE.BufferGeometry()
  coil.setAttribute("position", new THREE.Float32BufferAttribute(p2, 3)); coil.setAttribute("uv", new THREE.Float32BufferAttribute(uv2, 2))
  coil.setAttribute("aKind", new THREE.Float32BufferAttribute(kind2, 1)); coil.setAttribute("aMid", new THREE.Float32BufferAttribute(mid2, 3)); coil.setIndex(ix2); coil.computeVertexNormals()
  return {block, coil}
}
