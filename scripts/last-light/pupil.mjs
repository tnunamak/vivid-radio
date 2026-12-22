// A beginner who does what each line of the lesson says and nothing cleverer.
// It reacts late and aims loosely. If it cannot finish, the words are not enough.
import { random } from "../../public/last-light/rules.mjs";
const len = Math.hypot;
export function createPupil(lesson, seed = 1) {
  const { match } = lesson, me = match.jellies[0], rnd = random(seed), input = { x: 0, y: 0, hold: false, burst: false };
  const near = kind => match.bodies.filter(b => b.kind === kind && b !== me && !b.gone).sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y));
  let wait = 0, side = 1, held = 0, glow = false;
  const to = (x, y, off = .18) => { const a = (rnd() - .5) * 2 * off, c = Math.cos(a), s = Math.sin(a); input.x = x * c - y * s; input.y = x * s + y * c; };
  const round = b => { const x = b.x - me.x, y = b.y - me.y; to(x * .35 - y * side, y * .35 + x * side); };
  return {
    think() {
      input.burst = false;
      if (wait-- > 0) return input;
      wait = 9 + Math.floor(rnd() * 8); // looks again four or five times a second
      held = me.line ? held + 1 : 0;
      if (lesson.step === 0) { const m = [...match.motes].sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y))[0]; to(m.x - me.x, m.y - me.y); }
      else if (lesson.step <= 2) {
        const b = me.line || near("coral")[0], lit = match.target(me);
        if (me.line) { side = (me.x - b.x) * me.vy - (me.y - b.y) * me.vx < 0 ? 1 : -1; if (lesson.step === 1) to(b.x - me.x, b.y - me.y); else round(b); }
        else { to(b.x - me.x, b.y - me.y); input.hold = !input.hold && lit?.kind === "coral"; }
      } else if (lesson.step === 3) { if (me.line) { round(me.line); if (held > 5) input.hold = false; } else { const b = near("coral")[0]; to(b.x - me.x, b.y - me.y); input.hold = !input.hold && match.target(me)?.kind === "coral"; } }
      else if (lesson.step === 4) { input.hold = false; input.burst = true; }
      else {
        const foe = near("jelly")[0], b = me.line || near("stone")[0];
        if (!b || !foe) return input;
        if (!me.line) { to(b.x - me.x, b.y - me.y); input.hold = !input.hold && match.target(me) === b; return input; }
        // Swing the stone until it glows, then point at the jelly and let go.
        const s = len(b.vx, b.vy) * match.R.stone;
        if (glow) { input.hold = glow = false; return input; }
        if (len(foe.x - me.x, foe.y - me.y) > 330) to(foe.x - me.x, foe.y - me.y); else round(b);
        if (s > match.R.bite && len(foe.x - me.x, foe.y - me.y) < 380) { glow = true; wait = 8; to(foe.x - me.x, foe.y - me.y, .08); }
      }
      return input;
    },
  };
}
