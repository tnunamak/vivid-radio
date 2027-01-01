// How a beast of four legs walks: each foot stands on its place while the body goes over it, then is lifted, folded and set down; left hind, left fore, right hind, right fore.
// The joints between are found from the foot and the hip, so no foot slides and no knee bends the wrong way. Writes 24 bones of 12 numbers (three rows of a matrix) each.
import {COUNT, KINDS} from "./night-herd-animals.js"
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const LEGS = [[8, 0, .25], [8, 1, .75], [12, 0, 0], [12, 1, .5]] // first bone, right side, when in the round
/** Bones that hang on one another. joint(which, the one before or -1, where its joint is at rest, pitch (nose up is plus), sideways, roll) */
export function chain(out) { const T = new Float32Array(12), row = new Float32Array(12)
  return (at, before, r, a, b, c) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), z = r[2] || 0
    T[0] = cb * ca; T[1] = -cb * sa * cc + sb * sc; T[2] = cb * sa * sc + sb * cc; T[4] = sa; T[5] = ca * cc; T[6] = -ca * sc; T[8] = -sb * ca; T[9] = sb * sa * cc + cb * sc; T[10] = -sb * sa * sc + cb * cc
    T[3] = r[0] - T[0] * r[0] - T[1] * r[1] - T[2] * z; T[7] = r[1] - T[4] * r[0] - T[5] * r[1] - T[6] * z; T[11] = z - T[8] * r[0] - T[9] * r[1] - T[10] * z
    const o = at * 12; if (before < 0) { out.set(T, o); return } const m = before * 12
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) row[i * 4 + k] = out[m + i * 4] * T[k] + out[m + i * 4 + 1] * T[4 + k] + out[m + i * 4 + 2] * T[8 + k] + (k === 3 ? out[m + i * 4 + 3] : 0)
    out.set(row, o) } }
export function createWalk(kind) {
  const {joints: q, gait: g} = KINDS[kind], out = new Float32Array(COUNT * 12), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), turnOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0])
  const joint = chain(out)
  // bone that had its joint at rest point r, now at p, turned by a in the plane of the walk
  const put = (at, r, px, py, a) => { const c = Math.cos(a), s = Math.sin(a), o = at * 12; out[o] = c; out[o + 1] = -s; out[o + 2] = 0; out[o + 3] = px - c * r[0] + s * r[1]; out[o + 4] = s; out[o + 5] = c; out[o + 6] = 0; out[o + 7] = py - s * r[0] - c * r[1]; out[o + 8] = 0; out[o + 9] = 0; out[o + 10] = 1; out[o + 11] = 0 }
  const F = {elbow: len(q.arm, q.elbow), fore: len(q.elbow, q.knee), shin: len(q.knee, q.fetlock)}, H = {thigh: len(q.hip, q.stifle), gaskin: len(q.stifle, q.hock), shank: len(q.hock, q.hfetlock)}
  const A = {arm: turnOf(q.arm, q.elbow), fore: turnOf(q.elbow, q.knee), shin: turnOf(q.knee, q.fetlock), thigh: turnOf(q.hip, q.stifle), gaskin: turnOf(q.stifle, q.hock), shank: turnOf(q.hock, q.hfetlock)}
  /** phase: 1 is one full round of four steps. go: 0 stands, 1 walks. look: {nod, side} of the head, sway. */
  return {bones: out, stride: g.step / g.stance, legs: LEGS, tips: [q.tip, q.tip, q.htip, q.htip].map(t => t[0] + g.step * .5), pose(phase, go = 1, nod = 0, side = 0) {
    const two = TAU * 2 * phase, one = TAU * phase, drop = -g.sink * go + g.bob * go * Math.cos(two + .9), lean = .012 * go * Math.sin(two + .4)
    joint(0, -1, q.rear, lean, .035 * go * Math.sin(one), .030 * go * Math.cos(one)); out[7] += drop
    joint(1, 0, q.mid, -lean * .8, -.030 * go * Math.sin(one), -.020 * go * Math.cos(one)); joint(2, 1, q.front, -lean * .6, -.030 * go * Math.sin(one), -.028 * go * Math.cos(one))
    const n = g.nod * go * Math.sin(two - .5); joint(3, 2, q.neck, n + nod * .5, side * .35 + .02 * go * Math.sin(one), 0); joint(4, 3, q.nape, n * .55 + nod * .35, side * .35, 0); joint(5, 4, q.head, -n * 1.15 + nod * .5, side * .4, 0)
    joint(6, 0, q.tail, .06 * Math.sin(two + 1), .16 * Math.sin(one + .5), 0); joint(7, 6, q.tuft, .09 * Math.sin(two + .2), .25 * Math.sin(one - .4), 0)
    for (const [b, right, when] of LEGS) { const fore = b === 8, p = ((phase - when) % 1 + 1) % 1, D = g.stance, tip = fore ? q.tip : q.htip, fet = fore ? q.fetlock : q.hfetlock, at = b + right * 8, m = (fore ? 2 : 0) * 12
      let x, y = 0, heel = 0, fold = 0, u
      if (p < D) { u = p / D; x = g.step * (.5 - u); heel = -.75 * ss((u - .74) / .26) + .10 * (1 - ss(u / .12)) } else { u = (p - D) / (1 - D); const e = u * u * (3 - 2 * u); x = g.step * (-.5 + mix(u, e, .75)); y = g.lift * (fore ? 1 : .8) * Math.sin(Math.PI * Math.pow(u, .8)) ** 1.3; heel = mix(-.75, .10, ss(u * 1.15)) - .85 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2 * (u < .87 ? 1 : 1); fold = Math.sin(Math.PI * u) }
      x *= go; y *= go; heel *= go; fold *= go
      const hx = tip[0] + x + (fore ? .01 : .03) * go, hy = tip[1] + y, c = Math.cos(heel), s = Math.sin(heel), dx = fet[0] - tip[0], dy = fet[1] - tip[1]; let fx = hx + c * dx - s * dy, fy = hy + s * dx + c * dy
      const top = fore ? q.arm : q.hip, tx = out[m] * top[0] + out[m + 1] * top[1] + out[m + 3], ty = out[m + 4] * top[0] + out[m + 5] * top[1] + out[m + 7]
      // the upper bone swings with the foot; the two below it reach from there to the foot
      const a0 = fore ? .55 * x / g.step * 1.0 + .10 * fold : .62 * x / g.step + .22 * fold, L1 = fore ? F.fore : H.gaskin, L2 = fore ? F.shin : H.shank, up = A[fore ? "arm" : "thigh"] + a0, L0 = fore ? F.elbow : H.thigh
      const ex = tx + Math.cos(up) * L0, ey = ty + Math.sin(up) * L0; let vx = fx - ex, vy = fy - ey, d = Math.hypot(vx, vy); const far = (L1 + L2) * .9985; if (d > far) { vx *= far / d; vy *= far / d; d = far; fx = ex + vx; fy = ey + vy }
      const bend = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), to = Math.atan2(vy, vx), a1 = to + (fore ? bend : -bend), kx = ex + Math.cos(a1) * L1, ky = ey + Math.sin(a1) * L1, a2 = Math.atan2(fy - ky, fx - kx)
      put(at, top, tx, ty, a0); put(at + 1, fore ? q.elbow : q.stifle, ex, ey, a1 - A[fore ? "fore" : "gaskin"]); put(at + 2, fore ? q.knee : q.hock, kx, ky, a2 - A[fore ? "shin" : "shank"]); put(at + 3, fet, fx, fy, heel) }
    return out }}
}
/** The swan: only its long neck lives, the wings are made by the shader. */
export function createGlide() { const q = KINDS.swan.joints, out = new Float32Array(COUNT * 12), joint = chain(out)
  return {bones: out, pose(t, flap, look) { joint(1, -1, q.mid, 0, 0, 0); joint(0, 1, q.rear, 0, 0, 0); joint(2, 1, q.front, 0, 0, 0); const w = Math.sin(t * .7) * .05 + .05 * Math.sin(flap + .6); joint(3, 2, q.neck, .16 + w, look * .3, 0); joint(4, 3, q.nape, -.10 - w, look * .35, 0); joint(5, 4, q.head, -.16 - w * .8, look * .35, 0); joint(6, 0, q.tail, .05 + .05 * Math.sin(flap), 0, 0); joint(7, 6, q.tuft, .03, 0, 0); return out }} }
