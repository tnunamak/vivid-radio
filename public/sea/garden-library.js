// What grows on a library world: books that stand shut in the quiet and fall open at the release, and candles between them.
// Same plan as garden-growth.js: form(m, q, o, v), three poses whose points match. t < .7 is paper or wax, above it is the cover.
import {hash, add, polar, mix, ss, pick, line, GOLD, TAU} from "./garden-forms.js"
const {sin, cos} = Math

// Going round a board: across its length, then through its thickness, with soft corners.
const RING = [[-.47, 1], [.47, 1], [.5, .72], [.5, .28], [.47, 0], [-.47, 0], [-.5, .28], [-.5, .72]]
const ALONG = [[0, .55, 1], [0, .2, .62, 1], [0, .1, .26, .55, .95, 1]]
export function book(m, q, o, v) {
  const us = pick(q, ...ALONG), nu = us.length - 1, nw = pick(q, 1, 2, 4), leaves = pick(q, 1, 2, 3)
  const lay = (X, Y, Z, turn, tilt, size, own) => {
    const c = cos(turn), s = sin(turn), ct = cos(tilt), st = sin(tilt), part = own === 1 ? .25 : .75, off = mix(.075, .03, o)
    const at = (x, y, z) => { const y2 = y * ct - z * st, z2 = y * st + z * ct; return [X + (x * c - z2 * s) * size, Y + y2 * size, Z + (x * s + z2 * c) * size] }
    const curve = (u, wide, bend) => { let x = 0, y = 0, a = bend(0); const n = 10; for (let i = 0; i < n; i++) { const g = Math.min(1, Math.max(0, u * n - i)); if (g > 0) a = bend((i + .5) / n); x += sin(a) * wide * g / n; y += cos(a) * wide * g / n } return [x, y, cos(a), sin(a)] }
    // a solid board or a block of pages: it bends, it has thickness, its far edge is round
    const slab = (e, bend, wide, long, lift, thick, k) => m.sheet(8, nu, (r, w) => {
      const u = us[Math.round(w * nu)], [z, h] = RING[Math.round(r * 8) % 8], [x, y, nx, ny] = curve(u, wide, bend), H = lift(u) + h * thick(u)
      return [at(e * (off + x - nx * H), y + ny * H, z * long), ...k(u, z + .5, h)] }, part + e * .05, true)
    // one loose leaf, curling along its length too
    const leaf = (e, from, to, curl, wide, long) => m.sheet(nu, nw, (r, w) => { const u = us[Math.round(r * nu)], [x, y] = curve(u, wide, g => mix(from, to, g) + curl * (w - .5) * g)
      return [at(e * (off * .5 + x), y + .02, (w - .5) * long), .46 + .22 * u, 0, w, mix(.5, 1, ss(0, .3, u))] }, part + e * .1)
    m.sheet(4, 1, (u, w) => { const z = u * 2 - 1; return [at(z * (off + .02), -.035 * (1 - z * z) - .005, (w - .5) * 1.12), .76, 0, .1, .6] }, part) // the spine
    for (const e of [-1, 1]) {
      const flat = mix(.09, 1.48, o), end = u => u > .99 ? .25 : 1
      slab(e, () => flat, .82, 1.12, () => 0, u => .034 * end(u), (u, w, h) => [.74 + .1 * u, 0, .1, mix(.55, 1, ss(0, .4, u))])
      const body = u => mix(.05, .10 * (.55 + .75 * ss(0, .22, u) - .35 * ss(.3, 1, u)), o)
      slab(e, () => flat, .76, 1.03, () => .036, u => body(u) * end(u), (u, w, h) => [.46 + .22 * u, 0, w, mix(.62, 1, h) * mix(.5, 1, ss(0, .28, u))])
      for (let j = 0; j < leaves; j++) { const x = (j + 1) / (leaves + 1), wild = hash(own, j, e + v) - .5; leaf(e, mix(.05, mix(.10, .62, x) + wild * .15, o), mix(.09, mix(.75, 1.5, x) + wild * .3, o), .35 * wild * o, .74 - .012 * j, 1.0) }
    }
  }
  lay(0, .12, 0, v * 1.7, .38, .78, 1)
  if (v % 2) lay(.46, .02, .34, v * 1.7 + 1.9, -.3, .46, 2); else lay(-.44, .04, .36, v + .6, .5, .52, 3)
}

export function candle(m, q, o, v) {
  const n = 3
  for (let i = 0; i < n; i++) { const a = i * GOLD * 1.0 + v, off = i ? .20 : .03, h = [.80, .52, .34][i] * (.85 + .3 * hash(i, v)) * mix(.75, 1, o), r = [.075, .085, .10][i], x = cos(a) * off, z = sin(a) * off, part = hash(i, v, 3)
    m.sheet(pick(q, 5, 8, 16), pick(q, 3, 5, 9), (u, w) => { const b = u * TAU, run = .16 * Math.max(0, sin(b * 3 + i)) * ss(.45, 1, w), top = w > .97, R = top ? r * .25 : r * (1 + .5 * (1 - w) ** 6 + run); return [[x + cos(b) * R, w * h - .06 - (top ? .02 : 0), z + sin(b) * R], .2 + .2 * w, w > .8 ? .35 * (w - .8) / .2 : 0, .9, mix(.4, 1, w)] }, part, true)
    m.ball([x, h + .06 * mix(.4, 1, o), z], .038 * mix(.35, 1.25, o), pick(q, 4, 6, 10), pick(q, 3, 5, 8), w => [.4, 2.5, 1, 1], part, 2.3) }
}

