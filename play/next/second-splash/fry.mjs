import * as T from "/vendor/three-160.module.js";
import { coats, night } from "./coats.mjs";
import { R, water } from "./water.mjs";
import { both, meals, shoal, migration, WIN } from "./shoal.mjs";

const COUNT = 88;
// How far a stream has come when the first of it stand, and how dark a shadow is.
const HERE = .82, SHADOW = .1;
// The first of the leagues that are swum today, see RACES in rules.mjs.
const NOW = 14;

// The dorsal fin, dark back and bright flank turn with each fish.
// The travelling school uses the same little bodies as the feeding one.
function minnows(dye, dye2) {
  const geometry = new T.BufferGeometry(), vertices = [], colors = [];
  function facet(tone, ...corners) {
    const c = new T.Color(tone);
    for (const point of corners) {
      vertices.push(...point);
      colors.push(c.r, c.g, c.b);
    }
  }
  const nose = [1, 0, 0], spine = [.27, .41, 0], root = [-.27, .30, 0];
  const chin = [.50, -.27, 0], belly = [-.1, -.34, 0], fin = [-.64, 0, 0];
  const gill = [.32, .033, .18], side = [-.22, 0, .14];
  facet(0xe37805, spine, [-.19, .62, -.1], root);
  facet(0xad4205, nose, [.24, .5, -.02], root);
  facet(0xffdb25, nose, spine, gill);
  facet(0xffbd09, gill, spine, root);
  facet(0xff9e01, gill, root, side);
  facet(0xf17703, side, root, fin);
  facet(0xffe860, nose, gill, chin);
  facet(0xfff8ab, chin, gill, side);
  facet(0xffcd1c, side, belly, chin);
  facet(0xfff38e, side, belly, fin);
  facet(0xff8a04, gill, [-.44, -.27, .21], side);
  facet(0xf67f04, fin, [-1.28, .61, .06], [-1.01, -.04, .08]);
  facet(0xffc918, fin, [-1.01, -.04, .08], [-1.25, -.54, .06]);
  facet(0x1d111b, [.79, .11, .17], [.44, .21, .19], [.54, -.095, .19]);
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
  const mesh = new T.InstancedMesh(geometry, material, COUNT);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

// Submerged shafts of light follow individual fry. A dark outer penumbra
// keeps their warm sides visible even when they swim across the sun.
function glints(dye, dye2) {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage);
  const shine = new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage);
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
        gl_PointSize = height * projectionMatrix[1][1] * (2.65 + 3.2 * night) / max(1.,-eye.z);
      }`,
    fragmentShader: `
      uniform vec3 dye, dye2;
      uniform float night;
      varying vec3 beam;
      void main() {
        vec2 p = (gl_PointCoord - .5) * (1. + 1.2 * night);
        float r = length(p);
        float halo = 1. - smoothstep(.01,.45,r);
        float hot = 1. - smoothstep(.02,.28,r);
        float alert = min(1.,beam.z);
        vec3 flame = mix(vec3(1.,.59,.0),mix(dye,dye2,beam.z-alert),alert);
        vec3 c = mix(vec3(.001,.026,.05),flame,hot);
        float glint = max(0.,1. - 86. * min(abs(p.x),abs(p.y))) * beam.y * halo;
        gl_FragColor = vec4(mix(c,vec3(1.,1.,.78),glint),halo * (.29 * beam.x + .86 * glint + .27 * alert));
        if (night > 0.) {
          // In the dark every fry is a small lamp, also while it swims.
          // Many together must not run into one patch, so the light is thin and its heart small.
          float lamp = smoothstep(.1,.3,beam.x) * max(0.,.16 * (exp(-5. * r * r) - exp(-6.05)) + .42 * exp(-60. * r * r));
          vec4 own = vec4(mix(flame,vec3(1.,.93,.55),max(.6 * exp(-60. * r * r),glint)),min(1.,lamp * min(1.3,.4 + .6 * beam.x) + .86 * glint + .27 * alert * halo));
          gl_FragColor = mix(gl_FragColor,own,night);
        }
      }`,
  }));
  points.frustumCulled = false;
  return { points, position, shine, height };
}

export function fry() {
  const dye = { value: coats[1] }, dye2 = { value: coats[1] };
  const group = new T.Group(), fish = minnows(dye, dye2), light = glints(dye, dye2);
  group.add(fish, light.points);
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
  return { group, draw(s, time, hit, height, leader, after = 0, claims = []) {
    fish.count = 0;
    // The next school can already be swimming when the last bite counts.
    const finish = s.over && s.events.find(e => e.kind === "scatter");
    const target = finish || shoal(s), equal = both(s);
    const journeys = [], claimed = n => equal ? claims.find(c => c.n === n)?.who : leader;
    dye.value = coats[claimed(target.n) || 1];
    let cut = false;
    for (let i = 0; i < (s.over ? 1 : 2); i++) {
      const g = i ? shoal(s, 1) : target;
      // There is one brightness for what can be eaten now. A school on its way
      // is only the stream that swims there, and stands there when that is in.
      // The one after the next, in a race for one school, is a shadow.
      const main = equal || !i, who = main && claimed(g.n);
      const journey = main && !finish && migration(s, g);
      if (journey) journeys.push({ ...journey, front: g.front, back: !both(s) && s.gather.front });
      if (i) dye2.value = coats[who || 1];
      const warning = who && hit?.n !== g.n, last = warning && s.score[who] === WIN - 1;
      if (!i) cut = warning && !last && !equal;
      const come = journey ? Math.max(0, journey.part - HERE) / (1 - HERE) : 1;
      // Only older tapes light the next one up when this one is lost.
      const invite = !main && cut && !(s.league >= NOW);
      const r = Math.hypot(g.x, g.y), n = !main ? 3 : !come ? 0 : s.over ? 16 : 5;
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
        const burst = Math.min(1, after * 2.3);
        const arc = (5.82 * rank[j % 5] + 1.17 * u + .41 * Math.sin(phase)
          + 12 * burst * Math.sin(phase)) * scale;
        const d = ((j < 3 ? 1.67 : -1.94) + .57 * Math.cos(phase) + .38 * v
          + 9.8 * burst * Math.cos(phase) - 3.8 * burst) * scale;
        const yaw = Math.atan2(.23 * u, v) + .108 * Math.cos(14 * time + j);
        const size = (2.31 + .19 * Math.sin(j * 3.7) + .09 * v) * scale;
        const spark = Math.pow(.5 + .5 * Math.cos(j * 1.1 + time * 6), 7);
        const alert = main && warning && (j === 1 || j === 4) ? 1 + i : 0;
        const glow = !main ? (invite ? .95 + .23 * spark : SHADOW) : 1.08 + .37 * spark;
        add(g.a + arc / R, r + d, .71 * Math.sin(j * 3.7), yaw, size, glow,
          !main && !invite ? 0 : spark * (pass ? 1 : .68), alert);
      }
    }
    // A mouthful curls round the carrier's fins before the score settles.
    for (const meal of meals(s)) {
      const f = s.players[meal.who], age = s.tick - meal.tick;
      for (let j = 0; j < 3; j++) {
        const a = age * .089 + j * .84, radius = 5.7 - .022 * age + j * .52;
        const x = f.x + radius * Math.sin(a), y = f.y + radius * Math.cos(a);
        const bearing = Math.atan2(x, y);
        add(bearing, Math.hypot(x, y), 1.3, a - bearing, 1.52 + .21 * j, 1.65, .96);
      }
    }
    // With two schools to eat, the gold that is only on its way must not
    // outshine them.
    const faint = equal ? .62 : 1;
    for (const { a, turn, part, front, back } of journeys) {
      for (let j = 0; j < 24; j++) {
        // A bright head and a tail that fades: one look says that it is coming, and where to.
        const trail = 1 - .82 * j / 23 * (1 - part ** 4);
        const t = part * (1 - .92 * j / 24 * (1 - part * part));
        const phase = j * 2.4 + t * 8;
        const u = a + t * turn + .04 * Math.sin(phase) * (1 - part);
        const shore = R - 2.86 - water(s, u).height, r = mix(back ? R - back : shore, front ? R - front : shore, t ** 3), swing = Math.sin(phase * 1.7);
        add(u, r + swing * (1.28 + Math.sin(part * Math.PI)), Math.sin(j) * 1.3,
          (turn < 0 ? Math.PI : 0) + .37 * swing, (1.18 - .019 * j) * (.3 + .7 * faint * dim(part)), 1.3 * trail * faint * dim(part), .49 * trail * faint * dim(part) * swing * swing);
      }
    }
    light.height.value = height;
    light.points.geometry.setDrawRange(0, fish.count);
    light.position.needsUpdate = light.shine.needsUpdate = true;
    fish.instanceMatrix.needsUpdate = fish.instanceColor.needsUpdate = true;
  } };
}
