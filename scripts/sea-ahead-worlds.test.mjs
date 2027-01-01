// Who swims fast meets worlds that already stand: those on the way are built first, from further off, and not the ones just passed.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"
const text = readFileSync(new URL("../public/sea/garden.js", import.meta.url), "utf8"), line = text.slice(text.indexOf("  const passing = "), text.indexOf("  const AWAY = ")), lead = +text.match(/LEAD = (\d+)/)[1]
const make = run => new Function("run", "away", "LEAD", line + "; return passing")(Object.assign(run, {length: () => Math.hypot(run.x, run.y, run.z)}), (w, p) => Math.hypot(w.at[0] - p.x, w.at[1] - p.y, w.at[2] - p.z) - w.R, lead)
const world = (x, y, z, R = 6, vast = false) => ({at: [x, y, z], R, vast}), here = {x: 0, y: 0, z: 0}
test("at speed a world far ahead goes before one beside or behind", () => {
  const passing = make({x: 0, y: 0, z: -20}), ahead = passing(world(5, 0, -80), here)
  assert.ok(ahead < passing(world(40, 0, 0), here), "beside"); assert.ok(ahead < passing(world(0, 0, 30), here), "behind"); assert.ok(ahead < passing(world(0, 0, -15), here), "already being passed")
  assert.ok(passing(world(5, 0, -60), here) < passing(world(5, 0, -110), here), "the nearer one ahead first")
})
test("at rest the nearest is the nearest", () => { const passing = make({x: 0, y: 0, z: -1}); assert.ok(Math.abs(passing(world(0, 0, 30), here) - 24) < 1e-9); assert.ok(passing(world(20, 0, 0), here) < passing(world(0, 0, -60), here)) })
