import { clamp, mix } from "../../kit/run.mjs";
import { glint, tint } from "./brush.mjs";
import { silkOf } from "./divers.mjs";
import { smooth } from "./lens.mjs";
import { inMoon } from "./meeting.mjs";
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

// The moon has two places, hand in hand, for the whole race. An empty one is an outline. The left one is the
// player's and fills in the colour of the suit as soon as that body is in, the right one in that of the partner.
// So whoever is there alone sees which half is missing. One in, and the two places move up to make room.
export const EDGE = 0x5a2b16, OPEN = 0xffe9a0;
export function engraving(g, s, v, m, time) {
  const fade = s.over ? s.winner === 0 ? 1 - smooth(.1, .55, v.bow) : 0 : 1;
  if (!fade) return 0;
  const partner = s.grip && s.bodies[s.grip.id], filled = [inMoon(s, s.bodies[0]), !!partner && inMoon(s, partner)];
  const crossing = smooth(0, 22, s.tick - m.alone) * (1 - smooth(25, 136, s.tick - m.lastAlone));
  const { x, y, r } = v.moon, scale = r * (1 - .26 * crossing), level = y - r * (.02 + .5 * crossing), missing = filled[0] && !partner;
  [-1, 1].forEach((side, i) => {
    const point = (u, w) => ({ x: x + side * scale * u, y: level + scale * w }), wide = Math.max(1.2, scale * .022);
    const hand = point(0, -.03), elbow = point(.17, -.045), chest = point(.3, -.06), hip = point(.335, .13), head = point(.285, -.215);
    const limbs = [[chest, elbow, .05, .036], [elbow, hand, .036, .03], [chest, point(.52, -.17), .05, .026], [chest, hip, .1, .075], [hip, point(.5, .4), .066, .022], [hip, point(.27, .28), .066, .042], [point(.27, .28), point(.3, .45), .042, .02]];
    const figure = (colour, more, a) => {
      for (const [p, q, from, to] of limbs) g.line(p.x, p.y, q.x, q.y, from * scale + more, colour, a, to * scale + more);
      g.disc(head.x, head.y, scale * .07 + more / 2, colour, a, 15);
    };
    figure(EDGE, 2 * wide, fade);
    // The place that is missing calls: it glows up and down while the other one is taken.
    figure(filled[i] ? i ? silkOf(partner) : colours[0] : missing ? tint(OPEN, 0xffffff, .5 + .5 * Math.sin(time * 9)) : OPEN, 0, fade);
    if (filled[i] && filled[1 - i]) glint(g, hand.x, hand.y, scale * .16, 0xfffbdb, fade);
  });
  return fade;
}
