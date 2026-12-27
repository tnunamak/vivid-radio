// Which wave of a rival concerns White now, and what it will do to him where
// he lies or is about to land. All others stay faint, so whatever stands in
// full colour is worth a look. This only reads the race: contact.mjs decides
// what happens, and catch.test.mjs holds the two against each other.
import { clamp, STEP } from "../../kit/run.mjs";
import { C, R, water, wrap } from "./water.mjs";
import { K } from "./rules.mjs";
import { holds } from "./ring.mjs";

// How long before it arrives, in ticks. Half a second is enough to answer it.
export const SOON = 60;
const LIFT = 11.5;

// What the wave would do to this fish at place a in this tick, if the finger
// stays as it is: "push" off the shore to one side, "lift", or null.
export function brings(s, f, a, tick) {
  const w = water(s, a, tick), along = w.source ? Math.sign(wrap(a - w.source.a)) : 0;
  if (!w.source?.who) return null;
  const h = f.hand?.seat ?? f.hand, pull = h ? h.dx * Math.cos(a) - h.dy * Math.sin(a) : 0;
  const slip = h ? 1 - clamp((-h.dx * Math.sin(a) - h.dy * Math.cos(a) - .08) * 1.25, 0, .95) : 1;
  const still = f.hand && Math.hypot(f.hand.dx, f.hand.dy) < .15;
  const pushed = !still && f.lastWash !== w.source.tick && w.rise >= 12 && -along * w.slope >= .064 && slip >= .34 && along * pull <= .42
    && R * (Math.PI - Math.abs(wrap(a - w.source.a))) >= 4 && !holds(s, { ...f, a, wet: true }, 0);
  return pushed ? { kind: "push", side: along, wave: w.source } : .76 * w.rise >= LIFT ? { kind: "lift", side: along, wave: w.source } : null;
}

// aim: where White comes down. Gives { kind, wave, side, a, t }, t the tick
// when it happens, or null.
export function coming(s, aim) {
  const f = s.players[0];
  if (s.over || !f.launches || f.sweep || !aim && !f.wet) return null;
  const a = f.wet ? f.a : aim.a, land = f.wet ? s.tick : aim.tick;
  // Only the ticks in which a rival's wave can be there are looked at.
  const near = s.waves.some(w => { const at = w.tick + R * Math.abs(wrap(a - w.a)) / (C * STEP); return w.who && at > s.tick - 14 && at < s.tick + SOON + 14; });
  if (!near) return null;
  let found = null;
  for (let t = Math.max(land, s.tick + 1); t <= s.tick + SOON; t += 2) {
    const it = brings(s, f, a, t);
    if (it?.kind === "push") return { ...it, a, t };
    if (it && !found) found = { ...it, a, t };
  }
  return found;
}
