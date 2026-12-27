import assert from "node:assert/strict";
import test from "node:test";
import { start, step } from "./rules.mjs";
import { migration, pools, schools } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";
import { mark } from "../../kit/session.mjs";

// The rivals eat, White draws the same line again and again, and in the first
// race the gold comes to help him. Everything the picture says about gold on
// its way must come true: this place, this moment.
test("from the moment it sets out the gold comes to rest where and when the pool says", () => {
  let checked = 0, helped = 0;
  for (const tide of [1, 2]) for (const level of [1, 2, 3, 4]) for (let seed = 1; seed < 6; seed++) {
    const s = start(seed, { level, tide }), said = new Map();
    let last;
    while (!s.over && s.tick < 3600) {
      const t = s.tick % 200;
      step(s, { down: t < 40, x: 200 + 2 * Math.min(t, 40), y: 400 });
      const old = mark(s), now = pools(s);
      assert.equal(mark(s), old);
      for (const p of now) if (said.get(p.n)?.from !== p.from) { said.set(p.n, p); assert.ok(s.tick - p.from <= 1, `told ${s.tick - p.from} ticks late`); }
      last = now[0] ?? last;
      for (const g of schools(s)) {
        const coming = (migration(s, g)?.part ?? 1) < 1, p = said.get(g.n);
        assert.equal(coming, now.some(q => q.n === g.n));
        if (coming || !p) continue;
        said.delete(g.n); checked++; helped += +!!s.grounds[0].front;
        assert.ok(Math.abs(s.tick - p.to) <= 1, `${s.tick - p.to} ticks off`);
        // Gold that comes to help stays in front of White while he slides, and so does its pool.
        assert.ok(R * Math.abs(wrap(g.a - (g.front ? last : p).a)) < 1, "another place");
      }
    }
  }
  assert.ok(checked > 150 && helped, `${checked} schools, ${helped} of them help`);
});
