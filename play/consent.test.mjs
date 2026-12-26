// What was played while recording was off never leaves the phone, whatever the order of things,
// and what was allowed is not lost. The new games are their own real pages here, on a glass
// made of nothing, so a touch goes the way it goes on a phone.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createRecorder } from "./kit/recorder.mjs";
import { unpack } from "./kit/tape.mjs";
import { createDesk } from "./next/desk.mjs";
import { GAMES } from "./next/games.mjs";
import { Disk, before, keepOn, oldPage } from "./phones.mjs";
const { pieceOk } = createRequire(import.meta.url)("../play-records.js");

// A page with just enough on it for the four games to open. Everything drawn goes nowhere.
const old = await before(), nothing = () => {}, seconds = 1000 / 60;
async function openPage(id) {
  const heard = {}, listen = (type, f) => (heard[type] ??= []).push(f), gradient = { addColorStop: nothing }, brush = {};
  for (const name of ["scale", "setTransform", "translate", "rotate", "transform", "save", "restore", "beginPath", "closePath", "moveTo", "lineTo", "arc", "arcTo", "rect", "roundRect", "ellipse", "quadraticCurveTo", "bezierCurveTo", "fill", "stroke", "clip", "fillRect", "strokeRect", "clearRect", "fillText", "strokeText", "setLineDash", "drawImage"]) brush[name] = nothing;
  Object.assign(brush, { createLinearGradient: () => gradient, createRadialGradient: () => gradient, createPattern: () => null, measureText: () => ({ width: 10 }) });
  const box = () => ({ left: 0, top: 0, width: 400, height: 760 }), thing = () => ({ style: {}, clientWidth: 400, clientHeight: 760, getContext: () => brush, getBoundingClientRect: box, setPointerCapture: nothing, setAttribute: nothing, addEventListener: listen });
  const canvas = thing(), buttons = {}; let next = null, now = 0, pointer = 0;
  const world = { window: {}, document: { querySelector: q => q === "canvas" ? canvas : buttons[q] ??= thing(), createElement: thing, addEventListener: listen, hidden: false }, location: { search: "?seed=5&quiet" }, matchMedia: () => ({ matches: false }), requestAnimationFrame: f => { next = f; }, addEventListener: listen, innerWidth: 400, innerHeight: 760, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem: nothing }, playing: null };
  const names = Object.keys(world), real = Object.fromEntries(names.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)])), enter = () => { for (const k of names) Object.defineProperty(globalThis, k, { value: world[k], configurable: true, writable: true }); }, leave = () => { world.playing = globalThis.playing; for (const k of names) real[k] ? Object.defineProperty(globalThis, k, real[k]) : delete globalThis[k]; }, within = work => { enter(); try { return work(); } finally { leave(); } };
  const { folder } = GAMES[id], script = ["whiptail", "onepearl"].includes(id) ? "play" : "page";
  enter(); try { await import("./next/" + folder + "/" + script + ".mjs?" + Math.random()); } finally { leave(); }
  const again = Object.keys(buttons).find(q => q === "button" || q === "#restart" || q === "#again"), fire = (type, x, y) => within(() => { const e = { type, pointerId: pointer, button: 0, pointerType: "touch", clientX: x, clientY: y, target: { closest: () => null } }; canvas["on" + type]?.(e); for (const f of heard[type] ?? []) f(e); });
  return {
    get playing() { return world.playing; },
    down(x) { pointer++; fire("pointerdown", x, 400); }, up(x) { fire("pointerup", x, 400); },
    frame() { now += seconds; const f = next; next = null; within(() => f(now)); }, again() { within(() => buttons[again].onclick()); },
  };
}
const pages = {}; for (const id of Object.keys(GAMES)) pages[id] = [await openPage(id), await openPage(id)];

