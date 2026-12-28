// The ending after the last Red: one ring after the other, and nothing beside them.
import assert from "node:assert/strict";
import test from "node:test";
import { W, dist } from "../../kit/run.mjs";
import { BIG, PLACE, knot, rope, rule } from "./drawing.mjs";
import { DONE, FIRE, LAST, burning, crown } from "./crown.mjs";
import { DOOR } from "./evening.mjs";
import { LEVELS } from "./rules.mjs";

const of = more => crown({ had: 6, score: [21, 7], touch: DOOR.pool, ...more }), rings = q => q.rope.lines.filter(l => l.fill);

test("the seven rings lie beside each other over the whole picture, each closed and open enough to be seen as one", () => {
  const all = Array.from({ length: LEVELS }, (_, i) => knot(i, BIG)), boxes = all.map(line => [Math.min(...line.map(p => p.x)), Math.max(...line.map(p => p.x)), Math.min(...line.map(p => p.y)), Math.max(...line.map(p => p.y))]);
  const way = rope(LEVELS, 0, BIG).lines[0].line; for (const [i, line] of all.entries()) { assert.ok(dist(line[0], line.at(-1)) < .5, "it is not closed"); assert.ok(line.every(p => way.some(q => dist(p, q) < 3)), "it lies beside the rope"); const [l, r, t, b] = boxes[i]; assert.ok(r - l > 32 && b - t > 40, "too small to be the only thing"); assert.ok(l > 8 && r < W - 8); assert.ok(t > rule({ crown: true })[1] + 30 && b < PLACE.result - 40, "it lies on the words"); if (i) assert.ok(l - boxes[i - 1][1] > 3, "two rings are one"); }
  const [l, r, t, b] = boxes.at(-1); assert.ok(LAST.x > l && LAST.x < r && LAST.y > t && LAST.y < b, "the new water comes from beside the last ring");
});

test("they take fire one after the other, the last one as slowly as it deserves, and Red gets the last scar with it, also whoever had it already", () => {
  for (const had of [5, 6, 7]) for (const calm of [false, true]) {
    const at = of({ had, calm }), old = Math.min(had, 6), since = []; let was = 0;
    for (let age = 0; age < 6; age += 1 / 60) {
      const q = at(age), lit = rings(q); assert.ok(lit.length >= was && lit.length <= was + 1, "two at once"); if (lit.length > was) since.push(age); was = lit.length; assert.ok(lit.slice(0, -1).every(l => l.fire === 1));
      if (lit.length) { const last = q.rope.lines.find(l => !l.fill).line, on = lit.at(-1).line; assert.ok(on.every((p, i) => i % 8 || last.some(o => dist(p, o) < 3)), "the fire lies beside the rope"); }
      if (q.red) { const knots = LEVELS - q.rope.open.reduce((sum, o) => sum + o.show, 0); assert.ok(Math.abs(knots - q.red.scars) < 1e-9, "Red and the rope tell two stories"); assert.ok(q.red.scars >= old); if (age < FIRE.from) assert.equal(q.red.scars, old); }
      if (age < DOOR.opens - .3) assert.equal(q.touch, 0, "it asks to go on too early");
    }
    assert.equal(since.length, LEVELS); assert.ok(since.every((t, i) => !i || t - since[i - 1] > .1), "too fast to count"); assert.equal(burning(DONE + .01, calm), LEVELS); if (!calm) assert.ok(DONE - since.at(-1) > .4); assert.equal(at(9).red.scars, LEVELS); assert.equal(at(9).burns, LEVELS);
  }
  assert.ok(DOOR.opens > DONE + .3 && DOOR.pool > DOOR.opens + 1.3 && DOOR.read > DOOR.opens + 2, "one piece of news lies on the other");
});

test("nothing else is there: no drawing of the match, no cut, no biggest win", () => {
  const q = of()(9); assert.deepEqual([q.lines, q.fish, q.cut, q.news, q.best, q.tells], [[], [], null, false, 0, 0]); assert.deepEqual([q.crown, q.lead, q.left, q.touch], [true, 14, 0, 1]); assert.equal(of()(0).left, 1); assert.equal(of()(.75).words, 1, "it is not said at once");
});
