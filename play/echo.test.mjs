import test from "node:test";
import assert from "node:assert/strict";
import echo, { LOOP, EVERY, burnt, closed, open, path, shielded, times, worth } from "./games/echo.mjs";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";

// A finger going round a small circle well away from the first beast's heart.
function swim(q, ticks, heard = []) { for (let n = 0; n < ticks; n++) { const a = q.s.tick / 90 * 6.283; q.send(q.input.down ? "move" : "down", 200 + 60 * Math.cos(a), 500 + 60 * Math.sin(a)); heard.push(...q.tick()); } return heard; }

test("a closed loop never jumps, and is what you swam until its last moments", () => {
  const way = Array.from({ length: LOOP / EVERY * 2 }, (_, i) => { const k = ((i >> 1) + 66) % 96; return i % 2 ? 200 + k * 4 : 40 + k * 2; }), from = 30, q = { way: closed(way, from) };
  for (let at = 0; at < LOOP; at++) { const a = path(q, at), b = path(q, at + 1); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 14, "at " + at); }
  for (let k = from; k < from + 70; k++) assert.equal(q.way[k % 96 * 2], way[k % 96 * 2]);
});
test("after one loop there are two of you, and the other does what you did", () => {
  const q = openSession(echo, { seed: 2 }), seen = []; for (let n = 0; n < 420; n++) { swim(q, 1); seen[q.s.at] = { x: q.s.x, y: q.s.y }; }
  const heard = swim(q, 200); assert.ok(heard.some(e => e.kind === "split")); assert.equal(q.s.past.length, 2);
  for (const at of [60, 180, 300]) { const p = path(q.s.past[1], at); assert.ok(Math.hypot(p.x - seen[at].x, p.y - seen[at].y) < 9, "at " + at); }
});
// Put the player on top of a past self, and see what comes of it.
function meet(q, him) { const { s } = q, p = path(him, s.at + 1); s.x = s.tx = p.x; s.y = s.ty = p.y; s.safe = 0; return q.tick(); }

test("a past self takes the flame, gives it back, and is burnt from then on", () => {
  const q = openSession(echo, { seed: 2 }); swim(q, 700); const { s } = q, him = s.past[1]; s.past = [him]; him.fresh = false; s.base = 10; s.who = -1; s.passes = 0; s.time = 60;
  assert.ok(meet(q, him).some(e => e.kind === "pass")); assert.equal(s.who, him.id); assert.equal(s.passes, 1);
  for (let n = 0; n < 60; n++) meet(q, him); assert.equal(s.who, him.id, "you have to let him go first");
  const p = path(him, s.at + 1); put(s, p.x < 200 ? p.x + 150 : p.x - 150, p.y); q.tick(); let n = 0; while (s.who !== -1 && n++ < 80) meet(q, him); assert.equal(s.passes, 2); assert.equal(worth(s), s.base * times(2));
  for (let k = 0; k < 40; k++) meet(q, him); assert.equal(s.hearts, 3); assert.ok(him.fresh, "he cannot burn you before you have got clear");
  him.fresh = false; s.hop.t = -9; assert.ok(burnt(s, him)); s.grace = true; assert.ok(meet(q, him).some(e => e.kind === "crash")); assert.equal(s.hearts, 3, "the first is free"); assert.equal(s.passes, 0); assert.equal(s.past.length, 0);
});
test("a dive replays every pass, and the last beast heals", () => {
  const q = openSession(echo, { seed: 2 }); swim(q, 700); const { s } = q, into = passes => { s.who = -1; s.base = 10; s.passes = passes; s.clear = true; s.x = s.tx = 200; s.y = s.ty = 196; q.tick(); assert.ok(s.dive); q.pass(1.4); };
  s.left = s.full = 1000; into(3); assert.equal(s.left, 1000 - 10 * times(3)); s.law = "whole"; const left = s.left; into(3); assert.equal(s.left, left);
});
test("aiming for your past selves beats swimming about after lights", () => {
  const rate = wish => { let passes = 0, t = 0; for (const seed of [5, 102, 199, 296]) { const q = play(echo, { seed, skill: .7, seconds: 120, hand: echo.hand(wish), pick: echo.pick, each: (_, heard) => { passes += heard.filter(e => e.kind === "pass" && e.mine).length; } }); t += q.s.t; } return passes / t; };
  const aimed = rate({}), blind = rate({ blind: true }); assert.ok(blind < aimed * .5, `${blind} against ${aimed}`);
});
// What a flame does to a big beast, dived by hand or left for the clock to dive.
function blow(byHand, base = 100, left = 9000) {
  const q = openSession(echo, { seed: 9 }); swim(q, 700); const { s } = q; s.left = s.full = left; s.who = -1; s.base = base; s.passes = 4; s.fuse = 1; s.safe = 9;
  if (byHand) { s.time = 5; s.clear = true; s.x = s.tx = 200; s.y = s.ty = 196; } else { s.time = .001; s.x = s.tx = 200; s.y = s.ty = 640; s.dark = s.dark.map(() => 9); }
  q.tick(); assert.ok(s.dive); assert.equal(s.dive.n, 5); const heard = q.pass(3); return { s, heard };
}
test("leaving the dive to the clock is worth half the same dive by hand", () => {
  assert.equal(blow(true).s.left, 9000 - 100 * times(4)); assert.equal(blow(false).s.left, 9000 - 50 * times(4)); assert.match(blow(false).s.why, /^It got away with 8,450 of 9,000 left/);
});
test("a beast broken as the clock runs out is a win, even to the exact point", () => {
  for (const left of [1, 40, 50 * times(4)]) { const { s, heard } = blow(false, 100, left); assert.equal(s.left, 0); assert.ok(heard.some(e => e.kind === "offer")); assert.equal(s.over, false); assert.equal(s.beaten, 1); }
  const { s } = blow(false, 100, 50 * times(4) + 1); assert.equal(s.over, true); assert.match(s.why, /with 1 of/);
});
test("a player who never dives gets at least a tenth less far", () => {
  const far = wish => { let sum = 0; for (const seed of [5, 102, 199]) sum += play(echo, { seed, skill: .7, seconds: 240, hand: echo.hand(wish), pick: echo.pick }).s.beaten; return sum; };
  const active = far({}), waits = far({ waits: true }); assert.ok(waits <= active * .9, `${waits} against ${active}`);
});

