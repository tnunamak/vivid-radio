// The plan of the great window, and the three small drawings made from it once: its panes with their lead, its stone, and the unevenness of hand-made glass.
// Lengths are parts of the window's radius. Up is away from the heart.
export const TEAR = {r: .675, big: .158, foot: .472, small: .042}, DROP = {r: .332, big: .069, foot: .205, small: .026}, DISC = {r: .868, big: .082}, HEART = {r: 0, big: .135}, BEAD = {r: .921, big: .030}, BUD = {r: .475, big: .036}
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
  return Math.min(shape[0](x, y), shape[1](x, y), shape[2](x, y), shape[1](x3, y3), shape[2](x3, y3), shape[3](x2, y2), shape[3](x4, y4), disc(x, y, BEAD.r, BEAD.big), disc(x2, y2, BUD.r, BUD.big), disc(x4, y4, BUD.r, BUD.big)) }

// Reckoned once: a chance for each number, the joints of the heart, and the loose lattice of points round which the pieces of a field are cut
const chance = (kind, k) => { const t = Math.sin(k * 12.9898 + kind * 7.7) * 43758.5453; return t - Math.floor(t) }, rays = (n, step) => Array.from({length: n}, (_, i) => -Math.PI + .12 + i * SIXTH * step), RAYS = [rays(12, 1), rays(6, 2)]
const SPAN = 6, ACROSS = SPAN * 2 + 1, POINTS = [0, 1, 2, 3].map(kind => { const out = new Float64Array(ACROSS * ACROSS * 3); for (let j = -SPAN, n = 0; j <= SPAN; j++) for (let i = -SPAN; i <= SPAN; i++) { out[n++] = i + (j & 1) * .5 + .62 * (chance(kind, i * 7.1 + j * 3.3) - .5); out[n++] = j + .62 * (chance(kind, i * 2.9 + j * 9.7 + 5) - .5); out[n++] = .4 + .6 * chance(kind, i * 5.3 + j * 11.9 + 31) } return out })
/** The pieces of one pane: [how far the lead is, the piece's own tone, its colour: 0 blue, .5 ruby, 1 gold]. A dark border of short pieces round a clear field, in which a few bows follow the heart */
const JOINTS = [[], [-2.5, -1.35, -.5, .55, 1.3, 2.45], [-2.62, -2.0, -1.3, -.62, -.1, .5, 1.22, 1.9, 2.58], [-2.5, -1.2, .1, 1.3, 2.4]], BORDER = [0, .016, .033, .024], MIDDLE = [0, .30, .635, .868], GRID = [0, .052, .066, .060]
function pieces(kind, x, y) {
  let lead = 1, n = 0; const line = d => { lead = Math.min(lead, Math.abs(d)) }
  const fan = (q, m, bounds) => { const f = Math.atan2(x, q); let n = 0; for (const b of bounds) { if (f > b) n++; if (Math.cos(f - b) > 0) line(m * Math.sin(f - b)) } return n }
  if (!kind) { const m = Math.hypot(x, y); line(m - .042); line(m - .100); if (m < .042) return [lead, 1, 1]; n = fan(y, m, RAYS[m < .1 ? 0 : 1]); return m < .1 ? [lead, n % 2 ? .75 : .35, n % 2 ? 1 : .5] : [lead, .05 + .1 * chance(kind, n), 1] }
  const deep = -shape[kind](x, y), colour = kind === 1 ? .5 : 0; line(deep - BORDER[kind])
  if (deep < BORDER[kind]) { n = fan(y - MIDDLE[kind], Math.hypot(x, y - MIDDLE[kind]), JOINTS[kind]) % JOINTS[kind].length; return [lead, .28 * chance(kind, n + 3), colour, deep] }
  // hand-cut pieces: each place belongs to the nearest of a loose lattice of points
  const g = GRID[kind], P = POINTS[kind], X = x / g, Y = (y - MIDDLE[kind]) / g, col = Math.round(X), row = Math.round(Y); let one = 99, two = 99, a = 0, b = 0
  for (let j = Math.max(row - 2, -SPAN); j <= Math.min(row + 2, SPAN); j++) for (let i = Math.max(col - 2, -SPAN), k = ((j + SPAN) * ACROSS + i + SPAN) * 3; i <= Math.min(col + 2, SPAN); i++, k += 3) { const u = X - P[k], v = Y - P[k + 1], d = u * u + v * v; if (d < one) { two = one; b = a; one = d; a = k } else if (d < two) { two = d; b = k } }
  line((two - one) / 2 / (Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1]) || 1) * g); return [lead, P[a + 2], colour, deep]
}
/** All panes in one picture of four: how deep in the pane, how far from the lead, tone, colour */
export function* panes(THREE, N = 416) {
  const out = new Uint8Array(N * N * 4), H = N / 2
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const kind = (i >= H ? 1 : 0) + (j >= H ? 2 : 0), [c, w, h] = CELLS[kind], x = ((i % H + .5) / H * 2 - 1) * w, y = c + ((j % H + .5) / H * 2 - 1) * h, k = (j * N + i) * 4, [lead, tone, colour, deep = HEART.big - Math.hypot(x, y)] = pieces(kind, x, y)
    out[k] = byte(.5 + .5 * deep / RANGE); out[k + 1] = byte(lead / .03); out[k + 2] = byte(tone); out[k + 3] = byte(colour) } if (j % 2) yield "glass" }
  return picture(THREE, out, N, N, true)
}
/** A twenty-fourth of the stone wheel, round its heart: from the middle of a petal to the middle between two */
export function* wheel(THREE, W = 64, H = 512) {
  const out = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, r = (j + .5) / H * STONE; out[k] = byte(.5 + .5 * stone((i + .5) / W * SIXTH / 2, r) / RANGE); out[k + 3] = 255 } if (j % 16 === 15) yield "stone" }
  return picture(THREE, out, W, H, false)
}
const lattice = (random, n, m) => { const g = Array.from({length: n * m}, random); return (x, y) => { x *= n; y *= m; const i = Math.floor(x), j = Math.floor(y); let f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const at = (a, b) => g[((b % m) + m) % m * n + ((a % n) + n) % n]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - h) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * h } }
/** A piece of the old floor, SLABS metres square, that goes on at its edges: how far the joint is, the slab's own tone, and which way the worn stone leans */
export const SLABS = 12.8
export function* slabs(THREE, random, N = 320) {
  const deep = [1.5, 1.05, 1.95, 1.3, 1.75, 1.15, 1.65, 1.4, 1.05], rows = deep.map(() => { const w = Array.from({length: 5}, () => .7 + random() * random() * 2.2), all = w.reduce((a, b) => a + b); let x = random() * 2; return w.map(v => { const s = {x, w: v / all * SLABS, tone: random(), lx: random() - .5, ly: random() - .5, worn: .5 + random()}; x += s.w; return s }) })
  const big = lattice(random, 7, 7), mid = lattice(random, 23, 23), fine = lattice(random, 64, 64), out = new Uint8Array(N * N * 4); yield "slabs"
  // the unevenness first, each place once: it bends the joints, and its slope is the slope of the stone
  const B = new Float32Array(N * N), M = new Float32Array(N * N), rough = new Float32Array(N * N), step = Math.round(.012 * N)
  for (let j = 0; j < N; j++) { for (let i = 0, k = j * N; i < N; i++, k++) { const u = (i + .5) / N, v = (j + .5) / N; B[k] = big(u, v) - .5; M[k] = mid(u, v); rough[k] = M[k] + .12 * fine(u, v) } if (j % 2) yield "slabs" }
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const u = (i + .5) / N, v = (j + .5) / N, at = j * N + i, over = i * N + j, k = at * 4, x = u * SLABS + .10 * (M[at] - .5) + .16 * B[over], y = ((v * SLABS + .10 * (M[over] - .5) + .14 * B[at]) % SLABS + SLABS) % SLABS
    let r = 0, top = 0; while (r < deep.length - 1 && y >= top + deep[r]) top += deep[r++]; let s = rows[r][0], a = 0; for (const t of rows[r]) { a = ((x - t.x) % SLABS + SLABS) % SLABS; if (a < t.w) { s = t; break } }
    const b = y - top, px = a / s.w * 2 - 1, py = b / deep[r] * 2 - 1, here = rough[at]
    out[k] = byte(Math.min(a, s.w - a, b, deep[r] - b) / .25); out[k + 1] = byte(.62 * s.tone + .38 * here / 1.12)
    out[k + 2] = byte(.5 + .10 * s.lx - .085 * s.worn * px * Math.abs(px) + .24 * (here - rough[j * N + (i + step) % N])); out[k + 3] = byte(.5 + .10 * s.ly - .085 * s.worn * py * Math.abs(py) + .24 * (here - rough[(j + step) % N * N + i])) } if (j % 2) yield "slabs" }
  const t = picture(THREE, out, N, N, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
/** Clouds, streaks and bubbles; it goes on at its edges */
export function* uneven(THREE, random, N = 128) {
  const grid = (n, m) => lattice(random, n, m)
  const a = grid(4, 4), b = grid(9, 9), c = grid(21, 21), s1 = grid(14, 3), s2 = grid(37, 4), s3 = grid(61, 61), out = new Uint8Array(N * N * 4), drops = Array.from({length: 46}, () => [random(), random(), .008 + .014 * random() * random()])
  const bubble = new Float64Array(N * N); for (const [u, v, r] of drops) for (let j = Math.floor((v - 2 * r) * N), to = (v + 2 * r) * N; j <= to; j++) for (let i = Math.floor((u - 2 * r) * N), end = (u + 2 * r) * N; i <= end; i++) { const d = 1 - Math.hypot((i + .5) / N - u, (j + .5) / N - v) / r / 2, k = (j + N) % N * N + (i + N) % N; if (d > bubble[k]) bubble[k] = d }
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = (i + .5) / N, y = (j + .5) / N, k = (j * N + i) * 4; 
    out[k] = byte(.5 * a(x, y) + .3 * b(x, y) + .2 * c(x, y)); out[k + 1] = byte(.55 * s1(x + .05 * a(y, x), y) + .45 * s2(x + .04 * a(x, y), y)); out[k + 2] = byte(bubble[k >> 2]); out[k + 3] = byte(s3(x, y)); if (j < 2 && i % 32 === 31) yield "clouds" } if (j < 12 || j % 3 === 2) yield "clouds" }
  const t = picture(THREE, out, N, N, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
function picture(THREE, data, w, h, small) { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = small ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = small; t.needsUpdate = true; return t }

/** The edge of one kind of pane, n places round it: [x, y, outwards x, outwards y] */
export function rim(kind, n) { const s = [HEART, DROP, TEAR, DISC][kind], f = shape[kind], out = []
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = s.foot ? s.r - (s.r - s.foot) * .35 : s.r; let lo = 0, hi = .5; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; f(Math.sin(a) * m, c + Math.cos(a) * m) < 0 ? lo = m : hi = m } const x = Math.sin(a) * lo, y = c + Math.cos(a) * lo, e = .001, gx = f(x + e, y) - f(x - e, y), gy = f(x, y + e) - f(x, y - e), l = Math.hypot(gx, gy) || 1; out.push([x, y, gx / l, gy / l]) } return out }
