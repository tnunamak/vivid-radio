// What stands in the seven near balls: the snowy street with its crooked houses, lamp and sweeper, and six other small places. One mesh for all; each vertex knows its ball.
import {GROUND, NEAR, SCALE} from "./night-globe-glass.js"
import {HER} from "./night-her.js"
import {Numbers} from "./night-pieces.js"
const cl = x => x > 0 ? x < 1 ? x : 1 : 0, sm = x => { const k = cl(x); return k * k * (3 - 2 * k) }
export function ground(k, x, z) { // the same as GROUND
  if (!k) { const a = sm((Math.abs(x + .03 * Math.sin(z * 5)) - .07) / .30); return -.43 + .35 * sm((.55 - z) / 1.15) + .05 * a + .008 * Math.sin(x * 13 + z * 4) * a }
  return (k === 2 ? -.36 : k === 3 ? -.24 : -.28) + (k === 2 ? .03 : k === 3 ? .10 : .075) * (.6 * Math.sin(x * 2.6 + k * 1.7) * Math.cos(z * 2.1 + k) + .4 * Math.cos(x * 1.3 - z * 3.1 + k * 2.3))
}
export const LAMP = [.115, 0, -.30], FIGURE = [.035, 0, -.27] // on the street; the heights come from the ground
LAMP[1] = ground(0, LAMP[0], LAMP[2]) + .205; FIGURE[1] = ground(0, FIGURE[0], FIGURE[2])

