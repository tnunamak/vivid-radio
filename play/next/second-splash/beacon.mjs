import * as T from "/vendor/three-160.module.js";
import { Math } from "../../kit/maths.mjs";
import { clamp, STEP } from "../../kit/run.mjs";
import { pools, schools } from "./shoal.mjs";
import { R, wrap } from "./water.mjs";

// Gold light on the water where the gold will come to rest. It says: here, go
// now. So it stands there at once as the gold sets out, brighter than the gold
// that swims, and brightest at first. A leap while the gold is still on its
// way is the good one, so nothing here may look like a clock to wait for:
// only a narrow glow around the light draws in at the very end.
export const CORE = 4.8, CLOSING = 3.2, WIDEST = 2.4, EXTRA = .3;
const COMES = 10, CALMS = 60, GOES = 34, EATEN = 8, PLACES = 4;

// How far the glow reaches beyond the middle, in metres, and the light.
// gone: the tick when somebody ate that gold.
export function shine({ from, to, gone = Infinity }, tick) {
  const first = 1 + EXTRA * clamp(1 - (tick - from - COMES) / CALMS, 0, 1);
  return { skirt: clamp((to - tick) * STEP * CLOSING, 0, WIDEST),
    k: first * clamp((tick - from) / COMES, 0, 1) * clamp(1 - (tick - to) / GOES, 0, 1) * clamp(1 - (tick - gone) / EATEN, 0, 1) };
}

export function beacon() {
  // Towards the middle, the reach of the skirt in metres, and the light.
  const at = Array.from({ length: PLACES }, () => new T.Vector4());
  let lit = [], known = null;
  return { uniforms: { rests: { value: at } }, get lit() { return lit; },
    reset() { lit = []; known = null; },
    // A light that has done its work stays a moment and goes out on its gold,
    // also when that still moves. If the gold is away, so is the light.
    tick(s) {
      lit = lit.filter(p => s.tick - p.to < GOES && !(s.tick - p.gone >= EATEN));
      for (const p of lit) if (s.tick > p.to && p.gone == null) {
        const gold = schools(s).find(g => g.n === p.n);
        if (gold && R * Math.abs(wrap(gold.a - p.a)) < 1) p.a = gold.a; else p.gone = s.tick;
      }
      // Sixty times a second is enough. Gold can also set out again under its
      // old number, and its place can still move: gold that comes to help
      // stays in front of a fish that slides.
      const here = s.grounds.map(g => g.n).join();
      if (here === known && s.tick % 2) return;
      known = here;
      const now = pools(s), same = (p, q) => p.n === q.n && p.from === q.from;
      // Where gold was just eaten, or has left, nothing may hold the eye.
      for (const p of lit) if (!s.grounds.some(g => g.n === p.n) || now.some(q => q.n === p.n && !same(p, q))) p.gone ??= s.tick;
      for (const p of now) {
        const old = lit.find(old => same(old, p));
        if (old) Object.assign(old, p); else lit.push(p);
      }
    },
    draw(tick, soft = 1) {
      at.forEach((v, i) => {
        const p = lit.at(-1 - i), { skirt, k } = p ? shine(p, tick) : { skirt: 0, k: 0 };
        v.set(Math.sin(p?.a ?? 0), -Math.cos(p?.a ?? 0), skirt, k * soft);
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
      vec3 lit = middle * (vec3(.96,.66,.12) + vec3(.50,.55,.50) * net);
      lit += (.40 * inside + .3 * front) * (vec3(.40,.25,.02) + vec3(.60,.50,.17) * net);
      c = 1. - (1. - min(c,1.)) * (1. - min(lit * light,1.));
    }
    return c;
  }`;
