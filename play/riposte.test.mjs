// Riposte's own promises: what a parry pays, how far a cut goes, and that no blow is unfair.
import test from "node:test";
import assert from "node:assert/strict";
import game, { BASE, HEALTH, LINE, TRICKS, WAYS, pays, reach, through, whenAt } from "./games/riposte.mjs";
import { begin } from "./kit/run.mjs";
import { openSession } from "./kit/session.mjs";
import { mark } from "./kit/session.mjs";
import { play } from "./kit/mind.mjs";

const fresh = more => Object.assign(begin(game, 5), more);
const flick = (q, a, x = 200, y = 540) => { q.send("down", x, y); q.tick(); q.send("move", x + Math.cos(a) * 30, y + Math.sin(a) * 30); q.tick(); q.send("up"); q.tick(); };
const until = (q, test, most = 4000) => { while (!test(q.s) && most--) q.tick(); assert.ok(most > 0, "never came"); };

test("a later parry always pays more, and every trick has a blow it pays on", () => {
  for (const tricks of [[], ["wrist"], ["razor"], ["taunt", "unbroken"]]) { let last = 0; for (let u = .05; u <= 1; u += .05) { const { m } = pays(fresh({ tricks, chain: 4 }), u, 0); assert.ok(m >= last, tricks + " " + u); last = m; } }
  const plain = (more, u, way) => pays(fresh({ ...more, tricks: [] }), u, way).m, paying = { roof: [{}, .9, 2], door: [{ last: -1 }, .9, 0], swing: [{ last: 1 }, .9, 0], razor: [{}, .9, 0], wrist: [{}, .4, 0], taunt: [{}, .9, 0], unbroken: [{ chain: 5 }, .9, 0], bell: [{ chain: 2 }, .9, 0], last: [{ hearts: 1 }, .9, 0] };
  for (const [id, [more, u, way]] of Object.entries(paying)) { const q = pays(fresh({ ...more, tricks: [id] }), u, way); assert.ok(q.m > plain(more, u, way) && q.fired.includes(id), id); }
  assert.equal(pays(fresh({ tricks: ["razor"] }), .7, 0).m, 1); assert.equal(pays(fresh({ tricks: ["roof"] }), .9, 0).fired.length, 0);
});
test("a cut goes on through the line, and stops at a man who cannot be passed", () => {
  const s = fresh(); assert.deepEqual(through(s, 50), { n: 0, at: 0, hp: 10 }); assert.deepEqual(through(s, 60), { n: 1, at: 1, hp: HEALTH[1] });
  assert.equal(through(s, HEALTH[0] + HEALTH[1] + 7).hp, HEALTH[2] - 7); assert.equal(through(s, 1e12).at, 3); assert.equal(through(fresh({ at: 9, hp: HEALTH[9] }), 1e12).at, LINE);
});
test("the first two blows wait for the finger, and the first man waits to be cut", () => {
  const q = openSession(game, { seed: 2 }); q.send("wake"); q.pass(20); assert.equal(q.s.hearts, 3); assert.equal(q.s.held, true);
  flick(q, WAYS[q.s.blow.way]); assert.ok(q.s.force > BASE * 2); until(q, s => s.held); flick(q, WAYS[q.s.blow.way]); assert.ok(q.s.gold); q.pass(20); assert.equal(q.s.held, true);
  flick(q, Math.PI / 2); assert.equal(q.s.at, 1); assert.ok(q.s.score >= 60); until(q, s => s.ask);
});
test("every blow shows its side for half a second before it lands, however angry he is", () => {
  let least = 9; for (const at of [1, 3, 6, 9]) for (const level of [0, 6]) for (let seed = 1; seed < 12; seed++) {
    const q = openSession(game, { seed, level }), { s } = q; q.send("wake"); s.lesson = 9; s.at = at; s.hp = 1e15; s.tricks = ["taunt"]; let seen = 0, id = 0;
    for (let n = 0; n < 6000 && !s.over; n++) { q.tick(); s.hearts = 3; s.fury = Math.min(s.fury, 14); const b = s.blow; if (b && b.id !== id && s.phase === "wind") { id = b.id; const shows = b.lies ? whenAt(b, 1) - whenAt(b, .3) : b.ready + whenAt(b, 1); least = Math.min(least, shows); seen++; } if (s.phase === "strike" && s.pt > .1 && n % 3 === 0) { s.phase = "reel"; s.pt = 0; s.fury++; s.quick = n % 2 > 0; } }
    assert.ok(seen > 10);
  }
  assert.ok(least >= .5, "only " + least);
});
test("a blow never goes backwards, and the time to any point is where it is", () => { for (const b of [{ long: .7, stall: 0 }, { long: .8, stall: .6 }]) for (const u of [.1, .39, .5, .8, 1]) assert.ok(Math.abs(reach(b, whenAt(b, u)) - u) < 1e-9); });
test("a wrong flick costs half, a miss costs a heart and the force, and the end says how close it was", () => {
  const q = openSession(game, { seed: 4 }), { s } = q; q.send("wake"); s.lesson = 9; until(q, () => s.phase === "strike"); s.force = 1000; s.blow.way = 0; s.blow.lies = false; flick(q, 0); assert.equal(s.force, 500); assert.equal(s.hearts, 3);
  until(q, () => s.phase === "hurt"); assert.equal(s.hearts, 2); assert.equal(s.force, BASE); until(q, () => s.over); assert.match(s.why, /got you\. You were 50 short/);
});
test("the picture never changes the match, and draws every moment of a run", () => {
  const none = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 1 : none, set: () => true, apply: () => none }); globalThis.document = { createElement: () => ({ getContext: () => none }) };
  const said = []; const g = new Proxy({}, { get: (_, k) => k === "fillText" ? (t, x, y) => said.push([t, x, y]) : k === "globalAlpha" ? 1 : none, set: () => true }); let n = 0;
  play(game, { seed: 5, skill: .7, hand: game.hand(game.players.planner), pick: game.pick, seconds: 60, each: q => { if (n++ % 9 || q.s.ask) return; const was = mark(q.s); game.draw(g, q.s, q.input); assert.equal(mark(q.s), was); } });
  delete globalThis.document; assert.ok(said.length > 100); for (const [t] of said) assert.doesNotMatch(String(t), /NaN|undefined|Infinity/); assert.equal(Object.keys(TRICKS).length, 14);
});
