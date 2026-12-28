// What a moon asks for is tried once, in the race itself: the race waits, the player takes one of two hands and sees
// what it brings. The rising one counts at once. After the falling one the same moment is there again.
import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { createDesk } from "../desk.mjs";
import { asked, flown, fork } from "./fork.mjs";
import { altitude } from "./meeting.mjs";
import { course, crest, start, step } from "./rules.mjs";
import { ripe } from "./signals.mjs";
import { WORDS, both, metres } from "./trial.mjs";

// A hand made up here: it takes whoever comes, pulls down and lets go on gold. It gives [key, x, y] for this tick.
function flier() {
  let y = 0;
  return s => {
    if (!y) return s.focus != null && !s.over ? [["d", 200, y = 400]] : [];
    if (s.grip?.pull && ripe(s, crest(s) ?? { early: 1 })) { const at = y; y = 0; return [["u", 200, at]]; }
    return s.grip && y < 505 ? [["m", 200, y += 7]] : [];
  };
}
// The first moment of its kind in the race of this sea, flown by that hand.
function moment(id, seed, level) {
  const s = start(seed, { level }), look = fork(id), due = flier();
  while (!s.over && s.tick < 120 * 60) { step(s, due(s)); const was = seed < 3 && JSON.stringify(s), found = look(s); if (was) assert.equal(JSON.stringify(s), was, "looking ahead has changed the race"); if (found) return { s, found }; }
  return null;
}
const SEAS = Array.from({ length: 24 }, (_, i) => i + 1), once = make => { let it; return () => it ??= make(); };
const forks = once(() => SEAS.map(seed => ({ seed, ...moment("letby", seed, 6) })).filter(q => q.found));

test("the two hands are a falling one and a rising one behind it, and each brings what its dots say", () => {
  assert.ok(forks().length >= SEAS.length / 4, "only " + forks().length + " of " + SEAS.length + " seas have such a moment");
  for (const { seed, s, found: { falls, rises, worse, better } } of forks()) {
    assert.equal(course(s, s.bodies[falls]), "fall", "sea " + seed); assert.notEqual(falls, rises); assert.ok(better.metres >= worse.metres + 5 && better.caught > worse.caught, "sea " + seed);
    assert.deepEqual([flown(s, falls).metres, flown(s, rises).metres], [worse.metres, better.metres]);
  }
});
test("the falling hand can be taken for as long as somebody needs to choose, however quickly it falls", () => {
  for (const { seed, s, found: { falls, leaves } } of forks()) { const c = structuredClone(s); for (let t = 1; t < leaves; t++) { step(c, []); assert.equal(c.focus, falls, "sea " + seed); } assert.ok(leaves / (120 * both(leaves)) >= 1.5, "sea " + seed); }
});
test("the Far moon asks for it only where holding on does get the two in", () => {
  for (const seed of [18, 90, 407]) { const q = moment("hold", seed, 11); const { s } = q; while (s.grip && !s.over) step(s, []); assert.equal(s.winner, 0, "sea " + seed); } // In the last one two are led there before, and do not get in.
});
test("each moon asks for its own thing, from its own race on, and only for what this phone has not tried", () => {
  assert.deepEqual([1, 5, 6, 10, 11, 18].map(l => asked(l, [])), [null, null, "letby", "letby", "letby", "letby"]);
  assert.deepEqual([5, 6, 10, 11, 18].map(l => asked(l, ["letby"])), [null, null, null, "hold", "hold"]); assert.equal(asked(18, ["hold", "letby"]), null); assert.equal(fork(null)(start(1, { level: 6 })), null);
});

