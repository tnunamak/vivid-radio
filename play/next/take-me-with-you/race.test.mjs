import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { approach, inMoon, K, step, start, wrap } from "./rules.mjs";

const race = (seed, level = 1) => start(seed, { level, shared: true });
const tap = [["d", 165, 450], ["u", 165, 450]];

test("the opening partner leaves room for a first sweep after a slow look", () => {
  function flight(delay, pull) {
    const s = race(917);
    step(s, [["d", 200, 350]]);
    while (s.tick < delay + 55) {
      const a = Math.max(0, Math.min(1, (s.tick - delay) / 24));
      step(s, [["m", 200 + pull * 22 * a, 350 + pull * 110 * a]]);
    }
    const p = s.bodies[0];
    return p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity);
  }
  for (const delay of [30, 50]) {
    assert.ok(flight(delay, 1) > 14);
    assert.ok(flight(delay, 0) < 9);
  }
});

test("a still wrist brings both chests inside the rim without steering their flight", () => {
  for (const side of [-1, 1]) for (const silk of [0, 1, 2, 3]) {
    const s = race(4), [p, b] = s.bodies;
    s.crew = []; s.bodies.length = 2; s.catches = 2;
    s.moon = side * 6.9;
    Object.assign(p, { x: wrap(s.moon + side * .55), y: 20, vx: -side, vy: 10 });
    Object.assign(b, { x: wrap(s.moon + side * 2.95), y: 20, vx: side, vy: 10, silk });
    while (s.tick < 135 && !s.over) {
      step(s, s.tick ? [] : [["d", 200, 490]]);
      assert.ok(Math.abs(p.vx + b.vx) < 1e-9);
      assert.ok(Math.abs(p.vy + b.vy + 2 * K.gravity * s.tick * K.step - 20) < 1e-9);
    }
    assert.equal(s.winner, 0);
    assert.ok(inMoon(s, p) && inMoon(s, b));
  }
});

test("the first race has one pair to beat, then three teams share the water", () => {
  for (const [level, count] of [[1, 1], [8, 2], [18, 3]]) {
    const s = race(13, level);
    assert.equal(s.crew.length, count);
    assert.equal(s.rival, undefined);
    const ids = new Set([0, 1]);
    for (const r of s.crew) {
      const p = s.bodies[r.id], b = s.bodies[r.grip.id];
      assert.equal(p.link, b.id);
      assert.equal(b.link, p.id);
      assert.equal(approach(p, b), 0);
      ids.add(r.id); ids.add(b.id);
    }
    assert.equal(ids.size, 2 + 2 * count);
    const free = s.bodies[3], y = free.y, vy = free.vy;
    step(s, tap);
    assert.equal(free.y, y + (vy - K.gravity * K.step / 2) * K.step);
    assert.equal(free.vy, vy - K.gravity * K.step);
  }
});

// Four free arms flying in formation. Give both racers an unobstructed
// line to the same hand and a late, lower alternative on Red's left.
function crossing(level = 4, spare = true) {
  const s = race(511, level), [p, b, low] = s.bodies, [r] = s.crew;
  const other = s.bodies[r.id];
  for (const a of s.bodies) {
    Object.assign(a, { wait: 500, link: null });
  }
  s.awake = true; s.catches = 3;
  r.grip = null; r.ready = 0; r.plan = null;
  for (const [a, x, y] of [[p, 0, 9], [b, 1.5, 10.8], [other, 3, 9], [low, -1.2, 8]]) {
    Object.assign(a, { x, y, vx: .4, vy: 4, wait: 0 });
  }
  if (!spare) low.wait = 500;
  r.plan = { id: b.id, at: 91, since: 0 };
  return s;
}

