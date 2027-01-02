// The parts of the rolled-up town, in metres, in straight space: x along the street, y up from the ground, z towards the viewer. The shader bends them into the tube.
// kind: 0 plaster with windows, 1 roof, 2 trim, 3 arcade, 4 leaves, 5 a window for itself, 6 lamp, 7 dark wood or iron, 8 umbrella, 9 skin of a cloth.
export const R = 46, GIRTH = Math.PI * 2 * R, PITCH = 27, ROWS = 64, LANES = 6
export function mason(THREE) {
  const pos = [], nor = [], uv = [], kind = [], index = []
  const me = {
    quad(a, b, c, d, k, u = 1, v = 1) { // a b along the foot, c over b, d over a; seen from the side where that runs against the clock
      const n = pos.length / 3, e = b.map((x, i) => x - a[i]), q = Math.hypot(...d.map((x, i) => x - a[i])) > 1e-4 ? d : c, f = q.map((x, i) => x - a[i]), N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1
      for (const p of [a, b, c, d]) { pos.push(...p); nor.push(N[0] / l, N[1] / l, N[2] / l); kind.push(k) }
      uv.push(0, 0, u, 0, u, v, 0, v); index.push(n, n + 1, n + 2); if (Math.hypot(...c.map((x, i) => x - d[i])) > 1e-4) index.push(n, n + 2, n + 3); return me },
    gable(a, b, c, k) { me.quad(a, b, c, c, k); uv.splice(-8, 8, 0, 0, 3, 0, 1.5, 2.6, 1.5, 2.6); return me },
    box(x, y, z, w, h, d, k = 0, {bay = 2.5, storey = 3, top = true, foot = false} = {}) { const X = w / 2, Z = d / 2, t = y + h, u = Math.max(1, Math.round(w / bay)), q = Math.max(1, Math.round(d / bay)), v = Math.max(1, Math.round(h / storey))
      me.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, t, z + Z], [x - X, t, z + Z], k, u, v).quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, t, z - Z], [x + X, t, z - Z], k, u, v)
      me.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, t, z - Z], [x + X, t, z + Z], k, q, v).quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, t, z + Z], [x - X, t, z - Z], k, q, v)
      if (top) me.quad([x - X, t, z + Z], [x + X, t, z + Z], [x + X, t, z - Z], [x - X, t, z - Z], k ? k : 2); if (foot) me.quad([x - X, y, z - Z], [x + X, y, z - Z], [x + X, y, z + Z], [x - X, y, z + Z], k); return me },
    // a roof: turn false = ridge towards the viewer (a gable looks at him), true = ridge along the street; hip: how much shorter the ridge is; over: eaves
    roof(x, y, z, w, h, d, {turn = false, hip = 0, over = .7, wall = 0} = {}) { const X = (turn ? d : w) / 2, Z = (turn ? w : d) / 2, e = over, s = h / X, at = (a, b, c) => turn ? [x + c, y + b, z - a] : [x + a, y + b, z + c], r = Z * (1 - hip) + (hip ? 0 : e * .6), zz = Z + (hip ? e : e * .6), low = -e * s * .75, sl = Math.hypot(X, h)
      me.quad(at(X + e, low, zz), at(X + e, low, -zz), at(0, h, -r), at(0, h, r), 1, zz, sl).quad(at(-X - e, low, -zz), at(-X - e, low, zz), at(0, h, r), at(0, h, -r), 1, zz, sl)
      if (hip) me.quad(at(-X - e, low, zz), at(X + e, low, zz), at(0, h, r), at(0, h, r), 1, X, sl).quad(at(X + e, low, -zz), at(-X - e, low, -zz), at(0, h, -r), at(0, h, -r), 1, X, sl)
      else { me.gable(at(-X, 0, Z), at(X, 0, Z), at(0, h - .3, Z), wall || 10).gable(at(X, 0, -Z), at(-X, 0, -Z), at(0, h - .3, -Z), wall || 10) // a pale board under each end of the roof draws the gable
        for (const q of [-1, 1]) { const p = at(q * (X + e), low, zz + .02), o = at(q * (X + e - .75), low, zz + .02), m = at(0, h, zz + .02), i = at(0, h - 1.15, zz + .02); q > 0 ? me.quad(o, p, m, i, 2) : me.quad(p, o, i, m, 2) } } return me },
    lathe(x, y, z, sides, rings, turn = 0, squash = 1) { const at = (r, h, i) => { const a = turn + i / sides * Math.PI * 2; return [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r * squash] }; for (let j = 1; j < rings.length; j++) { const [r0, h0] = rings[j - 1], [r1, h1, k = 0, u = 1, v = 1] = rings[j]; for (let i = 0; i < sides; i++) me.quad(at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i), k, u, v) } return me },
    stick(a, b, t, k = 7) { const D = b.map((x, i) => x - a[i]), l = Math.hypot(...D), up = Math.abs(D[1]) / l > .8 ? [0, 0, 1] : [0, 1, 0], S = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]], sl = Math.hypot(...S), s = S.map(x => x / sl * t / 2), V = [s[1] * D[2] - s[2] * D[1], s[2] * D[0] - s[0] * D[2], s[0] * D[1] - s[1] * D[0]].map(x => x / l), P = (p, i, j) => p.map((x, c) => x + s[c] * i + V[c] * j)
      for (const [i, j, m, n] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) me.quad(P(a, i, j), P(b, i, j), P(b, m, n), P(a, m, n), k); return me },
    *map(f) { for (let i = 0; i < pos.length; i += 3) { const p = f([pos[i], pos[i + 1], pos[i + 2]]), n0 = f([0, 0, 0]), n = f([nor[i], nor[i + 1], nor[i + 2]]); for (let c = 0; c < 3; c++) { pos[i + c] = p[c]; nor[i + c] = n[c] - n0[c] } if (i % 900 === 897) yield "bridge" } return me },
    done(instanced = true) { const g = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f("position", pos, 3); f("normal", nor, 3); f("uv", uv, 2); f("aKind", kind, 1); g.setIndex(index); return g }
  }
  return me
}
const dormer = (m, x, y, z, side) => { // on a slope that falls to +x or -x (side 1, -1) or towards the viewer (side 0)
  if (!side) return m.box(x, y, z, 2.2, 2.2, 3, 2, {top: false}).quad([x - .75, y + .5, z + 1.53], [x + .75, y + .5, z + 1.53], [x + .75, y + 2, z + 1.53], [x - .75, y + 2, z + 1.53], 5).roof(x, y + 2.2, z, 2.4, 1.7, 3, {over: .3, wall: 2})
  return m.box(x, y, z, 3, 2.2, 2.4, 2, {top: false}).roof(x, y + 2.2, z, 3, 1.5, 2.6, {turn: true, over: .3, wall: 2}) }
