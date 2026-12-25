// A heavy ball chases a small sun down a half-pipe. The sun is the only light there is. It rolls
// slower than you, so you always catch it, and where you strike it decides the way it swings:
// hit its left side and it climbs the right wall. Send it through the rings and it burns
// brighter, and the brighter it burns the further you get. That is the whole score. Let it slip past and it loses some of its light. When it is out, so are you.
import { Math } from "../kit/maths.mjs";
import { STEP, clamp } from "../kit/run.mjs";

// Metres. x is right, y is up from the middle of the pipe, z is how far down it.
export const PIPE = 6, YOU = .95, SUN = .85, RIM = 1.95, WALL = 1.5;
export const RY = PIPE - YOU, RS = PIPE - SUN;
const TOUCH = YOU + SUN, PULL = 26, GAP = 52, FIRST = 58;
export const angle = b => Math.atan2(b.x, -b.y);
export const spot = (a, r) => ({ x: Math.sin(a) * r, y: -Math.cos(a) * r });
export const pace = s => s.k.pace * (1 + Math.min(.6, s.t / 260));
// The wall the thumb is asking for: the middle of the screen is the floor.
export const wants = x => clamp((x - 200) / 160, -1, 1) * WALL;

// ---- Motion. The guide line and the simulated players use the same steps as the match. ----
// You: the wall you ask for pulls you to it, and your weight carries you a little past.
// Pushing the thumb up from where it landed leans you forward and down holds you back, so when you
// meet the sun, and how hard, are yours to choose. A thumb that only goes sideways never needs it.
export const drive = i => !i.down ? 0 : clamp((Math.abs(i.sy - i.y) - 16) / 90, 0, 1) * Math.sign(i.sy - i.y);
export function roll(you, want, push, V, k, dt) { you.v += (V * (1 + push * (push > 0 ? .4 : .72)) - you.v) * 4.5 * dt; you.z += you.v * dt; you.va += ((want - you.a) * k.grip - you.va * k.drag) * dt; you.a += you.va * dt; }
// The sun is only ever held by the wall behind it, so past the rim it flies.
export function swing(b, V, dt) {
  b.vy -= PULL * dt; b.vz += (V * .56 - b.vz) * 1.05 * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const r = Math.hypot(b.x, b.y), a = Math.atan2(b.x, -b.y); b.air = r < RS - .12 || Math.abs(a) > RIM;
  if (r > RS && Math.abs(a) <= RIM) {
    const nx = b.x / r, ny = b.y / r, out = b.vx * nx + b.vy * ny; b.x = nx * RS; b.y = ny * RS;
    if (out > 0) { const back = out > 5 ? 1.22 : 1; b.vx -= nx * out * back; b.vy -= ny * out * back; }
    const rub = 1 - .22 * dt; b.vx *= rub; b.vy *= rub;
  }
  // Nothing thrown over the rim lands outside it.
  const side = RS * .9; if (b.y > 1.5 && Math.abs(b.x) > side) { b.x = Math.sign(b.x) * side; b.vx = -b.vx * .5; }
}
// The sun swings like a pendulum, so an eye that follows it is always behind, and somebody who
// tried hardest used to miss most: holding still lasted longer. So just before they meet your
// ball leans to where the sun will be. The thumb still says which side of it you hit, and an aim
// that would have hit is left alone. The help is earned by following: `trust` is how much of what
// the thumb did in the last seconds brought it nearer to the sun. A jump past it gains nothing. A thumb that rests or sways without
// looking gets none, or it would live off the help. From 0 to 1.
const SWING = Math.sqrt(PULL / RS), AID = { time: .6, hits: .3, far: 2.4, fade: .4, keep: 3, least: .8, from: .05, full: .2 };
export function follow(f, want, b, dt) {
  const moved = want - f.want, at = angle(b), keep = 1 - dt / AID.keep; f.all = f.all * keep + Math.abs(moved); f.to = f.to * keep + Math.abs(at - f.want) - Math.abs(at - want); f.want = want;
  return f.all < AID.least ? 0 : clamp((f.to / f.all - AID.from) / (AID.full - AID.from), 0, 1);
}
export function aid(you, b, want, trust) {
  const close = you.v - b.vz, t = (b.z - you.z - 1) / close; if (!trust || b.air || !(close > 0) || t < 0 || t > AID.time) return want;
  const a = angle(b), va = (b.vx * Math.cos(a) + b.vy * Math.sin(a)) / RS, there = a * Math.cos(SWING * t) + va / SWING * Math.sin(SWING * t), d = want - there, off = Math.abs(d);
  return off < AID.hits || off > AID.far ? want : want + (there + Math.sign(d) * AID.hits - want) * trust * Math.min(1, (AID.far - off) / AID.fade);
}
export function meets(you, b) { const at = spot(you.a, RY); return Math.hypot(b.x - at.x, b.y - at.y, b.z - you.z) < TOUCH && b.z > you.z && b.vz < you.v; }
// The same meeting always gives the same answer: where you touch it turns it, how fast you close on
// it drives it, and your own swing goes with it.
export function strike(you, b, V, k) {
  const a = angle(b), off = clamp((a - you.a) * RS / TOUCH, -1, 1), tx = Math.cos(a), ty = Math.sin(a);
  const force = clamp((you.v - b.vz) / (V * .44), .35, 2.2), was = b.vx * tx + b.vy * ty, side = clamp(was * .25 + off * k.side * (.45 + .55 * force) + you.va * RY * k.carry, -20, 20);
  b.vx = tx * side; b.vy = ty * side; b.vz = you.v + V * k.kick * force * (1 - .25 * Math.abs(off));
  return { off, side, force };
}
// What happens if the thumb stays where it is: the way to the strike, then the way after it.
export function ahead(s, want, push = 0, after = 1.5, dt = STEP * 2) {
  const V = pace(s), you = { ...s.you }, b = { ...s.sun }, line = []; let hit = null;
  for (let t = 0; t < 1.6; t += dt) {
    roll(you, aid(you, b, want, s.trust), push, V, s.k, dt); swing(b, V, dt);
    if (meets(you, b)) { hit = { t, z: b.z, ...strike(you, b, V, s.k) }; break; }
    if (b.z < you.z - 1.5) return { hit: null, line };
  }
  if (hit) for (let t = 0; t < after; t += dt) { line.push({ x: b.x, y: b.y, z: b.z }); swing(b, V, dt); }
  return { hit, line };
}
export const through = (ring, b) => { const c = spot(ring.a, RS); return Math.hypot(b.x - c.x, b.y - c.y) < ring.r; };

