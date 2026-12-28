import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { openPage } from "../../glass.mjs";
import { along } from "../../kit/lesson.mjs";
import { unpack } from "../../kit/tape.mjs";
import { BEHIND, MOST, station } from "./red.mjs";
import * as dusk from "./evening.mjs";
import { NAME } from "./name.mjs";

// This phone has met a cut before, so its matches follow each other without a word about it.
const knows = ["lab:progress:doublecross", { cut: 1, v: 1 }].map(q => typeof q === "string" ? q : JSON.stringify(q));
const phone = (...rows) => { const kept = new Map(rows); return { kept, getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) }; };
async function open(name, disk, more = {}) {
  let clock = 0; const page = await openPage(new URL("./page.mjs?" + name, import.meta.url).href, { performance: { now: () => clock }, localStorage: disk, ...more });
  const run = ms => { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); } };
  // A short touch begins a match, and this score ends it at the next step.
  const end = (you, red) => { page.down(195, 450); page.up(195, 450); run(100); const { s } = page.playing, { level } = s; assert.ok(s.tick && !s.over, "no match"); s.score = [you, red]; run(1100); assert.ok(s.over); return level; }; // Its result stands there by then, and a touch goes on.
  run(500); return { page, run, end };
}

test("a win goes one level up, a clear one two, two losses in a row go one down, a draw goes nowhere, and the phone remembers it", async () => {
  const disk = phone(knows), it = await open("levels", disk), W = [21, 12], C = [21, 7], L = [3, 21], D = [21, 21];
  const levels = [W, W, L, D, L, L, W, L, W].map(q => it.end(...q)); assert.deepEqual(levels, [1, 2, 3, 3, 3, 2, 2, 3, 3]);
  assert.equal((await open("levels-later", disk)).end(...L), 4); // A loss before a win does not count any more.
  assert.equal(JSON.parse(disk.kept.get("lab:progress:doublecross:rank")).played, 10); // Nobody sees how strong this hand is, but each match is counted.
  const clear = await open("levels-clear", phone(knows)); assert.deepEqual([C, C, C, C, C].map(q => clear.end(...q)), [1, 3, 4, 5, 6]); const four = await open("levels-four", phone(knows, ["lab:level:doublecross", "4"])); assert.deepEqual([C, C].map(q => four.end(...q)), [4, 5]);
  const top = await open("levels-top", phone(knows, ["lab:level:doublecross", "7"], ["lab:progress:doublecross:evening", JSON.stringify({ open: 1, on: 0, v: 1 })])); assert.deepEqual([W, L, L, L].map(q => top.end(...q)), [7, 7, 7, 6]);
  const low = await open("levels-low", phone(knows)); assert.deepEqual([L, L, L].map(q => low.end(...q)), [1, 1, 1]);
});

test("the best lead over any Red is kept, and a touch once the result stands there starts the next match, long before all of it has come", async () => {
  const disk = phone(knows), it = await open("best", disk), best = () => [...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).best).find(q => q); // It may lie on the private shelf.
  it.end(21, 8); assert.deepEqual(best(), 13); it.end(5, 21); it.end(20, 21); it.end(21, 9); assert.deepEqual(best(), 13, "a smaller lead took its place"); it.end(21, 2);
  assert.deepEqual(best(), 19); const { page, run } = it; page.down(195, 450); run(50); const { s } = page.playing; page.up(195, 450); s.score = [21, 1]; run(1050); assert.ok(s.over);
  page.down(195, 450); run(50); assert.ok(page.playing.s !== s && page.playing.s.tick > 0, "the touch had to wait"); page.up(195, 450);
});

// The plain picture writes its words, so what stands there can be read.
const reads = it => { const said = new Set(), canvas = it.page.find("canvas"); canvas.getContext("2d").fillText = text => said.add(String(text)); for (const f of canvas.told.webglcontextlost ?? []) f(); return ms => { said.clear(); it.run(ms); return said; }; };
test("the finger that still plays when the match ends skips nothing, the next touch leads to the result, and one more to the next match", async () => {
  const it = await open("last-touch", phone(knows)), read = reads(it), { page } = it, touch = () => { page.down(195, 450); page.up(195, 450); }; page.down(195, 450); it.run(100); const { s } = page.playing, tape = page.playing.log.length; s.score = [21, 12];
  let said = read(100); assert.ok(s.over && !said.has("Won by 9")); page.up(195, 450); touch(); said = read(200); assert.ok(page.playing.s === s && !said.has("Won by 9"), "an excited finger skipped it"); assert.ok(!said.has("Again"));
  touch(); said = read(50); assert.ok(page.playing.s === s, "it lost its result"); assert.ok(said.has("Won by 9"), "the touch did not lead to the result: " + [...said].join()); assert.equal(page.playing.log.length, tape, "it went into the recording"); touch(); it.run(50); assert.ok(page.playing.s !== s && page.playing.s.tick > 0);
  const held = await open("last-held", phone(knows)), sees = reads(held); held.page.down(195, 450); held.run(100); held.page.playing.s.score = [21, 3]; assert.ok(!sees(600).has("Won by 18")); assert.ok(sees(600).has("Won by 18"), "the result waits for the finger");
});

test("after a loss nothing slows the picture, the result comes at once, and a touch before it already starts the next match", async () => {
  const it = await open("lost", phone(knows)), read = reads(it), { page } = it; page.down(195, 450); it.run(100); const { s } = page.playing; s.score = [3, 21]; it.run(17); assert.ok(s.over); assert.ok(!read(400).has("Red won by 18")); assert.ok(read(150).has("Red won by 18"), "the result is late");
  page.up(195, 450); page.down(195, 450); it.run(50); page.up(195, 450); const next = page.playing.s; assert.ok(next !== s); page.down(195, 450); it.run(50); page.up(195, 450); next.score = [3, 21]; it.run(100); assert.ok(next.over); page.down(195, 450); it.run(50); assert.ok(page.playing.s !== next, "a touch is held back");
});

test("the last ring is saved at once, each of its fish sounds as it reaches the number, and the chord comes with the one that is enough", async () => {
  const disk = phone(knows), it = await open("last-ring", disk), read = reads(it), { page } = it, heard = [], best = () => [...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).best).find(q => q); it.page.down(150, 450); it.run(50); const { s } = page.playing, [me, red] = s.needles, at = a => ({ x: 200 + 85 * Math.cos(a), y: 400 + 85 * Math.sin(a) });
  const { play } = page.playing.sound; page.playing.sound.play = (name, ...a) => { heard.push(name); play(name, ...a); }; const lie = (n, wake) => { const { x, y } = wake.at(-1); Object.assign(n, { wake, x, y, tx: x, ty: y }); };
  s.score = [19, 3]; s.fish = [1, 2, 3, 4].map(id => ({ id, x: 185 + 6 * id, y: 400, vx: 0, vy: 0 })); lie(me, Array.from({ length: 93 }, (_, i) => ({ ...at(i / 20), d: i * 4.25 }))); lie(red, [{ x: 40, y: 700, d: 0 }, { x: 40, y: 701, d: 1 }]); s.inbox = []; s.cpu.plan = s.cpu.eye = null; s.cpu.until = 1e9; s.cpu.route = [];
  for (let i = 0, x = 150, y = 450; i++ < 200 && !s.over; ) { const far = Math.hypot(292 - me.tx, 408 - me.ty) || 1; x += 2 * (292 - me.tx) / far; y += 2 * (408 - me.ty) / far; page.move(x, y); it.run(17); }
  assert.deepEqual(s.score, [23, 3]); assert.equal(best(), 20, "it is lost if the page goes away now"); page.up(200, 400); const seen = [], stands = JSON.stringify(s); for (let i = 0; i < 120; i++) { const said = read(17); for (const n of ["19", "20", "22", "23"]) if (said.has(n) && !seen.includes(n)) seen.push(n); }
  assert.deepEqual(seen, ["19", "20", "22", "23"]); // The goal stands there all the time.
  assert.deepEqual(heard.filter(q => /drop|chord/.test(q)), ["drop", "drop", "chord", "drop", "drop"]); assert.equal(JSON.stringify(s), stands, "the picture went on with the match");
});

