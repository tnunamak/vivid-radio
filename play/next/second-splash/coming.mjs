// Which wave of a rival concerns White now, and what it will do to him where
// he lies or is about to land. All others stay faint, so whatever stands in
// full colour is worth a look. Nothing here guesses: a copy of the race swims
// ahead, with the finger as it is, and says what came. It is asked again all
// the time, so the sign follows the finger. catch.test.mjs holds what it says
// against what happens.
import { STEP } from "../../kit/run.mjs";
import { step } from "./rules.mjs";
import { C, R, water, wrap } from "./water.mjs";

// How long before it arrives, in ticks. Half a second is enough to answer it.
export const SOON = 60;
// The copy swims this many ticks for every picture, so none takes long, and a
// little further than the sign, because it needs a few pictures for its way.
const PART = 14, FAR = SOON + 10, LIFT = 11.5;

export function coming() {
  let scout = null, end = 0, lift = null, found = null, flight = 0;
  const forget = () => { scout = found = lift = null; };
  // What came in this tick of the copy: "push" off the shore to one side, "lift", or null.
  function came(it) {
    const f = it.players[0], hit = it.events.find(e => e.kind === "wash" && !e.who && e.from);
    if (hit) return { kind: "push", side: hit.side, who: hit.from, wave: f.lastWash, a: f.a, t: it.tick };
    if (!f.wet || f.sweep) return null;
    const w = water(it, f.a);
    return w.source?.who && .76 * w.rise >= LIFT ? { kind: "lift", side: Math.sign(wrap(f.a - w.source.a)), who: w.source.who, wave: w.source.tick, a: f.a, t: it.tick } : null;
  }
  return {
    reset: forget,
    // aim: where White comes down. Gives { kind, wave, side, a, t }, t the
    // tick when it happens, or null.
    read(s, aim) {
      const f = s.players[0], a = f.wet ? f.a : aim?.a;
      // The copy is only asked while a rival's wave can be there soon.
      const near = a !== undefined && s.waves.some(w => { const at = w.tick + R * Math.abs(wrap(a - w.a)) / (C * STEP); return w.who && at > s.tick - 20 && at < s.tick + FAR + 20; });
      if (s.over || !f.launches || f.sweep || !near) { forget(); return null; }
      // Another leap, or a finger that came or went, and the last answer is worth nothing.
      const now = 2 * f.launches + !!f.hand; if (now !== flight) forget();
      if (scout?.tick <= s.tick) scout = null;
      flight = now;
      if (!scout) { scout = structuredClone(s); end = s.tick + FAR; lift = null; }
      for (let i = 0; i < PART && scout; i++) {
        step(scout); const it = came(scout);
        if (it?.kind === "lift") lift ??= it;
        if (it?.kind === "push" || scout.tick >= end || scout.over) { found = it?.kind === "push" ? it : lift; scout = null; }
      }
      const wave = found && s.waves.find(w => w.tick === found.wave && w.who === found.who);
      return wave && found.t > s.tick && found.t <= s.tick + SOON ? { ...found, wave } : null;
    },
  };
}
