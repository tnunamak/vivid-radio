import assert from "node:assert/strict";
import test from "node:test";
import { W } from "../../kit/run.mjs";
import { fall, moment, END, SEA } from "./fall.mjs";
import { star, current, fly, DEEP } from "./motion.mjs";

// A known vertical approach to the crown. Match the collision geometry
// and vary only the animal that meets the star.
function approach(kind, spin = 1) {
  const bell = { x: W / 2, y: 230, rx: 77, ry: 56, kind, spin, slope: spin * .83 };
  const world = { bells: [bell], swell: 0, wind: 0 };
  const body = star({ x: W / 2, y: 172, vx: 0, vy: 336 });
  const hits = [];
  const advance = t => { current(body, t); fly(body, world, t, hits); };
  advance(0);
  const contact = { ...body };
  for (let t = 1; t <= 54; t++) advance(t);
  assert.equal(hits.filter(h => h.kind === "bell").length, 1);
  return { contact, body };
}

test("a moon reflects, a wheel carries and a lantern draws and throws", () => {
  const moon = approach("moon");
  assert.ok(moon.contact.vy < 0);
  assert.equal(moon.body.x, W / 2);
  for (const spin of [-1, 1]) {
    const wheel = approach("wheel", spin), jet = approach("jet", spin);
    assert.ok(spin * wheel.contact.vx > 195);
    assert.ok((wheel.body.x - W / 2) * spin > 31);
    assert.ok(wheel.body.y > wheel.contact.y + 60);
    assert.equal(jet.contact.vx, 0);
    assert.ok(jet.contact.vy > 325);
    assert.ok(jet.body.vx * spin > 180);
    assert.ok((jet.body.x - W / 2) * spin > 49);
  }
});

test("a steep entry goes under and breaks the surface, a flat throw skips", () => {
  const sea = { bells: [], wind: 0, swell: .4 };
  function cross(vx, vy) {
    const events = [], ball = star({ x: 98, y: SEA - 1, vx, vy });
    for (let t = 0; t < 240; t++) fly(ball, sea, t, events);
    return events.map(h => h.kind);
  }
  assert.deepEqual(cross(10, 495).slice(0, 2), ["dive", "breach"]);
  assert.equal(cross(290, 188)[0], "skip");
});

test("the last half second has high banks, underwater races and changes of shore", () => {
  const variety = { high: 0, deep: 0, turn: 0, breach: 0, sprint: 0 };
  const contact = new Set();
  for (let seed = 9817; seed < 10017; seed++) {
    const world = moment(seed), p = fall(world, []);
    const last = p.y.subarray(END - 60);
    for (const h of p.hits) if (h.kind === "bell") contact.add(world.bells[h.k].kind);
    if (Math.min(...last) < SEA - 80) variety.high++;
    if (Math.max(...last) > SEA + 10) variety.deep++;
    if (p.side !== +(p.x[END - 60] >= W / 2)) variety.turn++;
    if (p.hits.some(h => h.kind === "breach")) variety.breach++;
    if (Math.abs(p.x[END - 60] - p.x[END]) > 62) variety.sprint++;
    assert.equal(p.y[END], SEA);
    assert.ok(Math.max(...last) <= SEA + DEEP);
    assert.ok(p.hits.filter(h => h.vx != null).length <= 4);
  }
  assert.deepEqual([...contact].sort(), ["jet", "moon", "wheel"]);
  for (const [kind, count] of Object.entries(variety)) assert.ok(count >= 11, kind + " was too rare " + count);
});