// Light k of the star, one tick from now.
function starLight(s, k) { const j = (k - 4) >> 1, d = (k - 4) % 2 ? 172 : 104, a = (j + (s.at + 1) / LOOP) / 5 * 6.283185307 - 6.283185307 / 4; return { x: 200 + Math.cos(a) * d, y: 404 + Math.sin(a) * d * 1.18 }; }
// A beast of one kind with the flame in your hands, and nobody else in the water.
function face(kind, at = 0) { const q = openSession(echo, { seed: 2 }); swim(q, 30); const { s } = q; Object.assign(s, { kind, at, past: [], base: 40, passes: 4, fuse: 1, who: -1, clear: true, safe: 9, time: 60, left: 1e6, full: 1e6 }); s.dark = s.dark.map(() => 9); return q; }
const put = (s, x, y) => { s.x = s.tx = x; s.y = s.ty = y; };

test("the crown only lets you in while its teeth are open", () => {
  for (const at of [40, 150, 250, 330, 430, 540]) { const q = face("crown", at); put(q.s, 200, 404); q.tick(); assert.equal(!!q.s.dive, open(q.s), "at " + at); }
  assert.equal(open(face("crown", 150).s), true); assert.equal(open(face("crown", 430).s), false);
});
test("the ray shuts you out on the side the flame is on, and is late to turn when it crosses over", () => {
  const cross = side => { const q = face("ray"), { s } = q; put(s, 200, 450); for (let n = 0; n < 200; n++) q.tick(); assert.ok(shielded(s, s)); put(s, 200, 286 + side * 95); s.ty = 286; for (let n = 0; n < 40 && !s.dive; n++) q.tick(); return !!s.dive; };
  assert.equal(cross(1), false, "straight in from where it burns"); assert.equal(cross(-1), true, "caught on the far side");
});
test("the star's arm lights ring for a past self and never for you", () => {
  const ringing = mine => { const q = face("star"), { s } = q, k = 7, p = starLight(s, k); s.dark = s.dark.map((_, j) => j === k ? 0 : 9); if (mine) put(s, p.x, p.y); else { put(s, 40, 720); s.past = [{ way: Array.from({ length: LOOP / EVERY * 2 }, (_, i) => i % 2 ? p.y : p.x), id: 77, hue: 0, carried: 1, near: 99 }]; s.who = 77; s.hop = { t: s.t, x: 0, y: 0 }; } return q.tick().filter(e => e.kind === "light").length; };
  assert.equal(ringing(true), 0); assert.equal(ringing(false), 1);
});
test("the same blow pays less the later it lands, and nothing for more than the beast had", () => {
  const pays = (time, left) => { const q = face("jelly"), { s } = q; s.left = s.full = left; s.time = time; s.score = 0; put(s, 200, 196); q.tick(); q.pass(1.6); return s.score; };
  assert.ok(pays(9, 300) <= pays(25, 300) * .9); assert.ok(pays(50, 300) <= 900); assert.equal(pays(50, 300) < pays(50, 400), true);
});

