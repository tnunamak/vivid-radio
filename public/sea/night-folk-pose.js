// How the small people of night-folk.js stand and move. All lengths are parts of their height; a person looks along +z, and its right hand is at -x.
// A pose says only what somebody does: where the pelvis is and how it and the chest and the head are turned, where the hands and the ankles are, and which way elbows and knees point.
// The bones follow from it, so that going over from one pose to another never makes an arm longer or a knee bend the wrong way.
export const ACTS = Object.freeze(["walk", "stand", "sit", "kneel", "climb", "sweep", "carry", "dance", "wave", "look up", "hold up a lantern"])
export const KINDS = Object.freeze(["long coat", "dress", "child", "old", "hat", "hood"])
// bones: pelvis, chest, head, upper arms, forearms, hands, thighs, shins, feet (right, left), the cloth before and behind above and below the knee, hair, lantern, stick, broom, bundle, the shadow under the feet
export const PELVIS = 0, CHEST = 1, HEAD = 2, UPPER = 3, FORE = 5, HAND = 7, THIGH = 9, SHIN = 11, FOOT = 13, FRONT = 15, FRONT2 = 16, BACK = 17, BACK2 = 18, HAIR = 19, LAMP = 20, STICK = 21, BROOM = 22, BUNDLE = 23, SHADE = 24, BONES = 25
const GROWN = {hip: .500, knee: .272, waist: .605, sh: .812, shx: .104, neck: .856, head: .136, ua: .166, fa: .146, hipx: .046, ankle: .045}
/** The measures of each kind, standing upright. */
export const FRAME = [GROWN, {...GROWN, shx: .092, waist: .615, hipx: .044}, {hip: .440, knee: .238, waist: .565, sh: .752, shx: .094, neck: .800, head: .190, ua: .146, fa: .130, hipx: .046, ankle: .045}, {...GROWN, shx: .096}, {...GROWN, shx: .110}, GROWN]
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, sat = x => Math.max(0, Math.min(1, x)), soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, {sin, cos, hypot, sqrt, abs, min, max} = Math
/** How far two steps carry at a speed (m/s, for somebody of 1.7 m). Who goes slowly takes short steps. */
export const strideOf = (speed, kind = 0) => min(.66, max(.26, .52 * sqrt(max(.05, speed)))) * (kind === 3 ? .74 : kind === 2 ? .86 : 1)
const STANCE = .62
// numbers of a pose
const AT = 0, PEL = 3, CH = 6, HE = 9, HA = 12, EL = 18, AN = 24, FP = 30, FY = 32, KN = 34, TIP = 40, LONG = 43

// A foot over one round of walking: heel first, flat, over the ball, and through the air. It gives the ankle and how the foot is tilted (toes down is plus).
const foot = [0, 0, 0], HEEL = -.028, BALL = .078, H = .045
function tread(f, D, high = 1) {
  const flat = (.32 - f) * D; let z, y, tip
  const about = (pivot, a) => { const dz = -pivot; y = H * cos(a) - dz * sin(a); z = flat + pivot + H * sin(a) + dz * cos(a) }
  const end = .30 + D * .85, start = -.12 - D * .32
  if (f < STANCE) { tip = f < .11 ? start * (1 - soft(f / .11)) : end * (k => k * k * (1.6 - .6 * k))(sat((f - .36) / (STANCE - .36))); about(tip < 0 ? HEEL : BALL, tip) }
  else { const k = (f - STANCE) / (1 - STANCE), q = k * k, c = q * k, h1 = 2 * c - 3 * q + 1, h2 = c - 2 * q + k, h3 = -2 * c + 3 * q, h4 = c - q, span = 1 - STANCE
    about.call(0, BALL, end); const y0 = y, z0 = z - flat + (.32 - STANCE) * D, a = start, y1 = H * cos(a) + HEEL * sin(a), z1 = .32 * D + HEEL + H * sin(a) - HEEL * cos(a)
    z = h1 * z0 + h2 * (-D * span * .2) + h3 * z1 + h4 * (-D * span * .7); y = h1 * y0 + h2 * .10 * high + h3 * y1 + h4 * -.09 * high; tip = mix(end, start, soft(k * 1.12)) }
  foot[0] = y; foot[1] = z; foot[2] = tip; return foot
}

