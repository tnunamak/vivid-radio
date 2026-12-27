import * as T from "/vendor/three-160.module.js";
import { Math } from "../../kit/maths.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { pools } from "./shoal.mjs";
import { R } from "./water.mjs";

// Gold light on the water where the gold will come to rest, from the moment
// it sets out. The middle says where. The skirt around it closes at one speed
// in every race, so the same size always means the same time left.
export const CORE = 4.4, CLOSING = 4, WIDEST = 6;
const COMES = 14, GOES = 34, PLACES = 4;

// How far the skirt reaches beyond the middle, in metres, and the light.
export function shine({ from, to }, tick) {
  return { skirt: clamp((to - tick) * STEP * CLOSING, 0, WIDEST),
    k: clamp((tick - from) / COMES, 0, 1) * clamp(1 - (tick - to) / GOES, 0, 1) };
}

export function beacon() {
  // Towards the middle, the reach of the skirt in metres, and the light.
  const at = Array.from({ length: PLACES }, () => new T.Vector4());
  let lit = [], known = null;
  return { uniforms: { rests: { value: at } }, get lit() { return lit; },
    reset() { lit = []; known = null; },
    // A light that has done its work stays a moment and goes out where it is.
    tick(s) {
      lit = lit.filter(p => s.tick - p.to < GOES);
      // Gold sets out only when a new school takes the place of an eaten one.
      const here = s.grounds.map(g => g.n).join();
      if (here === known) return;
      known = here;
      for (const p of pools(s)) if (!lit.some(old => old.n === p.n)) lit.push(p);
    },
    draw(tick) {
      at.forEach((v, i) => {
        const p = lit.at(-1 - i), { skirt, k } = p ? shine(p, tick) : { skirt: 0, k: 0 };
        v.set(Math.sin(p?.a ?? 0), -Math.cos(p?.a ?? 0), skirt, k);
      });
    },
  };
}

// Sunlight that has gathered in one place: full of bright veins, without a
// line around it. The rings in this sea are thin, and none of them is gold.
export const BEACON = `
  uniform vec4 rests[${PLACES}];
  vec3 rested(vec3 c, vec3 p, vec4 veins, vec4 salt, vec2 warp, float free) {
    for (int i = 0; i < ${PLACES}; i++) {
      vec4 rest = rests[i];
      if (rest.w <= 0.) continue;
      float d = ${R.toFixed(1)} * acos(clamp(dot(p, vec3(rest.xy,0.)),-1.,1.)) + 1.3 * warp.x + .7 * (salt.g - .5);
      if (d > ${(CORE + WIDEST + 2).toFixed(1)}) continue;
      float middle = 1. - smoothstep(${(CORE - 2.6).toFixed(1)}, ${(CORE + .6).toFixed(1)}, d);
      float reach = ${CORE.toFixed(1)} + rest.z;
      float inside = 1. - smoothstep(reach - .6, reach + .5, d);
      float front = inside * smoothstep(reach - 3.4, reach - .4, d) * smoothstep(0., 1.5, rest.z);
      float net = smoothstep(.10,.80,veins.r + .3 * (salt.r - .3));
      float light = rest.w * (.55 + .45 * free);
      // A little darker first, so that it also shows on bright water.
      c *= 1. - light * (.34 * middle + .26 * inside);
      vec3 lit = middle * (vec3(.80,.50,.07) + vec3(.55,.55,.38) * net);
      lit += (.34 * inside + .8 * front) * (vec3(.40,.25,.02) + vec3(.60,.50,.17) * net);
      c = 1. - (1. - min(c,1.)) * (1. - min(lit * light,1.));
    }
    return c;
  }`;
