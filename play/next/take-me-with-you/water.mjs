import { clamp, mix, STEP } from "../../kit/run.mjs";
import { K } from "./rules.mjs";
import { glint, tint } from "./brush.mjs";

const N = 128, spacing = K.width / N;
const speed = 6, spring = speed * speed / (spacing * spacing);
const index = x => ((Math.round(x / spacing) % N) + N) % N;

// The water and the sky share this ring of displacements. A splash makes a
// hollow with two shoulders. Those shoulders meet again across the seam.
export function surface() {
  const y = new Float32Array(N), velocity = new Float32Array(N), texels = new Uint8Array(2 * N);
  function reset() { y.fill(0); velocity.fill(0); }
  function dent(x, amount) {
    const centre = index(x);
    for (let j = -8; j <= 8; j++) {
      const i = (centre + j + N) % N, a = j / 2;
      velocity[i] += amount * (a * a - 1) * Math.exp(-a * a * .5);
    }
  }
  function tick() {
    for (let i = 0; i < N; i++) {
      const curvature = y[(i + 1) % N] + y[(i + N - 1) % N] - 2 * y[i];
      velocity[i] = (velocity[i] + (curvature * spring - 14 * y[i]) * STEP) * .978;
    }
    for (let i = 0; i < N; i++) y[i] += velocity[i] * STEP;
  }
  function sample(x) {
    const j = x / spacing, l = Math.floor(j), i = (l % N + N) % N;
    return mix(y[i], y[(i + 1) % N], j - l);
  }
  function pixels() {
    for (let i = 0; i < N; i++) {
      texels[2 * i] = clamp(128 + y[i] * 246, 0, 255);
      texels[2 * i + 1] = Math.min(255, Math.abs(velocity[i]) * 52);
    }
    return texels;
  }
  return { tick, reset, dent, sample, pixels };
}

export function water(gl) {
  const pool = surface(), texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, N, 1, 0, gl.RG, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  function tick(s) {
    for (const e of s.events) {
      if (e.kind !== "splash") continue;
      pool.dent(e.x, Math.min(24, e.impact * (e.id === 0 ? 1.25 : .49)));
    }
    pool.tick();
  }
  function upload() {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 1, gl.RG, gl.UNSIGNED_BYTE, pool.pixels());
    gl.activeTexture(gl.TEXTURE0);
  }
  function edge(g, v, time) {
    if (v.water > v.h + 30) return;
    const steps = Math.ceil(v.w / 2.6);
    let px, py;
    for (let i = 0; i <= steps; i++) {
      const x = v.w * i / steps, u = (x - v.x) / v.shore + v.eyeX;
      const rise = pool.sample(u), phase = u * 4.18879 + 2.7 * time;
      const y = v.water - v.shore * rise + 1.95 * Math.sin(phase) + .91 * Math.sin(u * 12.566 - time * 3.1);
      if (i) {
        const glow = clamp(.62 + rise * 4.2 + .23 * Math.sin(phase * 3.7), 0, 1);
        const c = tint(0x2049a0, 0x8ceffc, glow);
        g.quad(px, py, x, y, x, v.h, px, v.h, 0x041440, .72);
        g.vertex(px, py, c, .54); g.vertex(x, y, c, .54); g.vertex(x, y + 26, c, 0);
        g.vertex(x, y + 26, c, 0); g.vertex(px, py + 26, c, 0); g.vertex(px, py, c, .54);
        g.line(px, py, x, y, 1.5 + 2.3 * glow, c, .9);
        if (glow > .62) g.line(px, py - 1, x, y - 1, 1.4, 0xe5fff7, glow);
        if (i % 4 === 0 && glow > .82) glint(g, x, y, 1.55 + glow * 2, 0xfff5c3, glow);
        const j = Math.sin(phase * 2 + i) * .5 + .5;
        g.line(x, y + j * 12, x + 11 * j, y + j * 12, 1.17, c, .12 + .45 * glow, .2);
      }
      px = x; py = y;
    }
  }
  return { reset: pool.reset, tick, upload, edge };
}
