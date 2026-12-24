import test from "node:test";
import assert from "node:assert/strict";
import echo, { LOOP, EVERY, burnt, closed, path, times, worth } from "./echo.mjs";
import { play } from "../kit/mind.mjs";
import { openSession } from "../kit/session.mjs";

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
  for (let n = 0; n < 60; n++) meet(q, him); assert.equal(s.who, him.id, "he carries it a moment first");
  let n = 0; while (s.who !== -1 && n++ < 80) meet(q, him); assert.equal(s.passes, 2); assert.equal(worth(s), s.base * times(2));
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
test("a beast broken by the last dive as the clock runs out is a win, not a loss", () => {
  const q = openSession(echo, { seed: 9 }); swim(q, 700); const { s } = q; s.time = .02; s.who = -1; s.base = 900; const heard = q.pass(3);
  assert.ok(heard.some(e => e.kind === "broken")); assert.ok(heard.some(e => e.kind === "offer")); assert.equal(s.over, false); assert.equal(s.beaten, 1);
});
