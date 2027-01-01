// The shapes of the far things. Each is one clean silhouette with the light behind it, and each is two things at once:
//   tree  a winter tree with the moon in its branches / a hand that holds the moon
//   wood  a wooded hill before the rising sun         / an eyelid with its lashes, and it opens
//   peak  a mountain                                  / a moth at rest, and it spreads
//   arch  an arch of stone                            / two swans with their heads together, and they raise their wings
//   tower    a tower with its lamp room  / a candle          cypress  a cypress                  / a feather
//   bridge   an old bridge with a gate   / a cat asleep      town     a town on a rock           / a crown
//   gorge    a gorge between two cliffs  / two faces, close  mast     a bridge hung on one mast  / a harp
//   mill     a windmill                  / a flower          dome     a pavilion                 / an umbrella
// Nothing is exchanged for anything else: every point has its place in both, and goes there slowly. `go` is the way a point takes in a straight
// line, `bone` = the two joints it hangs on and how much of the second. The light stands at z = -14, the one who arrives comes from +z. Metres.
const {sin, cos, abs, max, min, sqrt, PI, floor, hypot} = Math, TAU = PI * 2
const mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const part = (a, b) => { const x = sin(a * 12.9898 + b * 78.233 + 1.7) * 43758.5453; return x - floor(x) }
export const SHAPES = ["tree", "wood", "peak", "arch", "tower", "cypress", "bridge", "town", "gorge", "mast", "mill", "dome"], BONES = 17
export const SOLID = 0, SKIN = 1, WING = 2 // what it is made of: bark and bone | a soft lid | a wing that light comes through

function sheet() {
  const P = [], G = [], B = [], T = [], I = [], calm = [], own = [], work = []
  // Pieces are only noted down, and made one by one when somebody asks for them (farForm.slowly): a whole shape in one step would stop a phone's picture
  const later = f => { work.push(f) }
  /** A point: where it is, where it goes, its joints, and its tag: matter, two coordinates on it, and how much it melts into the dark: 0..1 always, 1..2 (that less one) only until it has changed. */
  const add = (p, g, b, t) => { P.push(...p); G.push(...g); B.push(...b); T.push(...t); return P.length / 3 - 1 }
  /** The same with the way it looks in the end, n: for what is one skin over several limbs. */
  const skin = (p, g, b, t, n) => { own.push([P.length, n]); return add(p, g, b, t) }
  const ground = ({a, b, to, toB = to, nu = 30, puff = 3, hi, lo}) => pane({a, b, toA: to, toB, nu, puff, toPuff: 0, melt: (u, v, p) => min(.995, max(ss(hi, lo, p[1]), ss(.55, 1, abs(u * 2 - 1))))})
  const quads = (from, nu, nv) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = from + i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1) } }
  // A limb along path(s), s 0..1 -> [x, y, z], as thick as r(s), and the same again for where it goes
  const limb = ({path, r, to, rTo = r, flat = 1, n = 16, m = 9, bone = () => [0, 0, 0], tag = SOLID, melt = () => 0, root, along = 1, off = [0, 0, 0]}) => later(() => {
    const at = (f, s) => { const [x, y, z = 0] = f(s); return [x, y, z] }, ring = (f, r, s, a) => { const p = at(f, s), q = at(f, min(1, s + .01)), o = at(f, max(0, s - .01)); let x = q[0] - o[0], y = q[1] - o[1], z = q[2] - o[2]; const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let ux = y, uy = -x; const k = hypot(ux, uy); if (k > 1e-4) { ux /= k; uy /= k } else { ux = 1; uy = 0 } // u lies in the picture, w looks out of it
      const wx = uy * z, wy = -ux * z, wz = ux * y - uy * x, c = cos(a) * r(s), d = sin(a) * r(s) * flat; return [p[0] + ux * c + wx * d, p[1] + uy * c + wy * d, p[2] + wz * d] }
    const from = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = i / n, a = j / m * TAU, p = ring(path, r, s, a), q = to ? ring(to, rTo, s, a) : root ?? p; add([p[0] + off[0], p[1] + off[1], p[2] + off[2]], [q[0] - p[0] - off[0], q[1] - p[1] - off[1], q[2] - p[2] - off[2]], bone(s), [tag, j / m * 6, s * along, melt(s, p)]) }
    quads(from, n, m) })
  // A piece cut out between two lines a(u) and b(u), and between which two it lies afterwards. puff: how far its middle stands out. even: over so many steps along it the light is evened out, or a fine profile would draw folds right across
  const pane = ({a, b, toA, toB, nu, nv = 5, puff = 0, toPuff = puff, z = 0, toZ = z, tag = SOLID + .5, melt = () => 0, bone = [0, 0, 0], along = 30, across = 6, even = 0}) => later(() => { const from = P.length / 3; if (even) calm.push([from, nu, nv, even])
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, e = sin(v * PI), A = a(u), B = b(u), C = toA(u), D = toB(u), q = [mix(A[0], B[0], v), mix(A[1], B[1], v), z + puff * e]; add(q, [mix(C[0], D[0], v) - q[0], mix(C[1], D[1], v) - q[1], toZ + toPuff * e - q[2]], bone, [tag, v * across, u * along, melt(u, v, q)]) }
    quads(from, nu, nv) })
  // Each point looks where its faces look: as it is, and, where `late` asks for it, rather as it will be. A face without width looks nowhere, and a point that looks nowhere would be a hole in the light: it looks at the one who comes.
  const looks = function* (k) { const n = P.length, N = new Float32Array(n), Q = k ? P.map((p, i) => p + k * G[i]) : P
    for (let i = 0; i < I.length; i += 3) { if (i % 1800 === 0) yield; const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z }
    yield
    for (let i = 0; i < n; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]); if (l > 1e-6) { N[i] /= l; N[i + 1] /= l; N[i + 2] /= l } else { N[i] = N[i + 1] = 0; N[i + 2] = 1 } }
    return N }
  const done = function* ({late = 0, ...more}) { for (const f of work) { const some = f(); if (some?.next) yield* some; yield }
    const N = yield* looks(0); if (late) { const M = yield* looks(1); yield; for (let i = 0; i < N.length; i += 3) { const turn = N[i] * M[i] + N[i + 1] * M[i + 1] + N[i + 2] * M[i + 2] < 0 ? -1 : 1, v = [0, 1, 2].map(k => mix(N[i + k] * turn, M[i + k], late)), l = hypot(...v); for (let k = 0; k < 3; k++) N[i + k] = l > .05 ? v[k] / l : M[i + k] } }
    for (const [i, n] of own) for (let k = 0; k < 3; k++) N[i + k] = n[k]
    for (const [from, nu, nv, wide] of calm) { const M = N.slice(); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const v = [0, 0, 0]; for (let e = max(0, i - wide); e <= min(nu, i + wide); e++) { const o = (from + e * (nv + 1) + j) * 3, face = M[o + 2] < 0 ? -1 : 1; for (let k = 0; k < 3; k++) v[k] += M[o + k] * face } const l = hypot(...v) || 1; for (let k = 0; k < 3; k++) N[(from + i * (nv + 1) + j) * 3 + k] = v[k] / l } }
    yield; return {position: new Float32Array(P), normal: N, go: new Float32Array(G), bone: new Float32Array(B), tag: new Float32Array(T), index: new Uint16Array(I), ...more} }
  return {add, skin, later, quads, limb, pane, ground, done}
}
const curve = (...K) => s => { const x = min(.99999, max(0, s)) * (K.length - 1), i = floor(x), f = x - i, a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)) }

