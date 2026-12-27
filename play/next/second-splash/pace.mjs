import { clamp, STEP } from "../../kit/run.mjs";
import { K } from "./rules.mjs";
import { meals, rest, waits } from "./shoal.mjs";
import { HALF, C, R, wrap } from "./water.mjs";

// Stay within a phone's frame budget. One unusually long frame can
// be a resize or a notification. Drop detail only if misses persist.
const levels = [
  { density: 1.5, distant: .76, spray: 1 },
  { density: 1.25, distant: .68, spray: .75 },
  { density: 1, distant: .59, spray: .5 },
  { density: .84, distant: .53, spray: .35 },
];

export function pace() {
  let tier = 0, frames = 0, misses = 0, total = 0, late = 0, stuck = 0;
  return {
    get detail() { return levels[tier]; },
    read: () => ({ tier, frames: total, late }),
    measure(ms) {
      if (!(ms > 0 && ms < 900)) return false;
      total++;
      if (ms > 22) { late++; misses++; }
      // At a few pictures a second nobody can wait for 24 of them.
      stuck = ms > 120 ? stuck + 1 : 0;
      if (++frames < 24 && stuck < 4) return false;
      const step = (misses >= 5 || stuck >= 4) && tier < levels.length - 1;
      frames = misses = stuck = 0;
      if (step) tier++;
      return step;
    },
  };
}

// Let the eye follow the first ring onto the fish. Both fish and the
// water share one clock. The first surge brings it back to full speed.
export function tempo(s, focusUntil = -1) {
  const f = s.players[0];
  const banked = f.wet && f.hand && f.curl;
  if (banked && s.tick < focusUntil) return .054;
  // Where gold is carried home no wave can take it, so there is nothing to see here.
  if (!s.home && s.splash && s.tick - s.splash.tick < 13) return .27;
  if (!s.home && banked && s.tick - f.since < K.curl - 8 && meals(s).some(m => m.who > 0)) return .32;
  // Give a held landing a breath to see the shadow and adjust the
  // bank. A ride or a leap keeps all its speed. In a crowd it takes
  // a real stroke to slow the field, and the breath is shorter.
  const crowd = s.league && s.level > 1;
  if (s.mode === "rival" && f.launches > (crowd ? 0 : 1) && f.wet && f.hand && !f.riding) {
    const age = (s.tick - f.since) * STEP;
    const held = clamp((age - .04) / .14, 0, 1) * clamp((1.34 - age) / .24, 0, 1);
    const stroke = f.hand.recent;
    if (s.league && stroke?.length && Math.hypot(f.hand.dx, f.hand.dy) > .36) {
      // Let the moving finger set its heading promptly. Ease the
      // whole field down together when the hand settles to aim.
      const change = Math.hypot(f.hand.dx - stroke[0].dx, f.hand.dy - stroke[0].dy);
      const slow = crowd ? .57 : .69;
      return 1 - (slow - (slow - .09) * clamp(change * 4, 0, 1)) * held;
    }
    if (s.level === 1) return 1 - .48 * held;
  }
  if (s.level > 1 || f.launches !== 1 || Math.hypot(f.x, f.y) < R * .55) return 1;
  const wake = s.waves.find(w => w.who === 0);
  if (!wake) return 1;
  const until = HALF / C - (s.tick - wake.tick) * STEP;
  const off = Math.abs(wrap(f.a - wake.a - Math.PI));
  const close = clamp((.43 - until) / .20, 0, 1) * clamp((until + .11) / .12, 0, 1);
  const slow = s.mode === "rival" && !f.hand ? .69 : .48;
  return 1 - slow * close * clamp((.41 - off) / .22, 0, 1);
}

// The first races have no words. Until somebody has caught schools with
// lifts of their own, a hand shows the stroke: press, pull towards the
// gold, let go. Each part says how far through it is, from 0 to 1.

// Before the race the whole stroke comes round until the first touch.
export const invite = waiting => waiting < .7 ? 0 : (waiting - .7) / 2.3 % 1;

// Show the press while the fish is still crossing, early enough for
// a late hand to act. It disappears the instant the player does it.
export function firstPress(s) {
  const f = s.players[0];
  if (waits(s)) return 0; // Nobody has to hurry. See ready().
  if (s.over || (s.level > 1 && !(s.league > 2)) || f.hand || !f.launches || f.wet) return 0;
  // Missed it? The return can be twice as fast as the first flight.
  if (f.launches > 1) return clamp(((s.tick - f.since) * STEP - .16) / .97, 0, 1);
  const wake = s.waves.find(w => !w.who);
  if (!wake) return 0;
  const seconds = (s.tick - wake.tick) * STEP;
  return clamp((seconds - .98) / 1.12, 0, 1);
}

// He has landed and waits for the finger. The whole stroke comes round
// beside him, soon for a newcomer and after a long pause for anybody.
// First he swallows what he has caught, but gold that he carries home waits for his next stroke.
export function ready(s, newcomer) {
  const seconds = rest(s) * STEP - (newcomer ? .3 : 5);
  return s.over || seconds <= 0 || !s.home && meals(s).some(m => !m.who) ? 0 : seconds / 2.3 % 1;
}

export function steering(f) {
  return f.hand && (f.hand.spread > .2 || Math.hypot(f.hand.dx, f.hand.dy) > .12);
}

// A held fish. The hand pulls while the cup fills and lets go just
// before it is full, so the lift and the leap are seen together.
export function firstTurn(s) {
  const f = s.players[0];
  if (s.over || !(s.league > 2) || !f.wet || !f.hand) return 0;
  return clamp(((f.hand.cup ?? 0) - .08) / .92, 0, 1);
}
