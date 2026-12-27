// The first match of a game teaches it (kit/lesson.mjs). The hand must show a move that works, doing
// nothing must not, and nothing of it may reach the recording or change the match that follows.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openPage } from "./glass.mjs";
import { ages, along, createLesson, follower, halfway, moves, press } from "./kit/lesson.mjs";
import { foresee, share, spend } from "./kit/foresee.mjs";
import { keepIn } from "./kit/keep.mjs";
import { rolesOf } from "./kit/roles.mjs";
import { consentOf } from "./kit/consent.mjs";
import { shelfOf } from "./kit/shelf.mjs";
import { createDesk } from "./next/desk.mjs";
import { GAMES, look, rulesOf } from "./next/games.mjs";
import { mark } from "./kit/session.mjs";
import { createLab } from "./serve.mjs";

const kept = new Map(), phone = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) }, TICK = 1000 / 120, { pieceOk } = createRequire(import.meta.url)("../play-records.js");
const rules = folder => import("./next/" + folder + "/rules.mjs"), first = folder => import("./next/" + folder + "/first.mjs"), middle = () => ({ x: 200, y: 400, h: 760 });

// Follows the hand as somebody would who saw it once: from where it is shown, with fresh rows each time
// it starts again. Gives what the lesson answered, until it worked or the time was up.
function follow({ s, step, say, path, judge, rests }, { ticks = 1800, still = false, broken = null, once = false, tremble = 0 } = {}) {
  let how = press(), way = null, ms = 0, whole = 0, down = false, last = null, at = null; const heard = [];
  for (let i = 0; i < ticks; i++) {
    const due = []; if (!still) {
      if (!way) { way = path(s); ms = 0; if (way && tremble) way = [way[0], { ...way[0], ms: tremble }, ...way.slice(1)]; whole = (way ?? []).reduce((sum, p, i) => sum + (i ? p.ms : 0), 0); } const p = way && along(way, ms); ms += TICK; if (broken && p) { if (p.down) at ??= { x: p.x, y: p.y }; if (at && (p.down || broken === "holds")) Object.assign(p, at, { down: true }); }
      if (p?.down && ms < tremble) { p.x += Math.cos(i); p.y += Math.sin(i); } // Nobody holds a finger quite still.
      if (p) { if (p.down) { due.push([down ? "m" : "d", p.x, p.y]); if (!down) how = press(p.x, p.y); else moves(how, p.x, p.y); last = p; } else if (down) { due.push(["u", last.x, last.y]); how.up = 1; } down = !!p.down; }
      else if (down) { due.push(["u", last.x, last.y]); how.up = 1; down = false; } else if (way && ms > whole + 900) way = null;
    }
    if (!how.up && !how.pull && down && rests?.(s, how)) continue; // The sea waits, as on the page.
    step(due); ages(how);
    const words = say(s); assert.ok(!words || words.split(" ").length <= 4, words);
    const v = judge(s, how); if (v) { heard.push(v); if (v.yes || v.again) return { v, heard, i }; if (v.step) how = halfway(how); if (v.step && !once) way = null; if (v.no) how = press(); }
  }
  return { v: null, heard, i: ticks };
}

const LIGHT = { x: 172, y: 331 }; // Somewhere on the glass, as the light is.
const TAUGHT = {
  async doublecross() { const [r, f] = [await rules("double-cross"), await first("double-cross")]; return { least: .97, open(seed) { const s = f.practice(seed, {}); return { ...f, s, step(due) { r.step(s, [f.follow(s, due.map(([k, x, y]) => ({ down: k === "d" || k === "m", x, y })))]); f.wait(s); } }; } }; },
  async takeme() { const [r, f] = [await rules("take-me-with-you"), await first("take-me-with-you")]; return { least: .95, open(seed) { const s = f.practice(seed); return { ...f, path: s => f.path(s, middle), s, step(due) { f.asleep(s); r.step(s, due); } }; } }; },
  async byabreath() { const f = await first("by-a-breath"); return { least: .9, open(seed) { return { ...f, path: s => f.path(s, middle), ...f.practice(seed) }; } }; },
  async hitch() { const f = await first("hitch"), r = await GAMES.hitch.load(); return { least: .95, broken: "holds", open(seed) { return { ...f, path: s => f.path(s.seed, LIGHT), ...GAMES.hitch.begin(r, seed, { level: 1 }) }; } }; },
  async unfell() { const [r, f] = [await rules("unfell"), await first("unfell")]; return { least: .9, open(seed) { const s = f.practice(seed); return { ...f, s, step(due) { r.step(s, due); f.hurry(s); } }; } }; },
};

for (const id of Object.keys(TAUGHT)) test(id + ": whoever does what the hand shows is told that it worked, and whoever does nothing is not", async t => {
  const { least, open, broken = "rests" } = await TAUGHT[id](), all = Array.from({ length: +process.env.SEEDS || 24 }, (_, i) => 1 + i * 7919);
  const done = all.map(seed => follow(open(seed))), right = done.filter(q => q.v?.yes).length;
  // The hand goes its whole way in one, and then the picture shows what came of it before the hand starts again.
  const alone = all.filter(seed => follow(open(seed), { once: true }).heard[id === "takeme" || id === "hitch" ? 1 : 0]?.yes).length; assert.ok(alone >= least * all.length, id + ": the hand itself did it only " + alone + " times of " + all.length);
  t.diagnostic(id + ": " + right + " of " + all.length + " worked, " + [...new Set(done.flatMap(q => q.heard.map(v => v.yes ?? v.no ?? v.step)))].join(", ") + "; ticks " + done.map(q => q.i).sort((a, b) => a - b).filter((_, i, l) => i % 6 === 0).join(" "));
  assert.ok(right >= least * all.length, id + ": the move that is shown worked in only " + right + " of " + all.length);
  assert.ok(done.every(q => !q.v?.yes || q.v.x > -1e4 && q.v.y > -1e4), "a place for the answer");
  assert.ok(all.slice(0, 8).every(seed => !follow(open(seed), { still: true }).v?.yes), id + ": it worked for somebody who did nothing");
  // A hand that shows no move must fail here: it presses where it should and then rests. In Hitch letting go is the move, so there it holds on.
  const wrong = all.filter(seed => follow(open(seed), { broken }).v?.yes).length; assert.ok(wrong <= .1 * all.length, id + ": a hand that shows no move did it " + wrong + " times");
});

for (const id of Object.keys(TAUGHT)) test(id + ": a finger that rests and trembles before it pulls is not told that it was wrong", async () => {
  const { least, open } = await TAUGHT[id](), all = Array.from({ length: 24 }, (_, i) => 1 + i * 7919);
  for (const tremble of [500, 2000]) { const heard = all.map(seed => follow(open(seed), { tremble, once: true }).heard.filter(v => !v.step)[0]); assert.ok(heard.filter(v => v?.yes).length >= least * all.length, id + " after " + tremble + " ms: " + heard.map(v => v?.yes ?? v?.no)); }
});

for (const id of Object.keys(TAUGHT)) test(id + ": the first match is not recorded, can be skipped, and leaves the match that follows as it was", async () => {
  let clock = 0; const folder = GAMES[id].folder;
  const page = await openPage(new URL("./next/" + folder + "/" + "page.mjs?first", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; page.frame(); } }, { playing } = page, skip = document.querySelector("#how"), waiting = playing.s;
  // Long enough for the hand to play the move in its copy of the match.
  run(230); page.down(120); run(4); page.up(220); run(30);
  assert.deepEqual([playing.s === waiting, playing.s.tick, playing.log.length], [true, 0, 0], "the match that waits was touched");
  const told = playing.lesson; assert.deepEqual(told.slice(0, 2).map(r => r.what), ["begin", "hand"]); assert.ok(told.some(r => r.what === "touch")); assert.equal(skip.textContent, "Skip practice"); assert.ok(skip.getAttribute?.("aria-label")?.startsWith("Skip practice") ?? true);
  assert.ok(pieceOk({ v: 1, n: 0, phone: "0".repeat(16), visit: "0".repeat(16), events: told.map(r => [r.ms, "lesson", r]) }), "the site would not take what the lesson says");
  skip.onclick({}); run(2); assert.equal(told.at(-1).what, "skip"); assert.equal(skip.textContent, "?"); assert.equal(kept.get("lab:learnt:" + id), "1");
  if (id === "unfell") { page.down(120); page.up(120); run(200); } // There the first touch lets the star fall.
  page.down(120); run(4); page.up(220); run(20);
  const { s, log } = playing; assert.ok(log.length >= 2 && s.tick > 0, "the match does not take a touch"); assert.equal(s.seed, waiting.seed, "the sea changed");
  // The same finger under the rules alone gives the same match.
  const again = GAMES[id].begin(await GAMES[id].load(), s.seed, GAMES[id].tune(playing)), rows = log.slice();
  while (again.s.tick < s.tick) { const due = []; while (rows.length && rows[0][0] <= again.s.tick) due.push(rows.shift().slice(1)); again.step(due); }
  assert.deepEqual(again.s.score, s.score); assert.equal(again.s.tick, s.tick);
});

// Every page that has a lesson, also one that nobody has written yet, puts back the match that somebody came for.
const LESSONS = Object.keys(GAMES).filter(id => { const at = new URL("./next/" + GAMES[id].folder + "/", import.meta.url); return readdirSync(at).some(name => name.endsWith(".mjs") && /createLesson.*kit\/lesson\.mjs/.test(readFileSync(new URL(name, at), "utf8"))); });
for (const id of LESSONS) test(id + ": after the first match, tried twice, comes the match that waited: the same seed, level and players", async () => {
  assert.ok(TAUGHT[id], id + " has a lesson and nobody checks its hand"); const { folder } = GAMES[id]; let clock = 0, first = null;
  const clone = structuredClone, disk = new Map([["lab:level:" + id, "3"]]), page = await openPage(new URL("./next/" + folder + "/page.mjs?back", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, structuredClone: s => { if (s?.needles) first = s; return clone(s); }, localStorage: { getItem: k => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, v), removeItem: k => void disk.delete(k) } });
  const run = ms => { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); } }, { playing } = page, facts = ({ seed, level, pair }) => ({ seed, level, pair }), before = facts(playing.s), told = playing.lesson;
  run(3000); const game = (await TAUGHT[id]()).open(playing.s.seed); let way = null; for (let i = 0; i < 900 && !(way = game.path(game.s)); i++) game.step([]);
  const from = clock; let p = along(way, 0); page.down(p.x, p.y); let last = p; while ((p = along(way, clock - from))?.down) { page.move(p.x, p.y); last = p; run(16); } page.up(last.x, last.y);
  for (let i = 0; i < 20 && !told.some(q => q.what === "right" || q.what === "wrong"); i++) run(250); assert.ok(told.some(q => q.what === "right"), id + ": " + told.map(q => q.what + " " + (q.why ?? "")));
  // Restart begins the practice again, also when a second try has a sea of its own, and still the same match waits.
  const sign = /<\w+[^>]*data-sign="again"[^>]*>/.exec(readFileSync(new URL("./next/" + folder + "/index.html", import.meta.url), "utf8"))[0], restart = () => { const it = document.querySelector("#" + /id="(.+?)"/.exec(sign)[1]), begun = told.filter(q => q.what === "begin").length; it.onclick({ preventDefault() {}, stopPropagation() {}, timeStamp: 1e9 }); run(300); assert.equal(told.filter(q => q.what === "begin").length, begun + 1, id + ": Restart did not begin the practice again"); };
  if (told.at(-1).what === "right") { run(2500); if (told.at(-1).what !== "done") { restart(); restart(); } }
  // One loop in Double Cross can catch enough to end the match. Then the next one was another draw.
  if (id === "doublecross") first.over = true; else run(2500); if (told.at(-1).what !== "done") document.querySelector("#how").onclick({}); run(50); assert.ok(["skip", "done"].includes(told.at(-1).what));
  assert.deepEqual(facts(playing.s), before); assert.equal(playing.log.length, 0);
});

