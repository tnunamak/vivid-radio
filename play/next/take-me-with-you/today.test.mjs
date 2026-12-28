// Today's moon, a race beside the chain, the picture before a race, and the first time that somebody is in the moon alone.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { mock } from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { plain, today } from "../../kit/today.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { GAMES } from "../games.mjs";
import { FIELD, SEAS, clock, races, said, seedOf, thread } from "./daily.mjs";
import { altitude } from "./meeting.mjs";
import { start, step } from "./rules.mjs";

test("what the page hides is gone, also a button that has a shape of its own", async () => {
  const style = await readFile(new URL("./index.html", import.meta.url), "utf8"); assert.match(style, /^button \{[^}]*display/m, "this rule wins over hidden"); assert.match(style, /#today\[hidden\] \{ display:none \}/);
  const none = style.match(/^\.opens .*visibility:hidden/m)[0]; assert.ok(!none.includes(".alone"), "whoever is alone in the moon does not see that they have to bring a hand");
});
let pages = 0;
async function open(keep = new Map(), search = "?quiet&seed=5", more = {}) {
  let clock = 1000; const page = await openPage(new URL("./page.mjs?today" + ++pages, import.meta.url).href, { search, parent: { shelf: shelfOf(keep) }, performance: { now: () => clock }, ...more });
  return { page, keep, run(ms) { for (let i = Math.max(1, Math.round(ms * .06)); i--;) { clock += 1000 / 60; page.frame(); } } };
}
const q = id => document.querySelector(id), text = id => q(id).textContent, press = () => q("#today").onclick({}), begins = () => q("#begins").hidden ? null : q("#begins").querySelector("b").textContent + " " + q("#begins").querySelector("span").textContent;
const veteran = (level = 3) => new Map([["level:takeme", { at: level }], ["progress:takeme", { v: 1, hands: Array(level - 1).fill(3), tried: ["letby", "hold", "alone"] }]]);
// The race of the player is over when it has lasted so many ticks (a rival plans by the clock, so theirs is left alone): the pair of the player, or of the first rival, stands before the moon.
function race({ page, run }, winner, ticks = 1200) {
  page.down(155); page.frame(); const { s } = page.playing, actor = winner ? s.crew[0] : s; if (!winner) s.tick = ticks;
  if (!actor.grip) assert.fail("nobody is in the hand"); Object.assign(s.bodies[actor.id ?? 0], { x: s.moon, y: altitude(s), vx: 0, vy: 0 }); Object.assign(s.bodies[actor.grip.id], { x: s.moon + 1, y: altitude(s), vx: 0, vy: 0 });
  page.frame(); assert.equal(s.winner, winner); page.up(155); run(6000); return s;
}
const day = "2027-03-04", noon = () => mock.timers.enable({ apis: ["Date"], now: new Date(2027, 2, 4, 12) });

test("a day has one sea, and every sea has its turn before the first comes back", () => {
  const days = Array.from({ length: SEAS.length }, (_, i) => seedOf(today(new Date(2027, 0, 1 + i)))); assert.ok(SEAS.length >= 40); assert.equal(new Set(days).size, SEAS.length);
  assert.equal(start(seedOf(day), { level: FIELD }).crew.length, 2, "two rivals");
});
test("a win beats every loss, a quick one a slow one, and the words say which", () => {
  const won = ticks => ({ won: true, ticks }), lost = { won: false, ticks: 5000 }, line = (was, now) => said({ was, now });
  assert.equal(clock(2919), "24.3 s"); assert.equal(line(null, won(2919)), "Your first time today"); assert.equal(line(lost, won(2919)), "Your first time today"); assert.equal(line(won(2919), won(2799)), "1.0 s faster than your best today!"); assert.equal(line(won(2919), won(2979)), "0.5 s behind your best today"); assert.equal(line(won(2919), won(2920)), "Level with your best today");
  assert.equal(line(null, lost), "Get there first, and your time counts"); assert.equal(line(won(2919), lost), "Your best today: 24.3 s");
});

test("the button leads to the race of today and back, and that race moves nothing in the chain", async () => {
  noon(); try {
    const at = await open(veteran()), { page, keep, run } = at; run(2500); assert.equal(begins(), "Race 3 against Gold"); assert.ok(!q("#today").hidden); assert.equal(text("#today"), "Today"); assert.equal(page.playing.day, undefined);
    press(); run(100); assert.deepEqual([page.playing.day, page.playing.s.seed, page.playing.s.level], [20270304, seedOf(day), FIELD]); assert.equal(begins(), "Today's moon One race for everybody. How fast are you?"); assert.equal(text("#today"), "My chain");
    const before = JSON.stringify([keep.get("level:takeme"), keep.get("progress:takeme")]), kept = () => keep.get("progress:takeme:today").races;
    const s = race(at, 0, 3000); assert.deepEqual(kept(), [{ day, seed: seedOf(day), ticks: s.tick, won: true }]); assert.equal(text("#margin"), "Your first time today"); assert.equal(text("#onward"), "Touch to race again");
    const quick = race(at, 0, 2000); assert.equal(quick.seed, s.seed, "the same sea"); assert.equal(kept()[0].ticks, quick.tick); assert.match(text("#margin"), /^8\.\d s faster than your best today!$/); assert.match(text("#one"), /^before\n25\.\d s$/, "the old best is not called the best any more");
    race(at, 1); assert.equal(kept()[0].ticks, quick.tick, "a loss took the place of a win"); assert.match(text("#margin"), /^Your best today: 16\.\d s$/); assert.match(text("#one"), /^best\n16\.\d s$/);
    assert.equal(JSON.stringify([keep.get("level:takeme"), keep.get("progress:takeme")]), before, "it has moved something in the chain");
    press(); run(100); assert.equal(page.playing.day, undefined); assert.equal(page.playing.s.level, 3); assert.equal(begins(), "Race 3 against Gold");
  } finally { mock.timers.reset(); }
});
test("the race of today is told with its date, and its recording plays the same", async () => {
  noon(); try {
    const { page, run } = await open(veteran(), "?today&quiet&seed=5"); page.down(200); run(700); page.up(200); run(900); const { s, log } = page.playing, tune = GAMES.takeme.tune(page.playing);
    assert.deepEqual(tune, { level: FIELD, shared: 4, day: 20270304 }); assert.equal(GAMES.takeme.says(tune), "at the moon of 2027-03-04");
    const again = GAMES.takeme.begin({ start, step }, s.seed, tune), rows = structuredClone(log); while (again.s.tick < s.tick) { const due = []; while (rows.length && rows[0][0] === again.s.tick) due.push(rows.shift().slice(1)); again.step(due); }
    assert.deepEqual(again.s.bodies[0], s.bodies[0]);
  } finally { mock.timers.reset(); }
});
test("yesterday's best hangs beside today's, and after midnight there is another sea", async () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2027, 2, 4, 23, 58) }); try {
    const at = await open(veteran(), "?today&quiet&seed=5"), { page, keep, run } = at; race(at, 0, 3000); assert.match(text("#one"), /^now\n25\.\d s$/, "the first time of a day stands beside its diver"); assert.ok(q("#other").hidden);
    page.down(155); page.up(155); run(300); mock.timers.setTime(new Date(2027, 2, 5, 0, 1).getTime()); assert.equal(page.playing.day, 20270304, "a race belongs to the day it began on");
    page.again(); run(100); page.down(155); page.up(155); assert.deepEqual([page.playing.day, page.playing.s.seed], [20270305, seedOf("2027-03-05")]); page.again();
    race(at, 0, 2500); assert.deepEqual(keep.get("progress:takeme:today").races.map(r => r.day), ["2027-03-05", day]); assert.match(text("#one"), /^yesterday\n25\.\d s$/); assert.match(text("#other"), /^now\n20\.\d s$/); assert.ok(q("#third").hidden);
    race(at, 0, 2200); assert.deepEqual(["#one", "#other", "#third"].map(id => text(id).split("\n")[0]), ["yesterday", "before", "now"]); assert.ok(!q("#third").hidden); race(at, 1); assert.ok(q("#third").hidden, "a loss has no time");
  } finally { mock.timers.reset(); }
});
test("the times beside the thread stand by their own rings, and close ones are never one on the other", () => {
  const g = new Proxy({}, { get: () => () => {} }), place = { x: 256, top: 190, sea: 460 }, at = (a, b, unit) => thread(g, place, { now: { won: false }, yesterday: { won: true, ticks: a }, best: { won: true, ticks: b } }, 0, 1, 0, true, unit);
  for (const unit of [.78, 1, 1.3]) for (const [a, b] of [[3650, 4700], [4700, 3650], [4000, 4000], [2000, 8000], [900, 12000]]) { const [y, t] = at(a, b, unit), apart = Math.abs(y.y - t.y) * unit; assert.ok(apart > 37.9, "apart by " + apart); if (a !== b) assert.equal(y.y < t.y, a < b, "the quicker one hangs higher"); assert.ok(Math.min(y.y, t.y) > place.top && Math.max(y.y, t.y) < place.sea); assert.equal(y.x, place.x + 16); }
  for (const unit of [.78, 1, 1.3]) for (const ticks of [900, 1800, 3650, 4700, 12000]) {
    const own = comes => thread(g, place, { now: { won: true, ticks }, yesterday: { won: true, ticks: 3650 }, best: { won: true, ticks: 4700 } }, comes, 1, 0, true, unit), all = own(1), mine = all[2];
    assert.equal(all.length, 3); assert.equal(mine.says, "now\n" + clock(ticks)); assert.ok(mine.left && mine.x < place.x && all[0].x > place.x && all[1].x > place.x, "not on the side of the others"); assert.ok((mine.y - place.top) * unit > 16 && mine.y < place.sea - 26);
    assert.equal(own(.9).length, 2, "it stands there before its diver does");
  }
});
test("on a small glass the times are as far apart as on a big one", async () => {
  noon(); try {
    const other = veteran(); other.set("progress:takeme:today", { v: 1, races: [{ day, seed: seedOf(day), ticks: 4700, won: true }, { day: "2027-03-03", seed: seedOf("2027-03-03"), ticks: 3650, won: true }] });
    race(await open(other, "?today&quiet&seed=5", { innerWidth: 312, innerHeight: 594 }), 0, 3900); const [yesterday, before] = ["#one", "#other"].map(id => parseFloat(q(id).style.top)); assert.ok(before - yesterday > 37.9, "apart by " + (before - yesterday)); assert.ok(!q("#third").hidden);
  } finally { mock.timers.reset(); }
});
test("nobody sees the button before their first win, and by a link somebody new races first and then comes to today's", async () => {
  noon(); try {
    const plainly = await open(new Map()); plainly.run(2500); assert.ok(q("#today").hidden); assert.equal(begins(), null); race(plainly, 0); assert.ok(!q("#today").hidden, "the first hand opens it");
    const at = await open(new Map(), "?today&quiet&seed=5"), { page, keep, run } = at; run(2500); assert.equal(page.playing.day, undefined); assert.ok(q("#today").hidden); race(at, 1); assert.equal(keep.get("progress:takeme:today"), undefined); assert.equal(text("#onward"), "Touch for today's moon");
    page.down(155); assert.equal(page.playing.day, 20270304); assert.equal(page.playing.s.seed, seedOf(day)); page.up(155); race(at, 1); assert.ok(!q("#today").hidden, "no way out of it");
    assert.equal((await open(keep, "?today&quiet&seed=5")).page.playing.day, 20270304, "somebody new twice");
  } finally { mock.timers.reset(); }
});
test("a time swum in private stays private, and a kept race counts only in its own sea", async () => {
  noon(); try {
    for (const wait of [0, 2500]) { const at = await open(veteran(), "?today&quiet&seed=5"); if (wait) at.run(wait); race(at, 0); assert.equal(at.keep.get("progress:takeme:today")?.races.length, 1, "an open time is not kept in the open"); assert.equal(at.keep.get("apart:progress:takeme:today"), undefined); }
    const keep = new Map([...veteran(), ...[...veteran()].map(([name, it]) => ["apart:" + name, it])]); consentOf(keep).turn(false); const at = await open(keep, "?today&quiet&seed=5"); race(at, 0); assert.equal(keep.get("progress:takeme:today"), undefined); assert.equal(keep.get("apart:progress:takeme:today").races.length, 1);
    consentOf(keep).turn(true); (await open(keep, "?today&quiet&seed=5")).run(2500); assert.match(begins(), /How fast are you/, "the private time stands in the open");
    const other = veteran(); other.set("progress:takeme:today", { v: 1, races: [{ day, seed: seedOf(day) + 1, ticks: 2000, won: true }] }); (await open(other, "?today&quiet&seed=5")).run(2500); assert.match(begins(), /How fast are you/); assert.equal(races("t").load({ day }), null);
  } finally { mock.timers.reset(); }
});
test("the picture before a race is gone with the first touch, which is the first catch, and does not come over the name", async () => {
  for (const search of ["?quiet&seed=5", "?today&quiet&seed=5"]) for (const wait of [0, 300, 2500]) {
    const { page, run } = await open(veteran(), search); if (wait) run(wait); assert.equal(!!begins(), wait === 2500, "after " + wait); if (wait === 300) assert.ok(document.body.classList.contains("opens"));
    page.down(155); assert.deepEqual(page.playing.log[0].slice(0, 2), [0, "d"]); run(17); assert.equal(begins(), null); assert.ok(q("#today").hidden); assert.ok(page.playing.s.tick > 0 && page.playing.s.catches === 1);
  }
});