test("a slow hand can answer a visible bid, right up to the last tick", () => {
  const s = crossing(), [r] = s.crew;
  step(s);
  const { at, since, id, by } = s.contest;
  assert.equal(id, 1);
  assert.equal(by, r.id);
  assert.ok(at - since >= 90);
  assert.equal(s.events.find(e => e.kind === "challenge").id, id);
  while (s.tick < at - 1) {
    step(s);
    assert.equal(s.contest?.id, id);
    assert.ok(s.focus === id || s.other === id);
  }
  const lost = structuredClone(s);
  step(s, [["d", 254, 403]]);
  assert.equal(s.grip.id, id);
  assert.equal(s.bodies[id].link, 0);
  assert.equal(r.grip, null);
  assert.equal(r.plan, null);
  assert.ok(s.events.some(e => e.kind === "steal" && e.id === id));
  step(lost);
  assert.equal(lost.crew[0].grip.id, id);
  assert.equal(lost.bodies[id].link, r.id);
  assert.equal(lost.contest, null);
  assert.equal(lost.focus, 2);
  assert.notEqual(lost.other, id);
  const loss = lost.events.find(e => e.kind === "taken");
  assert.equal(loss.next, 2);
  assert.ok(loss.age >= 90);
  for (let i = 0; i < 50; i++) step(lost);
  step(lost, [["d", 145, 408]]);
  assert.equal(lost.grip.id, 2);
});

test("Gold cannot strand a player without another route or steal the first few hands", () => {
  for (const level of [1, 4]) {
    const s = crossing(level, level === 1);
    if (level === 1) s.catches = 2;
    for (let i = 0; i < 106; i++) {
      step(s);
      assert.notEqual(s.crew[0].grip?.id, 1);
      assert.ok(!s.events.some(e => e.kind === "taken"));
    }
    step(s, [["d", 254, 412]]);
    assert.equal(s.grip.id, 1);
  }
});

test("a rival cannot close their own lit arm on a different hand without warning", () => {
  const s = crossing(4, false), [r] = s.crew;
  const [p, b] = s.bodies, gold = s.bodies[r.id];
  Object.assign(gold, { x: p.x + 2.2, y: p.y });
  Object.assign(b, { x: p.x + 4, y: p.y });
  s.focus = r.id;
  r.plan.at = 1;
  step(s);
  assert.equal(s.focus, r.id);
  assert.equal(gold.link, null);
  step(s, [["d", 200, 410]]);
  assert.equal(s.grip.id, r.id);
});

test("pushing off a rival who was about to catch someone costs that rival the same momentum", () => {
  const s = crossing(), [p] = s.bodies, [r] = s.crew, gold = s.bodies[r.id];
  Object.assign(gold, { x: .5, y: p.y + 2.3, vy: 5 });
  s.focus = gold.id;
  step(s, [["d", 214, 420]]);
  assert.equal(s.grip.id, gold.id);
  assert.equal(r.plan, null);
  assert.equal(gold.link, p.id);
  for (let i = 1; i <= 47; i++) {
    step(s, [["m", 214, 420 + Math.min(105, 5 * i)]]);
    assert.equal(r.grip, null);
    assert.ok(Math.abs(p.vy + gold.vy - (9 - 2 * s.tick * K.gravity * K.step)) < 1e-9);
    assert.ok(Math.hypot(wrap(p.x - gold.x), p.y - gold.y) <= K.arm + 1e-8);
  }
  step(s, [["u", 214, 525]]);
  assert.ok(p.vy > 8 && gold.vy < -3);
  assert.equal(gold.link, null);
  assert.equal(p.link, null);
});

test("the same shared race comes back from the recording, including the rival's decision", async () => {
  const s = race(435, 16), tune = GAMES.takeme.tune({ s });
  assert.deepEqual(tune, { level: 16, shared: 1 });
  step(s, tap);
  while (!s.over && s.tick < 3600) step(s);
  const { game, replay } = await rulesOf("takeme");
  const copy = replay(game, { seed: s.seed, tune, ticks: s.tick, log: tap.map(row => [0, ...row]) });
  assert.equal(copy.record().mark, mark(look(s)));
  assert.deepEqual(copy.s.state, s);
});

test("a ranked recording from before the shared race keeps its whole finish", async () => {
  const { game, replay } = await rulesOf("takeme");
  const match = replay(game, { seed: 972, tune: { level: 7, gold: 114304718 },
    ticks: 11769, log: tap.map(row => [0, ...row]) });
  assert.equal(match.record().mark, "3cb80595");
  assert.ok(inMoon(match.s.state.rival.sea, match.s.state.rival.sea.bodies[0]));
});
