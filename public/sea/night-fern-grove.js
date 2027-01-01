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
  const hero = frond(0, 0, 84, 120, 1, {x: -33, y: -16, c: .148, stalk: .35, from: .78, neck: -.66, to: 1.25, turn: 3.1, yaw: 0, yawOpen: -.5, wait: 0, twist: .42, sink: 0, leaf: .66})
  const near = [frond(-.50, .02, 38, 76, 1, {wait: .1, turn: 1.9, yawOpen: -1.25, twist: .5}), frond(.43, .36, 42, 64, -1, {wait: .1, turn: 1.9, yawOpen: 1.1, twist: .5})]
  // an avenue: pairs one behind the other, whose arches meet over the middle and get smaller towards the light
  const pair = (z, i) => [1, -1].map(m => { const L = 96 * (.96 + rnd() * .10), R = .14 * .64 * L, x = -m * (24 + R + rnd() * 3); return frond(x / z, (33 + rnd() * 5) / z, z + m * 5, L, m, {wait: .10 + z / 420, yaw: (rnd() - .5) * .3, yawOpen: -m * .22, turn: 2.25 + rnd() * .2, twist: .85, leaf: .9, late: i === 2 && m < 0 ? 3 : 0}) })
  const mid = [[114, 0], [152, 1], [198, 2]].flatMap(([z, i]) => pair(z, i)).concat(frond(-.56, .24, 130, 130, 1, {wait: .4}), frond(.62, .22, 138, 126, -1, {wait: .45}))
  const deep = [252, 318, 400].flatMap(z => pair(z, 5)), side = Array.from({length: 16}, (_, i) => { const z = 440 - i * 14, m = i % 2 ? 1 : -1, x = -m * (.24 + ((i * .618) % 1) * .8); return frond(x, rnd() * .22, z, 110 + rnd() * 60, m, {wait: .3 + z / 560, yaw: (rnd() - .5) * .6, turn: 1.8 + rnd() * .5}) })
  const far = [...side, ...deep].sort((a, b) => a.z - b.z)
  const all = [...far, ...mid.sort((a, b) => a.z - b.z), hero, ...near.sort((a, b) => a.z - b.z)]; all.forEach((f, i) => { f.row = i; f.seed = rnd(); f.far = i < far.length })
  return {all, hero, far: far.length}
}
