import * as T from "/vendor/three-160.module.js";
import { clamp, random, STEP } from "../../kit/run.mjs";
import { drop, room, strokes } from "./letters.mjs";

// The name stands in the sea until the fish leaps. Then the front that
// runs ahead of it takes the letters apart, and they leave as spray.
// All of it follows the clock of the race, so a recording shows it too.
const SPEED = 2.35, GONE = 2.2, SOME = .5;

// Dark bodies first, then the fins, so that crossing strokes join.
function fins() {
  const at = [], uv = [], tone = [], faces = [];
  for (const [grow, dark] of [[.062, 1], [0, 0]]) for (const { word, letter, left, right } of strokes(grow)) {
    left.forEach((l, i) => {
      const first = tone.length / 3, v = i / (left.length - 1);
      at.push(...l, 0, ...right[i], 0);
      uv.push(0, v, 1, v);
      tone.push(word, letter, dark, word, letter, dark);
      if (i) faces.push(first - 2, first - 1, first, first, first - 1, first + 1);
    });
  }
  const g = new T.BufferGeometry();
  g.setIndex(faces);
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("tone", new T.Float32BufferAttribute(tone, 3));
  return g;
}

function beads(n = 1500) {
  const dice = random(1207), at = [], drops = [], all = strokes();
  for (let i = 0; i < n; i++) {
    const { word, left, right } = all[Math.floor(dice() * all.length)], j = Math.floor(dice() * left.length), u = dice();
    at.push(left[j][0] * u + right[j][0] * (1 - u), left[j][1] * u + right[j][1] * (1 - u), 0);
    drops.push(word, dice(), dice(), dice());
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("bead", new T.Float32BufferAttribute(drops, 4));
  return g;
}

const place = `
  uniform vec2 size, middle, from;
  uniform float half_, time, age, calm, thin;
  vec4 glass(vec2 p) {
    vec2 at = middle + p * half_;
    return vec4(at / size * 2. - 1., 0., 1.);
  }
  // How long ago the front went through, below zero while it is coming.
  float since(vec2 p) {
    vec2 d = p - from;
    d.x *= 1.5;
    return age - length(d) / ${SPEED};
  }
  vec2 rock(vec2 p) {
    return p + (1. - calm) * vec2(.006 * sin(time * 1.1 + p.y * 5.), .011 * sin(time * 1.45 + p.x * 3.4));
  }
`;

export function title(calm) {
  const uniforms = {
    size: { value: new T.Vector2(1, 1) }, middle: { value: new T.Vector2() }, from: { value: new T.Vector2() },
    half_: { value: 1 }, time: { value: 0 }, age: { value: -9 }, calm: { value: +calm }, ratio: { value: 1 },
    gold: { value: new T.Vector3() }, thin: { value: 0 },
  };
  const { x, y, r } = drop();
  uniforms.gold.value.set(x, y, r);
  const letters = new T.Mesh(fins(), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
    vertexShader: place + `
      attribute vec3 tone;
      varying vec2 st, p;
      varying vec3 kind;
      void main() {
        st = uv; kind = tone; p = position.xy;
        gl_Position = glass(rock(p));
      }`,
    fragmentShader: place + `
      varying vec2 st, p;
      varying vec3 kind;
      void main() {
        float t = since(p) + .055 * sin(p.x * 21. + 3. * sin(p.y * 13.)) * (1. - calm);
        float left = calm > .5 ? 1. - smoothstep(0.,.35,age) : 1. - smoothstep(-.012,.012,t);
        if (left <= 0.) discard;
        left *= 1. - .86 * thin;
        if (kind.z > .5) { gl_FragColor = vec4(.012,.082,.16, .93 * left); return; }
        // Light comes from above the waterline, for both words.
        float lift = kind.x > .5 ? clamp(-p.y / .70, 0., 1.) : clamp(p.y / .66, 0., 1.);
        vec3 pearl = mix(vec3(.36,.80,.91), vec3(1.,1.,.95), smoothstep(.0,.62,lift));
        vec3 amber = mix(vec3(1.,.97,.76), vec3(1.,.56,.13), smoothstep(.02,.95,lift));
        amber = mix(amber, vec3(1.,.83,.32), .55 * smoothstep(.1,.5,lift) * (1. - smoothstep(.5,.9,lift)));
        vec3 c = mix(pearl, amber, kind.x);
        // The rays of a fin run out along each stroke.
        float ray = abs(fract(st.x * 4.) - .5) * 2.;
        float fade = smoothstep(.0,.14,st.y) * (1. - smoothstep(.72,1.,st.y));
        vec3 shade = mix(vec3(.10,.50,.72), vec3(.90,.36,.05), kind.x);
        c = mix(c, shade, .30 * smoothstep(.70,1.,ray) * fade);
        // Light walks over them as it does over the sea floor.
        float net = sin(p.x * 17. + time * .9 + 2.1 * sin(p.y * 11. - time * .7)) + sin(p.y * 23. - time * 1.1 + 1.7 * sin(p.x * 9. + time * .5));
        c += (1. - calm * .5) * vec3(.20,.21,.14) * smoothstep(1.05,1.9,net);
        c = mix(c, vec3(1.), smoothstep(-.13,.0,t));
        gl_FragColor = vec4(c, left);
      }`,
  }));
  const spray = new T.Points(beads(), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: place + `
      uniform float ratio;
      attribute vec4 bead;
      varying float word, show;
      void main() {
        vec2 p = position.xy;
        float t = since(p), life = .55 + .95 * bead.y;
        word = bead.x;
        show = t > 0. ? 1. - smoothstep(.45, 1., t / life) : 0.;
        vec2 out_ = normalize(p - from + vec2(.0001)) * vec2(1.5,1.) + (bead.zw - .5) * 1.7;
        float run = t / (1. + 1.5 * t);
        vec2 at = p + out_ * run * (.45 + 1.05 * bead.w) - vec2(0., .62 * t * t);
        gl_Position = show > 0. ? glass(at) : vec4(9.,9.,9.,1.);
        gl_PointSize = max(1.5, half_ * ratio * (.014 + .046 * bead.z * bead.z) * (1. - .5 * t / life));
      }`,
    fragmentShader: `
      varying float word, show;
      void main() {
        vec2 q = gl_PointCoord * 2. - 1.;
        float r = dot(q,q);
        if (r > 1.) discard;
        vec3 dye = mix(vec3(.45,.93,1.), vec3(1.,.74,.22), word);
        vec3 c = mix(dye, vec3(1.), .30 + .55 * (1. - smoothstep(.02,.3,dot(q + .3,q + .3))));
        gl_FragColor = vec4(c, show * (1. - smoothstep(.6,1.,r)));
      }`,
  }));
  // The gold in the O, the thing everybody is after.
  const seed = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: place + `
      uniform vec3 gold;
      varying vec2 q;
      void main() { q = position.xy * 1.35; gl_Position = glass(rock(gold.xy + q * gold.z)); }`,
    fragmentShader: place + `
      uniform vec3 gold;
      varying vec2 q;
      void main() {
        float r = length(q), left = calm > .5 ? 1. - smoothstep(0.,.35,age) : step(since(gold.xy), 0.);
        vec3 c = mix(vec3(1.,.97,.70), vec3(1.,.70,.15), smoothstep(-.9,.7,q.x * .5 - q.y));
        gl_FragColor = vec4(mix(c, vec3(.012,.082,.16), smoothstep(.93,1.02,r)), left * (1. - .86 * thin) * (1. - smoothstep(1.24,1.33,r)));
      }`,
  }));
  letters.frustumCulled = spray.frustumCulled = seed.frustumCulled = false;
  letters.renderOrder = seed.renderOrder = 1; spray.renderOrder = 2;
  spray.userData.first = () => { uniforms.age.value = SOME; };
  const group = new T.Group();
  group.add(letters, seed, spray);
  let standing = false, broken = null;
  return { group,
    get up() { return standing && broken === null; },
    // Only the first race of a visit has it, and a recording that is opened.
    reset(shown) { standing = shown; broken = null; uniforms.thin.value = 0; },
    // Under a finger it thins, so that the line and the gold are free. The
    // leap finds it whole again and breaks it.
    tick(s) {
      const { thin } = uniforms, f = s.players[0];
      if (broken === null && f.launches) broken = s.tick;
      thin.value += ((broken === null && f.hand ? 1 : 0) - thin.value) * (broken === null ? .14 : .3);
    },
    draw(tick, time, fish, w, h, ratio) {
      const age = broken === null ? -9 : (tick - broken) * STEP;
      group.visible = standing && age < GONE;
      if (!group.visible) return;
      const at = room(w, h);
      uniforms.size.value.set(w, h);
      uniforms.middle.value.set(at.x, h - at.y);
      uniforms.half_.value = at.half;
      uniforms.ratio.value = ratio;
      uniforms.time.value = time;
      uniforms.age.value = age;
      spray.visible = !calm && age > 0;
      if (broken === null || !uniforms.from.value.lengthSq()) uniforms.from.value.set((fish.x - at.x) / at.half, clamp((at.y - fish.y) / at.half, -3, 3));
    },
  };
}
