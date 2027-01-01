// The shapes of the far goals: numbers in, plain arrays out, no graphics. maker.js runs it beside the page.
// A goal is a pile of surfaces f(u, v, open). open 0 is how it stands from afar, open 1 how it answers; the card only adds the difference.
//   gate   a horseshoe of twisted roots with a crown of horns, a curtain of threads hung in it
//   city   a town that hangs from its own ground, its towers pointing down
//   seed   a husk as high as a mountain, parted a little, with light in it
//   ring   a ring that has lost a piece. The pieces drift beside the gap and come home
//   nave   seven hoops one behind the other that close towards the light like an iris, to be swum through
// Each vertex: position, normal, go (what open adds), tag = kind of surface + its own number | metres round | metres along | thickness of what only grows near by
// bones: what nobody can swim through, as round rods, seven numbers an end: place, go, thickness
export const KINDS = ["gate", "city", "seed", "ring", "nave"], BONE = 0, SAIL = 1, TOWER = 2, PITH = 3, THREAD = 4
const {sin, cos, PI, sqrt, abs, max, min, hypot, exp, pow, floor} = Math, TAU = PI * 2, mix = (a, b, k) => a + (b - a) * k, clamp = x => min(1, max(0, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const lots = seed => { let s = Math.imul(seed | 0, 0x9E3779B1) ^ 0x5bd1e995; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

function pile() {
  const P = [], N = [], T = [], G = [], I = [], B = []
  const grid = (s, nu, nv) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s + i * (nv + 1) + j; I.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2) } }
  const me = {
    sheet(f, nu, nv, tag) { const s = P.length / 3, e = 2e-3
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = f(u, v, 0), q = f(u, v, 1), a = f(min(1, u + e), v, .2), b = f(max(0, u - e), v, .2), c = f(u, min(1, v + e), .2), d = f(u, max(0, v - e), .2)
        const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = hypot(x, y, z)
        P.push(p[0], p[1], p[2]); G.push(q[0] - p[0], q[1] - p[1], q[2] - p[2]); l > 1e-9 ? N.push(x / l, y / l, z / l) : N.push(0, -1, 0); T.push(...tag(u, v)) }
      grid(s, nu, nv); return me },
    // A rod along line(u, open), r(u) thick. thin: it is only there near by
    rod(line, r, nu, nv, kind, thin = false, round = 1) { const s = P.length / 3; let sx = .31, sy = .2, sz = .93, run = 0, old = null
      for (let i = 0; i <= nu; i++) { const u = i / nu, p = line(u, 0), q = line(u, 1), a = line(min(1, u + .01), 0), b = line(max(0, u - .01), 0); let tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
        let k = sx * tx + sy * ty + sz * tz; sx -= tx * k; sy -= ty * k; sz -= tz * k; k = hypot(sx, sy, sz); if (k < .05) { sx = ty; sy = -tx; sz = .01; k = hypot(sx, sy, sz) || 1 } sx /= k; sy /= k; sz /= k
        const wx = ty * sz - tz * sy, wy = tz * sx - tx * sz, wz = tx * sy - ty * sx, R = r(u); if (old) run += hypot(p[0] - old[0], p[1] - old[1], p[2] - old[2]); old = p
        for (let j = 0; j <= nv; j++) { const a = j / nv * TAU, c = cos(a), d = sin(a) * round, x = sx * c + wx * d, y = sy * c + wy * d, z = sz * c + wz * d, n = hypot(x, y, z); P.push(p[0] + x * R, p[1] + y * R, p[2] + z * R); G.push(q[0] - p[0], q[1] - p[1], q[2] - p[2]); N.push(x / n, y / n, z / n); T.push(kind, j / nv * TAU * R, run, thin ? R : 0) } }
      grid(s, nu, nv); return me },
    bones(line, r, n) { for (let i = 0; i < n; i++) for (const u of [i / n, (i + 1) / n]) { const p = line(u, 0), q = line(u, 1); B.push(p[0], p[1], p[2], q[0] - p[0], q[1] - p[1], q[2] - p[2], r((i + .5) / n)) } return me },
    get count() { return I.length / 3 },
    done(extra) { let size = 0; for (let i = 0; i < P.length; i += 3) size = max(size, hypot(P[i], P[i + 1], P[i + 2])); return {position: new Float32Array(P), normal: new Float32Array(N), go: new Float32Array(G), tag: new Float32Array(T), index: new Uint32Array(I), bones: new Float32Array(B), facts: new Float32Array([size, ...extra])} },
  }
  return me
}

