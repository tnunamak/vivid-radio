// Where the ferns stand, and how one of them is rolled up. A frond is a line whose bend depends on the way along it and on one number, the border:
// before the border it is a wide arch, after it a spiral that gets tighter as less of it is left. The border runs outward, and so the frond uncurls.
export const N = 128, POWER = 1.8 // places along a frond, closer together towards the tip
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
export const along = v => 1 - Math.pow(1 - v, POWER)
const HALF = new Float32Array(N), STEP = new Float32Array(N); for (let i = 0; i < N; i++) { const a = along(i / (N - 1)), b = along(Math.min(1, (i + 1) / (N - 1))); HALF[i] = (a + b) / 2; STEP[i] = b - a }

// One frond into its row: place in its own plane, direction there, and how long ago the border passed (0 rolled, 1 quite open)
export function curl(out, row, f, border, arch, tight, sway) {
  let x = 0, y = 0, a = mix(f.from, f.to, arch) + sway * .3, o = row * (N + 2) * 4; const L = f.L, c = f.c * tight, e = .034 * c
  for (let i = 0; i < N; i++) { const s = HALF[i], d = STEP[i]
    out[o] = x; out[o + 1] = y; out[o + 2] = a; out[o + 3] = sat((border - along(i / (N - 1))) / .42); o += 4
    const rolled = soft((s - border) / .10 + .5), still = f.neck * (s < f.stalk ? 1 / f.stalk : 0), open = -f.turn * 2 * s + sway * s * 1.6
    const turn = (mix(still, open, arch) * (1 - rolled) + rolled / (c * (1 - s) + e)) * d, m = a + turn / 2; x += Math.cos(m) * d * L; y += Math.sin(m) * d * L; a += turn }
}
// The hill they all grow out of, in metres: round it by t, s from the middle of its top (0) over the rim (.5) to its lowest end (1)
const ramp = (a, b, x) => soft((x - a) / (b - a))
const top = (x, z) => -11.5 + 5.5 * ramp(-14, -48, z) + 1.1 * Math.sin(x * .31 + z * .17) * Math.sin(z * .23 - x * .11) + .45 * Math.sin(x * .83 + 1) * Math.sin(z * .71) + 3 * Math.exp(-((Math.abs(x) - 13.5) ** 2 + (z + 15) ** 2) / 14)
export function hill(t, s) {
  const edge = 1 + .09 * Math.sin(3 * t + 1) + .05 * Math.sin(5 * t), k = sat(s * 2 - 1), r = s < .5 ? s * 2 : Math.pow(1 - k, .72) * (1 - .20 * Math.sqrt(k) * Math.abs(Math.sin(6.5 * t + 1.6 * Math.sin(3 * k + t)))) * (1 + .06 * Math.sin(9 * k + 2 * t))
  const X = 31 * edge * Math.cos(t), Z = 47 * edge * Math.sin(t), x = X * r, z = -51 + Z * r; return [x, s < .5 ? top(x, z) - 6 * Math.pow(r, 7) : top(X, -51 + Z) - 6 - 24 * Math.pow(k, .85) - 2 * k * Math.sin(4 * t), z] }
// The forest. cx, cy: where the spiral stands in the picture (as slopes from the eye), at the distance z
const frond = (cx, cy, z, L, m, more = {}) => { const c = .14, stalk = more.stalk ?? .36, R = c * (1 - stalk) * L, f = {L, m, c, stalk, from: 1.50, to: 1.62, neck: .12, turn: 2.0, yaw: 0, yawOpen: -m * .55, twist: .75, wait: .2, seed: 0, ...more}
  f.x = more.x ?? cx * z + m * R * .9; f.y = more.y ?? cy * z - stalk * L - R * .1; f.z = -z; return f }
