import * as T from "/vendor/three-160.module.js";
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { ring } from "./ring.mjs";
import { R, wrap } from "./water.mjs";

// Where the ring of your own leap closes, the water keeps its light for a
// while: who waits there is thrown much harder, and that throw counts twice.
// Its light shows the place from the leap on. It looks like what it is, a piece
// of the own wave that lies on the shore. Only gold is clearer.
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
      lit = clamp(lit + (here && own.lit ? 1 / 18 : -1 / 24), 0, 1);
    },
  };
}

export function pool() {
  // Towards the middle of the pool, its reach in metres, and its light.
  const at = new T.Vector4(), light = follow();
  let reach = 0;
  return { uniforms: { lagoon: { value: at } }, get lift() { return light.lit; },
    reset() { light.reset(); }, tick(s) { light.tick(s); reach = ring(s)?.reach ?? reach; },
    draw() { at.set(Math.sin(light.a), -Math.cos(light.a), reach, Math.max(light.k, light.lit * .8) * (1 + FLARE * light.lit)); },
  };
}

// A swell in White's own colour along the shore, with the same warm rim as his
// wave. It has no veins: a net of light on the water always means gold.
export const POOL = `
  uniform vec4 lagoon;
  vec3 pooled(vec3 c, vec3 p, vec3 own, vec4 veins, vec4 salt, vec2 warp, float free) {
    float d = ${R.toFixed(1)} * acos(clamp(dot(p, vec3(lagoon.xy,0.)),-1.,1.));
    if (d > lagoon.z + 4.) return c;
    float up = max(0., lagoon.w - 1.);
    float along = 1. - smoothstep(.25 * lagoon.z, lagoon.z + 1., d + 2. * warp.x);
    float across = ${R.toFixed(1)} * p.z + 2.6 * warp.y + 1.5 * (salt.g - .5);
    float broad = 2.4 + 2.2 * up;
    float crest = exp(-across * across / (broad * broad)) * (.55 + .6 * salt.r);
    float rim = exp(-pow((across + 1.7 * broad) / (.55 * broad), 2.));
    vec3 lit = along * (own * crest * (.62 + .5 * up) + vec3(1.,.55,.36) * rim * .26);
    // Light on light: the moon behind it stays the moon.
    return 1. - (1. - min(c,1.)) * (1. - min(lit * lagoon.w * (.6 + .4 * free),1.));
  }`;
