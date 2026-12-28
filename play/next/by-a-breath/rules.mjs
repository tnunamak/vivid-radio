// By a Breath. Up is positive, seconds are 120 steps, distances are metres.
// The same one-finger drag goes through this file on the phone and on tape.
import { Math } from "../../kit/maths.mjs";
import { STEP, clamp, random, tenth } from "../../kit/run.mjs";
import { ring, flow, breathe } from "./water.mjs";
import { opponent, raceRed } from "./red.mjs";
import { enter, tide, undertow } from "./sea.mjs";

export const REACH = 80; // a short thumb arc on the 400-wide glass

// still: a ring that nobody steers falls behind. A tape from before that says 0.
export function start(seed = 1, { height, offset, gap, pair = false, still = 1 } = {}) {
  const r = random(seed);
  const rings = [ring(0, 0), ring(offset ?? r.in(-.43, .43), gap ?? r.in(1.24, 1.47))];
  height ??= r.in(65, 86);
  return {
    seed, tick: 0, height, rings, score: [0, 0], winner: null, over: false,
    lead: 1, passes: 0, finish: null, events: [], hand: null,
    sea: pair ? null : { ...tide(seed, height), ...still && { still: 1 } }, red: opponent(seed),
  };
}

// At full bank the origin follows the thumb. Reversing bites at once,
// even after a stroke that travelled the whole width of the phone.
function steer(s, finger) {
  if (!finger) return;
  const body = s.rings[0];
  if (!finger.down || finger.cancel) {
    s.hand = null;
    body.bank = body.pull = 0;
    return;
  }
  const x = tenth(finger.x), y = tenth(finger.y);
  // A new touch tucks the rim under. The same spring that opens on a
  // pull gives the water back. A new press cannot keep winding it in.
  if (!s.hand && s.tick > 0) {
    const slack = clamp(1 - Math.abs(body.open) * 13 - Math.abs(body.rate) * .94, 0, 1);
    body.rate = Math.max(-3, body.rate - 2.94 * slack);
  }
  s.hand ??= { sx: x, sy: y, x, y, tick: s.tick };
  body.bank = clamp((x - s.hand.sx) / REACH, -1, 1);
  body.pull = clamp((y - s.hand.sy) / REACH, -1, 1);
  s.hand.sx = x - body.bank * REACH;
  s.hand.sy = y - body.pull * REACH;
  s.hand.x = x; s.hand.y = y;
}

function outcome(s, h0, h1) {
  const [a, b] = s.rings;
  // Race the centres. Interpolate across the last tick so that two rings
  // touching the ceiling in the same step can win by less than a millimetre.
  const end0 = a.h >= s.height ? (s.height - h0) / (a.h - h0) : Infinity;
  const end1 = b.h >= s.height ? (s.height - h1) / (b.h - h1) : Infinity;
  const end = Math.min(end0, end1);
  const part = Math.min(end, 1);
  const gap = h0 - h1 + (a.dh - b.dh) * STEP * part;
  const lead = gap > 0 ? 0 : gap < 0 ? 1 : s.lead;
  if (lead !== s.lead) {
    const clear = Math.abs(a.r - b.r) - Math.abs(a.x - b.x);
    const through = clear > 0 && s.rings[lead].r < s.rings[s.lead].r;
    s.events.push({ kind: through ? "through" : "beside", who: lead, clear });
    if (through) s.passes++;
    s.lead = lead;
  }
  if (end <= 1) {
    s.over = true;
    s.winner = end0 === end1 ? -1 : +(end1 < end0);
    s.finish = { time: (s.tick - 1 + end) * STEP, margin: Math.abs(gap) };
    if (s.winner >= 0) s.score[s.winner] = 1;
    s.events.push({ kind: "finish", who: s.winner });
  }
}

// With an empty sea a second hand can reproduce an approach on its own.
// Pass a second command in place of the opponent for paired experiments.
export function step(s, finger, other) {
  if (s.over) return;
  s.events.length = 0;
  if (s.sea) enter(s);
  const [a, b] = s.rings;
  steer(s, finger);
  if (other) { b.bank = clamp(other.bank, -1, 1); b.pull = clamp(other.pull ?? 0, -1, 1); }
  else raceRed(s);
  const h0 = a.h, h1 = b.h;
  breathe(a, s.sea); breathe(b, s.sea);
  flow(s.rings);
  if (s.sea) {
    undertow(a); undertow(b);
    for (let i = 2; i < s.rings.length; i++) {
      const w = s.rings[i];
      for (let side = 0; side < 2; side++) {
        const body = s.rings[side], clear = w.r - body.r - Math.abs(w.x - body.x);
        if (body.h >= w.h && (side ? h1 : h0) < w.h - w.dh * STEP && clear > 0) {
          s.events.push({ kind: "wake", who: side, id: w.id, clear });
        }
      }
    }
  }
  s.tick++;
  outcome(s, h0, h1);
}
