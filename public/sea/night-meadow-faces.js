// The drawing that the meadow is planted from: two faces in profile, eyes closed, forehead to forehead. Flat tones, drawn once in numbers, without a canvas.
// Its place: one unit is the width of an upright phone; (0, 0) is where the foreheads meet, y goes up.
export const PX = 1 / 262, LOW = -.06 - 210 * PX, ROWS = 389, COLUMNS = {wide: 640, upright: 368} // one texel; the lowest row; an upright window never sees the outer parts of the sheet, so they are not drawn for it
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

/** wide: for a wide window. -> {N, M: columns and rows, flat: [r, g, b, how much of a head] for each texel, blossoms} */
export function* drawing(wide) {
  const N = wide ? COLUMNS.wide : COLUMNS.upright, M = ROWS, rgba = new Float32Array(N * M * 4), px = PX, X0 = -N * PX / 2, Y0 = LOW, SUB = 4, MOST = 40
  yield "grass"; for (let i = 0; i < N * M; i++) { rgba[i * 4] = .06; rgba[i * 4 + 1] = .17; rgba[i * 4 + 2] = .21; if (i % 8000 === 7999) yield "grass" }
  const row = new Float32Array(N), count = new Uint8Array(M * SUB), cuts = new Float64Array(M * SUB * MOST), ways = new Int8Array(M * SUB * MOST)
  /** Fills an outline, row by row. paint(x, y) gives [r, g, b, how much, whose]; or each(row, from, to) is given how much of each texel is covered. dear: what one texel of this paint costs */
  function* fill(poly, paint, dear = 1, each = null) {
    let lo = 1e9, hi = -1e9; for (const p of poly) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) } const from = Math.max(0, Math.floor((lo - Y0) / px)), to = Math.min(M - 1, Math.floor((hi - Y0) / px)); let work = 0; if (to < from) return
    count.fill(0, from * SUB, (to + 1) * SUB) // every edge says where it cuts the quarter rows that it crosses
    for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const ax = poly[k][0], ay = poly[k][1], bx = poly[i][0], by = poly[i][1]; if (ay === by) continue; const least = Math.min(ay, by), most = Math.max(ay, by), slope = (bx - ax) / (by - ay)
      for (let q = Math.max(from * SUB, Math.floor((least - Y0) / px * SUB - .5)), end = Math.min((to + 1) * SUB - 1, Math.ceil((most - Y0) / px * SUB - .5)); q <= end; q++) { const y = Y0 + (q + .5) / SUB * px; if (y < least || y >= most || count[q] >= MOST) continue
        const x = (ax + (y - ay) * slope - X0) / px; let at = q * MOST + count[q]++; while (at > q * MOST && cuts[at - 1] > x) { cuts[at] = cuts[at - 1]; ways[at] = ways[at - 1]; at-- } cuts[at] = x; ways[at] = ay < by ? 1 : -1 } if(i%24===23)yield "outline" }
    for (let j = from; j <= to; j++) { let first = N, last = 0
      for (let q = j * SUB; q < (j + 1) * SUB; q++) { let wind = 0
        for (let c = q * MOST, end = c + count[q] - 1; c < end; c++) { wind += ways[c]; if (!wind) continue; const a = Math.max(0, cuts[c]), b = Math.min(N, cuts[c + 1]); if (b <= a) continue; const start = Math.floor(a); if (start < first) first = start; if (b > last) last = Math.ceil(b)
          for (let i = start; i < b; i++) row[i] += i >= a && i + 1 <= b ? 1 / SUB : (Math.min(i + 1, b) - Math.max(i, a)) / SUB } }
      if (each) { if (last > first) each(j, first, last, row) } else for (let i = first; i < last; i++) if (row[i] > .002) { const c = paint(X0 + (i + .5) * px, Y0 + (j + .5) * px), k = Math.min(1, row[i]) * c[3], o = (j * N + i) * 4; rgba[o] += (c[0] - rgba[o]) * k; rgba[o + 1] += (c[1] - rgba[o + 1]) * k; rgba[o + 2] += (c[2] - rgba[o + 2]) * k; rgba[o + 3] += (c[4] - rgba[o + 3]) * k; work += dear }
      if (last > first) row.fill(0, first, last); if ((work += 40) > 550) { work = 0; yield "a tone" } }
  }
  /** A shape as a soft relief: itself, blurred at some sizes [texels, height], only in the part of the sheet where it lies. -> slope(x, y): how it rises to the right and upwards, for one texel */
  function* relief(poly, sizes) {
    const pad = 3 * Math.max(...sizes.map(s => s[0])) + 2, X = poly.map(p => (p[0] - X0) / px), Y = poly.map(p => (p[1] - Y0) / px), low = (v, most) => Math.max(0, Math.min(most, Math.floor(Math.min(...v)) - pad)), high = (v, most) => Math.max(0, Math.min(most, Math.ceil(Math.max(...v)) + pad))
    const i0 = low(X, N), j0 = low(Y, M), w = high(X, N) - i0, h = high(Y, M) - j0, mask = new Float32Array(w * h), out = new Float32Array(w * h), a = new Float32Array(w * h), b = new Float32Array(w * h), sum = new Float64Array(w); yield "relief"
    yield* fill(poly, null, 1, (j, first, last, row) => { const o = (j - j0) * w - i0; for (let i = first; i < last; i++) mask[o + i] = Math.min(1, row[i]) })
    for (const [R, tall] of sizes) { const n = 2 * R + 1; let from = mask
      for (let pass = 0; pass < 3; pass++) {
        for (let j = 0; j < h; j++) { const o = j * w; let s = from[o] * R; for (let i = 0; i <= R; i++) s += from[o + Math.min(w - 1, i)]; for (let i = 0; i < w; i++) { b[o + i] = s / n; s += from[o + (i + R + 1 < w ? i + R + 1 : w - 1)] - from[o + (i > R ? i - R : 0)] } if (j % 8 === 7) yield "relief" }
        sum.fill(0); for (let j = -R; j <= R; j++) { const o = Math.max(0, Math.min(h - 1, j)) * w; for (let i = 0; i < w; i++) sum[i] += b[o + i]; if(j%6===0)yield "relief" }
        for (let j = 0; j < h; j++) { const o = j * w, next = Math.min(h - 1, j + R + 1) * w, gone = Math.max(0, j - R) * w; for (let i = 0; i < w; i++) { a[o + i] = sum[i] / n; sum[i] += b[next + i] - b[gone + i] } if (j % 8 === 7) yield "relief" }
        from = a }
      for(let i=0;i<w*h;i++){out[i]+=a[i]*tall;if(i%4096===4095)yield "relief"}yield "relief" }
    return {right(x, y) { const o = place(x, y); return o < 0 ? 0 : (out[o + 1] - out[o - 1]) / 2 }, up(x, y) { const o = place(x, y); return o < 0 ? 0 : (out[o + w] - out[o - w]) / 2 }}
    function place(x, y) { const i = Math.floor((x - X0) / px) - i0, j = Math.floor((y - Y0) / px) - j0; return i < 1 || j < 1 || i > w - 2 || j > h - 2 ? -1 : j * w + i } }
  const rows = []; for (let who = 0; who < 2; who++) rows.push(yield* head(who, fill, relief))
  return {N, M, flat: rgba, blossoms: yield* plant(rows, rgba, N, M)}
}

