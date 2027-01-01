// The shapes of the far things. Each is one clean silhouette with the light behind it, and each is two things at once:
//   tree  a winter tree with the moon in its branches / a hand that holds the moon
//   wood  a wooded hill before the rising sun         / an eyelid with its lashes, and it opens
//   peak  a mountain                                  / a moth at rest, and it spreads
//   arch  an arch of stone                            / two swans with their heads together, and they raise their wings
// Nothing is exchanged for anything else: every point has its place in both, and goes there slowly. `go` is the way a point takes in a straight
// line, `bone` = the two joints it hangs on and how much of the second. The light stands at z = -14, the one who arrives comes from +z. Metres.
const {sin, cos, abs, max, min, sqrt, PI, floor, hypot} = Math, TAU = PI * 2
const mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const part = (a, b) => { const x = sin(a * 12.9898 + b * 78.233 + 1.7) * 43758.5453; return x - floor(x) }
export const SHAPES = ["tree", "wood", "peak", "arch"], BONES = 17
export const SOLID = 0, SKIN = 1, WING = 2 // what it is made of: bark and bone | a soft lid | a wing that light comes through

function sheet() {
  const P = [], G = [], B = [], T = [], I = []
  /** A point: where it is, where it goes, its joints, and its tag: matter, two coordinates on it, and how much it melts into the dark: 0..1 always, 1..2 (that less one) only until it has changed. */
  const add = (p, g, b, t) => { P.push(...p); G.push(...g); B.push(...b); T.push(...t); return P.length / 3 - 1 }
  const quads = (from, nu, nv) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = from + i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1) } }
  // A limb along path(s), s 0..1 -> [x, y, z], as thick as r(s), and the same again for where it goes
  const limb = ({path, r, to, rTo = r, flat = 1, n = 16, m = 9, bone = () => [0, 0, 0], tag = SOLID, melt = () => 0, root, along = 1, off = [0, 0, 0]}) => {
    const ring = (f, r, s, a) => { const p = f(s), q = f(min(1, s + .01)), o = f(max(0, s - .01)); let x = q[0] - o[0], y = q[1] - o[1], z = q[2] - o[2]; const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let ux = y, uy = -x; const k = hypot(ux, uy); if (k > 1e-4) { ux /= k; uy /= k } else { ux = 1; uy = 0 } // u lies in the picture, w looks out of it
      const wx = uy * z, wy = -ux * z, wz = ux * y - uy * x, c = cos(a) * r(s), d = sin(a) * r(s) * flat; return [p[0] + ux * c + wx * d, p[1] + uy * c + wy * d, p[2] + wz * d] }
    const from = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = i / n, a = j / m * TAU, p = ring(path, r, s, a), q = to ? ring(to, rTo, s, a) : root ?? p; add([p[0] + off[0], p[1] + off[1], p[2] + off[2]], [q[0] - p[0] - off[0], q[1] - p[1] - off[1], q[2] - p[2] - off[2]], bone(s), [tag, j / m * 6, s * along, melt(s, p)]) }
    quads(from, n, m) }
  const done = more => { const n = P.length / 3, N = new Float32Array(n * 3) // each point looks where its faces look
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z } }
    for (let i = 0; i < n * 3; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l }
    return {position: new Float32Array(P), normal: N, go: new Float32Array(G), bone: new Float32Array(B), tag: new Float32Array(T), index: new Uint16Array(I), ...more} }
  return {add, quads, limb, done}
}
const curve = (...K) => s => { const x = min(.99999, max(0, s)) * (K.length - 1), i = floor(x), f = x - i, a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)) }