const face = (m, P, k, part) => { const f = m.n; P.forEach(p => m.v(p, ...k, part)); for (let i = 2; i < P.length; i++) m.tri(f, f + i - 1, f + i) }
function box(m, at, [x0, y0, z0], [x1, y1, z1], k, part, taper = 1) { // six flat sides. taper: how wide the top is beside the foot
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = (x, y, z) => { const s = y === y1 ? taper : 1; return at(cx + (x - cx) * s, y, cz + (z - cz) * s) }
  for (const F of [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]]) face(m, F.map(p => c(...p)), k, part)
}
// A door in its frame, with nothing behind it but light. It stands shut in the quiet.
export function door(m, q, o, v) {
  const turn = v * 2.1, c = cos(turn), s = sin(turn), lean = .42, cl = cos(lean), sl = sin(lean), part = hash(v, 5)
  const at = (x, y, z) => { const y2 = y * cl - z * sl, z2 = y * sl + z * cl; return [x * c - z2 * s, y2 - .05, x * s + z2 * c] }
  const wood = [.2, 0, .1, .9], W = .24, H = .92, D = .05
  box(m, at, [-W - .07, -.1, -D], [-W, H + .07, D], wood, part); box(m, at, [W, -.1, -D], [W + .07, H + .07, D], wood, part); box(m, at, [-W - .11, H + .02, -D * 1.4], [W + .11, H + .11, D * 1.4], wood, part); box(m, at, [-W - .12, -.1, -D], [W + .12, .02, D * 4], [.1, 0, .1, .7], part)
  { const f = m.n; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) m.v(at((x * 2 - 1) * W, y * (H + .02), -D * .5), .3, 1.9, y, x, part); m.tri(f, f + 1, f + 2); m.tri(f, f + 2, f + 3) } // the place beyond: its third and fourth numbers say where in the picture
  const a = mix(0, 2.0, o), ca = cos(a), sa = sin(a), leaf = (x, y, z) => { const X = x + W; return at(-W + X * ca - z * sa, y, X * sa + z * ca + D * .6) } // it hangs on the left post and swings toward you
  box(m, leaf, [-W, .02, -.018], [W, H, .018], [.8, 0, .1, .9], part)
  for (const y of [.10, .52]) for (const e of [-1, 1]) for (const x of q ? [-W * .5, W * .5] : [0]) box(m, leaf, [x - W * .34, y, e > 0 ? .018 : -.032], [x + W * .34, y + .30, e > 0 ? .032 : -.018], [.95, 0, .1, 1], part)
  m.ball(leaf(W * .8, .47, .045), .025, pick(q, 4, 6, 9), pick(q, 3, 4, 6), () => [.4, .9, .1, 1], part)
}
// A street lamp. The post climbs, then the lamp comes on.
export function lamp(m, q, o, v) {
  const h = mix(.45, .84, o), a = v * 1.3, lean = .05 * sin(v * 2), iron = [.78, 0, .1, .42], ax = y => lean * y * y, at = (x, y, z) => [x * cos(a) - z * sin(a) + lean, y + h, x * sin(a) + z * cos(a)]
  m.tube(line(pick(q, 3, 5, 8), y => [ax(y), y * h - .05, 0]), line(pick(q, 3, 5, 8), y => .02 + .045 * (1 - y) ** 5), pick(q, 4, 6, 10), () => iron, .3, 0)
  const r = .075; box(m, at, [-r, -.01, -r], [r, .02, r], iron, .3); box(m, at, [-r * .75, .02, -r * .75], [r * .75, .15, r * .75], [.45, mix(.2, 2.3, o), .9, 1], .3, 1.35); box(m, at, [-r * 1.35, .15, -r * 1.35], [r * 1.35, .235, r * 1.35], [.8, 0, .1, .7], .3, .2)
  m.ball(at(0, .25, 0), .02, pick(q, 4, 5, 8), pick(q, 3, 4, 6), () => iron, .3)
}

// How far the drums have opened the books: a real kick the large ones, a real snare the small ones, and a big moment all of them.
// A page falls open at the strike and sinks back before the next one. Without added motion `on` stays 0, and the books stand as open as the song makes them.
export function bookDrums() {
  const it = {kick: 0, snare: 0, big: 0, on: 0}, to = {kick: 0, snare: 0, big: 0}, at = {kick: -9, snare: -9, big: -9}, was = {kick: 0, snare: 0, big: 0}
  let last = -1
  it.step = ({t, dt, music, life}, reduced, cues = []) => {
    it.on = reduced ? 0 : 1
    const cue = cues.some(c => c.t > last && c.t <= t && t - c.t < .12), now = {kick: music.beat && music.hitKick > .3, snare: music.hitSnare > .35, big: cue || music.release > .05 && !cues.some(c => c.t > t && c.t - t < 2)} // also for whoever comes into the middle of it
    for (const k in to) {
      if (now[k] && !was[k] && life > .15 && t - at[k] > (k === "big" ? 2 : .16)) { to[k] = 1; at[k] = t }
      was[k] = now[k]; it[k] += (to[k] - it[k]) * (1 - Math.exp(-dt * (k === "big" ? 9 : 25))); to[k] *= Math.exp(-dt * (k === "big" ? .5 : 5))
    }
    last = t
  }
  return it
}
