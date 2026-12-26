import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./rules.mjs";
import { frame, project, nearestLip } from "./camera.mjs";
import { arrival } from "./arrival.mjs";
import { motion } from "./view.mjs";
import { shoreline } from "./coast.mjs";
import { forest } from "./kelp.mjs";
import { migration, crossing } from "./migration.mjs";

function look(s, t, w = 448, h = 819) {
  return arrival(frame(s, w, h, 30 + t, t, false, 0), s);
}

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