// The player flies into the moon and nobody is in the hand.
async function alone(keep = new Map()) {
  const at = await open(keep), { page } = at, { s } = page.playing; page.down(200); page.frame(); page.up(200); page.frame(); s.grip = null; Object.assign(s.bodies[0], { x: s.moon, y: altitude(s), vx: 0, vy: 0, link: null });
  return { ...at, s, word: () => page.made.some(it => it.textContent === "Bring a hand!"), stay() { Object.assign(s.bodies[0], { x: s.moon, y: altitude(s), vx: 0, vy: 0 }); } };
}
test("the first time that somebody is in the moon alone the word stands there, the sea goes slowly, and a thumb has it at full speed at once", async () => {
  const at = await alone(), { page, keep, s, run } = at; run(17); assert.deepEqual(keep.get("progress:takeme")?.tried, ["alone"]); let was = s.tick; for (let i = 0; i < 20; i++) { at.stay(); run(17); } assert.ok(at.word(), "no word"); const slow = s.tick - was; assert.ok(slow >= 18 && slow <= 22, slow + " ticks in 20 pictures");
  at.stay(); was = s.tick; page.down(200); run(17); assert.ok(s.tick > was, "a touch waits"); was = s.tick; for (let i = 0; i < 20; i++) { at.stay(); run(17); } assert.ok(s.tick - was >= 38 || s.grip, "the thumb is there and the sea stays slow: " + (s.tick - was));
});
test("from the second time on the word stands there and the sea goes on as it does", async () => {
  const at = await alone(new Map([["progress:takeme", { v: 1, hands: [], tried: ["alone"] }]])), { s, run } = at; run(17); const was = s.tick; for (let i = 0; i < 20; i++) { at.stay(); run(17); } assert.ok(at.word(), "no word"); assert.ok(s.tick - was >= 38);
});
