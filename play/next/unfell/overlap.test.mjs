import test from "node:test";
import assert from "node:assert/strict";
import { END } from "./fall.mjs";
import { start, step, WIND } from "./rules.mjs";
import { link, openLink } from "./link.mjs";

test("Violet aims during the first real-time fall, then replays only the part it changed", () => {
  const s = start(684109, { level: 3 });
  step(s, [["d", 322, 494]]);
  for (let n = 1; n <= 32; n++) step(s, [["m", Math.round(322 - 89 * n / 32), Math.round(494 + 5 * n / 32)]]);
  for (let n = 1; n <= 18; n++) step(s, [["m", Math.round(233 - 17 * n / 18), Math.round(499 + 29 * n / 18)]]);
  step(s, [["u", 216, 528]]);
  assert.equal(s.point, -1);
  const answer = link(s), first = s.tick;
  let wind = 0;
  while (s.phase === "fall" && s.tick - first <= END) {
    if (s.plan) wind++;
    assert.equal(s.cursor, s.tick - first);
    step(s);
    assert.equal(link(s), answer);
  }
  assert.equal(s.tick - first, END);
  assert.ok(wind >= WIND - 2, "the rival waited for the landing before aiming");
  assert.equal(s.phase, "wind");
  step(s);
  assert.equal(s.phase, "hold");
  while (s.grab && s.tick < first + END + 200) step(s);
  assert.equal(s.moves.length, 2);
  const at = s.moves.at(-1).at;
  assert.ok(at > 100);
  assert.ok(s.cursor <= at && s.cursor >= at - 12);
  assert.equal(s.cursor, openLink(link(s)).cursor);
  const released = s.tick;
  while (s.phase === "fall") step(s);
  assert.ok(s.tick - released <= 130);
});

test("the same hands retain their landings with the wait called early or left to run", () => {
  for (const seed of [103, 1007, 62872, 28769, 684109]) {
    function play(fast) {
      const s = start(seed);
      let strokes = 0;
      const result = [];
      while (s.tick < 12000 && s.phase !== "over") {
        if (s.phase === "ready" && s.turn === 0) {
          step(s, [["d", 278, 449], ["u", 190, 454]]);
          strokes++;
        } else if (fast && s.phase === "fall" && s.age === 8 && (s.turn === 1 || s.point >= 0)) {
          step(s, [["d", 207, 421], ["u", 207, 421]]);
        } else step(s);
        if (s.events.some(h => h.kind === "release")) result.push(link(s));
      }
      assert.ok(strokes > 0);
      assert.equal(s.phase, "over");
      return { result, score: s.score };
    }
    assert.deepEqual(play(true), play(false));
  }
});
