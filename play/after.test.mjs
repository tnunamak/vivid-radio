// The rules that make After You a game of nerve.
import test from "node:test";
import assert from "node:assert/strict";
import after, { CARDS, GOALS, LAWS, goalOf } from "./games/after.mjs";
import { openSession } from "./kit/session.mjs";

// A quiet street with only the people named: [kind, x, d].
function scene(people, { street = 2, tricks = [], law = "" } = {}) {
  const q = openSession(after, { seed: 5 }), { s } = q; q.send("down", 200, 690); q.tick();
  Object.assign(s, { folk: [], street, law, tricks, goal: 1e6, next: 1e9, fooled: true, waves: 1, sent: { 1: { n: people.length, down: 0, struck: false } } });
  s.folk = people.map(([kind, x, d], id) => ({ id, kind, x, d, vx: 0, vd: 0, state: "walk", hop: 0, wave: 1, sp: 60, left: kind === "strong" ? 3 : 1, coat: 0, hair: 0, step: 0, counted: 0, ripe: false, passed: false, fall: 0, a: 0, bow: 0, glide: 0, hurt: -9, dove: false }));
  return q;
}
const twitch = (q, way) => { q.send("move", 200 + way * 60, 690); return q.pass(1.2); };
const wait = (q, d) => { while (q.s.folk[0].d > d) q.tick(); };

test("they dive away from your step, and a twin dives with it", () => {
  for (const way of [-1, 1]) {
    const q = scene([["walker", 200, 200], ["twin", 200, 330]]); wait(q, 120); const twin = q.s.folk[1]; twin.d = 150; q.tick(); q.tick(); twitch(q, way);
    assert.ok((q.s.folk[0].x - 200) * way < -40); assert.ok((twin.x - 200) * way > 40);
  }
});
test("the closer they come, the further they fly", () => {
  const far = [180, 120, 60].map(d => { const q = scene([["walker", 300, 240]]); wait(q, d); twitch(q, 1); return 300 - q.s.folk[0].x; }); assert.ok(far[0] < far[1] && far[1] < far[2], far.join());
});
test("a step taken too soon is only hopped aside from, and is not believed again", () => {
  const q = scene([["walker", 300, 270]]); q.pass(.05); twitch(q, 1); assert.equal(q.s.folk[0].state, "wise"); const x = q.s.folk[0].x; q.send("move", 200, 690); q.pass(.3); assert.equal(q.s.folk[0].x, x);
});
test("a slow lean fools nobody", () => {
  const q = scene([["walker", 330, 260]]); for (let n = 0; n < 60; n++) { q.send("move", 200 - n * .8, 690); q.tick(); } assert.equal(q.s.folk[0].state, "look"); assert.ok(q.s.x < 160);
});
test("letting go keeps the pot, and holding on until it burns out loses it", () => {
  const crowd = [["walker", 130, 200], ["phone", 200, 205], ["phone", 270, 210]], kept = scene(crowd); wait(kept, 100); twitch(kept, -1); const { pot } = kept.s; assert.ok(pot >= 40); kept.send("up"); kept.pass(.5); assert.equal(kept.s.got, pot); assert.equal(kept.s.pot, 0);
  const greedy = scene(crowd); wait(greedy, 100); twitch(greedy, -1); const heard = greedy.pass(4); assert.ok(heard.some(e => e.kind === "fizzle")); assert.equal(greedy.s.got, 0);
});
test("a finger the phone took away keeps nothing", () => {
  const q = scene([["walker", 130, 200], ["phone", 200, 205]]); wait(q, 100); twitch(q, -1); const { pot } = q.s; assert.ok(pot); q.send("cancel"); q.pass(.6); assert.equal(q.s.got, 0); assert.equal(q.s.pot, pot);
});
test("walking into someone costs a heart and the whole pot", () => {
  const q = scene([["phone", 200, 60]]); Object.assign(q.s, { base: 50, count: 5, pot: 250, fuse: 1 }); q.pass(.5); assert.equal(q.s.hearts, 2); assert.equal(q.s.pot, 0); assert.equal(q.s.got, 0);
});
test("each street asks more, and every law and card says itself in a breath", () => {
  for (let n = 1; n < GOALS.length; n++) assert.ok(goalOf(n + 1, "") > goalOf(n, "") * 1.4); for (const q of [...Object.values(CARDS), ...Object.values(LAWS)]) assert.ok(q.line.length < 52, q.line);
});
