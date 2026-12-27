import test from "node:test";
import assert from "node:assert/strict";
import { END, fall } from "./fall.mjs";
import { start, step } from "./rules.mjs";
import { replay, short } from "./light.mjs";
import { arc, invitation } from "./invite.mjs";
import { link, openLink } from "./link.mjs";

// One actual match, played with a quarter-second delay. Each segment
// records the displacement from the last point and its length in ticks.
const play = [
  [132, 366, [-80, 5, 45], [0, 0, 5]],
  [111, 474, [-63, -14, 45], [0, 0, 13]],
  [359, 478, [-90, -4, 38], [0, 0, 13]],
  [322, 492, [-98, 18, 49], [0, 0, 3], [-42, -49, 28], [0, 0, 12],
    [110, 112, 42], [-82, 32, 24], [-17, 42, 37]],
  [132, 666, [-76, -35, 42], [0, 0, 8]],
  [67, 446, [-28, -42, 39], [0, 0, 12]],
  [94, 344, [-29, 18, 42], [0, 0, 8]],
  [91, 46, [-31, 68, 52], [0, 0, 42], [116, 32, 51], [0, 0, 21], [-81, -74, 34]],
];

test("a buried catch wakes, saves violet and then violet's own last swing gives amber the match", () => {
  const s = start(62872, { level: 2 }), turns = [], wakes = [], echoes = [];
  function tick(...row) {
    step(s, row.length ? [row] : []);
    for (const e of s.events) {
      if (s.round !== 4) continue;
      if (e.kind === "wake") wakes.push(e.at);
      if (e.kind === "echo" && e.recalled) echoes.push(e.side);
      if (e.kind === "release") turns.push(openLink(link(s)));
    }
  }
  for (const [x, y, ...segments] of play) {
    while (s.phase !== "ready" && s.phase !== "over" && s.tick < 12000) tick();
    assert.equal(s.phase, "ready");
    tick("d", x, y);
    for (const [dx, dy, n] of segments) {
      const a = s.grab.x, b = s.grab.y;
      for (let k = 1; k <= n; k++) tick("m", Math.round(a + dx * (k / n)), Math.round(b + dy * (k / n)));
    }
    tick("u", s.grab.x, s.grab.y);
  }
  while (s.phase === "fall") tick();
  assert.deepEqual(s.score, [3, 2]);
  assert.deepEqual(turns.map(t => Math.round(t.path.x[END])), [180, 301, 32, 286, 120, 202, 199]);
  const [, , slept, saved, , , last] = turns;
  const power = (turn, at) => turn.path.pulls.find(h => h.at === at).power;
  const omit = (turn, at) => fall(turn.world, turn.moves.filter(m => m.at !== at));
  assert.equal(power(slept, 335), 0);
  assert.ok(power(saved, 335) > 240);
  assert.ok(wakes.includes(335));
  assert.deepEqual(saved.recalled, [335]);
  assert.equal(saved.save, 335);
  assert.deepEqual(echoes, [0, 1]);
  assert.equal(omit(saved, 335).side, 0);
  assert.equal(saved.path.side, 1);
  // Light the new stroke first. Switch to the older one at impact,
  // while the star is still on it, and keep it bright at the landing.
  const hit = saved.path.pulls.find(h => h.at === saved.save);
  while (saved.cursor + saved.rate < hit.when) step(saved);
  assert.equal(replay(saved)?.lead.at, saved.moves.at(-1).at);
  step(saved);
  assert.equal(replay(saved)?.lead.at, 335);
  while (saved.phase === "fall") step(saved);
  assert.equal(replay(saved)?.lead.at, 335);
  for (let i = 0; i < 110; i++) step(saved);
  assert.equal(replay(saved), undefined);
  assert.equal(omit(last, 121).side, 1);
  assert.equal(last.save, 121);
  assert.equal(last.path.side, 0);
  // One grip left at two points each. Touch it, let it go, then
  // handle an interruption. Both must leave the winning swing open.
  const decider = turns.at(-2), waiting = link(decider);
  assert.equal(decider.free.length, 1);
  for (const kind of ["u", "c"]) {
    step(decider, [["d", 91, 46], [kind, 91, 46]]);
    assert.equal(link(decider), waiting);
    assert.deepEqual(decider.score, [2, 2]);
    assert.equal(decider.phase, "ready");
    assert.equal(decider.turn, 0);
    assert.equal(decider.free.length, 1);
  }
  assert.deepEqual(last.free, []);
  assert.deepEqual(last.path, s.path);
  while (last.phase === "fall") step(last);
  assert.deepEqual(last.score, s.score);
  assert.equal(replay(last).settled, true);
  assert.equal(replay(last).lead.at, 121);
});

test("after a pull that was not enough the picture knows whose it was and how far the middle still was", () => {
  let misses = 0, kept = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = start(seed, { level: 1 }); let pull = null, times = 0;
    for (let t = 0; t < 20000 && s.phase !== "over"; t++) {
      let rows = [];
      if (s.phase === "ready" && !s.turn && !pull && s.age > 30) pull = { g: invitation(s), i: 0, k: times++ % 3 ? 1 : .4 };
      if (pull) { const { g, k } = pull, i = pull.i++, u = Math.min(1, i / 60) * k; rows = [[i ? i > 60 ? "u" : "m" : "d", g.x + g.dx * u, g.y + arc(g.dy, u)]]; if (i > 60) pull = null; }
      step(s, rows);
      if (!s.events.some(e => e.kind === "land") || s.point < 0) { if (s.phase !== "point") assert.equal(short(s), null); continue; }
      const it = short(s), by = s.moves.at(-1).side;
      if (by === s.point) { kept++; assert.equal(it, null); assert.equal(s.free.length, 0, "a point with trail left to pull"); continue; }
      misses++; assert.equal(it.side, by); assert.ok(it.far * (s.point ? -1 : 1) >= 0, "the middle lies towards whoever missed"); assert.equal(it.x + it.far, 200);
    }
  }
  assert.ok(misses > 20 && kept, misses + " misses, " + kept + " without a trail");
});