/** The blossoms of the picture: [x, y, across, r, g, b] each. They stand in rows along the form; small where the light falls, large in the shade, and never in each other's way. */
function* plant(rows, rgba, N, M) {
  const out = [], CELL = .026, ACROSS = 128, heads = new Int16Array(ACROSS * 96).fill(-1), next = [], dice = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })(7); let work = 0
  const look = (x, y) => { const i = Math.floor(x / PX + N / 2), j = Math.floor((y - LOW) / PX); return i < 0 || j < 0 || i >= N || j >= M ? -1 : (j * N + i) * 4 }, usual = o => .0265 - .0170 * smooth(.10, .66, .3 * rgba[o] + .55 * rgba[o + 1] + .15 * rgba[o + 2])
  const put = (x, y, o, pale, big) => { const size = usual(o) * (.72 + .30 * dice() + .34 * dice() ** 4) * big; x += (dice() - .5) * .5 * size; y += (dice() - .5) * .5 * size; const cell = Math.floor(x / CELL) + 64 + (Math.floor(y / CELL) + 48) * ACROSS
    for (let v = -ACROSS; v <= ACROSS; v += ACROSS) for (let u = -1; u <= 1; u++) for (let n = heads[cell + u + v]; n >= 0; n = next[n]) { const b = out[n], dx = b[0] - x, dy = b[1] - y, near = .43 * (b[2] + size); if (dx * dx + dy * dy < near * near) return }
    const k = pale * (.84 + .36 * dice()); next.push(heads[cell]); heads[cell] = out.length; out.push([x, y, size, rgba[o] * k, rgba[o + 1] * k, rgba[o + 2] * k]) }
  for (const {front, streams} of rows) {
    const some = front.filter((_, i) => i % 3 === 0), side = front.side; let apart = 0; for (let i = 1; i < some.length; i++) apart = Math.max(apart, Math.sqrt((some[i][0] - some[i - 1][0]) ** 2 + (some[i][1] - some[i - 1][1]) ** 2))
    const nearer = (x, y, d) => { for (let i = 0; i < some.length;) { const dx = some[i][0] - x, dy = some[i][1] - y, far = Math.sqrt(dx * dx + dy * dy); if (far < d) return true; i += Math.max(1, Math.floor((far - d) / apart)) } return false } // is the outline nearer than this? What is far off is stepped over
    for (let d = .0035; d < .46; d += .0050 + .012 * d) for (let n = 0; n < front.length - 1; n++) { const a = front[n], b = front[n + 1], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.sqrt(dx * dx + dy * dy) || 1, parts = Math.max(1, Math.round(m / .005))
      for (let q = 0; q < parts; q++) { const x = a[0] + dx * q / parts + side * dy / m * d, y = a[1] + dy * q / parts - side * dx / m * d, o = look(x, y); if (++work % 120 === 0) yield "blossoms"; if (o < 0 || rgba[o + 3] < .9 - .55 * dice() ** 2 || d > .02 && nearer(x, y, .9 * d)) continue; put(x, y, o, 1, mix(.0075 / Math.max(.009, usual(o)), 1, smooth(.004, .055, d))) } }
    for (const stream of streams) for (let n = 0; n < stream.length - 1; n++) { const a = stream[n], b = stream[n + 1], parts = Math.max(1, Math.round(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / .007)); for (let q = 0; q < parts; q++) { const x = mix(a[0], b[0], q / parts), y = mix(a[1], b[1], q / parts), o = look(x, y); if (++work % 150 === 0) yield "blossoms"; if (o < 0 || rgba[o + 3] > .93 || rgba[o + 3] < .12 + .6 * dice()) continue; put(x, y, o, 1.12, 1) } }
    // where the outline frays: single ones that stand outside already
    for (let n = 0; n < front.length - 1; n++) { const a = front[n], b = front[n + 1], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.sqrt(dx * dx + dy * dy) || 1, d = -.006 - .030 * dice() ** 2, o = look(a[0] + side * dy / m * .02, a[1] - side * dx / m * .02); if (dice() > .55 || o < 0 || rgba[o + 3] < .6) continue; put(a[0] + side * dy / m * d, a[1] - side * dx / m * d, o, .62, .8) }
  }
  return out
}

