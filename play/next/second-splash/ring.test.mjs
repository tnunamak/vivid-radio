import assert from "node:assert/strict";
import test from "node:test";
import { learned, mercy, shadow, start, step } from "./rules.mjs";
import { resting } from "./rival.mjs";
import { holds, inside, ring, REACH, TIDES } from "./ring.mjs";
import { both, schools, until, WIN } from "./shoal.mjs";
import { R, water, wrap } from "./water.mjs";
import { mark } from "../../kit/session.mjs";
import { GAMES } from "../games.mjs";

const X = 200, Y = 400, RAD = Math.PI / 180;
const own = (s, kind) => s.events.filter(e => e.kind === kind && e.who === 0);
const beside = (a, b) => R * Math.abs(wrap(a - b));

// Somebody whose finger waits in the air, draws the next line just before the
// landing and lifts at once. wave: in his ring he waits for the wave first and
// then takes his time. only: he never leaps without a throw. slow: he looks,
// then draws, and is off by up to 35 degrees.
function* race(level, seed, { tide = 2, mercy, wave, only, slow, ticks = 7200 } = {}) {
  const s = start(seed, { level, tide, mercy }), [f] = s.players, seen = [];
  let dice = seed * 48271 % 2147483647, down = 0, off = 0, press = 60, waited = 0;
  const any = () => (dice = dice * 48271 % 2147483647) / 2147483647;
  while (!s.over && s.tick < ticks) {
    seen.push({ x: f.x, y: f.y, golds: schools(s).map(g => ({ ...g, until: until(s, g) })) });
    if (seen.length > 37) seen.shift();
    let hand;
    if (!down && (f.wet ? s.tick >= press : !slow && s.tick > f.since + 40)) {
      down = s.tick; off = (any() * 2 - 1) * (slow ? 35 : 9) * RAD; hand = { down: true, x: X, y: Y };
    } else if (down) {
      const [view] = seen, home = ring(s), inside = f.wet && holds(s, f, 0);
      const cost = g => Math.max(Math.hypot(g.x - view.x, g.y - view.y) / 42, g.until) - (wave && home && beside(g.a, home.a) < REACH + 3 ? .5 : 0);
      const gold = view.golds.reduce((a, b) => cost(b) < cost(a) ? b : a);
      let left = 0;
      if (!f.wet) {
        const b = f.x * f.vx + f.y * f.vy, v = f.vx ** 2 + f.vy ** 2;
        left = (Math.sqrt(Math.max(0, b * b - v * (f.x ** 2 + f.y ** 2 - R * R))) - b) / v;
      }
      const a = Math.atan2(gold.y - f.y - f.vy * left, gold.x - f.x - f.vx * left) + off;
      const far = slow ? 88 * Math.min(1, (s.tick - down) / 18) : f.wet || left < .22 ? 88 : 0;
      let go = slow ? s.tick - down >= 40 : f.launches ? f.wet && s.tick > f.since : s.tick - down >= 36;
      if (go && !slow && f.launches) {
        const { lit } = home ?? {}, since = s.tick - f.since;
        if (only && !lit && since < 360) go = false;
        else if (wave && inside && !lit && since < 60) go = false;
        else if (wave && lit && waited++ < 18) go = false;
      }
      hand = { down: !go, x: X + far * Math.cos(a), y: Y + far * Math.sin(a) };
      if (go) down = waited = 0;
    }
    step(s, hand);
    if (own(s, "land").length) press = s.tick + (slow ? 110 * (.8 + .4 * any()) : 0);
    yield s;
  }
}
const won = (level, count, how) => {
  let n = 0;
  for (let i = 0; i < count; i++) { let s; for (s of race(level, 90000 + 131 * i, how)); n += +(s.winner === 0); }
  return n / count;
};

