import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./rules.mjs";
import { frame, project, nearestLip } from "./camera.mjs";
import { arrival } from "./arrival.mjs";
import { motion } from "./view.mjs";
import { shoreline } from "./coast.mjs";
import { forest, stands, visible } from "./kelp.mjs";
import { migration, crossing } from "./migration.mjs";
import { marks } from "./depth.mjs";

function look(s, t, w = 448, h = 819) {
  return arrival(frame(s, w, h, 30 + t, t, false, 0), s);
}

test("a caught curl jumps up the glass, reduced motion keeps the eye steady", () => {
  const s = start(414, { height: 78 });
  s.tick = 830;
  const eye = (kick, calm) => {
    s.rings[0].kick = kick;
    return frame(s, 448, 819, 8, 0, calm, 0);
  };
  const still = eye(0, false), leap = eye(7, false);
  assert.ok((still.centre - leap.centre) * leap.tall > 45);
  assert.ok(leap.eye > still.eye);
  assert.equal(leap.surge, 1);
  const quiet = eye(0, true), fast = eye(7, true);
  assert.equal(quiet.centre, fast.centre);
  assert.equal(quiet.eye, fast.eye);
  assert.equal(fast.surge, 1);
});

test("daylight expands with the nearer centre and rushes up in the last exchange", () => {
  const s = start(15, { height: 80 });
  s.tick = 404;
  function closing(left) {
    s.rings[0].h = s.height - left;
    s.rings[1].h = s.rings[0].h - 1;
    return look(s, 0);
  }
  const deep = closing(70), shallow = closing(14), approach = closing(4), surface = closing(.002);
  assert.ok(deep.window < shallow.window && shallow.window < approach.window);
  assert.ok(surface.window - approach.window > shallow.window - deep.window);
  assert.ok(deep.centre > approach.centre && surface.centre < approach.centre);
  assert.equal(surface.splashes.length, 0);
  assert.equal(surface.impacts[0].age < 0, true);
  assert.equal(surface.impacts[1].age < surface.impacts[0].age, true);
});

test("the first splash sits on the winning rim and the other one follows, without changing the result", () => {
  for (const winner of [0, 1, -1]) {
    const s = start(219, { height: 73 });
    s.tick = 5510; s.winner = winner; s.over = true;
    const side = +(winner === 1), other = 1 - side;
    s.finish = { time: s.tick / 120, margin: winner < 0 ? 0 : .25 };
    s.rings[side].h = s.height;
    s.rings[other].h = s.height - s.finish.margin;
    s.rings[other].dh = 1.25; s.rings[side].dh = 2.2;
    const exact = structuredClone(s);
    for (const [w, h] of [[448, 819], [840, 405]]) {
      const contact = look(s, 0, w, h), start = look(s, .1, w, h), both = look(s, .27, w, h), clear = look(s, 4, w, h);
      const p = project(contact, s.rings[side].x, s.rings[side].h, 0);
      assert.equal(contact.first.side, side);
      assert.ok(Math.abs(contact.first.x * contact.unit + w / 2 - p.x) < 1e-7);
      assert.ok(Math.abs(contact.first.y * contact.unit - (h / 2 - p.y)) < 1e-7);
      assert.equal(contact.rings[side].glass, 1);
      assert.ok(start.rings[side].glass < contact.rings[side].glass);
      assert.equal(contact.splashes.length, winner < 0 ? 2 : 1);
      if (winner >= 0) {
        assert.equal(start.rings[other].glass, 1);
        assert.equal(start.rings[other].h, s.height - .125);
        assert.equal(start.splashes.length, 1);
        assert.equal(start.splashes[0].side, winner);
      }
      assert.equal(both.splashes.length, 2);
      assert.equal(both.rings[other].h, s.height);
      assert.equal(clear.splashes.length, 0);
      assert.ok(clear.rings.every(r => r.glass === 0));
    }
    assert.deepEqual(s, exact);
  }
});

test("the islands and rooted stands change their shapes from one crossing to the next", () => {
  const coast = shoreline(345665), grove = forest(345665, 78);
  assert.deepEqual(coast, shoreline(345665));
  assert.deepEqual(grove, forest(345665, 78));
  const forms = new Set(), outlines = new Set();
  for (let seed = 6; seed < 22; seed++) {
    const plants = forest(seed, 75), island = shoreline(seed);
    const stands = [0, 0, 0, 0, 0, 0];
    for (const p of plants) {
      assert.ok(p.length > 0 && p.count >= 1 && p.high + p.length <= 69.001);
      assert.ok(p.z < -1 && Math.abs(p.root) > 1.4);
      stands[Math.max(0, Math.min(2, Math.floor(p.high / 24))) + +(p.root > 0) * 3]++;
    }
    assert.ok(stands[0] > 0 && stands[3] > 0);
    forms.add(stands.join(" "));
    const ridge = [];
    for (let i = 0; i < island.length; i += 256) ridge.push(Math.round(island[i] / 48));
    outlines.add(ridge.join(" "));
  }
  assert.ok(forms.size > 12);
  assert.ok(outlines.size > 12);
});

