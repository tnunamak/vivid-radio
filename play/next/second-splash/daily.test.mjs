// Today's water: the same for everybody, beside the season, and never a debt.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { mark } from "../../kit/session.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { better, clock, diary, FIELD, plain, room, said, seedOf, shade, today } from "./daily.mjs";
import { LAGOONS } from "./days.mjs";
import { wins } from "./fair.mjs";
import { GAMES } from "../games.mjs";
import { NEWEST, start, step } from "./rules.mjs";
import { shoal } from "./shoal.mjs";
import { win } from "./winning.mjs";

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
  assert.equal(said({ was: null, now: race(true, 2568), best: true }, false), "21.4 s", "after midnight it was not today");
  assert.equal(said({ was: race(true, 2712), now: race(true, 2568), best: true }), "1.2 s faster");
  assert.equal(said({ was: race(true, 2568), now: race(true, 2664), best: false }), "0.8 s behind your best");
  assert.equal(said({ was: race(true, 2568), now: race(true, 2570), best: false }), "Level with your best");
  // After a lost race only what went better.
  const lost = (was, now) => said({ was, now, best: better(now, was) });
  assert.equal(lost(null, race(false, 900)), null);
  assert.equal(lost(race(false, 900, 2), race(false, 1900, 3)), "One more than before!"); assert.equal(lost(race(false, 900, 0), race(false, 900, 4)), "Four more than before!");
  for (const now of [race(false, 1900, 2), race(false, 500, 2), race(false, 500, 1)]) assert.equal(lost(race(false, 900, 2), now), null);
  assert.equal(lost(race(true, 2568), race(false, 900, 4)), null);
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
  const day = "2027-03-04", { s, log } = live(day, 30), again = shade({ seed: s.seed, league: s.league, ticks: s.tick, log });
  assert.ok(s.players[0].launches > 5);
  for (let i = 0; i < s.tick; i++) { assert.ok(!again.over); again.tick(); }
  assert.equal(mark(again.s), mark(s)); assert.ok(again.over);
  again.tick(); assert.equal(again.s.tick, s.tick, "it swam on after its end");
});

test("a page keeps the best race of each day apart, and nothing damaged", async () => {
  await openPage(new URL("page.mjs", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } });
  const [a, b, c, d] = ["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04"], book = diary("t"), s = (ticks, winner, score = 5) => ({ tick: ticks, league: 14, home: {}, winner, score: [score, 0] });
  const after = (day, race) => book.after(day, { ...race, seed: seedOf(day) }, []);
  assert.equal(book.load(a), null);
  assert.deepEqual([after(a, s(900, 0)).best, after(a, s(950, 0)).best, after(a, s(800, 0)).best], [true, false, true]);
  assert.equal(book.load(a).ticks, 800);
  assert.equal(book.load(b), null, "yesterday's race came along");
  assert.equal(after(b, s(2000, 1, 1)).was, null); assert.equal(book.load(b).won, false);
  // The clock goes back to a, and on to b again.
  assert.equal(after(a, s(900, 0)).was.ticks, 800); assert.equal(book.load(a).ticks, 800); assert.equal(book.load(b).ticks, 2000);
  assert.equal(after(b, s(3000, 1, 3)).was.score, 1); assert.equal(book.load(b).score, 3);
  for (const day of [c, d]) after(day, s(700, 0));
  assert.deepEqual([a, b, c, d].map(day => book.load(day)?.ticks), [undefined, 3000, 700, 700], "it keeps a pile, or lost a day too early");
});

test("a kept race counts only in the lagoon it was swum in", async () => {
  const shelf = shelfOf(new Map()), day = today(), row = seed => ({ day, seed, league: 14, home: true, ticks: 2568, score: 5, won: true, log: [] });
  shelf(shelf.stamp()).set("level:secondsplash", { at: 1 }); // He has played before.
  const put = race => shelf(shelf.stamp()).set("progress:secondsplash:today", { v: 2, races: [race] });
  let visit = 0; const words = async () => { await openPage(new URL("page.mjs?daily-lagoon" + ++visit, import.meta.url).href, { parent: { shelf }, search: "?today&quiet" }); return document.querySelector("#home").innerHTML; };
  put(row(seedOf(day))); assert.match(await words(), /Beat <b>21.4 s/);
  for (const seed of [LAGOONS.find(q => q !== seedOf(day)), undefined]) { put(row(seed)); assert.match(await words(), /The same for everybody/, "an old best stands in a new lagoon"); }
  put({ ...row(undefined), day: "no day" }); assert.match(await words(), /The same for everybody/);
});

