import * as T from "/vendor/three-160.module.js";
import { coats, night } from "./coats.mjs";
import { R, water } from "./water.mjs";
import { FACES } from "./minnow.mjs";
import { both, shoal, migration, WIN } from "./shoal.mjs";

const COUNT = 88;
// How far a stream has come when the first of it stand, how dark a shadow is,
// and how dark gold is that stands there but may not be eaten yet.
const HERE = .82, SHADOW = .1, ALMOST = .55;
// The first of the leagues that are swum today, see RACES in rules.mjs.
const NOW = 14;

// The dorsal fin, dark back and bright flank turn with each fish.
// The travelling school uses the same little bodies as the feeding one.
function minnows(dye, dye2, count) {
  const geometry = new T.BufferGeometry(), vertices = [], colors = [];
  for (const [tone, ...corners] of FACES) {
    const c = new T.Color(tone);
    for (const point of corners) {
      vertices.push(...point);
      colors.push(c.r, c.g, c.b);
    }
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  // A fish can see another nose about to reach the gold first.
  // Two fry flash in that rival's colour. The rest stay gold.
  const material = new T.ShaderMaterial({
    uniforms: { dye, dye2 }, vertexColors: true, side: T.DoubleSide,
    vertexShader: `
      uniform vec3 dye, dye2;
      varying vec3 paint;
      void main() {
        float flank = dot(color.rgb, vec3(.53,.41,.06));
        vec3 coat = mix(dye, dye2, instanceColor.b);
        vec3 ink = coat*coat*(flank*1.43) + .12*pow(flank, 4.);
        paint = mix(color.rgb, ink, instanceColor.g) * instanceColor.r;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 paint;
      void main() {
        gl_FragColor = vec4(paint, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

// How wide the light of one fish is, and how it looks there. at: from the
// middle, half a side is .5. beam: how bright it is, and how much it sparkles.
export const WIDE = "(2.65 + 3.2 * night)";
export const LAMP = `
  vec4 lamp(vec2 at, vec3 beam, vec3 flame, float night) {
    vec2 p = at * (1. + 1.2 * night);
    float r = length(p);
    float halo = 1. - smoothstep(.01,.45,r);
    float hot = 1. - smoothstep(.02,.28,r);
    float alert = min(1.,beam.z);
    vec3 c = mix(vec3(.001,.026,.05),flame,hot);
    float glint = max(0.,1. - 86. * min(abs(p.x),abs(p.y))) * beam.y * halo;
    vec4 day = vec4(mix(c,vec3(1.,1.,.78),glint),halo * (.29 * beam.x + .86 * glint + .27 * alert));
    if (night <= 0.) return day;
    // In the dark every fry is a small lamp, also while it swims.
    // Many together must not run into one patch, so the light is thin and its heart small.
    float own = smoothstep(.1,.3,beam.x) * max(0.,.16 * (exp(-5. * r * r) - exp(-6.05)) + .42 * exp(-60. * r * r));
    return mix(day,vec4(mix(flame,vec3(1.,.93,.55),max(.6 * exp(-60. * r * r),glint)),min(1.,own * min(1.3,.4 + .6 * beam.x) + .86 * glint + .27 * alert * halo)),night);
  }`;

// Submerged shafts of light follow individual fry. A dark outer penumbra
// keeps their warm sides visible even when they swim across the sun.
function glints(dye, dye2, count) {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  const shine = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("shine", shine);
  const height = { value: 1 };
  const points = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { height, dye, dye2, night }, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 shine;
      uniform float height, night;
      varying vec3 beam;
      void main() {
        beam = shine;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = height * projectionMatrix[1][1] * ${WIDE} / max(1.,-eye.z);
      }`,
    fragmentShader: `
      uniform vec3 dye, dye2;
      uniform float night;
      varying vec3 beam;
      ${LAMP}
      void main() {
        float alert = min(1.,beam.z);
        gl_FragColor = lamp(gl_PointCoord - .5, beam, mix(vec3(1.,.59,.0),mix(dye,dye2,beam.z-alert),alert), night);
      }`,
  }));
  points.frustumCulled = false;
  return { points, position, shine, height };
}

// Gold fish with the light of each. The same drawing for a school and a catch.
export function shine(count) {
  const dye = { value: coats[1] }, dye2 = { value: coats[1] };
  const group = new T.Group(), fish = minnows(dye, dye2, count), light = glints(dye, dye2, count);
  group.add(fish, light.points);
  return { group, fish, light, dye, dye2 };
}

