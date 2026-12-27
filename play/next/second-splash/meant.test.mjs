import assert from "node:assert/strict";
import test from "node:test";
import { seen } from "./glass.mjs";
import { start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";

// How often does the fish do what the finger meant? Whole races, played the
// three ways a stroke can be meant. A won race does not show it, for a stroke
// that is read wrongly can still end in some gold.
const turn = by => Math.atan2(Math.sin(by), Math.cos(by));
const to = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const LATE = 48, HALF = Math.PI / 4;

// A usual hand: it sees the sea 0.4 s late, is up to 15 degrees off, looks
// again all the while it is down, and turns there as fast as a finger does.
function race(level, seed, means) {
  const s = start(seed, { level }), f = s.players[0], views = [], places = new Map();
  let dice = seed * 48271 % 2147483647;
  const any = () => (dice = dice * 48271 % 2147483647) / 2147483647;
  const strokes = { all: 0, wrong: 0, won: 0 };
  let finger = null, wait = 72, last = null;
  const done = () => {
    if (last) { strokes.all++; if (last.wrong) strokes.wrong++; }
    last = null;
  };
  // How far the stroke has to be turned to go where he wants.
  const turned = (fish, gold) => {
    if (means === "points") return 0;
    if (means === "slingshot") return Math.PI;
    return to(fish, gold) - to({ x: 0, y: 0 }, seen(fish, gold, finger.x, finger.y));
  };
  while (!s.over && s.tick < 9000) {
    views.push({ x: f.x, y: f.y, golds: schools(s).map(({ n, x, y }) => ({ n, x, y })) });
    const view = views[Math.max(0, views.length - 1 - LATE)];
    if (!finger && wait-- <= 0) {
      finger = { x: 110 + 180 * any(), y: 330 + 220 * any(), off: (any() * 2 - 1) * Math.PI / 12, far: 90 + 60 * any(), left: 48 + Math.floor(any() * 110), dx: 0, dy: 0 };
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
    for (const g of schools(s)) places.set(g.n, g);
    const { way } = f.hand ?? {}, at = places.get(gold.n);
    if (!way || Math.hypot(finger.dx, finger.dy) < 40) continue;
    // A finger still on its way to another gold, or a fish that has arrived,
    // cannot say what was meant.
    const should = turned(f, at), drawn = Math.atan2(finger.dy, finger.dx);
    const clear = Math.abs(turn(drawn + should - to(f, at))) < HALF && Math.hypot(at.x - f.x, at.y - f.y) > 12;
    if (clear) last = { wrong: Math.abs(turn(Math.atan2(way.y, way.x) - should)) > HALF };
  }
  done();
  strokes.won = +(s.winner === 0);
  return strokes;
}

// Beside it, how many of the races he wins, so that neither hides the other.
const RACES = 10, HANDS = {
  points: { means: "points from the fish to the gold", most: .01 },
  slingshot: { means: "pulls back like a slingshot", most: .01 },
  glass: { means: "runs to the gold on the glass", most: .02 },
};
for (const [hand, { means, most }] of Object.entries(HANDS)) {
  test(`the fish does what a finger wants that ${means}`, () => {
    const each = [1, 2, 3, 4].map(level => {
      const sum = { all: 0, wrong: 0, won: 0 };
      for (let i = 0; i < RACES; i++) {
        const one = race(level, 500 + 37 * i, hand);
        for (const key in sum) sum[key] += one[key];
      }
      return sum;
    });
    const told = each.map((e, i) => `race ${i + 1}: ${e.wrong} of ${e.all} strokes read wrongly, ${e.won} of ${RACES} won`).join("; ");
    const all = each.reduce((n, e) => n + e.all, 0), wrong = each.reduce((n, e) => n + e.wrong, 0);
    if (process.env.TELL) console.log(`${hand}: ${told}`);
    assert.ok(all > 400, told);
    assert.ok(wrong <= most * all, told);
    // No race may hide behind the others.
    for (const e of each) assert.ok(e.wrong <= 3 * most * e.all, told);
    // Ten races are far too few to weigh one tuning against another.
    assert.ok(each.reduce((n, e) => n + e.won, 0) >= RACES * 4 / 5, told);
  });
}
