// The last touch of a match that was won, before its result: a ring that closes, a cut that takes the last fish, or only the clock.
// The picture goes there, the fish leap into a number that counts, and Red gives up. When Red wins the result comes as it always did.
// The match is over by then, and nothing of this goes back into it.
import { H, W, clamp, dist } from "../../kit/run.mjs";
import { moment, seen, view, wayOf } from "../../kit/moment.mjs";
import { PLACE } from "./drawing.mjs";
import { PARTS } from "./closing.mjs";
import { SNAP as N } from "./rules.mjs";

export const DEED = .5, MANY = 8, BIG = 88; // Seconds until a ring is shut, how many fish at once are rare, and how high the number is.
const READ = PARTS.result[0] + PARTS.result[1], FAR = [124, 155, 185], CLEAR = 80; // Rather near to the place, but clear of all that has to be seen.

export const tail = n => ({ x: n.x - 34 * Math.cos(n.angle), y: n.y - 34 * Math.sin(n.angle) });
// Where the number stands on the glass: beside the place, above the words of the result, and away from its fish and both swimmers.
function beside(at, others) {
  const apart = (a, b) => Math.hypot(.75 * (a.x - b.x), a.y - b.y); let best = null; // It is wider than high.
  for (const far of FAR) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, q = { x: clamp(at.x + far * Math.cos(a), 78, W - 78), y: clamp(at.y + far * Math.sin(a), 165, PLACE.best - 75) }, room = Math.min(CLEAR, ...[at, ...others].map(p => apart(q, p)));
    if (!best || room > best.room + 1e-6) best = { ...q, room };
  }
  return best;
}
// effects: what the picture shows, with the deed that ended the match among it. first: the first win of this visit. crown: the last Red is beaten.
export function finale(s, effects, { first = false, crown = false, calm = false } = {}) {
  const e = effects.findLast(e => e.finish && e.side === s.winner) ?? null, gain = e?.catch.length ?? 0;
  const way = wayOf({ done: !!e, lead: Math.abs(s.score[0] - s.score[1]), rare: crown || e?.kind === "prize" || gain >= MANY, first, calm }), it = moment({ way, deed: DEED, from: s.score[0] - gain, gain, goal: N.goal });
  const all = e ? [...e.polygon, ...e.catch, e] : [{ x: W / 2, y: H / 2 }], xs = all.map(p => p.x), ys = all.map(p => p.y), box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const look = view(box, s.needles[1], it.near, { W, H }), views = [look(it.near), look(it.at(it.all).near)]; // As near as it goes, and where the last fish lands: the picture is on its way back by then.
  const spot = e ? beside(seen(views[0], { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }), views.flatMap(v => [...e.catch, ...s.needles, ...s.needles.map(tail)].map(p => seen(v, p)))) : null;
  return {
    way, wait: it.wait, all: it.all, runs: it.runs, touch: since => it.touch(since, READ),
    at(since) {
      const now = it.at(since), n = now.number;
      return { ...now, deed: e, view: look(now.near), number: n && { ...n, x: spot.x, y: spot.y, size: BIG * (1 + .10 * n.beat + .30 * n.burst) } };
    },
  };
}
// How long ago the match ended for its result, which waits for the moment before.
export const ended = ({ last, clock, effects }) => last ? last.ended : clock - effects.find(e => e.kind === "end")?.at;
// The light runs round the ring to both sides from where it was closed, or from the cut. p: how far. It gives the two places.
export function runs({ polygon, x, y }, p) {
  let near = 0; for (let i = 1; i < polygon.length; i++) if (dist(polygon[i], { x, y }) < dist(polygon[near], { x, y })) near = i;
  const n = polygon.length, k = Math.round(p * n / 2); return [1, -1].map(way => polygon[((near + way * k) % n + n) % n]);
}
