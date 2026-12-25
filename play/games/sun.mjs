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
export function roll(you, want, k, dt) { you.va += ((want - you.a) * k.grip - you.va * k.drag) * dt; you.a += you.va * dt; }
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
export function meets(you, b) { const at = spot(you.a, RY); return Math.hypot(b.x - at.x, b.y - at.y, b.z - you.z) < TOUCH && b.vz < you.v; }
export function strike(you, b, k) {
  const a = angle(b), off = clamp((a - you.a) * RS / TOUCH, -1, 1), tx = Math.cos(a), ty = Math.sin(a);
  const was = b.vx * tx + b.vy * ty, side = clamp(was * .25 + off * k.side + you.va * RY * k.carry, -19, 19);
  b.vx = tx * side; b.vy = ty * side; b.vz = you.v * (1 + k.kick * (1 - .25 * Math.abs(off)));
  return { off, side };
}
// What happens if the thumb stays where it is: the way to the strike, then the way after it.
export function ahead(s, want, after = 1.5, dt = STEP * 2) {
  const you = { ...s.you }, b = { ...s.sun }, line = []; let hit = null;
  for (let t = 0; t < 1.6; t += dt) {
    roll(you, want, s.k, dt); you.z += you.v * dt; swing(b, you.v, dt);
    if (meets(you, b)) { hit = { t, z: b.z, ...strike(you, b, s.k) }; break; }
    if (b.z < you.z - 1.5) return { hit: null, line };
  }
  if (hit) for (let t = 0; t < after; t += dt) { line.push({ x: b.x, y: b.y, z: b.z }); swing(b, you.v, dt); }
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
  id: "sun", name: "Little Sun", kin: "3D", how: "Slide to roll up the walls. Hit the sun through the rings.", tip: "Hit its left side and it swings up the right wall.", tint: "#ff9a3d",
  space: true, music: { bpm: 104, root: -3 },
  tune: { pace: [25, 15, 40], grip: [62, 20, 160], drag: [8.6, 2, 24], side: [13, 5, 24], carry: [.34, 0, 1], kick: [.95, .4, 1.8], drain: [.03, .01, .1] },
  unseen: ["way", "next"],
  begin(s) {
    Object.assign(s, { you: { a: 0, va: 0, z: 0, v: s.k.pace }, light: 1, chain: 0, hits: 0, rows: 0, way: s.r() < .5 ? -1 : 1, next: FIRST, row: [], sun: null, lost: 0, hitAt: -9, meter: 1 });
    serve(s, true); grow(s);
  },
  step(s, i, dt) {
    const { you, sun: b, k } = s; s.want = i.down ? wants(i.x) : 0; you.v = pace(s);
    roll(you, s.want, k, dt); you.z += you.v * dt; const z0 = b.z, high = b.air; swing(b, you.v, dt);
    if (high && !b.air) s.emit("land", { a: angle(b) });
    if (meets(you, b)) {
      const { off, side } = strike(you, b, k); s.hits++; s.hitAt = s.t; s.emit("strike", { off, side, p: Math.min(1, Math.abs(side) / 16), a: angle(b), n: s.chain });
    }
    for (const row of s.row) if (!row.done && z0 < row.z && b.z >= row.z) {
      row.done = true; const ring = row.rings.find(q => through(q, b));
      if (ring) { ring.hit = true; s.chain++; s.light = Math.min(1, s.light + (ring.gold ? .2 : .15)); s.emit("ring", { gold: ring.gold, n: s.chain, a: ring.a, z: row.z }); }
      else { if (s.chain > 1) s.emit("broke", { n: s.chain }); s.chain = 0; }
    }
    if (b.z < you.z - 3.2) { s.lost++; s.light -= .3; s.chain = 0; s.emit("slip", { a: angle(b) }); serve(s, false); }
    s.light -= (k.drain + .00042 * s.t) * dt; s.heat = clamp(.15 + s.chain * .11, 0, 1); s.meter = clamp(s.light, 0, 1); s.score = Math.floor(you.z); s.note = "metres";
    grow(s); if (s.light <= 0) s.end(s.lost ? "The sun went out. It slipped past you " + (s.lost > 1 ? s.lost + " times." : "once.") : "The sun burned out.");
  },
  // The picture is space/sun.mjs. This plain one is only a map: the walls laid flat, for a tool with no 3D.
  draw(g, s) { g.fillStyle = "#100e1c"; g.fillRect(-60, -60, 520, s.H + 120); const put = (a, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(200 + a * 85, 640 - (z - s.you.z) * 6, r, 0, 7); g.fill(); }; for (const row of s.row) for (const q of row.rings) put(q.a, row.z, q.r * 15, q.hit ? "#fff" : q.gold ? "#ffc23d" : "#8a7bd0"); put(angle(s.sun), s.sun.z, 13, "#ff9a3d"); put(s.you.a, s.you.z, 14, "#cfd6ff"); },
  air: s => ({ light: clamp(s.light, 0, 1), speed: clamp(s.you.v / 40, 0, 1), lean: clamp(s.you.va / 6, -1, 1) }),
  fx: {
    strike(k, e) { k.sound("blow", e.p, Math.sin(e.a) * .7); k.shake(2 + e.p * 6); k.buzz(8 + Math.round(e.p * 16)); },
    ring(k, e, s) { k.sound("ring", e.n - 1 + (e.gold ? 2 : 0), Math.sin(e.a) * .8, e.z - s.you.z, e.gold); k.buzz(...(e.gold ? [10, 40, 18] : [10])); },
    land(k, e, s) { k.sound("land", Math.sin(e.a) * .8, s.sun.z - s.you.z); },
    broke() {}, slip(k) { k.sound("slip"); k.shake(12); k.buzz(60); },
  },
  // Sees the pipe as it was a fifth of a second ago, thinks a few times a second, and its thumb slips.
  bot(s, m) {
    m.past ??= []; m.past.push({ t: s.t, you: { ...s.you }, sun: { ...s.sun } }); while (m.past.length > 2 && m.past[1].t < s.t - .2) m.past.shift();
    if (m.x == null) m.x = m.aim = 200;
    if (s.t >= (m.at ?? 0)) {
      m.at = s.t + .1 + (1 - m.skill) * .25; const old = m.past[0], seen = { ...s, k: s.k, you: { ...old.you }, sun: { ...old.sun } }, thumb = wants(m.x);
      for (let t = old.t; t < s.t; t += STEP * 2) { roll(seen.you, thumb, s.k, STEP * 2); seen.you.z += seen.you.v * STEP * 2; swing(seen.sun, seen.you.v, STEP * 2); }
      let best = null; const many = Math.round(5 + m.skill * 16);
      for (let n = 0; n < many; n++) {
        const x = 30 + 340 * n / (many - 1), { hit, line } = ahead(seen, wants(x), 2.1); if (!hit) continue;
        let value = -Math.abs(hit.off) * .1; for (const row of s.row) { const at = line.findIndex(p => p.z >= row.z); if (at < 1) continue; for (const q of row.rings) { const c = spot(q.a, RS), d = Math.hypot(line[at].x - c.x, line[at].y - c.y) / q.r; value += d < 1 ? (q.gold ? 2 : 1.5) - d * .6 : 0; } break; }
        if (!best || value > best.value) best = { value, x };
      }
      m.aim = (best ? best.x : 200 + angle(seen.sun) / WALL * 160) + m.r.in(-1, 1) * (6 + (1 - m.skill) * 60);
    }
    m.x += (m.aim - m.x) * .14; return { down: true, x: clamp(m.x, 6, 394), y: 620 };
  },
};
