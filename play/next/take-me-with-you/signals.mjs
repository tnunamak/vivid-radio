import { clamp, mix } from "../../kit/run.mjs";
import { approach, choosing, course, crest, duel, inMoon, K, launch, throwPath, tucked, wrap } from "./rules.mjs";
import { altitude, drawnToBid, horizon, onLeft } from "./meeting.mjs";
import { handOf, stroke } from "./hands.mjs";
import { brush, glint, ring } from "./brush.mjs";
import { pairLens, smooth } from "./lens.mjs";
import { teamColour } from "./moon.mjs";
import { rolesOf } from "../../kit/roles.mjs";

// A hand that can be taken is ringed with where it would lead, and never in the colour of a rival.
const ways = rolesOf("takeme"), lights = Object.fromEntries(["moon", "rise", "fall"].map(way => [way, parseInt(ways[way].slice(1), 16)]));

// On the final approach the moon bends Red's flight. Count down the
// remaining gap instead of extrapolating the current velocity.
function proximity(s, b, eta) {
  if (!drawnToBid(s)) return 1 - clamp(eta / (K.preview * K.step), 0, 1);
  const p = s.bodies[0], d = Math.hypot(wrap(b.x - p.x), b.y - p.y);
  return 1 - smooth(K.reach, K.reach + 4, d);
}

// A wrist can cross the middle when the camera follows a throw. Keep the
// offer on the half a thumb can press to take it. A short piece of silk
// connects it to the real wrist when they part.
export function offer(s, v, d) {
  if (s.grip) return d.hand;
  const choose = choosing(s) || duel(s, d.b.id);
  const left = onLeft(s, d.b);
  const lo = choose && !left ? v.w / 2 + 28 : 28;
  const hi = choose && left ? v.w / 2 - 28 : v.w - 28;
  const x = clamp(d.hand.x, lo, hi), y = clamp(d.hand.y, 30, v.h - 83);
  return x === d.hand.x && y === d.hand.y ? d.hand : { x, y };
}

// A moving bead visits the next third of a second of the other stroke.
// A player can see the turn, pause and second pull while still in the air.
export function tell(g, s, v, d, time) {
  const b = d.b, hand = offer(s, v, d), grip = s.grip, p = s.bodies[0];
  const loaded = grip?.loaded >= 0, age = loaded ? s.tick - grip.loaded : 0;
  const eta = grip ? 0 : approach(p, b, horizon(s, b));
  const at = Number.isFinite(eta) ? eta : 0;
  const x = wrap(p.x - b.x) + (p.vx - b.vx) * at, y = p.y - b.y + (p.vy - b.vy) * at;
  const length = Math.hypot(x, y) || 1;
  const nx = loaded ? grip.nx : x / length, ny = loaded ? grip.ny : y / length;
  const tape = handOf(b), scale = clamp(d.k * .28, 7, 15);
  const arc = course(s, b), cue = lights[arc], pulse = (1 + Math.sin(time * 7)) / 2;
  if (!grip) {
    const near = proximity(s, b, at);
    const contested = s.contest?.id === b.id;
    const radius = (contested ? 15 : 11) + pulse * 2 + 6 * (1 - near);
    if (hand !== d.hand) {
      const bend = { x: (hand.x + d.hand.x) * .5, y: (hand.y + d.hand.y) * .5 + 4 };
      brush(g, d.hand, bend, hand, 2.6, 1.6, .7, cue, .94);
    }
    const red = v.project(p.x, p.y);
    const clear = smooth(.52, 1.16, Math.hypot(hand.x - red.x, hand.y - red.y) / red.k);
    g.disc(hand.x, hand.y, 32 + 7 * pulse, cue, mix(.31, .65 + .24 * near, clear), 22, 0);
    ring(g, hand.x, hand.y, radius, 4.1, 0x091341, .56);
    ring(g, hand.x, hand.y, radius, 1.55 + .82 * near, cue, 1);
    if (duel(s, d.b.id)) {
      // The side to reach for wears the colour of the racer we can stop.
      const rival = contested ? s.bodies[s.contest.by] : d.b;
      const side = onLeft(s, d.b) ? Math.PI : 0;
      const start = side - 1.16, end = side + 1.16;
      ring(g, hand.x, hand.y, radius + 6, 5.6, 0x131738, .86, start, end, 15);
      ring(g, hand.x, hand.y, radius + 6, 2.6, teamColour(rival.badge), 1, start, end, 15);
    }
    if (arc === "moon") {
      ring(g, hand.x, hand.y, radius + 4, 1.2, 0xffce77, .8, time, time + 4.9);
      glint(g, hand.x, hand.y, 11.5, 0xfff3b0);
    } else glint(g, hand.x, hand.y, arc === "rise" ? 8.5 : 4.2, 0xfffce3);
  }
  const start = stroke(tape, age, nx, ny);
  if (!start) return;
  let px, py;
  const bead = Math.floor((time * 1.6 % 1) * 20) * 2;
  for (let i = 0; i <= 40; i += 2) {
    const q = stroke(tape, age + i, nx, ny);
    if (!q) break;
    const u = hand.x + (q.x - start.x) * scale, v = hand.y - 10 - (q.y - start.y) * scale;
    if (i) {
      g.line(px, py + .6, u, v + .6, 2.6, 0x50351e, .31);
      g.line(px, py, u, v, 1.48, 0xffd57c, 1 - i * .01, 1.15);
    }
    if (i % 10 === 0) g.disc(u, v, 1.4, 0xffeda5, .96, 7);
    if (i === bead) glint(g, u, v, 4.6, 0xffffdf);
    px = u; py = v;
  }
  glint(g, px, py, 3.4, 0xffffda);
}