// What waits in the light: a cage of thin hoops with seeds on spines. From afar it is hidden in the glare, near by it stands dark before it, and it widens when somebody comes
function cage(b, R, x, y, z, r) {
  for (let k = 0; k < 7; k++) { const a = R() * TAU, t = Math.acos(1 - 2 * (k + .5) / 7), m = r * (.55 + .07 * k), ux = cos(a), uz = sin(a), vx = -sin(a) * cos(t), vy = sin(t), vz = cos(a) * cos(t); b.rod((u, o) => { const c = cos(u * TAU) * m * (1 + .5 * o), d = sin(u * TAU) * m * (1 + .5 * o); return [x + ux * c + vx * d, y + vy * d, z + uz * c + vz * d] }, () => r * .016, 56, 4, BONE + .1 * k, true) }
  for (let i = 0; i < 44; i++) { const t = Math.acos(1 - 2 * (i + .5) / 44), a = i * 2.39996, L = r * (.35 + .55 * R()), d = [sin(t) * cos(a), cos(t), sin(t) * sin(a)]; b.rod((s, o) => { const q = r * .16 + s * L * (1 + .7 * o); return [x + d[0] * q, y + d[1] * q, z + d[2] * q] }, s => r * (s > .78 ? .030 * sqrt(max(0, 1 - ((s - .89) * 9) ** 2)) + .002 : .005), 9, 4, THREAD + R() * .9, true) }
}

