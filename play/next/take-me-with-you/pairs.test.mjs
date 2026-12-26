import assert from "node:assert/strict";
import test from "node:test";
import { K, wrap, start, step } from "./rules.mjs";
import { lens, pairLens } from "./lens.mjs";
import { choreography } from "./motion.mjs";
import { arrange } from "./pairs.mjs";

const screens = [[400, 600], [400, 760], [400, 930], [968, 600]];

test("the nearest two metres keep the same apparent reach, even during a close-up", () => {
  const s = start(11), [p] = s.bodies;
  Object.assign(p, { x: 7.24, y: 14 });
  for (const [w, h] of screens) for (const close of [0, .47, 1]) {
    const v = lens(s, w, h, 0, { close });
    for (const dx of [-2, -1.4, -.2, .4, 1.7, 2]) {
      const a = { x: wrap(p.x + dx), y: p.y };
      const point = v.project(a.x, a.y), side = pairLens(v, a).project(a.x, a.y);
      assert.ok(Math.abs(point.x - side.x) < 1e-6);
      assert.equal(point.y, side.y);
    }
  }
});

test("two linked chests wrap together, with no arm across the picture", () => {
  const s = start(13), [p] = s.bodies;
  Object.assign(p, { x: 7.4, y: 12 });
  for (const [w, h] of screens) for (const close of [0, .98]) {
    const v = lens(s, w, h, 0, { close });
    for (let i = -75; i <= 75; i++) for (let j = 0; j < 12; j++) {
      const angle = Math.PI * j / 6, x = wrap(p.x + i / 10), y = p.y + 7 * Math.sin(j);
      const a = { x, y }, b = { x: wrap(x + K.arm * Math.cos(angle)), y: y + K.arm * Math.sin(angle) };
      const q = pairLens(v, a, b), left = q.project(a.x, a.y), right = q.project(b.x, b.y);
      assert.ok(left.x > 0 && left.x < w && right.x > 0 && right.x < w);
      const length = Math.hypot(left.x - right.x, left.y - right.y) / v.scale;
      assert.ok(length <= K.arm + 1e-6);
      if (Math.abs(i) < 30) assert.equal(q.opacity, 1);
    }
    for (const edge of [-7.49, 7.49]) assert.equal(pairLens(v, { x: p.x + edge }).opacity, 0);
  }
});

test("the moon keeps its true rim anywhere a linked pair can enter", () => {
  const s = start(17), [p] = s.bodies;
  s.tick = 581;
  for (const [w, h] of screens) for (let angle = 0; angle < 6.2; angle += .33) {
    p.x = wrap(s.moon + 5.09 * Math.cos(angle));
    p.y = K.moon + 5.09 * Math.sin(angle);
    const v = lens(s, w, h, 0, { close: .94, x: .54, y: -.72 }), raw = v.project(s.moon, K.moon);
    assert.equal(v.moon.x, raw.x);
    assert.equal(v.moon.r, raw.k * K.radius);
  }
});

test("the setting disc stays with its real rim and leaves older recordings alone", () => {
  for (const [level, tick, y] of [[1, 9500, 24], [1, 11400, 18], [1, 14000, 12], [18, 10000, 12]]) {
    const s = start(94, { level });
    s.tick = tick;
    Object.assign(s.bodies[0], { x: s.moon, y: y - 1.5 });
    const v = lens(s, 400, 731), at = v.project(s.moon, y);
    assert.equal(v.moon.y, at.y);
    assert.equal(v.moon.r, at.k * K.radius);
  }
  const s = start(94, { level: 4, shared: false });
  s.tick = 14900;
  const v = lens(s, 400, 731);
  assert.equal(v.moon.y, v.project(s.moon, K.moon).y);
});

test("every pair has exactly one knot and the eye comes in for a contested hand", () => {
  const s = start(8, { level: 18 }), group = choreography();
  group.reset(s);
  const pose = () => arrange(s, lens(s, 400, 720, 0, group.camera), group.dancers, s.tick / 120);
  const people = pose();
  for (const r of s.crew) {
    const a = people[r.id], b = people[r.grip.id];
    assert.deepEqual(a.hand, b.hand);
    assert.notEqual(a.suit.silk, b.suit.silk);
  }
  step(s, [["d", 202, 440], ["u", 202, 440]]);
  const base = group.camera.close;
  const [hero, hand] = s.bodies;
  s.contest = { since: s.tick, at: s.tick + 90, id: hand.id, by: s.crew[0].id, left: false };
  s.focus = hand.id;
  for (let i = 0; i < 34; i++) { s.tick++; group.tick(s); }
  assert.ok(group.camera.close > base + .7);
  const [a, b] = pose();
  assert.ok(a.k > 65 && b.k > 50);
  const d = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y);
  assert.ok(d > 130 && d < 180);
  assert.equal(a.b, hero);
});
