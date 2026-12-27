import { clamp, STEP } from "../../kit/run.mjs";
import { rides } from "./hoard.mjs";
import { breaks, SWALLOW } from "./shoal.mjs";
import { LIFE, point } from "./water.mjs";

// How the race was won, once more and close: first the cause, then what came
// of it. The cause of a theft is the splash that sent the wave, half a sea
// away and up to two seconds before. The cause of any other catch is the leap.
// It is not a film. The race goes on again from a copy that was kept before,
// with the same fingers, so it ends as it has ended.
const EVERY = 30, ROLL = 20, LEAD = 8, KEEP = Math.ceil((LIFE + SWALLOW + LEAD + ROLL) / EVERY) + 1;
// The way there takes at most this many seconds. The hit is slow.
const THERE = .75, SLOW = .35, BEFORE = 8, AFTER = 10, FAST = 1.5, REST = .1, PUT = .5, OUT = .24, NEAR = 2.2, STILL = .9;

export function reel(calm = false) {
  let kept = [], leapt = {}, took = {}, won = null;
  return {
    reset() { kept = []; leapt = {}; took = {}; won = null; },
    // used: how many entries of the finger the race has taken so far.
    keep(s, used) {
      for (const e of s.events) {
        if (e.kind === "take") took[e.n] = { tick: s.tick, cause: Math.max(leapt[e.who] ?? 0, s.tick - LIFE) };
        if (s.over && e.kind === "scatter" && e.who === s.winner) {
          const spill = e.stolen && s.events.find(q => q.kind === "spill" && q.meal && q.from === e.who && q.n === e.n), held = breaks(s) && !e.stolen && !e.home && took[e.n];
          if (spill) won = { who: [e.who, spill.who], hit: s.tick, cause: spill.wave ?? s.tick, ride: rides(s, spill) };
          else won = { who: [e.who], hit: held ? held.tick : s.tick, cause: held ? held.cause : Math.max(leapt[e.who] ?? 0, s.tick - LIFE), ride: 0, home: e.home };
        }
        if (e.kind === "leap") leapt[e.who] = s.tick;
      }
      if (s.over || s.tick % EVERY) return;
      kept.push({ s: structuredClone(s), used });
      if (kept.length > KEEP) kept.shift();
    },
    // Whatever ends here, or null. advance(copy, used) makes one step of the
    // copied race and gives how many entries are used then. view is told of every step.
    show(s, advance, view) {
      if (!s.over || !won) return null;
      const { who, hit, cause, ride, home } = won, first = cause - LEAD, near = Math.max(first, hit - BEFORE), slow = Math.min(s.tick, hit + (ride ? 0 : BEFORE));
      const start = kept.findLast(it => it.s.tick <= first - ROLL) ?? kept[0];
      if (!start || start.s.tick >= s.tick) return null;
      const copy = structuredClone(start.s);
      let used = start.used, rest = 0, t = 0, tail = 0;
      const step = () => { used = advance(copy, used); view.tick(copy); };
      const after = ride ? (ride + AFTER) * STEP : home ? PUT : REST, from = Math.max(first, copy.tick);
      const rate = Math.max(1, (near - from) * STEP / THERE);
      const long = ((near - from) / rate + (slow - near) / SLOW + (s.tick - slow) / FAST) * STEP + after;
      view.again(copy);
      while (copy.tick < (calm ? Math.min(s.tick, hit + 6) : first) && !copy.over) step();
      // Both of them, and the place the wave came from.
      const splash = ride ? s.waves.find(w => w.tick === cause && w.who === who[0]) : null;
      const places = now => [...who.map(i => now.players[i]), ...(splash ? [point(splash.a, 34)] : [])];
      return {
        s: copy, who, hit, cause, get fraction() { return calm ? 0 : rest; }, get after() { return calm ? ride ? 4 * STEP : 0 : tail; },
        // How close, and on what.
        get close() {
          if (calm) return { k: 2, places };
          const out = clamp((long - t) / OUT, 0, 1), ease = out * out * (3 - 2 * out);
          return { k: 1 + (.8 + .2 * clamp(t / .4, 0, 1)) * (NEAR - 1) * ease, places };
        },
        // Whether it goes on.
        run(dt) {
          t += dt;
          if (calm ? t < STILL : t < long) {
            if (calm) return true;
            if (copy.over) tail += dt;
            else for (rest += dt / STEP * (copy.tick < near ? rate : copy.tick < slow ? SLOW : FAST); rest >= 1 && !copy.over; rest--) step();
            if (copy.over) rest = 0;
            return true;
          }
          this.end();
          return false;
        },
        // Whoever has seen enough of it finds the sea as the race has left it.
        end() { while (!copy.over && copy.tick < s.tick) step(); rest = 0; },
      };
    },
  };
}