// The recording is checked by playing it again and comparing the whole match, so a page that notes something for its picture in there makes every recording worthless.
// Two older games have their page in index.html; still.test.mjs asks them the same in a browser.
for (const id of Object.keys(GAMES).filter(id => existsSync(new URL("./next/" + GAMES[id].folder + "/page.mjs", import.meta.url)))) test(id + ": the page leaves nothing of its own in the match, so the recording plays again to the same mark", async () => {
  let clock = 0; const { folder, own, tune } = GAMES[id], page = await openPage(new URL("./next/" + folder + "/page.mjs?mark", import.meta.url).href, { performance: { now: () => clock } }), run = ms => { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); } };
  run(500); for (let i = 0; i < 4; i++) { page.down(195, 450); run(120); page.move(230, 380); run(120); page.up(230, 380); run(600); }
  const { s, log, level } = page.playing, rows = own ? log.map(own).filter(Boolean) : log.slice(); assert.ok(s.tick > 100 && rows.length > 3, id + ": nobody played");
  assert.equal((await rulesOf(id)).replay(null, { seed: s.seed ?? 5, tune: tune({ s, level }), log: rows, ticks: s.tick }).record().mark, mark(look(s)));
});

test("unfell: somebody who came for a game for two gets it, without a first match against nobody", async () => {
  const page = await openPage(new URL("./next/unfell/page.mjs?two", import.meta.url).href, { newcomer: true, search: "?seed=5&quiet&pair", localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }); for (let i = 0; i < 30; i++) page.frame();
  assert.deepEqual([page.playing.s.pair, page.playing.lesson.length], [true, 0]);
});

// The second half of the first match: Red has nearly closed a loop, and whoever goes the hand's way breaks its line.
test("doublecross: whoever does what the hand shows cuts the line and is told, slowly too, and whoever does nothing is not", async () => {
  const [r, f] = [await rules("double-cross"), await first("double-cross")], open = seed => { const s = f.practice(seed, {}, 1), ring = r.SNAP; assert.ok(s.needles[1].wake.at(-1).d > ring.long + ring.fresh); return { ...f, s, step(due) { r.step(s, [f.follow(s, due.map(([k, x, y]) => ({ down: k === "d" || k === "m", x, y })))]); f.wait(s); } }; };
  for (let seed = 1; seed < 190000; seed += 7919) { const it = follow(open(seed), { once: true }); assert.ok(it.v?.yes?.startsWith("Cut!") && !it.heard.some(v => v.no), seed + " " + JSON.stringify(it.heard)); assert.ok(follow(open(seed), { tremble: 300 }).v?.yes); assert.equal(follow(open(seed), { still: true }).v, null); }
});

test("doublecross: a slow, careful loop catches, and a small curl far from every fish is not corrected", async () => {
  const [r, f] = [await rules("double-cross"), await first("double-cross")], seas = Array.from({ length: 20 }, (_, i) => 1 + i * 7919);
  const draw = (s, way, speed = 1) => { const next = follower(way.map(p => ({ ...p, ms: p.ms / speed }))), said = []; let how = press();
    for (let i = 0; i < 1800; i++) { const rows = next(); r.step(s, [f.follow(s, rows.map(([k, x, y]) => ({ down: k !== "u", x, y })))]); f.wait(s); if (rows[0]?.[0] === "u") how.up = 1; else if (how.up) how.up++; const v = f.judge(s, how); if (v) { said.push(v); if (v.yes) break; } } return said; };
  for (const speed of [.4, .6]) { const right = seas.filter(seed => { const s = f.practice(seed, {}); return draw(s, f.path(s), speed).at(-1)?.yes; }).length; assert.ok(right >= 18, `at ${speed} of the hand's speed only ${right} of ${seas.length} loops caught`); }
  const curl = seed => { const s = f.practice(seed, {}), n = s.needles[0], turn = i => ({ x: n.x + 14 * Math.cos(i / 2) - 14, y: n.y + 14 * Math.sin(i / 2), ms: i ? 40 : 0, down: i < 16 }); return s.fish.some(q => Math.hypot(q.x - n.x, q.y - n.y) < 90) ? [] : draw(s, Array.from({ length: 17 }, (_, i) => turn(i))).filter(v => v.no); };
  assert.ok(seas.every(seed => !curl(seed).length), "a small curl got a comment");
});

test("takeme: the metres that are praised are those that the picture shows at the top of the flight", async () => {
  const f = await first("take-me-with-you"), { step } = await rules("take-me-with-you");
  for (const seed of [1, 5, 7920, 15839]) {
    const s = f.practice(seed), from = f.far(s), next = follower(f.path(s, () => ({ x: 200, y: 400, h: 760 }))); let how = press(), v = null, low = from;
    for (let i = 0; i < 1500 && !v?.yes; i++) { const rows = next(); for (const [letter, x, y] of rows) if (letter === "d") how = press(x, y); else { moves(how, x, y); if (letter === "u") how.up = 1; } f.asleep(s); step(s, rows); ages(how); v = f.judge(s, how); if (v?.step) how = halfway(how); }
    for (let i = 0; i < 240; i++) { low = Math.min(low, f.far(s)); f.asleep(s); step(s, []); } assert.ok(from > low); assert.equal(v?.yes, from - low + " m closer!");
  }
});

test("takeme: a pull that did not fly is told what was missing, and whoever does that flies", async () => {
  const { open } = await TAUGHT.takeme(), pull = (seed, far, took, hold) => {
    const g = open(seed), [a] = g.path(g.s); let how = press(a.x, a.y), at = 0, due = [["d", a.x, a.y]];
    for (let i = 0; i < 1500; i++) {
      if (how.half && how.ticks >= 42 || at) { at++; if (at <= took) { const y = a.y + far * at / took; moves(how, a.x, y); due.push(["m", a.x, y]); } if (at === took + hold) { due.push(["u", a.x, a.y + far]); how.up = 1; } }
      g.step(due.splice(0)); ages(how); const v = g.judge(g.s, how); if (v?.step) how = halfway(how); else if (v) return v.yes ? (/^[1-9] m closer!$/.test(v.yes) ? "Closer!" : v.yes) : v.no;
    }
  };
  for (const seed of [1, 7920, 15839]) {
    for (const took of [30, 38]) assert.equal(pull(seed, 130, took, 1), "Closer!", "a pull at the hand's speed and a little faster");
    // A quick one lifts by less than a body, and that is no flight. It needs only to be held a little longer.
    for (const took of [8, 19]) { assert.equal(pull(seed, 130, took, 1), "Let go later!"); assert.equal(pull(seed, 130, took, 24), "Closer!"); } assert.equal(pull(seed, 130, 8, 24), "Closer!"); assert.equal(pull(seed, 130, 38, 60), "Let go sooner!"); assert.equal(pull(seed, 20, 20, 1), "Pull further down!");
    // Long enough in time, and too short. Then the whole way, but at half the hand's speed and slower.
    for (const far of [35, 40]) assert.equal(pull(seed, far, 36, 1), "Pull further down!"); assert.equal(pull(seed, 130, 36, 1), "Closer!");
    for (const took of [77, 100, 160]) assert.equal(pull(seed, 130, took, 1), "Pull faster!");
  }
});

test("byabreath: a ring steered the wrong way hears so within three seconds, and a short or timid steer still counts", async () => {
  const f = await first("by-a-breath");
  const steer = (seed, far, hold = 700) => { const g = f.practice(seed), way = f.path(g.s, middle), next = follower(way.map((p, i) => ({ ...p, x: way[0].x + (p.x - way[0].x) * far, ms: i === 3 ? hold : p.ms }))); let how = press(); for (let i = 0; i < 1600; i++) { const due = next(); if (due[0]?.[0] === "u") how.up = 1; else if (how.up) how.up++; g.step(due); const v = f.judge(g.s, how); if (v) return { v, up: how.up }; } return {}; };
  for (const seed of [1, 7920, 15839, 23758]) { for (const [far, hold] of [[1], [.6], [1, 250], [1, 1500]]) assert.ok(steer(seed, far, hold).v?.yes, "a fair steer was called wrong"); for (const far of [-1, 0]) { const { v, up } = steer(seed, far); assert.ok(v?.no && up < 360, "nobody said that it was wrong"); } }
});

