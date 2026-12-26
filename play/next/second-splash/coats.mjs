import * as T from "/vendor/three-160.module.js";

// A fish, its crest, the water it carries away and its score share a dye.
// Shader colours go straight to the canvas, in display space.
export const colours = ["#81f5ff", "#ff3821", "#f12b92", "#ac69ff", "#29f7ad", "#329aff"];
export const names = ["You", "Red", "Rose", "Violet", "Jade", "Blue"];
export const coats = colours.map(c => new T.Color(c).convertLinearToSRGB());
