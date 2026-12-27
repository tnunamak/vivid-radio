import { clamp, mix } from "../../kit/run.mjs";
import { brush, glint } from "./brush.mjs";
import { smooth } from "./lens.mjs";
import { rolesOf } from "../../kit/roles.mjs";

const colours = rolesOf("takeme").who.map(it => parseInt(it.colour.slice(1), 16)); colours[0] = 0xff5935; // The red of the suit, deeper than letters may be.
export const teamColour = badge => colours[badge];

// Two stars climb opposite rims. Distance counts only when both chests
// are attached, and the light stays at each pair's closest approach.
export function rim(moon, side, gap) {
  const progress = 1 - clamp((gap ?? 20) / 20, 0, 1);
  const angle = mix(.44, Math.PI, progress), r = moon.r + 6;
  return { x: moon.x + side * Math.sin(angle) * r, y: moon.y + Math.cos(angle) * r, angle };
}

function colourTrail(g, moon, point, side, colour, gap, time, intro) {
  const tip = rim(moon, side, gap);
  const pulse = .5 + .5 * Math.sin(time * 6);
  let x = tip.x, y = tip.y;
  for (let i = 1; i <= 15; i++) {
    const f = i / 15, angle = tip.angle - f * .43;
    const r = moon.r + 6 + f * f * 5;
    const u = moon.x + side * Math.sin(angle) * r, v = moon.y + Math.cos(angle) * r;
    g.line(x, y, u, v, 3.1 - 2.8 * f, colour, .94 * (1 - f * f));
    x = u; y = v;
  }
  g.disc(tip.x, tip.y, 14 + 4 * pulse, colour, .82, 16, 0);
  glint(g, tip.x, tip.y, 9 + 2 * pulse, colour);
  glint(g, tip.x, tip.y, 5, 0xfffadd);
  if (!intro) return;
  // The first two scarves run all the way to the same disc. Fade
  // them on the first throw so the next offer has the sky to itself.
  const control = point.y - tip.y < 2 * moon.r
    ? { x: point.x - side * moon.r * .67, y: tip.y - moon.r * 1.62 }
    : { x: tip.x + side * moon.r * 1.12, y: mix(point.y, tip.y, .53) };
  const phase = (time * .62 + .37) % 1;
  const along = f => {
    const h = 1 - f;
    return { x: h * h * point.x + 2 * f * h * control.x + f * f * tip.x,
      y: h * h * point.y + 2 * f * h * control.y + f * f * tip.y };
  };
  let a = point;
  for (let i = 1; i <= 38; i++) {
    const f = i / 38, b = along(f);
    const lit = 1 - smooth(.005, .17, Math.abs(f - phase));
    g.line(a.x, a.y, b.x, b.y, 1.12 + lit * 2.3, colour, intro * (.24 + .76 * lit));
    a = b;
  }
  const star = along(phase);
  glint(g, star.x, star.y, 6.7, 0xfff4da, intro);
}

export function race(g, s, v, red, gold, time) {
  if (s.over) return;
  const intro = 1 - smooth(12, 68, s.tick);
  colourTrail(g, v.moon, red, v.side, colours[0], s.nearest, time, intro);
  if (!s.crew) return colourTrail(g, v.moon, gold, -v.side, colours[1], s.rival.sea.nearest, time, intro);
  const order = s.crew.slice().sort((a, b) => (a.nearest ?? 20) - (b.nearest ?? 20));
  const lit = [];
  for (const r of order) {
    const point = rim(v.moon, -v.side, r.nearest), colour = teamColour(s.bodies[r.id].badge);
    if (!lit.length) colourTrail(g, v.moon, gold, -v.side, colour, r.nearest, time, intro);
    else if (lit.every(p => Math.hypot(point.x - p.x, point.y - p.y) > 14)) {
      g.disc(point.x, point.y, 4.1, 0x151642, .95, 9);
      glint(g, point.x, point.y, 6.2, colour);
    } else continue;
    lit.push(point);
  }
}

// The moon carries a little print of the pose that opens it. When one
// person sails straight through, the two engraved hands join once more.
export function engraving(g, s, v, m, time) {
  if (s.over || s.grip && s.tick > 32) return 0;
  const age = s.tick - m.alone, after = s.tick - m.lastAlone;
  const crossing = smooth(0, 22, age) * (1 - smooth(25, 136, after));
  const a = Math.max(crossing, 1 - smooth(0, 32, s.tick));
  if (!a) return 0;
  const { x, y, r } = v.moon;
  const scale = r * (1 - .26 * crossing);
  const level = y - r * (.09 + .43 * crossing);
  const meet = crossing ? smooth(5, 45, age) : smooth(.08, .56, time * .42 % 1);
  const join = .085 * (1 - meet);
  for (const side of [-1, 1]) {
    const point = (u, w) => ({ x: x + side * scale * u, y: level + scale * w });
    const c = side < 0 ? 0xab3e1c : 0x6f411f;
    const ink = .73 * a;
    const hair = point(.263, -.161), chest = point(.29, -.02), hip = point(.333, .135);
    const line = (p, q, start, end, opacity = ink) =>
      g.line(p.x, p.y, q.x, q.y, start * scale, c, opacity, end * scale);
    // The two outer scarves form a crescent across the moon.
    brush(g, chest, point(.45, .04), point(.68, -.19), scale * .045, scale * .087, 0, c, a * .64);
    line(chest, point(.508, -.109), .048, .024);
    line(point(.504, -.107), point(.621, -.247), .025, .012);
    line(chest, hip, .117, .081);
    line(hip, point(.516, .418), .067, .014);
    const knee = point(.272, side < 0 ? .27 : .3);
    line(hip, knee, .064, .035);
    line(knee, point(.25, .49), .037, .017);
    line(chest, hair, .048, .03);
    g.disc(hair.x, hair.y, scale * .066, c, ink, 15);
    const bun = point(.327, -.204);
    g.disc(bun.x, bun.y, scale * .032, c, ink, 9);
    const hand = point(join, -.025);
    line(chest, hand, .052, .026);
    g.disc(hand.x, hand.y, scale * .024, c, ink, 9);
  }
  const hand = offset => ({ x: x + offset * scale, y: level - .025 * scale });
  brush(g, hand(-.215), { x, y: level + scale * mix(.245, .184, meet) }, hand(.215),
    1.12, .62, 1.12, 0x9c481a, a * .84, 16);
  if (meet > .5) glint(g, x, level - .025 * scale, scale * .112, 0xfffbdb, a * meet);
  return a;
}
