import { saved } from "../../kit/progress.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { CALMS } from "./beacon.mjs";
import { today } from "./daily.mjs";
import { pools } from "./shoal.mjs";

// Somebody from another game comes by: once a day the shadow of Hitch's
// serpent swims through the deep under a race. It asks for nothing. When that
// race is over it rises behind the result, looks at whoever is there and
// waits, with a sign to follow it. Whoever does not is not asked again that
// day, and has missed nothing.
export const GAME = "hitch", SWIM = 6, SEEN = 3;
const GOLDS = 2, FADE = .4, RISE = 1.1, LOOK = 1.8;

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
    // The sign stands as soon as the serpent has come up.
    get asks() { return told; },
    tick(s) {
      if (!may || s.over || seen) return;
      // The light where gold is about to land is new for a moment, and has the eye.
      if (from === null && s.score.reduce((a, b) => a + b) >= GOLDS && pools(s).every(p => s.tick - p.from >= CALMS)) from = s.tick;
      if (from !== null && (s.tick - from) * STEP >= SEEN) { seen = true; kept.save({ day: today() }); }
    },
    // The race is over, for dt seconds more. ready: its result has been said.
    after(dt, ready) {
      late += dt;
      if (!seen || !ready) return;
      up += dt;
      if (!told && (calm || up >= RISE)) { told = true; trail.shown(GAME); }
    },
    // What there is to see of it now: how far it has swum or risen, from 0 to
    // 1, how clearly, and how much it looks at you.
    read(s) {
      if (up) return { up: calm ? 1 : clamp(up / RISE, 0, 1), k: calm ? clamp(up / FADE, 0, 1) : 1,
        look: clamp((up - RISE * .7) / .3, 0, 1) * clamp((LOOK + RISE - up) / .5, 0, 1) };
      const swum = from === null ? 1 : ((s.tick - from) * STEP + late) / SWIM;
      return swum < 1 ? { swim: swum, k: clamp(1 - late / FADE, 0, 1), look: 0 } : null;
    },
  };
  it.reset(true);
  return it;
}
