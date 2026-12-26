import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { K, start, step, wrap } from "./rules.mjs";
import { choreography } from "./motion.mjs";
import { lens } from "./lens.mjs";
import { aim, pose } from "./divers.mjs";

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
