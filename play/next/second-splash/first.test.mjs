import assert from "node:assert/strict";
import test from "node:test";
import { GAMES, rulesOf } from "../games.mjs";
import { mark } from "../../kit/session.mjs";
import { start, step } from "./rules.mjs";
import { swagger } from "./rival.mjs";
import { beside, clearance, CLEAR, place, PULL } from "./hint.mjs";

// The fish goes where the finger points, in every race. What the bigger
// ones ask of the rivals for it is in crew.test.mjs.
const press = (x = 200, y = 500) => ({ down: true, x, y });
const lift = { down: false, x: 0, y: 0 };

// A fish that has just come in, with nobody else about.
function landed(a = 0, level = 1, league = undefined) {
  const s = start(51, { level, league }), f = s.players[0];
  delete s.mind; delete s.minds;
  s.players.length = 1;
  s.tick = 300;
  Object.assign(f, { launches: 2, since: s.tick, a, lean: .5, coast: 30 });
  return s;
}
const heading = f => Math.atan2(f.vx, f.vy);

test("a race recorded under older rules still ends the same", async () => {
  const { game, replay } = await rulesOf("secondsplash");
  const log = [
    [0, "d", 200, 500], [31, "m", 204, 452], [58, "u", 204, 452], [170, "d", 180, 430], [262, "m", 262, 398],
    [301, "u", 262, 398], [410, "d", 210, 480], [463, "m", 138, 436], [520, "u", 138, 436], [640, "d", 190, 410],
    [702, "m", 215, 512], [748, "u", 215, 512], [860, "d", 200, 400], [930, "m", 120, 372], [968, "c", 0, 0],
    [1090, "d", 230, 470], [1140, "m", 300, 440], [1201, "u", 300, 440],
  ];
  const run = tune => replay(game, { seed: 4417, tune: { solo: 0, level: 1, ...tune }, ticks: 2986, log }).record().mark;
  assert.equal(run({ league: 1 }), "0423f2b4");
  assert.equal(run({ league: 3 }), "23bfc085");
  assert.equal(run({ level: 2, league: 4 }), "a3e65f13");
  assert.equal(run({ level: 3, league: 5 }), "d88aba32");
  assert.equal(run({ level: 4, league: 5 }), "9e64ea12");
  assert.equal(run({ level: 3, league: 2 }), "0e44a8cf");
  assert.equal(run({ level: 3, league: 6 }), "01c2a2e4");
  assert.equal(run({ level: 4, league: 6 }), "dd974746");
  assert.equal(run({ level: 1, league: 7 }), "dd052f2c");
  assert.equal(run({ level: 2, league: 8 }), "d9a56fca");
  assert.equal(run({ level: 3, league: 9 }), "9def1380");
  assert.equal(run({ level: 4, league: 9 }), "097e4766");
  assert.equal(run({ level: 1, league: 10 }), "be2ececb");
  assert.equal(run({ level: 2, league: 11 }), "7e6d6076");
  assert.equal(run({ level: 3, league: 12 }), "b3265b01");
  assert.equal(run({ level: 4, league: 12 }), "7c664a1c");
  assert.equal(run({ level: 1, league: 13 }), "3750b79f");
  assert.equal(run({ level: 2, league: 14 }), "d36aaf72");
  assert.equal(run({ level: 3, league: 15 }), "d46dac4f");
  assert.equal(run({ level: 4, league: 15 }), "ead8e425");
  assert.equal(run({ level: 4, league: 15, home: 1 }), "595cb60d");
  assert.equal(run({ level: 4, league: 15, home: 1, tide: 2 }), "27f4e197");
  assert.equal(run({ level: 4, league: 17, home: 1 }), "93728eb3");
  assert.equal(run({ level: 4, league: 17, home: 1, tide: 2 }), "7a109f83");
  for (const [level, old] of [[1, 10], [2, 11], [3, 12], [4, 12]]) assert.notEqual(run({ level, league: 15 }), run({ level, league: old }));
  assert.deepEqual([1, 2, 3, 4].map(level => start(4417, { level }).league), [16, 14, 15, 17]);
  // What every earlier version of the game wrote down stays what it was.
  for (const [league, own] of [[1, [1, 1, 1, 1]], [2, [1, 2, 2, 2]], [3, [3, 2, 2, 2]], [5, [3, 4, 5, 5]], [6, [3, 4, 6, 6]], [9, [7, 8, 9, 9]], [12, [10, 11, 12, 12]], [15, [13, 14, 15, 15]]]) {
    assert.deepEqual([1, 2, 3, 4].map(level => start(4417, { level, league }).league), own);
  }
  assert.equal(start(4417, { level: 2, league: 0 }).league, undefined);
});

