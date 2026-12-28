import { clamp, mix } from "../../kit/run.mjs";
import { brush, glint, tint } from "./brush.mjs";
import { smooth, turn } from "./lens.mjs";
import { choosing, inMoon, tucked, wrap } from "./rules.mjs";

// Each weave has a matching cuff. The same hand keeps its weave after
// the sea throws it back up. Only the reflected coral silk belongs to you.
const weaves = {
  "-6": [0xc291ff, 0x652b99, 0xf2cfff, 0xffefff],
  "-5": [0x36f4bb, 0x087a81, 0xaefff2, 0xe2ffdf],
  "-4": [0xffd65a, 0xb25222, 0xfff6ba, 0xfffbe1],
  "-3": [0xffb323, 0xa84d1e, 0xffed8a, 0xfff7c7],
  "-2": [0xff7488, 0xcc4263, 0xffc4b6, 0xeffcfc],
  "-1": [0xfe4024, 0xa41333, 0xff8730, 0xffdc78],
  0: [0xfff3cf, 0xc88552, 0xffffff, 0xffbe42],
  1: [0xfd6795, 0x85254c, 0xffb18a, 0xffedd2],
  2: [0x49dfca, 0x167494, 0xb1fff2, 0xfde594],
  3: [0xa1b0ff, 0x4f4aab, 0xdddbff, 0xffbf80],
  4: [0xe2a7fb, 0x6355b7, 0xf9d7ff, 0xb3ecfe],
  5: [0x96e2ff, 0x356998, 0xe3faff, 0xffdf88],
  6: [0x77d9ad, 0x1a7365, 0xc2f7c0, 0xf9df7f],
  7: [0xd7c4f8, 0x625888, 0xefeeff, 0x88ffe3],
  8: [0xffad77, 0xb34051, 0xffdbad, 0xfff4ba],
  9: [0xf9e6c6, 0x985462, 0xfffae6, 0x60dacf],
  10: [0x84c9e7, 0x4464b3, 0xecfcff, 0xffb75b],
};
export const silkOf = b => weaves[b.silk][0];
const ink = 0x111335, heel = 0x0c1131;
const shift = (p, a, x, y) => ({
  x: p.x + x * Math.cos(a) + y * Math.sin(a),
  y: p.y + x * Math.sin(a) - y * Math.cos(a),
});
const lerp = (p, q, t) => ({ x: mix(p.x, q.x, t), y: mix(p.y, q.y, t) });
function direction(p, q) { return Math.atan2(q.x - p.x, p.y - q.y); }
function point(g, p, size, colour, a = 1, n = 9) {
  g.disc(p.x, p.y, size, colour, a, n);
}
function facet(g, p, q, r, colour, a = 1) {
  g.tri(p.x, p.y, q.x, q.y, r.x, r.y, colour, a);
}
function strip(g, p, q, r, s, colour, a = 1) {
  g.quad(p.x, p.y, q.x, q.y, r.x, r.y, s.x, s.y, colour, a);
}
function pen(g, p, q, width, end, colour, a = 1) {
  g.line(p.x, p.y, q.x, q.y, width, colour, a, end);
}

function palette(b, light, dark) {
  const [silk, shadow, bright, trim] = weaves[b.silk];
  const toned = (c, floor = 0x234278) => dark ? 0x151335 : tint(floor, c, light);
  return {
    silk: toned(silk), shadow: toned(shadow, 0x1c295b), bright: toned(bright, 0x647ca0),
    trim: toned(trim, 0x7996be), glove: toned(0xfad3a2, 0x668cbe),
    line: toned(heel, 0x152655), shade: toned(0x422644, 0x304780),
    skin: toned(0xffae75, 0x5778a7), face: toned(0xffdfae, 0x789bbe),
  };
}

