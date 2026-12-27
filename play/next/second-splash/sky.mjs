import * as T from "/vendor/three-160.module.js";
import { random, mix } from "../../kit/run.mjs";

// A single, tileable sheet of light for the sea, the shafts overhead
// and anything swimming under the surface. Two current fields distort
// the bright cell boundaries on different time scales.
export function lightMap() {
  const n = 256, size = 8, data = new Uint8Array(n * n * 4);
  const rand = random(741);
  const points = Array.from({ length: size * size }, () => [rand(), rand()]);
  const at = (x, y) => points[(x + size) % size + ((y + size) % size) * size];
  const smooth = x => x * x * (3 - 2 * x);
  function drift(x, y, k) {
    const u = Math.floor(x), v = Math.floor(y), a = smooth(x - u), b = smooth(y - v);
    return mix(mix(at(u, v)[k], at(u + 1, v)[k], a), mix(at(u, v + 1)[k], at(u + 1, v + 1)[k], a), b);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n * size, y = j / n * size;
    const dx = drift(x, y, 0), dy = drift(x, y, 1);
    const a = x + .73 * dx, b = y + .73 * dy;
    const u = Math.floor(a), v = Math.floor(b);
    let first = 9, second = 9;
    for (let q = v - 1; q <= v + 1; q++) for (let p = u - 1; p <= u + 1; p++) {
      const [cx, cy] = at(p, q);
      const d = (p + cx - a) ** 2 + (q + cy - b) ** 2;
      if (d < first) { second = first; first = d; }
      else if (d < second) second = d;
    }
    const k = (j * n + i) * 4;
    data[k] = 255 * Math.exp(-16 * (Math.sqrt(second) - Math.sqrt(first)));
    data[k + 1] = 255 * (.7 * dx + .22 * drift(x * 2, y * 2, 0) + .08 * drift(x * 4, y * 4, 1));
    data[k + 2] = 255 * (.7 * dy + .22 * drift(x * 2, y * 2, 1) + .08 * drift(x * 4, y * 4, 0));
    data[k + 3] = rand() * 256;
  }
  const map = new T.DataTexture(data, n, n);
  map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export function skylight(uniforms) {
  const material = new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        vec2 f = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        ray = vec3(position.xy / f, -1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 sun;
      uniform sampler2D currents;
      uniform float time, glow;
      void main() {
        vec3 p = normalize(ray);
        float facing = max(0., dot(p, sun));
        float altitude = p.y + .045 * p.x;
        vec3 blue = mix(vec3(.016,.054,.16), vec3(.018,.255,.475), smoothstep(-.78,.22,altitude));
        vec3 c = mix(blue, vec3(.013,.71,.74), smoothstep(-.13,.72,altitude));
        c = mix(c, vec3(.56,.91,.77), .71 * smoothstep(.59,.95,altitude));
        vec2 v = p.xy / max(.25,-p.z), delta = v - sun.xy / -sun.z;
        float fan = delta.x / (.23 + max(0., -delta.y));
        float dist = length(delta);
        vec4 haze = texture2D(currents, v * vec2(.23,.52) + vec2(.005,.002) * time);
        vec4 beam = texture2D(currents, vec2(fan * .61 + .007 * time, .5 + .0037 * time));
        vec4 slit = texture2D(currents, vec2(fan * 2.7 + .014 * time, .8 - .027 * dist));
        float shafts = .55 * beam.g + .36 * slit.b + .13 * haze.b;
        float veil = smoothstep(.29,.79,shafts) * pow(facing, 1.9);
        veil *= smoothstep(-.24,.22,-delta.y) * (1. - smoothstep(.4,1.5,abs(fan)));
        c += vec3(.38,.45,.22) * veil;
        c += vec3(.06,.13,.12) * (haze.g + .48 * haze.b - .7);
        c = mix(c, vec3(1.,.925,.65), .73 * pow(facing, 8. + 34. * glow));
        c = mix(c, vec3(1.,.98,.77), .84 * pow(facing, 44. + 90. * glow));
        c += vec3(.22,.15,.057) * pow(facing, 65.);
        c = mix(c, vec3(1.,1.,.976), smoothstep(.983,.9846, facing));
        // The long path of low sun through the water leaves a violet
        // falloff and warm bands wherever it can still get through.
        float dawn = 1. - smoothstep(.63, .87, .68 * sun.y / -sun.z);
        float back = smoothstep(.04,.68,facing);
        vec3 end = mix(vec3(.036,.046,.124),vec3(.19,.31,.69),smoothstep(-.77,.71,altitude));
        end += vec3(.31,.22,.11) * (1.1 * veil + .13 * haze.g);
        end = mix(end,vec3(.91,.48,.41),back * pow(facing,4.7));
        end = mix(end,vec3(1.,.884,.57),smoothstep(.82,.98,facing));
        end += vec3(.32,.24,.14) * (veil * 1.41 + pow(facing,48.));
        c = mix(c,end,.88 * dawn * (1. - glow));
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  return sky;
}
