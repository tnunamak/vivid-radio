// Moonstring's own rules: a thumb catches what comes home, and when it sends the wave back
// decides where the two will crash.
import test from "node:test";
import assert from "node:assert/strict";
import { openSession } from "./kit/session.mjs";
import { play } from "./kit/mind.mjs";
import moon, { BEADS, GOALS, NEAR, SPOTS, spark } from "./games/moon.mjs";

const open = (seed = 3) => { const q = openSession(moon, { seed }); q.send("down", 200, 690); q.pass(.1); q.way = 1; return q; };
const flick = q => { for (let n = 1; n < 6; n++) { q.send("move", q.input.x + 14 * q.way, 690); q.tick(); } q.way *= -1; };
const until = (q, when) => { const heard = []; for (let n = 0; n < 1200 && !when(q.s); n++) heard.push(...q.tick()); return heard; };
const down = (q, h) => until(q, s => spark(s) != null && spark(s) <= h + .015);
const lift = q => { q.send("up", q.input.x, 690); q.tick(); }, touchMoon = q => { q.send("down", 200, 158); q.tick(); };

test("where the spark is when you flick is where the waves crash, and the next spark starts as far from the top", () => {
  for (const h of [.8, .5, .35, .2]) {
    const q = open(); flick(q); down(q, h); flick(q); const at = q.s.crash.h; assert.ok(Math.abs(at - h) < .03, h + " became " + at);
    until(q, s => s.flares.length); assert.ok(Math.abs(q.s.flares[0].h - at) < .01); until(q, s => s.hold); assert.ok(Math.abs(spark(q.s) - (1 - at)) < .02);
  }
});
test("a crash on the lit bead makes both waves grow and moves the light, any other bead only pays, and bare string does nothing", () => {
  const crash = h => { const q = open(); flick(q); q.s.lights = [2, 0]; down(q, h); flick(q); until(q, s => s.flares.length); return q.s; };
  const lit = crash(.5), other = crash(.8), bare = crash(.65); assert.deepEqual([lit.pot, lit.size, lit.lights], [30, 2, [4, 0]]); assert.deepEqual([other.pot, other.size, other.lights], [50, 1, [2, 0]]); assert.deepEqual([bare.pot, bare.size], [0, 1]);
});
test("a bead that has just rung pays nothing until another one rings", () => {
  const q = open(); flick(q); const pots = []; for (const h of [.5, .5, .2, .5]) { q.s.lights = [4, -1]; down(q, h); flick(q); until(q, s => s.crash?.done); pots.push(q.s.pot); until(q, s => s.hold); } assert.deepEqual(pots, [30, 30, 40, 70]);
});
test("the green light makes waves grow, the gold one pays three times and does not", () => {
  const ring = lights => { const q = open(); flick(q); q.s.lights = lights; down(q, .5); flick(q); until(q, s => s.flares.length); return [q.s.pot, q.s.size, q.s.lights]; };
  assert.deepEqual(ring([2, 0]), [30, 2, [4, 0]]); assert.deepEqual(ring([0, 2]), [90, 1, [0, 4]]);
});
test("in the dark one bead is lit, and it changes colour every time it is rung", () => {
  const q = open(); q.s.law = "dark"; q.s.lights = [0, -1]; flick(q);
  for (let n = 0; n < 6; n++) { const green = q.s.lights[0] >= 0, i = n % 2 ? 0 : 2, size = q.s.size; q.s.lights = green ? [i, -1] : [-1, i]; down(q, SPOTS[i]); flick(q); until(q, s => s.crash?.done);
    assert.equal(q.s.size, size + (green ? 1 : 0)); assert.equal(q.s.lights[green ? 0 : 1], -1); assert.ok(q.s.lights[green ? 1 : 0] >= 0); until(q, s => s.hold); }
});
test("a wave twice as big pays four times", () => { const q = open(); q.s.size = 6; q.s.lights = [4, -1]; flick(q); down(q, .5); flick(q); until(q, s => s.flares.length); assert.equal(q.s.pot, 1080); });
test("hold on too long and the string snaps with everything in it", () => {
  const q = open(); q.s.free = 0; flick(q); q.s.pot = 90; const heard = until(q, s => s.snapped); assert.equal(heard.find(e => e.kind === "snap").lost, 90); assert.deepEqual([q.s.pot, q.s.hearts, q.s.hold], [0, 2, 2]);
});
test("a flick just before the catch is kept for it", () => {
  const q = open(); flick(q); down(q, .5); flick(q); until(q, s => s.waves[0].u > 1.93); flick(q); const n = q.s.sends; until(q, s => s.sends > n || s.hold); assert.equal(q.s.sends, n + 1); assert.ok(Math.abs(q.s.crash.h - .5) < .03);
});
test("lifting never does anything, at any moment, on any night", () => {
  for (const night of [1, 2, 5]) for (const after of [.04, .2, .4, .7]) { const q = open(); q.s.night = night; flick(q); q.s.pot = 70; q.pass(after); const hearts = q.s.hearts; lift(q); assert.deepEqual([q.s.pot, q.s.got, q.s.hearts, q.s.waves.length], [70, 0, hearts, 1], night + " after " + after); }
});
test("swiping and lifting every time plays just like a thumb that stays down", () => {
  // The green light is put where the spark can reach it, the middle and the bottom by turns, so every ring should grow the wave.
  const run = lifts => { const q = open(9); for (let n = 0; n < 9; n++) { if (n) { q.s.lights = n % 2 ? [2, 0] : [0, 2]; down(q, SPOTS[q.s.lights[0]]); } if (lifts && n) { q.send("down", 200, 690); q.tick(); } flick(q); if (lifts) lift(q); until(q, s => s.hold); } return [q.s.pot, q.s.size, q.s.sends, !!q.s.snapped]; };
  const kept = run(true); assert.deepEqual(kept, run(false)); assert.deepEqual(kept.slice(1), [9, 8, false]); assert.ok(kept[0] > 1000, "" + kept);
});
test("touching the moon keeps what it holds, an empty moon does nothing, and a swipe down by the thumb never keeps", () => {
  const q = open(); flick(q); lift(q); touchMoon(q); assert.equal(q.s.waves.length, 1); q.s.pot = 70; q.tick(); assert.deepEqual([q.s.got, q.s.pot, q.s.hearts, q.s.waves.length], [70, 0, 2, 0]);
  const w = open(); w.s.pot = 70; for (let n = 0; n < 8; n++) flick(w); assert.equal(w.s.got, 0);
});
test("every bead does what its card says", () => {
  const hit = (id, more = {}) => { const q = open(); flick(q); q.s.beads = q.s.beads.map((_, i) => ({ id: i === 2 ? id : "glass", n: 10, at: -9 })); Object.assign(q.s, { size: 2, lights: [4, -1], pot: 100, last: 77, ...more }); const T = q.s.T; down(q, .5); flick(q); until(q, s => s.flares.length); return { got: q.s.pot - 100, size: q.s.size, T: q.s.T / T, n: q.s.beads[2].n }; };
  assert.equal(hit("drum").got, 1200); assert.ok(hit("drum").T < hit("glass").T); assert.equal(hit("feather").T, hit("glass").T); assert.ok(hit("feather", { lights: [2, -1] }).T > hit("glass").T); assert.equal(hit("ember").size, 2); assert.equal(hit("ember", { lights: [2, -1] }).size, 5); assert.equal(hit("pearl").n, 15); assert.equal(hit("echo").got, 154); assert.equal(hit("star").got, 120); assert.equal(hit("star", { lights: [2, -1] }).got, 153); assert.equal(hit("crown").got, 0); assert.equal(hit("crown", { lights: [2, -1], row: 4 }).got, 900); assert.equal(hit("chime").got, 300);
  for (const b of Object.values(BEADS)) assert.ok(b.line.length < 60);
});
test("a thumb that never looks earns less than a third of one that aims", () => {
  const { planner } = moon.players, sum = (hand, pick) => { let total = 0; for (const seed of [1, 2, 3, 4]) total += play(moon, { seed, skill: .5, hand, pick, seconds: 240 }).s.score; return total; };
  const aims = sum(moon.hand({ ...planner, blur: .06 }), planner.pick); for (const [name, hand] of Object.entries(moon.tricks)) { const blind = sum(hand, planner.pick); assert.ok(blind < aims / 3, name + " earns " + blind + " against " + aims); }
});
test("one swing back and one early flick are free, and more empty flicks wind the string until it snaps", () => {
  const swing = q => { flick(q); q.pass(.06); }, q = open(); q.s.free = 0; swing(q); swing(q); const T = q.s.T, sent = q.s.sent;
  for (const wound of [0, 0, 1, 2]) { swing(q); assert.equal(q.s.sent, sent); assert.ok(Math.abs(q.s.T / T - .96 ** wound) < 1e-9, wound + " made " + q.s.T / T); }
  assert.equal(q.s.early, -9); let n = 0; while (n < 200 && !q.s.snapped) { swing(q); n++; } assert.ok(q.s.snapped, "a thumb that never stops snaps the string"); assert.ok(q.s.t < 15, "after " + q.s.t);
});
test("only the green light makes waves grow, so a thumb that aims once and then flicks on every catch stays small", () => {
  for (const id of Object.keys(BEADS)) { const q = open(); flick(q); q.s.beads = q.s.beads.map(() => ({ id, n: 10, at: -9 })); q.s.lights = [4, -1]; down(q, .65); flick(q); const pots = [];
    for (let n = 0; n < 12; n++) { until(q, s => s.hold); q.s.lights = [4, -1]; flick(q); until(q, s => s.crash?.done); pots.push(q.s.pot); } assert.equal(q.s.size, 1, id); assert.ok(q.s.pot < 10000, id + " made " + q.s.pot); }
});
test("two beads are lit, ringing either one moves that light alone, and the light never goes where one already is", () => {
  const q = open(); q.s.beads = [0, 1, 2, 3, 4].map(() => ({ id: "glass", n: 10, at: -9 })); q.s.lights = [0, 2]; flick(q);
  for (let n = 0; n < 12; n++) { const [a, b] = q.s.lights, from = spark(q.s) ?? 1, aim = [a, b].find(i => SPOTS[i] < from - .02) ?? 0, size = q.s.size, was = [a, b]; down(q, SPOTS[aim]); flick(q); until(q, s => s.crash?.done); const now = q.s.lights;
    assert.notEqual(now[0], now[1]); if (was.includes(aim)) { assert.equal(q.s.size, size + (was[0] === aim ? 1 : 0)); assert.ok(!now.includes(aim)); assert.equal(now.filter(i => was.includes(i)).length, 1); } else assert.deepEqual(now, was); until(q, s => s.hold); }
});
test("the string snaps when the spark runs out, thumb or no thumb", () => {
  for (const up of [false, true]) { const q = open(); q.s.free = 0; flick(q); q.s.pot = 90; if (up) lift(q); const heard = until(q, s => s.snapped); assert.equal(heard.find(e => e.kind === "snap").lost, 90); assert.equal(q.s.got, 0); }
});
test("a snap says which mistake it was", () => {
  const held = open(); flick(held); until(held, s => s.snapped); assert.match(held.s.word.small, /slid off/); assert.match(held.s.word.more, /free/);
  const mashed = open(); while (!mashed.s.snapped) { flick(mashed); mashed.pass(.06); } assert.match(mashed.s.word.small, /empty flicks/);
});
test("goals climb", () => { for (let n = 1; n < GOALS.length; n++) assert.ok(GOALS[n] > GOALS[n - 1] * 1.8); assert.ok(NEAR * 2 < SPOTS[1] - SPOTS[0]); });