test("the hand plays its move in a copy: the match gets none of it, and a finger that comes before the picture is left alone", async () => {
  let clock = 0, verdict = null; const seen = []; await openPage(new URL("./next/double-cross/page.mjs?copy", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const lesson = createLesson({ name: "copy", canvas() {}, wake: "", say: () => "", path: () => [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }], judge: () => verdict, you: () => ({ x: 0, y: 0 }), demo: { begin: () => seen.push("begin"), step: rows => rows.forEach(q => seen.push(q[0])), end: () => seen.push("end") }, place: () => [0, 0], begin() {}, done() {}, clock: () => clock });
  lesson.first(); assert.equal(lesson.hold(), false, "a finger counted before there was a picture"); assert.equal(lesson.shows({}), false, "the hand was placed before anything was drawn"); clock += 150;
  for (let i = 0; i < 90; i++) { clock += 1000 / 60; assert.equal(lesson.shows({}), true, "the match did not wait"); }
  assert.deepEqual([seen[0], seen[1], seen.at(-1), seen.filter(k => k === "u").length], ["begin", "d", "u", 1]);
  assert.equal(lesson.hold(), true); assert.equal(seen.at(-1), "end"); lesson.touch("d", 0, 0); clock += 20; assert.equal(lesson.shows({}), false, "the copy went on under a finger");
  // The try goes wrong while the finger is still down. The hand comes back when it lifts.
  verdict = { no: "Not so!", x: 0, y: 0 }; lesson.saw({}); verdict = null; clock += 500; assert.equal(lesson.shows({}), false); lesson.touch("u", 9, 0); assert.equal(lesson.shows({}), true, "the hand did not come back after a wrong try");
});

test("the hand starts each time from the match itself, never from the last picture of its copy, and wide words fit the glass", async () => {
  let clock = 0, copy = false, drawn = null; const from = []; await openPage(new URL("./next/double-cross/page.mjs?turns", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const made = [], make = document.createElement; document.createElement = tag => { const it = make(tag); if (tag === "b") made.push(it); return it; };
  const lesson = createLesson({ name: "turns", canvas() {}, wake: "", say: () => "Words", path: () => { from.push(drawn); return [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }]; }, judge: () => null, you: () => ({ x: 0, y: 0 }), demo: { begin: () => { copy = true; }, step() {}, end: () => { copy = false; } }, place: () => [0, 0], begin() {}, done() {}, clock: () => clock });
  lesson.first(); for (let i = 0; i < 600; i++) { clock += 1000 / 60; const waits = lesson.shows({}); assert.ok(waits || !from.length, "the match went on between two turns of the hand"); drawn = copy ? "copy" : "match"; lesson.draw({}); if (made[0]) made[0].offsetWidth = 776; if (i === 300) innerWidth = 390; }
  assert.ok(from.length > 2 && from.every(q => q === "match"), "the hand was placed by " + from); assert.match(made[0].style.transform, /scale\(0\.48/, "words wider than the glass"); innerWidth = 400; document.createElement = make;
});

test("a try that comes late is not cut short by the hand, and the hand comes back when nothing came of it", async () => {
  let clock = 0; await openPage(new URL("./next/double-cross/page.mjs?late", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const lesson = createLesson({ name: "late", canvas() {}, wake: "", say: () => "Words", path: () => [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }], judge: () => null, you: () => ({ x: 0, y: 0 }), demo: { begin() {}, step() {}, end() {} }, place: () => [0, 0], begin() {}, done() {}, clock: () => clock });
  const until = ms => { let waits = 0; while (clock < ms) { clock += 1000 / 60; waits += lesson.shows({}); lesson.saw({}); lesson.draw({}); } return waits; };
  lesson.first(); until(6500); lesson.hold(); lesson.touch("d", 0, 0); until(6900); lesson.touch("u", 40, 0);
  assert.equal(until(9700), 0, "the hand stopped the match while the try was still going on"); assert.ok(until(10500) > 0, "the hand did not come back");
});

test("a match says one new idea at most, and never one that was done unasked", async () => {
  await openPage(new URL("./next/double-cross/page.mjs?ideas", import.meta.url).href, { newcomer: true, localStorage: phone });
  const ideas = ["one", "two", "three"].map(id => ({ id, text: id, when: s => s.now.includes(id), did: s => s.did === id }));
  const lesson = createLesson({ name: "ideas", canvas() {}, wake: "", say: () => "", path: () => null, judge: () => null, place: () => [0, 0], begin() {}, done() {}, ideas, clock: () => 0 });
  const said = () => lesson.rows.filter(r => r.what === "idea").map(r => r.why);
  lesson.saw({ now: [], did: "one" }); lesson.saw({ now: ["one", "two", "three"] }); lesson.saw({ now: ["one", "two", "three"] }); assert.deepEqual(said(), ["two"]);
  lesson.hush(); lesson.saw({ now: ["one", "two", "three"] }); assert.deepEqual(said(), ["two", "three"]);
  lesson.hush(); lesson.saw({ now: ["one", "two", "three"] }); assert.deepEqual(said(), ["two", "three"]);
});

test("hitch: the finger goes down on the light, and only two commands are said, for the knot ties itself", async () => {
  const f = await first("hitch"), r = await GAMES.hitch.load();
  for (let seed = 1; seed < 60000; seed += 7919) {
    const [p] = f.path(seed, LIGHT); assert.ok(Math.hypot(p.x - LIGHT.x, p.y - LIGHT.y) < .01, "the hand goes down beside the light");
    const { s, step } = GAMES.hitch.begin(r, seed, { level: 1 }), next = follower(f.path(seed, LIGHT)), said = []; let tied = false;
    for (let i = 0; i < 1800 && !tied; i++) { const words = f.say(s); if (words && words !== said.at(-1)) said.push(words); step(next()); tied = !!f.judge(s, { up: 0, far: 99, still: 0 })?.yes; }
    assert.ok(tied); assert.deepEqual(said, ["Pull to tie it!", "Let go now!"]);
  }
});

test("hitch: a finger that stays down after the head went through hears nothing more", async () => {
  const f = await first("hitch"), r = await GAMES.hitch.load();
  for (const seed of [1, 5, 7920]) {
    const way = f.path(seed, LIGHT).map(p => ({ ...p })); way.find((p, i) => i && !p.down).ms += 1500; const { s, step } = GAMES.hitch.begin(r, seed, { level: 1 }), next = follower(way), said = []; let tied = false;
    for (let i = 0; i < 1800 && !tied; i++) { const words = f.say(s); if (words !== said.at(-1)) said.push(words); step(next()); tied = !!f.judge(s, { up: 0, far: 99, still: 0 })?.yes; } assert.ok(tied); assert.deepEqual(said, ["Pull to tie it!", "Let go now!", ""]);
  }
});

test("a note stays above the corner of the pause sign, wherever it happened, and praise is where the commands are", async () => {
  let clock = 0, verdict = { yes: "Yes!", x: 0, y: 0 }; await openPage(new URL("./next/double-cross/page.mjs?corner", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const made = [], make = document.createElement; document.createElement = tag => { const it = make(tag); it.offsetWidth = 90; if (tag === "i" || tag === "b") made.push(it); return it; };
  const lesson = createLesson({ name: "corner", canvas() {}, wake: "", say: () => "", path: () => null, judge: () => verdict, place: () => [0, innerHeight], begin() {}, done() {}, needs: 1, clock: () => clock });
  lesson.first(); lesson.shows({}); lesson.why("Red stole 4", { x: 0, y: 0 }); lesson.saw({}); lesson.draw({}); const [praise, ...said] = made.filter(it => it.style.transform && it.style.display !== "none"); assert.equal(said.length, 1);
  assert.deepEqual([praise.textContent, praise.className], ["Yes!", "yes big"]); assert.match(praise.style.transform, /^translate\(-50%, 0\.0px\)/, "praise lies on what it praises");
  // A note has letters of 26 points. The sign ends 58 above the bottom.
  for (const it of said) { const [, , y] = /translate\((.+?)px,(.+?)px\)/.exec(it.style.transform); assert.ok(+y + 26 * .55 < innerHeight - 58, "words at " + y + " of " + innerHeight); }
  document.createElement = make;
});

test("the ring and the line of the result go where the rules took the thing in the copy, and are gone at a touch", async () => {
  let clock = 0, x = 0; const world = { x: 0 }; await openPage(new URL("./next/double-cross/page.mjs?result", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const made = [], make = document.createElementNS; document.createElementNS = (...a) => { const it = make(...a); it.setAttribute = (k, v) => { it[k] = v; }; if (a[1] === "path") made.push(it); return it; };
  const lesson = createLesson({ name: "result", canvas() {}, wake: "", say: () => "", path: () => [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }], judge: () => null, you: () => ({ x: world.x, y: 7 }), demo: { begin() { x = world.x; }, step() { world.x += 1; }, end() { world.x = x; } }, place: (x, y) => [x, y], begin() {}, done() {}, clock: () => clock });
  lesson.first(); const seen = () => made.length && made.every(it => it.style.display !== "none"), points = () => made[0].d.split("M")[1].split(" "); let most = 0;
  for (let i = 0; i < 170; i++) { clock += 1000 / 60; lesson.shows({}); lesson.draw({}); if (seen()) { most = world.x; assert.equal(points().at(-1), world.x.toFixed(1) + ",7.0"); assert.ok(parseFloat(points()[0]) < 4); } }
  assert.ok(most > 100, "the result was not shown: " + most); assert.ok(seen()); lesson.hold(); lesson.touch("d", 0, 0); lesson.shows({}); lesson.draw({}); assert.ok(!seen(), "it stayed under the finger"); document.createElementNS = make;
});

test("unfell: the star that is followed is the one of the rules, and it lands on the player's side", async () => {
  const { open } = await TAUGHT.unfell();
  for (let seed = 1; seed < 60000; seed += 7919) { const game = open(seed); let last = null, way; while (!(way = game.path(game.s))) game.step([]); const next = follower(way); assert.equal(game.goes(game.s), null); for (let i = 0; i < 1800; i++) { game.step(next()); last = game.goes(game.s) ?? last; if (game.s.events.some(e => e.kind === "land")) break; } assert.ok(last.x < 200 && last.y > 500, "it ended at " + last.x + ", " + last.y); }
});

test("takeme: each word fits its moment, nothing is said while a throw goes up, and what comes next is there at once", async () => {
  const [r, f, { open }] = [await rules("take-me-with-you"), await first("take-me-with-you"), await TAUGHT.takeme()];
  assert.equal(f.OPENING, r.start(1, { level: 1 }).bodies[0].y); assert.equal(f.onward.say, f.say);
  for (const seed of [1, 7920, 15839]) {
    const { s, step } = open(seed), next = follower(f.path(s, middle)), said = [f.say(s)]; let top = 0, flying = false;
    for (let i = 0; i < 260; i++) {
      step(next()); const text = f.say(s), p = s.bodies[0]; if (said.at(-1) !== text) said.push(text);
      if (s.events.some(e => e.kind === "release")) { flying = true; assert.ok(f.onward.did(s)); } if (flying) top = Math.max(top, p.y); if (flying && p.vy > 0) assert.equal(text, "");
      if (flying && p.vy <= 0) { flying = false; assert.ok(s.focus == null || text === "Pull down, let go!"); }
    }
    assert.deepEqual(said.slice(0, 3), ["Pull down, let go!", "", "Pull down, let go!"]); assert.ok(top >= f.OPENING + f.BODY, "praised for " + top);
  }
  const q = { over: false, grip: null, flight: null, focus: null, bodies: [{ vy: -1 }] }; assert.equal(f.say(q), "", "nobody is in reach");
  assert.ok(!f.flew({ y: 3.4 }, 4) && f.flew({ y: 3.4 }, 6) && !f.flew({ y: 20 }, 1)); const gone = who => f.onward.did({ bodies: [{ y: 3.4 }], events: [{ kind: "release", vy: 9, who }] }); assert.deepEqual([gone("you"), gone("cancel"), gone("them")], [true, false, false]);
});

test("a cause is said the first three times and then the picture says it, one word at a time, and every number", async () => {
  const { lesson, run, text, over } = await plain(() => ({ name: "causes", judge: s => s.v, onward: { times: 1, say: () => "Again!", ever: s => s.ever ?? "", did: s => s.did } })), make = document.createElement, live = new Set();
  document.createElement = tag => { const it = make(tag); if (tag === "i") { live.add(it); it.remove = () => live.delete(it); } return it; }; const notes = () => [...live].filter(it => it.className !== "go" && it.textContent !== "You" && !/rival$/.test(it.textContent)).map(it => it.textContent);
  lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1600); lesson.hold(); lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); run(50); assert.equal(text(), "Again!");
  const say = cause => { lesson.why(cause + "!", { x: 0, y: 0 }, "#fff", { cause }); run(100); return notes(); };
  assert.deepEqual(say("one"), ["one!"]); assert.deepEqual(say("two"), ["two!"], "the last one alone"); lesson.worth("+4 m", { x: 0, y: 0 }); run(100); assert.deepEqual(notes(), ["two!", "+4 m"]);
  assert.equal(text(), "", "a hint beside a note"); run(2000); assert.deepEqual(notes(), []); assert.equal(text(), "Again!", "and it is there again");
  say("one"); say("one"); run(2000); assert.deepEqual(say("one"), [], "the fourth time"); assert.equal(text(), "Again!"); assert.deepEqual(say("two"), ["two!"], "each cause counts alone"); run(2000);
  for (let i = 0; i < 6; i++) { lesson.worth("+" + i, { x: 0, y: 0 }); run(20); assert.deepEqual(notes().filter(t => /^\+/.test(t)), ["+" + i], "two numbers lie on one another"); }
  for (let i = 0; i < 4; i++) { lesson.worth("+1", { x: 0, y: 0 }); lesson.worth("+2", { x: 0, y: 0 }, "#fff", { pale: true }); run(20); lesson.why("In!", { x: 0, y: 0 }, "#fff", { cause: "in", last: true }); run(20); assert.deepEqual(notes().filter(t => /^\+/.test(t)), [], "a number stands beside what decided the race, time " + i); }
  let shut = true; lesson.why("Pull!", { x: 0, y: 0 }, "#fff", { stays: () => shut }); run(6000); assert.deepEqual(notes(), ["Pull!"], "it went away before its cause did"); shut = false; run(1500); assert.deepEqual(notes(), []);
  lesson.saw({ did: true }); run(2000); assert.deepEqual([text(), lesson.guides], ["", false]); document.createElement = make; over();
});

const moved = it => +/^translate\(-50%, (.*?)px\)/.exec(it.style.transform)[1]; // How far down a line stands that follows something.
test("words can be sent down, off what they speak of, and come back", async () => {
  let low = true; const { lesson, run, made, over } = await plain(() => ({ clear: () => low ? { top: "77%" } : { y: 200, r: 40 } })); lesson.first(); run(500); assert.match(made[0].style.top, /^(min\()?77%/);
  const make = document.createElement, live = new Set(); document.createElement = tag => { const it = make(tag); if (tag === "i") { live.add(it); it.remove = () => live.delete(it); } return it; };
  lesson.worth("+5 m", { x: 0, y: 0 }); run(50); assert.equal([...live].some(it => it.textContent === "+5 m"), false, "a number lies under the words down there"); document.createElement = make; low = false; run(50); assert.equal(made[0].style.top, "0px"); assert.ok(moved(made[0]) > 20, "it moves by its transform"); over();
});

test("what a game says all through the match after the first one is over with that match", async () => {
  let ever = "Hold!"; const { lesson, run, text, over } = await plain(() => ({ judge: s => s.v, onward: { times: 1, say: () => "Again!", ever: () => ever, did: s => s.did } })); lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1600); lesson.hold(); lesson.touch("d", 0, 0); lesson.touch("u", 0, 0);
  run(50); assert.equal(text(), "Again!"); lesson.saw({ did: true }); run(9000); assert.equal(text(), "Hold!"); ever = ""; run(50); assert.equal(text(), ""); ever = "Hold!"; run(50); assert.equal(text(), "Hold!"); lesson.hush(); run(50); assert.equal(text(), "", "the second match"); over();
});

test("takeme: what it is all about is two who get into the moon under the rules, in less time than it is shown", async () => {
  const [r, f] = [await rules("take-me-with-you"), await first("take-me-with-you")], ms = +/goal: \{.*?ms: (\d+)/.exec(readFileSync(new URL("./next/take-me-with-you/page.mjs", import.meta.url), "utf8"))[1]; assert.ok(ms <= 2000);
  for (let seed = 1; seed < 200000; seed += 7919) { const from = f.practice(seed), was = JSON.stringify(from), s = f.goal(from); let i = 0; while (!s.over && i < 999) { f.asleep(s); r.step(s, []); i++; } assert.equal(JSON.stringify(from), was); assert.equal(s.winner, 0); assert.ok(s.grip && i * TICK < ms - 300, "they arrive after " + i * TICK); }
});

test("takeme on every glass: the words of the lesson never lie on the moon", async () => {
  for (const [w, h] of [[390, 664], [320, 568], [844, 390], [430, 932]]) {
    let clock = 0; const size = [globalThis.innerWidth, globalThis.innerHeight], made = [], page = await openPage(new URL("./next/take-me-with-you/page.mjs?moon" + w, import.meta.url).href, { newcomer: true, innerWidth: w, innerHeight: h, performance: { now: () => clock }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
    Object.assign(globalThis, { innerWidth: w, innerHeight: h }); const make = document.createElement; document.createElement = tag => { const it = make(tag); if (tag === "b") { it.offsetHeight = 42; it.offsetWidth = 200; made.push(it); } return it; };
    const [{ lens }, unit] = [await import("./next/take-me-with-you/lens.mjs"), Math.min(w / 400, h / 600)], seen = new Set();
    for (let i = 0; i < 700; i++) {
      clock += 1000 / 60; page.frame(); const it = made[0]; if (!it || it.style.display === "none") continue; seen.add(it.textContent);
      if (it.textContent === "Take somebody to the moon!") { assert.match(it.style.top, /^min\(77%, /); continue; } // Low down, while the two fly.
      const { moon } = lens(page.playing.s, w / unit, h / unit), top = moved(it); assert.equal(it.style.top, "0px"); assert.ok(top >= 0 && top + 42 < h); if (page.playing.s.tick === 0 && i > 130 && i < 200) assert.ok(top >= (moon.y + moon.r) * unit - 1 || top + 42 <= (moon.y - moon.r) * unit + 1, top + " on " + w);
    }
    assert.deepEqual([...seen].slice(0, 2), ["Take somebody to the moon!", "Pull down, let go!"]);
    // And in the race that follows, where nobody touches.
    document.querySelector("#how").onclick({}); clock += 20; page.frame(); const later = new Set(), waited = page.playing.s; for (let i = 0; i < 400; i++) { clock += 1000 / 60; page.frame(); if (made[0].style.display !== "none") later.add(made[0].textContent); if (made[0].style.display !== "none") assert.match(made[0].style.top, /^Gold/.test(made[0].textContent) ? /^min\(77%, / : /^0px$/); } assert.deepEqual([...later], ["Gold wants it too!", "Gold wins!", "Take somebody to the moon!"], "it says more than whose turn it is"); assert.equal(made[0].textContent, "Take somebody to the moon!"); document.querySelector("#again").onclick({ timeStamp: 1e9 }); const anew = page.playing.s; for (let i = 0; i < 30; i++) { clock += 1000 / 60; page.frame(); } assert.ok(page.playing.s === anew && anew !== waited, "Restart brought the old match back"); assert.deepEqual([page.playing.s.tick, page.playing.log.length], [0, 0]); document.createElement = make; Object.assign(globalThis, { innerWidth: size[0], innerHeight: size[1] });
  }
});

// A lesson of nothing but a clock, a world with one number in it, and what is seen of it.
async function plain(facts, tag = "b") {
  let clock = 0; await openPage(new URL("./next/double-cross/page.mjs?plain" + Math.random(), import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone });
  const made = [], all = [], keepers = [document.createElement, document.createElementNS]; document.createElement = q => { const it = keepers[0](q); all.push(it); if (q === tag) made.push(it); return it; }; document.createElementNS = (...a) => { const it = keepers[1](...a); it.setAttribute = (k, v) => { it[k] = v; }; if (a[1] === tag) made.push(it); return it; };
  const world = { x: 0, copies: 0 }, copy = { begin() { world.copies++; world.was = world.x; }, step() { world.x++; }, end() { world.x = world.was; world.copies--; } };
  const lesson = createLesson({ name: "plain", canvas() {}, wake: "Win!", say: () => "Go!", path: () => [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }], judge: () => null, you: () => ({ x: world.x, y: 7 }), demo: copy, place: (x, y) => [x, y], begin() {}, done() { lesson.hush(); }, needs: 1, clock: () => clock, ...facts({ copy, world }) });
  return { lesson, world, made, gone: () => all.find(it => it.className === "lesson")?.style.display === "none", run(ms, each = () => {}) { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; lesson.shows({}); lesson.draw({}); each(); } }, text: () => [made[0], all.find(it => it.className === "lesson")].some(it => it?.style.display === "none") ? "" : made[0]?.textContent, over() { [document.createElement, document.createElementNS] = keepers; } };
}

test("what a game is about is shown once, before the hand, in a copy that a touch ends", async () => {
  const goal = ({ copy }) => ({ goal: { say: "Look!", top: "68%", ms: 1900, ...copy } });
  const { lesson, world, run, text, over } = await plain(goal); lesson.first(); run(1800); assert.deepEqual([text(), world.copies], ["Look!", 1]); assert.ok(world.x > 190); assert.ok(!lesson.rows.some(q => q.what === "hand"));
  run(200); assert.equal(text(), "Go!"); const said = new Set(); run(9000, () => said.add(text())); assert.ok(!said.has("Look!"), "it came twice"); assert.ok(lesson.rows.some(q => q.what === "hand"));
  lesson.first(); run(600); assert.deepEqual([text(), world.copies], ["Look!", 1]); assert.ok(lesson.hold()); lesson.touch("d", 0, 0); assert.deepEqual([world.copies, world.x], [0, 0], "the finger got the copy"); run(300); assert.equal(text(), "Go!"); over();
});

test("the hand never plays in the match that counts, which waits for the finger and then says what comes next", async () => {
  const { lesson, world, run, text, over } = await plain(() => ({ judge: s => s.v, onward: { times: 1, say: () => "Again!", did: s => s.did } })); lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1600); assert.equal(lesson.on, false);
  const hands = () => lesson.rows.filter(q => q.what === "hand").length, before = hands(); let copies = 0; run(20000, () => { copies = Math.max(copies, world.copies); }); assert.deepEqual([hands() - before, copies, text()], [0, 0, "Win!"]);
  lesson.hold(); lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); run(50); assert.deepEqual([text(), lesson.guides], ["Again!", true]); lesson.saw({ did: true }); run(50); assert.deepEqual([text(), lesson.guides], ["", false]); over();
});

test("words for somebody who is stuck come to nobody else, and after a right move only to who does nothing for long", async () => {
  const { lesson, world, run, text, over } = await plain(() => ({ judge: s => s.v, onward: { times: 1, stuck: true, say: () => world.turn ? "Again!" : "", did: s => s.did } })); lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1600); lesson.hold(); lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); run(12000); assert.equal(text(), "", "it is not the player's turn");
  world.turn = true; run(2500); assert.equal(text(), ""); run(1000); assert.equal(text(), "Again!"); lesson.hold(); lesson.touch("d", 0, 0); run(50); assert.equal(text(), "", "it stays under the finger"); lesson.touch("u", 0, 0);
  lesson.saw({ did: true }); run(5000); assert.deepEqual([text(), lesson.guides], ["", false], "it nags"); run(3000); assert.equal(text(), "Again!"); over();
});

test("the hand's own try gets its verdict, then the turn is the player's, and a touch ends both", async () => {
  const yes = { yes: "Yes!", x: 0, y: 0 }, it = () => plain(({ world }) => ({ demo: { begin() {}, step() { return { v: ++world.x === 60 ? yes : null }; }, end() { world.x = 0; } }, judge: s => s.v }));
  { const { lesson, run, text, over } = await it(), said = []; lesson.first(); run(5500, () => { if (text() !== said.at(-1)) said.push(text()); }); assert.deepEqual(said.slice(0, 4), ["Go!", "Yes!", "Your turn!", "Go!"]); assert.ok(lesson.on && !lesson.rows.some(q => q.what === "right"), "the hand did the player's work"); over(); }
  { const { lesson, run, text, over } = await it(); lesson.first(); for (let i = 0; i < 300 && text() !== "Yes!"; i++) run(20); assert.equal(text(), "Yes!"); lesson.hold(); lesson.touch("d", 0, 0); run(20); assert.notEqual(text(), "Yes!", "the player is praised for what the hand did"); over(); }
});

// In the page itself, for a verdict needs the state that its copy gives back.
for (const id of LESSONS) test(id + ": the page shows how the hand's own move is judged, before its copy goes away", async () => {
  for (const seed of [5, 6, 7919]) {
    let clock = 0; const page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?tried" + seed, import.meta.url).href, { search: "?quiet&seed=" + seed, newcomer: true, performance: { now: () => clock }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }); const said = []; for (let i = 0; i < 1200 && said.at(-1) !== "Your turn!"; i++) { clock += 1000 / 60; page.frame(); const it = page.made.find(q => q.tagName === "B"), text = it?.style.display === "none" ? "" : it?.textContent; if (text && text !== said.at(-1)) said.push(it.className === "yes" ? "+" + text : text); }
    assert.equal(said.at(-1), "Your turn!", said.join()); assert.ok(said.at(-2)?.startsWith("+"), id + " " + seed + " gave the hand no verdict: " + said); assert.ok(!page.playing.lesson.some(q => q.what === "right"));
  }
});

test("a gate stands as long as the words ask for the move, and an arrow points into it only after a try went past", async () => {
  const gate = { x: 50, y: 60, shape: [{ x: 40, y: 60 }, { x: 60, y: 60 }] }, look = async tag => { const it = await plain(() => ({ gate: () => gate, judge: s => s.v, needs: 2 }), tag); it.lesson.first(); it.run(50); it.shown = points => it.made.some(q => q.points?.startsWith(points) && q.style.display !== "none"); return it; };
  { const { lesson, run, shown, over } = await look("polygon"); assert.ok(shown("40.0,60.0")); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(50); assert.ok(!shown("40.0,60.0"), "it lies over the praise"); over(); }
  for (const way of [-1, 1]) { const { lesson, run, shown, over } = await look("polyline"), arrow = (50 - 95 * way).toFixed(1) + ",60.0 50.0,60.0"; assert.ok(!shown(arrow)); lesson.saw({ v: { no: "No!", x: 50, y: 60, way, again: 600 } }); run(50); assert.ok(shown(arrow)); run(800); assert.ok(!shown(arrow), "it points on in the next try"); over(); }
});

test("in the match a gate stays without any words when it says so, in its own colour, and never over what the page shows before", async () => {
  let gate = { x: 50, y: 60, shape: [{ x: 40, y: 60 }, { x: 60, y: 60 }] }; const { made, run, gone, over } = await plain(() => ({ gate: () => gate }), "polygon"), shown = () => made.find(q => q.points?.startsWith("40.0,60.0") && q.style.display !== "none");
  run(100); assert.ok(gone() || !made.length, "it stands there although nobody asked for it"); gate = { ...gate, stays: true, colour: "#ff0000" }; run(50); const all = made.filter(q => q.points?.startsWith("40.0,60.0")); assert.ok(shown()); assert.ok(all.some(q => q.style.stroke === "#ff0000"));
  gate = { ...gate, colour: undefined }; run(50); assert.ok(all.every(q => !q.style.stroke), "it keeps the rival's colour"); gate = null; run(50); assert.ok(gone()); over();
});

test("a number flies to where it counts, and is there at its end", async () => {
  const { lesson, made, run, over } = await plain(() => ({}), "i"), at = () => made.find(q => q.textContent === "+1 m")?.style.transform.match(/-?[\d.]+/g).map(Number);
  lesson.worth("+1 m", { x: 50, y: 60 }, "#fff", { to: () => [120, 500] }); run(100); const from = at(); run(500); assert.ok(Math.abs(at()[0] - from[0]) < 1, "it leaves before anybody read it"); run(860); assert.ok(at()[0] > 110 && at()[1] > 450, "it is at " + at()); over();
});

test("the picture of the goal may take several pictures to make, and its time begins when it is there", async () => {
  let asked = 0, steps = 0, ends = 0; const { lesson, run, text, over } = await plain(() => ({ goal: { say: "This!", top: "", ms: 500, begin: () => ++asked > 6, step() { steps++; }, end() { ends++; } } })); lesson.first();
  run(90); assert.deepEqual([asked, steps, ends, text()], [6, 0, 0, "This!"]); run(400); assert.equal(text(), "This!"); assert.ok(steps > 30); run(400); assert.deepEqual([asked, ends], [7, 1]); assert.notEqual(text(), "This!");
  // Gone before it was there: there is nothing to put away.
  asked = -99; lesson.first(); run(60); lesson.hold(); lesson.touch("d", 0, 0); run(60); assert.equal(ends, 1); over();
});

// How much a page plays in one picture, told by how often the hunt went on: a slow phone must not stand still for it.
test("hitch: no picture plays more than a small part of the hunt that the goal shows", () => {
  const page = readFileSync(new URL("./next/hitch/page.mjs", import.meta.url), "utf8"); assert.ok(+page.match(/PART=(\d+)/)[1] <= 40); assert.match(page, /if\(ahead\.left>0\)return false;/);
});

test("a picture that starts over does so in the dark, where the game asks for a night, and nobody else has one", async () => {
  for (const night of [true, false]) {
    let kept = 0; const { lesson, world, run, over } = await plain(() => ({ night, canvas() { kept++; }, judge: s => s.v, needs: 2, renew() { world.dark = dark(); } })), dark = () => { const it = veil(); return it && it.style.display !== "none" ? +it.style.opacity : 0; }, all = [], veil = () => all.find(q => q.className === "night"), make = document.createElement; document.createElement = tag => { const it = make(tag); all.push(it); return it; };
    lesson.first(); run(50); assert.equal(dark(), 0); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0, again: 1000 } }); run(500); assert.equal(dark(), 0); run(400); assert.equal(dark() > 0, night); run(200); assert.equal(world.dark > .9, night); assert.equal(kept, night ? 0 : 1); run(600); assert.equal(dark(), 0); over();
  }
  assert.match(readFileSync(new URL("./next/take-me-with-you/page.mjs", import.meta.url), "utf8"), /night: true/);
});

test("the words come back at once after a right move where a game has some for each moment, and elsewhere only with the hand", async () => {
  for (const steady of [true, false]) { const { lesson, run, text, over } = await plain(() => ({ steady, needs: 2, judge: s => s.v })); lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0, again: 300 } }); run(600); assert.equal(text(), "Yes!"); run(1000); assert.equal(text(), steady ? "Go!" : "Once more!"); run(3000); assert.equal(text(), "Go!"); over(); }
  assert.match(readFileSync(new URL("./next/take-me-with-you/page.mjs", import.meta.url), "utf8"), /steady: true/);
});

