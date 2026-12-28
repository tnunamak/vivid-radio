// Nobody gets there alone. The first time that somebody flies into the moon without a hand, only their half of it shines
// and the sea goes slowly, so that there is time to read "Bring a hand!". In the dark half is the empty place. They drop
// out, and the light closes again. No rule knows of it. Without the word nobody who saw it for the first time understood it.
import { clamp } from "../../kit/run.mjs";
import { ring } from "./brush.mjs";

const NIGHT = 0x0e1740, RIM = 0x131738, GOLD = 0xffd45a, LIGHT = 0xfffbe0, PARTS = 28;
const COMES = .3, GOES = .55; // Seconds.
export const SLOW = .5; // So fast goes the sea meanwhile, until a thumb is there.

// How dark that half is, 0 to 1, from picture to picture.
export const shade = (much, on, dt) => clamp(much + (on ? dt / COMES : -dt / GOES), 0, 1);

// The half on the right, where the place of the partner is engraved (./moon.mjs).
export function half(g, { x, y, r }, much) {
  const at = i => { const a = Math.PI * (i / PARTS - .5); return [x + (r + 1) * Math.cos(a), y + (r + 1) * Math.sin(a)]; };
  for (let i = 0; i < PARTS; i++) g.tri(x, y, ...at(i), ...at(i + 1), NIGHT, .84 * much);
  g.line(x, y - r, x, y + r, 2.2, LIGHT, .9 * much);
  ring(g, x, y, r + 3, 3, LIGHT, .9 * much, Math.PI / 2, Math.PI * 1.5, 32);
}
// Gold runs from the next free hand to the empty place.
export function calls(g, { x, y, r }, hand, much, time) {
  const to = { x: x + r * .42, y: y - r * .3 }, far = Math.hypot(hand.x - to.x, hand.y - to.y), n = clamp(Math.round(far / 16), 3, 16);
  for (const [more, c, a] of [[1.7, RIM, .7], [0, GOLD, 1]]) for (let i = 0; i < n; i++) { const t = (i + time * 2.4 % 1) / n; g.disc(hand.x + (to.x - hand.x) * t, hand.y + (to.y - hand.y) * t, 2 + 1.6 * t + more, c, a * much * Math.min(1, 6 * t, 6 * (1 - t)), 9); }
}
