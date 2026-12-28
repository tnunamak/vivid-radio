import assert from "node:assert/strict";
import test from "node:test";
import { altitude } from "./meeting.mjs";
import { K, wrap, start, step } from "./rules.mjs";
import { lens, pairLens } from "./lens.mjs";
import { choreography } from "./motion.mjs";
import { arrange, forward, rivals } from "./pairs.mjs";
import { foreground } from "./picture.mjs";
import { teamColour } from "./moon.mjs";

const screens = [[400, 600], [400, 760], [400, 930], [968, 600]];

test("the winning bid has a continuous coloured thread all the way to the moon", () => {
  const s = start(1, { level: 18 });
  step(s, [["d", 165, 450], ["u", 165, 450]]);
  while (!s.over && !s.contest?.goal && s.tick < 4000) step(s);
  const t = s.contest, group = choreography();
  assert.ok(t?.goal);
  group.reset(s);
  const colour = teamColour(s.bodies[t.by].badge);
  // Red has not let go of the previous diver yet. Both hands at the
  // other end of the thread must still be visible against the moon.
  s.focus = s.bodies.find(b => b.id && b.id !== t.id && !b.badge && b.link == null).id;
  s.other = null;
  s.grip = { id: s.focus };
  for (const [w, h] of screens) {
    const v = lens(s, w, h), people = arrange(s, v, group.dancers, 0), strokes = [], silk = [];
    rivals({ alpha() {}, tri() {}, disc() {}, quad(...p) { silk.push(p[8]); },
      line(x, y, u, z, width, c) {
        if (c === colour && width >= 1.5) strokes.push({ x, y, u, z });
      },
    }, s, v, people, 0);
    const { x, y, r } = v.moon;
    assert.ok(people[t.id].reaching && silk.includes(people[t.id].c.silk));
    assert.ok(strokes.some(p => Math.abs(Math.hypot(p.u - x, p.z - y) - r) < .01));
    for (const id of [t.by, t.id]) {
      const q = people[id].p;
      assert.ok(q.x > 0 && q.x < w && q.y > 0 && q.y < h);
    }
  }
});

test("hands that decide the race far away come forward above the water, near ones stay in place", () => {
  const s = start(11), [me, p, b] = s.bodies;
  for (const [w, h] of screens) for (const y of [3, 9, 21]) for (const dx of [-5, 0, 5]) {
    Object.assign(me, { x: 0, y });
    const v = lens(s, w, h);
    for (const [away, near] of [[8, false], [1.5, true]]) {
      const to = y > 12 ? y - away : y + away;
      Object.assign(p, { x: near ? 0 : dx - 1, y: to });
      Object.assign(b, { x: near ? .8 : dx + 1, y: to + .5 });
      const { project } = pairLens(v, p, b), seen = forward(s, v, p, b, project);
      for (const d of [p, b]) {
        const q = seen(d.x, d.y);
        if (near) assert.deepEqual(q, project(d.x, d.y));
        else {
          assert.ok(q.k > .5 * v.scale, "large enough to read");
          assert.ok(q.x > 0 && q.x < w && q.y > 60 && q.y < Math.min(v.horizon, v.water));
        }
      }
    }
  }
});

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
    p.y = altitude(s) + 5.09 * Math.sin(angle);
    const v = lens(s, w, h, 0, { close: .94, x: .54, y: -.72 }), raw = v.project(s.moon, altitude(s));
    assert.equal(v.moon.x, raw.x);
    assert.equal(v.moon.r, raw.k * K.radius);
  }
});

test("the setting disc stays with its real rim and leaves older recordings alone", () => {
  for (const [level, tick, y] of [[1, 4200, 12], [1, 7800, 12], [5, 7368, 21], [18, 6354, 24], [18, 8154, 18], [18, 10000, 12]]) {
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

test("three pairs fade behind Red and two offered racers still leave Red in front", () => {
  const s = start(171, { level: 18 }), group = choreography();
  const [red] = s.bodies;
  for (const r of s.crew) {
    Object.assign(s.bodies[r.id], { x: red.x, y: red.y });
    Object.assign(s.bodies[r.grip.id], { x: red.x + .4, y: red.y + 2.2 });
  }
  group.reset(s);
  const v = lens(s, 400, 720), people = arrange(s, v, group.dancers, 0);
  const paint = [], coats = people.map(d => d.c.silk);
  let opacity = 1;
  const ink = {
    line() {}, tri() {}, disc() {}, alpha(a) { opacity = a; },
    quad(...p) { if (coats.includes(p[8])) paint.push({ silk: p[8], opacity }); },
  };
  rivals(ink, s, v, people, 0);
  for (const r of s.crew) assert.ok(paint.find(q => q.silk === coats[r.id])?.opacity < .32);
  for (const r of s.crew) {
    s.bodies[r.grip.id].link = s.bodies[r.id].link = null;
    r.grip = null;
  }
  s.focus = s.crew[0].id; s.other = s.crew[1].id;
  paint.length = 0;
  foreground(ink, s, v, arrange(s, v, group.dancers, 0), 0);
  for (const i of [s.focus, s.other]) assert.ok(paint.some(q => q.silk === coats[i]));
  assert.equal(paint.at(-1).silk, coats[0]);
});
