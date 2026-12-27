import { coats, night } from "./coats.mjs";
import * as T from "/vendor/three-160.module.js";
import { random, STEP, TAU } from "../../kit/run.mjs";
import { R, HALF } from "./water.mjs";

// Beads on a crest stay in its own polar coordinates. Free droplets
// carry the velocity of the departing fish and fall back into the sea.
const glass = `
  varying vec3 tint;
  varying float opacity, hot;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float r = dot(p,p);
    float rim = smoothstep(.42,.92,r);
    float spark = 1. - smoothstep(.035,.27,dot(p + .31,p + .31));
    vec3 c = mix(tint,mix(tint*.44,vec3(1.),.53 * rim),hot);
    gl_FragColor = vec4(c + spark * .65, opacity * (1. - smoothstep(.54,1.,r)));
  }`;

export function surfSpray(wakes, resolution, limit) {
  const n = 220, seed = random(16);
  const data = new Float32Array(n * 3 * limit);
  const angle = Array.from({ length: n }, () => [seed() * TAU, seed()]);
  for (let i = 0; i < limit; i++) for (let j = 0; j < n; j++) {
    const k = (i * n + j) * 3;
    data[k] = i; data[k + 1] = angle[j][0]; data[k + 2] = angle[j][1];
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(data, 3));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { wakes: { value: wakes }, coats: { value: coats }, night, resolution: { value: resolution } },
    fragmentShader: glass,
    vertexShader: `
      uniform highp sampler2D wakes;
      uniform vec3 coats[6];
      uniform vec2 resolution;
      uniform float night;
      varying vec3 tint;
      varying float opacity, hot;
      void main() {
        vec4 w = texelFetch(wakes, ivec2(0,int(position.x)), 0);
        vec4 cap = texelFetch(wakes, ivec2(1,int(position.x)), 0);
        float arc = abs(w.z), seed = position.z;
        float phi = position.y + 3.7 * w.x + 2.19 * w.y;
        float t = fract(arc * .067 + seed);
        float crest = .5 + .5 * sin(15. * phi + 4. * seed);
        float fraction = clamp(arc - 6.6 * t*t, 0., ${HALF}) / ${R.toFixed(1)};
        vec3 origin = vec3(w.xy,0.);
        vec3 side = vec3(-w.y,w.x,0.) * cos(phi) + vec3(0.,0.,sin(phi));
        float radius = ${R.toFixed(1)} - w.w * (1. - t*t) - .16 - 4. * t * (1. - t) * (1.3 * crest + .4);
        vec3 p = (origin * cos(fraction) + side * sin(fraction)) * radius;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        float scale = resolution.y * projectionMatrix[1][1] / max(2.,-eye.z);
        float size = (.038 + .15 * seed) * (.61 + crest);
        gl_PointSize = clamp(size * scale,1.,9.);
        float front = smoothstep(0.,12.,sin(fraction) * ${R.toFixed(1)});
        opacity = cap.y * front * (1. - t*t) * (.46 + .51 * crest);
        tint = mix(coats[int(cap.z)], vec3(1.), .59 - .5 * night * step(.5,cap.z));
        hot = .21;
      }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  const order = new T.BufferAttribute(new Uint16Array(n * limit), 1);
  geometry.setIndex(order);
  let perWave = 0;
  return { points,
    density(fraction) {
      const amount = Math.round(n * fraction);
      if (amount === perWave) return;
      perWave = amount;
      for (let i = 0; i < limit; i++) for (let j = 0; j < amount; j++) {
        order.setX(i * amount + j, i * n + j);
      }
      order.needsUpdate = true;
    },
    draw(count) { geometry.setDrawRange(0, count * perWave); points.visible = count > 0; },
  };
}

const CAPACITY = 540;
export function spray() {
  const geometry = new T.BufferGeometry(), particles = [];
  const pos = new T.BufferAttribute(new Float32Array(CAPACITY * 3), 3).setUsage(T.DynamicDrawUsage);
  const glassware = new T.BufferAttribute(new Float32Array(CAPACITY * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("drop", glassware);
  const uniforms = { height: { value: 1 }, coats: { value: coats } };
  const points = new T.Points(geometry, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms, fragmentShader: glass,
    vertexShader: `
      attribute vec3 drop;
      uniform float height;
      uniform vec3 coats[6];
      varying vec3 tint;
      varying float opacity, hot;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * eye;
        float size = drop.x * height * projectionMatrix[1][1] / max(2.,-eye.z);
        gl_PointSize = clamp(size,1.,16.);
        tint = drop.z < 0. ? vec3(1.,.8,.19) : mix(coats[int(max(0.,drop.z))],vec3(1.),.27);
        hot = smoothstep(1.,8.,size) * .82;
        opacity = drop.y;
      }`,
  }));
  points.frustumCulled = false;
  let dice;
  function bead(tick, who, x, y, z, vx, vy, vz, size, life) {
    particles.push({ tick, who, x, y, z, vx, vy, vz, size, life });
  }
  function burst(s, e) {
    const f = s.players[e.who ?? 0];
    const gold = e.kind === "scatter", up = e.kind === "leap";
    const driven = e.kind === "wash" || e.kind === "bump" || e.kind === "spill" || e.kind === "hold";
    const front = driven && (!e.who || !e.from);
    const radius = up || gold ? 3.5 : 2.2;
    const r = Math.hypot(e.x,e.y), nx = e.x / r, ny = e.y / r;
    const count = .4 * (gold ? 35 : up ? 47 : front ? 37 : e.kind === "land" ? 27 : 16);
    for (let i = 0; i < count; i++) {
      const side = dice.in(-1,1), out = dice.in(0,1), high = dice.in(.33,1);
      const shift = radius * side, impulse = out * (gold ? 19 : 29);
      const lateral = side * dice.in(7,23) + (driven ? e.side * 34 : 0);
      const vx = lateral * ny - impulse * nx + (up ? f.vx * .16 : 0);
      const vy = -lateral * nx - impulse * ny + (up ? f.vy * .16 : 0);
      const dye = driven && i % 3 ? e.from ?? 0 : e.who;
      bead(s.tick, gold || e.kind === "spill" ? -1 : dye,
        e.x + shift * ny - nx, e.y - shift * nx - ny, dice.in(-1.7,1.7),
        vx, vy, dice.in(-12,12), high * (front ? .53 : gold ? .34 : .32), dice.in(.24,.83));
    }
  }
  return { points,
    reset(s) { dice = random(s.seed ^ 0x468e39d3); particles.length = 0; },
    tick(s) {
      for (const e of s.events) burst(s,e);
      for (let i = 0; i < s.players.length; i++) {
        // A rival draws fewer behind him than White, so that six of them do not fill the sea.
        const f = s.players[i], nx = Math.sin(f.a), ny = Math.cos(f.a), due = i ? s.tick % 8 === i : s.tick % 3 === 0;
        if (f.wet && f.hand && due) {
          for (const side of [-1,1]) {
            const d = side * (1.29 + 3.24 * f.pressure + dice.in(-.7,.7));
            const run = f.coast * .66 + d * 1.6;
            bead(s.tick,i,f.x + ny*d - nx,f.y - nx*d - ny,dice.in(-1,1),
              ny * run - nx * 6,-nx * run - ny * 6,dice.in(-4,4),dice.in(.06,.23),.37);
          }
        } else if (!f.wet && due && s.tick - f.since < 180) {
          const d = dice.in(-1,1), v = Math.hypot(f.vx,f.vy);
          bead(s.tick,i,f.x + (d*f.vy - f.vx*3.2)/v,f.y - (d*f.vx + f.vy*3.2)/v,
            dice.in(-.6,.6), f.vx * .21 + dice.in(-3,3),f.vy * .21 + dice.in(-3,3),
            dice.in(-3,3),dice.in(.072,.34),dice.in(.29,.59));
        }
      }
      if (particles.length > CAPACITY) particles.splice(0, particles.length - CAPACITY);
      while (particles.length && s.tick - particles[0].tick > 105) particles.shift();
    },
    draw(s, height, after) {
      uniforms.height.value = height;
      let n = 0;
      for (const p of particles) {
        const t = (s.tick - p.tick) * STEP + after, age = t / p.life;
        if (age >= 1) continue;
        const glide = t / (1 + 1.8 * t), fall = 1 + .42 * t*t;
        pos.setXYZ(n,p.x * fall + p.vx * glide, -p.y * fall - p.vy * glide, p.z + p.vz * glide);
        glassware.setXYZ(n++,p.size * (1 - .35 * age),1 - age * age,p.who);
      }
      pos.needsUpdate = glassware.needsUpdate = true;
      geometry.setDrawRange(0,n); points.visible = n > 0;
    },
  };
}
