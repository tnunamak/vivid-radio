import test from "node:test";
import assert from "node:assert/strict";
import { STEP } from "../../kit/run.mjs";
import { K, start, step } from "./rules.mjs";
import { C, HALF, R, LIFE, point, water } from "./water.mjs";
import { BAND, whitecap } from "./wake.mjs";

test("foam fades when both fish are out of reach, the water keeps its shape", () => {
  for (const a of [0, .67, -1.41, 3.09]) {
    const wave = { tick: 0, a, who: 1 };
    const s = { tick: 211, waves: [wave], players: [point(a), point(a + .51)] };
    const arc = C * STEP * s.tick;
    assert.equal(whitecap(s, wave, arc), 0);
    assert.ok(water(s, a + arc / R).height > 1);
    for (const i of [0, 1]) {
      s.players[i] = point(a + Math.PI, R - K.depth);
      assert.equal(whitecap(s, wave, arc), 1);
      assert.equal(whitecap(s, wave, HALF), 0);
      s.players[i] = point(a);
    }
  }
});

test("the crest that throws a fish stays lit through the final approach", () => {
  const s = start(510, { mode: "solo" }), f = s.players[0];
  let boosts = 0;
  for (let tick = 0; tick < 820; tick++) {
    step(s, tick > 1 ? null : { down: !tick, x: 204, y: 522 });
    for (const w of s.waves) {
      const here = water({ tick: s.tick, waves: [w] }, f.a);
      if (f.wet && here.rise > 5) {
        assert.equal(whitecap(s, w, (s.tick - w.tick) * STEP * C), 1);
        boosts++;
      }
    }
  }
  assert.ok(boosts >= 4);
});

test("rejecting dry vertices cannot cut the shoulder or the gather off a wave", () => {
  const s = { tick: 0, waves: [{ tick: 0, a: 0 }] };
  let inside = 0, dry = 0;
  for (s.tick = 1; s.tick <= LIFE; s.tick++) {
    const centre = Math.fround(Math.cos(C * STEP * s.tick / R));
    for (let i = 0; i <= 360; i++) {
      const a = i * Math.PI / 360;
      const skip = Math.abs(Math.fround(Math.cos(a)) - centre) > BAND;
      if (skip) dry++;
      if (water(s, a).height > 0) {
        assert.equal(skip, false);
        inside++;
      }
    }
  }
  assert.ok(dry > 70000 && inside > 8000);
});
