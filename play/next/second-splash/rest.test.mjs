import assert from "node:assert/strict";
import test from "node:test";
import { FIELD } from "./daily.mjs";
import { mercy, NEWEST, start, step } from "./rules.mjs";
import { resting } from "./rival.mjs";
import { TIDES } from "./ring.mjs";
import { schools, shoal } from "./shoal.mjs";
import { mark } from "../../kit/session.mjs";
import { openPage } from "../../glass.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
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

test("plain values name a race, and one these rules do not know is refused", () => {
  const { begin, tune } = GAMES.secondsplash, play = kept => begin({ start, step }, 9, kept).s;
  for (const level of [1, 2, 3, 4]) {
    // The usual race writes neither season nor rest, and without them it is the usual race.
    const { league } = start(9, { level }), kept = tune({ s: start(9, { level }) });
    assert.deepEqual(kept, { solo: 0, level, league });
    assert.equal(mark(play(kept)), mark(play({ ...kept, tide: 1, mercy: 0 })));
    // No rest has a number of its own.
    for (const rests of [1, 2, 3]) assert.equal(start(9, { level, mercy: rests }).league, league);
    for (const odd of [{ tide: TIDES + 1 }, { tide: 0 }, { tide: 1.5 }, { mercy: 4 }, { mercy: -1 }, { mercy: .5 }, { mercy: "2" }, { league: NEWEST + 1 }, { league: 2.5 }, { level: 5 }, { level: 0 }, { level: NaN }]) {
      assert.throws(() => play({ ...kept, ...odd }), RangeError, JSON.stringify(odd));
    }
  }
});

test("who loses the same race twice meets rested rivals, also after coming back, but not in today's water", async () => {
  const shelf = shelfOf(new Map()); let visit = 0;
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 3 }); shelf(shelf.stamp()).set("level:secondsplash", { at: 2 });
  const come = () => openPage(new URL("page.mjs?rest" + ++visit, import.meta.url).href, { parent: { shelf } });
  const finish = (page, who) => {
    page.down(125); page.up(125);
    const { s } = page.playing; s.score[0] = 3; s.score[who] = 4; s.players[who].a = shoal(s).a;
    for (let i = 0; i < 400 && !s.over; i++) page.frame();
    assert.equal(s.winner, who); page.again(); return page.playing.s;
  };
  let page = await come(); assert.equal(page.playing.s.level, FIELD, "today's water has another field, so this says nothing about it");
  assert.equal(finish(page, 1).mercy, undefined);
  page = await come(); assert.equal(page.playing.s.mercy, undefined);
  assert.equal(finish(page, 1).mercy, 1); assert.equal(globalThis.secondSplash.record().mercy, 1);
  page = await come(); assert.equal(page.playing.s.mercy, 1, "the losses of the visit before are forgotten");
  const tape = globalThis.secondSplash.record(), door = document.querySelector("#daily");
  door.onclick(); assert.ok(page.playing.day); assert.equal(page.playing.s.mercy, undefined, "today's water is not the same for everybody");
  door.onclick(); assert.equal(page.playing.s.mercy, 1);
  assert.deepEqual([finish(page, 0)].map(s => [s.level, s.mercy]), [[3, undefined]], "another race has its own losses");
  globalThis.secondSplash.replay(tape); assert.equal(page.playing.s.mercy, 1);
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