test("\"Your biggest win!\" is said only of a win that beats every win before it, over whichever Red", async () => {
  const at = async (name, ...rows) => {
    const it = await open(name, phone(...rows)), said = new Set(), canvas = it.page.find("canvas"); canvas.getContext("2d").fillText = text => said.add(text); for (const f of canvas.told.webglcontextlost ?? []) f(); // The plain picture writes its words.
    return (you, red) => { it.end(you, red); said.clear(); it.run(2000); assert.ok(said.has("Won by " + (you - red)), "the result is not seen here"); return said.has("Your biggest win!"); };
  };
  const wins = await at("biggest", knows); assert.deepEqual([[21, 0], [21, 15], [22, 0], [22, 0], [23, 0]].map(q => wins(...q)), [false, false, true, false, true]);
  // A phone from the time when each Red had a number of its own.
  const old = await at("biggest-old", ["lab:progress:doublecross", JSON.stringify({ cut: 1, v: 1, scars: 3, best: [21, 4, 0, 2, 0, 0, 0] })], ["lab:level:doublecross", "4"]); assert.deepEqual([[21, 15], [21, 0], [22, 0]].map(q => old(...q)), [false, false, true]);
  const none = await at("biggest-none", ["lab:progress:doublecross", JSON.stringify({ cut: 1, v: 1, best: [] })]); assert.deepEqual([[21, 15], [21, 14]].map(q => none(...q)), [false, true]);
});

test("at the end Restart is away, for Again stands on the water, and that the scars were told is kept", async () => {
  const disk = phone(knows), it = await open("away", disk), away = () => it.page.find("#again").classList.contains("away"), told = () => [...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).told).some(q => q === 1);
  assert.equal(away(), false); it.end(3, 21); assert.equal(away(), true); assert.equal(told(), false, "a loss gives no scar");
  it.page.down(195, 450); it.run(50); assert.equal(away(), false, "Restart is missing in the match"); it.page.up(195, 450); it.page.playing.s.score = [21, 3]; it.run(400); assert.equal(told(), true);
  it.page.again(); it.run(50); assert.equal(away(), false); assert.ok(!it.page.playing.s.over, "a key no longer starts a match");
});

test("Red gets a scar for each Red that was beaten or left out, also for the last one, and keeps them all", async () => {
  const at = async (name, ...rows) => { const disk = phone(knows, ...rows), it = await open(name, disk); return (...score) => { it.end(...score); return Math.max(...[...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).scars ?? 0)); }; };
  const first = await at("scars"); assert.equal(first(21, 12), 1); assert.equal(first(21, 5), 3, "a clear win leaves one out"); assert.equal(first(3, 21), 3); assert.equal(first(3, 21), 3, "a loss took one away"); assert.equal(first(3, 21), 3, "the easier Red has fewer"); assert.equal(first(21, 12), 3, "the same Red twice"); assert.equal(first(21, 12), 4);
  const last = await at("scars-last", ["lab:level:doublecross", "7"], ["lab:progress:doublecross:evening", JSON.stringify({ open: 1, on: 0, v: 1 })]); assert.equal(last(3, 21), 6, "who was there already has them"); assert.equal(last(21, 12), 7); assert.equal(last(21, 2), 7);
});

test("after a loss Red is half a step easier, and the strength goes into the recording", async () => {
  const it = await open("easier", phone(knows, ["lab:level:doublecross", "4"])), { recording } = await import("./page.mjs?easier"), now = () => { assert.equal(recording().force, it.page.playing.s.force); return it.page.playing.s.force; };
  const goes = (...score) => { it.end(...score); it.page.again(); return now(); }; assert.equal(now(), station(4)); assert.equal(goes(3, 21), station(4, 1)); assert.equal(goes(3, 21), station(3)); assert.equal(goes(3, 21), station(3, 1)); assert.equal(goes(21, 12), station(4));
  const fixed = await open("easier-fixed", phone(), { search: "?seed=5&quiet&level=5" }); fixed.end(3, 21); fixed.page.again(); assert.equal(fixed.page.playing.s.force, station(5));
});

// A match in which Red comes to lead by so many, and nobody ends it.
const behind = (it, by) => { it.page.down(195, 450); it.page.up(195, 450); it.run(100); const { s } = it.page.playing; assert.ok(s.tick && !s.over, "no match"); s.score = [2, 2 + by]; it.run(50); assert.ok(!s.over); return s; };
test("a match left with Red far ahead makes the next Red half a step easier, and is not counted as a loss or a match", async () => {
  const at = async (name, disk = phone(knows, ["lab:level:doublecross", "4"])) => ({ disk, ...await open("left-" + name, disk) }), force = it => it.page.playing.s.force, mine = ({ disk }, end = "progress:doublecross") => JSON.parse([...disk.kept].findLast(([k]) => k.endsWith(end))?.[1] ?? "{}"), later = (it, name) => at(name, it.disk);
  const one = await at("far"); assert.equal(force(one), station(4)); behind(one, BEHIND); const two = await later(one, "far-later"); assert.deepEqual([two.page.playing.s.level, force(two)], [4, station(4, 1)]); assert.deepEqual([mine(two).lost, mine(two).scars, mine(two, "doublecross:rank").played ?? 0], [0, 0, 0]);
  two.end(3, 21); two.page.again(); assert.deepEqual([two.page.playing.s.level, force(two)], [4, station(4, 1)], "the match that was left counts as a loss"); two.end(3, 21); two.page.again(); assert.equal(force(two), station(3));
  const near = await at("near"); behind(near, BEHIND - 1); assert.equal(force(await later(near, "near-later")), station(4), "Red was not far ahead");
  const back = await at("back"); behind(back, BEHIND); behind(back, 1); assert.equal(force(await later(back, "back-later")), station(4), "it was even again");
  const won = await at("won"); behind(won, BEHIND); won.end(21, 12); won.page.again(); assert.equal(force(won), station(5), "the match went on and was won"); assert.equal(force(await later(won, "won-later")), station(5));
  const again = await at("again"); behind(again, BEHIND); again.page.again(); assert.equal(force(again), station(4, 1)); behind(again, 0); again.page.again(); assert.equal(force(again), station(4, 1), "it is as easy until a match has its end, as after a loss"); behind(again, BEHIND); behind(again, 0); again.page.again(); assert.equal(force(again), station(4, 1), "it was far behind and even again, and that took the ease of the match before"); again.end(21, 12); again.page.again(); assert.equal(force(again), station(5));
});
test("a match left in an evening with Red far ahead makes only the next evening easier", async () => {
  const disk = top(["lab:" + EVE, JSON.stringify({ open: 1, on: 1, at: 6, lost: 0, best: 0, v: 1 })]), it = await open("left-evening", disk), plain = JSON.stringify(others(disk)), full = it.page.playing.s.force; assert.ok(loyal(it)); behind(it, BEHIND);
  const next = await open("left-evening-later", disk); assert.ok(loyal(next)); assert.equal(next.page.playing.s.level, 6); assert.ok(next.page.playing.s.force < full); assert.equal(lies(disk, EVE).lost, 0); assert.equal(JSON.stringify(others(disk)), plain, "the plain game knows of it");
});

