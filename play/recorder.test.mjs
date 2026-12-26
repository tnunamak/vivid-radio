// What the recorder promises: a visit can be seen again by somebody who was not there, and
// nobody who plays can tell that it is being written down.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { load } from "./games/index.mjs";
import { createDesk } from "./kit/desk.mjs";
import { createRecorder } from "./kit/recorder.mjs";
import { openSession, replay } from "./kit/session.mjs";
import { pack, tapeOf, unpack, visits } from "./kit/tape.mjs";
const { pieceOk } = createRequire(import.meta.url)("../play-records.js");

const games = await load(["leap", "root"]), settle = () => new Promise(r => setTimeout(r, 5));
class Shelf { m = new Map(); get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
// A phone, and the site it sends to. Time only moves when it is told to.
function phone({ keep = new Map(), shelf = new Shelf(), site = { rows: [], up: true }, ...more } = {}) {
  let now = 1e12; const timers = [], posts = [];
  const recorder = createRecorder({ keep, shelf, clock: () => now, wait: f => timers.push(f), every: () => {}, post: async text => { posts.push(text); if (!site.up) return 0; const body = JSON.parse(text); assert.ok(pieceOk(body), "the site would refuse this: " + text.slice(0, 300)); site.rows.push({ ...body, at: new Date(now).toISOString() }); return 204; }, ...more });
  const desk = createDesk(games, { keep }), go = (name, body) => { let refused = false; try { desk.do(name, body); } catch { refused = true; } recorder.see(desk, name, body, refused); };
  const play = seconds => { for (let i = 0; i < seconds * 60 && desk.screen === "play"; i++) { now += 1000 / 60; if (i % 7 === 0) desk.do("touch", { type: ["down", "move", "up"][i / 7 % 3], x: 60 + i * 37 % 300, y: 300 + i * 53 % 380 }); desk.match.pass(1 / 60); recorder.frame(desk, 1000 / 60); if (desk.settle()) recorder.frame(desk, 1000 / 60); } };
  return { recorder, desk, go, play, keep, shelf, site, posts, timers, pass: ms => { now += ms; } };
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
    const next = phone({ keep: down.keep, shelf: down.shelf, site: down.site }); next.go("open", { game: "root" }); next.go("carry"); next.play(1); next.go("home"); next.recorder.flush(); await settle(); assert.deepEqual(runs(next), [], "put down " + (late ? "after" : "before")); assert.equal(next.recorder.hears(next.desk, 5), false);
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
