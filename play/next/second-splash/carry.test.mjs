// Gold is a point at home only, and whoever touches a fish with gold has it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { mark } from "../../kit/session.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { GAMES } from "../games.mjs";
import { carries } from "./carry.mjs";
import { witness } from "./career.mjs";
import { diary, plain, seedOf, today } from "./daily.mjs";
import { task } from "./lesson.mjs";
import * as rules from "./rules.mjs";
import { goal, schools } from "./shoal.mjs";
import { point, wrap } from "./water.mjs";

const { start, step } = rules;
const swim = (s, ticks, each = () => {}) => { const all = []; for (let i = 0; i < ticks && !s.over; i++) { each(s); for (const e of step(s)) all.push({ ...e, tick: s.tick }); } return all; };
const give = (s, who) => { s.held = [...s.held.filter(h => h.who !== who), { who, tick: s.tick, n: 900 + who }]; };
// Fish i flies over the middle of the sea, along the line that is `side` metres off it.
const fly = (s, i, side = 0, way = 1) => Object.assign(s.players[i], { wet: false, x: side, y: -12 * way, vx: 0, vy: 40 * way, since: s.tick, launches: 1, hand: null, sweep: null });

// A hand that goes for the nearest gold, and home with it.
function race(seed, level, more) {
  const s = start(seed, { level, home: true, ...more }), w = witness(), log = [], takes = [], points = [], shaken = [];
  while (!s.over && s.tick < 14400) {
    const f = s.players[0], own = point(s.home.at[0]), near = q => Math.hypot(q.x - f.x, q.y - f.y);
    const g = carries(s, 0) ? own : schools(s).reduce((a, b) => near(b) < near(a) ? b : a), a = Math.atan2(g.x - f.x, g.y - f.y);
    const age = s.tick % 54, key = age === 0 ? "d" : age < 36 ? "m" : age === 36 ? "u" : null, x = Math.round(200 + (age ? 80 * Math.sin(a) : 0)), y = Math.round(400 + (age ? 80 * Math.cos(a) : 0));
    if (key) log.push([s.tick, key, x, y]);
    const events = step(s, key ? { down: key !== "u", x, y } : undefined);
    w.tick(s, events);
    for (const e of events) if (e.kind === "take") takes.push(e); else if (e.kind === "scatter" && e.who != null) points.push({ ...e, at: s.players[e.who].a });
    shaken.push(...events.filter(e => e.stolen || e.kind === "spill" && e.meal));
  }
  return { s, log, takes, points, shaken, read: w.read };
}

test("Violet is the third fish and Rose the fourth, but in an old recording it is the other way round", async () => {
  const { coats, lineup } = await import("./coats.mjs"), { colours, names } = await import("./crew.mjs"), [, , third] = coats;
  lineup(true); const violet = third.getHexString(), dye = colours[2]; assert.deepEqual(names.slice(1), ["Red", "Violet", "Rose", "Jade", "Blue"]);
  lineup(false); assert.deepEqual(names.slice(1), ["Red", "Rose", "Violet", "Jade", "Blue"]); assert.equal(colours[3], dye);
  assert.equal(coats[3].getHexString(), violet); assert.equal(coats[2], third, "the shaders hold another colour"); lineup(true);
});

test("at night the rivals aim better and rest for a shorter time", () => {
  for (const level of [2, 3, 4]) { const [day, night] = [1, 2].map(tide => start(5, { level, tide, home: true }).home); assert.ok(night.eye < day.eye && night.haste < day.haste && night.win === day.win); }
});

test("every point is brought home, every race has a winner, and the three of the first race are enough", () => {
  for (const level of [1, 2, 3, 4]) for (const seed of [3, 40, 77]) {
    const { s, takes, points, shaken, read } = race(seed, level);
    assert.ok(s.over, `race ${level}, sea ${seed}`); assert.equal(goal(s), [3, 4, 5, 5][level - 1]); assert.equal(s.score[s.winner], goal(s));
    assert.ok(takes.length >= points.length); assert.deepEqual(shaken, [], "a wave took gold from a mouth");
    for (const e of points) {
      assert.ok(e.home); const off = Math.abs(Math.atan2(Math.sin(e.at - s.home.at[e.who]), Math.cos(e.at - s.home.at[e.who])));
      assert.ok(40 * off <= s.home.door + .01, `a point ${(40 * off).toFixed()} m from home`);
    }
    assert.equal(read.eaten, s.score[0]); assert.ok(read.home);
  }
});

