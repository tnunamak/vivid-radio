import * as T from "/vendor/three-160.module.js";
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { C, HALF, R, wrap } from "./water.mjs";

// Where the ring of your own leap closes, the water keeps its light for a
// while. Gold that is caught inside counts twice, so the light is the rule.
// A faint light shows the place from the start: it lies straight opposite.
const CLOSES = Math.round(HALF / C * 120), SWELL = 60, LASTS = 370, FAINT = .42;

// How bright the pool is, from 0 to 1. It wells up while the last of the ring
// comes in, is brightest as it closes, and sinks as long as the throw lasts.
export function shine({ from, to }, tick) {
  const rise = clamp((tick - from) / SWELL + 1, 0, 1), left = clamp((to - tick) / (to - from), 0, 1);
  return (FAINT + (1 - FAINT) * rise * rise * (3 - 2 * rise)) * Math.min(1, left * 1.2);
}

// It never flashes and never jumps: it goes out in one place before it
// comes in another. a: where it lies. k: its light.
export function follow() {
  let ring = null, a = null, k = FAINT;
  return { get a() { return a ?? 0; }, get k() { return a === null ? 0 : k; },
    reset(s) { ring = null; a = wrap(s.players[0].a + Math.PI); k = FAINT; },
    tick(s) {
      const f = s.players[0], w = s.waves.findLast(w => !w.who);
      if (w && w.tick !== ring?.leap) ring = { leap: w.tick, a: wrap(w.a + Math.PI), from: w.tick + CLOSES, to: w.tick + CLOSES + LASTS };
      const goal = ring && s.tick < ring.to ? { a: ring.a, k: shine(ring, s.tick) } : f.wet ? { a: wrap(f.a + Math.PI), k: FAINT } : null;
      const here = goal && Math.abs(wrap(goal.a - a)) < .15;
      if (here || goal && k <= 0) a = goal.a;
      k = here ? k + clamp(goal.k - k, -1 / 60, 1 / 30) : Math.max(0, k - 1 / 60);
    },
  };
}

export function pool() {
  // Towards the middle of the pool, its reach in metres, and its light.
  const at = new T.Vector4(), light = follow();
  let on = false;
  return { uniforms: { lagoon: { value: at } },
    reset(s) { on = s.tide > 1; light.reset(s); }, tick(s) { light.tick(s); },
    draw() { at.set(Math.sin(light.a), -Math.cos(light.a), 11, on ? light.k : 0); },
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
    vec3 lit = inside * (vec3(.02,.34,.42) + vec3(.22,.86,.90) * net + vec3(.6,1.,.9) * .7 * spark);
    lit += edge * vec3(.12,.62,.70) * (.45 + .8 * net);
    // Light on light: the moon behind it stays the moon.
    return 1. - (1. - min(c,1.)) * (1. - min(lit * 1.25 * lagoon.w * (.5 + .5 * free),1.));
  }`;
