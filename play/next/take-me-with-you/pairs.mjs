import { clamp, mix } from "../../kit/run.mjs";
import { brush, glint } from "./brush.mjs";
import { aim, paintDiver, pose, thread } from "./divers.mjs";
import { pairLens, smooth } from "./lens.mjs";
import { wrap } from "./meeting.mjs";
import { race, teamColour } from "./moon.mjs";
import { offer } from "./signals.mjs";

// The hands that decide the race may meet far away or down behind the
// swell. Bring that pair forward and above the water until Red is close
// enough to touch them. There they are back at their true place.
export function forward(s, v, p, b, project, shown = 1) {
  const x = p.x + wrap(b.x - p.x) / 2, y = (p.y + b.y) / 2, me = s.bodies[0];
  const far = shown * smooth(2.5, 5, Math.hypot(wrap(x - me.x), y - me.y));
  if (!far) return project;
  const c = project(x, y), size = 1 + far * Math.max(0, .66 * v.scale / c.k - 1), k = c.k * size;
  const ends = [project(p.x, p.y), project(b.x, b.y)].map(q => (q.y - c.y) * size);
  const top = 84 - Math.min(...ends) + 1.1 * k;
  const low = Math.min(v.horizon, v.water) - Math.max(...ends) - 1.1 * k;
  const side = Math.min(v.w / 2, 1.7 * k);
  const to = { x: mix(c.x, clamp(c.x, side, v.w - side), far), y: mix(c.y, Math.min(Math.max(c.y, top), low), far) };
  return (u, w) => {
    const q = project(u, w);
    return { x: to.x + (q.x - c.x) * size, y: to.y + (q.y - c.y) * size, k: q.k * size };
  };
}

// Every body has one pose, even if the player grabs another racer.
export function arrange(s, v, dancers, time) {
  const front = s.winner === 1 ? { ...v, bow: 0 } : v;
  const views = [], intents = [], miss = dancers[0].contest;
  for (const r of s.crew) {
    const p = s.bodies[r.id];
    if (r.plan) intents[r.id] = r.plan.id;
    if (s.contest?.goal && s.contest.by === r.id && !s.over) {
      // Even when Red is still holding somebody, keep both incoming
      // hands on the same side of the horizon as their thread.
      const b = s.bodies[s.contest.id], lens = pairLens(v, p, b);
      const shown = smooth(s.contest.since, s.contest.since + 24, s.tick);
      views[p.id] = views[b.id] = { ...v, project: forward(s, v, p, b, lens.project, shown) };
      if (b.id !== s.focus && b.id !== s.other) intents[b.id] = r.id;
      continue;
    }
    if (miss?.kind === "steal" && miss.by === r.id && s.tick < miss.until && p.link == null) {
      intents[r.id] = miss.id;
    }
    if (!r.grip && (p.link != null || s.focus === p.id || s.other === p.id)) continue;
    const b = r.grip && s.bodies[r.grip.id], lens = pairLens(v, p, b);
    const bow = s.champion === r.id ? v.bow : 0;
    // After the winning catch the pair goes back to its place in the sky.
    const won = b && miss?.goal && miss.kind === "taken" && miss.by === r.id && miss.id === b.id;
    const shown = won ? (1 - smooth(20, 84, s.tick - miss.tick)) * (1 - bow) : 0;
    const project = shown ? forward(s, v, p, b, lens.project, shown) : lens.project;
    const opacity = mix(lens.opacity, 1, shown);
    const view = { ...v, lead: r.id, bow, opacity, project(x, y) {
      const q = project(x, y);
      q.k *= mix(.85, 1, bow);
      return q;
    } };
    views[p.id] = view;
    if (b) views[b.id] = view;
  }
  const people = dancers.map((m, i) => {
    const view = views[i] ?? front;
    const d = pose(s, view, m, time);
    d.opacity = view.opacity ?? 1;
    return d;
  });
  for (const d of people) {
    const id = d.b.id, to = intents[id];
    d.reaching = to != null;
    const partner = d.b.link ?? to ?? (id ? 0 : s.focus);
    aim(s, d, people[partner], d.hero ? people[s.other] : null);
  }
  return people;
}

const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function keepClear(s, v, people) {
  const points = [];
  for (const i of [0, s.focus, s.other]) {
    const d = people[i];
    if (!d) continue;
    const dx = d.hip.x - d.p.x, dy = d.hip.y - d.p.y;
    points.push(d.p, d.hip, d.hand,
      { x: d.p.x + 2.57 * dx, y: d.p.y + 2.57 * dy },
      { x: d.p.x - .72 * dx, y: d.p.y - .72 * dy });
    if (i && !s.grip) points.push(offer(s, v, d));
  }
  return d => {
    let distance = Infinity;
    for (const q of points) distance = Math.min(distance, gap(q, d.p), gap(q, d.hip), gap(q, d.hand));
    return smooth(.24, 1.05, distance / Math.min(v.scale, 50));
  };
}

