// The way out of a pocket (public/sea/way-out.js): she hangs in a hollow whose only opening is not where her steering would look.
import assert from "node:assert/strict"
import test from "node:test"
const {createWayOut} = await import("../public/sea/way-out.js")
// Solid everywhere within 30 m, but for a hollow of 3 m, and a bent passage of 1.8 m from its floor.
const tube = (p, a, b, r) => { const d = b.map((x, i) => x - a[i]), l = d.reduce((s, x) => s + x * x, 0), u = Math.min(1, Math.max(0, d.reduce((s, x, i) => s + x * (p[i] - a[i]), 0) / l)); return r - Math.hypot(...p.map((x, i) => x - a[i] - d[i] * u)) }
const clear = way => (x, y, z) => { const p = [x, y, z]; return Math.max(Math.hypot(...p) - 30, 3 - Math.hypot(...p), ...(way ? [tube(p, [0, 0, 0], [0, -12, 0], 1.8), tube(p, [0, -12, 0], [34, -12, 0], 1.8)] : [])) }
const swim = (way, seconds, may = () => true) => { const out = createWayOut(clear(way)), P = {x: .3, y: .5, z: 0}; let least = 9, calls = 0
  for (let n = 0; n < seconds * 60; n++) { const to = out.step(P, 1 / 60, may(n / 60)); if (to) { const l = Math.hypot(to.x - P.x, to.y - P.y, to.z - P.z) || 1; for (const k of "xyz") P[k] += (to[k] - P[k]) / l * 3 / 60 } least = Math.min(least, clear(way)(P.x, P.y, P.z)); calls++ } return {P, least, out} }
test("she finds the bent passage and swims out of it, touching nothing", () => { const {P, least} = swim(true, 40); assert.ok(Math.hypot(P.x, P.y, P.z) > 30, JSON.stringify(P)); assert.ok(least > .4, `${least} m from the wall`) })
test("where there is none she stays, and nothing breaks", () => { const {P} = swim(false, 40); assert.ok(Math.hypot(P.x, P.y, P.z) < 3) })
test("whoever leads her is not disturbed", () => { const {P, out} = swim(true, 40, () => false); assert.equal(P.x, .3); assert.equal(out.held, false) })
test("in free water it never speaks", () => { const out = createWayOut(() => 60); for (let n = 0; n < 1200; n++) assert.equal(out.step({x: 0, y: 0, z: 0}, 1 / 60), null) })
