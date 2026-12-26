import * as T from "/vendor/three-160.module.js";
import { random, STEP } from "../../kit/run.mjs";
import { water } from "./water.mjs";

// A school just beneath the skin of the ocean. Watch the dark backs
// turn over the ceiling. A wave parts them and flashes the silver sides.
function shoal() {
  const position = [], station = [], flank = [];
  const rand = random(7319);
  for (let i = 0; i < 61; i++) {
    const row = rand.in(-1,1), bulge = Math.sqrt(1-row*row);
    const lateral = bulge * rand.in(-1,1), deep = bulge * rand.in(-1,1);
    const size = rand.in(.78,1.55), group = +(i > 38);
    function tri(shade, ...points) {
      for (const p of points) {
        position.push(p[0] * size, p[1] * size, p[2] * size);
        station.push(row, lateral, deep);
        flank.push(shade, group);
      }
    }
    const nose = [1.06,0,0], back = [.27,.23,0], chin = [.18,-.23,0];
    const end = [-.72,0,0], gleam = [.14,.02,.2];
    tri(.12,nose,gleam,back); tri(.25,back,gleam,end);
    tri(.93,nose,gleam,chin); tri(.63,chin,gleam,end);
    tri(.25,end,[-1.12,.34,.08],[-.98,0,.06]);
    tri(.48,end,[-.98,0,.06],[-1.12,-.34,.08]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position,3));
  g.setAttribute("station", new T.Float32BufferAttribute(station,3));
  g.setAttribute("flank", new T.Float32BufferAttribute(flank,2));
  return g;
}

export function silver(common) {
  const path = [new T.Vector4(), new T.Vector4()];
  const mesh = new T.Mesh(shoal(), new T.ShaderMaterial({
    uniforms: { ...common, path: { value: path } },
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 station;
      attribute vec2 flank;
      uniform vec4 path[2];
      uniform float time;
      uniform vec3 sun;
      varying vec3 shade;
      void main() {
        vec4 band = path[int(flank.y)];
        float head = station.x, y = station.y, z = station.z;
        float phase = 4.7 * head + 1.78 * time + band.x;
        float wave = band.z * (.68 + .32 * cos(phase - y));
        float a = band.x + head * (.47 + .2 * flank.y) + y * .019 + .03 * sin(phase);
        float radius = 48. + 7. * flank.y + 3.5 * sin(phase) + y * (5. + 4. * wave);
        float depth = band.w + z * (4. + 8. * wave) + 2.7 * cos(phase - head);
        vec3 outward = vec3(sin(a),-cos(a),0.);
        vec3 ahead = normalize(vec3(cos(a),sin(a),.17 * cos(phase)) + outward * (.23 * cos(phase) + .21 * wave * y));
        vec3 c = radius * outward + vec3(0.,0.,depth);
        float sway = .18 * sin(16. * time + 5. * z + head * 11.) * max(.0,-position.x);
        vec3 p = c + band.y * ahead * position.x + outward * (position.y + sway) + vec3(0.,0.,position.z);
        float side = smoothstep(.68,.98,sin(phase + 3. * z + 1.9 * y));
        float light = smoothstep(.23,.96,dot(sun,normalize(c - cameraPosition)));
        shade = mix(vec3(.055,.31,.38),vec3(.001,.08,.15),light);
        shade += vec3(.48,.75,.75) * flank.x * (.14 + .82 * side + wave * .51);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 shade;
      void main() { gl_FragColor = vec4(shade,1.); }`,
  }));
  mesh.frustumCulled = false;
  let schools;
  return { mesh,
    reset(s) {
      const r = random(s.seed ^ 0x21de099);
      const side = r.pick([-1,1]);
      schools = [
        { start: side * r.in(.91,2.43), speed: side * r.in(.21,.43), z: r.in(-23,-14) },
        { start: -side * r.in(.34,1.87), speed: -side * r.in(.12,.31), z: r.in(-44,-32) },
      ];
    },
    draw(s) {
      for (let i = 0; i < schools.length; i++) {
        const band = schools[i], a = band.start + s.tick * STEP * band.speed;
        const crest = Math.max(water(s,a).height,.63 * water(s,a,s.tick-12).height);
        path[i].set(a, Math.sign(band.speed), Math.min(1,crest), band.z);
      }
    },
  };
}