const rest = async () => { for (let i = 0; i < 12; i++) await null; };
// The page of the new games without its glass: what next/page.mjs does when each thing happens.
// `other` is another page of the same phone and `was` one of the version before. This page hears of
// their switches when the browser tells it, or when it comes back from sleep and asks.
function phone(id, { quiet = false, look = true, shelf = new Disk() } = {}) {
  const keep = keepOn(shelf), sent = [], late = { every: nothing, wait: nothing, clock: () => 1e12 };
  const make = () => createRecorder({ ...late, keep, shelf, post: text => { const body = JSON.parse(text); assert.ok(pieceOk(body)); sent.push(body); q.posted?.(body); return Promise.resolve(204); } });
  if (quiet) shelf.m.set("lab:quiet", "true"); let friend, older; const desk = createDesk({ keep }); let recorder = null, side = 0, page = pages[id][0]; page.again();
  const see = () => desk.look(page.playing), q = {
    keep, shelf, sent, desk, posted: null, get other() { return friend ??= createRecorder({ ...late, keep: keepOn(shelf), shelf, post: async () => 204 }); }, get was() { return older ??= oldPage(old, [], shelf, { post: async () => 204 }); }, changed(work) { const said = shelf.m.get("lab:quiet"); work(); if (older && shelf.m.get("lab:quiet") !== said) older.hears(); }, get page() { return page; }, get recorder() { return recorder; },
    // A finger is down and up again, as in a tap. The page of a frame passes both on.
    touch(x) { page.down(x); if (look) see(); page.up(x); if (look) see(); }, frame() { page.frame(); desk.look(page.playing, seconds); },
    ready() { recorder ??= make(); desk.join(recorder); }, turn(on) { see(); recorder.turn(on); see(); }, hears() { see(); recorder?.turn(null, true); see(); },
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
  const shelf = new Disk(), match = (q, x) => { q.again(); q.frame(); q.touch(x); q.frame(); }, q = phone("whiptail", { shelf }); q.ready(); match(q, 111); shelf.stuck = true; q.turn(false); shelf.stuck = false; match(q, 112); match(q, 113); await q.leave();
  const later = phone("whiptail", { shelf }); later.ready(); match(later, 114); await later.leave(); assert.deepEqual(later.fingers(), [114]); assert.deepEqual(later.sent.flatMap(b => b.events).filter(e => e[1] === "start").map(e => e[2].plays), [2]);
});

// Every order of things, up to five and then leaving. The test keeps its own books: which match
// each touch belongs to, and whether recording has been on without a break since that match began.
const STEPS = ["touch", "frame", "ready", "turn", "other", "hears", "change", "again"], MORE = [...STEPS, ...(old ? ["old"] : []), "blind", "stuck", "full"], LONG = 5, ids = Object.keys(GAMES);
async function follow(id, quiet, steps, look = true) {
  const wrong = [], leak = said => { wrong.push(said + ": " + what()); }; // Not thrown: the recorder survives whatever its post does.
  const q = phone(id, { quiet, look }), matches = [], opened = [{ game: id, on: !quiet, age: 0 }], what = () => id + (look ? "" : " unwatched") + (quiet ? ", off: " : ", on: ") + steps.join(" "); let on = !quiet, age = 0, unheard = false, news = false, touches = 0, game = id, now;
  const clean = m => on && m.on && m.age === age, fresh = () => { matches.push(now = { touches: [], begun: false, on: false, age: 0, sure: true }); }, begins = () => { if (!now.begun) Object.assign(now, { begun: true, on, age, sure: !unheard }); };
  fresh();
  q.posted = body => { if (!on) leak("something left while it was off"); for (const [, kind, more] of body.events) {
    if (kind === "hand" && more.log) for (const row of unpack(more.log)) if (row[1] === "d" && !clean(matches.find(m => m.touches.includes(row[2])))) leak("a private touch was sent");
    if (kind === "do" && more.name === "open") { const i = opened.findIndex(o => o.game === more.game && clean(o)); if (i < 0) leak("a game opened in private was named"); else opened.splice(i, 1); }
  } };
  for (const step of steps) {
    if (step === "touch") { const x = 100 + ++touches; begins(); now.touches.push(x); q.touch(x); }
    else if (step === "frame") { q.page.frame(); if (q.page.playing.s.tick) begins(); q.desk.look(q.page.playing, seconds); q.recorder?.tick(); }
    else if (step === "ready") q.ready();
    else if (step === "turn") { on = !on; age++; q.changed(() => q.turn(on)); }
    else if (step === "other" || step === "old") { if (q.shelf.blind || q.shelf.stuck || q.shelf.full) continue; const page = step === "old" ? q.was.recorder : q.other; q.changed(() => page.turn(!page.on)); on = page.on; age++; unheard = true; continue; }
    // A phone that can no longer be read is quiet from the next picture on. Readable again, it
    // says nothing of a tap made meanwhile, so that is unclear and quiet too; but if another page had
    // switched it on just before (news), it says so.
    else if (step === "blind") { q.shelf.blind = !q.shelf.blind; q.desk.look(q.page.playing); if (q.shelf.blind) news = on && unheard; if (on || news && !q.shelf.blind) { on = news && !q.shelf.blind; age++; } }
    else if (step === "stuck") { q.shelf.stuck = !q.shelf.stuck; continue; }
    else if (step === "full") { q.shelf.full = !q.shelf.full; continue; }
    else if (step === "hears") q.hears();
    else if (step === "change") { game = ids[(ids.indexOf(game) + 1) % ids.length]; opened.push({ game, on, age }); q.change(game); fresh(); }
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
