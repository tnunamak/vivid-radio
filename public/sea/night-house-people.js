// The people of the house. Each is a small skeleton that stands on its feet: a pose says where pelvis, feet and hands are and how the back bends; knees and
// elbows follow from that, so weight and contact are right by themselves. The mesh is hung on the joints in the vertex shader (one row of a table a pose).
// Room space in metres: x right, y up from the floor, z towards us. yaw 0 looks at us, and turns towards +x. "Left" is the person's own left.
export const JOINTS = 26, NP = 40
export const [PX, PY, PZ, YAW, TWIST, LEAN, SIDE, CURL, HYAW, HPIT, HROL, LFX, LFY, LFZ, RFX, RFY, RFZ, LHX, LHY, LHZ, RHX, RHY, RHZ, LEL, REL, LTOE, RTOE, FLARE, IX, IY, IZ, SIZE, HIP, HEMX, HEMZ, LYAW, RYAW] = Array(37).keys()
const {sin, cos, hypot, max, min, PI} = Math
const sat = x => max(0, min(1, x)), soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
export const bit = {skirt: 1, long: 2, bun: 4, hat: 8, cup: 16, rod: 32, slim: 64, iron: 128}

// torso of a pose: the frame of the chest, and its joints
const F = {f: [0, 0, 1], l: [1, 0, 0], u: [0, 1, 0], w: [0, 0, 0], c: [0, 0, 0], cl: [1, 0, 0], cf: [0, 0, 1], cu: [0, 1, 0]}
const norm = v => { const d = hypot(v[0], v[1], v[2]) || 1; v[0] /= d; v[1] /= d; v[2] /= d; return v }
function torso(p) { const s = p[SIZE], y = p[YAW], t = y + p[TWIST], {f, l, u, w, c, cl, cf, cu} = F
  f[0] = sin(y); f[1] = 0; f[2] = cos(y); l[0] = cos(y); l[1] = 0; l[2] = -sin(y)
  const a = p[LEAN], b = p[SIDE], a2 = a + p[CURL], b2 = b * 1.6
  for (let i = 0; i < 3; i++) { u[i] = (i === 1 ? cos(a) * cos(b) : 0) + f[i] * sin(a) + l[i] * sin(b); cu[i] = (i === 1 ? cos(a2) * cos(b2) : 0) + f[i] * sin(a2) + l[i] * sin(b2) }
  norm(u); norm(cu); for (let i = 0; i < 3; i++) { w[i] = p[PX + i] + u[i] * .19 * s; c[i] = w[i] + cu[i] * .29 * s }
  cl[0] = cos(t); cl[1] = 0; cl[2] = -sin(t); const d = cl[0] * cu[0] + cl[2] * cu[2]; for (let i = 0; i < 3; i++) cl[i] -= cu[i] * d; norm(cl)
  cf[0] = cl[1] * cu[2] - cl[2] * cu[1]; cf[1] = cl[2] * cu[0] - cl[0] * cu[2]; cf[2] = cl[0] * cu[1] - cl[1] * cu[0]; return F }