// ---- the tree that is a hand. Joints: 0 arm, 1 + 3 f + j = joint j of finger f (4 = thumb)
const ROOTS = [[-7.6, 5.4, 0], [-2.7, 7.4, 0], [2.5, 7.2, 0], [7.2, 5.0, 0], [6.4, -7.5, 1.2]], LONG = [[10, 7, 5.6], [11.5, 8.4, 6.2], [10.8, 7.8, 6], [8.4, 5.8, 5], [9.6, 7.6, 5.4]], THICK = [2.15, 2.3, 2.25, 1.95, 2.6], LEAN = [-.13, -.03, .07, .19, .86]
const HAND = [0, 1, 2, 3, 4].map(f => { const d = [sin(LEAN[f]), cos(LEAN[f]), 0]; let p = ROOTS[f]; return LONG[f].map(l => { const at = p; p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2]]; return at }).concat([p]) })
function tree(seed) {
  const s = sheet(), r = n => part(seed, n)
  s.limb({path: curve([-5, -62, -2], [-1.5, -44, 0], [0, -26, 0], [0, -14, 0], [0, -5, 0], [-.2, 3, 0], [-.3, 8.2, 0]), r: curve1([7.5, 4.6, 3.1, 2.7, 3.2, 5.2, 5.6]), to: curve([-5, -62, -2], [-1.5, -44, 0], [0, -26, 0], [0, -14, 0], [0, -5, 0], [-.2, 3, 0], [-.3, 8.2, 0]), rTo: curve1([6.6, 5.2, 4.4, 4.7, 8.3, 9.9, 7.6]), flat: .46, n: 40, m: 18, along: 62, melt: (_, p) => min(.995, ss(-26, -58, p[1]))})
  for (let f = 0; f < 5; f++) { const off = [[4.2, -3.5, 0], [1.5, -3.2, 0], [-1.4, -3.2, 0], [-4.0, -3.5, 0], [-6.0, -3.0, 0]][f], J = HAND[f], whole = LONG[f].reduce((a, b) => a + b), cut = [LONG[f][0] / whole, (LONG[f][0] + LONG[f][1]) / whole], R = THICK[f], b0 = 1 + f * 3, d = [sin(LEAN[f]), cos(LEAN[f])]
    const at = q => [mix(J[0][0], J[3][0], q) - d[0] * 1.5 * (1 - q), mix(J[0][1], J[3][1], q) - d[1] * 1.5 * (1 - q), J[0][2]], bone = q => q < cut[0] - .09 ? [b0, b0, 0] : q < cut[0] + .09 ? [b0, b0 + 1, ss(-.09, .09, q - cut[0])] : q < cut[1] - .09 ? [b0 + 1, b0 + 1, 0] : [b0 + 1, b0 + 2, ss(-.09, .09, q - cut[1])]
    const hand = q => R * (1.08 - .42 * q + .15 * Math.exp(-(((q - cut[0]) * 11) ** 2)) + .12 * Math.exp(-(((q - cut[1]) * 11) ** 2))) * sqrt(max(.0004, 1 - max(0, (q - .9) / .1) ** 2)); s.limb({off, path: at, r: q => mix(1.55, .55, q) * (q > .97 ? .3 : 1), to: at, rTo: hand, n: 30, m: 10, bone, along: whole})
    // Its twigs: they go back into the finger they grew from
    for (let i = 0; i < 11; i++) { const q = .16 + .84 * (i + .5 * r(f * 40 + i)) / 11, o = at(min(q, .985)), w = (i % 2 * 2 - 1) * (i === 10 ? .15 : 1), a = LEAN[f] + w * mix(.42, .95, r(f * 40 + i + 11)), l = mix(11, 19, r(f * 40 + i + 21)) * (1.15 - .5 * q), z = (r(f * 40 + i + 31) - .5) * 7, bend = (r(f * 40 + i + 41) - .5) * .9, tip = [o[0] + sin(a) * l, o[1] + cos(a) * l, z], mid = [o[0] + sin(a + bend) * l * .5, o[1] + cos(a + bend) * l * .5, z * .4], b = bone(min(q, .99)), twig = curve(o, mid, tip)
      s.limb({off, path: twig, r: k => mix(.74, .08, k) * (1.2 - .4 * q), n: 6, m: 4, bone: () => b, root: o, along: l})
      for (const e of [.3, .52, .74]) { const u = twig(e), y = a + (e < .6 ? -1 : 1) * w * .75, m = l * mix(.30, .5, r(f * 40 + i + e * 99)); s.limb({off, path: curve(u, [u[0] + sin(y) * m * .5, u[1] + cos(y) * m * .5 + .4, u[2]], [u[0] + sin(y + .25 * w) * m, u[1] + cos(y + .25 * w) * m, u[2]]), r: k => mix(.34, .06, k), n: 4, m: 3, bone: () => b, root: o, along: m}) } } }
  return s.done({light: [5, 39, -14, 13], rises: [3, 20, -14, 12], size: 46})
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
const MAKE = {tree, wood, peak, arch}
/** One of SHAPES, from a number. light and rises = the middle and radius of the light, when it is changed and before. */
export const farForm = (kind, seed = 1) => MAKE[kind](seed)
farForm.joints = f => HAND[f].slice(0, 3)