export function* scenery(random) {
  const pos = new Numbers(), nor = new Numbers(), col = new Numbers(), aux = new Numbers(), index = new Numbers(), halos = []; let ball = 0, move = 0
  const tri = (a, b, c, color, glow = 0, when = 0, soil = 0, known = null) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
    for (const p of [a, b, c]) { const me = pos.length / 3, old = known?.get(p.id); if (old !== undefined) { index.push(old); continue } /* a corner that the ground has already is there once only */ known?.set(p.id, me); index.push(me); const m = soil ? soil(p[0], p[2]) : color; if (soil) { const o = .02, h = ground(ball, p[0], p[2]); x = h - ground(ball, p[0] + o, p[2]); y = o; z = h - ground(ball, p[0], p[2] + o); const q = Math.hypot(x, y, z); x /= q; y /= q; z /= q } /* the slope of the ground, in the ball */ pos.push(p[0], p[1], p[2]); nor.push(x, y, z); col.push(m[0], m[1], m[2]); aux.push(ball + (soil ? .25 : 0), glow, when, move) } }
  const quad = (a, b, c, d, color, glow, when) => { tri(a, b, c, color, glow, when); tri(a, c, d, color, glow, when) }
  // put: a place of its own: foot, turned by a, leaning
  const put = (x, y, z, a, lean = 0, s = 1) => { const c = Math.cos(a), n = Math.sin(a); return ([p, q, r]) => { p = (p + q * lean) * s; r *= s; return [x + c * p + n * r, y + q * s, z - n * p + c * r] } }
  const block = (at, x0, x1, y0, y1, z0, z1, color, glow = 0, when = 0, in_ = 0) => { const P = (x, y, z) => at([x + (y > y0 ? (x === x0 ? in_ : -in_) : 0), y, z + (y > y0 ? (z === z0 ? in_ : -in_) : 0)]), a = P(x0, y0, z1), b = P(x1, y0, z1), c = P(x1, y1, z1), d = P(x0, y1, z1), e = P(x0, y0, z0), f = P(x1, y0, z0), g = P(x1, y1, z0), h = P(x0, y1, z0)
    quad(a, b, c, d, color, glow, when); quad(f, e, h, g, color, glow, when); quad(b, f, g, c, color, glow, when); quad(e, a, d, h, color, glow, when); quad(d, c, g, h, color, glow, when) }
  const stick = (a, b, r, r2, color, n = 5, glow = 0) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = Math.abs(d[1]) / l > .9 ? [1, 0, 0] : [0, 1, 0]; let s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const k = Math.hypot(...s); s = s.map(x => x / k); const t = [0, 1, 2].map(i => (d[(i + 1) % 3] * s[(i + 2) % 3] - d[(i + 2) % 3] * s[(i + 1) % 3]) / l)
    const at = (o, q, i) => { const g = i / n * 6.2832, c = Math.cos(g) * q, e = Math.sin(g) * q; return [0, 1, 2].map(j => o[j] + s[j] * c + t[j] * e) }; for (let i = 0; i < n; i++) quad(at(a, r, i), at(a, r, i + 1), at(b, r2, i + 1), at(b, r2, i), color, glow) }
  const blob = (x, y, z, r, color, flat_ = 1, n = 6, rough = .16, glow = 0) => { const P = (i, j) => { const a = i / n * Math.PI, b = j / (n * 2) * 6.2832, k = r * (1 + rough * Math.sin(i * 5.1 + (j % (n * 2)) * 3.7 + x * 40)); return [x + Math.sin(a) * Math.cos(b) * k, y + Math.cos(a) * k * flat_, z + Math.sin(a) * Math.sin(b) * k] }
    for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (i) tri(a, d, c, color, glow); if (i < n - 1) tri(a, c, b, color, glow) } }
  const SNOW = [.74, .78, .95]
  const land = function* (k, paint, n = 64) { const P = (i, j) => { const r = i / n, a = j / (n * 1.5) * 6.2832, x = r * Math.cos(a) * .999, z = r * Math.sin(a) * .999; const p = [x, ground(k, x, z), z]; p.id = i ? i * 1000 + j % (n * 1.5) : 0; return p }, known = new Map()
    for (let i = 0; i < n; yield "the ground", i++) for (let j = 0; j < n * 1.5; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (Math.hypot(a[0], a[1], a[2]) > 1.02) continue; tri(a, c, b, 0, 0, 0, paint, known); if (i) tri(a, d, c, 0, 0, 0, paint, known) } }

  // 0: the street
  const houses = [ // x, z, turned, wide, deep, high, roof, lean, wall, [window: face, x, y, lit from the start (0) or the time it goes on]
    [-.005, -.66, .02, .105, .10, .165, .165, .06, [.30, .17, .19], 0],
    [-.245, -.33, .62, .090, .10, .215, .150, -.11, [.16, .17, .26], .9], [.262, -.47, -.55, .095, .09, .190, .175, .13, [.24, .16, .13], .5],
    [-.42, .0, 1.0, .095, .10, .170, .150, .10, [.24, .20, .16], 1.3], [.37, -.10, -.9, .100, .10, .215, .140, -.09, [.15, .18, .25], 1.1],
    [-.43, -.44, .75, .08, .09, .14, .14, .08, [.25, .15, .15], 1.6], [.47, -.47, -.7, .085, .09, .16, .13, .05, [.2, .2, .16], 1.9], [-.24, -.70, .3, .07, .08, .12, .13, -.1, [.17, .18, .26], 2.1], [.25, -.76, -.3, .065, .07, .10, .12, .1, [.26, .17, .15], 2.3], [-.53, -.13, 1.2, .08, .08, .13, .13, -.06, [.2, .16, .22], 1.7], [.56, -.14, -1.2, .08, .08, .13, .14, .08, [.25, .18, .14], 2.0]]
  yield* land(0, (x, z) => { let s = 1; const path = Math.abs(x + .03 * Math.sin(z * 5)); s *= 1 - .26 * (1 - sm((path - .035) / .045)); for (const h of houses) { const c = Math.cos(h[2]), n = Math.sin(h[2]), dx = x - h[0], dz = z - h[1], p = Math.abs(c * dx - n * dz) - h[3], r = Math.abs(n * dx + c * dz) - h[4], d = Math.max(p, r); s *= 1 - .55 * (1 - sm((d + .01) / .09)) } return [SNOW[0] * s, SNOW[1] * s, SNOW[2] * (.5 + .5 * s)] }, 84)
  for (const [x, z, a, w, d, h, r, lean, wall, when] of houses) { yield "houses"
    const at = put(x, ground(0, x, z) - .03, z, a, lean), H = h + .03, beam = wall.map(v => v * .22), o = .022, near = Math.hypot(x, z + .3) < .55
    block(at, -w, w, 0, H, -d, d, wall)
    quad(at([-w, H, d]), at([w, H, d]), at([w * .1, H + r, d]), at([-w * .1, H + r, d]), wall); quad(at([w, H, -d]), at([-w, H, -d]), at([-w * .1, H + r, -d]), at([w * .1, H + r, -d]), wall)
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { // the roof sags a little, and snow lies thick on it
      const e0 = [s * (w + o), H - o * 1.1], e1 = [0, H + r + .004], f = k => [e0[0] + (e1[0] - e0[0]) * k, e0[1] + (e1[1] - e0[1]) * k - .016 * Math.sin(k * 3.14)], p = f(i / 4), q = f((i + 1) / 4), t = .020 - .002 * i, u = .020 - .002 * (i + 1), D = d + o, A = (v, g, zz) => at([v[0], v[1] + g, zz])
      const order = (a, b, c, e, m) => s < 0 ? quad(a, b, c, e, m) : quad(b, a, e, c, m)
      order(A(p, t, D), A(q, u, D), A(q, u, -D), A(p, t, -D), SNOW); order(A(p, 0, D), A(q, 0, D), A(q, u, D), A(p, t, D), SNOW.map(v => v * .8)); order(A(q, 0, -D), A(p, 0, -D), A(p, t, -D), A(q, u, -D), SNOW); order(A(p, 0, -D), A(q, 0, -D), A(q, 0, D), A(p, 0, D), beam)
      if (!i) order(A(p, t, D), A(p, t, -D), A(p, 0, -D), A(p, 0, D), SNOW.map(v => v * .8)) }
    block(at, w * .35, w * .35 + .030, H + r * .2, H + r * 1.12, -.02, .012, wall.map(v => v * .7)); block(at, w * .35 - .004, w * .35 + .034, H + r * 1.12, H + r * 1.12 + .014, -.024, .016, SNOW)
    const strip = (x0, x1, y0, y1, m, g = 0, t = 0, zz = .002) => quad(at([x0, y0, d + zz]), at([x1, y0, d + zz]), at([x1, y1, d + zz]), at([x0, y1, d + zz]), m, g, t)
    strip(-w, w, H - .010, H, beam); strip(-w, -w + .009, 0, H, beam); strip(w - .009, w, 0, H, beam); strip(-w, w, H * .48, H * .48 + .008, beam)
    const window_ = (cx, cy, hw, hh, t, side = 0) => { const Q = (x0, x1, y0, y1, zz) => side ? [[side * (w + zz), y0, -side * x0], [side * (w + zz), y0, -side * x1], [side * (w + zz), y1, -side * x1], [side * (w + zz), y1, -side * x0]].map(at) : [[x0, y0, d + zz], [x1, y0, d + zz], [x1, y1, d + zz], [x0, y1, d + zz]].map(at)
      quad(...Q(cx - hw - .005, cx + hw + .005, cy - hh - .005, cy + hh + .005, .003), beam); quad(...Q(cx - hw, cx + hw, cy - hh, cy + hh, .0045), [1, .50, .15], 2.1, t); quad(...Q(cx - .0016, cx + .0016, cy - hh, cy + hh, .0055), beam); quad(...Q(cx - hw, cx + hw, cy + hh * .2, cy + hh * .2 + .003, .0055), beam); quad(...Q(cx - hw - .008, cx + hw + .008, cy - hh - .011, cy - hh - .004, .012), SNOW); const g = Q(cx, cx, cy, cy, .02)[0]; halos.push([0, ...g, .11, 1.0, .44, .13, .30, t]) }
    window_(-w * .45, H * .70, .016, .021, when); window_(w * .42, H * .70, .016, .021, when ? when + .5 : 2.6); if (near) { window_(w * .42, H * .30, .017, .020, when ? when + .25 : 2.2); window_(0, H + r * .30, .012, .016, when + 1.4); window_(0, H * .70, .016, .021, when + .8 + (when ? 0 : 1), x < 0 ? 1 : -1) }
    strip(-w * .62, -w * .62 + .038, 0, H * .40 + .012, beam); strip(-w * .62 + .004, -w * .62 + .034, 0, H * .40 + .006, wall.map((v, i) => v * [.9, .5, .45][i]), 0, 0, .004) }
  { const at = put(-.245, ground(0, -.245, -.33) - .03, -.33, .62, -.11), top = at([.046, .427, -.004]); for (let i = 0; i < 14; i++) halos.push([0, ...top, .065, .55, .62, .78, .34, -i / 14]) } // smoke from one chimney, seen from outside
  const fir = (x, z, h, k = 0) => { const y = ground(k, x, z); stick([x, y - .02, z], [x, y + h * .3, z], h * .03, h * .03, [.06, .045, .05]); for (let i = 0; i < 4; i++) { const b = y + h * (.14 + .2 * i), R = h * (.27 - .055 * i); stick([x, b, z], [x, b + h * .33, z], R, .001, [.07, .12, .15], 7); stick([x, b + h * .075, z], [x, b + h * .345, z], R * .80, .001, SNOW.map(v => v * .85), 7) } }
  for (const [x, z, h] of [[-.43, .22, .20], [.50, .22, .22], [-.11, -.79, .19], [.11, -.83, .16], [.42, -.66, .20], [-.42, -.63, .22], [-.56, .16, .15], [.60, .14, .15], [-.15, -.50, .11]]) fir(x, z, h)
  yield "firs"
  { const [x, top, z] = LAMP, y = ground(0, x, z), dark = [.045, .05, .075]; stick([x, y - .01, z], [x, y + .03, z], .010, .006, dark, 6); stick([x, y + .03, z], [x + .004, top + .022, z], .0045, .0035, dark, 6); stick([x + .004, top + .022, z], [x - .022, top + .030, z], .003, .003, dark); stick([x - .022, top + .030, z], [x - .022, top + .016, z], .002, .002, dark); stick([x - .022, top + .020, z], [x - .022, top + .010, z], .002, .015, dark, 6); stick([x - .022, top + .010, z], [x - .022, top - .014, z], .012, .008, [1, .62, .24], 6, 5); blob(x - .022, top + .020, z, .010, SNOW, .6, 4, 0); LAMP[0] = .093; halos.push([0, x - .022, top, z, .085, 1.0, .66, .30, 1.1, 0]) }
  for (let i = 0; i < 9; i++) { const z = .30 - i * .055, x = -.155 + .008 * Math.sin(i * 2), y = ground(0, x, z); stick([x, y - .01, z], [x + .003 * Math.sin(i * 7), y + .045, z], .0045, .004, [.10, .08, .10], 4); blob(x, y + .047, z, .0075, SNOW, .7, 3, 0); if (i) stick([x, y + .028, z], [x + .002, ground(0, x, z + .055) + .028, z + .055], .0022, .0022, [.10, .08, .10], 4) }
  { // somebody small, in a long coat with a red scarf, sweeps the snow under the lamp
    const at = put(...FIGURE, -.5), S = 1.12, coat = [.075, .05, .085], p = (x, y, z) => at([x * S, y * S, z * S]); move = 1
    stick(p(-.006, -.002, 0), p(-.005, .014, 0), .004, .004, [.03, .025, .03], 4); stick(p(.006, -.002, 0), p(.005, .014, 0), .004, .004, [.03, .025, .03], 4)
    stick(p(0, .008, 0), p(.001, .036, .001), .0155, .0085, coat, 8); stick(p(0, .036, .001), p(.002, .041, .002), .0098, .0075, [1.0, .07, .05], 8, .20); stick(p(-.006, .039, -.004), p(-.019, .027, -.006), .0035, .0024, [1.0, .07, .05], 4, .20); blob(...p(.002, .047, .002), .0078, [.62, .38, .26], 1, 5, 0); stick(p(.002, .049, .001), p(.001, .062, -.003), .0092, .0018, [.10, .06, .10], 7)
    move = 2; stick(p(.006, .033, .004), p(.019, .025, .012), .0042, .003, coat, 5); stick(p(-.006, .033, .004), p(.014, .031, .011), .0042, .003, coat, 5); stick(p(.012, .041, .008), p(.030, .006, .020), .0014, .0014, [.34, .2, .09], 4); stick(p(.029, .008, .019), p(.036, -.002, .024), .0025, .0075, [.55, .36, .14], 6); move = 0
    halos.push([0, FIGURE[0] + .018, FIGURE[1] + .030, FIGURE[2] + .022, .075, 1, .52, .18, .75, 1.1]) } // and lights a lantern when the eye has gone out, so that we still find them

  const split = pos.length / 3, cut = index.length; yield "the sweeper"
  // 1 to 6: the other places. tree: a trunk with arms and a round crown of many tufts
  const tree = function* (k, x, z, h, leaf, trunk, tufts = 14, n = 5, glow = 0) { ball = k; const y = ground(k, x, z), q = [x + h * .05, y + h * .45, z]; stick([x, y - .03, z], q, h * .055, h * .035, trunk, 6); for (let i = 0; i < 5; i++) { const a = i * 1.257 + x * 9; stick(q, [q[0] + Math.cos(a) * h * .25, y + h * (.66 + .08 * (i % 2)), z + Math.sin(a) * h * .25], h * .024, h * .010, trunk, 4) }
    for (let i = 0; i < tufts; i++) { if (i % 3 === 0) yield "trees"; const a = i * 2.4, r = Math.sqrt((i + .5) / tufts), s = .8 + .4 * random(), m = .78 + .44 * random(); blob(q[0] + Math.cos(a) * r * h * .30, y + h * (.92 - .30 * r * r) + h * .05 * Math.sin(i * 5), z + Math.sin(a) * r * h * .30, h * .155 * s, [leaf[0] * m, leaf[1] * m * m, leaf[2] * m], .82, n, .2, glow) } }
  const mixed = (a, b) => (x, z) => { const k = .5 + .5 * Math.sin(x * 9 + 2 * Math.sin(z * 7)) * Math.cos(z * 8); return a.map((v, i) => v + (b[i] - v) * k) }
  ball = 1; yield* land(1, mixed([.20, .40, .06], [.38, .50, .10]), 34); yield* tree(1, -.20, -.15, .72, [.17, .40, .07], [.16, .09, .05], 18, 6); yield* tree(1, .50, -.45, .34, [.22, .44, .08], [.16, .09, .05], 9); ball = 1
  for (let i = 0; i < 260; i++) { const a = random() * 6.28, r = Math.sqrt(random()) * .88, x = Math.cos(a) * r, z = Math.sin(a) * r, y = ground(1, x, z), s = .009 + .008 * random(), c = [[1, .22, .10], [1, .80, .18], [.95, .9, .85], [.75, .25, .80]][i % 4]; tri([x - s, y + .018, z], [x + s, y + .018, z], [x, y + .018 + s * 1.7, z], c, .12); tri([x - .001, y, z], [x + .002, y, z], [x, y + .02, z], [.1, .25, .04]) }
  ball = 2; yield* land(2, () => [.045, .10, .13], 30); { const y = -.37; blob(.02, y + .01, -.05, .27, [.10, .12, .15], .55, 6, .25); let w = .088, at = [.02, y + .10, -.05]; for (let i = 0; i < 6; i++) { const to = [at[0] + .012 * Math.sin(i * 1.7), at[1] + .145, at[2]]; stick(at, to, w, w * .90, [.25, .26, .30], 9); stick([to[0], to[1] - .012, to[2]], to, w * 1.12, w * 1.12, [.15, .16, .20], 9); for (const [q, t] of [[i * 1.3, .2], [i * 1.3 + 2.2, .9]]) { const a = Math.sin(q) * .9, c = Math.cos(a), s = Math.sin(a), m = w * 1.0, f = (u, v) => [at[0] + s * m + c * u, at[1] + v, at[2] + c * m - s * u]; quad(f(-.014, .05), f(.014, .05), f(.014, .095), f(-.014, .095), [1, .58, .2], 2.4, t) } at = to; w *= .90 }
    stick(at, [at[0], at[1] + .09, at[2]], .075, .070, [1, .66, .28], 9, 2.6); stick([at[0], at[1] + .085, at[2]], [at[0] + .02, at[1] + .30, at[2]], .105, .002, [.09, .14, .18], 9); halos.push([2, at[0], at[1] + .045, at[2] + .05, .60, 1, .55, .20, .60, 0]); for (const [x, z, r] of [[-.5, .2, .09], [.52, -.1, .12], [.3, .45, .06]]) blob(x, -.37, z, r, [.08, .10, .13], .8, 5, .3) }
  yield "the tower"; ball = 3; yield* land(3, mixed([.80, .40, .15], [.68, .30, .11]), 40); { const tent = (x, z, s) => { const y = ground(3, x, z) - .01; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + .3, b = (i + 1) / 6 * 6.2832 + .3; tri([x + Math.cos(b) * s, y, z + Math.sin(b) * s], [x + Math.cos(a) * s, y, z + Math.sin(a) * s], [x, y + s * 1.5, z], i % 2 ? [.75, .22, .10] : [.85, .68, .45], .18) } halos.push([3, x, y + s * .5, z + s, .30, 1, .45, .14, .55, 0]) }; tent(.16, .10, .10); tent(-.10, -.02, .07)
    for (let i = 0; i < 7; i++) { const x = -.52 + i * .085, z = .26 - .03 * i, y = ground(3, x, z), d = [.10, .05, .04]; blob(x, y + .052, z, .019, d, .8, 4, 0); stick([x + .015, y + .05, z], [x + .030, y + .082, z], .006, .005, d, 4); blob(x + .036, y + .083, z, .008, d, .8, 3, 0); for (const l of [-.011, .011]) stick([x + l, y - .004, z], [x + l, y + .046, z], .0035, .0045, d, 4) } }
  ball = 4; yield* land(4, mixed([.62, .17, .035], [.80, .34, .05]), 34); for (const [x, z, h, c] of [[-.34, .05, .56, [1, .16, .025]], [.26, -.08, .68, [1, .42, .04]], [-.02, -.45, .74, [.95, .26, .03]], [.54, .24, .36, [.85, .08, .03]], [-.62, -.22, .40, [1, .50, .06]], [.02, .42, .22, [1, .30, .03]]]) yield* tree(4, x, z, h, c, [.10, .05, .04], 12, 5, .16)
  ball = 5; yield* land(5, mixed([.42, .26, .40], [.60, .34, .46]), 34); yield* tree(5, .24, -.20, .74, [1, .48, .58], [.14, .06, .09], 18, 6, .10); yield* tree(5, -.52, -.34, .46, [1, .56, .66], [.14, .06, .09], 10, 5, .10); ball = 5
  { const red = [.80, .07, .04], z = .18, a = put(-.22, ground(5, -.22, z) - .02, z, .35); for (const s of [-1, 1]) stick(a([s * .125, 0, 0]), a([s * .110, .34, 0]), .016, .014, red, 7, .08); block(a, -.20, .20, .34, .372, -.02, .02, red, .08); block(a, -.215, .215, .372, .386, -.026, .026, [.06, .04, .06]); block(a, -.15, .15, .270, .292, -.012, .012, red, .08); halos.push([5, ...a([0, .20, .02]), .26, 1, .5, .3, .25, 0]) }
  ball = 6; yield* land(6, mixed([.26, .46, .60], [.52, .72, .90]), 34); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .30 + .5 * ((i * .37) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r - .12, y = ground(6, x, z), h = .10 + .30 * random() * (z < .1 ? 1 : .4); stick([x, y - .03, z], [x + .10 * (random() - .5), y + h, z], h * .17, .003, [.22, .62, .74], 5, .10) }
  { const a = put(.03, ground(6, .03, .12) - .01, .12, .3); for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) { const P = (u, v) => { const g = u / 10 * 6.2832, e = v / 3 * 1.5708; return a([Math.cos(g) * Math.cos(e) * .12, Math.sin(e) * .115, Math.sin(g) * Math.cos(e) * .12]) }; quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), [.85, .50, .26], .28) } halos.push([6, .03, ground(6, .03, .12) + .05, .22, .38, 1, .50, .18, .65, 0]) }
  const out = {split, cut, halos}; for (const [name, list] of [["position", pos], ["normal", nor], ["color", col], ["aux", aux], ["index", index]]) { yield "lists"; out[name] = yield* list.array() } return out
}
const PIN = `const vec3 PIN=vec3(0.,-.24,-.34);
`, INTO = PIN + `uniform vec4 uBall[${NEAR}]; uniform vec2 uTurn[${NEAR}]; uniform float uLit[${NEAR}],uSpark[${NEAR}],uAway;
vec3 spun(int i,vec3 p){ vec2 t=uTurn[i]; return vec3(t.x*p.x+t.y*p.z,p.y,-t.y*p.x+t.x*p.z); } // from the ball into the room
`
// The light in each ball: that of its sky, one from afar, one lamp
export const SCENE_VERT = INTO + `
attribute vec3 color; attribute vec4 aux; uniform vec3 uFoot,uBase; uniform vec3 uFig; uniform float uWake,uGrow,uOwn;
varying vec3 vP,vQ,vN,vC; varying float vGlow,vSoil,vFog,vLit; flat varying int vK;
vec3 swing(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
void main(){
  int i=int(aux.x+.1); vK=i; vSoil=fract(aux.x)*4.; vec3 p=position,n=normal;
  if(aux.w>.5){ p-=uBase; float a=uFig.x+(aux.w>1.5?uFig.y:0.); p=swing(p,a); n=swing(n,a); p.x+=p.y*uFig.z; p+=uFoot; }
  vQ=p; if(i==0) p=PIN+(p-PIN)*uGrow; vP=p; vN=vSoil>.5?n:spun(i,n); vC=color; float lit=aux.z>0.?smoothstep(0.,.6,uWake-aux.z):1.; if(i==0&&aux.y>1.) lit=max(lit,(1.-uOwn)*(fract(aux.z*2.7)<.45?.85:0.)); vGlow=aux.y*lit; if(aux.z>0.&&aux.y>1.) vC=mix(vec3(.045,.05,.11),color,lit); vLit=uLit[i]*(1.+uSpark[i]);
  vec3 w=uBall[i].xyz+uBall[i].w*spun(i,p); float D=length(uBall[i].xyz-cameraPosition)/uBall[i].w; vFog=clamp((length(w-cameraPosition)/uBall[i].w-max(D-1.,0.))*.5,0.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const SCENE_FRAG = HER + `
