// What was played while recording was off never leaves the phone, whatever the order of things,
// and what was allowed is not lost. The new games are their own real pages here, on a glass
// made of nothing (glass.mjs), so a touch goes the way it goes on a phone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createRecorder } from "./kit/recorder.mjs";
import { ladder, shelfOf } from "./kit/shelf.mjs";
import { unpack } from "./kit/tape.mjs";
import { openPage } from "./glass.mjs";
import { createDesk } from "./next/desk.mjs";
import { GAMES, SHOWN } from "./next/games.mjs";
import { Disk, before, keepOn, oldPage } from "./phones.mjs";
const { pieceOk } = createRequire(import.meta.url)("../play-records.js");

const old = await before(), nothing = () => {}, seconds = 1000 / 60;
// The page around the games has the shelf, and a page here is lent to one phone after another.
let shelf = shelfOf(new Map()); const around = { shelf: Object.assign(stamp => shelf(stamp), { stamp: () => shelf.stamp(), told: name => shelf.told(name), get asks() { return shelf.asks; } }) };
const pages = {}; for (const id of Object.keys(GAMES)) { const at = new URL("./next/" + GAMES[id].folder + "/", import.meta.url), script = readFileSync(new URL("index.html", at), "utf8").match(/src="(?:\.\/)?([a-z]+\.mjs)"/)[1]; pages[id] = []; for (const side of [0, 1]) pages[id].push(await openPage(new URL(script + "?" + side, at).href, { parent: around })); }

const rest = async () => { for (let i = 0; i < 12; i++) await null; };
// The page of the new games without its glass: what next/page.mjs does when each thing happens.
// `other` is another page of the same phone and `was` one of the version before. This page hears of
// their switches when the browser tells it, or when it comes back from sleep and asks.
function phone(id, { quiet = false, look = true, disk = new Disk() } = {}) {
  const keep = keepOn(disk), sent = [], late = { every: nothing, wait: nothing, clock: () => 1e12 };
  const make = () => createRecorder({ ...late, keep, shelf: disk, post: text => { const body = JSON.parse(text); assert.ok(pieceOk(body)); sent.push(body); q.posted?.(body); return Promise.resolve(204); } });
  if (quiet) disk.m.set("lab:quiet", "true"); let friend, older; const desk = createDesk({ keep }); let recorder = null, side = 0, page = pages[id][0]; shelf = shelfOf(keep); page.again();
  const see = () => desk.look(page.playing), q = {
    keep, disk, sent, desk, posted: null, get other() { return friend ??= createRecorder({ ...late, keep: keepOn(disk), shelf: disk, post: async () => 204 }); }, get was() { return older ??= oldPage(old, [], disk, { post: async () => 204 }); }, changed(work) { const said = disk.m.get("lab:quiet"); work(); if (older && disk.m.get("lab:quiet") !== said) older.hears(); }, get page() { return page; }, get recorder() { return recorder; },
    // A finger is down and up again, as in a tap. The page of a frame passes both on.
    touch(x) { page.down(x); if (look) see(); page.up(x); if (look) see(); }, frame() { page.frame(); q.desk.look(page.playing, seconds); },
    ready() { recorder ??= make(); q.desk.join(recorder); }, turn(on) { see(); recorder.turn(on); see(); }, hears() { see(); recorder?.turn(null, true); see(); },
    change(to = id) { desk.open(to, page.playing); page = pages[to][side ^= 1]; page.again(); }, again() { page.again(); if (look) see(); },
    async leave() { see(); recorder?.flush(); await rest(); return q.runs(); },
    runs: () => sent.flatMap(b => b.events).filter(e => e[1] === "start").length, fingers: () => sent.flatMap(b => b.events).flatMap(([, kind, more]) => kind === "hand" && more.log ? unpack(more.log).filter(row => row[1] === "d").map(row => row[2]) : []),
  };
  desk.open(id); return q;
}

