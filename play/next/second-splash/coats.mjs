import * as T from "/vendor/three-160.module.js";
import { colours } from "./crew.mjs";
export { colours, names } from "./crew.mjs";

// A fish, its crest, the water it carries away and its score share a dye.
// Shader colours go straight to the canvas, in display space.
// How far White's own waves take their colour from coats[0]. Usually they are plain water.
export const worn = { value: 0 };
// How far it is night, from 0 to 1. The sea sets it. Then the gold gives light of its own and White's wings are white.
export const night = { value: 0 };
export const coats = colours.map(c => new T.Color(c).convertLinearToSRGB());
