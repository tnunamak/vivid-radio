import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { altitude } from "./meeting.mjs";
import { company, course, crest, K, ocean, start, step, wrap } from "./rules.mjs";
import { choreography } from "./motion.mjs";
import { lens } from "./lens.mjs";
import { aim, pose } from "./divers.mjs";
import { surface, water } from "./water.mjs";
import { gesture, leap, lesson, timing } from "./signals.mjs";
import { arc } from "./spray.mjs";
import { swells } from "./tide.mjs";
import { random, tenth } from "../../kit/run.mjs";

test("a star's flight through the sky passes through the recorded position at the recorded speed", () => {
  const launches = new Set();
  for (const b of company) {
    const [base, span, height, frequency] = new Float32Array(arc(b));
    const duration = K.step * 120 / frequency;
    const f = .5 - b.vy / (K.gravity * duration);
    assert.ok(f > 0 && f < 1);
    assert.ok(Math.abs(b.x - (base + span * f)) < .00001);
    assert.ok(Math.abs(b.y - height * 4 * f * (1 - f)) < .00001);
    assert.ok(Math.abs(b.vx - span / duration) < .00001);
    assert.ok(Math.abs(b.vy - height * 4 * (1 - 2 * f) / duration) < .00001);
    launches.add(Math.round(span * 10));
  }
  assert.ok(launches.size >= 5);
});

test("tall barrels and low breaking lips change places across seeds", () => {
  const shapes = [];
  for (let seed = 1; seed <= 16; seed++) {
    const v = lens(start(seed), 400, 731);
    const { near, far } = swells(v, 0, random(seed)() * 6.28, 0, 0);
    assert.ok(near.form[2] > 0 && far.form[2] < 0);
    shapes.push([near.form[3] / near.form[2], -far.form[3] / far.form[2], near.form[3] / far.form[3]]);
  }
  for (let i = 0; i < 3; i++) {
    const values = shapes.map(shape => shape[i]);
    assert.ok(Math.max(...values) - Math.min(...values) > .22);
  }
});

test("copying the opening dot makes a full throw, even a little off beat and to either side", () => {
  for (const seed of [13, 775817830]) for (const pace of [.82, 1, 1.22]) for (const offset of [-14, 0, 16]) {
    for (const depth of [.77, 1, 1.15]) for (const rate of [30, 60]) {
      const s = start(seed), interval = 120 / rate;
      while (s.tick < 120) {
        if (s.tick % interval) { step(s); continue; }
        const { down, distance, across } = lesson(s.tick / 120 * pace, s.moon);
        step(s, [[!s.tick ? "d" : down ? "m" : "u", 240 + across + distance * offset / 100, 395 + depth * distance]]);
        if (!down) break;
      }
      const [p] = s.bodies;
      assert.equal(s.events.find(e => e.kind === "release")?.who, "you");
      const peak = p.y + p.vy ** 2 / (2 * K.gravity);
      assert.ok(p.vy > 0 && peak > 5 && peak < 11);
    }
  }
});

test("the recorded opening on each side wins with its aimed rebound and misses with the wrong pull", () => {
  const run = (seed, factor) => {
    const s = start(seed, { shared: false });
    const rebound = s.bodies.at(-1);
    let lit, press, released;
    while (!s.over && s.tick < 400) {
      const t = s.tick, rows = [];
      if (!released && !(t % 2)) {
        const { distance, across } = lesson(t / 120, s.moon);
        const down = t < (s.moon < 0 ? 54 : 62);
        rows.push([!t ? "d" : down ? "m" : "u", tenth(240 + factor * across), tenth(421 + distance)]);
        if (!down) released = t;
      }
      if (released && !s.grip && !lit && !(t % 3) &&
          (s.focus === rebound.id || s.other === rebound.id) && course(s, rebound) === "moon") {
        lit = t;
        press = wrap(rebound.x - s.bodies[0].x) < 0 ? 153 : 247;
      }
      if (lit && t === lit + 30) rows.push(["d", press, 421]);
      step(s, rows);
    }
    return { lit, s, rebound };
  };
  for (const [seed, side] of [[2, -1], [775817830, 1]]) {
    const { lit, s, rebound } = run(seed, 1);
    assert.equal(Math.sign(s.moon), side);
    assert.ok(rebound.wet > 0 && rebound.wet < lit);
    assert.equal(s.grip.id, rebound.id);
    assert.equal(s.catches, 2);
    assert.equal(s.winner, 0);
    assert.equal(run(seed, 0).lit, undefined);
    assert.equal(run(seed, -1).s.winner, null);
  }
});

