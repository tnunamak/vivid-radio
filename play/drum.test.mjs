// What must stay true of the skin, what it holds and the thing above it.
import test from "node:test";
import assert from "node:assert/strict";
import game, { CUP, HOLDS, LAWS, PIECES, STAGES, eyesOf, goes, limit, power, weigh } from "./games/drum.mjs";
import { play } from "./kit/mind.mjs";
import { mark, openSession } from "./kit/session.mjs";

const start = seed => { const q = openSession(game, { seed }); q.send("wake"); q.tick(); return q; };
const kinds = heard => heard.map(e => e.kind), stones = q => q.s.g.stones.filter(Boolean), of = (...ws) => ws.map(w => ({ w, kind: "stone" }));
// Goes under each rock as it comes, until so many are held.
function follow(q, n) { const heard = []; q.send("down", 200, 700); for (let k = 0; k < 1800 && q.s.held.length < n && q.s.tears === 0; k++) { const l = q.s.rocks.find(r => r.st !== "off"); if (l) q.send("move", l.lane, 700); heard.push(...q.tick()); } return heard; }

test("whoever follows the first four rocks holds a perfect load within five seconds", () => {
  for (const seed of [1, 2, 3]) { const q = start(seed), heard = follow(q, 4); assert.equal(weigh(q.s, q.s.held), HOLDS); assert.ok(kinds(heard).includes("perfect")); assert.ok(q.s.t < 5, q.s.t + " s"); q.send("up"); assert.equal(q.pass(1).find(e => e.kind === "blow").p, 21 * 21 * 3); }
});
test("one rock too many tears the skin and the load is gone", () => {
  const q = start(1), heard = follow(q, 5); assert.ok(kinds(heard).includes("tear")); assert.equal(q.s.held.length, 0); assert.equal(heard.find(e => e.kind === "tear").over, 9); q.send("up"); assert.ok(!kinds(q.pass(.5)).includes("throw"));
});
test("a rock is caught only by a hollow that is under it", () => {
  for (const [off, kept] of [[0, 1], [CUP - 6, 1], [CUP + 6, 0]]) { const q = start(1), l = q.s.rocks[0]; q.send("down", l.lane + off, 700); q.pass(l.off - q.s.t + 2); assert.equal(q.s.held.length + 0 >= 1 ? 1 : 0, kept, "off by " + off); }
});
test("waiting never tears a skin that nothing falls on", () => { const q = start(1); follow(q, 4); q.s.rocks = []; const l = q.s.held.length; for (let n = 0; n < 1200; n++) { q.s.rocks = []; q.tick(); } assert.equal(q.s.held.length, l); });
test("a finger the phone took away throws nothing and drops nothing", () => { const q = start(1); follow(q, 2); q.send("cancel"); assert.ok(!kinds(q.pass(.1)).includes("throw")); assert.equal(q.s.held.length, 2); });
test("a load hits as hard as its weight times itself, and a perfect one three times that", () => {
  const { s } = start(1); assert.equal(power(s, of(9, 9, 2)), 400); assert.equal(power(s, of(9, 5, 5, 2)), 1323); assert.equal(power(s, [...of(9), { w: 5, kind: "gold" }]), 1323);
});
test("each charm does what its card says", () => {
  const { s } = start(1), hit = (id, held, more) => { Object.assign(s, { hand: [id], throws: 0, streak: 0 }, more); return power(s, held); };
  s.hand = ["strong"]; assert.equal(limit(s), 25);
  assert.equal(hit("pebble", of(2, 2)), 16 + 300); assert.equal(hit("twins", of(5, 5)), 200); assert.equal(hit("twins", of(5, 2, 5)), 144); assert.equal(hit("first", of(9, 9, 5, 5, 2)), 900 * 3);
  assert.equal(hit("nine", of(9, 9, 5)), 29 * 29 * 3); assert.equal(hit("echo", of(5), { throws: 2 }), 75); assert.equal(hit("echo", of(5), { throws: 3 }), 25); assert.equal(hit("streak", of(9, 5, 5, 2), { streak: 1 }), 441 * 5);
  assert.ok(Object.values(PIECES).every(q => q.line.length < 64) && Object.values(LAWS).every(q => q.length < 60));
});
test("every giant hangs together when it arrives, and all of it falls when its last eye goes", () => {
  for (let seed = 1; seed < 8; seed++) for (let stage = 1; stage < STAGES; stage++) {
    const q = start(seed); q.s.stage = stage; game.chosen(q.s, "skip"); q.s.g.y = q.s.g.home; q.s.g.here = true;
    const all = stones(q).length; assert.ok(eyesOf(q.s.g).length); q.s.cut = true; q.tick(); assert.equal(stones(q).length, all, "giant " + (stage + 1));
    for (const e of eyesOf(q.s.g)) e.hp = 0; const heard = q.pass(.1); assert.equal(stones(q).length, 0); assert.ok(kinds(heard).includes("fall"));
  }
});
test("full slots give up the charm held longest, and only if a new one is taken", () => {
  const { s } = start(3); for (const id of ["strong", "pebble", "twins", "echo"]) { assert.equal(goes(s), ""); game.chosen(s, id); } assert.equal(goes(s), "strong"); game.chosen(s, "skip"); assert.equal(s.hand.length, 4); game.chosen(s, "nine"); assert.deepEqual(s.hand, ["pebble", "twins", "echo", "nine"]);
});
test("a loss says how close it was", () => { const q = start(4); q.send("down", 60, 700); q.send("up"); q.pass(200); assert.ok(q.s.over); assert.match(q.s.why, /^Giant 1 came through\. .*It had \d+% left\.$/); });
// The first rebuild of this game was won by a thumb that never moved. These keep that shut.
test("a thumb that never moves does not get past the fourth giant", () => {
  for (const [name, hand] of Object.entries(game.tricks)) { let sum = 0; for (let seed = 1; seed < 6; seed++) sum += play(game, { seed: seed * 7, skill: 1, hand, pick: (s, ask, r) => r.int(ask.cards.length), seconds: 300 }).s.stage; assert.ok(sum / 5 <= 4, name + ": giant " + sum / 5); }
});
test("looking ahead beats taking whatever comes", () => {
  const mean = name => { const who = game.players[name]; let sum = 0; for (let seed = 1; seed < 13; seed++) sum += play(game, { seed: seed * 11, skill: .7, hand: game.hand(who), pick: who.pick, seconds: 500 }).s.score; return sum / 12; };
  assert.ok(mean("planner") > 1.3 * mean("throw at 17"));
});
