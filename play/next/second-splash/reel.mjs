import { STEP, clamp } from "../../kit/run.mjs";
import { JUMP } from "./hoard.mjs";
import { breaks } from "./shoal.mjs";

// The leap that won the race, once more: slow and close, for a second at most.
// It is not a film of it. The race goes on again from a copy that was kept
// shortly before, with the same fingers, so it ends as it has ended.
const EVERY = 30, KEEP = 6, BEFORE = 12, THEFT = 18, AFTER = JUMP + 28, OUT = .24, ROLL = 20, SLOW = .35, FAST = 1.5, NEAR = 2.2, STILL = .9;

export function reel(calm = false) {
  let kept = [], took = {}, won = null;
  return {
    reset() { kept = []; took = {}; won = null; },
    // used: how many entries of the finger the race has taken so far.
    keep(s, used) {
      for (const e of s.events) {
        if (e.kind === "take") took[e.who] = s.tick;
        if (s.over && e.kind === "scatter" && e.who === s.winner) won = { who: e.who, from: e.stolen ? s.events.find(q => q.kind === "spill" && q.meal && q.from === e.who)?.who : undefined };
      }
      if (s.over || s.tick % EVERY) return;
      kept.push({ s: structuredClone(s), used });
      if (kept.length > KEEP) kept.shift();
    },
    // Whatever ends here, or null. advance(copy, used) makes one step of the
    // copied race and gives how many entries are used then. view is told of every step.
    show(s, advance, view) {
      if (!s.over || !won) return null;
      // A stolen catch counts at once, and so does every catch in the small races. Any other was in the mouth for a while.
      const { who, from } = won, theft = from !== undefined, taken = !theft && breaks(s) ? took[who] ?? s.tick : s.tick, held = taken < s.tick;
      const first = taken - (theft ? THEFT : held ? BEFORE : 2 * BEFORE), slow = Math.min(s.tick, taken + BEFORE);
      const start = kept.findLast(it => it.s.tick <= first - ROLL) ?? kept[0];
      if (!start || start.s.tick >= s.tick) return null;
      const copy = structuredClone(start.s);
      let used = start.used, rest = 0, t = 0, tail = 0;
      const step = () => { used = advance(copy, used); view.tick(copy); };
      const after = theft ? AFTER * STEP : .1;
      const long = Math.min(1, ((slow - Math.max(first, copy.tick)) / SLOW + (s.tick - slow) / FAST) * STEP + after);
      view.again(copy);
      while (copy.tick < (calm ? held ? taken + 6 : s.tick : first) && !copy.over) step();
      return {
        s: copy, get fraction() { return calm ? 0 : rest; }, get after() { return calm ? theft ? after : 0 : tail; },
        // How close, and on whom.
        get close() {
          if (calm) return { k: 2, who: theft ? [who, from] : [who] };
          const out = clamp((long - t) / OUT, 0, 1), ease = out * out * (3 - 2 * out);
          return { k: 1 + (.8 + .2 * clamp(t / .4, 0, 1)) * (NEAR - 1) * ease, who: theft ? [who, from] : [who] };
        },
        // Whether it goes on.
        run(dt) {
          t += dt;
          if (calm ? t < STILL : t < long) {
            if (calm) return true;
            if (copy.over) tail += dt;
            else for (rest += dt / STEP * (copy.tick < slow ? SLOW : FAST); rest >= 1 && !copy.over; rest--) step();
            if (copy.over) rest = 0;
            return true;
          }
          this.end();
          return false;
        },
        // Whoever has seen enough of it finds the sea as the race has left it.
        end() { while (!copy.over) step(); rest = 0; },
      };
    },
  };
}