test("a tide is part of the race and of its recording, and without one nothing changes", () => {
  for (const level of [1, 2, 3, 4]) {
    const plain = start(7, { level }), first = start(7, { level, tide: 1 }), second = start(7, { level, tide: 2 });
    assert.equal(mark(plain), mark(first));
    assert.equal(plain.tide, undefined); assert.equal(plain.league, [16, 14, 15, 17][level - 1]);
    assert.equal(second.tide, 2); assert.equal(second.league, plain.league, "a season took a number of its own");
    // Here the first race has the rest as well, not only its own help.
    assert.equal(start(7, { level, tide: 2, mercy: 1 }).mercy, 1);
    // There are no recordings of this season by older rules than these.
    assert.throws(() => start(7, { level, tide: 2, league: [16, 14, 15, 15][level - 1] - 1 }), RangeError);
    for (let i = 0; i < 1500; i++) step(plain, i % 200 === 60 ? { down: true, x: X, y: Y } : i % 200 === 90 ? { down: false } : undefined);
    assert.equal(plain.players[0].ring, undefined); assert.equal(ring(plain), null);
  }
  const { begin, tune } = GAMES.secondsplash;
  let live;
  for (live of race(3, 5, { wave: true, mercy: 2 }));
  const kept = tune({ s: live });
  assert.equal(kept.tide, 2); assert.equal(kept.mercy, 2);
  const again = begin({ start, step }, 5, kept).s, same = start(5, { level: 3, tide: 2, mercy: 2 });
  assert.equal(mark(again), mark(same));
  assert.ok(!("tide" in tune({ s: start(5) })));
  assert.equal(learned(same), undefined);
});

test("the ring lies where the wave of the last leap closes, and when", () => {
  for (const seed of [3, 14, 15]) {
    const s = start(seed, { level: 1, tide: 2 });
    assert.equal(ring(s), null);
    step(s, { down: true, x: X, y: Y }); step(s, { down: false });
    const leap = own(s, "leap")[0], { a, reach, from, to } = ring(s);
    assert.ok(beside(a, Math.atan2(leap.x, leap.y) + Math.PI) < .01);
    assert.equal(reach, REACH);
    // The water stands highest there, within a few ticks of that moment.
    const mine = { waves: s.waves.filter(w => w.who === 0) };
    let best = 0, when = 0;
    for (let t = s.tick; t < to; t++) { const { height } = water(mine, a, t); if (height > best) { best = height; when = t; } }
    assert.ok(Math.abs(when - from) <= 14, `highest at ${when}, said ${from}`);
  }
});

test("who waits in his ring is thrown, and a catch on that throw counts twice", () => {
  let throws = 0, twice = 0, last = 0, once = 0;
  for (let i = 0; i < 24; i++) for (const level of [1, 2, 4]) {
    let before = [0], lit = false;
    for (const s of race(level, 500 + 17 * i, { wave: true })) {
      // Whatever the light says holds for the leap in the next tick.
      if (own(s, "leap").length) { throws += +lit; assert.equal(!!s.players[0].second, lit); }
      const caught = own(s, "scatter"), gain = s.score[0] - before[0];
      for (const e of caught) if (e.second) twice++; else once++;
      // The event says twice only where it brings two points, so never for the last one.
      if (caught.length === 1) assert.equal(gain, caught[0].second ? 2 : 1);
      if (before[0] === WIN - 1) { last += caught.length; for (const e of [...caught, ...own(s, "take")]) assert.ok(!e.second); }
      assert.ok(s.score[0] <= WIN);
      before = s.score.slice(); lit = !!ring(s)?.lit;
      if (lit) assert.ok(s.players[0].kick > 13);
      // Nobody else has a second splash.
      assert.ok(s.players.slice(1).every(f => !f.second && !f.ring));
    }
  }
  assert.ok(throws > 60 && twice > 20 && last > 0 && once > 60, JSON.stringify({ throws, twice, last, once }));
});

