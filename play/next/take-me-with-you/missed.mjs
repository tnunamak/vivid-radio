// What a lost race was missing, told afterwards in one picture. Everything is counted in the same metres: how
// much lower a flight went than it could have. Too early: the dots were not gold yet, and the gold line stood higher.
// Too late: they had been gold, and the flight would have gone higher then. Falling: a hand on its way down took
// a flight along that was still going up. It only looks on.
import { K, course, crest } from "./rules.mjs";
import { ripe } from "./signals.mjs";

export const top = b => b.y + Math.max(0, b.vy) ** 2 / (2 * K.gravity); // As high as this flight goes by itself.
const LOOKS = 4; // Ticks between two looks ahead: thirty in a second.
export function missed() {
  const lost = { early: 0, late: 0, falling: 0 }; let flight = 0, held = null;
  return {
    lost,
    see(s) {
      const p = s.bodies[0], caught = s.events.find(e => e.kind === "catch"), gone = s.events.find(e => e.kind === "release");
      if (caught) held = { from: flight, falling: course(s, s.bodies[caught.id]) === "fall", peak: 0, more: 0, due: 0 };
      if (gone && held) {
        const now = top(p);
        if (gone.who !== "cancel") { lost.early += gone.who === "you" && !held.peak && s.tick < held.due ? Math.max(0, held.more - now) : 0; lost.late += Math.max(0, held.peak - now); if (held.falling) lost.falling += Math.max(0, held.from - now); }
        held = null;
      }
      if (s.grip && held && s.grip.pull && s.tick % LOOKS === 0) {
        const c = crest(s);
        if (c && ripe(s, c)) held.peak = Math.max(held.peak, c.line);
        else if (c && !held.peak) Object.assign(held, { more: c.line, due: s.tick + c.early - LOOKS }); // Between two looks nobody was early.
      }
      if (!s.grip) flight = top(p);
    },
    // The dearest of the three, once it has cost at least a body's height. Else nothing was missing but luck.
    get worst() { const [[cause, metres]] = Object.entries(lost).sort((a, b) => b[1] - a[1]); return metres >= 2 ? { cause, metres } : null; },
  };
}
