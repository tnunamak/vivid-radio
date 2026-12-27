import { clamp } from "../../kit/run.mjs";
import { schools } from "./shoal.mjs";
import { point } from "./water.mjs";

// Where a small sign may stand on the glass during a race. Nothing that is
// said may lie over White, the gold or the finger, so a sign takes the first
// of its places that is free of them, and goes when it is not free any more.
const WHITE = .135, GOLD = .085, THUMB = 34;

// What must stay free: circles on the glass. land: the place on the shore where a lift would bring him.
export function busy(s, screen, finger, w, h, land = null) {
  const wide = Math.min(w, .58 * h), ring = (p, r) => ({ x: p.x, y: p.y, r });
  return [ring(screen(s.players[0]), WHITE * wide), ...schools(s).map(g => ring(screen(g), GOLD * wide)), ...(land == null ? [] : [ring(screen(point(land)), .07 * wide)]), ...(finger ? [ring(finger, THUMB)] : [])];
}
// wide and tall: half the size of the sign, around its middle.
export const clear = ({ x, y }, wide, tall, all) =>
  all.every(q => Math.hypot(Math.max(0, Math.abs(q.x - x) - wide), Math.max(0, Math.abs(q.y - y) - tall)) >= q.r);
export const inside = ({ x, y }, wide, tall, w, h) => ({ x: clamp(x, wide + 6, w - wide - 6), y: clamp(y, tall + 6, h - tall - 6) });
export function spot(places, wide, tall, all, w, h) {
  return places.map(p => inside(p, wide, tall, w, h)).find(p => clear(p, wide, tall, all)) ?? null;
}