test("a page of the version before leaves the rank alone, and what a later one knows stays there", async () => {
  const disk = phone(knows), it = await open("both", disk), at = end => [...disk.kept.keys()].findLast(k => k.endsWith(end)), rank = () => JSON.parse(disk.kept.get(at("doublecross:rank"))).played; it.end(21, 12); it.end(21, 12); assert.equal(rank(), 2);
  const name = at("progress:doublecross"); disk.setItem(name, JSON.stringify({ lost: 1, cut: 1, v: 1, later: 7 })); it.end(3, 21); assert.equal(rank(), 3); assert.equal(JSON.parse(disk.kept.get(name)).later, 7);
});

test("in a page around it that was opened before the release, the match is the one that such a page writes down", async () => {
  const { shelfOf } = await import("../../kit/shelf.mjs"), { mark } = await import("../../kit/session.mjs"), { GAMES } = await import("../games.mjs"), rules = await GAMES.doublecross.load();
  try { for (const before of [true, false]) {
    const keep = new Map([["level:doublecross", 6], ["progress:doublecross", { cut: 1, v: 1 }]]), shelf = shelfOf(keep); if (before) delete shelf.asks;
    const { page, run } = await open("around" + before, phone(), { parent: { shelf } }), { recording } = await import("./page.mjs?around" + before), { s } = page.playing; assert.equal(s.force, before ? undefined : station(6));
    page.down(195, 450); for (let i = 0; i < 90; i++) { page.move(195 + 60 * Math.sin(i / 9), 450 - 60 * Math.cos(i / 9)); run(50); } page.up(195, 450); run(500);
    // The page of that time looked only at these three.
    const tune = before ? { snap: 1, level: s.level, shy: +s.shy } : page.playing.tune(), { log, ticks } = { log: unpack(recording().logs[0]), ticks: s.tick }, it = GAMES.doublecross.begin(rules, recording().seed, tune); let at = 0; assert.ok(ticks > 400 && log.length > 80);
    while (it.s.tick < ticks) { const due = []; while (at < log.length && log[at][0] <= it.s.tick) due.push(log[at++].slice(1)); it.step(due); } assert.equal(mark(it.s), mark(s), before ? "an old page around" : "a new page around");
  } } finally { delete globalThis.parent; }
});

test("an address that names a level always plays that one and keeps nothing", async () => {
  const disk = phone(["lab:level:doublecross", "3"]), it = await open("fixed", disk, { search: "?seed=5&quiet&level=5" }), before = [...disk.kept];
  assert.deepEqual([[21, 0], [0, 21], [0, 21]].map(q => it.end(...q)), [5, 5, 5]); assert.deepEqual([...disk.kept], before);
});

test("Red breaks no line of somebody who has never broken one, and the first break is remembered", async () => {
  const disk = phone(), { page, run } = await open("shy", disk); assert.equal(page.playing.s.shy, true);
  page.down(195, 450); run(50); const { s } = page.playing, [me, red] = s.needles;
  // Red has a long line across the way of this swimmer.
  const y = me.y - 60, end = me.x + 110; red.wake = Array.from({ length: 91 }, (_, i) => ({ x: end - 360 + i * 4, y, d: i * 4 })); Object.assign(red, { x: end, y, tx: end, ty: y });
  for (let i = 0; i < 40 && !s.broke; i++) { page.move(me.x, me.y - 90); run(17); }
  assert.ok(s.broke, "nothing broke"); page.up(me.x, me.y); run(400); page.again(); assert.equal(page.playing.s.shy, false);
  assert.equal((await open("shy-later", disk)).page.playing.s.shy, false);
});

test("the first visit: a ring, then a cut whose fish stay free, and after that Red may cut too", async () => {
  const disk = phone(), { page, run } = await open("teach", disk, { newcomer: true }), { picture } = await import("./page.mjs?teach"), { path } = await import("./first.mjs"), told = page.playing.lesson, right = () => told.filter(r => r.what === "right").length;
  const does = cut => { // What the hand has shown, by a finger. The practice sea is told by its lines: the match itself waits outside.
    run(3200); page.down(200); page.up(200); // The first touch puts the hand away.
    const s = { ...picture(), cut }, way = path(s); let last = way[0], t = 0; page.down(last.x, last.y); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100);
  };
  does(false); assert.equal(right(), 1, told.map(r => r.what).join()); run(1700); assert.ok([...picture().whose.values()].filter(side => side === 1).length > 2, "Red has fish to lose"); assert.equal(page.playing.s.shy, true);
  does(true); assert.equal(right(), 2, told.map(r => r.what).join()); for (let i = 0; i < 12; i++) { run(100); if (told.at(-1).what === "right") assert.equal(picture().whose.size, 0, "a fish that went free is somebody's again"); }
  run(3000); assert.equal(told.filter(r => r.what === "done").length, 1); assert.equal(page.playing.s.shy, false); assert.ok([...disk.kept].some(([k, v]) => k.endsWith("progress:doublecross") && JSON.parse(v).cut === 1));
});

// The name of the game over the water. Its letters are drawn, not written, and the body says when they are there: "opens".
const named = page => !!page.playing && document.body.classList.contains("opens");
test("a touch at any moment of the name starts the match in that very step, and its recording plays to the same end", async () => {
  const { mark } = await import("../../kit/session.mjs"), { GAMES } = await import("../games.mjs"), rules = await GAMES.doublecross.load();
  for (const more of [{}, { matchMedia: () => ({ matches: true, addEventListener() {} }) }]) for (let at = 0; at < 4400; at += at < 1700 ? 190 : 530) {
    const key = "name" + at + Object.keys(more), { page, run } = await open(key, phone(knows), more), { recording } = await import("./page.mjs?" + key), { s } = page.playing; run(at); assert.ok(named(page), "no name at " + at); assert.equal(s.tick, 0);
    page.down(195, 450); run(17); assert.ok(s.tick > 0, "the touch was not taken at " + at); for (let i = 0; i < 40; i++) { page.move(195 + 60 * Math.sin(i / 9), 450 - 60 * Math.cos(i / 9)); run(17); } page.up(195, 450); run(100);
    const log = unpack(recording().logs[0]), it = GAMES.doublecross.begin(rules, recording().seed, page.playing.tune()); let i = 0; assert.deepEqual([log.length, ...log[0]], [42, 0, "d", 195, 450]); assert.ok(!named(page), "the name stays");
    while (it.s.tick < s.tick) { const due = []; while (i < log.length && log[i][0] <= it.s.tick) due.push(log[i++].slice(1)); it.step(due); } assert.equal(mark(it.s), mark(s), "another match at " + at);
  }
});