function fabric(g, d, t, asleep) {
  const { m, p, k, angle, b, light } = d, hero = !b.id;
  // The moon casts a shadow through the body but the red scarf stays lit.
  const c = hero && d.dark ? palette(d.suit, 1, false) : d.c;
  const start = shift(p, angle, -.04 * k, .13 * k), sign = hero ? -1 : 1;
  let a = start, lo = a, hi = a, l = a, h = a;
  const count = m.x.length - 1, width = (hero ? .245 : b.badge ? .223 : .175) * k;
  for (let i = 1; i <= count; i++) {
    const f = i / count;
    const wind = Math.sin(t * 3.2 - f * 5.5 + b.id * 2.1);
    const dx = mix(asleep ? m.x[i] * (1.32 + .06 * wind) : m.x[i], -d.face * f * (hero ? 2 : 1.83), d.finish);
    const dy = mix(asleep ? m.y[i] + f * (.14 * wind + sign * .25) : m.y[i],
      .32 * Math.sin(6 * f) + f * (.17 * wind - .2), d.finish);
    const q = { x: start.x + k * dx, y: start.y + k * dy };
    const theta = direction(a, q), fold = Math.sin(t * 4.1 - 4.8 * f + b.id) * .5 + .5;
    const half = width * (.33 + .23 * fold) * Math.sin(Math.PI * (f * .75 + .2)) * (i === count ? .43 : 1);
    l = shift(q, theta, -half, 0); h = shift(q, theta, half, 0);
    if (i > 1) {
      const col = tint(c.shadow, c.silk, .43 + .57 * fold);
      strip(g, lo, hi, h, l, col);
      if (b.badge) {
        if (i <= 10 && i > 10 - 2 * b.badge && !(i % 2)) {
          facet(g, lo, hi, q, ink, .84);
          facet(g, lo, hi, lerp(a, q, .68), c.trim);
        }
      } else if (b.silk === 1) {
        strip(g, i % 2 ? hi : lo, a, q, i % 2 ? h : l, c.trim);
      } else if (b.silk === 3 && i % 3 === 0) {
        facet(g, lo, hi, q, c.bright);
      } else if (b.hand && i % 3 < 2) {
        strip(g, lo, hi, h, l, c.trim, .72);
      } else if (b.tape) {
        const gap = b.silk % 3 + 2;
        if (i % gap === 0) {
          facet(g, lo, h, i % 2 ? hi : l, c.trim);
          facet(g, hi, l, q, c.bright, .81);
        }
      }
      pen(g, lo, l, k * .022, k * .02, c.bright, .86);
      if (hero || b.silk === 2) pen(g, hi, h, k * .016, k * .016, c.trim);
      if (hero && i < 10) {
        const tip = lerp(a, q, .6);
        facet(g, lerp(lo, a, .65), lerp(hi, a, .65), tip, c.shadow, .66);
      }
    }
    a = q; lo = l; hi = h;
    if (i === count) {
      facet(g, l, h, shift(q, theta, -.07 * k, .23 * k), c.silk);
      facet(g, l, q, shift(q, theta, .04 * k, .14 * k), c.trim);
    }
  }
  if ((hero || light > .85) && !d.dark) {
    const bow = shift(start, angle, mix(sign, -d.face, d.finish) * k * (.72 + .25 * Math.sin(t * 3)), -.6 * k);
    const tip = lerp(bow, a, .84);
    brush(g, start, bow, tip, k * .048, k * .062, 0, c.trim, .86);
  }
}

