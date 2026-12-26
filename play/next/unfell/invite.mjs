import { END, SPAN, closest, fall, put, ribbon, stroke } from "./fall.mjs";
import { W, clamp } from "../../kit/run.mjs";
import { Math } from "../../kit/maths.mjs";

const ease = t => t * t * (3 - 2 * t);
export const arc = (dy, u) => dy * u - 9 * Math.sin(Math.PI * u);

// On the first rung, look for a grip that works both at the pace of the
// demonstration and at twice that speed. Read the current fall once
// per turn. Neither trial goes into the recording or changes the flight.
function lesson(s, candidates) {
  const preview = ribbon(), seen = [];
  let best = candidates[0], grade = -Infinity;
  for (const spot of candidates) {
    const { at } = closest(s.path, s.free, spot.x, spot.y);
    if (seen.some(i => Math.abs(i - at) < 22)) continue;
    seen.push(at);
    const m = stroke(s.path, at, s.turn), moves = [...s.moves, m];
    // A level sweep can rebound. Try going over and under the bank.
    for (const bend of [0, -54, 54]) {
      const dx = spot.dx, dy = clamp(bend, 38 - spot.y, 665 - spot.y);
      for (let i = 1; i <= 21; i++) {
        const u = ease(i / 21);
        put(m, i, dx * u, arc(dy, u));
      }
      const slow = W / 2 - fall(s.world, moves, preview).x[END];
      for (let i = 1; i <= 10; i++) put(m, i, dx * i / 10, dy * i / 10);
      const fast = W / 2 - fall(s.world, moves, preview).x[END];
      const margin = Math.min(slow, fast);
      if (margin > 36 && dx < -42) return { ...spot, dy };
      const score = 32 * (slow > 0) + 22 * (fast > 0) + .3 * margin + .05 * spot.rank;
      if (score > grade) { best = { ...spot, dy }; grade = score; }
    }
    if (seen.length >= 6) break;
  }
  return best;
}

// Find a sweep with room for a thumb between the ribbon and the glass.
export function invitation(s) {
  const p = s.path, first = !s.round && !s.moves.length;
  const choices = [];
  for (const [a, b] of s.free) {
    for (let i = a; i <= b - SPAN; i += 3) {
      const x = p.x[i], y = p.y[i], room = s.turn ? W - x : x;
      // Leave time to swing, but on the first pull stay near the sea.
      // An extra bank on the way down can reverse the obvious direction.
      let rank = -Math.abs(i - (first ? 346 : 276)) - .41 * Math.abs(y - 525);
      rank -= .58 * Math.max(0, 133 - room) + .4 * Math.max(0, room - 325);
      rank -= .52 * Math.max(0, y - 611);
      rank += .38 * Math.min(16, Math.abs(p.y[i + 8] - y));
      for (const b of s.world.bells) {
        if (Math.hypot((x - b.x) / b.rx, (y - b.y) / b.ry) < 1.12) rank -= 24;
      }
      // The last open grip can hug a bank. Keep both ends of the
      // demonstration clear of a phone's system gestures.
      const from = Math.max(63, room);
      const dx = (s.turn ? 1 : -1) * Math.min(86, from - 30);
      choices.push({ x: s.turn ? W - from : from, y: clamp(y, 32, 670), dx, dy: 0, rank });
    }
  }
  choices.sort((a, b) => b.rank - a.rank);
  return s.level === 1 && !s.pair && !s.turn ? lesson(s, choices) : choices[0];
}

export function invitationTime(s) {
  if (s.phase !== "ready") return null;
  const first = !s.round && !s.moves.length;
  const age = s.offer != null ? s.age : s.age - (first ? 27 : s.pair ? 77 : s.level === 1 ? 12 : 148);
  if (age < 0) return null;
  const time = age % (first ? 335 : 640);
  if (time >= 237) return null;
  const enter = clamp(time / 38, 0, 1);
  const u = clamp((time - 56) / 83, 0, 1);
  const leave = clamp((237 - time) / 88, 0, 1);
  return { progress: ease(u), brightness: enter * leave };
}