export function crossing(g, s, v, a, b, time, other, next) {
  if (!s.awake || s.over) return;
  const { moon } = v;
  if (a.dark && inMoon(s, a.b)) {
    ring(g, moon.x, moon.y, moon.r + 3, 1.4, 0xffdb7e, .85, time, time + 4.2, 96);
    // And this is the hand to bring: the first one that comes within reach from here.
    if (next) for (const [w, c] of [[6, 0x121739], [3, 0xfff3a6]]) ring(g, next.p.x, next.p.y, next.k * (1.15 + .12 * Math.sin(time * 8)), w, c, .9, 0, Math.PI * 2, 32);
    return;
  }
  if (!b || tucked(s.finger)) return;
  const good = course(s, b.b) === "moon", grasp = b.joined;
  if (good) {
    // A warm hair goes all the way up to the rim when the pair have the
    // speed. Keeping it means not spending all their speed on a throw.
    const hand = offer(s, v, b), angle = Math.atan2(hand.y - moon.y, hand.x - moon.x);
    const target = { x: moon.x + Math.cos(angle) * moon.r, y: moon.y + Math.sin(angle) * moon.r };
    const u = mix(hand.x, target.x, .5), y = mix(hand.y, target.y, .5);
    const band = grasp ? .85 : .42;
    if (grasp) carried(g, s, v, b.b, time);
    else brush(g, hand, { x: u + 18, y }, target, 1.2, .58, .94, 0xfac267, band, 24);
    glint(g, target.x, target.y, 7.3 + 2 * Math.sin(time * 7), 0xffe18d, band);
    if (grasp) ring(g, moon.x, moon.y, moon.r + 5, .95, 0xffdc71, .8, angle - .8, angle + .8, 54);
  }
  if (grasp) return;
  const hold = s.finger && !s.finger.spent && (!duel(s, b.b.id) || s.finger.aim === b.b.id);
  if (!good) {
    const rival = b.b.badge ? b : other?.b.badge ? other : null;
    if (rival) split(g, s, v, rival);
  }
  reach(g, s, a.hand, offer(s, v, b), b.b, hold);
  if (other && a.second) reach(g, s, a.second, offer(s, v, other), other.b, false);
}

// The way that the two will fly if they only hold on. It runs from between them into the moon, with
// beads that hurry along it. No word is needed: it is there while holding on is right, and gone with the hand.
export function carried(g, s, v, b, time) {
  const p = s.bodies[0], x = p.x + wrap(b.x - p.x) / 2, y = (p.y + b.y) / 2, vx = (p.vx + b.vx) / 2, vy = (p.vy + b.vy) / 2, way = [];
  // It ends where the moon has them, and course in meeting.mjs says that they get there.
  for (let t = 0; t < 4; t += .02) {
    const h = y + (vy - K.gravity * t / 2) * t, u = x + vx * t, height = altitude(s, t / K.step);
    if (h < 0) break; way.push(v.project(u, h)); if (Math.hypot(wrap(u - s.moon), h - height) < K.radius - .5) break;
  }
  const lines = (w, c, a) => { for (let i = 1; i < way.length; i++) g.line(way[i - 1].x, way[i - 1].y, way[i].x, way[i].y, w, c, a); };
  lines(9, 0x121739, .45); lines(5, 0xffd45a, .9);
  for (let i = 0; i < 3; i++) { const q = way[Math.floor((time * 1.4 + i / 3) % 1 * way.length)]; if (q) g.disc(q.x, q.y, 6, 0xfffbe1, 1, 14); }
}

