import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { GAMES, look, rulesOf } from "../games.mjs";
import { K, start, step, shadow } from "./rules.mjs";
import { crossing, scatter, shoal } from "./shoal.mjs";
import { rival } from "./rival.mjs";
import { tempo } from "./pace.mjs";
import { R, water, wrap } from "./water.mjs";

const press = { down: true, x: 200, y: 500 };
const lift = { ...press, down: false };

test("one finger records all six fish, including a win by a late rival", async () => {
  const { game, replay } = await rulesOf("secondsplash");
  const winners = new Set();
  for (const [level, rivals] of [[1, 1], [2, 2], [3, 3], [4, 5]]) for (const seed of [31, 831, 1279]) {
    // In the newest first race Red would wait for the finger for ever.
    const s = start(seed, { level, league: level > 1 ? 9 : 3 });
    assert.equal(s.players.length, rivals + 1);
    if (level > 1) assert.equal(GAMES.secondsplash.says(GAMES.secondsplash.tune({ s })), `against ${rivals} fish`);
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
  const solo = start(14, { mode: "solo", level: 4 });
  const tune = GAMES.secondsplash.tune({ s: solo });
  assert.equal(replay(game, { seed: 14, tune, ticks: 0, log: [] }).record().mark, mark(look(solo)));
});

test("in a crowd, an earlier crossing beats a closer finish and a tie awards nobody", () => {
  const s = start(9, { level: 4, league: 5 });
  const g = shoal(s);
  function path(i, from, to) {
    Object.assign(s.players[i], { px: g.x + from, py: g.y, x: g.x + to, y: g.y });
  }
  s.players.forEach((_, i) => path(i, 20, 30));
  path(2, -10, 0);
  path(4, 9, 2);
  path(5, 6.5, 4);
  scatter(s, [g]);
  assert.deepEqual(s.score, [0, 0, 0, 0, 0, 1]);
  const tied = start(9, { level: 4, league: 5 });
  tied.players = s.players;
  path(1, -2, -1); path(4, 2, 1);
  scatter(tied, [g]);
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
    const s = start(74, { league: 1 });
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
    const s = start(51, { league: 1 }), f = s.players[0];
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

test("on an older tape Rose races the current school while Violet gives it up, except at match point", () => {
  const s = start(27, { level: 3, league: 5 }), [white] = s.players;
  const g = shoal(s);
  Object.assign(white, { wet: false, launches: 1, x: g.x, y: g.y + 30, vx: 0, vy: -40 });
  function decide(side) {
    const b = structuredClone(s.minds[side - 1]);
    b.next = 0;
    rival(s, side, K, b);
    assert.equal(b.choice, null);
    assert.ok(b.queue[0].tick >= 27);
    return b.queue[0];
  }
  const violet = decide(3);
  assert.equal(violet.n, 1);
  assert.equal(decide(2).n, 0);
  white.hand = { dx: .85, dy: -.2, spread: 1 };
  assert.deepEqual(decide(3), violet, "the other hand is private");
  s.score[0] = 4;
  assert.equal(decide(3).n, 0);
});

test("Jade commits a delayed stroke to a visible shoulder moving towards food", () => {
  const s = start(310, { level: 4 });
  s.tick = 150;
  const f = s.players[4], b = s.minds[3];
  f.a = wrap(shoal(s).a - 1.54);
  f.launches = 1;
  const wake = { tick: 0, a: wrap(f.a - 2.7), who: 0 };
  s.waves.push(wake);
  rival(s, 4, K, b);
  const plan = b.queue[0];
  assert.equal(plan.ride.side, 1);
  assert.ok(plan.ride.until > plan.tick);
  assert.equal(b.aim, 0);
  s.tick = plan.tick;
  f.hand = { ...press };
  rival(s, 4, K, b);
  assert.equal(b.ride, plan.ride);
  assert.ok(b.aim > 0);
  s.waves[0].a = wrap(f.a + 2.7);
  s.tick += 9;
  rival(s, 4, K, b);
  assert.equal(b.queue.at(-1).ride, undefined);
  assert.equal(b.ride, plan.ride, "do not read the new wave instantly");
});

test("an aimed stroke gets one breath even in a crowd, then the whole sea runs free", () => {
  const s = start(240, { level: 3 }), [f] = s.players;
  f.launches = 2;
  step(s, press);
  for (let i = 0; i < 30; i++) step(s);
  assert.equal(tempo(s), 1);
  step(s, { ...press, y: 412 });
  const moving = tempo(s);
  for (let i = 0; i < 9; i++) step(s);
  assert.ok(moving > .88 && tempo(s) < .5);
  step(s, lift);
  assert.equal(tempo(s), 1);
});

test("the cup can keep a real line through a rolling finger but yields to a new heading", () => {
  function plant(offset) {
    const s = start(62), f = s.players[0];
    delete s.mind;
    s.tick = 380;
    f.since = s.tick;
    f.launches = 1;
    s.grounds[0].drift = 0;
    step(s, press);
    step(s, { down: true, x: 200 + offset, y: 408 });
    for (let j = 0; j < 14; ++j) step(s);
    return s;
  }
  const wide = plant(46);
  assert.equal(shadow(wide).pass, false);
  assert.equal(wide.players[0].hand.seat, undefined, "never supply a missing line");
  const s = plant(0), f = s.players[0];
  const angle = f.hand.seat;
  assert.ok(angle && shadow(s).pass);
  for (const x of [211, 224, 239, 232, 243, 252, 265]) {
    step(s, { down: true, x, y: 416 });
    assert.equal(f.hand.seat, angle);
    assert.ok(shadow(s).pass);
  }
  const held = structuredClone(s);
  step(held, lift);
  assert.equal(Math.abs(held.players[0].vx), 0);
  while (!held.players[0].wet && held.tick < 720) step(held);
  assert.equal(held.score[0], 1);
  // Stop at that new angle for a thumb roll. It takes over even
  // though the old line went through the middle of the school.
  for (let i = 0; i < K.roll; i++) step(s);
  assert.equal(f.hand.seat, undefined);
  assert.equal(shadow(s).pass, false);
  step(s, lift);
  assert.ok(f.vx > 15);
  const other = plant(0);
  step(other, press);
  assert.equal(other.players[0].hand.seat, undefined, "pulling back lets go at once");
});