uniform vec3 uSunD[${NEAR}],uSunC[${NEAR}],uAmb[${NEAR}],uAir[${NEAR}],uPt[${NEAR}],uPtC[${NEAR}],uFoot; uniform vec2 uTurn[${NEAR}]; uniform float uT,uGrow,uOwn,uOpen,uAway;
varying vec3 vP,vQ,vN,vC; varying float vGlow,vSoil,vFog,vLit; flat varying int vK;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
void main(){
  if(dot(vP,vP)>.985) discard; vec3 N=normalize(vN),base=vC; float soft=1.;
  // two looks at the noise from one place in a loop a phone cannot count
  vec2 t=uTurn[vK],q=vQ.xz; bool soil=vSoil>.5; float a=0.,b=0.;
  for(int i=0;i<32;i++){ if(float(i)>(soil?1.5:.5)+uT*1e-9) break;
    { float v=noise(!soil?vec2(vQ.x+vQ.z,vQ.y*3.)*46.:i==0?q*34.:vK==3?vec2(q.x*3.+sin(q.y*9.),q.y*26.):q*11.+4.); if(i==0) a=v; else b=v; } }
  if(soil){ vec3 g=N; float near=1.-smoothstep(.3,1.,vFog); g=normalize(g+vec3(a-.5,0.,b-.5)*.34*near*(vK==0?1.:.3)+vec3(b-.5,0.,a-.5)*(vK==0?.30:.13)); N=vec3(t.x*g.x+t.y*g.z,g.y,-t.y*g.x+t.x*g.z); base*=.80+.34*b; }
  else base*=.72+.5*a;
  vec3 to=uPt[vK]-vQ; float r2=dot(to,to); to=vec3(t.x*to.x+t.y*to.z,to.y,-t.y*to.x+t.x*to.z); to/=sqrt(r2+1e-5);
  float wrap=clamp(dot(N,to)*.75+.25,0.,1.); vec3 lamp=uPtC[vK]*wrap/(1.+r2*55.);
  if(vK==0) lamp*=herShade(vQ,normalize(uPt[0]-vQ)); // she stands between the lamp and the snow
  if(vK==0&&vSoil>.5){ vec2 a=vQ.xz-uFoot.xz, d=normalize(uFoot.xz-uPt[0].xz); float l=dot(a,d),s=abs(dot(a,vec2(-d.y,d.x))); lamp*=1.-.8*(1.-smoothstep(.006+.05*max(l,0.),.016+.10*max(l,0.),s))*smoothstep(-.006,.004,l)*(1.-smoothstep(.05,.22,l)); }
  vec3 c=base*(uAmb[vK]*(.55+.45*N.y)+uSunC[vK]*clamp(dot(N,uSunD[vK])*.85+.15,0.,1.)+lamp);
  if(vK==0&&vSoil>.5){ float g=h2(floor(vQ.xz*420.)); c+=(lamp*.9+vec3(.10,.11,.17))*step(.985,g)*(.5+.5*sin(uT*1.3+g*900.)); }
  if(vK==0) c*=mix(vec3(1.),vec3(.10,.13,.20),smoothstep(-.27,.16,vQ.z)*(1.-2.5*(uGrow-1.))); if(vK==0) c+=base*vec3(.07,.10,.21)*clamp(N.y*.8+N.z*.2,0.,1.)*max((uGrow-1.)*3.,(1.-uOwn)*.55); if(vK==0&&vSoil<.5) c+=base*vec3(.55,.30,.11)*exp(-r2*6.)*clamp(N.y,0.,1.)*(1.-uOwn)*.55; // roof snow catching the lamp from outside; behind our companion the snow lies in the dark
  if(vK==0){ vec3 ln=vec3(t.x*N.x-t.y*N.z,N.y,t.y*N.x+t.x*N.z); c+=base*her(vQ,ln)*vec3(1.,.88,.80); } // her light on the street and the houses
  c=mix(c,uAir[vK],smoothstep(.25,1.,vFog)*(vK==0?.62*mix(.18,1.,uOwn):.35)); if(vK==0) c*=mix(.92,1.,uOwn); c+=vC*vGlow; float al=vK==0?1.:max(uOpen,smoothstep(0.,.05,uAway)); gl_FragColor=vec4(c*vLit*al,al);
}`
// Snow, rain, leaves, petals, and the soft light round every lamp: round specks. aPlace: a place in the ball; aKind: ball, size, 0 halo or 1 falling, its own number
export const SPECK_VERT = INTO + GROUND + `
attribute vec3 color;attribute vec4 aKind;uniform float uFall,uSwirl,uT,uH,uWake,uPuff,uGrow,uOpen,uOwn;uniform vec3 uPt[${NEAR}],uPtC[${NEAR}];varying vec3 vC;varying float vHalo,vRain;
void main(){
  int i=int(aKind.x+.5);vec3 p=position,c=color;float size=aKind.y,on=1.;vHalo=1.-aKind.z;
  if(aKind.z>.5){ float s=aKind.w;if(i==0) size*=1.+1.9*(uGrow-1.)*3.;float speed=i==2?9.:i==4||i==5?.8:1.;p.y=1.-2.*fract((1.-p.y)*.5+uFall*speed*(.7+.6*s));float q=i==0?uSwirl*(.6+.8*s):uT*.10;float a=q+.25*sin(uT*.5+s*40.)*(i==2?0.:1.);p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.x+=.03*sin(uT*.9+s*60.)*(i==2?0.:1.);if(i==0) p.y+=uPuff*.35*sin(s*50.+a*2.)*(1.-p.y*p.y);
    float r=length(p);on=(1.-smoothstep(.86,.97,r))*smoothstep(0.,.03,p.y-(i==0?PIN.y+(ground(0,PIN.xz+(p.xz-PIN.xz)/uGrow)-PIN.y)*uGrow:ground(i,p.xz)));vec3 d=uPt[i]-p;c*=1.+(i==0?uPtC[0]*2.6/(1.+dot(d,d)*55.):vec3(0.));}
  else { if(i==0&&aKind.w<0.){ float age=fract(uT*.045-aKind.w); p.y+=age*.22;p.x+=age*age*.10;p.z-=age*.03;size*=.55+age*2.2;on*=(1.-age)*smoothstep(0.,.12,age)*max(1.-uOwn,smoothstep(0.,.6,uWake)); } if(i==0){ p=PIN+(p-PIN)*uGrow;size*=uGrow;} on*=aKind.w>0.?max(smoothstep(0.,.6,uWake-aKind.w),i==0?(1.-uOwn)*(fract(aKind.w*2.7)<.45?.85:0.):0.):1.;}
  vec3 w=uBall[i].xyz+uBall[i].w*spun(i,p);vec4 m=viewMatrix*vec4(w,1.);float z=max(-m.z,.02);float px=uH*projectionMatrix[1][1]*uBall[i].w*size/z;on*=(i==0?1.:max(uOpen,smoothstep(0.,.05,uAway)))*(aKind.z>.5?smoothstep(.10,.30,z/${SCALE}.):1.);float big=max(px,1.3);on*=min(1.,px*px/(big*big)+.12);vRain=i==2&&aKind.z>.5?1.:0.;if(vRain>.5) big*=3.;float blur=aKind.z>.5?1./(1.+max(big-9.,0.)*.10):1.;vC=c*on*uLit[i]*(1.+uSpark[i])*blur;gl_PointSize=min(big,500.);gl_Position=projectionMatrix*m;
  if(aKind.z<.5) gl_Position.z-=.0006*gl_Position.w;if(on<.004) gl_Position=vec4(2.,2.,2.,1.);
}`
export const SPECK_FRAG = `varying vec3 vC; varying float vHalo,vRain; void main(){ vec2 q=(gl_PointCoord-.5)*2.; if(vRain>.5) q.x*=7.; float r=length(q); if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(vC*mix(smoothstep(0.,.9,k),k*k*k,vHalo),0.); }`