const chimney = (m, x, y, z, h) => m.box(x, y, z, 1.3, h, 1.3, 2).box(x, y + h, z, 1.7, .5, 1.7, 1)
const cat = (m, x, y, z) => { m.lathe(x, y, z, 7, [[.23, 0, 7], [.28, .3, 7], [.19, .63, 7], [.07, .77, 7]]).lathe(x, y + .74, z + .04, 7, [[.03, 0, 7], [.19, .12, 7], [.17, .3, 7], [.02, .4, 7]])
  for (const q of [-1, 1]) m.quad([x + q * .17, y + 1.07, z + .04], [x + q * .04, y + 1.07, z + .04], [x + q * .12, y + 1.35, z + .04], [x + q * .12, y + 1.35, z + .04], 7)
  return m.stick([x + .22, y + .14, z - .11], [x + .63, y + .06, z - .3], .1).stick([x + .63, y + .06, z - .3], [x + .83, y + .41, z - .44], .09) } // a cat sits on the roof, tail curled round
const rail = (m, x, y, z, w, d) => { m.box(x, y - .35, z, w, .35, d, 2, {foot: true}).box(x, y + .95, z + d / 2 - .1, w, .18, .18, 2); for (let i = 0; i <= Math.round(w / 1.1); i++) m.stick([x - w / 2 + .1 + i * (w - .2) / Math.round(w / 1.1), y, z + d / 2 - .1], [x - w / 2 + .1 + i * (w - .2) / Math.round(w / 1.1), y + 1, z + d / 2 - .1], .14, 2); return m }
const body = (m, x, y, z, k = 7, s = 1) => m.lathe(x, y, z, 6, [[.34 * s, 0], [.42 * s, .5 * s, k], [.3 * s, 1.5 * s, k], [.1 * s, 1.75 * s, k]]).lathe(x, y + 1.7 * s, z, 6, [[.05 * s, 0], [.23 * s, .2 * s, 2], [.2 * s, .42 * s, 7], [.02 * s, .55 * s, 7]])
// what the plain far houses need to know of each type: width, wall, depth, roof, ridge along the street, length of the ridge, stiff
export const TYPES = [
  {name: "gable", w: 10, wall: 7.5, d: 13, top: 8.5, turn: 0, ridge: 1, stiff: 0}, {name: "long", w: 15, wall: 6, d: 11, top: 7, turn: 1, ridge: 1, stiff: 0}, {name: "tall", w: 8, wall: 11, d: 11, top: 8, turn: 0, ridge: 1, stiff: 0},
  {name: "arcade", w: 14, wall: 9.5, d: 12, top: 5.5, turn: 1, ridge: .45, stiff: 0}, {name: "tower", w: 6, wall: 20, d: 6, top: 9.5, turn: 0, ridge: 0, stiff: 1}, {name: "tree", w: 5, wall: 3, d: 5, top: 7, turn: 0, ridge: 0, stiff: 1}]