test("three older days swum in private do not push today's open best away", async () => {
  const keep = new Map(), consent = consentOf(keep), shelf = shelfOf(keep), row = day => ({ day, seed: seedOf(day), league: 14, home: true, ticks: 2568, score: 5, won: true, log: [] });
  consent.turn(true); shelf(shelf.stamp()).set("progress:t", { v: 2, races: [row("2027-03-04")] });
  consent.turn(false); shelf(shelf.stamp()).set("progress:t", { v: 2, races: ["2027-03-03", "2027-03-02", "2027-03-01"].map(row) });
  await openPage(new URL("page.mjs?daily-private", import.meta.url).href, { parent: { shelf }, newcomer: true });
  const book = diary("t"), day = "2027-03-04"; assert.equal(book.load(day)?.ticks, 2568);
  book.after(day, { tick: 2000, seed: seedOf(day), league: 14, home: {}, winner: 0, score: [5, 0] }, []); assert.equal(book.load(day).ticks, 2000);
});

// Somebody at the fourth race of the season.
async function veteran(name, { shelf = shelfOf(new Map()), search, at = 4 } = {}) {
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 3 }); shelf(shelf.stamp()).set("level:secondsplash", { at });
  const page = await openPage(new URL("page.mjs?" + name, import.meta.url).href, { parent: { shelf }, ...(search && { search }) }), q = id => document.querySelector(id);
  const finish = (who, mine = 0) => {
    page.down(125); page.up(125); const s = win(page, who, { 0: mine }); assert.equal(s.winner, who);
  };
  return { page, shelf, finish, door: q("#daily"), coat: q("#coat"), home: q("#home"), press: q("#press") };
}

test("the words at the start make way for the shown hand, and stand whole without it", async t => {
  t.mock.method(performance, "now", () => 0);
  for (const at of [1, 4]) {
    const { page, door, home, press } = await veteran("daily-brief" + at, { at });
    for (const side of ["season", "today", "season again"]) {
      let hand = false; for (let i = 0; i < 300; i++) { page.frame(); hand ||= !press.hidden; }
      assert.equal(hand, at === 1, side); assert.equal(home.classList.contains("brief"), hand, side); door.onclick();
    }
    // Who pulls back like a slingshot never sees the hand, so nothing has to make way.
    const pull = () => { const { s } = page.playing, [f] = s.players, g = shoal(s), a = Math.atan2(g.x - f.x, g.y - f.y); page.down(200); for (let i = 1; i < 14; i++) { page.move(200 - 7 * i * Math.sin(a), 400 - 7 * i * Math.cos(a)); page.frame(); } page.up(200 - 91 * Math.sin(a), 400 - 91 * Math.cos(a)); for (let i = 0; i < 40; i++) page.frame(); };
    pull(); door.onclick(); let hand = false; for (let i = 0; i < 300; i++) { page.frame(); hand ||= !press.hidden; }
    assert.ok(!home.hidden && !hand && !home.classList.contains("brief"), "the row stays hidden for a hand that never comes");
  }
});

test("whoever loses in today's water has not forgotten the season", async t => {
  // The shown hand comes round by the clock of the pictures.
  t.mock.method(performance, "now", () => 0);
  for (const search of [undefined, "?today&quiet"]) {
    const { page, finish, door, press } = await veteran("daily-lesson" + !!search, { search });
    const shows = () => { let seen = false; for (let i = 0; i < 300; i++) { page.frame(); seen ||= !press.hidden; } return seen; };
    if (!search) { assert.ok(!shows()); door.onclick(); }
    finish(1); door.onclick(); assert.equal(page.playing.s.level, 4);
    assert.ok(!shows(), "the fourth race begins with the first lesson");
  }
  // How his finger aims is known afterwards as before, and it is the season's own.
  const { page, door, coat, home } = await veteran("daily-aim"), habit = { points: 1, back: 0, eye: 0 };
  page.playing.s.players[0].habit = { ...habit }; door.onclick(); door.onclick();
  assert.deepEqual(page.playing.s.habit, habit, "one look at today's water and the rivals do not know him");
  coat.onclick(); const there = home.innerHTML; assert.match(there, /Beat <b/); coat.onclick();
  door.onclick(); coat.onclick(); assert.equal(home.innerHTML, there, "the season looks different from today's water");
});