// The glint arrives at the open ring on the tick the other arm closes.
// It stops just shy of the ring so there is only one target to press.
function reach(g, start, hand, colour, age) {
  const dx = hand.x - start.x, dy = hand.y - start.y;
  const distance = Math.hypot(dx, dy) || 1;
  const span = Math.max(0, 1 - 17 / distance);
  const along = f => ({ x: start.x + span * f * dx, y: start.y + span * f * dy + 25 * f * (1 - f) });
  const finish = along(1), bend = { x: start.x + span * dx / 2, y: start.y + span * dy / 2 + 12.5 };
  brush(g, start, bend, finish, 6, 5.4, 3.2, 0x101633, .88);
  brush(g, start, bend, finish, 1.6, 1.25, .84, colour, .61);
  const a = .33 + .67 * age, end = along(a);
  const mid = { x: mix(start.x, bend.x, a), y: mix(start.y, bend.y, a) };
  brush(g, start, mid, end, 3.35, 2.76, 2, colour);
  g.disc(end.x, end.y, 5, 0x101633, .77, 11);
  glint(g, end.x, end.y, 8 + 4 * age, colour);
  glint(g, end.x, end.y, 3.8, 0xfffbea);
}

// The colour that runs along the closing arm continues to the rim.
// Two crescents spread from the landing point and meet as the hand shuts.
function lastThread(g, { moon, horizon }, hand, colour, age, snap = 0) {
  const angle = Math.atan2(hand.y - moon.y, hand.x - moon.x);
  const u = Math.cos(angle), v = Math.sin(angle);
  const end = { x: mix(moon.x + u * moon.r, hand.x, snap), y: mix(moon.y + v * moon.r, hand.y, snap) };
  const curl = (27 + 94 * snap) * (1 - snap);
  const bend = { x: mix(hand.x, end.x, .5) - curl * v, y: mix(hand.y, end.y, .5) + curl * u };
  brush(g, hand, bend, end, 7.4, 5, 6, 0x100e32, .88, 20);
  brush(g, hand, bend, end, 3.4, 2.6, 3.1, colour, 1, 20);
  const half = mix(.4, Math.PI, age) * (1 - snap);
  const start = angle - half, stop = angle + half;
  // From above the moon the lower rim disappears into the water.
  let x, y;
  for (let i = 0; i <= 78; i++) {
    const a = mix(start, stop, i / 78);
    const px = moon.x + Math.cos(a) * (moon.r + 2), py = moon.y + Math.sin(a) * (moon.r + 2);
    const light = 1 - smooth(horizon - 14, horizon + 8, py);
    if (i && light) {
      g.line(x, y, px, py, 7.3, 0x170e31, .82 * light);
      g.line(x, y, px, py, 3.8, colour, light);
    }
    if (!i || i === 78) {
      glint(g, px, py, 10, colour, light);
      glint(g, px, py, 6, 0xfff9df, light);
    }
    x = px; y = py;
  }
  g.disc(end.x, end.y, 22, colour, .88, 16, 0);
  glint(g, end.x, end.y, 12.5, 0xfffbea);
}

function knot(g, a, b, colour) {
  const hand = a.hand;
  for (const d of [a, b]) {
    g.line(d.p.x, d.p.y, hand.x, hand.y, 4.8, 0x141032, .82, 3);
    g.line(d.p.x, d.p.y, hand.x, hand.y, d === a ? 3 : 2, colour, .88, 1.75);
  }
  brush(g, a.p, { x: hand.x, y: hand.y + 8 }, b.p, 1.15, 2, 1, colour, .87, 10);
  g.disc(hand.x, hand.y, 3.15, 0x161331, .8, 7);
  glint(g, hand.x, hand.y, 5.3, colour);
}