// ---- words to write a pose with
export const pose = (size = 1) => { const p = new Float32Array(NP); p[SIZE] = size; p[PY] = .93 * size; return p }
export function body(p, x, z, yaw, drop = 0, lean = 0, side = 0, curl = 0, twist = 0) { const s = p[SIZE]; p[PX] = x; p[PY] = .93 * s - drop * s; p[PZ] = z; p[YAW] = yaw; p[LEAN] = lean; p[SIDE] = side; p[CURL] = curl; p[TWIST] = twist; p[HYAW] = p[HPIT] = p[HROL] = p[LTOE] = p[RTOE] = p[HIP] = p[HEMX] = p[HEMZ] = p[LYAW] = p[RYAW] = 0; p[LEL] = p[REL] = .25; p[FLARE] = 1; return p }
export const head = (p, yaw, pitch, roll = 0) => { p[HYAW] = yaw; p[HPIT] = pitch; p[HROL] = roll }
// feet beside (x, z) in the person's own directions: left, forward, up
export function foot(p, right, l, f, up = 0, x = p[PX], z = p[PZ], yaw = p[YAW]) { const s = p[SIZE], at = right ? RFX : LFX, c = cos(yaw), n = sin(yaw); p[at] = x + (l * c + f * n) * s; p[at + 1] = (.075 + up) * s; p[at + 2] = z + (-l * n + f * c) * s }
// a hand in the frame of the chest: to the left, up, forward; or at a place in the room
export function hand(p, right, l, u, f, el = .25) { const t = torso(p), s = p[SIZE], at = right ? RHX : LHX; for (let i = 0; i < 3; i++) p[at + i] = t.c[i] + (t.cl[i] * l + t.cu[i] * u + t.cf[i] * f) * s; p[right ? REL : LEL] = el }
export function grasp(p, right, x, y, z, el = .25) { const at = right ? RHX : LHX; p[at] = x; p[at + 1] = y; p[at + 2] = z; p[right ? REL : LEL] = el }
export const between = (out, a, b, k) => { for (let i = 0; i < NP; i++) { let d = b[i] - a[i]; if (i === YAW) d -= 2 * PI * Math.round(d / (2 * PI)); out[i] = a[i] + d * k } return out } // yaw by the shortest way: a full turn in the dance is no turn at all, not a spin in one step

// ---- from a pose to joints
const A = [0, 0, 0], B = [0, 0, 0], pole = [0, 0, 0], fx = [0, 0, 0], ux = [0, 0, 0]
function bend(o, at, a, b, l1, l2, pole) { // two bones from a to b; the joint goes towards pole. writes joint at `at`, end at `at + 4`
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = hypot(dx, dy, dz) || 1e-4; const r = min(d, (l1 + l2) * .997), q = max(r, Math.abs(l1 - l2) * 1.02 + .01); dx /= d; dy /= d; dz /= d
  const e = (l1 * l1 - l2 * l2 + q * q) / (2 * q), h = Math.sqrt(max(0, l1 * l1 - e * e)); let k = pole[0] * dx + pole[1] * dy + pole[2] * dz, x = pole[0] - dx * k, y = pole[1] - dy * k, z = pole[2] - dz * k; const n = hypot(x, y, z) || 1
  o[at] = a[0] + dx * e + x / n * h; o[at + 1] = a[1] + dy * e + y / n * h; o[at + 2] = a[2] + dz * e + z / n * h; o[at + 4] = a[0] + dx * q; o[at + 5] = a[1] + dy * q; o[at + 6] = a[2] + dz * q }