// Torso and head turn together. The hips lag and compress on a loaded arm.
function trunk(g, d) {
  const { p, k, angle: a, hip, c, face } = d;
  const u = (x, y) => shift(p, a, x * face * k, y * k);
  const shoulder = u(-.14, .08), front = u(.133, .04);
  const near = shift(hip, a, .144 * face * k, -.04 * k), far = shift(hip, a, -.125 * face * k, 0);
  const waist = lerp(hip, p, .35), tuck = shift(waist, a, -.078 * face * k, 0);
  strip(g, shoulder, front, near, far, c.shadow);
  facet(g, shoulder, u(.05, .145), front, c.silk);
  strip(g, shoulder, front, near, tuck, c.silk);
  facet(g, shoulder, u(.14, -.01), u(.06, -.14), c.bright);
  facet(g, shoulder, tuck, far, c.shadow);
  facet(g, shoulder, u(.05, -.16), tuck, c.shadow, .5);
  const fold = shift(far, a, -.1 * face * k, -.112 * k);
  facet(g, tuck, near, fold, c.silk);
  facet(g, tuck, far, fold, c.bright);
  pen(g, shift(waist, a, -.12 * face * k, -.016 * k), shift(waist, a, .122 * face * k, .024 * k),
    .061 * k, .044 * k, c.trim);
  pen(g, u(.005, .07), u(.033, .225), k * .13, k * .087, c.skin);

  const h = u(.036, .273), hair = u(.003, .31);
  point(g, hair, k * .13, c.line, 1, 15);
  point(g, h, k * .108, c.face, 1, 14);
  facet(g, u(.09, .3), u(.167, .252), u(.078, .205), c.face);
  facet(g, u(-.064, .265), u(.043, .15), u(.099, .209), c.skin);
  point(g, u(-.02, .327), k * .111, c.line);
  facet(g, u(-.052, .38), u(.111, .367), u(.124, .309), c.line);
  facet(g, u(-.083, .365), u(.067, .311), u(-.06, .204), c.line);
  point(g, u(-.123, .362), k * .075, c.line);
  point(g, u(-.135, .395), k * .045, c.shade);
  pen(g, u(-.085, .306), u(-.044, .409), k * .026, k * .015, c.trim);
  if (k > 25) {
    point(g, u(.107, .279), k * .014, ink, 1, 6);
    point(g, u(-.046, .237), k * .026, c.trim);
    facet(g, u(-.09, .405), u(.005, .438), u(.087, .389), c.bright);
    brush(g, u(-.107, .374), u(-.231, .357), u(-.28, .24), .06 * k, .05 * k, 0, c.line, 1, 4);
  }
  const collar = u(-.125, .135);
  pen(g, collar, u(.081, .116), .085 * k, .058 * k, c.bright);
  facet(g, collar, u(.15, .089), u(-.015, .047), c.silk);
  point(g, u(-.137, .12), .046 * k, c.trim);
  // A pale fork in the silhouette lets the eye follow the player even
  // with the colour turned down. Keep its ink edge against the moon.
  if (d.suit.silk === -1) {
    const knot = u(-.156, .35), end = u(.135, .334), edge = 0xfff7de;
    pen(g, knot, end, k * .144, k * .083, ink);
    pen(g, knot, end, k * .092, k * .051, edge);
    const fold = u(-.22, .634), tip = u(-.526, .587 + .043 * Math.sin(d.phase));
    brush(g, knot, fold, tip, .16 * k, .176 * k, .032 * k, ink, .95, 6);
    brush(g, knot, fold, tip, .106 * k, .129 * k, 0, edge, .96, 6);
    brush(g, knot, u(-.326, .484), u(-.473, .387), .086 * k, .08 * k, 0, edge, 1, 5);
  }
}

function leg(g, d, front) {
  const { hip, k, angle, face, m, c, phase: t, finish } = d;
  const beat = Math.sin(t), fold = m.folded * (1 - finish), kick = m.flare * (1 - finish);
  const offset = (front ? 1 : -1) * face;
  const toe = shift(hip, angle, offset * k * .05, 0);
  const bend = front ? .65 + .48 * beat + .96 * fold : -.33 - .2 * beat - .6 * kick;
  const a = angle + Math.PI - face * mix(bend, front ? .23 : -.27, finish);
  const b = a + face * mix(front ? .67 + .4 * beat + 1.1 * fold : .33 + .5 * fold + .49 * kick, .22, finish);
  const knee = shift(toe, a, 0, .415 * k), ankle = shift(knee, b, 0, .399 * k);
  const foot = shift(ankle, b - .58 * face, 0, .181 * k), rim = front ? c.trim : c.shadow;
  pen(g, toe, knee, k * .151, k * .089, front ? c.shade : c.line);
  point(g, knee, .045 * k, c.line);
  pen(g, knee, ankle, k * .089, k * .043, c.line);
  const calf = lerp(knee, ankle, .34);
  facet(g, knee, shift(calf, b, -.063 * face * k, 0), ankle, c.line);
  pen(g, ankle, foot, .075 * k, .028 * k, c.line);
  point(g, ankle, .038 * k, c.line);
  facet(g, shift(toe, a, .08 * face * k, 0), shift(toe, a, -.08 * face * k, 0), lerp(toe, knee, .83),
    front ? c.silk : c.shadow);
  pen(g, shift(knee, b, .042 * face * k, 0), shift(ankle, b, .026 * face * k, 0), .018 * k, .007 * k, rim, .9);
  pen(g, lerp(ankle, knee, .15), lerp(ankle, knee, .26), .063 * k, .066 * k, rim);
}

