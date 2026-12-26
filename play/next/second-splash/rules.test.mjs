import test from "node:test";
import assert from "node:assert/strict";
import { mark } from "../../kit/session.mjs";
import { STEP } from "../../kit/run.mjs";
import { rulesOf, look } from "../games.mjs";
import { K, start, step, shadow } from "./rules.mjs";
import { C, HALF, LIFE, R, point, water, wrap } from "./water.mjs";
import { REACH, migration, shoal } from "./shoal.mjs";
import { onWater } from "./lens.mjs";

const press = (dx = 0, down = true) => ({ x: 200 + dx, y: 500, down });

test("point across a tall screen without lengthening the stroke", () => {
  for (const aspect of [360 / 800, 390 / 844, 414 / 736, 1, 1.78]) {
    for (const side of [-1, 1]) {
      // A 3:4 chord as it appears at the centre of the picture.
      const dx = side * 30 * Math.min(1, aspect / .87), dy = -40;
      const { x, y } = onWater(dx, dy, aspect);
      assert.ok(Math.abs(x / y + side * .75) < 1e-9);
      assert.ok(Math.abs(Math.hypot(x, y) - Math.hypot(dx, dy)) < 1e-9);
    }
    assert.deepEqual(onWater(0, 0, aspect), { x: 0, y: 0 });
  }
});