export function solve(p, o, row) { const s = p[SIZE], t = torso(p), at = row * JOINTS * 4, put = (j, x, y, z) => { o[at + j * 4] = x; o[at + j * 4 + 1] = y; o[at + j * 4 + 2] = z }
  put(0, p[PX], p[PY], p[PZ]); o[at + 3] = s; put(1, t.w[0], t.w[1], t.w[2]); put(2, t.c[0], t.c[1], t.c[2]); const {cu, cl, cf, c} = t; put(3, c[0] + cu[0] * .075 * s, c[1] + cu[1] * .075 * s, c[2] + cu[2] * .075 * s)
  // head: its own turn, nod and tilt on top of the chest
  const hy = p[HYAW], hp = p[HPIT], hr = p[HROL], kid = s < .8 ? 1.30 : 1.09
  for (let i = 0; i < 3; i++) { const f = cf[i] * cos(hy) + cl[i] * sin(hy), l = cl[i] * cos(hy) - cf[i] * sin(hy); ux[i] = cu[i] * cos(hp) * cos(hr) + f * sin(hp) + l * sin(hr); fx[i] = f * cos(hp) - cu[i] * sin(hp) }
  norm(ux); norm(fx); for (let i = 0; i < 3; i++) o[at + 16 + i] = o[at + 12 + i] + ux[i] * .135 * s * kid; o[at + 19] = kid
  put(20, fx[0], fx[1], fx[2]); put(23, ux[0], ux[1], ux[2]); put(18, t.l[0], t.l[1], t.l[2]); put(19, cl[0], cl[1], cl[2])
  for (const right of [0, 1]) { const q = right ? -1 : 1, sh = right ? 8 : 5, hi = right ? 14 : 11, H = right ? RHX : LHX, T = right ? RFX : LFX, e = p[right ? REL : LEL], raise = sat((p[H + 1] - c[1]) / (.45 * s))
    for (let i = 0; i < 3; i++) { A[i] = c[i] + cl[i] * q * .172 * s + cu[i] * (-.015 + .05 * raise) * s; B[i] = p[H + i]; pole[i] = (i === 1 ? -1 + 1.3 * e : 0) + cl[i] * q * (.3 + .9 * e) - cf[i] * (.55 - .5 * e) }
    put(sh, A[0], A[1], A[2]); bend(o, at + (sh + 1) * 4, A, B, .275 * s, .255 * s, pole)
    for (let i = 0; i < 3; i++) { A[i] = p[PX + i] + t.l[i] * q * .09 * s - (i === 1 ? .03 * s - q * p[HIP] * s : 0); B[i] = p[T + i] }
    const fy = p[YAW] + p[right ? RYAW : LYAW] + q * .22; pole[0] = sin(fy); pole[1] = .05; pole[2] = cos(fy)
    put(hi, A[0], A[1], A[2]); bend(o, at + (hi + 1) * 4, A, B, .435 * s, .425 * s, pole); const to = p[right ? RTOE : LTOE]; put(right ? 22 : 21, sin(fy) * cos(to), -sin(to), cos(fy) * cos(to)) }
  // the hem hangs from the hips, over the knees, and trails behind a turn
  const k = at + 12 * 4, r = at + 15 * 4; const mx = (o[k] + o[r]) / 2, my = min(o[k + 1], o[r + 1]) - .13 * s, mz = (o[k + 2] + o[r + 2]) / 2, seat = sat((p[PY] - my) / (.5 * s)), wide = hypot(o[k] - o[r], o[k + 2] - o[r + 2])
  put(17, mix(mx, p[PX], .35) + p[HEMX], mix(my, p[PY] - .55 * s, .25), mix(mz, p[PZ], .35) + p[HEMZ]); o[at + 71] = p[FLARE] * (.205 + wide * .36) * (.85 + .15 * seat)
  put(24, p[IX], p[IY], p[IZ]) }

