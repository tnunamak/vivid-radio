// The drawing that the meadow is planted from: two faces in profile, eyes closed, forehead to forehead. Flat tones, drawn once in numbers, without a canvas.
// Its place: one unit is the width of an upright phone; (0, 0) is where the foreheads meet, y goes up.
export const SIDE = [640, 420], PX = 1 / 262, SPAN = SIDE.map(n => n * PX), MID = -.06 // texels, one texel, units across and up, and the height of the middle
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), sat = x => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, mix = (a, b, k) => a + (b - a) * k

/** A smooth line through points (Catmull-Rom, centripetal enough for us). */
function line(points, steps = 9, closed = false) {
  const out = [], n = points.length, P = i => closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2)
    for (let s = 0; s < steps; s++) { const t = s / steps, q = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push(b.length > 2 ? [q(0), q(1), q(2)] : [q(0), q(1)]) } }
  if (!closed) out.push(points[n - 1]); return out
}
/** A brush stroke: points with a half width each, as an outline. */
function stroke(points, steps = 7) { const c = line(points, steps), l = [], r = []
  for (let i = 0; i < c.length; i++) { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = Math.max(0, c[i][2]); l.push([c[i][0] - dy / m * w, c[i][1] + dx / m * w]); r.push([c[i][0] + dy / m * w, c[i][1] - dx / m * w]) }
  return l.concat(r.reverse()) }

// Two heads, both drawn looking to the right: chin at y 0, hairline at y 1. The first is the older and larger one; the other leans in lower, chin to the breast.
const HEADS = [
  {size: .645, tilt: .37, drop: .012, profile: [[-.20, 1.07], [-.115, .995], [-.05, .90], [-.014, .80], [-.002, .715], [-.014, .648], [-.004, .59], [.030, .525], [.074, .455], [.108, .412], [.112, .380], [.084, .358], [.042, .346], [.026, .326], [.030, .300], [.046, .276], [.048, .256], [.030, .240], [.038, .220], [.034, .194], [.010, .168], [.008, .142], [.018, .104], [.010, .058], [-.022, .020], [-.075, .002]],
    jaw: [[-.075, .002], [-.15, .012], [-.24, .050], [-.33, .118], [-.405, .215], [-.45, .34]], throat: [[-.13, -.004], [-.195, -.028], [-.240, -.085], [-.262, -.17], [-.262, -.28], [-.225, -.42], [-.13, -.58], [.02, -.78]], lid: 0},
  {size: .575, tilt: .55, drop: -.030, profile: [[-.20, 1.06], [-.110, .985], [-.045, .89], [-.012, .79], [-.006, .705], [-.030, .640], [-.022, .590], [.010, .530], [.054, .462], [.086, .420], [.090, .390], [.064, .368], [.026, .354], [.014, .334], [.019, .308], [.036, .282], [.038, .262], [.022, .247], [.030, .228], [.026, .202], [.004, .176], [.002, .150], [.010, .112], [.002, .066], [-.028, .028], [-.080, .008]],
    jaw: [[-.080, .008], [-.15, .018], [-.235, .056], [-.32, .125], [-.39, .22], [-.43, .34]], throat: [[-.135, .002], [-.195, -.022], [-.235, -.08], [-.255, -.17], [-.25, -.28], [-.21, -.42], [-.11, -.58], [.04, -.78]], lid: 0},
]
// from deep shade to full light
const TONES = [[0x2c141f, 0x643840, 0x9c6258, 0xcf9779, 0xf0cba6, 0xffeed6].map(hex), [0x161b36, 0x3a4470, 0x6672a2, 0x96a3cc, 0xc6cfec, 0xf4f5ff].map(hex)]
const tone = (who, v) => { const T = TONES[who], n = sat(v) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(n)), f = n - i; return [0, 1, 2].map(k => mix(T[i][k], T[i + 1][k], f)) }
const steps = v => { const n = 5, i = Math.floor(v * n), f = v * n - i; return mix(v, (i + smooth(.22, .78, f)) / n, .7) } // a few quiet steps, not an even slope