test("the race goes on when White has gold and gold has come to help him as well", () => {
  const s = start(5, { level: 1, home: true });
  swim(s, 200, q => { if (q.tick === 100) fly(q, 0); });
  // He missed again and again, and then caught some elsewhere.
  s.held = []; s.tries = 3; s.players[0].hand = null; swim(s, 200); assert.ok(s.grounds[0].front, "no gold came to help");
  give(s, 0); let n = 0; while (!s.over && n++ < 120 * 90) { if (!carries(s, 0)) give(s, 0); s.players[0].a = 1.2; s.score[0] = 0; s.touched = s.tick; step(s, { down: true, x: 200, y: 400 }); }
  assert.ok(s.over, "Red left the gold to him for ever");
});

test("whoever touches a fish with gold has it, and what was just robbed is safe for a moment", () => {
  const meet = (more = {}) => { const s = start(5, { level: 2, home: true }); swim(s, 200); s.held = []; delete s.lost; s.home = { ...s.home, among: 0 }; Object.assign(s, more); return s; };
  const s = meet(); give(s, 1); fly(s, 1); fly(s, 2, 2, 1);
  const [rob] = swim(s, 1).filter(e => e.kind === "rob"); assert.deepEqual([rob?.who, rob?.from], [2, 1]);
  assert.ok(carries(s, 2) && !carries(s, 1));
  // Still side by side, but not yet to be robbed back.
  for (let i = 0; i < 40; i++) { fly(s, 1); fly(s, 2, 2); step(s); assert.ok(!carries(s, 1), "robbed back after " + i); }
  // A fish that only passes by, or has gold itself, robs nobody.
  const far = meet(); give(far, 1); fly(far, 1); fly(far, 2, 9); assert.ok(!swim(far, 1).some(e => e.kind === "rob"));
  const two = meet(); give(two, 1); give(two, 2); fly(two, 1); fly(two, 2, 2); assert.ok(!swim(two, 1).some(e => e.kind === "rob"));
});

test("gold that a rival has just got is safe from the other rivals for a moment, never from White", () => {
  const near = i => { const s = start(5, { level: 4, home: true }); swim(s, 200); s.held = []; delete s.lost; give(s, 1); return { s, meet: () => { fly(s, 1); fly(s, i, 2, 1); return swim(s, 1).some(e => e.kind === "rob"); } }; };
  assert.ok(near(0).meet(), "White cannot rob whoever has just caught gold");
  const { s, meet } = near(2); assert.ok(!meet(), "the heap swaps gold faster than anybody can read");
  for (const f of s.players) f.wet = true; s.tick += s.home.among; assert.ok(meet(), "rivals never rob each other");
});

test("a recording says that gold counted at home, and is another race without it", () => {
  const { begin } = GAMES.secondsplash, { s, log } = race(8, 3), told = rules.named(s);
  assert.equal(told.home, 1); assert.ok(Object.values(told).every(Number.isFinite), "the server throws away what is no number");
  const again = t => {
    const g = begin(rules, 8, t); let at = 0;
    for (let i = 0; i < s.tick; i++) { const due = []; while (log[at]?.[0] <= i) due.push(log[at++].slice(1)); g.step(due); }
    return mark(g.s);
  };
  assert.equal(again(told), mark(s)); assert.notEqual(again({ ...told, home: undefined }), mark(s));
  assert.ok(!("home" in rules.named(start(8, { level: 3 }))), "an old race changed its setting");
});

test("each half of the rule is said at its moment, in three words, until it was done twice", () => {
  const s = start(5, { level: 1, home: true }); swim(s, 10);
  assert.equal(task(s, []), null);
  give(s, 1); assert.deepEqual(task(s, []), { did: "ram", who: 1 }); assert.ok(task(s, ["ram"])); assert.equal(task(s, ["ram", "ram2"]), null);
  // The robbery itself is to be seen first.
  assert.equal(task(s, [], s.tick), null);
  s.held = []; give(s, 0); assert.deepEqual(task(s, ["ram"]), { did: "home", who: 0 }); assert.ok(task(s, ["home"])); assert.equal(task(s, ["home", "home2"]), null);
  assert.equal(task({ ...s, home: undefined }, []), null, "an old race speaks of homes");
});

