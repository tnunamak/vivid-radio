// What the recorder promises: a visit can be seen again by somebody who was not there, and
// nobody who plays can tell that it is being written down.
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { load } from "./games/index.mjs";
import { consentOf } from "./kit/consent.mjs";
import { createDesk } from "./kit/desk.mjs";
import { createRecorder } from "./kit/recorder.mjs";
import { createOutbox } from "./kit/outbox.mjs";
import { openSession, replay } from "./kit/session.mjs";
import { pack, tapeOf, unpack, visits } from "./kit/tape.mjs";
import { loadPairs } from "./versions/pairs.mjs";
import { Disk, before, keepOn, oldPage } from "./phones.mjs";
const { pieceOk } = createRequire(import.meta.url)("../play-records.js");

const old = await before(), games = await load(["leap", "root"]), oldGames = await old?.load(["leap", "root"]), settle = () => new Promise(r => setTimeout(r, 5));
class Shelf { m = new Map(); get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
// A phone, and the site it sends to. Time only moves when it is told to.
function phone({ keep = new Map(), shelf = new Shelf(), site = { rows: [], up: true }, ...more } = {}) {
  let now = 1e12; const timers = [], posts = [];
  const recorder = createRecorder({ keep, shelf, clock: () => now, wait: f => timers.push(f), every: () => {}, post: async text => { posts.push(text); if (!site.up) return 0; const body = JSON.parse(text); assert.ok(pieceOk(body), "the site would refuse this: " + text.slice(0, 300)); site.rows.push({ ...body, at: new Date(now).toISOString() }); return 204; }, ...more });
  const told = [], desk = createDesk(games, { keep, tell: (kind, body) => told.push({ kind, ...body }) }), go = (name, body) => { let refused = false; try { desk.do(name, body); } catch { refused = true; } recorder.see(desk, name, body, refused); };
  const play = seconds => { for (let i = 0; i < seconds * 60 && desk.screen === "play"; i++) { now += 1000 / 60; if (i % 7 === 0) desk.do("touch", { type: ["down", "move", "up"][i / 7 % 3], x: 60 + i * 37 % 300, y: 300 + i * 53 % 380 }); desk.match.pass(1 / 60); recorder.frame(desk, 1000 / 60); if (desk.settle()) recorder.frame(desk, 1000 / 60); } };
  return { recorder, desk, told, go, play, keep, shelf, site, posts, timers, pass: ms => { now += ms; } };
}
const watched = run => { const tape = tapeOf(run), end = tape.check; assert.ok(end && tape.whole); assert.equal(replay(games.find(g => g.id === tape.game), { ...tape, ticks: end.ticks }).record().mark, end.mark); };

test("a packed finger is the same finger, and an old list still reads", () => {
  const log = [[3, "d", 0, 760], [3, "m", 0, 760], [3, "m", 0, 760], [4, "m", -12.3, 800.1], [900, "m", -12.3, 800.1], [900, "u", 399.9, .1], [901, "c", 399.9, .1], [70000, "w", 200, 400], [70000, "m", 200, 400]];
  assert.deepEqual(unpack(pack(log)), log); assert.equal(unpack(log), log); assert.equal(unpack(null), null); assert.throws(() => unpack("0?"), /damaged/);
});
test("a whole match comes back from packing step for step", async () => {
  for (const id of ["swallow", "moon", "lead"]) { const { log } = JSON.parse(await readFile(new URL("demos/" + id + ".json", import.meta.url), "utf8")); assert.ok(log.length > 100, id); assert.deepEqual(unpack(pack(log)), log, id); }
});
test("a run somebody quits can be played again to the same end", async () => {
  for (const [game, way] of [["leap", "home"], ["leap", "start"], ["leap", "next"], ["root", "home"]]) {
    const q = phone(); q.go("open", { game }); q.go("start", { seed: 5 }); q.play(1.5); q.recorder.tick(); q.play(.5); q.go(way); q.recorder.flush(); await settle();
    const [visit] = visits(q.site.rows), [run] = visit.runs; assert.equal(run.end.how, way); assert.equal(run.end.quit, true); assert.ok(tapeOf(run).log.length > 10); watched(run);
  }
});
test("a page closed in the middle of a run loses nothing that had happened", async () => {
  const q = phone(); q.go("open", { game: "root" }); q.go("start", { seed: 5 }); q.play(2); q.go("pause"); q.recorder.away(true); await settle(); // The page is gone. Nothing more is called.
  const [visit] = visits(q.site.rows), [run] = visit.runs; assert.equal(run.end, null); assert.equal(visit.events.at(-1).kind, "hidden"); assert.equal(run.ticks, q.desk.match.s.tick); watched(run);
});
test("what could not be sent waits on the phone and goes with the next visit", async () => {
  const first = phone({ site: { rows: [], up: false } }); first.go("open", { game: "leap" }); first.go("start", { seed: 5 }); first.play(1); first.recorder.flush(); await settle();
  assert.equal(first.site.rows.length, 0); assert.ok(first.shelf.length > 0);
  const later = phone({ keep: first.keep, shelf: first.shelf }); for (const f of later.timers.splice(0)) f(); await settle(); await settle();
  const all = visits(later.site.rows); assert.ok(all.some(v => v.runs.length === 1)); assert.equal(first.shelf.length, 0); assert.equal(new Set(later.site.rows.map(r => r.phone)).size, 1); watched(all.find(v => v.runs.length).runs[0]);
});
test("a signal that comes back sends what was missed, in the same visit", async () => {
  const q = phone({ site: { rows: [], up: false } }); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.play(1); q.recorder.tick(); await settle(); q.play(.5); q.recorder.tick(); await settle(); assert.equal(q.site.rows.length, 0);
  const tries = q.posts.length; q.recorder.tick(); await settle(); assert.equal(q.posts.length, tries, "it asks again only after a while"); q.site.up = true; q.pass(5000); for (const f of q.timers.splice(0)) f(); await settle(); q.go("home"); q.recorder.tick(); await settle(); await settle();
  const [visit] = visits(q.site.rows); assert.deepEqual(visit.missing, []); watched(visit.runs[0]);
});
test("a run carried on in a later visit is whole there", async () => {
  const first = phone(); first.go("open", { game: "root" }); first.go("start", { seed: 5 }); first.play(1); first.go("home");
  const later = phone({ keep: first.keep }); later.go("open", { game: "root" }); later.go("carry"); later.play(1); later.go("home"); later.recorder.flush(); await settle();
  const [run] = visits(later.site.rows)[0].runs; assert.equal(run.carried, true); assert.ok(run.tick > 0 && run.ticks > run.tick); watched(run);
});
test("pieces that come twice, late or not at all are put right or owned up to", async () => {
  const q = phone(); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); for (let i = 0; i < 3; i++) { q.play(.4); q.recorder.tick(); await settle(); } q.go("home"); q.recorder.flush(); await settle();
  const { rows } = q.site; assert.ok(rows.length >= 4); watched(visits([...rows].reverse().concat(rows[1]))[0].runs[0]);
  const holed = visits(rows.filter(r => r.n !== 1))[0]; assert.deepEqual(holed.missing, [[1, 1]]); assert.equal(tapeOf(holed.runs[0]).whole, false);
});
test("sound is said to be stuck only when it is", async () => {
  let beat = 0; const heard = async moves => { const q = phone({ sound: () => ["running", moves ? beat += .1 : 5] }); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.play(2); q.recorder.tick(); q.pass(5); q.recorder.tick(); if (moves) beat -= .1; q.play(2); q.recorder.tick(); q.recorder.flush(); await settle(); return visits(q.site.rows)[0].events.filter(e => e.kind === "sound").map(e => e.state); };
  assert.deepEqual(await heard(true), ["running"]); assert.deepEqual(await heard(false), ["running", "stuck"]);
});
test("a made-up visit cannot name a file, ask for endless work or break the reading of others", () => {
  const start = more => [0, "start", { run: 0, game: "leap", seed: 1, height: 760, level: 0, ...more }], read = (...events) => visits([{ visit: "ab".repeat(8), phone: "cd".repeat(8), n: 0, at: "2026-12-20T20:00:00Z", events }])[0].runs;
  assert.equal(read(start()).length, 1); for (const more of [{ game: "../../x" }, { game: 7 }, { version: "root-line" }, { version: "leap-../x" }, { seed: "1" }, { height: 1e9 }, { run: 1e9 }, { run: "__proto__" }, { tick: 1e12 }]) assert.equal(read(start(more)).length, 0, JSON.stringify(more));
  assert.equal(read(start(), [1, "hand", { run: 0, tick: 1e12 }])[0].ticks, 0); assert.equal(read(start(), [1, "hand", { run: 0, tick: 5, log: "5zzzz" }]).map(tapeOf)[0].whole, false); assert.equal(read(start(), [1, "frames", { run: 0, h: 3, late: "x", long: 4 }]).length, 1);
});
test("turned off means nothing is sent, nothing waits and the phone has no number", async () => {
  const off = phone({ keep: new Map([["quiet", true]]) }); off.go("open", { game: "leap" }); off.go("start", { seed: 5 }); off.play(1); off.recorder.tick(); off.recorder.away(true); await settle();
  assert.deepEqual([off.posts.length, off.shelf.length, off.keep.has("phone")], [0, 0, false]);
  const q = phone({ site: { rows: [], up: false } }); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.play(1); q.recorder.tick(); await settle(); assert.ok(q.shelf.length > 0);
  const sent = q.posts.length; q.recorder.turn(false); q.site.up = true; for (const f of q.timers.splice(0)) f(); q.play(1); q.go("home"); q.recorder.tick(); q.recorder.flush(); await settle();
  assert.deepEqual([q.posts.length, q.shelf.length, q.keep.get("phone"), q.recorder.on, q.recorder.visit], [sent, 0, null, false, null]);
  q.recorder.turn(true); q.go("open", { game: "leap" }); q.recorder.flush(); await settle(); assert.ok(q.posts.length > sent);
});
test("a phone that keeps nothing can still turn it off", async () => {
  const q = phone({ keep: { get: () => undefined, set() {} }, shelf: null }); assert.equal(q.recorder.on, true); q.recorder.turn(false); q.go("open", { game: "leap" }); q.recorder.flush(); await settle(); assert.deepEqual([q.recorder.on, q.posts.length], [false, 0]);
});
test("a recorder that breaks is never noticed by the game", () => {
  const boom = () => { throw new Error("broken"); };
  for (const more of [{ clock: boom }, { sound: boom, about: boom }, { post: boom }, { shelf: { get length() { return boom(); }, setItem: boom, getItem: boom, removeItem: boom } }, { keep: { get: name => name === "phone" ? boom() : undefined, set() {} } }]) {
    const keep = new Map(), desk = createDesk(games, { keep }), recorder = createRecorder({ keep, post: async () => 204, every: () => {}, wait: () => {}, ...more });
    for (let i = 0; i < 9; i++) { desk.do("open", { game: "leap" }); recorder.see(desk, "open", {}); desk.do("start"); recorder.see(desk, "start", {}); desk.do("touch", { type: "down", x: 9, y: 9 }); desk.match.pass(.1); recorder.frame(desk, 16); recorder.drew(1); recorder.touch(1); recorder.fault({ get length() { return boom(); }, toString: boom }); recorder.tick(); recorder.away(true); recorder.flush(); }
  }
});
test("watching changes nothing: the match is the same with and without it", () => {
  const q = phone(); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.play(2); q.recorder.tick(); const seen = q.desk.match.record();
  const alone = replay(games[0], seen); assert.equal(alone.record().mark, seen.mark); assert.deepEqual(q.desk.match.log, openSession(games[0], seen).log.concat(seen.log));
});
test("a phone that stays without a signal does not fill up", async () => {
  const q = phone({ site: { rows: [], up: false } }); q.go("open", { game: "leap" }); q.go("start", { seed: 5 });
  for (let i = 0; i < 120; i++) { for (let k = 0; k < 6; k++) q.recorder.fault("x".repeat(160)); for (let k = 0; k < 160; k++) q.recorder.idle("home", k, i); q.recorder.tick(); } await settle();
  assert.ok([...q.shelf.m.values()].join("").length < 1e6);
});
test("nothing played while recording was off is ever sent, not from a match that goes on, nor from one put down, nor in a later visit", async () => {
  const sent = q => JSON.stringify(q.site.rows), runs = q => visits(q.site.rows).flatMap(v => v.runs);
  // It began while recording was off, and goes on when it is on again.
  const began = phone(); began.recorder.turn(false); began.go("open", { game: "leap" }); began.go("start", { seed: 5001 }); began.play(1); began.go("pause"); began.recorder.turn(true); began.go("resume"); began.play(.5); began.go("home"); began.recorder.flush(); await settle();
  assert.deepEqual(runs(began), []); assert.doesNotMatch(sent(began), /"log"|5001/); began.go("open", { game: "leap" }); began.go("start", { seed: 5002 }); began.play(1); began.recorder.flush(); await settle(); assert.deepEqual(runs(began).map(r => r.seed), [5002], "the next match is recorded again"); watched(runs(began)[0]);
  assert.doesNotMatch(sent(began), /"best"|"plays"/, "a best score from then says how it went");
  // It began while recording was on, and ran while it was off.
  const ran = phone(); ran.go("open", { game: "leap" }); ran.go("start", { seed: 5 }); ran.play(.5); ran.recorder.tick(); await settle(); const before = ran.site.rows.length; ran.recorder.turn(false); ran.play(.5); ran.recorder.turn(true); ran.go("pause"); ran.go("resume"); ran.play(.5); ran.go("home"); ran.recorder.flush(); await settle();
  assert.doesNotMatch(JSON.stringify(ran.site.rows.slice(before)), /"log"|"start",\{"run"/);
  // Put down while recording was off, or after it was turned on again, and carried on in another visit.
  for (const late of [false, true]) {
    const down = phone(); down.recorder.turn(false); down.go("open", { game: "root" }); down.go("start", { seed: 5 }); down.play(1); if (!late) down.go("home"); down.recorder.turn(true); if (late) down.go("home");
    const next = phone({ keep: down.keep, shelf: down.shelf, site: down.site }); next.go("open", { game: "root" }); next.go("carry"); next.play(1); next.go("home"); next.recorder.flush(); await settle(); assert.deepEqual(runs(next), [], "put down " + (late ? "after" : "before")); assert.deepEqual([...down.told, ...next.told], []);
  }
  // A page that was asleep missed the news. What is written on the phone counts.
  const asleep = phone(); asleep.go("open", { game: "leap" }); asleep.go("start", { seed: 5 }); asleep.keep.set("quiet", true); asleep.play(1); asleep.recorder.tick(); asleep.recorder.away(true); await settle(); assert.equal(asleep.recorder.on, false); assert.deepEqual(asleep.site.rows, []);
});
test("what waits on the phone is thrown away when recording is turned off, and does not come in a later visit", async () => {
  const first = phone({ site: { rows: [], up: false } }); first.go("open", { game: "leap" }); first.go("start", { seed: 5 }); first.play(1); first.recorder.tick(); await settle(); assert.ok(first.shelf.length > 0); const kept = [...first.shelf.m];
  first.recorder.turn(false); for (const [k, v] of kept) first.shelf.setItem(k, v); /* another page wrote it in the same moment */ first.recorder.turn(true); first.site.up = true;
  const later = phone({ keep: first.keep, shelf: first.shelf }); for (const f of later.timers.splice(0)) f(); later.recorder.flush(); await settle(); await settle(); assert.deepEqual(visits(later.site.rows).flatMap(v => v.runs), []);
});
test("a page that hears late that recording was turned off does not undo that it is on again", async () => {
  const a = phone(), b = phone({ keep: a.keep, shelf: a.shelf }); b.go("open", { game: "leap" }); b.go("start", { seed: 5 }); b.play(.5); a.recorder.turn(false); a.recorder.turn(true); const number = a.keep.get("phone");
  b.recorder.turn(false, true); assert.equal(a.keep.get("quiet"), false); assert.equal(a.keep.get("phone"), number); b.recorder.turn(true, true); b.go("pause"); b.go("resume"); b.play(.5); b.go("home"); b.recorder.flush(); await settle(); assert.deepEqual(visits(b.site.rows).flatMap(v => v.runs), []); assert.equal(b.site.rows.every(r => r.phone === number), true);
});
test("a choice between two games played while recording was off is told by no way, and one between two that were allowed is", async () => {
  const q = phone(), over = async game => { q.go("open", { game }); q.go("start", { seed: 5 }); q.play(.5); q.desk.match.s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); q.go("home"); }, sent = async () => { q.recorder.flush(); await settle(); return q.site.rows.flatMap(r => r.events).filter(e => e[2]?.name === "prefer").length; };
  q.recorder.turn(false); await over("leap"); await over("root"); q.recorder.turn(true); q.go("prefer", { game: "root" }); assert.deepEqual([q.told, await sent()], [[], 0]);
  // One of the two in private is enough. Said again later, about matches that were allowed, it goes.
  const r = phone(); Object.assign(q, r); q.recorder.turn(false); await over("leap"); q.recorder.turn(true); await over("root"); q.go("prefer", { game: "root" }); assert.deepEqual([q.told.map(t => t.kind), await sent()], [["play"], 0]);
  q.keep.set("asked", []); await over("leap"); await over("root"); q.go("prefer", { game: "root" }); assert.deepEqual([q.told.filter(t => t.kind === "feel").map(t => [t.game, t.over]), await sent()], [[["root", "leap"]], 1]);
});
test("a rating keeps the score of a match that was allowed, and never that of one played in private", () => {
  const q = phone(), rated = () => { q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.play(.5); q.desk.match.s.end("Test"); q.desk.settle(); return () => { q.go("rate", { feel: "fine" }); const { score, plays } = q.told.at(-1); return [typeof score, plays]; }; };
  assert.deepEqual(rated()(), ["number", 1]); q.recorder.turn(false); const later = rated(); q.recorder.turn(true); assert.deepEqual(later(), ["undefined", undefined]); assert.deepEqual(rated()(), ["number", undefined]);
});