test("a touch from anywhere dimples the nearest part of the moving ring", () => {
  for (const [w, h] of [[448, 819], [719, 385], [332, 629]]) {
    for (const tilt of [-.59, .07, .53]) {
      const s = start(30);
      s.tick = 521;
      Object.assign(s.rings[0], { x: -.57, h: 28, r: .83, a: tilt });
      Object.assign(s.rings[1], { x: .65, h: 29.2, r: 1.03, a: -.21 });
      const f = look(s, 0, w, h), r = f.rings[0];
      const rim = q => project(f, r.x + Math.cos(r.a) * r.r * Math.cos(q),
        r.h - Math.sin(r.a) * r.r * Math.cos(q), r.r * Math.sin(q));
      for (const [x, y] of [[306, 380], [122, 450], [209, 544], [211, 148], [174, 345], [311, 672]]) {
        const px = w * .5 + (x - 200) * f.unit / 400, py = h * .5 + (y - 380) * f.unit / 400;
        const distance = q => Math.hypot(rim(q).x - px, rim(q).y - py);
        const expected = Math.min(...Array.from({ length: 240 }, (_, j) => distance(Math.PI * j / 120)));
        const actual = distance(nearestLip(f, { x, y }));
        assert.ok(actual < expected + .3, JSON.stringify({ x, y, w, h, tilt, actual, expected }));
      }
    }
  }
});

test("the pod changes size, direction and depth and passes the course before the surface", () => {
  const count = new Set(), direction = new Set(), depths = new Set();
  for (let seed = 27; seed < 49; seed++) {
    const s = start(seed), pod = migration(s);
    count.add(pod.length); direction.add(pod[0].side); depths.add(Math.round(pod[0].top));
    assert.deepEqual(pod, migration(s));
    for (const p of pod) {
      if (p.calf) assert.ok(p.size < pod[0].size * .67);
      assert.ok(p.top < s.height - 7.99);
      const track = [];
      for (let h = 0; h <= s.height; h += .43) {
        s.rings[0].h = s.rings[1].h = h;
        const f = frame(s, 448, 819, h * .61, 0, false, 0);
        crossing((...q) => track.push(q), p, f);
      }
      assert.ok(track.length > 18);
      assert.ok(track.some(([x, y]) => Math.abs(x) < .29 && y > -.07));
      assert.ok(Math.sign(track.at(-1)[0] - track[0][0]) === p.side);
      assert.ok(track.every(q => q.every(Number.isFinite)));
      // The forward axis faces the crossing. A leftward turn must not
      // send the back underneath the belly.
      for (const [,,, roll, yaw, pitch] of track) {
        const forward = Math.cos(yaw) * Math.cos(pitch);
        const dorsal = Math.cos(roll) * Math.cos(pitch) - Math.sin(roll) * Math.sin(yaw) * Math.sin(pitch);
        assert.ok(forward * p.side > 0 && dorsal > 0);
      }
    }
  }
  assert.equal(count.size, 3);
  assert.equal(direction.size, 2);
  assert.ok(depths.size > 6);
});

test("a breakaway climbs into the sky while its own trail stays on the red rim", () => {
  for (const x of [0, 1.2]) {
    let last = 1;
    for (const ahead of [2, 4, 6, 8, 11, 15, -3, -5, -8, -12]) {
      const s = start(4378, { height: 75, pair: true }), camera = motion();
      s.tick = 1200;
      Object.assign(s.rings[0], { x: 0, h: 30 });
      Object.assign(s.rings[1], { x, h: 30 + ahead });
      camera.watch(s);
      const f = camera.look(s, 448, 819, s.tick / 120, 0, false);
      const r = f.rings[1], place = project(f, r.x, r.h, 0);
      const trail = f.past[1][0];
      assert.equal(trail.x, r.x);
      assert.equal(trail.h, r.h);
      assert.equal(trail.r, r.r);
      if (ahead > 0) {
        assert.ok(place.y < last * f.tall - 6);
        if (ahead >= 8) assert.ok(place.y < f.tall * .29);
        last = place.y / f.tall;
      }
    }
  }
});

