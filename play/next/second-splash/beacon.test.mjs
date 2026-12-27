// The gold light on the water says where the gold will rest, and by its size when. It must be true and calm.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { STEP } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { migration, schools } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { beacon, CLOSING, EXTRA, WIDEST } = await import("./beacon.mjs");

// Whole races in which the rivals eat, with everything the sea is told on every tick.
function races(see) {
  for (const level of [1, 2, 3, 4, 5]) for (let seed = 1; seed < 5; seed++) {
    const s = start(seed, { level }), light = beacon();
    while (!s.over && s.tick < 3000) {
      step(s, { down: s.tick % 200 < 40, x: 200, y: 400 }); light.tick(s); light.draw(s.tick);
      see(s, light.uniforms.rests.value.map(v => ({ a: Math.atan2(v.x, -v.y), skirt: v.z, k: v.w })), light);
    }
  }
}

test("gold on its way has its light where it comes to rest, closed when it gets there", () => {
  let came = 0; const coming = new Map();
  races((s, lights) => {
    if (s.tick < 2) coming.clear();
    for (const g of schools(s)) {
      const left = (migration(s, g)?.part ?? 1) < 1;
      if (left) { if (!coming.has(g.n)) coming.set(g.n, s.tick); if (s.tick - coming.get(g.n) > 12) assert.ok(lights.some(l => l.k >= 1), `no light for gold ${g.n} at ${s.tick}`); }
      else if (coming.delete(g.n)) { came++; assert.ok(lights.some(l => l.k > .9 && l.skirt < .1 && R * Math.abs(wrap(l.a - g.a)) < 1), "open, dark or somewhere else as the gold arrives"); }
    }
  });
  assert.ok(came > 100, `${came} schools`);
});

test("the light never flashes, never jumps, closes at one speed and goes out by itself", () => {
  let before = null, light = null, most = 0;
  races((s, lights, it) => {
    if (it !== light) { light = it; before = null; }
    const now = new Map(lights.filter(l => l.k > 0).map(l => [l.a.toFixed(5), l]));
    most = Math.max(most, now.size);
    if (before) for (const a of new Set([...now.keys(), ...before.keys()])) {
      const x = before.get(a), y = now.get(a);
      assert.ok(Math.abs((y?.k ?? 0) - (x?.k ?? 0)) < .17, `from ${x?.k} to ${y?.k} at ${s.tick}`);
      if (x && y && x.skirt < WIDEST) assert.ok(Math.abs(x.skirt - y.skirt - Math.min(x.skirt, CLOSING * STEP)) < 1e-6);
    }
    before = now;
  });
  assert.ok(most > 1, "never two at once");
});

test("a light is brightest at once, and dark a moment after its gold is eaten", () => {
  let first = 0, eaten = 0; const seen = new Map();
  races((s, lights, light) => {
    if (s.tick < 2) seen.clear();
    for (const p of light.lit) {
      const at = lights.find(l => Math.abs(wrap(l.a - p.a)) < 1e-6);
      if (s.tick - p.from === 12) { first++; assert.ok(at.k > 1 + .9 * EXTRA, `only ${at.k}`); }
      if (!s.grounds.some(g => g.n === p.n)) { if (!seen.has(p.n)) { seen.set(p.n, s.tick); eaten++; } assert.ok(s.tick - seen.get(p.n) < 9, "light where the gold was eaten"); }
    }
  });
  assert.ok(first > 100 && eaten > 5, `${first} set out, ${eaten} eaten in the light`);
});

test("a new race begins without the lights of the old one", () => {
  races((s, _, light) => { if (light.lit.length) { light.reset(); light.draw(s.tick); assert.ok(light.uniforms.rests.value.every(v => v.w === 0)); } });
});
