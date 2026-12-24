// Moonstring's own rules: a wave is caught in time or lost, two of them multiply where they
// meet, and letting go keeps what the moon holds.
import test from "node:test";
import assert from "node:assert/strict";
import { openSession } from "./kit/session.mjs";
import moon, { SPOTS, GOALS, high, meetAt, nextMeet, real, sideOf, untilHome } from "./games/moon.mjs";

const open = (seed = 3) => { const q = openSession(moon, { seed }); q.send("down", 200, 690); q.pass(.1); q.way = 1; return q; };
const flick = q => { const x = q.s.x; for (let n = 1; n < 6; n++) { q.send("move", q.input.x + 14 * q.way, 690); q.tick(); } q.way *= -1; assert.notEqual(q.s.x, x); };
const until = (q, when) => { const heard = []; for (let n = 0; n < 1200 && !when(q.s); n++) heard.push(...q.tick()); return heard; };
const home = (q, early = .02) => until(q, s => untilHome(s, real(s)[0]) <= early + .025);

test("a flick sends a wave that rings every bead on the way up and again on the way home", () => {
  const q = open(); flick(q); assert.equal(real(q.s).length, 1); const rung = home(q).filter(e => e.kind === "ring"); assert.deepEqual(rung.map(e => e.i), [0, 2, 4, 4, 2, 0]); assert.equal(q.s.pot, 60);
});
test("caught as it comes home a wave grows and the string quickens, caught too early it is halved", () => {
  const q = open(), T = q.s.T; flick(q); home(q); flick(q); assert.equal(real(q.s)[0].size, 3); assert.ok(q.s.T < T);
  for (let n = 0; n < 4; n++) { home(q); flick(q); } const { size } = real(q.s)[0]; assert.ok(size >= 9); until(q, s => real(s).some(w => w.u > 1 && untilHome(s, w) < .2)); flick(q); assert.equal(real(q.s)[0].size, Math.ceil(size / 2));
});
test("a wave nobody catches snaps the string and empties the moon", () => {
  const q = open(); q.s.free = 0; flick(q); const heard = until(q, s => !s.waves.length); assert.equal(heard.find(e => e.kind === "snap").lost, 60); assert.equal(q.s.pot, 0); assert.equal(q.s.hearts, 2);
});
test("the faint mark tells where a second wave will meet the first, on the same side", () => {
  for (const wait of [.35, .55, .75]) {
    const q = open(7); q.s.met = 9; flick(q); q.pass(wait); let told = 0; q.s.waves[0] && (told = meetAt(q.s.waves[0])); flick(q); const [a, b] = real(q.s); assert.ok(b, "a second wave");
    assert.ok(Math.abs(nextMeet(a, b) - told) < .05); const before = nextMeet(a, b), n = q.s.flares.length; until(q, s => s.flares.length > n); assert.ok(Math.abs(q.s.flares[0].h - before) < .02); assert.equal(q.s.flares[0].side, sideOf(a)); assert.ok(high(a) > 0);
  }
});
test("two waves meeting on a bead pay their sizes multiplied, and off it nothing", () => {
  const run = off => { const q = open(); q.s.met = 9; const [a, b] = [{ u: 1.3, side: 1, size: 7, ghost: false, n: 1 }, { u: .3, side: -1, size: 5, ghost: false, n: 2 }]; b.u = 2 - a.u - 2 * (.7 - SPOTS[2]) + off; q.s.waves = [a, b]; return until(q, s => s.flares.length).filter(e => e.kind === "crest"); };
  assert.equal(run(0)[0].much, 350); assert.equal(run(.25).length, 0);
});
test("a thumb that lifts as it flicks still sends the wave, and a quiet lift lets go", () => {
  const q = open(); flick(q); q.send("up", q.input.x, 690); q.pass(.3); assert.equal(q.s.waves.length, 1); q.send("down", 200, 690); q.pass(.1); q.send("up", 200, 690); q.tick(); assert.equal(q.s.waves.length, 0); assert.ok(q.s.got > 0);
});
test("letting go keeps the moon, and double as a wave strikes it", () => {
  const drop = when => { const q = open(); flick(q); until(q, when); const { pot } = q.s; q.send("up", q.input.x, 690); q.tick(); return q.s.got / pot; };
  assert.equal(drop(s => s.waves[0].u > .5), 1); assert.equal(drop(s => s.waves[0].u > .985), 2);
});
test("a big enough meeting strikes what flies by, and a moth left alone eats half the moon", () => {
  const go = side => { const q = open(); q.s.met = 9; q.s.night = 4; q.s.pot = 1000; q.s.beads = Array(5).fill(null); q.s.waves = [{ u: 1.3, side: 1, size: 7, ghost: false, n: 1 }, { u: .1, side: -1, size: 5, ghost: false, n: 2 }]; q.s.guest = { moth: true, side, h: .35, born: 0 }; until(q, s => s.flares.length); return q.s; };
  assert.equal(go(-1).pot, 1250); assert.equal(go(1).pot, 1000); const s = go(1); s.guest.h = .949; const q = open(); q.s.pot = 100; q.s.night = 4; flick(q); q.s.guest = { ...s.guest }; assert.ok(until(q, s => !s.guest).some(e => e.kind === "eaten" && e.ate === 50));
});
test("goals climb, and every night can be lost for a reason with a number in it", () => {
  for (let n = 1; n < GOALS.length; n++) assert.ok(GOALS[n] > GOALS[n - 1] * 1.8); const q = open(); q.s.free = 0; for (let n = 0; n < 3; n++) { until(q, s => s.wait <= 0); flick(q); until(q, s => !s.waves.length || s.over); } assert.ok(q.s.over); assert.match(q.s.why, /\d/);
});
