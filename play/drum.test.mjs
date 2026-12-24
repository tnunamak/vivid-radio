// What must stay true of the drum, the load on it and the thing above it.
import test from "node:test";
import assert from "node:assert/strict";
import game, { BITE, HOT, PAYS, STAGES, eyesOf, foresee, goes } from "./games/drum.mjs";
import { openSession } from "./kit/session.mjs";
import { mark } from "./kit/session.mjs";

const start = seed => { const q = openSession(game, { seed }); q.send("wake"); q.tick(); return q; };
const pull = (q, x, seconds, y = 700) => { q.send("down", x, y); return q.pass(seconds); };
const kinds = heard => heard.map(e => e.kind);
const stones = q => q.s.g.stones.filter(Boolean);
// Holds until the load that fell is ready, and says what was heard.
const ready = q => { const heard = []; for (let n = 0; n < 900 && q.s.strain < HOT + .03 && !q.s.ask; n++) heard.push(...q.tick()); return heard; };

test("the first pull is safe however long it lasts, and the first throw breaks something", () => {
  const q = start(5); assert.ok(!kinds(pull(q, 200, 6)).includes("tear"));
  const before = stones(q).length; q.send("up"); const heard = q.pass(1);
  assert.ok(kinds(heard).includes("stone")); assert.ok(stones(q).length < before);
});
test("what falls into a held skin is thrown again, hotter if let go late", () => {
  const q = start(5); pull(q, 200, .3); q.send("up"); q.pass(.3); pull(q, 200, .1); ready(q);
  const held = q.s.bodies.filter(b => b.st === "on").length; assert.ok(held > 3, "more came down than went up: " + held);
  q.send("up"); const thrown = q.tick().concat(q.tick()).find(e => e.kind === "throw");
  assert.equal(thrown.n, held); assert.ok(thrown.hot); assert.equal(q.s.hot, 1); assert.ok(q.s.bodies.every(b => b.st !== "up" || b.bite >= BITE[1] || b.hits));
});
test("held a moment too long the skin tears: the stones and the heat are gone, the marbles come back", () => {
  const q = start(5); pull(q, 200, .3); q.send("up"); q.pass(.3); pull(q, 200, .1); ready(q); q.send("up"); q.pass(.3); assert.equal(q.s.hot, 1);
  const heard = kinds(pull(q, 200, 4)); if (q.s.ask) return assert.fail("the first giant fell to two throws");
  assert.ok(heard.includes("tear")); assert.equal(q.s.hot, 0); q.send("up"); q.pass(3); assert.equal(q.s.bodies.filter(b => b.k === "glass").length, 3);
});
test("a finger the phone took away throws nothing", () => {
  const q = start(5); pull(q, 200, .3); q.send("cancel"); assert.ok(!kinds(q.pass(.3)).includes("throw")); assert.equal(q.s.press, null);
});
test("the dots show where the handful will strike", () => {
  for (const x of [80, 140, 200, 250, 320]) { const q = start(7); q.s.bodies = q.s.bodies.slice(1, 2); pull(q, x, .8); const f = foresee(q.s, q.s.press.x, q.s.press.d), at = q.s.g.stones[f.hit]; q.send("up"); const hit = q.pass(1).find(e => e.kind === "stone" || e.kind === "ouch"); assert.ok(at && hit); assert.ok(Math.hypot(at.x + q.s.g.x - hit.x, 0) < 40, x + ": " + Math.round(at.x + q.s.g.x) + " and " + Math.round(hit.x)); }
});
test("every giant hangs together when it arrives, and all of it falls when its last eye goes", () => {
  for (let seed = 1; seed < 12; seed++) for (let stage = 1; stage < STAGES; stage++) {
    const q = start(seed); q.s.stage = stage; game.chosen(q.s, "skip"); q.s.g.y = q.s.g.home; q.s.g.here = true;
    assert.ok(eyesOf(q.s.g).length, "eyes on " + (stage + 1)); const all = stones(q).length; q.s.cut = true; q.tick(); assert.equal(stones(q).length, all, "giant " + (stage + 1));
    for (const e of eyesOf(q.s.g)) q.s.g.stones[q.s.g.stones.indexOf(e)] = null; q.s.cut = true; const heard = q.tick(); assert.equal(stones(q).length, 0); assert.ok(kinds(heard).includes("fall"));
  }
});
test("a new marble takes the place of a glass one once the hand is full", () => {
  const q = start(3); assert.equal(goes(q.s), ""); for (const id of ["ember", "drill"]) game.chosen(q.s, id); assert.equal(goes(q.s), "glass"); for (const id of ["ram", "moon", "kiln"]) game.chosen(q.s, id);
  assert.deepEqual(q.s.hand, ["ember", "drill", "ram", "moon", "kiln"]); assert.equal(goes(q.s), "ember"); assert.equal(q.s.bodies.filter(b => q.s.hand.includes(b.k)).length, 5);
});
test("a thorn tears a held skin and glances off a slack one", () => {
  for (const down of [true, false]) { const q = start(4); if (down) pull(q, 200, .4); q.s.thorn = { x: 200, y: 500, vx: 0 }; const heard = kinds(q.pass(1)); assert.equal(heard.includes("tear"), down); assert.equal(heard.includes("tink"), !down); }
});
test("a giant left alone comes through, and the loss says how close it was", () => {
  const q = start(4); pull(q, 200, .2); q.send("up"); q.pass(170); assert.ok(q.s.over); assert.match(q.s.why, /Giant 1 came through\. .*left/); assert.ok(PAYS.length === BITE.length);
});
test("a run is plain data", () => { const q = start(9); pull(q, 150, .4); q.send("up"); q.pass(2); const kept = q.save(), a = q.pass(1) && mark(q.s); q.load(kept); q.pass(1); assert.equal(mark(q.s), a); });
