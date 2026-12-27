// Today's water: the same for everybody, beside the season, and never a debt.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { mark } from "../../kit/session.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { better, clock, diary, FIELD, room, said, seedOf, shade, today } from "./daily.mjs";
import { LAGOONS } from "./days.mjs";
import { wins } from "./fair.mjs";
import { start, step } from "./rules.mjs";
import { shoal } from "./shoal.mjs";

const race = (won, ticks, score = won ? 5 : 2) => ({ won, ticks, score });

test("a date is one lagoon, and every date another", () => {
  assert.equal(today(new Date(2027, 0, 5, 23, 59)), "2027-01-05"); assert.equal(today(new Date(2027, 0, 6, 0, 0)), "2027-01-06");
  const seeds = Array.from({ length: LAGOONS.length }, (_, i) => seedOf(today(new Date(2027, 0, 1 + i))));
  assert.ok(LAGOONS.length > 180); assert.equal(new Set(seeds).size, LAGOONS.length, "a lagoon came back before all the others had their day");
  // One day after the other must not give the same first gold again and again.
  const sides = seeds.slice(0, 60).map(seed => { const s = start(seed, { level: FIELD }); return Math.sign(shoal(s).x); });
  assert.ok(sides.filter(x => x > 0).length > 12 && sides.filter(x => x < 0).length > 12, sides.join());
});

// With other luck than the one they were chosen by.
test("aiming decides in today's water, on every day", () => {
  const some = LAGOONS.filter((_, i) => i % Math.ceil(LAGOONS.length / 12) === 0), of = (name, tries) => some.map(seed => wins(seed, name, tries, 5000));
  const mean = all => all.reduce((a, b) => a + b, 0) / all.length, steady = of("steady", 12), tap = of("tap", 12);
  assert.ok(mean(steady) > 62 && mean(steady) < 88 && Math.min(...steady) > 25, "steady " + steady); assert.ok(mean(tap) < 25, "only tapping " + tap);
});

test("the pale fish makes room for everybody", () => {
  const s = start(6, { level: FIELD }), [white, red, rose] = s.players;
  Object.assign(white, { x: 0, y: 40 }); Object.assign(red, { x: -40, y: 0 }); Object.assign(rose, { x: 40, y: 0 });
  assert.equal(room({ x: 0, y: 0 }, s), 1);
  assert.equal(room(white, s), 0); assert.ok(room(red, s) < .3 && room(rose, s) < .3 && room(shoal(s), s) < .3);
});

test("a win beats every loss, a quick one a slow one, and the words tell which", () => {
  assert.ok(better(race(true, 9000), race(false, 2000, 4))); assert.ok(better(race(true, 3000), race(true, 3001))); assert.ok(better(race(false, 9000, 3), race(false, 10, 2)));
  assert.ok(better(race(false, 10), null)); assert.ok(!better(race(true, 3000), race(true, 3000)));
  assert.equal(clock(2568), "21.4 s");
  assert.equal(said({ was: null, now: race(true, 2568), best: true }), "21.4 s today");
  assert.equal(said({ was: race(true, 2712), now: race(true, 2568), best: true }), "1.2 s faster");
  assert.equal(said({ was: race(true, 2568), now: race(true, 2664), best: false }), "0.8 s behind your best");
  assert.equal(said({ was: race(true, 2568), now: race(true, 2570), best: false }), "Level with your best");
  assert.equal(said({ was: null, now: race(false, 900), best: true }), null);
});

// A live race by a plain hand: down, pull at the gold, lift.
function live(day, late) {
  const s = start(seedOf(day), { level: FIELD }), log = [];
  let down = 0;
  while (!s.over && s.tick < 9000) {
    const f = s.players[0], g = shoal(s), a = Math.atan2(g.y - f.y, g.x - f.x); let hand;
    if (!down && f.wet && s.tick - f.since > late) { down = s.tick + 1; hand = ["d", 200, 400]; }
    else if (down) { const go = s.tick - down > 24; hand = [go ? "u" : "m", 200 + 80 * Math.cos(a), 400 + 80 * Math.sin(a)]; if (go) down = 0; }
    if (hand) log.push([s.tick, ...hand]);
    step(s, hand && { down: hand[0] !== "u", cancel: false, x: hand[1], y: hand[2] });
  }
  return { s, log };
}

test("the pale fish swims the kept race stroke for stroke, tick for tick", () => {
  const day = "2027-03-04", { s, log } = live(day, 30), again = shade({ day, league: s.league, ticks: s.tick, log });
  assert.ok(s.players[0].launches > 5);
  for (let i = 0; i < s.tick; i++) { assert.ok(!again.over); again.tick(); }
  assert.equal(mark(again.s), mark(s)); assert.ok(again.over);
  again.tick(); assert.equal(again.s.tick, s.tick, "it swam on after its end");
});