for (const id of Object.keys(GAMES)) {
  test(id + ": a touch made while recording was off is not sent when it is switched on before the next picture", async () => {
    const q = phone(id, { quiet: true, look: false }); q.ready(); q.frame(); q.touch(111); q.turn(true); for (let i = 0; i < 5; i++) q.frame(); q.touch(112); q.frame(); await q.leave(); assert.deepEqual([q.runs(), q.fingers()], [0, []]);
    q.again(); q.frame(); q.touch(113); q.frame(); await q.leave(); assert.deepEqual([q.runs(), q.fingers()], [1, [113]], "the next match is recorded from its first touch");
  });
  test(id + ": a match played while the recorder loads and recording is off is not sent after another page switches it on", async () => {
    const q = phone(id, { quiet: true }); q.frame(); q.touch(111); for (let i = 0; i < 5; i++) q.frame(); q.other.turn(true); q.hears(); q.ready(); q.frame(); q.touch(112); q.frame(); await q.leave(); assert.deepEqual([q.runs(), q.fingers()], [0, []]);
  });
  test(id + ": a match touched just before the game is changed or started over is kept, also while the recorder loads", async () => {
    for (const ready of [true, false]) for (const way of ["change", "again"]) { const q = phone(id, { look: false }); if (ready) q.ready(); q.frame(); q.touch(111); q[way](); q.frame(); if (!ready) q.ready(); await q.leave(); assert.deepEqual([q.runs(), q.fingers()], [1, [111]], way + (ready ? "" : " before it was ready")); }
  });
}

test("a match that was played in private is not counted in what is told, also on a phone that forgot that recording was off", async () => {
  const disk = new Disk(), match = (q, x) => { q.again(); q.frame(); q.touch(x); q.frame(); }, q = phone("whiptail", { disk }); q.ready(); match(q, 111); disk.stuck = true; q.turn(false); disk.stuck = false; match(q, 112); match(q, 113); await q.leave();
  const later = phone("whiptail", { disk }); later.ready(); match(later, 114); await later.leave(); assert.deepEqual(later.fingers(), [114]); assert.deepEqual(later.sent.flatMap(b => b.events).filter(e => e[1] === "start").map(e => e[2].plays), [2]);
});

// How long the first picture took is measured from the opening of the game, by a clock that nobody asks while recording is off.
const drawn = q => q.sent.flatMap(b => b.events).filter(e => e[1] === "drawn").map(e => e[2]);
for (const [id] of SHOWN) test(id + ": the time to its first picture is told once, and never when it was opened with recording off", async () => {
  for (const quiet of [false, true]) {
    const q = phone(id, { quiet }); q.ready(); for (let i = 0; i < 9; i++) q.frame(); if (quiet) q.turn(true); for (let i = 0; i < 9; i++) q.frame(); await q.leave();
    assert.deepEqual(drawn(q).map(({ game, ms, ...more }) => [game, ms >= 0, more]), quiet ? [] : [[id, true, {}]]);
  }
});
test("the time to the first picture counts only while recording stays on and somebody could look", async () => {
  const quiet = { ready: false }, shown = { ready: true };
  const ways = {
    "nothing between": [nothing, [1234]], "a second look": [q => q.desk.look(quiet), [1234]], "the recorder came later": [nothing, [1234], { late: true }],
    "recording was off": [nothing, [], { quiet: true }], "off, and on before the picture": [q => q.recorder.turn(true), [], { quiet: true }],
    "turned off": [q => q.recorder.turn(false), []], "turned off and on again": [q => { q.recorder.turn(false); q.recorder.turn(true); }, []], "off and on by another page": [q => { q.other.turn(false); q.other.turn(true); }, []],
    "out of sight": [q => q.desk.unseen(), []], "stopped": [q => { q.desk.rest(true, quiet); q.desk.rest(false, quiet); }, []], "back to the list": [q => q.desk.home(quiet), []],
  };
  for (const [what, [between, times, { quiet: off = false, late = false } = {}]] of Object.entries(ways)) {
    let now = 5000, asked = 0; const q = phone("hitch", { quiet: off }), desk = q.desk = createDesk({ keep: q.keep, clock: () => { asked++; return now; } }); if (!late) q.ready();
    desk.open("hitch"); assert.equal(asked, off ? 0 : 1, what + ": the clock was asked"); now += 1000; between(q); now += 234; desk.look(shown); if (late) q.ready(); now += 500; desk.look(shown); q.recorder.flush(); await rest();
    assert.deepEqual(drawn(q), times.map(ms => ({ game: "hitch", ms })), what); if (off) assert.equal(asked, 0, what + ": measured in private");
  }
});

