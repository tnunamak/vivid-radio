// One colossal form, always the same 320 pieces. A piece is a blade: a solid strip that can bend, taper, cup, or roll shut into a tube.
// A petal, a feather, the rib of a vault, a whale's plate and the tread of a stair are all blades, so whatever becomes whatever, each
// piece can be followed by eye, and half way there is still something solid.
//
// The pieces live in 20 families of 16: two fans of 7 (the middle one the strongest), one core, one fin. A sector of the flower is a
// family, and so is a bird, a bay of the nave and a stretch of the whale. Families travel whole; their pieces rearrange on the way.
export const FAMILIES = 20, EACH = 16, COUNT = FAMILIES * EACH, BAYS = 10, STATIONS = 70, SIZE = 27
const {sin, cos, abs, max, min, sqrt, hypot, exp, log, atan2, acos, PI, pow} = Math, TAU = PI * 2
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10) }
export const STATES = ["flower", "flock", "nave", "whale", "shell", "stair", "moon"] // "whale" only lends its tube to the shell: as a form of its own it was a plain sea animal, dark in gold light, and it is in no chain

// ---- small vector and turn helpers on plain arrays
const V = (x = 0, y = 0, z = 0) => [x, y, z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const sum = (...t) => { const o = [0, 0, 0]; for (let i = 0; i < t.length; i += 2) { const v = t[i], k = t[i + 1]; o[0] += v[0] * k; o[1] += v[1] * k; o[2] += v[2] * k } return o }
function basisTurn(x, y, z, q) { // the turn whose axes are x, y, z
  const t = x[0] + y[1] + z[2]; let s
  if (t > 0) { s = .5 / sqrt(t + 1); q[3] = .25 / s; q[0] = (y[2] - z[1]) * s; q[1] = (z[0] - x[2]) * s; q[2] = (x[1] - y[0]) * s }
  else if (x[0] > y[1] && x[0] > z[2]) { s = 2 * sqrt(1 + x[0] - y[1] - z[2]); q[3] = (y[2] - z[1]) / s; q[0] = .25 * s; q[1] = (y[0] + x[1]) / s; q[2] = (z[0] + x[2]) / s }
  else if (y[1] > z[2]) { s = 2 * sqrt(1 + y[1] - x[0] - z[2]); q[3] = (z[0] - x[2]) / s; q[0] = (y[0] + x[1]) / s; q[1] = .25 * s; q[2] = (z[1] + y[2]) / s }
  else { s = 2 * sqrt(1 + z[2] - x[0] - y[1]); q[3] = (x[1] - y[0]) / s; q[0] = (z[0] + x[2]) / s; q[1] = (z[1] + y[2]) / s; q[2] = .25 * s }
  return q }
function spin(q, x, y, z, o, e = 0, k = 1) { const tx = 2 * k * (q[1] * z - q[2] * y), ty = 2 * k * (q[2] * x - q[0] * z), tz = 2 * k * (q[0] * y - q[1] * x), w = q[3] // k = -1 turns back
  o[e] = x + w * tx + (q[1] * tz - q[2] * ty) * k; o[e + 1] = y + w * ty + (q[2] * tx - q[0] * tz) * k; o[e + 2] = z + w * tz + (q[0] * ty - q[1] * tx) * k; return o }
function slerp(a, b, k, o, s) { let d = max(-.9995, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) * s) // s: which of the two ways round
  let x = 1 - k, y = k; if (d < .9995) { const t = acos(d), n = sin(t); x = sin(x * t) / n; y = sin(y * t) / n } y *= s
  let l = 0; for (let i = 0; i < 4; i++) { o[i] = a[i] * x + b[i] * y; l += o[i] * o[i] } l = 1 / sqrt(l); for (let i = 0; i < 4; i++) o[i] *= l; return o }

// A piece while it is being shaped: four points of its spine, the way it faces at root and tip, and eight numbers of outline.
//  18 half width, 19 roll (0 flat, TAU a closed tube), 20 thickness, 21 ruffle, 22 width at root, 23 width at tip, 24 point, 25 how blunt the ends are, 26 light that reaches it
export const LONG = 27
function put(o, P, N0, N1, W, roll, thick, ruffle, r0, r1, point, blunt, ao) { for (let i = 0; i < 4; i++) { o[i * 3] = P[i][0]; o[i * 3 + 1] = P[i][1]; o[i * 3 + 2] = P[i][2] }
  o[12] = N0[0]; o[13] = N0[1]; o[14] = N0[2]; o[15] = N1[0]; o[16] = N1[1]; o[17] = N1[2]; o[18] = W; o[19] = roll; o[20] = thick; o[21] = ruffle; o[22] = r0; o[23] = r1; o[24] = point; o[25] = blunt; o[26] = ao }
const sway = (a, b, c, d) => [a, sum(a, .4, b, .6), sum(c, .6, d, .4), d] // spine through hints

// What the song does to the form. A stroke is one answer to one hit: up at once, back slowly, gone after LAST seconds. It runs outward from the middle.
export const LAST = .85, REACH = .012, WAVES = 4 // seconds a stroke takes at one place, seconds it is later for each metre, strokes under way at once
export const stroke = (age, up = .09) => age <= 0 || age >= LAST ? 0 : ss(0, up, age) * (1 - ss(up, LAST, age))
// waves: [age, metres] pairs, wings: the same for wings, whose clock stands while the form changes, like its own. draw: how far the held breath pulls it in, 0..1, drums: 1 when drums play, so that wings wait for them
export const still = () => ({waves: new Float64Array(WAVES * 2), wings: new Float64Array(WAVES * 2), draw: 0, swell: 0, drums: 0})

