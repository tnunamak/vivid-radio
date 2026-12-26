import { mix } from "../../kit/run.mjs";
import { brush, glint } from "./brush.mjs";
import { smooth } from "./lens.mjs";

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
