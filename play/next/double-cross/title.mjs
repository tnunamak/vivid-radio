// The name of the game, written with the lines of the match when somebody opens it. It costs no time: the match, or the first
// lesson, is ready beneath it, and the first touch, whenever it comes, goes there and lets the letters run away.
import { clamp } from "../../kit/run.mjs";
import { write } from "../../kit/letters.mjs";
export const STANDS = 1.4; // Seconds: by then all of it is written and lies still.
const WRITES = 1.1, LEAVES = .4, BOX = { left: 30, right: 370, top: 116, bottom: 282 };
const between = (line, from, to) => { const out = []; for (let i = 0; i < line.length; i++) { const a = line[i], b = line[i + 1]; if (a.d >= from && a.d <= to) out.push(a); if (b) for (const d of [from, to]) if (d > a.d && d < b.d) { const f = (d - a.d) / (b.d - a.d); out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, d }); } } return out.sort((a, b) => a.d - b.d); };
export function opening(name) {
  const { strokes, k } = write(name, BOX), sum = [0, 0]; // Both rows are written at once, each by its own side.
  for (const q of strokes) { q.from = sum[q.side]; sum[q.side] += q.long ?? 6; }
  const rows = [0, 1].map(i => strokes.filter(q => q.side === i));
  // age: since the page opened. gone: since the first touch, or nothing.
  return function (age, gone, calm) {
    const p = gone === null ? 0 : clamp(gone / LEAVES, 0, 1); if (p === 1) return null;
    const lines = [], fish = [], sparks = [], here = calm ? 1 - p : 1, shrink = calm ? 0 : p * p * (3 - 2 * p), w = calm ? 1 : clamp((age - .1) / WRITES, 0, 1);
    for (const row of rows) for (const q of row) {
      const pen = w * sum[q.side] - q.from; if (pen <= 0) continue;
      if (q.dot) { fish.push({ ...q.dot, a: -.35, size: 1.25 * clamp(pen / 6, 0, 1), side: null, solid: 1 - p }); continue; }
      const end = Math.min(q.long, pen), whole = pen >= q.long - .01, line = between(q.points, q.long * shrink, end), tip = line.at(-1); if (line.length < 2) continue;
      const since = calm ? 9 : (pen - q.long) / sum[q.side] * WRITES + Math.max(0, age - .1 - WRITES), shut = q.ring && whole ? clamp(since / .15, 0, 1) : 0;
      const caught = whole ? clamp(since / .3, 0, 1) : 0, fire = q.ring ? .45 * shut : .3 * caught; // A line catches fire behind the pen, as in the match.
      lines.push({ line, side: q.side, solid: here * (q.ring ? 1 : .98), fire, fill: shut * .65 * (1 - p) });
      if (!whole) sparks.push({ x: tip.x, y: tip.y, size: 22, side: q.side, solid: .95 });
      else if (shrink) sparks.push({ x: line[0].x, y: line[0].y, size: 12, side: q.side, solid: 1 - p });
      if (q.ring) { const xs = q.points.map(o => o.x), ys = q.points.map(o => o.y), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2; if (shut) fish.push({ x, y, a: q.side ? Math.PI - .25 : -.25, size: (Math.max(...ys) - Math.min(...ys) > .8 * k ? 1.15 : .8) * shut, side: q.side, solid: 1 - p }); if (shut && since < .4) sparks.push({ x, y, size: 34, side: q.side, solid: .8 * (1 - since / .4) }); }
    }
    const low = BOX.bottom + 14; return { lines, fish, sparks, dim: y => y < low && y > 80 ? .16 + .84 * p : 1 };
  };
}
