// The pool of light shows where your own ring closes. It must be true and calm.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { start, step } from "./rules.mjs";
import { front, HALF, wrap } from "./water.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { follow, shine } = await import("./pool.mjs");

// A hand that pulls for a third of a second, lets go, and waits in the water.
function swim(seed, see) {
  const s = start(seed, { level: 2 }), light = follow();
  light.reset(s);
  for (let i = 0; i < 1500 && !s.over; i++) {
    const f = s.players[0], pull = f.wet ? Math.min(1, (s.tick - f.since) / 90) : 0, down = f.wet && s.tick - f.since < 110;
    step(s, { down, x: 200 + 60 * pull * Math.sin(seed + s.tick / 300), y: 400 - 80 * pull });
    light.tick(s); see(s, light);
  }
}

test("the pool of light never flashes, and only goes elsewhere when it is dark", () => {
  let leaps = 0;
  for (const seed of [3, 71, 508]) {
    let k = null, a;
    swim(seed, (s, light) => {
      leaps += s.events.filter(e => !e.who && e.kind === "leap").length;
      if (k !== null) {
        assert(Math.abs(light.k - k) < .035, `the light went from ${k} to ${light.k} in one tick`);
        if (Math.abs(wrap(light.a - a)) > .15) assert(k < .02, `it jumped while it shone at ${k}`);
      }
      k = light.k; a = light.a;
    });
  }
  assert(leaps > 6, `only ${leaps} leaps to judge it by`);
});

test("the pool lies opposite the leap, brightest as the ring closes", () => {
  let closings = 0;
  for (const seed of [3, 71, 508]) swim(seed, (s, light) => {
    const w = s.waves.findLast(w => !w.who);
    if (!w || Math.abs(front(s.tick - w.tick).arc - HALF) > .3) return;
    closings++;
    assert(Math.abs(wrap(light.a - w.a - Math.PI)) < 1e-6, "it lies beside the place where the ring closes");
    assert(light.k > .9, `only ${light.k} when the ring closes`);
  });
  assert(closings > 2, `only ${closings} rings closed`);
  const ring = { from: 1000, to: 1370 };
  assert(shine(ring, 1000) > shine(ring, 900) && shine(ring, 1000) > shine(ring, 1200) && shine(ring, 1370) === 0);
});
