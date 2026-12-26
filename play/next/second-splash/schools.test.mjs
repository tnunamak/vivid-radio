import assert from "node:assert/strict";
import test from "node:test";
import { K, shadow, start, step } from "./rules.mjs";
import { meals, migration, schools, shoal, SWALLOW, until } from "./shoal.mjs";
import { sight } from "./sight.mjs";
import { R, wrap } from "./water.mjs";

// In races 3 and up two golden schools are in the picture, and both are
// food. What White gets out of the choice is measured here too.
const lift = { down: false, x: 0, y: 0 };

// Nobody moves, except where a test puts them.
function still(level = 3, league) {
  const s = start(7, { level, league });
  s.tick = 300;
  delete s.minds;
  s.players.forEach((f, i) => Object.assign(f, { launches: 1, since: s.tick, a: 1 + .1 * i }));
  return s;
}
// In the air, a tick away from this school.
function reach(s, who, g) {
  const f = s.players[who], r = Math.hypot(g.x, g.y);
  Object.assign(f, { wet: false, since: s.tick - 60, vx: g.x / r * K.speed, vy: g.y / r * K.speed, x: g.x * (r - 6) / r, y: g.y * (r - 6) / r });
}
const caught = (s, who) => s.score[who] + meals(s).filter(m => m.who === who).length;

test("either school can be eaten in a bigger race, on an older tape only the first", () => {
  for (const [level, league, second] of [[3, 6, 1], [4, 6, 1], [3, 5, 0], [2, 4, 0]]) for (const i of [0, 1]) {
    const s = still(level, league);
    reach(s, 0, shoal(s, i));
    for (let j = 0; j < 24; j++) step(s);
    assert.equal(caught(s, 0), i ? second : 1, [level, league, i].join());
  }
});

test("the school nobody ate stays, and the other one is food again only once it has swum to its new place", () => {
  for (const i of [0, 1]) {
    const s = still(), left = s.grounds[1 - i], old = s.grounds[i].n;
    reach(s, 0, shoal(s, i));
    while (!s.meals.length) step(s);
    const next = s.grounds.find(g => g.n !== left.n);
    assert.ok(next.n > 1 && next.n !== old && next.run);
    // A fish that waits there gets nothing until the fry have come in.
    const red = s.players[1], at = () => s.grounds.findIndex(g => g.n === next.n);
    const from = s.tick, soon = until(s, shoal(s, at()));
    let eaten;
    while (!eaten && s.tick < from + 600) {
      Object.assign(red, { a: shoal(s, at()).a, coast: 0, since: s.tick });
      eaten = step(s).find(e => e.kind === "take" && e.who === 1);
      if (!eaten) assert.deepEqual(s.grounds.find(g => g.n === left.n), left);
    }
    assert.equal(eaten.n, next.n);
    assert.ok(s.tick - from >= SWALLOW && Math.abs((s.tick - from) / 120 - soon) < .1);
  }
});

test("of two fish that are one short the one that bit first wins", () => {
  for (const first of [0, 1]) {
    const s = still();
    s.score[0] = s.score[1] = 4;
    reach(s, first, shoal(s, 1));
    while (!s.meals.length) step(s);
    reach(s, 1 - first, shoal(s, s.grounds.findIndex(g => g.n === 0)));
    while (s.meals.length < 2 && !s.over) step(s);
    assert.deepEqual(s.meals.map(m => m.who), [first, 1 - first], "both carry one");
    while (!s.over) step(s);
    assert.equal(s.winner, first);
    assert.equal(s.score[1 - first], 4);
  }
});

test("the band is gold through either school, but not behind a rival or after the end", () => {
  for (const i of [0, 1]) {
    const s = still(), g = shoal(s, i);
    reach(s, 0, g);
    s.players[0].hand = null;
    const hit = shadow(s, 0).hit;
    assert.equal(hit.n, g.n);
    const red = { who: 1, n: g.n, tick: hit.tick, part: 0 };
    assert.equal(shadow(s, 0, [red]).hit, null, "Red has it by then");
    assert.equal(shadow(s, 0, [{ ...red, n: 1 - g.n }]).hit.n, g.n, "Red is at the other one");
    s.meals = [{ who: 1, tick: hit.tick - SWALLOW, n: 9 }];
    assert.equal(shadow(s, 0).hit.n, g.n);
    s.score[1] = 4;
    assert.equal(shadow(s, 0).hit, null, "the race is over by then");
  }
});

