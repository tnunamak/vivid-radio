import { clamp } from "../../kit/run.mjs";

// A level can tell how the last game went. Only carry it into a
// recording made with the same permission. Standalone games are private.
const key = stamp => (stamp ? "" : "apart:") + "level:secondsplash";
export function ladder(keep, consent) {
  const visit = new Map(); // This race still counts when storage is full.
  return {
    read() {
      const stamp = consent?.stamp() ?? null, place = key(stamp);
      const saved = visit.get(place) ?? keep.get(place);
      const level = saved?.stamp === stamp && Number.isInteger(saved.level) ? saved.level : 1;
      return { stamp, level: clamp(level, 1, 3) };
    },
    save(draw, s) {
      const stamp = consent?.good(draw.stamp) ? draw.stamp : null;
      const level = clamp(s.level + (s.winner === 0 ? 1 : s.score[0] < 3 ? -1 : 0), 1, 3);
      const result = { stamp, level };
      visit.set(key(stamp), result);
      keep.set(key(stamp), result);
    },
  };
}
