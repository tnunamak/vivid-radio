import test from "node:test";
import assert from "node:assert/strict";
import { tenth } from "../../kit/run.mjs";
import { K, approach, inMoon, start, step, wrap } from "./rules.mjs";
import { HOUSE, stroke } from "./hands.mjs";

// Trace in 400-wide screen coordinates. The finger goes in a straight line
// between knots. It never sees the state between them.
function finger(at, trace) {
  if (at < trace[0][0] || at > trace.at(-1)[0]) return [];
  const letter = at === trace[0][0] ? "d" : at === trace.at(-1)[0] ? "u" : "m";
  for (let i = 1; i < trace.length; i++) {
    const [t, x, y] = trace[i - 1], [end, u, v] = trace[i];
    if (end < at) continue;
    const a = (at - t) / (end - t);
    return [[letter, tenth(200 + x + a * (u - x)), tenth(480 + y + a * (v - y))]];
  }
}

function throwHeight(pull, duration) {
  const s = start(17), trace = [[30, 0, 0], [47, 0, pull], [30 + duration, 0, pull]];
  while (s.tick < 31 + duration) step(s, finger(s.tick, trace));
  const [p] = s.bodies;
  return p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity);
}
test("the weight is in the sweep, and lifting late loses the throw", () => {
  const tap = throwHeight(0, 48), half = throwHeight(45, 48), full = throwHeight(100, 54);
  assert.ok(tap < 5 && half > tap + 6 && full > half + 3);
  assert.ok(throwHeight(100, 25) < half && throwHeight(100, 84) < half);
});

test("neither hand can accelerate the centre of the pair, even at full extension", () => {
  const s = start(7), [p, b] = s.bodies;
  s.bodies.length = 2;
  const trace = [[0, 0, 0], [30, -105, 16], [58, -38, -80], [102, 0, 0]];
  const v = p.vy + b.vy;
  for (let tick = 0; tick < 100; tick++) {
    step(s, finger(tick, trace));
    assert.ok(s.grip);
    assert.ok(Math.abs(p.vx + b.vx) < 1e-10);
    assert.ok(Math.abs(p.vy + b.vy - v + 2 * s.tick * K.step * K.gravity) < 1e-10);
    assert.ok(Math.hypot(wrap(p.x - b.x), p.y - b.y) <= K.arm + 1e-10);
  }
});

test("the stroke turns with the two chests and still ends when its owner lifted", () => {
  const h = HOUSE[1], a = stroke(h, 76, 0, 1), b = stroke(h, 76, 1, 0);
  assert.equal(a.x, -b.y);
  assert.equal(a.y, b.x);
  assert.equal(stroke(h, h.at(-1)[0] + 1, 0, 1), null);
});

// The same falling catch on opposite sides. Both begin outside the moon.
// See it, react 200–300 ms later, take up the line, give it back while the
// first pull happens, then sweep outwards through the second pull.
function rescue(side, delay, silk, slack) {
  const s = start(9), [p, b] = s.bodies;
  s.awake = true; s.moon = 0; s.focus = null; s.bodies.length = 2;
  const back = (body, x, y, vy) => {
    const t = -30 * K.step, vx = -1.4 * side;
    Object.assign(body, { x: side * x + vx * t, y: y + vy * t - K.gravity * t * t / 2, vx, vy: vy - K.gravity * t });
  };
  back(p, 1.4, 20.275, -2);
  back(b, 2.2, 20.925, 10.7);
  b.silk = silk;
  const fold = slack ? 0 : 26 * side;
  const trace = [[0, 0, 0], [8, 26 * side, 2], [17, fold, 0], [58, fold, 0], [82, 55 * side, 0], [165, 55 * side, 0]];
  assert.ok(!inMoon(s, p) && !inMoon(s, b));
  while (s.tick < 210 && !s.over) step(s, finger(s.tick - delay, trace));
  assert.equal(s.catches, 1);
  return s.over;
}
test("riding the second tug works in both directions. Staying taut or swapping the recording spoils the move", () => {
  for (const side of [-1, 1]) for (const delay of [24, 27, 30, 33, 36]) {
    assert.ok(rescue(side, delay, 1, true), "missed the double pull");
    assert.ok(!rescue(side, delay, 1, false), "could ignore the first tug");
    for (const silk of [2, 3]) assert.ok(!rescue(side, delay, silk, true), "the stroke did not matter");
  }
});

test("an early reach waits for the actual meeting across the seam. A solo pass never wins", () => {
  const s = start(83), [p, b] = s.bodies;
  s.awake = true; s.moon = 7; s.bodies.length = 2;
  Object.assign(p, { x: 7.3, y: K.moon, vx: 0, vy: 0 });
  Object.assign(b, { x: -7.3, y: K.moon - 4, vx: 0, vy: 6 });
  assert.ok(approach(p, b) > 0 && approach(p, b) < Infinity);
  step(s, [["d", 200, 490]]);
  assert.ok(!s.grip && !s.over && inMoon(s, p));
  while (s.tick < 60 && !s.over && !s.grip) step(s);
  assert.ok(s.grip && Math.hypot(wrap(p.x - b.x), p.y - b.y) <= K.reach);
  step(s, [["c", 200, 490]]);
  assert.equal(s.grip, null);
  assert.equal(s.finger, null);
});