let pages = 0;
async function open(seed, keep, more = {}) {
  let clock = 1000; const page = await openPage(new URL("./page.mjs?trial" + ++pages, import.meta.url).href, { search: "?quiet&seed=" + seed, parent: { shelf: shelfOf(keep) }, performance: { now: () => clock }, ...more });
  // The recorder's desk looks on from the first picture, as it does around the real page.
  const told = [], desk = createDesk({ keep, recorder: { see: (_, name) => told.push(name), frame() {} } }), first = page.playing.s; desk.open("takeme", null);
  const it = {
    page, keep, told, first, diver: first.bodies[0], frame() { clock += 1000 / 60; page.frame(); desk.look(page.playing, 1000 / 60); }, run(ms) { for (let i = Math.max(1, Math.round(ms * .06)); i--;) it.frame(); },
    asks: () => document.querySelector("#ask").hidden ? null : [document.querySelector("#ask b").textContent, document.querySelector("#ask span").textContent],
    ends: () => ["#one", "#other"].map(q => document.querySelector(q)).filter(q => !q.hidden).map(q => q.textContent),
    tried: (name = "progress:takeme") => keep.get(name)?.tried ?? [],
    // The same hand on the glass, until the scene stands there.
    fly(seconds = 60) { const due = flier(); for (let i = 0; i < 60 * seconds; i++) { if (it.asks()) return true; for (const [k, x, y] of due(page.playing.s)) page[{ d: "down", m: "move", u: "up" }[k]](x, y); it.frame(); if (page.playing.s.over) return !!it.asks(); } return false; },
    until(what, ms = 9000) { for (let t = 0; t < ms; t += 17) { if (what()) return t; it.frame(); } assert.fail("it never came"); },
  };
  // The first pictures are the name's.
  for (let i = 0; i < 3; i++) it.frame(); return it;
}
// A page that stands in the scene of race 6, or of another one.
async function scene(level = 6, { keep = new Map(), tried = [], name = "", ...more } = {}) {
  keep.set(name + "level:takeme", { at: level }); if (tried.length) keep.set(name + "progress:takeme", { v: 1, hands: [], tried });
  for (const seed of [...known[level] ?? [], ...SEAS]) { const it = await open(seed, keep, more); if (it.fly()) { return it; } keep.set(name + "level:takeme", { at: level }); }
  assert.fail("no sea has it");
}
const known = { 6: [8, 29], 11: [8] }; // Seas that had it, so that nobody searches long.
const still = it => JSON.stringify([it.page.playing.s, it.page.playing.log]);
// Takes the first of the two, or the second, and flies with it until its result stands there.
function takes(it, second) {
  const { page } = it; let y = 400, held = 0, down = false; assert.equal(it.ends().length, 2);
  // Pictures until the hand of the second one is the nearer, at two ticks to a picture and as slow as the sea goes then.
  const s = structuredClone(page.playing.s), { rises, leaves } = fork("letby")(s); let wait = 0; for (let n = 0; second && s.focus !== rises; n++) { step(s, []); wait += 1 / (n <= leaves ? 2 * both(leaves) : .6); }
  for (let i = 0; i < 60 * 9; i++) {
    const words = it.asks()?.[0]; if (words && words !== WORDS.choose[0]) return;
    if (!down && i >= wait) { page.down(200, y); down = true; } else if (down && !words && ++held > 24 && y < 505) page.move(200, y += 9); else if (down && y >= 505 && ++held > 60) { page.up(200, y); down = false; wait = Infinity; }
    it.frame();
  }
  assert.fail("no result");
}

