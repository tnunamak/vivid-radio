import * as T from "/vendor/three-160.module.js";
import { R, water } from "./water.mjs";
import { shoal, migration } from "./shoal.mjs";

// A warm side, a light belly, and a forked tail. All the little fish in
// the current, the school and the one after it share a single draw.
function minnows() {
  const nose = [1, 0, 0], top = [.24, .39, 0], bottom = [.14, -.36, 0];
  const flank = [.18, .02, .3], tail = [-.58, 0, 0];
  const triangles = [
    [nose, top, flank], [flank, top, tail], [nose, flank, bottom], [flank, tail, bottom],
    [tail, [-1.1, .43, .08], [-.91, 0, .04]], [tail, [-.91, 0, .04], [-1.1, -.43, .08]],
  ];
  const geometry = new T.BufferGeometry(), colors = [];
  geometry.setAttribute("position", new T.Float32BufferAttribute(triangles.flat(2), 3));
  for (const c of [0xffe281, 0xff9f23, 0xffffff, 0xfffdd9, 0xffa31f, 0xffdc7a]) {
    const color = new T.Color(c);
    for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const mesh = new T.InstancedMesh(geometry, material, 72);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

function gleam() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 1 }, live: { value: 0 }, through: { value: 0 } },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float strength, live, through;
      void main() {
        float d = length(v);
        float glow = 1. - smoothstep(.21, .95, d);
        float rim = 1. - smoothstep(.0, .044, abs(d - .64));
        float warm = 1. - smoothstep(.27,.68,d);
        vec3 amber = mix(vec3(.91,.28,.013),vec3(1.,.72,.018), warm * live);
        vec3 c = mix(vec3(.021,.112,.125), amber, smoothstep(.22,.88,glow) * (.3 + .7 * live));
        c = mix(c,vec3(1.,.86,.31),rim);
        float a = strength * (.82 * glow + .72 * rim);
        float sparkle = 1. - smoothstep(.0,.08,abs(d - .78));
        c = mix(c,vec3(1.,1.,.65),sparkle*through);
        gl_FragColor = vec4(c,max(a, sparkle * through * .86));
      }`,
  });
  return new T.Mesh(new T.PlaneGeometry(18, 11), material);
}

export function fry() {
  const group = new T.Group(), fish = minnows(), lamps = [gleam(), gleam()];
  group.add(fish, ...lamps);
  const pivot = new T.Object3D(), tint = new T.Color();
  function add(a, r, z, yaw, size, light) {
    pivot.position.set(Math.sin(a) * r, -Math.cos(a) * r, z);
    pivot.rotation.set(.4 * Math.cos(yaw + a), 0, a + yaw, "ZXY");
    pivot.scale.setScalar(size);
    pivot.updateMatrix();
    fish.setMatrixAt(fish.count, pivot.matrix);
    fish.setColorAt(fish.count++, tint.setScalar(light));
  }
  return { group, draw(s, time, pass) {
    fish.count = 0;
    const target = shoal(s), journey = migration(s, target);
    const fill = !journey ? 1 : .46 + .40 * journey.part ** 3;
    for (let i = 0; i < 2; i++) {
      const g = i ? shoal(s, 1) : target;
      const r = Math.hypot(g.x, g.y), lamp = lamps[i];
      lamp.position.set(g.x, -g.y, -.9);
      lamp.rotation.z = g.a;
      lamp.scale.setScalar(i ? .62 : 1 + .042 * Math.sin(time * 5));
      lamp.material.uniforms.strength.value = i ? .51 : 1;
      lamp.material.uniforms.through.value = i || !pass ? 0 : .91;
      lamp.material.uniforms.live.value = i ? 0 : fill;
      const n = i ? 5 : 17, size = i ? .7 : 1.14;
      for (let j = 0; j < n; j++) {
        const phase = j * 2.4 + time * (1.4 + .44 * Math.cos(j * 3.1));
        const span = Math.sqrt((j + .5) / n);
        const arc = Math.sin(phase) * span * size * 4;
        const d = Math.sin(phase * 2 + j) * span * size * 1.83;
        const yaw = Math.atan2(-.58 * Math.cos(phase * 2 + j), Math.cos(phase));
        add(g.a + arc / R, r + d, .52 * Math.sin(j * 3.7), yaw, size * (.72 + .22 * Math.sin(j)),
          i ? .56 : fill * (.94 + .38 * Math.cos(j + time * 7)));
      }
    }
    if (journey) {
      const { a, turn, part } = journey;
      for (let j = 0; j < 30; j++) {
        const t = part * (1 - .51 * j / 30 * (1 - part));
        const phase = j * 2.4 + t * 8;
        const u = a + t * turn + .04 * Math.sin(phase) * (1 - part);
        const r = R - 2.86 - water(s, u).height;
        const swing = Math.sin(phase * 1.7);
        add(u, r + swing * (1.28 + Math.sin(part * Math.PI)), Math.sin(j) * 1.3,
          (turn < 0 ? Math.PI : 0) + .37 * swing, .74 - .01 * j, 1.3 - .022 * j);
      }
    }
    fish.instanceMatrix.needsUpdate = fish.instanceColor.needsUpdate = true;
  } };
}
