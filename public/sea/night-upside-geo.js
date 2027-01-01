// Shapes for upside: one chandelier, one walker. The chandelier hangs from a root at y = 0 down to a drop at -16.4. Everything that can
// swing is kept in two parts: where it is fastened (position) and how it hangs from there (aHang), so that candles, garlands and drops
// find the new "down" by themselves when the room turns over.
const TAU = Math.PI * 2, GOLD = [.84, .40, .125], PALE = [.95, .78, .50], DARK = [.34, .15, .05]
export const RINGS = [{r: 1.25, y: -7.9, n: 6}, {r: 2.15, y: -10.9, n: 9}, {r: 3.05, y: -14.0, n: 12}], FOOT = -16.1
export const DROP = {far: 24}
const turn = (ring, i, off = 0) => (i + off) / ring.n * TAU + ring.r * 1.7
const tip = (ring, i) => { const a = turn(ring, i); return [Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r] }
const lerp = (a, b, t) => a + (b - a) * t
// How much candle light falls on a height of the stem.
const near = y => .22 + .9 * Math.max(...RINGS.map(r => Math.exp(-((y - r.y) ** 2) / 1.6)))

function sink() {
  const d = {pos: [], nor: [], col: [], hang: [], idx: []}
  return {d, at: () => d.pos.length / 3, put(p, n, c, h = [0, 0, 0]) { d.pos.push(...p); d.nor.push(...n); d.col.push(...c); d.hang.push(...h) }}
}
// A round body about an upright line: profile of [radius, height]. With `from` it hangs from that point.
function lathe(s, profile, seg, colour, from = null) {
  const base = s.at()
  profile.forEach(([r, y], j) => {
    const a = profile[Math.max(0, j - 1)], b = profile[Math.min(profile.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = Math.abs(b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l * Math.sign(b[1] - a[1] || 1), c = colour(y, j)
    for (let i = 0; i <= seg; i++) { const w = i / seg * TAU, p = [Math.cos(w) * r, y, Math.sin(w) * r], n = [Math.cos(w) * nr, ny, Math.sin(w) * nr]; from ? s.put(from, n, c, p) : s.put(p, n, c) }
  })
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; s.d.idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2) }
}
// A thin round wire along points.
function wire(s, pts, radius, seg, colour) {
  const base = s.at()
  pts.forEach((p, j) => {
    const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t.forEach((v, k) => t[k] = v / l)
    const side = Math.abs(t[1]) > .95 ? [1, 0, 0] : [-t[2], 0, t[0]], sl = Math.hypot(...side); side.forEach((v, k) => side[k] = v / sl)
    const up = [side[1] * t[2] - side[2] * t[1], side[2] * t[0] - side[0] * t[2], side[0] * t[1] - side[1] * t[0]], k = j / (pts.length - 1), R = typeof radius === "function" ? radius(k) : radius
    for (let i = 0; i <= seg; i++) { const w = i / seg * TAU, n = side.map((v, q) => v * Math.cos(w) + up[q] * Math.sin(w)); s.put(p.map((v, q) => v + n[q] * R), n, colour(k)) }
  })
  for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; s.d.idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1) }
}
const curve = (THREE, p, n) => new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v))).getPoints(n).map(v => [v.x, v.y, v.z])
const finish = (THREE, d) => { const g = new THREE.BufferGeometry(), put = (k, a) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); put("position", d.pos); put("normal", d.nor); put("aCol", d.col); put("aHang", d.hang); g.setIndex(d.idx); return g }