test("the race waits while both hands are tried, the falling one shows what the other would have brought, and then the same moment counts", async () => {
  const it = await scene(), { page } = it, was = still(it); assert.deepEqual(it.asks(), WORDS.choose); it.run(1300); const [falls, rises] = it.ends(); assert.match(falls, /closer$|back$/); assert.match(rises, /closer$/);
  takes(it, false); it.run(60); assert.equal(still(it), was, "the race went on, or has a touch that was only tried");
  const shown = it.asks(); assert.ok([WORDS.falls, WORDS.strong].some(w => w[0] === shown[0]), shown + ""); if (shown[0] === WORDS.falls[0]) assert.equal(it.ends()[1], rises, "what the other hand would have brought");
  const ms = it.until(() => it.asks()?.[0] === WORDS.again[0]); assert.ok(ms > 2000, "seen for " + ms + " ms only"); assert.deepEqual(it.tried(), ["letby"]);
  const { s } = page.playing; assert.ok(s.tick - JSON.parse(was)[0].tick <= 2, "the same moment");
  page.down(200); it.frame(); assert.equal(page.playing.log.at(-1)[1], "d", "now it counts"); it.run(1500); assert.equal(it.asks(), null); assert.deepEqual(it.ends(), []); assert.ok(s === page.playing.s && s.tick > JSON.parse(was)[0].tick + 150);
  page.up(200); page.again(); assert.equal(page.playing.s.level, 6); assert.equal(it.fly(25), false, "it comes a second time");
});
test("the rising hand gets its yes and counts at once: the race goes on with it, and its recording plays the same", async () => {
  const it = await scene(), was = JSON.parse(still(it))[1]; it.run(100); takes(it, true); const { s, log, sound } = it.page.playing; assert.ok(sound); assert.deepEqual(it.asks(), WORDS.rises); assert.deepEqual(it.tried(), ["letby"]);
  assert.deepEqual(log.slice(0, was.length), was); assert.deepEqual(log.slice(was.length).map(r => r[1]).filter(k => k !== "m"), ["d", "u"]);
  const again = start(s.seed ?? 1, { level: 6 }); let i = 0; while (again.tick < s.tick) { const due = []; for (; i < log.length && log[i][0] === again.tick; i++) due.push(log[i].slice(1)); step(again, due); } assert.deepEqual([again.bodies[0], again.catches, again.crew], [s.bodies[0], s.catches, s.crew], "the recording leads elsewhere");
  it.until(() => !it.asks(), 4000); assert.equal(it.page.playing.s, s, "it was taken back"); const at = s.tick; it.run(100); assert.ok(s.tick - at >= 10); assert.equal(it.fly(25), false, "it comes a second time");
});
test("whoever looks on sees one race and one start, whichever hand is taken, and the divers that are painted go on", async () => {
  for (const [hand, second] of [["falling", false], ["rising", true], ["nobody"]]) {
    const keep = new Map(), it = await scene(6, { keep }), { page, first } = it;
    if (second === undefined) it.until(() => !it.asks()); else { takes(it, second); it.until(() => !it.asks() || it.asks()[0] === WORDS.again[0]); it.run(500); }
    assert.ok(page.playing.s === first, hand + ": another race"); assert.deepEqual([it.told.filter(name => name === "start").length, keep.get("plays:takeme")], [1, 1], hand);
    if (second !== false) assert.ok(first.bodies[0] === it.diver, hand + ": the picture has to begin anew"); page.again(); it.frame(); assert.ok(page.playing.s !== first);
  }
});
test("a stopped game stands, also with a touch that it has not taken yet", async () => {
  const plain = await open(5, new Map()); plain.page.down(200); plain.run(400); const holds = await scene(11, { tried: ["letby"] }); holds.run(60);
  for (const it of [plain, holds]) { const { page } = it, { s } = page.playing, was = s.tick; page.move(210, 402); page.stands(); page.stands(); assert.equal(s.tick, was); it.frame(); assert.ok(s.tick > was); }
});
test("when the same moment comes back the sea is slow, and goes at full speed as soon as a thumb is there", async () => {
  const it = await scene(); it.run(60); takes(it, false); it.until(() => it.asks()?.[0] === WORDS.again[0]); const { s } = it.page.playing; let at = s.tick; it.run(200); assert.ok(s.tick - at <= 14, "slow until somebody touches: " + (s.tick - at)); at = s.tick; it.page.down(200); it.run(100); assert.ok(s.tick - at >= 12, "the thumb is down and the sea stays slow: " + (s.tick - at));
});
test("whoever takes nobody just goes on, and is asked once more in a later race, but not a third time", async () => {
  const keep = new Map(), it = await scene(6, { keep }), was = JSON.parse(still(it)); it.until(() => !it.asks()); assert.deepEqual(it.tried(), []); assert.ok(it.page.playing.s.tick > was[0].tick + 20, "nothing was played twice"); assert.deepEqual(it.page.playing.log, was[1]);
  it.page.again(); for (let i = 0; i < 3; i++) it.frame(); assert.ok(it.fly(), "the same sea has it again"); it.until(() => !it.asks());
  assert.deepEqual(it.tried(), ["letby"]);
});
test("when the race comes back it goes on from there, and takes no step of before again", async () => {
  // The scene begins in the middle of a picture, and the steps left of that one are taken with the copy.
  const keep = new Map([["level:takeme", { at: 6 }]]); let seen = 0;
  for (const seed of [...known[6], ...SEAS.slice(0, 8)]) { const it = await open(seed, keep), { page } = it; if (!it.fly()) { keep.delete("progress:takeme"); keep.set("level:takeme", { at: 6 }); continue; } takes(it, false); const { tick } = page.playing.s; it.until(() => it.asks()?.[0] === WORDS.again[0]); it.frame(); const back = page.playing.s.tick - tick; assert.ok(back <= 1, "sea " + seed + ": " + back + " steps at once"); seen++; keep.delete("progress:takeme"); keep.set("level:takeme", { at: 6 }); }
  assert.ok(seen >= 3, seen + " scenes");
});
test("a thumb that still lies on the glass when the race comes back holds on with its next move", async () => {
  const it = await scene(), { page } = it; it.run(60); page.down(200, 400); it.until(() => it.asks()?.[0] === WORDS.again[0], 20000); const rows = page.playing.log.length; assert.equal(page.playing.s.finger, null);
  page.move(203, 402); it.frame(); assert.deepEqual(page.playing.log.slice(rows).map(r => r[1]), ["d"]); assert.ok(page.playing.s.finger, "the thumb is dead"); page.move(203, 440); it.frame(); page.up(203, 440); it.frame(); assert.deepEqual(page.playing.log.slice(rows).map(r => r[1]), ["d", "m", "u"]);
});
test("starting over in the middle of it is a new race, with nothing left of the scene", async () => {
  for (const wait of [100, 900]) { const it = await scene(), { page } = it, old = page.playing.s; it.run(60); page.down(200); it.run(wait); page.again(); it.frame(); assert.ok(page.playing.s !== old && page.playing.s.tick <= 2 && !page.playing.log.length); assert.equal(it.asks(), null); assert.deepEqual(it.ends(), []); page.down(200); it.run(100); assert.ok(page.playing.s.tick > 5 && page.playing.log.length === 1); }
});
test("in private it is remembered only in private", async () => {
  const keep = new Map([["level:takeme", { at: 6 }]]); consentOf(keep).turn(false); const it = await scene(6, { keep, name: "apart:" }); takes(it, false); it.until(() => it.asks()?.[0] === WORDS.again[0]);
  assert.deepEqual(it.tried("apart:progress:takeme"), ["letby"]); assert.equal(keep.get("progress:takeme"), undefined);
});
test("on the way into the Far moon the sea waits for a thumb that holds still, and lets a pull through at once", async () => {
  const it = await scene(11, { tried: ["letby"] }), { page } = it, { s } = page.playing; assert.deepEqual(it.asks(), WORDS.hold); assert.deepEqual(it.tried().filter(id => id !== "alone"), ["letby", "hold"]);
  let at = s.tick; it.run(100); if (!s.over) assert.ok(s.tick - at <= 6, "it does not slow down");
  for (let i = 0; i < 12 && !s.over; i++) { at = s.tick; page.move(200 + i % 2, 400); it.frame(); assert.ok(s.tick > at, "a touch waits for the next picture"); } it.until(() => s.over, 12000); assert.equal(s.winner, 0, "whoever keeps holding gets in"); it.run(100); assert.equal(it.asks(), null);
  const other = await scene(11, { tried: ["letby"] }), q = other.page.playing.s; let y = 400; for (let i = 0; i < 30 && !q.grip?.pull; i++) { other.page.move(200, y += 2); other.frame(); } at = q.tick; other.frame(); assert.ok(q.tick - at >= 2, "the first bit of a pull, and the sea stays slow"); for (let i = 0; i < 12; i++) { other.page.move(200, y += 9); other.frame(); } assert.ok(q.grip?.pull, "no pull"); at = q.tick; other.run(100); assert.ok(q.tick - at >= 10 || q.over, "a pull, and the sea stays slow");
});
test("whoever turns the phone while the result stands there keeps its words on the glass, under the sea of the picture", async () => {
  const keep = new Map([["level:takeme", { at: 8 }], ["progress:takeme", { v: 1, tried: ["letby"] }]]), it = await open(3, keep), { page } = it; page.down(195); it.frame(); for (let i = 0; i < 60 * 20 && !page.playing.s.crew[0].grip; i++) it.frame();
  const { s } = page.playing, r = s.crew[0]; s.bodies[r.id].x = s.moon; s.bodies[r.id].y = altitude(s); Object.assign(s.bodies[r.grip.id], { x: s.moon + 1, y: altitude(s), vx: 0, vy: 0 }); Object.assign(s.bodies[r.id], { vx: 0, vy: 0 }); it.frame(); assert.equal(s.winner, 1); it.run(5000);
  const top = q => parseFloat(document.querySelector(q).style.top), tall = [top("#arrival"), top("#missing")]; assert.ok(tall[0] > 500 && tall[0] < 700);
  for (const [w, h] of [[844, 390], [390, 664], [667, 320], [400, 760]]) { globalThis.innerWidth = w; globalThis.innerHeight = h; dispatchTo(page, "resize"); it.frame(); const a = top("#arrival"), m = top("#missing"); assert.ok(a > 100 && a <= h - 140, w + " x " + h + ": the result at " + a); assert.ok(m < a, "the cause is over the sea"); }
});
const dispatchTo = (page, type) => page.fire(type, 0, 0);
test("what a hand brings is said in metres, forwards and back", () => assert.deepEqual([7, 0, -3].map(metres), ["7 m closer", "0 m closer", "3 m back"]));