// Who still slides from a push has no hold yet.
test("anywhere within reach of the ring the wave throws a fish that lies there", () => {
  let lay = 0, thrown = 0;
  for (let i = 0; i < 40; i++) {
    // White leaps once and then lies still, with a finger that does not move.
    const s = start(40 + i, { level: 1, tide: 2 }), by = (i % 9 - 4) * .045;
    step(s, { down: true, x: X, y: Y });
    for (let t = 1; t <= 30; t++) step(s, { down: true, x: X + 88 * Math.sin(by), y: Y - 88 * Math.cos(by) });
    step(s, { down: false });
    let lit = false, home = false;
    const { from } = ring(s);
    while (s.tick < from + 40) { step(s); if (s.tick === from - 10) { const [f] = s.players; home = holds(s, f, 0); if (home) assert.ok(!holds(s, { ...f, sweep: {} }, 0) && inside(s, { ...f, sweep: {} }, 0)); } lit ||= own(s, "lit").length > 0; }
    lay += +home; thrown += +(home && lit);
  }
  assert.ok(lay >= 15 && lay < 40 && thrown === lay, `${thrown} of ${lay} thrown`);
});

test("nobody pushes White out of his ring, they bounce off it", () => {
  let bounces = 0, pushed = 0;
  for (const tide of [1, 2]) for (let i = 0; i < 30; i++) for (const s of race(4, 1200 + 7 * i, { tide, wave: true })) {
    const [f] = s.players, hit = own(s, "bump").length + own(s, "wash").length;
    for (const e of s.events.filter(e => e.kind === "hold")) {
      bounces++;
      assert.equal(tide, 2); assert.ok(e.who > 0 && holds(s, f, 0));
      assert.ok(s.players[e.who].sweep && !f.sweep);
    }
    if (tide === 1) pushed += hit;
    else if (hit) assert.ok(!inside(s, f, 0));
  }
  assert.ok(bounces >= 5 && pushed >= 5, `${bounces} bounces, ${pushed} pushes in the first tide`);
});

test("the place of the gold teaches it: the next one lies across from the last", () => {
  // Against two rivals only every other one does, the rest are short chases.
  for (const level of [1, 2, 3, 4]) {
    let across = 0, all = 0, near = 0, rest = 0;
    for (let i = 0; i < 12; i++) for (const s of race(level, 60 + 7 * i, { wave: true })) {
      if (s.over || !own(s, both(s) ? "take" : "scatter").length && !(level === 2 && own(s, "take").length)) continue;
      const e = own(s, "take")[0] ?? own(s, "scatter")[0], came = s.grounds.at(-1), g = both(s) ? came : s.grounds[0];
      if (level === 2 && g.n % 2 === 0) { rest++; near += +(beside(g.a, Math.atan2(e.x, e.y)) < 60); continue; }
      all++; across += +(beside(g.a, Math.atan2(e.x, e.y)) > R * (Math.PI - 1.1));
    }
    assert.ok(all > 20 && across > .8 * all, `race ${level}: ${across} of ${all}`);
    if (level === 2) assert.ok(rest > 20 && near > .5 * rest, `${near} of ${rest} are near`);
  }
});

// A finger that goes down in the air leaps in the very tick of the landing.
// Nobody saw the ring light up, so that catch counts once.
test("a throw that nobody saw coming does not count twice", () => {
  let leaps = 0, thrown = 0;
  for (let i = 0; i < 40; i++) {
    const s = start(300 + 7 * i, { level: 1 + i % 4, tide: 2 }), [f] = s.players;
    for (let was = false; !s.over && s.tick < 3600; was = !!ring(s)?.lit) {
      const t = s.tick - f.since;
      step(s, f.launches ? !f.wet && t === 40 ? { down: true, x: X, y: Y } : !f.wet && t === 46 ? { down: false } : undefined : s.tick === 60 ? { down: true, x: X, y: Y } : s.tick === 66 ? { down: false } : undefined);
      const [leap] = own(s, "leap");
      if (!leap) continue;
      leaps++; thrown += +(leap.from === 0 && leap.kick > 13);
      assert.equal(!!f.second, was);
    }
  }
  assert.ok(leaps > 200 && thrown > 20, `${leaps} leaps, ${thrown} thrown`);
});