test("one pale fish, however often he goes in and out, and it leaves with its race", async () => {
  const { Scene } = await import("three"), { add } = Scene.prototype, made = [];
  const shelf = shelfOf(new Map()), day = today();
  // A race that ends for no reason the rules know: the two others were still far from winning.
  shelf(shelf.stamp()).set("progress:secondsplash:today", { v: 1, races: [{ day, seed: seedOf(day), home: true, league: start(1, { level: 1 }).league, ticks: 240, score: 5, won: true, log: [[0, "d", 200, 400], [6, "u", 200, 400]] }] });
  const { page, door } = await veteran("daily-ghost", { shelf });
  Scene.prototype.add = function (...all) { made.push(this); return add.apply(this, all); };
  try { door.onclick(); door.onclick(); door.onclick(); } finally { Scene.prototype.add = add; }
  assert.equal(made.length, 1, made.length + " pale fish in the lagoon");
  let drawn = 0; made[0].onBeforeRender = () => drawn++;
  // It is made ready on the graphics card first, which takes a moment.
  for (let i = 0; i < 20; i++) { page.frame(); await new Promise(r => setTimeout(r, 5)); }
  // White stays out of its way, or it would not show itself.
  const until = tick => { const { s } = page.playing; while (s.tick < tick && !s.over) { Object.assign(s.players[0], { x: 45, y: 45 }); page.frame(); } assert.ok(!s.over); };
  page.down(125); page.up(125); until(200); assert.ok(drawn > 0, "no pale fish was drawn");
  until(500); drawn = 0; until(540);
  assert.equal(drawn, 0, "it stands in the lagoon after its race");
});

test("a best race of newer rules does not swim along, and the page still opens", async () => {
  const shelf = shelfOf(new Map()), day = today(), it = { day, seed: seedOf(day), home: true, ticks: 240, score: 5, won: true, log: [] };
  const there = league => { shelf(shelf.stamp()).set("progress:secondsplash:today", { v: 1, races: [{ ...it, league }] }); return !!diary("secondsplash:today").load(day); };
  const { page, door } = await veteran("daily-newer", { shelf });
  assert.ok(there(NEWEST)); assert.ok(!there(NEWEST + 1));
  door.onclick(); assert.ok(page.playing.day);
});

test("today's water leaves the season alone, brings the best race back, and one press leads out again", async () => {
  const shelf = shelfOf(new Map()), at = name => shelf(shelf.stamp()).get(name);
  // What a hand has learnt it may learn in either water, so here it knows it all.
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 3, skills: ["own", "home", "home2", "ram", "ram2"], robs: 9 }); shelf(shelf.stamp()).set("level:secondsplash", { at: 4 });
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
    page.down(125); page.up(125); const s = win(page, who); assert.equal(s.winner, who); return s;
  };
  const before = JSON.stringify(at("progress:secondsplash")), level = JSON.stringify(at("level:secondsplash"));
  const first = finish(0), kept = at("progress:secondsplash:today").races[0];
  assert.equal(kept.day, today()); assert.equal(kept.ticks, first.tick); assert.equal(kept.won, true);
  assert.match(document.querySelector("#end").querySelector("strong").textContent, /s today$/);
  page.again(); assert.equal(page.playing.s.seed, seed); finish(1);
  assert.equal(at("progress:secondsplash:today").races[0].ticks, first.tick, "a loss took the place of a win");
  assert.equal(JSON.stringify(at("progress:secondsplash")), before); assert.equal(JSON.stringify(at("level:secondsplash")), level);
  door.onclick(); assert.notEqual(page.playing.s.seed, seed); assert.equal(page.playing.s.level, 4, "the season went on without him");
  assert.ok(!home.hidden && !door.hidden && !home.innerHTML.includes("Today's water"), "no way to change his mind");
  // A newcomer has a first race to learn and sees no second door.
  const fresh = await openPage(new URL("page.mjs?daily-new", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } });
  assert.ok(document.querySelector("#daily").hidden); assert.equal(fresh.playing.s.level, 1);
  // By a link somebody who has lost his only race comes straight to today's water, and it gives him nothing of the season.
  const empty = shelfOf(new Map()); empty(empty.stamp()).set("level:secondsplash", { at: 1 });
  await openPage(new URL("page.mjs?today=1&daily-link", import.meta.url).href, { parent: { shelf: empty }, search: "?today" });
  assert.ok(document.querySelector("#home").innerHTML.includes("Today's water")); assert.ok(document.querySelector("#daily").innerHTML.includes("Season"));
  const dress = document.querySelector("#coat"); dress.onclick(); dress.onclick();
  assert.ok(!empty(empty.stamp()).get("progress:secondsplash")?.beaten, "today's water gave away a win of the season");
  document.querySelector("#daily").onclick(); assert.ok(document.querySelector("#home").hidden);
});