const S3 = [0, 0, 0]
/** Where a shoulder is for the pelvis and chest of this pose. */
function shoulder(p, F, i) {
  const s = i ? 1 : -1, w = F.waist - F.hip; spin(R1, p[PEL], p[PEL + 1], p[PEL + 2]); spin(R2, p[CH], p[CH + 1], p[CH + 2]); const x = s * F.shx, y = F.sh - F.waist
  for (let j = 0; j < 3; j++) S3[j] = p[AT + j] + R1[j * 3 + 1] * w + R2[j * 3] * x + R2[j * 3 + 1] * y; return S3
}
const R1 = new Float64Array(9), R2 = new Float64Array(9)
/** Turned by yaw, then bent forward by pitch, then tilted by roll; rows of three. */
function spin(m, pitch, yaw, tilt) { const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(tilt), f = sin(tilt); m[0] = a * e + b * d * f; m[1] = -a * f + b * d * e; m[2] = b * c; m[3] = c * f; m[4] = c * e; m[5] = -d; m[6] = -b * e + a * d * f; m[7] = b * f + a * d * e; m[8] = a * c }
/** An arm that hangs: how far it swings forward, how far it is off the body, how much the elbow is bent and how far the hand turns in. */
function hang(p, F, i, ahead, off, bend, inward = .15) {
  const s = i ? 1 : -1, o = shoulder(p, F, i), a = ahead, b = ahead + bend, x1 = sin(off) * s, c1 = cos(off), x2 = sin(off - inward) * s, c2 = cos(off - inward)
  p[HA + i * 3] = o[0] + F.ua * x1 + F.fa * x2; p[HA + i * 3 + 1] = o[1] - F.ua * c1 * cos(a) - F.fa * c2 * cos(b); p[HA + i * 3 + 2] = o[2] + F.ua * c1 * sin(a) + F.fa * c2 * sin(b); elbow(p, i, s * (.25 + off), -.25, -1)
}
const hand = (p, i, x, y, z) => { p[HA + i * 3] = x; p[HA + i * 3 + 1] = y; p[HA + i * 3 + 2] = z }, elbow = (p, i, x, y, z) => { p[EL + i * 3] = x; p[EL + i * 3 + 1] = y; p[EL + i * 3 + 2] = z }
const ankle = (p, i, x, y, z, tip = 0, out = .16) => { p[AN + i * 3] = x; p[AN + i * 3 + 1] = y; p[AN + i * 3 + 2] = z; p[FP + i] = tip; p[FY + i] = (i ? 1 : -1) * out }, knee = (p, i, x, y, z) => { p[KN + i * 3] = x; p[KN + i * 3 + 1] = y; p[KN + i * 3 + 2] = z }
const trunk = (p, at, v0, v1, v2) => { p[at] = v0; p[at + 1] = v1; p[at + 2] = v2 }