export function* drawing() {
  const [N, M] = SIDE, rgba = new Float32Array(N * M * 4), px = PX, X0 = -SPAN[0] / 2, Y0 = MID - SPAN[1] / 2
  yield "grass"; for (let i = 0; i < N * M; i++) { rgba[i * 4] = .06; rgba[i * 4 + 1] = .17; rgba[i * 4 + 2] = .21; if (i % 50000 === 49999) yield "grass" }
  const row = new Float32Array(N), SUB = 4
  /** Fills an outline; paint(x, y) gives [r, g, b, how much]. */
  function* fill(poly, paint, dear = 1, mask = null) { // dear: what one texel of this paint costs
    let lo = 1e9, hi = -1e9; for (const p of poly) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) } const from = Math.max(0, Math.floor((lo - Y0) / px)), to = Math.min(M - 1, Math.floor((hi - Y0) / px)), cuts = []; let work = 0
    for (let j = from; j <= to; j++) { row.fill(0); let any = false
      for (let s = 0; s < SUB; s++) { const y = Y0 + (j + (s + .5) / SUB) * px; cuts.length = 0
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const a = poly[k], b = poly[i]; if (a[1] <= y !== b[1] <= y) cuts.push([a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), a[1] < b[1] ? 1 : -1]) }
        cuts.sort((a, b) => a[0] - b[0]); let wind = 0
        for (let c = 0; c + 1 < cuts.length; c++) { wind += cuts[c][1]; if (!wind) continue; const a = Math.max(0, (cuts[c][0] - X0) / px), b = Math.min(N, (cuts[c + 1][0] - X0) / px); if (b <= a) continue; any = true; for (let i = Math.floor(a); i < b; i++) row[i] += (Math.min(i + 1, b) - Math.max(i, a)) / SUB } }
      if (any && mask) for (let i = 0; i < N; i++) mask[j * N + i] = Math.max(mask[j * N + i], Math.min(1, row[i]))
      else if (any) for (let i = 0; i < N; i++) if (row[i] > .002) { const c = paint(X0 + (i + .5) * px, Y0 + (j + .5) * px), k = Math.min(1, row[i]) * c[3], o = (j * N + i) * 4; for (let m = 0; m < 3; m++) rgba[o + m] = mix(rgba[o + m], c[m], k); rgba[o + 3] = mix(rgba[o + 3], c[4] ?? 1, k); work += dear }
      if ((work += 60 + poly.length) > 2600) { work = 0; yield "a tone" } }
  }
  /** A shape as a soft relief: itself, blurred at some sizes, each so high. wide: [texels, height] */
  function* relief(poly, half, sizes) {
    const mask = new Float32Array(N * M), out = new Float32Array(N * M), from = half ? N / 2 - 24 : 0, to = half ? N : N / 2 + 24; yield; yield* fill(poly, null, 1, mask); let a = mask.slice(), b = new Float32Array(N * M)
    for (const [R, high] of sizes) { a.set(mask); yield
      for (let pass = 0; pass < 3; pass++) {
        for (let j = 0; j < M; j++) { let sum = 0, o = j * N; for (let i = from - R; i <= from + R; i++) sum += a[o + Math.max(from, i)]; for (let i = from; i < to; i++) { b[o + i] = sum / (2 * R + 1); sum += a[o + Math.min(to - 1, i + R + 1)] - a[o + Math.max(from, i - R)] } if (j % 90 === 89) yield "relief" }
        for (let i = from; i < to; i++) { let sum = 0; for (let j = -R; j <= R; j++) sum += b[Math.max(0, j) * N + i]; for (let j = 0; j < M; j++) { a[j * N + i] = sum / (2 * R + 1); sum += b[Math.min(M - 1, j + R + 1) * N + i] - b[Math.max(0, j - R) * N + i] } if (i % 50 === 49) yield "relief" } }
      for (let i = 0; i < N * M; i++) { out[i] += a[i] * high; if (i % 60000 === 59999) yield "relief" } }
    return out }
  const rows = []; for (let who = 0; who < 2; who++) rows.push(yield* head(who, fill, relief))
  return {flat: rgba, blossoms: yield* plant(rows, rgba)}
}

