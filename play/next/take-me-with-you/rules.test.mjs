import test from "node:test";
import assert from "node:assert/strict";
import { tenth } from "../../kit/run.mjs";
import { mark } from "../../kit/session.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { K, approach, course, inMoon, ocean, start, step, wrap } from "./rules.mjs";
import { HOUSE, handOf, stroke } from "./hands.mjs";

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
  const s = start(17), trace = [[30, 0, 0], [30 + Math.min(17, duration - 1), 0, pull], [30 + duration, 0, pull]];
  while (s.tick < 31 + duration) step(s, finger(s.tick, trace));
  const [p] = s.bodies;
  return p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity);
}
test("the weight is in the sweep, and lifting late loses the throw", () => {
  const tap = throwHeight(0, 10), half = throwHeight(45, 48), full = throwHeight(100, 54);
  assert.ok(tap < 3 && half > tap + 4 && full > half + 2.5);
  assert.ok(throwHeight(0, 48) < half - 4);
  assert.ok(throwHeight(100, 25) < half && throwHeight(100, 84) < half);
});

test("neither hand can accelerate the centre of the pair, even at full extension", () => {
  const s = ocean(7), [p, b] = s.bodies;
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
  const s = ocean(9), [p, b] = s.bodies;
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

test("a double pull can save a real crossing from the opening pair", () => {
  const s = start(387503, { shared: false }), [p] = s.bodies;
  const one = [[0, 0, 0], [20, -12, 100], [51, -12, 100]];
  const two = [[231, 0, 0], [275, 0, 0], [295, 2.7, 100], [306, 2.7, 100]];
  while (s.tick < 341 && !s.over) step(s, finger(s.tick, s.tick < 231 ? one : two));
  const id = 11, b = s.bodies[id];
  assert.ok(!s.over && !s.grip && (s.focus === id || s.other === id));
  assert.equal(handOf(b), HOUSE[1]);
  assert.ok(wrap(b.x - p.x) < 0 && b.y < p.y && b.vy > p.vy);
  // The left sleeve rises from below. Wait 300 ms before reaching for
  // it. On contact, pull across, give it back, then pull again.
  function finish(tape, fold) {
    const q = structuredClone(s);
    q.bodies[id].tape = tape;
    const trace = [[377, -46, 0], [385, -72, 2], [394, fold, 0],
      [435, fold, 0], [459, -101, 0], [542, -101, 0]];
    let slack = false, swept = false;
    while (!q.over && q.tick < 600) {
      step(q, finger(q.tick, trace));
      if (!q.grip) continue;
      assert.equal(q.grip.id, id);
      if (q.grip.loaded < 0) continue;
      const age = q.tick - q.grip.loaded;
      if (age === 22 && !q.grip.effort) slack = true;
      if (age === 76 && q.grip.effort > .1) swept = true;
    }
    assert.equal(q.catches, 3);
    if (q.over) assert.ok(slack && swept);
    return q.over;
  }
  assert.ok(finish(HOUSE[1], -46));
  assert.ok(!finish(HOUSE[1], -72));
  for (const i of [0, 2, 3]) assert.ok(!finish(HOUSE[i], -46));
});

test("an early reach waits for the actual meeting across the seam", () => {
  const s = ocean(83), [p, b] = s.bodies;
  s.awake = true; s.moon = 0; s.bodies.length = 2;
  Object.assign(p, { x: 7.3, y: K.moon, vx: 0, vy: 0 });
  Object.assign(b, { x: -7.3, y: K.moon - 4, vx: 0, vy: 6 });
  assert.ok(approach(p, b) > 0 && approach(p, b) < Infinity);
  step(s, [["d", 200, 490]]);
  assert.ok(!s.grip && !s.over);
  while (s.tick < 60 && !s.over && !s.grip) step(s);
  assert.ok(s.grip && Math.hypot(wrap(p.x - b.x), p.y - b.y) <= K.reach);
  step(s, [["c", 200, 490]]);
  assert.equal(s.grip, null);
  assert.equal(s.finger, null);
});

test("the light passes through two unlinked divers. They cannot meet for the first time inside", () => {
  const s = ocean(4), [p, b] = s.bodies;
  s.bodies.length = 2;
  Object.assign(p, { x: s.moon - .6, y: K.moon, vx: 0, vy: 0 });
  Object.assign(b, { x: s.moon + .6, y: K.moon, vx: 0, vy: 0 });
  step(s, [["d", 220, 400]]);
  assert.equal(s.over, false);
  assert.equal(s.grip, null);
  assert.equal(s.focus, null);
});

test("a hand on the far side of a solo moon crossing never lights, even before the rim", () => {
  for (const x of [0, 4]) {
    const s = ocean(5), [p, b] = s.bodies;
    s.awake = true; s.moon = 0; s.bodies.length = 2;
    Object.assign(p, { x, y: 27.2, vx: 0, vy: -4 });
    Object.assign(b, { x, y: 20.5, vx: 0, vy: 10 });
    step(s);
    assert.ok(!inMoon(s, p) && !inMoon(s, b) && approach(p, b) < Infinity);
    assert.equal(s.focus, x ? b.id : null);
    step(s, [["d", 205, 400]]);
    while (s.tick < 54 && !s.grip) step(s);
    assert.equal(!!s.grip, !!x);
  }
});

test("a brush between two ticks cannot be promised if the wave breaks first", () => {
  const s = ocean(5), [p, b] = s.bodies;
  s.awake = true; s.bodies.length = 2;
  Object.assign(p, { x: 0, y: 1.01, vx: 0, vy: -10 });
  Object.assign(b, { x: 3.46, y: 1.01, vx: -10, vy: -10 });
  step(s);
  assert.ok(approach(p, b) < Infinity);
  assert.equal(s.focus, null);
});

test("with two offers a press on either side picks that hand. A lone hand works from anywhere", () => {
  const s = ocean(5), [p, left, right] = s.bodies;
  s.bodies.length = 3; s.awake = true;
  Object.assign(left, { x: p.x - 1.3, y: p.y, vx: 0, vy: p.vy });
  Object.assign(right, { x: p.x + 1.7, y: p.y, vx: 0, vy: p.vy });
  step(s);
  for (const x of [60, 310]) {
    const both = structuredClone(s), one = structuredClone(s);
    one.bodies.length = 2; step(one);
    step(both, [["d", x, 400]]);
    step(one, [["d", x, 400]]);
    assert.equal(both.grip.id, x < 200 ? 1 : 2);
    assert.equal(one.grip.id, 1);
  }
});

test("lifting and pressing again between pictures cannot take the same departing hand twice", () => {
  for (const lift of ["u", "c"]) {
    const s = ocean(111);
    s.bodies.length = 2;
    step(s, [["d", 110, 426]]);
    assert.equal(s.grip.id, 1);
    step(s, [[lift, 110, 426], ["d", 204, 416]]);
    assert.equal(s.grip, null);
    assert.equal(s.finger.spent, false);
    assert.equal(s.catches, 1);
  }
});

test("a diver who reaches the end of a resting arm takes the lead", () => {
  const after = silk => {
    const s = ocean(23), [p, b] = s.bodies;
    s.bodies.length = 2;
    Object.assign(p, { x: 0, y: 9, vx: 0, vy: 3 });
    Object.assign(b, { x: 0, y: 11.45, vx: 0, vy: 7, silk });
    step(s, [["d", 140, 485]]);
    while (s.tick < 42) step(s);
    return p.vx;
  };
  assert.ok(Math.abs(after(2) - after(3)) > 4);
});

test("a rising hand reaches past a falling one. A reach waits for the promised hand", () => {
  const s = ocean(50), [p, down, up] = s.bodies;
  s.awake = true; s.focus = null; s.bodies.length = 3;
  Object.assign(p, { x: s.moon, y: 16, vx: 0, vy: 5 });
  Object.assign(down, { x: s.moon + 1, y: 17, vx: 0, vy: -3 });
  Object.assign(up, { x: s.moon + .8, y: 11, vx: 0, vy: 20 });
  assert.equal(course(s, down), "fall");
  assert.equal(course(s, up), "moon");
  assert.equal(course(s, { ...up, vy: 10 }), "rise");
  step(s);
  assert.equal(s.focus, up.id);
  step(s, [["d", 235, 400]]);
  assert.equal(s.grip, null);
  down.vy = 22;
  while (s.tick < 60 && !s.grip) step(s);
  assert.equal(s.grip.id, up.id);
});

test("gold leaves room for two chests and disappears when the recorded hand will let go too soon", () => {
  const s = ocean(61), [p, b] = s.bodies;
  s.awake = true; s.moon = 0; s.bodies.length = 2;
  Object.assign(p, { x: 0, y: 17, vx: 0, vy: 9 });
  Object.assign(b, { x: .6, y: 19.1, vx: 0, vy: 11 });
  assert.equal(course(s, b), "moon");
  p.x -= 2.9; b.x -= 2.9;
  assert.equal(course(s, b), "rise");
  // The aim is right again. The remaining third of a second is too short.
  p.x = 0; b.x = .6;
  s.grip = { id: 1, loaded: 10 };
  s.tick = 72;
  assert.equal(course(s, b), "rise");
});

test("pulling silk through empty air can turn a miss into a meeting, but buys no height", () => {
  const fly = drift => {
    const s = ocean(4), [p, b] = s.bodies;
    s.awake = true; s.focus = null; s.bodies.length = 2;
    Object.assign(p, { x: 0, y: 9, vx: 0, vy: 5 });
    Object.assign(b, { x: 3.7, y: 9, vx: 0, vy: 5 });
    step(s, [["d", 200, 420]]);
    step(s, [["m", 200 - drift, 420]]);
    while (s.tick < 135 && !s.grip) step(s);
    const t = K.step * s.tick;
    assert.ok(Math.abs(p.y - (9 + 5 * t - K.gravity * t * t / 2)) < 1e-8);
    return s.catches;
  };
  assert.equal(fly(0), 0);
  assert.equal(fly(38), 1);
});

test("a wide side sweep can pass a falling hand and open for the next one without lifting the thumb", () => {
  const s = ocean(11), [p, down, up] = s.bodies;
  s.awake = true; s.focus = null; s.bodies.length = 3;
  Object.assign(p, { x: 0, y: 10, vx: 0, vy: 4 });
  Object.assign(down, { x: .2, y: 14, vx: 0, vy: -15 });
  Object.assign(up, { x: 2, y: 3, vx: 0, vy: 17 });
  step(s, [["d", 200, 420]]);
  step(s, [["m", 126, 420]]);
  let passed = false;
  while (s.tick < 65) {
    if (approach(p, down) === 0) passed = true;
    assert.equal(s.grip, null);
    step(s);
  }
  assert.ok(passed && p.x > .8);
  step(s, [["m", 126, 451]]);
  while (s.tick < 100 && !s.grip) step(s);
  assert.equal(s.grip.id, up.id);
  assert.equal(s.finger.sx, s.finger.x);
});

test("two throws and an early reach carry both people through the rim. The packed finger does it again", async () => {
  const s = start(478912546, { shared: false }), log = [];
  const cast = { ...s.bodies[15] };
  const one = [[0, 0, 0], [20, -12, 100], [51, -12, 100]];
  const two = [[105, 0, 0], [149, 0, 0], [169, 9, 100], [181, 9, 100]];
  while (s.tick < 360 && !s.over) {
    const due = s.tick < 105 ? finger(s.tick, one) : s.tick === 219 ? [["d", 200, 480]] : finger(s.tick, two);
    for (const row of due) log.push([s.tick, ...row]);
    step(s, due);
  }
  assert.ok(s.over);
  assert.equal(s.catches, 3);
  assert.equal(s.splashes, 0);
  // One of the high house hands made this very second throw. It can be
  // anywhere in its arc, but the launch and every sample must be the same.
  const shot = s.flight, t = (shot.vy - cast.vy) / K.gravity;
  assert.ok(t > 0);
  assert.equal(cast.x, wrap(shot.x + cast.vx * t));
  assert.ok(Math.abs(cast.y - (shot.y + (shot.vy - K.gravity * t / 2) * t)) < 1e-10);
  assert.equal(cast.vx, shot.vx);
  assert.deepEqual(handOf(cast), shot.rows);
  const { game, replay } = await rulesOf("takeme");
  const tape = { seed: s.seed, tune: GAMES.takeme.tune({ s }), log: unpack(pack(log)), ticks: s.tick };
  assert.equal(replay(game, tape).record().mark, mark(look(s)));
  tape.log.pop(); // Fly through alone.
  assert.equal(replay(game, tape).s.won, false);
});

test("your echo repeats the real departure, hesitation, sweep and lift from this finger", async () => {
  const s = start(13), log = [];
  const trace = [[0, 0, 0], [8, -18, 34], [15, -18, 34], [23, 0, 100], [51, 0, 100]];
  let launch, axis, loaded, echo;
  while (s.tick < 1300 && !echo) {
    if (s.tick === 51) launch = { ...s.bodies[0] };
    const due = finger(s.tick, trace);
    for (const row of due) log.push([s.tick, ...row]);
    step(s, due);
    if (s.grip?.loaded >= 0 && !axis) {
      loaded = s.grip.loaded;
      axis = [-s.grip.nx, -s.grip.ny];
    }
    if (s.bodies.at(-1).hand) echo = s.bodies.at(-1);
  }
  assert.equal(s.splashes, 1);
  for (const key of ["x", "y", "vx", "vy"]) assert.equal(echo[key], launch[key]);
  const rows = handOf(echo);
  for (let t = loaded; t <= 51; t++) {
    const [[, u, v]] = finger(t - 1, trace);
    const x = (u - 200) * K.gain, y = (480 - v) * K.gain;
    const magnitude = Math.hypot(x, y), scale = Math.max(0, magnitude - K.slack) / magnitude;
    const pull = stroke(rows, t - loaded, ...axis);
    assert.ok(Math.hypot(pull.x - x * scale, pull.y - y * scale) < 1e-10);
  }
  assert.equal(stroke(rows, 52 - loaded, ...axis), null);
  const { game, replay } = await rulesOf("takeme");
  const tape = { seed: s.seed, tune: GAMES.takeme.tune({ s }), log: unpack(pack(log)), ticks: s.tick };
  assert.equal(replay(game, tape).record().mark, mark(look(s)));
});

test("a familiar throw can send you past the moon on the way back. The same launch with a house hand cannot", () => {
  const s = start(13, { shared: false }), cast = [[0, 0, 0], [20, 19, 100], [51, 19, 100]];
  while (s.tick < 950 && !s.bodies.at(-1).hand) step(s, finger(s.tick, cast));
  const last = s.bodies.at(-1);
  assert.ok(last.hand && (s.focus === last.id || s.other === last.id));
  const second = [[30, 40, 0], [42, 40, 20], [100, 40, 20]];
  const ride = hand => {
    const other = structuredClone(s), p = other.bodies[0];
    other.bodies.at(-1).hand = hand;
    let caught = false;
    for (let t = 0; t < 120; t++) {
      step(other, finger(t, second));
      if (other.grip?.id === last.id) caught = true;
    }
    assert.ok(caught);
    return p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity);
  };
  assert.ok(ride(last.hand) > 28);
  for (const h of HOUSE.slice(1)) assert.ok(ride(h) < 20);
});