export function rivals(g, s, v, people, time, back = 1) {
  const clear = keepClear(s, v, people), fade = 1 - smooth(0, .55, v.bow);
  race(g, s, v, people[0].p, people[s.crew[0].id].p, time);
  for (let i = s.crew.length - 1; i >= 0; i--) {
    const r = s.crew[i], a = people[r.id], b = r.grip && people[r.grip.id];
    // Whoever races stands in a glow of their colour, also where the rest of them is faint.
    if (s.champion !== r.id) { g.alpha(a.opacity * fade); g.disc(a.p.x, a.p.y, 1.3 * a.k, teamColour(a.b.badge), .62, 24, 0); }
    if (a.b.link != null && !b || a.b.id === s.focus || a.b.id === s.other) continue;
    const won = s.champion === r.id;
    const opaque = won ? mix(a.opacity, 1, v.bow) : a.opacity * fade * back;
    if (opaque <= .005) continue;
    const near = clear(a);
    const alpha = won ? 1 : s.contest?.by === r.id ? .75 + .25 * near : .28 + .71 * near;
    if (b) {
      g.alpha(opaque * (won ? 1 : .18 + .59 * clear(b)));
      paintDiver(g, b, time, !s.awake);
    }
    g.alpha(opaque * alpha);
    paintDiver(g, a, time, !s.awake);
    if (b) {
      if (won) thread(g, a, b, r.grip);
      else knot(g, a, b, teamColour(a.b.badge));
    }
  }
  g.alpha(1);
  const t = s.contest;
  if (t && !s.over) {
    const a = people[t.by], b = people[t.id];
    const age = smooth(t.since, t.at, s.tick);
    const lit = s.focus === t.id || s.other === t.id;
    const hand = lit ? offer(s, v, b) : b.hand, colour = teamColour(a.b.badge);
    if (t.goal) {
      if (!lit) paintDiver(g, b, time, false);
      lastThread(g, v, hand, colour, age);
      if (!lit) glint(g, hand.x, hand.y, 11, colour);
    }
    reach(g, a.hand, hand, colour, age);
  }
  const save = people[0].m.save;
  if (save && s.grip?.id === save.id && !s.over && !t?.goal && s.tick - save.tick < 39) {
    const snap = smooth(0, 39, s.tick - save.tick);
    g.alpha(1 - snap);
    lastThread(g, v, people[0].hand, teamColour(people[save.by].b.badge), smooth(0, save.duration, save.age), snap);
    g.alpha(1);
  }
  // On a steal the broken line curls back to the hand that lost it.
  // Draw behind Red so even a close pass leaves the coat in full view.
  const cut = people[0].m.contest;
  if (cut?.kind === "taken" && cut.goal && !s.over && !t?.goal && s.tick - cut.tick < 84) {
    const pair = people[cut.by];
    g.alpha(1 - smooth(20, 84, s.tick - cut.tick));
    lastThread(g, v, pair.hand, teamColour(pair.b.badge), 1);
    g.alpha(1);
  }
  if (cut?.kind === "steal" && !s.over && s.tick - cut.tick < 66) {
    const missed = people[cut.by], knot = people[cut.id];
    if (!knot) return;
    const a = missed.hand, b = knot.hand, colour = teamColour(missed.b.badge);
    const fly = smooth(0, 62, s.tick - cut.tick);
    if (Math.abs(b.x - a.x) > v.w * .84) return;
    const tip = { x: mix(b.x, a.x, fly), y: mix(b.y, a.y, fly) - 116 * fly * (1 - fly) };
    const bend = { x: mix(a.x, tip.x, .5), y: mix(a.y, tip.y, .5) + 8 + 47 * fly };
    brush(g, a, bend, tip, 5.4, 4, 2.3, 0x091334, .74 * (1 - fly));
    brush(g, a, bend, tip, 2.8, 2.2, 1, colour, 1 - fly);
    glint(g, tip.x, tip.y, 12 * (1 - fly), colour);
    glint(g, a.x, a.y, 13 * Math.sin(fly * Math.PI), 0xffedd0);
  }
}

// The spent thread snaps at the clasp. Sparks fall towards the other
// route, wherever that hand is now. It still has to be caught.
export function exchange(g, s, v, people) {
  const e = people[0].m.contest;
  if (!e || s.over || s.tick - e.tick > 64) return;
  const d = people[e.id], winner = e.kind === "taken" ? e.by : 0;
  if (!d) return;
  const colour = winner ? teamColour(people[winner].b.badge) : 0xff6438;
  const hand = d.b.link === winner ? d.hand : d.p;
  const t = s.tick - e.tick, f = smooth(0, 36, t), a = 1 - f;
  if (a) {
    g.disc(hand.x, hand.y, 24 * a + 5, colour, .72 * a, 21, 0);
    glint(g, hand.x, hand.y, 16 * a, 0xffedb6);
    for (let j = 0; j < 7; j++) {
      const angle = 1.21 + j * .86, dx = Math.cos(angle), dy = Math.sin(angle), p = 9 + 30 * f;
      g.line(hand.x + p * dx, hand.y + p * dy, hand.x + (p + 14 * a) * dx, hand.y + (p + 14 * a) * dy,
        2.45 * a, colour, .95 * a, .2);
    }
  }
  if (s.escape?.id !== e.next || !e.next || s.grip || s.focus !== e.next) return;
  const next = offer(s, v, people[e.next]);
  for (let j = 0; j < 6; j++) {
    const t0 = t - 3 * j;
    if (t0 < 0 || t0 > 44) continue;
    const f = smooth(0, 44, t0);
    const x = mix(hand.x, next.x, f), y = mix(hand.y, next.y, f) + 66 * f * (1 - f);
    glint(g, x, y, 6.75 - j * .81, 0xf6ffde, .92);
  }
}
