import assert from "node:assert/strict";
import test from "node:test";
import { EARLY, MISSED, start, step } from "./rules.mjs";
import { FOLD, rest, shoal } from "./shoal.mjs";
import { ready } from "./pace.mjs";

// White leaps when the finger says so, in every race. Without a finger he
// lies on the shore, catches nothing, and the drawn hand comes to him.
const press = (x = 200, y = 500) => ({ down: true, x, y });
const lift = { down: false, x: 0, y: 0 };
const leaps = s => s.events.filter(e => e.kind === "leap" && !e.who).length;

// One tap, and he has landed on the far shore.
function landed(seed, level = 1) {
  const s = start(seed, { level });
  step(s, press());
  step(s, lift);
  while (!s.players[0].wet) step(s);
  return s;
}
// He rides the landing out and stays there.
function settled(s) {
  while (rest(s) < FOLD) { step(s); assert.equal(leaps(s), 0, "nobody told him to leap"); }
  return s;
}
function alone(level = 1) {
  const s = landed(51, level);
  delete s.mind; delete s.minds;
  s.players.length = 1;
  return s;
}
const toGold = s => {
  const f = s.players[0], g = shoal(s), far = Math.hypot(g.x - f.x, g.y - f.y) / 80 || 1;
  return press(200 + (g.x - f.x) / far, 500 + (g.y - f.y) / far);
};

test("a fish that nobody touches stays where he landed and wins nothing", () => {
  for (const level of [1, 2, 3, 4]) for (let seed = 1; seed <= 12; seed++) {
    const s = landed(seed, level);
    // Sliding in from his own leap he can still catch something.
    settled(s);
    const mine = s.score[0] + (s.meals ?? [s.meal]).filter(m => m && !m.who).length;
    while (!s.over && s.tick < 3600) { step(s); assert.equal(leaps(s), 0); }
    assert.equal(s.players[0].launches, 1);
    assert.ok(s.score[0] <= mine, `level ${level}, seed ${seed}`);
  }
});

test("whatever a hand does, a leap and a catch are always its doing", () => {
  let seen = 0, caught = 0;
  for (const level of [1, 2, 3, 4]) for (let seed = 1; seed <= 12; seed++) {
    const s = start(seed, { level });
    let r = seed * 71 + level, down = false, next = 0, last = -Infinity;
    const dice = () => (r = r * 48271 % 2147483647) / 2147483647;
    while (!s.over && s.tick < 6000) {
      let touch;
      if (s.tick >= next) {
        down = !down;
        next = s.tick + (down ? 8 + 120 * dice() : 10 + 260 * dice());
        touch = down ? press() : lift;
      } else if (down && dice() < .1) touch = toGold(s);
      if (down || touch) last = s.tick;
      const { wet, since } = s.players[0], score = s.score[0];
      step(s, touch);
      if (leaps(s)) { seen++; assert.ok(s.tick - last <= EARLY + 1); }
      // A catch counts up to half a second after the bite.
      if (s.score[0] > score) { caught++; assert.ok(!wet || last >= since || s.tick - since < FOLD + 70); }
    }
  }
  assert.ok(seen > 300 && caught > 40, `${seen} leaps, ${caught} catches`);
});

test("a lift just ahead of the landing leaps on at once, along the finger", () => {
  for (const level of [1, 2, 3]) for (const [before, goes] of [[4, true], [20, true], [EARLY + 40, false]]) {
    const s = alone(level), f = s.players[0], over = Math.atan2(-f.x, -f.y);
    step(s, press());
    for (let i = 0; i < 8; i++) step(s, press(200 + 80 * Math.sin(over), 500 + 80 * Math.cos(over)));
    step(s, lift);
    // How long is this flight?
    const trial = structuredClone(s);
    while (!trial.players[0].wet && trial.players[0].launches === 2) step(trial);
    const until = trial.tick - before;
    while (s.tick < until - 12) step(s);
    step(s, press());
    const g = Math.atan2(-f.x, -f.y);
    while (s.tick < until) step(s, goes ? press(200 + 80 * Math.sin(g), 500 + 80 * Math.cos(g)) : press());
    step(s, lift);
    const from = s.tick;
    while (f.launches === 2 && s.tick < from + 400) step(s);
    assert.equal(f.launches === 3, goes, `level ${level}, ${before} ticks before`);
    if (goes) assert.ok(s.tick - from <= before + 6);
  }
});

test("one stroke is one leap, however late the finger comes off", () => {
  let late = 0;
  for (const level of [1, 2, 3]) for (let seed = 40; seed < 52; seed++) for (const after of [2, 10, 20, 30, 45, 60]) {
    const s = settled(landed(seed, level)), f = s.players[0];
    step(s, press());
    // The full cup sends him off under the finger.
    while (f.launches === 1 && !s.over) step(s, toGold(s));
    if (s.over) continue;
    for (let i = 0; i < after; i++) step(s);
    if (f.wet) continue;
    step(s, lift);
    if (f.launches > 2) continue; // Right on the landing. That is a new leap.
    const from = s.tick;
    // He can land and go on in the same tick.
    do step(s); while (!s.events.some(e => e.kind === "land" && !e.who));
    if (s.tick - from <= MISSED) continue;
    late++;
    for (let i = 0; i < 240; i++) step(s);
    assert.equal(f.launches, 2, `level ${level}, seed ${seed}, lifted ${after} ticks after the leap`);
  }
  assert.ok(late > 100, late + " late lifts");
});

test("gold that drifts over a waiting fish is his only once he is touched", () => {
  const s = settled(alone()), f = s.players[0];
  Object.assign(s.grounds[0], { a: f.a, drift: 0, n: 3 });
  s.gather = null;
  const score = s.score[0];
  for (let i = 0; i < 60; i++) step(s);
  assert.equal(s.score[0], score);
  step(s, press());
  assert.equal(s.score[0], score + 1);
});

test("in the first race Red plays while nobody touches White, and is never more than one ahead", () => {
  let hops = 0, most = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = landed(seed);
    while (s.tick < 4800) {
      step(s);
      hops += s.events.filter(e => e.kind === "leap" && e.who).length;
      assert.ok(!s.over);
      most = Math.max(most, s.score[1] - s.score[0]);
    }
  }
  assert.equal(most, 1);
  assert.ok(hops > 30 * 8, "he does not just sit there: " + hops);
});

test("in the second race Red and Rose don't wait for anybody", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = landed(seed, 2);
    while (!s.over && s.tick < 7200) step(s);
    assert.ok(s.over && s.winner !== 0);
  }
});

test("the drawn hand comes to a waiting fish within a second, and goes at a touch", () => {
  for (const level of [1, 2]) {
    const s = alone(level), from = s.tick;
    assert.equal(ready(s, true), 0);
    while (!ready(s, true) && s.tick - from < 60) step(s);
    assert.ok(s.tick - from < 60);
    let known = 0;
    while (s.tick - from < 1200) { step(s); if (!known && ready(s, false)) known = s.tick - from; }
    assert.ok(known > 480, "somebody who knows it is left alone longer: " + known);
    step(s, press());
    assert.equal(ready(s, true), 0);
  }
});
