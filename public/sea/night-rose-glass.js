// The plan of the great window, and the three small drawings made from it once: its panes with their lead, its stone, and the unevenness of hand-made glass.
// Lengths are parts of the window's radius. Up is away from the heart.
export const TEAR = {r: .675, big: .150, foot: .472, small: .042}, DROP = {r: .332, big: .064, foot: .205, small: .026}, DISC = {r: .868, big: .078}, HEART = {r: 0, big: .135}, BEAD = {r: .921, big: .030}
// The place of each kind in the drawing of the panes: middle, half width, half height. Order: heart, drop, tear, disc
export const CELLS = [[0, .19, .19], [.2855, .125, .165], [.6265, .20, .25], [.868, .135, .135]]
const RANGE = .05, STONE = 1.2, sat = x => Math.max(0, Math.min(1, x)), byte = x => Math.round(255 * sat(x))

const disc = (x, y, c, r) => Math.hypot(x, y - c) - r
/** A round pane that runs out in a narrower foot towards the heart */
function tear(x, y, s) { x = Math.abs(x); y = s.r - y; const h = s.r - s.foot, b = (s.big - s.small) / h, a = Math.sqrt(1 - b * b), k = y * a - x * b; return k < 0 ? Math.hypot(x, y) - s.big : k > a * h ? Math.hypot(x, y - h) - s.small : x * a + y * b - s.big }
export const shape = [(x, y) => disc(x, y, 0, HEART.big), (x, y) => tear(x, y, DROP), (x, y) => tear(x, y, TEAR), (x, y) => disc(x, y, DISC.r, DISC.big)]
const turn = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], SIXTH = Math.PI / 6
/** How far a place of the stone is from the nearest opening */
export function stone(a, r) { const x = Math.sin(a) * r, y = Math.cos(a) * r, [x2, y2] = turn(x, y, SIXTH / 2), [x3, y3] = turn(x, y, SIXTH), [x4, y4] = turn(x, y, -SIXTH / 2)
  return Math.min(shape[0](x, y), shape[1](x, y), shape[2](x, y), shape[1](x3, y3), shape[2](x3, y3), shape[3](x2, y2), shape[3](x4, y4), disc(x, y, BEAD.r, BEAD.big)) }