// ---- the tree that is a hand. Joints: 0 arm, 1 + 3 f + j = joint j of finger f (4 = thumb)
const ROOTS = [[-7.0, 3.4, 0], [-2.9, 6.2, 0], [1.9, 7.3, 0], [6.5, 6.2, 0], [5.2, -7.6, 1.4]], LONG = [[7.6, 5.0, 4.4], [9.8, 7.0, 5.4], [10.8, 7.6, 5.7], [9.6, 6.6, 5.2], [9.6, 7.0, 5.2]], THICK = [1.85, 2.15, 2.3, 2.25, 2.6], LEAN = [-.30, -.10, .05, .20, .80], BOW = [.7, .5, .1, -.5, -.9], CURL = [3.0, 1.8, 1.2, 1.9, 1.6] // the little finger first, the thumb beside the first finger
const HAND = [0, 1, 2, 3, 4].map(f => { const d = [sin(LEAN[f]), cos(LEAN[f]), 0]; let p = ROOTS[f]; return LONG[f].map(l => { const at = p; p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2]]; return at }).concat([p]) })
/** Where the middle of finger f runs, q 0..1: a little bowed, and bent toward the one who comes. */
const inside = (f, q) => { const [a, , , b] = HAND[f], w = BOW[f] * sin(q * PI); return [mix(a[0], b[0], q) + cos(LEAN[f]) * w, mix(a[1], b[1], q) - sin(LEAN[f]) * w, a[2] + CURL[f] * q * q] }
// The hand is one skin over its bones: each bone a rod with two thicknesses, and where two are near each other the flesh flows together. [from, to, thick there, thick here, how flat]
const BONE = (() => { const all = []; let now = null; const limb = () => all.push(now = []), rod = (a, b, r, R = r, flat = 1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; now.push([a, d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2], r, R - r, flat]) }
  limb(); rod([-5, -64, -2], [-1.2, -42, 0], 7, 5.2, 1.15); rod([-1.2, -42, 0], [0, -24, 0], 5.2, 4.2, 1.15); rod([0, -24, 0], [0, -12, 0], 4.2, 3.7, 1.25)
  for (let f = 0; f < 4; f++) limb(), rod([mix(-2.4, 2.4, f / 3), -10, -.2], [ROOTS[f][0], ROOTS[f][1] - .6, -.1], 2.7, 2.55 - .08 * f)
  limb(); rod([-3.4, -8.5, .7], [-6.6, -.6, .7], 3.0, 2.7); limb(); rod([2.6, -9.5, .8], [7.4, -4.8, 1.9], 3.5, 3.7) // the two balls of the hand
  for (let f = 0; f < 5; f++) { const whole = LONG[f].reduce((a, b) => a + b), c = [0, LONG[f][0] / whole, (LONG[f][0] + LONG[f][1]) / whole, .955], R = THICK[f]; limb(); for (let j = 0; j < 3; j++) rod(inside(f, c[j]), inside(f, c[j + 1]), R * [1.06, .99, .90][j], R * [.99, .90, .74][j]) }
  return all })()
const flesh = (x, y, z) => { let d = 99; for (const limb of BONE) { let e = 99
  for (const o of limb) { const v = o[1], a = o[0], px = x - a[0], py = y - a[1], pz = z - a[2], t = min(1, max(0, (px * v[0] + py * v[1] + pz * v[2]) / o[2])), dx = px - v[0] * t, dy = py - v[1] * t, dz = (pz - v[2] * t) * o[5]; e = min(e, sqrt(dx * dx + dy * dy + dz * dz) - o[3] - o[4] * t) } // sqrt and not hypot: that one takes ten times as long, and a phone would stop for it
  if (e < d + 2) { const k = max(0, 1 - abs(e - d) / 2); d = min(d, e) - k * k * .5 } } return d }