// ---- the mesh: rings of points, each between two joints (aJ: from, to, how far, next joint for the bend), and off the line by position (side, front, along)
export function figure(THREE, fine, tiny = false) { const pos = [], nor = [], J = [], P = [], ix = []
  const tube = (rings, sides, part, mask, cap = true) => { const n0 = pos.length / 3, S = rings.length
    rings.forEach(([a, b, t, c, rs, rf = rs, ox = 0, of = 0, al = 0], r) => { for (let i = 0; i < sides; i++) { const q = i / sides * PI * 2, x = cos(q), y = sin(q), prev = rings[max(0, r - 1)], next = rings[min(S - 1, r + 1)], sl = r === 0 ? -.8 : r === S - 1 ? .8 : (prev[4] - next[4]) * 2
      pos.push(ox + x * rs, of + y * rf, al); const d = hypot(x / max(rs, .01), y / max(rf, .01)) || 1; nor.push(x / max(rs, .01) / d, y / max(rf, .01) / d, sl); J.push(a, b, t, c); P.push(part, mask) }
      if (r) for (let i = 0; i < sides; i++) { const a = n0 + (r - 1) * sides + i, b = n0 + (r - 1) * sides + (i + 1) % sides; ix.push(a, b, a + sides, b, b + sides, a + sides) } })
    if (cap) for (const e of [0, S - 1]) for (let i = 1; i < sides - 1; i++) ix.push(n0 + e * sides, n0 + e * sides + i, n0 + e * sides + i + 1) }
  const done = () => { const g = new THREE.InstancedBufferGeometry(), f = (n, l, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(l), s)); f("position", pos, 3); f("normal", nor, 3); f("aJ", J, 4); f("aPart", P, 2); g.setIndex(ix); return g }
  if (tiny) { // for somebody smaller than some fifty pixels
    tube([[0, 1, -.5, -1, .10, .08], [0, 1, .3, -1, .145, .10], [1, 2, .75, -1, .166, .102], [2, 3, .7, -1, .06, .055]], 4, 2, 0, false)
    for (const [s, e, w] of [[5, 6, 7], [8, 9, 10]]) tube([[s, e, -.1, -1, .048], [s, e, 1, w, .042], [e, w, .9, -1, .032]], 3, 2, 0, false), tube([[e, w, .85, -1, .028], [e, w, 1.35, -1, .030]], 3, 0, 0, false)
    for (const [s, e, w, t] of [[11, 12, 13, 21], [14, 15, 16, 22]]) { tube([[s, e, 0, -1, .085], [s, e, 1, w, .055], [e, w, 1, -1, .042]], 3, 3, 0, false); tube([[w, w, 0, t, .046, .05, 0, -.01, -.06], [w, w, 0, t, .030, .03, 0, -.03, .17]], 3, 4, 0, false) }
    tube([0, .4, 1].map(t => [1, 17, .32 + .68 * t, -2, 1, .9]), 7, 3, bit.skirt, false); const ball = (rings, n, part, mask) => tube(rings.map(([y, rs, rf, of = 0]) => [4, 4, 0, -3, rs, rf, 0, of, y]), n, part, mask)
    ball([[-.13, .03, .035, .02], [-.02, .070, .086, .008], [.11, .045, .06, 0]], 5, 0, 0); ball([[-.05, .06, .05, -.05], [.05, .086, .092, -.02], [.14, .02, .03, -.01]], 5, 1, 0); ball([[.03, .085, .06, -.055], [-.26, .06, .03, -.06]], 4, 1, bit.long, false); ball([[.07, .13, .14, 0], [.09, .084, .096, 0], [.16, .07, .08, 0]], 4, 4, bit.hat, false)
    return done() }
  const a = fine ? 7 : 4, b = fine ? 12 : 6, h = fine ? 12 : 7
  // part: 0 skin, 1 hair, 2 above, 3 below, 4 shoe, 5 thing. mask: the bit that must be set for it to be there (negative: must not be)
  const T = fine ? [[0, 1, -.62, -1, .055, .05], [0, 1, -.42, -1, .125, .088], [0, 1, -.05, -1, .158, .108, 0, -.008], [0, 1, .45, -1, .140, .100], [0, 1, 1, 2, .118, .086, 0, .004], [1, 2, .4, -1, .140, .098, 0, .008], [1, 2, .72, -1, .165, .104, 0, .006], [1, 2, .93, -1, .168, .086], [2, 3, .25, -1, .110, .066], [2, 3, .8, -1, .056, .055]] : [[0, 1, -.5, -1, .09, .07], [0, 1, 0, -1, .155, .105], [0, 1, 1, 2, .118, .086], [1, 2, .75, -1, .166, .102], [2, 3, .1, -1, .135, .07], [2, 3, .9, -1, .05, .05]]
  tube(T, b, 2, 0); tube(fine ? [[2, 3, .6, -1, .054], [3, 4, .2, -1, .047], [3, 4, .7, -1, .050]] : [[2, 3, .6, -1, .05], [3, 4, .7, -1, .05]], a, 0, 0)
  for (const [s, e, w] of [[5, 6, 7], [8, 9, 10]]) { tube(fine ? [[s, e, -.19, -1, .034], [s, e, -.07, -1, .061], [s, e, .25, -1, .060], [s, e, .75, -1, .049], [s, e, 1, w, .045], [e, w, .3, -1, .046], [e, w, .8, -1, .035]] : [[s, e, -.1, -1, .046], [s, e, .4, -1, .05], [s, e, 1, w, .038], [e, w, .9, -1, .028]], a, 2, 0)
    tube(fine ? [[e, w, .76, -1, .024], [e, w, .96, -1, .024], [e, w, 1.12, -1, .038, .024], [e, w, 1.30, -1, .036, .020], [e, w, 1.46, -1, .016, .012]] : [[e, w, .85, -1, .024], [e, w, 1.15, -1, .036], [e, w, 1.42, -1, .015]], fine ? 6 : 4, 0, 0) }
  for (const [s, e, w, t] of [[11, 12, 13, 21], [14, 15, 16, 22]]) for (const slim of [0, 1]) { const k = slim ? .72 : 1, m = slim ? bit.slim : -bit.slim
    tube(fine ? [[s, e, -.1, -1, .078], [s, e, .15, -1, .088], [s, e, .6, -1, .068], [s, e, 1, w, .054 * (slim ? .9 : 1.08)], [e, w, .28, -1, .056 * k * 1.1], [e, w, .7, -1, .046 * k], [e, w, slim ? 1 : .98, -1, slim ? .030 : .055]] : [[s, e, 0, -1, .085], [s, e, 1, w, .055], [e, w, .95, -1, .045 * k]], a, slim ? 0 : 3, m) ; if (slim) continue
    tube([[w, w, 0, t, .035, .035, 0, 0, -.075], [w, w, 0, t, .042, .052, 0, -.008, -.03], [w, w, 0, t, .043, .042, 0, -.022, .06], [w, w, 0, t, .040, .026, 0, -.040, .13], [w, w, 0, t, .018, .014, 0, -.050, .185]], fine ? 6 : 4, 4, 0) }
  // skirt: t runs to the hem, and the shader widens it by the row's flare
  tube((fine ? [0, .16, .4, .65, .85, 1] : [0, .4, 1]).map(t => [1, 17, .32 + .68 * t, -2, 1, .9]), fine ? 20 : 9, 3, bit.skirt, false)
  // head in its own frame: side, front, up
  const ball = (rings, part, mask, n = h, form) => tube(rings.map(([y, rs, rf, of = 0]) => [4, 4, 0, -3, rs, rf, 0, of, y]), n, part, mask)
  ball(fine ? [[-.118, .018, .020, .050], [-.100, .040, .045, .036], [-.06, .058, .070, .016], [-.01, .070, .088, .006], [.04, .074, .094, 0], [.09, .062, .080, -.006], [.122, .03, .04, -.008]] : [[-.11, .03, .03, .03], [-.03, .068, .084, .008], [.06, .072, .09, 0], [.12, .03, .04, 0]], 0, 0)
  if (fine) ball([[-.038, .010, .012, .098], [-.026, .012, .018, .100], [.008, .006, .010, .088]], 0, 0, 5)
  ball(fine ? [[-.07, .050, .040, -.055], [-.02, .078, .062, -.045], [.03, .084, .085, -.022], [.075, .080, .094, -.010], [.112, .060, .072, -.010], [.138, .024, .03, -.012]] : [[-.05, .06, .05, -.05], [.04, .084, .09, -.02], [.135, .03, .03, -.01]], 1, 0)
  if (fine) ball([[.085, .018, .018, -.10], [.11, .044, .044, -.105], [.15, .050, .050, -.10], [.185, .022, .022, -.10]], 1, bit.bun, fine ? 8 : 4)
  ball(fine ? [[.03, .085, .06, -.055], [-.05, .090, .048, -.066], [-.14, .088, .040, -.068], [-.23, .070, .030, -.060], [-.28, .03, .016, -.055]] : [[.03, .085, .06, -.055], [-.26, .06, .03, -.06]], 1, bit.long, fine ? 9 : 5)
  ball(fine ? [[.066, .135, .145, 0], [.074, .130, .140, 0], [.078, .084, .096, -.006], [.15, .080, .088, -.006], [.168, .05, .06, -.006]] : [[.07, .13, .14, 0], [.08, .084, .096, 0], [.16, .07, .08, 0]], 4, bit.hat, fine ? 12 : 6)
  if (fine) { // things in the right hand; they stand upright in the room (next: -4) or reach from the hand to a place (-5)
  tube([[10, 10, 0, -4, .030, .030, 0, .0, -.045], [10, 10, 0, -4, .038, .038, 0, 0, -.02], [10, 10, 0, -4, .044, .044, 0, 0, .05], [10, 10, 0, -4, .036, .036, 0, 0, .05]], fine ? 9 : 4, 5, bit.cup)
  tube([[10, 24, -.12, -1, .007], [10, 24, 1, -1, .006]], 4, 5, bit.rod)
  tube([[10, 10, 0, -4, .10, .055, 0, 0, -.10], [10, 10, 0, -4, .09, .045, 0, 0, -.06], [10, 10, 0, -4, .02, .02, 0, 0, -.04], [10, 10, 0, -4, .016, .016, 0, 0, .0]], 6, 5, bit.iron) }
  return done() }