// A sign that is asked for only at the end of a race would tell that a race had just ended.
test("that somebody was called from one game to another is not told after a race played in private, also when recording is on again", async () => {
  const signs = q => q.sent.flatMap(b => b.events).filter(e => e[1] === "do" && ["beckon", "follow"].includes(e[2].name)).map(e => e[2].name);
  for (const quiet of [true, false]) {
    const q = phone("secondsplash", { quiet }); q.ready(); q.frame(); q.touch(111); q.frame(); if (quiet) q.turn(true);
    q.desk.trail("beckon", "hitch"); q.desk.trail("follow", "hitch"); await q.leave(); assert.deepEqual(signs(q), quiet ? [] : ["beckon", "follow"]);
  }
});

// Puff's next house is stronger after a win. Its number goes with every match, so a private win must not show in it.
test("the house a recorded match of Puff is against is the one that open wins have earned, in every order", async t => {
  const STEPS = ["win", "turn", "other", "again", "touch", "frame"]; let all = 0, told = 0;
  const once = async (quiet, steps) => {
    const q = phone("puff", { quiet }), what = () => (quiet ? "off: " : "on: ") + steps.join(", "), due = new Map(); q.ready(); let on = !quiet, age = 0, x = 100, open = 1, own = 1, now = null, taken = false; const top = () => on ? open : Math.max(open, own), fresh = () => { now = null; taken = false; }, begins = () => { now ??= { on, age, house: top() }; };
    for (const step of steps) {
      if (step === "turn") { on = !on; age++; q.turn(on); } else if (step === "other") { on = !on; age++; q.other.turn(on); q.hears(); } else if (step === "again") { q.again(); fresh(); } else if (step === "frame") { begins(); q.frame(); }
      else { if (q.page.playing.s.phase === "over") { q.again(); fresh(); } begins(); taken = true; due.set(++x, now); q.touch(x); assert.equal(q.page.playing.level, now.house, "the wrong house sat down: " + what()); }
      if (step === "win") { const { s } = q.page.playing; Object.assign(s, { phase: "slide", fish: [], left: [0, 0], last: 1, score: [1, 0] }); Object.assign(s.pearl, { vx: 0, vy: 0 }); q.frame(); q.frame(); assert.equal(s.phase, "over", what()); const clean = on && now.on && now.age === age; if (clean) open = Math.min(5, Math.max(open, now.house + 1)); else own = Math.min(5, Math.max(own, now.house + 1)); }
    }
    await q.leave(); const runs = new Map(); for (const [, kind, more] of q.sent.flatMap(b => b.events)) if (kind === "start") { runs.set(more.run, more.tune.house); told++; } else if (kind === "hand" && more.log) for (const row of unpack(more.log)) if (row[1] === "d") assert.equal(runs.get(more.run), due.get(row[2]).house, "a private win shows: " + what());
  };
  const walk = async (long, quiet, steps) => { if (steps.includes("win")) { all++; await once(quiet, steps); } if (steps.length < long) for (const step of STEPS) await walk(long, quiet, [...steps, step]); };
  for (const quiet of [false, true]) await walk(5, quiet, []); t.diagnostic(all + " orders, " + told + " matches told"); assert.ok(told > 1000);
});
// All that a match begins with goes out with it. So whatever a game has read from the phone for it must come from the open
// side, and not only the level. Here the two sides differ in everything a game may know, first beside the same level.
const KNOWN = { v: 2, season: 3, beaten: 2, tides: 3, lost: 1, cut: 1, shown: 1, told: 1, scars: 5, best: 9 };
// Second Splash counts the losses of each race.
const LOST = { secondsplash: Object.fromEntries([1, 2, 3].flatMap(tide => [4, 5].map(level => [tide + ":" + level, 3]))) };
for (const id of Object.keys(GAMES)) test(id + ": what a match begins with tells nothing of what was won or lost while recording was off", async () => {
  const begins = async (apart, on) => {
    const disk = new Disk(), asks = new Set(), read = disk.getItem.bind(disk); disk.getItem = name => { asks.add(name); return read(name); }; disk.m.set("lab:level:" + id, "4");
    if (apart) { disk.m.set("lab:apart:level:" + id, String(apart)); disk.m.set("lab:apart:progress:" + id, JSON.stringify({ ...KNOWN, lost: LOST[id] ?? KNOWN.lost })); }
    const q = phone(id, { quiet: true, disk }); q.ready(); if (on) q.turn(true); q.touch(111); q.frame(); const { gold, ...tune } = q.desk.match.tune; await q.leave();
    if (on) { const [told] = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.deepEqual(told[2].tune, q.desk.match.tune); } return { tune, asks: [...asks].some(name => /^lab:apart:(level|progress):/.test(name)) }; // gold: the draw of a rival, new for each match.
  };
  const open = await begins(0, true), alone = await begins(0, false); let differs = false;
  for (const level of [4, 5]) { assert.deepEqual((await begins(level, true)).tune, open.tune, "private level " + level); differs ||= JSON.stringify((await begins(level, false)).tune) !== JSON.stringify(alone.tune); }
  assert.equal(differs, open.asks, "in private it has to count, or this test sees nothing");
});
// The two that got through: how strong Red is, which also falls after a lost match, and whether it may cut.
test("doublecross: a match lost and a line cut in private change nothing in the next open match, also at the same level", async () => {
  const disk = new Disk(); disk.m.set("lab:level:doublecross", "4"); const q = phone("doublecross", { quiet: true, disk }), s = () => q.page.playing.s; q.ready(); q.frame(); const { force } = s(); assert.equal(s().shy, true);
  q.touch(111); q.frame(); s().score = [3, 21]; for (let i = 0; i < 4 && !s().over; i++) q.frame(); assert.ok(s().over); const kept = JSON.parse(disk.m.get("lab:apart:progress:doublecross")); assert.equal(kept.lost, 1); disk.m.set("lab:apart:progress:doublecross", JSON.stringify({ ...kept, cut: 1 }));
  q.again(); q.frame(); assert.equal(s().level, 4); assert.ok(s().force < force, "in private it is easier now"); assert.equal(s().shy, false); q.turn(true); q.touch(112); q.frame(); await q.leave();
  const starts = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.equal(starts.length, 1); assert.equal(starts[0][2].tune.force, force, "a private loss shows"); assert.equal(starts[0][2].tune.shy, 1, "a private cut shows"); assert.deepEqual(q.fingers(), [112]);
});
test("doublecross: a match left in private with Red far ahead changes nothing in the next open one", async () => {
  const disk = new Disk(); disk.m.set("lab:level:doublecross", "4"); const q = phone("doublecross", { quiet: true, disk }), s = () => q.page.playing.s; q.ready(); q.frame(); const { force } = s();
  q.touch(111); for (let i = 0; i < 4; i++) q.frame(); s().score = [2, 14]; for (let i = 0; i < 4; i++) q.frame(); assert.ok(!s().over); q.again(); q.frame(); assert.ok(s().force < force, "in private it has to count, or this sees nothing"); q.turn(true); q.touch(112); q.frame(); await q.leave();
  const starts = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.equal(starts.length, 1); assert.equal(starts[0][2].tune.force, force, "it shows that a private match was left"); assert.deepEqual(q.fingers(), [112]);
});
// A cut that is shown because of a private match would let Red cut in the first open one, although nothing open came before it.
test("doublecross: after a private match the first open one begins at once and says nothing of it", async () => {
  const disk = new Disk(), q = phone("doublecross", { quiet: true, disk }), s = () => q.page.playing.s; q.ready(); q.frame(); q.touch(111); q.frame(); s().score = [3, 21]; for (let i = 0; i < 4 && !s().over; i++) q.frame(); assert.ok(s().over); for (let i = 0; i < 90; i++) q.frame(); // Its result is there, and a touch goes on.
  q.turn(true); q.touch(112); for (let i = 0; i < 900; i++) q.frame(); assert.ok(s().tick > 0, "it waits for a cut to be shown"); await q.leave();
  const starts = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.equal(starts.length, 1); assert.equal(starts[0][2].tune.shy, 1, "a private match shows");
});
test("doublecross: scars and biggest wins of private matches stay private", async () => {
  const disk = new Disk(), q = phone("doublecross", { quiet: true, disk }), s = () => q.page.playing.s, side = name => JSON.parse(disk.m.get(name + "progress:doublecross") ?? "{}"); q.ready(); q.frame();
  const wins = (x, you, red) => { q.touch(x); q.frame(); s().score = [you, red]; for (let i = 0; i < 4 && !s().over; i++) q.frame(); assert.ok(s().over); for (let i = 0; i < 90; i++) q.frame(); };
  wins(111, 21, 2); assert.deepEqual([side("lab:apart:").scars, side("lab:apart:").best, side("lab:apart:").told], [2, 19, 1]); assert.equal(side("lab:").scars, undefined);
  q.turn(true); wins(112, 21, 12); assert.deepEqual([side("lab:").scars, side("lab:").best], [1, 9], "the open side knows of the private win"); await q.leave();
  const [start] = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.deepEqual(Object.keys(start[2].tune).sort(), ["force", "level", "shy", "snap"]);
});
test("doublecross: what was won in private evenings changes nothing in the next open one", async () => {
  const disk = new Disk(); for (const [k, v] of [["level:doublecross", 7], ["progress:doublecross", { cut: 1, scars: 7, v: 1 }], ["progress:doublecross:evening", { open: 1, on: 1, at: 5, lost: 0, best: 2, v: 1 }]]) disk.m.set("lab:" + k, JSON.stringify(v));
  const q = phone("doublecross", { quiet: true, disk }), s = () => q.page.playing.s, side = name => JSON.parse(disk.m.get(name + "progress:doublecross:evening") ?? "{}"); q.ready(); q.frame(); const { force } = s(); assert.deepEqual([s().evening, s().level], ["loyal", 5]);
  q.touch(111); q.frame(); s().score = [21, 2]; for (let i = 0; i < 40 && !s().over; i++) q.frame(); assert.ok(s().over); assert.deepEqual([side("lab:apart:").at, side("lab:apart:").best, side("lab:").at, side("lab:").best], [6, 19, 5, 2]);
  q.again(); q.frame(); assert.ok(s().force > force, "in private it has to count, or this sees nothing"); q.turn(true); q.touch(112); q.frame(); await q.leave();
  const starts = q.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.equal(starts.length, 1); assert.deepEqual(starts[0][2].tune, { snap: 2, level: 5, force, shy: 0, evening: 1 }); assert.deepEqual(q.fingers(), [112]);
  // The water that somebody chose in private is theirs alone.
  const other = new Disk(); other.m.set("lab:level:doublecross", "7"); other.m.set("lab:apart:progress:doublecross:evening", JSON.stringify({ open: 1, on: 1, at: 6, lost: 1, best: 9, v: 1 })); const p = phone("doublecross", { quiet: true, disk: other }); p.ready(); p.frame(); assert.equal(p.page.playing.s.evening, "loyal");
  p.turn(true); p.touch(113); p.frame(); await p.leave(); const [start] = p.sent.flatMap(b => b.events).filter(e => e[1] === "start"); assert.equal(start[2].tune.evening, undefined, "a private evening shows"); assert.equal(start[2].tune.level, 7);
});
test("a level that also falls keeps its last private step apart, and a ladder without a page around it still works", () => {
  const disk = new Disk(), keep = keepOn(disk); shelf = shelfOf(keep); globalThis.parent = around; try {
    const steps = ladder("toy", { most: 3, falls: true }), quiet = on => { disk.m.set("lab:quiet", on ? "true" : "false"); disk.m.set("lab:phone", on ? "null" : JSON.stringify(crypto.randomUUID().replaceAll("-", "").slice(16))); };
    steps.anew(); steps.reach(2); assert.equal(steps.anew(), 2); assert.equal(steps.look(), undefined); quiet(true); assert.equal(steps.look(), 2); steps.reach(3); assert.equal(steps.anew(), 3); steps.reach(1); assert.equal(steps.anew(), 1); quiet(false); assert.equal(steps.look(), 2, "the open one is as it was"); assert.ok(shelf.stamp());
  } finally { delete globalThis.parent; }
  assert.equal(ladder("alone", { most: 3 }).anew(), 1);
});