test("a newcomer by a link to today's race begins like everybody, and his second race is today's", async t => {
  t.mock.method(performance, "now", () => 0); const q = id => document.querySelector(id), day = plain(today()); let visit = 0;
  const come = async (shelf, search) => { const page = await openPage(new URL("page.mjs?daily-newcomer" + ++visit, import.meta.url).href, { parent: { shelf }, search }); return page; };
  // What he sees and swims at first, but for the lagoon, which is another one each time.
  const first = page => { const { s, day } = page.playing; let hand = false; for (let i = 0; i < 300; i++) { page.frame(); hand ||= !q("#press").hidden; } return { day, level: s.level, fish: s.players.length, tide: s.tide, mercy: s.mercy, hand, home: q("#home").hidden, door: q("#daily").hidden, coat: q("#coat").hidden, brief: q("#home").classList.contains("brief"), today: document.body.classList.contains("today") }; };
  const plainly = first(await come(shelfOf(new Map()), "")); assert.ok(plainly.hand && plainly.level === 1 && !plainly.day, "this shows nothing of the introduction");
  for (const who of [0, 1]) {
    const shelf = shelfOf(new Map()), page = await come(shelf, "?today"); assert.deepEqual(first(page), plainly);
    page.down(125); page.up(125); const s = win(page, who); assert.equal(s.winner, who); assert.ok(!shelf(shelf.stamp()).get("progress:secondsplash:today"), "the first race was written down as today's");
    // The card says where the next touch goes, and says nothing of the end of the season.
    assert.match(q("#who").innerHTML, /First to four.*Today/); assert.ok(document.body.classList.contains("onward")); assert.doesNotMatch(q("#end").querySelector("strong").textContent, /tides/);
    for (let i = 0; i < 400; i++) page.frame(); page.down(125); page.up(125);
    assert.equal(page.playing.day, day); assert.equal(page.playing.s.seed, seedOf(today())); assert.ok(document.body.classList.contains("today") && !document.body.classList.contains("onward")); assert.match(q("#home").innerHTML, /Today's water/);
    // From there it stays today's, and the season is behind the door as for everybody.
    const again = win(page, 1); assert.equal(again.winner, 1); for (let i = 0; i < 400; i++) page.frame(); page.down(125); assert.equal(page.playing.day, day); q("#daily").onclick(); assert.equal(page.playing.day, undefined);
    // The same link opened again goes straight there.
    assert.equal((await come(shelf, "?today")).playing.day, day, "he is taken for a newcomer twice");
  }
});

test("a race over midnight belongs to the day it began on, and the sun rises again for the new one", async () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2027, 2, 4, 23, 58) });
  try {
    const shelf = shelfOf(new Map());
    shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 3 });
    const page = await openPage(new URL("page.mjs?daily-midnight", import.meta.url).href, { parent: { shelf } });
    const door = document.querySelector("#daily"), end = () => document.querySelector("#end").querySelector("strong").textContent;
    const who = () => document.querySelector("#who").innerHTML,
      // The badge stands in the season. One look there and back.
      rising = () => { door.onclick(); const it = door.innerHTML.includes("rising"); door.onclick(); return it; }, races = () => shelf(shelf.stamp()).get("progress:secondsplash:today")?.races ?? [];
    const finish = (who, mine = 0) => {
      page.down(125); page.up(125); const s = win(page, who, { 0: mine }); assert.equal(s.winner, who);
    };
    assert.ok(door.innerHTML.includes("rising"), "nothing says that today's race is still to be swum");
    assert.deepEqual([page.playing.day, globalThis.secondSplash.record().day], [undefined, undefined], "a race of the season bears a date");
    door.onclick(); page.down(125);
    assert.deepEqual([page.playing.day, globalThis.secondSplash.record().day], [20270304, 20270304]);
    page.up(125);
    mock.timers.setTime(new Date(2027, 2, 5, 0, 1).getTime());
    finish(1, 1);
    assert.deepEqual(races().map(r => r.day), ["2027-03-04"]);
    page.again(); assert.equal(page.playing.s.seed, seedOf("2027-03-05")); assert.equal(page.playing.day, 20270305);
    assert.ok(rising(), "yesterday's race counts for today"); assert.match(document.querySelector("#home").innerHTML, /The same for everybody/);
    finish(1, 1); assert.match(who(), /Your best.*1 of 4/); assert.ok(!rising(), "it still asks for a race that was swum");
    assert.match(document.querySelector("#home").innerHTML, /Your best <b>1 of 4/);
    finish(1, 3); assert.equal(end(), "Two more than before!"); assert.match(who(), /3 of 4/);
    // The clock goes back: yesterday's own best is still there, and today's too.
    mock.timers.setTime(new Date(2027, 2, 4, 12).getTime());
    page.again(); assert.equal(page.playing.s.seed, seedOf("2027-03-04")); finish(1, 0); assert.match(who(), /Your best.*1 of 4/);
    page.again(); finish(0, 3);
    assert.deepEqual(races().map(r => [r.day, r.won, r.score]).sort(), [["2027-03-04", true, 4], ["2027-03-05", false, 3]]);
    // Midnight passes while the start of a race waits on the glass.
    page.again(); mock.timers.setTime(new Date(2027, 2, 6, 0, 1).getTime()); page.down(125);
    assert.deepEqual([page.playing.day, page.playing.s.seed], [20270306, seedOf("2027-03-06")]); page.up(125);
  } finally { mock.timers.reset(); }
});

