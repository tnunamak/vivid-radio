import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { move, strokeFor } from "./climbers.mjs";
import { altitude } from "./meeting.mjs";
import { approach, course, inMoon, K, step, start, throwPath, wrap } from "./rules.mjs";

const race = (seed, level = 1) => start(seed, { level, shared: true });
const tap = [["d", 165, 450], ["u", 165, 450]];

// As after a real throw: Red has a leap of their own for the moon to finish.
function leaping(s) {
  const { x, y, vx, vy } = s.bodies[0];
  s.flight = { x, y, vx, vy, height: y, rows: [] };
}

test("somebody who only waits is never carried to the deciding hands", () => {
  for (const [seed, level] of [[7, 2], [9, 6], [6, 18]]) {
    const s = race(seed, level);
    step(s, tap);
    while (!s.over && !s.contest?.goal && s.tick < 12000) step(s);
    const t = s.contest;
    assert.ok(t?.goal && !s.flight);
    const alone = { ...s.bodies[0] }, carried = structuredClone(s);
    leaping(carried);
    step(s); step(carried);
    assert.ok(Math.abs(s.bodies[0].vy - (alone.vy - K.gravity * K.step)) < .5, "Red falls like everybody else");
    assert.ok(Math.hypot(carried.bodies[0].vx - s.bodies[0].vx, carried.bodies[0].vy - s.bodies[0].vy) > .5);
    // Pressing a side at the end does not reach up from the sea.
    while (s.tick < t.at - 30) step(s);
    step(s, [["d", t.left ? 138 : 262, 420]]);
    while (!s.over && s.tick < t.at) step(s);
    assert.ok(!s.events.some(e => e.kind === "save"));
  }
});

test("a rival shows a real winning flight, and either wrist can stop it through the last tick", () => {
  const s = race(22, 7);
  step(s, tap);
  while (!s.over && !s.contest?.goal && s.tick < 12000) step(s);
  const t = s.contest;
  assert.ok(t?.goal && t.at - t.since >= 120);
  leaping(s);
  assert.ok(s.events.some(e => e.kind === "challenge" && e.goal && e.by === t.by));
  while (!inMoon(s, s.bodies[0]) && s.tick < t.at) step(s);
  assert.ok(s.tick < t.at - 30, "Red passes alone through the moon on the way");
  assert.deepEqual([s.focus, s.other], [t.id, t.by]);
  for (const last of [false, true]) for (const id of [t.id, t.by]) {
    const q = structuredClone(s);
    if (last) while (q.tick < t.at - 1) step(q);
    const x = (id === t.id ? t.left : !t.left) ? 138 : 262;
    step(q, [["d", x, 420]]);
    while (!q.grip && q.tick < t.at) step(q);
    assert.equal(q.grip?.id, id);
    assert.equal(q.contest, null);
    assert.ok(q.events.some(e => e.kind === "save" && e.id === id && e.by === t.by));
    assert.ok(!q.crew.find(r => r.id === t.by).grip);
  }
  while (s.tick < t.at) step(s);
  assert.ok(s.events.some(e => e.kind === "taken" && e.goal && e.age === t.at - t.since));
  while (!s.over && s.tick < t.at + 160) step(s);
  assert.equal(s.champion, t.by);
  assert.equal(s.bodies[t.by].link, t.id);
  assert.ok(inMoon(s, s.bodies[t.by]) && inMoon(s, s.bodies[t.id]));
});

test("a stranded rival looks farther afield only after twenty seconds without a plan", () => {
  const s = race(42), [r] = s.crew, p = s.bodies[r.id];
  r.grip = null; r.ready = 60;
  Object.assign(p, { x: s.moon, y: 5, vx: 0, link: null });
  s.tick = r.ready + 20 * 120;
  assert.equal(move(s, r), undefined);
  s.tick += 60;
  assert.equal(move(s, r), "sail");
});

