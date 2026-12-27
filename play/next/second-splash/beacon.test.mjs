// The gold light on the water says where the gold will rest, and by its size when. It must be true and calm.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { STEP } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { migration, pools, schools } from "./shoal.mjs";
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
    const now = new Map(it.lit.map((p, i) => [p.n + " " + p.from, lights[it.lit.length - 1 - i]]));
    most = Math.max(most, now.size);
    if (before) for (const n of new Set([...now.keys(), ...before.keys()])) {
      const x = before.get(n), y = now.get(n);
      assert.ok(Math.abs((y?.k ?? 0) - (x?.k ?? 0)) < .17, `from ${x?.k} to ${y?.k} at ${s.tick}`);
      if (x && y) assert.ok(R * Math.abs(wrap(x.a - y.a)) < 1.2, "it jumps");
      if (x && y && x.skirt < WIDEST) assert.ok(Math.abs(x.skirt - y.skirt - Math.min(x.skirt, CLOSING * STEP)) < 1.1 * CLOSING * STEP);
    }
    before = now;
  });
  assert.ok(most > 1, "never two at once");
});

test("the light goes along with gold whose place still moves, as in front of a fish that slides", () => {
  const s = start(3, { level: 1 }), light = beacon(); let moved = 0;
  while (!moved && s.tick < 2000) { step(s, { down: s.tick % 200 < 40, x: 200, y: 400 }); light.tick(s); if (light.lit[0] && s.tick - light.lit[0].from === 14) moved = 1; }
  const n = light.lit[0].n, was = light.lit[0].a;
  for (let i = 0; i < 40; i++) {
    s.grounds = s.grounds.map(g => g.n === n ? { ...g, a: wrap(g.a + .3 / R) } : g);
    step(s, { down: false, x: 200, y: 400 }); light.tick(s);
    const told = pools(s).find(p => p.n === n), here = light.lit.find(p => p.n === n);
    if (told) { moved++; assert.ok(R * Math.abs(wrap(told.a - here.a)) < .8, "the light stays behind"); }
  }
  assert.ok(moved > 30 && R * Math.abs(wrap(light.lit[0].a - was)) > 8, `${moved} looks`);
});

test("the light that goes out stays on its gold, also after it has arrived", () => {
  let late = 0, moved = 0; const was = new Map();
  // Somebody who swipes and never hits: the gold comes to him and stays in front of him.
  for (let seed = 1; seed < 25; seed++) {
    const s = start(seed, { level: 1 }), light = beacon();
    while (!s.over && s.tick < 5000) {
      step(s, { down: s.tick % 90 < 40, x: 200 + (s.tick % 90 > 8 ? 80 : 0), y: 400 }); light.tick(s); light.draw(s.tick);
      for (const p of light.lit) {
        const gold = schools(s).find(g => g.n === p.n);
        if (s.tick <= p.to || p.gone != null || !gold) continue;
        late++; assert.ok(R * Math.abs(wrap(gold.a - p.a)) < 1, `${R * Math.abs(wrap(gold.a - p.a))} m behind at ${s.tick}, seed ${seed}`);
        const key = seed + " " + p.n + " " + p.from; if (!was.has(key)) was.set(key, p.a); if (R * Math.abs(wrap(p.a - was.get(key))) > 2) moved++;
      }
    }
  }
  assert.ok(late > 1000 && moved > 20, `${late} looks, ${moved} at gold that had moved on`);
});

test("gold that sets out again under its old number gets a light again", () => {
  const s = start(3, { level: 1 }), light = beacon();
  while (!s.gather && s.tick < 2000) { step(s, { down: s.tick % 200 < 40, x: 200, y: 400 }); light.tick(s); }
  while (s.gather || light.lit.length) { step(s, { down: false, x: 200, y: 400 }); light.tick(s); }
  s.gather = { a: wrap(s.grounds[0].a + 2), tick: s.tick, side: -1 };
  for (let i = 0; i < 12; i++) { step(s, { down: false, x: 200, y: 400 }); light.tick(s); }
  light.draw(s.tick); assert.ok(light.uniforms.rests.value.some(v => v.w >= 1), "no light");
});

test("a light is brightest at once, and dark a moment after its gold is eaten", () => {
  let first = 0, eaten = 0; const seen = new Map();
  races((s, lights, light) => {
    if (s.tick < 2) seen.clear();
    for (const p of light.lit) {
      const at = lights[light.lit.length - 1 - light.lit.indexOf(p)];
      if (s.tick - p.from === 12) { first++; assert.ok(at.k > 1 + .9 * EXTRA, `only ${at.k}`); }
      if (!s.grounds.some(g => g.n === p.n)) { if (!seen.has(p.n)) { seen.set(p.n, s.tick); eaten++; } assert.ok(s.tick - seen.get(p.n) < 9, "light where the gold was eaten"); }
    }
  });
  assert.ok(first > 100 && eaten > 5, `${first} set out, ${eaten} eaten in the light`);
});

test("a new race begins without the lights of the old one", () => {
  races((s, _, light) => { if (light.lit.length) { light.reset(); light.draw(s.tick); assert.ok(light.uniforms.rests.value.every(v => v.w === 0)); } });
});