// Two tapered strokes peel away from the rival's palm. Only show them
// if pulling down really would send one chest up and the other down.
function split(g, s, v, d) {
  const path = throwPath(s, d.b);
  if (!path || path.push < 3 || path.red.vy <= 0 || path.rival.vy >= 0) return;
  const hand = offer(s, v, d);
  for (const b of [path.red, path.rival]) {
    const up = b === path.red, colour = teamColour(b.badge ?? 0);
    // Show departure velocity at the wrist. Both future positions may be
    // below that wrist even when Red is already flying back up at release.
    const run = Math.min(98, 48 + Math.abs(b.vy) * 4);
    const tip = {
      x: clamp(hand.x + clamp(7 * b.vx, -.83 * run, .83 * run), 12, v.w - 12),
      y: clamp(hand.y - run * Math.sign(b.vy), 9, v.h - 9),
    };
    const bend = { x: mix(hand.x, tip.x, .5) + (up ? -20 : 20), y: mix(hand.y, tip.y, .5) };
    brush(g, hand, bend, tip, 2, 7, 3.8, 0x121739, .8);
    brush(g, hand, bend, tip, .8, 4.8, 1.9, colour);
    const u = tip.x - bend.x, w = tip.y - bend.y, k = 1 / Math.hypot(u, w);
    for (const side of [-1, 1]) {
      const x = tip.x - k * (14 * u + side * 7 * w), y = tip.y - k * (14 * w - side * 7 * u);
      g.line(x, y, tip.x, tip.y, 3.2, 0x121739, .86, 6);
      g.line(x, y, tip.x, tip.y, 1.5, colour, 1, 4.1);
    }
  }
}

// Red's bead travels the dotted line in the last half-second before
// the wrists meet. Its position tells when to start a sweep, even if
// the hand was lit early by another racer's outstretched arm.
function reach(g, s, p, q, b, hold) {
  if (Math.hypot(q.x - p.x, q.y - p.y) < 12) return;
  const shade = lights[course(s, b)];
  const dx = q.x - p.x, dy = q.y - p.y;
  const steps = clamp(Math.round(Math.hypot(dx, dy) / 10), 3, 28);
  if (hold) brush(g, p, { x: p.x + dx / 2 + 6, y: p.y + dy / 2 + 10 }, q, .82, 1.2, .67, shade, .76);
  const at = approach(s.bodies[0], b, horizon(s, b));
  const bead = proximity(s, b, at);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = p.x + dx * t, y = p.y + dy * t + 20 * t * (1 - t);
    const lit = 1 - smooth(.03, .19, Math.abs(t - bead));
    g.disc(x, y, 1.15 + .38 * t + 1.05 * lit, shade, .55 + .43 * lit, 7);
  }
  if (bead === 1) return;
  const x = p.x + dx * bead, y = p.y + dy * bead + 20 * bead * (1 - bead);
  g.disc(x, y, 5.7, 0x131539, .74, 12);
  g.disc(x, y, 4.2, 0xff6a47, 1, 12);
  g.disc(x, y, 2.45, 0xfff5c9, 1, 10);
}

export function parting(g, s, v, people) {
  const hero = people[0], e = hero.m.parted;
  if (!e || s.over || s.grip) return;
  const age = s.tick - e.tick, partner = people[e.id];
  if (age < 42 && partner) {
    const a = hero.hand, b = partner.hand;
    const split = smooth(0, 32, age), fade = 1 - smooth(19, 42, age);
    if (Math.abs(b.x - a.x) < .84 * v.w) {
      for (const [p, q] of [[a, b], [b, a]]) {
        const t = .48 - split * .42;
        const end = { x: mix(p.x, q.x, t), y: mix(p.y, q.y, t) + 14 * split };
        const c = (p === a) === (e.who === "you") ? 0xff7947 : 0xffdb88;
        brush(g, p, { x: (p.x + end.x) / 2 - 6, y: end.y + 7 }, end, 2.1, 1.4, .68, c, fade);
        glint(g, end.x, end.y, 5.4, c, fade);
      }
    }
  }
  if (!e.lift || s.finger || age >= 78) return;
  const x = v.w / 2 + e.lift[1] - 200, y = e.lift[2];
  const open = smooth(0, 38, age), fade = 1 - smooth(32, 78, age);
  for (const side of [-1, 1]) {
    const angle = side < 0 ? Math.PI : 0;
    const u = x + side * open * 13, h = y + side * open * 9;
    ring(g, u, h, 18 + open * 7, 2.1 - open, side < 0 ? 0xff7b56 : 0xffe799,
      .9 * fade, angle - 1.41, angle + 1.41, 17);
  }
}