test("a tap, a held finger or repeated reaches for Gold cannot leave the race bouncing in place", () => {
  for (const [seed, level, play] of [
    [-345721538, 1, "tap"], [844838776, 2, "tap"], [1173406824, 2, "hold"],
    [1492257312, 4, "tap"], [1487230625, 1, "reach"],
  ]) {
    const s = race(seed, level), gold = s.bodies[s.crew[0].id];
    step(s, play === "hold" ? [tap[0]] : tap);
    while (!s.over && s.tick < 300 * 120) {
      const reach = play === "reach" && (s.focus === gold.id || s.other === gold.id);
      const x = wrap(gold.x - s.bodies[0].x) < 0 ? 150 : 250;
      step(s, play === "reach" && s.finger ? [["u", s.finger.x, 450]] : reach ? [["d", x, 450]] : []);
    }
    assert.ok(s.over, String(seed));
  }
});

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
    const height = flight(delay, 1);
    assert.ok(height > 8 && height < 11);
    assert.ok(flight(delay, 0) < 3);
  }
});

test("a delayed throw has enough sideways speed to aim at either moon", () => {
  for (const side of [-1, 1]) {
    const s = race(917), p = s.bodies[0];
    s.moon = side * 4.2;
    step(s, [["d", 200, 350]]);
    while (s.tick < 106) {
      const a = Math.max(0, Math.min(1, (s.tick - 51) / 24));
      step(s, [["m", 200 - side * 25 * a, 350 + 110 * a]]);
    }
    step(s, [["u", 200 - side * 25, 460]]);
    assert.ok(side * p.vx > 2.3);
    assert.ok(p.y + p.vy ** 2 / (2 * K.gravity) > 7.5);
    assert.ok(Math.abs(p.vx + s.bodies[1].vx) < 1e-9);
  }
});

