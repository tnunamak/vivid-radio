import { saved, whole } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { CALMS } from "./beacon.mjs";
import { DIVE, RISE } from "./caller.mjs";
import { meals, pools, schools, until } from "./shoal.mjs";

// Somebody from another game comes by: now and then the shadow of Hitch's
// serpent swims through the deep under a race. It asks for nothing. When that
// race is over it rises beside the winner, looks at whoever is there and
// waits to be followed. Whoever does not has missed nothing.
export const GAME = "hitch", SWIM = 7, SEEN = 3;
const GOLDS = 2, BEGIN = 1.5, AWAY = .4, FADE = .4;
// It is rare enough to stay a wonder. FIRST: the race of a life in which it comes
// for the first time. GAP: races from one visit to the next. Both are drawn, so
// nobody can count on it. Whoever has followed it OFTEN within a WEEK knows the
// way, and then it never comes again.
export const FIRST = [3, 8], GAP = [3, 9], OFTEN = 3, WEEK = 7 * 864e5;
const draw = ([from, to], chance) => from + Math.min(to - from, Math.floor(chance() * (to - from + 1)));
const read = it => ({ races: whole(it?.races, 0, 1e9, 0), due: whole(it?.due, 1, 2e9, 0), known: it?.known === true,
  follows: (Array.isArray(it?.follows) ? it.follows : []).filter(Number.isFinite).slice(-OFTEN) });
const both = (a, b) => ({ races: Math.max(a.races, b.races), due: Math.max(a.due, b.due), known: a.known || b.known, follows: [...new Set([...a.follows, ...b.follows])].sort((p, q) => p - q).slice(-OFTEN) });

// Nothing in the race asks for the eye: nobody has a catch, the gold is on its way
// and its light on the shore is not new. Later any moment without a catch will do.
const quiet = s => s.tick * STEP >= BEGIN && !meals(s).length && pools(s).every(p => s.tick - p.from >= CALMS)
  && (schools(s).every(goal => until(s, goal) > AWAY) || s.score.reduce((a, b) => a + b) >= GOLDS);

// name: what the phone keeps it under. trail: the way to the other games,
// which only the page around this one has. Without it nobody comes.
// chance: gives numbers from 0 to 1.
export function visitor(name, trail, calm = false, chance = Math.random) {
  const kept = saved(name, 1, read, both);
  let counts, may, from, seen, late, up, told;
  const it = {
    // watched: a recording is nobody's race.
    reset(watched) {
      counts = !!trail && !watched;
      const { races, due, known } = kept.load();
      may = counts && !known && due > 0 && races + 1 >= due;
      from = null; seen = told = false; late = up = 0;
    },
    get expected() { return may; },
    // It can be followed as soon as it has come up.
    get asks() { return told; },
    tick(s) {
      if (counts && s.tick === 1) {
        const now = kept.latest();
        kept.save({ ...now, races: now.races + 1, due: now.due || draw(FIRST, chance) });
      }
      if (!may || s.over || seen) return;
      if (from === null && quiet(s)) from = s.tick;
      if (from !== null && (s.tick - from) * STEP >= SEEN) { seen = true; const now = kept.latest(); kept.save({ ...now, due: now.races + draw(GAP, chance) }); }
    },
    // Somebody goes after it now, a time in milliseconds. A clock may have been set back since the last time.
    follow(now) {
      const was = kept.latest(), follows = [...was.follows, now].slice(-OFTEN);
      kept.save({ ...was, follows, known: was.known || follows.length === OFTEN && Math.max(...follows) - Math.min(...follows) < WEEK });
      trail.follow(GAME, calm ? 0 : DIVE * 1000);
    },
    // The race is over, for dt seconds more. ready: whether its result has been
    // said and the serpent can be drawn. It is asked only when somebody is to come.
    after(dt, ready) {
      late += dt;
      if (!seen || !up && !ready()) return;
      up += dt;
      if (!told && (calm || up >= RISE)) { told = true; trail.shown(GAME); }
    },
    // What there is to see of it now: how far it has swum, from 0 to 1, and how
    // clearly, or how far it has come up and for how many seconds.
    read(s) {
      if (up) { const t = calm ? 1 : clamp(up / RISE, 0, 1); return { up: t * t * (3 - 2 * t), since: up }; }
      const swum = from === null ? 1 : ((s.tick - from) * STEP + late) / SWIM;
      return swum < 1 ? { swim: swum, k: clamp(1 - late / FADE, 0, 1) } : null;
    },
  };
  it.reset(true);
  return it;
}