const facing = (x, y, z) => { const e = .25, n = [flesh(x + e, y, z) - flesh(x - e, y, z), flesh(x, y + e, z) - flesh(x, y - e, z), flesh(x, y, z + e) - flesh(x, y, z - e)], l = hypot(...n) || 1; return n.map(v => v / l) }
function tree(seed) {
  const s = sheet(), r = n => part(seed, n)
  // A bough and what becomes of it: from its middle outward each point goes to the skin of the hand. What would have to go further than `reach` stays inside, where another bough brings the skin. Its ends dive in, so no rim is seen.
  const grown = ({from, r, to, reach, flat = 1, n, m, bone, off = [0, 0, 0], melt = () => 0}) => s.later(function* () { const first = []
    for (let i = 0; i <= n; i++) { const q = i / n, p = from(q), a = from(min(1, q + .01)), b = from(max(0, q - .01)), l = hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[1] - b[1]) / l, uy = -(a[0] - b[0]) / l, c = to(q), R = r(q), far = reach(q)
      for (let j = 0; j <= m; j++) { const w = j / m * TAU, C = cos(w), S = -sin(w), x = ux * C, y = uy * C, P0 = [p[0] + x * R + off[0], p[1] + y * R + off[1], p[2] + S * R * flat + off[2]]; let t = 0; for (let e = 0; e < 9 && t < far; e++) { const d = flesh(c[0] + x * t, c[1] + y * t, c[2] + S * t); t -= d; if (d > -.03) break } t = max(0, min(t, far))
        const Q = [c[0] + x * t, c[1] + y * t, c[2] + S * t], k = s.skin(P0, [Q[0] - P0[0], Q[1] - P0[1], Q[2] - P0[2]], bone(q), [.2, Q[0] * .5 + Q[2] * .2, Q[1], melt(Q)], t > .05 ? facing(...Q) : [x, y, S]); if (!i && !j) first.push(k) } yield }
    s.quads(first[0], n, m) })
  const arm = curve([-5, -62, -2], [-1.5, -44, 0], [0, -26, 0], [0, -14, 0], [0, -5, 0], [-.2, 3, 0], [-.3, 8.2, 0])
  grown({from: arm, to: arm, r: curve1([7.5, 4.6, 3.1, 2.7, 3.2, 4.4, 1.0]), reach: q => 13 * ss(1, .93, q), flat: .46, n: 42, m: 24, bone: () => [0, 0, 0], melt: p => min(.995, ss(-26, -58, p[1]))})
  for (let f = 0; f < 5; f++) { const off = [[4.2, -3.5, 0], [1.5, -3.2, 0], [-1.4, -3.2, 0], [-4.0, -3.5, 0], [-6.0, -3.0, 0]][f], J = HAND[f], whole = LONG[f].reduce((a, b) => a + b), cut = [LONG[f][0] / whole, (LONG[f][0] + LONG[f][1]) / whole], R = THICK[f], b0 = 1 + f * 3, d = [sin(LEAN[f]), cos(LEAN[f])], root = f === 4 ? .34 : .14
    const at = q => [mix(J[0][0], J[3][0], q) - d[0] * 1.5 * (1 - q), mix(J[0][1], J[3][1], q) - d[1] * 1.5 * (1 - q), J[0][2]], bone = q => q < root ? [0, b0, ss(0, root, q)] : q < cut[0] - .09 ? [b0, b0, 0] : q < cut[0] + .09 ? [b0, b0 + 1, ss(-.09, .09, q - cut[0])] : q < cut[1] - .09 ? [b0 + 1, b0 + 1, 0] : [b0 + 1, b0 + 2, ss(-.09, .09, q - cut[1])]
    grown({off, from: at, to: q => inside(f, q), r: q => mix(1.55, .55, q) * (q > .97 ? .3 : 1), reach: q => R * mix(2.4, 1.25, ss(0, .3, q)) * ss(-.02, .07, q), n: 28, m: 12, bone})
    // Its twigs: they go back into the finger they grew from
    for (let i = 0; i < 11; i++) { const q = .16 + .84 * (i + .5 * r(f * 40 + i)) / 11, o = at(min(q, .985)), home = inside(f, min(q, .95)), w = (i % 2 * 2 - 1) * (i === 10 ? .15 : 1), a = LEAN[f] + w * mix(.42, .95, r(f * 40 + i + 11)), l = mix(11, 19, r(f * 40 + i + 21)) * (1.15 - .5 * q), z = (r(f * 40 + i + 31) - .5) * 7, bend = (r(f * 40 + i + 41) - .5) * .9, tip = [o[0] + sin(a) * l, o[1] + cos(a) * l, z], mid = [o[0] + sin(a + bend) * l * .5, o[1] + cos(a + bend) * l * .5, z * .4], b = bone(min(q, .99)), twig = curve(o, mid, tip)
      s.limb({off, path: twig, r: k => mix(.74, .08, k) * (1.2 - .4 * q), n: 6, m: 4, bone: () => b, root: home, along: l})
      for (const e of [.3, .52, .74]) { const u = twig(e), y = a + (e < .6 ? -1 : 1) * w * .75, m = l * mix(.30, .5, r(f * 40 + i + e * 99)); s.limb({off, path: curve(u, [u[0] + sin(y) * m * .5, u[1] + cos(y) * m * .5 + .4, u[2]], [u[0] + sin(y + .25 * w) * m, u[1] + cos(y + .25 * w) * m, u[2]]), r: k => mix(.34, .06, k), n: 4, m: 3, bone: () => b, root: home, along: m}) } } }
  return s.done({light: [10, 40, -14, 13], rises: [3, 20, -14, 12], size: 46, slim: .66})
}
function curve1(K) { return s => { const x = min(.9999, max(0, s)) * (K.length - 1), i = floor(x), f = x - i; return mix(K[i], K[i + 1], f * f * (3 - 2 * f)) } }

// ---- the wood that is an eyelid
const W = 37, arc = x => max(0, 1 - (x / W) ** 2)
function wood(seed) {
  const s = sheet(), r = n => part(seed, n), crest = x => 8.5 * arc(x) ** .9 + .7 * sin(x * .23 + 1) * arc(x) - 2, top = x => 12.2 * arc(x * .985 + .6) ** .72 - 3, low = x => -11 * arc(x) ** .85 - 2, nu = 56
  // the hill below is the lower lid; the upper lid lies folded behind its crest
  { const nv = 14, from = s.add([0, 0, 0], [0, 0, 0], [0, 0, 0], [SKIN, 0, 0, 1]) + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const x = (i / nu * 2 - 1) * W * 1.5, v = j / nv, c = abs(x) < W ? crest(x) : -2 - (abs(x) - W) * .30, l = abs(x) < W ? low(x) : c, y = c - v * v * 62, z = 7 * sin(min(1, v * 2.2) * PI / 2) * (.3 + .7 * arc(x * .7)) - 2; s.add([x, y, z], [0, (l - c) * (1 - v * .55), 1.5 * (1 - v) * arc(x)], [0, 0, 0], [SKIN, x * .5, v * 20, min(.995, ss(.60, .98, v) + ss(W * .92, W * 1.46, abs(x)))]) } s.quads(from, nu, nv) }
  { const nv = 8, from = s.add([0, 0, 0], [0, 0, 0], [0, 0, 0], [SKIN, 0, 0, 1]) + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const x = (i / nu * 2 - 1) * W, v = j / nv, c = crest(x) - .8 - v * 1.5, y = top(x) + v * (3 + 11 * arc(x)), z = -2.5 + 5 * sin(v * 2.4) * arc(x); s.add([x, c, -3], [0, y - c, z + 3], [0, 0, 0], [SKIN, x * .5, 24 + v * 9, 0]) } s.quads(from, nu, nv) }
  const n = 31; for (let i = 0; i < n; i++) { const x = ((i + .5 + .5 * (r(i) - .5)) / n * 2 - 1) * W * .94, tall = mix(4.2, 9.5, r(i + 50)) * (.45 + .55 * arc(x)), fat = tall * mix(.13, .20, r(i + 90)), o = [x, crest(x) - 1, -3], e = [x, top(x) + .4, -1.5], out = x / W, l = (7 + 6.5 * arc(x)) * mix(.85, 1.1, r(i + 130))
    s.limb({path: k => [o[0], o[1] + k * tall, o[2]], r: k => fat * (k < .12 ? .22 : 1.25 * sqrt(max(0, 1 - ((k - .30) / .72) ** 2)) * (1 - .35 * k)) + .02, to: k => [e[0] + out * l * (.35 * k + .55 * k * k), e[1] + l * (1.05 * k - .30 * k * k * (.5 + abs(out))), e[2] + 5 * k - 3 * k * k], rTo: k => .62 * (1 - k) ** .8 + .03, n: 12, m: 7, along: tall}) }
  return s.done({light: [0, -1, -14, 14.5], rises: [0, 1, -14, 15], size: 44, eye: true})
}

