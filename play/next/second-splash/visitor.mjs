import { saved } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { CALMS } from "./beacon.mjs";
import { RISE } from "./caller.mjs";
import { today } from "./daily.mjs";
import { meals, pools, schools, until } from "./shoal.mjs";

// Somebody from another game comes by: once a day the shadow of Hitch's
// serpent swims through the deep under a race. It asks for nothing. When that
// race is over it rises beside the winner, looks at whoever is there and
// waits to be followed. Whoever does not is not asked again that day, and has
// missed nothing.
export const GAME = "hitch", SWIM = 7, SEEN = 3;
const GOLDS = 2, BEGIN = 1.5, AWAY = .4, FADE = .4;

// Nothing in the race asks for the eye: nobody has a catch, the gold is on its way
// and its light on the shore is not new. Later any moment without a catch will do.
const quiet = s => s.tick * STEP >= BEGIN && !meals(s).length && pools(s).every(p => s.tick - p.from >= CALMS)
  && (schools(s).every(goal => until(s, goal) > AWAY) || s.score.reduce((a, b) => a + b) >= GOLDS);

// name: what the phone keeps it under. trail: the way to the other games,
// which only the page around this one has. Without it nobody comes.
export function visitor(name, trail, calm = false) {
  const kept = saved(name, 1, it => ({ day: typeof it?.day === "string" ? it.day : "" }), (a, b) => a.day > b.day ? a : b);
  let may, from, seen, late, up, told;
  const it = {
    // first: somebody who has never raced has enough to look at.
    reset(first) {
      may = !!trail && kept.load().day !== today() && !first;
      from = null; seen = told = false; late = up = 0;
    },
    get expected() { return may; },
    // It can be followed as soon as it has come up.
    get asks() { return told; },
    tick(s) {
      if (!may || s.over || seen) return;
      if (from === null && quiet(s)) from = s.tick;
      if (from !== null && (s.tick - from) * STEP >= SEEN) { seen = true; kept.save({ day: today() }); }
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