test("no picture is kept for the fade before the page has drawn it, or black would fade there", async () => {
  let drawn = true, kept = 0, early = 0; const canvas = () => { kept++; if (!drawn) early++; return {}; };
  const { lesson, run, over } = await plain(({ copy }) => ({ canvas, goal: { say: "Look!", ms: 300, ...copy }, demo: copy, judge: s => s.v, needs: 2 })), { shows } = lesson; lesson.shows = s => { drawn = false; const yes = shows(s); drawn = true; return yes; };
  // The goal, the hand in its copy, a fresh start and the match itself.
  lesson.first(); run(400); assert.equal(kept, 1); run(6000); assert.ok(kept > 1); const before = kept; lesson.hold(); lesson.touch("d", 0, 0); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0, again: 300 } }); run(500); assert.ok(kept > before); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(2000); assert.equal(lesson.on, false); assert.equal(early, 0); over();
});

test("the band says that it counts now, then the match asks for the finger until it comes, and a touch ends both", async () => {
  const yes = { judge: s => s.v }, look = async (facts, tag) => { const it = await plain(() => ({ ...yes, ...facts }), tag); it.lesson.first(); it.run(100); it.seen = () => it.gone() ? [] : it.made.filter(q => q.style.display !== "none" && q.textContent).map(q => q.textContent); return it; };
  { const { lesson, run, seen, over } = await look({}, "strong"); run(2000); assert.deepEqual(seen(), []); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1700); assert.deepEqual(seen(), ["Now it counts!"]); run(1500); assert.deepEqual(seen(), []); over(); }
  for (const onward of [undefined, { times: 1, say: () => "Again!", did: () => false }]) { const { lesson, run, seen, over } = await look({ onward }, "strong"); document.querySelector("#how").onclick({}); run(300); assert.deepEqual(seen(), ["Now it counts!"], "whoever skips does not see it"); lesson.hold(); lesson.touch("d", 0, 0); run(20); assert.deepEqual(seen(), [], "it stays over the first move"); over(); }
  { const { lesson, run, seen, over } = await look({}, "i"), asks = () => seen().includes("Touch to start!"); document.querySelector("#how").onclick({}); run(300); assert.ok(!asks()); run(20000); assert.ok(asks() && lesson.waiting); lesson.hold(); lesson.touch("d", 0, 0); run(20); assert.ok(!asks() && !lesson.waiting); over(); }
  // Every match does wait.
  for (const id of LESSONS) { let now = 0; const page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?starts", import.meta.url).href, { newcomer: true, performance: { now: () => now }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }), run = n => { for (let i = 0; i < n; i++) { now += 1000 / 60; page.frame(); } };
    run(20); document.querySelector("#how").onclick({}); run(400); assert.equal(page.playing.s.tick, 0, id + " asks and does not wait"); }
});

