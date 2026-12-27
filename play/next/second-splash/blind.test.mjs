import assert from "node:assert/strict";
import test from "node:test";
import { RIVALS, start, step } from "./rules.mjs";
import { ASIDE, REACH, ring, TIDES } from "./ring.mjs";
import { ashore } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";

// Whoever looks, wins. These hands never look at the gold: three only tap, one
// strokes anywhere, one always strokes the same way, a stroke every so many
// ticks. Two tap when the light of their ring says go, one of them waits for it
// everywhere and the other only where he can hope for it. Two leave Red the
// time of his first race: one taps whenever Red leaps, one just every 3.5 s.
// A shorter flick would leave Red in the pace of his first race, in every season.
const EVERY = [40, 60, 120];
const HANDS = {
  "taps fast": { every: 24 }, taps: { every: 40 }, "taps slowly": { every: 90 },
  anywhere: { stroke: 30, any: true }, "one way": { stroke: 30 },
  waits: { light: 360 }, "waits in the ring": { light: 360, ring: true },
  "taps after Red": { every: Infinity, red: true, slow: true }, "taps very slowly": { every: 420, slow: true },
};

function* waiting(s, { light, ring: only }) {
  const [f] = s.players;
  let lit = 0, down = 0;
  while (!s.over && s.tick < 7200) {
    const own = ring(s), age = s.tick - f.since, home = own && R * Math.abs(wrap(f.a - own.a)) <= REACH;
    lit = own?.lit ? lit + 1 : 0;
    let hand;
    if (down) { if (s.tick - down >= 5) { hand = { down: false }; down = 0; } }
    else if (f.wet && s.tick > 60 && age >= 30 && (lit >= 30 || !lit && (!f.launches || only && !home || age > light))) { down = s.tick; hand = { down: true, x: 200, y: 400 }; }
    step(s, hand);
    yield s;
  }
}

function won({ stroke, any, every: pace, ...rest }, tide, level, i) {
  const seed = 7000 + 131 * i, s = start(seed, { level, tide });
  if (rest.light) { for (const _ of waiting(s, rest)); return s.winner === 0; }
  let r = seed * 48271 % 2147483647;
  const dice = () => (r = r * 48271 % 2147483647) / 2147483647;
  const every = pace ?? EVERY[i % EVERY.length], last = stroke ?? 5;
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
    if (rest.red && t > last && s.events.some(e => e.kind === "leap" && e.who === 1)) t = -1;
  }
  return s.winner === 0;
}

// Every season there is, so that none can be won with closed eyes. Who waits for
// the light does look at something, and in the first race that may win him half.
// Who gives Red time wins that race, but seldom another, so no season either.
test("a finger that does not look wins no season", () => {
  const N = 16, levels = RIVALS.map((_, i) => i + 1), told = {};
  for (const [name, hand] of Object.entries(HANDS)) {
    const seasons = told[name] = Array.from({ length: TIDES }, (_, t) => hand.light && !t ? [0, 0, 0, 0] : levels.map(level =>
      Array.from({ length: N }, (_, i) => +won(hand, t + 1, level, i)).reduce((a, b) => a + b) / N));
    const mean = a => a.reduce((x, y) => x + y) / a.length, say = () => `${name}: ${JSON.stringify(seasons)}`;
    for (const [t, season] of seasons.entries()) {
      assert.ok(mean(season) <= (t ? .3 : .4), say());
      season.forEach((share, i) => assert.ok(share <= (i ? .45 : hand.slow ? .95 : hand.light ? .7 : .45), say()));
    }
  }
  if (process.env.TELL) console.log(JSON.stringify(told));
});

// Somebody looks away, or has not found out yet what to do.
test("nobody wins without leaping, and Red does not win an untouched first race in a hurry", () => {
  for (let tide = 1; tide <= TIDES; tide++) for (const level of [1, 2, 3, 4]) for (const once of [false, true]) for (let i = 0; i < 16; i++) {
    const s = start(1000 + 131 * i, { level, tide }), ate = [];
    while (!s.over && s.tick < 4800) {
      step(s, once && s.tick === 60 ? { down: true, x: 200, y: 400 } : once && s.tick === 66 ? { down: false } : undefined);
      if (tide === 1) continue;
      for (const { kind, who, n } of s.events) if (who > 0 && (kind === "take" || kind === "scatter" && level === 1)) {
        const f = s.players[who];
        assert.ok(!f.wet || f.since === s.tick || ate[who] !== f.launches, `season ${tide}, race ${level}: ${who} ate ${n} without a leap`);
        ate[who] = f.launches;
      }
    }
    assert.notEqual(s.winner, 0);
    if (tide > 1 && level === 1) assert.ok(!s.over || s.tick >= 2400, `Red won after ${s.tick / 120} s`);
  }
});

test("the gold of the second season lies in the ring, but beside the place straight across, and never where a rival lies", () => {
  assert.ok(ASIDE[1] <= REACH);
  for (const level of [1, 3, 4]) {
    const sides = [0, 0];
    let all = 0, elsewhere = 0;
    for (let i = 0; i < 24; i++) {
      const s = start(900 + 7 * i, { level, tide: 2 });
      for (let t = 0, last = 1; t < 3600 && !s.over; t++) {
        step(s, t % 90 === 60 ? { down: true, x: 200, y: 400 } : t % 90 === 66 ? { down: false } : undefined);
        const came = s.grounds.find(g => g.n > last);
        // What is laid out for him is every gold against Red alone, and else every second.
        if (came) {
          const gold = level === 1 ? s.grounds[0] : came, room = Math.min(...s.players.slice(1).map(f => R * Math.abs(wrap(gold.a - ashore(f)))));
          assert.ok(room > 13, `race ${level}: ${room.toFixed(1)} m from a rival`);
          if (level === 1 || came.n % 2 === 0) {
            const off = R * wrap(gold.a - ashore(s.players[0]) - Math.PI);
            all++;
            if (Math.abs(off) > ASIDE[0] - 1 && Math.abs(off) < ASIDE[1] + 1) sides[+(off > 0)]++;
            else { elsewhere++; assert.ok(Math.abs(off) > 20, `race ${level}: ${off.toFixed(1)} m beside`); }
          }
        }
        last = Math.max(last, ...s.grounds.map(g => g.n));
      }
    }
    // Only his eyes tell him which side.
    assert.ok(Math.min(...sides) >= 8 && elsewhere < .6 * all, `race ${level}, sides ${sides}, elsewhere ${elsewhere} of ${all}`);
  }
});
