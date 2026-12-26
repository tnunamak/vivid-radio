import * as T from "/vendor/three-160.module.js";
import { R, water } from "./water.mjs";
import { shoal, migration } from "./shoal.mjs";

const COUNT = 56;

// The dorsal fin, dark back and bright flank turn with each fish.
// The travelling school uses the same little bodies as the feeding one.
function minnows() {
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
  facet(0xf67f04, fin, [-1.24, .52, .06], [-1.01, -.04, .08]);
  facet(0xffc918, fin, [-1.01, -.04, .08], [-1.20, -.46, .06]);
  facet(0x612308, [.74, .1, .16], [.48, .18, .17], [.56, -.064, .19]);
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const mesh = new T.InstancedMesh(geometry, material, COUNT);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

// Submerged shafts of light follow individual fry. A dark outer penumbra
// keeps their warm sides visible even when they swim across the sun.
function glints() {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage);
  const shine = new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("shine", shine);
  const height = { value: 1 };
  const points = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { height }, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 shine;
      uniform float height;
      varying vec3 beam;
      void main() {
        beam = shine;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = height * projectionMatrix[1][1] * 2.65 / max(1.,-eye.z);
      }`,
    fragmentShader: `
      varying vec3 beam;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float r = length(p);
        float halo = 1. - smoothstep(.01,.45,r);
        float hot = 1. - smoothstep(.02,.28,r);
        vec3 flame = mix(vec3(1.,.59,.0),vec3(1.,.038,.057),beam.z);
        vec3 c = mix(vec3(.001,.026,.05),flame,hot);
        float glint = max(0.,1. - 86. * min(abs(p.x),abs(p.y))) * beam.y * halo;
        gl_FragColor = vec4(mix(c,vec3(1.,1.,.78),glint),halo * (.29 * beam.x + .86 * glint + .27 * beam.z));
      }`,
  }));
  points.frustumCulled = false;
  return { points, position, shine, height };
}

export function fry() {
  const group = new T.Group(), fish = minnows(), light = glints();
  group.add(fish, light.points);
  const pivot = new T.Object3D(), tint = new T.Color();
  function add(a, r, z, yaw, size, glow, spark, red = 0) {
    const j = fish.count++;
    pivot.position.set(Math.sin(a) * r, -Math.cos(a) * r, z);
    pivot.rotation.set(.41 * Math.cos(yaw + a), 0, a + yaw, "ZXY");
    pivot.scale.set(1.15 * size, size, size);
    pivot.updateMatrix();
    fish.setMatrixAt(j, pivot.matrix);
    fish.setColorAt(j, tint.setRGB(glow, glow * (1 - .94 * red), glow * (1 - .45 * red)));
    light.position.setXYZ(j, pivot.position.x, pivot.position.y, z - .59);
    light.shine.setXYZ(j, glow, spark, red);
  }
  return { group, draw(s, time, hit, height, claimed, after = 0) {
    fish.count = 0;
    const target = shoal(s), journey = migration(s, target);
    const warning = claimed && hit?.n !== target.n;
    const fill = !journey ? 1 : .39 + .53 * journey.part ** 2;
    for (let i = 0; i < (s.over ? 1 : 2); i++) {
      const g = i ? shoal(s, 1) : target;
      const r = Math.hypot(g.x, g.y), n = i ? 6 : s.over ? 22 : 13;
      const pass = hit?.n === g.n;
      const scale = i ? warning ? .9 : .76 : 1;
      for (let j = 0; j < n; j++) {
        // Delay the outside turn. A travelling flash runs down the
        // whole shoal when the short, inner line comes about.
        const phase = time * (1.41 + .13 * Math.sin(j)) + 2.4 * j + g.n;
        const span = Math.sqrt((j + .77) / n);
        const u = Math.sin(phase), v = Math.cos(phase);
        const burst = Math.min(1, after * 2.3);
        const arc = ((5.9 + 8 * burst) * u * span + .94 * Math.sin(time * 1.8)) * scale;
        const d = ((2.42 + 5 * burst) * v * span + .64 * Math.cos(phase * 2.4)) * scale - 3.8 * burst;
        const yaw = Math.atan2(.51 * u, v) + .11 * Math.cos(14 * time + j);
        const size = (1.24 + .26 * Math.sin(j * 3.7) + .34 * v) * scale;
        const spark = Math.pow(.5 + .5 * Math.cos(j * 1.1 + time * 6), 7);
        const alert = !i && warning && j % 3 ? .93 : 0;
        const glow = i ? (warning ? .95 : .49) + .23 * spark : fill * (1.08 + .37 * spark);
        add(g.a + arc / R, r + d, .71 * Math.sin(j * 3.7), yaw, size, glow,
          spark * (pass ? 1 : i && !warning ? .18 : .68), alert);
      }
    }
    if (journey) {
      const { a, turn, part } = journey;
      for (let j = 0; j < 30; j++) {
        const t = part * (1 - .76 * j / 30 * (1 - part));
        const phase = j * 2.4 + t * 8;
        const u = a + t * turn + .04 * Math.sin(phase) * (1 - part);
        const r = R - 2.86 - water(s, u).height, swing = Math.sin(phase * 1.7);
        add(u, r + swing * (1.28 + Math.sin(part * Math.PI)), Math.sin(j) * 1.3,
          (turn < 0 ? Math.PI : 0) + .37 * swing, .94 - .013 * j, 1.3 - .019 * j, .49 * swing * swing);
      }
    }
    light.height.value = height;
    light.points.geometry.setDrawRange(0, fish.count);
    light.position.needsUpdate = light.shine.needsUpdate = true;
    fish.instanceMatrix.needsUpdate = fish.instanceColor.needsUpdate = true;
  } };
}
