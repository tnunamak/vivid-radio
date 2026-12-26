import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { distance } from "./distance.mjs";
import { lens } from "./lens.mjs";
import { rim } from "./moon.mjs";
import { crossings } from "./rival.mjs";
import { inMoon, start as begin, step } from "./rules.mjs";

// These are the archived two-column races. Their input and saved finish
// must keep the old interpretation after the switch to shared hands.
const start = (seed, tuning) => begin(seed, { ...tuning, shared: false });

const tap = [["d", 165, 450], ["u", 165, 450]];
test("the two stars start on opposite rims and meet only at a paired finish", () => {
  const s = start(2), { moon } = lens(s, 400, 731);
  let bottom = Infinity;
  for (const gap of [null, 16, 9, 3, .5, 0]) {
    const a = rim(moon, 1, gap), b = rim(moon, -1, gap);
    assert.equal(a.y, b.y);
    assert.ok(a.y < bottom);
    if (gap !== 0) assert.ok(b.x < moon.x && a.x > moon.x);
    else assert.ok(Math.abs(a.x - b.x) < 1e-8);
    bottom = a.y;
  }
});

test("every metre Gold climbs takes the pair up the picture and closer to the same moon", () => {
  const s = start(1), q = s.rival.sea, gold = q.bodies[0];
  for (const height of [2.6, 11, 20]) {
    s.bodies[0].y = height;
    const v = lens(s, 400, 731);
    let last = v.h;
    gold.x = q.moon;
    for (let y = 0; y <= 24; y++) {
      gold.y = y;
      const p = distance(q, v, 0).project(gold.x, y);
      assert.ok(p.y < last);
      last = p.y;
    }
    assert.ok(Math.abs(last - v.moon.y) < 1e-8);
  }
});

test("both gold divers are in the sky before the first touch, and wait for me", () => {
  for (const seed of [85, 2]) for (const [w, h] of [[400, 600], [400, 731], [400, 890], [1040, 600]]) {
    const s = start(seed), q = s.rival.sea, v = lens(s, w, h), side = distance(q, v, 0);
    for (const b of q.bodies.slice(0, 2)) {
      const far = side.project(b.x, b.y), near = v.project(b.x, b.y);
      assert.ok(far.x > 36 && far.x < w - 36 && far.y > 42 && far.y < h / 2);
      assert.ok((w / 2 - far.x) * v.side > 35);
      assert.ok(far.k > 18 && far.k < near.k * .6);
      assert.ok(Math.hypot(near.x - far.x, near.y - far.y) > 110);
    }
    for (let i = 0; i < 400; i++) step(s);
    assert.equal(q.tick, 0);
    step(s, tap);
    assert.ok(q.grip);
    assert.equal(q.tick, 1);
  }
});

test("every step up brings a faster Gold, with two people in the moon every time", () => {
  const seen = new Set();
  let previous = Infinity;
  for (let level = 1; level <= 18; level++) {
    const s = start(23, { level }), q = s.rival.sea;
    assert.equal(s.level, level);
    seen.add(q.seed);
    step(s, tap);
    while (!s.over && s.tick < 140 * 120) step(s);
    assert.equal(s.winner, 1, "unfinished tide " + q.seed);
    assert.equal(q.winner, 0);
    assert.ok(s.tick > 42 * 120 && s.tick === q.tick);
    assert.ok(q.grip && inMoon(q, q.bodies[0]) && inMoon(q, q.bodies[q.grip.id]));
    assert.ok(q.catches > 4 && q.splashes > 0);
    assert.equal(q.nearest, 0);
    assert.equal(s.events.at(-1).kind, "beaten");
    assert.deepEqual(s.score, [0, 1]);
    assert.ok(s.tick < previous, "a win must bring a faster pair");
    previous = s.tick;
  }
  assert.deepEqual(seen, new Set(crossings));
});

test("the recorded draw carries Gold through the last grip, even away from the player's phone", async () => {
  const s = start(972, { level: 7 }), tune = GAMES.takeme.tune({ s });
  assert.deepEqual(tune, { level: 7, gold: s.rival.sea.seed });
  step(s, tap);
  while (!s.over && s.tick < 140 * 120) step(s);
  const { game, replay } = await rulesOf("takeme");
  const playing = replay(game, { seed: s.seed, tune, log: tap.map(row => [0, ...row]), ticks: s.tick });
  assert.equal(playing.s.won, false);
  assert.equal(playing.s.over, true);
  assert.equal(playing.record().mark, mark(look(s)));
  assert.equal(playing.s.state.rival.sea.grip.id, s.rival.companion);
  const at = s.tick;
  step(s, tap);
  assert.equal(s.tick, at);
});

test("recordings from before the ladder keep their seeded opponent and their original marks", async () => {
  const { game, replay } = await rulesOf("takeme"), log = tap.map(row => [0, ...row]);
  for (const [seed, gold, ticks, end] of [[895, 858876444, 5757, "6e59b5d6"], [972, 894540847, 8615, "14c35062"]]) {
    for (const tune of [undefined, {}]) {
      const old = replay(game, { seed, ticks, log, tune });
      assert.equal(old.s.state.rival.sea.seed, gold);
      assert.equal(old.record().mark, end);
    }
  }
});

test("the saved opponent takes precedence over the current order of the ladder", async () => {
  const { game, replay } = await rulesOf("takeme");
  const tune = { level: 9, gold: 398315351 };
  assert.notEqual(start(1, { level: 9 }).rival.sea.seed, tune.gold);
  const restored = replay(game, { seed: 1, tune, log: [], ticks: 0 }).s.state;
  assert.deepEqual(GAMES.takeme.tune({ s: restored }), tune);
});
