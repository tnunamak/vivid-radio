// A stretch of open water, lent to a game (public/sea/calm.js): a whole match. How: sea-calm-kit.mjs. All seas, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
import assert from "node:assert/strict"
import test from "node:test"
import {settled, BUDGET, ALL, V, open, start, player, sight, watcher, great} from "./sea-calm-kit.mjs"

test("a whole match swims through open water, nothing comes or goes in sight, and nothing great begins", async t => {
  const seeds = process.env.SEA_CALM_SEEDS?.split(",").map(Number) ?? (ALL ? Array.from({length: 20}, (_, i) => i + 1) : [10, 19]); let refused = 0, least = 99, most = 0, wait = 0, events = 0, aside = 0; const passed = new Set()
  for (const seed of seeds) {
    const it = open(seed), eyes = watcher(it); it.run(start(seed)); const at = it.t; it.match.ask({seconds: ALL || process.env.SEA_CALM_SEEDS || seed === 10 ? 155 : 60}); let spent = 0
    const step = () => { it.step(); spent = Math.max(spent, it.match.spent) }
    while (it.match.state === "looking") { step(); eyes.step() }
    if (it.match.state !== "ready") { refused++; assert.ok(it.match.refused); it.sea.dispose(); continue }
    wait = Math.max(wait, it.t - at); const r = it.match.ready; assert.ok(r.length > 100 && r.speed === 5.2 && r.way.y === 0 && Math.abs(Math.hypot(r.way.x, r.way.z) - 1) < 1e-9)
    assert.ok(it.lead.position.distanceTo(V().copy(r.from)) < 10, "the lead is there"); for (let i = 0; i < 60; i++) { step(); eyes.step(); assert.deepEqual(great(it), [], `seed ${seed} while ready`) } // somebody reads the first words
    it.match.take(); const g = player(it, 1), leaps = it.water.leap.count, from = it.t; let done = false, n = 0; const giants = it.sea.scene.children.flatMap(o => o.userData.life ?? []).find(s => s.whale); assert.ok(giants?.rays, "the great animals were not found")
    while (!done) {
      step(); done = g.step(); eyes.step(); assert.deepEqual(great(it), [], `seed ${seed}, ${g.gone.toFixed()} m`); assert.ok(Math.abs(it.match.ends - it.t - (r.length - g.gone) / r.speed) < .1)
      if (++n % 20 || !g.settled) continue
      const now = sight(it, g); least = Math.min(least, now); assert.ok(now > .3, `seed ${seed}, ${g.gone.toFixed()} m: something stands before the board (${now.toFixed(2)} m)`)
      for (const w of settled(it)) { const d = V(...w.at).sub(g.eye), f = V().crossVectors(g.up, g.right), deep = d.dot(f), half = deep * Math.tan(31 * Math.PI / 180) * .47; if (deep > 5 && deep < 80 && Math.abs(d.dot(g.up)) < 3 && Math.abs(d.dot(g.right)) < half + w.R) { passed.add(w.id); assert.ok(Math.abs(d.dot(g.right)) - w.R > .36 * half, `seed ${seed}, ${g.gone.toFixed()} m: a ${w.kind} stands behind the lead`) } } // how high the lead swims in the picture: its middle stays free
      for (const b of [giants.whale, giants.rays]) if (b.out) { const d = b.pos.clone().sub(g.base); assert.ok(Math.abs(d.dot(g.right)) > 9 || Math.abs(d.y) > 11 || Math.abs(d.dot(g.way)) > 18, `seed ${seed}, ${g.gone.toFixed()} m: a great animal swims through`) }
    }
    assert.equal(it.water.leap.count, leaps); events += it.water.cues.filter(c => c.t > from && c.t < it.t).length; aside += it.match.aside; it.match.give(); let begun = new Set()
    it.run(30, () => { eyes.step(); for (const x of great(it)) begun.add(x) }); assert.deepEqual(eyes.wrong.slice(0, 3), [], `seed ${seed}`); assert.ok(begun.size < 4 /* of seven. Which come depends on the way it swam: in 45 one-minute matches three came five times, on the old stroke and the new alike, and four never */, "everything that was left out came at once: " + [...begun]); most = Math.max(most, spent); it.sea.dispose()
  }
  t.diagnostic(`${refused} of ${seeds.length} refused, longest wait ${wait.toFixed(0)} s, least water on any line of sight ${least.toFixed(1)} m, at most ${most.toFixed(0)} samples in a step`)
  assert.ok(refused <= (ALL ? 1 : 0) && refused < seeds.length); assert.ok(wait < 40, `${wait.toFixed()} s until the water was there`); assert.ok(passed.size > 3, `only ${passed.size} worlds went by`); assert.ok(aside > 5 * (seeds.length - refused), `only ${aside} worlds stand under the way`); assert.ok(events > 0, "the song let go during a match"); assert.ok(most > 50 && most <= BUDGET, `${most} samples in one step`)
})
