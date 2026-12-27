// In the second tide White's own wave belongs to him. It closes opposite
// the leap that made it. Who waits there, REACH metres to either side at
// most, is thrown by it, and nobody pushes him off that shore. Any wave that
// throws him there is his, and what he catches on that throw counts twice.
// The place and the time follow from the leap alone, so both can be shown
// while the wave is still on its way.
import { Math } from "../../kit/maths.mjs";
import { STEP } from "../../kit/run.mjs";
import { C, HALF, R, wrap } from "./water.mjs";

export const TIDES = 2;
export const REACH = 11, THROW = 13;
// Metres from the place right across to where the gold lies: still in the
// ring, but a leap straight across, without a look, does not meet it.
export const ASIDE = Object.freeze([9, 11]);
// Ticks from the leap until its wave closes, and how long a throw is strong.
const CLOSES = Math.floor(HALF / (C * STEP)), STRONG = 370;

export const owns = s => s.tide === 2;

// `lit` is the one value to go by: while it is true, and only then, the next
// leap is his second splash. A rival's wave can light the ring before `from`,
// when his own wave closes.
export function ring(s, f = s.players[0]) {
  const { ring: made } = f;
  if (!made || s.tick > made.tick + CLOSES + STRONG) return null;
  const from = made.tick + CLOSES;
  return { a: made.a, reach: REACH, from, to: from + STRONG, lit: !!f.lit };
}

// Is this fish in its own ring? Only White has one.
export function inside(s, f, i) {
  if (i || !owns(s) || !f.wet) return false;
  const own = ring(s, f);
  return !!own && R * Math.abs(wrap(f.a - own.a)) <= REACH;
}
// There nobody pushes him off. Who was pushed just before he came in still
// slides, and has no hold until that is over.
export const holds = (s, f, i) => !f.sweep && inside(s, f, i);