// Every glass that the lesson is looked at on (../../lesson-words.test.mjs), and how big "You" is there before it is made smaller.
const GLASSES = [[390, 664], [320, 568], [844, 390], [300, 533], [320, 460], [360, 640], [430, 800]], WORD = { offsetWidth: 48, offsetHeight: 29 };
// The command and Skip as big as they are, for the made-up glass takes each thing for as big as itself.
const lay = (page, wide, high) => {
  page.find("#how").getBoundingClientRect = () => ({ left: wide / 2 - 35, right: wide / 2 + 35, top: high - 50, bottom: high });
  Object.defineProperties(page.made.find(q => q.tagName === "B"), { offsetWidth: { value: 270 }, offsetHeight: { value: 42 }, offsetTop: { get() { const all = String(this.style.top).match(/[\d.]+(?=px)/g); return all ? Math.min(...all.map(Number)) : high * .17; } } });
};
// What stands on the glass of the lesson now: the hand, how far it is down, and everything else that is drawn there.
const glass = page => {
  const seen = q => q.style.display !== "none", root = page.made.find(q => q.className === "lesson"), hand = page.made.find(q => q.innerHTML?.includes?.("hand-palm")), part = name => hand.querySelector(".hand-" + name);
  if (!root || !seen(root)) return { hand: false, down: false, drawn: [] };
  const on = seen(hand) && +hand.style.opacity > 0, drawn = page.made.filter(q => /^(polyline|polygon|circle|path)$/i.test(q.tagName) && seen(q)).map(q => q.tagName);
  for (const name of ["spark", "tap"]) if (on && seen(part(name))) drawn.push(name); if (page.made.some(q => q.textContent === "You" && q.className !== "who" && seen(q))) drawn.push("You");
  return { hand: on, down: on && +part("hold").style.opacity > .9, drawn };
};
test("the first lesson shows one thing at a time: the name, the words, \"You\", the hand, its way, the closed ring, the lift, and then the fish leave", async () => {
  const { page, run } = await open("one-thing", phone(), { newcomer: true }), { picture } = await import("./page.mjs?one-thing"), start = page.playing.s, at = {}, x = start.needles[0].x; let you = null;
  const hand = () => page.made.find(q => q.innerHTML?.includes?.("hand-palm")).querySelector(".hand-palm").style.transform.match(/scale\((.+)\)/)[1];
  Object.assign(page.made.find(q => q.textContent === "You" && q.className !== "who"), WORD);
  lay(page, innerWidth, innerHeight);
  for (let ms = 500; ms < 4600; ms += 1000 / 60) {
    const now = glass(page), has = (key, is) => { if (is) at[key] ??= ms; }, rest = now.drawn.filter(q => q !== "You"); has("words", words(page)); has("hand", now.hand);
    if (now.drawn.includes("You") && +page.made.find(q => q.textContent === "You" && q.className !== "who").style.opacity > 0) { at.you ??= ms; you = ms; }
    assert.ok(!rest.length || rest.every(q => q === "POLYLINE"), "beside the hand at " + ms + ": " + rest); has("down", now.down); has("ring", rest.length); has("moves", picture().needles[0].x > x + 1); has("up", at.down && !now.down); has("high", at.up && hand() > 1.19); run(1);
  }
  const order = [at.words, at.you, at.hand, at.down, you, at.moves, at.ring, at.up, at.high, at.ring + 500]; assert.ok(order.every(q => q), JSON.stringify([at, you]));
  assert.ok(order.every((q, i) => !i || q >= order[i - 1] - (i === 9 ? 0 : -1)), "not one after the other: " + order.map(Math.round)); assert.ok(at.words >= 1390 && at.you - at.words > 300 && at.hand - at.you > 700, "too close together: " + order.map(Math.round)); assert.equal(start.tick, 0);
  // The ring stands for half a second before its fish swim off (SHUT in ./scene.mjs).
  const { path, practice, follow } = await import("./first.mjs"), { step } = await import("./rules.mjs"), { follower } = await import("../../kit/lesson.mjs");
  for (const uses of [0, 1]) for (const seed of [1, 7, 7920]) { const s = practice(seed, {}, uses), next = follower(path(s)); let off = null, done = null, moves = null, pulls = null; const x = s.needles[0].x, y = s.needles[0].y;
    for (let i = 1; i < 400 && (off === null || done === null); i++) { const rows = next(); if (rows.some(q => q[0] === "u")) off = i; if (rows.some(q => Math.hypot(q[1] - x, q[2] - y) > 8)) pulls ??= i; step(s, [follow(s, rows.map(([k, x, y]) => ({ down: k !== "u", x, y })))]); if (Math.hypot(s.needles[0].x - x, s.needles[0].y - y) > .5) moves ??= i; if (s.events.some(e => uses ? e.kind === "snap" && !e.by : e.kind === "loop" && e.catch.length)) done ??= i; }
    assert.ok(done && off && (uses || off < done + 60), "the fish leave at " + (done + 60) + ", and the finger at " + off); assert.ok(moves - pulls < 6, "it answers after " + (moves - pulls)); }
});

test("no fish is nearer to the word \"You\" than the swimmer that it names, on every glass", async t => {
  const was = [innerWidth, innerHeight]; t.after(() => { [globalThis.innerWidth, globalThis.innerHeight] = was; });
  for (const [wide, high] of GLASSES) for (const seed of [1, 7, 33]) {
    let clock = 0; const page = await openPage(new URL(`./page.mjs?you${wide}x${high}s${seed}`, import.meta.url).href, { newcomer: true, search: `?seed=${seed}&quiet`, performance: { now: () => clock }, localStorage: phone(), innerWidth: wide, innerHeight: high }), { picture } = await import(`./page.mjs?you${wide}x${high}s${seed}`);
    const width = Math.min(wide, high * 400 / 760), unit = width / 400, left = (wide - width) / 2, top = (high - 760 * unit) / 2; page.find("canvas").getBoundingClientRect = () => ({ left, top, width, height: 760 * unit });
    let seen = 0; for (let i = 0; i < 260; i++) {
      clock += 1000 / 60; page.frame(); const it = page.made.find(q => q.textContent === "You" && q.className !== "who"); if (!it) continue; if (it.offsetWidth !== WORD.offsetWidth) lay(page, wide, high); Object.assign(it, WORD); if (it.style.display === "none" || !(+it.style.opacity > .5)) continue; seen++;
      const [, x, y] = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(it.style.transform).map(Number), size = +(/scale\(([\d.]+)\)/.exec(it.style.transform)?.[1] ?? 1), w = WORD.offsetWidth * size / 2, h = WORD.offsetHeight * size * .36, s = picture(), [me, red] = s.needles;
      const far = p => Math.hypot(Math.max(0, Math.abs(left + p.x * unit - x) - w), Math.max(0, Math.abs(top + p.y * unit - y) - h)) / unit, along = n => [0, 10, 20, 30, 40].map(d => ({ x: n.x - d * Math.cos(n.angle), y: n.y - d * Math.sin(n.angle) }));
      const mine = Math.min(...along(me).map(far)), other = Math.min(...[...s.fish, ...along(red)].map(far)); assert.ok(mine < 26 && mine < other, `at ${wide}x${high}, sea ${seed}: ${mine.toFixed(1)} to the swimmer and ${other.toFixed(1)} to another fish`);
    }
    assert.ok(seen > 30, `"You" was not there at ${wide}x${high}, sea ${seed}`);
  }
});

test("whoever knows the game and opens it again sees the same hand twice over the match that waits, and nothing of it counts", async () => {
  const disk = phone(knows), { page, run } = await open("again-hand", disk), { picture, recording } = await import("./page.mjs?again-hand"), { s } = page.playing, before = JSON.stringify(s), kept = JSON.stringify([...disk.kept]); let times = 0, was = false, swam = 0, first = null;
  for (let ms = 500; ms < 14000; ms += 50) { const now = glass(page), it = picture(); assert.ok(now.drawn.every(q => q === "POLYLINE") && (!now.drawn.length || swam > 25), "beside the hand at " + ms + ": " + now.drawn); if (now.hand && !was) { times++; first ??= ms; } was = now.hand; swam = Math.max(swam, it.needles[0].x - s.needles[0].x); assert.deepEqual(it.score, [0, 0]); assert.equal(it.t, 0); assert.ok(it.needles[1].x === s.needles[1].x, "Red woke"); run(50); }
  assert.equal(times, 2); assert.ok(first >= 1390, "it came over the name, at " + first); assert.ok(swam > 40, "nobody swam"); assert.ok(!was); assert.equal(JSON.stringify(s), before); assert.equal(page.playing.s, s); assert.equal(page.playing.lesson.length, 0, "it was told"); assert.equal(JSON.stringify([...disk.kept]), kept); assert.equal(recording().ticks, 0);
});

