import * as T from "/vendor/three-160.module.js";
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { ring } from "./ring.mjs";
import { R, wrap } from "./water.mjs";

// Where the ring of your own leap closes, the water keeps its light for a
// while: who waits there is thrown much harder, and that throw counts twice.
// Its light shows the place from the leap on. Only gold is clearer: gold-coloured
// light says that food will be here, this one that the own wave will throw you here.
const SWELL = 60, FAINT = .64, FLARE = .75;

// How bright the pool is, from 0 to 1. It wells up while the last of the ring
// comes in, is brightest as it closes, and sinks as long as the throw lasts.
export function shine({ from, to }, tick) {
  const rise = clamp((tick - from) / SWELL + 1, 0, 1), left = clamp((to - tick) / (to - from), 0, 1);
  return (FAINT + (1 - FAINT) * rise * rise * (3 - 2 * rise)) * Math.min(1, left * 1.2);
}

// It never flashes and never jumps: it goes out in one place before it
// comes in another. a: where it lies. k: its light. lit: how far it has
// flared up, because a leap now would be the second splash.
export function follow() {
  let a = 0, k = 0, lit = 0;
  return { get a() { return a; }, get k() { return k; }, get lit() { return lit; },
    reset() { a = k = lit = 0; },
    tick(s) {
      const own = ring(s);
      if (own && k <= 0) a = own.a;
      const here = own && Math.abs(wrap(own.a - a)) < .15;
      k = here ? k + clamp(shine(own, s.tick) - k, -1 / 60, 1 / 30) : Math.max(0, k - 1 / 60);
      lit = clamp(lit + (here && own.lit ? 1 / 9 : -1 / 24), 0, 1);
    },
  };
}

export function pool() {
  // Towards the middle of the pool, its reach in metres, and its light.
  const at = new T.Vector4(), light = follow();
  let reach = 0;
  return { uniforms: { lagoon: { value: at } },
    reset() { light.reset(); }, tick(s) { light.tick(s); reach = ring(s)?.reach ?? reach; },
    draw() { at.set(Math.sin(light.a), -Math.cos(light.a), reach, Math.max(light.k, light.lit * .8) * (1 + FLARE * light.lit)); },
  };
}

// Living light under the skin of the water: bright veins, a torn edge.
export const POOL = `
  uniform vec4 lagoon;
  vec3 pooled(vec3 c, vec3 p, vec4 veins, vec4 salt, vec2 warp, float free) {
    float d = ${R.toFixed(1)} * acos(clamp(dot(p, vec3(lagoon.xy,0.)),-1.,1.)) + 3.2 * warp.x + 1.6 * (salt.g - .5);
    float wide = lagoon.z;
    float inside = 1. - smoothstep(wide - 1.4, wide + .3, d);
    float edge = exp(-1.1 * abs(d - wide + .8));
    float net = smoothstep(.12,.95,veins.r + .22 * (salt.r - .3));
    float spark = smoothstep(.62,.95,salt.r) * smoothstep(.25,.7,veins.g);
    vec3 lit = inside * (vec3(.02,.46,.52) + vec3(.22,.86,.90) * net + vec3(.6,1.,.9) * .7 * spark);
    lit += edge * vec3(.12,.62,.70) * (.45 + .8 * net);
    // Light on light: the moon behind it stays the moon.
    return 1. - (1. - min(c,1.)) * (1. - min(lit * 1.25 * lagoon.w * (.5 + .5 * free),1.));
  }`;