test("the band has letters of its own, whatever a page does with strong ones", () => assert.match(readFileSync(new URL("./kit/lesson.mjs", import.meta.url), "utf8"), /\.lesson strong\{[^}]*;font:800 /));

test("an arrow says which way it was, also where there is no opening to go through any more", async () => {
  const { lesson, made, run, over } = await plain(() => ({ gate: () => null, judge: s => s.v, needs: 2 }), "polyline"); lesson.first(); run(50); lesson.saw({ v: { no: "No!", x: 50, y: 60, way: 1, again: 600 } }); run(50); assert.ok(made.some(q => q.points?.startsWith("-45.0,60.0 50.0,60.0") && q.style.display !== "none")); over();
});

// How the rival scores, with the pages' own copies.
const start = { doublecross: { snap: true, level: 1 }, takeme: { level: 1 }, unfell: { level: 1 }, byabreath: undefined, hitch: undefined };
async function threatOf(id) {
  const { threat, idle } = await first(GAMES[id].folder), { start: begin } = await rules(GAMES[id].folder), { race } = await import("./next/by-a-breath/race.mjs");
  if (id === "hitch") return { ...threat, open: seed => begin(seed), copy: ({ seed }) => idle(seed), step: it => it.next() };
  if (id === "byabreath") return { ...threat, open: seed => begin(seed), copy({ seed }) { const it = race(seed); it.send("c", 200, 400); return it; } };
  return { ...threat, open: seed => begin(seed, start[id]) };
}
for (const id of LESSONS) test(id + ": how the rival scores is shown under the rules, in every sea, soon, and without a touch of the match", async () => {
  const { open, copy, ...threat } = await threatOf(id), rival = rolesOf(id).who[1].name; assert.ok((threat.lead + threat.after) / 120 <= 2.8, "that is long to wait");
  for (let seed = 1; seed < 160000; seed += 7919) {
    const from = open(seed), was = JSON.stringify(from), look = foresee({ ...threat, copy: (...now) => copy(from, ...now) }); let it, pieces = 1; while ((it = look(0)) === undefined) pieces++;
    assert.ok(it, "nobody scored in " + seed); assert.ok(pieces <= 285, seed + " took " + pieces + " pieces"); const said = []; let scored = -1;
    for (let i = 0; i < threat.lead + threat.after; i++) { threat.step(it); if (scored < 0 && threat.happens(it)) scored = i; const words = threat.say(it), at = threat.goes(it); if (words !== said.at(-1)) said.push(words); assert.ok(words && words.length <= 24 && Number.isFinite(at.x + at.y), words); }
    assert.ok(scored >= 0 && scored <= threat.lead, seed + " did not show it"); assert.ok(said.length >= 2 && said.at(-1).includes(rival), said.join()); assert.equal(JSON.stringify(from), was);
  }
});

test("a look ahead gives the copy as it was before the moment, tries another copy, and gives up", () => {
  const facts = { copy: (shown, turn) => ({ n: 0, turn }), step: it => { it.n++; }, lead: 20, most: 90 }, ask = more => { const look = foresee({ ...facts, ...more }); let it, n = 1; while ((it = look(0)) === undefined) n++; assert.equal(look(0), it); return [it, n]; };
  assert.deepEqual(ask({ happens: it => it.n === 60 }), [{ n: 40, turn: 0 }, 9]); assert.deepEqual(ask({ happens: it => it.n === 5 })[0], { n: 0, turn: 0 }); assert.deepEqual(ask({ happens: it => it.turn === 2 && it.n === 60, turns: 3 })[0], { n: 40, turn: 2 }); assert.equal(ask({ happens: () => false, turns: 2 })[0], null);
});

test("a search takes its time from the picture and not more, and a slow picture gives it more", t => {
  let now = 0, done = 0; t.mock.method(performance, "now", () => now); const work = () => { done++; now += 3; return false; };
  assert.equal(spend(10, work), false); assert.equal(done, 4); done = 0; spend(0, work); assert.equal(done, 1); assert.equal(spend(10, () => true), true);
  assert.ok(share(100) >= 3 * share(17)); for (const ms of [0, 17, 50, 100, 900]) assert.ok(share(ms) >= 4 && share(ms) <= 30, "a picture of " + ms);
});

test("a phone that does not find the rival's score in time says how to win, half a second after the band at the latest", async t => {
  const { lesson, run, made, gone, over } = await plain(() => ({ judge: s => s.v, threat: { copy: () => ({}), step() {}, happens: () => false, lead: 9, after: 9, most: Infinity, say: () => "It scores!", begin() {}, run() {}, end() {} } }), "b"), text = () => gone() ? "" : made.find(q => q.style.display !== "none" && q.textContent)?.textContent ?? "";
  let now = 0; t.mock.method(performance, "now", () => now += 40); // Every piece of the search lasts longer than the picture has.
  lesson.first(); run(100); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0 } }); run(1700); assert.equal(text(), ""); run(1900); const said = text(); assert.ok(said && said !== "It scores!", "the glass has no words"); over();
});

// What a page shows once the band is gone, picture by picture. A frame says that nobody plays there.
async function waits(id, tag) {
  let clock = 0; const page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?" + tag, import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }), seen = (tag, name) => { const it = page.made.find(q => q.tagName === tag && (!name || q.className === name)); return it && it.style.display !== "none" && page.made.find(q => q.className === "lesson").style.display !== "none" ? it : null; };
  return { page, run(ms, each = () => {}) { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); each(); } }, words: () => seen("B")?.textContent ?? "", frame: () => seen("SPAN", "frame")?.dataset.is ?? "", skip() { document.querySelector("#how").onclick({}); } };
}
for (const id of LESSONS) test(id + ": the match waits while the page shows once, in a frame, how the rival scores, and a touch ends that", async () => {
  const { page, run, words, frame, skip } = await waits(id, "rival"), framed = []; let early = ""; run(100); skip(); run(1000); const wait = page.playing.s; assert.equal(frame(), "", "it lies under the band");
  run(9000, () => { if (!framed.length && !frame()) early += words(); const now = frame() && frame() + ": " + words(); if (now && now !== framed.at(-1)) framed.push(now); if (now) { const word = page.made.find(q => q.tagName === "B"); assert.ok(400 * /scale\((.*)\)/.exec(word.style.transform)[1] <= 370, "the words stick out of the frame"); } assert.deepEqual([page.playing.s === wait, page.playing.s.tick, page.playing.log.length], [true, 0, 0]); });
  assert.equal(early, "", "words flashed up before it"); assert.ok(framed.length >= 2 && framed.every(q => q.startsWith("Your rival: ")), framed.join()); assert.equal(framed.filter((q, i) => framed.indexOf(q) !== i).length, 0, "it came twice"); assert.equal(frame(), "");
  // The match has no words until frame, picture and words of the rival have been away for a while.
  const after = await waits(id, "after"); let seen = false, bare = 0; after.run(100); after.skip(); for (let i = 0; i < 900 && !(seen && !after.frame() && after.words()); i++) { after.run(16); if (after.frame()) { seen = true; bare = 0; } else if (seen && !after.words()) bare += 16; } assert.ok(seen && after.words() && bare >= 600, "words of the match " + bare + " ms after the rival");
  // Before it is over, too.
  const again = await waits(id, "early"); again.run(100); again.skip(); for (let i = 0; i < 300 && again.frame() !== "Your rival"; i++) again.run(16); assert.equal(again.frame(), "Your rival"); again.run(400); again.page.down(200, 400); again.run(40); again.page.up(200, 400); again.run(900); assert.equal(again.frame(), ""); assert.ok(again.page.playing.s.tick > 0, "the match did not begin");
});
for (const id of LESSONS) test(id + ": whoever asks for the move while the match waits is shown it, and that writes nothing down", async () => {
  const { page, run, skip } = await waits(id, "asked"); run(100); skip(); run(9000); const { lesson } = page.playing; assert.equal(lesson.at(-1).what, "skip"); skip(); run(6000); assert.equal(lesson.at(-1).what, "hand"); assert.equal(page.playing.log.length, 0);
});
test("takeme: Gold and the moon are in the picture for as long as Gold flies there, whichever way round the sea is shorter", async () => {
  const [{ lens }, { threat }, { start }] = [await import("./next/take-me-with-you/lens.mjs"), await first("take-me-with-you"), await rules("take-me-with-you")];
  for (const [w, h] of [[400, 738], [400, 600]]) for (let seed = 1; seed < 160000; seed += 7919) {
    const it = threat.copy(start(seed, { level: 1 })), gold = it.bodies[it.crew[0].id]; for (let i = 0; i < 160 && !it.over; i++) { threat.step(it); const v = lens(it, w, h), q = v.project(gold.x, gold.y); for (const { x, y } of [q, v.moon]) assert.ok(x > .06 * w && x < .94 * w && y > .09 * h && y < .85 * h, [seed, i, x | 0, y | 0].join()); } assert.equal(it.winner, 1);
  }
});
test("the line behind a thing ends where something new begins, and never runs across the glass", async () => {
  const it = await plain(({ copy }) => ({ goal: { say: "Look!", ms: 1900, ...copy }, goes: () => ({ x: it?.world.x > 60 ? it.world.x + 300 : it?.world.x ?? 0, y: 7 }) }), "path"); let wide = 0, drawn = 0;
  it.lesson.first(); it.run(1800, () => { const xs = [...(it.made[1]?.d ?? "").split("Z")[0].split("M")[1]?.matchAll(/([-\d.]+),/g) ?? []].map(q => +q[1]); if (xs.length > 1) { drawn++; for (let i = 1; i < xs.length; i++) wide = Math.max(wide, Math.abs(xs[i] - xs[i - 1])); } }); it.over(); assert.ok(drawn > 50); assert.ok(wide < 100, "it ran over " + wide);
});
test("the picture of the goal has a frame, and the hand and the player's own tries have none", async () => {
  for (const id of ["takeme", "hitch"]) { const { run, words, frame } = await waits(id, "framed"), with_ = new Set(), without = new Set(); run(6000, () => (frame() ? with_ : without).add(words())); assert.equal(with_.size, 1, id + ": " + [...with_]); assert.ok(without.size > 1 && ![...with_].some(q => q && without.has(q) && id === "hitch")); }
});

