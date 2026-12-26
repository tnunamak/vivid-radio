import assert from "node:assert/strict";
import test from "node:test";
import { shadow, start, step } from "./rules.mjs";

// Drag into the water, and the fish follows the finger. Pull back out of
// it, like a slingshot, and he flies the other way. Both players are right.
const X = 200, Y = 500, FAR = 90;
const lift = { down: false, x: 0, y: 0 };
const turn = by => Math.atan2(Math.sin(by), Math.cos(by));
const degrees = d => d * Math.PI / 180;

// He sits on the shore at A after his second leap, with nobody else about.
function landed(a = 0, level = 1, league = undefined) {
  const s = start(51, { level, league }), f = s.players[0];
  delete s.mind; delete s.minds;
  s.players.length = 1;
  s.tick = 300;
  Object.assign(f, { launches: 2, since: s.tick, a, lean: .5, coast: 0 });
  return s;
}
// A finger ANGLE away from straight into the water (0). At 90 it goes along
// the shore, at 180 straight out of it.
const finger = (f, angle, far = FAR) => {
  const way = f.a + Math.PI + degrees(angle);
  return { down: true, x: X + far * Math.sin(way), y: Y + far * Math.cos(way) };
};
// How far he flies off straight into the water, in the same degrees.
const flown = (f, a) => turn(Math.atan2(f.vx, f.vy) - a - Math.PI) * 180 / Math.PI;
const leaps = s => s.events.filter(e => e.kind === "leap" && !e.who).length;

// Down, a stroke of a tenth of a second, held, and lifted.
function stroke(s, angle, { held = 24, far = FAR } = {}) {
  const f = s.players[0], a = f.a;
  step(s, { down: true, x: X, y: Y });
  for (let i = 1; i <= 12 && f.wet; i++) step(s, finger({ a }, angle, far * i / 12));
  for (let i = 0; i < held && f.wet; i++) step(s);
  const { cup } = f.hand ?? {}, from = f.a;
  if (f.wet) step(s, lift);
  while (f.wet) step(s);
  return { way: flown(f, from), cup, span: f.span, speed: Math.hypot(f.vx, f.vy), at: f.a };
}

test("a pull out of the water sends the fish like the drag that points where he should go", () => {
  for (const level of [1, 2, 3, 4]) for (const a of [0, 1.3, -2.4]) for (const angle of [180, 160, 200, 135, 225, 120, 240]) {
    const pulled = stroke(landed(a, level), angle), dragged = stroke(landed(a, level), angle - 180);
    // Until the finger has gone a few points, no pull is clear.
    for (const [k, v] of Object.entries(dragged)) assert.ok(Math.abs(pulled[k] - v) < (k === "way" ? .1 : .01), `race ${level}, ${angle}: ${k} ${pulled[k]}, not ${v}`);
    // Straight, or clearly to the side the band would throw him.
    const side = turn(degrees(angle - 180));
    if (Math.abs(side) > .3) assert.equal(Math.sign(pulled.way), Math.sign(side), `race ${level}, ${angle}: flew ${pulled.way}`);
  }
});

test("a drag into the water, or along the shore, still points", () => {
  for (const level of [1, 2, 3, 4]) for (const angle of [0, 30, -30, 60, -60, 85, -85, 90, -90, 100, -100, 105, -105]) {
    const now = stroke(landed(.7, level), angle), before = stroke(landed(.7, level, [7, 8, 9, 9][level - 1]), angle);
    assert.deepEqual(now, before, `race ${level}, ${angle}`);
    if (angle) assert.equal(Math.sign(now.way), Math.sign(angle));
  }
});

test("after a slingshot a pull just out of the water is one too, until a drag goes into the water", () => {
  const again = s => {
    const f = s.players[0];
    while (!f.wet) step(s);
    // Let him ride the landing out.
    for (let i = 0; i < 60; i++) step(s);
    assert.ok(f.wet);
    return s;
  };
  const s = landed(.4), side = s => Math.sign(stroke(again(s), 95).way);
  assert.equal(Math.sign(stroke(s, 95).way), 1, "at first it points");
  stroke(again(s), 180);
  assert.equal(side(s), -1, "the band throws him the other way");
  assert.equal(Math.sign(stroke(again(s), 85).way), 1, "a drag into the water is never a slingshot");
  stroke(again(s), 180);
  stroke(again(s), 0);
  assert.equal(side(s), 1, "he points again");
});

test("the finger that steered him in still points where he lands", () => {
  // It aims over the shore he comes to, as every finger does that follows
  // the gold. He has not been pulled anywhere.
  for (const level of [1, 3]) {
    const fly = pull => {
      const s = landed(0, level), f = s.players[0];
      stroke(s, 0);
      while (Math.hypot(f.x, f.y) > 20 || f.x * f.vx + f.y * f.vy < 0) step(s);
      const over = Math.atan2(f.vx, f.vy), to = far => ({ down: true, x: X + far * Math.sin(over + .6), y: Y + far * Math.cos(over + .6) });
      step(s, { down: true, x: X, y: Y });
      if (!pull) for (let i = 1; i <= 6; i++) step(s, to(FAR * i / 6));
      while (!f.wet) step(s);
      if (pull) for (let i = 1; i <= 12 && f.wet; i++) step(s, to(FAR * i / 12));
      for (let i = 0; i < 12 && f.wet; i++) step(s);
      const from = f.a, finger = over + .6 - from - Math.PI;
      step(s, lift);
      while (f.wet) step(s);
      return { way: Math.sign(flown(f, from)), side: Math.sign(Math.sin(finger)) };
    };
    const steered = fly(false), pulled = fly(true);
    assert.equal(steered.way, steered.side, "the same side as the finger");
    assert.equal(pulled.way, -pulled.side, "pulled back after he landed, he flies the other way");
  }
});