function leadingSilk(g, hero, x, y, a) {
  const p = hero.p;
  if (!p || a <= 0) return;
  const dx = x - p.x, dy = y - p.y, distance = Math.hypot(dx, dy);
  if (distance < 29) return;
  const end = { x: x - dx / distance * 17, y: y - dy / distance * 17 };
  const bend = { x: (p.x + end.x) / 2 - 12, y: (p.y + end.y) / 2 + 27 };
  brush(g, p, bend, end, 2.9, 1.3, .6, 0xff653d, a, 14);
  brush(g, p, { x: bend.x + 3, y: bend.y + 4 }, end, .7, .85, .48, 0xffd78c, a, 14);
}

// The dot touches down at zero. Give the player enough time to see the
// starting place, then show the throw at the speed that actually works.
export function lesson(seconds, longitude = 0) {
  const tick = seconds * 120;
  // The first partner sweeps right. Throwing to the left takes a
  // wider, quicker pull across the picture against that same stroke.
  const across = longitude < 0, release = 54;
  const distance = 100 * smooth(0, across ? 20 : 38, tick);
  const bearing = across ? Math.min(56, 23 - 6.2 * longitude) : -1.5 * longitude;
  return {
    down: tick >= 0 && tick < release,
    distance, bearing, across: bearing * distance / 100,
    opacity: smooth(-62, -33, tick) * (1 - smooth(72, 115, tick)),
    press: smooth(-15, 0, tick),
    lift: smooth(release, release + 20, tick),
  };
}

// Are the dots gold now? c is the crest of this swing.
export const ripe = (s, c) => !c.early && s.grip.pull > 1.6 && launch(s).vy > 3;
// When to let go. Only a real pull is worth a sign, and only if waiting for
// the other hand to open would cost height. Not if holding on is right.
export function timing(s) {
  if (!s.grip?.pull || s.over || course(s, s.bodies[s.grip.id]) === "moon") return null;
  const c = crest(s), shown = smooth(.8, 2, s.grip.pull) * smooth(1, 3, c.best - c.last);
  return shown ? { ...c, shown, ripe: ripe(s, c) } : null;
}

// Where letting go now would carry us. The far end climbs with the swing to
// a gold line, as high as this pull can surely give. When it gets there all
// of it turns gold. Whoever waits sees it sink. It stands over the pair,
// for the thumb that has to lift covers the hands. The moon is gold too, so
// that moment is also a change of shape: each point gets a wide dark rim and the
// end a dark plate, a star stands there, and one ring runs out of it.
// Not a solid line, for that one says to hold on. Takes and gives back since
// which tick it has been gold.
export function leap(g, s, v, since = null, calm = false) {
  const now = timing(s); if (!now) return null;
  const p = s.bodies[0], { vx, vy } = launch(s), { shown, ripe } = now, top = Math.max(0, vy) / K.gravity, way = [];
  // It bends at the sides like the divers and the moon, so its end stays in the picture. What would
  // lie behind the world stays at that side, and never jumps to the other one.
  const { project } = pairLens(v, p), far = K.width / 2 - .01;
  for (let i = 2; i <= 22; i++) { const t = top * i / 22; way.push(project(p.x + clamp(vx * t, -far, far), p.y + (vy - K.gravity * t / 2) * t)); }
  const end = way.at(-1), goal = v.project(p.x, now.line).y, shade = ripe ? 0xffd45a : 0xf3ecff, r = ripe ? 15 : 9;
  if (ripe) { since ??= s.tick; g.disc(end.x, end.y, 22, 0x131738, .9 * shown, 24); }
  for (const [more, c, a] of [ripe ? [4.6, 0x131738, .9] : [1.4, 0x131738, .6], [0, shade, 1]]) for (const q of way) g.disc(q.x, q.y, (ripe ? 4.4 : 2.4) + more, c, a * shown, 14);
  for (const side of [-1, 1]) for (const [w, c, a] of [[5, 0x131738, .5], [2.4, 0xffd45a, .95]]) g.line(end.x + side * 16, goal, end.x + side * 48, goal, w, c, a * shown);
  ring(g, end.x, end.y, r, 5.4, 0x131738, .6 * shown); ring(g, end.x, end.y, r, ripe ? 3.8 : 2, shade, shown);
  if (!ripe) return null;
  glint(g, end.x, end.y, 21, 0xfffdf0, shown);
  const u = (s.tick - since) / 30;
  if (!calm && u >= 0 && u < 1) for (const [w, c, a] of [[7, 0x131738, .6], [3.4, 0xfffdf0, 1]]) ring(g, end.x, end.y, 22 + 30 * Math.sqrt(u), w, c, a * (1 - u) * shown, 0, Math.PI * 2, 32);
  return since;
}

