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
import { ANSWER, comes, gate, worth } from "./first.mjs";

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

test("the last exchange plays back from the race, then holds both rings over the score", () => {
  const game = race(918876855), { s } = game;
  const tape = [];
  game.send("d", 200, 470);
  game.send("u", 200, 470);
  let change = 0;
  while (!s.over && s.tick < 12000) {
    game.tick();
    tape[s.tick] = s.rings.slice(0, 2).map(r => [r.h, r.x, r.r, r.a]);
    if (s.events.some(e => e.kind === "through" || e.kind === "beside")) change = s.tick;
  }
  assert.ok(s.over);
  const settled = structuredClone(s), log = structuredClone(game.log);
  const at = (end, calm = false) => game.look(s, 448, 819, s.tick / 120 + end, end, calm);
  const first = at(.1), second = at(1.9);
  assert.equal(first.splashes[0].side, s.winner);
  assert.ok(first.end > 0 && first.end < .05);
  assert.equal(second.splashes.length, 2);
  let last = 0;
  const seen = new Set();
  for (let i = 0; i < 550; i++) {
    const f = at(2.55 + i / 60), r = f.replay;
    assert.ok(r.tick >= last && r.tick <= s.tick);
    assert.deepEqual(r.rings.slice(0, 2).map(a => [a.h, a.x, a.r, a.a]), tape[r.tick]);
    last = r.tick;
    seen.add(last);
    if (f.still) break;
  }
  assert.ok(seen.size > 120 && last === s.tick);
  assert.ok(change > 0);
  if (s.tick - change < 384) assert.ok(seen.has(change));
  const held = at(18);
  assert.ok(held.still && held.rings.every(r => r.glass > .9));
  assert.equal(held.first.side, s.winner);
  assert.equal(at(22).time, held.time);
  const quiet = at(7, true);
  assert.ok(!quiet.replay && quiet.still);
  game.send("d", 270, 330);
  game.tick();
  assert.deepEqual(s, settled);
  assert.deepEqual(game.log, log);
});

// Races against a hand that goes for the opening while red leads. While red is on his way through it does as told: pull in points downwards.
function races(count, pull, see = () => {}) {
  let won = 0;
  for (let i = 0; i < count; i++) {
    const s = start(900 + i * 13); let soon = null, held = 0;
    while (!s.over && s.tick < 14400) {
      const [a, b] = s.rings; soon = s.lead ? null : s.tick % 6 ? soon : ahead(s); held = !s.lead && (held || comes(s, soon)) ? held + 1 : 0; see(s, soon);
      step(s, held ? { down: true, x: 200, y: 470 + (held > 1 ? pull : 0) } : { down: !!s.lead && s.tick % 150 < 130, x: 200 + Math.max(-70, Math.min(70, (b.x - a.x) * 60)), y: 470 }); see(s, null);
    }
    won += s.winner === 0;
  }
  return won;
}

test("what the game says when red comes is worth doing", () => {
  assert.match(ANSWER, /down/); const without = races(24, 0), pulled = races(24, 80);
  assert.ok(pulled >= without * 1.4, pulled + " wins with it, " + without + " without");
});

test("the number at the ring is what the two moved against each other, once for every pass", () => {
  for (const seed of [900, 913, 2041]) {
    const s = start(seed), measure = worth(), gaps = [], due = []; let told = 0;
    while (!s.over) {
      step(s, { down: s.tick % 150 < 130, x: 200 + (s.lead ? 1 : 0) * Math.max(-70, Math.min(70, (s.rings[1].x - s.rings[0].x) * 60)), y: 470 }); gaps[s.tick] = s.rings[0].h - s.rings[1].h;
      for (const e of s.events) if (e.kind === "through") due.push([s.tick + 60, e.who]);
      const now = measure(s), want = due.find(q => q[0] === s.tick); if (!now) continue;
      assert.ok(want, "a number without a pass"); told++; const by = (gaps[s.tick] - (gaps[s.tick - 120] ?? gaps[1])) * (want[1] ? -1 : 1);
      assert.equal(now.who, want[1]); assert.ok(Math.abs(now.won - by) < 1e-9); assert.equal(now.text, "+" + by.toFixed(1) + " m");
    }
    assert.ok(told >= 2 && told >= due.length - 2, told + " numbers for " + due.length + " passes");
  }
});

test("the mark stands in red's ring while he leads, and in the player's own only when he is about to come through", () => {
  let own = 0; races(6, 0, (s, soon) => {
    const it = gate(s, soon), [a, b] = s.rings;
    if (b.h > a.h) { assert.equal(it.x, b.x); assert.ok(it.stays && !it.colour); }
    else if (it) { own++; assert.equal(it.x, a.x); assert.ok(it.stays && it.colour); assert.ok(soon.pass.who === 1 && soon.pass.time < 1.4); }
  });
  assert.ok(own > 50); const taught = start(3, { offset: 1, gap: 1.5, pair: true }); assert.ok(!gate(taught).stays, "in the first race it goes with the words");
});