test("a stroke that ends in the air counts, with either way of aiming", () => {
  for (const level of [1, 2, 3, 4]) for (const wait of [4, 40, 80]) for (const lean of [.6, -.6]) {
    // The same flight with a slingshot, and with a finger that points where the slingshot sends him.
    const fly = sling => {
      const s = landed(0, level), f = s.players[0];
      stroke(s, sling ? 180 : 0);
      for (let i = 0; i < wait; i++) step(s);
      const to = Math.atan2(f.vx, f.vy) + Math.PI + lean, far = sling ? -FAR : FAR;
      step(s, { down: true, x: X, y: Y });
      for (let i = 1; i <= 8; i++) step(s, { down: true, x: X + far * i / 8 * Math.sin(to), y: Y + far * i / 8 * Math.cos(to) });
      step(s, lift);
      assert.ok(!f.wet && f.launches === 3, "all of it in the air");
      while (!f.wet) step(s);
      const from = s.tick, a = f.a;
      while (f.wet && s.tick < from + 12) step(s);
      assert.equal(f.launches, 4, `race ${level}, ${wait} ticks after the leap`);
      return { a, way: flown(f, a) };
    };
    const pulled = fly(true), dragged = fly(false);
    assert.ok(Math.abs(turn(pulled.a - dragged.a)) < .01, `race ${level}, ${wait}: he lands somewhere else`);
    assert.ok(Math.abs(turn(degrees(pulled.way - dragged.way))) < .01, `race ${level}, ${wait}: flew ${pulled.way}, not ${dragged.way}`);
  }
});

test("the line shows where a lift sends him, all the way round and at the change", () => {
  for (const level of [1, 2, 3]) for (const dir of [1, -1]) {
    // The finger goes round from the water to the land and back.
    let changes = 0, before = null;
    for (let i = 0; i <= 72; i++) {
      const s = landed(.3, level), f = s.players[0], a = f.a, last = i * 5;
      step(s, { down: true, x: X, y: Y });
      for (let k = 0; k <= i; k++) step(s, finger({ a }, dir * k * 5));
      if (!f.wet) break;
      const { dots } = shadow(s), from = f.a, back = !!f.hand.back;
      if (before !== null && back !== before) changes++;
      before = back;
      step(s, lift);
      while (f.wet) step(s);
      const [p, q] = [dots.at(0), dots.at(-1)], line = Math.atan2((q.x ?? q[0]) - (p.x ?? p[0]), (q.y ?? q[1]) - (p.y ?? p[1]));
      const off = Math.abs(turn(line - Math.atan2(f.vx, f.vy)));
      assert.ok(off < .12, `race ${level}, finger at ${last}: the line is ${off} off, from ${from}`);
      if (last === 360) assert.equal(back, false);
    }
    assert.ok(changes > 0 && changes < 3, `the meaning changed ${changes} times`);
  }
});

test("a finger that wavers on the line between the two does not flicker", () => {
  for (const level of [1, 3]) for (const middle of [95, 101, 106, 110, 115, 125]) for (const dir of [1, -1]) {
    const s = landed(-.8, level), f = s.players[0], a = f.a;
    let changes = 0, back = false;
    step(s, { down: true, x: X, y: Y });
    for (let i = 0; i < 40 && f.wet && f.hand; i++) {
      // Three degrees either way, faster than any thumb.
      step(s, finger({ a }, dir * (middle + 3 * Math.sin(i * 1.1))));
      if (!f.hand?.back !== !back) { back = !back; changes++; }
    }
    assert.ok(changes <= 1, `around ${middle} it changed ${changes} times`);
  }
});

test("a thumb that rolls off the glass does not turn the slingshot round", () => {
  for (const [angle, rolls] of [[150, 20], [30, 160]]) {
    const s = landed(0), f = s.players[0];
    step(s, { down: true, x: X, y: Y });
    for (let i = 1; i <= 20; i++) step(s, finger({ a: 0 }, angle, FAR * Math.min(1, i / 12)));
    step(s, finger({ a: 0 }, rolls)); step(s, finger({ a: 0 }, rolls));
    step(s, lift);
    while (f.wet) step(s);
    assert.equal(!!f.slung, angle > 90);
    assert.equal(Math.sign(flown(f, 0)), angle > 90 ? -1 : 1, `from ${angle}`);
  }
});

test("older races never knew a slingshot", () => {
  for (const [level, league] of [[1, 3], [1, 7], [2, 4], [2, 8], [3, 6], [3, 9], [4, 9]]) for (const [angle, side] of [[135, 1], [-135, -1]]) {
    assert.equal(Math.sign(stroke(landed(0, level, league), angle).way), side);
    assert.equal(Math.sign(stroke(landed(0, level), angle).way), -side);
  }
});
