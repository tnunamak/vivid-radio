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
// The forest. cx, cy: where the spiral stands in the picture (as slopes from the eye), at the distance z
const frond = (cx, cy, z, L, m, more = {}) => { const c = .14, stalk = .36, R = c * (1 - stalk) * L, f = {L, m, c, stalk, from: 1.50, to: 1.62, neck: .12, turn: 2.0, yaw: 0, yawOpen: -m * .55, twist: .75, wait: .2, seed: 0, ...more}
  f.x = more.x ?? cx * z + m * R * .9; f.y = more.y ?? cy * z - stalk * L - R * .1; f.z = -z; return f }
export function grove(rnd) {
  const hero = frond(0, 0, 84, 120, 1, {x: -33, y: -16, c: .148, stalk: .35, from: .78, neck: -.66, to: 1.25, turn: 3.1, yaw: 0, yawOpen: -.5, wait: 0, twist: .42, sink: 0})
  const near = [frond(-.50, .02, 38, 76, 1, {wait: .1, turn: 1.9, yawOpen: -1.25, twist: .5}), frond(.43, .36, 42, 64, -1, {wait: .1, turn: 1.9, yawOpen: 1.1, twist: .5})]
  const mid = [[-.17, -.03, 118, 86, 1], [.255, .00, 132, 96, -1], [-.20, .27, 165, 130, 1], [.27, .31, 190, 150, -1], [-.44, .12, 120, 100, 1], [.46, .14, 110, 96, -1], [-.66, .30, 140, 130, 1], [.70, .26, 150, 130, -1]]
    .map(([x, y, z, L, m], i) => frond(x, y, z, L, m, {wait: .12 + z / 420, yaw: (rnd() - .5) * .5, turn: 1.9 + rnd() * .4, late: i === 3 ? 4.5 : i === 1 ? 0 : 0}))
  const far = Array.from({length: 22}, (_, i) => { const z = 430 - i * 10.5, x = ((i * .618 + .1) % 1 - .5) * (i % 3 ? 1.0 : 2.2), m = x < 0 ? 1 : -1; return frond(x + (Math.abs(x) < .1 ? .16 * Math.sign(x || 1) : 0), -.06 + rnd() * .42, z, z * (.55 + rnd() * .35), m, {wait: .3 + z / 560, yaw: (rnd() - .5) * .7, turn: 1.7 + rnd() * .6}) })
  const all = [...far, ...mid.sort((a, b) => a.z - b.z), hero, ...near.sort((a, b) => a.z - b.z)]; all.forEach((f, i) => { f.row = i; f.seed = rnd(); f.far = i < far.length })
  return {all, hero, far: far.length}
}