export function* houses(THREE) {
  const M = () => mason(THREE), out = []
  { const m = M().box(0, 0, 0, 10, 7.5, 13, 0, {top: false}).roof(0, 7.5, 0, 10, 8.5, 13); dormer(m, 3.1, 8.6, 2.2, 1); dormer(m, -3.1, 8.6, 2.2, -1); chimney(m, 2, 12, -3, 4.2); out.push(m.done()) }; yield "houses"
  { const m = M().box(0, 0, 0, 15, 6, 11, 0, {top: false}).roof(0, 6, 0, 15, 7, 11, {turn: true}); for (const x of [-4.4, 0, 4.4]) dormer(m, x, 7.3, 3.2, 0); chimney(m, -5.6, 10.5, -1, 4); chimney(m, 5.4, 10.5, -1, 3.4); cat(m, 6.4, 10.9, 1.7); out.push(m.done()) }; yield "houses"
  { const m = M().box(0, 0, 0, 8, 11, 11, 0, {top: false}).roof(0, 11, 0, 8, 8, 11); rail(m, 0, 6, 6.2, 4.4, 1.5); body(m, .7, 6, 6.2); chimney(m, -1.6, 15, -2, 3.8); out.push(m.done()) }; yield "houses"
  { const m = M().box(0, 0, 0, 14, 4.2, 12, 3, {bay: 3.5, storey: 4.2, top: false}).box(0, 4.2, 0, 14.6, .4, 12.6, 2).box(0, 4.6, 0, 14, 4.9, 12, 0, {storey: 4.9, bay: 2.8, top: false}).roof(0, 9.5, 0, 14, 5.5, 12, {turn: true, hip: .55}); rail(m, 0, 4.9, 6.9, 10, 1.6); body(m, -2.4, 4.9, 6.9); body(m, 3, 4.9, 6.9); chimney(m, 3.4, 12, -1.5, 3.4); out.push(m.done()) }; yield "houses"
  { const q = Math.PI / 4, S = Math.SQRT2, m = M().lathe(0, 0, 0, 4, [[3.2 * S, 0], [3 * S, 15.4, 0, 2, 5], [3.9 * S, 16.2, 2], [3.9 * S, 16.6, 2], [3 * S, 16.6, 2], [2.9 * S, 20.5, 3, 2, 1], [3.7 * S, 20.2, 2], [1.7 * S, 23.4, 1, 3, 3], [.05, 30, 1, 2, 7]], q); for (const z of [3.7]) { m.box(0, 17.5, z, 7.6, .2, .2, 2); m.box(0, 17.5, -z, 7.6, .2, .2, 2); m.box(z, 17.5, 0, .2, .2, 7.6, 2); m.box(-z, 17.5, 0, .2, .2, 7.6, 2) } body(m, 1.3, 16.6, 3.3); m.stick([0, 29.5, 0], [0, 33, 0], .22).quad([0, 31.8, 0], [1.3, 32, 0], [1.2, 32.6, 0], [0, 32.3, 0], 7); out.push(m.done()) }; yield "houses"
  out.push(M().lathe(0, 0, 0, 5, [[.4, 0], [.3, 2.4, 7]]).lathe(0, 2, 0, 7, [[.3, 0], [2.3, 1.6, 4], [2.7, 3.6, 4], [1.9, 6, 4], [.1, 8, 4]]).done())
  return out }
// One plain house for everything far: a box of one by one by one with a roof that stands from 1 to 2.
export function plain(THREE) { return mason(THREE).box(0, 0, 0, 1, 1, 1, 0, {bay: .25, storey: .5, top: false}).quad([.56, .96, .54], [.56, .96, -.54], [0, 2, -.5], [0, 2, .5], 1).quad([-.56, .96, -.54], [-.56, .96, .54], [0, 2, .5], [0, 2, -.5], 1).gable([-.5, 1, .5], [.5, 1, .5], [0, 2, .5], 10).gable([.5, 1, -.5], [-.5, 1, -.5], [0, 2, -.5], 10).done() }
// Who stands where: for each ring of the town a list of [type, a, s, width, height, depth, seed, colour of the roof].
export function* layout(rnd) {
  const block = GIRTH / LANES, rows = []
  for (let r = 0; r < ROWS; r++) { const list = []
    for (let b = 0; b < LANES; b++) { const from = -GIRTH / 2 + b * block + 3.1, long = block - 6.2, set = (rnd() - .5) * 5, hue = rnd(), what = rnd()
      if (what < .13) { // a little square: trees, and sometimes the tower
        if (rnd() < .6) list.push([4, from + long * (.35 + .3 * rnd()), set - 3, 1 + rnd() * .15, .85 + rnd() * .35, 1, rnd(), rnd()]); const n = 3 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) list.push([5, from + 2 + (long - 4) * i / (n - 1), set + 6 + (rnd() - .5) * 6, .8 + rnd() * .5, .7 + rnd() * .6, .8 + rnd() * .5, rnd(), rnd()]); continue }
      const sets = [[0, 0, 2], [1, 0], [2, 0, 0], [3, 0], [0, 3], [0, 2, 0], [1, 2], [0, 0, 0]], mix = sets[Math.floor(rnd() * sets.length)], sum = mix.reduce((a, k) => a + TYPES[k].w, 0); let x = from
      for (const k of mix) { const w = TYPES[k].w * long / sum; list.push([k, x + w / 2, set + (rnd() - .5) * 2.4, w / TYPES[k].w * .76, .64 + rnd() * .30, .75 + rnd() * .12, rnd(), Math.min(1, Math.max(0, hue + (rnd() - .5) * .7))]); x += w }
      if (rnd() < .35) list.push([5, from + long * rnd(), set + 10, .6, .6 + rnd() * .3, .6, rnd(), rnd()]) }
    rows.push(list); if (r % 8 === 7) yield "town" }
  return rows }
