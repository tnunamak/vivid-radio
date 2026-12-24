import test from "node:test";
import assert from "node:assert/strict";
import root, { GOALS, THINGS, rootsFor } from "./root.mjs";
import { openSession } from "../kit/session.mjs";
import { play } from "../kit/mind.mjs";

// A thumb that lands, drags so far down and stays there.
const drag = (q, far, seconds) => { const heard = []; if (!q.input.down) { q.send("down", 235, 520); heard.push(...q.tick()); } q.send("move", 235, 528 + far * 125); for (let n = 0; n < seconds * 120; n++) heard.push(...q.tick()); return heard; };
const open = () => { const q = openSession(root, { seed: 4 }); q.tick(); return q; };
// The third thing down, already loose, with one obstacle of our choosing and room to run.
const place = (q, f) => { Object.assign(q.s.thing, { k: 3, deep: 200, d: 200, R: 40, list: f ? [{ q: 90, need: .58, thick: false, crack: 0, gone: false, mad: 0, ...f }] : [] }); q.s.loose = 1; q.s.gap = 130; };

test("each thing outweighs everything before it on the line", () => {
  let sum = 0; for (const t of THINGS) { assert.ok(t.kg >= sum * .9, t.id); sum += t.kg; }
});
test("the first thing is out within a second of a pull", () => {
  const q = open(), heard = drag(q, .9, 1); assert.ok(heard.some(e => e.kind === "pop")); assert.equal(q.s.line.length, 1);
});
test("a fast pull breaks stone, a slow one stops on it", () => {
  const a = open(); place(a, { kind: "stone" }); assert.ok(drag(a, 1, 1).some(e => e.kind === "smash" && e.clean));
  const b = open(); place(b, { kind: "stone" }); assert.ok(!drag(b, .5, 2.4).some(e => e.kind === "smash")); assert.ok(b.s.stuck);
});
test("a fast pull wakes a nest, a slow one passes it", () => {
  const a = open(); place(a, { kind: "nest" }); assert.ok(drag(a, 1, 1).some(e => e.kind === "sting"));
  const b = open(); place(b, { kind: "nest" }); assert.ok(!drag(b, .44, 3).some(e => e.kind === "sting"));
});
test("keeping banks the line and uses a root", () => {
  const q = open(); drag(q, .9, 1); const { s } = q, pot = s.pot, had = s.hearts; assert.ok(pot > 0); q.send("up", 235, 640); q.tick(); q.send("down", 70, 710); q.tick(); q.send("up", 70, 710); q.tick();
  assert.equal(s.got, pot); assert.equal(s.score, pot); assert.equal(s.hearts, had - 1); assert.equal(s.line.length, 0);
});
test("going far past the goal gives roots back", () => { assert.equal(rootsFor(80, 80), 0); assert.equal(rootsFor(200, 80), 1); assert.equal(rootsFor(501, 80), 2); assert.equal(GOALS.length, 9); });
test("runs end", t => {
  for (const seed of [1, 2, 3]) {
    const log = []; let from = 0; const { s } = play(root, { seed, seconds: 900, skill: .7, hand: root.hand(root.players.planner), pick: root.players.planner.pick, each: (q, h) => {
      for (const e of h) { if (e.kind === "field") { log.push((q.s.real - from).toFixed(0) + "s h" + q.s.hearts + " " + q.s.law); from = q.s.real; } if (e.kind === "pop") log.push(e.tier); if (e.kind === "keep") log.push("K" + e.pot); if (e.kind === "snap") log.push("X" + q.s.hearts); }
    } });
    t.diagnostic(seed + ": " + s.score + " field " + s.stage + " " + Math.round(s.real) + "s " + s.why + " " + log.join(" ")); assert.ok(s.over && s.real < 890);
  }
});
