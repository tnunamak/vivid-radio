import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { start, step, shadow } from "./rules.mjs";
import { crossing, scatter, shoal } from "./shoal.mjs";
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

test("a rival wave can take away a bite, or a prepared fish can ride it through the school", () => {
  function attempt(wave, stroke) {
    const s = start(74);
    delete s.mind;
    const [f, red] = s.players;
    s.tick = 156;
    Object.assign(f, { since: s.tick, launches: 1 });
    red.a = 1.4;
    s.grounds[0].a = s.grounds[0].drift = 0;
    s.gather = { a: -1, tick: 156, side: 1 };
    if (wave) s.waves.push({ tick: 0, a: -2.78, who: 1 });
    step(s, press);
    const warning = shadow(s).face;
    if (wave) {
      assert.equal(warning.wave.who, 1);
      assert.equal(warning.dir, 1);
      assert.ok(warning.t - s.tick > 50);
    }
    const events = [];
    while (s.tick < 247) {
      // An eye 416 ms behind can already see the incoming side.
      const left = s.tick === 207 && stroke !== "still";
      const right = s.tick === 214 && stroke === "turn";
      const hand = left || right ? { ...press, x: left ? 111 : 289 } : null;
      events.push(...step(s, hand));
    }
    return { won: s.score[0], events, metres: f.a * R };
  }
  const flat = attempt(false, "left"), rolled = attempt(true, "left");
  assert.equal(flat.won, 1);
  assert.equal(rolled.won, 0);
  assert.ok(rolled.metres - flat.metres > 12);
  assert.deepEqual(rolled.events.filter(e => e.kind === "spill").map(e => [e.from, e.who]), [[1, 0]]);
  const save = attempt(true, "turn");
  assert.equal(save.won, 1);
  assert.ok(save.events.some(e => e.kind === "surf" && e.from === 1));
  assert.equal(attempt(true, "still").won, 1);
});

test("a taken landing repels one arrival, a running rider can unseat the holder", () => {
  function meet(holder, riding = false) {
    const s = start(6);
    delete s.mind;
    s.tick = 128;
    const a = .5;
    for (const [i, f] of s.players.entries()) {
      f.launches = 1;
      f.a = i === holder ? a : a + .05;
      f.since = i === holder ? 32 : 129;
      f.riding = i !== holder && riding;
      f.coast = f.riding ? -55 : 0;
    }
    const first = step(s, press, press).filter(e => e.kind === "bump");
    assert.equal(first.length, 1);
    const event = first[0];
    assert.equal(event.who, riding ? holder : 1 - holder);
    assert.equal(event.from, riding ? 1 - holder : holder);
    for (let i = 0; i < 50; i++) assert.ok(!step(s).some(e => e.kind === "bump"));
    assert.ok(R * Math.abs(wrap(s.players[0].a - s.players[1].a)) > 7);
  }
  for (const holder of [0, 1]) {
    meet(holder);
    meet(holder, true);
  }
});

test("hold the line to open both fins and carry the deep cup through the flight", () => {
  function shot(ticks) {
    const s = start(51), f = s.players[0];
    delete s.mind;
    s.tick = 300;
    Object.assign(f, { launches: 1, since: s.tick, spring: 36 });
    step(s, press);
    step(s, { ...press, y: 408 });
    for (let i = 0; i < ticks; ++i) step(s);
    const aim = shadow(s);
    const jump = step(s, lift).find(e => e.kind === "leap");
    assert.ok(jump);
    const span = f.span;
    while (!f.wet) step(s);
    assert.equal(s.tick, aim.tick);
    assert.equal(f.a, aim.a);
    return { speed: jump.speed, span };
  }
  const skip = shot(11), full = shot(50);
  assert.ok(skip.span < .3);
  assert.equal(full.span, 1);
  assert.ok(full.speed > skip.speed + 11);
  const edge = { px: -8, py: 4.6, x: 8, y: 4.6 };
  const gold = { x: 0, y: 0, n: 3 };
  const bite = (fish, n = 3) => crossing({ ...edge, ...fish }, gold, { ...gold, n });
  assert.equal(bite(skip), Infinity);
  assert.ok(bite(full) < 1);
  assert.ok(bite(skip, 0) < 1);
  assert.equal(bite({ ...full, wet: true }), Infinity);
  assert.ok(bite({ ...skip, wet: true, riding: true }) < 1);
});
