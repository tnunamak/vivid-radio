import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./rules.mjs";
import { frame, project } from "./camera.mjs";
import { arrival } from "./arrival.mjs";
import { shoreline } from "./coast.mjs";
import { forest } from "./kelp.mjs";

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