test("brace toward the middle to steady a shot, stroke along the beach to skate", () => {
  for (const a of [0, .55, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    function advance(inward) {
      const s = start(211, { mode: "solo" }), f = s.players[0];
      Object.assign(f, { a }, point(a, R - K.depth));
      step(s, press());
      for (let i = 1; i <= 14; i++) step(s, {
        down: true, x: 200 + (41 * Math.cos(a) - inward * Math.sin(a)) * i / 14,
        y: 500 - (41 * Math.sin(a) + inward * Math.cos(a)) * i / 14,
      });
      while (s.tick < 21) step(s);
      const first = shadow(s), { x, y } = f;
      while (s.tick < 57) step(s); // Three tenths of a second to see and release.
      const last = shadow(s);
      return { travel: Math.hypot(f.x - x, f.y - y), drift: Math.hypot(last.x - first.x, last.y - first.y) };
    }
    const brace = advance(72);
    assert.ok(brace.drift < .5 && brace.travel < .5);
    assert.ok(advance(0).travel > 2.5);
  }
});

test("hold to press into quiet water, lift early to keep the speed of a hot landing", () => {
  function jump(ticks, spring) {
    const s = start(9, { mode: "solo" }), f = s.players[0];
    if (spring) Object.assign(f, { spring, launches: 1 });
    step(s, press());
    while (s.tick < ticks) step(s);
    const depth = f.y;
    const leap = step(s, press(0, false)).find(e => e.kind === "leap");
    while (f.launches === 1 && s.tick < ticks + 340) step(s);
    return { depth, speed: leap.speed, rebound: Math.hypot(f.vx, f.vy) };
  }
  const tap = jump(2), hold = jump(72);
  assert.ok(hold.depth > tap.depth + .4 && hold.speed > tap.speed + 1);
  assert.ok(hold.rebound > 68 && tap.rebound > 68);
  assert.ok(jump(72, 36).speed > jump(2, 36).speed + 4);
  assert.ok(jump(72, 62).speed < jump(2, 62).speed - 3);
});

test("digging both fins in steadies the line through a breaking wave and keeps its speed", () => {
  for (const a of [0, Math.PI / 2, -2.66]) for (const side of [-1, 1]) {
    function ride(inward) {
      const s = start(77, { mode: "solo" }), f = s.players[0];
      Object.assign(f, { a }, point(a, R - K.depth));
      step(s, press());
      step(s, { down: true, x: 200 - inward * Math.sin(a), y: 500 - inward * Math.cos(a) });
      while (s.tick < 220) step(s);
      s.waves.push({ who: 1, tick: 5, a: wrap(a + side * (Math.PI - .22)) });
      const before = shadow(s);
      for (let i = 0; i < 30; i++) step(s);
      const drift = R * wrap(shadow(s).a - before.a);
      const leap = step(s, press(0, false)).find(e => e.kind === "leap");
      return { drift, speed: leap.speed };
    }
    const loose = ride(0), braced = ride(91);
    assert.ok(Math.abs(loose.drift) > 18);
    assert.ok(Math.abs(braced.drift) < REACH / 2);
    assert.ok(braced.speed > 65 && Math.abs(braced.speed - loose.speed) < .1);
  }
});

test("the circle closes at the opposite pole, from every takeoff", () => {
  for (const a of [-2.4, -.77, 0, 1.73, 3.04]) {
    const s = { waves: [{ tick: 1, a }] };
    const due = 1 + HALF / C / STEP, peak = a + Math.PI;
    const crest = water(s, peak, due);
    assert.ok(crest.height > 3 && Math.abs(crest.slope) < 1e-10);
    assert.ok(water(s, peak, due - 6).rise > 30);
    assert.ok(water(s, peak, due + 6).rise < -30);
    const left = water(s, peak - .1, due - 9), right = water(s, peak + .1, due - 9);
    assert.ok(left.slope < 0 && right.slope > 0 && Math.abs(left.slope + right.slope) < 1e-10);
    assert.equal(water(s, peak, LIFE + 2).height, 0);
  }
});

// Start a turn a quarter of a second after seeing the wave cross the
// equator. Ease off before contact. No sideways input on the way out.
function bank(dx, delay, flat = false) {
  const s = start(7, { mode: "solo" }), f = s.players[0], first = 2 + Math.round(HALF / 2 / C / STEP) + delay;
  const arrivalTime = 2 + Math.round(2 * (R - K.depth) / K.speed / STEP);
  const release = 2 + Math.round(HALF / C / STEP) + 2;
  let arrival, leap;
  const log = [];
  for (let i = 0; i < 620; i++) {
    const turn = dx * Math.max(0, Math.min(1, (i - first) / 15, (arrivalTime - 8 - i) / 14));
    const hand = i < 2 ? press(0, !i) : i >= first && i <= release ? press(turn, i !== release) : null;
    if (hand) log.push([i, !hand.down ? "u" : i === first || !i ? "d" : "m", hand.x, hand.y]);
    if (flat) s.waves.length = 0;
    for (const e of step(s, hand)) {
      if (e.kind === "land" && f.launches === 1) arrival = s.tick;
      if (e.kind === "leap" && f.launches === 2) leap = e;
      if (e.kind === "land" && f.launches === 2) return { s, f, arrival, leap, log };
    }
  }
  assert.fail("the return flight never landed");
}

test("beat the wave, then take either shoulder to reach a different patch", () => {
  const straight = bank(0, 30);
  assert.ok(straight.arrival < 2 + HALF / C / STEP);
  assert.ok(straight.leap.speed > K.speed * 1.6 && Math.abs(straight.f.x) < .01);
  for (const lag of [24, 30, 36]) for (const side of [-1, 1]) {
    const run = bank(side * 48, lag), still = bank(side * 48, lag, true);
    assert.ok(Math.abs(run.f.x + .625 * R * side) < 5 && run.f.y > R * .5, run.f.x);
    assert.ok(Math.abs(still.f.x) < 4);
    assert.ok(run.s.tick + 55 < still.s.tick);
  }
});

test("the shadow forecasts actual contact without changing the match", () => {
  const s = start(1, { mode: "solo" });
  step(s, press());
  step(s, press(-20));
  const before = mark(s), forecast = shadow(s);
  assert.equal(mark(s), before);
  step(s, press(-20, false));
  while (!s.players[0].wet && s.tick < 260) step(s);
  const f = s.players[0];
  assert.deepEqual([forecast.tick, forecast.x, forecast.y], [s.tick, f.x, f.y]);
  assert.ok(Math.hypot(f.x, f.y) < R);
});

test("the light calls a glancing catch even when the landing is two catch radii beyond it", () => {
  const s = start(5, { mode: "solo" });
  s.grounds[0].a = 1.34;
  step(s, press());
  for (let t = 0; t < 20; t++) step(s, press(60));
  const spot = shadow(s), school = shoal(s, 0, spot.tick);
  assert.ok(Math.hypot(school.x - spot.x, school.y - spot.y) > 2 * REACH);
  assert.equal(spot.pass, true);
  step(s, press(60, false));
  while (s.tick < spot.tick) step(s);
  assert.equal(s.score[0], 1);
  const miss = start(5, { mode: "solo" });
  miss.grounds[0].a = 1.34;
  assert.equal(shadow(miss).pass, false);
});

test("a committed rival can light a cut to the next school, unless this catch wins", () => {
  const s = start(31, { mode: "versus" });
  Object.assign(s.grounds[0], { a: Math.PI / 2, drift: 0 });
  Object.assign(s.grounds[1], { a: Math.PI, drift: 0 });
  Object.assign(s.players[1], {
    x: 10, y: 0, a: Math.PI / 2, wet: false, launches: 1, vx: 40, vy: 0,
  });
  step(s, press(), press());
  const before = mark(s), red = shadow(s, 1);
  assert.equal(red.hit.n, 0);
  assert.equal(shadow(s).pass, false);
  const cut = shadow(s, 0, [red.hit]);
  assert.equal(cut.hit.n, 1);
  assert.equal(mark(s), before);
  const matchPoint = structuredClone(s);
  matchPoint.score[1] = 4;
  assert.equal(shadow(matchPoint, 0, [red.hit]).pass, false);
  const actual = [];
  for (let i = 0; i < 260; i++) {
    for (const e of step(s, i ? null : press(0, false))) {
      if (e.kind === "scatter") actual.push([e.who, s.tick]);
    }
  }
  assert.deepEqual(actual, [[1, red.hit.tick], [0, cut.hit.tick]]);
});

test("rolling a thumb off the glass keeps the aim from just before release", () => {
  for (const bias of [-32, 0, 34]) {
    const s = start(1, { mode: "solo" });
    step(s, press());
    for (let i = 1; i <= 48; i++) step(s, press(bias * Math.min(1, i / 16)));
    const target = shadow(s);
    for (const direction of [-1, 1]) {
      const match = structuredClone(s);
      for (let i = 1; i <= 4; i++) step(match, press(bias + i * 3 * direction));
      const aim = shadow(match);
      step(match, press(bias + 15 * direction, false));
      const actual = shadow(match);
      assert.ok(Math.hypot(target.x - actual.x, target.y - actual.y) < 1);
      assert.deepEqual([actual.x, actual.y, actual.tick], [aim.x, aim.y, aim.tick]);
    }
  }
});

test("lifting on each frame of the rising bank takes you where the shadow said", () => {
  const s = start(7, { mode: "solo" });
  const actions = new Map([[0, press()], [1, press(0, false)], [156, press()], [177, press(50)], [218, press()]]);
  for (let i = 0; i < 254; i++) {
    step(s, actions.get(i));
    if (i < 238) continue;
    const copy = structuredClone(s), f = copy.players[0], aim = shadow(s);
    step(copy, press(0, false));
    while (!f.wet && copy.tick < 600) step(copy);
    assert.deepEqual([aim.tick, aim.x, aim.y], [copy.tick, f.x, f.y]);
  }
});

test("a recorded bank reaches the exact same wave, speed and shore", async () => {
  const { s, log } = bank(-48, 30), { game, replay } = await rulesOf("secondsplash");
  const tape = { seed: s.seed, ticks: s.tick, log, tune: { solo: 1 } };
  assert.equal(replay(game, tape).record().mark, mark(look(s)));
  assert.notEqual(replay(game, { ...tape, log: log.slice(0, 2) }).record().mark, mark(look(s)));
});

test("a duel aimed at seven shores keeps its mark from the one-rival release", async () => {
  // Recorded on 594881a. Even regrouping Red's lean and bank changes this mark.
  const log = [
    [0, "d", 200, 465], [19, "m", 198, 378], [62, "u", 198, 378],
    [292, "d", 200, 465], [311, "m", 235, 545], [354, "u", 235, 545],
    [471, "d", 200, 465], [490, "m", 124, 507], [533, "u", 124, 507],
    [589, "d", 200, 465], [608, "m", 169, 384], [651, "u", 169, 384],
    [765, "d", 200, 465], [784, "m", 195, 552], [827, "u", 195, 552],
    [921, "d", 200, 465], [940, "m", 147, 396], [983, "u", 147, 396],
    [1072, "d", 200, 465], [1091, "m", 266, 521], [1134, "u", 266, 521],
  ];
  const { game, replay } = await rulesOf("secondsplash");
  const race = replay(game, { seed: 9, tune: { level: 1 }, ticks: 1285, log });
  assert.equal(race.record().mark, "e8e8561a");
});

test("a complete tap between frames and a cancelled stroke arrive in order", async () => {
  const log = [
    [0, "d", 221, 500], [0, "m", 212.5, 488], [0, "u", 212.5, 488],
    [4, "d", 72, 641], [5, "m", 59, 620], [5, "m", 52, 616], [5, "c", 0, 0],
    [130, "d", 200, 500], [138, "m", 236, 492], [167, "u", 234, 493],
  ];
  const expected = start(390, { level: 2, league: 0 });
  const inputs = new Map([
    [0, { down: true, x: 221, y: 500 }], [1, { down: false, x: 212.5, y: 488 }],
    [4, { down: true, x: 72, y: 641 }], [5, { cancel: true }],
    [130, press()], [138, { down: true, x: 236, y: 492 }], [167, { down: false }],
  ]);
  for (let i = 0; i < 365; i++) step(expected, inputs.get(i));
  const { game, replay } = await rulesOf("secondsplash");
  const tape = { seed: 390, ticks: 365, log, tune: { solo: 0, level: 2 } };
  assert.equal(replay(game, tape).record().mark, mark(look(expected)));
  for (const [i, old] of ["d301626e", "2d02363c", "ecf36026"].entries()) {
    assert.equal(replay(game, { ...tape, ticks: 1290, tune: { level: i + 1 } }).record().mark, old);
  }
  assert.notEqual(replay(game, { ...tape, tune: { level: 1 } }).record().mark, mark(look(expected)));
});

test("a held rival can ride the same rising face", () => {
  const s = start(5, { mode: "versus" }), f = s.players[1];
  f.a = Math.PI;
  step(s, press(), press());
  step(s, press(0, false));
  for (let i = 2; i < 254; i++) step(s);
  const leap = step(s, null, press(0, false)).find(e => e.kind === "leap" && e.who === 1);
  assert.equal(leap.from, 0);
  assert.ok(leap.speed > 65);
});

// Catch the first wave and fly back. Red leaps while we are still in the
// air. Begin turning with its wave half a second later, plus hand delay.
function follow(dir, lag, flat) {
  const s = start(5, { mode: "versus" }), [f, red] = s.players;
  red.a = -dir * 1.4;
  Object.assign(s.grounds[1], { a: dir * 1.34, drift: 0 });
  const touches = new Map([[0, press()], [1, press(0, false)], [152, press()],
    [256, press(0, false)], [327, press()]]);
  let caught, pace = 0;
  for (let t = 0; t < 510; t++) {
    const start = 288 + 56 + lag;
    const tilt = dir * Math.max(0, t - 400) * STEP * 1.49;
    const length = Math.min(1, (t - start) / 14) * 96 * dir;
    const turn = { down: true, x: 200 + length * Math.cos(tilt), y: 500 - length * Math.sin(tilt) };
    const opponent = t === 0 || t === 289 ? press() : t === 288 ? press(0, false) : null;
    const events = step(s, t > start ? turn : touches.get(t), opponent);
    if (flat) s.waves = s.waves.filter(w => w.who === 0);
    if (events.some(e => e.kind === "surf" && !e.who && e.from === 1)) caught = true;
    if (t > 390 && f.wet) pace = Math.max(pace, dir * f.coast);
  }
  return { caught, pace, score: s.score[0], launches: f.launches };
}

test("a fast return can surf red's front around the wall to a second catch", () => {
  for (const side of [-1, 1]) for (const lag of [24, 30, 36]) {
    const run = follow(side, lag, false), still = follow(side, lag, true);
    assert.ok(run.caught && run.pace > C * .92);
    assert.equal(run.launches, 2);
    assert.equal(run.score, 2);
    assert.ok(!still.caught && still.pace <= K.skate && still.score === 1, JSON.stringify(still));
  }
});

test("one ride gives one cue even when drag briefly takes the speed below forty", () => {
  const s = start(3, { mode: "solo" }), f = s.players[0];
  step(s, press());
  Object.assign(f, { coast: 36, spring: 58 });
  s.tick = 74;
  s.waves.push({ tick: 0, who: 1, a: -1 });
  const cue = () => step(s, press(91)).some(e => e.kind === "surf");
  assert.ok(cue());
  f.coast = 40.1;
  assert.equal(cue(), false);
});

test("different draws make different routes, and on an older tape an idle player can lose", () => {
  const draws = new Set();
  for (let seed = 1; seed < 10; seed++) {
    const s = start(seed, { league: 3 });
    draws.add(Math.round(s.grounds[1].a * 10));
    for (let i = 0; i < 3600 && !s.over; i++) step(s, i ? null : press());
    assert.equal(s.winner, 1, "seed " + seed);
    assert.equal(s.score[1], 5);
    const end = mark(s);
    step(s, press(10, false));
    assert.equal(mark(s), end);
  }
  assert.ok(draws.size >= 4);
});

test("the first opponent watches a long opening hold and gives the turn away before leaping", () => {
  for (const duration of [96, 154, 222]) {
    const s = start(29, { league: 1 });
    let winding, away, first;
    for (let t = 0; t < 520; t++) {
      const events = step(s, t === 0 ? press() : t === duration ? press(0, false) : null);
      if (s.players[1].hand) winding ??= s.tick;
      if (events.some(e => e.who === 1 && e.kind === "leap")) away ??= s.tick;
      first ??= events.find(e => e.kind === "scatter")?.who;
    }
    assert.ok(winding > duration && away - winding >= 48);
    assert.equal(first, 0);
  }
});

test("red can correct a bad first read when the school is close", () => {
  const s = start(1363, { league: 3 });
  for (let i = 0; i < 120 * 40 && !s.over; i++) step(s, i ? null : press());
  assert.equal(s.winner, 1);
});

test("the scattered school has to reach the next feeding ground before another point", () => {
  const s = start(431, { mode: "versus" });
  for (const [i, f] of s.players.entries()) {
    const p = shoal(s, i);
    Object.assign(f, { a: p.a, x: p.x, y: p.y });
  }
  step(s, press(), press());
  assert.deepEqual(s.score, [1, 0]);
  for (let t = 0; t < 45; t++) step(s);
  assert.deepEqual(s.score, [1, 0]);
});

test("a tide carrying the destination past the opposite pole doesn't flip the migrating fry", () => {
  const s = start(3, { mode: "solo" });
  s.gather = { a: 0, tick: 0, side: 1 };
  let previous = 0;
  for (let i = 1; i < 180; i++) {
    s.tick = i;
    const goal = { a: wrap(Math.PI + (i - 72) * .001) };
    const { a, turn, part } = migration(s, goal);
    const now = a + turn * part;
    assert.ok(now >= previous && now - previous < .017, previous + " to " + now);
    previous = now;
  }
  assert.ok(previous > 2.8);
});
