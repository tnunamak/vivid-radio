import assert from "node:assert/strict";
import test from "node:test";
import { RIVALS, start, step } from "./rules.mjs";
import { ASIDE, REACH, TIDES } from "./ring.mjs";
import { ashore } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";

// Whoever looks, wins. These hands never look at the sea: one only taps, one
// strokes anywhere, one always strokes the same way. Each goes on at a human
// pace, a stroke every EVERY ticks or so.
const EVERY = [24, 40, 60, 120];
const HANDS = { tap: {}, anywhere: { stroke: 24, any: true }, "one way": { stroke: 24 } };

function won({ stroke, any }, tide, level, i) {
  const seed = 7000 + 131 * i, s = start(seed, { level, tide });
  let r = seed * 48271 % 2147483647;
  const dice = () => (r = r * 48271 % 2147483647) / 2147483647;
  const every = Math.max(EVERY[i % EVERY.length], stroke ? 40 : 0), last = stroke ?? 5;
  let way = 2 * Math.PI * dice(), t = -20 - Math.floor(40 * dice());
  while (!s.over && s.tick < 7200) {
    let hand;
    t++;
    if (t === 0) { if (any) way = 2 * Math.PI * dice(); hand = { down: true, x: 200, y: 400 }; }
    else if (t > 0 && t <= last && (stroke || t === last)) {
      const far = stroke ? 80 * Math.min(1, t / 16) : 0;
      hand = { down: t < last, x: 200 + far * Math.cos(way), y: 400 + far * Math.sin(way) };
    }
    if (t >= every * (.85 + .3 * dice())) t = -1;
    step(s, hand);
  }
  return s.winner === 0;
}

// Every season there is, so that none can be won with closed eyes. A later one
// may give such a hand hardly more than the first one does.
test("a finger that does not look wins no season", () => {
  const N = 32, levels = RIVALS.map((_, i) => i + 1), told = {};
  for (const [name, hand] of Object.entries(HANDS)) {
    const seasons = told[name] = Array.from({ length: TIDES }, (_, t) => levels.map(level =>
      Array.from({ length: N }, (_, i) => +won(hand, t + 1, level, i)).reduce((a, b) => a + b) / N));
    const mean = a => a.reduce((x, y) => x + y) / a.length, say = () => `${name}: ${JSON.stringify(seasons)}`;
    for (const season of seasons) {
      assert.ok(mean(season) <= .35, say());
      assert.ok(mean(season) <= mean(seasons[0]) + .06, say());
      season.forEach((share, i) => assert.ok(share <= Math.max(.4, seasons[0][i] + .06), say()));
    }
  }
  if (process.env.TELL) console.log(JSON.stringify(told));
});

test("the gold of the second season lies in the ring, but beside the place straight across", () => {
  assert.ok(ASIDE[1] <= REACH);
  for (const level of [1, 2, 3, 4]) {
    const sides = [0, 0];
    for (let i = 0; i < 24; i++) {
      const s = start(900 + 7 * i, { level, tide: 2 });
      for (let t = 0, last = 1; t < 3600 && !s.over; t++) {
        step(s, t % 90 === 60 ? { down: true, x: 200, y: 400 } : t % 90 === 66 ? { down: false } : undefined);
        const came = s.grounds.find(g => g.n > last);
        // What is laid out for him is every gold against Red alone, and else every second.
        if (came && (level === 1 || level > 2 && came.n % 2 === 0)) {
          const gold = level === 1 ? s.grounds[0] : came, off = R * wrap(gold.a - ashore(s.players[0]) - Math.PI);
          assert.ok(Math.abs(off) > ASIDE[0] - 1 && Math.abs(off) < ASIDE[1] + 1, `race ${level}: ${off.toFixed(1)} m beside`);
          sides[+(off > 0)]++;
        }
        last = Math.max(last, ...s.grounds.map(g => g.n));
      }
    }
    // Only his eyes tell him which side.
    if (level !== 2) assert.ok(Math.min(...sides) >= 8, `race ${level}, sides ${sides}`);
  }
});
