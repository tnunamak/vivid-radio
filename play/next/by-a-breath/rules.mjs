// By a Breath. Up is positive, seconds are 120 steps, distances are metres.
// The same one-finger drag goes through this file on the phone and on tape.
import { Math } from "../../kit/maths.mjs";
import { STEP, clamp, random, tenth } from "../../kit/run.mjs";
import { ring, flow } from "./water.mjs";

export const REACH = 80; // a short thumb arc on the 400-wide glass
const limit = value => clamp(value, -1, 1);

export function start(seed = 1, { height = 16, offset, gap = 1.28 } = {}) {
  const r = random(seed);
  const rings = [ring(0, 0), ring(offset ?? r.in(-.45, .45), gap)];
  return {
    seed, tick: 0, height, rings, score: [0, 0], winner: null, over: false,
    lead: 1, passes: 0, finish: null, events: [], hand: null,
    red: { trail: [], bank: 0 },
  };
}

// At full bank the origin follows the thumb. Reversing bites at once,
// even after a stroke that travelled the whole width of the phone.
function steer(s, finger) {
  if (!finger) return;
  const body = s.rings[0];
  if (!finger.down || finger.cancel) {
    s.hand = null;
    body.bank = 0;
    return;
  }
  const x = tenth(finger.x), y = tenth(finger.y);
  s.hand ??= { start: x, x, y };
  body.bank = limit((x - s.hand.start) / REACH);
  s.hand.start = x - body.bank * REACH;
  s.hand.x = x; s.hand.y = y;
}

// A pursuit with eyes a quarter-second late.
function follow(s) {
  const [me, rival] = s.rings;
  const { trail } = s.red;
  trail.push(me.x - rival.x);
  if (trail.length > 30) {
    const side = trail.shift();
    if (s.tick >= 240 && s.tick % 12 === 0) s.red.bank = limit(side);
  }
  rival.bank = s.red.bank;
}

export function step(s, finger) {
  if (s.over) return;
  s.events.length = 0;
  steer(s, finger);
  follow(s);
  const [a, b] = s.rings;
  const h0 = a.h, h1 = b.h;
  flow(s.rings);
  s.tick++;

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
