import assert from "node:assert/strict";
import test from "node:test";
import { mercy, start, step } from "./rules.mjs";
import { resting } from "./rival.mjs";
import { schools } from "./shoal.mjs";
import { mark } from "../../kit/session.mjs";
import { GAMES } from "../games.mjs";

// Somebody who takes his time and is up to 35 degrees off.
function* clumsy(level, seed, rests, ticks = 7200) {
  const s = start(seed, { level, mercy: rests }), [f] = s.players;
  let r = seed * 48271 % 2147483647, down = 0, next = 60, off = 0;
  const any = () => (r = r * 48271 % 2147483647) / 2147483647;
  while (!s.over && s.tick < ticks) {
    let hand;
    if (!down && f.wet && s.tick >= next) { down = s.tick; off = (any() * 2 - 1) * .61; hand = { down: true, x: 200, y: 400 }; }
    else if (down) {
      const far = g => Math.hypot(g.x - f.x, g.y - f.y), g = schools(s).reduce((a, b) => far(b) < far(a) ? b : a);
      const age = s.tick - down, by = Math.atan2(g.y - f.y, g.x - f.x) + off, m = 88 * Math.min(1, age / 18);
      hand = { down: age < 40, x: 200 + m * Math.cos(by), y: 400 + m * Math.sin(by) };
      if (!hand.down) down = 0;
    }
    step(s, hand);
    if (s.events.some(e => e.kind === "land" && e.who === 0)) next = s.tick + 110;
    yield s;
  }
}

test("only two losses in a row change a race, and never the first one", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 6, 30].map(mercy), [0, 0, 1, 1, 2, 3, 3]);
  for (const level of [1, 2, 3, 4]) {
    const plain = start(7, { level });
    assert.equal(mark(start(7, { level, mercy: mercy(1) })), mark(plain));
    assert.equal(start(7, { level, mercy: mercy(2) }).mercy, level > 1 ? 1 : undefined);
    assert.ok(!("mercy" in GAMES.secondsplash.tune({ s: plain })));
  }
});

test("a recording keeps the rest of the rivals and plays the same race", () => {
  const { begin, tune } = GAMES.secondsplash;
  let live;
  for (live of clumsy(3, 5, 2));
  const kept = tune({ s: live }), again = begin({ start, step }, 5, kept).s;
  assert.equal(kept.mercy, 2);
  assert.equal(mark(again), mark(start(5, { level: 3, mercy: 2 })));
  assert.notEqual(mark(again), mark(start(5, { level: 3 })));
});

test("the rivals lie still after each landing, a second for every two losses", () => {
  for (const level of [2, 3, 4]) for (const rests of [0, 1, 3]) {
    let still = 0, soonest = Infinity;
    for (const s of clumsy(level, 21, rests, 3000)) for (let i = 1; i < s.players.length; i++) {
      const f = s.players[i];
      if (f.wet && f.launches) soonest = Math.min(soonest, resting(s, i) ? Infinity : s.tick - f.since);
      if (resting(s, i) && f.hand && s.tick - f.since > 12) { still++; assert.ok(Math.abs(f.hand.dx * Math.cos(f.a) - f.hand.dy * Math.sin(f.a)) < .4); }
    }
    assert.equal(soonest, 120 * rests, `race ${level}, rest ${rests}`);
    assert.equal(still > 100, rests > 0);
  }
});

test("a clumsy hand that keeps losing gets to a win", () => {
  const won = [2, 3, 4].map(level => [0, 1, 3].map(rests => {
    let n = 0, s;
    for (let i = 0; i < 25; i++) { for (s of clumsy(level, 4000 + 131 * i, rests)); n += s.winner === 0; }
    return n;
  })), told = JSON.stringify(won), all = i => won[0][i] + won[1][i] + won[2][i];
  if (process.env.TELL) console.log(told);
  // One second is a small step, seen in all three races together.
  assert.ok(all(1) >= all(0) + 9, told);
  for (const race of won) assert.ok(race[2] >= race[0] + 8, told);
});