/** The blossoms of the picture: [x, y, across, r, g, b] each. They stand in rows along the form; small where the light falls, large in the shade, and never in each other's way. */
function* plant(rows, rgba) {
  const out = [], CELL = .026, cells = new Map(), [N, M] = SIDE, dice = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })(7); let work = 0
  const look = (x, y) => { const i = Math.floor((x + SPAN[0] / 2) / PX), j = Math.floor((y - MID + SPAN[1] / 2) / PX); return i < 0 || j < 0 || i >= N || j >= M ? -1 : (j * N + i) * 4 }
  const put = (x, y, from, pale = 1, big = 1) => { const o = look(...from); if (o < 0) return; const bright = .3 * rgba[o] + .55 * rgba[o + 1] + .15 * rgba[o + 2], size = (.0265 - .0170 * smooth(.10, .66, bright)) * (.72 + .30 * dice() + .34 * dice() ** 4) * big; x += (dice() - .5) * .5 * size; y += (dice() - .5) * .5 * size; const i = Math.floor(x / CELL), j = Math.floor(y / CELL)
    for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const b of cells.get(u * 4096 + v) ?? []) if ((b[0] - x) ** 2 + (b[1] - y) ** 2 < (.43 * (b[2] + size)) ** 2) return
    const k = pale * (.84 + .36 * dice()), one = [x, y, size, rgba[o] * k, rgba[o + 1] * k, rgba[o + 2] * k]; out.push(one); const key = i * 4096 + j; if (cells.has(key)) cells.get(key).push(one); else cells.set(key, [one]) }
  for (const {front, streams} of rows) {
    for (let d = .0035; d < .46; d += .0050 + .012 * d) for (let n = 0; n < front.length - 1; n++) { const a = front[n], b = front[n + 1], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, side = front.side, parts = Math.max(1, Math.round(m / .005))
      for (let q = 0; q < parts; q++) { const x = a[0] + dx * q / parts + side * dy / m * d, y = a[1] + dy * q / parts - side * dx / m * d, o = look(x, y); if (++work % 260 === 0) yield "blossoms"; if (o < 0 || rgba[o + 3] < .9 - .55 * dice() ** 2 || d > .02 && front.some((p, i) => i % 3 === 0 && (p[0] - x) ** 2 + (p[1] - y) ** 2 < (.9 * d) ** 2)) continue; put(x, y, [x, y], 1, mix(.0075 / Math.max(.009, .0265 - .0170 * smooth(.10, .66, .3 * rgba[o] + .55 * rgba[o + 1] + .15 * rgba[o + 2])), 1, smooth(.004, .055, d))) } }
    for (const stream of streams) for (let n = 0; n < stream.length - 1; n++) { const a = stream[n], b = stream[n + 1], m = Math.hypot(b[0] - a[0], b[1] - a[1]), parts = Math.max(1, Math.round(m / .007)); for (let q = 0; q < parts; q++) { const x = mix(a[0], b[0], q / parts), y = mix(a[1], b[1], q / parts), o = look(x, y); if (++work % 700 === 0) yield "blossoms"; if (o < 0 || rgba[o + 3] > .93 || rgba[o + 3] < .12 + .6 * dice()) continue; put(x, y, [x, y], 1.12) } }
    // where the outline frays: single ones that stand outside already
    for (let n = 0; n < front.length - 1; n++) { const a = front[n], b = front[n + 1], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, d = -.006 - .030 * dice() ** 2; if (dice() > .55 || rgba[look(a[0] + front.side * dy / m * .02, a[1] - front.side * dx / m * .02) + 3] < .6) continue; put(a[0] + front.side * dy / m * d, a[1] - front.side * dx / m * d, [a[0] + front.side * dy / m * .02, a[1] - front.side * dx / m * .02], .62, .8) }
  }
  return out
}