test("midnight also passes over an end card, a waiting start and the recording switch", async () => {
  const at = (...when) => new Date(2027, 2, ...when).getTime(); mock.timers.enable({ apis: ["Date"], now: at(4, 23, 58) });
  try {
    const keep = new Map(), consent = consentOf(keep), shelf = shelfOf(keep); consent.turn(true);
    const { page, finish, door } = await veteran("daily-dawn", { shelf }), end = () => document.querySelector("#end").querySelector("strong").textContent, who = () => document.querySelector("#who").innerHTML;
    door.onclick(); finish(0, 4); assert.match(end(), /s today$/); assert.match(who(), /Beat/);
    mock.timers.setTime(at(5, 0, 1)); page.frame();
    assert.match(end(), /^\d+\.\d s$/, "yesterday's race was today"); assert.match(who(), /First to four/, "yesterday's best stands over today's race");
    // The card of a season race: the sun rises on it.
    door.onclick(); finish(1); door.onclick(); finish(1); door.onclick(); finish(1); assert.ok(!door.innerHTML.includes("rising"));
    mock.timers.setTime(at(6, 0, 1)); page.frame(); assert.ok(door.innerHTML.includes("rising"), "today's race counts as swum");
    // A start that waits is the new day's before anybody touches it.
    door.onclick(); finish(1, 2); page.again(); assert.equal(page.playing.day, 20270306);
    mock.timers.setTime(at(7, 0, 1)); page.frame(); assert.deepEqual([page.playing.day, page.playing.s.seed], [20270307, seedOf("2027-03-07")]);
    // Who reads the whole season then goes on reading it over the new water.
    const home = document.querySelector("#home"), coat = document.querySelector("#coat");
    coat.onclick(); assert.ok(home.classList.contains("whole")); mock.timers.setTime(at(7, 23, 59)); page.frame();
    mock.timers.setTime(at(8, 0, 1)); page.frame(); assert.equal(page.playing.day, 20270308); assert.ok(home.classList.contains("whole") && !home.hidden, "midnight closed the season");
    coat.onclick(); mock.timers.setTime(at(7, 0, 1)); page.frame();
    // Midnight and the switch at once.
    mock.timers.setTime(at(8, 0, 1)); consent.turn(false); page.down(125);
    assert.deepEqual([page.playing.day, page.playing.s.seed], [20270308, seedOf("2027-03-08")]); page.up(125);
  } finally { mock.timers.reset(); }
});

test("a recording bears the date only in today's water, and it changes nothing in the race", async () => {
  const { begin, tune, says } = GAMES.secondsplash, rules = await import("./rules.mjs"), day = "2027-03-04", seed = seedOf(day), s = start(seed, { level: FIELD });
  assert.ok(!("day" in tune({ s, day: undefined }))); const told = tune({ s, day: plain(day) });
  assert.equal(told.day, 20270304); assert.ok(Object.values(told).every(Number.isFinite), "the server throws away what is no number");
  assert.equal(says(told), "in the water of 2027-03-04");
  const [a, b] = [told, { ...told, day: undefined }].map(t => begin(rules, seed, t));
  for (const game of [a, b]) { game.press?.(200, 400); for (let i = 0; i < 600; i++) step(game.s ?? game, undefined); }
  assert.equal(mark(a.s ?? a), mark(b.s ?? b));
});
