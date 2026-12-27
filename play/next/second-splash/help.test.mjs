import assert from "node:assert/strict";
import test from "node:test";
import { learned, shadow, start, step } from "./rules.mjs";
import { schools, shoal } from "./shoal.mjs";
import { mark } from "../../kit/session.mjs";
import { GAMES } from "../games.mjs";

// Somebody who aims at the gold he saw 0.4 s ago, and is off by the same
// angle every time. slingshot: he pulls back instead. off(n) is for leap n.
function* race(seed, off, { league, slingshot, ticks = 7200 } = {}) {
  const s = start(seed, { level: 1, league }), f = s.players[0], seen = [];
  let down = 0, next = 60;
  while (!s.over && s.tick < ticks) {
    seen.push(shoal(s));
    if (seen.length > 48) seen.shift();
    let hand;
    if (!down && f.wet && s.tick >= next) { down = s.tick; hand = { down: true, x: 200, y: 400 }; }
    else if (down) {
      const age = s.tick - down, by = Math.atan2(seen[0].y - f.y, seen[0].x - f.x) + off(f.launches) + (slingshot ? Math.PI : 0), far = 80 * Math.min(1, age / 24);
      hand = { down: age < 40, x: 200 + far * Math.cos(by), y: 400 + far * Math.sin(by) };
      if (!hand.down) down = 0;
    }
    step(s, hand);
    if (s.events.some(e => e.kind === "land" && !e.who)) next = s.tick + 60;
    yield s;
  }
}
const mine = (s, kind) => s.events.some(e => e.kind === kind && e.who === 0);
const away = () => .6;

test("after three misses in a row the gold comes to the front of the fish, and nearer after the next", () => {
  let before = null, came = [], leaps = 0;
  for (const s of race(11, () => 1.4)) {
    if (mine(s, "scatter")) break;
    leaps += +mine(s, "leap");
    if (s.eased != null && before == null) { before = s.tick; assert.equal(leaps, 3); assert.equal(s.eased, s.tick); }
    const f = s.players[0], g = shoal(s);
    if (before == null) { assert.equal(g.front, undefined); continue; }
    if (!f.wet) continue;
    // Straight ahead, and still there when the fish slides on.
    assert.ok(Math.abs(g.x * f.y - g.y * f.x) < 1e-6);
    assert.ok(Math.abs(Math.hypot(f.x - g.x, f.y - g.y) - g.front) < 6);
    if (came.at(-1) !== g.front) came.push(g.front);
  }
  assert.ok(before != null);
  assert.deepEqual(came, came.length > 1 ? [12, 7] : [12]);
});

test("a stroke that always goes wrong the same way soon gets to that gold", () => {
  for (const slingshot of [false, true]) {
    let helped = 0, soon = 0;
    for (let i = 0; i < 24; i++) {
      let since = null;
      for (const s of race(700 + 17 * i, () => i % 2 ? away() : -away(), { slingshot })) {
        if (s.eased === s.tick) { since = 0; helped++; }
        if (since != null && mine(s, "leap")) since++;
        if (since != null && mine(s, "scatter")) { soon += +(since <= 2); since = null; }
      }
    }
    assert.ok(helped >= 20, `helped ${helped} times`);
    assert.ok(soon >= .85 * helped, `${soon} of ${helped} caught in two leaps, slingshot: ${slingshot}`);
  }
});

test("Red plays on, but leaves the gold that has come to help", () => {
  let leaps = 0, helped = 0;
  for (let i = 0; i < 6; i++) {
    let s;
    for (s of race(40 + i, () => 1.4)) if (s.eased) break;
    if (!s.eased) continue;
    helped++;
    // White only looks at it, for ten seconds.
    for (let t = 0; t < 1200; t++) {
      step(s);
      assert.ok(!s.events.some(e => e.kind === "scatter"));
      leaps += +s.events.some(e => e.kind === "leap" && e.who === 1);
    }
  }
  assert.ok(helped >= 4 && leaps >= 3 * helped, `Red leapt ${leaps} times in ${helped} races`);
});

test("who does nothing right for twenty seconds is helped too", () => {
  const s = start(8, { level: 1 });
  step(s, { down: true, x: 200, y: 400 }); step(s, { down: false, x: 200, y: 400 });
  while (s.eased == null && s.tick < 6000) step(s);
  assert.equal(s.eased, (s.fed ?? 0) + 2400);
  assert.ok(s.tries < 3);
});

test("help belongs to the newest first race, and a recording of it ends the same", () => {
  for (const [level, league] of [[1, 13], [2, 16], [3, 16], [4, 16]]) {
    const s = start(5, { level, league });
    while (!s.over && s.tick < 3000) step(s);
    assert.equal(s.eased, undefined); assert.equal(s.tries, undefined);
  }
  const { begin, tune } = GAMES.secondsplash, hands = [];
  let live;
  for (const s of race(11, () => 1.4, { ticks: 3000 })) live = s;
  assert.ok(live.eased);
  // The same strokes once more, as the recorder keeps them.
  const s = start(11, { level: 1 }), again = begin({ start, step }, 11, tune({ s }));
  for (const it of race(11, () => 1.4, { ticks: 3000 })) hands.push(it.tick);
  assert.equal(again.s.league, 16); assert.equal(hands.length, live.tick);
});

test("the shown way of a leap meets the gold where it is, straight ahead", () => {
  for (const s of race(11, () => 1.4)) {
    const f = s.players[0];
    if (!s.grounds[0].front || !f.wet || s.gather) continue;
    // A bare tap sends the fish there.
    step(s, { down: true, x: 200, y: 400 }); step(s, { down: true, x: 200, y: 400 });
    assert.equal(shadow(s).hit?.n, schools(s)[0].n);
    return;
  }
  assert.fail("no help");
});