export function chandelier(THREE, rich) {
  const s = sink(), seg = rich ? 10 : 5, stem = []
  // The stem: slim, with a turned knot where each ring of arms leaves it.
  const knots = [[-5.6, .17], ...RINGS.map(r => [r.y + .95, .21]), [FOOT + .5, .17]]
  for (let i = 0, n = rich ? 72 : 30; i <= n; i++) { const y = FOOT * i / n; let r = .05; for (const [k, big] of knots) r += big * Math.exp(-((y - k) ** 2) / .075) + big * .35 * Math.exp(-((Math.abs(y - k) - .5) ** 2) / .008); stem.push([i === n ? .01 : r, y]) }
  lathe(s, stem, seg, y => GOLD.map(v => v * near(y)))
  lathe(s, [[.02, 0], [.62, -.02], [.52, -.09], [.17, -.22], [.05, -.8]], rich ? 20 : 10, () => DARK)
  RINGS.forEach((ring, k) => {
    const w = .030 + k * .005
    for (let i = 0; i < ring.n; i++) {
      const a = turn(ring, i), c = Math.cos(a), z = Math.sin(a), at = (r, y) => [c * r * ring.r, ring.y + y, z * r * ring.r]
      // One arm: a swan's neck, out of the knot, down under the ring, up to the cup.
      wire(s, curve(THREE, [at(.05, .95), at(.20, 1.22), at(.42, .75), at(.64, -.30), at(.88, -.52), at(1.02, -.30), at(1, 0)], rich ? 15 : 7), t => w * (1.3 - .5 * t), rich ? 5 : 3, t => GOLD.map(v => v * lerp(.35, 1.25, t * t)))
      if (rich) wire(s, curve(THREE, [at(.50, .46), at(.66, .72), at(.80, .52), at(.74, .28), at(.66, .38)], 8), w * .6, 4, () => GOLD.map(v => v * .7)) // a scroll on its back
      // Cup and candle hang on a pin through the tip, and always stand upright.
      const p = tip(ring, i)
      if (rich) lathe(s, [[.03, -.16], [.10, -.12], [.19, .0], [.23, .05], [.07, .06]], 8, (y, j) => (j > 2 ? PALE : GOLD).map(v => v * .9), p)
      lathe(s, [[.072, .05], [.066, .42], [.060, .66], [.02, .69]], rich ? 7 : 3, (y, j) => [1.15, .78, .42].map((v, q) => v * (.25 + .75 * (j / 3) ** 2) * (q ? 1 : 1.05)), p)
    }
    if (rich) { const hoop = []; for (let i = 0; i <= 40; i++) hoop.push([Math.cos(i / 40 * TAU) * ring.r * .64, ring.y - .30, Math.sin(i / 40 * TAU) * ring.r * .64]); wire(s, hoop, .022, 4, () => GOLD.map(v => v * .8)) }
  })
  return finish(THREE, s.d)
}
// Garlands: pairs of fastening points and a depth; n crystals in an even hanging curve between them.
function garlands() {
  const all = [], crown = i => [Math.cos(i) * .28, -5.6, Math.sin(i) * .28]
  RINGS.forEach((ring, k) => {
    for (let i = 0; i < ring.n; i++) {
      all.push({a: tip(ring, i), b: tip(ring, i + 1), sag: .62 + k * .10, n: 9})
      if (k === 0) all.push({a: crown(turn(ring, i)), b: tip(ring, i), sag: .25, n: 8})
      else { const up = RINGS[k - 1], j = Math.round(i / ring.n * up.n); if (i % 2 === 0) all.push({a: tip(up, j), b: tip(ring, i), sag: .55, n: 9}) }
      if (k === 2 && i % 2 === 1) all.push({a: tip(ring, i), b: [0, FOOT, 0], sag: .5, n: 11})
    }
  })
  return all
}
// Everything that shines and is small: kind 0 crystal, 1 flame. `rows` are the places of the chandeliers with their richness 2, 1, 0.
export function lights(THREE, rows, random) {
  const base = [], pos = [], hang = [], look = [], lineBase = [], linePos = [], lineHang = [], strings = garlands(), chance = Array.from({length: 509}, random); let at = 0 // every chandelier glints alike, so one may take the place of another unseen
  const put = (r, p, h, size, kind) => { base.push(r.x, r.z); pos.push(...p); hang.push(...h); look.push(size, kind, chance[at++ % chance.length]) }
  for (const r of rows) {
    at = 0; RINGS.forEach((ring, k) => { for (let i = 0; i < ring.n; i++) { if (r.rich === 0 && (i + k) % 2 && r.z < -170) continue; const p = tip(ring, i); put(r, p, [0, .92, 0], .62, 1)
      if (r.rich === 2) { put(r, p, [0, -.34, 0], .11, 0); put(r, p, [0, -.52, 0], .17, 0) } } })
    if (!r.rich) continue
    for (const g of strings) { let last = null; const n = r.rich === 2 ? g.n : Math.ceil(g.n / 2)
      for (let i = 0; i <= n; i++) { const t = i / n, p = g.a.map((v, q) => lerp(v, g.b[q], t)), h = [0, -g.sag * 4 * t * (1 - t), 0]
        if (i && i < n) put(r, p, h, r.rich === 2 ? .08 + .045 * Math.sin(Math.PI * t) : .10, 0)
        if (last && r.rich === 2) { lineBase.push(r.x, r.z, r.x, r.z); linePos.push(...last.p, ...p); lineHang.push(...last.h, ...h) } last = {p, h} } }
    for (let i = 1; i < 5; i++) put(r, [0, FOOT, 0], [0, -i * .24, 0], i === 4 ? .30 : .11, 0)
  }
  const make = (b, p, h, l) => { const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); set("position", p, 3); set("aHang", h, 3); set("aBase", b, 2); if (l) set("aLook", l, 3); return g }
  return {points: make(base, pos, hang, look), lines: make(lineBase, linePos, lineHang)}
}
export function placed(THREE, geo, rows) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ["position", "normal", "aCol", "aHang"]) g.setAttribute(k, geo.attributes[k])
  g.setAttribute("aBase", new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => [r.x, r.z])), 2)); g.instanceCount = rows.length; return g
}
// Flat cards that always face us: soft light round the rings of candles, and the drops in the air.
export function cards(THREE, list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => c.at)), 3)); g.setAttribute("aMore", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => c.more)), 3)); g.instanceCount = list.length; return g
}
// The one in white: 1.8 tall, feet at 0, looking along +z. aCol.r is the part (0 dress, 1 bodice and arms, 2 head, 3 hair), aCol.g the height in the dress.
export function walker(THREE) {
  const s = sink(), skirt = []
  for (let j = 0; j <= 22; j++) { const h = j / 22; skirt.push([.105 + .50 * Math.pow(1 - h, 1.55) + .055 * Math.sin(Math.PI * Math.min(1, (1 - h) * 3.2)) * (h > .68 ? 1 : .0), 1.10 * h + .01]) }
  lathe(s, skirt, 48, y => [0, y / 1.11, 0])
  const body = [[.105, 1.10], [.112, 1.17], [.135, 1.27], [.150, 1.35], [.150, 1.41], [.10, 1.46], [.045, 1.49], [.040, 1.56]], from = s.at(); lathe(s, body, 18, y => [1, 1, 0])
  for (let i = from; i < s.at(); i++) { const k = s.d.pos[i * 3 + 1]; s.d.pos[i * 3] *= k > 1.3 && k < 1.47 ? 1.32 : 1.1; s.d.pos[i * 3 + 2] *= .72 }
  for (const side of [-1, 1]) wire(s, curve(THREE, [[side * .17, 1.41, 0], [side * .235, 1.28, -.01], [side * .30, 1.10, .0], [side * .37, .95, .06], [side * .42, .89, .09]], 10), t => .038 - .018 * t, 7, () => [1, .9, 0])
  const ball = (c, r, sy, part, n = 12) => { const p = []; for (let j = 0; j <= n; j++) { const a = j / n * Math.PI; p.push([Math.sin(a) * r + 1e-4, c[1] - Math.cos(a) * r * sy]) } const b = s.at(); lathe(s, p, 14, () => [part, 1, 0]); for (let i = b; i < s.at(); i++) { s.d.pos[i * 3] += c[0]; s.d.pos[i * 3 + 2] += c[2] } }
  ball([0, 1.655, .012], .088, 1.22, 2); ball([0, 1.685, -.022], .098, 1.12, 3); ball([0, 1.755, -.085], .058, 1, 3, 8)
  return finish(THREE, s.d)
}