// A stationary thumb sees the motion again. Once the player starts a
// real stroke the bead gives way to the path of that finger.
export function gesture(g, s, v, d, time, calm) {
  if (s.over) return;
  const f = s.finger, colour = 0xffe3a4;
  const learning = !s.flight && s.high < 7 && s.catches < 5 && s.tick < 1200;
  const trying = learning && s.grip && s.grip.peak < 1;
  const invite = s.tick - d.m.invite;
  if (!s.awake || trying || learning && !f && invite < 145) {
    const age = trying ? s.tick - d.m.caught : invite - 30;
    const longitude = wrap(s.moon - s.bodies[0].x);
    const cue = lesson(calm ? .31 : s.awake ? age / 120 : ((time + .27) % 1.98) - .55, longitude);
    const { distance, lift, press, across, bearing } = cue;
    const fade = cue.opacity * (trying ? 1 - s.grip.peak : 1);
    const offset = Math.min(48, v.h * .061) * 1.46 - 20;
    const x = v.w / 2 + (v.side < 0 ? -offset - 44 : offset), y = v.h * .641, run = 100;
    const r = 15 - press * 5 + lift * 14, hand = y + distance;
    if (!s.awake) leadingSilk(g, d, x + across, hand, .89 * fade);
    g.disc(x + across, hand, 29, 0x162247, .46 * fade, 20, 0);
    g.disc(x + across, hand, 22, colour, (cue.down ? .54 : .24) * fade, 20, 0);
    if (distance > .5) g.line(x, y, x + across, hand, 1.1, colour, fade * .65, 1.7);
    for (const side of [-1, 1]) {
      g.line(x + bearing * .95 + 4.7 * side, y + run - 4 - .047 * bearing * side,
        x + bearing, y + run + .5, 1.3, colour, .81 * fade);
    }
    for (let i = 1; i < 7; i++) g.disc(x + bearing * i / 7, y + run * i / 7, 1.1, colour, .68 * fade, 6);
    ring(g, x + across, hand, r, 1.7, colour, fade);
    g.disc(x + across, hand, 5 + 2 * press, 0xff593b, fade * (1 - lift), 14);
    g.disc(x + across, hand, 2.6 + 1.25 * press, 0xfff3cc, fade * (1 - lift), 14);
    if (!s.awake) return;
  }
  if (!f) return;
  const x = v.w / 2 + f.x - 200, sx = v.w / 2 + f.sx - 200;
  // Their fingers opened first. In older races our next action is to lift,
  // even when we have not moved. Put that motion just outside the hiding
  // thumb. Since then a thumb that moves reaches again, so only one that
  // goes on lying there is asked to lift for a while.
  const moves = s.shared >= 3, ticks = s.tick - d.m.released - (moves ? 60 : 0);
  if (f.spent && !s.grip && (!moves || ticks >= 0 && ticks < (learning ? 240 : 73))) {
    if (ticks >= (learning ? 240 : 73)) return;
    const t = calm ? .45 : (ticks % 80) / 80;
    const r = 24 + t * 24, a = .95 * (1 - smooth(.3, .95, t));
    for (const side of [-1, 1]) {
      const start = side < 0 ? Math.PI : 0;
      ring(g, x + side * t * 10, f.y, r, 1.9, colour, a, start - 1.17, start + 1.17);
    }
    return;
  }
  const reach = Math.hypot(f.x - f.sx, f.y - f.sy);
  if (s.catches < 4) leadingSilk(g, d, x, f.y, s.grip ? .63 : .41);
  const tint = tucked(f) ? 0xa8f2f4 : colour;
  if (reach > 8) {
    g.line(sx, f.sy, x, f.y, 1.7, tint, .37, 1);
    ring(g, sx, f.sy, 4, .91, tint, .72);
  }
  const size = 17.5 + 4.5 * (s.grip?.effort ?? 0);
  ring(g, x, f.y, size, 1.2, tint, .63);
  ring(g, x, f.y, size + 3.1, 1.5, tint, .85, -Math.PI / 2,
    Math.PI * (Math.min(1, reach / 100) * 2 - .5));
}