// Made-up pulls: straight down by 100 to 200 points within .1 to .3 s, and then the thumb stays where it is.
function swings(seed, look) {
  const s = start(seed * 7919 + 11, { level: 1 + seed % 3 }), far = 100 + seed * 37 % 100, took = 12 + seed * 13 % 24, wait = seed * 7 % 30;
  step(s, [["d", 200, 400]]);
  for (let n = 0; n < 4 && !s.over && s.tick < 2400;) {
    if (!s.grip || course(s, s.bodies[s.grip.id]) === "moon") { step(s); continue; }
    const from = s.tick, swing = [];
    while (s.grip && !s.over) {
      const t = s.tick - from - wait;
      step(s, t >= 0 && t <= took ? [["m", 200, 400 + far * t / took]] : []);
      if (s.grip) { const p = s.bodies[0]; swing.push({ height: p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity), ...look(s) }); }
    }
    n++; if (s.finger) step(s, [["u", 200, 400 + far]]);
    for (let i = 0; i < 30; i++) step(s);
    step(s, [["d", 200, 400]]);
    if (swing.length) swings.all.push(swing);
  }
}

test("the leap turns gold just before the moment that carries highest, and has been climbing there before", () => {
  swings.all = []; for (let seed = 1; seed <= 60; seed++) swings(seed, s => ({ now: timing(s) }));
  const matter = swings.all.filter(w => Math.max(...w.map(q => q.height)) - w.at(-1).height > 3), told = matter.filter(w => w.some(q => q.now?.ripe));
  assert.ok(matter.length > 60 && told.length >= matter.length * .75, told.length + " of " + matter.length + " swings that waiting would spoil say so");
  const early = told.map(w => { const heights = w.map(q => q.height); return heights.indexOf(Math.max(...heights)) - w.findIndex(q => q.now?.ripe); });
  assert.ok(early.filter(n => n >= 4 && n <= 12).length >= early.length * .9, "ticks from gold to the best moment: " + early);
  const ahead = told.map(w => { const gold = w.findIndex(q => q.now?.ripe); return w.slice(0, gold).filter(q => q.now).length; });
  assert.ok(ahead.filter(n => n >= 18).length >= ahead.length * .8, "too sudden for a thumb");
});

test("the way of the leap stays in the picture and never jumps to its other side, however far it carries", () => {
  let far = 0;
  for (const [w, h] of [[360, 640], [400, 760]]) for (let seed = 1; seed <= 16; seed++) {
    const s = start(seed, { level: 1 + seed % 6 }); let from = 0, side = seed % 2 ? 1 : -1;
    while (!s.over && s.tick < 2400) {
      const t = s.tick - from, all = [], discs = [], lines = [], lift = s.finger && !s.grip && s.finger.spent || s.grip && t > 95;
      step(s, !s.finger ? t > 12 ? [["d", 200, 400]] : [] : lift ? [["u", 200, 530]] : s.grip && t > 36 && t <= 66 ? [["m", 200 + side * 70 * (t - 36) / 30, 400 + 130 * (t - 36) / 30]] : []);
      if (lift || s.events.some(e => e.kind === "catch")) from = s.tick; if (lift) side = -side;
      leap({ disc: (x, y, r, c) => { all.push([x, y]); if (c !== 0x131738) discs.push(x); }, line: (x, y, u, v, k, c) => lines.push([y, v, c]), tri() {} }, s, lens(s, w, h));
      if (!all.length) continue;
      if (Math.abs(s.bodies[0].vx) * s.bodies[0].vy / K.gravity > K.width / 2) far++;
      assert.ok(all.every(([x, y]) => x > 0 && x < w && y > 0 && y < h), "out of the picture, seed " + seed);
      assert.ok(discs.every((x, i) => !i || Math.abs(x - discs[i - 1]) < w / 4), "a jump, seed " + seed);
      if (timing(s)?.ripe) assert.ok(Math.abs(all.at(-1)[1] - lines.find(l => l[2] === 0xffd45a && l[0] === l[1])[0]) < 8);
    }
  }
  assert.ok(far > 20, far + " pictures of a leap behind the world");
});

