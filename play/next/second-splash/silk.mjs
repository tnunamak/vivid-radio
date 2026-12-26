import { coats } from "./coats.mjs";
import * as T from "/vendor/three-160.module.js";
import { clamp, STEP } from "../../kit/run.mjs";

// A borrowed wave leaves two colours on the beach. The inside seam
// belongs to the fish. The outside seam belongs to the water that
// picked it up. A boosted flight carries that colour into the air.
const LIFE = 46;

export function slipstreams() {
  const meshData = new T.BufferGeometry(), trails = coats.map(() => []);
  const carrier = coats.map((_,i) => i);
  const capacity = trails.length * 2 * LIFE * 6;
  const position = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  const layer = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
  meshData.setAttribute("position", position);
  meshData.setAttribute("wash", layer);
  const mesh = new T.Mesh(meshData, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { coats: { value: coats } },
    vertexShader: `
      attribute vec4 wash;
      varying vec4 flow;
      void main() {
        flow = wash;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 coats[6];
      varying vec4 flow;
      void main() {
        float edge = abs(flow.x);
        float age = flow.y;
        vec3 ice = coats[int(flow.w + .5)];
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
      while (line.length && s.tick - line[0].tick >= LIFE) line.shift();
      if (f.wet && f.riding) {
        const surf = s.events.find(e => e.kind === "surf" && e.who === i);
        if (surf) carrier[i] = surf.from;
        const force = clamp((Math.abs(f.coast) - 24) / 20, 0, 1);
        line.push({ tick: s.tick, x: f.x, y: f.y, nx: -Math.sin(f.a), ny: -Math.cos(f.a),
          wet: true, fish: i, source: carrier[i], force });
        continue;
      }
      const age = (s.tick - f.since) * STEP;
      if (f.wet || f.kick <= 8 || age > 1.16) continue;
      const speed = Math.hypot(f.vx, f.vy), dx = f.vx / speed, dy = f.vy / speed;
      const splay = (i ? .84 : 1) * (1.34 + 2.42 * Math.min(1, age * 6));
      const main = i === 0 || f.from === 0;
      const force = clamp((f.kick - 8) / 17, 0, 1) * (1 - age / 1.16) * (main ? 1 : .61);
      line.push({ tick: s.tick, x: f.x - 1.81 * dx, y: f.y - 1.81 * dy,
        nx: dy, ny: -dx, source: f.from ?? i, fish: i, splay, force });
    }
  }
  function draw(s, after) {
    let count = 0;
    function vertex(p, side, edge) {
      const t = Math.min(1, (s.tick - p.tick + after / STEP) / LIFE);
      const width = (.32 + p.force * 1.03) * (1 - .73 * t);
      const spread = p.wet ? (side < 0 ? .09 + 1.41 * t : 1.17 + 6.63 * t) : side * p.splay * (1 + .38 * t);
      const d = spread + width * edge;
      position.setXYZ(count, p.x + d * p.nx, -p.y - d * p.ny, .18);
      layer.setXYZW(count++, edge, t, p.force, side > 0 ? p.fish : p.source);
    }
    for (const trail of trails) for (const side of [-1, 1]) {
      for (let j = 1; j < trail.length; j++) {
        const a = trail[j - 1], b = trail[j];
        if (a.wet !== b.wet || a.tick + 1 !== b.tick) continue;
        vertex(a, side, -1); vertex(b, side, -1); vertex(b, side, 1);
        vertex(b, side, 1); vertex(a, side, 1); vertex(a, side, -1);
      }
    }
    meshData.setDrawRange(0, count);
    position.needsUpdate = layer.needsUpdate = count > 0;
  }
  return { mesh, tick, draw, reset() {
    trails.forEach((line, i) => { line.length = 0; carrier[i] = i; });
  } };
}
