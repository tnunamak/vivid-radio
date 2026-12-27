// What the whole sea says about the score where gold is brought home, in three
// words and once each: how many it takes, a point for White, and who needs only
// one more. One at a time, and what comes later matters more.
import { names } from "./crew.mjs";
import { goal } from "./shoal.mjs";

// CALL: ticks for which it stands there. BEGIN: ticks after White's first leap
// until the race says how many it takes. By then the title has broken and he is
// out of the way.
export const CALL = 150, BEGIN = 60;
export function calls() {
  let now = null, near = new Set(), begun = null;
  return {
    reset() { now = null; near = new Set(); begun = null; },
    // who: whose home it is said at. kind: start, home or last.
    tick(s) {
      if (!s.home) return;
      const say = (kind, who, text) => { now = { kind, who, text, tick: s.tick }; };
      if (s.events.some(e => e.kind === "leap" && !e.who)) begun ??= s.tick;
      if (begun !== null && s.tick === begun + BEGIN) say("start", 0, `First to ${goal(s)}!`);
      for (const { kind, who } of s.events) if (kind === "scatter" && who !== null) {
        const last = s.score[who] === goal(s) - 1 && !near.has(who);
        if (last) { near.add(who); say("last", who, who ? `${names[who]} needs one!` : "One more!"); }
        else if (!who && !(now?.kind === "last" && s.tick - now.tick < CALL)) say("home", 0, "Home!");
      }
    },
    read: s => now && !s.over && s.tick - now.tick < CALL ? now : null,
  };
}
