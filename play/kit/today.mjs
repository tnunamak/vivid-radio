// The race of today: one sea a day, the same for everybody. A day is the date on the phone, and a race belongs
// to the day it began on. It is a race beside whatever else a game has. Nothing is counted from day to day, so
// nobody loses anything by staying away. Each game has its own list of good seas and says what a better race is.
import { saved } from "./progress.mjs";

const two = n => String(n).padStart(2, "0");
export const today = (now = new Date()) => [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
export const before = day => new Date(Date.parse(day + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
// How a recording writes it: a number, and only in a race of today.
export const plain = day => Number(day.replaceAll("-", ""));
// The date is all there is to know: phones that have never met get the same one.
export const pick = (seas, day) => seas[Math.round(Date.parse(day + "T00:00:00Z") / 864e5) % seas.length];

// The best race of each of the last few days that were raced, the newest writing first. So a clock that is set
// back, or was wrong for a while, neither takes a best away nor puts it on another day.
// tidy    what lies on the phone => a race { day, ... }, or null for what is none (any more)
// better  (a, b) => is a better than b?  same: do they belong beside each other, or does one of them count?
export function diary(name, version, { tidy, better, same = (a, b) => a.day === b.day, days = 3 }) {
  const read = it => ({ races: (Array.isArray(it?.races) ? it.races : []).map(tidy).filter(Boolean).slice(0, days) });
  const put = (races, now) => [now, ...races.filter(r => !same(r, now))].slice(0, days);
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
  const kept = saved(name, version, read, both), of = ({ races }, like) => races.find(r => same(r, like)) ?? null;
  return {
    // like: a race of the same kind, { day, ... }.
    load: like => of(kept.load(), like),
    latest: like => of(kept.latest(), like),
    // After a race: the best before it, and whether this one is better.
    after(now) {
      const all = kept.latest(), was = of(all, now), best = !was || better(now, was);
      if (best) kept.save({ races: put(all.races, now) });
      return { was, now, best };
    },
  };
}
