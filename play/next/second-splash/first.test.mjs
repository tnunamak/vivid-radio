import assert from "node:assert/strict";
import test from "node:test";
import { rulesOf } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { swagger } from "./rival.mjs";

// The rules of the very first race. Everything after it is as it was.
const press = (x = 200, y = 500) => ({ down: true, x, y });
const lift = { down: false, x: 0, y: 0 };

// A fish that has just come in, with nobody else about.
function landed(a = 0) {
  const s = start(51), f = s.players[0];
  delete s.mind;
  s.tick = 300;
  Object.assign(f, { launches: 2, since: s.tick, a, lean: .5, coast: 30 });
  return s;
}
const heading = f => Math.atan2(f.vx, f.vy);

test("a race recorded before the first race changed still ends the same", async () => {
  const { game, replay } = await rulesOf("secondsplash");
  const log = [
    [0, "d", 200, 500], [31, "m", 204, 452], [58, "u", 204, 452], [170, "d", 180, 430], [262, "m", 262, 398],
    [301, "u", 262, 398], [410, "d", 210, 480], [463, "m", 138, 436], [520, "u", 138, 436], [640, "d", 190, 410],
    [702, "m", 215, 512], [748, "u", 215, 512], [860, "d", 200, 400], [930, "m", 120, 372], [968, "c", 0, 0],
    [1090, "d", 230, 470], [1140, "m", 300, 440], [1201, "u", 300, 440],
  ];
  const run = tune => replay(game, { seed: 4417, tune: { solo: 0, level: 1, ...tune }, ticks: 2986, log }).record().mark;
  assert.equal(run({ league: 1 }), "0423f2b4");
  assert.notEqual(run({ league: 3 }), "0423f2b4");
  assert.equal(start(4417).league, 3);
  for (const level of [2, 3, 4]) assert.equal(start(4417, { level }).league, 2);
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

test("a finger that never points wins next to nothing", () => {
  let wins = 0, most = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = start(seed);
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
  assert.equal(at([0, 4], 1), 0);
  assert.equal(swagger({ ...start(5, { level: 3 }), score: [0, 4, 0, 0] }), 0);
});