export function createShapes(random) {
  // proportions of this song's form
  const K = {petal: mix(.20, .30, random()), curl: mix(-.35, .5, random()), pointy: random(), ruffle: random(), wheel: mix(13, 17, random()), waves: 1 + (random() * 3 | 0), gyre: mix(1.85, 2.4, random()), sharp: mix(.35, .95, random()), tall: mix(14, 18, random()), broad: mix(6, 7.6, random()),
    fat: mix(4.6, 6, random()), long: mix(38, 45, random()), turns: mix(1.7, 2.5, random()), open: mix(2.6, 3.4, random()), climb: mix(1.4, 2.3, random()), reach: mix(8.5, 11.5, random()), hand: random() < .5 ? -1 : 1, ball: mix(12, 15, random()), scale: mix(.95, 1.15, random())}
  let song = still(); const calm = song, struck = late => { let w = 0; for (let n = 0; n < WAVES; n++) w += stroke(song.wings[n * 2] - late, .2) * min(1, song.wings[n * 2 + 1] / 1.5); return min(1, w) }
  const luck = Array.from({length: COUNT}, () => random()), kin = Array.from({length: FAMILIES}, () => random())

  // which petal each piece is: the strong ones outermost, sectors kept together
  const petalOf = new Int16Array(COUNT), GOLD = 2.39996323
  { const deal = (from, roles) => { const n = roles.length * FAMILIES, list = Array.from({length: n}, (_, i) => ({n: from + i, a: ((from + i) * GOLD) % TAU})).sort((a, b) => a.a - b.a)
      for (let f = 0; f < FAMILIES; f++) { const mine = list.slice(f * roles.length, (f + 1) * roles.length), half = roles.length / 2; if (roles.length > 2) { const L = mine.slice(0, half).sort((a, b) => a.n - b.n), R = mine.slice(half).sort((a, b) => a.n - b.n); mine.splice(0, roles.length, ...L, ...R) } mine.forEach((p, i) => { petalOf[f * EACH + roles[i]] = p.n }) } }
    deal(0, [14]); deal(20, [15]); deal(40, [0, 1, 2, 4, 5, 6, 7, 8, 9, 11, 12, 13]); deal(280, [3, 10]) }

  // ---- the tube: whale and shell are one tube along a spine that can be straight or wound up
  const rail = () => ({step: new Float64Array(STATIONS), bend: new Float64Array(STATIONS), up: new Float64Array(STATIONS), down: new Float64Array(STATIONS), wide: new Float64Array(STATIONS), start: 0, yaw: 0, roll: 0})
  const whaleRail = rail(), shellRail = rail(), now = rail(), spine = {A: [], T: [], U: [], S: []}
  { const b = log(K.open) / TAU, per = K.turns * TAU / STATIONS, r0 = 14; for (let s = 0; s < STATIONS; s++) { const r = r0 * exp(-b * s * per); shellRail.step[s] = r * per * sqrt(1 + b * b); shellRail.bend[s] = -per; const R = r * (1 - 1 / K.open) / (1 + 1 / K.open) * 1.03; shellRail.up[s] = shellRail.down[s] = R; shellRail.wide[s] = R * .82 } shellRail.start = -.9; shellRail.yaw = -.5 }
  const whaleAt = t => { const n = whaleRail; for (let s = 0; s < STATIONS; s++) { const x = (s + .5) / STATIONS, head = pow(1 - pow(1 - clamp(x / .3), 2.4), .5), tail = x < .34 ? 1 : 1 - .93 * pow((x - .34) / .66, 1.25), breath = 1 + .035 * sin(t * .55 - x * 3.5)
      n.step[s] = K.long / STATIONS; n.up[s] = K.fat * head * tail * mix(.74, .95, ss(.05, .35, x)) * breath + .12; n.down[s] = K.fat * head * tail * mix(1.12, .9, ss(.2, .6, x)) * breath + .12; n.wide[s] = K.fat * .92 * head * mix(tail, tail * .8, ss(.6, 1, x)) * breath + .14
      n.bend[s] = (.55 * (x - .42) * ss(0, .3, x) + .75 * ss(.35, 1, x) * cos(t * .62 - x * 3.2)) / STATIONS } n.start = -.10 + .05 * sin(t * .62 + .8); n.yaw = -.46; n.roll = .44 + .06 * sin(t * .4); return n }
  // k(s) 0 whale .. 1 shell, wound from the tail inward
  let tubeTime = 0
  function lay(t, wind) { tubeTime = t; const a = whaleAt(t), b = shellRail; let mean = 0
    for (let s = 0; s < STATIONS; s++) { const k = wind <= 0 ? 0 : wind >= 1 ? 1 : smoother(wind * 1.7 - .7 * (1 - s / (STATIONS - 1))); for (const n of ["step", "bend", "up", "down", "wide"]) now[n][s] = mix(a[n][s], b[n][s], k) } const e = smoother(wind); now.start = mix(a.start, b.start, e); now.yaw = mix(a.yaw, b.yaw, e); now.roll = mix(a.roll, b.roll, e); now.jaw = 1 - e
    const cy = cos(now.yaw), sy = sin(now.yaw); let x = 0, y = 0, h = now.start, mx = 0, my = 0, w = 0; const X = [], Y = [], H = []
    for (let s = 0; s < STATIONS; s++) { X.push(x); Y.push(y); H.push(h); const m = now.step[s] * (now.up[s] + 1); mx += x * m; my += y * m; w += m; h += now.bend[s]; x += cos(h) * now.step[s]; y += sin(h) * now.step[s] }
    mx /= w; my /= w; for (let s = 0; s < STATIONS; s++) { const px = X[s] - mx, c = cos(H[s]), d = sin(H[s]); spine.A[s] = V(px * cy, Y[s] - my, -px * sy); spine.T[s] = V(c * cy, d, -c * sy); const U = V(-d * cy, c, d * sy), S = V(sy, 0, cy), g = now.roll * mix(.25, 2, ss(.1, 1, s / STATIONS)), a = cos(g), b = sin(g); spine.U[s] = sum(U, a, S, b); spine.S[s] = sum(S, a, U, -b) } }
  const ringPoint = (s, up, side, grow = 1) => { const A = spine.A[s], l = up > 0 ? now.up[s] : now.down[s]; return sum(A, 1, spine.U[s], up * l * grow, spine.S[s], side * now.wide[s] * grow) }
  const ROUND = .5523
  function tube(u, j, o) { const bay = u >> 1, ud = u & 1 ? -1 : 1, fan = j < 7 ? j : j - 7, s = bay * 7 + fan, sx = (j < 7 ? -1 : 1) * ud, A = spine.A[s], T = spine.T[s], U = spine.U[s], S = spine.S[s], h = ud > 0 ? now.up[s] : now.down[s], w = now.wide[s], ds = now.step[s]
    const gape = now.jaw * ss(20, 3, s) * (ud < 0 ? 1 : .12) * (.95 + .25 * sin(tubeTime * .5)), P0 = sum(A, 1, S, sx * w, U, ud * gape * .75), P3 = sum(A, 1, U, ud * (h + gape * .5)), P1 = sum(P0, 1, U, ud * h * ROUND), P2 = sum(P3, 1, S, sx * w * ROUND), tilt = .10, N0 = unit(sum(S, sx, T, tilt)), N1 = unit(sum(U, ud, T, tilt))
    const far = clamp(1 - now.bend[s] * ud * h / ds, .12, 3.2)
    put(o, [P0, P1, P2, P3], N0, N1, ds * 1.02 * max(1, far), .12, .20 + .02 * h, 0, 1 / max(1, far), far / max(1, far), 0, 14, 1) }
  const bayOf = [[], [], []] // appendages by bay: 4 pieces each, as [bay, slot 0..3]
  function limb(u, j) { const bay = u >> 1; return bay * 4 + (u & 1) * 2 + (j === 15 ? 1 : 0) }

  const LC = cos(.40), LS = sin(.40), lean = (x, y, z) => V(x, y * LC - z * LS, y * LS + z * LC)
  const poses = {
    flower: {yaw: 0, make(u, j, t, o) { const n = petalOf[u * EACH + j], x = (n + .5) / COUNT, a = n * GOLD, r = 3.1 * sqrt(x), R = V(cos(a), sin(a), 0), Z = V(0, 0, 1), i = u * EACH + j
        const breathe = .05 * sin(t * .6 - x * 5), open = mix(1.38, .02 + K.curl * -.35, pow(x, .62)) + breathe + (luck[i] - .5) * .10, L = mix(4.6, 16.5, pow(x, 1.05)) * (1 + (luck[i] - .5) * .14)
        const at = e => sum(R, cos(e), Z, sin(e)), P0 = sum(R, r, Z, 2.6 * sqrt(max(0, 1 - x)) - 1.4), P1 = sum(P0, 1, at(open + .42), L * .33), P2 = sum(P1, 1, at(open - .02), L * .34), P3 = sum(P2, 1, at(open - .5 - K.curl * .5), L * .33), face = e => sum(R, -sin(e), Z, cos(e))
        if (j === 14) { const e = 1.45 - x * 9, Q = [P0, sum(P0, 1, at(e + .2), 2), sum(P0, 1, at(e), 4), sum(P0, 1, at(e - .4), 6.2)]; put(o, Q, face(e), face(e), .42, 6.0, .10, 0, .45, 1.2, 0, 3, 1); return }
        put(o, [P0, P1, P2, P3], face(open + .42), face(open - .5), L * K.petal * mix(1, .84, x), mix(1.5, .9, x), .10 + .012 * L, .10 + .25 * K.ruffle, .26, 1.15, .45 * K.pointy, mix(3.4, 2.4, K.pointy), mix(.45, 1, x)) },
      frame(u, t) { const a = (u + .5) / FAMILIES * TAU, R = V(cos(a), sin(a), 0), Z = V(0, 0, 1); return [sum(R, 8), Z, R] }},

    flock: {yaw: 0, make(u, j, t, o) { const f = this.frame(u, t), C = f[0], Up = f[1], F = f[2], Rt = cross(Up, F), beat = t * mix(1.5, 2.1, kin[u]) + kin[u] * TAU, late = .16 * u / FAMILIES, d = song.drums, flap = mix(.38 * sin(beat) + .16, .50 - .92 * struck(late), d), lag = mix(.42 * sin(beat - .9), .30 - .80 * struck(late + .07), d) /* held up for the drum, and down with it, the whole wheel one after the other */, z = K.scale * mix(.5, 1.12, pow((u + .5) / FAMILIES, .8))
        const at = (x, y, w) => sum(C, 1, Rt, x * z, Up, y * z, F, w * z)
        if (j === 14) return put(o, [at(0, -.15, -2.0), at(0, -.45, -.9), at(0, -.35, 1.4), at(0, .25, 3.1)], Up, Up, 1.50 * z, 6.1, .14, 0, .75, .8, .35, 2.2, .9)
        if (j === 15) return put(o, [at(0, -.05, -1.3), at(0, 0, -2.2), at(0, .06, -3), at(0, .28, -4)], Up, Up, 1.35 * z, .7, .10, .06, .22, 1.1, 0, 4, .85)
        const sx = j < 7 ? -1 : 1, k = j % 7, c1 = cos(flap), s1 = sin(flap), c2 = cos(flap + lag), s2 = sin(flap + lag), bend = (x, w, y = 0) => { const a = min(x, 2.9), b = max(0, x - 2.9); return at(sx * (.25 + a * c1 + b * c2 - y * s1), a * s1 + b * s2 + y * c1, w) }, face = e => sum(Up, cos(e), Rt, -sx * sin(e))
        if (k === 3) return put(o, [bend(0, .55, .10), bend(1.1, 1.25, .16), bend(2.3, 1.3, .14), bend(3.7, .75, .10)], face(flap), face(flap + lag), 1.02 * z, 1.0, .20, 0, .95, .62, 0, 5, 1)
        const q = (k > 3 ? k - 1 : k) / 5, a = mix(.10, 1.36, pow(q, .9)), root = mix(.35, 3.3, q), len = mix(2.7, 4.9, q), back = mix(.25, .75, q), y = -.05 - .035 * k, dx = sin(a), dz = -cos(a)
        put(o, [bend(root, back, y), bend(root + dx * len * .35, back + dz * len * .33, y), bend(root + dx * len * .7, back + dz * len * .68, y), bend(root + dx * len * .97, back + dz * len - .35 * q, y - .1)], face(flap), face(flap + lag), mix(.78, .56, q) * z, .35, .09, .03, .8, .9, .15, 5, .95) },
      frame(u, t) { const k = (u + .5) / FAMILIES, a = K.hand * (k * K.gyre * TAU + t * .10), r = mix(6, K.wheel + 6, pow(k, .72)), d = K.hand, z = mix(9, -7, k) + 1.6 * sin(a * K.waves + t * .3)
        const In = V(-cos(a), -sin(a), 0), F = unit(V(-sin(a) * d - cos(a) * -.16, cos(a) * d + sin(a) * .16, -.18)), Up = unit(sum(V(0, 0, 1), .86, In, .46)), Rt = unit(cross(Up, F)); return [V(cos(a) * r, sin(a) * r, z), cross(F, Rt), F] }},

    nave: {yaw: .88, make(u, j, t, o) { const bay = u >> 1, ud = u & 1 ? -1 : 1, x = (bay - 4.5) * 4.3, X = V(cos(.88), 0, -sin(.88)), S = V(sin(.88), 0, cos(.88)), Y = V(0, ud, 0), H = K.tall * (ud > 0 ? 1 : .86), W = K.broad
        const at = (a, y, s) => sum(X, a, Y, y, S, s)
        if (j > 13) { const n = u + (j - 14) * FAMILIES // the rose at the far end, and lanterns under the ridge
          if (j === 15) { const a = u / FAMILIES * TAU, R = V(0, sin(a), 0), D = sum(V(0, 1, 0), sin(a), S, cos(a)), far = sum(X, 21.6), c = p => sum(far, 1, D, p); return put(o, [c(1.1), c(2.8), c(4.6), c(6.6)], X, X, .92, .5, .22, 0, .30, 1.05, 0, 3.4, 1) }
          const y0 = H * .97; return put(o, [at(x, y0, 0), at(x, y0 - 1.6, 0), at(x, y0 - 3, 0), at(x, y0 - 4.4 - kin[u], 0)], S, S, 1.25, 6.1, .14, 0, .12, 1.3, .0, 2.4, 1) }
        const sx = (j < 7 ? -1 : 1) * ud, k = j % 7, a = (k - 3) / 3, e = abs(a), spring = H * .46, tipS = sx * W * mix(0, .80, pow(e, 1.4)), tipY = H * mix(1, .86, e * e), lean = mix(.55, 1.0, K.sharp)
        const P0 = at(x + a * .42, .0, sx * (W + (k === 3 ? .30 : 0))), P1 = at(x + a * .5, spring * 1.15, sx * (W + (k === 3 ? .25 : 0))), P3 = at(x + a * 2.15, tipY, tipS), P2 = at(x + a * 1.35, mix(spring, tipY, lean * .62), mix(sx * W, tipS, .20))
        put(o, [P0, P1, P2, P3], S.map(v => v * sx), unit(sum(Y, 1, S, sx * .55)), k === 3 ? .82 : mix(1.0, .80, e), k === 3 ? 1.6 : .55, k === 3 ? .62 : .26, 0, k === 3 ? .85 : .26, 1, 0, 22, 1) },
      frame(u) { const bay = u >> 1, ud = u & 1 ? -1 : 1, x = (bay - 4.5) * 4.3, X = V(cos(.88), 0, -sin(.88)); return [sum(X, x, V(0, ud, 0), K.tall * .55), V(0, ud, 0), sum(X, -1)] }},

    whale: {tube: 0, yaw: 0, make(u, j, t, o) { if (j < 14) return tube(u, j, o)
        const n = limb(u, j)
        if (n >= 28) { const k = n - 28, sx = k & 1 ? 1 : -1, q = (k >> 1) / 5, s = STATIONS - 1, S = spine.S[s], A = spine.A[s - 1], T = spine.T[s], U = spine.U[s], a = mix(.16, 1.02, q), len = mix(3.8, 9.6, q), c = (l, b) => sum(A, 1, S, sx * (sin(a) * l + .1), T, cos(a) * l * .8 + b, U, .05 * l)
          return put(o, [sum(A, 1, T, -1.2 + q * .4), c(len * .3, -.5), c(len * .7, -.1), c(len, .9 * q + .2)], U, U, mix(1.25, 1.15, q), .3, .26, 0, .75, .85, .35, 3, 1) }
        if (n >= 8 && n < 18) { const k = n - 8, sx = k & 1 ? 1 : -1, q = (k >> 1) / 4, s = 18 + (q * 4 | 0), S = spine.S[s], P = ringPoint(s, -.42, sx * .86), T = spine.T[s], U = spine.U[s], wave = .22 * sin(t * .62 + 1), D = unit(sum(S, sx, U, -.62 + wave, T, .62 + .10 * q)), len = 12.5 - q * 2.6, E = sum(P, 1, D, len, T, 1.6 + q)
          return put(o, [sum(P, 1, D, -.6), sum(P, 1, D, len * .33, T, -.2), sum(P, 1, D, len * .7, T, .2), E], unit(sum(U, 1, S, sx * .5)), unit(sum(U, 1, S, sx * .3)), .95, .5, .30, .04, .9, .7, .3, 3, 1) }
        if (n >= 24 && n < 28) { const q = (n - 24) / 3, s = 45 + (q * 4 | 0), S = spine.S[s], P = ringPoint(s, .9, 0), T = spine.T[s], U = spine.U[s]; return put(o, [P, sum(P, 1, U, .9, T, .3), sum(P, 1, U, 1.9 - q * .7, T, 1.2), sum(P, 1, U, 2.3 - q * 1.2, T, 2.4)], S, S, .62, .2, .26, 0, 1, .5, .3, 3, 1) }
        const k = n < 8 ? n : n - 18 + 8; if (k > 11) { const sx = k & 1 ? 1 : -1, S = spine.S[12], P = ringPoint(12, .20, sx * .96), D = sum(S, sx * .55); return put(o, [sum(P, 1, D, -.8), sum(P, 1, D, -.3), sum(P, 1, D, .3), sum(P, 1, D, .8)], spine.U[12], spine.U[12], 1.55, 6.2, .1, 0, 1, 1, 0, 2, 2) }
        const e = (k - 5.5) / 5.5, a = e * 1.05, c = s => ringPoint(s, -cos(a) * 1.035, sin(a) * 1.05), N = s => unit(sum(spine.U[s], -cos(a), spine.S[s], sin(a))); put(o, [c(2), c(11), c(23), c(34 - (abs(e) * 5 | 0))], N(2), N(30), .40, 2.2, .24, 0, .6, .8, .4, 3, 1) },
      frame(u) { const s = (u >> 1) * 7 + 3, ud = u & 1 ? -1 : 1; return [sum(spine.A[s], 1, spine.U[s], ud * now.up[s] * .6), sum(spine.U[s], ud), sum(spine.T[s], -1)] }},

    shell: {tube: 1, yaw: 0, make(u, j, t, o) { if (j < 14) return tube(u, j, o)
        const n = limb(u, j), a = n * GOLD, r = sqrt((n + .5) / 40) * .72, A = spine.A[0], T = spine.T[0], U = spine.U[0], S = spine.S[0], D = sum(U, sin(a) * r * now.up[0], S, cos(a) * r * now.wide[0]), len = mix(8, 17, luck[u * EACH + j]), out = unit(D), w = e => sum(U, sin(t * .7 - e * 2.4 + n), S, cos(t * .6 - e * 2 + n * 1.7))
        put(o, [sum(A, 1, D, .8, T, 3), sum(A, 1, D, 1, T, -len * .25), sum(A, 1, D, 1.3, T, -len * .62, w(1), .9, U, -1.2), sum(A, 1, D, 1.9, T, -len * .95, w(2), 1.7, U, -3.6)], out, out, 1.05, 5.6, .16, 0, 1, .22, .2, 4, .8) },
      frame(u) { return poses.whale.frame(u) }},

    stair: {yaw: 0, make(u, j, t, o) { const turn = K.hand * K.climb * TAU, tall = 35, ud = u & 1, spin0 = t * .035
        const place = (a, y, r) => lean(cos(a) * r, y, sin(a) * r)
        if (j > 13) { const k = u >> 1; if (j === 14) { const y = (u - 9.5) / 20 * tall, c = d => lean(0, y + d, 0), N = lean(0, 0, 1); return put(o, [c(-1.15), c(-.4), c(.4), c(1.15)], N, N, 3.0, 6.25, .2, 0, 1, .82, 0, 7, .8) }
          const a0 = k / 10 * turn + ud * PI + spin0, a1 = (k + 1.02) / 10 * turn + ud * PI + spin0, y0 = (k / 10 - .5) * tall + 1.25, y1 = y0 + tall / 10, r = K.reach + .1, l = abs(a1 - a0) * r / 3 * Math.sign(turn), d = tall / 30, P0 = place(a0, y0, r), P3 = place(a1, y1, r), D = a => lean(-sin(a), 0, cos(a)), Y = lean(0, 1, 0)
          return put(o, [P0, sum(P0, 1, D(a0), l, Y, d), sum(P3, 1, D(a1), -l, Y, -d), P3], place(a0, 0, 1), place(a1, 0, 1), .42, 5.6, .2, 0, 1, 1, 0, 30, 1) }
        const s = (u >> 1) * 7 + j % 7, strand = j < 7 ? 0 : 1, a = s / STATIONS * turn + strand * PI + spin0, y = (s / STATIONS - .5) * tall, R = K.reach, wide = abs(turn) / STATIONS * R * .54, dy = tall / STATIONS, Y = lean(0, 1, 0), D = lean(-sin(a), 0, cos(a))
        const c = (r, lift = 0) => place(a, y + lift, r)
        if (ud === 0) return put(o, [c(.8), c(R * .35), c(R * .7), c(R + .5 * (s % 7 === 0))], Y, Y, wide * 1.1, .0, .42, 0, .16, 1, 0, 26, 1) // tread
        const b = a - abs(turn) / STATIONS * .5 * Math.sign(turn), h = (r, l) => place(b, y - dy * l, r); return put(o, [h(.8, 2.6), h(R * .35, 1.9), h(R * .7, 1.5), h(R * .97, 1.3)], D, D, dy * 1.5, .35, 1.0, 0, 1.9, .85, 0, 20, .8) }, // what carries it
      frame(u, t) { const s = (u >> 1) * 7 + 3, a = s / STATIONS * K.hand * K.climb * TAU + t * .035, X = lean(cos(a), 0, sin(a)), Y = lean(0, 1, 0); return [lean(0, (s / STATIONS - .5) * 35, 0), Y, cross(X, Y)] }},

    moon: {yaw: 0, make(u, j, t, o) { const n = petalOf[u * EACH + j], y = 1 - 2 * (n + .5) / COUNT, r = sqrt(1 - y * y), a = n * GOLD, D = V(cos(a) * r, sin(a) * r, y), B = K.ball, lift = .012 * sin(t * .7 + y * 4)
        const M = unit(V(-cos(a) * y, -sin(a) * y, r + 1e-4)), L = 2.2 + (j === 3 || j === 10 ? .3 : 0), up = e => { const g = e * L / B; return sum(D, cos(g) * B * (1 + lift + .012 * e), M, -sin(g) * B * (1 + .012 * e)) }, f = e => { const g = e * L / B; return sum(D, cos(g), M, -sin(g)) }
        put(o, [up(-1), up(-.35), up(.35), up(1)], f(-1), f(1), 2.05, .28, .34, 0, .8, 1.05, 0, 3.6, 1) },
      frame(u) { const a = (u + .5) / FAMILIES * TAU, R = V(cos(a), sin(a), 0), Z = V(0, 0, 1); return [sum(R, 8), Z, R] }},
  }

  // ---- from one form to another. Each pair has its own way of changing.
  //   order   which family goes first (0) and last (1);  spread  how far apart they go;  move, shape  the part of a family's own time in which it travels and rearranges
  //   lift    the way the whole family swings out on the road (metres outward, up, forward)
  const byAngle = u => ((u + .5) / FAMILIES + .13) % 1, along = u => (u >> 1) / 9, back = u => 1 - (u >> 1) / 9, ribs = (u, j) => j < 14 ? ((u >> 1) * 7 + j % 7) / 69 : (u >> 1) / 9, armsFirst = (u, j) => j < 14 ? .12 + .88 * ((u >> 1) * 7 + j % 7) / 69 : .45 * (u >> 1) / 9, treads = (u, j) => j < 14 ? 1 - ((u >> 1) * 7 + j % 7) / 69 : .6 + .4 * luck[u * EACH + j]
  const WAYS = {
    "flower>flock": {name: "peel", seconds: 8, order: byAngle, spread: 1.1, move: [.16, 1], shape: [0, .72], lift: [5, 3, 2]},
    "moon>flock": {name: "shed", seconds: 8, order: byAngle, spread: 1.2, move: [.12, 1], shape: [0, .7], lift: [7, 2, 2]},
    "flock>nave": {name: "interlock", seconds: 8.5, order: along, spread: .9, move: [0, .72], shape: [.42, 1], lift: [3, 5, 0]},
    "flock>whale": {name: "gather", seconds: 8.5, order: along, spread: .8, move: [0, .8], shape: [.35, 1], lift: [4, 4, 0]},
    "flock>stair": {name: "alight", seconds: 8.5, order: along, spread: 1, move: [0, .75], shape: [.4, 1], lift: [4, 3, 0]},
    "nave>whale": {name: "breathe", seconds: 7, each: ribs, order: along, spread: .7, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
    "whale>nave": {name: "stand", seconds: 7, each: ribs, order: along, spread: .7, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
    "whale>shell": {name: "coil", seconds: 8, order: along, spread: 0, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
    "shell>whale": {name: "uncoil", seconds: 8, order: along, spread: 0, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
    "nave>shell": {name: "coil", seconds: 9, each: ribs, order: along, spread: 1, move: [0, 1], shape: [0, .95], lift: [5, 0, 0]},
    "shell>nave": {name: "uncoil", seconds: 9, each: ribs, order: along, spread: 1, move: [0, 1], shape: [.05, 1], lift: [5, 0, 0]},
    "shell>stair": {name: "unspool", seconds: 9.5, each: armsFirst, order: along, spread: 2.4, move: [0, 1], shape: [.1, .95], lift: [9, 0, 0]},
    "nave>stair": {name: "wind", seconds: 8, each: ribs, order: along, spread: .9, move: [0, .9], shape: [.1, 1], lift: [3, 0, 0]},
    "stair>flower": {name: "fan", seconds: 8, each: treads, order: back, spread: .9, move: [0, .9], shape: [.15, 1], lift: [5, 0, 0]},
    "stair>flock": {name: "take wing", seconds: 8, order: back, spread: 1.1, move: [.12, 1], shape: [0, .75], lift: [6, 2, 2]},
    "flower>moon": {name: "close", seconds: 7, order: byAngle, spread: .25, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
    "moon>flower": {name: "unfold", seconds: 7, order: byAngle, spread: .25, move: [0, 1], shape: [0, 1], lift: [0, 0, 0]},
  }

  const A = {o: new Float64Array(LONG), q: [0, 0, 0, 1], c: [0, 0, 0], l: new Float64Array(18)}, B = {o: new Float64Array(LONG), q: [0, 0, 0, 1], c: [0, 0, 0], l: new Float64Array(18)}, fa = [0, 0, 0, 1], fb = [0, 0, 0, 1], fq = [0, 0, 0, 1], bq = [0, 0, 0, 1], tmp = [0, 0, 0], got = new Float64Array(LONG)
  // a piece seen from its family: middle, turn, and its shape in its own frame
  function settle(X, f, fq) { const o = X.o, F = f[0]; for (let i = 0; i < 6; i++) { const e = i * 3, p = i < 4; spin(fq, o[e] - (p ? F[0] : 0), o[e + 1] - (p ? F[1] : 0), o[e + 2] - (p ? F[2] : 0), X.l, e, -1) } const l = X.l
    const c = X.c; for (let r = 0; r < 3; r++) c[r] = (l[r] + 3 * l[3 + r] + 3 * l[6 + r] + l[9 + r]) / 8
    const z = unit([l[9] - l[0], l[10] - l[1], l[11] - l[2]]); let y = [l[12] + l[15], l[13] + l[16], l[14] + l[17]]; y = unit(sum(y, 1, z, -dot(y, z))); basisTurn(cross(y, z), y, z, X.q)
    for (let i = 0; i < 6; i++) { const e = i * 3, p = i < 4; spin(X.q, l[e] - (p ? c[0] : 0), l[e + 1] - (p ? c[1] : 0), l[e + 2] - (p ? c[2] : 0), l, e, -1) } }
  const frameTurn = (f, q) => basisTurn(cross(f[1], f[2]), f[1], f[2], q)
  // the same turn can be written with either sign; each keeps the sign it had, so nothing flips
  const ways = new Int8Array(COUNT), turns = new Int8Array(FAMILIES), lastQ = new Float64Array(COUNT * 8), lastF = new Float64Array(FAMILIES * 8), agree = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; let pair = ""
  const steady = (q, last, e, fresh) => { if (!fresh && q[0] * last[e] + q[1] * last[e + 1] + q[2] * last[e + 2] + q[3] * last[e + 3] < 0) for (let n = 0; n < 4; n++) q[n] = -q[n]; for (let n = 0; n < 4; n++) last[e + n] = q[n]; return q }
  const part = (x, [a, b]) => clamp((x - a) / (b - a))

  // While a form changes its own clock stands still, so both ends are worked out once and kept (whale and shell wind as one tube and are not)
  const keep = () => ({key: "", t: NaN, o: new Float64Array(COUNT * LONG), l: new Float64Array(COUNT * 18), c: new Float64Array(COUNT * 3), q: new Float64Array(COUNT * 4)}), KA = keep(), KB = keep()
  const store = (K, i, X) => { K.o.set(X.o, i * LONG); K.l.set(X.l, i * 18); for (let n = 0; n < 3; n++) K.c[i * 3 + n] = X.c[n]; for (let n = 0; n < 4; n++) K.q[i * 4 + n] = X.q[n] }
  const recall = (K, i, X, whole) => { const e = i * LONG; for (let n = whole ? 0 : 18; n < LONG; n++) X.o[n] = K.o[e + n]; if (whole > 1) return; const g = i * 18; for (let n = 0; n < 18; n++) X.l[n] = K.l[g + n]; for (let n = 0; n < 3; n++) X.c[n] = K.c[i * 3 + n]; for (let n = 0; n < 4; n++) X.q[n] = K.q[i * 4 + n] }

  // Writes every piece. from, to: names. P 0..1 how far the change has gone. ta, tb: each form's own time, ready 0..1: loosening before a change
  // own: how far each piece has come (0..1, COUNT of them) when the drums send them off; without it they follow P. heard: see still()
  function write(out, from, to, P, ta, tb, ready = 0, own = null, heard = calm) {
    song = heard; const {waves} = heard, size = (1 - .075 * heard.draw) * (1 + .03 * heard.swell); let moved = false; for (let n = 0; n < WAVES; n++) if (waves[n * 2 + 1] > 0 && waves[n * 2] < LAST + 30 * REACH) moved = true
    const a = poses[from], b = to && P > 0 ? poses[to] : null, way = b ? WAYS[from + ">" + to] ?? {name: "turn", seconds: 8, order: along, spread: 1, move: [0, 1], shape: [0, 1], lift: [3, 2, 0]} : null
    const wound = a.tube !== undefined || b?.tube !== undefined; if (wound) { const x = a.tube, y = b?.tube; lay(x !== undefined ? ta : tb, x === undefined ? y : y === undefined ? x : mix(x, y, P)) }
    const fresh = b && pair !== from + to; pair = b ? from + to : "" // at the start of a change every piece picks its shorter way round, and keeps it
    const fixed = b && !(a.tube !== undefined && b.tube !== undefined), oldA = fixed && KA.key === pair && KA.t === ta, oldB = fixed && KB.key === pair && KB.t === tb; if (fixed) { KA.key = KB.key = pair; KA.t = ta; KB.t = tb } else KA.key = KB.key = ""
    let C
    const travel = (Fa, Fb, u, pu) => { const m = smoother(part(pu, way.move)), h = sin(PI * m), road = sum(Fa[0], 1 - m, Fb[0], m), away = sum(road, 1 / sqrt(dot(road, road) + 16)) /* no way out of the very middle, so nothing whips round there */; slerp(fa, fb, m, fq, turns[u]); C = sum(Fa[0], 1 - m, Fb[0], m, away, way.lift[0] * h, V(0, 1, 0), way.lift[1] * h, Fa[2], way.lift[2] * h) }
    for (let u = 0; u < FAMILIES; u++) {
      const Fa = a.frame(u, ta); let Fb, pu = 0; if (b) { Fb = b.frame(u, tb); steady(frameTurn(Fa, fa), lastF, u * 8, fresh); steady(frameTurn(Fb, fb), lastF, u * 8 + 4, fresh); if (fresh) turns[u] = agree(fa, fb); if (!way.each) { pu = own ? own[u * EACH] : clamp(P * (1 + way.spread) - way.spread * way.order(u)); travel(Fa, Fb, u, pu) } }
      for (let j = 0; j < EACH; j++) { const i = u * EACH + j, e = i * 32; let o = A.o, k = 0
        if (b && way.each) { pu = own ? own[i] : clamp(P * (1 + way.spread) - way.spread * way.each(u, j)); if (pu > 0 && pu < 1) travel(Fa, Fb, u, pu) }
        if (!b) a.make(u, j, ta, A.o)
        else {
          if (oldA) { if (pu < 1) recall(KA, i, A, pu > 0 ? 1 : 2) } else { a.make(u, j, ta, A.o); settle(A, Fa, fa); steady(A.q, lastQ, i * 8, fresh); if (fixed) store(KA, i, A) }
          if (oldB) { if (pu > 0) recall(KB, i, B, pu < 1 ? 1 : 2) } else { b.make(u, j, tb, B.o); settle(B, Fb, fb); steady(B.q, lastQ, i * 8 + 4, fresh); if (fixed) store(KB, i, B) }
          if (fresh) ways[i] = agree(A.q, B.q)
        }
        if (b && pu > 0) { if (pu >= 1) { o = B.o; k = 1 } else { const late = way.each ? 0 : j > 13 ? .5 : abs(j % 7 - 3) / 3, x = part(pu, way.shape); k = smoother(clamp(x * 1.3 - .3 * late)); slerp(A.q, B.q, k, bq, ways[i])
            const c0 = mix(A.c[0], B.c[0], k), c1 = mix(A.c[1], B.c[1], k), c2 = mix(A.c[2], B.c[2], k)
            for (let n = 0; n < 6; n++) { const g = n * 3, p = n < 4 ? 1 : 0; spin(bq, mix(A.l[g], B.l[g], k), mix(A.l[g + 1], B.l[g + 1], k), mix(A.l[g + 2], B.l[g + 2], k), tmp); spin(fq, tmp[0] + c0 * p, tmp[1] + c1 * p, tmp[2] + c2 * p, tmp); got[g] = tmp[0] + C[0] * p; got[g + 1] = tmp[1] + C[1] * p; got[g + 2] = tmp[2] + C[2] * p }
            for (let n = 18; n < LONG; n++) got[n] = mix(A.o[n], B.o[n], k); o = got } }
        const loose = ready * (1 - pu) * (.10 + .10 * luck[i]) // before it goes, every piece comes a little off its seat
        for (let n = 0; n < 4; n++) { const w = loose * n * .8; out[e + n * 4] = o[n * 3] + o[15] * w; out[e + n * 4 + 1] = o[n * 3 + 1] + o[16] * w; out[e + n * 4 + 2] = o[n * 3 + 2] + o[17] * w; out[e + n * 4 + 3] = o[18 + n]
          let g = size; if (moved) { const x = out[e + n * 4], y = out[e + n * 4 + 1], z = out[e + n * 4 + 2], r = hypot(x, y, z); let push = 0; for (let w = 0; w < WAVES; w++) push += waves[w * 2 + 1] * stroke(waves[w * 2] - r * REACH); g += push * min(1, r / 9) / max(r, 1) }
          if (g !== 1) { out[e + n * 4] *= g; out[e + n * 4 + 1] *= g; out[e + n * 4 + 2] *= g } }
        out[e + 16] = o[12]; out[e + 17] = o[13]; out[e + 18] = o[14]; out[e + 19] = o[22]; out[e + 20] = o[15]; out[e + 21] = o[16]; out[e + 22] = o[17]; out[e + 23] = o[23]; out[e + 24] = o[24]; out[e + 25] = o[25]; out[e + 26] = k; out[e + 27] = luck[i]; out[e + 28] = j; out[e + 29] = o[26]; out[e + 30] = kin[u]; out[e + 31] = u }
    }
    return way }
  // When its turn comes, 0..1: the first family or piece of a change is 0, the last 1
  const orderOf = (from, to, out) => { const way = WAYS[from + ">" + to]; for (let u = 0; u < FAMILIES; u++) for (let j = 0; j < EACH; j++) out[u * EACH + j] = clamp(way?.each ? way.each(u, j) : (way?.order ?? along)(u)); return out }
  return {write, orderOf, WAYS, poses, K}
}

// A chain of forms for this song: a walk that never repeats itself soon, always along changes that have their own way of happening.
export function chainFor(random, length = 7) { const next = {flower: ["flock", "moon"], flock: ["nave", "stair"], nave: ["shell", "stair"], shell: ["stair", "nave"], stair: ["flower", "flock"], moon: ["flock", "flower"]}
  const firsts = ["flower", "moon", "shell", "nave", "stair", "flock"], chain = [firsts[random() * firsts.length | 0]], last = {}; last[chain[0]] = 0
  while (chain.length < length) { const c = next[chain.at(-1)].map(s => [s, (last[s] === undefined ? 9 : chain.length - last[s]) + random() * 2]).sort((a, b) => b[1] - a[1])[0][0]; last[c] = chain.length; chain.push(c) }
  return chain }