const MAKE = {
  *gate(b, R, F, fine) {
    const W = 46 + 14 * R(), H = W * (1.05 + .4 * R()), arc = 3.5 + 1.15 * R(), K = 4 + floor(R() * 3), twist = (1.6 + 1.7 * R()) * (R() < .5 ? -1 : 1), lean = (R() - .5) * 26, horns = 17 + floor(R() * 14), crown = 22 + 30 * R(), flick = R() < .5 ? 1 : 2
    const way = u => { const a = PI / 2 + (.5 - u) * arc, e = abs(u - .5) * 2, out = pow(e, 7) * 20; return [cos(a) * W + Math.sign(u - .5) * out, sin(a) * H, lean * (e * e - .3)] }
    const fat = u => pow(max(0, sin(PI * u)), .42), bundle = (u, o) => (2.2 + 4.6 * fat(u)) * (1 + .55 * o)
    for (let k = 0; k < K; k++) { const f0 = k / K * TAU, thick = 2.6 + 1.5 * R(), line = (u, o) => { const p = way(u), e = way(min(1, u + .004)), g = way(max(0, u - .004)), tx = e[0] - g[0], ty = e[1] - g[1], l = hypot(tx, ty) || 1, a = f0 + twist * TAU * u, w = bundle(u, o); return [p[0] - ty / l * cos(a) * w, p[1] + tx / l * cos(a) * w, p[2] + sin(a) * w] }
      b.rod(line, u => thick * (.10 + .9 * fat(u)), fine ? 150 : 30, fine ? 10 : 4, BONE + k / 9); yield }
    b.bones((u, o) => way(u), u => 4 + 5 * fat(u), 22)
    for (let i = 0; i < horns; i++) { const u = mix(.13, .87, (i + .5) / horns), e = 1 - abs(u - .5) * 1.7, L = crown * e * (i % flick ? .52 : 1) * (.75 + .5 * R()) + 3, bend = (u - .5) * 1.5 + (R() - .5) * .3, p0 = way(u), a = way(u + .01), c = way(u - .01), l = hypot(a[0] - c[0], a[1] - c[1]), nx = -(a[1] - c[1]) / l, ny = (a[0] - c[0]) / l
      const line = (s, o) => { const r = 4 + s * L * (1 + .35 * o), t = bend * s * s * L * .55; return [p0[0] + nx * r + ny * t, p0[1] + ny * r - nx * t, p0[2] + sin(i * 2.4) * 5 * s] }
      b.rod(line, s => mix(3, .06, pow(s, .8)), fine ? 12 : 4, fine ? 7 : 3, BONE + .7); b.bones(line, () => 1.4, 2) }
    yield
    if (fine) {
      for (let i = 0; i < 84; i++) { const u = mix(.16, .84, (i + F()) / 84), p = way(u), L = (p[1] + H * .55) * (.25 + .6 * F() * F() + .25 * abs(u - .5)), side = Math.sign(p[0]) || 1, z = (F() - .5) * 9, r = .12 + .14 * F(); b.rod((s, o) => [p[0] * (1 - .03 * s) + side * o * s * 7, p[1] - 4 - s * L, p[2] + z], () => r, 9, 3, THREAD + F() * .9, true); if (i % 12 === 11) yield }
      for (let k = 0; k < 4; k++) { const f0 = F() * TAU, t = twist * -1.7, d = 1.5 + F(); b.rod((u, o) => { const q = mix(.05, .95, u), p = way(q), e = way(q + .004), g = way(q - .004), tx = e[0] - g[0], ty = e[1] - g[1], l = hypot(tx, ty) || 1, a = f0 + t * TAU * u, w = bundle(q, o) * 1.25 + d; return [p[0] - ty / l * cos(a) * w, p[1] + tx / l * cos(a) * w, p[2] + sin(a) * w] }, u => .42 * (.2 + fat(u)), 170, 4, THREAD + k / 9, true); yield }
    }
    const light = [0, H * .12, -34 - 18 * R(), W * (.31 + .09 * R()), 1]; if (fine) cage(b, F, ...light); return light
  },
  *city(b, R, F, fine) {
    const W = 54 + 20 * R(), N = 34, folds = 7 + floor(R() * 8), deep = 62 + 34 * R(), wide = .36 + .22 * R(), root = 46 + 34 * R(), bent = (R() - .5) * 26, off = [(R() - .5) * .5 * W, (R() - .5) * .3 * W], tiers = 2 + floor(R() * 3)
    const rim = a => 1 + .07 * sin(a * folds) + .05 * sin(a * 3 + bent), ground = (u, v) => { const a = v * TAU, r = W * rim(a) * u; return r }
    // the ground: a shallow bowl turned over, drawn out above into one root that it hangs by
    b.sheet((u, v) => { const a = v * TAU, k = ss(0, 1, u), r = ground(pow(u, 1.9), v) + 1.2 * (1 - u), up = root * pow(1 - u, 2.6) + 9 * (1 - u * u); return [cos(a) * r + bent * pow(1 - u, 2), 2 + up + 2 * sin(a * folds) * k * k, sin(a) * r] }, fine ? 46 : 8, fine ? 96 : 26, (u, v) => [BONE + .2, v * TAU * W * u, u * W, 0])
    b.sheet((u, v) => { const a = v * TAU, r = ground(u, v); return [cos(a) * r, 2 - 5 * (1 - u * u) + 2 * sin(a * folds) * u * u * u - 2.4 * pow(u, 12), sin(a) * r] }, fine ? 16 : 3, fine ? 72 : 26, (u, v) => [BONE + .5, v * TAU * W * u, u * W, 0]); yield
    b.bones(s => [cos(s * TAU) * W * .55, 2, sin(s * TAU) * W * .55], () => 6, 12); b.bones(s => [(s - .5) * 2 * W * .8, 3, 0], () => 7, 4); b.bones(s => [bent * s, 4 + root * s, 0], s => 9 * (1 - s) + 2, 3)
    const towers = []
    const tower = (x, z, w, L, sides, rings, late, thin) => { const Q = thin ? F : R, ph = Q() * .9, turn = Q() * TAU, steps = tiers + (L > 50 ? 1 : 0)
      const shape = s => { const k = min(.9999, s * 1.16), t = floor(k * steps), q = k * steps - t; return s > .862 ? .30 * pow((1 - s) / .138, .8) : mix(1, .42, t / max(1, steps)) * (1 - .10 * q) + (q < .10 ? .16 : 0) }
      b.sheet((u, v, o) => { const a = v * TAU + turn, r = w * shape(u) * (1 + .05 * cos(a * sides)), y = -1 - L * u * (1 + o * late); return [x + cos(a) * r, y, z + sin(a) * r] }, rings, sides, (u, v) => [TOWER + ph, v * TAU * w, u * L, 0])
      if (!thin) b.bones((s, o) => [x, -1 - L * s * .92 * (1 + o * late), z], s => w * (1 - .45 * s), 1); towers.push([x, z, w, L, late]) }
    for (let i = 0; i < N; i++) { const r = W * .90 * sqrt((i + .4) / N), a = i * 2.39996 + bent, x = cos(a) * r, z = sin(a) * r, near = exp(-(((x - off[0]) ** 2 + (z - off[1]) ** 2) / (W * wide) ** 2)), L = (10 + deep * near) * (.72 + .5 * R()); tower(x, z, 2.6 + 3.2 * near + 1.2 * R(), L, fine ? 12 : 5, fine ? 21 : 7, .12 + .22 * R()); if (fine && i % 6 === 5) yield }
    if (fine) {
      for (let i = 0; i < 46; i++) { const r = W * .93 * sqrt(R()), a = R() * TAU; tower(cos(a) * r, sin(a) * r, 1 + 1.1 * R(), 7 + 14 * R(), 6, 9, .2, true); if (i % 15 === 14) yield }
      for (let i = 0; i < N; i++) for (let k = 1; k < 3; k++) { const a = towers[i]; let best = null, bd = 1e9; for (let j = 0; j < N; j++) { if (j === i) continue; const c = towers[j], d = hypot(a[0] - c[0], a[1] - c[1]) + (j * 7 + k * 13 + i) % 9; if (d < bd) { bd = d; best = c } } const y = -4 - min(a[3], best[3]) * (.2 + .6 * R()); if (hypot(a[0] - best[0], a[1] - best[1]) > 26) continue
        b.rod((s, o) => [mix(a[0], best[0], s), y * (1 + o * .15) - sin(PI * s) * 2.2, mix(a[1], best[1], s)], () => .38, 8, 4, THREAD + R() * .9, true, .5) }
      yield
      for (let i = 0; i < 60; i++) { const r = W * sqrt(.3 + .7 * R()), a = R() * TAU, L = 8 + 34 * R() * R(); b.rod((s, o) => [cos(a) * r, -s * L * (1 + .5 * o), sin(a) * r], () => .13, 6, 3, THREAD + R() * .9, true) }
    }
    return [off[0] * .7, -deep * .34, off[1] * .7, 15 + 5 * R(), 0]
  },
  *seed(b, R, F, fine) {
    const N = 5 + floor(R() * 3), H = 118 + 36 * R(), M = 27 + 11 * R(), parted = .07 + .10 * R(), cover = .80 + .14 * R(), horn = .10 + .22 * R(), twist = (R() - .5) * 1.3, low = .42 + .16 * R(), teeth = 10 + floor(R() * 10), own = Array.from({length: N}, () => [R(), R()])
    const half = u => pow(max(0, sin(PI * pow(u, low + .5))), .8) * M
    const leaf = i => (u, v, o) => { const w = v * 2 - 1, a0 = i / N * TAU, slim = 1 - pow(abs(u * 2 - 1), 6), cut = 1 + .05 * sin(u * teeth * TAU) * ss(.1, .3, u), az = w * PI / N * cover * slim * cut; let r = half(u) * (1 + .15 * pow(1 - abs(w), 3) - .05 * w * w) + .6, y = (u - .5) * H + (u > .9 ? (u - .9) * 10 * horn * H * .6 : 0)
      const part = (parted + own[i][0] * .05) * (.3 + u) + o * (.34 + .34 * own[i][1]) * pow(u, 1.25), x0 = r * cos(az), z0 = r * sin(az), py = y + H * .5, x = x0 * cos(part) + py * sin(part), yy = py * cos(part) - x0 * sin(part) - H * .5, A = a0 + twist * u; return [x * cos(A) - z0 * sin(A), yy, x * sin(A) + z0 * cos(A)] }
    for (let i = 0; i < N; i++) { const f = leaf(i); b.sheet(f, fine ? 84 : 15, fine ? 20 : 8, (u, v) => [SAIL + .1 + .1 * i, (v - .5) * M * 1.7, u * H, 0]); for (const v of [.06, .24, .41, .59, .76, .94]) b.bones((s, o) => f(s, v, o), () => 3.6, 7); yield }
    const tail = (u, o) => [sin(u * 5 + twist) * 7 * u, -H * .5 - u * H * .34, cos(u * 4) * 7 * u - 7 * u]; b.rod(tail, u => 2.8 * (1 - u) + .1, fine ? 40 : 9, fine ? 8 : 4, BONE + .3)
    if (fine) {
      const C = (low - .5) * -14; b.sheet((u, v) => { const a = v * TAU, t = u * PI, r = 8.5 * (1 + .10 * sin(a * 5) * sin(t * 6)); return [sin(t) * cos(a) * r, C - cos(t) * r * 1.5, sin(t) * sin(a) * r] }, 26, 30, (u, v) => [PITH + .2, v * 40, u * 30, 0]); b.bones(s => [0, C + (s - .5) * 14, 0], () => 8, 1); yield
      for (let i = 0; i < 96; i++) { const t = Math.acos(1 - 2 * (i + .5) / 96), a = i * 2.39996, L = 7 + 13 * F(), d = [sin(t) * cos(a), cos(t) * 1.5, sin(t) * sin(a)], k = 1 + (F() - .5) * .2; b.rod((s, o) => { const q = 7.5 + s * L * (1 + o * 1.1); return [d[0] * q * k, C + d[1] * q + 2 * s * s * (1 + 4 * o), d[2] * q] }, s => s > .8 ? .75 * sqrt(max(0, 1 - ((s - .9) * 10) ** 2)) + .05 : .10, 10, 4, THREAD + F() * .9, true); if (i % 32 === 31) yield }
    }
    return [0, (low - .5) * -14, 0, 17 + 4 * R(), 0]
  },
  *ring(b, R, F, fine) {
    const M = 56 + 14 * R(), w = 7 + 4 * R(), t = 3 + 2 * R(), whole = 4.1 + .9 * R(), from = R() * TAU, n = 5 + floor(R() * 4), teeth = 9 + floor(R() * 15), tooth = .15 + .35 * R(), flow = R() < .5 ? 1 : 0
    const section = (a, v, edge = 1) => { const c = cos(v), s = sin(v), k = pow(pow(abs(c), 4) + pow(abs(s), 4), -.25), out = c > 0 ? 1 + tooth * ss(-.2, .5, sin(a * teeth)) : 1 - .12 * sin(a * teeth * 2); return [M + c * k * w * out * edge, s * k * t * edge] }
    const turn = (a, r, z) => [cos(a) * r, sin(a) * r, z]
    b.sheet((u, v) => { const a = from + u * whole, e = min(1, .25 + 14 * min(u, 1 - u)) * (1 - .2 * ss(.06, 0, min(u, 1 - u)) * sin(v * 30)); return turn(a, ...section(a, v * TAU, e)) }, fine ? 250 : 62, fine ? 18 : 8, (u, v) => [BONE + .1, v * 30, u * whole * M, 0]); b.bones(s => turn(from + s * whole, M, 0), () => w + 1, 20); yield
    const gap = TAU - whole, size = gap / n
    for (let i = 0; i < n; i++) { const mid = from + whole + (i + .5) * size, far = (10 + 32 * R()) * (flow ? 1 : i % 2 ? 1 : .5), side = (R() - .5) * 44, spin = (R() - .5) * 2.2, tip = (R() - .5) * 1.6, along = (R() - .5) * 14, half = size * (.40 + .06 * R()), C = turn(mid, M, 0)
      const f = (u, v, o) => { const a = mid + (u - .5) * 2 * half, q = section(a, v, min(1, .3 + 5 * min(u, 1 - u))), p = turn(a, q[0], q[1]), k = 1 - ss(0, 1, o), x = p[0] - C[0], y = p[1] - C[1], z = p[2], c = cos(spin * k), s = sin(spin * k), c2 = cos(tip * k), s2 = sin(tip * k), x1 = x * c - y * s, y1 = x * s + y * c; return [C[0] + x1 * c2 + z * s2 + cos(mid) * far * k - sin(mid) * along * k, C[1] + y1 + sin(mid) * far * k + cos(mid) * along * k, z * c2 - x1 * s2 + side * k] }
      b.sheet((u, v, o) => f(u, v * TAU, o), fine ? 22 : 6, fine ? 18 : 8, (u, v) => [BONE + .1 + .08 * i, v * 30, mid * M + u * size * M, 0]); b.bones((s, o) => f(.15 + .7 * s, 0, o).map((x, k) => (x + f(.15 + .7 * s, PI, o)[k]) / 2), () => w * .9, 1)
      if (fine) for (let k = 0; k < 7; k++) { const u = .1 + .8 * F(), v = F() * TAU, h = f(u, v, 1), sag = 3 + 6 * F(); b.rod((s, o) => { const e = f(u, v, o); return [mix(e[0], h[0] * .97, s), mix(e[1], h[1] * .97, s) - sin(PI * s) * sag * (1 - o), mix(e[2], h[2], s)] }, () => .15, 12, 3, THREAD + F() * .9, true) }
      if (fine) yield }
    const tilt = .35 + .5 * F(), lie = F() * TAU, m = M * (.58 + .12 * F()); const inner = (u, k, r) => { const a = u * TAU, x = cos(a) * r, y = sin(a) * r * cos(k), z = sin(a) * r * sin(k); return [x * cos(lie) - y * sin(lie), x * sin(lie) + y * cos(lie), z] }
    b.rod((u, o) => inner(u, tilt * (1 - o), m), u => 1.5 + .5 * sin(u * TAU * 12), fine ? 190 : 44, fine ? 8 : 4, BONE + .8); b.bones((u, o) => inner(u, tilt * (1 - o), m), () => 2.4, 16)
    if (fine) { b.rod((u, o) => inner(u, -tilt * 1.4 * (1 - o), m * .82), () => .5, 150, 5, BONE + .9, true); yield
      for (let i = 0; i < 64; i++) { const a = from + whole * (i + .5) / 64, L = 5 + 16 * F() * F() + 6 * (i % 8 === 0); b.rod((s, o) => { const r = M - w - s * L * (1 + .4 * o); return [cos(a) * r, sin(a) * r, sin(i * 1.7) * 2] }, s => s > .86 ? .55 : .12, 7, 4, THREAD + F() * .9, true) } }
    const light = [0, 0, -16 - 14 * R(), M * (.25 + .06 * R()), 1]; if (fine) cage(b, F, ...light); return light
  },
  *nave(b, R, F, fine) {
    const n = 7, M = 60 + 12 * R(), last = .34 + .12 * R(), long = 120 + 50 * R(), sides = 3 + floor(R() * 5), deep = .07 + .10 * R(), turn = (.16 + .30 * R()) * (R() < .5 ? -1 : 1), a0 = R() * TAU, thick = 2.3 + 1.1 * R(), point = R() < .5 ? 1 : 2
    // one hoop: a soft star of a few sides. Each next one is smaller, further in and turned a little more, so that from the front they close like an iris. Open, they all stand in line
    const hoop = k => { const s = k / (n - 1), size = M * mix(1, last, pow(s, .8)), z = long * (.42 - s), off = [sin(s * 2.6 + a0) * 5, cos(s * 2.1 + a0) * 5]; return (u, o, out = 0) => { const a = u * TAU, t = a0 + k * turn * (1 - .85 * o), q = .5 + .5 * cos(a * sides), m = size * (1 + .06 * o) * (1 - deep + 2 * deep * pow(q, point)) + out; return [off[0] + cos(a + t) * m, off[1] + sin(a + t) * m, z] } }
    for (let k = 0; k < n; k++) { const f = hoop(k), w = thick * mix(1, .55, k / (n - 1)); b.rod((u, o) => f(u, o), u => w * (.62 + .55 * pow(.5 + .5 * cos(u * TAU * sides), 2)), fine ? 132 : 36, fine ? 8 : 4, BONE + .1 * k, false, 1.5); b.bones((u, o) => f(u, o), () => w + .8, 14)
      for (let i = 0; i < sides; i++) { const u = i / sides, L = size_(k) * (.10 + .10 * R()); b.rod((s, o) => f(u, o, s * L * (1 + .5 * o)), s => w * mix(.9, .03, s), fine ? 10 : 3, fine ? 6 : 3, BONE + .7) }
      yield }
    function size_(k) { return M * mix(1, last, pow(k / (n - 1), .8)) }
    if (fine) for (let i = 0; i < 46; i++) { const u = (i + F() * .5) / 46, k = i % (n - 1), f = hoop(k), g = hoop(k + 1), sag = 2 + 7 * F(); b.rod((s, o) => { const p = f(u, o), q = g(u, o), d = sag * sin(PI * s) * (1 - .6 * o) / hypot(p[0], p[1], 1); return [mix(p[0], q[0], s) * (1 - d), mix(p[1], q[1], s) * (1 - d), mix(p[2], q[2], s)] }, () => .14, 12, 3, THREAD + F() * .9, true); if (i % 15 === 14) yield }
    const light = [0, 0, -long * .58 - 24, M * (.22 + .05 * R()), 1]; if (fine) cage(b, F, ...light); return light
  },
}
/** The same form a piece at a time, for a page that has no helper. */
export function* growing(kind, seed, fine) { const b = pile(), extra = yield* MAKE[kind](b, lots(seed), lots(seed + 77777), fine); return b.done(extra) } // facts: size | the light: x, y, z, radius | 1 if one can swim through the middle
export function goalForm(kind, seed, fine) { const g = growing(kind, seed, fine); let r; while (!(r = g.next()).done); return r.value }
