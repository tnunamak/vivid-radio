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

// The moon has two places, hand in hand, for the whole race: two dancers with flying hair and scarves, pressed
// into it. An empty one is an outline of light. The left one is the player's and fills in the colour of the suit
// as soon as that body is in, the right one in that of the partner. So whoever is there alone sees which half is
// missing. One in, and the two places move up to make room.
export const OPEN = 0xf3bd55;
const LIGHT = 0xfffbe0, SHADE = 0xa35c1c;
// The two divers of the arrival, traced once around what paintDiver draws there: thousandths of the moon's radius
// from the joined hands. The scarves are drawn in a little, so that they stay on the moon.
const dancers = [
  "-769,-179 -798,-107 -800,-97 -799,-90 -792,-93 -754,-149 -723,-190 -694,-209 -683,-207 -660,-194 -630,-149 -555,11 -554,20 -557,24 -569,26 -619,21 -680,-1 -685,1 -684,7 -677,12 -621,37 -577,44 -537,44 -517,78 -469,115 -425,105 -397,87 -388,87 -385,101 -393,123 -429,165 -429,171 -422,177 -419,187 -440,278 -500,429 -501,499 -498,507 -493,500 -483,427 -469,399 -445,363 -441,343 -427,312 -369,212 -362,203 -356,202 -350,213 -342,326 -373,508 -344,564 -334,573 -328,569 -328,560 -345,490 -334,452 -309,399 -311,368 -303,337 -292,191 -282,168 -248,48 -241,42 -231,42 -143,70 -125,70 -55,36 -41,33 -25,22 7,7 11,0 10,-12 3,-18 -28,-8 -46,-7 -74,6 -134,21 -244,-30 -250,-38 -249,-45 -230,-56 -211,-74 -210,-104 -208,-118 -209,-129 -224,-149 -238,-162 -258,-169 -288,-170 -297,-177 -303,-204 -316,-233 -348,-271 -381,-290 -418,-300 -436,-301 -440,-292 -437,-285 -424,-271 -397,-243 -382,-221 -381,-211 -386,-207 -425,-205 -429,-197 -425,-192 -405,-185 -378,-168 -366,-154 -375,-133 -372,-130 -354,-134 -345,-133 -323,-107 -319,-92 -303,-65 -307,-61 -326,-67 -350,-65 -360,-58 -365,-38 -374,-30 -423,-14 -450,-5 -456,-18 -465,-55 -473,-70 -476,-87 -487,-113 -491,-114 -493,-109 -493,-100 -490,-78 -483,-56 -481,-34 -473,-4 -473,4 -479,9 -485,7 -501,-11 -529,-55 -603,-198 -641,-248 -647,-254 -683,-269 -698,-263 -731,-241",
  "800,-266 773,-310 729,-337 717,-337 675,-321 629,-270 589,-206 541,-119 511,-72 491,-50 474,-51 467,-60 478,-125 485,-145 486,-165 492,-182 493,-211 491,-215 486,-215 474,-194 472,-176 462,-157 460,-140 444,-86 436,-74 362,-93 355,-98 345,-117 330,-121 307,-122 306,-129 316,-145 320,-162 340,-179 357,-178 361,-180 359,-187 343,-198 327,-216 309,-220 289,-211 258,-210 236,-196 225,-180 223,-169 222,-131 254,-103 254,-96 246,-88 128,-38 54,-24 40,-25 -3,-15 -10,-9 -11,1 -7,8 10,9 132,4 234,-26 247,-25 256,-11 287,102 293,216 302,255 300,284 319,327 329,362 314,424 315,431 320,434 329,426 353,379 329,219 336,129 343,116 353,120 408,209 427,233 434,255 460,283 480,310 492,373 495,380 500,380 502,373 501,311 430,184 398,101 399,96 412,86 412,80 382,52 379,41 386,38 428,55 479,44 491,36 529,-6 549,-34 566,-37 617,-55 662,-82 665,-89 661,-91 614,-68 568,-55 563,-60 616,-174 652,-243 693,-297 725,-312 732,-312 765,-293 796,-259 800,-261",
].map(text => { const points = text.split(" ").map(p => p.split(",").map(n => n / 1000)); return { points, inside: triangles(points) }; });

// Cuts a figure without holes into triangles: again and again the first corner that has no other point in it.
export function triangles(points) {
  const left = points.map((_, i) => i), out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const way = Math.sign(points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0));
  while (left.length > 2) {
    const at = left.findIndex((b, i) => {
      const [p, q, r] = [left.at(i - 1), b, left[(i + 1) % left.length]].map(n => points[n]);
      return way * turn(p, q, r) >= 0 && !left.some(n => { const o = points[n]; return o !== p && o !== q && o !== r && way * turn(p, q, o) >= 0 && way * turn(q, r, o) >= 0 && way * turn(r, p, o) >= 0; });
    });
    if (at < 0) throw new Error("the contour crosses itself");
    out.push([left.at(at - 1), left[at], left[(at + 1) % left.length]]); left.splice(at, 1);
  }
  return out;
}

export function engraving(g, s, v, m, time) {
  const fade = s.over ? s.winner === 0 ? 1 - smooth(.1, .55, v.bow) : 0 : 1;
  if (!fade) return 0;
  const partner = s.grip && s.bodies[s.grip.id], filled = [inMoon(s, s.bodies[0]), !!partner && inMoon(s, partner)];
  const crossing = smooth(0, 22, s.tick - m.alone) * (1 - smooth(25, 136, s.tick - m.lastAlone));
  const { x, y, r } = v.moon, scale = r * (1 - .26 * crossing), level = y - r * (.1 + .5 * crossing), missing = filled[0] && !partner;
  const line = Math.max(.8, scale * .011);
  dancers.forEach(({ points, inside }, i) => {
    const at = points.map(([u, w]) => ({ x: x + scale * u, y: level + scale * w }));
    const edge = (colour, wide, down) => at.forEach((p, n) => { const q = at.at(n - 1); g.line(q.x + down, q.y + down, p.x + down, p.y + down, wide, colour, fade); g.disc(p.x + down, p.y + down, wide / 2, colour, fade, 6); });
    edge(SHADE, 2 * line, line); edge(LIGHT, 2 * line, 0); // The far wall of the groove, then its lit edge, then its floor.
    // The place that is missing calls: it glows up and down while the other one is taken.
    const floor = filled[i] ? i ? silkOf(partner) : colours[0] : missing ? tint(OPEN, LIGHT, .5 + .5 * Math.sin(time * 9)) : OPEN;
    for (const [a, b, c] of inside) g.tri(at[a].x, at[a].y, at[b].x, at[b].y, at[c].x, at[c].y, floor, fade);
  });
  if (filled[0] && filled[1]) glint(g, x, level, scale * .16, LIGHT, fade);
  return fade;
}