export function grove(rnd) {
  const hero = frond(0, 0, 84, 120, 1, {x: -33, y: -16, c: .148, stalk: .35, from: .78, neck: -.66, to: 1.25, turn: 3.1, yaw: 0, yawOpen: -.5, wait: 0, twist: .42, sink: 0, leaf: .66})
  const near = [frond(-.50, .02, 38, 76, 1, {wait: .1, turn: 1.9, yawOpen: -1.25, twist: .5}), frond(.43, .36, 42, 64, -1, {wait: .1, turn: 1.9, yawOpen: 1.1, twist: .5})]
  // an avenue: pairs one behind the other, whose arches meet over the middle and get smaller towards the light
  // the crown seen from the sea: eight big spirals at unlike heights, their stalks long enough to stand on the mound
  const pair = (z, i) => [1, -1].map(m => { const L = 158 * (.96 + rnd() * .10), R = .19 * .48 * L, x = -m * (14 + R + rnd() * 3); return frond(x / z, (74 + Math.min(i, 2) * 3 + rnd() * 6) / z, z + m * 5, L, m, {c: .19, stalk: .52, wait: .10 + z / 420, yaw: (rnd() - .5) * .3, yawOpen: -m * .22, turn: 2.25 + rnd() * .2, twist: .85, leaf: .9, late: i === 2 && m < 0 ? 8.5 : i === 1 && m > 0 ? 5 : 0}) })
  const mid = [[114, 0], [152, 1], [198, 2]].flatMap(([z, i]) => pair(z, i)).concat(frond(-.34, .56, 130, 168, 1, {c: .19, stalk: .50, wait: .4, late: 6.5}), frond(.36, .54, 138, 164, -1, {c: .19, stalk: .50, wait: .45, late: 3.5}))
  const deep = [252, 318, 400].flatMap(z => pair(z, 5)), side = Array.from({length: 16}, (_, i) => { const z = 440 - i * 14, m = i % 2 ? 1 : -1, x = -m * (.24 + ((i * .618) % 1) * .8); return frond(x, rnd() * .22, z, 110 + rnd() * 60, m, {wait: .3 + z / 560, yaw: (rnd() - .5) * .6, turn: 1.8 + rnd() * .5, late: i % 3 ? 0 : 7 + i * 1.7}) }) // some of the far ones unroll much later, as long as she stays
  const far = [...side, ...deep].sort((a, b) => a.z - b.z)
  const all = [...far, ...mid.sort((a, b) => a.z - b.z), hero, ...near.sort((a, b) => a.z - b.z)]; all.forEach((f, i) => { f.row = i; f.seed = rnd(); f.far = i < far.length })
  // the foot: root coils and moss closing the group below and at the sides; they never unroll, and take no random numbers
  for (let i = 0; i < 9; i++) { const m = i % 2 ? 1 : -1, f = frond(0, 0, 34 + (i * 37) % 52, 34 + (i * 13) % 14, m, {x: i ? -44 + i * 11 : -33, y: -16 - (i * 7) % 5, stalk: .30, from: 1.25, to: 1.25, neck: .3, turn: 2.4, yaw: m * .35, yawOpen: m * .35, wait: 999, twist: .6, leaf: .55}); f.row = all.length; f.seed = .13 + i * .097; f.far = false; all.push(f) }
  // the gate: two that bend to each other over it, and part before her. They stand beside the lens that looks from inside
  const gate = [-1, 1].map(m => { const f = frond(0, 0, 30, m < 0 ? 106 : 96, m, {x: m * 24, y: -25, c: .19, stalk: .55, from: 1.5, neck: .16, turn: 1.7, yawOpen: m * .5, wait: .1, twist: .6, leaf: .5, arch: m < 0 ? .12 : .16}); f.row = all.length; f.seed = .31 + m * .2; f.far = false; all.push(f); return f })
  // and what hangs out of the hill below: thin roots, rolled at their ends for ever
  const roots = Array.from({length: 15}, (_, i) => { const t = i * 2.39996, k = .25 + .5 * ((i * .618) % 1), p = hill(t, .5 + k * .5), m = i % 2 ? 1 : -1, f = frond(0, 0, 0, 34 + (i * 17) % 40, m, {x: p[0] * 2, y: p[1] * 2, c: .10, stalk: .62, from: -1.45 - .25 * ((i * .37) % 1), to: -1.5, neck: 1.5 * ((i * .73) % 1) - .7, yaw: (i % 5 - 2) * .4, yawOpen: (i % 5 - 2) * .4, wait: 999, root: true}); f.z = p[2] * 2; f.row = all.length; f.seed = .05 + i * .061; all.push(f); return f })
  return {all, hero, far: far.length, gate, roots}
}
