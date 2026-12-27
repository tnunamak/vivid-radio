// The page around the game may be older or newer than the game itself, and so may another tab of it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { mark } from "../../kit/session.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { GAMES, look } from "../games.mjs";
import { goal, shoal } from "./shoal.mjs";
const rules = await GAMES.secondsplash.load();

// What a page around from before the homes writes down of a race.
const BEFORE = ({ s, day }) => ({ solo: +(s.mode === "solo"), level: s.level, league: s.league ?? 0, ...(s.tide && { tide: s.tide }), ...(s.mercy && { mercy: s.mercy }), ...s.habit, ...(day && { day }) });
for (const before of [true, false]) for (const today of [false, true]) test((today ? "today's water" : "a race") + " in " + (before ? "a page around from before the homes" : "a new page around") + " is the one that is written down", async t => {
  t.mock.method(performance, "now", () => 0);
  const shelf = shelfOf(new Map()); if (before) delete shelf.asks;
  shelf(shelf.stamp()).set("progress:secondsplash", { v: 2, season: 2, beaten: 1, tides: 2 }); shelf(shelf.stamp()).set("level:secondsplash", { at: 2 });
  const page = await openPage(new URL(`page.mjs?around${+before}${+today}`, import.meta.url).href, { parent: { shelf }, ...(today && { search: "?today&quiet" }) }), { s } = page.playing;
  assert.equal(!!s.home, !before);
  for (let i = 0; i < 1500 && !s.over; i++) {
    const g = shoal(s), f = s.players[0], a = Math.atan2(g.x - f.x, g.y - f.y);
    if (i % 24 === 4) page.down(200, 400); if (i % 24 === 9) page.move(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a)); if (i % 24 === 16) page.up(200 + 80 * Math.sin(a), 400 + 80 * Math.cos(a));
    page.frame();
  }
  const tune = before ? BEFORE(page.playing) : page.playing.tune(), log = page.playing.log.slice(), it = GAMES.secondsplash.begin(rules, s.seed, tune), due = []; let at = 0;
  assert.equal(tune.home, before ? undefined : 1); assert.equal(!!tune.day, today); assert.ok(s.tick > 800 && log.length > 40);
  while (it.s.tick < s.tick) { while (at < log.length && log[at][0] <= it.s.tick) due.push(log[at++].slice(1)); it.step(due); }
  assert.equal(mark(look(it.s)), mark(look(s)));
});

test("a race of an older page that does not say what it began with is seen again with the homes in a new list", async () => {
  const page = await openPage(new URL("page.mjs?silent", import.meta.url).href, { parent: { shelf: shelfOf(new Map()) } }), { s } = page.playing; assert.ok(s.home);
  for (let i = 0; i < 300; i++) page.frame();
  const tune = GAMES.secondsplash.tune({ s }), it = GAMES.secondsplash.begin(rules, s.seed, tune); assert.equal(tune.home, 1); assert.equal(GAMES.secondsplash.tune({ s: { ...s, home: undefined } }).home, undefined);
  while (it.s.tick < s.tick) it.step([]); assert.equal(mark(look(it.s)), mark(look(s)));
});

test("a page that is open beside a later one takes nothing away that only the later one knows", async () => {
  const keep = new Map(), shelf = shelfOf(keep); globalThis.parent = { shelf };
  const { careers } = await import("./career.mjs"), mine = careers("later"), now = mine.load(); mine.save({ ...now, skills: ["ram"], feats: ["row"] });
  const name = [...keep.keys()].find(k => k.endsWith("progress:later")), later = { ...keep.get(name), pearls: 7, skills: ["ram", "dive2"], feats: ["row", "pearl"] }; keep.set(name, later);
  mine.save({ ...mine.latest(), robs: 2 }); const is = keep.get(name);
  assert.equal(is.pearls, 7); assert.equal(is.robs, 2); assert.deepEqual(is.skills.toSorted(), ["dive2", "ram"]); assert.deepEqual(is.feats.toSorted(), ["pearl", "row"]);
});

test("nothing that was said about the score stands there once the race is over", async () => {
  const page = await openPage(new URL("page.mjs?said", import.meta.url).href, { search: "?seed=5&quiet&level=1" }), call = document.querySelector("#call"), { s } = page.playing, [f] = s.players;
  page.down(125); page.up(125); for (let i = 0; i < 90; i++) page.frame();
  s.score = [goal(s) - 2, 0]; let seen = false;
  for (let i = 0; i < 1500 && !s.over; i++) { s.held = [{ who: 0, tick: s.tick, n: shoal(s).n, robbed: true }]; if (f.wet) f.a = s.home.at[0]; page.frame(); if (!s.over) seen = !call.hidden && call.textContent === "One more!"; }
  assert.ok(s.over && seen, "it did not stand there right before the end, so this sees nothing");
  // The winning leap is seen once more now.
  for (let i = 0; i < 120; i++) { page.frame(); assert.ok(call.hidden, "still there after " + i + " pictures"); }
});