function* head(who, fill, relief) {
  const H = HEADS[who], S = H.size, ca = Math.cos(H.tilt), sa = Math.sin(H.tilt), dir = who ? -1 : 1, edge = line(H.profile, 6), throat = line(H.throat, 5), jaw = line(H.jaw, 8)
  const turn = ([x, y, w]) => [x * ca + y * sa, -x * sa + y * ca, w]; let touch = [-9, 0]; for (const p of edge) { const q = turn(p); if (q[0] > touch[0] && p[1] > .6) touch = q }
  const put = p => { const q = turn(p); return [dir * (q[0] - touch[0]) * S, (q[1] - touch[1]) * S + H.drop, (p[2] ?? 0) * S] }, back = (x, y) => { const a = dir * x / S + touch[0], b = (y - H.drop) / S + touch[1]; return [a * ca - b * sa, a * sa + b * ca] } // between the picture and the head's own place
  const lamp = back(dir * .012, -.045)
  const jawAt = a => { if (a > jaw[0][0]) return jaw[0][1]; for (let i = 1; i < jaw.length; i++) if (a >= jaw[i][0]) return mix(jaw[i][1], jaw[i - 1][1], (a - jaw[i][0]) / (jaw[i - 1][0] - jaw[i][0])); return jaw[jaw.length - 1][1] + (jaw[jaw.length - 1][0] - a) * 2.5 }
  // the head and the neck as soft bodies, lit by the one lantern between the foreheads. Swellings: [x, y, wide, high, how much]
  const FORM = [[-.120, .560, .050, .032, .016], [-.080, .640, .10, .030, .010], [-.100, .500, .09, .028, -.010], [-.215, .405, .13, .10, .024], [-.26, .70, .08, .12, -.012]]
  const unit = 1 / PX * S, skull = edge.concat(jaw.slice(1), [[-.50, .55], [-.55, .9], [-.40, 1.15], [-.24, 1.14]]), column = throat.concat([[-.2, -1.1], [-.8, -1.1], [-1.1, -.4], [-.75, .2], [-.5, .35], [-.2, .2], [-.05, .05]]), R = k => Math.max(1, Math.round(k * unit))
  const Zh = yield* relief(skull.map(put), who, [[R(.010), .012], [R(.030), .040], [R(.085), .085]]), Zn = yield* relief(column.map(put), who, [[R(.03), .035], [R(.09), .10]]), N = SIDE[0]
  const shade = (a, b) => {
    const [x, y] = put([a, b]), i = Math.max(1, Math.min(N - 2, Math.floor((x + SPAN[0] / 2) / PX))), j = Math.max(1, Math.min(SIDE[1] - 2, Math.floor((y - MID + SPAN[1] / 2) / PX))), o = j * N + i, dx = lamp[0] - a, dy = lamp[1] - b, r = Math.hypot(dx, dy), low = 1 - smooth(-.016, .006, b - jawAt(a))
    const lit = (Z, bumps) => { const gx = -dir * (Z[o + 1] - Z[o - 1]) * unit / 2, gy = -(Z[o + N] - Z[o - N]) * unit / 2; let nx = gx * ca - gy * sa, ny = gx * sa + gy * ca // turned back to the head
      if (bumps) for (const [u, v, w, h, k] of FORM) { const g = k * Math.exp(-(((a - u) / w) ** 2) - ((b - v) / h) ** 2); nx += 2 * (a - u) / w / w * g; ny += 2 * (b - v) / h / h * g }
      const n = Math.hypot(nx, ny, 1); return Math.max(0, .24 + .80 * (nx * dx + ny * dy + .16) / n / Math.hypot(dx, dy, .16)) + .34 * smooth(.45, .9, nx / n) * smooth(.3, .6, r) }
    let v = low < 1 ? lit(Zh, true) * 1.16 / (1 + (r / .92) ** 2.8) + .03 : 0; v = Math.hypot(v, .15)
    if (low > 0) v = mix(v, .80 * lit(Zn, false) * smooth(-.07, .15, jawAt(a) - b) / (1 + (r / .95) ** 2.4) + .07, low)
    return v * (1 - .5 * smooth(.34, .56, -a)) }
  const skin = (x, y) => { const [a, b] = back(x, y), c = tone(who, steps(Math.pow(shade(a, b), .82))); return [...c, smooth(-.72, -.10, b) * smooth(-1.05, -.50, a), 1] }
  const body = edge.concat(throat, [[-.2, -1.0], [-.8, -1.0], [-1.1, -.4], [-.75, .2], [-.56, .6], [-.45, .95], [-.20, 1.07]]); yield* fill(body.map(put), skin, 5)
  // what is drawn in it: little, and close to the skin round it
  const on = (d, k) => (x, y) => { const [a, b] = back(x, y); return [...tone(who, steps(Math.pow(Math.max(0, shade(a, b) + d), .82))), k] }, lips = (d, k) => (x, y) => { const [a, b] = back(x, y), c = tone(who, Math.pow(Math.max(0, shade(a, b)), .82) + d), w = who ? [.62, .50, .74] : [.80, .38, .32]; return [...c.map((q, i) => mix(q, w[i] * (.45 + .75 * shade(a, b)), who ? .24 : .40)), k] }
  const dark = tone(who, .12)
  yield* fill(stroke([[-.055, .692, .002], [-.10, .712, .0065], [-.165, .712, .007], [-.245, .676, .001]]).map(put), on(-.20, .75), 4)
  yield* fill(stroke([[-.050, .540, .001], [-.09, .508, .014], [-.15, .496, .018], [-.22, .512, .002]]).map(put), on(-.10, .5), 4)
  yield* fill(stroke([[-.044, .560, .002], [-.072, .538, .0075], [-.114, .522, .0115], [-.162, .521, .0120], [-.206, .533, .0080], [-.240, .545, .002]]).map(put), () => [...dark, .95])
  yield* fill(stroke([[.060, .368, .002], [.042, .376, .006], [.026, .368, .001]]).map(put), on(-.35, .8), 4)
  const lx = who ? -.014 : 0, ly = who ? .006 : 0, lip = L => line(L.map(([x, y]) => [x + lx, y + ly]), 7, true).map(put)
  yield* fill(lip([[.029, .300], [.045, .277], [.047, .257], [.028, .242], [-.008, .240], [-.046, .241], [-.010, .264]]), lips(-.05, .85), 4); yield* fill(lip([[.028, .240], [.037, .220], [.032, .198], [.008, .189], [-.018, .208], [-.042, .239], [-.006, .239]]), lips(-.10, .85), 4)
  yield* fill(stroke([[.030, .241, .002], [0, .2405, .0042], [-.050, .243, .0015]].map(([x, y, w]) => [x + lx, y + ly, w])).map(put), () => [...tone(who, .14), .8])
  // the hair: it begins along the hairline, falls over temple, ear and the back of the cheek, and its streams part and get lost in the grass
  const inner = line([[-.255, .80], [-.305, .67], [-.345, .53], [-.380, .39], [-.43, .24], [-.52, .08], [-.65, -.06], [-.82, -.17], [-1.08, -.20], [-1.38, -.15], [-1.72, -.18], [-2.1, -.30]], 7), outer = line([[-.165, 1.060], [-.20, 1.17], [-.33, 1.27], [-.53, 1.315], [-.78, 1.27], [-1.0, 1.17], [-1.22, 1.09], [-1.48, 1.10], [-1.76, 1.18], [-2.05, 1.16], [-2.35, 1.0]], 7), line0 = line([[-.255, .80], [-.268, .875], [-.240, .965], [-.165, 1.060]], 8)
  const at = (t, s) => { const n = (inner.length - 1) * t, i = Math.min(inner.length - 2, Math.floor(n)), f = n - i, q = (outer.length - 1) * t, j = Math.min(outer.length - 2, Math.floor(q)), g = q - j, h = line0[Math.round(sat(s) * (line0.length - 1))], k = smooth(0, .16, t), far = smooth(.10, .6, t); return [0, 1].map(j_ => { const p = mix(mix(inner[i][j_], inner[i + 1][j_], f), mix(outer[j][j_], outer[j + 1][j_], g), s); return mix(h[j_] + (p - mix(inner[0][j_], outer[0][j_], s)), p, k) + far * (j_ ? .050 * Math.sin(t * 19 - s * 5 + who * 1.3) + .022 * Math.sin(t * 31 + s * 23) : .02 * Math.sin(t * 17 + s * 11)) }) }
  const HAIR = [[0x2c1420, 0x4b2530, 0x754246, 0xad735f, 0xe3b08c], [0x141a36, 0x263152, 0x44557f, 0x788cb6, 0xb4c3e4]][who].map(hex), hair = (base, k, gone) => (x, y) => { const [a, b] = back(x, y), r = Math.hypot(lamp[0] - a, lamp[1] - b), n = Math.max(0, Math.min(3.999, base + 1.5 * (1 - smooth(.15, .75, r)) - .7 * smooth(.5, 1.4, r))), i = Math.floor(n); return [...[0, 1, 2].map(c => mix(HAIR[i][c], HAIR[i + 1][c], n - i)), k * (1 - smooth(...gone, -a)), .8] }
  const T = 48, mass = []; for (let i = 0; i <= T; i++) mass.push(at(i / T, .05)); for (let i = T; i >= 0; i--) mass.push(at(i / T, 1)); for (let i = 7; i > 0; i--) mass.push(at(0, i / 8))
  yield* fill(mass.map(put), hair(.25, 1, [1.0, 1.75]))
  for (let i = 0; i < 40; i++) { const s = ((i * 17 % 40) + .5) / 40, base = [1.0, .1, 1.7, .5, 1.2, 2.6, .2, 1.5, .7, 2.1, 0][i * 7 % 11], from = .20 * (i * 5 % 7) / 7 * (i % 3 ? 1 : 0), to = .60 + .40 * (i * 11 % 13) / 13, w = (.006 + .016 * (i * 3 % 5) / 5) * (base > 1.7 ? .6 : 1), pts = [], drift = .10 * ((i * 9 % 7) / 6 - .5); if (i % 2) yield "a tone"
    for (let k = 0; k <= 16; k++) { const t = mix(from, to, k / 16); pts.push([...at(t, sat(s + drift * k / 16)), w * Math.pow(Math.sin(Math.PI * mix(.03, 1, Math.pow(k / 16, .8))), .8) * (1 + .9 * t)]) }
    yield* fill(stroke(pts, 4).map(put), hair(base, .92, [1.15, 1.95])) }
  // single locks over temple and cheek, so that the face comes out of the hair without an edge
  for (let i = 0; i < 9; i++) { const o = i / 9, pts = [[-.21 - .03 * o, .95 - .16 * o, .001], [-.255 - .04 * o, .80 - .16 * o, .006], [-.290 - .05 * o + .02 * Math.sin(i * 2.1), .62 - .12 * o, .009], [-.325 - .06 * o + .03 * Math.sin(i * 1.7), .44 - .10 * o, .009], [-.385 - .07 * o + .02 * Math.sin(i * 2.9), .26 - .08 * o, .007], [-.48 - .08 * o, .10 - .08 * o, .001]]; yield* fill(stroke(pts, 6).map(put), hair([.6, .2, 1.2, .4, .9][i % 5], .9, [1, 2])) }
  const front = edge.concat(throat).map(put).map(p => [p[0], p[1]]), streams = []; front.side = dir; for (let i = 0; i < 46; i++) { const pts = []; for (let k = 0; k <= 44; k++) pts.push(put(at(k / 44, (((i * 19) % 46) + .5) / 46))); streams.push(pts); if (i % 6 === 5) yield "streams" }
  return {front, streams}
}