function arm(g, d, open) {
  const { angle, p, k, c, face, m, joined } = d;
  const hand = open ? d.second : d.hand;
  let elbow, wrist, a, b;
  if (!hand) {
    const wave = Math.sin(d.phase + .8);
    a = angle - face * (1.89 + .45 * wave + .51 * m.stretch - m.glide * .8);
    b = a + face * (.52 + .86 * m.folded + .25 * wave);
    const shoulder = shift(p, angle, -.1 * face * k, .055 * k);
    elbow = shift(shoulder, a, 0, .358 * k);
    wrist = shift(elbow, b, 0, .356 * k);
  } else {
    a = direction(p, hand);
    const dist = Math.hypot(p.x - hand.x, p.y - hand.y);
    const bend = clamp(.55 - dist / (k * 2.12), .023, .31) * k;
    elbow = shift(lerp(p, hand, .5), a, (open ? -1 : 1) * face * bend, 0);
    b = direction(elbow, hand);
    wrist = shift(hand, b, 0, -.065 * k);
  }
  const shoulder = shift(p, angle, (open ? -.095 : .06) * face * k, .055 * k);
  const tip = shift(wrist, b, 0, k * .11);
  if (!open && joined && d.lit) {
    pen(g, shoulder, elbow, .16 * k, .113 * k, c.line);
    pen(g, elbow, tip, .115 * k, .057 * k, c.line);
  }
  const palmColour = d.lit ? c.shade : open ? c.skin : c.face;
  pen(g, shoulder, elbow, .13 * k, k * .083, open ? c.shadow : c.silk);
  point(g, elbow, k * .043, c.shadow);
  pen(g, elbow, wrist, k * .085, k * .052, c.glove);
  const cuff = lerp(wrist, elbow, .27);
  pen(g, elbow, cuff, .11 * k, .075 * k, open ? c.shadow : c.silk);
  pen(g, cuff, lerp(wrist, elbow, .13), .096 * k, .083 * k, c.trim);
  if (d.b.silk === 1 || d.b.hand || d.b.tape) pen(g, lerp(wrist, elbow, .57), lerp(wrist, elbow, .48), .11 * k, .09 * k, c.trim);
  pen(g, wrist, tip, .081 * k, .03 * k, palmColour);
  if (hand && !joined) {
    const palm = shift(wrist, b, 0, .054 * k);
    pen(g, palm, shift(wrist, b, face * .057 * k, k * .112), .032 * k, .017 * k, c.face);
    pen(g, palm, shift(wrist, b, -face * .037 * k, k * .144), .032 * k, .016 * k, c.face);
  }
}

export function pose(s, view, m, time) {
  const { b } = m, { project, moon, bow } = view, p = project(b.x, b.y), hero = b.id === 0;
  const lead = hero || view.lead === b.id;
  const joined = b.link != null || (!s.awake && b.id < 2) || !!s.grip && (hero || s.grip.id === b.id);
  const finish = joined ? bow : 0;
  let angle = m.angle;
  if (!s.awake && joined) {
    const t = Math.sin(time * 1.9);
    angle += (lead ? 1 : -1) * t * .09;
    p.y += 2.6 * t;
  }
  if (finish) {
    const who = s.bodies[view.lead ?? 0];
    const left = (wrap(s.bodies[who.link ?? s.focus].x - who.x) >= 0) === lead;
    // Around the middle between the two, so that the hands stay joined.
    const round = view.dance ?? 0, cos = Math.cos(round), sin = Math.sin(round), x = left ? -1.11 : 1.11, y = left ? .0875 : -.0875;
    p.x = mix(p.x, moon.x + (x * cos - y * sin) * view.scale, finish);
    p.y = mix(p.y, moon.y + (.7575 + x * sin + y * cos) * view.scale, finish);
    angle += finish * turn(angle, (left ? .2 : -.24) + .05 * Math.sin(time * 2)) + round;
  }
  const light = joined || hero || view.rival || b.badge ? 1 : m.light;
  const k = p.k * (.69 + .31 * light) * (hero ? 1.15 : 1);
  const suit = b.badge ? { silk: b.badge === 1 ? -3 : -3 - b.badge } : view.rival ? { silk: hero ? -3 : -4 } : b;
  const dark = !joined && inMoon(s, b), c = palette(suit, dark ? 0 : .29 + .71 * light, dark);
  const phase = time * (2.7 + (b.id % 3) * .39) + b.id * 4.721;
  const lit = Math.hypot(p.x - moon.x, p.y - moon.y) < moon.r + .22 * k;
  const face = hero ? 1 : b.id % 2 ? -1 : 1;
  const spin = clamp(m.spin / 12, -.65, .65) * (1 - finish);
  const hip = shift(p, angle - spin * .65, -face * .03 * k, -(.387 - .066 * m.folded) * k);
  return { b, suit, m, p, k, angle, phase, hip, light, c, dark, lit, hero, lead, joined, finish, face };
}

