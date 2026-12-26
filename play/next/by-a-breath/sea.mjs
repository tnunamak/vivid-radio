// The whale song lays down a rising double column of slower rings. They
// already have a line of travel when they reach us. After that the same
// water moves them as the racers, so the second rider gets a different hole.
import { Math } from "../../kit/maths.mjs";
import { STEP, random, clamp } from "../../kit/run.mjs";
import { ring, rise } from "./water.mjs";

export function tide(seed, height) {
  const r = random(seed ^ 395713);
  const beat = Math.round(7200 / r.in(83, 109));
  const births = [];
  let lane = r.pick([-1, 1]) * 1.15, drift = r.pick([-1, 1]);
  let bar = r.int(2) + 3;
  while (bar * 4 * beat * STEP * 1.68 < height - 8) {
    const time = bar * 4 * beat, h = time * STEP * 1.68;
    const double = r() < .38;
    for (let side = 0; side <= +double; side++) {
      const x = side ? -lane * r.in(.72, 1.24) : lane;
      const a = r.in(.048, .144) * drift * (side ? -1 : 1);
      const size = r.in(1.07, 1.49), g = r.in(4.12, 5.21);
      const ahead = rise(size, g) * 7;
      const b = ring(x - ahead * Math.sin(a), h - ahead * Math.cos(a) + (side ? r.in(-.8, .8) : 0), size, g, a);
      b.born = time - 7 * 120;
      b.id = 2 + births.length;
      births.push(b);
    }
    if (r() < .72) drift *= -1;
    lane = clamp(.38 * lane + drift * r.in(.97, 1.77), -1.8, 1.8);
    bar += 2 + r.int(2);
  }
  return { beat, births, at: 0 };
}

export function enter(s) {
  const { rings, sea } = s, [a, b] = rings;
  for (let j = rings.length - 1; j >= 2; j--) {
    if (rings[j].h < Math.min(a.h, b.h) - 5 || rings[j].h > s.height + 3) rings.splice(j, 1);
  }
  // An unusually fast pair can reach a column before its beat. Start
  // simulating it while it is still well above them, at its true height.
  while (sea.at < sea.births.length) {
    const w = sea.births[sea.at];
    const drift = (s.tick - w.born) * STEP * rise(w.r, w.g);
    const h = w.h + drift * Math.cos(w.a);
    if (s.tick < w.born && h > Math.max(a.h, b.h) + 8) break;
    sea.at++;
    rings.push({ ...w, x: w.x + drift * Math.sin(w.a), h });
  }
}

// The water outside the column rolls back down and in. The dark edge is
// still swimmable, but a racer who keeps banking into it gives up height.
export function undertow(a, dt = STEP) {
  const outer = clamp((Math.abs(a.x) - 2.1) / .85, 0, 2);
  if (!outer) return;
  const dx = Math.sign(a.x) * outer * 1.54, dh = outer * .07;
  a.a -= dt * dx * 3.4;
  a.x -= dt * dx; a.h -= dt * dh;
  a.dx -= dx; a.dh -= dh;
}
