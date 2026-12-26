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

test("the curl follows a wash past the pole but the lost bite stays at the gold", async () => {
  await import("../../glass.mjs");
  const { plumes } = await import("./plumes.mjs");
  const wake = plumes(), { mesh } = wake;
  const { shore, dyes, bite } = mesh.geometry.attributes;
  for (const side of [-1, 1]) {
    const s = start(19, { level: 3 }), f = s.players[5];
    s.tick = 700;
    f.a = side * (Math.PI - .08);
    f.sweep = { tick: s.tick, from: 0, side };
    Object.assign(f, point(f.a, R - 1));
    s.events = [{ kind: "wash", who: 5, from: 0, side }];
    wake.tick(s); wake.draw(s, 0);
    assert.equal(mesh.geometry.instanceCount, 1);
    assert.equal(dyes.getX(0), 0);
    assert.equal(dyes.getY(0), 5);
    assert.equal(shore.getZ(0), side);
    assert.ok(bite.getZ(0) < 0, "a wash alone is not a missed bite");
    s.tick += 12;
    f.a = side * (-Math.PI + .055);
    Object.assign(f, point(f.a, R - 2));
    s.events = [{ kind: "spill", who: 5, from: 0, side, a: Math.PI, ...point(Math.PI, R - 3) }];
    wake.tick(s); wake.draw(s, 0);
    assert.ok(Math.abs(bite.getX(0) + 2.2) < .001);
    assert.ok(Math.abs(bite.getY(0) - 1) < .001);
    assert.equal(bite.getZ(0), 0);
    assert.ok(Math.abs(bite.getW(0) - 5.4) < .001);
    const at = shore.getX(0);
    delete f.sweep;
    f.a = 0;
    s.tick += 25;
    s.events = [];
    wake.tick(s); wake.draw(s, 0);
    assert.equal(shore.getX(0), at, "the player moved on");
    assert.ok(mesh.visible && bite.getZ(0) > .2);
    wake.draw(s, .5);
    assert.equal(mesh.visible, false);
    wake.reset(); wake.draw(s, 0);
    assert.equal(mesh.visible, false);
  }
});