// ---- the mountain that is a moth. Joints: 0 body, 1 2 upper wings, 3 4 lower wings
export const WINGS = [[2.2, 8.5, 0], [-2.2, 8.5, 0], [2, 1, -1], [-2, 1, -1]]
export const SHUT = [-1.32, -.50] // how far its wings are folded down
function peak(seed) {
  const s = sheet(), r = n => part(seed, n), nu = 44, nv = 18
  const upper = [curve([0, .3, 0], [12, 8.5, 0], [26, 16.5, 0], [39, 21, 0], [47, 19, 0]), curve([0, -.3, 0], [9, -7.5, 0], [22, -10, 0], [34, -7, 0], [47, 18, 0])], lower = [curve([0, 2, 0], [10, 3.5, 0], [20, 2.5, 0], [28.5, -5, 0], [29, -17, 0]), curve([0, -3, 0], [4, -14, 0], [11, -27, 0], [20, -32, 0], [29, -17.6, 0])]
  for (let w = 0; w < 4; w++) { const [a, b] = w < 2 ? upper : lower, m = w % 2 ? -1 : 1, O = WINGS[w]; const from = s.add([0, 0, 0], [0, 0, 0], [0, 0, 0], [WING, 0, 0, 1]) + 1
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = a(u), q = b(u), hem = (w < 2 ? .9 : 1.3) * ss(.6, 1, v) * ss(.25, .6, u) * sin(u * 34), x = mix(p[0], q[0], v), y = mix(p[1], q[1], v) + hem, z = 2.2 * sin(v * PI) * sin(u * 2.6) - .5 * v + (w < 2 ? .8 : -.6); const shut = O[1] + y * cos(SHUT[w < 2 ? 0 : 1]) + x * sin(SHUT[w < 2 ? 0 : 1]); s.add([O[0] + m * x, O[1] + y, O[2] + z], [0, 0, 0], [w + 1, w + 1, 0], [WING + (w < 2 ? .1 : .6), u, v, 1.01 + .98 * ss(-8, -30, shut)]) } s.quads(from, nu, nv) }
  s.limb({path: curve([0, -22, 0], [0, -15, 0], [0, -8, 0], [0, -1, 0], [0, 4, 0], [0, 8.3, 0]), r: curve1([.3, 1.2, 1.6, 2, 1.5, .1]), to: curve([0, -17, 0], [0, -8, .8], [0, 0, 1.2], [0, 7, 1.4], [0, 12, 1], [0, 15.5, .6]), rTo: curve1([.4, 2.4, 3.0, 4.3, 3.1, .3]), n: 30, m: 14, along: 32})
  for (const m of [-1, 1]) { const shut = curve([m * .4, 6, -1], [m * .8, 4, -1], [m * .8, 1, -1], [m * .5, -2, -1]), open = curve([m * 1, 14, 1], [m * 5, 21, 1], [m * 11, 26.5, .5], [m * 17, 28, 0]); s.limb({path: shut, to: open, r: k => .42 * (1 - .8 * k), n: 16, m: 5, along: 18})
    for (let i = 1; i < 15; i++) { const k = i / 15, a = shut(k), b = open(k), l = 3.2 * sin(k * PI) ** .7; for (const e of [-1, 1]) s.limb({path: q => [a[0], a[1] - q * .6, a[2] + .1], to: q => [b[0] + q * l * (.5 * m + .55 * e * -m), b[1] + q * l * (.35 + .62 * e), b[2]], r: k => .14 * (1 - k) + .02, n: 2, m: 3, along: 2}) } }
  return s.done({light: [0, 7, -14, 12], rises: [15, 9, -14, 7], size: 48})
}