test("a page keeps the best race of one day only, and nothing damaged", async () => {
  await openPage(new URL("page.mjs", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } });
  const book = diary("t"), s = (ticks, winner, score = 5) => ({ tick: ticks, league: 14, winner, score: [score, 0] });
  assert.equal(book.load("a"), null);
  assert.deepEqual([book.after("a", s(900, 0), []).best, book.after("a", s(950, 0), []).best, book.after("a", s(800, 0), []).best], [true, false, true]);
  assert.equal(book.load("a").ticks, 800);
  assert.equal(book.load("b"), null, "yesterday's race came along");
  assert.equal(book.after("b", s(2000, 1, 1), []).was, null); assert.equal(book.load("b").won, false);
});

test("today's water leaves the season alone, brings the best race back, and one press leads out again", async () => {
  const shelf = shelfOf(new Map()), at = name => shelf(shelf.stamp()).get(name);
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 3 }); shelf(shelf.stamp()).set("level:secondsplash", { at: 4 });
  let visit = 0; const come = () => openPage(new URL("page.mjs?daily" + ++visit, import.meta.url).href, { parent: { shelf } });
  let page = await come(); const door = document.querySelector("#daily"), coat = document.querySelector("#coat");
  assert.equal(door.hidden, false); assert.equal(page.playing.s.level, 4);
  page.playing.s.players[0].habit = { points: 1, back: 0, eye: 0 };
  door.onclick(); const seed = seedOf(today());
  assert.equal(page.playing.s.habit, undefined, "the rivals know him already, so it is not the same water for everybody");
  assert.deepEqual([page.playing.s.seed, page.playing.s.level, page.playing.s.players.length, page.playing.s.tide], [seed, FIELD, 3, undefined]);
  const home = document.querySelector("#home"); assert.ok(!home.hidden && home.innerHTML.includes("Today's water"));
  coat.onclick(); assert.ok(home.classList.contains("whole") && !home.innerHTML.includes("Today's water"), "the coats did not open");
  door.onclick(); door.onclick(); assert.ok(!home.classList.contains("whole") && home.innerHTML.includes("Today's water"), "the season stayed over today's start");
  const finish = who => {
    page.down(125); page.up(125); const { s } = page.playing; s.score[who] = 4; s.players[who].a = shoal(s).a;
    for (let i = 0; i < 400 && !s.over; i++) page.frame();
    assert.equal(s.winner, who); return s;
  };
  const before = JSON.stringify(at("progress:secondsplash")), level = JSON.stringify(at("level:secondsplash"));
  const first = finish(0), kept = at("progress:secondsplash:today");
  assert.equal(kept.day, today()); assert.equal(kept.ticks, first.tick); assert.equal(kept.won, true);
  assert.match(document.querySelector("#end").querySelector("strong").textContent, /s today$/);
  page.again(); assert.equal(page.playing.s.seed, seed); finish(1);
  assert.equal(at("progress:secondsplash:today").ticks, first.tick, "a loss took the place of a win");
  assert.equal(JSON.stringify(at("progress:secondsplash")), before); assert.equal(JSON.stringify(at("level:secondsplash")), level);
  door.onclick(); assert.notEqual(page.playing.s.seed, seed); assert.equal(page.playing.s.level, 4, "the season went on without him");
  assert.ok(!home.hidden && !door.hidden && !home.innerHTML.includes("Today's water"), "no way to change his mind");
  // A newcomer has a first race to learn and sees no second door.
  const fresh = await openPage(new URL("page.mjs?daily-new", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } });
  assert.ok(document.querySelector("#daily").hidden); assert.equal(fresh.playing.s.level, 1);
  // By a link he comes straight to today's water, and it gives him nothing of the season.
  const empty = shelfOf(new Map());
  await openPage(new URL("page.mjs?today=1&daily-link", import.meta.url).href, { parent: { shelf: empty }, search: "?today" });
  assert.ok(document.querySelector("#home").innerHTML.includes("Today's water")); assert.ok(document.querySelector("#daily").innerHTML.includes("Season"));
  const dress = document.querySelector("#coat"); dress.onclick(); dress.onclick();
  assert.ok(!empty(empty.stamp()).get("progress:secondsplash")?.beaten, "today's water gave away a win of the season");
  document.querySelector("#daily").onclick(); assert.ok(document.querySelector("#home").hidden);
});
