import test from "node:test";
import assert from "node:assert/strict";
import { END } from "./fall.mjs";
import { POINT, start, step, WIND } from "./rules.mjs";
import { link, openLink } from "./link.mjs";
import { replay } from "./light.mjs";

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

test("after the first point the star hurries by itself, except on the deciding pull", () => {
  let serves = 0, returns = 0, points = 0;
  for (const seed of [103, 1007, 62872, 28769, 684109]) {
    const s = start(seed);
    let landed;
    while (s.tick < 12000 && s.phase !== "over") {
      if (s.phase === "ready") step(s, [["d", 278, 449], ["u", 190, 454]]);
      else step(s);
      if (s.phase === "fall" && s.age === 0) {
        assert.equal(s.fast, false, "no gesture requested a skip");
        if (!s.round && s.moves.length === 1) assert.equal(s.rate, 1);
        else if (s.point >= 0 || !s.round) {
          const duration = s.point >= 0 ? 86 : 68;
          assert.equal(s.rate, Math.max(1, Math.round((END - s.cursor) / duration)));
        } else {
          assert.equal(s.rate, 9);
          if (s.moves.length) returns++;
          else {
            assert.equal(s.tick - landed, POINT, "the scoring light ended early");
            serves++;
          }
        }
      }
      if (s.phase === "point") {
        if (!s.age) { landed = s.tick; points++; }
        assert.equal(replay(s).lead.at, s.save ?? s.moves.at(-1).at);
      }
    }
    assert.equal(s.phase, "over");
  }
  assert.ok(returns > 5 && points >= 10);
  assert.equal(serves, points);
});

test("a shared second point plays the recorded swing in full, then hurries the live reply", () => {
  const hash = "#u2-AAAAZwKaBAAAqAV1m3DhCgXhEgnhGgzNvK2djX1fXT8";
  const s = openLink(hash, { show: true });
  assert.equal(s.round, 1);
  assert.equal(s.rate, 4);
  while (s.tick < 123) step(s);
  assert.equal(s.phase, "fall");
  assert.equal(s.cursor, 361);
  assert.equal(s.rate, 2);
  while (s.tick < 183) step(s);
  assert.equal(s.phase, "ready");
  assert.equal(link(s), hash);
  step(s, [["d", 278, 449], ["u", 190, 454]]);
  assert.equal(s.point, -1);
  assert.equal(s.rate, 9);
});