/** The pieces of one pane: [how far the lead is, the piece's own tone, its colour: 0 blue, .5 ruby, 1 gold] */
function pieces(kind, x, y) {
  let lead = 1, id = 0, colour = 0; const line = d => { lead = Math.min(lead, Math.abs(d)) }
  const fan = (q, m, bounds) => { const f = Math.atan2(x, q); let n = 0; for (const b of bounds) { if (f > b) n++; if (Math.cos(f - b) > 0) line(m * Math.sin(f - b)) } return n }
  if (kind === 2) { const q = y - TEAR.r, m = Math.hypot(x, q), c = y + .45 * Math.abs(x) - .015 * Math.sin(x * 30)
    if (m < .070) { line(m - .070); if (m < .027) { id = 3; colour = .5 } else id = 1 + fan(q, m, [-1.9, .2, 2.3]) * 6; line(m - .027) }
    else { line(m - .070); if (c < .592) { line((c - .592) * .9); line((c - .532) * .9); id = c < .532 ? 21 : x < 0 ? 23 : 27; if (c > .532) line(x + .004) } else { line((c - .592) * .9); id = 31 + fan(q, m, [-2.05, -1.28, -.45, .40, 1.20, 2.05]) * 5 } } }
  else if (kind === 1) { const c = y + .5 * Math.abs(x); colour = .5; line((c - .318) * .9); id = c < .318 ? 41 : x < .003 ? 44 : 47; if (c > .318) line(x - .003) }
  else if (kind === 3) { const q = y - DISC.r, m = Math.hypot(x, q); line(m - .036); id = m < .036 ? 51 : 53 + fan(q, m, [-2.6, -1.3, 0, 1.2, 2.5]) * 3 }
  else { const m = Math.hypot(x, y); line(m - .040); line(m - .100); if (m < .040) { id = 71; colour = 1 } else { const n = fan(y, m, Array.from({length: 12}, (_, i) => -Math.PI + .12 + i * SIXTH)); id = 73 + n * 3 + (m < .1 ? 0 : 40); colour = m < .100 ? n % 2 ? 1 : .5 : 0 } }
  const t = Math.sin(id * 12.9898) * 43758.5453; return [lead, t - Math.floor(t), colour]
}
/** All panes in one picture of four: how deep in the pane, how far from the lead, tone, colour */
export function* panes(THREE, N = 512) {
  const out = new Uint8Array(N * N * 4), H = N / 2
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const kind = (i >= H ? 1 : 0) + (j >= H ? 2 : 0), [c, w, h] = CELLS[kind], x = ((i % H + .5) / H * 2 - 1) * w, y = c + ((j % H + .5) / H * 2 - 1) * h, k = (j * N + i) * 4, [lead, tone, colour] = pieces(kind, x, y)
    out[k] = byte(.5 - .5 * shape[kind](x, y) / RANGE); out[k + 1] = byte(lead / .03); out[k + 2] = byte(tone); out[k + 3] = byte(colour) } if (j % 4 === 3) yield "glass" }
  return picture(THREE, out, N, N, true)
}
/** A twenty-fourth of the stone wheel, round its heart: from the middle of a petal to the middle between two */
export function* wheel(THREE, W = 64, H = 512) {
  const out = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, r = (j + .5) / H * STONE; out[k] = byte(.5 + .5 * stone((i + .5) / W * SIXTH / 2, r) / RANGE); out[k + 3] = 255 } if (j % 16 === 15) yield "stone" }
  return picture(THREE, out, W, H, false)
}
/** Clouds, streaks and bubbles; it goes on at its edges */
export function* uneven(THREE, random, N = 128) {
  const grid = (n, m) => { const g = Array.from({length: n * m}, random); return (x, y) => { x *= n; y *= m; const i = Math.floor(x), j = Math.floor(y); let f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const at = (a, b) => g[(b % m) * n + a % n]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - h) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * h } }
  const a = grid(4, 4), b = grid(9, 9), c = grid(21, 21), s1 = grid(14, 3), s2 = grid(37, 4), s3 = grid(61, 61), out = new Uint8Array(N * N * 4), drops = Array.from({length: 46}, () => [random(), random(), .008 + .014 * random() * random()])
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = (i + .5) / N, y = (j + .5) / N, k = (j * N + i) * 4; let d = 0; for (const [u, v, r] of drops) { const e = x - u - Math.round(x - u), f = y - v - Math.round(y - v), q = e * e + f * f; if (q < r * r * 4) d = Math.max(d, 1 - Math.sqrt(q) / r / 2) }
    out[k] = byte(.5 * a(x, y) + .3 * b(x, y) + .2 * c(x, y)); out[k + 1] = byte(.55 * s1(x + .05 * a(y, x), y) + .45 * s2(x + .04 * a(x, y), y)); out[k + 2] = byte(d); out[k + 3] = byte(s3(x, y)) } if (j % 6 === 5) yield "clouds" }
  const t = picture(THREE, out, N, N, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
function picture(THREE, data, w, h, small) { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = small ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = small; t.needsUpdate = true; return t }

/** The edge of one kind of pane, n places round it: [x, y, outwards x, outwards y] */
export function rim(kind, n) { const s = [HEART, DROP, TEAR, DISC][kind], f = shape[kind], out = []
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = s.foot ? s.r - (s.r - s.foot) * .35 : s.r; let lo = 0, hi = .5; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; f(Math.sin(a) * m, c + Math.cos(a) * m) < 0 ? lo = m : hi = m } const x = Math.sin(a) * lo, y = c + Math.cos(a) * lo, e = .001, gx = f(x + e, y) - f(x - e, y), gy = f(x, y + e) - f(x, y - e), l = Math.hypot(gx, gy) || 1; out.push([x, y, gx / l, gy / l]) } return out }