// The pages of the version before, their real code, on the same phone.
const none = { every: () => {}, wait: () => {}, clock: () => 1e12 }, gone = !old && "the version before is not in this copy of git", told = posts => posts.flatMap(p => p.events).filter(e => e[1] === "start" || e[1] === "hand");
function pagesOn(disk) { const keep = keepOn(disk), rows = [], q = phone({ keep, shelf: disk }); q.desk = createDesk(games, { keep, tell: (kind, body) => rows.push(body) }); q.go = (name, body) => { let refused = false; try { q.desk.do(name, body); } catch { refused = true; } q.recorder.see(q.desk, name, body, refused); return !refused; }; q.rows = rows; q.touch = () => { q.desk.do("touch", { type: "down", x: 200, y: 500 }); q.desk.match.pass(.05); q.recorder.frame(q.desk, 16); }; return q; }
const oldOn = disk => { const posts = [], rows = [], q = oldPage(old, oldGames, disk, { post: async text => { posts.push(JSON.parse(text)); return 204; }, row: (kind, body) => rows.push(body) }); return Object.assign(q, { posts, rows, touch() { q.desk.do("touch", { type: "down", x: 200, y: 500 }); q.desk.match.pass(.05); q.recorder.frame(q.desk, 16); } }); };
test("a private run saved by the version before is carried on in private", { skip: gone }, async () => {
  const disk = new Disk(), was = oldOn(disk); was.tap(); was.go("open", { game: "root" }); was.go("start", { seed: 5001 }); was.touch(); was.go("home"); was.tap(); await settle(); assert.deepEqual(told(was.posts), []);
  const q = pagesOn(disk); q.go("open", { game: "root" }); assert.ok(q.go("carry"), "it can still be carried on"); q.touch(); q.go("home"); q.recorder.flush(); await settle(); assert.deepEqual([told(q.site.rows), q.rows], [[], []]);
  q.go("open", { game: "root" }); assert.ok(q.go("carry")); q.go("home"); q.recorder.flush(); await settle(); assert.deepEqual([told(q.site.rows), q.rows], [[], []]);
});
test("a page of the version before that switches off and on closes what is played on the new page", { skip: gone }, async () => {
  const disk = new Disk(), was = oldOn(disk), q = pagesOn(disk); q.go("open", { game: "leap" }); q.go("start", { seed: 5001 }); q.touch(); was.tap(); q.desk.do("touch", { type: "down", x: 111, y: 500 }); q.desk.match.pass(.05); was.tap(); q.touch(); q.go("home"); q.recorder.flush(); await settle();
  assert.deepEqual([told(q.site.rows), q.rows], [[], []]); q.go("open", { game: "leap" }); q.go("start", { seed: 5002 }); q.touch(); q.go("home"); q.recorder.flush(); await settle(); assert.deepEqual(q.rows.map(r => r.seed), [5002], "the next match is recorded");
  // The old page answers every switch by writing it once more. That must not go on for ever, nor count as another.
  const number = disk.m.get("lab:phone"); was.hears(); was.hears(); assert.equal(disk.m.get("lab:phone"), number); assert.equal(q.recorder.on, true);
});
test("a private run saved by the new version is not there for a page of the version before", { skip: gone }, async () => {
  const disk = new Disk(), was = oldOn(disk), q = pagesOn(disk); q.recorder.turn(false); was.hears(); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); q.touch(); q.go("home"); q.recorder.turn(true); was.hears();
  was.go("open", { game: "root" }); assert.equal(was.go("carry"), false); was.go("start", { seed: 9 }); was.go("home"); was.recorder.flush(); await settle(); assert.doesNotMatch(JSON.stringify([events(was.posts), was.rows]), /5001/);
  const later = pagesOn(disk); later.go("open", { game: "root" }); assert.ok(later.go("carry"), "the new page still has it"); assert.equal(later.desk.match.seed, 5001);
});
test("a phone that can no longer be read is quiet, and only a tap on the switch changes that", async () => {
  for (const off of [true, false]) {
    const disk = new Disk(), q = pagesOn(disk); if (off) q.recorder.turn(false); disk.blind = true; const play = seed => { q.go("open", { game: "leap" }); q.go("start", { seed }); q.touch(); q.go("home"); q.recorder.flush(); }; q.recorder.tick(); assert.equal(q.recorder.on, false); play(1); await settle(); assert.deepEqual([told(q.site.rows), q.rows], [[], []]);
    disk.blind = false; assert.equal(q.recorder.on, false, "it stays as it was last seen"); play(2); disk.blind = true; q.recorder.turn(true); play(3); await settle(); assert.equal(q.recorder.on, true); assert.deepEqual(q.rows.map(r => r.seed), [3]);
  }
  const odd = new Disk(); odd.m.set("lab:quiet", '"maybe"'); assert.equal(pagesOn(odd).recorder.on, false); odd.m.set("lab:quiet", "{"); assert.equal(pagesOn(odd).recorder.on, false);
});
test("a rating the phone will not let go of is not posted again, and one it will not take still goes", async () => {
  const disk = new Disk(), keep = keepOn(disk), recorder = createRecorder({ ...none, keep, shelf: disk, post: async () => 204 }), came = []; let answer; const box = createOutbox({ keep, post: body => { came.push(body.feel); return new Promise(r => { answer = r; }); } });
  box.add({ feel: "one" }); await settle(); box.add({ feel: "two" }); disk.stuck = true; recorder.turn(false); answer(true); await settle(); assert.deepEqual(came, ["one"]); assert.equal(recorder.on, false); box.flush(); await settle(); assert.deepEqual(came, ["one"]);
  recorder.turn(true); box.flush(); await settle(); assert.deepEqual(came, ["one"], "switched on again, it is still from before"); box.add({ feel: "three" }); await settle(); answer(true); await settle(); assert.deepEqual(came, ["one", "three"], "a full phone must not eat a rating");
  const full = new Disk(); full.m.set("lab:said", "[]"); const roomy = keepOn(full), sent = [], late = createOutbox({ keep: roomy, post: async body => { sent.push(body); return up; } }); let up = false; full.stuck = true; late.add({ feel: "four" }); await settle(); up = true; late.flush(); await settle(); late.flush(); await settle(); assert.deepEqual(sent, [{ feel: "four" }, { feel: "four" }]);
});
// What was sent, without the random numbers of the phone and the visit: those may hold any three digits.
const events = pieces => pieces.flatMap(p => p.events);
// A phone that will not write: "off" is then known to this page only, and a reload finds the number of before.
const touchAt = (q, x) => { q.desk.do("touch", { type: "down", x, y: 500 }); q.desk.match.pass(.05); q.recorder.frame(q.desk, 16); }, sentBy = q => JSON.stringify([q.site.rows.flatMap(r => r.events).filter(e => e[1] === "hand" && e[2].log).map(e => unpack(e[2].log)), q.rows.map(r => unpack(r.log))]), saves = disk => [...disk.m].filter(([k]) => /^lab:(run|apart):root/.test(k)).map(([, v]) => JSON.parse(v.replace(/^~/, "")));
test("a private run that is saved never becomes one that may be sent, not even when the phone forgot that recording was off", async () => {
  const disk = new Disk(), q = pagesOn(disk); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); touchAt(q, 201); q.go("home"); disk.stuck = true; q.recorder.turn(false); disk.stuck = false;
  q.go("open", { game: "root" }); assert.ok(q.go("carry")); touchAt(q, 333); q.go("home"); assert.ok(saves(disk).every(run => !run?.stamp), "a private save has a stamp");
  const later = pagesOn(disk); assert.equal(later.recorder.on, true, "the phone could not write it down"); later.go("open", { game: "root" }); assert.ok(later.go("carry"), "it can still be carried on"); assert.match(JSON.stringify(later.desk.match.log ?? later.desk.match.session?.log), /333/); touchAt(later, 202); later.go("home"); later.recorder.flush(); await settle();
  assert.doesNotMatch(sentBy(later), /333/); assert.deepEqual([told(later.site.rows), later.rows], [[], []]);
});
test("a best score and a count of plays made in private are shown here and never told", async () => {
  const disk = new Disk(), over = (q, score) => { q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); touchAt(q, 201); q.desk.match.s.score = score; q.desk.match.s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); }, card = q => q.desk.do("games").find(it => it.id === "leap");
  const q = pagesOn(disk); over(q, 40); disk.stuck = true; q.recorder.turn(false); disk.stuck = false; over(q, 900); assert.deepEqual([q.desk.last.beat, q.desk.last.best, card(q).best, card(q).plays], [40, 900, 900, 2]);
  const later = pagesOn(disk); assert.deepEqual([later.recorder.on, card(later).best, card(later).plays], [true, 40, 1], "what was done in private is seen in private"); over(later, 50); assert.deepEqual([later.desk.last.beat, later.desk.last.best], [40, 50]); later.go("rate", { feel: "fine" }); later.recorder.flush(); await settle();
  const [start] = told(later.site.rows); assert.deepEqual([start[2].best, start[2].plays], [40, 2], "the match before and this one"); assert.deepEqual([later.rows.at(-1).score, later.rows.at(-1).plays], [50, 2]); later.recorder.turn(false); assert.deepEqual([card(later).best, card(later).plays], [900, 2], "and it is there again when recording is off");
});
test("a nearly full phone never loses a run that is put down in private", async () => {
  const disk = new Disk(), q = pagesOn(disk); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); touchAt(q, 201); q.go("home"); disk.full = true; q.recorder.turn(false); disk.full = true; q.go("open", { game: "root" }); assert.ok(q.go("carry")); touchAt(q, 333); q.go("pause");
  assert.ok(saves(disk).some(Boolean), "the run is gone"); assert.ok(saves(disk).every(run => !run?.stamp), "a private save has a stamp"); const later = pagesOn(disk); later.recorder.turn(true); later.go("open", { game: "root" }); assert.ok(later.go("carry")); touchAt(later, 202); later.go("home"); later.recorder.flush(); await settle(); assert.deepEqual([told(later.site.rows), later.rows], [[], []]);
  // Not even that fits: what was there before the private part stays as it was.
  const none = new Disk(), r = pagesOn(none); r.go("open", { game: "root" }); r.go("start", { seed: 5002 }); touchAt(r, 201); r.go("home"); const before = JSON.stringify(saves(none)); r.recorder.turn(false); r.go("open", { game: "root" }); r.go("carry"); none.stuck = true; touchAt(r, 333); r.go("home"); assert.equal(JSON.stringify(saves(none)), before);
});
test("a nearly full phone still remembers that recording was turned off", () => {
  const disk = new Disk(), q = pagesOn(disk); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); touchAt(q, 201); disk.room = disk.size; q.recorder.turn(false); assert.equal(pagesOn(disk).recorder.on, false);
});
// A match on toys: what a real game learns from one is only a number for the next, so a whole match is one step.
const toy = more => ({ name: "", how: "", tip: "", start: () => {}, begin: s => { s.taps = 0; }, step(s, i) { if (i.pressed) { s.taps++; s.score += 1; } }, draw() {}, ...more });
const learners = [toy({ id: "bowl", fit: form => ({ rival: form?.rival ?? -.7 }), form: (was, s) => ({ rival: Math.round(((was?.rival ?? -.7) + (s.won ? .1 : -.1)) * 10) / 10 }) }), toy({ id: "climb", ladder: ["One.", "Two.", "Three.", "Four."] })], [bowl] = await load(["bowl"]);
function learner(disk, list = learners) {
  const q = { sent: [], desk: null, recorder: null, sit() {
    const keep = keepOn(disk); q.recorder = createRecorder({ ...none, keep, shelf: disk, post: async text => { for (const [, kind, more] of JSON.parse(text).events) if (kind === "start" || kind === "do" && more.level != null) q.sent.push({ kind, ...more }); return 204; } });
    q.desk = createDesk(list, { keep, tell: (kind, { log, ticks, mark, why, ...body }) => q.sent.push({ kind, ...body }) }); return q; },
    go(name, body) { let refused = false; try { q.desk.do(name, body); } catch { refused = true; } q.recorder.see(q.desk, name, body, refused); return !refused; },
    match(game, seed, won = true, more) { if (q.desk.game?.id !== game) q.go("open", { game }); if (!q.go("start", { seed, ...more })) return false; q.desk.do("touch", { type: "down", x: 200, y: 500 }); q.desk.match.pass(.02); const { s } = q.desk.match; Object.assign(s, { score: won ? 40 : 10, mine: won ? 5 : 0, theirs: won ? 0 : 5 }); won ? s.win("Test") : s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); return true; },
    async all() { q.recorder.flush(); await settle(); return q.sent; } }; return q.sit();
}
const lessons = ({ sent }) => sent.filter(q => q.kind === "start" || q.kind === "play").map(({ kind, seed, tune, level, best, plays }) => JSON.stringify({ kind, seed, tune, level, best, plays }));
test("how strong the next rival is, and which level is open, tell nothing of matches played in private", async () => {
  const rival = async (matches, won) => { const q = learner(new Disk(), [bowl]); q.recorder.turn(false); for (let i = 0; i < matches; i++) q.match("bowl", 10 + i, won); q.recorder.turn(true); q.match("bowl", 99); return (await q.all()).find(e => e.kind === "start" && e.seed === 99).tune.rival; };
  const never = await rival(0); assert.deepEqual([await rival(4, true), await rival(4, false)], [never, never]);
  const disk = new Disk(), q = learner(disk), card = () => q.desk.do("games").find(it => it.id === "climb"), level = () => card().level; q.match("climb", 1); assert.equal(level(), 1); q.recorder.turn(false); assert.equal(level(), 1, "what is open is open in private too"); q.match("climb", 2); q.match("climb", 3); assert.equal(level(), 3);
  // The last match was a private one at level 2, and the next would be 3. Here it is the open 1 again, also by name.
  q.recorder.turn(true); assert.equal(level(), 1); assert.equal(q.go("start", { seed: 4, level: 3 }), false); q.match("climb", 5); assert.equal(q.desk.last.level, 1); assert.equal((await q.all()).some(e => e.level > 1), false, JSON.stringify(q.sent));
  q.recorder.turn(false); assert.equal(level(), 3, "the height is not lost"); q.sit(); assert.equal(level(), 3); q.recorder.turn(true); assert.equal(level(), 2);
});
test("with a few characters left on the phone a best score, a count and a level made in private are kept, and still not told", async () => {
  for (const left of [8, 5]) {
    const disk = new Disk(), q = pagesOn(disk), card = () => q.desk.do("games").find(it => it.id === "leap"), over = score => { q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); touchAt(q, 201); q.desk.match.s.score = score; q.desk.match.s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); q.go("home"); };
    over(40); q.recorder.turn(false); disk.room = disk.size + left; over(900); assert.deepEqual([card().best, card().plays], [900, 2], left + " left"); const later = pagesOn(disk); assert.equal(later.desk.do("games").find(it => it.id === "leap").best, 900);
    later.recorder.turn(true); disk.room = Infinity; later.go("open", { game: "leap" }); later.go("start", { seed: 6 }); touchAt(later, 201); later.go("home"); later.go("rate", { feel: "fine" }); later.recorder.flush(); await settle(); assert.doesNotMatch(JSON.stringify([events(later.site.rows), later.rows]), /900/); assert.notEqual(later.desk.do("games").find(it => it.id === "leap").best, 900);
    // Not even a page of the version before finds it there.
    if (old) { const was = oldOn(disk), shown = was.desk.do("games").find(it => it.id === "leap"); assert.doesNotMatch(JSON.stringify(shown), /900/); }
  }
});
test("a private run on a full phone is not there for a page of the version before", { skip: gone }, async () => {
  const disk = new Disk(), q = pagesOn(disk); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); touchAt(q, 201); q.go("home"); const was = oldOn(disk); q.recorder.turn(false); was.hears(); disk.full = true; q.go("open", { game: "root" }); assert.ok(q.go("carry")); touchAt(q, 333); q.go("home"); q.recorder.turn(true); was.hears();
  const later = pagesOn(disk); later.go("open", { game: "root" }); assert.ok(later.go("carry"), "it is there for this one"); assert.match(JSON.stringify(later.desk.match.log ?? later.desk.match.session?.log), /333/);
  was.go("open", { game: "root" }); assert.equal(was.go("carry"), false); was.go("start", { seed: 9 }); was.go("home"); was.recorder.flush(); await settle(); assert.doesNotMatch(JSON.stringify([events(was.posts), was.rows]), /5001|333/);
});
test("a page says when it cannot be sure that off will last, and not when nobody chose anything", () => {
  const lasts = work => { const disk = new Disk(), keep = keepOn(disk), consent = consentOf(keep); work(disk, consent); return [consent.on, consent.kept]; };
  assert.deepEqual(lasts((disk, consent) => consent.turn(false)), [false, true]); assert.deepEqual(lasts((disk, consent) => { disk.stuck = true; consent.turn(false); }), [false, false]);
  assert.deepEqual(lasts((disk, consent) => { disk.blind = true; consent.turn(true); consent.turn(false); }), [false, false], "nothing can be read"); assert.deepEqual(lasts((disk, consent) => { consent.turn(false); disk.blind = true; }), [false, true], "it was written down before");
  assert.deepEqual(lasts(disk => { disk.blind = true; }), [false, true], "nobody chose");
});
// The update itself. What the page of the version before has left on a phone is what somebody has won so far.
const long = async load => (await load()).filter(game => Array.isArray(game.ladder)), wins = (q, score = 77) => { const { s } = q.desk.match; s.score = score; s.win("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); };
const updated = (disk, list, pairs = []) => { const q = pagesOn(disk); q.rows = []; q.desk = createDesk(list, { keep: keepOn(disk), pairs, tell: (kind, body) => q.rows.push({ kind, ...body }) }); q.of = id => q.desk.do("games").find(it => it.id === id); return q; };
test("a long run of the version before is carried on to its best score and next level, and never sent, in every game that has them", { skip: gone }, async () => {
  const now = await long(load), then = await long(old.load); assert.ok(now.length > 1); assert.deepEqual(then.map(g => g.id), now.map(g => g.id));
  for (const { id, ladder } of now) for (const was of ["never off", "off once", "off once, twice put down", "off now"]) {
    const what = id + ", " + was, disk = new Disk(), before = Object.assign(oldPage(old, then, disk, { post: async () => 204 })); before.touch = () => { before.desk.do("touch", { type: "down", x: 200, y: 500 }); before.desk.match.pass(.4); before.desk.do("touch", { type: "up", x: 260, y: 520 }); before.desk.match.pass(.4); };
    if (was !== "never off") { before.tap(); before.tap(); } before.go("open", { game: id }); before.go("start", { seed: 70389 }); before.touch(); before.go("home"); if (was === "off now") before.tap(); assert.match([...disk.m.keys()].join(), new RegExp("lab:run:" + id), what);
    let q = updated(disk, now); assert.equal(q.recorder.on, was !== "off now"); assert.equal(q.of(id).waiting, true, what); q.go("open", { game: id }); assert.ok(q.go("carry"), what); assert.equal(q.desk.match.seed ?? q.desk.match.session.seed, 70389);
    if (was.endsWith("down")) { q.touch(); q.go("home"); q = updated(disk, now); q.go("open", { game: id }); assert.ok(q.go("carry"), what); } q.touch(); wins(q); assert.deepEqual([q.of(id).best, q.of(id).level, q.desk.last.climbed], [77, 1, true], what); q.go("home"); q.recorder.flush(); await settle();
    const sent = told(q.site.rows).length + q.rows.length; assert.equal(sent, 0, what);
    const later = updated(disk, now); assert.deepEqual([later.of(id).best, later.of(id).level], [77, 1], what + ", in the next visit"); assert.equal(later.of(id).told.best, was === "off now" ? 0 : undefined, what);
    assert.ok(later.go("open", { game: id })); assert.ok(later.go("start", { seed: 1, level: 1 }), what + ": level 2 is locked"); wins(later, 99); assert.equal(later.of(id).best, 99); assert.equal(later.of(id).told.best, was === "off now" ? 0 : 99, "the next best is an open one"); assert.equal(ladder.length > 1, true);
  }
});
test("a run put down in the open is still won in the open after recording was off and on, and is not sent", async () => {
  const disk = new Disk(), q = pagesOn(disk), root = () => q.desk.do("games").find(it => it.id === "root"); q.go("open", { game: "root" }); q.go("start", { seed: 5001 }); q.touch(); q.go("home"); q.recorder.flush(); await settle(); const had = [told(q.site.rows).length, q.rows.length]; q.recorder.turn(false); q.recorder.turn(true);
  q.go("open", { game: "root" }); assert.ok(q.go("carry")); q.touch(); wins(q); q.recorder.flush(); await settle(); assert.deepEqual([root().best, root().level, root().told.best], [77, 1, undefined]); assert.deepEqual([told(q.site.rows).length, q.rows.length], had);
  // One private touch, and it is won in private.
  const other = new Disk(), r = pagesOn(other), mine = () => r.desk.do("games").find(it => it.id === "root"); r.go("open", { game: "root" }); r.go("start", { seed: 5001 }); r.touch(); r.go("home"); r.recorder.turn(false); r.recorder.turn(true); r.go("open", { game: "root" }); r.go("carry"); r.touch(); r.recorder.turn(false); r.touch(); r.go("home"); r.recorder.turn(true); r.go("open", { game: "root" }); assert.ok(r.go("carry")); wins(r); assert.deepEqual([mine().best, mine().level], [0, 0]); r.recorder.turn(false); assert.deepEqual([mine().best, mine().level], [77, 1]);
});
// The page of the version before said "off", and the full phone had no room for it. Nothing there tells later that it was off.
test("a run played while the version before could not save that recording was off is won after the update and never sent", { skip: gone }, async () => {
  const disk = new Disk(), then = await long(old.load), was = oldPage(old, then, disk, { post: async () => 204 }), touch = (x, seconds) => { was.desk.do("touch", { type: "down", x, y: 500 }); was.desk.match.pass(seconds); was.desk.do("touch", { type: "up", x, y: 520 }); was.desk.match.pass(.1); };
  was.go("open", { game: "root" }); was.go("start", { seed: 1 }); for (let i = 0; i < 12; i++) touch(201 + i, .1); was.go("home"); disk.room = disk.size; was.tap(); assert.equal(was.recorder.on, false, "the page says so"); assert.equal(disk.m.has("lab:quiet"), false, "and cannot save it");
  was.go("open", { game: "root" }); was.go("start", { seed: 70389 }); touch(333, .3); was.go("home"); assert.match(disk.m.get("lab:run:root:2"), /333/, "the shorter run fits"); disk.room = Infinity;
  const q = updated(disk, await long(load)); assert.equal(q.recorder.on, true); q.go("open", { game: "root" }); assert.ok(q.go("carry")); q.touch(); wins(q); q.go("rate", { feel: "fine" }); q.go("home"); q.recorder.flush(); await settle();
  assert.deepEqual([q.of("root").best, q.of("root").level, q.of("root").told.best], [77, 1, undefined]); assert.deepEqual([told(q.site.rows), q.rows.filter(row => row.kind === "play")], [[], []]); assert.doesNotMatch(JSON.stringify([events(q.site.rows), q.rows]), /70389|333|"(best|score)":77/);
  // Started over instead, it is not told as one that was left either.
  const other = new Disk(), before = oldPage(old, then, other, { post: async () => 204 }); before.go("open", { game: "root" }); before.go("start", { seed: 70389 }); before.desk.do("touch", { type: "down", x: 333, y: 500 }); before.desk.match.pass(.2); before.go("home"); const r = updated(other, await long(load)); r.go("open", { game: "root" }); r.go("start", { seed: 2 }); r.recorder.flush(); await settle(); assert.doesNotMatch(JSON.stringify([events(r.site.rows), r.rows]), /70389/);
});
test("a best score and a count that the version before wrote are seen, and not told until an open match beats the score", { skip: gone }, async () => {
  const disk = new Disk(), was = oldPage(old, await old.load(["leap"]), disk, { post: async () => 204 }), over = (q, score) => { q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.desk.do("touch", { type: "down", x: 200, y: 500 }); q.desk.match.pass(.05); q.desk.match.s.score = score; q.desk.match.s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); q.go("home"); };
  over(was, 40); disk.room = disk.size; was.tap(); over(was, 90); disk.room = Infinity; assert.equal(disk.m.has("lab:quiet"), false, "nothing says that it was off");
  const q = pagesOn(disk), leap = () => q.desk.do("games").find(it => it.id === "leap"), starts = async () => { q.recorder.flush(); await settle(); return told(q.site.rows).filter(e => e[1] === "start").map(e => [e[2].best, e[2].plays]); }; assert.deepEqual([q.recorder.on, leap().best, leap().plays], [true, 90, 2]);
  over(q, 50); over(q, 100); over(q, 60); assert.deepEqual(await starts(), [[undefined, undefined], [undefined, undefined], [100, undefined]]); assert.equal(leap().best, 100);
  // The same if that page is still open and plays on while it is off there.
  const both = new Disk(), r = pagesOn(both); over(r, 40); assert.deepEqual([r.desk.do("games")[0].told.best, r.desk.do("games")[0].told.plays], [40, 1]); const late = oldPage(old, await old.load(["leap"]), both, { post: async () => 204 }); both.stuck = true; late.tap(); both.stuck = false; over(late, 90); assert.deepEqual([r.desk.do("games")[0].told.best, r.desk.do("games")[0].told.plays, r.desk.do("games")[0].best], [undefined, undefined, 90]);
});
test("what else the version before left is there: best scores, counts, levels, rivals, answers and the version choice", { skip: gone }, async () => {
  const disk = new Disk(), then = await old.load(), now = await load(), oldPairs = await old.loadPairs(), pairs = await loadPairs(), before = oldPage(old, then, disk, { post: async () => 0, pairs: oldPairs }), play = (page, game, end) => { page.go("open", { game }); page.go("start", { seed: 5 }); page.desk.do("touch", { type: "down", x: 200, y: 500 }); page.desk.match.pass(.1); end(page.desk.match.s); page.desk.settle(); };
  play(before, "bowl", s => { Object.assign(s, { score: 5, mine: 5, theirs: 0 }); s.end("Test"); }); play(before, "root", s => { s.score = 50; s.win("Test"); }); before.go("rate", { feel: "hooked" }); play(before, "leap", s => { s.score = 9; s.end("Test"); }); before.go("home"); const list = page => page.desk.do("games").map(({ told, ...card }) => card), left = list(before), form = JSON.parse(disk.m.get("lab:form:bowl:3"));
  // One version tried to the end, and the other put down half way.
  before.go("choose"); before.go("open", { side: "first" }); before.go("start", { seed: 5 }); before.desk.do("touch", { type: "down", x: 200, y: 500 }); before.desk.match.pass(.1); before.go("choose"); before.go("open", { side: "second" }); before.go("start", { seed: 70389 }); before.desk.do("touch", { type: "down", x: 200, y: 500 }); before.desk.match.pass(.1); before.go("home"); const choice = before.desk.do("choose");
  const q = updated(disk, now, pairs); assert.deepEqual(list(q), left); assert.deepEqual(q.desk.do("choose"), choice); assert.deepEqual(choice.played, ["first"]);
  assert.ok(q.go("open", { side: "second" })); assert.equal(q.desk.do("look").choose.waiting, true); assert.ok(q.go("carry")); wins(q); assert.ok(q.go("choose")); assert.ok(q.go("prefer", { side: "first" })); assert.equal(q.desk.do("choose").left, choice.left - 1);
  q.go("open", { game: "bowl" }); q.go("start", { seed: 6 }); assert.equal((q.desk.match.session ?? q.desk.match).tune.rival, form.rival);
});
// A win on a phone with this much room left: the best score and the level it opened, after a reload.
test("whatever room a phone has left, a win is kept wherever the version before kept it", { skip: gone }, async () => {
  const lists = [await long(old.load), await long(load)], win = (left, page) => { const disk = new Disk(), q = page(disk); q.go("open", { game: "root" }); q.go("start", { seed: 70389 }); q.desk.do("touch", { type: "down", x: 200, y: 500 }); q.desk.match.pass(.05); q.recorder.frame(q.desk, 16); disk.room = disk.size + left; wins(q, 115838760); const { best, level } = page(disk).desk.do("games").find(it => it.id === "root"); return [best, level]; };
  let kept = 0; for (let left = 0; left <= 160; left++) {
    const [was, is] = [disk => oldPage(old, lists[0], disk, { post: async () => 204 }), disk => updated(disk, lists[1])].map(page => win(left, page));
    assert.ok(is[0] >= was[0] && is[1] >= was[1], left + " characters left: " + was + " before, " + is + " now"); if (was[0] && was[1]) kept++;
  }
  assert.ok(kept > 50 && kept < 160, "some of these phones have room for the win and some have not: " + kept);
});
test("a best score that is not to be told gives way to the next open one that is higher, and not to a lower one", () => {
  const disk = new Disk(), q = pagesOn(disk), leap = () => q.desk.do("games").find(it => it.id === "leap"), over = score => { q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.touch(); q.desk.match.s.score = score; q.desk.match.s.end("Test"); q.desk.settle(); q.recorder.frame(q.desk, 16); q.go("home"); };
  over(40); q.recorder.turn(false); disk.room = disk.size + 5; over(900); assert.equal(leap().best, 900); disk.room = Infinity; q.recorder.turn(true); over(300); assert.equal(leap().told.best, undefined, "nobody knows whether 300 is the best"); const count = leap().told.plays; over(1100); assert.deepEqual([leap().best, leap().told.best], [1100, 1100]); over(1200); assert.deepEqual([leap().best, leap().told.best, leap().told.plays], [1200, 1200, count === undefined ? undefined : count + 2]); q.recorder.turn(false); assert.equal(leap().best, 1200);
});
test("a page warns when the phone cannot be read at the moment somebody turns recording off", () => {
  const disk = new Disk(), q = pagesOn(disk), consent = consentOf(q.keep); q.go("open", { game: "leap" }); q.go("start", { seed: 5 }); q.touch(); q.recorder.tick(); disk.blind = true; q.recorder.turn(false); assert.deepEqual([consent.on, consent.kept], [false, false]);
  disk.blind = false; assert.deepEqual([consent.on, consent.kept], [false, false], "the phone still says on"); assert.equal(pagesOn(disk).recorder.on, true); q.recorder.turn(true); q.recorder.turn(false); assert.deepEqual([consent.on, consent.kept], [false, true]);
});
// Whatever the order: each number that is sent is the one that would be sent if no match had been played in private.
// Every order is played twice, the second time with the switches and without the private matches.
test("in every order of won and lost matches, switches and visits, what is told is as if nothing had been played in private", async t => {
  const STEPS = ["win", "lose", "up", "turn", "sit", "stuck", "tight"]; let all = 0, told = 0;
  const once = async (steps, whole) => {
    const disk = new Disk(), q = learner(disk); let seed = 0;
    for (const step of steps) {
      seed++; if (step === "turn") q.recorder.turn(!q.recorder.on); else if (step === "sit") { q.recorder.flush(); await null; q.go("home"); q.sit(); } else if (step === "stuck") disk.stuck = !disk.stuck; else if (step === "tight") disk.room = disk.room < Infinity ? Infinity : disk.size + 8;
      else if (whole || q.recorder.on) q.match(step === "up" ? "climb" : "bowl", seed, step !== "lose");
    }
    q.recorder.flush(); for (let i = 0; i < 6; i++) await null; return lessons(q);
  };
  const walk = async (long, steps) => {
    if (steps.includes("turn") && !["stuck", "tight", "sit", "turn"].includes(steps.at(-1))) { all++; const [real, pure] = [await once(steps, true), await once(steps, false)]; told += pure.length; if (!steps.includes("stuck") && !steps.includes("tight")) assert.deepEqual(real, pure, steps.join(", ")); else { const mine = real.map(q => JSON.parse(q)), them = pure.map(q => JSON.parse(q)); for (const [i, q] of mine.entries()) for (const name of ["best", "plays"]) if (q[name] === undefined) delete them[i]?.[name]; assert.deepEqual(mine.map(q => JSON.stringify(q)), them.map(q => JSON.stringify(q)), steps.join(", ")); } }
    if (steps.length < long) for (const step of STEPS) await walk(long, [...steps, step]);
  };
  await walk(6, []); t.diagnostic(all + " orders, " + told + " records"); assert.ok(told > 1000);
});
// The live games, in every order. Each match has a seed of its own, so whatever is sent of one can be
// found: by the recorder, as a finished match, as a rating or as a choice. `other` is a new page and
// `old` one of the version before. blind and stuck are a phone that cannot be read, or not written, and
// full is one with hardly any room. After `reload` the page knows only what the phone wrote down, so an
// "off" that did not fit is forgotten. What was touched, scored or counted meanwhile is private all the same.
test("in every order of matches, switches on three pages, ratings, runs put down and a failing phone, nothing private is told and nothing allowed is lost", async t => {
  const STEPS = ["leap", "root", "play", "turn", "other", "carry", "rate", "end"], MORE = [...STEPS, ...(old ? ["old", "old carry"] : []), "blind", "stuck", "full", "reload"], FIRST = ["leap", "root", "turn", "other", "carry", "old", "blind", "stuck", "full"], LATE = ["play", "turn", "carry", "rate", "end", "leap", "stuck", "full", "reload"]; let all = 0, kept = 0, seed;
  const once = async (quiet, steps) => {
    const disk = new Disk(), matches = new Map(), books = new Map(), rated = [], wrong = [], why = () => (quiet ? "off: " : "on: ") + steps.join(", "); if (quiet) disk.m.set("lab:quiet", "true"); let mine = keepOn(disk), on = !quiet, age = 0, top = 0, now = null, x = 100, open = 0; const secret = new Set(), scores = new Set([0]), ages = new Map(); // wrong is not thrown at once: the recorder survives whatever its post does.
    const clean = m => !!m && on && m.on && m.age === age, check = (seed, how) => { if (!clean(matches.get(seed))) wrong.push(how + " of a private match: " + why()); else matches.get(seed)[how] = true; };
    const finger = (log, whose) => { if (log) for (const row of unpack(log)) if (secret.has(row[2])) wrong.push(whose + " sent a private touch: " + why()); }, tells = ({ best = 0, plays = 0 }, whose) => { if (!scores.has(best) || plays > open) wrong.push(whose + " told a private best or count: " + why()); };
    let recorder, desk; const record = () => createRecorder({ ...none, keep: mine, shelf: disk, post: async text => { const { events } = JSON.parse(text); if (!on) wrong.push("sent while it was off: " + why()); for (const [, kind, more] of events) { if (kind === "start") { books.set(more.run, more.seed); check(more.seed, "trace"); tells(more, "the recorder"); } if (kind === "hand") finger(more.log, "the recorder"); if (kind === "hand" || kind === "end") check(books.get(more.run), "trace"); } return 204; } });
    const sit = () => createDesk(games, { keep: mine, tell: (kind, body) => { if (kind === "play") { check(body.seed, "row"); finger(body.log, "a finished match"); } else { rated.push(body); tells(body, "a rating"); } } }), go = (name, body) => { let refused = false; try { desk.do(name, body); } catch { refused = true; } recorder.see(desk, name, body, refused); return !refused; };
    // An old page may send a run that was allowed as far as it goes. It must never find a touch made in private.
    const theirs = seed => { if (matches.get(seed)?.tainted && !steps.includes("full")) wrong.push("an old page sent a private run: " + why()); }, uses = steps.some(q => q.startsWith("old")), was = uses && oldPage(old, oldGames, disk, { post: async text => { for (const [, kind, more] of JSON.parse(text).events) if (kind === "start") { theirs(more.seed); tells(more, "an old page"); } return 204; }, row: (kind, body) => theirs(body.seed) }), other = steps.includes("other") && createRecorder({ ...none, keep: keepOn(disk), shelf: disk, post: async () => 204 });
    const changed = work => { const said = disk.m.get("lab:quiet"); work(); if (was && disk.m.get("lab:quiet") !== said) was.hears(); }, touch = () => { if (desk.screen !== "play") return; desk.do("touch", { type: "down", x: ++x, y: 500 }); if (!on) secret.add(x); desk.match.pass(.02); recorder.frame(desk, 16); recorder.tick(); if (now) { now.touched = true; if (!on) now.tainted = true; } };
    const saved = () => [...disk.m].some(([k, v]) => /^lab:(run|apart):root/.test(k) && v !== "null"), home = () => { const had = saved(); go("home"); if (had && !saved()) wrong.push("a run that was put down is gone: " + why()); };
    // What a new page finds on the phone. The number there says which time it is. Nothing, if it cannot be read, until it can.
    let unseen = false; const asks = () => { unseen = disk.blind; const quiet = disk.m.get("lab:quiet") ?? "null", next = ages.get(disk.m.get("lab:phone")); on = !unseen && (quiet === "null" || quiet === "false"); if (!on || next !== age) top++; age = on && next !== undefined ? next : top; };
    recorder = record(); desk = sit(); if (on) ages.set(disk.m.get("lab:phone"), age);
    for (const step of steps) {
      if (step === "leap" || step === "root") { if (on) open++; go("open", { game: step }); matches.set(++seed, now = { on, age, top }); go("start", { seed }); touch(); }
      else if (step === "play") touch();
      else if (step === "turn") { on = !on; age = ++top; changed(() => recorder.turn(on)); }
      else if (step === "other" || step === "old") { if (disk.blind || disk.stuck || disk.full) continue; const page = step === "old" ? was.recorder : other; changed(() => page.turn(!page.on)); on = page.on; age = ++top; }
      else if (step === "carry") { home(); go("open", { game: "root" }); if (go("carry")) { now = matches.get(desk.match.seed); touch(); } }
      else if (step === "old carry") { if (!disk.blind && was.recorder.on) { was.go("open", { game: "root" }); was.go("carry"); was.go("home"); was.recorder.flush(); } }
      else if (step === "rate") { if (desk.game) { go("rate", { feel: "fine" }); if (rated.at(-1)?.score != null && !clean(now)) wrong.push("the score of a private match: " + why()); } }
      else if (step === "blind") { disk.blind = !disk.blind; if (unseen && !disk.blind) asks(); else if (on) { on = false; age = ++top; } recorder.tick(); } // Readable again, it says nothing of a tap made meanwhile. That is unclear, so quiet.
      else if (step === "stuck") disk.stuck = !disk.stuck;
      else if (step === "full") disk.full = !disk.full;
      else if (step === "reload") { home(); recorder.flush(); for (let i = 0; i < 6; i++) await null; mine = keepOn(disk); recorder = record(); desk = sit(); now = null; asks(); }
      else if (desk.screen === "play") { const score = clean(now) ? 10 + scores.size : 9000 + x; if (clean(now)) scores.add(score); desk.match.s.score = score; desk.match.s.end("Test"); desk.settle(); recorder.frame(desk, 16); }
      if (on && !disk.blind && !ages.has(disk.m.get("lab:phone"))) ages.set(disk.m.get("lab:phone"), age);
      if (recorder.on !== on) wrong.push("the page shows " + (on ? "off" : "on") + " after " + step + ": " + why());
    }
    go("home"); recorder.flush(); await null; await null; await null; assert.deepEqual(wrong, []); for (const m of matches.values()) if (m.touched && clean(m) && m.top === top) { kept++; if (!m.trace || !m.row) assert.fail("an allowed match was lost: " + why()); }
  };
  const walk = async (all_, long, quiet, steps) => { if (steps.length) { all++; seed = 7000; await once(quiet, steps); } if (steps.length < long) for (const step of all_) if (steps.length || FIRST.includes(step)) await walk(all_, long, quiet, [...steps, step]); };
  for (const quiet of [false, true]) { await walk(STEPS, 5, quiet, []); await walk(MORE, 4, quiet, []); }
  // The longer ways: a run put down, a phone that did not take the "off", and what comes after.
  for (const from of [["root", "stuck", "turn", "stuck"], ["root", "carry", "full", "turn"], ["root", "end", "stuck", "turn", "stuck"], ["root", "stuck", "turn", "stuck", "carry", "reload"], ["root", "stuck", "turn", "stuck", "leap", "end", "reload"]]) await walk(LATE, from.length + 3, false, from); t.diagnostic(all + " orders, " + kept + " matches that had to come"); assert.ok(kept > 1000);
});

test("wherever a piece is sent from, no cookie and no address of the page go with it", () => {
  for (const name of ["app.mjs", "next/page.mjs", "heart/river/visit.mjs"]) { const code = readFileSync(new URL(name, import.meta.url), "utf8"), post = code.slice(code.indexOf("api/trace")).slice(0, 420); assert.match(post, /credentials: ?"omit"/, name); assert.match(post, /referrerPolicy: ?"no-referrer"/, name); assert.doesNotMatch(code, /sendBeacon/, name); }
});