/** What somebody does at a moment: phase in rounds. lamp: a lantern in the right hand. stride: two steps, in heights. near: for the dance [1 leads / -1 follows / 0 alone, height of the other one, how far apart]. */
export function folkPose(act, phase, kind = 0, lamp = 0, stride = .5, near = null, out = new Float32Array(LONG)) {
  const F = FRAME[kind], f = phase - Math.floor(phase), w = f * TAU, s = sin(w), c = cos(w), small = F.hip / .5, old = kind === 3 ? 1 : 0, p = out, full = F.hip - F.ankle, breath = .006 * sin(w * 2)
  p.fill(0); p[AT + 1] = F.hip - .003 - .010 * old; for (const i of [0, 1]) { const q = i ? 1 : -1; ankle(p, i, q * .052, H, -.005); knee(p, i, q * .14, 0, 1) }
  trunk(p, CH, .02 + .30 * old, 0, 0); trunk(p, HE, .04 - .02 * old, 0, 0); const lead = near?.[0] || 0

  if (act === "walk") {
    const D = stride, big = D / .5, sway = sin(w - .5)
    for (const i of [0, 1]) { const g = f + i * .5, t = tread(g - Math.floor(g), D, 1 + .25 * (kind === 2)); ankle(p, i, (i ? 1 : -1) * .032, t[0], t[1], t[2], .10) }
    p[AT] = -.010 * sway; p[AT + 1] = F.hip - .010 * old - .008 - .008 * big * cos(2 * (w - .40)); trunk(p, PEL, .03, .10 * big * cos(w - .2), .030 * sway); trunk(p, CH, .05 + .05 * big + .32 * old, -.11 * big * cos(w - .2), -.012 * sway); trunk(p, HE, .03, .02 * c, 0)
    // never higher than the standing leg lets it
    for (const i of [0, 1]) { const g = f + i * .5, x = p[AN + i * 3] - p[AT] - (i ? 1 : -1) * F.hipx, z = p[AN + i * 3 + 2]; if (g - Math.floor(g) < STANCE) p[AT + 1] = min(p[AT + 1], p[AN + i * 3 + 1] + sqrt(max(.01, (full * .9985) ** 2 - x * x - z * z))) }
    hang(p, F, 1, -.03 + .40 * big * cos(w - .25), .09, .20 + .16 * (1 + cos(w - .5)) * big); hang(p, F, 0, -.03 - .40 * big * cos(w - .25), .09, .20 + .16 * (1 - cos(w - .5)) * big)
  } else if (act === "sit") {
    p[AT + 1] = .285 * small; p[AT + 2] = -.02; trunk(p, PEL, -.04, 0, 0); trunk(p, CH, -.01 + .2 * old + breath, .05 * s, 0); trunk(p, HE, .08, .14 * s, .03)
    ankle(p, 0, -.058, H, .215 * small); ankle(p, 1, .066, H, .255 * small, 0, .2); for (const i of [0, 1]) { hand(p, i, (i ? 1 : -1) * .062, .328 * small + (kind === 2 ? .030 : 0), .140 * small + .02 * i - (kind === 2 ? .035 : 0)); elbow(p, i, i ? .55 : -.55, -.3, -1) }
  } else if (act === "kneel") { // on the right knee, the left foot before it, busy with something small on the ground
    p[AT + 1] = F.knee + .012; p[AT + 2] = -.03; trunk(p, PEL, .16, .12, 0); trunk(p, CH, .60 + .03 * s, .16, 0); trunk(p, HE, .62, .12, .04)
    ankle(p, 0, -.055, .072, -.232 * small, 1.25, 0); knee(p, 0, 0, -1, .30); ankle(p, 1, .068, H, .175 * small, 0, .1); knee(p, 1, .15, .3, 1)
    hand(p, 1, .070, .315 * small, .205 * small); elbow(p, 1, .8, -.2, -.5); hand(p, 0, -.040 + .028 * s, .305 * small + .012 * cos(w * 2), .235 * small + .015 * c); elbow(p, 0, -.7, .1, -.6)
  } else if (act === "climb") { // a hand and the other foot go together; what holds goes down past the body
    const way = g => { g -= Math.floor(g); return g < .64 ? .5 - g / .64 : -.5 + soft((g - .64) / .36) }, free = g => { g -= Math.floor(g); return g < .64 ? 0 : sin((g - .64) / .36 * Math.PI) }, rung = .14
    p[AT + 1] = F.hip - .015; p[AT + 2] = -.02; p[AT] = .012 * s; trunk(p, PEL, .05, .05 * s, .05 * s); trunk(p, CH, .08, -.06 * s, -.03 * s); trunk(p, HE, -.34, .05 * s, 0)
    for (const i of [0, 1]) { const q = i ? 1 : -1, a = way(f + i * .5), b = way(f + .5 + i * .5); hand(p, i, q * .088, F.sh + .145 * small + rung * a * .9, .165 - .03 * free(f + i * .5)); elbow(p, i, q * .9, -.9, -.1); ankle(p, i, q * .055, H + .125 + rung * b, .110 - .035 * free(f + .5 + i * .5), -.12 + .5 * free(f + .5 + i * .5), .12); knee(p, i, q * .45, 0, 1) }
  } else if (act === "sweep") {
    const t = s; ankle(p, 0, -.075, H, -.055, 0, .3); ankle(p, 1, .070, H, .085, 0, .12); p[AT + 1] = F.hip - .020; p[AT] = .010 * t; p[AT + 2] = .012; trunk(p, PEL, .08, .10 * t, 0); trunk(p, CH, .27 + .15 * old, .24 * t, .03 * t); trunk(p, HE, .30, .10 * t, 0)
    const x = .03 + .13 * t, z = .30 - .03 * t * t; trunk(p, TIP, x, .012 + .018 * max(0, cos(w)), z); const topx = -.035 - .01 * t, topy = F.sh - .09, topz = .125, k = .27; hand(p, 0, topx, topy, topz); elbow(p, 0, -1, -.25, -.3); hand(p, 1, mix(topx, x, k) + .012, mix(topy, .02, k), mix(topz, z, k)); elbow(p, 1, 1, -.1, -.6)
  } else if (act === "carry") {
    trunk(p, CH, -.05 + .25 * old, .02 * s, 0); trunk(p, HE, .12, .05 * s, 0); ankle(p, 0, -.062, H, .025); ankle(p, 1, .060, H, -.030)
    for (const i of [0, 1]) { hand(p, i, (i ? 1 : -1) * .060, F.waist - .005 + .012 * i + breath, .158); elbow(p, i, i ? .75 : -.75, -.5, -.7) }
  } else if (act === "dance") {
    const t = sin(w), up = i => max(0, i ? t : -t), lean = lead < 0 ? -.07 : .03; p[AT] = .022 * t; p[AT + 1] = F.hip - .012 - .004 * cos(2 * w); trunk(p, PEL, 0, .05 * t, .03 * t); trunk(p, CH, lean, .05 * t, -.05 * t - .02); trunk(p, HE, lead > 0 ? .20 : .02, lead > 0 ? .18 : .50, lead < 0 ? .16 : .06)
    for (const i of [0, 1]) ankle(p, i, (i ? 1 : -1) * .048 + .010 * t, H + .030 * up(i), (i ? .030 : -.030) * (lead < 0 ? -1 : 1) + .03 * c * (i ? 1 : -1), .45 * up(i), .12)
    if (lead) { const tall = near[1], far = near[2], level = .745 * (1 + tall) / 2 // one pair of hands is held out to the side, the other two lie on a back and a shoulder
      if (lead > 0) { hand(p, 1, .235, level + .01 * t, far / 2); elbow(p, 1, .5, -1, -.25); hand(p, 0, -.050, .690 * tall, far + .030); elbow(p, 0, -1, -.25, .2) }
      else { hand(p, 0, -.235, level + .01 * t, far / 2); elbow(p, 0, -.5, -1, -.25); hand(p, 1, .100, .800 * tall, far - .012); elbow(p, 1, 1, -.45, .2) } }
    else { hang(p, F, 0, .25 + .2 * t, .75, .55, .5); hang(p, F, 1, .25 - .2 * t, .75, .55, .5) }
  } else { // standing: the weight on one leg, the other at ease, and slowly to and fro with it
    const t = .75 + .25 * s; p[AT] = -.016 * t; p[AT + 1] -= .003; trunk(p, PEL, 0, .06, .045 * t); trunk(p, CH, .01 + .30 * old + breath, -.03, -.035 * t); trunk(p, HE, .05, .16 * sin(w + 1), .02); ankle(p, 0, -.042, H, -.012, 0, .12); ankle(p, 1, .066, H, .030, 0, .34); knee(p, 1, .30, 0, 1)
    hang(p, F, 0, .02 + .01 * s, .085, .20); hang(p, F, 1, .05 - .01 * s, .10, .30)
    if (act === "wave") { const o = shoulder(p, F, 0), x = o[0], y = o[1], z = o[2], a = .30 * sin(w * 2); hand(p, 0, x - .115 - .09 * sin(a) - (kind === 2 ? .02 : 0), y + .185 * small, z + .05); elbow(p, 0, -1, -.75, -.1); trunk(p, HE, -.03, -.08, -.06) }
    else if (act === "look up") { trunk(p, HE, -.52 - .03 * s, .06, .02); trunk(p, CH, -.07 + .24 * old, 0, -.02); hang(p, F, 0, -.10, .07, .16); hang(p, F, 1, -.08, .08, .20) }
    else if (act === "hold up a lantern") { const o = shoulder(p, F, 0), x = o[0], y = o[1], z = o[2]; hand(p, 0, x - .115 + .004 * s, y + .110 * small + .006 * s, z + .190 * small); elbow(p, 0, -.55, -1, .1); trunk(p, HE, -.02, -.26, -.02); trunk(p, CH, .02 + .24 * old, -.14, .01) }
  }
  if (lamp > 0 && (act === "walk" || act === "stand" || act === "look up")) { // a lantern is carried before one, not swung
    const x = p[HA], y = p[HA + 1], z = p[HA + 2], e = [p[EL], p[EL + 1], p[EL + 2]]; hang(p, F, 0, .22 + (act === "walk" ? -.10 * c : 0), .20, 1.02, .05); const k = lamp; hand(p, 0, mix(x, p[HA], k), mix(y, p[HA + 1], k), mix(z, p[HA + 2], k)); elbow(p, 0, mix(e[0], p[EL], k), mix(e[1], p[EL + 1], k), mix(e[2], p[EL + 2], k)) }
  if (old && (act === "walk" || act === "stand" || act === "wave" || act === "look up" || act === "hold up a lantern")) { // the stick goes with the other leg
    let z = .13, y = 0; if (act === "walk") { const g = tread(f, stride); z = g[1] + .085; y = f < STANCE ? 0 : max(0, .05 * sin((f - STANCE) / (1 - STANCE) * Math.PI)) } trunk(p, TIP, .150, y, z); hand(p, 1, .128, .475 + y * .7, .095 + z * .35); elbow(p, 1, .5, -.1, -1) }
  return p
}

