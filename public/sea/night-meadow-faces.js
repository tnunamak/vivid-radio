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

// One head, looking to the right: chin at y 0, hairline at y 1.
const HEAD = [
  {profile: [[-.20, 1.06], [-.105, .985], [-.04, .89], [-.008, .79], [0, .705], [-.022, .635], [-.012, .585], [.03, .52], [.082, .452], [.122, .412], [.126, .382], [.098, .362], [.052, .352], [.028, .338], [.030, .312], [.054, .284], [.060, .262], [.036, .244], [.048, .224], [.046, .192], [.014, .166], [.008, .142], [.026, .104], [.022, .052], [-.022, .014], [-.095, .004]]},
]
HEAD.push({profile: HEAD[0].profile})

export function* drawing() {
  const [N, M] = SIDE, rgba = new Float32Array(N * M * 4), px = PX, X0 = -SPAN[0] / 2, Y0 = MID - SPAN[1] / 2
  yield "grass"; for (let i = 0; i < N * M; i++) { rgba[i * 4] = .012; rgba[i * 4 + 1] = .05; rgba[i * 4 + 2] = .075; if (i % 50000 === 49999) yield "grass" }
  const row = new Float32Array(N), SUB = 4
  /** Fills an outline; paint(x, y) gives [r, g, b, how much]. */
  function* fill(poly, paint, dear = 1) { // dear: what one texel of this paint costs
    let lo = 1e9, hi = -1e9; for (const p of poly) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) } const from = Math.max(0, Math.floor((lo - Y0) / px)), to = Math.min(M - 1, Math.floor((hi - Y0) / px)), cuts = []; let work = 0
    for (let j = from; j <= to; j++) { row.fill(0); let any = false
      for (let s = 0; s < SUB; s++) { const y = Y0 + (j + (s + .5) / SUB) * px; cuts.length = 0
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const a = poly[k], b = poly[i]; if (a[1] <= y !== b[1] <= y) cuts.push([a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), a[1] < b[1] ? 1 : -1]) }
        cuts.sort((a, b) => a[0] - b[0]); let wind = 0
        for (let c = 0; c + 1 < cuts.length; c++) { wind += cuts[c][1]; if (!wind) continue; const a = Math.max(0, (cuts[c][0] - X0) / px), b = Math.min(N, (cuts[c + 1][0] - X0) / px); if (b <= a) continue; any = true; for (let i = Math.floor(a); i < b; i++) row[i] += (Math.min(i + 1, b) - Math.max(i, a)) / SUB } }
      if (any) for (let i = 0; i < N; i++) if (row[i] > .002) { const c = paint(X0 + (i + .5) * px, Y0 + (j + .5) * px), k = Math.min(1, row[i]) * c[3], o = (j * N + i) * 4; for (let m = 0; m < 3; m++) rgba[o + m] = mix(rgba[o + m], c[m], k); rgba[o + 3] = mix(rgba[o + 3], c[4] ?? 1, k); work += dear }
      if ((work += 60 + poly.length) > 2600) { work = 0; yield "a tone" } }
  }
  for (let who = 0; who < 2; who++) yield* head(who, fill)
  return rgba
}

