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
test("no two rocks in a row come down where one still thumb could catch both", () => {
  for (let seed = 1; seed < 9; seed++) {
    const q = start(seed), lanes = [];
    for (let n = 0; n < 120 * 25 && !q.s.over; n++) { q.tick(); for (const r of q.s.rocks) if (!r.told) { r.told = true; lanes.push(r.lane); } }
    assert.ok(lanes.length > 20); const both = lanes.slice(1).filter((x, n) => Math.abs(x - lanes[n]) < CUP * 1.8).length; assert.ok(both <= lanes.length * .05, both + " of " + lanes.length);
  }
});
const runs = (hand, pick, seeds, skill) => Array.from({ length: seeds }, (_, n) => play(game, { seed: (n + 1) * 11, skill, hand: typeof hand === "function" ? hand : game.hand(hand), pick, seconds: 400 }).s), mean = (list, f) => list.reduce((a, s) => a + f(s), 0) / list.length;
const random = (s, ask, r) => r.int(ask.cards.length), best = game.players.planner.pick;
let thinker; const thinks = () => thinker ??= mean(runs(game.players.planner, best, 12, .7), s => s.score);
test("a thumb that never moves ends at the third giant or thereabouts", () => {
  for (const [name, hand] of Object.entries(game.tricks)) if (/still|pump/.test(name)) { const got = runs(hand, random, 5, 1); assert.ok(mean(got, s => s.stage) <= 4 && !got.some(s => s.won), name + ": giant " + mean(got, s => s.stage)); }
});
test("moving without reading the numbers earns less than half of what thinking does", () => {
  for (const [name, hand] of Object.entries(game.tricks)) if (/every rock|side to side/.test(name)) assert.ok(mean(runs(hand, best, 5, 1), s => s.score) < .5 * thinks(), name);
});
test("looking ahead beats every number a player could always throw at by a tenth or more", () => {
  for (const most of [15, 18, 21]) { const got = mean(runs({ most }, best, 12, 1), s => s.score); assert.ok(thinks() > 1.1 * got, "throw at " + most + ": " + Math.round(got) + " against " + Math.round(thinks())); }
});
