import assert from "node:assert/strict";
import test from "node:test";
import { start, step } from "./rules.mjs";
import { migration, pools, schools } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";
import { mark } from "../../kit/session.mjs";

// The rivals eat, White only taps. Everything the picture says about gold on
// its way must come true: this place, this moment.
test("from the moment it sets out the gold comes to rest where and when the pool says", () => {
  let checked = 0;
  for (const level of [1, 2, 3, 4]) for (let seed = 1; seed < 7; seed++) {
    const s = start(seed, { level }), said = new Map();
    while (!s.over && s.tick < 3600) {
      step(s, { down: s.tick % 200 < 40, x: 200, y: 400 });
      const old = mark(s), now = pools(s);
      assert.equal(mark(s), old);
      for (const p of now) if (!said.has(p.n)) { said.set(p.n, p); assert.ok(s.tick - p.from <= 1, `told ${s.tick - p.from} ticks late`); }
      for (const g of schools(s)) {
        const coming = (migration(s, g)?.part ?? 1) < 1, p = said.get(g.n);
        assert.equal(coming, now.some(q => q.n === g.n));
        if (coming || !p) continue;
        said.delete(g.n); checked++;
        assert.ok(Math.abs(s.tick - p.to) <= 1, `${s.tick - p.to} ticks off`);
        assert.ok(R * Math.abs(wrap(g.a - p.a)) < 1, "another place");
      }
    }
  }
  assert.ok(checked > 100, `${checked} schools`);
});
