import * as T from "/vendor/three-160.module.js";
import { clamp, STEP } from "../../kit/run.mjs";

// Two wet seams peel off a pair of fins only on a wave-assisted leap.
// At the far end they still have the colour of the wave that threw it.
const LIFE = 46;

export function slipstreams() {
  const meshData = new T.BufferGeometry(), trails = [[], []];
  const capacity = trails.length * 2 * LIFE * 6;
  const position = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  const layer = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
  meshData.setAttribute("position", position);
  meshData.setAttribute("wash", layer);
  const mesh = new T.Mesh(meshData, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec4 wash;
      varying vec4 flow;
      void main() {
        flow = wash;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec4 flow;
      void main() {
        float edge = abs(flow.x);
        float age = flow.y;
        vec3 ice = mix(vec3(.38,.97,1.),vec3(1.,.26,.18),flow.w);
        vec3 c = mix(vec3(1.,.97,.71),ice,smoothstep(.12,.72,age));
        float glint = 1. - smoothstep(.0,.41,edge);
        float opacity = (1. - smoothstep(.0,1.,edge)) * (.46 + .49 * glint);
        opacity *= (1. - age * age) * flow.z;
        gl_FragColor = vec4(c + glint * .17, opacity);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.material.forceSinglePass = true;
  function tick(s) {
    for (let i = 0; i < s.players.length; i++) {
      const f = s.players[i], line = trails[i];
      if (!f.wet && f.since === s.tick) line.length = 0;
      while (line.length && s.tick - line[0].tick >= LIFE) line.shift();
      const age = (s.tick - f.since) * STEP;
      if (f.wet || f.kick <= 8 || age > 1.16) continue;
      const speed = Math.hypot(f.vx, f.vy), dx = f.vx / speed, dy = f.vy / speed;
      const splay = (i ? .84 : 1) * (1.34 + 1.53 * Math.min(1, age * 6));
      const force = clamp((f.kick - 8) / 23, 0, 1) * (1 - age / 1.16);
      line.push({ tick: s.tick, x: f.x - 1.81 * dx, y: f.y - 1.81 * dy,
        nx: dy, ny: -dx, red: f.from, splay, force });
    }
  }
  function draw(s, after) {
    let count = 0;
    function vertex(p, side, edge) {
      const t = Math.min(1, (s.tick - p.tick + after / STEP) / LIFE);
      const width = (.21 + p.force * .45) * (1 - .73 * t);
      const d = side * p.splay * (1 + .38 * t) + width * edge;
      position.setXYZ(count, p.x + d * p.nx, -p.y - d * p.ny, .18);
      layer.setXYZW(count++, edge, t, p.force, p.red);
    }
    for (const trail of trails) for (const side of [-1, 1]) {
      for (let j = 1; j < trail.length; j++) {
        const a = trail[j - 1], b = trail[j];
        vertex(a, side, -1); vertex(b, side, -1); vertex(b, side, 1);
        vertex(b, side, 1); vertex(a, side, 1); vertex(a, side, -1);
      }
    }
    meshData.setDrawRange(0, count);
    position.needsUpdate = layer.needsUpdate = count > 0;
  }
  return { mesh, tick, draw, reset() { for (const line of trails) line.length = 0; } };
}