// ---- the dance. b counts beats; everybody does the same figure of eight beats, each with a body of their own
const ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
export const sway = b => { const k = Math.floor(b), f = b - k, s = k & 1 ? -1 : 1; return s * (1 - 2 * ease((f - .22) / .78)) } // the weight: on one foot at each beat, over to the other before the next
const feet = (p, b, x, z, yaw, wide, lift) => { const k = Math.floor(b), f = b - k, s = k & 1 ? -1 : 1 // going from side s to side -s: the far foot steps out first, the near one is drawn after
  for (const r of [0, 1]) { const q = r ? -1 : 1, out = q === s ? 0 : 1, go = out ? ease((f - .16) / .5) : ease((f - .46) / .54), from = q * .095 + s * wide * (q === s ? 1 : .62), to = q * .095 - s * wide * (q === s ? .62 : 1), up = sin(PI * go) * lift * (out ? 1 : .7)
    foot(p, r, mix(from, to, go), (out ? .03 : -.03) * sin(PI * go), up, x, z, yaw); p[r ? RTOE : LTOE] = .5 * sin(PI * go) + (out ? (1 - go) * .45 : go * .45); p[(r ? RFX : LFX) + 1] += (out ? 1 - go : go) * .045 * p[SIZE] } }
export function dance(p, b, x, z, face, who) { const s = p[SIZE], e = who.verve, m = who.mirror ? 1 : 0, c = b + m, ph = ((b % 8) + 8) % 8, turn = ease((ph - 5.9) / 2) * (ph > 5.9 ? 1 : 0), w = sway(c), late = sway(c - .16), later = sway(c - .3), dip = .5 + .5 * cos(2 * PI * (b - .04)), up = soft((ph - 2.6) / .8) * (1 - soft((ph - 6) / .7)), wide = .17 * e
  const yaw = face + (who.mirror ? -1 : 1) * turn * 2 * PI, spin = sin(PI * turn), hop = who.child ? max(0, sin(PI * 2 * (b - .3))) * .10 : 0
  body(p, x + cos(face) * w * wide * s * (1 - .5 * spin), z - sin(face) * w * wide * s, yaw + .22 * late, .035 + .075 * e * dip - hop, .05 + .05 * dip, -.10 * e * w, .05 * dip, -.34 * e * later)
  p[HIP] = -.022 * e * w; head(p, .18 * late - .15 * w, -.10 - .16 * up + .13 * dip, .16 * e * late); feet(p, c, x, z, mix(face, yaw, .999), wide * (1 - .55 * spin), .07 + .05 * e + hop)
  for (const r of [0, 1]) { const q = r ? -1 : 1, alt = q * late // low: bent arms that swing against the legs; high: both over the head, swaying; turning: wide open
    const ll = q * .20 - late * .05, lu = -.20 + .10 * alt + .05 * dip, lf = .24 + .17 * alt, hl = q * (.27 + .06 * dip) + .20 * later, hu = .43 - .06 * dip, hf = .10, tl = q * .46, tu = -.02 + .12 * sin(PI * turn) - .03 * q, tf = .10, l = mix(mix(ll, hl, up), tl, spin), u = mix(mix(lu, hu, up), tu, spin), f = mix(mix(lf, hf, up), tf, spin); hand(p, r, l, u * (.75 + .25 * e), f, mix(.35, .75, max(up, spin))) }
  p[FLARE] = 1 + .9 * spin + .12 * Math.abs(late - w); p[HEMX] = -.10 * (late - later) * cos(face) * s; p[HEMZ] = .05 * (late - later) * s; return p }