test("looking ahead changes nothing in the race", () => {
  const s = start(7920, { level: 1 }); let looks = 0;
  for (let t = 0; t < 400; t++) { step(s, !t ? [["d", 200, 400]] : t > 40 && t < 70 ? [["m", 200, 400 + (t - 40) * 4]] : []); const before = structuredClone(s); if (crest(s)) looks++; assert.deepEqual(s, before); }
  assert.ok(looks > 100);
});

test("the leap is only drawn for a real pull, never when holding on is right, and its end is on the line when it is gold", () => {
  const s = start(7920, { level: 1 }), v = () => lens(s, 400, 760), drawn = () => { const discs = [], lines = []; leap({ disc: (x, y, r, c) => discs.push({ x, y, c }), line: (x, y, u, w, k, c) => lines.push({ x, y, u, w, c }), tri() {} }, s, v()); return { discs, lines }; };
  let gold = 0, pale = 0;
  for (let t = 0; t < 200 && (!t || s.grip); t++) {
    step(s, !t ? [["d", 200, 400]] : t > 40 && t <= 72 ? [["m", 200, 400 + (t - 40) * 4]] : []);
    const { discs, lines } = drawn(); if (t <= 40) assert.equal(discs.length, 0, "a thumb that only holds on is told to let go");
    if (!discs.length) continue;
    const end = discs.at(-1), goal = lines.find(l => l.c === 0xffd45a && l.y === l.w).y, ripe = timing(s).ripe;
    if (ripe) { gold++; assert.equal(end.c, 0xffd45a); assert.ok(Math.abs(end.y - goal) < 6, end.y + " is not on the line at " + goal); } else { pale++; assert.ok(end.y > goal - 1); }
  }
  assert.ok(gold > 3 && pale > 10);
  const q = start(5); step(q, [["d", 200, 420]]); const [p, b] = q.bodies, height = altitude(q);
  Object.assign(p, { x: q.moon, y: height - 5, vx: 0, vy: 17 }); Object.assign(b, { x: q.moon, y: height - 4, vx: 0, vy: 7 });
  q.grip = { ...q.grip, id: b.id, loaded: q.tick, pull: 4 }; assert.equal(course(q, b), "moon"); assert.equal(timing(q), null);
});