test("the name comes when the game is opened, not before the next match, and a button sends it away, too", async () => {
  const { page, run, end } = await open("name-once", phone(knows)); run(20000); assert.ok(named(page), "it left by itself"); end(3, 21); assert.ok(!named(page)); page.again(); run(300); assert.ok(!page.playing.s.tick && !named(page), "it came before the next match");
  assert.equal(document.title, NAME);
  const other = await open("name-lost", phone(knows)); assert.ok(named(other.page)); for (const f of other.page.find("canvas").told.webglcontextlost) f(); other.run(100); assert.ok(named(other.page), "it left with the graphics card"); other.end(3, 21); assert.ok(!named(other.page));
});

test("on the first visit the name comes before every word, and the touch that sends it away already counts in the lesson", async () => {
  const { page, run } = await open("name-first", phone(), { newcomer: true }), { path } = await import("./first.mjs"), { picture } = await import("./page.mjs?name-first"), told = page.playing.lesson, what = () => told.map(r => r.what).join(); run(3000); assert.ok(named(page)); assert.equal(what(), "begin,hand", "the hand is there below it");
  const way = path(picture()); let last = way[0], t = 0; page.down(last.x, last.y); assert.equal(what(), "begin,hand,touch"); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100); assert.equal(what(), "begin,hand,touch,right"); assert.ok(!named(page)); assert.equal(page.playing.log.length, 0);
  // What hides the words is one line of the page's own style.
  assert.match(await readFile(new URL("./index.html", import.meta.url), "utf8"), /\.opens:not\(\.stands\) \.lesson b \{ visibility: hidden \}/);
});

// The words as they are seen, and how far down they stand.
const words = page => { const it = page.made.find(q => q.tagName === "B"), is = document.body.classList; return !it || it.style.display === "none" || is.contains("opens") && !is.contains("stands") ? null : { text: it.textContent, top: it.style.top }; };
test("whoever only watches reads what the hand does, below the name and only once that stands", async () => {
  for (const [key, disk, more] of [["words-new", phone(), { newcomer: true }], ["words-back", phone(knows), {}]]) {
    const { page, run } = await open(key, disk, more), top = parseFloat; let first = null; const said = new Set();
    for (let ms = 500; ms < 9000; ms += 1000 / 60) { const now = words(page); if (now) { first ??= ms; said.add(now.text); assert.ok(top(/[\d.]+/.exec(now.top)?.[0]) >= 590, "they stand at " + now.top); assert.ok(named(page)); } if (glass(page).hand) assert.ok(now, "the hand has no words at " + ms); run(1); }
    assert.ok(first >= 1390 && first < 1600, "they came at " + first); assert.ok(said.has("Cross your trail!"), [...said].join());
    page.down(195, 450); run(17); assert.equal(words(page), null, "they jump while the name leaves"); run(500); const now = words(page); if (more.newcomer) assert.equal(now?.top, "");
  }
});
test("a tap before the first picture does not use up the name in the first lesson, and begins a match as in every game", async () => {
  for (const newcomer of [true, false]) {
    const waits = []; let hold = true, at = 0; const page = await openPage(new URL("./page.mjs?tap-early" + newcomer, import.meta.url).href, { newcomer, localStorage: newcomer ? phone() : phone(knows), requestAnimationFrame: f => { if (hold) waits.push(f); else requestIdleCallback(() => f(at += 1000 / 60)); } });
    assert.ok(!named(page)); page.down(195, 450); page.up(195, 450); hold = false; for (const f of waits.splice(0)) f(at += 1000 / 60); for (let i = 0; i < 100; i++) page.frame();
    assert.equal(named(page), newcomer); assert.equal(page.playing.log.length, newcomer ? 0 : 2); assert.equal(page.playing.s.tick > 0, !newcomer);
    if (newcomer) { page.down(195, 450); for (let i = 0; i < 30; i++) page.frame(); assert.ok(!named(page), "it stays after a touch that saw it"); }
  }
});

test("in the match Red wears the scars that the end counts, also when two losses have made it easier", async () => {
  const disk = phone(["lab:progress:doublecross", JSON.stringify({ cut: 1, v: 1, scars: 5 })], ["lab:level:doublecross", "3"]), it = await open("scars-worn", disk), canvas = it.page.find("canvas"), g = canvas.getContext("2d"); let worn = 0; g.stroke = () => { worn += g.strokeStyle === "#3b0712"; }; for (const f of canvas.told.webglcontextlost ?? []) f();
  const count = () => { worn = 0; it.page.frame(); return worn; }; assert.equal(count(), 5); it.end(3, 21); it.end(3, 21); it.page.again(); assert.equal(it.page.playing.s.level, 2); assert.equal(count(), 5, "a scar has healed"); const { recording } = await import("./page.mjs?scars-worn"); assert.ok(!("scars" in recording()) && !("scars" in it.page.playing.s) && !("scars" in it.page.playing.tune()));
});

test("whoever plays a whole match without any cut sees Red's before the second one, and that match waits for a touch", async () => {
  const disk = phone(), { page, run, end } = await open("second", disk), told = page.playing.lesson; end(3, 21);
  page.down(195, 450); page.up(195, 450); const { s } = page.playing; assert.ok(!s.over && s.shy, "it counts before it was shown"); const words = new Set();
  for (let i = 0; i < 60; i++) { run(100); for (const q of page.made) if (q.style.display !== "none" && /Red/.test(q.textContent)) words.add(q.textContent); }
  assert.ok(words.has("Red cuts too!") && words.has("Red cut your line!"), [...words].join()); assert.equal(s.tick, 0, "the match ran under it"); assert.equal(s.shy, false); assert.equal(told.length, 0);
  page.down(195, 450); run(100); assert.ok(page.playing.s === s && s.tick > 0); page.up(195, 450); s.score = [3, 21]; run(1100);
  page.down(195, 450); run(100); assert.ok(page.playing.s !== s && page.playing.s.tick > 0, "the third match waited too"); page.up(195, 450);
  // The button for another match shows it as well, and half way through a match it does not.
  const other = await open("second-button", phone()); other.end(3, 21); other.page.again(); const waits = other.page.playing.s; assert.equal(waits.shy, true); other.run(6000); assert.equal(waits.shy, false);
  // Whoever goes on before the cut comes has not seen it. Red still cuts nothing, and it is shown after that match.
  const hasty = await open("second-hasty", phone()); hasty.end(3, 21); hasty.page.again(); hasty.run(300); hasty.end(3, 21); assert.equal(hasty.page.playing.s.shy, true); hasty.page.again(); assert.equal(hasty.page.playing.s.shy, true, "it counts although it was never seen"); hasty.run(6000); assert.equal(hasty.page.playing.s.shy, false);
  // It is asked of nobody more than twice, on this visit or the next. After that a touch begins the match at once, and Red still cuts nothing.
  const always = phone(), again = []; for (const visit of ["always", "always-later"]) { const it = await open(visit, always); for (let i = 0; i < 3; i++) { it.end(3, 21); it.page.down(195, 450); it.page.up(195, 450); it.run(100); again.push(!it.page.playing.s.tick); assert.equal(it.page.playing.s.shy, true); } } assert.deepEqual(again, [true, true, false, false, false, false]);
  const half = await open("second-half", phone()); half.page.down(195, 450); half.run(100); half.page.up(195, 450); half.page.again(); assert.equal(half.page.playing.s.shy, true);
});