export function fry() {
  const { group, fish, light, dye, dye2 } = shine(COUNT);
  // Gold that is only on its way is dim, most of all where it was just eaten.
  // The light on the water where it will rest is what to look at.
  const mix = (a, b, t) => a + (b - a) * t;
  const dim = part => mix(.3 + .7 * part * part, .75 + .25 * part, night.value);
  const pivot = new T.Object3D(), tint = new T.Color();
  // Two staggered ranks turn from the leader back. Keep a little
  // clear water between the noses and the tails as they wheel.
  const rank = [-1, 0, 1, -.5, .5];
  function add(a, r, z, yaw, size, glow, spark, alert = 0) {
    const j = fish.count++;
    pivot.position.set(Math.sin(a) * r, -Math.cos(a) * r, z);
    pivot.rotation.set(.41 * Math.cos(yaw + a), 0, a + yaw, "ZXY");
    pivot.scale.set(1.19 * size, size, size);
    pivot.updateMatrix();
    fish.setMatrixAt(j, pivot.matrix);
    fish.setColorAt(j, tint.setRGB(glow, Math.min(1, alert), Math.max(0, alert - 1)));
    light.position.setXYZ(j, pivot.position.x, pivot.position.y, z - .59);
    light.shine.setXYZ(j, glow, spark, alert);
  }
  return { group, draw(s, time, hit, height, leader, claims = []) {
    fish.count = 0;
    // The last bite of a race is in a mouth, and there is nothing left to eat.
    group.visible = !s.over;
    if (s.over) return;
    const target = shoal(s), equal = both(s);
    const journeys = [], claimed = n => equal ? claims.find(c => c.n === n)?.who : leader;
    dye.value = coats[claimed(target.n) || 1];
    let cut = false;
    for (let i = 0; i < 2; i++) {
      const g = i ? shoal(s, 1) : target;
      // There is one brightness for what can be eaten now. A school on its way
      // is only the stream that swims there, and stands there when that is in.
      // The one after the next, in a race for one school, is a shadow.
      const main = equal || !i, who = main && claimed(g.n);
      const journey = main && migration(s, g);
      if (journey) journeys.push({ ...journey, front: g.front, back: !both(s) && s.gather.front });
      if (i) dye2.value = coats[who || 1];
      const warning = who && hit?.n !== g.n, last = warning && !s.home && s.score[who] === WIN - 1;
      if (!i) cut = warning && !last && !equal;
      const come = !journey ? 1 : s.home ? .34 + .66 * journey.part ** 3 : Math.max(0, journey.part - HERE) / (1 - HERE);
      // Only older tapes light the next one up when this one is lost.
      const invite = !main && cut && !(s.league >= NOW);
      const r = Math.hypot(g.x, g.y), n = !main ? s.home ? 0 : 3 : !come ? 0 : 5;
      const pass = hit?.n === g.n;
      // At match point the current school is the last possible
      // chance to intercept. Do not invite a cut to the next one.
      const scale = !main ? (cut ? .9 : .7) : (last ? 1.14 : 1) * come;
      for (let j = 0; j < n; j++) {
        // Delay the outside turn. A travelling flash runs down the
        // whole shoal when the short, inner line comes about.
        const t = time * 1.74 + g.n + .19 * rank[j % 5] + .07 * j;
        const phase = 2.4 * j + time * 2.16;
        const u = Math.sin(t), v = Math.cos(t);
        const arc = (5.82 * rank[j % 5] + 1.17 * u + .41 * Math.sin(phase)) * scale;
        const d = ((j < 3 ? 1.67 : -1.94) + .57 * Math.cos(phase) + .38 * v) * scale;
        const yaw = Math.atan2(.23 * u, v) + .108 * Math.cos(14 * time + j);
        const size = (2.31 + .19 * Math.sin(j * 3.7) + .09 * v) * scale;
        const spark = Math.pow(.5 + .5 * Math.cos(j * 1.1 + time * 6), 7);
        const alert = main && warning && (j === 1 || j === 4) ? 1 + i : 0;
        const glow = !main ? (invite ? .95 + .23 * spark : SHADOW) : (1.08 + .37 * spark) * (journey && journey.part < 1 && !s.home ? ALMOST : 1);
        add(g.a + arc / R, r + d, .71 * Math.sin(j * 3.7), yaw, size, glow,
          !main && !invite || journey?.part < 1 ? 0 : spark * (pass ? 1 : .68), alert);
      }
    }
    // With two schools to eat, the gold that is only on its way must not
    // outshine them.
    const faint = equal && !s.home ? .62 : 1, lively = s.home ? 1 : 0;
    for (const { a, turn, part, front, back } of journeys) {
      for (let j = 0; j < 24; j++) {
        // A bright head and a tail that fades: one look says that it is coming, and where to.
        const trail = 1 - (lively ? .45 : .82) * j / 23 * (1 - part ** 4);
        const t = part * (1 - .92 * j / 24 * (1 - part * part));
        const phase = j * 2.4 + t * 8;
        const u = a + t * turn + .04 * Math.sin(phase) * (1 - part);
        const shore = R - 2.86 - water(s, u).height, r = mix(back ? R - back : shore, front ? R - front : shore, t ** 3), swing = Math.sin(phase * 1.7);
        add(u, r + swing * (1.28 + Math.sin(part * Math.PI)), Math.sin(j) * 1.3,
          (turn < 0 ? Math.PI : 0) + .37 * swing, (1.18 - .019 * j) * (.3 + .7 * faint * Math.max(lively, dim(part))) * (1 + .25 * lively), 1.3 * trail * faint * Math.max(lively, dim(part)), .49 * trail * faint * dim(part) * swing * swing);
      }
    }
    light.height.value = height;
    light.points.geometry.setDrawRange(0, fish.count);
    light.position.needsUpdate = light.shine.needsUpdate = true;
    fish.instanceMatrix.needsUpdate = fish.instanceColor.needsUpdate = true;
  } };
}
