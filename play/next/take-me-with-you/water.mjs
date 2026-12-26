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
    let px, py, last;
    for (let i = 0; i <= steps; i++) {
      const x = v.w * i / steps, u = (x - v.x) / v.shore + v.eyeX;
      const rise = pool.sample(u), phase = u * Math.PI * 2 / K.width;
      const roll = Math.sin(phase * 3 + time * 1.47);
      const cap = Math.sin(phase * 8 - time * 2.11 + roll * .6);
      const chop = Math.sin(phase * 27 + time * 3.65 + cap * 1.8);
      const y = v.water - v.shore * rise + 4.7 * roll + 2.35 * cap + .71 * chop;
      // Only the lip facing the light shines. A splash fans out two lit
      // shoulders, while the still parts let the sea behind show through.
      const face = clamp(.07 - .6 * cap - .24 * roll + .31 * chop + 4 * rise, 0, 1);
      const clear = clamp((v.h - y - 54) / 52, 0, 1);
      const glow = (.085 + .82 * face * face) * clear;
      if (i) {
        const c = tint(0x2d69ba, 0xacf7fb, face);
        g.quad(px, py, x, y, x, v.h, px, v.h, 0x061641, .25 + .14 * clear);
        g.vertex(px, py, c, last * .41); g.vertex(x, y, c, glow * .41); g.vertex(x - 14, y + 12, c, 0);
        g.vertex(x - 14, y + 12, c, 0); g.vertex(px - 14, py + 12, c, 0); g.vertex(px, py, c, last * .41);
        g.line(px, py, x, y, .94 + 1.61 * last, c, (glow + last) * .5, .94 + 1.61 * glow);
        if (glow > .47) {
          g.line(px + 1, py, x + 2, y, .95, 0xe5fff7, glow);
          if (i % 3 === 0) glint(g, x, y, 1.67 + glow * 2.3, 0xfff5c3, glow);
        }
        if (i % 3 === 0) {
          const j = 4.3 + 3.1 * Math.sin(phase * 16 + time) + 3 * cap;
          g.line(x, y + j, x + j * 1.21, y + j - .8, 1.12, c, .42 * glow, .12);
        }
      }
      px = x; py = y; last = glow;
    }
  }
  return { reset: pool.reset, tick, upload, edge };
}
