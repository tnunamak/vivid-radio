// What keeps Swallow Me a choice: swimming into whatever is nearest cannot pay a second sea.
import test from "node:test";
import assert from "node:assert/strict";
import game, { GOALS, SWALLOWS, WORTH, open } from "./games/swallow.mjs";
import { play } from "./kit/mind.mjs";

test("swallows of bare fish, even loved ones, never pay a limited sea", () => {
  for (let sea = 1; sea < GOALS.length; sea++) assert.ok(1.1 * SWALLOWS * WORTH[1] * 2 < GOALS[sea], "sea " + (sea + 1) + " can be paid without fattening a fish");
});

test("a calm bare fish cannot swallow you; a fed or charging one can", () => {
  const s = { swallows: 2 }, calm = { kinds: [1], state: "swim" };
  assert.equal(open(s, calm), false);
  assert.equal(open(s, { ...calm, state: "lunge" }), true);
  assert.equal(open(s, { ...calm, kinds: [1, 2] }), true);
});

// Nose first into the nearest mouth, every time, with a perfect finger.
const nearest = s => {
  const near = list => list.reduce((a, c) => !a || Math.hypot(c.x, c.y) < Math.hypot(a.x, a.y) ? c : a, null);
  if (s.moons.length) return toward(s.moons[0].x, s.moons[0].y);
  const c = near(s.cs.filter(q => q.kinds[0]));
  if (!c) return toward(0, 0);
  const r = 33, fx = Math.cos(c.h), fy = Math.sin(c.h), along = -c.x * fx - c.y * fy, off = Math.abs(-c.x * fy + c.y * fx);
  if (along > r * .7 && off < 16 + r * .3) return toward(c.x + fx * r, c.y + fy * r);
  const out = r * 1.4 + 70, side = Math.sign(c.x * fy - c.y * fx) || 1, wide = along < 0 ? r + 60 : 0;
  return toward(c.x + fx * out - fy * side * wide, c.y + fy * out + fx * side * wide);
};
const toward = (x, y) => { const d = Math.hypot(x, y) || 1; return { down: true, x: 200 + x / d * 80, y: 430 + y / d * 80 }; };

test("swimming into the nearest mouth gets through the first sea and no further", () => {
  for (const seed of [5, 102, 199]) {
    const { s } = play(game, { seed, seconds: 150, hand: nearest });
    assert.ok(s.over && !s.won, "seed " + seed + " was still going");
    assert.equal(s.depth, 1, "seed " + seed + " ended in sea " + (s.depth + 1));
  }
});

test("a player who only watches still sees one fish take another in the first seconds", () => {
  let seen = 0;
  play(game, { seed: 5, seconds: 8, hand: () => ({ down: false, x: 200, y: 430 }), each: (q, heard) => { seen += heard.filter(e => e.kind === "feast").length; } });
  assert.ok(seen > 0);
});