// ---- from a pose to bones
const M = new Float64Array(9), Q = new Float64Array(9), V1 = [0, 0, 0], V2 = [0, 0, 0], V3 = [0, 0, 0]
/** Axes of a limb: y against the way it goes (down in the rest), z towards where its joint points. */
function along(m, dx, dy, dz, px, py, pz) { let n = hypot(dx, dy, dz) || 1; const a = -dx / n, b = -dy / n, c = -dz / n, k = px * a + py * b + pz * c; let zx = px - a * k, zy = py - b * k, zz = pz - c * k; n = hypot(zx, zy, zz); if (n < 1e-5) { zx = 0; zy = -c; zz = b; n = hypot(zy, zz) || 1 } zx /= n; zy /= n; zz /= n; m[0] = b * zz - c * zy; m[3] = c * zx - a * zz; m[6] = a * zy - b * zx; m[1] = a; m[4] = b; m[7] = c; m[2] = zx; m[5] = zy; m[8] = zz }
/** Two bones from a to b; the middle joint goes where the pole points. What is too far away is only reached for. */
function bend(a, b, L, N, px, py, pz, mid, end) {
  let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const d = hypot(x, y, z) || 1, r = min(L + N - 1e-4, max(abs(L - N) + .02, d)); x /= d; y /= d; z /= d; const u = (L * L - N * N + r * r) / (2 * r), h = sqrt(max(0, L * L - u * u)), k = px * x + py * y + pz * z; let qx = px - x * k, qy = py - y * k, qz = pz - z * k; const n = hypot(qx, qy, qz) || 1; qx /= n; qy /= n; qz /= n; X3[0] = y * qz - z * qy; X3[1] = z * qx - x * qz; X3[2] = x * qy - y * qx
  mid[0] = a[0] + x * u + qx * h; mid[1] = a[1] + y * u + qy * h; mid[2] = a[2] + z * u + qz * h; end[0] = a[0] + x * r; end[1] = a[1] + y * r; end[2] = a[2] + z * r
}
/** Axes of a limb that turns about the hinge of its middle joint: y against the way it goes, x along the hinge. Both bones have the same hinge, so neither can flip about itself. */
const X3 = [0, 0, 0]; function about(m, dx, dy, dz, sign) { const n = hypot(dx, dy, dz) || 1, a = -dx / n, b = -dy / n, c = -dz / n, x = X3[0] * sign, y = X3[1] * sign, z = X3[2] * sign; m[0] = x; m[3] = y; m[6] = z; m[1] = a; m[4] = b; m[7] = c; m[2] = y * c - z * b; m[5] = z * a - x * c; m[8] = x * b - y * a }
const ROOT = {x: 0, y: 0, z: 0, turn: 0, tall: 1, lamp: 0, props: [0, 0, 0], away: {x: 0, y: 0}, whirl: 0, time: 0}
/** All bones of a pose as rows of 3 by 4, from the body at rest to where it stands. joints: for tests, the places of the joints in parts of the height. */
export function folkBones(p, kind, root = ROOT, out = {bones: new Float32Array(BONES * 12), lamp: new Float32Array(3)}, joints = null) {
  const F = FRAME[kind], B = out.bones, {x: X, y: Y, z: Z, turn, tall, away, whirl, time} = root, ct = cos(turn), st = sin(turn)
  // bone k turns by m about the place (rx, ry, rz) of the resting body, which now is at q
  const lay = (k, m, rx, ry, rz, q, size = 1, wide = 1, deep = 1) => { const o = k * 12; for (let j = 0; j < 3; j++) { const e = [m[j * 3] * size * wide, m[j * 3 + 1] * size, m[j * 3 + 2] * size * deep], t = q[j] - e[0] * rx - e[1] * ry - e[2] * rz; W[j * 4] = e[0]; W[j * 4 + 1] = e[1]; W[j * 4 + 2] = e[2]; W[j * 4 + 3] = t }
    for (let c = 0; c < 4; c++) { const a = W[c] * tall, b = W[4 + c] * tall, d = W[8 + c] * tall, l = c === 3; B[o + c] = ct * a + st * d + (l ? X : 0); B[o + 4 + c] = b + (l ? Y : 0); B[o + 8 + c] = -st * a + ct * d + (l ? Z : 0) } }
  const pel = [p[AT], p[AT + 1], p[AT + 2]], rp = R1, rc = R2; spin(rp, p[PEL], p[PEL + 1], p[PEL + 2]); spin(rc, p[CH], p[CH + 1], p[CH + 2]); const on = (o, m, x, y, z) => [o[0] + m[0] * x + m[1] * y + m[2] * z, o[1] + m[3] * x + m[4] * y + m[5] * z, o[2] + m[6] * x + m[7] * y + m[8] * z]
  lay(PELVIS, rp, 0, F.hip, 0, pel); const waist = on(pel, rp, 0, F.waist - F.hip, 0); lay(CHEST, rc, 0, F.waist, 0, waist)
  const neck = on(waist, rc, 0, F.neck - F.waist, -.004); spin(M, p[HE], p[HE + 1] + p[CH + 1] * .3, p[HE + 2]); lay(HEAD, M, 0, F.neck, -.004, neck)
  const nape = on(neck, M, 0, F.head * .45, -.030); spin(Q, p[HE] * .25 + away.y * -.6 - .04, p[HE + 1], p[HE + 2] * .3 + away.x * .8); lay(HAIR, Q, 0, F.neck + F.head * .45, -.034, nape)
  const bow = [0, 0], low = [0, 0]
  for (const i of [0, 1]) { const q = i ? 1 : -1
    const a = on(waist, rc, q * F.shx, F.sh - F.waist, 0), h = [p[HA + i * 3], p[HA + i * 3 + 1], p[HA + i * 3 + 2]]; a[1] += .030 * soft((h[1] - a[1] + .05) / .25); bend(a, h, F.ua, F.fa, p[EL + i * 3], p[EL + i * 3 + 1], p[EL + i * 3 + 2], V1, V2)
    about(M, V1[0] - a[0], V1[1] - a[1], V1[2] - a[2], 1); lay(UPPER + i, M, q * F.shx, F.sh, 0, a); about(M, V2[0] - V1[0], V2[1] - V1[1], V2[2] - V1[2], 1); lay(FORE + i, M, q * F.shx, F.sh - F.ua, 0, V1); lay(HAND + i, M, q * F.shx, F.sh - F.ua - F.fa, 0, V2); if (joints) joints.push([a, V1.slice(), V2.slice()]); if (!i) { V3[0] = V2[0] + (V2[0] - V1[0]) * .22; V3[1] = V2[1] + (V2[1] - V1[1]) * .22; V3[2] = V2[2] + (V2[2] - V1[2]) * .22 } else { LH[0] = V2[0] + (V2[0] - V1[0]) * .22; LH[1] = V2[1] + (V2[1] - V1[1]) * .22; LH[2] = V2[2] + (V2[2] - V1[2]) * .22 }
    const l = on(pel, rp, q * F.hipx, 0, 0), g = [p[AN + i * 3], p[AN + i * 3 + 1], p[AN + i * 3 + 2]], kx = p[KN + i * 3], ky = p[KN + i * 3 + 1], kz = p[KN + i * 3 + 2]; bend(l, g, F.hip - F.knee, F.knee - F.ankle, kx, ky, kz, V1, V2)
    about(M, V1[0] - l[0], V1[1] - l[1], V1[2] - l[2], -1); lay(THIGH + i, M, q * F.hipx, F.hip, 0, l); about(M, V2[0] - V1[0], V2[1] - V1[1], V2[2] - V1[2], -1); lay(SHIN + i, M, q * F.hipx, F.knee, 0, V1); spin(M, p[FP + i], p[FY + i], 0); lay(FOOT + i, M, q * F.hipx, F.ankle, 0, V2); if (joints) joints.push([l, V1.slice(), V2.slice()])
    bow[i] = Math.atan2(V1[2] - l[2], l[1] - V1[1]); low[i] = Math.atan2(V2[2] - V1[2], V1[1] - V2[1]) }
  // the skirt of a coat or dress: its front lies on the leg that is before, its back on the one behind, and below the knee it hangs
  const first = bow[0] > bow[1] ? 0 : 1, sits = soft((min(bow[0], bow[1]) - .6) / .6), high = max(bow[0], bow[1]), gives = mix([.62, .36, .62, .55, .74, .42][kind], 1, soft((high - .45) / .8)), fr = high * gives + .01 + .10 * whirl, ba = min(min(bow[0], bow[1]), 1.45) * mix(gives, 1, sits) - .01 - .10 * whirl + away.y * .35, deep = 1 - .52 * soft((high - .45) / .8), yaw = p[PEL + 1], side = away.x * .5, wide = 1 + .14 * whirl
  const fl = mix(mix(fr, max(low[first], -.25) * gives, .55), -.04, soft((high - .45) / .8) * .9) + away.y * .25, bl = mix(mix(ba, max(-.75, low[1 - first]), .30), low[1 - first] < -1 ? -1.25 : .25, sits) + away.y * .55
  spin(M, -fr, yaw, side); const f0 = on(pel, rp, 0, .01, 0); lay(FRONT, M, 0, F.hip + .01, 0, f0, 1, wide, deep); const f1 = on(f0, M, 0, F.knee - F.hip - .01, 0); spin(M, -fl, yaw, side * 1.6); lay(FRONT2, M, 0, F.knee, 0, f1, 1, wide * (1 + .06 * whirl), mix(deep, 1, .3))
  spin(M, -ba, yaw, side); lay(BACK, M, 0, F.hip + .01, 0, f0, 1, wide, mix(1, .6, sits)); const b1 = on(f0, M, 0, F.knee - F.hip - .01, 0); spin(M, -bl, yaw, side * 1.6); lay(BACK2, M, 0, F.knee, 0, b1, 1, wide * (1 + .06 * whirl), mix(1, .6, sits))
  // what they hold. All of it is made about the middle of the body at rest (x = 0, z = 0)
  spin(M, .05 * sin(time * 1.9) + away.y * .3, p[CH + 1], .05 * sin(time * 1.5)); lay(LAMP, M, 0, 0, 0, V3, root.lamp > .004 ? soft(root.lamp * 1.6) : 0); const lx = V3[0] - M[1] * .088, ly = V3[1] - M[4] * .088, lz = V3[2] - M[7] * .088; out.lamp[0] = X + (ct * lx + st * lz) * tall; out.lamp[1] = Y + ly * tall; out.lamp[2] = Z + (-st * lx + ct * lz) * tall
  const t = [p[TIP], p[TIP + 1], p[TIP + 2]], pole = (k, from, much) => { along(M, t[0] - from[0], t[1] - from[1], t[2] - from[2], 0, 0, 1); const long = hypot(t[0] - from[0], t[1] - from[1], t[2] - from[2]); for (const j of [1, 4, 7]) M[j] *= long; lay(k, M, 0, 0, 0, t, much > .02 ? 1 : 0, much) }
  pole(STICK, LH, root.props[0]); pole(BROOM, V3, root.props[1]); spin(M, p[CH], p[CH + 1], 0); lay(BUNDLE, M, 0, 0, 0, [(V3[0] + LH[0]) / 2, (V3[1] + LH[1]) / 2 + .045, (V3[2] + LH[2]) / 2 - .012], soft(root.props[2]))
  const mx = (p[AN] + p[AN + 3]) / 2, mz = (p[AN + 2] + p[AN + 5]) / 2, off = min(p[AN + 1], p[AN + 4]) - .045; spin(M, 0, yaw, 0); lay(SHADE, M, 0, 0, 0, [mix(mx, pel[0], .5), 0, mix(mz, pel[2], .5)], 1 - soft(off / .09)); return out
}
const W = new Float64Array(12), LH = [0, 0, 0]