/** The lamplighter. reach: 0 both hands on the ladder .. 1 one arm high at the star; rub: where the cloth is; look: head up; wind; */
export function createKeeper() { const q = KINDS.keeper.joints, out = new Float32Array(COUNT * 12), joint = chain(out), L = [0, .775, .075], R = [0, .775, -.075], LE = [0, .61, .092], RE = [0, .61, -.092], LH = [0, .44, .092], RH = [0, .44, -.092]
  return {bones: out, pose({reach, rub, look, wind, climb, hold}) { const s = Math.sin(climb), up = (1 - hold) * Math.max(0, s), dn = (1 - hold) * Math.max(0, -s)
    joint(1, -1, q.mid, -.07 * reach, 0, .03 * s * (1 - hold)); joint(0, 1, q.rear, .05 * reach, 0, 0); joint(6, 0, q.tail, -.10 - .10 * wind, 0, .10 * wind); joint(7, 6, q.tuft, -.14 - .22 * wind, 0, .16 * wind); joint(2, 1, q.front, -.03 * reach, 0, 0); joint(3, 2, q.neck, .04, 0, 0); joint(4, 3, q.nape, .1 * look, 0, 0); joint(5, 4, q.head, .10 + .55 * look, .25 * (1 - look), 0)
    joint(8, 2, L, .55 + 1.75 * reach + .09 * rub, -.10, -.12 * reach); joint(9, 8, LE, .55 - .35 * reach + .16 * Math.abs(rub), 0, 0); joint(10, 9, LH, 0, 0, 0); joint(11, 10, LH, 0, 0, 0)
    joint(16, 2, R, .95 + .45 * s * (1 - hold), .1, 0); joint(17, 16, RE, .75 - .3 * s * (1 - hold), 0, 0); joint(18, 17, RH, 0, 0, 0); joint(19, 18, RH, 0, 0, 0)
    joint(12, 0, q.thigh, .55 * up, 0, 0); joint(13, 12, q.gaskin, -.75 * up, 0, 0); joint(14, 13, q.shank, .2 * up, 0, 0); joint(15, 14, q.shank, 0, 0, 0); joint(20, 0, q.thigh, .55 * dn, 0, 0); joint(21, 20, q.gaskin, -.75 * dn, 0, 0); joint(22, 21, q.shank, .2 * dn, 0, 0); joint(23, 22, q.shank, 0, 0, 0); return out }} }
/** Where a point of the resting body is now, by one bone. */
export function carried(out, M, b, x, y, z) { const o = b * 12; return out.set(M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3], M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7], M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]) }