// ---- the arch that is two swans
function arch(seed) {
  const s = sheet()
  for (const m of [-1, 1]) { const side = f => k => { const p = f(k); return [p[0] * m, p[1], p[2]] }
    const bow = curve([30, -46, 0], [28.5, -32, 0], [26.5, -18, 0], [24, -5, .5], [20, 8, 1], [13, 18, 1], [5.8, 20.5, .6], [1.9, 18.2, .3]), up = curve([31, -24, 0], [25.5, -23, 0], [20.6, -17.5, .5], [19.4, -9, .8], [22.5, 0, 1], [23.6, 9, 1], [19.5, 15.2, .6], [14.6, 14.2, .3])
    s.limb({path: side(bow), r: curve1([9.5, 8.2, 6.6, 4.9, 3.7, 3.0, 2.6, 2.6]), to: side(up), rTo: curve1([6, 6.5, 4.6, 2.9, 2.2, 1.9, 1.9, 2.5]), tag: SOLID + .5, n: 54, m: 14, along: 80, melt: (k, p) => 1.01 + .98 * ss(-16, -44, p[1])})
    const H = bow(1), U = up(1) // the head, and the bill
    s.limb({path: side(curve([H[0] + 1.6, H[1] + 1.2, .3], [H[0], H[1], .3], [H[0] - .7, H[1] - 2.2, .2], [H[0] - 1.1, H[1] - 4, 0], [H[0] - 1.3, H[1] - 6, 0])), r: curve1([1.2, 2.5, 1.9, 1.2, .2]), to: side(curve([U[0] + 1.8, U[1] + .5, .3], [U[0], U[1], .3], [U[0] - 2.6, U[1] - 1.3, .2], [U[0] - 5, U[1] - 2.7, 0], [U[0] - 7.4, U[1] - 3.9, 0])), rTo: curve1([1.4, 2.75, 1.9, 1.15, .25]), tag: SOLID + .5, n: 22, m: 10, along: 14})
    // the body, which the foot of the arch was, and the tail
    s.limb({path: side(curve([26, -20, -.5], [27, -27, -.5], [28, -33, -.5], [29, -39, -.5], [30, -44, -.5])), r: curve1([2, 5, 6, 6, 2]), to: side(curve([19, -21, -.5], [25, -25, -.5], [33, -26, -.5], [42, -22.5, -.5], [50, -16, -.5])), rTo: curve1([2.5, 8.6, 9.4, 5.6, .3]), tag: SOLID + .5, n: 30, m: 14, along: 40, melt: (k, p) => 1.01 + .98 * ss(-16, -44, p[1])})
    for (let i = 0; i < 15; i++) { const k = i / 14, o = bow(mix(.34, .12, k)), e = [mix(25, 38, k), mix(-19, -22, k)], l = 33 * (1 - .50 * k) * (1 - .25 * (1 - k) ** 4), a = mix(.05, 1.30, k ** .9); s.limb({path: q => [m * (o[0] + q * 1.5), o[1] - q * 9, -2], to: q => [m * (e[0] + sin(a + .35 * q) * l * q), e[1] + cos(a + .35 * q) * l * q, -2.5 - k], r: q => .7 * sqrt(max(.001, 1 - q ** 6)), rTo: q => mix(1.25, 2.15, sin(q * 2.6)) * sqrt(max(.001, 1 - q ** 7)), flat: .16, n: 14, m: 6, tag: WING + .95, along: 1, melt: () => 1.01}) } } // and the wing it lifts
  return s.done({light: [0, 1, -14, 11], rises: [0, -1, -14, 11], size: 46})
}
// What the later ones are cut with: a line through points that keeps its corners, and a smooth one. The ground that one stands on is always half in the haze (`ground`), and it draws
// together into the other: haze that only goes with the change would show the cut edge below it half way.
const line = (...K) => s => { const x = min(.99999, max(0, s)) * (K.length - 1), i = floor(x); return [0, 1, 2].map(k => mix(K[i][k] ?? 0, K[i + 1][k] ?? 0, x - i)) }
const bend = (...K) => curve(...K.map(k => [k[0], k[1], k[2] ?? 0])), fade = (hi, lo, i = 1) => (_, p) => min(.995, ss(hi, lo, p[i])), GLOW = WING + .95
const tip = k => sqrt(max(.0004, 1 - k ** 6))

