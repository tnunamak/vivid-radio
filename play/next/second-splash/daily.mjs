import { LAGOONS } from "./days.mjs";
import { saved, whole as count } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { NEWEST, start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";

// Today's water: one lagoon a day, the same gold and the same two rivals for
// everybody. A day is the date on the phone, and a race belongs to the day it
// began on. The best race of the day swims along as a pale fish. It is a
// race beside the season. Nothing is counted from day to day, so nobody
// loses anything by staying away.
export const FIELD = 2;
const two = n => String(n).padStart(2, "0");
export const today = (now = new Date()) => [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
// How a recording writes it: a number, and only in a race of today's water.
export const plain = day => Number(day.replaceAll("-", ""));
// The date is all there is to know: phones that have never met get the same one.
export function seedOf(day) {
  const n = Math.round(Date.parse(day + "T00:00:00Z") / 864e5);
  return LAGOONS[n % LAGOONS.length];
}

// A win is better than any loss, and a quick one better than a slow one.
const worth = r => r.won ? 1e6 - r.ticks : 1000 * r.score - r.ticks / 1000;
export const better = (a, b) => !b || worth(a) > worth(b);

// The best race of each of the last few days that were swum, the newest
// writing first. Since gold counts at home it is another race, so one from before
// stays beside it, is shown as such and is never compared. So a clock that is set back, or was wrong for a while,
// neither takes a best away nor puts it on another day. A race knows its
// lagoon: when a later version has another one for that day, it is gone.
// One swum by newer rules than these cannot swim along either.
const DAYS = 3;
function whole(it) {
  const row = q => Array.isArray(q) && q.length === 4 && Number.isInteger(q[0]) && "dmuc".includes(q[1]) && Number.isFinite(q[2]) && Number.isFinite(q[3]);
  return typeof it?.day === "string" && Number.isInteger(it.seed) && it.seed === seedOf(it.day) && count(it.ticks, 1, 120 * 1200) && count(it.league, 1, NEWEST) && count(it.score, 0, 9) != null && Array.isArray(it.log) && it.log.every(row);
}
const read = it => ({ races: (Array.isArray(it?.races) ? it.races : []).filter(whole).slice(0, DAYS)
  .map(({ day, seed, league, ticks, score, won, home, log }) => ({ day, seed, league, ticks, score, won: won === true, ...(home === true && { home }), log })) });
const same = (a, b) => a.day === b.day && !a.home === !b.home;
const put = (races, now) => [now, ...races.filter(r => !same(r, now))].slice(0, DAYS);
// The newest of each side come first, so that neither pushes the other out.
function both(mine, theirs) {
  const races = [];
  for (let i = 0; i < Math.max(mine.races.length, theirs.races.length); i++) for (const r of [mine.races[i], theirs.races[i]]) {
    const at = r ? races.findIndex(q => same(q, r)) : -1;
    if (at >= 0) { if (better(r, races[at])) races[at] = r; }
    else if (r) races.push(r);
  }
  return { races };
}
// homes: whether gold counts at home in the races of this page.
export function diary(name, homes = true) {
  // Version 2 since gold counts at home. A page from before would take such a race for one of its own.
  const kept = saved(name, 2, read, both), of = ({ races }, day, home = homes) => races.find(r => same(r, { day, home })) ?? null;
  return {
    load: day => of(kept.load(), day),
    // The best of that day under the rule from before.
    old: day => homes ? of(kept.latest(), day, false) : null,
    // After a race: the best before it, and whether this one is better.
    after(day, s, log) {
      const all = kept.latest(), was = of(all, day), now = { day, seed: s.seed, league: s.league, ticks: s.tick, score: s.score[0], won: s.winner === 0, ...(s.home && { home: true }), log };
      const best = better(now, was);
      if (best) kept.save({ races: put(all.races, now) });
      return { was, now, best };
    },
  };
}

// The same race again from its strokes, one tick for each tick of the live one.
export function shade({ seed, league, ticks, home, log }) {
  const s = start(seed, { level: FIELD, league, home });
  let at = 0;
  return { s, get over() { return s.over || s.tick >= ticks; },
    tick() {
      if (this.over) return;
      let finger;
      while (log[at]?.[0] <= s.tick) {
        const [, key, x, y] = log[at++];
        finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
        if (key !== "m") break;
      }
      step(s, finger);
    },
  };
}

// How clearly the pale fish g may show, 0 to 1. It is gone where White is,
// and only a breath where a rival or gold is, so that nobody aims past it.
export function room(g, s) {
  const by = (q, near) => clamp((Math.hypot(g.x - q.x, g.y - q.y) - near) / 9, 0, 1);
  const others = Math.min(...s.players.slice(1).map(q => by(q, 4)), ...schools(s).map(q => by(q, 5)));
  return Math.min(by(s.players[0], 4), .2 + .8 * others);
}

export const clock = ticks => (ticks * STEP).toFixed(1) + " s";
// What a finished race says next to the best one before it. After a lost
// race only what went better, or nothing: never how far behind it was.
// still: it is the same day as when the race began.
export function said({ was, now, best }, still = true) {
  if (!now.won) {
    const more = was && !was.won ? now.score - was.score : 0;
    return more > 0 ? ["One", "Two", "Three", "Four"][more - 1] + " more than before!" : null;
  }
  if (!was?.won) return clock(now.ticks) + (still ? " today" : "");
  const by = Math.abs(now.ticks - was.ticks) * STEP;
  return by < .05 ? "Level with your best" : by.toFixed(1) + (best ? " s faster" : " s behind your best");
}
