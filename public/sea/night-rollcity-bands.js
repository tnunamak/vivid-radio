// The other towns: closed ways through the air, made once. Each is a table of places, directions and ups, like our own.
import {SEGS} from "./night-rollcity-shaders.js"
import {Numbers} from "./night-pieces.js"
const TAU = Math.PI * 2
// place(f) gives the middle of the strip at f = 0..1, up(f, place, along) the way its roofs point; half: half its breadth; curl: turns per metre across
const KINDS = [
  {half: 36, at: [-72, -22, -690], lean: [.62, .2, -.22], spin: .05, place: f => { const a = f * 2 * TAU; return [Math.cos(a) * 92, 0, Math.sin(a) * 92] }, up: f => { const a = f * 2 * TAU, h = a / 2; return [-Math.cos(a) * Math.cos(h), Math.sin(h), -Math.sin(a) * Math.cos(h)] }}, // one-sided: twice round, and its roofs have been on both faces
  {half: 50, at: [-345, 60, -1300], lean: [.75, .1, -.5], spin: -.03, place: f => [Math.cos(f * TAU) * 210, 0, Math.sin(f * TAU) * 210], up: f => [-Math.cos(f * TAU), 0, -Math.sin(f * TAU)]},
  {half: 46, at: [215, 430, -1250], lean: [.7, 0, .3], spin: .025, place: f => { const a = f * TAU; return [(Math.sin(a) + 2 * Math.sin(2 * a)) * 95, -Math.sin(3 * a) * 95, (Math.cos(a) - 2 * Math.cos(2 * a)) * 95] }, up: f => { const a = f * TAU; return [Math.sin(a), .2, Math.cos(a)] }},
  {half: 130, curl: 1 / 42, at: [-330, 480, -1500], lean: [.2, .9, .5], spin: .02, place: f => [0, 0, (f - .5) * 620], up: () => [0, 1, 0]},
  {half: 60, at: [110, 30, -2300], lean: [.35, .2, .3], spin: -.02, place: f => [Math.cos(f * TAU) * 300, 0, Math.sin(f * TAU) * 300], up: f => [-Math.cos(f * TAU), 0, -Math.sin(f * TAU)]},
  {half: 44, at: [-215, 215, -900], lean: [.25, .5, .5], spin: .03, place: f => [Math.cos(f * TAU * 2) * 70, (f - .5) * 420, Math.sin(f * TAU * 2) * 70], up: f => [-Math.cos(f * TAU * 2), 0, -Math.sin(f * TAU * 2)]},
  {half: 70, at: [420, 120, -2300], lean: [1.1, .2, -.5], spin: .02, place: f => [Math.cos(f * TAU) * 380, 40 * Math.sin(f * TAU * 2), Math.sin(f * TAU) * 380], up: f => [-Math.cos(f * TAU) * .6, .8, -Math.sin(f * TAU) * .6]}]
export function* BANDWAYS(THREE, rnd) {
  const table = new Float32Array(SEGS * KINDS.length * 3 * 4), a = new Numbers(), b = new Numbers(), c = new Numbers(), rows = []
  for (let r = 0; r < KINDS.length; r++) { const kind = KINDS[r], n = SEGS, P = Array.from({length: n}, (_, i) => kind.place(i / (n - 1))); let length = 0; yield "other towns"
    for (let i = 0; i < n; i++) { const e = 1e-3, f = i / (n - 1), p = kind.place(f - e), q = kind.place(f + e), t = q.map((x, k) => x - p[k]), l = Math.hypot(...t), N = kind.up(f), o = (r * 3 * n + i) * 4; if (i) length += Math.hypot(...P[i].map((x, k) => x - P[i - 1][k])); table.set([...P[i], kind.half], o); table.set([t[0] / l, t[1] / l, t[2] / l, kind.curl ?? 0], o + n * 4); table.set([...N, 0], o + n * 8); if (i % 32 === 31) yield "other towns" }
    const line = Math.round(length / 34), across = Math.max(3, Math.round(kind.half * 2 / 17)); rows.push(r, kind.half)
    for (let i = 0; i < line; i++) { if (i % 4 === 3) yield "other towns"; for (let j = 0; j < across; j++) { if (rnd() < .10) continue; const wide = kind.half * 2 / across, turn = rnd() < .35 ? 1 : 0, tall = rnd() < .06; a.push((j + .5) * wide - kind.half, (i + .5 + (rnd() - .5) * .2) / line, tall ? 9 : wide * .93, (tall ? 24 : 8) * (.85 + rnd() * .4)); b.push(tall ? 9 : 19, rnd(), rnd(), r); c.push(tall ? 15 : 9.5 + 3 * rnd(), turn, tall ? .05 : 1) } }
    yield "other towns" }
  const at = KINDS.map(() => new THREE.Matrix4()), turn = new THREE.Quaternion(), more = new THREE.Quaternion(), e = new THREE.Euler(), axis = new THREE.Vector3(0, 1, 0), where = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  const A = yield* a.array(); yield "other towns"; const B = yield* b.array(); yield "other towns"; const C = yield* c.array()
  // While it stays, when she leaves (15 here) the far towns roll away or sink one after the other, dwindling as they go, and are gone by 22 s
  return {table, a: A, b: B, c: C, rows, at, move(t, flow, depart = -1) { for (let i = 0; i < at.length; i++) { const k = KINDS[i], gone = depart < 0 ? 0 : Math.min(1, Math.max(0, (depart - (15 + i * .65)) / 2.6)), e2 = gone * gone * (3 - 2 * gone), sink = i % 2, side = i % 3 - 1 || 1, sc = Math.max(.02, 1 - e2 * e2)
    turn.setFromEuler(e.set(k.lean[0], k.lean[1], k.lean[2])).multiply(more.setFromAxisAngle(axis, t * k.spin + e2 * (sink ? .6 : 2.2) * side))
    at[i].compose(where.set(k.at[0] + (sink ? 0 : side * 760 * e2 * e2), k.at[1] - (sink ? 820 : 340) * e2 * e2, k.at[2] + flow * .95 - 500 * e2 * e2), turn, one.set(sc, sc, sc)) } }}
}