// ---- The way ahead ----
// One wide ring, and from the third row a small gold one on another wall. Each row is on the
// other side from the last more often than not, so a row is always worth planning for.
function grow(s) {
  while (s.next < s.you.z + 210) {
    const n = s.rows++, hard = Math.min(1, n / 28), far = .35 + .85 * Math.min(1, .3 + n / 12), way = s.r() < .72 ? -s.way : s.way; s.way = way;
    const a = n ? way * s.r.in(.3, far) : 0, row = { z: s.next, n, done: false, rings: [{ a, r: 1.75 - .35 * hard, gold: false }] };
    if (n > 2 && s.r() < .62) { const b = -way * s.r.in(.75, 1.45); row.rings.push({ a: b, r: 1.3 - .15 * hard, gold: true }); }
    s.row.push(row); s.next += GAP;
  }
  while (s.row.length && s.row[0].z < s.you.z - 14) s.row.shift();
}
const serve = (s, first) => { const { you } = s, a = first ? 0 : s.r.in(-.5, .5), at = spot(a, RS); s.sun = { x: at.x, y: at.y + (first ? 0 : 3), z: you.z + (first ? 9 : 11), vx: 0, vy: 0, vz: first ? you.v * .56 : you.v * 1.2, air: false }; };

export default {
  id: "sun", edition: 2, name: "Little Sun", kin: "3D", how: "Slide to roll up the walls. Hit the sun through the rings.", tip: "Push up to hit harder. If it gets past you, pull back and wait for it.", tint: "#ff9a3d",
  space: true, music: { bpm: 104, root: -3 },
  tune: { pace: [27, 15, 40], grip: [62, 20, 160], drag: [8.6, 2, 24], side: [15, 5, 24], carry: [.34, 0, 1], kick: [.8, .4, 1.8], drain: [.034, .01, .1] },
  unseen: ["way", "next"],
  begin(s) {
    Object.assign(s, { you: { a: 0, va: 0, z: 0, v: s.k.pace }, light: 1, warm: 0, hits: 0, rows: 0, way: s.r() < .5 ? -1 : 1, next: FIRST, row: [], sun: null, lost: 0, saves: 0, behind: false, want: 0, push: 0, trust: 0, follow: { want: 0, all: 0, to: 0 }, hitAt: -9, meter: 1 });
    serve(s, true); grow(s);
  },
  step(s, i, dt) {
    const { you, sun: b, k } = s; const V = pace(s); s.want = i.down ? wants(i.x) : 0; s.push = drive(i);
    s.trust = follow(s.follow, s.want, b, dt); roll(you, aid(you, b, s.want, s.trust), s.push, V, k, dt); const z0 = b.z, high = b.air; swing(b, V, dt);
    if (high && !b.air) s.emit("land", { a: angle(b) });
    if (meets(you, b)) {
      const { off, side, force } = strike(you, b, V, k); s.hits++; s.hitAt = s.t; if (s.behind) { s.behind = false; s.saves++; s.light = Math.min(1, s.light + .06); s.emit("saved", { a: angle(b) }); } s.emit("strike", { off, side, p: clamp(force * .4 + Math.abs(side) / 32, 0, 1), a: angle(b), n: s.warm });
    }
    for (const row of s.row) if (!row.done && z0 < row.z && b.z >= row.z) {
      row.done = true; const ring = row.rings.find(q => through(q, b));
      if (ring) { ring.hit = true; s.warm++; s.light = Math.min(1, s.light + (ring.gold ? .2 : .15)); s.emit("ring", { gold: ring.gold, n: s.warm, a: ring.a, z: row.z }); }
      else s.warm = 0;
    }
    // It got past you. Hold back and it will roll round you: that is not lost yet.
    if (b.z < you.z - 1.2 && !s.behind) { s.behind = true; s.warm = 0; s.emit("past", { a: angle(b) }); }
    if (b.z < you.z) { const at = spot(you.a, RY), d = Math.hypot(b.x - at.x, b.y - at.y, b.z - you.z); if (d < TOUCH && b.vz > you.v) { const a = angle(b), way = a < you.a ? -1 : 1; b.vx += Math.cos(a) * way * 70 * dt; b.vy += Math.sin(a) * way * 70 * dt; } }
  // The first slips are cheap: nobody should lose a run they have not begun to understand.
    if (b.z < you.z - 7) { s.lost++; s.light -= Math.min(.3, .1 + s.t * .005); s.warm = 0; s.behind = false; s.emit("slip", { a: angle(b) }); serve(s, false); }
    s.light -= (k.drain + .00042 * s.t) * dt; s.heat = clamp(.15 + s.warm * .11, 0, 1); s.meter = clamp(s.light, 0, 1); s.score = Math.floor(you.z); s.note = "metres";
    grow(s); if (s.light <= 0) s.end(s.lost ? "The sun went out. It slipped past you " + (s.lost > 1 ? s.lost + " times." : "once.") : "The sun burned out.");
  },
  // Pushing and pulling is what a good run is made of, and nothing in the picture says it can be done.
  cue(s, plays) {
    if (s.behind && s.saves < 3 && s.sun.z < s.you.z) return "Pull back! Let it catch up.";
    if (plays < 6 && s.light < .32) return "The sun is going out! Rings light it up.";
    if (plays < 3 && s.warm === 1 && s.t < 30) return "Every ring keeps the sun burning.";
    if (plays < 6 && Math.abs(s.push) < .1 && !s.behind && s.hits > 2 && s.t % 16 > 9 && s.t % 16 < 12 && s.t < 48) return "Push up to hit harder.";
  },
  // The picture is space/sun.mjs. This plain one is only a map: the walls laid flat, for a tool with no 3D.
  draw(g, s) { g.fillStyle = "#100e1c"; g.fillRect(-60, -60, 520, s.H + 120); const put = (a, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(200 + a * 85, 640 - (z - s.you.z) * 6, r, 0, 7); g.fill(); }; for (const row of s.row) for (const q of row.rings) put(q.a, row.z, q.r * 15, q.hit ? "#fff" : q.gold ? "#ffc23d" : "#8a7bd0"); put(angle(s.sun), s.sun.z, 13, "#ff9a3d"); put(s.you.a, s.you.z, 14, "#cfd6ff"); },
  air: s => ({ light: clamp(s.light, 0, 1), speed: clamp(s.you.v / 40, 0, 1), lean: clamp(s.you.va / 6, -1, 1) }),
  fx: {
    strike(k, e) { k.sound("blow", e.p, Math.sin(e.a) * .7); k.shake(2 + e.p * 6); k.buzz(8 + Math.round(e.p * 16)); },
    ring(k, e, s) { k.sound("ring", e.n - 1 + (e.gold ? 2 : 0), Math.sin(e.a) * .8, e.z - s.you.z, e.gold); k.buzz(...(e.gold ? [10, 40, 18] : [10])); },
    land(k, e, s) { k.sound("land", Math.sin(e.a) * .8, s.sun.z - s.you.z); },
    past(k, e) { k.sound("past", Math.sin(e.a) * .8); }, saved(k, e) { k.sound("ring", 6, Math.sin(e.a) * .8, 0, true); k.buzz(12, 30, 12); },
    slip(k) { k.sound("slip"); k.shake(12); k.buzz(60); },
  },
  // The best a thumb can do without looking, from a search over some hundreds of holds and sways.
  tricks: Object.fromEntries([["hold a little left and push", 170, 0, 1, 66], ["hold a little right and push", 215, 0, 1, 66], ["sway and push", 200, 70, 200, 66], ["sway quickly and push hard", 200, 70, 100, 106], ["sway on one side and push hard", 170, 70, 100, 106], ["rest, and tap the edge now and then", 170, -1, 1, 90]].map(([name, x, wide, slow, up]) => [name, (s, m) => ({ down: true, x: wide < 0 ? (m.n % 480 < 24 ? 390 : x) : x + wide * Math.sin(m.n / slow), y: m.n < 3 ? 560 : 560 - up })])),
  // Sees the pipe as it was a fifth of a second ago, thinks a few times a second, and its thumb slips.
  bot(s, m) {
    m.past ??= []; m.past.push({ t: s.t, you: { ...s.you }, sun: { ...s.sun } }); while (m.past.length > 2 && m.past[1].t < s.t - .2) m.past.shift();
    if (m.x == null) m.x = m.aim = 200;
    if (s.t >= (m.at ?? 0)) {
      m.at = s.t + .1 + (1 - m.skill) * .25; const old = m.past[0], seen = { ...s, k: s.k, you: { ...old.you }, sun: { ...old.sun } }, thumb = wants(m.x), V = pace(s);
      for (let t = old.t; t < s.t; t += STEP * 2) { roll(seen.you, aid(seen.you, seen.sun, thumb, s.trust), s.push, V, s.k, STEP * 2); swing(seen.sun, V, STEP * 2); }
      let best = null; const many = Math.round(5 + m.skill * 16);
      for (let n = 0; n < many; n++) for (const push of m.skill > .5 && !m.plain ? [0, .8, -.5] : [0]) {
        const x = 30 + 340 * n / (many - 1), { hit, line } = ahead(seen, wants(x), push, 2.1); if (!hit) continue;
        let value = -Math.abs(hit.off) * .1 - Math.abs(push) * .15 - hit.t * .05; for (const row of s.row) { const at = line.findIndex(p => p.z >= row.z); if (at < 1) continue; for (const q of row.rings) { const c = spot(q.a, RS), d = Math.hypot(line[at].x - c.x, line[at].y - c.y) / q.r; value += d < 1 ? (q.gold ? 2 : 1.5) - d * .6 : 0; } break; }
        if (!best || value > best.value) best = { value, x, push };
      }
      m.push = best ? best.push : seen.sun.z < seen.you.z ? -1 : 0; m.aim = (best ? best.x : 200 + angle(seen.sun) / WALL * 160) + m.r.in(-1, 1) * (6 + (1 - m.skill) * 60);
    }
    m.x += (m.aim - m.x) * .14; m.y = (m.y ?? 560) + (560 - (m.push ?? 0) * 106 - (m.y ?? 560)) * .14; return { down: true, x: clamp(m.x, 6, 394), y: m.y };
  },
};