test("a first lift under a gold band gets the school in a bigger race", () => {
  let gold = 0, kept = 0;
  for (let seed = 1; seed <= 24; seed++) for (const i of [0, 1]) {
    const s = start(seed, { level: 3 }), g = shoal(s, i), f = s.players[0];
    const far = Math.hypot(g.x - f.x, g.y - f.y) / 80;
    step(s, { down: true, x: 200, y: 500 });
    step(s, { down: true, x: 200 + (g.x - f.x) / far, y: 500 + (g.y - f.y) / far });
    while (s.tick < 72) step(s);
    const { aim } = sight().read(s);
    step(s, lift);
    if (aim.hit?.n !== g.n) continue;
    gold++;
    while (!s.players[0].wet) if (step(s).some(e => e.kind === "take" && !e.who && e.n === g.n)) { kept++; break; }
  }
  assert.ok(gold >= 30, "gold " + gold);
  assert.ok(kept >= gold - 2, kept + " of " + gold);
});

// Picks a school on every landing, and again when that one is gone. Aims
// at where it was a third of a second ago, then lifts. Like a hand.
function play(seed, level, pick, see = () => {}) {
  const s = start(seed, { level }), seen = [];
  let fresh = true, goal = null;
  while (!s.over && s.tick < 9600) {
    const f = s.players[0];
    if (f.since === s.tick || s.grounds.every(g => g.n !== goal)) goal = s.grounds[pick(s)].n;
    const g = shoal(s, s.grounds.findIndex(g => g.n === goal)), far = Math.hypot(g.x - f.x, g.y - f.y) / 80 || 1;
    seen.push([(g.x - f.x) / far, (g.y - f.y) / far]);
    const [dx, dy] = seen.at(-36) ?? seen[0];
    const up = f.wet && f.hand && s.tick - f.since >= 60;
    step(s, up ? lift : fresh ? { down: true, x: 200, y: 400 } : { down: true, x: 200 + dx, y: 400 + dy });
    fresh = up;
    see(s);
  }
  return s.winner === 0;
}
const soonest = s => {
  const [f] = s.players, [a, b] = schools(s).map(g => Math.max(Math.hypot(g.x - f.x, g.y - f.y) / 52, until(s, g)));
  return b < a ? 1 : 0;
};

test("choosing the school pays, against always taking the older one", () => {
  let chosen = 0, first = 0;
  for (let seed = 1; seed <= 60; seed++) for (const level of [3, 4]) {
    chosen += play(seed, level, soonest);
    first += play(seed, level, () => 0);
  }
  assert.ok(chosen >= first + 8, chosen + " against " + first + " of 120");
});

test("the rivals spread out over the two schools", () => {
  let apart = 0, pairs = 0;
  for (let seed = 1; seed <= 12; seed++) play(seed, 3, soonest, s => {
    if (s.tick % 12) return;
    const claims = s.players.map((_, i) => i && !s.players[i].wet ? shadow(s, i).hit?.n : undefined).filter(n => n !== undefined);
    if (claims.length < 2) return;
    pairs++;
    apart += new Set(claims).size > 1;
  });
  assert.ok(pairs > 40 && apart > .4 * pairs, apart + " of " + pairs);
});

test("a school never swims the long way round the ring, and never changes its way", () => {
  let journeys = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = start(seed, { level: 3 + seed % 2 }), last = new Map();
    while (!s.over && s.tick < 3600) {
      step(s);
      s.grounds.forEach((g, i) => {
        if (!g.run) return last.delete(g.n);
        const { turn } = migration(s, shoal(s, i)), was = last.get(g.n);
        if (was === undefined) journeys++;
        assert.ok(Math.abs(turn) < Math.PI + .5, `seed ${seed}: ${turn}`);
        assert.ok(was === undefined || Math.abs(turn - was) < .1, `seed ${seed}: from ${was} to ${turn}`);
        last.set(g.n, turn);
      });
    }
  }
  assert.ok(journeys > 200);
});
