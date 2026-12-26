import { random } from "../../kit/run.mjs";
import { smooth } from "./lens.mjs";
import { K, wrap } from "./rules.mjs";

// The same little bodies that spill from the wave can escape from a
// clasp. They leave in pairs. Catch the two in midair and their centre
// is still following the old flight of the joined hands.
export function shower(p, b, force, seed) {
  const r = random(seed), dx = wrap(b.x - p.x), dy = b.y - p.y;
  const normal = Math.atan2(-dx, dy);
  const u = (p.vx + b.vx) / 2, v = (p.vy + b.vy) / 2;
  const count = 4 + Math.round(7 * force), stars = [];
  for (let i = 0; i < count; i++) {
    const angle = normal + ((i + r()) / count - .5) * (1.42 + .76 * force);
    const speed = r.in(5, 8.6) + force * 5;
    const vx = speed * Math.cos(angle) + .19 * (p.vx - b.vx);
    const vy = speed * Math.sin(angle) + .19 * (p.vy - b.vy);
    for (const side of [-1, 1]) {
      stars.push({
        vx: u + side * vx, vy: v + side * vy,
        tilt: angle + (side === 1 ? Math.PI : 0), spin: side * r.in(4, 11),
        size: i === 1 ? .255 : r.in(.09, .181) * (1 + .28 * force),
        colour: r.pick([0xffdf9e, 0xfff5d7, 0x8ce9ff, 0xe7f8ff]),
        scarf: i === 1 && (side > 0 ? 0xff7850 : 0xffcd67),
      });
    }
  }
  return stars;
}

// A tuck, then two arms and one bent leg come out of the turn.
function tumble(g, q, star, t, opacity) {
  const angle = star.tilt + star.spin * t, spread = .64 + .31 * Math.sin(12 * t + star.spin);
  const k = q.k * star.size, u = Math.cos(angle) * k, v = Math.sin(angle) * k;
  const c = star.colour, { x, y } = q, w = .58 + k * .083;
  if (star.scarf) {
    const tail = k * 1.7 / (Math.hypot(star.vx, star.vy - K.gravity * t) || 1);
    g.line(x, y, x - star.vx * tail, y + (star.vy - K.gravity * t) * tail,
      w * 1.86, star.scarf, opacity, .14);
  }
  const limb = (a, b, d, e, width = 1) => g.line(x + a * u - b * v, y + a * v + b * u,
    x + d * u - e * v, y + d * v + e * u, w * width, c, opacity, w * .52);
  g.disc(x + u * .54, y + v * .54, k * .154, c, opacity, 7);
  limb(.42, 0, -.24, 0, 1.65);
  limb(.21, 0, .78, -spread * .58);
  limb(.2, 0, .32, spread * .73);
  limb(-.16, 0, -1, .2);
  limb(-.18, 0, -.47, -.47);
  limb(-.47, -.47, -.79, -.27);
}

export function scatter(g, v, touch, age) {
  const fade = smooth(1, 13, age) * (1 - smooth(32, 84, age));
  if (!fade) return;
  const t = age * K.step;
  for (const star of touch.stars) {
    const y = touch.y + t * (star.vy - K.gravity * t / 2);
    if (y <= 0) continue;
    const q = v.project(touch.x + t * star.vx, y);
    if (q.x < -16 || q.x > v.w + 16 || q.y < -16 || q.y > v.h + 16) continue;
    const away = Math.hypot(q.x - v.x, q.y - v.y);
    const sky = Math.hypot(q.x - v.moon.x, q.y - v.moon.y) - v.moon.r;
    const alpha = fade * smooth(12, 48, away) * smooth(0, 18, sky);
    if (alpha > .03) tumble(g, q, star, t, alpha);
  }
}
