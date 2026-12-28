// The door to the evenings: what a phone keeps of them, and how one water runs over another.
import assert from "node:assert/strict";
import test from "node:test";
import { DOOR, FIRST, both, force, read, tide } from "./evening.mjs";
import { DONE } from "./crown.mjs";

test("whatever lies on the phone becomes an evening that can be played, and nobody is in one before the violet came", () => {
  const none = { open: 0, on: 0, at: FIRST, lost: 0, left: 0, best: 0 }; for (const it of [undefined, null, {}, 7, { open: "1", on: 1, at: 1, lost: 9, best: -1 }, { on: 1 }]) assert.deepEqual(read(it), none);
  assert.deepEqual(read({ open: 1, on: 0, at: 6, lost: 1, best: 12 }), { open: 1, on: 0, at: 6, lost: 1, left: 0, best: 12 }); assert.equal(read({ open: 1, at: 99 }).at, FIRST);
  const a = read({ open: 1, on: 0, at: 5, best: 3 }), b = read({ open: 1, on: 1, at: 7, best: 9 }); assert.deepEqual(both(a, b), { open: 1, on: 0, at: 5, lost: 0, left: 0, best: 9 }); assert.equal(both(read({}), b).on, 1);
  for (let at = FIRST; at <= 7; at++) for (const lost of [0, 1]) assert.ok(force({ at, lost }) >= force({ at: FIRST, lost: 0 })); assert.ok(force({ at: 6, lost: 1 }) < force({ at: 6, lost: 0 })); assert.equal(force({ at: 6, lost: 0, left: 1 }), force({ at: 6, lost: 1 }));
  assert.deepEqual([4, 5, 6, 7].map(at => force({ at, lost: 0 })), [95, 125, 210, 300], "the evenings have a climb of their own");
});

test("the violet waits for the last ring and a breath, runs over the whole picture in less than a second, and with reduced motion it is there at once", () => {
  assert.ok(DONE < DOOR.opens - .3, "the last ring does not burn yet"); assert.ok(DOOR.pool > DOOR.opens + .8);
  const it = tide(false), from = { x: 300, y: 600 }; let was = 0, s = 0; assert.deepEqual([it.is, it.runs(1).r], [0, Infinity]); it.turn(true, from); assert.equal(it.is, 1);
  for (; s < 3; s += 1 / 60) { const q = it.runs(1 / 60); assert.ok(q.r >= was, "it runs back"); was = q.r; assert.deepEqual([q.was, q.is], [0, 1]); if (q.r === Infinity) break; assert.deepEqual([q.x, q.y], [300, 600]); }
  assert.ok(s > .4 && s < 1, s + " seconds"); it.turn(false, from); let far = 0; for (let i = 0; i < 47; i++) far = Math.min(1e9, it.runs(1 / 60).r); assert.ok(far >= Math.hypot(300, 600), "a corner is left"); assert.equal(it.runs(2).words, 1);
  const calm = tide(true); calm.turn(true, from); const q = calm.runs(1 / 60); assert.deepEqual([q.r, q.words], [Infinity, 1]); const still = tide(false); still.turn(true); assert.equal(still.runs(0).r, Infinity, "a match begins with running water");
});