// The kit can only say what comes next, and stop saying it, when the page tells it of every step of a real match.
for (const id of LESSONS) test(id + ": the page tells the lesson of every step of the match that counts, and whoever has done the move is left alone", async () => {
  const { onward, ideas = [] } = await first(GAMES[id].folder); if (!onward && !ideas.length) return assert.equal(id, "hitch"); // It says nothing in the match.
  const { page, run, skip } = await waits(id, "steps"), it = onward ?? ideas[0], key = onward ? "did" : "when", kept = it[key], ticks = new Set(); it[key] = s => { ticks.add(s.tick); return false; };
  try { run(100); skip(); run(100); page.down(200, 400); run(30); page.up(200, 400); run(1500); const { tick } = page.playing.s; assert.ok(tick > 60); assert.equal(ticks.size, tick, "the page kept steps to itself"); } finally { it[key] = kept; }
});

test("unfell: the match waits for a touch that is not a pull, and a fall that a friend sent does not", async () => {
  const at = tag => new URL("./next/unfell/page.mjs?" + tag, import.meta.url).href, run = (page, n) => { for (let i = 0; i < n; i++) page.frame(); }, page = await openPage(at("waits")); run(page, 90); assert.equal(page.playing.s.tick, 0);
  page.down(200); page.up(140); run(page, 60); assert.ok(page.playing.s.tick > 30); assert.deepEqual([page.playing.log.length, page.playing.s.moves.length], [0, 0]); page.again(); run(page, 60); assert.ok(page.playing.s.tick > 30, "a match begun with a button asks for one more touch");
  const { start, step } = await rules("unfell"), { link } = await import("./next/unfell/link.mjs"), s = start(684109, { pair: true }); step(s, [["d", 291, 400]]); step(s, [["m", 204, 400]]); step(s, [["u", 204, 400]]); assert.equal(s.moves.length, 1);
  const friend = await openPage(at("friend"), { location: { search: "", hash: link(s), href: "http://127.0.0.1/" + link(s), pathname: "/", origin: "http://127.0.0.1" } }); run(friend, 60); assert.ok(friend.playing.s.tick > 30, "the friend's pull waits");
});

test("unfell: the sea of the next try is sought in pieces of a star, and is the same as when it is sought at once", async () => {
  const { practice, prepare } = await first("unfell"), clone = globalThis.structuredClone; let clones = 0; globalThis.structuredClone = s => { clones++; return clone(s); };
  try { for (const seed of [3, 77, 7920, 79191]) { let most = 0, pieces = 0; for (let done = false; !done;) { clones = 0; done = prepare(seed, 1, 0); most = Math.max(most, clones); pieces = clones ? 1 : pieces + 1; } assert.ok(most <= 1, "more than one star in a piece"); assert.ok(pieces >= 5, "a star was tried in " + pieces + " pieces"); clones = 0; const s = practice(seed, 1); assert.equal(clones, 1, "it was sought again"); for (let i = 0; i < 4; i++) prepare(1000 + i, 1); assert.deepEqual(practice(seed, 1), s); } } finally { globalThis.structuredClone = clone; }
  assert.match(readFileSync(new URL("./next/unfell/page.mjs", import.meta.url), "utf8"), /if \(real && !kept\) first\.prepare\(real\.seed, learnt \+ 1\);/);
});

test("the thing that the words speak of glows only while they stand", async () => {
  const { lesson, world, made, run, over } = await plain(() => ({ lit: () => world.lit, judge: s => s.v, needs: 2 }), "polyline"), glows = () => made.some(it => it.points?.startsWith("3.0,4.0") && it.style.display !== "none");
  lesson.first(); run(50); assert.ok(!glows()); world.lit = [{ x: 3, y: 4 }, { x: 9, y: 9 }]; run(50); assert.ok(glows()); lesson.saw({ v: { yes: "Yes!", x: 0, y: 0, shape: [{ x: 5, y: 6 }, { x: 8, y: 8 }] } }); run(50); assert.ok(!glows(), "it hides what the move did"); over();
});

test("takeme: the metres to the moon shrink with every catch higher up, and are nought in it", async () => {
  const [f, r] = [await first("take-me-with-you"), await rules("take-me-with-you")], s = f.goal(f.practice(1)), all = [f.far(s)]; while (!s.over && all.length < 999) { f.asleep(s); r.step(s, []); all.push(f.far(s)); }
  assert.ok(all[0] > 10 && all.at(-1) <= 1 && all.every((m, i) => !i || m <= all[i - 1]), all.join());
});

test("takeme: the first match holds the whole deed once, and holding on is all of it", async () => {
  const [r, f] = [await rules("take-me-with-you"), await first("take-me-with-you")];
  const play = (seed, finger, ticks = 900) => { const s = f.practice(seed, 1), said = new Set(); let how = press(200, 400), v = null; assert.equal(f.say(s), "Press and hold!");
    for (let i = 0; i < ticks && !v?.yes && !v?.no; i++) { const row = finger(i); f.asleep(s); r.step(s, row ? [row] : []); if (row) { moves(how, row[1], row[2]); if (row[0] === "u") how.up = 1; } ages(how); if (s.grip && !s.over) said.add(f.say(s)); v = f.judge(s, how); if (v?.step) { how = halfway(how); v = null; } }
    return { v, said: [...said], s }; };
  for (let seed = 1; seed < 80000; seed += 7919) {
    assert.ok(!f.leads(f.practice(seed)), "the first throw is another move");
    for (const [name, off] of Object.entries({ still: () => 0, trembles: i => 5 * Math.sin(i / 9), slips: i => Math.min(14, i / 8) })) { const { v, said } = play(seed, i => [i ? "m" : "d", 200, 400 + off(i)]); assert.equal(v?.yes, "Both are in!", name + " " + seed); assert.ok(v.all); assert.deepEqual(said, ["Keep holding!"]); }
    const early = play(seed, i => i < 60 ? [i ? "m" : "d", 200, 400] : i === 60 ? ["u", 200, 400] : null); assert.equal(early.v?.no, "Hold, don't throw!"); assert.equal(early.s.winner, null);
    assert.equal(play(seed, () => null, 400).v?.yes, undefined, "nobody gets in without a finger");
    const s = f.practice(seed, 1), way = f.path(s, middle), next = follower(way); for (let i = 0; i < 600 && !s.over; i++) { f.asleep(s); r.step(s, next()); } assert.equal(s.winner, 0, "the hand itself"); assert.ok(!f.rests({ ...f.practice(seed, 1), grip: { id: 1 } }, { half: true, ticks: 99 }), "the sea never stops on the way in");
  }
});

test("takeme: a throw is worth the metres that the same race then flies, and alone in the moon there are none", async () => {
  const [r, f] = [await rules("take-me-with-you"), await first("take-me-with-you")]; let most = 0, seen = 0, alone = 0;
  for (let seed = 1; seed < 160000; seed += 7919) {
    const s = r.start(seed, { level: 1 }); let t = 0;
    while (!s.over && s.tick < 6000) {
      const due = !s.grip && !s.finger && s.focus != null ? [["d", 200, 400]] : s.grip && t < 38 ? [["m", 200, 400 + 130 * ++t / 38]] : s.finger ? [["u", 200, 530]] : []; if (!s.grip) t = 0; r.step(s, due);
      const [red] = s.bodies, inside = r.inMoon(s, red); assert.equal(f.near(s, red) === "1 of 2", inside); assert.notEqual(f.near(s, red), "0 m"); alone += inside;
      const e = s.events.find(e => e.kind === "release" && e.who === "you"); if (!e || seen > 60) continue;
      const copy = structuredClone(s), from = f.far(copy); let least = from; for (let i = 0; i < (Math.max(0, e.vy) / 8 + .6) * 120 && copy.bodies[0].y > 0 && !copy.over; i++) { r.step(copy, []); least = Math.min(least, f.far(copy)); }
      const said = f.worth(s, s.bodies[0], e); seen++; most = Math.max(most, said); assert.ok(Math.abs(said - (from - least)) <= (s.contest || copy.contest ? 9 : 1), said + " said, " + (from - least) + " flown"); // The steps of the arc are coarser than those of the race.
    }
  }
  assert.ok(seen > 40 && most >= 4 && alone > 50, [seen, most, alone].join());
});

test("takeme: whoever pulls to the side or up hears that it goes down, and nobody hears of a moment that does not help", async () => {
  const { judge } = await first("take-me-with-you"), said = (dx, dy, pull, still = 0) => { const how = press(200, 400); moves(how, 200 + dx, 400 + dy); return judge({ bodies: [{ x: 0, y: 2.6 }], events: [{ kind: "release", who: "you", vx: 1, vy: 1 }] }, Object.assign(how, { pull, still })).no; };
  for (const pull of [8, 45, 60]) for (const [dx, dy] of [[92, 92], [-92, 92], [130, 0], [0, -130], [-60, -90]]) assert.equal(said(dx, dy, pull), "Pull straight down!");
  assert.deepEqual([said(30, 120, 8), said(-30, 120, 60, 30)], ["Let go later!", "Let go sooner!"]);
});

test("byabreath: a missed ring says which way it lay", async () => {
  const { judge } = await first("by-a-breath"), miss = (a, b) => judge({ rings: [{ x: a, h: 1 }, { x: b, h: 1 }], events: [{ kind: "beside", who: 0 }], tick: 9 }, press());
  assert.deepEqual([miss(2, 1), miss(1, 2)].map(v => [v.no, v.way]), [["Further left!", -1], ["Further right!", 1]]);
});

test("the line of the result fades as soon as the game says that all is done", async () => {
  for (const [end, stays] of [[null, true], [false, false]]) { const { lesson, world, made, run, over } = await plain(() => ({ goes: () => world.x < 60 ? { x: world.x, y: 7 } : end }), "path"); lesson.first(); run(1350 + 60 * TICK + 200); assert.notEqual(made[0].style.display, "none"); run(400); assert.equal(made[0].style.display !== "none", stays); over(); }
});

test("hitch: the pale line follows the light until the knot is tied, and no further", async () => {
  const [{ goes }, { show }] = [await first("hitch"), await import("./next/hitch/show.mjs")], { s, next } = show(1); let tied = false, before = 0;
  while (!next()) { tied ||= s.events.some(e => e.kind === "knot"); if (tied) assert.equal(goes(s), false); else { assert.equal(goes(s), s.sun); before++; } } assert.ok(tied && before > 200);
});