test("a recording ends like the race it was made in, also when a thumb rests a little off its place", () => {
  const { begin } = GAMES.secondsplash;
  for (let seed = 1; seed <= 12; seed++) for (const level of [1, 2, 3]) {
    // The page hands a touch to the rules once, in the tick it came.
    const log = [[0, "d", 200, 500], [6, "m", 205.7, 494.3], [390, "u", 205.7, 494.3], [470, "d", 200, 500], [500, "m", 260, 430]];
    const live = start(seed, { level }), again = begin({ start, step }, seed, { level, league: live.league });
    let left = false;
    for (let i = 0; !live.over && live.tick < 1500;) {
      const due = log[i]?.[0] === live.tick ? [log[i++].slice(1)] : [];
      const [[key, x, y] = []] = due;
      step(live, key && { down: key !== "u", cancel: false, x, y });
      again.step(due.slice());
      left ||= live.tick < 390 && live.players[0].launches > 0;
      assert.equal(mark(again.s), mark(live), "seed " + seed + ", tick " + live.tick);
    }
    assert.ok(left, "the opening leap goes by itself");
  }
});

test("a recording keeps what the race before had learned, and no older one has it", () => {
  const { begin, tune } = GAMES.secondsplash, rules = { start, step };
  const habit = { points: 2, back: 0, eye: 1.3 };
  const log = [[0, "d", 200, 500], [20, "m", 150, 440], [50, "u", 150, 440], [240, "d", 200, 400], [262, "m", 262, 470], [300, "u", 262, 470]];
  const run = (s, step) => { for (let i = 0; s.tick < 700;) step(log[i]?.[0] === s.tick ? [log[i++].slice(1)] : []); return mark(s); };
  for (const level of [1, 2, 3, 4]) {
    const live = start(4417, { level, habit }), kept = JSON.parse(JSON.stringify(tune({ s: live })));
    assert.deepEqual(kept, { solo: 0, level, league: live.league, ...habit });
    const end = run(live, ([it]) => step(live, it && { down: it[0] !== "u", cancel: false, x: it[1], y: it[2] }));
    const again = begin(rules, 4417, kept);
    assert.equal(run(again.s, again.step), end);
    const without = begin(rules, 4417, { ...kept, points: 0, eye: 0 });
    assert.notEqual(run(without.s, without.step), end);
    // Nothing is written down for somebody who starts a visit.
    assert.deepEqual(tune({ s: start(4417, { level }) }), { solo: 0, level, league: live.league });
    assert.equal(start(4417, { level, habit, league: 12 }).habit, undefined);
  }
  assert.deepEqual(start(1, { habit: { points: 99, back: -4, eye: "x" } }).habit, { points: 2, back: 0, eye: 0 });
});

test("a resting finger sends the fish along its line, and keeps steering", () => {
  for (const [dx, dy] of [[0, -90], [70, -60], [-80, -50]]) {
    const s = landed(), f = s.players[0];
    step(s, press());
    step(s, press(200 + dx, 500 + dy));
    while (f.wet && s.tick < 420) step(s);
    assert.ok(s.tick - 300 > 40 && s.tick - 300 < 75, "about half a second of the game: " + (s.tick - 300));
    assert.ok(!f.wet && f.hand && !f.hand.lift);
    assert.ok(Math.abs(heading(f) - Math.atan2(dx, dy)) < .1, "along the finger");
  }
});

test("a finger that is still looking for its line gets longer", () => {
  const time = sweep => {
    const s = landed(), f = s.players[0];
    step(s, press());
    for (let i = 0; f.wet && i < 300; i++) {
      const b = sweep ? i * .11 : 0;
      step(s, press(200 + 90 * Math.sin(b), 500 - 90 * Math.cos(b)));
    }
    return s.tick - 300;
  };
  assert.ok(time(true) > time(false) + 30);
});

test("lifting early goes at once, on the same line", () => {
  const s = landed(), f = s.players[0];
  step(s, press());
  step(s, press(262, 440));
  for (let i = 0; i < 12; i++) step(s);
  assert.ok(f.wet);
  const [leap] = step(s, lift).filter(e => e.kind === "leap" && !e.who);
  assert.ok(leap);
  assert.ok(Math.abs(heading(f) - Math.atan2(62, -60)) < .1);
});

