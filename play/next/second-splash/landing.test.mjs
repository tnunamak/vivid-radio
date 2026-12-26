import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { K, start, step, shadow } from "./rules.mjs";

const hold = { down: true, x: 193, y: 415 };
const release = { ...hold, down: false };

test("a still first press fills the water, then leaves the landing in the hand", () => {
  for (const seed of [5, 68, 312, 1031, 4080, 6823]) {
    const s = start(seed), f = s.players[0];
    step(s, hold);
    while (s.tick < 228) step(s);
    assert.equal(f.launches, 0);
    while (s.tick < 270) step(s);
    assert.equal(f.launches, 1);
    assert.ok(f.hand && !f.wet);
    while (s.tick < 502) step(s);
    assert.ok(f.wet && f.hand);
    assert.deepEqual(s.score, [1, 0]);
    const leap = step(s, release).find(e => e.kind === "leap" && e.who === 0);
    assert.equal(leap.from, 0);
    assert.ok(leap.speed > 65);
  }
});

test("cancel, a moving hand, practice and a harder race do not launch on a timer", () => {
  for (const condition of ["move", "cancel", "solo", "versus", "level"]) {
    const s = start(37, { mode: ["solo", "versus"].includes(condition) ? condition : "rival",
      level: condition === "level" ? 2 : 1 });
    step(s, hold);
    while (s.tick < 108) step(s);
    if (condition === "move") step(s, { ...hold, y: hold.y - 67 });
    if (condition === "cancel") step(s, { ...release, cancel: true });
    while (s.tick < 375) step(s);
    assert.equal(s.players[0].launches, 0, condition);
  }
});

test("an eye 400 ms late can still catch a flat landing, while a wave throws at once", () => {
  for (const flat of [false, true]) {
    const s = start(753, { mode: "solo" }), f = s.players[0];
    step(s, hold);
    step(s, release);
    if (flat) s.waves = [];
    while (!f.wet && s.tick < 320) step(s);
    assert.ok(f.wet);
    const at = s.tick;
    for (let i = 0; i < 48; i++) step(s);
    if (flat) {
      assert.ok(f.wet);
      const free = structuredClone(s);
      step(s, hold);
      while (s.tick < at + 99) step(s);
      assert.ok(f.wet && f.hand);
      step(s, release);
      assert.equal(f.launches, 2);
      for (let i = 0; i < 60; i++) step(free);
      assert.equal(free.players[0].launches, 2);
    } else {
      assert.equal(f.launches, 2);
      assert.equal(f.since - at, K.skip);
      assert.ok(f.kick > 16);
    }
  }
});

test("the shadow shows the lift on an open landing and whose crest will give it", () => {
  const s = start(16, { mode: "solo" });
  step(s, { down: true, x: 201, y: 510 });
  step(s, { down: false, x: 201, y: 510 });
  while (s.tick < 90) step(s);
  const before = mark(s);
  for (const who of [0, 1, null]) {
    const race = structuredClone(s);
    if (who === null) race.waves = [];
    else race.waves[0].who = who;
    const seen = mark(race), p = shadow(race);
    assert.equal(mark(race), seen);
    assert.equal(p.from, who);
    assert.equal(p.kick > 18, who !== null);
    const pause = who === null ? K.settle : K.skip;
    while (race.tick < p.tick + pause - 1) step(race);
    const jump = step(race).find(e => e.kind === "leap");
    assert.equal(jump.from, who);
    assert.equal(jump.kick, p.kick);
  }
  assert.equal(mark(s), before);
});

test("open fins show the next real landing through the slide and the closing wave", () => {
  for (const slide of [-86, -51, -20, 0, 20, 51, 86]) {
    const s = start(23, { mode: "solo" }), f = s.players[0];
    step(s, { x: 200, y: 500, down: true });
    for (let i = 1; i < 22; i++) step(s, { x: 200 + slide, y: 500, down: true });
    step(s, { x: 200 + slide, y: 500, down: false });
    while (!f.wet && s.tick < 360) step(s);
    assert.equal(f.launches, 1);
    assert.ok(f.wet && !f.hand);
    const at = mark(s), aim = shadow(s);
    assert.equal(mark(s), at);
    while ((f.launches < 2 || !f.wet) && s.tick < 800) step(s);
    assert.equal(aim.tick, s.tick);
    assert.deepEqual([aim.x, aim.y, aim.a], [f.x, f.y, f.a]);
  }
});
