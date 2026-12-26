import assert from "node:assert/strict";
import test from "node:test";
import { start, step } from "./rules.mjs";
import { shoal } from "./shoal.mjs";
import { throws } from "./sight.mjs";

// In races 3 and up White aims as easily as in the first two. The rivals
// make up for it with better races, and with nothing that White can't do.

// Points at the gold all the time. Lifts WAIT ticks after each landing.
function race(seed, level, league, see = () => {}, wait = 50) {
  const s = start(seed, { level, league });
  let fresh = true;
  while (!s.over && s.tick < 9600) {
    const f = s.players[0], g = shoal(s), far = Math.hypot(g.x - f.x, g.y - f.y) / 80 || 1;
    see(s);
    const up = f.wet && f.hand && s.tick - f.since >= wait;
    step(s, up ? { down: false } : fresh ? { down: true, x: 200, y: 400 }
      : { down: true, x: 200 + (g.x - f.x) / far, y: 400 + (g.y - f.y) / far });
    fresh = up;
    see(s);
  }
  return s;
}

test("in a bigger race every fish has the same bite, on an older tape only White's is wide", () => {
  for (const level of [3, 4]) for (const league of [5, 6]) {
    let leaps = 0, narrow = 0;
    for (const seed of [3, 4, 5]) race(seed, level, league, s => {
      for (const e of s.events) if (e.kind === "leap" && s.players[e.who].launches > 1 && e.who) {
        leaps++;
        narrow += s.players[e.who].span < 1;
      }
    });
    assert.ok(leaps > 40);
    assert.equal(narrow > 0, league === 5);
  }
});

test("more than one rival goes for a catch, and Jade never does", () => {
  const thieves = league => {
    const who = new Set();
    for (let seed = 1; seed <= 24; seed++) race(seed, 4, league, s => {
      for (const e of s.events) if (e.kind === "scatter" && e.stolen && e.who) who.add(e.who);
    });
    return [...who].sort();
  };
  assert.deepEqual(thieves(5), [2]);
  const now = thieves(6);
  assert.ok(now.length > 2 && !now.includes(4), String(now));
});

test("the white edge keeps its word with the new crew too", () => {
  let kept = 0;
  for (let seed = 1; seed <= 24 && kept < 5; seed++) {
    let last = 0;
    race(seed, 3, 6, s => {
      if (s.over || s.tick % 3 || s.tick < last + 60) return;
      const hit = throws(s).find(e => e.take);
      if (!hit) return;
      last = s.tick;
      const sent = structuredClone(s), mine = s.score[0], wave = s.tick + 1;
      step(sent, { down: false });
      const got = () => sent.events.some(e => e.kind === "scatter" && e.stolen && !e.who);
      while (!got() && sent.tick < wave + 90) step(sent);
      assert.ok(got() && sent.score[0] > mine);
      kept++;
    }, 38);
  }
  assert.ok(kept >= 5, String(kept));
});

test("in a bigger race a good lift beats a finger that never lifts", () => {
  let lifts = 0, holds = 0;
  for (let seed = 1; seed <= 24; seed++) {
    lifts += race(seed, 3).winner === 0;
    holds += race(seed, 3, 6, () => {}, Infinity).winner === 0;
  }
  assert.ok(lifts >= holds + 8, lifts + " against " + holds);
});