test("a stroke made in the air that lands and leaps in one moment does not count twice again", () => {
  let doubled = 0, atOnce = 0;
  for (let i = 0; i < 40; i++) {
    const s = start(900 + 11 * i, { level: 1 + i % 4, tide: 2 }), [f] = s.players, tap = down => ({ down, x: X, y: Y });
    let was = false, press = 60, lift = 66, second = false;
    while (!s.over && s.tick < 3000) {
      step(s, s.tick === press ? tap(true) : s.tick === lift ? tap(false) : undefined);
      const [leap] = own(s, "leap"), [land] = own(s, "land");
      if (leap) {
        if (second && land) atOnce++;
        assert.equal(!!f.second, was, `seed ${s.seed} at ${s.tick}`);
        second = was; press = lift = Infinity;
        // After a second splash the next stroke ends just before the water.
        if (second) { doubled++; const see = structuredClone(s); while (!see.over && !own(see, "land").length) step(see, undefined); press = see.tick - 12; lift = see.tick - 2; }
      } else if (land) { press = s.tick + 1; lift = Infinity; }
      if (f.wet && lift === Infinity && (ring(s)?.lit || s.tick - f.since > 380)) lift = s.tick + 8;
      was = !!ring(s)?.lit;
    }
  }
  assert.ok(doubled > 60 && atOnce > 30, `${doubled} counted twice, ${atOnce} of the next ones at once`);
});

test("a race of a later tide is refused, not played as this one", () => {
  assert.throws(() => start(5, { level: 2, tide: TIDES + 1 }), /no race with tide 3/);
  for (const odd of [null, 0, -4, NaN, "x"]) assert.throws(() => start(5, { level: 2, tide: odd }), RangeError);
});

test("the shown way knows where the next gold will lie", () => {
  let same = 0;
  for (let i = 0; i < 20; i++) for (const s of race(3, 80 + 9 * i, { wave: true, ticks: 1500 })) {
    if (s.players[0].wet || s.tick % 40) continue;
    const old = mark(s); shadow(s); shadow(s, 1); assert.equal(mark(s), old); same++;
  }
  assert.ok(same > 50);
});

test("after every second loss the rivals rest longer, one second each time, and it shows", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 6, 30].map(mercy), [0, 0, 1, 1, 2, 3, 3]);
  for (const m of [0, 2]) {
    const lies = [];
    for (const s of race(3, 21, { mercy: m, slow: true, ticks: 3000 })) for (let i = 1; i < s.players.length; i++) {
      const f = s.players[i];
      assert.equal(resting(s, i), f.wet && f.launches > 0 && s.tick - f.since < 120 * m);
      // He does not turn, whatever he was about before.
      if (resting(s, i) && f.hand && s.tick - f.since > 12) assert.ok(Math.abs(f.hand.dx * Math.cos(f.a) - f.hand.dy * Math.sin(f.a)) < .4);
      if (f.wet && f.launches) lies.push(s.tick - f.since);
    }
    assert.ok(Math.max(...lies) >= 120 * m);
  }
});

// The bars. 400 races show about nine wins in a hundred more with the wave.
test("the second splash pays, but not for who waits for nothing else", () => {
  const plain = [1, 2, 3, 4].map(l => won(l, 40)), wave = [1, 2, 3, 4].map(l => won(l, 40, { wave: true })), only = won(4, 40, { wave: true, only: true });
  const mean = a => a.reduce((x, y) => x + y) / a.length, told = JSON.stringify({ plain, wave, only });
  if (process.env.TELL) console.log(told);
  assert.ok(mean(wave) >= mean(plain) + .04, told);
  assert.ok(only <= wave[3] - .15, told);
});

test("a clumsy hand is not stuck for ever", () => {
  const told = [0, 2, 3].map(m => won(4, 40, { slow: true, mercy: m }));
  if (process.env.TELL) console.log(told);
  assert.ok(told[0] <= .1 && told[1] >= .1 && told[2] >= .2, JSON.stringify(told));
});
