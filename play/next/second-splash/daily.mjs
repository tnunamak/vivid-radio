import { LAGOONS } from "./days.mjs";
import { saved, whole } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";

// Today's water: one lagoon a day, the same gold and the same two rivals for
// everybody. The best race of the day swims along as a pale fish. It is a
// race beside the season. Nothing is counted from day to day, so nobody
// loses anything by staying away.
export const FIELD = 2;
const two = n => String(n).padStart(2, "0");
export const today = (now = new Date()) => [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
// The date is all there is to know: phones that have never met get the same one.
export function seedOf(day) {
  const n = Math.round(Date.parse(day + "T00:00:00Z") / 864e5);
  return LAGOONS[n % LAGOONS.length];
}

// A win is better than any loss, and a quick one better than a slow one.
const worth = r => r.won ? 1e6 - r.ticks : 1000 * r.score - r.ticks / 1000;
export const better = (a, b) => !b || worth(a) > worth(b);

function read(it) {
  const row = q => Array.isArray(q) && q.length === 4 && Number.isInteger(q[0]) && "dmuc".includes(q[1]) && Number.isFinite(q[2]) && Number.isFinite(q[3]);
  const good = typeof it?.day === "string" && whole(it.ticks, 1, 120 * 1200) && whole(it.league, 1, 9999) && whole(it.score, 0, 9) != null && Array.isArray(it.log) && it.log.every(row);
  return good ? { day: it.day, league: it.league, ticks: it.ticks, score: it.score, won: it.won === true, log: it.log } : {};
}
const both = (mine, theirs) => !theirs.day || mine.day > theirs.day ? mine : !mine.day || theirs.day > mine.day ? theirs : better(theirs, mine) ? theirs : mine;
export function diary(name) {
  const kept = saved(name, 1, read, both);
  const of = (it, day) => it.day === day ? it : null;
  return {
    load: day => of(kept.load(), day),
    // After a race: the best before it, and whether this one is better.
    after(day, s, log) {
      const was = of(kept.latest(), day), now = { day, league: s.league, ticks: s.tick, score: s.score[0], won: s.winner === 0, log };
      const best = better(now, was);
      if (best) kept.save(now);
      return { was, now, best };
    },
  };
}

// The same race again from its strokes, one tick for each tick of the live one.
export function shade({ day, league, ticks, log }) {
  const s = start(seedOf(day), { level: FIELD, league });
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
// What a finished race says next to the best one before it.
export function said({ was, now, best }) {
  if (!now.won) return null;
  if (!was?.won) return clock(now.ticks) + " today";
  const by = Math.abs(now.ticks - was.ticks) * STEP;
  return by < .05 ? "Level with your best" : by.toFixed(1) + (best ? " s faster" : " s behind your best");
}
