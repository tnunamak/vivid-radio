// More things that grow: mineral, feather and fur, mushroom and lichen, thread, and the smallest houses with their trees.
// Same plan as garden-forms.js: form(m, q, o, v), three poses whose points match one to one, about 1 tall on the origin.
import {hash, Mesh, add, cross, unit, side, polar, mix, ss, pick, line, GOLD, TAU} from "./garden-forms.js"
const {sin, cos, sqrt, abs, max, min, floor, pow} = Math

// A flat face with corners of its own, so its edges stay sharp.
const face = (m, P, K, part) => { const f = m.n; P.forEach((p, i) => m.v(p, ...K[i], part)); for (let i = 2; i < P.length; i++) m.tri(f, f + i - 1, f + i) }
function prism(m, base, d, len, r, sides, part) { // a pointed crystal
  const a = side(d), b = cross(d, a), at = (j, y, s) => add(add(add(base, d, y), a, cos(j / sides * TAU) * s), b, sin(j / sides * TAU) * s), top = add(add(base, d, len), a, r * .35)
  for (let j = 0; j < sides; j++) { const w = r * (j % 2 ? .94 : 1.06), w2 = r * (j % 2 ? 1.06 : .94), shoulder = len * (.72 + .1 * hash(j, part * 99))
    face(m, [at(j, 0, w * .8), at(j + 1, 0, w2 * .8), at(j + 1, shoulder, w2), at(j, shoulder, w)], [[0, 0, .7, .25], [0, 0, .7, .25], [.7, .22, .9, .95], [.7, .10, .9, .95]], part)
    face(m, [at(j, shoulder, w), at(j + 1, shoulder, w2), top], [[.75, .15, .9, 1], [.75, .3, .9, 1], [1, .65, .9, 1]], part) }
}
// Crystals: a few great blades leaning out of one root.
export function crystal(m, q, o, v) {
  const n = pick(q, 5, 8, 11)
  for (let i = 0; i < n; i++) { const h = i ? (.75 - .5 * i / 11) * (.7 + .5 * hash(i, v)) : 1, a = i * GOLD + v
    prism(m, [cos(a) * .05 * i / 3, -.08, sin(a) * .05 * i / 3], polar(i ? .28 + .55 * hash(i, v, 2) : .08, a), h * mix(.72, 1, o), (i ? .055 + .03 * hash(i, 4) : .11), q ? 6 : 4, hash(i, v, 3)) }
}
// Druse: a low crust of small points.
export function druse(m, q, o, v) {
  const n = pick(q, 12, 24, 44)
  for (let i = 0; i < n; i++) { const x = sqrt((i + .5) / n), a = i * GOLD + v; prism(m, [cos(a) * x * .5, -.05, sin(a) * x * .5], polar(x * .55 + .2 * hash(i, v), a), (.42 - .26 * x) * (.6 + .7 * hash(i, v, 2)) * mix(.7, 1, o), .055 * (.7 + .6 * hash(i, 5)) * pick(q, 1.6, 1.2, 1), q === 2 ? 6 : 4, hash(i, 3)) }
}
// Plume: long arching feathers, each with an eye near its end. Asleep they are furled.
export function plume(m, q, o, v) {
  const n = pick(q, 6, 8, 9), nv = pick(q, 6, 12, 26), nu = pick(q, 2, 4, 10)
  for (let i = 0; i < n; i++) { const a = i * GOLD + v, len = (.72 + .4 * hash(i, v)) * mix(.82, 1, o), out = .15 + .55 * i / n, P = [[cos(a) * .03, -.05, sin(a) * .03]], D = []
    for (let s = 1; s <= nv; s++) { const x = s / nv, d = polar(out * .5 + mix(.25, 1.35, o) * x * x + (1 - o) * 1.5 * pow(x, 4), a + .3 * sin(x * 3 + i)); D.push(d); P.push(add(P[s - 1], d, len / nv)) } D.push(D[nv - 1])
    m.sheet(nu, nv, (u, w) => { const s = Math.round(w * nv), e = u * 2 - 1, d = D[s], x = unit([-sin(a), 0, cos(a)]), up = cross(d, x), comb = q === 2 ? .10 * abs(e) * (s % 2) : 0, wide = .125 * pow(sin(min(1, .04 + w * .99) * Math.PI * .5), .7) * pow(max(0, 1 - pow(w, 5)), .6) * ss(.05, .3, w) * mix(.35, 1, o) + .005, eye = ss(.17, .05, Math.hypot(w - .80, e * .11))
      return [add(add(add(P[s], x, e * wide * (1 - comb)), up, abs(e) * wide * .45), d, abs(e) * .06 * w), .2 + .8 * w, eye * 1.1 + ss(.93, 1, w) * .3, .85, mix(.35, 1, w) * (.7 + .3 * abs(e))] }, hash(i, v, 6)) }
}
// Fur: a tuft of fine hair that lies down in the current.
export function fur(m, q, o, v) {
  const n = pick(q, 15, 46, 120), seg = pick(q, 2, 3, 6), fat = pick(q, 2.6, 1.5, 1)
  for (let i = 0; i < n; i++) { const x = sqrt((i + .5) / n), a = i * GOLD + v, len = (.62 + .4 * hash(i, v)) * mix(.75, 1, o); let p = [cos(a) * x * .34, -.05, sin(a) * x * .34]; const P = [p]
    for (let s = 1; s <= seg; s++) { const y = s / seg; p = add(p, unit(add(polar(x * .5 + .25 * hash(i, 2), a), [.55 * y * y, -.25 * y * y * mix(3, 1, o), .3 * y * y])), len / seg); P.push(p) }
    m.tube(P, P.map((_, s) => mix(.0125, .003, s / seg) * fat), 3, s => [s, ss(.8, 1, s) * .35, .8, mix(.12, 1, s)], hash(i, v, 3), 0) }
}
// Mushrooms: a family of them, caps shut at night, gills lit from within.
export function mushroom(m, q, o, v) {
  const n = pick(q, 4, 5, 6), nu = pick(q, 9, 18, 48)
  for (let i = 0; i < n; i++) { const h = (i ? .72 - .09 * i : .86) * (.85 + .2 * hash(i, v)) * mix(.86, 1, o), a = i * GOLD + v, off = i ? .1 + .035 * i : .02, lean = .1 + .16 * hash(i, 2), r = (i ? .16 : .30) * (.8 + .4 * hash(i, v, 4)), at = y => [cos(a) * (off + lean * y * y * h), y * h - .05, sin(a) * (off + lean * y * y * h)], top = at(1), part = hash(i, v, 5)
    m.tube(line(pick(q, 2, 4, 8), at), line(pick(q, 2, 4, 8), y => r * mix(.24, .13, sqrt(y))), pick(q, 4, 7, 12), s => [s * .35, 0, .7, mix(.2, .6, s)], part)
    m.sheet(nu, pick(q, 5, 9, 16), (u, w) => { const b = u * TAU, under = w > .6, x = under ? 1 - (w - .6) / .4 * .9 : w / .6, R = r * mix(.55, 1, o) * (1 + .05 * sin(b * 3 + i)), g = x * 1.5, y = under ? (1 - x) * r * .16 * o - (under && q === 2 ? .012 * (Math.round(u * nu) % 2) : 0) : cos(g) * r * mix(1.25, .62, o)
      const drop = -r * mix(.35, .05, o); return [[top[0] + cos(b) * R * (under ? x : sin(g)), top[1] + y + (under ? drop : drop * x * x), top[2] + sin(b) * R * (under ? x : sin(g))], under ? .5 : mix(1, .6, x), under ? .75 * x : ss(.9, 1, x) * .3, under ? .95 : .5, under ? .75 : 1] }, part, true) }
}
// Lichen: flat frilled plates that overlap like slates, and a few small cups standing in them.
export function lichen(m, q, o, v) {
  const n = 9
  for (let i = 0; i < n; i++) { const a = i * GOLD + v, r0 = .05 + .24 * sqrt(i / n), R = .30 * (.75 + .5 * hash(i, v)) * mix(.85, 1, o), h = .10 - .008 * i, tilt = mix(.05, .32, o)
    m.sheet(pick(q, 7, 14, 30), pick(q, 2, 4, 7), (u, w) => { const b = a + (u - .5) * 3.6, x = w, r = R * x * (1 + .10 * sin(u * 23 + i) + .06 * sin(u * 47)) * pow(sin(mix(.12, .88, u) * Math.PI), .35)
      return [[cos(a) * r0 + cos(b) * r, h + tilt * r + .025 * x * sin(u * 23 + i) - .05 * (1 - x), sin(a) * r0 + sin(b) * r], .35 + .65 * x, ss(.86, 1, x) * .35, .45, mix(.35, 1, x)] }, hash(i, v, 2)) }
  for (let i = 0; i < 5; i++) { const a = i * GOLD * 2 + v, c = [cos(a) * .22, 0, sin(a) * .22], h = (.2 + .16 * hash(i, 9)) * mix(.7, 1, o), prof = [[0, .016], [.7, .02], [1, .062], [.94, .05], [.78, .01]]
    m.sheet(pick(q, 4, 7, 12), 4, (u, w) => { const [y, r] = prof[Math.round(w * 4)], b = u * TAU; return [[c[0] + cos(b) * r, y * h, c[2] + sin(b) * r], .5 + y * .5, w > .5 ? .8 : 0, .6, w > .8 ? .4 : .9] }, hash(i, 7), true) }
}
// Loops: heavy yarn sewn in and out of the ground.
export function loops(m, q, o, v) {
  const n = pick(q, 6, 8, 9), seg = pick(q, 7, 14, 40), ply = q === 2 ? 2 : 1
  for (let i = 0; i < n; i++) { const a = i * GOLD + v, a2 = a + 1.7 + hash(i, v) * 1.6, r = .08 + .34 * sqrt(i / n), h = (1 - .07 * i) * (.6 + .4 * hash(i, 3)) * mix(.45, 1, o), A = [cos(a) * r, -.08, sin(a) * r], B = [cos(a2) * r, -.08, sin(a2) * r], out = [cos((a + a2) / 2) * .22, 0, sin((a + a2) / 2) * .22]
    for (let p = 0; p < ply; p++) m.tube(line(seg, x => { const y = sin(x * Math.PI), t = x * 60 + p * Math.PI, w = ply > 1 ? .011 : 0; return [mix(A[0], B[0], x) + out[0] * y + cos(t) * w, -.08 + y * h + sin(t) * w * .6, mix(A[2], B[2], x) + out[2] * y + sin(t) * w] }), line(seg, () => ply > 1 ? .0145 : .023 * pick(q, 1.3, 1, 1)), pick(q, 3, 5, 6), s => { const y = sin(s * Math.PI); return [y, ss(.86, 1, y) * .35, .45, mix(.2, 1, y)] }, hash(i, v, 5), 0) }
}
// Houses: a few crooked homes with lit windows, pitched roofs and a stair to the door. t < .5 is wall, t > .5 is roof.
export function house(m, q, o, v) {
  const wall = [.3, 0, .1, .9], foot = [.05, 0, .1, .45], roof = [.95, 0, .1, 1], eave = [.8, 0, .1, .7], stone = [.12, 0, .1, .8], lamp = [.4, 2.1, .1, 1]
  const homes = [[0, 0, .30, .24, .52, .3], [.36, .12, .20, .2, .34, 1.4], [-.30, .22, .17, .19, .66, -.5], [.05, -.38, .19, .16, .27, 2.4]].slice(0, 2 + v % 3)
  homes.forEach(([X, Z, w, d, h, turn], i) => { const a = turn + v * 1.3, part = hash(i, v), c = cos(a), s = sin(a), at = (x, y, z) => [X + x * c - z * s + y * .05 * sin(v + i), y, Z + x * s + z * c]
    const W = w / 2, D = d / 2, peak = h + w * .72, O = 1.22
    for (const [x0, z0, x1, z1] of [[-W, -D, W, -D], [W, -D, W, D], [W, D, -W, D], [-W, D, -W, -D]]) face(m, [at(x0, -.15, z0), at(x1, -.15, z1), at(x1, h, z1), at(x0, h, z0)], [foot, foot, wall, wall], part)
    for (const z of [-D, D]) face(m, [at(-W, h, z), at(W, h, z), at(0, peak, z)], [wall, wall, wall], part)
    for (const e of [-1, 1]) face(m, [at(e * W * O, h - w * .13, -D * O), at(e * W * O, h - w * .13, D * O), at(0, peak + .02, D * O), at(0, peak + .02, -D * O)], [eave, eave, roof, roof], part)
    const pane = (x, y, z, across, r) => { const z2 = z + Math.sign(z) * .004, g = .5 * r; across ? face(m, [at(x - g, y - r, z2), at(x + g, y - r, z2), at(x + g, y + r * .6, z2), at(x, y + r, z2), at(x - g, y + r * .6, z2)], [lamp, lamp, lamp, lamp, lamp], part) : face(m, [at(z2, y - r, x - g), at(z2, y - r, x + g), at(z2, y + r * .6, x + g), at(z2, y + r, x), at(z2, y + r * .6, x - g)], [lamp, lamp, lamp, lamp, lamp], part) }
    const floors = max(1, Math.round(h / .2)), big = pick(q, 1.5, 1.1, 1); for (let f = 0; f < floors; f++) { const y = h * (f + .58) / floors; for (const e of [-1, 1]) { if (hash(f, i, v + e) < .75) pane(W * .45 * e, y, D, true, .034 * big); if (hash(f, i + 5, v + e) < .7) pane(-W * .45 * e, y, -D, true, .034 * big); if (hash(f, i + 9, v + e) < .7) pane(0, y, e * W, false, .034 * big) } }
    if (q) for (const e of [0, 1, 2, 3]) { const x = W * .5, z = -D * .4, k = .022, C = [[-k, -k], [k, -k], [k, k], [-k, k]], A = C[e], B = C[(e + 1) % 4]; face(m, [at(x + A[0], h, z + A[1]), at(x + B[0], h, z + B[1]), at(x + B[0], peak + .06, z + B[1]), at(x + A[0], peak + .06, z + A[1])], [stone, stone, stone, stone], part) }
    if (!i && q) for (let n = 0; n < 8; n++) { const z = D + .02 + n * .045, y = .13 - n * .035, b = .06; face(m, [at(-b, y, z), at(b, y, z), at(b, y, z + .045), at(-b, y, z + .045)], [wall, wall, wall, wall], part); face(m, [at(-b, y, z + .045), at(b, y, z + .045), at(b, y - .12, z + .045), at(-b, y - .12, z + .045)], [stone, stone, foot, foot], part); for (const e of [-b, b]) face(m, [at(e, y, z), at(e, y, z + .045), at(e, y - .15, z + .045), at(e, y - .15, z)], [stone, stone, foot, foot], part) } })
}
// A tree of ordinary size, with a trunk. Its crown fills when it wakes.
export function sapling(m, q, o, v) {
  const lean = .12 * sin(v * 2), at = y => [lean * y * y, y * .55 - .05, .04 * sin(y * 4 + v)]
  m.tube(line(pick(q, 2, 4, 8), at), line(pick(q, 2, 4, 8), y => .045 * (1 - .5 * y) + .035 * pow(1 - y, 6)), pick(q, 4, 6, 10), s => [s * .22, 0, .1, mix(.4, .7, s)], .1)
  const n = pick(q, 5, 7, 11)
  for (let i = 0; i < n; i++) { const a = i * GOLD + v, y = i / n, from = at(.55 + .42 * y), d = polar(1.15 - .95 * y, a), end = add(from, d, (.26 - .05 * y) * mix(.85, 1, o)), r = (.17 - .05 * y) * (.8 + .4 * hash(i, v)) * mix(.62, 1, o) * pick(q, 1.25, 1.1, 1)
    m.tube([from, add(from, d, .12), end], [.017, .012, .007], pick(q, 3, 3, 5), s => [.2, 0, .1, .5], .1)
    m.sheet(pick(q, 6, 10, 18), pick(q, 4, 6, 12), (u, w) => { const A = u * TAU, b = w * Math.PI, e = [sin(b) * cos(A), cos(b), sin(b) * sin(A)], R = r * (1 + .16 * sin(e[0] * 7 + i) * sin(e[2] * 6 + v) + (q === 2 ? .07 * sin(A * 9 + w * 30) : 0)); return [[end[0] + e[0] * R, end[1] + e[1] * R * .78, end[2] + e[2] * R], mix(1, .5, w), 0, .6, mix(1, .28, w)] }, hash(i, v, 8), true) }
}
export {Mesh}
