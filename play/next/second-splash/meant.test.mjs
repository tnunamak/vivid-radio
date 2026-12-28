import assert from "node:assert/strict";
import test from "node:test";
import { seen } from "./glass.mjs";
import { learned, start, step } from "./rules.mjs";
import { carries } from "./carry.mjs";
import { schools } from "./shoal.mjs";
import { point } from "./water.mjs";

// How often does the fish do what the finger meant? Whole races, played the
// three ways a stroke can be meant. A won race does not show it, for a stroke
// that is read wrongly can still end in some gold.
const turn = by => Math.atan2(Math.sin(by), Math.cos(by));
const to = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const LATE = 48, HALF = Math.PI / 4;

// A usual hand: it sees the sea 0.4 s late, is up to 15 degrees off, looks
// again all the while it is down, and turns there as fast as a finger does.
// hand(n) is what the nth touch of the race means. With held it never lifts.
// home: under the rule where gold counts at home he brings it there, and goes
// for a rival who has some when that one is nearer than any gold.
function race(level, seed, hand, { habit, held, tide = 1, home } = {}) {
  const s = start(seed, { level, habit, tide, home }), own = home && { n: "home", ...point(s.home.at[0]) };
  const goals = () => carries(s, 0) ? [own] : [...schools(s), ...(s.held ?? []).map(h => ({ n: "fish " + h.who, x: s.players[h.who].x, y: s.players[h.who].y }))];
  const f = s.players[0], views = [], places = new Map();
  let dice = seed * 48271 % 2147483647;
  const any = () => (dice = dice * 48271 % 2147483647) / 2147483647;
  const strokes = [];
  let finger = null, wait = 72, last = null, touches = 0, means;
  const done = () => {
    if (last) strokes.push(last);
    last = null;
  };
  // How far the stroke has to be turned to go where he wants.
  const turned = (fish, gold) => {
    if (means === "points") return 0;
    if (means === "slingshot") return Math.PI;
    return to(fish, gold) - to({ x: 0, y: 0 }, seen(fish, gold, finger.x, finger.y));
  };
  while (!s.over && s.tick < 9000) {
    for (const g of goals()) places.set(g.n, g);
    views.push({ x: f.x, y: f.y, golds: goals().map(({ n, x, y }) => ({ n, x, y })) });
    const view = views[Math.max(0, views.length - 1 - LATE)];
    if (!finger && wait-- <= 0) {
      means = hand(touches);
      finger = { n: touches++, x: 110 + 180 * any(), y: 330 + 220 * any(), off: (any() * 2 - 1) * Math.PI / 12, far: 90 + 60 * any(), left: held ? Infinity : 48 + Math.floor(any() * 110), dx: 0, dy: 0 };
    }
    if (!finger) { step(s); continue; }
    if (finger.left-- <= 0) {
      done();
      step(s, { down: false, x: finger.x + finger.dx, y: finger.y + finger.dy });
      finger = null;
      wait = 20 + Math.floor(any() * 40);
      continue;
    }
    // After the gold that is nearest to him in what he sees.
    const near = g => Math.hypot(g.x - view.x, g.y - view.y), gold = view.golds.reduce((a, b) => near(b) < near(a) ? b : a);
    const angle = to(view, gold) - turned(view, gold) + finger.off;
    const x = finger.far * Math.cos(angle) - finger.dx, y = finger.far * Math.sin(angle) - finger.dy, go = Math.min(1, 5 / (Math.hypot(x, y) || 1));
    finger.dx += x * go; finger.dy += y * go;
    const { launches } = f;
    step(s, { down: true, x: finger.x + finger.dx, y: finger.y + finger.dy });
    if (f.launches !== launches) done();
    const { way } = f.hand ?? {}, at = places.get(gold.n);
    if (!way || Math.hypot(finger.dx, finger.dy) < 40) continue;
    // A finger still on its way to another gold, or a fish that has arrived,
    // cannot say what was meant.
    const should = turned(f, at), drawn = Math.atan2(finger.dy, finger.dx);
    const clear = Math.abs(turn(drawn + should - to(f, at))) < HALF && Math.hypot(at.x - f.x, at.y - f.y) > 12;
    if (clear) last = { n: finger.n, wrong: Math.abs(turn(Math.atan2(way.y, way.x) - should)) > HALF };
  }
  done();
  return { strokes, won: s.winner === 0, habit: learned(s) };
}

const misread = strokes => strokes.filter(it => it.wrong).length;

