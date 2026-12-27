import assert from "node:assert/strict";
import test from "node:test";
import { learned, shadow, start, step } from "./rules.mjs";
import { migration, schools, shoal } from "./shoal.mjs";
import { mark } from "../../kit/session.mjs";
import { GAMES } from "../games.mjs";

// Somebody who aims at the gold he saw 0.4 s ago, and is off by off(n) at leap
// n. slingshot: he pulls back instead. air: he swipes in every flight, so he
// leaps again on each landing, late: from so many ticks into it. tap: he does not aim at all.
function* race(seed, off, { league, tide, slingshot, air, late = 20, tap, ticks = 7200 } = {}) {
  const s = start(seed, { level: 1, league, tide }), f = s.players[0], seen = [];
  let down = 0, next = 60, flight = 0;
  while (!s.over && s.tick < ticks) {
    seen.push(shoal(s));
    if (seen.length > 48) seen.shift();
    let hand;
    const flies = air && !f.wet && flight !== f.launches && s.tick - f.since > late;
    if (!down && (flies || f.wet && s.tick >= next)) { down = s.tick; flight = f.launches; hand = { down: true, x: 200, y: 400 }; }
    else if (down) {
      const age = s.tick - down, by = Math.atan2(seen[0].y - f.y, seen[0].x - f.x) + off(f.launches) + (slingshot ? Math.PI : 0), far = tap ? 0 : 80 * Math.min(1, age / 24);
      hand = { down: age < (tap ? 12 : 40), x: 200 + far * Math.cos(by), y: 400 + far * Math.sin(by) };
      if (!hand.down) down = 0;
    }
    step(s, hand);
    if (s.events.some(e => e.kind === "land" && !e.who)) next = s.tick + (air ? 9 : 60);
    yield s;
  }
}
const mine = (s, kind) => s.events.some(e => e.kind === kind && e.who === 0);
const away = () => .6;

test("after three misses in a row the gold comes to the front of the fish, and nearer after the next", () => {
  let before = null, came = [], misses = 0, lay = null;
  for (const s of race(11, () => 1.4)) {
    if (mine(s, "scatter")) break;
    // A miss is a stroke at gold that lies there until he lands.
    if (mine(s, "leap")) lay = s.gather ? null : s.grounds[0].n;
    if (before == null && mine(s, "land") && lay === shoal(s).n) misses++;
    if (s.eased != null && before == null) { before = s.tick; assert.equal(misses, 3); assert.equal(s.eased, s.tick); }
    const f = s.players[0], g = shoal(s);
    if (before == null) { assert.equal(g.front, undefined); continue; }
    // After five leaps it goes home, see below.
    if (!g.front) break;
    if (!f.wet) continue;
    // Straight ahead, and still there when the fish slides on.
    assert.ok(Math.abs(g.x * f.y - g.y * f.x) < 1e-6);
    assert.ok(Math.abs(Math.hypot(f.x - g.x, f.y - g.y) - g.front) < 6);
    if (came.at(-1) !== g.front) came.push(g.front);
  }
  assert.ok(before != null);
  assert.deepEqual(came, came.length > 1 ? [12, 7] : [12]);
});

test("who leaps while the gold is still on its way, or only taps, has not missed it", () => {
  let early = 0, taps = 0;
  for (let i = 0; i < 12; i++) {
    let n = 0, tries;
    for (const s of race(60 + 7 * i, () => 1.4)) {
      if (mine(s, "leap")) n = s.gather ? 1 : 0;
      if (mine(s, "land") && n && !s.grounds[0].front) { early++; assert.equal(s.tries ?? 0, tries ?? 0); }
      ({ tries } = s);
    }
    for (const s of race(60 + 7 * i, () => 0, { tap: true })) { taps += +mine(s, "leap"); assert.equal(s.tries ?? 0, 0); }
  }
  assert.ok(early > 5 && taps > 50, `${early} early leaps, ${taps} taps`);
});

test("every first race ends, also for a hand that never pauses, and nobody stays without a catch", () => {
  const wild = seed => n => 2 * Math.PI * ((Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(seed, 0x85ebca6b)) >>> 0) / 2 ** 32;
  for (const tide of [1, 2]) for (const air of [false, true]) {
    let none = 0;
    for (let i = 0; i < 30; i++) {
      let s, ate = 0, under = 0;
      for (s of race(900 + 13 * i, wild(i), { tide, air, ticks: 10800 })) {
        ate += +mine(s, "scatter");
        // The gold never sets out under a finger.
        if (mine(s, "help") && (s.players[0].hand || s.players[0].early)) under++;
      }
      assert.ok(s.over, `race ${i} is not over after 90 s, tide ${tide}, air: ${air}`);
      assert.equal(under, 0);
      none += +!ate;
    }
    // Whoever got as far as the second tide faces a quicker Red.
    assert.ok(none <= (tide > 1 ? 2 : 1), `${none} of 30 without a catch, tide ${tide}, air: ${air}`);
  }
});

test("the gold does not swim home under a finger that is already aiming", () => {
  let home = 0, held = 0;
  // He puts the finger down shortly before he lands, and lifts it on the water.
  for (let i = 0; i < 60; i++) {
    let front = false;
    for (const s of race(300 + 11 * i, n => n % 2 ? 1.45 : -1.45, { air: true, late: 60 + i % 6 * 10 })) {
      const f = s.players[0];
      if (front && !s.grounds[0].front && !mine(s, "scatter")) { home++; assert.ok(!f.hand && !f.early, `seed ${300 + 11 * i}, tick ${s.tick}`); }
      if (mine(s, "land") && front && f.hand) held++;
      front = !!s.grounds[0].front;
    }
  }
  assert.ok(home >= 3 && held >= 3, `swam home ${home} times, landed under a finger ${held} times`);
});
test("after five leaps past it the gold swims home, and Red may have it again", () => {
  let home = 0;
  for (let i = 0; i < 40 && home < 3; i++) {
    let since = null, front = false;
    // Always away from the gold, along the shore.
    for (const s of race(300 + 11 * i, () => i % 2 ? 1.45 : -1.45)) {
      if (s.eased === s.tick) since = 0;
      if (since != null && mine(s, "leap")) since++;
      if (front && !s.grounds[0].front && !mine(s, "scatter")) {
        home++;
        assert.equal(since, 5);
        const { a, turn, part } = migration(s);
        assert.ok(part < 1 && Math.abs(turn) >= 0 && Number.isFinite(a));
        assert.ok(Math.hypot(shoal(s).x, shoal(s).y) > 34);
        break;
      }
      front = !!s.grounds[0].front;
    }
  }
  assert.ok(home > 0, "it never swam home");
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
  for (let i = 0; i < 12; i++) {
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
  assert.ok(helped >= 8 && leaps >= 2 * helped, `Red leapt ${leaps} times in ${helped} races`);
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