test("the first picture folds the water at the fingertip even when a tap is shorter than a picture", () => {
  for (const size of [[448, 765], [805, 372], [330, 671]]) {
    for (const [x, position] of [[119, 74], [192, 430], [350, 520], [225, 611], [131, 721]]) {
      const camera = motion(), s = start(17);
      const take = () => camera.look(s, ...size, s.tick / 120, 0, false);
      const idle = take(), reach = (idle.tall / 2 - 1) * 400 / idle.unit;
      assert.equal(idle.grab, null);
      const y = Math.min(380 + reach, Math.max(380 - reach, position));
      s.tick = 1;
      s.hand = { tick: 0, x, y };
      camera.watch(s);
      s.tick = 2; s.hand = null; camera.watch(s);
      const f = take(), r = f.rings[0], a = f.touchAngle;
      const before = project(f, r.x + r.r * Math.cos(a), r.h, r.r * Math.sin(a));
      const { at, target } = f.grab;
      assert.ok(Math.hypot(before.x - at.x, before.y - at.y) > f.unit * .094);
      assert.equal(a, nearestLip(f, { x, y }));
      const gap = Math.hypot(target.x - before.x, target.y - before.y);
      if (gap > .15 * f.unit) {
        const dot = (at.x - before.x) * (target.x - before.x) + (at.y - before.y) * (target.y - before.y);
        assert.ok(dot > 0);
      }
      assert.ok(at.x >= 0 && at.x <= f.w && at.y >= 0 && at.y <= f.tall);
      s.tick = 166; camera.watch(s);
      assert.equal(take().grab, null);
    }
  }
});

test("a held stroke lifts one side of the same fold and leaves room for a clear crossing", () => {
  const scene = motion(), s = start(1717);
  const grab = () => {
    scene.watch(s);
    return scene.look(s, 410, 782, s.tick / 120, 0, false);
  };
  s.tick = 1;
  s.hand = { tick: 0, x: 203, y: 591 };
  const landing = grab();
  s.tick = 82; s.hand.x += 79;
  const right = grab();
  s.tick = 83; s.hand.x -= 158;
  const left = grab();
  assert.equal(landing.touchAngle, right.touchAngle);
  assert.equal(right.touchAngle, left.touchAngle);
  assert.ok(right.grab.x - left.grab.x > .59);
  s.rings[1].h = s.rings[0].h;
  s.tick = 84;
  assert.ok(Math.abs(grab().grab.x) < .1);
});

test("the two drops stand as far apart as the rings, who leads is above, and the leader on the short line comes up to the sun", () => {
  const s = start(18, { height: 78 });
  for (const [w, h] of [[448, 765], [330, 668], [602, 413]]) {
    let before = 2; const apart = (a, b) => { s.rings[0].h = a; s.rings[1].h = b; const m = marks(look(s, 0, w, h), s); return { m, by: (m.red - m.silver) / m.unit }; };
    for (const [a, b] of [[0, 1.25], [30, 30.2], [47, 76], [66, 43], [77.3, 77.29]]) {
      const { m, by } = apart(a, b);
      assert.equal(m.gap, a - b); assert.equal(Math.sign(by), Math.sign(a - b), "who is behind stands above");
      for (const y of [m.silver, m.red]) assert.ok(Math.abs(y - m.mid) <= m.half + 1e-9);
      assert.ok(h - m.mid - m.half > m.unit * 36 && w - m.x > 30 * m.unit);
      const left = 1 - Math.max(a, b) / 78; assert.ok(Math.abs(m.left - left) < 1e-9);
    }
    for (let gap = 0; gap < 4; gap += .25) { const { by } = apart(40 + gap, 40); assert.ok(by > before - 2 || !gap, "a longer lead looks shorter"); before = by + 2; }
    assert.ok(apart(41.5, 40).by - apart(39.9, 40).by > 50, "one pass is not to be seen");
  }
  s.over = true; s.finish = { margin: .008, time: 61 }; s.winner = 1;
  const m = marks(look(s, .12), s); assert.equal(m.left, 0); assert.ok(m.silver > m.red);
});

test("culling a shore never drops the stem or last blade of a plant in view", () => {
  for (const seed of [23, 715, 1810, 49613, 751351]) {
    const plants = forest(seed, 80), beds = stands(plants);
    let full = 0, submitted = 0;
    for (let h = -.2; h < 80; h += .53) {
      const spans = beds.map(row => visible(row, h));
      let index = 0;
      for (const p of plants) {
        const end = index + 1 + p.count;
        if (p.high - h <= 14 && p.high + p.length - h >= -10) {
          const span = spans[+(p.root > 0)];
          assert.ok(span && span.first <= index && span.first + span.count >= end);
        }
        index = end;
      }
      full += index;
      for (const q of spans) {
        if (!q) continue;
        assert.ok(q.first >= 0 && q.first + q.count <= index);
        submitted += q.count;
      }
    }
    assert.ok(submitted < full * .66);
  }
});