test("byabreath: the race after the lesson says how to pass for as long as red is ahead, until the player was through once", async () => {
  const { onward, say } = await first("by-a-breath"), race = (a, b, ...events) => ({ rings: [{ h: a }, { h: b }], events });
  assert.deepEqual([race(0, 1), race(2, 1), { ...race(0, 1), over: true }].map(onward.say), [say(), "", ""]); assert.deepEqual([race(0, 1), race(2, 1, { kind: "through", who: 0 }), race(0, 1, { kind: "through", who: 1 }), race(2, 1, { kind: "beside", who: 0 })].map(onward.did), [false, true, false, false]); assert.equal(onward.times, 1);
  // The page tells the lesson of every step of the race.
  let clock = 0; const made = [], page = await openPage(new URL("./next/by-a-breath/page.mjs?onward", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }), run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; page.frame(); } };
  const make = document.createElement; document.createElement = tag => { const it = make(tag); if (tag === "b") made.push(it); return it; }; run(20); document.querySelector("#how").onclick({}); run(400); assert.equal(made[0].textContent, "First to the top!"); page.down(200, 400); run(5); page.up(200, 400); run(10); assert.deepEqual([made[0].textContent, made[0].style.display], [say(), ""]);
  const { s } = page.playing; s.lead = 1; Object.assign(s.rings[0], { h: s.rings[1].h - .02, x: s.rings[1].x, r: s.rings[1].r * .5, dh: 9 }); for (let i = 0; i < 90 && !s.passes; i++) run(1); assert.ok(s.passes, "nobody passed"); run(3); s.rings[1].h = s.rings[0].h + 3; run(1); assert.ok(!s.over && s.rings[1].h > s.rings[0].h); assert.equal(made[0].style.display, "none", "it is said again after a pass"); document.createElement = make;
});

