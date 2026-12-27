import * as T from "/vendor/three-160.module.js";
import { colours, wake as water } from "./coats.mjs";

// What White can wear. A coat carries the dye of a rival and is only paint: the
// body stays pearl, so that everybody still finds their own fish, and the
// fins take that rival's dye. A wake is the colour of the water it moves.
// Nothing here is ever read by the rules.
const paint = c => new T.Color(c).convertLinearToSRGB();
const PEARL = colours[0];
export const WAKES = [PEARL, "#d7ff72", "#ffb59d", "#ffffff", "#f2bfff", "#6dff4d"];
export const COATS = [
  { name: "Pearl", dye: PEARL, fin: 0, body: 0 },
  { name: "Red's fins", dye: "#ff6a4a", fin: .9, body: .1 },
  { name: "Rose's fins", dye: "#ff62b4", fin: .9, body: .1 },
  { name: "Violet's fins", dye: "#b98aff", fin: .9, body: .12 },
  { name: "Jade's fins", dye: "#4dffb8", fin: .9, body: .1 },
  { name: "Blue's fins", dye: "#4b9dff", fin: .9, body: .14 },
];
export const dress = i => i ? { fin: COATS[i].dye } : {};
export const rival = i => ({ body: colours[i], fin: `color-mix(in srgb,${colours[i]} 62%,#04182c)`, spar: "#fff3d0" });
export const wake = i => WAKES[i] ?? WAKES[0];

export function look(fish, { coat = 0, wake: w = 0 } = {}, gift = false) {
  const { dye, fin, body } = COATS[coat] ?? COATS[0];
  fish.wear(paint(dye), fin, body, gift);
  // Every shader that draws White's water holds this very colour.
  water(paint(wake(w)), w ? .8 : 0);
}
