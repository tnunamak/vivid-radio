// The stroke of the lead jellyfish runs down through its arms: as a ring that leaves the closing bell, bows each strand outward where it passes, and reaches the tips last.
import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {ARMS, NODES, createStrands} from "../public/sea/hero-strands.js"

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
// An animal that rises at an even speed, so that whatever moves in its arms comes from the bell alone. strokes: the steps on which it closes.
function hang({strokes, close = 14, quick = 1, seconds = 9}) {
  let k = 7; const random = () => (k = k * 16807 % 2147483647) / 2147483647, strands = createStrands(THREE, random, 36), lead = {position: V(), forward: V(0, 1, 0), quick}
  const roots = strands.info.map(({arm, angle: a}) => ({p: V(Math.cos(a) * (arm ? .1 : .9), arm ? -.5 : -1, Math.sin(a) * (arm ? .1 : .9)), d: V(Math.cos(a) * .25, -1, Math.sin(a) * .25).normalize(), side: V(-Math.sin(a), 0, Math.cos(a))}))
  const wide = [], light = [], reach = []
  for (let n = 0; n < seconds * 60; n++) {
    lead.position.y += .05; for (const r of roots) r.p.y += .05
    let squeeze = 0; for (const s of strokes) { const age = n - s; if (age > 0) squeeze = Math.max(squeeze, age < close ? age / close : 1 - (age - close) / (close * 2.5)) }
    strands.step(roots, lead, 1, squeeze, n / 60, 1 / 60); strands.write(roots)
    const d = strands.texture.image.data, b = strands.base, r = [], l = []
    for (let i = 0; i < NODES; i++) { let far = 0, lit = 0; for (let c = 0; c < ARMS; c++) { const q = (2 * c * NODES + i) * 4, w = q + NODES * 4; far += Math.hypot(d[q] + b.x, d[q + 2] + b.z) / ARMS; lit += (Math.hypot(d[w], d[w + 1], d[w + 2]) - 1) / ARMS } r.push(far); l.push(lit) }
    wide.push(r); light.push(l); let long = 0; for (let c = 0; c < ARMS; c++) { const q = 2 * c * NODES * 4, e = q + (NODES - 1) * 4; long += Math.hypot(d[e] - d[q], d[e + 1] - d[q + 1], d[e + 2] - d[q + 2]) / strands.info[c].length / ARMS } reach.push(long)
  }
  strands.dispose(); return {wide, light, reach}
}
const START = 360, node = u => Math.round(u * (NODES - 1))
// When does this place on the arms bow out furthest against the same arms without the stroke, and how far
const bow = (run, rest, u) => { const i = node(u); let most = 0, when = 0; for (let n = START; n < run.wide.length; n++) { const far = run.wide[n][i] - rest.wide[n][i]; if (far > most) { most = far; when = n - START } } return {most, when} }

test("one stroke bows the arms outward from the bell to the tips, one stretch after the other", () => {
  const run = hang({strokes: [START]}), rest = hang({strokes: []}), places = [.3, .55, .8].map(u => bow(run, rest, u))
  for (const {most} of places) assert.ok(most > .06, `bows out by ${most} m`)
  assert.ok(places[0].when + 5 < places[1].when && places[1].when + 5 < places[2].when, JSON.stringify(places)); assert.ok(places[0].when < 30 && places[2].when < 75, JSON.stringify(places))
  assert.ok(places[2].most > .7 * places[0].most, "it does not die on the way")
  let back = 0; for (let n = START + places[1].when; n < run.wide.length; n++) back = Math.min(back, run.wide[n][node(.55)] - rest.wide[n][node(.55)]); assert.ok(back < -.01, `swings back past its rest by ${back}`)
  const settled = run.wide.at(-1).every((w, i) => Math.abs(w - rest.wide.at(-1)[i]) < .12); assert.ok(settled, "and hangs again")
})
test("the light goes down with the ring, and there is none without a stroke", () => {
  const {light} = hang({strokes: [START]}), peak = u => { let most = 0, when = 0; for (let n = START; n < light.length; n++) if (light[n][node(u)] > most) { most = light[n][node(u)]; when = n } return {most, when} }
  const a = peak(.1), b = peak(.5), c = peak(.9); assert.ok(a.when < b.when && b.when < c.when, JSON.stringify([a, b, c])); assert.ok(Math.min(a.most, b.most, c.most) > .4)
  assert.ok(light.slice(0, START).every(l => l.every(x => Math.abs(x) < 1e-5)))
  for (let n = 1; n < light.length; n++) for (let i = 0; i < NODES; i++) assert.ok(Math.abs(light[n][i] - light[n - 1][i]) < .3, "it swells, it does not flash")
})
test("a slow stroke of a quiet song is a longer and gentler breath", () => {
  const fast = hang({strokes: [START]}), slow = hang({strokes: [START], close: 60, quick: 0}), lit = (r, u) => r.light.map(l => l[node(u)]), end = (r, u) => { const l = lit(r, u), top = Math.max(...l); return l.filter(x => x > top / 2).length }
  assert.ok(Math.max(...lit(slow, .5)) < .85 * Math.max(...lit(fast, .5))); assert.ok(Math.max(...lit(slow, .5)) > .15); assert.ok(end(slow, .5) > 2 * end(fast, .5))
})
test("quick strokes never crumple the arms up behind the bell", () => {
  const {reach} = hang({strokes: Array.from({length: 19}, (_, i) => i * 28)}), late = reach.slice(180), mean = late.reduce((a, b) => a + b) / late.length
  assert.ok(mean > .8, `they reach ${mean.toFixed(2)} of their length`)
})
