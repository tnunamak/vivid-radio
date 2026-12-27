import { clamp } from "../../kit/run.mjs";
import { rides } from "./hoard.mjs";

// While a catch of White is counted, or one of his is stolen, everything steps
// back for a quarter of a second except who has part in it. It counts by the
// race clock and changes nothing in the race. A theft already runs slowly, see
// pace.mjs, so there it comes and goes in fewer ticks.
const COUNT = { rise: 7, hold: 14, fall: 24 };
const DAY = .33, NIGHT = .5;

export function hush(calm = false) {
  let all = [];
  return {
    reset() { all = []; },
    tick(s) {
      all = all.filter(it => s.tick - it.tick < it.hold + it.fall);
      if (calm || s.over) return;
      for (const e of s.events) if (e.kind === "scatter" && e.who !== null) {
        const spill = e.stolen && s.events.find(q => q.kind === "spill" && q.meal && q.from === e.who && q.n === e.n), from = spill ? spill.who : undefined;
        if (e.who && from !== 0) continue;
        all.push({ tick: s.tick, who: [e.who, from], ...(spill ? { rise: 2, hold: rides(s, spill) - 6, fall: 24 } : COUNT) });
      }
    },
    // k: how far the sea steps back, from 0 to 1. part(who): whether somebody stays as he is.
    at(tick, night = 0) {
      let k = 0;
      for (const it of all) { const age = tick - it.tick; k = Math.max(k, Math.min(clamp(age / it.rise, 0, 1), clamp((it.hold + it.fall - age) / it.fall, 0, 1))); }
      return { k: k * (DAY + (NIGHT - DAY) * night), part: who => all.some(it => it.who.includes(who)) };
    },
  };
}