// Every order of things, up to five and then leaving. The test keeps its own books: which match
// each touch belongs to, and whether recording has been on without a break since that match began.
const STEPS = ["touch", "frame", "ready", "turn", "other", "hears", "change", "again"], MORE = [...STEPS, ...(old ? ["old"] : []), "blind", "stuck", "full"], LONG = 5, ids = Object.keys(GAMES);
async function follow(id, quiet, steps, look = true) {
  const wrong = [], leak = said => { wrong.push(said + ": " + what()); }; // Not thrown: the recorder survives whatever its post does.
  const q = phone(id, { quiet, look }), matches = [], opened = [{ game: id, on: !quiet, age: 0 }], waited = [...opened], what = () => id + (look ? "" : " unwatched") + (quiet ? ", off: " : ", on: ") + steps.join(" "); let on = !quiet, age = 0, unheard = false, news = false, touches = 0, game = id, now;
  const clean = m => on && m.on && m.age === age, fresh = () => { matches.push(now = { touches: [], begun: false, on: false, age: 0, sure: true }); }, begins = () => { if (!now.begun) Object.assign(now, { begun: true, on, age, sure: !unheard }); };
  fresh();
  q.posted = body => { if (!on) leak("something left while it was off"); for (const [, kind, more] of body.events) {
    if (kind === "hand" && more.log) for (const row of unpack(more.log)) if (row[1] === "d" && !clean(matches.find(m => m.touches.includes(row[2])))) leak("a private touch was sent");
    if (kind === "do" && more.name === "open") { const i = opened.findIndex(o => o.game === more.game && clean(o)); if (i < 0) leak("a game opened in private was named"); else opened.splice(i, 1); }
    if (kind === "drawn") { const i = waited.findIndex(o => o.game === more.game && clean(o)); if (i < 0) leak("the first picture of a game opened in private was told"); else waited.splice(i, 1); }
  } };
  for (const step of steps) {
    if (step === "touch") { const x = 100 + ++touches; begins(); now.touches.push(x); q.touch(x); }
    else if (step === "frame") { q.page.frame(); if (q.page.playing.s.tick) begins(); q.desk.look(q.page.playing, seconds); q.recorder?.tick(); }
    else if (step === "ready") q.ready();
    else if (step === "turn") { on = !on; age++; q.changed(() => q.turn(on)); }
    else if (step === "other" || step === "old") { if (q.disk.blind || q.disk.stuck || q.disk.full) continue; const page = step === "old" ? q.was.recorder : q.other; q.changed(() => page.turn(!page.on)); on = page.on; age++; unheard = true; continue; }
    // A phone that can no longer be read is quiet from the next picture on. Readable again, it
    // says nothing of a tap made meanwhile, so that is unclear and quiet too; but if another page had
    // switched it on just before (news), it says so.
    else if (step === "blind") { q.disk.blind = !q.disk.blind; q.desk.look(q.page.playing); if (q.disk.blind) news = on && unheard; if (on || news && !q.disk.blind) { on = news && !q.disk.blind; age++; } }
    else if (step === "stuck") { q.disk.stuck = !q.disk.stuck; continue; }
    else if (step === "full") { q.disk.full = !q.disk.full; continue; }
    else if (step === "hears") q.hears();
    else if (step === "change") { game = ids[(ids.indexOf(game) + 1) % ids.length]; opened.push({ game, on, age }); waited.push(opened.at(-1)); q.change(game); fresh(); }
    else if (step === "again") { q.again(); fresh(); }
    if (step !== "ready") unheard = false; if (q.recorder && q.recorder.on !== on) leak("the page shows " + (on ? "off" : "on") + " after " + step);
  }
  q.desk.look(q.page.playing); q.recorder?.flush(); await rest(); assert.deepEqual(wrong, []); if (!q.recorder) { if (q.sent.length) assert.fail(what()); return 0; }
  const came = q.fingers(); assert.deepEqual(came.filter(x => !matches.some(m => m.touches.includes(x) && m.on)), [], what()); if (!look) return 0; const owed = matches.filter(m => m.touches.length && clean(m) && m.sure); for (const m of owed) for (const x of m.touches) if (!came.includes(x)) assert.fail("an allowed match was lost: " + what());
  const known = new Set(came.map(x => matches.find(m => m.touches.includes(x)))); if (q.runs() !== known.size) assert.fail("a match without a touch was named: " + what());
  return owed.length;
}
function* orders(all, long, from = []) {
  function* on(steps, ready, news) {
    if (steps.includes("touch")) yield steps; if (steps.length === long) return;
    for (const step of all) { if (step === "ready" && ready || step === "turn" && !ready || step === "hears" && !news) continue; yield* on([...steps, step], ready || step === "ready", step === "other" || step === "old" ? true : step === "ready" ? news : false); }
  }
  yield* on(from, from.includes("ready"), false);
}
for (const id of ids) test(id + ": in every order of touches, pictures, switches, changes and leaving nothing private is sent and nothing allowed is lost", async t => {
  let all = 0, kept = 0; for (const quiet of [false, true]) for (const steps of function* () { yield* orders(STEPS, LONG); yield* orders(MORE, LONG - 1); yield* orders(MORE, LONG, ["ready", "touch"]); }()) { all++; kept += await follow(id, quiet, steps); if (steps.length < LONG) await follow(id, quiet, steps, false); } // Unwatched: a page that is not told of touches, only looks at each picture.
  t.diagnostic(all + " orders, " + kept + " matches that had to come"); assert.ok(all > 10000 && kept > 1000);
});