function* head(who, fill) {
  const S = [.60, .575][who], tilt = [.44, .40][who], ca = Math.cos(tilt), sa = Math.sin(tilt), dir = who ? -1 : 1, H = HEAD[who]
  const turn = ([x, y, w]) => [x * ca + y * sa, -x * sa + y * ca, w], edge = line(H.profile, 8); let touch = [-9, 0]; for (const p of edge) { const q = turn(p); if (q[0] > touch[0] && p[1] > .6) touch = q }
  const drop = [0, -.035][who], put = p => { const q = turn(p); return [dir * (q[0] - touch[0]) * S, (q[1] - touch[1]) * S + drop, (p[2] ?? 0) * S] }
  const back = (x, y) => { const a = dir * x / S + touch[0], b = (y - drop) / S + touch[1]; return [a * ca - b * sa, a * sa + b * ca] } // from the picture to the head's own place
  const C = [{light: hex(0xfff0d8), skin: hex(0xf6c9a0), rose: hex(0xe8825f), shade: hex(0x9c3a42), lip: hex(0xd8231f), dark: hex(0x3c0a1c), hair: [0x3d0c26, 0x5a1430, 0x7c2240, 0x2a071c, 0xd98468].map(hex)},
    {light: hex(0xf7f8ff), skin: hex(0xc3cdf4), rose: hex(0x9a86dc), shade: hex(0x4b47a8), lip: hex(0x7a3fc0), dark: hex(0x0b0f3c), hair: [0x0e174c, 0x18296e, 0x294594, 0x090d36, 0x93aee8].map(hex)}][who]
  // the neck first, then the face over it
  const skin = (x, y) => { const [a, b] = back(x, y), c = C.skin.slice()
    const to = (t, k) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], t[i], k) }, spot = (u, v, r, s = r) => Math.exp(-((a - u) ** 2 / r / r + (b - v) ** 2 / s / s))
    let front = 9; for (let i = 0; i < edge.length; i += 2) front = Math.min(front, (edge[i][0] - a) ** 2 + (edge[i][1] - b) ** 2); front = Math.sqrt(front)
    to(C.light, .95 * (1 - smooth(.03, .15, front))); to(C.light, .6 * spot(-.17, .42, .07, .05))
    to(C.rose, .85 * spot(-.20, .33, .13, .10)); to(C.rose, .6 * smooth(-.27, -.42, a)); to(C.rose, .5 * spot(-.10, .655, .09, .035)); to(C.shade, .55 * smooth(.10, .0, b) * smooth(-.05, -.25, a))
    return [...c, 1] }
  const neck = [[-.05, .03], [-.17, .02], [-.25, -.03], [-.275, -.13], [-.29, -.27], [-.25, -.42], [-.12, -.56], [-.2, -.9], [-1.1, -.9], [-.95, -.3], [-.62, .2], [-.3, .3]]
  yield* fill(line(neck, 8, true).map(put), (x, y) => { const [a, b] = back(x, y), k = smooth(.02, -.16, b), c = [0, 1, 2].map(i => mix(mix(C.dark[i], C.shade[i], .62), C.rose[i], .62 * k * smooth(-.62, -.3, a))); return [...c, smooth(-.60, -.12, b) * smooth(-1.15, -.6, a) * .95, 1] }, 4)
  const face = edge.concat(line([[-.095, .004], [-.2, .035], [-.32, .10], [-.415, .21], [-.46, .36], [-.48, .6], [-.42, .9], [-.20, 1.06]], 8)); yield* fill(face.map(put), skin, 9)
  // what is drawn in it: brow, the closed lid with its lashes, nostril, lips
  const ink = (c, k = 1) => () => [...c, k]
  yield* fill(stroke([[-.045, .690, .003], [-.095, .716, .0095], [-.165, .720, .009], [-.25, .688, .002]]).map(put), ink(C.hair[1], .85))
  yield* fill(line([[-.058, .600], [-.11, .612], [-.18, .604], [-.226, .562], [-.17, .530], [-.115, .526], [-.07, .552]], 7, true).map(put), (x, y) => { const [, v] = back(x, y); return [...C.shade, .42 * smooth(.535, .61, v)] })
  yield* fill(stroke([[-.052, .574, .002], [-.078, .545, .008], [-.118, .526, .0115], [-.17, .529, .011], [-.215, .550, .006], [-.25, .580, .001]]).map(put), ink(C.dark))
  for (const [x, y, u, v] of [[-.075, .548, -.046, .520], [-.100, .534, -.072, .497], [-.130, .526, -.106, .484], [-.162, .527, -.146, .482], [-.192, .538, -.188, .494]]) yield* fill(stroke([[x, y, .006], [(x + u) / 2 - .005, (y + v) / 2 - .005, .004], [u, v, .001]]).map(put), ink(C.dark))
  yield* fill(stroke([[.074, .369, .003], [.052, .379, .0075], [.034, .371, .002]]).map(put), ink(C.shade)); yield* fill(stroke([[.020, .354, .002], [.007, .378, .005], [.016, .406, .001]]).map(put), ink(C.rose, .8))
  yield* fill(line([[.032, .302], [.054, .283], [.060, .262], [.036, .245], [-.005, .243], [-.046, .243], [-.008, .268]], 7, true).map(put), ink(C.lip)); yield* fill(line([[.036, .244], [.049, .224], [.045, .198], [.018, .190], [-.018, .211], [-.044, .241], [-.005, .242]], 7, true).map(put), ink(C.lip.map((v, i) => mix(v, C.rose[i], .45))))
  yield* fill(stroke([[.038, .245, .003], [0, .243, .005], [-.050, .246, .002]]).map(put), ink(C.dark, .8))
  // the hair: one mass that begins along the whole hairline, and streams in it that wave, part and get lost in the grass
  const inner = line([[-.335, .60], [-.365, .49], [-.44, .37], [-.53, .23], [-.60, .05], [-.70, -.12], [-.88, -.24], [-1.12, -.26], [-1.4, -.20], [-1.75, -.22], [-2.1, -.34]], 7), outer = line([[-.165, 1.055], [-.20, 1.17], [-.33, 1.27], [-.55, 1.315], [-.80, 1.27], [-1.02, 1.16], [-1.24, 1.08], [-1.5, 1.10], [-1.78, 1.18], [-2.05, 1.16], [-2.35, 1.0]], 7), line0 = line([[-.335, .60], [-.305, .76], [-.25, .92], [-.165, 1.055]], 8)
  const at = (t, s) => { const n = (inner.length - 1) * t, i = Math.min(inner.length - 2, Math.floor(n)), f = n - i, h = line0[Math.round(s * (line0.length - 1))], k = smooth(0, .16, t), far = smooth(.08, .6, t); return [0, 1].map(j => { const p = mix(mix(inner[i][j], inner[i + 1][j], f), mix(outer[i][j], outer[i + 1][j], f), s); return mix(h[j] + (p - mix(inner[0][j], outer[0][j], s)), p, k) + far * (j ? .050 * Math.sin(t * 19 - s * 5 + who * 1.3) + .022 * Math.sin(t * 31 + s * 23) : .02 * Math.sin(t * 17 + s * 11)) }) }
  const T = 48, mass = []; for (let i = 0; i <= T; i++) mass.push(at(i / T, 0)); for (let i = T; i >= 0; i--) mass.push(at(i / T, 1)); for (let i = 7; i > 0; i--) mass.push(at(0, i / 8))
  yield* fill(mass.map(put), (x, y) => { const [a] = back(x, y); return [...C.hair[0], 1 - smooth(1.0, 1.75, -a), .7] })
  for (let i = 0; i < 34; i++) { const s = ((i * 13 % 34) + .5) / 34, tone = [1, 3, 2, 0, 1, 4, 3, 2, 1, 3, 4][i * 7 % 11], from = .24 * (i * 5 % 7) / 7 * (i % 3 ? 1 : 0), to = .62 + .38 * (i * 11 % 13) / 13, w = (.007 + .017 * (i * 3 % 5) / 5) * (tone === 4 ? .55 : 1), pts = [], drift = .10 * ((i * 9 % 7) / 6 - .5)
    for (let k = 0; k <= 16; k++) { const t = mix(from, to, k / 16); pts.push([...at(t, sat(s + drift * k / 16)), w * Math.pow(Math.sin(Math.PI * mix(.03, 1, Math.pow(k / 16, .8))), .8) * (1 + .9 * t)]) }
    if (i % 2) yield "a tone"; yield* fill(stroke(pts, 4).map(put), (x, y) => { const [a] = back(x, y); return [...C.hair[tone], .95 * (1 - smooth(1.15, 1.95, -a)), .8] }) }
}