test("the finger points the same way in every race, and after the first the lift pays", () => {
  const wait = (level, dx, lifted, league) => {
    const s = landed(0, level, league), f = s.players[0];
    step(s, press());
    step(s, press(200 + dx, 440));
    while (f.wet && s.tick < 900) step(s, lifted && s.tick === 312 ? lift : undefined);
    return { ticks: s.tick - 300, off: Math.acos(Math.min(1, Math.cos(heading(f) - Math.atan2(dx, -60)))), held: !!f.hand };
  };
  for (const level of [2, 3, 4]) for (const dx of [0, 25, -40]) {
    const own = wait(level, dx), sent = wait(level, dx, true);
    assert.deepEqual([own, sent], [wait(2, dx), wait(2, dx, true)], "one thing to learn");
    assert.ok(own.off < .1 && sent.off < .1, "along the finger");
    assert.ok(own.held && own.ticks > 100 && own.ticks < 150, "just under a second: " + own.ticks);
    assert.ok(sent.ticks < 20 && own.ticks > 2 * wait(1, dx).ticks);
  }
  // On an older tape a bigger field only frees the fish, late.
  const freed = wait(3, 60, false, 5);
  assert.ok(freed.held && freed.ticks > 190 && freed.ticks < 260, "nearly two seconds: " + freed.ticks);
});

test("on an older tape a bigger race is the race it was until the late leap", () => {
  for (const level of [3, 4]) for (let seed = 1; seed <= 6; seed++) {
    const now = start(seed, { level, league: 5 }), before = start(seed, { level, league: 2 });
    while (!now.over && now.tick < 2400) {
      const t = now.tick % 170, a = seed + Math.floor(now.tick / 170) * 1.7;
      const touch = t === 0 ? press() : t === 25 ? press(200 + 80 * Math.sin(a), 500 + 80 * Math.cos(a)) : t === 130 ? lift : undefined;
      step(now, touch); step(before, touch);
    }
    const where = s => [s.tick, s.score, s.winner, s.players.map(f => [f.x, f.y, f.wet, f.launches])];
    assert.deepEqual(where(now), where(before));
  }
});

test("the drawn hand finds a place clear of the fish's face for its whole stroke", () => {
  let checked = 0;
  for (const [w, h] of [[412, 780], [360, 640], [780, 412]]) for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
    const a = i * Math.PI / 12, b = j * Math.PI / 12;
    const fish = { x: w / 2 + .4 * w * Math.sin(a), y: h / 2 + .36 * h * Math.cos(a) };
    const line = { x: Math.sin(b), y: Math.cos(b) }, pull = { x: line.x * PULL, y: line.y * PULL };
    // It looks into the open water, or along the line it is about to take.
    if (line.x * Math.sin(a) + line.y * Math.cos(a) > .3) continue;
    for (const nose of [{ x: -Math.sin(a), y: -Math.cos(a) }, line]) {
      const face = { x: fish.x + 40 * nose.x, y: fish.y + 40 * nose.y };
      assert.ok(clearance(place(beside(fish, line, w, h), pull, [face], w, h), pull, [face]) >= CLEAR);
      checked++;
    }
  }
  assert.ok(checked > 900);
  // The nearest place on the roomy side is not always clear of it.
  const face = { x: 262, y: 700 };
  assert.ok(clearance({ x: 262, y: 700 }, { x: 60, y: 0 }, [face]) < CLEAR);
});

test("on an older tape a fish that bounces on without a finger wins next to nothing", () => {
  let wins = 0, most = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = start(seed, { league: 3 });
    while (!s.over && s.tick < 9600) step(s, s.tick ? null : press());
    assert.ok(s.over);
    wins += s.winner === 0;
    most = Math.max(most, s.score[0]);
  }
  assert.ok(wins <= 2, wins + " of 30");
});

test("Red shows off when he leads and plays on when he is behind, in the first race only", () => {
  const at = (score, league = 3) => swagger({ ...start(5, { league }), score });
  assert.ok(at([0, 2]) > at([0, 1]) && at([0, 1]) > at([1, 1]));
  assert.ok(at([3, 1]) <= at([1, 1]));
  assert.equal(at([0, 4], 7), at([0, 4]));
  assert.equal(at([0, 4], 1), 0);
  for (const level of [2, 3]) assert.equal(swagger({ ...start(5, { level }), score: [0, 4, 0, 0] }), 0);
});