// A phone, its desk and a lesson, with the page of a game played by hand.
async function told(name = "hitch") {
  const disk = new Map(), rows = [], keep = keepIn(() => ({ getItem: k => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, v), removeItem: k => void disk.delete(k) })), consent = consentOf(keep); let clock = 0;
  await openPage(new URL("./next/double-cross/page.mjs?told" + Math.random(), import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: phone }); globalThis.parent = { shelf: shelfOf(keep) };
  const state = () => ({ seed: 1, tick: 0, score: [0, 0], events: [], over: false }), page = { s: state(), log: [], options: {} };
  const lesson = createLesson({ name, canvas() {}, wake: "", say: () => "", path: () => [{ x: 0, y: 0, ms: 0, down: true }, { x: 50, y: 0, ms: 100, down: true }, { x: 50, y: 0, ms: 0, down: false }], judge: s => s.v, you: () => ({ x: 0, y: 0 }), place: () => [0, 0], begin() {}, done() { page.s = state(); page.log = []; lesson.hush(); }, needs: 1, ideas: [{ id: "one", text: "One!", when: s => s.now }], clock: () => clock });
  page.lesson = lesson.rows; const desk = createDesk({ keep, recorder: { frame() {}, see(desk, kind, more) { if (kind === "lesson" && consent.on) rows.push(more); } } }); desk.open("hitch", undefined);
  return { keep, consent, desk, lesson, page, rows, pass(ms) { clock += ms; }, look: () => desk.look(page, 16), turn(on) { desk.look(page); consent.turn(on); desk.look(page); } };
}
test("a first match that began in private is never told of, however the switch is moved, and Restart begins a new one", async () => {
  const q = await told(), { lesson, look } = q, touch = () => { lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); q.pass(50); look(); }, kinds = () => q.rows.splice(0).map(r => r.what);
  lesson.first(); look(); touch(); assert.deepEqual(kinds(), ["begin", "touch"], "an open one is told");
  q.turn(false); touch(); q.turn(true); touch(); assert.deepEqual(kinds(), [], "on, off and on again: it is not the same phone any more");
  lesson.first(); look(); touch(); assert.deepEqual(kinds(), ["begin", "touch"], "Restart");
  q.turn(false); lesson.first(); touch(); q.pass(4000); q.turn(true); touch(); lesson.saw({ v: { yes: "Yes", x: 0, y: 0, all: true } }); q.pass(1600); lesson.draw({}); look(); assert.deepEqual(kinds(), [], "what began in private was told");
  assert.equal(q.keep.get("learnt:hitch"), undefined, "what was learnt in private is seen in the open"); assert.equal(q.keep.get("apart:learnt:hitch"), 1);
  // The match after it is a match like any other, and it says nothing of the time before.
  q.lesson.hush(); lesson.saw({ now: true }); look(); assert.deepEqual(q.rows.splice(0), [{ game: "hitch", what: "idea", why: "One!" }]);
});
for (const id of Object.keys(TAUGHT)) test(id + ": while the hand shows the move again in the match, the page still tells of the match and never of the hand's copy", async () => {
  let clock = 0; const own = new Map(), disk = { getItem: k => own.get(k) ?? null, setItem: (k, v) => void own.set(k, v), removeItem: k => void own.delete(k) }, page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?again", import.meta.url).href, { newcomer: true, performance: { now: () => clock }, localStorage: disk }), { playing } = page;
  const run = (n, look) => { for (let i = 0; i < n; i++) { clock += 1000 / 60; page.frame(); look?.(i); } };
  run(20); document.querySelector("#how").onclick({}); run(2); const { seed } = playing.s; let was = playing.s.tick;
  run(480, i => { const { s, log } = playing; assert.ok(s.seed === seed && s.tick >= was && s.tick - was < 6 && !log.length, `picture ${i}: from tick ${was} to ${s.tick}`); was = s.tick; });
});
test("the match that waits is asked for once, however often Restart is pressed, and again for the next first match", async () => {
  await openPage(new URL("./next/double-cross/page.mjs?once", import.meta.url).href, { newcomer: true, localStorage: phone }); let now = "the match"; const given = [], back = [];
  const lesson = createLesson({ name: "once", canvas() {}, wake: "", say: () => "", path: () => null, judge: () => null, place: () => [0, 0], match: () => now, begin(wait) { given.push(wait); now = "a practice"; }, done(wait) { back.push(wait); now = "another match"; }, clock: () => 0 });
  lesson.first(); lesson.first(); lesson.first(); document.querySelector("#how").onclick({}); lesson.draw({}); lesson.first(); assert.deepEqual([given, back], [["the match", "the match", "the match", "another match"], ["the match"]]);
});
test("Restart in the open says nothing of a hand that was seen in private", async () => {
  const q = await told(), { lesson } = q, see = () => { for (let i = 0; i < 60; i++) { q.pass(50); lesson.shows({}); lesson.draw({}); } };
  q.turn(false); lesson.first(); see(); q.turn(true); lesson.first(); lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); lesson.saw({ v: { yes: "Yes", x: 0, y: 0, all: true } }); q.look();
  assert.equal(q.rows.find(r => r.what === "right")?.alone, true, "a hand was told of that only a private practice had shown");
});
test("what a private practice has taught stays private, also after a second try that begins once recording is on", async () => {
  const q = await told(), { lesson } = q; q.turn(false); lesson.first(); q.look(); q.turn(true); lesson.hush();
  lesson.saw({ v: { yes: "Yes", x: 0, y: 0, all: true } }); q.pass(1600); lesson.draw({});
  assert.deepEqual([q.keep.get("learnt:hitch"), q.keep.get("apart:learnt:hitch")], [undefined, 1]);
});
test("a private practice that begins while its match is still loading is never told of", async () => {
  const q = await told(), { s } = q.page; q.turn(false); q.desk.open("hitch", undefined); q.page.s = null; q.lesson.first(); q.look(); q.turn(true); q.look(); q.page.s = s; q.look();
  q.lesson.touch("d", 0, 0); q.look(); assert.deepEqual(q.rows, []);
  // The other way round it began in the open, and one that begins now is told of.
  q.lesson.first(); q.look(); assert.deepEqual(q.rows.map(r => r.what), ["begin"]);
});
test("an idea that a private match has shown is kept in private, also when the switch was moved during the match", async () => {
  for (const on of [false, true]) {
    const q = await told(); q.consent.turn(!on); q.lesson.hush(); q.lesson.touch("d", 0, 0); q.page.log.push([0, "d", 0, 0]); q.look(); q.turn(on); q.lesson.saw({ now: true }); q.look();
    assert.deepEqual([q.keep.get("idea:hitch:one"), q.keep.get("apart:idea:hitch:one")], [undefined, 1]); assert.deepEqual(q.rows, []);
  }
});
test("a phone that has played the game before gets no first match, and one that has not does", async () => {
  const q = await told(); assert.equal(q.lesson.wanted, true); q.keep.set("plays:unfell", 4); assert.equal(q.lesson.wanted, true); q.keep.set("plays:hitch", 1); assert.equal(q.lesson.wanted, false);
});
test("a phone that keeps nothing gets the first match once in a page, and again after the switch was moved", async () => {
  const q = await told(), again = () => createLesson({ name: "hitch", canvas() {}, say: () => "", path: () => null, judge: () => null, place: () => [0, 0], begin() {}, done() {} }).wanted, { set } = q.keep; q.keep.set = (name, value) => name.includes("learnt:") ? false : set.call(q.keep, name, value);
  q.lesson.first(); q.lesson.saw({ v: { yes: "Yes", x: 0, y: 0, all: true } }); q.pass(1600); q.lesson.draw({}); assert.equal(again(), false); q.consent.turn(false); q.consent.turn(true); assert.equal(again(), true);
});
test("the hand is told of only when somebody could see it", async () => {
  const q = await told(), { lesson } = q, hands = () => lesson.rows.filter(r => r.what === "hand").length;
  lesson.first(); lesson.shows({}); q.pass(150); for (let i = 0; i < 5; i++) { q.pass(50); lesson.shows({}); } lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); q.pass(100); lesson.shows({}); assert.equal(hands(), 0, "it was touched away while there was only the ring");
  q.pass(3100); lesson.draw({}); for (let i = 0; i < 30; i++) { q.pass(50); lesson.shows({}); } assert.equal(hands(), 1);
});
test("the site takes the rows of a lesson and no made-up ones", () => {
  const takes = row => pieceOk({ v: 1, n: 0, phone: "0".repeat(16), visit: "0".repeat(16), events: [[1, "lesson", row]] }), good = { game: "hitch", what: "right", why: "Tied it! +1", alone: true, uses: 1, ms: 5 };
  assert.ok(takes(good)); assert.ok(takes({ game: "hitch", what: "idea", why: "x" }));
  for (const bad of [{ what: "constructor" }, { what: "toString" }, { what: ["done"] }, { game: "constructor" }, { game: 3 }, { why: 3 }, { why: [1] }, { ms: "soon" }, { ms: null }, { alone: 1 }, { tune: { toString: 1 } }]) assert.ok(!takes({ ...good, ...bad }), JSON.stringify(bad));
  assert.ok(!takes({ toString: 1 })); assert.ok(!takes(undefined));
});

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
async function glassOf(t) {
  const data = await mkdtemp(join(tmpdir(), "lab-lesson-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  // Everything of the lesson that can be seen, looked at in every picture for a while: what lies under the sign?
  const covered = (page, ms) => page.evaluate(ms => new Promise(done => {
    const view = document.querySelector("iframe").contentWindow, inside = view.document, found = new Set(), all = new Set(), end = performance.now() + ms, frame = document.querySelector("iframe").getBoundingClientRect(), sign = document.querySelector("#mark").getBoundingClientRect();
    (function look() {
      for (const q of [".lesson b", ".lesson i", ".lesson .hand-palm", ".lesson .hand-hold", "#how"]) for (const it of inside.querySelectorAll(q)) {
        const b = it.getBoundingClientRect(); if (!b.width || !it.checkVisibility({ opacityProperty: true }) || q === ".lesson b" && !it.textContent) continue; all.add(q);
        if (b.left + frame.left < sign.right && b.right + frame.left > sign.left && b.top + frame.top < sign.bottom && b.bottom + frame.top > sign.top) found.add(q);
      }
      if (performance.now() < end) requestAnimationFrame(look); else done({ found: [...found], all: [...all] });
    })();
  }), ms);
  const now = page => page.evaluate(() => { const view = document.querySelector("iframe").contentWindow, root = view.document.querySelector(".lesson"); return { time: view.performance.now(), rows: view.playing.lesson.length, tick: view.playing.s.tick, drawn: root.innerHTML + [...root.children].map(it => it.style.cssText).join() }; });
  const start = async (id, viewport) => { const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true }); await context.addInitScript(sea => { const chance = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = all => all instanceof Uint32Array ? all.fill(sea) : chance(all); }, SEA[id] ?? 5); const page = await context.newPage(); page.setDefaultTimeout(40000); await page.goto("http://127.0.0.1:" + lab.address().port + "/?game=" + id); return { page, close: () => context.close() }; };
  const open = async (id, viewport) => { const { page, close } = await start(id, viewport); await page.waitForFunction(() => { const view = document.querySelector("iframe")?.contentWindow, hand = view?.document.querySelector(".lesson>div"); return hand && hand.style.display !== "none" && +hand.style.opacity > .9; }); return { page, close }; };
  // A phone with recording off, on a slow line. The sheet is open as soon as the practice has begun.
  const slow = async id => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), page = await context.newPage(), sent = [], at = "http://127.0.0.1:" + lab.address().port + "/"; page.setDefaultTimeout(40000);
    page.on("request", r => { if (r.url().includes("api/trace")) sent.push(...JSON.parse(r.postData()).events.filter(e => e[1] === "lesson").map(e => e[2].what)); });
    const begun = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.playing?.lesson.length > 0);
    await page.goto(at + "?game=" + id); await begun(); await page.tap("#mark"); await page.tap("#off"); assert.equal(await page.textContent("#off"), "Turn on"); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(200);
    await context.route(/\/make\.mjs|\.(png|jpg|webp|mp3|ogg|wav|m4a)(\?|$)/, async route => { await new Promise(r => setTimeout(r, 4000)); await route.continue().catch(() => {}); });
    await page.goto(at + "?game=" + id); await begun(); const early = await page.evaluate(() => !document.querySelector("iframe").contentWindow.playing.s); sent.length = 0; await page.tap("#mark");
    return { page, sent, early };
  };
  return { covered, now, start, open, slow };
}
const real = { skip: !existsSync(browserAt) && "no browser here" };
// Always the same sea (the numbers of a phone and a visit stay random), so that a run says the same as the last one. In these two the hand lay under the sign once; hand.test.mjs tries many more.
const SEA = { hitch: 1322474, unfell: 79191 };
for (const id of Object.keys(TAUGHT)) test(id + " on a phone: the sign that stops the game covers nothing of the lesson, and a stopped lesson stands still", real, async t => {
  const { covered, now, open } = await glassOf(t);
  for (const viewport of [{ width: 390, height: 664 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    const { page, close } = await open(id, viewport), { found, all } = await covered(page, 2500); assert.deepEqual(found, [], "under the sign at " + viewport.width); assert.ok(all.includes(".lesson b") && all.includes(".lesson .hand-palm") && all.includes("#how"), "it was not looked at: " + all);
    if (viewport.width !== 390) { await close(); continue; }
    await page.tap("#mark"); await page.waitForTimeout(150); const was = await now(page); await page.waitForTimeout(1200); assert.deepEqual(await now(page), was, "the lesson went on while it was stopped");
    await page.tap("#on"); await page.waitForFunction(({ time, drawn }) => { const view = document.querySelector("iframe").contentWindow; return view.performance.now() > time + 300 && view.document.querySelector(".lesson").innerHTML !== drawn; }, was);
    // Skip is one touch away. Afterwards the move is shown again from the sheet, and that is no part of the match.
    const how = page.frameLocator("iframe").locator("#how"); assert.equal(await how.textContent(), "Skip practice"); await how.tap(); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.at(-1).what === "skip"); assert.equal(await how.isVisible(), false);
    await page.tap("#mark"); await page.tap(".more:text-is('Show me the move')"); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.at(-1).what === "hand"); assert.equal(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.log.length), 0); await close();
  }
});
// All that a small phone shows of the lesson, from the goal to the hand and then to the match that waits for a touch: do two of its words lie on each other, or one on the button?
const crowd = (page, late = false) => page.evaluate(late => new Promise((done, fail) => {
  const view = document.querySelector("iframe").contentWindow, inside = view.document, found = new Set(), all = new Set(), limit = performance.now() + 35000; let since = 0, band = false;
  (function look() {
    const seen = []; for (const it of inside.querySelectorAll(".lesson b, .lesson i, .who, #how")) { const text = it.textContent, b = it.getBoundingClientRect(); if (text && b.width && it.checkVisibility({ opacityProperty: true })) { seen.push({ text, b }); all.add(text); } }
    seen.forEach((p, i) => seen.slice(0, i).forEach(q => { if (Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left) > 3 && Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top) > 3) found.add(q.text + " / " + p.text); }));
    const counts = inside.querySelector(".lesson strong")?.checkVisibility(), hand = inside.querySelector(".lesson>div"); band ||= counts; if (!since && (late ? band && !counts : hand && hand.style.display !== "none")) since = performance.now();
    if (since && performance.now() > since + 900) done({ found: [...found], all: [...all] }); else if (performance.now() > limit) fail(new Error("it never came so far: " + [...all])); else requestAnimationFrame(look);
  })();
}), late);
const NARROW = [[300, 533], [320, 460], [360, 640], [430, 800]];
for (const id of LESSONS) test(id + " on a phone: no word of the lesson lies on another or on the button, however small the glass", real, async t => {
  const { start } = await glassOf(t); for (const two of [NARROW.slice(0, 2), NARROW.slice(2)]) await Promise.all(two.map(async ([width, height]) => { // Four at once are too slow where a computer draws without a graphics chip.
    const { page, close } = await start(id, { width, height }); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson"));
    const first = await crowd(page); assert.deepEqual(first.found, [], `the lesson at ${width}x${height}`); assert.ok(first.all.includes("Skip practice") && first.all.length > 2, "it was not looked at: " + first.all);
    await page.frameLocator("iframe").locator("#how").tap(); const then = await crowd(page, true); assert.deepEqual(then.found, [], `the match that waits at ${width}x${height}`); await close();
  }));
});
// The names of the game in the framed picture of the rival, from its first moment to its last. A name lies whole inside the frame, its dark rim too, or it lies outside with the rest of the glass. In Double Cross it stands beside its score, and where that lies outside the frame the name is left out (double-cross/page.test.mjs).
const framed = page => page.evaluate(() => new Promise((done, fail) => {
  const inside = document.querySelector("iframe").contentWindow.document, frame = inside.querySelector(".lesson .frame"), cut = new Set(), names = new Set(), limit = performance.now() + 35000; let seen = 0;
  // A name that belongs to a score is written by the style sheet, below the middle of it (kit/roles.mjs).
  const box = it => { const b = it.getBoundingClientRect(); if (!it.dataset.who) return b; const a = inside.defaultView.getComputedStyle(it, "::after"), width = parseFloat(a.width), height = parseFloat(a.height), left = b.left + b.width / 2 - width / 2, top = b.top + parseFloat(a.top); return { left, top, width, right: left + width, bottom: top + height }; };
  (function look() {
    const on = frame.checkVisibility() && frame.dataset.is === "Your rival", f = frame.getBoundingClientRect(), line = frame.clientLeft, rim = 2; if (on) seen++;
    if (on) for (const it of inside.querySelectorAll(".who, [data-who]")) {
      const b = box(it); if (!b.width || !it.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const name = it.dataset.who ?? it.textContent; names.add(name);
      const out = b.left - rim > f.right || b.right + rim < f.left || b.top - rim > f.bottom || b.bottom + rim < f.top, whole = b.left - rim >= f.left + line && b.right + rim <= f.right - line && b.top - rim >= f.top + line && b.bottom + rim <= f.bottom - line; if (!out && !whole) cut.add(name);
    }
    if (seen && !on) done({ cut: [...cut], names: [...names], seen }); else if (performance.now() > limit) fail(new Error("the rival was never shown")); else requestAnimationFrame(look);
  })();
}));
const rival = async (start, id, width, height, spoil) => { const { page, close } = await start(id, { width, height }); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson .frame")); if (spoil) await page.evaluate(spoil); await page.frameLocator("iframe").locator("#how").tap(); const it = await framed(page); await close(); return it; };
for (const id of LESSONS) test(id + " on a phone: the frame around the rival cuts off no name", real, async t => {
  const { start } = await glassOf(t); for (const two of [[[300, 560], [360, 640]], [[390, 844]], [[412, 915]], [[844, 390]]]) await Promise.all(two.map(async ([width, height]) => { const { cut, names, seen } = await rival(start, id, width, height); assert.deepEqual(cut, [], `cut off at ${width}x${height}`); assert.ok(seen > 5, "it was not looked at: " + seen); assert.ok(names.length || id === "doublecross", `no name was seen at ${width}x${height}`); t.diagnostic(`${width}x${height}: ${names.join(", ")}, ${seen} pictures`); }));
});
test("the check on the frame notices a name that its edge cuts off, one beside a score too, and that no name was there", real, async t => {
  const { start } = await glassOf(t), look = (id, width, height, css) => rival(start, id, width, height, `{ const inside = document.querySelector("iframe").contentWindow.document, it = inside.createElement("style"); it.textContent = ${JSON.stringify(css)}; inside.head.append(it); }`);
  assert.deepEqual((await look("unfell", 300, 560, ".who{margin-left:9px}")).cut, ["Violet"]); assert.deepEqual((await look("hitch", 844, 390, "#score [data-who]::after{top:calc(100% + 2px)!important;bottom:auto!important}")).cut, ["You", "Serpent"]);
  assert.deepEqual((await look("unfell", 300, 560, ".who{visibility:hidden}")).names, []);
});
test("the check on crowded words notices a command that lies on the button", real, async t => {
  const { start } = await glassOf(t), { page, close } = await start("hitch", { width: 390, height: 664 }); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson"));
  await page.evaluate(() => { const inside = document.querySelector("iframe").contentWindow.document, { left, top } = inside.querySelector("#how").getBoundingClientRect(), it = inside.createElement("style"); it.textContent = `.lesson b{left:${left}px!important;top:${top}px!important;transform:none!important}`; inside.head.append(it); }); assert.ok((await crowd(page)).found.some(q => q.includes("Skip practice"))); await close();
});
test("the check on the phone notices a command in that corner, and a lesson that only looks stopped", real, async t => {
  const { covered, now, open } = await glassOf(t), { page, close } = await open("hitch", { width: 390, height: 664 }); await page.evaluate(() => { const view = document.querySelector("iframe").contentWindow; const it = view.document.createElement("style"); it.textContent = ".lesson b{left:0!important;top:94%!important;transform:none!important}"; view.document.head.append(it); view.still.stop = () => {}; });
  assert.deepEqual((await covered(page, 300)).found, [".lesson b"]); const was = await now(page); await page.tap("#mark"); await page.waitForTimeout(600); assert.notDeepEqual(await now(page), was); await close();
});
test("on a phone nothing of a first match is sent that began while recording was off, and Restart is told of again", real, async t => {
  const { open } = await glassOf(t), { page, close } = await open("hitch", { width: 390, height: 664 }), sent = []; page.on("request", r => { if (r.url().includes("api/trace")) sent.push(...JSON.parse(r.postData()).events.filter(e => e[1] === "lesson").map(e => e[2].what)); });
  const flip = async () => { await page.tap("#mark"); await page.tap("#off"); await page.tap("#on"); }, touch = () => page.touchscreen.tap(200, 300), flush = () => page.evaluate(() => dispatchEvent(new Event("pagehide")));
  await flip(); await page.waitForTimeout(200); sent.length = 0; await touch(); await page.tap("#mark"); await page.tap("#again"); await touch(); await flip(); await touch(); await page.waitForTimeout(600); await flush(); assert.deepEqual(sent, [], "private practice was sent");
  await page.tap("#mark"); await page.tap("#again"); await page.waitForTimeout(700); await touch(); await page.waitForTimeout(300); await flush(); await page.waitForTimeout(100); assert.deepEqual([sent[0], sent.includes("touch")], ["begin", true]); await close();
});
for (const id of LESSONS) test(id + " on a phone: a private practice is not sent when recording is turned on while the game loads", real, async t => {
  const { slow } = await glassOf(t), { page, sent, early } = await slow(id);
  assert.ok(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.lesson.length > 0)); if (id === "hitch") assert.ok(early, "its match was there already, so nothing was tried");
  await page.tap("#off"); await page.tap("#on"); await page.waitForFunction(() => { const { playing } = document.querySelector("iframe").contentWindow; return playing.s && playing.ready !== false; }); await page.waitForTimeout(700);
  await page.touchscreen.tap(200, 300); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.some(q => q.what === "touch")); await page.waitForTimeout(300); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(100);
  assert.deepEqual(sent, [], "a private practice was sent");
  // Restart begins one in the open, so the wire is not simply dead.
  await page.tap("#mark"); await page.tap("#again"); await page.waitForTimeout(500); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(100); assert.equal(sent[0], "begin");
});