// two who hold each other: round one middle, hand in hand on one side, and every eighth beat one goes under the other's arm
export function pair(p, q, b, x, z, a0, close = .30) { const ph = ((b % 8) + 8) % 8, turn = ph > 5.6 ? ease((ph - 5.6) / 2) : 0, spin = sin(PI * turn), w = sway(b), late = sway(b - .18), dip = .5 + .5 * cos(2 * PI * (b - .04)), a = a0 + b * .30 + .16 * w, gap = close + .10 * spin
  const sx = sin(a), cz = cos(a), side = w * .11, hx = cz, hz = -sx
  const one = (o, d, other) => { const s = o[SIZE], cx = x + sx * gap * d + hx * side, cy = z + cz * gap * d + hz * side, yaw = a + (d > 0 ? PI : 0) + (d < 0 ? turn * 2 * PI : 0); body(o, cx, cy, yaw, .03 + .06 * dip, .02, -.07 * w * -d, .03, .12 * late * d); head(o, .22 * -d, .04 + .05 * dip, .13 * late); feet(o, d > 0 ? b : b + 1, x + sx * gap * d, z + cz * gap * d, yaw, .11, .07); o[FLARE] = 1 + (d < 0 ? .9 * spin : .1); o[HEMX] = -.06 * hx * (w - late); o[HEMZ] = -.06 * hz * (w - late) }
  one(p, 1); one(q, -1); const hi = min(p[SIZE], q[SIZE]), y = (1.30 + .07 * late) * mix(hi, 1, .3) + .62 * spin * hi, ox = x + hx * (.50 + side - .36 * spin), oz = z + hz * (.50 + side - .36 * spin)
  grasp(p, 1, ox, y, oz, .55); grasp(q, 0, ox, y - .02, oz, .55) // p looks back along a: its right is on +h
  const bx = x - hx * .13 + hx * side, by = 1.12, k = 1 - soft(spin * 1.6); grasp(p, 0, bx - sx * gap * .62 + 0, mix(1.05, by, k) * hi, z - hz * .13 - cz * gap * .62 + hz * side, .45); const t = [x - hx * .15 + sx * gap * .72 + hx * side, 1.36 * hi, z - hz * .15 + cz * gap * .72 + hz * side]
  if (k > .98) grasp(q, 1, t[0], t[1], t[2], .6); else { hand(q, 1, -.42, -.02, .12, .6); q[RHX] = mix(q[RHX], t[0], k); q[RHY] = mix(q[RHY], t[1], k); q[RHZ] = mix(q[RHZ], t[2], k) } }
