import * as T from "/vendor/three-160.module.js";
import { clamp, mix } from "../../kit/run.mjs";
import { dusk, night } from "./coats.mjs";

// The same lagoon in five waters, one for each tide. The first is the sea as
// it is painted. The others give every brightness of that painting a new
// colour, from the depth through the open water to the light. So all of it
// changes together, and the fish, the gold and the fresh foam stay as they are.
// turn: how much of the painted colour is replaced.
// high: how high the light stands, from and to.
// glow: how far each wave shines in the dye of the fish that made it.
export const WATERS = [
  { turn: 0, high: [.64, .93], glow: 0 },
  // The spring tide comes with the full moon.
  { deep: "#01040f", open: "#0a2048", light: "#93a3c4", turn: .95, high: [.74, .8], glow: 1 },
  { deep: "#00291f", open: "#04785a", light: "#f6ffd9", turn: .72, high: [.93, .96], glow: 0 },
  { deep: "#071312", open: "#3c5f5a", light: "#e6efd8", turn: .84, high: [.8, .9], glow: 0 },
  { deep: "#140722", open: "#6d2f78", light: "#ffc871", turn: .86, high: [.5, .56], glow: 0 },
];
// The evening between the first tide and the night of the second.
const EVENING = { ...WATERS[4], open: "#a8443c", turn: .9 };

// How bright a wave is at night. It flashes as it is made and is a dim line
// .4 s later, so that the gold stays the first thing to be seen. A rival's is
// hardly more than a thread.
// follow: 2 for a wave White is aiming at, 1 for the newest own one, or 0.
const FLASH = 48;
export function ember(age, follow, who, players) {
  const flash = clamp(1 - age / FLASH, 0, 1) ** 2;
  return Math.max((who ? .30 : .9) * flash, follow ? (who ? .12 + .07 * follow : .24 + .19 * follow) : !who ? .24 : players > 2 ? .08 : .11);
}
// How bright a wave is, by day and by night. White's newest ring is the
// brightest band until it closes, and so is an older one of his that can still
// shake gold loose. A rival's is faint until it is about to reach White (hot)
// or to strike a fish that holds gold (raid, see raid.mjs).
export function bright({ age, who, newest, mine, hot, raid = 0, players, glow, hush = 0 }) {
  const day = who ? Math.max(.05, raid) : players <= 2 || mine ? 1 : .54, born = Math.max(0, 1 - age / 34);
  const dark = Math.max(ember(age, hot ? 2 : +!!newest, who, players), .38 * raid);
  return mix(Math.max(hot ? 1 : day, (who ? .2 : .79) * born), dark, glow) * (hot || raid || mine ? 1 : 1 - hush);
}
const paint = c => new T.Color(c).convertLinearToSRGB();
const mixed = w => ({ ...w, ...Object.fromEntries(["deep", "open", "light"].map(k => [k, paint(w[k] ?? "#000")])) });
const waters = WATERS.map(mixed), evening = mixed(EVENING);
export const water = tide => waters[clamp(Math.trunc(tide) || 1, 1, waters.length) - 1];

// What the shaders of the sea and its sky know of the tide.
export function mood() {
  const uniforms = { deep: { value: new T.Color() }, open: { value: new T.Color() }, light: { value: new T.Color() }, turn: { value: 0 }, glow: night };
  return { uniforms,
    // The way from one water to another. The painted one has no colours of its own to begin with.
    set(from, to = from, k = 0) {
      for (const name of ["deep", "open", "light"]) uniforms[name].value.lerpColors(from.turn ? from[name] : to[name], to.turn ? to[name] : from[name], k);
      uniforms.turn.value = mix(from.turn, to.turn, k); dusk(mix(from.glow, to.glow, k));
    },
    // The light goes over to the next tide. k: how far, from 0 to 1. After the
    // first one the sun sets, and the night waits for its moon.
    leave(from, to, k) {
      // And after the last one the moon sets, and a morning comes up in its place.
      if (to === waters[0] && from.glow) {
        const shine = clamp((.5 - k) / .15, 0, 1);
        return k < .5 ? this.set({ ...from, glow: shine }, { ...evening, glow: shine }, k / .5) : this.set(evening, to, (k - .5) / .5);
      }
      if (from !== waters[0]) return this.set(from, to, k);
      if (k < .55) this.set(from, evening, k / .55); else this.set(evening, { ...to, glow: 0 }, (k - .55) / .45);
    },
  };
}
export const TURN = `
  uniform vec3 deep, open, light;
  uniform float turn, glow;
  vec3 turned(vec3 c) {
    float l = dot(c, vec3(.24,.52,.24));
    vec3 t = mix(deep, open, smoothstep(0.,.62,l));
    return mix(c, mix(t, light, smoothstep(.56,1.,l)), turn);
  }`;