test("the moment to let go is a change of shape, so that it is seen on a golden moon too: dark rims, a dark plate, a star and a ring that runs out", () => {
  const DARK = 0x131738, race = calm => {
    const s = start(7920, { level: 1 }), all = []; let since = null;
    for (let t = 0; t < 200 && (!t || s.grip); t++) {
      step(s, !t ? [["d", 200, 400]] : t > 40 && t <= 72 ? [["m", 200, 400 + (t - 40) * 4]] : []); const discs = [], lines = [], stars = [];
      since = leap({ disc: (x, y, r, c, a) => discs.push({ x, y, r, c, a }), line: (x, y, u, w, k, c) => lines.push({ x, y, c }), tri: (...a) => stars.push(a) }, s, lens(s, 400, 760), since, calm); if (!discs.length) { assert.equal(since, null); continue; }
      const end = discs.at(-1), rims = discs.filter(d => d.c === DARK), points = discs.filter(d => d.c !== DARK), far = Math.max(...lines.filter(l => l.c === 0xfffdf0).map(l => Math.hypot(l.x - end.x, l.y - end.y)), 0);
      all.push({ ripe: timing(s).ripe, since, tick: s.tick, plate: Math.max(...rims.map(d => d.r)), rim: Math.min(...rims.map(d => d.r)) / points[0].r, far });
    }
    return all;
  };
  for (const calm of [false, true]) {
    const all = race(calm), pale = all.filter(q => !q.ripe), gold = all.filter(q => q.ripe); assert.ok(pale.length > 10 && gold.length > 6, pale.length + " and " + gold.length);
    for (const q of pale) assert.ok(q.since === null && q.plate < 5 && !q.far); for (const q of gold) assert.ok(q.since === gold[0].tick && q.plate >= 20 && q.rim >= 2, JSON.stringify(q));
    const ring = gold.map(q => q.far); if (calm) assert.ok(ring.every(r => !r), "it moves on a calm phone"); else { assert.ok(ring[0] > 15 && ring[0] < 30 && ring.at(-1) > ring[0] + 10, "" + ring); }
  }
});

