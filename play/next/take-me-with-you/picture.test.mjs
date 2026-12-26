import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { K, start, step, wrap } from "./rules.mjs";
import { choreography } from "./motion.mjs";
import { lens } from "./lens.mjs";
import { aim, pose } from "./divers.mjs";
import { surface } from "./water.mjs";
import { lesson } from "./signals.mjs";

test("copying the opening dot makes a full throw, even a little off beat and to either side", () => {
  for (const pace of [.82, 1, 1.22]) for (const offset of [-14, 0, 16]) {
    for (const depth of [.77, 1, 1.15]) for (const rate of [30, 60]) {
      const s = start(13), interval = 120 / rate;
      while (s.tick < 120) {
        if (s.tick % interval) { step(s); continue; }
        const { down, distance } = lesson(s.tick / 120 * pace);
        step(s, [[!s.tick ? "d" : down ? "m" : "u", 240 + distance * offset / 100, 395 + depth * distance]]);
        if (!down) break;
      }
      const [p] = s.bodies;
      assert.equal(s.events.find(e => e.kind === "release")?.who, "you");
      assert.ok(p.vy > 0 && p.y + p.vy ** 2 / (2 * K.gravity) > 10);
    }
  }
});

test("the whole moon is in the opening picture and the nearest two metres stay undistorted", () => {
  for (const [w, h] of [[400, 600], [400, 930], [1080, 600]]) {
    for (const seed of [2, 7, 49, 607]) {
      const s = start(seed), p = s.bodies[0], { moon } = lens(s, w, h);
      assert.ok(moon.x > w / 2 && moon.x + moon.r < w && moon.y - moon.r > 0);
      for (const y of [3.5, 10, 22, 26]) {
        p.x = 7.45; p.y = y;
        const v = lens(s, w, h), a = v.project(p.x, p.y), b = v.project(wrap(p.x + 1.2), y + 1.6);
        assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) / v.scale - 2) < 1e-10);
        assert.ok(a.y > .32 * h && a.y < .71 * h);
      }
    }
  }
});

test("two sleeves end at the very same palm as the bodies pass and at rest in the light", () => {
  const s = start(51), group = choreography();
  const check = end => {
    const before = mark(s), view = lens(s, 400, 760, end);
    const [a, b] = group.dancers.slice(0, 2).map(m => pose(s, view, m, s.tick / 120));
    aim(s, a, b); aim(s, b, a);
    assert.deepEqual(a.hand, b.hand);
    if (end > 1.2) {
      assert.equal(a.face, Math.sign(b.p.x - a.p.x));
      assert.equal(b.face, -a.face);
    }
    assert.equal(mark(s), before);
  };
  group.reset(s); check(0);
  for (let t = 0; t < 79; t++) {
    step(s, [[t === 0 ? "d" : "m", 200, 445 + Math.min(t * 5, 100)]]);
    group.tick(s);
    check(0);
  }
  Object.assign(s.bodies[0], { x: s.moon - 1, y: K.moon });
  Object.assign(s.bodies[1], { x: s.moon + 1, y: K.moon });
  step(s); group.tick(s);
  assert.ok(s.over);
  for (const end of [0, .15, .5, 1, 1.5]) check(end);
});

test("a splash dents the water on both sides of the seam and the waves run out", () => {
  const pool = surface(), x = K.width / 2;
  pool.dent(x, 23);
  pool.tick();
  assert.ok(pool.sample(x) < -.15);
  assert.equal(pool.sample(x), pool.sample(-x));
  assert.equal(pool.sample(x - .5), pool.sample(-x + .5));
  assert.equal(pool.sample(x - 2), 0);
  let high = 0, low = 0;
  for (let i = 0; i < 60; i++) {
    pool.tick();
    const a = pool.sample(x - 2), b = pool.sample(-x + 2);
    assert.ok(Math.abs(a - b) < 1e-6);
    high = Math.max(high, a);
    low = Math.min(low, a);
  }
  assert.ok(high > .1 && low < -.1);
  for (let i = 0; i < 720; i++) pool.tick();
  for (let i = 0; i < 128; i++) assert.ok(Math.abs(pool.sample(i * K.width / 128)) < .001);
});

test("the lens follows the clasp into a close view, but the moon stays on screen and a throw opens the sky", () => {
  for (const height of [600, 731, 875]) {
    const s = start(94701), group = choreography();
    group.reset(s);
    const view = () => lens(s, 400, height, 0, group.camera);
    const atRest = view().scale;
    let largest = atRest, after;
    for (let t = 0; t < 104; t++) {
      const due = t === 0 ? [["d", 200, 390]] : t <= 20 ? [["m", 200 + .4 * t, 390 + 5.1 * t]]
        : t === 52 ? [["u", 208, 492]] : [];
      step(s, due);
      group.tick(s);
      const v = view(), [p, b] = s.bodies;
      const here = v.project(p.x, p.y), there = v.project(b.x, b.y);
      largest = Math.max(largest, v.scale);
      if (t === 52) after = group.camera.rush;
      if (!s.grip) continue;
      assert.ok(v.moon.y > v.moon.r);
      for (const d of [here, there]) {
        assert.ok(d.x > 38 && d.x < 362 && d.y > 38 && d.y < height - 80);
      }
      assert.ok(Math.abs(Math.hypot(here.x - there.x, here.y - there.y) / v.scale
        - Math.hypot(p.x - b.x, p.y - b.y)) < 1e-8);
    }
    assert.ok(largest > atRest * 1.43 && view().scale < atRest * 1.02);
    assert.ok(after > .55 && group.camera.rush < .4);
  }
});
