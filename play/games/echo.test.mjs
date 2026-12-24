import test from "node:test";
import assert from "node:assert/strict";
import echo, { LOOP, EVERY, closed, path, worth } from "./echo.mjs";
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
  const heard = swim(q, 200); assert.ok(heard.some(e => e.kind === "split")); assert.equal(q.s.past.length, 1);
  for (const at of [60, 180, 300]) { const p = path(q.s.past[0], at); assert.ok(Math.hypot(p.x - seen[at].x, p.y - seen[at].y) < 9, "at " + at); }
});
test("touching yourself loses what was ready, and the first time is free", () => {
  const q = openSession(echo, { seed: 2 }); swim(q, 700); const { s } = q; assert.equal(s.past.length, 1); s.power = 500; s.past[0].fresh = false; s.safe = 0;
  const p = path(s.past[0], s.at + 1); s.x = s.tx = p.x; s.y = s.ty = p.y; const heard = q.tick(); assert.ok(heard.some(e => e.kind === "crash" && e.lost === 1000 && e.free)); assert.equal(s.past.length, 0); assert.equal(s.power, 0); assert.equal(s.hearts, 3);
});
test("a dive is worth what is ready times how many of you there are, and the last beast heals", () => {
  const q = openSession(echo, { seed: 2 }); swim(q, 700); const { s } = q; s.power = 70; s.left = s.full = 1000; s.clear = true; assert.equal(worth(s), 140);
  s.x = s.tx = 200; s.y = s.ty = 196; q.tick(); assert.ok(s.dive); q.pass(1.2); assert.equal(s.left, 860); assert.equal(s.past.length, 1);
  s.law = "whole"; s.power = 70; s.clear = true; s.x = s.tx = 200; s.y = s.ty = 196; q.tick(); q.pass(1.2); assert.equal(s.left, 860);
});
test("a beast broken by the last dive as the clock runs out is a win, not a loss", () => {
  const q = openSession(echo, { seed: 9 }); swim(q, 700); const { s } = q; s.time = .02; s.power = 900; const heard = q.pass(3);
  assert.ok(heard.some(e => e.kind === "broken")); assert.ok(heard.some(e => e.kind === "offer")); assert.equal(s.over, false); assert.equal(s.beaten, 1);
});
