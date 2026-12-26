import { SPAN } from "./fall.mjs";
import { W, clamp } from "../../kit/run.mjs";

// Find room to show one gesture, with a thumb's width clear of both
// shore and glass. This never simulates a move or inspects its result.
export function invitation(s) {
  const p = s.path, first = !s.round && !s.moves.length;
  let high = -Infinity, spot;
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
      if (rank > high) {
        high = rank;
        spot = { x, y, dx: (s.turn ? 1 : -1) * Math.min(86, room - 13) };
      }
    }
  }
  return spot;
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
  return { progress: u * u * (3 - 2 * u), brightness: enter * leave };
}
