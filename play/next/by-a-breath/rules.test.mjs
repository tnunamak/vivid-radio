import test from "node:test";
import assert from "node:assert/strict";
import { STEP } from "../../kit/run.mjs";
import { flow, ring, rise } from "./water.mjs";
import { start, step, REACH } from "./rules.mjs";

const near = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, a + " should equal " + b);

test("water alone trades the lead twice and the smaller ring emerges faster", () => {
  const a = ring(0, 0), b = ring(0, 1), rings = [a, b];
  flow(rings);
  assert.ok(a.dr < 0 && b.dr > 0);
  near(a.dh, b.dh, .03);
  const seen = [];
  let front = b;
  for (let tick = 2; tick < 520; tick++) {
    flow(rings);
    const leader = a.h > b.h ? a : b;
    if (leader === front) continue;
    assert.ok(leader.r < .72 && front.r > 1.19);
    assert.ok(leader.dh > front.dh * 2.5);
    near(a.x, b.x);
    seen.push(leader === a ? "silver" : "red");
    front = leader;
  }
  assert.deepEqual(seen.slice(0, 2), ["silver", "red"]);
});

test("a bank tips a free ring and gives up height, lifting lets it coast", () => {
  const solo = ring(1, 0), tank = [solo];
  for (let i = 0; i < 120; i++) flow(tank);
  near(solo.h, rise(1));
  solo.bank = 1;
  for (let i = 0; i < 120; i++) flow(tank);
  assert.ok(solo.x > 1.6 && solo.dh < rise(1) * .85);
  solo.bank = 0;
  const before = solo.x;
  for (let i = 0; i < 30; i++) flow(tank);
  assert.ok(solo.x > before && solo.a > 0 && solo.a < .07);
  near(solo.r, 1);
});

function race(offset, height, leave, at = 144) {
  const s = start(1, { offset, height });
  const crossings = [];
  while (!s.over && s.tick < 2000) {
    // A 133 ms sweep, begun after 1.2 s on the same approach.
    const dx = leave ? -Math.sign(offset || 1) * REACH * Math.min(1, Math.max(0, (s.tick - at) / 16)) : 0;
    step(s, { down: s.tick < at + 150, x: 200 + dx, y: 450 });
    for (const e of s.events) if (e.kind === "through") crossings.push(e.who);
  }
  assert.ok(s.over);
  return { ...s, crossings };
}

test("moving the ceiling one exchange changes which decision wins, even off axis", () => {
  for (const offset of [0, .27, -.32]) {
    const stayed = race(offset, 10, false), left = race(offset, 10, true);
    assert.deepEqual(stayed.crossings, [0, 1]);
    assert.deepEqual(left.crossings, [0]);
    assert.equal(stayed.winner, 1);
    assert.equal(left.winner, 0);
    const give = race(offset, 16, false), refuse = race(offset, 16, true);
    assert.deepEqual(give.crossings, [0, 1, 0]);
    assert.equal(give.winner, 0);
    assert.equal(refuse.winner, 1);
  }
});

test("a glance is not a pass through a hole", () => {
  const s = start(5);
  s.rings = [ring(-1.4, 0, .6), ring(1.4, .001)];
  step(s);
  assert.equal(s.events[0].kind, "beside");
  assert.equal(s.passes, 0);
});

test("a crossing in the last step cannot steal a race that ended earlier in that step", () => {
  const s = start(8, { height: 1 });
  s.rings = [ring(0, .992, .56), ring(0, .999, 1.29)];
  step(s);
  assert.ok(s.rings[0].h > s.rings[1].h && s.rings[1].h > 1);
  assert.equal(s.winner, 1);
  assert.equal(s.lead, 1);
  assert.ok(s.finish.time > 0 && s.finish.time < STEP);
  assert.ok(s.finish.margin > 0 && s.finish.margin < .007);
  const photo = structuredClone(s);
  step(s, { down: true, x: 100, y: 405 });
  assert.deepEqual(s, photo);
});