// The bridge: its two halves, each fast to its own wall, in the numbers of the stiff frame at that wall. In the quiet the town stands on its head, so its people do too.
export const DECK = -4, HUMP = 5
export function* bridge(THREE) { const halves = [], deck = x => -DECK - HUMP * (1 - (x / 44) ** 2), foot = Math.acos(DECK / R)
  for (const s of [-1, 1]) { const m = mason(THREE), n = 11, X = i => s * 44 * (1 - i / n) // y here: the head of who walks there
    for (let i = 0; i < n; i++) { const a = X(i), b = X(i + 1), ya = -deck(a), yb = -deck(b), da = ya - 1.1 - 7 * (a / 44) ** 2, db = yb - 1.1 - 7 * (b / 44) ** 2
      m.stick([a, ya, 0], [b, yb, 0], .9); for (const z of [-1, 1]) { m.stick([a, ya + 1.5, z], [b, yb + 1.5, z], .16).stick([a, ya, z], [a, ya + 1.5, z], .14); m.stick([a, da, z * .8], [b, db, z * .8], .34).stick([b, yb, z * .8], [b, db, z * .8], .16) } }
    for (const i of [3, 7]) { const x = X(i), y = -deck(x); m.stick([x, y, 1], [x, y + 3.2, 1], .2).lathe(x, y + 3.1, 1, 6, [[.1, 0], [.42, .3, 6], [.34, .95, 6], [.02, 1.3, 7]]) }
    const ph = s * foot, c = Math.cos(ph), q = Math.sin(ph), ax = Math.sin(ph) * R, ay = -Math.cos(ph) * R // from (x, -y) round the axis to the frame at the wall
    const turned = yield* m.map(([x, y, z]) => { const vx = x - ax, vy = -y - ay; return [vx * c + vy * q, -vx * q + vy * c, -z] }); halves.push([ph * R, turned.done(false)]); yield "bridge" }
  return halves }
export function person(THREE) { const m = mason(THREE)
  m.lathe(0, 0, 0, 10, [[.16, 0], [.62, .55, 7], [.46, 1.3, 7], [.3, 2, 7], [.36, 2.35, 7], [.12, 2.62, 7]]).lathe(0, 2.55, 0, 9, [[.06, 0], [.22, .14, 9], [.25, .32, 9], [.16, .5, 7], [.02, .58, 7]]).lathe(0, 2.9, 0, 10, [[.44, 0], [.44, .06, 7], [.2, .07, 7], [.17, .32, 7], [.02, .34, 7]])
  m.stick([.26, 2.25, 0], [.72, 2.75, .1], .17).stick([-.26, 2.2, 0], [-.66, 1.5, .1], .16).stick([.72, 2.1, .1], [.72, 4.5, .1], .07)
  m.stick([-.1, -.45, .05], [-.1, .2, 0], .15).stick([.14, -.35, -.05], [.1, .2, 0], .15); umbrella(m, .72, 3.6, .1, 1.75); return m.done(false) }
export function umbrella(m, x, y, z, r) { const n = 8, ring = [[1, 0], [.88, .24], [.62, .46], [.3, .6], [.02, .66]], at = ([q, h], i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * q * r, y + h * r + (i % 1 ? .1 * r * q * q : 0), z - Math.sin(a) * q * r] }
  for (let j = 1; j < ring.length; j++) for (let i = 0; i < n; i += .5) { m.quad(at(ring[j - 1], i), at(ring[j - 1], i + .5), at(ring[j], i + .5), at(ring[j], i), 8); m.quad(at(ring[j - 1], i + .5), at(ring[j - 1], i), at(ring[j], i), at(ring[j], i + .5), 8) } return m }