function* head(who, fill, relief) {
  const H = HEADS[who], S = H.size, ca = Math.cos(H.tilt), sa = Math.sin(H.tilt), dir = who ? -1 : 1, edge = line(H.profile, 6), throat = line(H.throat, 5), jaw = line(H.jaw, 8)
  const turn = ([x, y, w]) => [x * ca + y * sa, -x * sa + y * ca, w]; let touch = [-9, 0]; for (const p of edge) { const q = turn(p); if (q[0] > touch[0] && p[1] > .6) touch = q }
  const put = p => { const q = turn(p); return [dir * (q[0] - touch[0]) * S, (q[1] - touch[1]) * S + H.drop, (p[2] ?? 0) * S] }, back = (x, y) => { const a = dir * x / S + touch[0], b = (y - H.drop) / S + touch[1]; place[0] = a * ca - b * sa; place[1] = a * sa + b * ca; return place }, place = [0, 0], ink = [0, 0, 0, 0, 1] // between the picture and the head's own place
  const lamp = back(dir * .012, -.045).slice(), T6 = TONES[who], into = (v, k) => { const n = sat(v) * 5, i = Math.min(4, Math.floor(n)), f = n - i, a = T6[i], b = T6[i + 1]; ink[0] = mix(a[0], b[0], f); ink[1] = mix(a[1], b[1], f); ink[2] = mix(a[2], b[2], f); ink[3] = k; ink[4] = 1; return ink }, flat = (c, k) => { const all = [...c, k, 1]; return () => all }
  const jawAt = a => { if (a > jaw[0][0]) return jaw[0][1]; for (let i = 1; i < jaw.length; i++) if (a >= jaw[i][0]) return mix(jaw[i][1], jaw[i - 1][1], (a - jaw[i][0]) / (jaw[i - 1][0] - jaw[i][0])); return jaw[jaw.length - 1][1] + (jaw[jaw.length - 1][0] - a) * 2.5 }
  // the head and the neck as soft bodies, lit by the one lantern between the foreheads. Swellings: [x, y, wide, high, how much]
  const FORM = [[-.120, .560, .050, .032, .016], [-.080, .640, .10, .030, .010], [-.100, .500, .09, .028, -.010], [-.215, .405, .13, .10, .024], [-.26, .70, .08, .12, -.012]]
  const unit = 1 / PX * S, skull = edge.concat(jaw.slice(1), [[-.50, .55], [-.55, .9], [-.40, 1.15], [-.24, 1.14]]), column = throat.concat([[-.2, -1.1], [-.8, -1.1], [-1.1, -.4], [-.75, .2], [-.5, .35], [-.2, .2], [-.05, .05]]), R = k => Math.max(1, Math.round(k * unit))
  const Zh = yield* relief(skull.map(put), [[R(.010), .012], [R(.030), .040], [R(.085), .085]]), Zn = yield* relief(column.map(put), [[R(.03), .035], [R(.09), .10]])
  const shade = (a, b) => {
    const dx = lamp[0] - a, dy = lamp[1] - b, flat2 = dx * dx + dy * dy, r = Math.sqrt(flat2), low = 1 - smooth(-.016, .006, b - jawAt(a)), x = dir * (a * ca + b * sa - touch[0]) * S, y = (-a * sa + b * ca - touch[1]) * S + H.drop
    const lit = (Z, bumps) => { const gx = -dir * Z.right(x, y) * unit, gy = -Z.up(x, y) * unit; let nx = gx * ca - gy * sa, ny = gx * sa + gy * ca // turned back to the head
      if (bumps) for (const [u, v, w, h, k] of FORM) { const e = (a - u) / w, f = (b - v) / h, q = e * e + f * f; if (q > 11) continue; const g = k * Math.exp(-q); nx += 2 * e / w * g; ny += 2 * f / h * g }
      const n = Math.sqrt(nx * nx + ny * ny + 1); return Math.max(0, .24 + .80 * (nx * dx + ny * dy + .16) / n / Math.sqrt(flat2 + .0256)) + .34 * smooth(.45, .9, nx / n) * smooth(.3, .6, r) }
    let v = low < 1 ? lit(Zh, true) * 1.16 / (1 + (r / .92) ** 2.8) + .03 : 0; v = Math.sqrt(v * v + .0225)
    if (low > 0) v = mix(v, .80 * lit(Zn, false) * smooth(-.07, .15, jawAt(a) - b) / (1 + (r / .95) ** 2.4) + .07, low)
    return v * (1 - .5 * smooth(.34, .56, -a)) }
  const skin = (x, y) => { const [a, b] = back(x, y); return into(steps(Math.pow(shade(a, b), .82)), smooth(-.72, -.10, b) * smooth(-1.05, -.50, a)) }
  const body = edge.concat(throat, [[-.2, -1.0], [-.8, -1.0], [-1.1, -.4], [-.75, .2], [-.56, .6], [-.45, .95], [-.20, 1.07]]); yield* fill(body.map(put), skin, 5)
  // what is drawn in it: little, and close to the skin round it
  const on = (d, k) => (x, y) => { const [a, b] = back(x, y); return into(steps(Math.pow(Math.max(0, shade(a, b) + d), .82)), k) }, lips = (d, k) => (x, y) => { const [a, b] = back(x, y), v = shade(a, b), c = into(Math.pow(v, .82) + d, k), w = who ? [.62, .50, .74] : [.80, .38, .32]; for (let i = 0; i < 3; i++) c[i] = mix(c[i], w[i] * (.45 + .75 * v), who ? .24 : .40); return c }
  const dark = tone(who, .12)
  yield* fill(stroke([[-.055, .692, .002], [-.10, .712, .0065], [-.165, .712, .007], [-.245, .676, .001]]).map(put), on(-.20, .75), 4)
  yield* fill(stroke([[-.050, .540, .001], [-.09, .508, .014], [-.15, .496, .018], [-.22, .512, .002]]).map(put), on(-.10, .5), 4)
  yield* fill(stroke([[-.044, .560, .002], [-.072, .538, .0075], [-.114, .522, .0115], [-.162, .521, .0120], [-.206, .533, .0080], [-.240, .545, .002]]).map(put), flat(dark, .95))
  yield* fill(stroke([[.060, .368, .002], [.042, .376, .006], [.026, .368, .001]]).map(put), on(-.35, .8), 4)
  const lx = who ? -.014 : 0, ly = who ? .006 : 0, lip = L => line(L.map(([x, y]) => [x + lx, y + ly]), 7, true).map(put)
  yield* fill(lip([[.029, .300], [.045, .277], [.047, .257], [.028, .242], [-.008, .240], [-.046, .241], [-.010, .264]]), lips(-.05, .85), 4); yield* fill(lip([[.028, .240], [.037, .220], [.032, .198], [.008, .189], [-.018, .208], [-.042, .239], [-.006, .239]]), lips(-.10, .85), 4)
  yield* fill(stroke([[.030, .241, .002], [0, .2405, .0042], [-.050, .243, .0015]].map(([x, y, w]) => [x + lx, y + ly, w])).map(put), flat(tone(who, .14), .8))
  // the hair: it begins along the hairline, falls over temple, ear and the back of the cheek, and its streams part and get lost in the grass
  const inner = line([[-.255, .80], [-.305, .67], [-.345, .53], [-.380, .39], [-.43, .24], [-.52, .08], [-.65, -.06], [-.82, -.17], [-1.08, -.20], [-1.38, -.15], [-1.72, -.18], [-2.1, -.30]], 7), outer = line([[-.165, 1.060], [-.20, 1.17], [-.33, 1.27], [-.53, 1.315], [-.78, 1.27], [-1.0, 1.17], [-1.22, 1.09], [-1.48, 1.10], [-1.76, 1.18], [-2.05, 1.16], [-2.35, 1.0]], 7), line0 = line([[-.255, .80], [-.268, .875], [-.240, .965], [-.165, 1.060]], 8)
  const at = (t, s) => { const n = (inner.length - 1) * t, i = Math.min(inner.length - 2, Math.floor(n)), f = n - i, q = (outer.length - 1) * t, j = Math.min(outer.length - 2, Math.floor(q)), g = q - j, h = line0[Math.round(sat(s) * (line0.length - 1))], k = smooth(0, .16, t), far = smooth(.10, .6, t); return [0, 1].map(j_ => { const p = mix(mix(inner[i][j_], inner[i + 1][j_], f), mix(outer[j][j_], outer[j + 1][j_], g), s); return mix(h[j_] + (p - mix(inner[0][j_], outer[0][j_], s)), p, k) + far * (j_ ? .050 * Math.sin(t * 19 - s * 5 + who * 1.3) + .022 * Math.sin(t * 31 + s * 23) : .02 * Math.sin(t * 17 + s * 11)) }) }
  const HAIR = [[0x2c1420, 0x4b2530, 0x754246, 0xad735f, 0xe3b08c], [0x141a36, 0x263152, 0x44557f, 0x788cb6, 0xb4c3e4]][who].map(hex), hair = (base, k, gone) => (x, y) => { const [a, b] = back(x, y), r = Math.sqrt((lamp[0] - a) ** 2 + (lamp[1] - b) ** 2), n = Math.max(0, Math.min(3.999, base + 1.5 * (1 - smooth(.15, .75, r)) - .7 * smooth(.5, 1.4, r))), i = Math.floor(n), c = HAIR[i], d = HAIR[i + 1], f = n - i; ink[0] = mix(c[0], d[0], f); ink[1] = mix(c[1], d[1], f); ink[2] = mix(c[2], d[2], f); ink[3] = k * (1 - smooth(gone[0], gone[1], -a)); ink[4] = .8; return ink }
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
