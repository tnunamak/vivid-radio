import assert from "node:assert/strict";
import test from "node:test";
import { mark } from "../../kit/session.mjs";
import { rulesOf } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { sight, throws } from "./sight.mjs";
import { tempo } from "./pace.mjs";
import { strikes } from "./voices.mjs";

// Three strokes into a short chase. Violet has the catch on its fin.
// The ring released on 459 will reach it three ticks before it scores.
const seed = 619295249;
const log = [
  [0, "d", 200, 500], [26, "u", 200, 490],
  [205, "d", 197, 519], [300, "m", 188.3, 568.4], [323, "u", 200, 490],
  [440, "d", 200, 480], [444, "m", 180, 460], [458, "u", 200, 490],
];

// The places are from races with the older aim, 5. A throw is the same in both.
function hold(seed, level, log, tick, league = 5) {
  const s = start(seed, { level, league });
  for (let i = 0; s.tick < tick;) {
    const row = log[i];
    if (row?.[0] === s.tick) {
      i++;
      step(s, { down: row[1] !== "u", x: row[2], y: row[3] });
    } else step(s);
  }
  return s;
}

test("a white edge tells the truth about this lift, even with older waves in play", () => {
  const s = hold(seed, 3, log, 458), before = mark(s), guide = sight();
  assert.deepEqual(s.meal, { who: 3, tick: 405, n: 1 });
  assert.equal(s.players[0].curl, 1);
  const seen = guide.read(s);
  assert.deepEqual(seen.targets, [{ who: 3, take: true }]);
  assert.equal(mark(s), before);
  assert.equal(guide.read(s).targets, seen.targets);
  assert.ok(tempo(s, guide.slow) < .1);
  const wait = structuredClone(s);
  const [mine,,, theirs] = s.score;
  step(s, { down: false });
  assert.equal(tempo(s, guide.slow), 1);
  assert.deepEqual(throws(s), []);
  while (s.tick < 470) step(s);
  const loss = s.events.find(e => e.kind === "spill");
  assert.ok(loss.meal && loss.wave === 459 && loss.who === 3 && loss.from === 0);
  assert.equal(s.splash.origin, s.waves.find(w => w.tick === 459 && w.who === 0).a);
  assert.equal(s.score[0], mine + 1);
  assert.equal(s.score[3], theirs);
  assert.ok(!s.meal && tempo(s) < .4);
  const notes = [];
  strikes(s, false, name => notes.push(name));
  assert.deepEqual(notes, ["snap"]);
  while (wait.tick < 473) step(wait);
  assert.equal(wait.score[0], mine);
  assert.equal(wait.score[3], theirs + 1);
  // Violet has scored. The edge moves to Red, whose meal is still
  // in the future. Another opening must not buy more time to think.
  assert.deepEqual(guide.read(wait).targets, [{ who: 1, take: true }]);
  assert.ok(guide.slow < wait.tick);
  step(wait, { down: false });
  while (wait.tick < 564 && !wait.splash) step(wait);
  assert.ok(wait.events.some(e => e.kind === "spill" && e.who === 1 && e.wave === 474));
  assert.equal(wait.score[0], mine + 1);
  while (s.tick < 522) step(s);
  assert.equal(s.splash, undefined);
  guide.reset();
  assert.equal(guide.slow, -1);
});

test("the player's previous ring cannot light a false opening for the next one", () => {
  const s = hold(seed, 3, log, 458);
  // Two rings almost on top of one another. The older one hits first.
  s.waves.push({ tick: 457, who: 0, a: s.players[0].a, side: -1, swell: 1.17 });
  assert.deepEqual(throws(s), []);
  step(s, { down: false });
  while (s.tick < 470) step(s);
  assert.ok(s.events.some(e => e.kind === "spill" && e.who === 3 && e.wave === 457));
});

test("the same landing can pay for a breaking wave now or a much wider catch later", () => {
  const early = hold(seed, 3, log, 458), late = structuredClone(early);
  step(early, { down: false });
  for (let i = 0; i < 42; i++) step(late, { down: true, x: 231, y: 395 });
  assert.deepEqual(throws(late), []);
  step(late, { down: false });
  assert.ok(early.waves.at(-1).swell > 1);
  assert.equal(late.waves.at(-1).swell, undefined);
  assert.ok(late.players[0].span > early.players[0].span + .8);
});

test("kicking off the other shoulder can rescue a race without taking the bite", () => {
  const s = hold(1840173990, 4, [
    [0, "d", 200, 500], [31, "u", 200, 490], [202, "d", 200, 490],
    [222, "m", 245, 565], [285, "m", 240, 580], [305, "u", 200, 490],
    [403, "d", 200, 480], [419, "m", 200, 400], [437, "m", 100, 500],
  ], 445);
  assert.deepEqual(throws(s), [{ who: 3, take: false }]);
  const wait = structuredClone(s), scores = s.score.slice();
  step(s, { down: false });
  while (s.tick < 481) step(s);
  assert.ok(s.events.some(e => e.kind === "spill" && e.who === 3 && e.wave === 446));
  assert.deepEqual(s.score, scores);
  while (wait.tick < 510) step(wait);
  assert.equal(wait.score[3], scores[3] + 1);
});

test("a recorded four-fish race from before the loose catch keeps its result", async () => {
  const { game, replay } = await rulesOf("secondsplash");
  const race = replay(game, { seed, tune: { level: 3, league: 1 }, ticks: 1759, log });
  assert.equal(race.record().mark, "c0a09945");
});

test("the winning school bursts where the catch settled, even with the next one on the way", async () => {
  await import("../../glass.mjs");
  const { fry } = await import("./fry.mjs");
  const s = hold(seed, 3, log, 458);
  s.score[3] = 4;
  while (s.tick < 473) step(s);
  assert.equal(s.winner, 3);
  const effect = fry(), food = effect.group.children[0];
  effect.draw(s, s.tick / 120, null, 640);
  assert.equal(food.count, 16);
  const winner = s.players[3], a = food.instanceMatrix.array;
  for (let j = 0; j < food.count; j++) {
    assert.ok(Math.hypot(a[j * 16 + 12] - winner.x, a[j * 16 + 13] + winner.y) < 10);
  }
});