test("the self you leave behind swam everything you swam, dives and all", () => {
  const q = openSession(echo, { seed: 2 }), { s } = q, seen = []; swim(q, 300); s.past = []; s.left = s.full = 1e6; s.dark = s.dark.map(() => 9); s.base = 0;
  const from = { x: s.x, y: s.y }; for (let k = 1; k <= 60; k++) { put(s, from.x + (200 - from.x) * k / 60, from.y + (196 - from.y) * k / 60); q.tick(); seen[s.at] = { x: s.x, y: s.y }; }
  s.base = 9; s.passes = 10; s.fuse = 1; s.who = -1; s.clear = true; s.safe = 9; q.tick(); assert.ok(s.dive);
  const count = s.count; let n = 0; while (s.count === count && n++ < 900) { swim(q, 1); s.safe = 9; seen[s.at] = { x: s.x, y: s.y }; }
  const him = s.past.at(-1), end = s.at; let far = 0; for (let k = 110; k < LOOP - 6; k++) { const at = (end - k + LOOP) % LOOP, p = path(him, at), was = seen[at]; if (was) far = Math.max(far, Math.hypot(p.x - was.x, p.y - was.y)); }
  assert.ok(far < 24, "off by " + Math.round(far)); for (let at = 0; at < LOOP; at++) { const a = path(him, at), b = path(him, at + 1); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 14, "jumps at " + at); }
});
test("staying on him never gets the flame back, and parting does", () => {
  const give = away => { const q = openSession(echo, { seed: 2 }), { s } = q; swim(q, 30); const him = s.past[0]; him.fresh = false; s.base = 10; s.time = 60; meet(q, him); assert.equal(s.who, him.id); if (away) { const p = path(him, s.at + 1); put(s, p.x < 200 ? p.x + 150 : p.x - 150, p.y); q.tick(); } let back = false; for (let n = 0; n < 480 && !back; n++) back = meet(q, him).some(e => e.kind === "pass"); return back; };
  assert.equal(give(false), false); assert.equal(give(true), true);
});
test("a burnt self can be brushed past once for each flame", () => {
  const q = face("jelly"), { s } = q; s.charms = ["graze"]; s.past = [{ way: Array.from({ length: LOOP / EVERY * 2 }, (_, i) => i % 2 ? 600 : 200), id: 77, hue: 0, carried: 1, near: 99 }]; s.hop = { t: -9, x: 0, y: 0 }; s.safe = 0; s.t = 5;
  for (let n = 0; n < 12; n++) { put(s, n % 2 ? 200 + 60 : 200 + 38, 600); s.safe = 0; q.tick(); } assert.equal(s.passes, 5);
});
test("the same law never comes to two beasts running", () => {
  for (let seed = 1; seed < 13; seed++) { const q = openSession(echo, { seed }), { s } = q, laws = []; swim(q, 5); for (let n = 1; n < 9; n++) { s.done = .001; for (let k = 0; k < 9 && !s.ask; k++) q.tick(); laws.push(s.next); s.ask = null; echo.chosen(s, "bloom"); } const few = laws.filter(Boolean); assert.equal(few.length, 3); few.forEach((law, k) => assert.notEqual(law, few[k - 1])); }
});
