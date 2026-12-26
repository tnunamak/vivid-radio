// Angular silhouettes of the islands beyond the surface. Every column is a
// direction from the middle of the sky. Continuous at north and south.
import { random, TAU, clamp } from "../../kit/run.mjs";

const size = 2048;
export function shoreline(seed) {
  const r = random(seed ^ 31050881);
  const hills = new Float32Array(size), distant = new Float32Array(size);
  const sides = r.pick([-1, 1]);
  function land(out, q, radius, power) {
    for (let j = 0; j < size; j++) {
      const x = (j / size - .5) * TAU;
      const delta = Math.abs((x - q + 1.5 * TAU) % TAU - .5 * TAU);
      const t = Math.max(0, 1 - delta / radius);
      const roll = Math.sqrt(t) * (.74 + .26 * t);
      out[j] = Math.max(out[j], roll * power);
    }
  }
  land(hills, r.in(.42, 1.27) * sides, r.in(.67, 1.44), r.in(.57, .94));
  land(hills, -sides * r.in(1.19, 1.77), r.in(.49, .96), r.in(.19, .51));
  for (let i = 0; i < 8; i++) {
    const q = r.in(-2.1, 2.1);
    land(distant, q, r.in(.42, 1.34), r.in(.22, .78));
    if (i < 4) land(hills, q, r.in(.16, .46), r.in(.12, .31));
  }
  for (const out of [hills, distant]) {
    for (let step = 256; step > 1; step /= 2) {
      const breaks = Float32Array.from({ length: size / step }, () => r.in(-1, 1));
      const strength = .033 * Math.sqrt(step);
      for (let i = 0; i < size; i++) {
        const j = Math.floor(i / step), u = i / step - j;
        const k = u * u * (3 - 2 * u);
        const v = breaks[j] * (1 - k) + breaks[(j + 1) % breaks.length] * k;
        out[i] += strength * v * (.06 + .31 * out[i]);
      }
    }
  }
  // Individual wind-bent pines and rounded crowns. Leave gaps in the
  // tallest layer so the ridge is visible under the trees.
  const pines = new Float32Array(size), rock = new Float32Array(size);
  for (let j = 0; j < size; j++) {
    const altitude = Math.max(0, hills[j]);
    rock[j] = clamp(.02 + altitude * .89, 0, .94);
    if (altitude < .104 || r() > .34) continue;
    const height = r.in(.013, .093) * (.5 + altitude) * (r() < .09 ? 1.75 : 1);
    const width = 2 + Math.floor(46 * height);
    const broad = r() < .37;
    for (let d = -width; d <= width; d++) {
      const k = (j + d + size) % size;
      const x = Math.abs(d) / width, w = broad ? Math.sqrt(1 - x * x) : 1 - x;
      pines[k] = Math.max(pines[k], w * height * r.in(.82, 1.12));
    }
  }
  const pixels = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    pixels[4 * i] = 255 * rock[i];
    pixels[4 * i + 1] = 255 * clamp(distant[i], 0, .99);
    pixels[4 * i + 2] = 255 * Math.min(1, pines[i] * 4.9);
    pixels[4 * i + 3] = 255 * r();
  }
  return pixels;
}

export function islands(gl) {
  const atlas = gl.createTexture();
  let seed = null;
  return (s, shader) => {
    if (seed !== s.seed) {
      seed = s.seed;
      const profiles = shoreline(seed);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, profiles);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniform1i(shader.address("islands"), 2);
  };
}