test("a still wrist brings both chests inside the rim without steering their flight", () => {
  for (const side of [-1, 1]) for (const silk of [0, 1, 2, 3]) {
    const s = race(4, 18), [p, b] = s.bodies;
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

test("a gold crossing can close even while the arm is slack, without starting the other tug", () => {
  for (const side of [-1, 1]) {
    const s = race(35, 18), [p, b] = s.bodies;
    s.crew = []; s.bodies.length = 2; s.moon = 6.67 * side; s.catches = 2;
    Object.assign(p, { x: wrap(s.moon + .82 * side), y: 19.9, vx: 0, vy: 10 });
    Object.assign(b, { x: wrap(s.moon + 2.92 * side), y: 19.9, vx: 0, vy: 10 });
    assert.equal(course(s, b), "moon");
    step(s, [["d", 200, 440]]);
    while (!s.over && s.tick < 176) step(s);
    assert.equal(s.winner, 0);
    assert.equal(s.grip.loaded, -1);
    assert.equal(s.grip.rows.length, 0);
    assert.ok(Math.abs(p.vx + b.vx) < 1e-9);
  }
});

test("in a long race the moon comes down to both teams, and only a pair can still enter", () => {
  const s = race(333, 18), [p, b] = s.bodies;
  s.crew = []; s.bodies.length = 2;
  s.tick = 6354 + 15 * 120;
  for (const d of [p, b]) Object.assign(d, { x: s.moon + (d.id ? .35 : -.35), y: 14.22, vy: 5, vx: 0 });
  assert.ok(p.y + p.vy ** 2 / (2 * K.gravity) < 18 - 2);
  assert.equal(course(s, b), "moon");
  const solo = structuredClone(s);
  step(s, [["d", 200, 420]]);
  step(solo, tap);
  while (!s.over && s.tick < 6354 + 16 * 120) step(s);
  while (!inMoon(solo, solo.bodies[0]) && solo.tick < 6354 + 16 * 120) step(solo);
  assert.ok(inMoon(solo, solo.bodies[0]));
  assert.equal(solo.winner, null);
  assert.ok(inMoon(s, p) && inMoon(s, b));
  assert.equal(s.winner, 0);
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

test("Gold aims at the moon, Jade cuts in front of Red, Iris lifts at the crest", () => {
  const s = race(56, 18), [gold, jade, iris] = s.crew;
  s.moon = 5;
  Object.assign(s.bodies[0], { x: -4, y: 8, vx: 0 });
  for (const r of s.crew) {
    Object.assign(s.bodies[r.id], { x: 0, y: 8, vx: 0, vy: 3 });
    Object.assign(s.bodies[r.grip.id], { x: .5, y: 9.5, vx: 0, vy: 8 });
    r.move = strokeFor(s, r);
  }
  assert.ok(gold.move.dx < -20 && jade.move.dx > 20);
  assert.ok(jade.move.lift < gold.move.lift);
  const p = s.bodies[iris.id];
  s.tick = 25; p.vy = 11;
  assert.equal(move(s, iris), "swing");
  s.tick++; p.vy = 10.7;
  assert.equal(move(s, iris), "lift");
  assert.equal(move(s, gold), "swing");
});

test("Iris crosses the wind to a rising arm instead of waiting under the moon", () => {
  const s = race(4, 18), r = s.crew[2], p = s.bodies[r.id], b = s.bodies[1];
  s.moon = -4; s.tick = 4; r.grip = null;
  for (const a of s.bodies) Object.assign(a, { wait: 90, link: null });
  Object.assign(p, { x: 0, y: 9, vx: 0, vy: 0, wait: 0 });
  Object.assign(b, { x: 3.2, y: 4.5, vx: 0, vy: 9, wait: 0 });
  assert.equal(approach(p, b, 140), Infinity);
  assert.equal(move(s, r), "sail");
  assert.ok(r.finger.x < r.finger.sx);
});

test("even a run of missed catches teaches Gold to take the faster wrist", () => {
  const s = race(4), [r] = s.crew, p = s.bodies[r.id], b = s.bodies[1];
  s.tick = 2; s.focus = null; r.grip = null;
  for (const a of s.bodies) Object.assign(a, { wait: 90, link: null });
  Object.assign(p, { x: 0, y: 8, vx: 0, vy: 9, wait: 0 });
  Object.assign(b, { x: 1, y: 7, vx: 0, vy: 14, wait: 0 });
  move(s, r);
  assert.equal(r.plan, null);
  p.splashes = 29;
  move(s, r);
  assert.equal(r.plan?.id, b.id);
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

test("Red can keep a faster pair or break away to climb while Gold still goes for the moon", () => {
  const s = crossing(18), [p, b, partner, high] = s.bodies, [r] = s.crew;
  s.moon = 0;
  for (const [a, x] of [[p, -1.8], [partner, -1.2], [b, 1.2], [s.bodies[r.id], 1.8]]) {
    Object.assign(a, { x, y: 17, vy: 13, vx: 0 });
  }
  s.focus = partner.id;
  leaping(s);
  r.plan = { id: b.id, at: 40, since: 1 };
  step(s, [["d", 200, 420]]);
  const t = s.contest;
  assert.ok(t?.goal && s.grip?.id === partner.id);
  assert.equal(course(s, partner), "moon");
  const stay = structuredClone(s);
  while (!stay.over && stay.tick < t.at) step(stay);
  assert.equal(stay.winner, 0);
  // Two touches in one picture. Commit to Gold's left-hand target,
  // then let it go. Red is free to fly past on another hand.
  step(s, [["u", 200, 420], ["d", 140, 420]]);
  assert.equal(s.finger.aim, b.id);
  Object.assign(high, { x: -2, y: 17.9, vx: 0, vy: 13, wait: 0 });
  step(s, [["u", 140, 420]]);
  assert.equal(s.focus, high.id);
  const alone = structuredClone(s);
  step(s, [["d", 200, 420]]);
  assert.equal(s.grip?.id, high.id);
  assert.equal(s.contest, t);
  while (!s.over && s.tick < t.at) step(s);
  assert.equal(s.winner, 0);
  while (!alone.over && alone.tick < t.at + 160) step(alone);
  assert.equal(alone.champion, r.id);
});

test("an open palm takes the first wrist, a chosen reach lets it pass", () => {
  const s = crossing(), [p, high, low] = s.bodies;
  s.crew = [];
  s.focus = null;
  Object.assign(high, { x: 1, y: p.y - 4.1, vy: p.vy + 6 });
  Object.assign(low, { x: -1, y: p.y + 3, vy: p.vy - 5 });
  const blind = structuredClone(s);
  step(blind, [["d", 200, 410]]);
  step(s);
  assert.equal(s.focus, high.id);
  assert.equal(s.other, low.id);
  step(s, [["d", 280, 410]]);
  for (const a of [blind, s]) while (!a.grip && a.tick < 70) step(a);
  assert.equal(blind.grip?.id, low.id);
  assert.equal(s.grip?.id, high.id);
});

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
  assert.ok(r.ready >= s.tick + 29);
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

// Both hands are still outside reach. The right wrist is Gold's target.
// The left wrist arrives first. A thumb already going left has time to
// change its mind after seeing the gold thread on a delayed picture.
function fork() {
  const s = crossing(), [p, right, left] = s.bodies;
  const [r] = s.crew, gold = s.bodies[r.id];
  Object.assign(right, { x: 4.45, y: p.y, vx: p.vx - 3.54 });
  Object.assign(gold, { x: 4.45, y: p.y });
  Object.assign(left, { x: -3.1, y: p.y, vx: p.vx + 1.51 });
  s.focus = s.other = null;
  step(s);
  return s;
}

test("a growing thread shows the choice before the two flights meet", () => {
  const s = fork(), [p, b] = s.bodies;
  assert.equal(approach(p, b), Infinity);
  assert.equal(s.contest?.id, 1);
  assert.equal(s.contest.since, 1);
  assert.deepEqual([s.focus, s.other].sort(), [1, 2]);
  const idle = structuredClone(s), press = structuredClone(s);
  while (idle.tick < s.contest.at) step(idle);
  assert.equal(idle.events.find(e => e.kind === "taken")?.next, 2);
  while (press.tick < s.contest.at - 1) step(press);
  step(press, [["d", 246, 400]]);
  assert.equal(press.grip?.id, 1);
  assert.equal(press.events.find(e => e.kind === "steal")?.age, s.contest.at - s.contest.since - 1);
});

test("the losing hand finishes its reach even after the player beats it to the wrist", () => {
  const s = crossing(), [r] = s.crew, gold = s.bodies[r.id];
  step(s);
  const { at } = s.contest;
  step(s, [["d", 271, 429]]);
  const { x, vx } = gold;
  while (s.tick < at - 1) {
    step(s);
    assert.equal(r.plan, null);
    assert.equal(r.grip, null);
  }
  assert.ok(Math.abs(gold.x - x - vx * (at - 3) * K.step) < 1e-9);
});

test("a hand hanging open cannot take a contested wrist or pull a rival down by accident", () => {
  const s = fork();
  step(s, [["d", 200, 420]]);
  while (!s.grip && s.tick < 94) step(s);
  assert.equal(s.grip?.id, 2);
  assert.ok(!s.events.some(e => e.kind === "steal"));

  const lone = crossing(), [r] = lone.crew, gold = lone.bodies[r.id];
  r.plan = null;
  r.ready = 300;
  for (const b of lone.bodies) b.wait = 500;
  Object.assign(gold, { x: 1, y: 10, wait: 0 });
  lone.focus = gold.id;
  step(lone, [["d", 200, 400]]);
  assert.equal(lone.focus, gold.id);
  assert.equal(lone.grip, null);
  step(lone, [["m", 180, 400]]);
  assert.equal(lone.grip, null);
  step(lone, [["m", 221, 400]]);
  assert.equal(lone.grip?.id, gold.id);
  assert.equal(lone.finger.sx, 221);
});

test("a rival starts no duel over an arm the player has already picked", () => {
  const s = crossing(), b = s.bodies[1];
  Object.assign(b, { x: 3.6, y: 9.5, vx: -2.65 });
  s.focus = 1;
  step(s, [["d", 240, 420]]);
  assert.equal(s.grip, null);
  assert.equal(s.contest, null);
  while (!s.grip && s.tick < 88) step(s);
  assert.equal(s.grip?.id, 1);
  assert.ok(!s.events.some(e => e.kind === "steal"));
});

test("slide to change hands after a slow look, then start the throw from the new wrist", () => {
  const s = fork();
  step(s, [["d", 150, 450]]);
  assert.equal(s.focus, 2);
  while (s.tick < 51) step(s);
  const straight = structuredClone(s);
  step(s, [["m", 173, 451]]);
  assert.equal(s.focus, 1);
  while (!s.grip && s.tick < 110) step(s);
  while (!straight.grip && straight.tick < 110) step(straight);
  assert.equal(straight.grip?.id, 2);
  assert.equal(s.grip?.id, 1);
  assert.equal(s.finger.sx, 173);
  step(s);
  assert.equal(s.grip.pull, 0);
  step(s, [["m", 173, 521]]);
  assert.ok(s.grip.pull > 2);
});

test("three rivals arriving at one hand leave just one knot", () => {
  const s = race(14, 18), [p, wrist] = s.bodies;
  s.awake = true; s.catches = 3; s.focus = null;
  for (const b of s.bodies) Object.assign(b, { link: null, wait: 500 });
  Object.assign(p, { x: 0, y: 5, vy: 0, wait: 0 });
  Object.assign(wrist, { x: 4, y: 14, vx: 0, vy: 5, wait: 0 });
  for (const [i, r] of s.crew.entries()) {
    Object.assign(s.bodies[r.id], { x: 3 + i, y: 13, vx: 0, vy: 4, wait: 0 });
    r.grip = null;
    r.plan = { id: wrist.id, since: 0, at: 1 };
  }
  step(s);
  const [won, ...missed] = s.crew;
  assert.equal(wrist.link, won.id);
  assert.equal(won.grip.id, wrist.id);
  assert.equal(s.bodies[won.id].link, wrist.id);
  for (const r of missed) {
    assert.equal(s.bodies[r.id].link, null);
    assert.equal(r.plan, null);
    assert.equal(r.grip, null);
  }
});

test("a contested light stays on the side where a slow thumb saw it", () => {
  const s = crossing(), [p, b, other] = s.bodies, gold = s.bodies[s.crew[0].id];
  Object.assign(b, { x: .18, y: p.y + .4, vx: p.vx - 1.1 });
  Object.assign(other, { x: -.22, vx: p.vx + 1.3 });
  Object.assign(gold, { x: 1.72, y: p.y + .91 });
  step(s);
  assert.equal(s.contest.id, b.id);
  assert.ok(b.x > p.x);
  while (s.tick < 51) step(s);
  assert.ok(b.x < p.x);
  assert.ok(s.other);
  step(s, [["d", 240, 410]]);
  assert.equal(s.grip?.id, b.id);
});

test("resuming halfway along a thread preserves the last tick, the winner and the other way up", () => {
  const live = crossing();
  while (live.tick < 51) step(live);
  const restored = JSON.parse(JSON.stringify(live));
  const end = live.contest.at;
  while (live.tick < end) { step(live); step(restored); }
  assert.equal(restored.escape?.id, 2);
  assert.equal(restored.crew[0].grip?.id, 1);
  assert.equal(mark(look(live)), mark(look(restored)));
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

test("a thread only starts with a real second route beyond the closing hand", () => {
  for (const leaves of [true, false]) {
    const s = crossing(), [p, , spare] = s.bodies;
    if (leaves) spare.vx = p.vx - 6;
    assert.equal(approach(p, spare), 0);
    step(s);
    assert.equal(!!s.contest, !leaves);
    assert.equal(s.events.some(e => e.kind === "challenge"), !leaves);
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
  step(s, [["d", 240, 410]]);
  assert.equal(s.grip.id, r.id);
});

test("pushing off a rival who was about to catch someone costs that rival the same momentum", () => {
  const s = crossing(), [p] = s.bodies, [r] = s.crew, gold = s.bodies[r.id];
  Object.assign(gold, { x: .5, y: p.y + 2.3, vy: 5 });
  s.focus = gold.id;
  const before = structuredClone(s), preview = throwPath(s, gold);
  assert.deepEqual(s, before);
  assert.ok(preview && preview.push > 3);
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
  for (const [body, end] of [[p, preview.red], [gold, preview.rival]]) {
    for (const k of ["x", "y", "vx", "vy"]) assert.ok(Math.abs(body[k] - end[k]) < 1e-9, k);
  }
  step(s, [["u", 214, 525]]);
  assert.ok(p.vy > 8 && gold.vy < -3);
  assert.equal(gold.link, null);
  assert.equal(p.link, null);
  const shove = s.events.find(e => e.kind === "throw");
  assert.equal(shove.id, r.id);
  assert.ok(Math.abs(shove.push - preview.push) < 1e-9);
});

test("a passing rival does not promise a push after a splash, and an empty release has no kick", () => {
  const s = crossing(), [p] = s.bodies, [r] = s.crew, gold = s.bodies[r.id];
  Object.assign(gold, { x: .5, y: 1.8, vy: -6 });
  Object.assign(p, { y: 1, vy: -5 });
  s.focus = gold.id;
  assert.equal(throwPath(s, gold), null);
  step(s, [["d", 255, 380], ["u", 255, 380]]);
  assert.ok(s.events.some(e => e.kind === "catch" && e.id === gold.id));
  assert.ok(!s.events.some(e => e.kind === "throw"));
});

test("the same shared race comes back from the recording, including the rival's decision", async () => {
  const s = race(435, 16), tune = GAMES.takeme.tune({ s });
  assert.deepEqual(tune, { level: 16, shared: 4 });
  step(s, tap);
  while (!s.over && s.tick < 3600) step(s);
  const { game, replay } = await rulesOf("takeme");
  const copy = replay(game, { seed: s.seed, tune, ticks: s.tick, log: tap.map(row => [0, ...row]) });
  assert.equal(copy.record().mark, mark(look(s)));
  assert.deepEqual(copy.s.state, s);
});

test("the first shared races keep their finishes without a last chance at the moon", async () => {
  const { game, replay } = await rulesOf("takeme");
  const match = replay(game, { seed: 972, tune: { level: 7, shared: 1 },
    ticks: 8972, log: tap.map(row => [0, ...row]) });
  assert.equal(match.record().mark, "04478e3c");
  assert.equal(match.s.state.winner, 1);
});

test("the moon hangs low in the first race and climbs a little with each, and never in a race recorded before", () => {
  const top = (level, shared) => altitude(start(9, { level, shared })), levels = [...Array(18).keys()].map(i => i + 1);
  assert.equal(top(1), 12);
  for (const level of levels.slice(1)) assert.ok(top(level) >= top(level - 1) && top(level) - top(level - 1) <= 3, "a jump into race " + level);
  for (const level of levels) { assert.ok(level < 7 || top(level) === K.moon); for (const shared of [1, 2]) assert.equal(top(level, shared), K.moon); }
});

// Holds a hand until its owner lets go, and leaves the finger where it is.
function abandoned(shared, far = 120) {
  const s = start(13, { level: 1, shared });
  step(s, [["d", 200, 400]]);
  while (!s.events.some(e => e.kind === "release")) step(s, s.tick < 20 ? [["m", 200, 400 + far * s.tick / 20]] : []);
  assert.equal(s.events.find(e => e.kind === "release").who, "them");
  return s;
}

test("a thumb that stays down when the other hand has gone takes the next one once it moves, and pulls from where it lies", () => {
  const s = abandoned(), { y } = s.finger, { catches } = s;
  for (let i = 0; i < 6; i++) step(s);
  step(s, [["m", 200, y - 12]]); assert.equal(s.finger.spent, true, "a moment to see that the first one has gone");
  while (s.catches === catches && s.tick < 2400) step(s);
  assert.equal(s.catches, catches + 1);
  assert.deepEqual([s.finger.sy, s.finger.y], [y - 12, y - 12]);
  while (s.grip.loaded < 0) step(s);
  assert.equal(s.grip.pull, 0, "what was pulled before is not pulled again");
  step(s, [["m", 200, y + 48]]);
  assert.ok(s.grip.pull > 2);
});

test("a thumb that only lies there takes one hand and wins no race, and no more if it trembles", () => {
  for (const by of [0, 2, 4]) for (let seed = 1; seed <= 120; seed++) {
    const s = start(seed, { level: 1 + seed % 5 });
    step(s, [["d", 200, 400]]);
    while (!s.over && s.tick < 1800) step(s, by && s.tick % 4 === 0 ? [["m", 200 + by * (s.tick * seed % 3 - 1), 400 + by * (s.tick * seed % 5 % 3 - 1)]] : []);
    assert.ok(s.catches <= 1 && s.winner !== 0, s.catches + " hands, trembling by " + by + ", seed " + seed);
  }
});

test("a thumb that stays down can go back up for its next pull, which starts as high as it got", () => {
  const s = abandoned(), { catches } = s, top = s.finger.y - 90;
  for (let i = 0; i < 12; i++) step(s);
  assert.equal(s.grip, null);
  for (let y = s.finger.y; y >= top; y -= 10) step(s, [["m", 200, y]]);
  assert.equal(s.finger.spent, false);
  while (s.catches === catches && s.tick < 2400) step(s);
  assert.equal(s.catches, catches + 1);
  while (s.grip.loaded < 0) step(s);
  assert.equal(s.grip.pull, 0, "the way up is no pull");
  step(s, [["m", 200, top + 60]]);
  assert.ok(s.grip.pull > 2 && s.grip.effort >= 0, "a pull down from there counts in full");
});

test("in a race recorded before, that thumb stays shut until it lifts", () => {
  const s = abandoned(2), { catches } = s;
  for (let i = 0; i < 1200 && !s.over; i++) step(s);
  assert.equal(s.catches, catches);
  assert.equal(s.finger.spent, true);
});

test("a thumb on a crooked way back up takes no wrist that a rival is reaching for, and one that sweeps can", () => {
  const taken = sweep => {
    let hands = 0, wars = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = start(seed, { level: 1 + seed % 9 }), side = seed % 2 ? 1 : -1; let x = 200, y = 400;
      step(s, [["d", x, y]]);
      while (!s.over && s.tick < 4800) {
        const war = [s.contest?.id, ...s.crew.map(r => r.id)], was = [x, y];
        if (s.grip) y = s.grip.loaded > 0 ? Math.min(560, y + 5) : y; else if (y > 400) { y -= 5; x += side * (sweep ? 0 : 1.2); } else if (sweep && Math.abs(x - 200) < 30) x += side * 5;
        if (s.grip) x = 200;
        step(s, x !== was[0] || y !== was[1] ? [["m", x, y]] : []);
        if (s.events.some(e => e.kind === "catch")) { hands++; wars += war.includes(s.grip.id); }
      }
    }
    return { hands, wars };
  };
  const crooked = taken(false), swept = taken(true);
  assert.ok(crooked.hands > 300, crooked.hands + " hands"); assert.equal(crooked.wars, 0);
  assert.ok(swept.wars > 10, swept.wars + " of " + swept.hands + " hands were fought for");
});

test("a sweep of a thumb that stayed down chooses the other hand, also when it rises or goes in an arc, as a thumb does", () => {
  const ways = { flat: () => 0, rising: u => 5 * u, steeper: u => 15 * u, arc: u => 8 * Math.sin(u * Math.PI), "small arc": u => 3 * Math.sin(u * Math.PI) }, chosen = {}; let all = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = start(seed, { level: 1 + seed % 9 }); let y = 400, asked = false; step(s, [["d", 200, y]]);
    while (!s.over && s.tick < 3600) {
      if (s.grip) { asked = false; y = s.grip.loaded > 0 ? Math.min(560, y + 5) : y; } else if (y > 400) y -= 5;
      else if (!asked && s.finger.rested && !s.finger.spent && s.other != null) { // The same moment once for every way of the thumb.
        asked = true; all++; const want = s.other, side = Math.sign(wrap(s.bodies[want].x - s.bodies[0].x));
        for (const [name, rise] of Object.entries(ways)) { const c = structuredClone(s); for (let i = 1; i <= 10 && c.focus !== want; i++) step(c, [["m", 200 + side * 4.8 * i, y - rise(i / 10)]]); chosen[name] = (chosen[name] ?? 0) + (c.focus === want); }
      }
      step(s, y !== s.finger.y ? [["m", 200, y]] : []);
    }
  }
  assert.ok(all > 50 && chosen.flat > all * .7, JSON.stringify(chosen) + " of " + all);
  for (const name in ways) assert.ok(chosen[name] >= chosen.flat * .95, name + ": " + JSON.stringify(chosen) + " of " + all);
});

test("a recorded throw and save against Iris plays through to the same win", async () => {
  const { game, replay } = await rulesOf("takeme");
  const log = [
    [0, "d", 200, 350], [52, "m", 199.9, 354.9], [53, "m", 199.7, 359.8], [54, "m", 199.6, 364.7],
    [55, "m", 199.5, 369.6], [56, "m", 199.3, 374.5], [57, "m", 199.2, 379.4], [58, "m", 199.1, 384.3],
    [59, "m", 198.9, 389.1], [60, "m", 198.8, 394], [61, "m", 198.6, 398.9], [62, "m", 198.5, 403.8],
    [63, "m", 198.4, 408.7], [64, "m", 198.2, 413.6], [65, "m", 198.1, 418.5], [66, "m", 198, 423.4],
    [67, "m", 197.8, 428.3], [68, "m", 197.7, 433.2], [69, "m", 197.6, 438.1], [70, "m", 197.4, 443],
    [71, "m", 197.3, 447.9], [72, "m", 197.2, 452.8], [73, "m", 197, 457.6], [74, "m", 196.9, 462.5],
    [75, "m", 196.7, 467.4], [105, "u", 196.7, 467.4], [156, "d", 140, 350], [194, "u", 140, 350],
    [202, "d", 260, 421],
  ];
  const tune = { level: 18, shared: 2 };
  const saved = replay(game, { seed: 32, tune, ticks: 203, log });
  assert.ok(saved.s.state.events.some(e => e.kind === "save"));
  const won = replay(game, { seed: 32, tune, ticks: 369, log });
  assert.equal(won.s.state.winner, 0);
  assert.equal(won.record().mark, "abc6079e");
});

test("a ranked recording from before the shared race keeps its whole finish", async () => {
  const { game, replay } = await rulesOf("takeme");
  const match = replay(game, { seed: 972, tune: { level: 7, gold: 114304718 },
    ticks: 11769, log: tap.map(row => [0, ...row]) });
  assert.equal(match.record().mark, "3cb80595");
  assert.ok(inMoon(match.s.state.rival.sea, match.s.state.rival.sea.bodies[0]));
});

// One swing, pulled down over 24 ticks: how high a lift carries, for each tick from the first pull to the other hand's own release.
function lifts(seed, shared, letter = "u") {
  const s = start(seed, { level: 1, shared }), all = []; step(s, [["d", 200, 400]]);
  while (!s.grip) step(s); const from = s.tick;
  while (s.grip) {
    const copy = structuredClone(s), y = Math.min(150, 6 * (s.tick - from)); step(copy, [[letter, 200, 400 + y]]);
    const p = copy.bodies[0]; all.push(p.y + Math.max(0, p.vy) ** 2 / (2 * K.gravity)); step(s, y < 150 ? [["m", 200, 406 + y]] : []);
  }
  return all;
}

test("a lift a moment after the top of the swing carries as high as one at the top, and a later or an earlier one does not", () => {
  let steep = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const now = lifts(seed), was = lifts(seed, 3), top = was.indexOf(Math.max(...was)); if (was.length < top + 24) continue;
    assert.deepEqual(now.slice(0, top + 1), was.slice(0, top + 1), "a lift before the top is what it was");
    for (let late = 1; late <= 8; late++) assert.ok(was[top] - now[top + late] < .3, `seed ${seed}: ${late} ticks after the top it loses ${was[top] - now[top + late]} m`);
    if (was[top] - was[top + 8] < 2) continue;
    steep++; assert.ok(was[top] - now[top + 14] > 1.5, `seed ${seed}: there is no too late`);
  }
  assert.ok(steep >= 8, steep + " swings with a cliff");
});

test("a lift just after a catch in the fall does not stop the fall", () => {
  let falls = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const s = start(seed, { level: 1 }); step(s); s.awake = true; let speed = 0;
    // The hand comes up when the body falls fast, so that the catch is made in the fall.
    for (let i = 0; i < 900 && !s.grip && !s.over; i++) { speed = s.bodies[0].vy; step(s, !s.finger && speed < -4 ? [["d", 200, 400]] : []); }
    if (!s.grip || s.bodies[0].vy > -4) continue;
    falls++;
    for (let late = 0; late < 9 && s.grip && s.bodies[0].vy < 0; late++) { const [now, plain] = [structuredClone(s), structuredClone(s)]; delete plain.grip.top; for (const it of [now, plain]) step(it, [["u", 200, 400]]); assert.equal(now.bodies[0].vy, plain.bodies[0].vy, `seed ${seed}, ${late} ticks after the catch`); step(s); }
  }
  assert.ok(falls >= 5, falls + " catches in the fall");
});

test("a touch that the phone breaks off just after the top gains nothing", () => {
  let steep = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const now = lifts(seed), broken = lifts(seed, undefined, "c"), was = lifts(seed, 3), top = was.indexOf(Math.max(...was));
    assert.deepEqual(broken, was, "seed " + seed); if (now[top + 8] - broken[top + 8] > 2) steep++;
  }
  assert.ok(steep >= 8, steep + " swings with a cliff");
});

test("a race from before a late lift counted replays as it was", async () => {
  const { game, replay } = await rulesOf("takeme"), log = [[0, "d", 200, 400], [1, "m", 200, 460], [2, "m", 200, 530], [65, "u", 200, 530], [86, "d", 200, 400], [92, "m", 200, 460], [93, "m", 200, 530], [128, "u", 200, 530],
    [149, "d", 200, 400], [186, "m", 200, 460], [187, "m", 200, 530], [195, "u", 200, 530], [216, "d", 200, 400], [262, "m", 200, 460], [263, "m", 200, 530], [271, "u", 200, 530]];
  const again = shared => replay(game, { seed: 41, tune: { level: 3, shared }, ticks: 292, log });
  assert.equal(again(3).record().mark, "e1f68966");
  assert.ok(again(4).s.state.high > again(3).s.state.high + 5, "these lifts came late");
});
