// The pool of light shows where your own ring closes. It must be true and calm.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { ring } from "./ring.mjs";
import { start, step } from "./rules.mjs";
import { wrap } from "./water.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { follow, shine } = await import("./pool.mjs");

// A hand that pulls for a third of a second, lets go, and waits in the water.
function swim(seed, see, tide = 2) {
  const s = start(seed, { level: 2, tide }), light = follow();
  light.reset();
  for (let i = 0; i < 4000 && !s.over; i++) {
    const f = s.players[0], still = f.launches && (ring(s)?.from ?? 0) + 60 > s.tick;
    const age = s.tick - f.since - (still ? 1e9 : 0), pull = f.wet ? Math.max(0, Math.min(1, age / 90)) : 0;
    step(s, { down: f.wet && age > 0 && age % 160 < 110, x: 200 + 60 * pull * Math.sin(seed + s.tick / 300), y: 400 - 80 * pull });
    light.tick(s); see(s, light);
  }
}

test("the pool of light never flashes, and only goes elsewhere when it is dark", () => {
  let leaps = 0, flares = 0;
  for (const seed of [3, 71, 508]) {
    let k = 0, lit = 0, a;
    swim(seed, (s, light) => {
      leaps += s.events.filter(e => !e.who && e.kind === "leap").length;
      assert(Math.abs(light.k - k) < .035, `the light went from ${k} to ${light.k} in one tick`);
      assert(Math.abs(light.lit - lit) < .12, "it flares up in one tick");
      if (Math.abs(wrap(light.a - a)) > .15) assert(k < .02, `it jumped while it shone at ${k}`);
      flares += light.lit === 1 && lit < 1;
      ({ k, lit, a } = light);
    });
  }
  assert(leaps > 6 && flares > 1, `only ${leaps} leaps and ${flares} flares to judge it by`);
});

test("the pool lies where the rules say, is brightest as the ring closes, and flares only when a leap counts twice", () => {
  let closings = 0;
  for (const seed of [3, 71, 508]) swim(seed, (s, light) => {
    const own = ring(s);
    if (light.lit === 1) assert(own.lit, "a promise that the rules do not keep");
    if (!own || Math.abs(s.tick - own.from) > 9) return;
    closings++;
    assert(Math.abs(wrap(light.a - own.a)) < 1e-6, "it lies beside the place where the ring closes");
    assert(light.k > .9, `only ${light.k} when the ring closes`);
  });
  assert(closings > 20, `only ${closings} looks at a closing ring`);
  const own = { from: 1000, to: 1370 };
  assert(shine(own, 1000) > shine(own, 900) && shine(own, 1000) > shine(own, 1200) && shine(own, 1370) === 0);
});

test("the first tide has no pool", () => { swim(3, (s, light) => assert.equal(light.k + light.lit, 0), 1); });