// Pictures for which the race stands still after fish i has robbed fish j.
async function stops(name, robs, pairs) {
  const shelf = shelfOf(new Map());
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 1, season: 1, beaten: 2, skills: ["own", "home", "ram"], robs }); shelf(shelf.stamp()).set("level:secondsplash", { at: 3 });
  const page = await openPage(new URL("page.mjs?carry-" + name, import.meta.url).href, { parent: { shelf } }), long = [];
  page.down(125); page.up(125); for (let i = 0; i < 90; i++) page.frame();
  for (const [i, j] of pairs) {
    const { s } = page.playing; s.held = []; s.home = { ...s.home, among: 0 }; delete s.lost; give(s, j); fly(s, j); fly(s, i, 1.5);
    for (let k = 0; k < s.players.length; k++) if (k !== i && k !== j) fly(s, k, 30 + k);
    for (let k = 0; k < 9 && !carries(s, i); k++) page.frame();
    assert.ok(carries(s, i));
    let n = 0; for (let was = s.tick; n < 90; n++) { page.frame(); if (s.tick !== was) break; }
    long.push(n / 60); s.held = []; for (let k = 0; k < 60; k++) page.frame();
  }
  return { long, robs: shelf(shelf.stamp()).get("progress:secondsplash").robs };
}
test("the race stands still for the first three robberies of a life, only winks at later ones, and never for others'", async () => {
  const first = await stops("first", 0, [[0, 1], [1, 0], [2, 1], [0, 2], [2, 0]]), [a, b, others, c, d] = first.long;
  for (const long of [a, b, c]) assert.ok(long > .4 && long < .6, "stood for " + first.long);
  assert.ok(others < .05, "stood still for two rivals"); assert.ok(d > .08 && d < .2, "stood for " + first.long); assert.equal(first.robs, 3);
  // Somebody who comes back has seen them.
  const later = await stops("later", 3, [[0, 1], [1, 0]]); for (const long of later.long) assert.ok(long < .2, "stood for " + later.long);
});

test("a time from before the homes stays, is shown as such, and is held against nobody", async () => {
  const shelf = shelfOf(new Map()), day = today(), row = { day, seed: seedOf(day), league: 14, ticks: 1200, score: 5, won: true, log: [] };
  shelf(shelf.stamp()).set("progress:secondsplash:today", { v: 1, races: [row] });
  await openPage(new URL("page.mjs?carry-old", import.meta.url).href, { parent: { shelf }, search: "?today&quiet" });
  assert.match(document.querySelector("#home").innerHTML, /Old rules <b>10.0 s/);
  const book = diary("secondsplash:today"); assert.equal(book.load(day), null);
  const { was, best } = book.after(day, { tick: 4000, seed: seedOf(day), league: 14, home: {}, winner: 0, score: [5, 0] }, []);
  assert.deepEqual([was, best], [null, true]); assert.deepEqual([book.load(day).ticks, book.old(day).ticks], [4000, 1200]);
  assert.ok(plain(day));
});

test("the last race lies turned as a whole, another way each time, and no other race does", () => {
  const ways = [];
  for (const tide of [1, 2]) for (let seed = 1; seed <= 40; seed++) {
    const now = start(seed, { level: 4, tide, home: true }), all = s => [...s.home.at, ...s.players.map(f => f.a), ...s.grounds.map(g => g.a)], turn = now.home.at[0];
    if (tide === 1) {
      const old = all(start(seed, { level: 4, home: true, league: 15 }));
      all(now).forEach((a, i) => assert.ok(Math.abs(wrap(a - old[i] - turn)) < 1e-9, "something stayed behind when the race was turned"));
    }
    ways.push(Math.floor((turn + Math.PI) / (Math.PI / 2)));
    for (const level of [1, 2, 3]) assert.equal(start(seed, { level, tide, home: true }).home.at[0], 0);
  }
  for (const way of [0, 1, 2, 3]) assert.ok(ways.filter(w => w === way).length > 10, "home hardly ever lies on one side");
});
