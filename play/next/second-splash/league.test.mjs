import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { start, step, shadow } from "./rules.mjs";
import { scatter, shoal } from "./shoal.mjs";
import { R, water, wrap } from "./water.mjs";

const press = { down: true, x: 200, y: 500 };
const lift = { ...press, down: false };

test("one finger records all six fish, including a win by a late rival", async () => {
  const { game, replay } = await rulesOf("secondsplash");
  const winners = new Set();
  for (const level of [1, 2, 3]) for (const seed of [31, 831, 1279]) {
    const s = start(seed, { level });
    assert.equal(s.players.length, 2 * level);
    assert.equal(s.score.length, s.players.length);
    step(s, press);
    step(s, lift);
    const borrowed = new Set();
    while (!s.over && s.tick < 7200) {
      const events = step(s);
      for (const e of events) {
        if (e.kind === "leap" && e.kick >= 12 && e.from !== e.who) borrowed.add(e.from);
      }
    }
    assert.ok(s.over && s.winner !== 0);
    if (level > 1) assert.ok(borrowed.size > 0);
    winners.add(s.winner);
    const tune = GAMES.secondsplash.tune({ s });
    const tape = { seed, tune, ticks: s.tick, log: [[0, "d", 200, 500], [1, "u", 200, 500]] };
    const again = replay(game, tape);
    assert.equal(again.record().mark, mark(look(s)));
    assert.equal(again.s.rival, 5);
    assert.match(again.s.why, /rival won/i);
  }
  assert.ok([...winners].some(i => i >= 2));
});

test("in a crowd, an earlier crossing beats a closer finish and a tie awards nobody", () => {
  const s = start(9, { level: 3 });
  const g = shoal(s);
  function path(i, from, to) {
    Object.assign(s.players[i], { px: g.x + from, py: g.y, x: g.x + to, y: g.y });
  }
  s.players.forEach((_, i) => path(i, 20, 30));
  path(2, -10, 0);
  path(4, 9, 2);
  path(5, 6.5, 4);
  scatter(s, g);
  assert.deepEqual(s.score, [0, 0, 0, 0, 0, 1]);
  const tied = start(9, { level: 3 });
  tied.players = s.players;
  path(1, -2, -1); path(4, 2, 1);
  scatter(tied, g);
  assert.equal(tied.events.at(-1).who, null);
  assert.deepEqual(tied.score, [0, 0, 0, 0, 0, 0]);
});

test("looking down at the approaching wave cannot put a future skip in the sea", () => {
  const s = start(73981, { mode: "versus" });
  step(s, press); step(s, lift);
  while (!s.players[0].wet) step(s);
  const old = mark(s), a = shadow(s);
  assert.equal(mark(s), old);
  assert.equal(s.waves.length, 1);
  assert.equal(a.face.wave, s.waves[0]);
  assert.equal(a.face.dir, 0);
  while (s.tick < a.face.t) step(s);
  assert.ok(s.players[0].kick >= 14);
});

test("the light names the same moving lip that a held fish meets", () => {
  const seen = new Set();
  for (const side of [-1, 1]) {
    const s = start(239, { mode: "versus" }), f = s.players[0];
    f.launches = 1;
    s.tick = 170;
    f.since = s.tick;
    s.waves = [{ a: side * 2.78, tick: 0, who: 1 }];
    step(s, press);
    const before = mark(s);
    const { face } = shadow(s);
    assert.equal(mark(s), before);
    assert.equal(face.wave.who, 1);
    while (s.tick < face.t) step(s);
    const w = water(s, f.a);
    assert.equal(w.source, face.wave);
    assert.ok(f.kick >= 14);
    assert.equal(face.dir, Math.sign(wrap(f.a - w.source.a)));
    assert.ok(R * (Math.PI - Math.abs(wrap(f.a - w.source.a))) > 7);
    seen.add(face.dir);
  }
  assert.equal(seen.size, 2);
});
