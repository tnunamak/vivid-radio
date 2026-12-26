import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { look, rulesOf } from "../games.mjs";
import { race } from "./race.mjs";
import { start, step } from "./rules.mjs";
import { ahead } from "./sight.mjs";
import { project } from "./camera.mjs";
import { anatomy } from "./whales.mjs";

test("the page waits for contact, preserves brief taps and records a complete race", async () => {
  const game = race(83), { s } = game;
  for (let t = 0; t < 350; t++) game.tick();
  assert.equal(s.tick, 0);
  game.send("d", 112.47, 330); game.send("u", 112.3, 329.6);
  game.tick();
  assert.equal(s.hand.x, 112.5);
  game.tick();
  assert.equal(s.hand, null);
  for (let n = 2; !s.over && n < 11000; n++) {
    if (n % 201 === 20) game.send("d", 181, 360.3);
    if (n % 201 === 52) {
      game.send("m", 226.5, 375.71); game.send("m", 223.8, 391.03);
    }
    if (n % 201 === 163) game.send(n < 1500 ? "c" : "u", 203.4, 441.23);
    game.tick();
    if (n % 5 === 0) game.look(s, 390, 780, s.tick / 120, 0, false);
  }
  assert.ok(s.over);
  const rules = await rulesOf("byabreath");
  const tape = { seed: s.seed, log: unpack(pack(game.log)), ticks: s.tick };
  assert.deepEqual(tape.log, game.log);
  const played = rules.replay(rules.game, tape);
  assert.deepEqual(played.s.state, s);
  assert.equal(played.record().mark, mark(look(s)));
  // A lift's final coordinates do not steer. Change the last move that
  // actually held the bank for a run of steps.
  tape.log.findLast(row => row[1] === "m")[2] -= 55;
  assert.notEqual(rules.replay(rules.game, tape).record().mark, mark(look(s)));
});

test("the water shows both passes before contact and a bank changes the line", () => {
  const s = start(16, { pair: true, offset: .22, gap: 1.28 });
  const events = [], samples = [];
  while (s.tick < 740) {
    if (s.tick % 6 === 0) samples[s.tick] = ahead(s);
    step(s);
    if (s.events[0]?.kind === "through") events.push([s.tick, s.events[0].who]);
  }
  assert.equal(events.length, 2);
  for (const [tick, who] of events) {
    const then = 6 * Math.floor((tick - 90) / 6);
    const p = samples[then].pass;
    assert.equal(p.who, who);
    assert.ok(p.clear > .1);
    assert.ok(Math.abs(tick - then - p.time * 120) < 25);
  }
  const before = structuredClone(s), line = ahead(s);
  assert.deepEqual(s, before);
  s.rings[0].bank = 1;
  assert.ok(ahead(s).line[0].at(-1).x > line.line[0].at(-1).x + .3);
});

test("both centres remain in the glass on a long detour and with the phone turned", () => {
  for (const size of [[390, 785], [400, 535], [812, 375]]) {
    const game = race(56);
    game.send("d", 200, 434);
    for (let i = 0; i < 7400 && !game.s.over; i++) {
      if (i === 120) game.send("m", 282, 434);
      if (i === 1940) game.send("m", 128, 446);
      if (i === 2800) game.send("u", 132, 439);
      game.tick();
      if (i % 24 !== 0) continue;
      const f = game.look(game.s, ...size, game.s.tick / 120, 0, false);
      for (const r of f.rings) {
        const p = project(f, r.x, r.h, 0);
        assert.ok(p.x > 0 && p.x < size[0] && p.y > 0 && p.y < size[1], JSON.stringify({ p, size, i }));
      }
    }
    assert.ok(game.s.over);
  }
});

test("a whale has two separated flukes, two long fins and no invalid triangles", () => {
  const { vertices, triangles } = anatomy();
  assert.ok(vertices.every(Number.isFinite));
  assert.ok(triangles.length % 3 === 0 && triangles.every(i => i >= 0 && i < vertices.length / 6));
  const min = [0, 0, 0], max = [0, 0, 0];
  for (let i = 0; i < vertices.length; i += 6) {
    const part = vertices[i + 5], z = vertices[i + 2];
    if (part > 2) continue;
    min[part] = Math.min(min[part], z); max[part] = Math.max(max[part], z);
  }
  assert.ok(min[2] < min[1] && min[1] < min[0] && max[2] > max[1] && max[1] > max[0]);
});
