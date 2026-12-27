import * as T from "/vendor/three-160.module.js";
import { colours, crew } from "./crew.mjs";
export { colours, names } from "./crew.mjs";

// A fish, its crest, the water it carries away and its score share a dye.
// Shader colours go straight to the canvas, in display space.
// How far White's own waves take their colour from coats[0]. Usually they are plain water.
export const worn = { value: 0 };
// How far it is night, from 0 to 1. The sea sets it. Then the gold gives light of its own and White's wings are white.
export const night = { value: 0 };
export const coats = colours.map(c => new T.Color(c).convertLinearToSRGB());
// Who swims in this race. The shaders hold these very colours, so they stay the same objects.
export function lineup(home) {
  crew(home);
  coats.forEach((c, i) => { if (i) c.set(colours[i]).convertLinearToSRGB(); });
}
// At night a wave is the colour of the fish it belongs to, and White is pearl.
// All of his water reads coats[0], so this one place says what is his. A wake
// he has won and wears stays the one he chose.
export const PEARL = new T.Color(1, .955, .87);
const chosen = coats[0].clone();
const dye = () => coats[0].copy(chosen).lerp(PEARL, worn.value ? 0 : night.value);
export function wake(colour, share) { chosen.copy(colour); worn.value = share; dye(); }
export function dusk(k) { night.value = k; dye(); }