test("a cut never goes without a word, a crossing of a thread says where to cut if any of it burns, and a warning ends with the danger", async () => {
  const { page, run } = await open("words", phone(knows, ["lab:why:doublecross:holds", "2"])), said = () => page.made.filter(q => q.style.display !== "none" && q.isConnected !== false).map(q => q.textContent), lay = (y, back, n = 91) => { const { s } = page.playing, [me, red] = s.needles, end = me.x + back; red.wake = Array.from({ length: n }, (_, i) => ({ x: end - 4 * (n - 1) + i * 4, y, d: i * 4 })); Object.assign(red, { x: end, y, tx: end, ty: y, still: 0 }); s.cpu.plan = s.cpu.eye = null; s.cpu.until = 1e9; s.cpu.route = []; };
  page.down(195, 450); run(50); const { s } = page.playing, [me] = s.needles, all = [];
  const across = (back, kind, n) => { Object.assign(me, { x: 200, y: 500, tx: 200, ty: 500 }); me.wake = [{ x: 200, y: 501, d: 0 }, { x: 200, y: 500, d: 1 }]; page.move(195, 450); run(17); lay(470, back, n); let seen = false; const old = s.fish; s.fish = []; for (let i = 1; i < 40 && !seen; i++) { page.move(195, 450 - i * 4); run(17); seen = s.events.some(e => e.kind === kind); } s.fish = old; run(300); all.push(said()); run(3000 / 20); page.move(195, 450); };
  for (let i = 0; i < 4; i++) across(110, "snap");
  const words = page.playing.lesson; assert.ok(all.slice(0, 3).every(q => q.includes("You cut Red's line!")), JSON.stringify(all)); assert.ok(all[3].includes("Cut!"), all[3].join()); assert.ok(words);
  for (let i = 0; i < 3; i++) across(30, "hold", 60); assert.ok(all.slice(4).every(q => !q.some(it => /glow/.test(it))), "nothing burns on so short a line: " + JSON.stringify(all.slice(4)));
  across(30, "hold"); assert.ok(all[7].includes("Cut where it glows!"), "whoever read the older words twice reads these too: " + all[7].join()); page.up(195, 450);
  const { ideas } = await import("./first.mjs"), it = ideas.find(q => q.id === "close"), q = page.playing.s, { x, y } = q.needles[0]; assert.ok(!it.holds(q)); q.over = false;
  const ring = Array.from({ length: 58 }, (_, i) => ({ x: x + 56 * Math.cos(i / 10), y: y + 56 * Math.sin(i / 10), d: i * 5.6 })); q.fish = [{ id: 1, x, y, vx: 0, vy: 0 }]; Object.assign(q.needles[0], { wake: ring, x: ring.at(-1).x, y: ring.at(-1).y });
  q.cpu.plan = "look"; q.cpu.eye = { x: ring[30].x, y: ring[30].y, since: 0 }; assert.ok(it.when(q) && it.holds(q)); q.cpu.plan = "cut"; assert.ok(it.holds(q)); q.cpu.eye = { x: ring[30].x + 90, y: ring[30].y, since: 0 }; assert.ok(!it.holds(q), "Red looks at another place"); q.cpu.plan = q.cpu.eye = null; assert.ok(!it.holds(q));
});

test("whoever touches while the hand's cut is still seen to work is told that it is their turn", async () => {
  const { page, run } = await open("turn", phone(), { newcomer: true }), now = () => page.made.filter(q => q.style.display !== "none").map(q => q.textContent); let i = 0;
  while (!now().includes("Looped 4! +4") && i++ < 200) run(50); assert.ok(i < 200, "the hand never came"); page.down(200, 400); run(100); assert.ok(now().includes("Your turn!"), now().join()); run(1600); assert.ok(!now().includes("Your turn!")); page.up(200, 400);
});

test("\"Close it fast!\" is there while Red is after the ring, and gone as soon as that is closed", async () => {
  const { page, run } = await open("close", phone(knows, ["lab:level:doublecross", "7"])), says = () => page.made.find(q => q.className === "lesson")?.style.display !== "none" && page.made.some(q => q.style.display !== "none" && q.textContent === "Close it fast!"); let i = 0;
  // Three quarters of a wide ring around four fish, and Red right beside it: the strongest has the time to come.
  page.down(150, 450); run(50); const { s } = page.playing; s.force = MOST; const [me, red] = s.needles, at = a => ({ x: 200 + 85 * Math.cos(a), y: 400 + 85 * Math.sin(a) }), lie = (n, wake) => { const { x, y } = wake.at(-1); Object.assign(n, { wake, x, y, tx: x, ty: y }); };
  s.fish = [1, 2, 3, 4].map(id => ({ id, x: 185 + 6 * id, y: 400, vx: 0, vy: 0 })); lie(me, Array.from({ length: 93 }, (_, i) => ({ ...at(i / 20), d: i * 4.25 }))); lie(red, [{ x: 200, y: 506, d: 0 }, { x: 200, y: 505, d: 1 }]); s.inbox = [];
  while (!says() && i++ < 60) run(50); assert.ok(i < 60 && s.cpu.eye, "Red never came for it"); s.cpu.eye.since = 1e9; run(300); assert.ok(says());
  for (let x = 150, y = 450; i++ < 200 && !s.score[0]; ) { const far = Math.hypot(292 - me.tx, 408 - me.ty) || 1; x += 2 * (292 - me.tx) / far; y += 2 * (408 - me.ty) / far; page.move(x, y); run(17); } run(200); assert.ok(s.score[0] > 0, "it did not close"); assert.ok(!says(), "it is still said"); page.up(200, 452);
});

test("a touch counts from the first moment that \"Your turn!\" stands there, for the ring and for the cut", async () => {
  const { page, run } = await open("counts", phone(), { newcomer: true }), now = () => page.made.filter(q => q.style.display !== "none").map(q => q.textContent), { path } = await import("./first.mjs"), { picture } = await import("./page.mjs?counts"), told = page.playing.lesson, right = () => told.filter(r => r.what === "right");
  for (const cut of [false, true]) {
    let ms = 0; while (!now().includes("Your turn!") && ms < 12000) { run(50); ms += 50; } assert.ok(ms < 6000, "it came after " + ms + " ms"); const way = path({ ...picture(), cut }); let last = way[0], t = 0; page.down(last.x, last.y);
    for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100); assert.equal(right().length, 1 + cut, told.map(r => r.what).join()); run(1700);
  }
  assert.ok(right()[0].ms < 6000, "the first right move came after " + right()[0].ms + " ms");
});

test("while the rival is shown, a name is there only where its number is, too", async () => {
  // Here the score always stands 34 from the top, and the frame begins at 9 hundredths of the glass.
  for (const [height, there] of [[300, true], [760, false]]) {
    const { page, run, end } = await open("names" + height, phone(), { innerHeight: height }), shown = name => page.made.filter(q => q.className === name && q.style.display !== "none").length; assert.equal(shown("who"), 2);
    end(3, 21); page.down(195, 450); page.up(195, 450); let i = 0; while (!shown("frame") && i++ < 200) run(50); assert.ok(i < 200, "the rival was never shown"); run(100); assert.equal(shown("who"), there ? 2 : 0, "glass of " + height);
  }
});

