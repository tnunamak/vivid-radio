// What must stay true of the skin, what it holds and the thing above it.
import test from "node:test";
import assert from "node:assert/strict";
import game, { CUP, HOLDS, LAWS, PIECES, STAGES, WEIGHTS, eyesOf, goes, learning, lesson, limit, power, spare, targetAt, weigh } from "./games/drum.mjs";
import { play } from "./kit/mind.mjs";
import { mark, openSession } from "./kit/session.mjs";

const start = seed => { const q = openSession(game, { seed }); q.send("wake"); q.tick(); return q; };
const kinds = heard => heard.map(e => e.kind), stones = q => q.s.g.stones.filter(Boolean), of = (...ws) => ws.map(w => ({ w, kind: "stone" }));
// Goes under each rock as it comes, until so many are held.
function follow(q, n) { const heard = []; q.send("down", 200, 700); for (let k = 0; k < 1800 && q.s.held.length < n && q.s.tears === 0; k++) { const l = q.s.rocks.find(r => r.st !== "off"); if (l) q.send("move", l.lane, 700); heard.push(...q.tick()); } return heard; }

test("whoever follows the first four rocks holds a perfect load within five seconds", () => {
  for (const seed of [1, 2, 3]) { const q = start(seed), heard = follow(q, 4); assert.equal(weigh(q.s, q.s.held), HOLDS[0]); assert.ok(kinds(heard).includes("perfect")); assert.ok(q.s.t < 5, q.s.t + " s"); q.send("up"); const after = q.pass(1); assert.equal(after.find(e => e.kind === "blow").p, 21 * 21 * 3); assert.ok(kinds(after).includes("stone")); }
});
test("the finger in the lesson lets go at a perfect load and not a rock before", () => {
  const q = start(1); for (const n of [1, 2, 3]) { follow(q, n); assert.notEqual(lesson(q.s)?.id, "go", "holding " + weigh(q.s, q.s.held)); } follow(q, 4); assert.equal(lesson(q.s).id, "go");
});
test("a stranger is told to hold, what to slide under, when to let go, and then what loses", () => {
  const q = start(1), said = () => lesson(q.s)?.say.join(" "); assert.equal(said(), "Hold and slide under the 5");
  q.send("down", 200, 700); q.tick(); assert.equal(said(), "Slide under the 5"); follow(q, 3); assert.equal(said(), "The 5 makes 21"); follow(q, 4); assert.equal(said(), "Let go!");
  q.send("up"); q.pass(.1); assert.equal(learning(q.s), false); assert.equal(lesson(q.s), null, "gone once it is done");
  const p = start(1); follow(p, 1); p.send("up"); p.pass(2.2); assert.equal(lesson(p.s).id, "lose"); p.pass(3); assert.equal(lesson(p.s).id, "hold", "said once, then back to what the finger does");
});
test("the lesson comes back after three throws or tears without the number, and never for long", () => {
  const { s } = start(1); s.perfects = 1; for (const [poor, told] of [[0, false], [2, false], [3, true]]) { s.poor = poor; assert.equal(learning(s), told); } s.perfects = 3; assert.equal(learning(s), false);
  const q = start(2); q.s.perfects = 1; for (let n = 1; n < 4; n++) { follow(q, 1); q.send("up"); q.pass(.2); assert.equal(q.s.poor, n); } assert.ok(learning(q.s));
});
test("somebody who never touches the drum is told what loses before it does", () => {
  const q = start(3); let told = 0; for (let n = 0; n < 24000 && !q.s.over; n++) { q.tick(); if (lesson(q.s)?.id === "lose") told ||= q.s.t; } assert.ok(q.s.over && told && q.s.t - told > 10, told + " of " + q.s.t);
});
test("a full skin is told to let go, and too heavy a rock is told to be left", () => {
  const q = start(1); q.send("down", 200, 700); q.tick(); const rock = w => ({ st: "fall", kind: "stone", w, lane: 200, x: 200, y: 300, hy: 0, free: true, off: 0, vx: 0, vy: 0, v: 0 });
  q.s.held = of(2, 2, 2, 2); q.s.rocks = [rock(5)]; assert.equal(lesson(q.s).say.join(" "), "Skin is full. Let go!"); q.s.held = of(9, 5); q.s.rocks = [rock(9)]; assert.equal(lesson(q.s).say.join(" "), "Let go, or dodge the 9");
});
// Every way to make a number out of 2, 5 and 9, the fewest rocks first.
const mixes = sum => { const out = []; for (let c = 0; c * 9 <= sum; c++) for (let b = 0; c * 9 + b * 5 <= sum; b++) { const rest = sum - c * 9 - b * 5; if (rest % 2 === 0) out.push([rest / 2, b, c]); } return out.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); };
test("each giant has its own number, and the quickest way to make it is one no other giant has", () => {
  assert.equal(HOLDS.length, STAGES); assert.equal(HOLDS[0], 21); assert.equal(new Set(HOLDS).size, STAGES); assert.deepEqual(WEIGHTS, [2, 5, 9]);
  assert.equal(new Set(HOLDS.map(n => mixes(n)[0].join())).size, STAGES); for (const n of HOLDS) { assert.ok(mixes(n).length >= 3); assert.ok(mixes(n)[0].reduce((a, b) => a + b) <= 4, n + " needs more rocks than the skin holds"); }
});
test("a fifth rock tears the skin however little it weighs, so a light rock costs a place", () => {
  for (const [held, tears] of [[of(2, 2, 2), false], [of(2, 2, 2, 2), true]]) { const q = start(1); q.s.stage = 8; q.send("down", 200, 700); q.tick(); q.s.held = held; q.s.rocks = [{ st: "fall", kind: "stone", w: 2, lane: 200, x: 200, y: 500, hy: 0, free: true, off: 0, vx: 0, vy: 0, v: 0 }]; assert.equal(kinds(q.pass(.4)).includes("tear"), tears); }
});
test("the choice between giants names the next number, and what is too much for it rolls off", () => {
  for (let stage = 1; stage < STAGES; stage++) {
    const q = start(stage), { s } = q; s.stage = stage; s.held = of(5, 9, 5); for (const e of eyesOf(s.g)) e.hp = 0; q.pass(1);
    assert.match(s.ask.title, new RegExp(" wants " + HOLDS[stage] + "$")); game.chosen(s, "skip"); assert.equal(limit(s), HOLDS[stage]); assert.ok(weigh(s, s.held) <= limit(s)); assert.ok(s.held.length >= 2);
  }
});
test("one rock too many tears the skin and the load is gone", () => {
  const q = start(1), heard = follow(q, 5); assert.ok(kinds(heard).includes("tear")); assert.equal(q.s.held.length, 0); assert.equal(heard.find(e => e.kind === "tear").over, 9); q.send("up"); assert.ok(!kinds(q.pass(.5)).includes("throw"));
});
test("a rock is caught only by a hollow that is under it", () => {
  for (const [off, kept] of [[0, 1], [CUP - 6, 1], [CUP + 6, 0]]) { const q = start(1), l = q.s.rocks[0]; q.send("down", l.lane + off, 700); q.pass(l.off - q.s.t + 2); assert.equal(q.s.held.length + 0 >= 1 ? 1 : 0, kept, "off by " + off); }
});
test("waiting never tears a skin that nothing falls on", () => { const q = start(1); follow(q, 4); q.s.rocks = []; const l = q.s.held.length; for (let n = 0; n < 1200; n++) { q.s.rocks = []; q.tick(); } assert.equal(q.s.held.length, l); });
test("a second throw that lands as the last eye goes does no harm", () => {
  const q = start(1); q.pass(2); const { s } = q, { g } = s; s.rocks = []; g.stones = g.stones.map(o => o?.kind === "eye" ? { ...o, hp: 0, at: s.t } : null); g.at = g.at.map(n => g.stones[n] ? n : -1);
  s.balls = [1, 2].map(() => ({ x: 200, y: g.y - 40, at: -1, p: 25, load: 5, k: 1, perfect: false, streak: 0, r: 15 }));
  g.stones.push({ x: 200, y: 0, w: 5, hp: 1e6, max: 1e6, kind: "stone", v: 0, i: 0, hit: -9 }); q.pass(1); assert.ok(s.done || s.ask); assert.ok(!s.over);
});
test("a load left without a finger is never told to take a rock that tears the skin", () => {
  const q = start(1); follow(q, 1); q.send("cancel"); q.tick(); const { s } = q, next = w => { s.rocks = [{ st: "fall", x: 200, lane: 200, y: 300, w, kind: "stone" }]; }; s.said = 0; s.gap = 1;
  const told = (held, w) => { s.held = of(...held); next(w); return lesson(s).id; };
  assert.deepEqual([told([9, 5, 5, 2], 9), told([2, 2, 2, 2], 9), told([9, 5], 9), told([9], 5)], ["tap", "tap", "wait", "hold"]);
});
test("a finger the phone took away throws nothing and drops nothing", () => { const q = start(1); follow(q, 2); q.send("cancel"); assert.ok(!kinds(q.pass(.1)).includes("throw")); assert.equal(q.s.held.length, 2); });
test("a load hits as hard as its weight times itself, and a perfect one three times that", () => {
  const { s } = start(1); assert.equal(power(s, of(9, 9, 2)), 400); assert.equal(power(s, of(9, 5, 5, 2)), 1323); assert.equal(power(s, [...of(9), { w: 5, kind: "gold" }]), 1323);
});
test("each charm does what its card says", () => {
  const { s } = start(1), hit = (id, held, more) => { Object.assign(s, { hand: [id], throws: 0, streak: 0 }, more); return power(s, held); };
  s.hand = ["strong"]; assert.equal(limit(s), HOLDS[0]); assert.equal(spare(s, of(5, 2)), 3); s.hand = ["first"]; assert.equal(spare(s, []), 4); assert.equal(spare(s, of(5, 2)), 3); s.hand = []; assert.equal(spare(s, of(5, 2)), 2);
  assert.equal(hit("pebble", of(2, 2)), 16 + 300); assert.equal(hit("twins", of(5, 5)), 200); assert.equal(hit("twins", of(5, 2, 5)), 144); assert.equal(hit("first", of(9, 9, 5, 5, 2)), 900 * 3);
  assert.equal(hit("nine", of(9, 5, 5, 2)), 24 * 24 * 3); assert.equal(hit("echo", of(5), { throws: 2 }), 75); assert.equal(hit("echo", of(5), { throws: 3 }), 25); assert.equal(hit("streak", of(9, 5, 5, 2), { streak: 1 }), 441 * 5);
  assert.ok(Object.values(PIECES).every(q => q.line.length < 64) && Object.values(LAWS).every(q => q.length < 60));
});
test("every giant hangs together when it arrives, and all of it falls when its last eye goes", () => {
  for (let seed = 1; seed < 12; seed++) for (let stage = 1; stage < STAGES; stage++) {
    const q = start(seed); q.s.stage = stage; game.chosen(q.s, "skip"); q.s.g.y = q.s.g.home; q.s.g.here = true;
    const all = stones(q).length; assert.ok(eyesOf(q.s.g).length); q.s.cut = true; q.tick(); assert.equal(stones(q).length, all, "giant " + (stage + 1));
    for (const e of eyesOf(q.s.g)) e.hp = 0; const heard = q.pass(.1); assert.equal(stones(q).length, 0); assert.ok(kinds(heard).includes("fall"));
  }
});
test("full slots give up the charm held longest, and only if a new one is taken", () => {
  const { s } = start(3); for (const id of ["strong", "pebble", "twins", "echo"]) { assert.equal(goes(s), ""); game.chosen(s, id); } assert.equal(goes(s), "strong"); game.chosen(s, "skip"); assert.equal(s.hand.length, 4); game.chosen(s, "nine"); assert.deepEqual(s.hand, ["pebble", "twins", "echo", "nine"]);
});
test("a loss says how close it was", () => { const q = start(4); q.send("down", 60, 700); q.send("up"); q.pass(200); assert.ok(q.s.over); assert.match(q.s.why, /^Giant 1 came through\. .*It had \d+% left\.$/); });
test("a throw strikes the stone that was ringed", () => {
  for (const x of [80, 140, 200, 250, 320]) { const q = start(7); follow(q, 2); q.s.press.x = x; const at = targetAt(q.s, x); q.send("move", x, 700); q.send("up"); const hit = q.pass(1).find(e => e.kind === "blow"); assert.ok(at && hit); assert.ok(Math.abs(at.x - hit.x) < 1, x + ": " + at.x + " and " + hit.x); }
});
test("a thorn tears the skin that catches it and falls past a skin that is slack", () => {
  for (const down of [true, false]) { const q = start(4); if (down) q.send("down", 200, 700); q.tick(); q.s.rocks = [{ st: "fall", kind: "thorn", w: 99, lane: 200, x: 200, y: 500, hy: 0, free: true, off: 0, vx: 0, vy: 0, v: 0 }]; const heard = kinds(q.pass(.4)); assert.equal(heard.includes("tear"), down); assert.equal(heard.includes("smack"), !down); }
});
test("a run is plain data", () => { const q = start(9); follow(q, 3); q.send("up"); q.pass(2); const kept = q.save(); q.pass(1); const a = mark(q.s); q.load(kept); q.pass(1); assert.equal(mark(q.s), a); });
// The first rebuild of this game was won by a thumb that never moved. These keep that shut.
test("no two rocks in a row come down where one still thumb could catch both", () => {
  for (let seed = 1; seed < 9; seed++) {
    const q = start(seed), lanes = [];
    for (let n = 0; n < 120 * 25 && !q.s.over; n++) { q.tick(); for (const r of q.s.rocks) if (!r.told) { r.told = true; lanes.push(r.lane); } }
    assert.ok(lanes.length > 20); const both = lanes.slice(1).filter((x, n) => Math.abs(x - lanes[n]) < CUP * 1.8).length; assert.ok(both <= lanes.length * .05, both + " of " + lanes.length);
  }
});
const runs = (hand, pick, seeds, skill, by = 11) => Array.from({ length: seeds }, (_, n) => play(game, { seed: (n + 1) * by, skill, hand: typeof hand === "function" ? hand : game.hand(hand), pick, seconds: 500 }).s), mean = (list, f) => list.reduce((a, s) => a + f(s), 0) / list.length;
test("throwing every rock alone does not hold the third giant up", () => {
  const got = runs((s, m) => game.tricks["under every rock, throw one"](s, m), () => 9, 4, 1); assert.ok(got.every(s => !s.won && s.stage <= 4), got.map(s => s.stage).join());
});
const random = (s, ask, r) => r.int(ask.cards.length), best = game.players.planner.pick;
let careful; const thinks = () => mean(careful ??= runs(game.players.planner, best, 12, .7), s => s.score);
test("no way of playing without reading the numbers gets past the fourth giant", () => {
  for (const [name, hand] of Object.entries(game.tricks)) { const got = runs(hand, random, 5, 1, 7); assert.ok(mean(got, s => s.stage) <= 4 && !got.some(s => s.won), name + ": giant " + mean(got, s => s.stage)); }
});
test("moving without reading the numbers earns less than half of what thinking does", () => {
  for (const [name, hand] of Object.entries(game.tricks)) if (/every rock|side to side/.test(name)) assert.ok(mean(runs(hand, best, 5, 1), s => s.score) < .5 * thinks(), name);
});
test("looking ahead beats taking whatever comes", () => { const got = mean(runs(game.players["throw at 17"], best, 12, .7), s => s.score); assert.ok(thinks() > 1.3 * got, Math.round(got) + " against " + Math.round(thinks())); });
test("looking ahead beats every number a perfect thumb could always throw at by as much", () => {
  for (const most of [15, 18, 21]) { const got = mean(runs({ most }, best, 12, 1), s => s.score); assert.ok(thinks() > 1.3 * got, "throw at " + most + ": " + Math.round(got) + " against " + Math.round(thinks())); }
});
test("taking all that fits and throwing at the top two numbers earns seven tenths of thinking or less", t => {
  thinks(); t.diagnostic("thinking: giants " + careful.map(s => (s.won ? "won" : s.stage) + " in " + Math.round(s.t) + "s").join(", "));
  const share = ["takes all that fits, throws at the top two", "takes all that fits, throws from four under"].map(name => { const all = runs(game.players[name], best, 12, 1), got = mean(all, s => s.score); t.diagnostic(name + ": " + Math.round(got / thinks() * 100) + "%, giants " + all.map(s => s.won ? "won" : s.stage).join(" ")); return got / thinks(); });
  assert.ok(share.every(q => q <= .7), share.map(q => q.toFixed(2)).join());
});
