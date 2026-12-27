import * as T from "/vendor/three-160.module.js";
import { STEP } from "../../kit/run.mjs";
import { R } from "./water.mjs";
import { coats, night } from "./coats.mjs";

// Follow the fish only as far as the water actually carries it. If
// it takes off, leave the curl at the foot of that flight. One soft
// stroke in the colour of whoever's water it was.
export function plumes() {
  const hits = coats.map(() => null);
  const strip = new T.PlaneGeometry(38, 24, 38, 1).translate(-7, 0, 0);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  function field(name) {
    const a = new T.InstancedBufferAttribute(new Float32Array(hits.length * 4), 4);
    geometry.setAttribute(name, a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const shore = field("shore"), dyes = field("dyes");
  const material = new T.ShaderMaterial({
    uniforms: { coats: { value: coats }, night },
    transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec4 shore, dyes;
      varying vec2 p;
      varying vec4 coat;
      varying float time;
      void main() {
        p = position.xy;
        float angle = shore.x + shore.z * p.x / ${R.toFixed(1)};
        vec2 xy = vec2(sin(angle), -cos(angle)) * (shore.y - p.y);
        time = shore.w;
        coat = dyes;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(xy,0.,1.);
      }`,
    fragmentShader: `
      uniform vec3 coats[6];
      uniform float night;
      varying vec2 p;
      varying vec4 coat;
      varying float time;
      void main() {
        vec3 ink = coats[int(coat.x+.5)];
        float open = smoothstep(0.,.117,time);
        float wash = coat.w;
        float reach = 1.53 + (1.46 + wash*.93)*open;
        float angle = mod(atan(p.y,p.x) + 3.05 + .45*time, 6.283185);
        float stroke = clamp(angle/reach,0.,1.);
        float swell = sin(3.14159265*stroke);
        float rim = 5.2 + 2.4*open - 2.2*stroke;
        float body = exp(-pow(abs(length(p) - rim) / (1.1 + .9*swell), 2.)) * swell;
        vec3 c = mix(mix(ink, vec3(.93,.98,1.), .45), ink, .8*night);
        float a = .62 * body * coat.z * (1. - smoothstep(.12,.5,time));
        gl_FragColor = vec4(c,a);
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 31;
  function tick(s) {
    for (const e of s.events) {
      // It has shaken the gold out of a mouth: that is seen from anywhere.
      if (e.kind === "spill" && e.meal && hits[e.who]) hits[e.who].gold = true;
      if (e.kind === "wash" || e.kind === "bump") {
        const f = s.players[e.who];
        hits[e.who] = { ...e, tick: s.tick, a: f.a, radius: Math.hypot(f.x, f.y) };
      }
    }
    for (const h of hits) {
      if (!h) continue;
      const f = s.players[h.who];
      if (f.sweep?.tick === h.tick) {
        h.a = f.a;
        h.radius = Math.hypot(f.x, f.y);
      }
    }
  }
  function draw(s, after) {
    let n = 0;
    for (const h of hits) {
      if (!h) continue;
      const t = (s.tick - h.tick)*STEP + after;
      if (t > .51 || h.who && h.from && !h.gold) continue;
      shore.setXYZW(n, h.a, h.radius, h.side, t);
      dyes.setXYZW(n++, h.from, h.who, h.gold ? 1.6 : h.from && h.who ? .55 : 1, +(h.kind === "wash"));
    }
    mesh.visible = n > 0;
    geometry.instanceCount = n;
    shore.needsUpdate = dyes.needsUpdate = n > 0;
  }
  return { mesh, tick, draw, reset() { hits.fill(null); } };
}