test("a match begun by the button while Red's cut is shown is recorded with all its touches, after the first lesson and before the second match", async () => {
  const { createDesk } = await import("../desk.mjs"), { path } = await import("./first.mjs");
  for (const newcomer of [true, false]) {
    const name = "recorded" + newcomer, { page, run, end } = await open(name, phone(), { newcomer }), { picture } = await import("./page.mjs?" + name), keep = new Map(), starts = [];
    const desk = createDesk({ keep, recorder: { frame() {}, see(desk, what) { if (what === "start") starts.push(desk.match); } } }), goes = ms => { for (let i = 0; i < ms; i += 17) { run(17); desk.look(page.playing); } }; desk.open("doublecross", page.playing);
    if (newcomer) for (const cut of [false, true]) { goes(3200); page.down(200); page.up(200); const way = path({ ...picture(), cut }); let last = way[0], t = 0; page.down(last.x, last.y); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); goes(1800); }
    else { end(3, 21); desk.look(page.playing); page.down(195, 450); page.up(195, 450); }
    const shown = () => page.made.find(q => q.className === "lesson")?.style.display !== "none" && page.made.some(q => q.className === "frame" && q.style.display !== "none"), before = starts.length, waits = page.playing.s;
    let i = 0; while (!shown() && i++ < 400) goes(17); assert.ok(i < 400, "Red's cut was never shown"); goes(300); page.again(); desk.look(page.playing); goes(50); assert.ok(!shown());
    page.down(195, 450); page.move(205, 440); goes(100); page.move(215, 430); page.up(215, 430); goes(100); assert.equal(starts.length, before + 1, "nobody recorded it, " + (newcomer ? "after the first lesson" : "before the second match"));
    const { match } = desk; assert.equal(match.seed, waits.seed); assert.deepEqual(match.log.map(row => row[1]), ["d", "m", "m", "u"]); assert.equal(match.log, page.playing.log); assert.ok(match.s.tick > 0);
  }
});

const TAKE = "Cut Red's line,\ntake its red fish!";
test("an evening says its rule before the first touch, and a cut says whose fish they were", async () => {
  const { page, run } = await open("evening", phone(knows), { search: "?seed=5&level=4&evening=loyal" }), { picture } = await import("./page.mjs?evening"), says = () => page.made.filter(q => q.style.display !== "none" && q.isConnected !== false).map(q => q.textContent), said = new Set(), look = ms => { for (let i = 0; i < ms; i += 50) { run(50); for (const w of says()) said.add(w); } };
  run(4000); look(100); assert.ok(said.has("New water:\na cut takes the fish!") && !said.has(TAKE), [...said].join()); assert.deepEqual(page.playing.tune(), { snap: 2, level: 4, force: dusk.force({ at: 4, lost: 0 }), shy: 0, evening: 1 });
  page.down(195, 450); run(50); const { s } = page.playing, [me, red] = s.needles, all = s.fish.length, cx = me.x, cy = me.y - 110; assert.ok(!says().includes(TAKE), "Red has none yet"); said.clear();
  // Red is about to close a ring right above this swimmer, and has four fish in it.
  const ring = Array.from({ length: 80 }, (_, i) => { const a = Math.PI * 1.75 - i / 79 * 5; return { x: cx + 60 * Math.cos(a), y: cy + 60 * Math.sin(a) }; }), tail = Array.from({ length: 60 }, (_, i) => ({ x: ring[0].x + 240 - 4 * i, y: ring[0].y - 100 + 1.6 * i })), line = [...tail, ...ring]; let d = 0;
  red.wake = line.map((p, i) => ({ ...p, d: d += i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0 })); const end = red.wake.at(-1); Object.assign(red, { x: end.x, y: end.y, tx: end.x, ty: end.y }); s.fish.slice(0, 4).forEach((f, i) => Object.assign(f, { x: cx - 12 + 8 * i, y: cy - 10, vx: 0, vy: 0 }));
  for (let i = 0; i < 60 && !s.score[0]; i++) { page.move(me.x, me.y - 90); run(17); for (const w of says()) said.add(w); assert.deepEqual([...picture().whose], s.fish.filter(f => f.whose !== undefined).map(f => [f.id, f.whose]), "it shows other fish than a cut takes"); } assert.ok(s.score[0] >= 4, "nothing was taken"); assert.ok(said.has(TAKE), "nobody said that a cut would take them"); assert.equal(s.fish.length, all - s.score[0]); look(400);
  assert.ok(said.has("You took Red's fish!") && !said.has("You cut Red's line!"), [...said].join()); assert.ok(![...picture().whose.keys()].some(id => id < 4));
  const plain = await open("no-evening", phone(knows), { search: "?seed=5&level=4&evening=other" }); assert.equal(plain.page.playing.tune().evening, undefined);
});

// The door to the evenings. What lies on the phone says all of it: the evenings have a place of their own there.
const EVE = "progress:doublecross:evening", lies = (disk, end) => { const all = [...disk.kept].filter(([k]) => k.endsWith(end)); return all.length ? JSON.parse(all.at(-1)[1]) : null; }, others = disk => [...disk.kept].filter(([k]) => !k.endsWith(EVE) && !/why:doublecross:(loyal|take)$/.test(k)); // How often its rule was said is its own, too.
const says = it => it.page.made.filter(q => q.style.display !== "none" && q.isConnected !== false).map(q => q.textContent);
const top = (...rows) => phone(knows, ["lab:level:doublecross", "7"], ...rows), shown = it => !it.page.find("#water").classList.contains("away"), touch = it => { it.page.down(195, 450); it.page.up(195, 450); it.run(50); }, loyal = it => it.page.playing.s.evening === "loyal";
test("the seventh Red's last ring lets the violet out after a breath, and the next touch begins an evening, also on another day", async () => {
  const disk = top(), it = await open("door", disk); assert.ok(!shown(it) && !loyal(it)); assert.equal(it.end(21, 12), 7); // Three quarters of a second of the result have gone by in it.
  it.run(1900); assert.equal(lies(disk, EVE), null, "it does not wait for the last ring"); assert.ok(!shown(it)); it.run(500); assert.deepEqual(lies(disk, EVE), { open: 1, on: 1, at: dusk.FIRST, lost: 0, left: 0, best: 0, v: 1 }); assert.ok(!shown(it), "the pool comes too early"); it.run(1200); assert.ok(shown(it)); it.run(1000);
  touch(it); assert.ok(loyal(it) && it.page.playing.s.tick > 0); assert.ok(!shown(it), "the pool lies in the match"); assert.deepEqual([it.page.playing.s.level, it.page.playing.s.force], [4, dusk.force({ at: 4, lost: 0 })]);
  const later = await open("door-later", disk); assert.ok(loyal(later)); later.run(100); assert.ok(shown(later), "no way back before the first touch");
});

test("whoever goes on before the news was there to read finds it above the next match, which waits for one more touch", async () => {
  for (const [name, wait, all] of [["hasty", 300, true], ["ring", 2000, true], ["quick", 3000, false], ["pooled", 4300, false]]) {
    const disk = top(), it = await open("door-" + name, disk); it.end(21, 12); it.run(wait); touch(it); assert.ok(loyal(it) && !it.page.playing.s.tick, name + " did not wait"); assert.equal(lies(disk, EVE).on, 1); it.run(300);
    assert.ok(says(it).includes((all ? "All seven beaten!\n" : "") + "New water:\na cut takes the fish!"), name + ": " + says(it).join()); touch(it); assert.ok(loyal(it) && it.page.playing.s.tick > 0, name + " waits for ever"); it.page.playing.s.score = [21, 3]; it.run(6000); touch(it); assert.ok(it.page.playing.s.tick > 0, "the news came a second time");
  }
  const again = await open("door-again", top()); again.end(21, 12); again.page.again(); assert.ok(loyal(again) && !again.page.playing.s.tick); const pool = await open("door-back", top()); pool.end(21, 12); pool.run(4100); pool.page.find("#water").onclick({}); pool.run(100); touch(pool); assert.ok(!loyal(pool) && pool.page.playing.s.tick > 0, "the pool was not asked");
});

