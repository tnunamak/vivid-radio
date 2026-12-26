import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { STEP } from "../../kit/run.mjs";
import { rulesOf, look } from "../games.mjs";
import { K, start, step, shadow } from "./rules.mjs";
import { C, HALF, LIFE, R, water } from "./water.mjs";

const press = (dx = 0, down = true) => ({ x: 200 + dx, y: 500, down });

test("the circle closes at the opposite pole, from every takeoff", () => {
  for (const a of [-2.4, -.77, 0, 1.73, 3.04]) {
    const s = { waves: [{ tick: 1, a }] };
    const due = 1 + HALF / C / STEP, peak = a + Math.PI;
    const crest = water(s, peak, due);
    assert.ok(crest.height > 3 && Math.abs(crest.slope) < 1e-10);
    assert.ok(water(s, peak, due - 6).rise > 30);
    assert.ok(water(s, peak, due + 6).rise < -30);
    const left = water(s, peak - .1, due - 9), right = water(s, peak + .1, due - 9);
    assert.ok(left.slope < 0 && right.slope > 0 && Math.abs(left.slope + right.slope) < 1e-10);
    assert.equal(water(s, peak, LIFE + 2).height, 0);
  }
});

// Start a turn a quarter of a second after seeing the wave cross the
// equator. Ease off before contact. No sideways input on the way out.
function bank(dx, delay, flat = false) {
  const s = start(7, { mode: "solo" }), f = s.players[0], first = 2 + Math.round(HALF / 2 / C / STEP) + delay;
  let arrival, leap;
  const log = [];
  for (let i = 0; i < 510; i++) {
    const turn = dx * Math.max(0, Math.min(1, (i - first) / 15, (181 - i) / 14));
    const hand = i < 2 ? press(0, !i) : i >= first && i <= 204 ? press(turn, i !== 204) : null;
    if (hand) log.push([i, !hand.down ? "u" : i === first || !i ? "d" : "m", hand.x, hand.y]);
    if (flat) s.waves.length = 0;
    for (const e of step(s, hand)) {
      if (e.kind === "land" && f.launches === 1) arrival = s.tick;
      if (e.kind === "leap" && f.launches === 2) leap = e;
      if (e.kind === "land" && f.launches === 2) return { s, f, arrival, leap, log };
    }
  }
  assert.fail("the return flight never landed");
}

test("beat the wave, then take either shoulder to reach a different patch", () => {
  const straight = bank(0, 30);
  assert.ok(straight.arrival < 2 + HALF / C / STEP);
  assert.ok(straight.leap.speed > K.speed * 1.6 && Math.abs(straight.f.x) < .01);
  for (const lag of [24, 30, 36]) for (const side of [-1, 1]) {
    const run = bank(side * 48, lag), still = bank(side * 48, lag, true);
    assert.ok(Math.abs(run.f.x + 20 * side) < 5 && run.f.y > 16, run.f.x);
    assert.ok(Math.abs(still.f.x) < 4);
    assert.ok(run.s.tick + 55 < still.s.tick);
  }
});

test("the shadow forecasts actual contact without changing the match", () => {
  const s = start(1, { mode: "solo" });
  step(s, press());
  step(s, press(-20));
  const before = mark(s), forecast = shadow(s);
  assert.equal(mark(s), before);
  step(s, press(-20, false));
  while (!s.players[0].wet && s.tick < 260) step(s);
  const f = s.players[0];
  assert.deepEqual([forecast.tick, forecast.x, forecast.y], [s.tick, f.x, f.y]);
  assert.ok(Math.hypot(f.x, f.y) < R);
});

test("lifting on each frame of the rising bank takes you where the shadow said", () => {
  const s = start(7, { mode: "solo" });
  const actions = new Map([[0, press()], [1, press(0, false)], [120, press()], [149, press(35)], [180, press()]]);
  for (let i = 0; i < 203; i++) {
    step(s, actions.get(i));
    if (i < 190) continue;
    const copy = structuredClone(s), f = copy.players[0], aim = shadow(s);
    step(copy, press(0, false));
    while (!f.wet && copy.tick < 500) step(copy);
    assert.deepEqual([aim.tick, aim.x, aim.y], [copy.tick, f.x, f.y]);
  }
});

test("a recorded bank reaches the exact same wave, speed and shore", async () => {
  const { s, log } = bank(-48, 30), { game, replay } = await rulesOf("secondsplash");
  const tape = { seed: s.seed, ticks: s.tick, log, tune: { solo: 1 } };
  assert.equal(replay(game, tape).record().mark, mark(look(s)));
  assert.notEqual(replay(game, { ...tape, log: log.slice(0, 2) }).record().mark, mark(look(s)));
});

test("a held rival can ride the same rising face", () => {
  const s = start(5, { mode: "versus" }), f = s.players[1];
  f.a = Math.PI;
  step(s, press(), press());
  step(s, press(0, false));
  for (let i = 2; i < 203; i++) step(s);
  const leap = step(s, null, press(0, false)).find(e => e.kind === "leap" && e.who === 1);
  assert.equal(leap.from, 0);
  assert.ok(leap.speed > 65);
});

test("different draws make different routes, and an idle player can lose", () => {
  const draws = new Set();
  for (let seed = 1; seed < 10; seed++) {
    const s = start(seed);
    draws.add(Math.round(s.grounds[1].a * 10));
    for (let i = 0; i < 3600 && !s.over; i++) step(s, i ? null : press());
    assert.equal(s.winner, 1, "seed " + seed);
    assert.equal(s.score[1], 5);
    const end = mark(s);
    step(s, press(10, false));
    assert.equal(mark(s), end);
  }
  assert.ok(draws.size >= 4);
});