// ---- the tower that is a candle
function tower() {
  const s = sheet()
  s.ground({a: u => [mix(-40, 40, u), -37 + 15 * Math.exp(-(((u - .5) * 5.2) ** 2)) + 1.2 * sin(u * 19)], b: u => [mix(-46, 46, u), -66], to: u => [mix(-8, 8, u), -24.5], toB: u => [mix(-8, 8, u), -26], nu: 40, hi: -33, lo: -58})
  s.pane({a: u => [mix(-5, 5, u), -27], b: u => [mix(-5, 5, u), -29], toA: u => [mix(-18, 18, u), -23.5 + 5 * abs(u * 2 - 1) ** 3], toB: u => [mix(-15, 15, u), -24.5 - 3.5 * sqrt(max(0, 1 - (u * 2 - 1) ** 2))], nu: 30, puff: 2, toPuff: 7})
  s.limb({path: line([0, -28], [0, 14]), r: curve1([5.8, 4.9, 4.3, 3.9, 3.7]), to: line([0, -24], [0, 1]), rTo: curve1([6.9, 6.6, 6.5, 6.5, 6.6]), n: 20, m: 16, tag: SOLID + .5, along: 40})
  s.limb({path: line([0, 13.4], [0, 16]), r: curve1([3.4, 5.6, 5.6, 5.4]), to: line([0, -.6], [0, 2]), rTo: curve1([6.6, 7.1, 7.0, 5.2]), n: 6, m: 16, tag: SOLID + .5, along: 4})
  for (const [x, y, l, w] of [[-6.1, 1, 12, 1.5], [-3.2, 0, 7, 1.3], [2.4, 0, 15, 1.5], [6.2, 1, 7.5, 1.4]]) s.limb({path: k => [x * .5, 13 - k * 3, 1], r: () => .2, to: k => [x, y - k * l, 1.5 + 2 * (1 - abs(x) / 7)], rTo: k => w * (.75 + .6 * k * k) * tip(k), n: 10, m: 7, tag: SOLID + .5, along: l}) // where the wax ran down
  s.limb({path: line([0, 15], [0, 21]), r: () => 2.5, to: line([0, .5], [0, 8]), rTo: curve1([.5, .45, .35]), n: 4, m: 10, tag: SOLID + .5, along: 6})
  s.limb({path: line([0, 20.6], [0, 31]), r: curve1([4.1, 3.4, 2.4, 1.2, .5, .1]), to: bend([0, 5.2], [.2, 11], [-.3, 17], [.3, 23], [-.2, 29]), rTo: curve1([.5, 4.0, 4.9, 3.5, 1.7, .06]), n: 24, m: 12, tag: GLOW, along: 5, bone: q => [0, 1, q]}) // above 1 it is fire (far-skin.js): blue at its foot, then warm
  s.limb({path: k => [3 * cos(k * TAU), -27 + 2 * sin(k * TAU)], r: () => .3, to: k => [21.4 - 5.4 * cos(k * TAU), -19 + 5.4 * sin(k * TAU), 0], rTo: () => 1.15, n: 26, m: 7, tag: SOLID + .5, along: 30}) // the ring to carry it by
  return s.done({late: .8, light: [0, 15, -14, 12.5], rises: [0, 18.5, -14, 9], size: 40, sway: [[[0, 5, 0], .05, 2.3]]})
}
// ---- the cypress that is a feather
function cypress(seed) {
  const s = sheet(), r = n => part(seed, n), S = bend([-17, -33], [-12.5, -21], [-7, -7], [-.5, 7], [7.5, 19], [18, 29]), wide = q => sin(min(1, q * 1.18 + .06) ** .62 * PI) ** .7, N = 42
  s.ground({a: u => [mix(-44, 44, u), -33 + 4.5 * Math.exp(-(((u - .5) * 4) ** 2))], b: u => [mix(-48, 48, u), -66], to: u => S(.04 * (1 - u)), nu: 24, hi: -35, lo: -58})
  s.limb({path: line([0, -33], [0, 30]), r: curve1([1.7, 1.5, 1.2, .8, .3]), to: S, rTo: curve1([.5, .8, .65, .45, .1]), n: 40, m: 7, tag: SOLID + .5, along: 60})
  for (const m of [-1, 1]) for (let i = 0; i < N; i++) { const k = i / (N - 1), q = mix(.17, .985, k), o = S(q), e = S(q + .012), f = S(q - .012), t = Math.atan2(e[0] - f[0], e[1] - f[1]), soft = k < .14, slit = (m > 0 ? [.34, .70] : [.52]).reduce((d, x) => d + .30 * ss(x - .10, x, k) * (k < x ? 1 : 0), 0), a = t + m * (mix(1.05, .36, k ** 1.5) + slit), l = (m > 0 ? 12 : 9.2) * mix(.62, 1, ss(0, .28, k)) * mix(1, .32, k ** 3) * (soft ? .8 + .5 * r(i) : 1), y = mix(-27, 27, k), w = 7.4 * wide(k) * (.90 + .2 * r(i + 60))
    s.limb({path: bend([0, y - 3], [m * w * .8, y + 1.5], [m * w * .92, y + 7]), r: c => mix(1.5, .2, c), to: c => [o[0] + sin(a - m * .28 * c) * l * c, o[1] + cos(a - m * .28 * c) * l * c - (soft ? 3 * c * c : 0), .6 * sin(c * PI)], rTo: c => (soft ? .28 : .98) * tip(c), flat: .3, n: 7, m: 5, tag: GLOW, along: 1, bone: () => [0, 1, .5 * k]}) }
  return s.done({late: .8, light: [5, 8, -14, 14], rises: [11, 9, -14, 11], size: 42, sway: [[[-17, -33, 0], .05, .6]]})
}
// ---- the bridge that is a cat asleep
function bridge() {
  const s = sheet(), deck = x => 3 + 6.5 * (1 - (x / 46) ** 2), z = .88, near = f => k => f(k).map((x, i) => i < 2 ? x * z - (i ? 1 : 1.5) : x)
  s.pane({a: u => [mix(-20, 46, u), deck(mix(-20, 46, u))], b: u => [mix(-20, 46, u), deck(mix(-20, 46, u)) - 4.6], toA: near(bend([-22, 1], [-14, 8], [-3, 15], [9, 18], [21, 15.5], [30, 8], [34, -2], [33, -12], [28, -17])), toB: near(u => [mix(-20, 28, u), -17.5]), nu: 40, puff: 1.5, toPuff: 7})
  for (const [x, w] of [[-16, 1], [4, 1.1], [24, 1], [43, .8]]) { const e = mix(-10, 22, (x + 16) / 59); s.limb({path: line([x, -46], [x, deck(x) - 2]), r: k => w * (3.1 + 6.6 * ss(.66, 1, k) ** 1.6), to: near(line([e, -15], [e, -4])), rTo: () => 2, n: 20, m: 9, tag: SOLID + .5, along: 40, melt: fade(-20, -42)}) }
  s.limb({path: line([-25, -4], [-25, 17.2]), r: () => 6.4, to: near(line([-22, -17.3], [-22, 6.5])), rTo: k => .4 + 11.2 * max(0, 1 - (k * 2 - 1) ** 2) ** .44, flat: .6, n: 30, m: 14, tag: SOLID + .5, along: 40}) // the gate at its end, and the head
  s.limb({path: line([-25, -46], [-25, -3]), r: () => 6.4, to: near(line([-22, -10], [-22, -4])), rTo: () => 4, flat: .6, n: 14, m: 12, tag: SOLID + .5, along: 40, melt: fade(-20, -42)})
  for (const m of [-1, 1]) s.limb({path: line([-25 + m * 4.2, 16], [-25 + m * 4.2, 25]), r: curve1([2.9, 2.9, 1.6, .1]), to: near(bend([-22 + m * 5.4, 0], [-22 + m * 7.2, 6.5], [-22 + m * 8.8, 12.6])), rTo: curve1([4.6, 3.7, 2, .15]), flat: .5, n: 12, m: 9, tag: SOLID + .5, along: 9})
  s.limb({path: line([-66, 1.5], [-30, 4.5]), r: () => 2.3, to: near(bend([-37, -15.2], [-33, -16], [-22, -16], [-8, -15.5])), rTo: curve1([.2, 2.5, 2.9, 2.9, 2.8, 2]), n: 18, m: 9, tag: SOLID + .5, along: 30, melt: (_, p) => 1.01 + .98 * ss(-46, -62, p[0])})
  s.limb({path: line([44, 1.5], [68, -2]), r: () => 2.3, to: near(bend([27, -13], [37, -16], [46, -13.5], [49.5, -6], [45, -.5], [40.5, -3])), rTo: curve1([3, 2.9, 2.6, 2.4, 2.1, 1.6, .1]), n: 30, m: 9, tag: SOLID + .5, along: 40, melt: (_, p) => 1.01 + .98 * ss(50, 64, p[0]), bone: q => [0, 1, ss(.2, 1, q)]}) // the way on, and the tail
  return s.done({late: .8, light: [17, 14, -14, 13], rises: [14, -7, -14, 11], size: 46, sway: [[[32, -14, 0], .10, .7]]})
}
// ---- the town that is a crown
function town(seed) {
  const s = sheet(), r = n => part(seed, n), base = x => 9 * (1 - (x / 42) ** 2) - 9, roofs = u => { const x = mix(-33, 33, u), c = u * 12, i = floor(c), f = c - i; return [x, base(x) + 2 + 5 * r(i) + 3.5 * (1 - abs(f * 2 - 1))] }, oval = x => sqrt(max(0, 1 - (x / 30) ** 2))
  s.pane({a: roofs, b: u => [mix(-36, 36, u), -19], toA: u => { const x = mix(-28.6, 28.6, u); return [x, 1 - 4 * oval(x)] }, toB: u => { const x = mix(-24.5, 24.5, u); return [x, -13 - 4.5 * oval(x * 1.1)] }, nu: 72, nv: 6, puff: 2, toPuff: 4})
  s.ground({a: u => [mix(-35.5, 35.5, u), -17], b: u => [mix(-48, 48, u), -60], to: u => [mix(-20, 20, u), -12], toB: u => [mix(-20, 20, u), -13.5], hi: -17, lo: -44})
  for (const [d, h, w] of [[-70, 21, 1], [-35, 27, 1], [0, 36, 1.25], [35, 29, 1], [70, 19, 1], [-162, 23, .8], [162, 31, .8]]) { const a = d * PI / 180, x = 27 * sin(a), c = cos(a), back = c < 0, X = back ? d / 10.5 : 30 * sin(a), y = -4 * c, z = back ? -5 : 3, l = back ? 20 : d ? 19 : 23, low = back ? y - 9 : y - 3, o = base(X) - 3, out = k => x * (.89 + .27 * k)
    s.limb({path: k => [X, mix(o, h - 8, k), z], r: k => w * (k < .70 ? 1.9 : 2.9 * (1 - (k - .70) / .30) + .06), to: k => [out(k), low + (l + 2) * k, z], rTo: k => mix(back ? 5 : 8.2 * mix(.42, 1, c), .7, k ** .7), flat: .3, n: 24, m: 9, tag: SOLID + .5, along: 24})
    s.limb({path: k => [X, h - 9 + 2 * k, z], r: () => .1, to: k => [out(1), low + l + 1.4 + 4.2 * k, z], rTo: k => 2.1 * sqrt(max(.001, 1 - (k * 2 - 1) ** 2)), n: 10, m: 10, tag: GLOW, along: .9}) }
  return s.done({late: .8, light: [0, 9, -14, 13], rises: [-15, 15, -14, 11], size: 44})
}
// ---- the gorge that is two faces
const FACE = [[-9, 24], [-5.6, 20], [-3.6, 16], [-3.2, 12], [-3.5, 9.3], [-3.4, 7.6], [-5.0, 5.4], [-4.0, 3], [-2.2, .6], [-.3, -1.8], [-.9, -3.1], [-3.3, -3.7], [-3.1, -4.6], [-1.7, -5.7], [-2.1, -6.6], [-3.3, -7.0], [-2.1, -7.8], [-2.3, -9], [-4.3, -10.3], [-3.3, -12.4], [-4.2, -14.6], [-8.4, -16], [-13, -17.6], [-14.3, -22], [-13.4, -28], [-10, -35], [-8, -46]]
const BACK = [[-13, 26.5], [-20, 28], [-28, 25.5], [-33.5, 20], [-35.5, 13], [-38, 9], [-43, 7], [-45.5, 1.5], [-43, -4.5], [-37, -5.5], [-31, -7], [-28, -13], [-29, -20], [-38, -25], [-50, -30], [-64, -46]] // her hair is up
const BACK2 = [[-11, 28], [-19, 30], [-28, 27], [-34, 20], [-36, 11], [-34.5, 3], [-32, -4], [-30.5, -9], [-29.5, -15], [-31, -21], [-40, -25], [-51, -29], [-60, -35], [-66, -46]]
function gorge(seed) {
  const s = sheet(), r = n => part(seed, n)
  for (const m of [-1, 1]) { const h = m < 0 ? 0 : -3, size = m < 0 ? 1 : .94, side = f => u => { const p = f(u); return [-m * p[0] * size + m * .9, p[1] * size + h, 0] }, top = m < 0 ? 23 : 17
    s.pane({a: u => [m * (8 + 3.5 * u * u + 1.5 * sin(u * 17 + m) * ss(0, .1, u) + 2 * part(7, floor(u * 9))), mix(top, -50, u)], b: u => [m * mix(34, 66, sqrt(u)), mix(top + 3 - 5 * (m > 0), -50, u ** 1.3)], toA: side(bend(...FACE)), toB: side(bend(...(m < 0 ? BACK : BACK2))), nu: 104, nv: 12, puff: 5, toPuff: 7, even: 30, along: 4, across: 1, melt: (u, v) => min(.995, max(ss(.86, .99, u), ss(.62, .96, u) * ss(.25, .9, v)))})
    for (let i = 0; i < 7; i++) { const x = m * (13 + i * 3.1 + 2 * r(i + m * 9)), y = top + 1 + i * .3 - 4 * (m > 0) * i / 7, l = 5 + 4 * r(i + 20), lash = i < 3, c = side(() => [-4.9 + .25 * i, 5.3 - i * .45])(0) // small firs above, and the lashes of an eye that is closed
      s.limb({path: k => [x, y - 2 + (l + 2) * k, 0], r: k => 1.5 * (1 - k) + .05, to: k => lash ? [c[0] - m * 2.3 * k, c[1] - 1.5 * k + 1.1 * k * k, 1] : [m * (16 + i + k), 4, 0], rTo: k => lash ? .15 * (1 - k) + .03 : .5, n: 6, m: 5, tag: SOLID + .5, along: l}) } }
  return s.done({late: .8, light: [0, 8, -14, 12], rises: [0, -3, -14, 10], size: 48})
}
// ---- the bridge on one mast that is a harp
function mast() {
  const s = sheet(), N = 14, foot = [-15, -27], top = [-19, 25], from = k => [mix(-22, -18.6, k), mix(-14, 29, k)], neck = bend([-18, 23], [-11, 24.5], [-3, 20], [5, 15.5], [13, 16.5], [20, 21.5]), board = line([-13, -25], [19.5, 19])
  s.limb({path: line([-25, -52], [-21.5, -13]), r: curve1([3.6, 2.8]), to: line([-16, -25], [-16, -21]), rTo: () => 1.6, n: 12, m: 10, tag: SOLID + .5, along: 30, melt: fade(-16, -42)})
  s.limb({path: line([-21.6, -14], [-18, 31]), r: curve1([2.8, 2.6, 2.2, 1.7, 1.1]), to: bend([-14, -29], [-16.5, -14], [-18, 2], [-18.5, 15], [-18.5, 28]), rTo: curve1([2.6, 1.9, 1.7, 1.8, 2.5]), n: 26, m: 12, tag: SOLID + .5, along: 50})
  s.limb({path: line([-20, -13.5], [62, -13.5]), r: () => 1.15, to: board, rTo: curve1([4.2, 4.0, 3.7, 3.3, 3.0, 2.7, 2.3, .2]), n: 30, m: 10, tag: SOLID + .5, along: 50, melt: (_, p) => 1.01 + .98 * ss(40, 58, p[0])})
  s.limb({path: line([-20, -13.5], [-60, -13.5]), r: () => 1.15, to: bend([-9, -28.5], [-14, -29.5], [-19, -28.5]), rTo: () => 2.5, n: 12, m: 9, tag: SOLID + .5, along: 40, melt: (_, p) => 1.01 + .98 * ss(-38, -56, p[0])})
  s.limb({path: k => [mix(-18.4, 44, k), mix(30, -13.5, k)], r: () => .34, to: neck, rTo: curve1([2.5, 2.3, 1.9, 2.0, 2.3, 2.7, 2.6, .2]), n: 30, m: 9, tag: SOLID + .5, along: 40})
  s.limb({path: line([-18.1, 30], [-17.9, 32]), r: () => .6, to: bend([-19.5, 26.5], [-22, 29], [-20, 31.8], [-17.6, 30.4]), rTo: curve1([2.4, 1.8, 1.4, .5]), n: 12, m: 8, tag: SOLID + .5, along: 8})
  for (let i = 0; i < N; i++) { const k = (i + 1) / (N + 1), a = from(1 - k * .62), e = [mix(44, -14, k), -13.5], x = mix(16.5, -13.5, k), b = board((x + 13) / 32.5), t = neck((x + 18) / 38); s.limb({path: line(a, e), r: () => .25, to: line([x, t[1]], [x, b[1]]), rTo: () => .2, n: 4, m: 4, tag: GLOW, along: 1}) }
  return s.done({late: .8, light: [1, 3, -14, 13], rises: [17, 9, -14, 11], size: 46})
}
// ---- the mill that is a flower
function mill() {
  const s = sheet(), O = [0, 11], N = 8
  s.limb({path: line([0, -54], [0, 10]), r: curve1([10.5, 9.2, 7.8, 6.5, 5.6]), to: bend([7, -58], [6, -40], [3.5, -22], [1, -6], [0, 9]), rTo: curve1([1.2, 1.1, 1, .9, 1.1]), n: 30, m: 12, tag: SOLID + .5, along: 50, melt: fade(-24, -50)})
  s.limb({path: line([0, 8.5], [0, 17.5]), r: curve1([6.6, 6.2, 3.8, .2]), to: line([0, 7.2], [0, 14.8]), rTo: k => 3.9 * sqrt(max(.001, 1 - (k * 2 - 1) ** 2)), n: 12, m: 14, tag: SOLID + .5, along: 9})
  for (const m of [-1, 1]) s.limb({path: line([0, -30], [0, -18]), r: () => 2, to: bend([4, -29 + m * 3], [4 + m * 7, -25 + m * 4], [4 + m * 14, -17 + m * 4], [4 + m * 23, -14 + m * 2.5]), rTo: k => 2.9 * sin(min(1, k * .97 + .03) * PI) ** .8 + .1, flat: .35, n: 16, m: 7, tag: GLOW, along: .5})
  for (let i = 0; i < N; i++) { const a = i / N * TAU + PI / 4, sail = i % 2 === 0, l = sail ? 25.5 : 22.5, d = [sin(a), cos(a)], n = [cos(a), -sin(a)], at = (q, w) => [O[0] + d[0] * q + n[0] * w, O[1] + d[1] * q + n[1] * w], z = sail ? 5 : 4.4, leaf = e => u => at(mix(2, l, u), e * (sail ? 5.3 : 4.5) * sin((.05 + .95 * u ** 1.3) * PI) ** .62)
    s.pane({a: u => sail ? at(mix(4, 25.5, u), 0) : at(mix(0, 3, u), -.1), b: u => sail ? at(mix(4, 25.5, u), 5.4 * ss(.10, .14, u)) : at(mix(0, 3, u), .1), toA: leaf(-1), toB: leaf(1), nu: 25, nv: 6, z, toZ: sail ? 1.4 : .2, toPuff: 1.5, tag: GLOW, along: .8, bone: [1, 1, 0]})
    if (sail) s.limb({path: u => [...at(u * 26, 0), z], r: () => .55, to: u => [...at(u * l * .8, 0), 1.8], rTo: u => .22 * (1 - u) + .05, n: 8, m: 5, tag: SOLID + .5, along: 24, bone: () => [1, 1, 0]}) }
  return s.done({late: .8, light: [0, 11, -14, 13.5], rises: [-15, 3, -14, 11], size: 44, turns: [[0, 11, 0], .16]})
}
// ---- the pavilion that is an umbrella
function dome() {
  const s = sheet(), N = 8
  s.pane({a: bend([-27, 4], [-25, 13], [-15, 21.5], [0, 25], [15, 21.5], [25, 13], [27, 4]), b: u => [mix(-27, 27, u), 2.5], toA: bend([-37, -2], [-32, 11], [-18, 22.5], [0, 27], [18, 22.5], [32, 11], [37, -2]), toB: u => [mix(-37, 37, u), -2 + 4.2 * abs(sin(u * PI * 6)) ** .8], nu: 72, nv: 9, puff: 9, toPuff: 7, tag: GLOW, along: .9, across: 1.5})
  s.limb({path: line([0, 24], [0, 34]), r: curve1([3.4, 3.0, 1.6, .5, .1]), to: line([0, 26], [0, 33]), rTo: curve1([1, .7, .5, .1]), n: 10, m: 9, tag: SOLID + .5, along: 9})
  s.limb({path: line([-30, 2.6], [30, 2.6]), r: () => 1.5, to: line([-1, 4], [1, 4]), rTo: () => .9, n: 6, m: 8, tag: SOLID + .5, along: 40})
  for (let i = 0; i < N; i++) { const x = mix(-25, 25, i / (N - 1)), q = i / (N - 1); s.limb({path: line([x, -27], [x, 3]), r: k => 1.25 + .7 * (abs(k * 2 - 1) > .9), to: i === 3 || i === 4 ? bend([-10.5, -24], [-9, -30], [-4, -32], [-.5, -28.5], [0, -20], [0, -8], [0, 8], [0, 25]) : line([0, -14 + i], [0, 20]), rTo: k => i === 3 || i === 4 ? 1.15 * tip(1 - k) : .6, n: 28, m: 7, tag: SOLID + .5, along: 30}) }
  s.ground({a: u => [mix(-36, 36, u), -27 + 1.4 * (abs(u * 2 - 1) < .88)], b: u => [mix(-44, 44, u), -56], to: u => [mix(-.5, .5, u), -12], nu: 30, hi: -32, lo: -52})
  return s.done({late: .8, light: [0, 5, -14, 13], rises: [0, -9, -14, 11], size: 44})
}
const MAKE = {tree, wood, peak, arch, tower, cypress, bridge, town, gorge, mast, mill, dome}
/** One of SHAPES, from a number. light and rises = the middle and radius of the light, when it is changed and before. */
export const farForm = (kind, seed = 1) => { const g = farForm.slowly(kind, seed); let r; do r = g.next(); while (!r.done); return r.value }
/** The same as a generator: a little of it each time. */
farForm.slowly = function* (kind, seed = 1) { return yield* MAKE[kind](seed) }
farForm.joints = f => HAND[f].slice(0, 3)