test("whoever beat the seventh Red before there was a violet sees it at the next win over any Red, and nobody sees it after a loss or with six scars", async () => {
  const old = phone(["lab:progress:doublecross", JSON.stringify({ cut: 1, scars: 7, told: 1, v: 1 })], ["lab:level:doublecross", "5"]), had = await open("door-old", old); had.end(3, 21); had.run(6000); assert.equal(lies(old, EVE), null, "a loss is no such moment"); touch(had); assert.ok(!loyal(had));
  had.page.playing.s.score = [21, 12]; had.run(400); had.run(6000); assert.equal(lies(old, EVE).open, 1); touch(had); assert.ok(loyal(had) && had.page.playing.s.tick > 0);
  const none = top(), early = await open("door-early", none); early.end(3, 21); early.run(6000); assert.equal(lies(none, EVE), null, "six scars are enough"); assert.ok(!shown(early));
});

test("the pool changes the water and starts nothing, at the end and before the first touch, and the phone keeps the last one", async () => {
  const disk = top([ "lab:" + EVE, JSON.stringify({ open: 1, on: 0, at: 5, lost: 0, best: 3, v: 1 })]), it = await open("pool", disk), pool = it.page.find("#water"), press = () => { it.page.frame(); pool.onclick({}); it.run(1500); }, says = () => it.page.made.filter(q => q.style.display !== "none" && q.isConnected !== false).map(q => q.textContent);
  const canvas = it.page.find("canvas"), card = () => { const said = []; canvas.getContext("2d").fillText = text => said.push(text); it.page.frame(); return said; }, level = () => card().some(text => /^(Level|Violet)/.test(text)); for (const f of canvas.told.webglcontextlost ?? []) f();
  it.run(100); assert.ok(shown(it) && !loyal(it)); assert.notEqual(pool.facts["aria-pressed"], true);
  press(); assert.ok(loyal(it) && !it.page.playing.s.tick); assert.equal(it.page.playing.s.level, 5); assert.ok(says().includes("Violet water:\na cut takes the fish!"), says().join()); assert.equal(pool.facts["aria-pressed"], true); assert.equal(level(), false, "the name of the water stands there twice");
  press(); assert.ok(!loyal(it) && !it.page.playing.s.tick); assert.equal(it.page.playing.s.level, 7); assert.equal(pool.facts["aria-pressed"], false); assert.equal(level(), true); assert.ok(says().includes("Plain water:\na cut frees the fish."), says().join());
  it.end(3, 21); assert.ok(!shown(it)); pool.onclick({}); assert.equal(lies(disk, EVE).on, 0, "it can be touched before it is there"); it.run(1000); const { s } = it.page.playing; press(); assert.ok(it.page.playing.s === s && s.over, "it began a match"); assert.equal(lies(disk, EVE).on, 1); assert.ok(card().includes("Violet water:"), card().join()); press(); assert.ok(card().includes("Plain water:"), card().join()); press(); touch(it); assert.ok(loyal(it));
  assert.ok(loyal(await open("pool-later", disk)));
});

test("whoever has beaten all seven is shown neither the hand nor \"You\", in no water, and everybody else is", async () => {
  for (const [name, now, hand] of [["guided", null, true], ["guided-plain", { open: 1, on: 0 }, false], ["guided-violet", { open: 1, on: 1 }, false]]) {
    const it = await open(name, top(...(now ? [["lab:" + EVE, JSON.stringify({ ...now, at: 5, lost: 0, best: 3, v: 1 })]] : []))), seen = new Set(), look = () => { for (let i = 0; i < 80; i++) { it.run(100); const q = glass(it.page); if (q.hand) seen.add("hand"); for (const what of q.drawn) seen.add(what); } };
    look(); assert.equal(seen.has("hand"), hand, name + ": " + [...seen]); if (hand) continue; assert.deepEqual([...seen], [], name); assert.ok(shown(it), name); it.page.find("#water").onclick({}); look(); assert.deepEqual([...seen], [], name + ", the other water");
  }
});

test("an evening changes nothing of the plain game, and a plain match nothing of the evenings, where Red is never weaker than on the first one", async () => {
  const disk = top(["lab:" + EVE, JSON.stringify({ open: 1, on: 1, at: 4, lost: 0, best: 0, v: 1 })], ["lab:progress:doublecross", JSON.stringify({ cut: 1, scars: 7, told: 1, best: 9, lost: 1, v: 1 })], ["lab:progress:doublecross:rank", JSON.stringify({ played: 3, v: 1 })]), it = await open("apart", disk), before = JSON.stringify(others(disk));
  const goes = (...score) => { const { force } = it.page.playing.s, level = it.end(...score); assert.ok(loyal(it)); it.page.again(); return [level, force]; }, own = () => lies(disk, EVE), red = (at, lost = 0) => dusk.force({ at, lost });
  assert.deepEqual([[3, 21], [3, 21], [3, 21], [21, 12], [21, 2], [21, 21], [3, 21], [3, 21]].map(q => goes(...q)), [[4, red(4)], [4, red(4)], [4, red(4)], [4, red(4)], [5, red(5)], [6, red(6)], [6, red(6)], [6, red(6, 1)]]);
  assert.deepEqual([own().at, own().lost, own().best], [5, 0, 19]); assert.equal(JSON.stringify(others(disk)), before, "the plain game knows of it");
  it.page.frame(); it.page.find("#water").onclick({}); const mine = JSON.stringify(own()); it.run(100); assert.equal(it.page.playing.s.force, station(7, 1)); it.end(21, 0); it.run(4000); assert.equal(JSON.stringify(own()), mine, "the violet came a second time"); it.end(3, 21); assert.equal(JSON.stringify(own()), mine, "the evenings know of a plain match"); assert.equal(lies(disk, "progress:doublecross").best, 21);
});

test("a page around from before the evenings, and an address with a level, have neither violet nor pool", async () => {
  const { shelfOf } = await import("../../kit/shelf.mjs"), rows = [["level:doublecross", 7], ["progress:doublecross", { cut: 1, scars: 7, v: 1 }], [EVE, { open: 1, on: 1, v: 1 }]];
  for (const n of [3, 2]) try { const shelf = shelfOf(new Map(rows.slice(0, n))); delete shelf.asks; const it = await open("eve-around" + n, phone(), { parent: { shelf } }); it.run(100); assert.ok(!loyal(it) && !shown(it)); it.end(21, 3); it.run(4000); assert.ok(!shown(it)); touch(it); assert.ok(!loyal(it)); assert.notEqual(it.page.find("#water").facts["aria-pressed"], true, "the water of an older page turned violet"); } finally { delete globalThis.parent; }
  const it = await open("eve-fixed", phone(...rows.map(([k, v]) => ["lab:" + k, JSON.stringify(v)])), { search: "?seed=5&quiet&level=7" }); it.run(100); assert.ok(!loyal(it) && !shown(it)); it.end(21, 3); it.run(4000); assert.ok(!shown(it));
});