// Beside it, how many of the races he wins, so that neither hides the other. Of
// ten races a few unlucky strokes in one decided.
const RACES = 30, HANDS = {
  points: { means: "points from the fish to the gold", most: .01 },
  slingshot: { means: "pulls back like a slingshot", most: .01 },
  glass: { means: "runs to the gold on the glass", most: .02 },
};
for (const [home, tide] of [[false, 1], [false, 2], [true, 1], [true, 2]]) for (const [hand, { means, most: usual }] of Object.entries(HANDS)) {
  // A fish that carries gold moves on while the thumb runs to it. Over 40
  // races each it is 3.4 of 100 by day and 4.2 at night.
  const most = home && hand === "glass" ? .055 : usual;
  test(`the fish does what a finger wants that ${means}${tide > 1 ? ", in the second tide too" : ""}${home ? ", on the way home and after a robber" : ""}`, () => {
    const each = [1, 2, 3, 4].map(level => {
      const sum = { all: 0, wrong: 0, won: 0 };
      for (let i = 0; i < RACES; i++) {
        const { strokes, won } = race(level, 500 + 37 * i, () => hand, { tide, home });
        sum.all += strokes.length; sum.wrong += misread(strokes); sum.won += +won;
      }
      return sum;
    });
    const told = each.map((e, i) => `race ${i + 1}: ${e.wrong} of ${e.all} strokes read wrongly, ${e.won} of ${RACES} won`).join("; ");
    const all = each.reduce((n, e) => n + e.all, 0), wrong = each.reduce((n, e) => n + e.wrong, 0);
    if (process.env.TELL) console.log(`${hand}, tide ${tide}${home ? ", home" : ""}: ${told}`);
    assert.ok(all > 400, told);
    assert.ok(wrong <= most * all, told);
    // No race may hide behind the others.
    for (const e of each) assert.ok(e.wrong <= 3 * most * e.all, told);
    // Thirty races are too few to weigh one tuning against another.
    assert.ok(each.reduce((n, e) => n + e.won, 0) >= RACES * 4 / 5, told);
  });
}

// At most this share of the strokes is read wrongly. With TELL set it prints each count.
function few(name, strokes, most, least) {
  const told = `${name}: ${misread(strokes)} of ${strokes.length} strokes read wrongly`;
  if (process.env.TELL) console.log(told);
  assert.ok(strokes.length >= least, told);
  assert.ok(misread(strokes) <= most * strokes.length, told);
}
// Races in a row by one player, as on the page. hand(r, n) is the nth touch of race r.
function visit(levels, seed, hand) {
  let habit;
  return levels.map((level, r) => {
    const one = race(level, seed + r, n => hand(r, n), { habit });
    ({ habit } = one);
    return one.strokes;
  });
}
const visits = (count, levels, hand) => Array.from({ length: count }, (_, i) => visit(levels, 900 + 101 * i, hand));

test("the next race of a visit knows from the start how the finger aims", () => {
  // The second and third touch of a thumb are the hardest to tell from pointing.
  const later = visits(20, [1, 3, 4], () => "glass").flatMap(([, ...races]) => races.flat());
  few("a thumb's 2nd and 3rd touch from race 2 on", later.filter(it => it.n === 1 || it.n === 2), .04, 60);
  const points = visits(20, [1, 3, 4], () => "points").flatMap(([, ...races]) => races.flat());
  few("a pointing finger's first four touches from race 2 on", points.filter(it => it.n < 4), .02, 120);
});

test("who tries another way after one stroke, or in the next race, is understood at once", () => {
  for (const [from, to] of [["points", "slingshot"], ["slingshot", "points"]]) {
    // In the big race a finger that is held long goes through a leap or two.
    for (const level of [1, 3]) {
      const second = visits(40, [level], (r, n) => n ? to : from).flat(2).filter(it => it.n === 1);
      few(`${from}, then ${to} in race ${level}, touch 2`, second, .1, 35);
    }
    const next = visits(30, [1, 2], r => r ? to : from).flatMap(([, two]) => two.filter(it => it.n === 0));
    few(`${from}, then ${to}, first touch of the next race`, next, .1, 20);
  }
});

test("who changes the way after many strokes has to try it twice at most", () => {
  for (const [from, to] of [["points", "slingshot"], ["slingshot", "points"], ["points", "glass"], ["glass", "points"]]) {
    const all = visits(30, [3], (r, n) => n < 5 ? from : to).flat(2);
    few(`${from} for five touches, then ${to}, from the third on`, all.filter(it => it.n > 6), .1, 60);
  }
});

test("a finger that never lifts is understood too, for each leap is a new stroke", () => {
  for (const hand of ["points", "slingshot"]) {
    const all = [1, 2, 3].flatMap(level => Array.from({ length: 12 }, (_, i) => race(level, 2100 + 101 * i, () => hand, { held: true }).strokes)).flat();
    few(`${hand}, held all the time`, all, .02, 250);
  }
});