export function aim(s, person, partner, other = null) {
  const { p, k, m, angle, phase, face, joined } = person;
  if (partner && joined) {
    const side = (partner.p.x - p.x) * Math.cos(angle) + (partner.p.y - p.y) * Math.sin(angle);
    if (Math.abs(side) > k * .04) person.face = Math.sign(side);
    // With their chests close, fold the clasp out to one side so the
    // hands pass around the faces. Let it cross smoothly through zero.
    // Both arms solve in the same order, even after a half-turn.
    const a = person.lead ? p : partner.p, b = person.lead ? partner.p : p;
    const x = b.x - a.x, y = b.y - a.y;
    const reach = 2 * Math.hypot(x, y) / (k + partner.k);
    const fold = .64 * (1 - smooth(.38, 1.45, reach)) / Math.max(.65, reach);
    person.hand = { x: (a.x + b.x) / 2 - y * fold, y: (a.y + b.y) / 2 + x * fold + 2.3 };
    return;
  }
  const waving = (person.hero || person.reaching || person.b.id === s.focus || person.b.id === s.other) && partner;
  if (waving && (person.reaching || !tucked(s.finger))) {
    const reach = to => {
      const d = Math.hypot(p.x - to.p.x, p.y - to.p.y);
      return shift(p, direction(p, to.p), 0, Math.min(k * .86, d * .4));
    };
    person.hand = reach(partner);
    if (person.hero && other && choosing(s)) person.second = reach(other);
  } else {
    const swing = angle + face * (.56 + Math.sin(phase) * .43 + m.glide * 1.92);
    const forearm = .76 - m.folded * .17 - m.glide * .34;
    const reach = !person.hero && partner && !person.dark ? m.early : 0;
    const theta = reach ? swing + turn(swing, direction(p, partner.p)) * reach : swing;
    person.hand = shift(p, theta, 0, k * mix(forearm, .92, reach));
  }
}

export function paintDiver(g, d, t, asleep) {
  fabric(g, d, t, asleep);
  leg(g, d, false);
  arm(g, d, true);
  leg(g, d, true);
  trunk(g, d);
  arm(g, d, false);
}

// Somebody at rest, for the pictures after a race: only a dress, a place and where the hands are. side is where the scarf flies. shade: nobody yet, only the shape in this one colour.
const calm = { x: new Float32Array(13), y: new Float32Array(13), folded: 0, stretch: 0, flare: 0, glide: 0, spin: 0 };
export function hanging({ id, silk, k, p, hand, second, side, time, shade }) {
  const b = { id, silk, badge: 0, tape: silk > 0 }, face = -side, angle = .05 * Math.sin(time * 1.7 + id), phase = time * 2.1 + id * 4.721;
  return { b, suit: b, m: calm, p, k, angle, phase, hand, second, face, finish: 1, light: 1, dark: false, lit: false, joined: true, lead: false, hero: !id, c: shade ? Object.fromEntries(Object.keys(palette(b, 1, false)).map(q => [q, shade])) : palette(b, 1, false), hip: shift(p, angle, -face * .03 * k, -.387 * k) };
}

// The slack is visible even when both palms stay together.
export function thread(g, a, b, grip) {
  const p = lerp(a.p, a.hand, .5), q = lerp(b.p, b.hand, .5);
  const force = grip?.effort || 0, size = a.k, knot = lerp(a.hand, b.hand, .5);
  const belly = { x: knot.x - size * (.07 + .18 * (1 - force)), y: knot.y + size * (.18 + .6 * (1 - force)) };
  brush(g, p, belly, q, 1, 1.6 + force, 1, a.lit ? 0x9c4b29 : 0xffc461, .9, 18);
  if (a.lit) point(g, knot, 3.4, ink);
  g.disc(knot.x, knot.y, size * .33, 0xffc773, .56, 18, 0);
  glint(g, knot.x, knot.y, 3.7 + 4.5 * force + 6 * a.m.hit, 0xfff7d1);
}
