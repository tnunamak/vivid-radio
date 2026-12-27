// The drawing that a match leaves behind: the winner's three biggest rings, on the line that was swum between them,
// with the fish that were in them. After a defeat also your ring that the dearest cut broke. Both pictures paint
// the same list (ending), each with its own rope and thread.
import { W, clamp, mix } from "../../kit/run.mjs";
import { closing } from "./closing.mjs";
import { inside, ring } from "./wake.mjs";

const MOST = 3, STRIDE = 5, CATCHES = 260; // How far the pen is ahead when a closed ring is all on fire.
const soft = p => p * p * (3 - 2 * p);
// Where everything of an ending lies. Behind Red, to the left, there is room for a rope with knots.
export const PLACE = { left: 40, right: W - 40, top: 112, bottom: 540, result: 586, best: 621, red: { x: 274, y: 668, size: 2.15 }, touch: { x: 326, y: 668 } };

// Watches a match and keeps what its drawing may need. It only looks.
export function tale() {
  const way = [[], []], rings = [], cuts = [];
  return { way, rings, cuts, saw(s) {
    for (const [i, n] of s.needles.entries()) {
      const w = way[i], p = n.wake.at(-1); if (!w.length) w.push(...n.wake);
      else if (p.d - w.at(-1).d >= STRIDE) w.push(p);
    }
    for (const e of s.events) {
      if (e.kind === "loop" && e.catch.length) rings.push({ side: e.side, line: e.polygon, fish: e.catch.map(f => ({ ...f })), from: e.polygon[0].d, to: e.polygon.at(-1).d });
      if (e.kind !== "snap") continue;
      // The line as it was right before the cut, and the ring that it had begun there.
      const wake = [...e.dead, ...s.needles[e.side].wake.slice(1)], needles = []; needles[e.side] = { wake };
      const it = ring({ needles, fish: s.fish }, e.side, .62);
      if (it && it.polygon[0].d < e.dead.at(-1).d) cuts.push({ side: e.side, line: it.polygon, fish: s.fish.filter(f => inside(f, it.polygon)).map(f => ({ ...f })), x: e.x, y: e.y });
    }
  } };
}

const biggest = (rings, side, n) => rings.filter(r => r.side === side).sort((a, b) => b.fish.length - a.fish.length || b.to - a.to).slice(0, n).sort((a, b) => a.to - b.to);
const dearest = (cuts, side) => cuts.filter(c => c.side === side && c.fish.length).reduce((best, c) => !best || c.fish.length >= best.fish.length ? c : best, null);

// What is drawn, in the places of the match. parts: ways and rings in the order in which they were swum.
export function drawing({ way, rings, cuts }, winner) {
  if (winner === null) return { parts: [0, 1].flatMap(side => biggest(rings, side, 1)), lost: null };
  const parts = []; let at = null;
  for (const r of biggest(rings, winner, MOST)) {
    if (at !== null) { const line = way[winner].filter(p => p.d >= at && p.d <= r.from); if (line.length > 1) parts.push({ side: winner, line, from: at, to: r.from }); }
    parts.push(r); at = r.to;
  }
  return { parts, lost: winner === 1 ? dearest(cuts, 0) : null };
}

// How the drawing gets from its places in the match to its own place above the words.
function fit(lines) {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity; for (const line of lines) for (const p of line) { l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); b = Math.max(b, p.y); }
  const { left, right, top, bottom } = PLACE, k = Math.min(1.25, (right - left) / Math.max(1, r - l), (bottom - top) / Math.max(1, b - t));
  return (p, on) => ({ ...p, x: mix(p.x, (left + right) / 2 + (p.x - (l + r) / 2) * k, on), y: mix(p.y, (top + bottom) / 2 + (p.y - (t + b) / 2) * k, on) });
}

// Everything that an ending shows, for the seconds since the end. was, next: the level of Red in this match and in the next.
// best: the best lead over this Red before this match, 0 if there was none.
export function ending(kept, { winner, score, was, next, best = 0, calm = false }) {
  const { parts, lost } = drawing(kept, winner), lead = Math.abs(score[0] - score[1]), order = closing(undefined, calm), news = winner === 0 && best > 0 && lead > best;
  const move = parts.length || lost ? fit([...parts, ...lost ? [lost] : []].map(q => q.line)) : null, all = parts.reduce((n, q) => n + q.to - q.from, 0);
  return age => {
    const on = order(age), place = soft(on.clear), pen = soft(on.drawing) * (all + CATCHES), lines = [], fish = []; let swum = 0, tip = null;
    for (const q of parts) {
      const long = q.to - q.from, far = clamp(pen - swum, 0, long); swum += long; if (!far) continue;
      const done = far === long, line = (done ? q.line : q.line.filter(p => p.d <= q.from + far)).map(p => move(p, place)); if (line.length < 2) continue;
      // A ring takes fire when it closes. The way between is the thin thread.
      const fire = q.fish && done ? soft(clamp((pen - swum) / (CATCHES - 1), 0, 1)) : 0;
      lines.push({ side: q.side, line, ring: !!q.fish, fire, solid: q.fish ? 1 : .55 }); if (!done) tip = { ...line.at(-1), side: q.side };
      if (q.fish && done) for (const f of q.fish) fish.push({ ...move(f, place), side: q.side, solid: 1 });
    }
    if (lost && on.regret) { // It glows once and stays as a thin thread, with its fish.
      const glow = calm ? 1 : Math.sin(on.regret * Math.PI), solid = Math.max(glow, .5 * Math.min(1, on.regret * 2));
      lines.push({ side: lost.side, line: lost.line.map(p => move(p, place)), ring: true, fire: glow, solid });
      for (const f of lost.fish) fish.push({ ...move(f, place), side: lost.side, solid, glow });
    }
    const come = soft(on.rival), k = PLACE.red;
    return { left: 1 - on.clear, lines, fish, tip, best: news ? lead : winner === 0 ? best : 0, news, lead, winner, words: on.result, second: on.best, touch: on.touch,
      // Red has a scar from each of its levels that was beaten. A new one is cut before the eyes.
      red: come ? { x: k.x - (1 - come) * 330, y: k.y, size: k.size, show: Math.min(1, come * 3), swims: 1 - come, scars: mix(was, next, on.change) - 1, hot: next > was && !calm ? Math.sin(on.change * Math.PI) : 0, turn: soft(on.change) } : null };
  };
}