test("the whole moon is in the opening picture and the nearest two metres stay undistorted", () => {
  for (const [w, h] of [[400, 600], [400, 930], [1080, 600]]) {
    for (const level of [1, 2, 3, 5, 18]) for (const seed of [2, 7, 13, 49, 607, 775817830]) {
      const s = start(seed, { level }), p = s.bodies[0], { moon } = lens(s, w, h);
      assert.equal(Math.sign(moon.x - w / 2), Math.sign(s.moon));
      assert.ok(moon.x - moon.r > 0 && moon.x + moon.r < w && moon.y - moon.r > 0);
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
  Object.assign(s.bodies[0], { x: s.moon - 1, y: altitude(s) });
  Object.assign(s.bodies[1], { x: s.moon + 1, y: altitude(s) });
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

test("a possible next hand reaches up, but it stays blue until we can actually take it", () => {
  const s = ocean(33), [p, held, next, gone] = s.bodies, group = choreography();
  s.bodies.length = 4;
  Object.assign(p, { x: 0, y: 14, vx: 0, vy: 6 });
  Object.assign(held, { x: 1.6, y: 14, vx: 0, vy: 6 });
  Object.assign(next, { x: -1.35, y: 4, vx: 0, vy: 20 });
  Object.assign(gone, { x: -1.35, y: 4, vx: 0, vy: -1 });
  group.reset(s);
  while (s.tick < 22) {
    step(s, s.tick ? [] : [["d", 90, 450]]);
    group.tick(s);
  }
  assert.equal(s.grip.id, held.id);
  assert.equal(s.other, null);
  assert.ok(group.dancers[next.id].early > .9);
  assert.ok(group.dancers[next.id].light < .17);
  assert.equal(group.dancers[gone.id].light, 0);
  const view = lens(s, 400, 731, 0, group.camera);
  const hero = pose(s, view, group.dancers[0], 0);
  const d = pose(s, view, group.dancers[next.id], 0);
  aim(s, d, hero);
  assert.ok(d.p.y < view.h - 75 && d.hand.y < d.p.y - .72 * d.k);
  step(s, [["u", 90, 450]]);
  group.tick(s);
  assert.equal(group.dancers[held.id].early, 0);
  assert.equal(s.focus, null);
  while (s.tick < 60 && !s.focus) { step(s); group.tick(s); }
  assert.equal(s.focus, next.id);
  for (let i = 0; i < 8; i++) { step(s); group.tick(s); }
  assert.ok(group.dancers[next.id].light > .86);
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
    assert.ok(after > .09 && group.camera.rush < after / 2);
  }
});

test("the next hand stays in motion through the edge of the close view", () => {
  const s = start(82);
  s.bodies[0].y = 14;
  for (const close of [0, .55, 1]) {
    const v = lens(s, 400, 731, 0, { x: 0, y: 0, close });
    for (const side of [-1, 1]) {
      let previous = 0, velocity = 1;
      for (let j = 1; j <= 1250; j++) {
        const d = j / 50, point = v.project(v.eyeX, v.eyeY + d * side);
        const h = side * (v.y - point.y) / v.scale;
        assert.ok(h > previous);
        if (d < K.arm) assert.ok(Math.abs(d - h) < 1e-9);
        const speed = (h - previous) * 50;
        assert.ok(Math.abs(speed - velocity) < .05);
        velocity = speed;
        previous = h;
      }
    }
  }
});

test("a diver lands over the hollow they made, even when the sea is far below the clasp", () => {
  const s = start(10), p = s.bodies[0];
  const noop = () => {};
  const sea = water({ createTexture: noop, activeTexture: noop, bindTexture: noop, texImage2D: noop, texParameteri: noop });
  function edge(v) {
    const out = [];
    sea.edge({ quad: (x, y) => out.push({ x, y }), line: noop, vertex: noop, tri: noop }, v, .7);
    return out;
  }
  for (const y of [3.4, 9, 21, 28]) for (const close of [0, 1]) {
    p.x = 7; p.y = y;
    const v = lens(s, 400, 731, 0, { x: .4, y: 0, close });
    for (const dx of [-2.4, 1.5, 2.7]) {
      const x = wrap(p.x + dx), where = v.project(x, 0);
      sea.reset();
      const still = edge(v);
      sea.tick({ events: [{ kind: "splash", id: 2, x, impact: 21 }] });
      const dents = edge(v).map((q, i) => ({ x: q.x, depth: q.y - still[i].y }));
      const trough = dents.reduce((a, b) => a.depth > b.depth ? a : b);
      assert.ok(trough.depth > .8 && Math.abs(where.x - trough.x) < 5);
    }
  }
});

test("a tap or a forgotten finger gets one more wordless lesson, a real throw clears the view, and a thumb that is down keeps its ring", () => {
  for (const style of ["tap", "hold", "throw"]) for (const shared of [2, 3]) {
    const s = start(94701, { shared }), group = choreography();
    group.reset(s);
    let released, repeated = 0, repeatedLater = 0, asked = 0;
    const g = { disc() {}, line(x, y, u, v, w, c, a) { if (a > .1) { strokes++; if (w === 1.9) lift = true; } } }; // The sign to lift is drawn in lines of its own width.
    let strokes = 0, lift = false;
    while (s.tick < 1320 && !s.over) {
      const n = s.tick;
      const due = !n ? [["d", 200, 430]] : style === "tap" && n === 9 ? [["u", 200, 430]]
        : style === "throw" && n <= 20 ? [["m", 200, 430 + n * 5]]
        : style === "throw" && n === 52 ? [["u", 200, 530]] : [];
      step(s, due);
      group.tick(s);
      if (s.events.some(e => e.kind === "release")) released = s.tick;
      if (!released) continue;
      strokes = 0; lift = false;
      const v = lens(s, 400, 731);
      gesture(g, s, v, { m: group.dancers[0] }, s.tick / 120, false);
      if (lift && n >= released + 60) asked++;
      if (strokes && n < released + 380) repeated++;
      if (strokes && n > 1200) repeatedLater++;
    }
    assert.ok(released);
    if (style === "throw") assert.equal(repeated, 0);
    else assert.ok(repeated >= 30);
    if (style === "hold") assert.ok(asked > 30, "nobody says how a thumb that lies still goes on");
    if (style === "hold" && shared === 3) assert.ok(repeatedLater > 100, "a thumb that can go on looks dead"); else assert.equal(repeatedLater, 0);
  }
});

test("the folded clasp swings round the two faces without changing sides in a single frame", () => {
  const s = start(33), [p, other] = s.bodies, group = choreography();
  p.y = 10;
  other.x = p.x;
  s.awake = true;
  s.grip = { id: other.id };
  group.reset(s);
  group.dancers[0].angle = 0;
  group.dancers[1].angle = Math.PI;
  const v = lens(s, 400, 731);
  let previous;
  for (let t = -120; t <= 120; t++) {
    other.y = p.y + t * .02;
    const [a, b] = group.dancers.slice(0, 2).map(m => pose(s, v, m, 0));
    aim(s, a, b); aim(s, b, a);
    assert.deepEqual(a.hand, b.hand);
    const { x, y } = a.hand;
    if (previous) assert.ok(Math.hypot(x - previous.x, y - previous.y) < v.scale * .032);
    if (t === 31) assert.ok(Math.abs(x - a.p.x) > v.scale * .38);
    if (Math.abs(t) >= 90) assert.equal(x, a.p.x);
    previous = a.hand;
  }
});

test("the edge of the water dims before it crosses the controls", () => {
  const noop = () => {};
  const sea = water({ createTexture: noop, activeTexture: noop, bindTexture: noop, texImage2D: noop, texParameteri: noop });
  const measure = water => {
    let peak = 0, bright = 0, length = 0;
    const g = {
      line(x, y, u, v, w, c, a) {
        peak = Math.max(peak, a);
        if (a > .35 && w >= 1) bright += u - x;
        length += Math.abs(u - x);
      },
      quad: noop, vertex: noop, tri: noop,
    };
    sea.edge(g, { ...lens(start(81), 400, 731), water }, .687);
    return { peak, bright, length };
  };
  const rim = measure(731 - 48), surface = measure(731 - 132);
  assert.ok(rim.peak < .2, "a crest shines behind the controls");
  assert.ok(surface.peak > .5 && surface.length >= 390, "the whole water surface disappeared");
  assert.ok(surface.bright < 300, "a bright line cuts the picture from side to side");
});

test("you can see where your own hand returns while there is time to sail to it", async () => {
  const { returning, place } = await import("./wake.mjs");
  const s = start(1032642607), p = s.bodies[0], group = choreography();
  group.reset(s);
  let first, landing, launch, marked = 0, closest = 0;
  while (s.tick < 900 && !s.bodies.at(-1).hand) {
    const n = s.tick;
    const due = n === 0 ? [["d", 200, 480]] : n <= 20 && !(n % 2) ? [["m", 200 + n * .4, 480 + n * 5]]
      : n === 51 ? [["u", 208, 580]] : [];
    step(s, due);
    group.tick(s);
    if (s.flight) launch = s.flight;
    if (s.splashes && !landing) landing = s.tick;
    if (p.vy > 0 && !s.splashes) assert.equal(returning(s), null);
    const record = returning(s);
    if (!record) continue;
    first ??= s.tick;
    assert.equal(record.rows, launch.rows);
    assert.equal(record.x, launch.x);
    assert.equal(record.y, launch.y);
    for (const h of [600, 731, 930]) {
      const v = lens(s, 400, h, 0, group.camera), q = place(v, record);
      assert.ok(q.x >= 23 && q.x <= v.w - 23 && q.y >= 23 && q.y <= h - 76);
      const exact = v.project(launch.x, launch.y);
      if (q.inside) { assert.equal(q.x, exact.x); assert.equal(q.y, exact.y); closest++; }
    }
    marked++;
  }
  assert.ok(first > 0 && landing - first >= 220);
  assert.ok(marked >= 260 && closest > 90);
  assert.equal(returning(s), null);
  const echo = s.bodies.at(-1);
  assert.ok(echo.hand && echo.x === launch.x && echo.y === launch.y);
  assert.deepEqual([echo.vx, echo.vy], [launch.vx, launch.vy]);
});
