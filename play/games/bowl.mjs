// Two heavy balls and one small sun in a closed bowl. Each end of the rim has a low lip, and the
// sun goes over it only if it was struck hard enough to climb. Yours is the near one. The other
// ball is played by the same rules through the same kind of thumb: it sees late and it slips.
import { Math } from "../kit/maths.mjs";
import { STEP, clamp, random } from "../kit/run.mjs";

// Metres. x is right, z is away from you, and the bowl is deepest in the middle.
export const WIDE = 8.6, LONG = 16, DEEP = 5.2, BALL = 1.25, SUN = .8, MOUTH = 4.4, THIRD = LONG / 3, CLOCK = 120, LATE = 40, SERVE = 6;
export const PULL = 15, REACH = 64, TOP = 10, EDGE = .9;
const q4 = (x, z) => { const a = x / WIDE, b = z / LONG; return a * a * a * a + b * b * b * b; };
export const height = (x, z) => { const a = x / WIDE, b = z / LONG; return DEEP * (.88 * (a * a * a * a + b * b * b * b) + .12 * (a * a + b * b)); };
const slopeX = x => { const a = x / WIDE; return DEEP * (3.52 * a * a * a + .24 * a) / WIDE; }, slopeZ = z => { const b = z / LONG; return DEEP * (3.52 * b * b * b + .24 * b) / LONG; };
export const outside = (x, z) => q4(x, z) > 1;
// Both lips draw apart while nobody scores, and in extra time, so no match stays stuck.
export const mouth = s => Math.min(WIDE * .8, MOUTH + Math.max(0, s.clock - CLOCK, s.clock - (s.scored ?? 0) - 12) * .25);

// Whoever touched the sun last has a shut lip, so nobody loses a goal by their own hand, and to
// reach a sun on its way in is to stop it. The other lip opens only to a touch from beyond your
// own third, so a match is not won by long shots from home. How far from the middle of each lip
// the sun may go over now, in metres.
export const lips = s => { const wide = mouth(s); return { near: s.last > 0 || s.last < 0 && s.from > THIRD ? 0 : wide, far: s.last < 0 || s.last > 0 && s.from < -THIRD ? 0 : wide, wide }; };
const mine = (l, z) => ({ near: 0, far: z < -THIRD ? 0 : l.wide, wide: l.wide }), across = l => ({ near: l.far, far: l.near, wide: l.wide });

// ---- Motion. Everybody, and everybody's plans, move by these same steps. ----
// The thumb leans the ball. How far it is from where it landed is how fast you ask to go.
export function lean(dx, dy) { const d = Math.hypot(dx, dy); if (d < 7) return { x: 0, z: 0 }; const f = Math.min(1, (d - 7) / (REACH - 7)) / d; return { x: dx * f, z: -dy * f }; }
// A dash takes the ball over for a moment: no slope and no grip, only the way it was thrown.
export const DASH = .2, WIND = .18;
export function dash(b, x, z) { const d = Math.hypot(x, z); if (b.charge < 1 || !d) return false; b.charge = 0; b.dash = DASH; b.ux = x / d; b.uz = z / d; return true; }
export function roll(b, l, k, dt) {
  if (b.dash > 0) { b.dash -= dt; b.vx = b.ux * k.dash; b.vz = b.uz * k.dash; b.x += b.vx * dt; b.z += b.vz * dt; if (hem(b, EDGE, .35)) b.dash = 0; return; }
  if (b.charge < 1) b.charge = Math.min(1, b.charge + dt / k.charge * (q4(b.x, b.z) > .3 && Math.hypot(b.vx, b.vz) > 6 ? 2.5 : 1));
  const asked = l.x || l.z; const grip = asked ? k.grip : 1.3;
  b.vx += ((l.x * k.top - b.vx) * grip - PULL * .55 * slopeX(b.x)) * dt; b.vz += ((l.z * k.top - b.vz) * grip - PULL * .55 * slopeZ(b.z)) * dt;
  b.x += b.vx * dt; b.z += b.vz * dt; hem(b, EDGE, .35);
}
export function glide(b, k, dt) {
  const rub = 1 - k.rub * dt; b.vx = (b.vx - PULL * slopeX(b.x) * dt) * rub; b.vz = (b.vz - PULL * slopeZ(b.z) * dt) * rub; b.x += b.vx * dt; b.z += b.vz * dt;
}
// The rim turns back whatever meets it, by the angle it came at.
function hem(b, most, spring) {
  const q = q4(b.x, b.z); if (q <= most) return 0;
  let nx = b.x * b.x * b.x / (WIDE * WIDE * WIDE * WIDE), nz = b.z * b.z * b.z / (LONG * LONG * LONG * LONG); const n = Math.hypot(nx, nz); nx /= n; nz /= n;
  const by = Math.sqrt(Math.sqrt(most / q)); b.x *= by; b.z *= by; const out = b.vx * nx + b.vz * nz; if (out > 0) { b.vx -= nx * out * (1 + spring); b.vz -= nz * out * (1 + spring); } return Math.max(0, out);
}
// Over a lip, 1 for the far one and -1 for yours. Anywhere else the rim sends it back.
export function edge(b, open) { if (q4(b.x, b.z) <= 1) return { over: 0, hit: 0 }; if (Math.abs(b.x) < (b.z > 0 ? open.far : open.near) && Math.abs(b.z) > LONG * .8) return { over: b.z > 0 ? 1 : -1, hit: 0 }; return { over: 0, hit: hem(b, 1, .74) }; }
// Two round bodies meet. Where they touch and how fast they close decide it, and nothing else does.
export function meet(a, b, heavyA, heavyB, spring, size) {
  const dx = b.x - a.x, dz = b.z - a.z, dy = height(b.x, b.z) - height(a.x, a.z), flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); if (d >= size || flat < 1e-6) return 0;
  const nx = dx / flat, nz = dz / flat, all = heavyA + heavyB, apart = Math.min(size - d, .3), closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  a.x -= nx * apart * heavyB / all; a.z -= nz * apart * heavyB / all; b.x += nx * apart * heavyA / all; b.z += nz * apart * heavyA / all;
  if (closing <= 0) return 0; const push = (1 + spring) * closing / all; a.vx -= nx * push * heavyB; a.vz -= nz * push * heavyB; b.vx += nx * push * heavyA; b.vz += nz * push * heavyA; return closing;
}
const strike = (you, b, k) => { const p = meet(you, b, k.weight, 1, k.spring, BALL + SUN); if (p) you.dash = 0; return p; };
const HELP = 1.2, PUSH = 20, TURN = 2.3;
// Against somebody's first rivals your touch is helped towards the far lip, and hard enough to
// climb it, so that running at the sun is already playing. The help is gone when the rival is at 0.
export function send(you, b, k) {
  const p = strike(you, b, k), calm = Math.max(0, -k.rival); if (!p || !calm) return p;
  const fast = Math.hypot(b.vx, b.vz), to = Math.atan2(-b.x, LONG - b.z), a = Math.atan2(b.vx, b.vz); let off = a - to; if (off > 3.14159) off -= 6.283185307179586; else if (off < -3.14159) off += 6.283185307179586;
  // One struck towards your own end is not turned round, or it would go back through your ball.
  if (Math.abs(off) > TURN) return p;
  const way = to + off * (1 - Math.min(1, calm * HELP)), v = Math.max(fast, Math.min(1, p / 5) * calm * PUSH); b.vx = Math.sin(way) * v; b.vz = Math.cos(way) * v; return p;
}
// Ball against ball always throws both well apart, however softly they met.
export function clash(a, b, k) {
  const p = meet(a, b, 1, 1, .9, BALL * 2); if (!p) return 0; a.dash = b.dash = 0;
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, more = Math.max(0, k.bounce - ((b.vx - a.vx) * nx + (b.vz - a.vz) * nz)) / 2;
  a.vx -= nx * more; a.vz -= nz * more; b.vx += nx * more; b.vz += nz * more; return p;
}
// Whose lip the sun is about to go over if nobody touches it: 1, -1 or 0.
export function going(b, open, k, time = .6, dt = STEP * 2) { const c = { ...b }; for (let t = 0; t < time; t += dt) { glide(c, k, dt); const { over } = edge(c, open); if (over) return over; } return 0; }

// ---- The flick ----
// A flick is a thumb that leaves the glass still moving fast, or that covers in a fifteenth of a
// second more than any lean does. Its way is the way of its last twelfth of a second.
export const FLICK = { lift: 40, held: 92 };
export function flick(trace, lifted) { const n = trace.length, a = trace[Math.max(0, n - (lifted ? 11 : 9))], b = trace[n - 1]; if (!a) return null; const x = b.x - a.x, y = b.y - a.y; return Math.hypot(x, y) >= (lifted ? FLICK.lift : FLICK.held) ? { x, z: -y } : null; }
// Where the sun would go if you kept leaning like this: to the blow, then after it.
export function ahead(s, l, after = 1.3, dt = STEP * 2) {
  const you = { ...s.you }, b = { ...s.sun }, line = [], open = lips(s); let hit = null, then;
  for (let t = 0; t < 1; t += dt) { roll(you, l, s.k, dt); glide(b, s.k, dt); if (edge(b, open).over) break; const p = send(you, b, s.k); if (p) { hit = { t, p }; then = mine(open, b.z); break; } }
  if (hit) for (let t = 0; t < after; t += dt) { line.push({ x: b.x, z: b.z }); glide(b, s.k, dt); if (edge(b, then).over) { line.over = 1; break; } }
  return { hit, line };
}
// What the beads show: nothing while the sun is being put back or has gone over.
export const aim = s => s.goal || s.wait > 0 || s.over ? { hit: null, line: [] } : ahead(s, s.lean);

// ---- Somebody who plays ----
// The rival and the simulated players are the same mind. It is told only what an eye would have
// seen a moment ago, works out where things must be by now, tries a handful of leans in its head,
// and moves a thumb that takes time and misses. good runs from 0 to 1. Its own lip is at -z.
// Below 0 it is somebody's first rival: it rolls slowly, looks up seldom and misses more. At 0 it still beat everybody who only runs after the sun, four goals to none.
const HOME = 13.6, AWAY = .45, OUT = 0, SLOW = .62;
export const FIRST = -.7;
export const mind = level => ({ good: Math.max(0, level), calm: Math.max(0, -level), seen: [], at: 0, x: 0, y: 0, ax: 0, ay: 0, plan: "", lx: 0, lz: 0, wind: 0, go: null, wait: 1 });
const turned = b => ({ ...b, x: -b.x, z: -b.z, vx: -b.vx, vz: -b.vz, ux: -b.ux, uz: -b.uz });
function think(m, me, foe, sun, open, k, r) {
  const g = m.good, late = .34 - .16 * g, dt = STEP * 3;
  const you = { ...me }, them = { ...foe }, b = { ...sun }; for (let t = 0; t < late; t += dt) { roll(you, { x: m.lx, z: m.lz }, k, dt); them.x += them.vx * dt; them.z += them.vz * dt; glide(b, k, dt); edge(b, open); }
  // Nobody lets the sun lie for long: whoever waits for the other runs out of patience.
  m.wait = Math.hypot(sun.vx, sun.vz) < 4 ? Math.max(0, m.wait - .2) : 1;
  // The way of the sun if nobody touches it.
  const free = [], loose = { ...b }; let danger = 0; for (let t = 0; t < 1.2; t += dt) { free.push({ ...loose }); glide(loose, k, dt); const { over } = edge(loose, open); if (over) { danger = over < 0 ? 1 : 0; break; } }
  const soon = free[Math.min(free.length - 1, 14)], to = Math.atan2(soon.x - you.x, soon.z - you.z), tries = [[0, 0]];
  const many = Math.round(8 + g * 12); for (let n = 0; n < many; n++) tries.push([n / many * 6.283185307179586, 1]); for (const off of g > .3 ? [0, .1, -.1, .22, -.22, .4, -.4] : [0, .25, -.25]) tries.push([to + off, 1], [to + off, .55]);
  // A dash is one more way to go, and it is only worth it when leaning would not do.
  if (you.charge >= 1 && m.dashes !== false) for (const off of g > .3 ? [0, .12, -.12, .26, -.26, .5, -.5] : [0, .3, -.3]) for (const n of [6, 14, 24]) { const at = free[Math.min(free.length - 1, n)]; tries.push([Math.atan2(at.x - you.x, at.z - you.z) + off, 1, true]); }
  // With the sun on its way in, look for a place on that way to meet it.
  if (danger) for (let n = 4; n < free.length; n += 4) { const t = n * dt, at = Math.atan2(free[n].x - you.x - you.vx * t * .4, free[n].z - you.z - you.vz * t * .4); tries.push([at, 1], [at, .5]); if (you.charge >= 1 && m.dashes !== false) tries.push([at, 1, true]); }
  // When the other one could be at it, so that it is not chased for nothing.
  let theirs = 9; for (let i = 0; i < free.length; i++) if (Math.hypot(free[i].x - them.x, free[i].z - them.z) - BALL - SUN < 10 * i * dt + (them.charge >= 1 && i * dt > WIND ? 2.5 : 0)) { theirs = i * dt; break; }
  let best = null;
  for (const [a, far, fast] of tries) {
    const l = { x: Math.sin(a) * far, z: Math.cos(a) * far }, p = { ...you }; let value = 0, what = "wait", hit = null;
    for (let i = 0; i < free.length; i++) { if (fast && i * dt >= WIND && p.charge >= 1) dash(p, l.x, l.z); roll(p, l, k, dt); const c = { ...free[i] }, blow = strike(p, c, k); if (blow > 0) { hit = { c, t: i * dt, blow }; break; } }
    if (hit && !(fast && hit.t < WIND)) {
      const { c } = hit, then = mine(open, c.z); let over = 0, stopped = false, most = c.z, t = 0; for (; t < .4 + g * 1.1; t += dt) { glide(c, k, dt); over = edge(c, then).over; if (over) break; most = Math.max(most, c.z); const away = Math.hypot(c.x - them.x, c.z - them.z); if (g > .25 && away < BALL + SUN + 5.5 * t && c.z > b.z) { if (t < .45) { stopped = true; break; } } }
      value = over ? 11 - t * 2 : c.z * .22 + (c.vz > 0 ? 1 : -1) + (stopped ? -1.6 : 0); value -= hit.t * 1.2; what = over ? "shoot" : danger ? "save" : "clear";
      if (!danger && !over) value -= ((hit.t > theirs + .05 ? 4 * g + 1 : 0) + Math.max(0, p.z + 6) * AWAY * g) * m.wait;
    } else {
      // Nothing to hit yet: be between the sun and your own lip, with room to see what comes.
      const end = free.at(-1), gz = danger ? -LONG * .9 : -HOME + Math.max(0, end.z + 4) * OUT, gx = danger ? end.x : clamp(b.x * (gz + LONG) / Math.max(4, b.z + LONG), -MOUTH * .7, MOUTH * .7), d = Math.hypot(p.x - gx, p.z - gz); value = -.7 - d * (.2 + .12 * g) - (danger ? 9 : 0); what = "back"; if (p.z > end.z) value -= .8 * g;
    }
    if (fast) value -= 1.6; if (!best || value > best.value) best = { value, a, far, what, fast };
  }
  const slip = (1 - g) * .42 + .05 + (m.calm ?? 0) * .5, a = best.a + r.in(-slip, slip), far = best.far * REACH; m.plan = best.what; m.ax = Math.sin(a) * far; m.ay = -Math.cos(a) * far; if (best.fast) { m.wind = WIND; m.go = { x: Math.sin(a), z: Math.cos(a) }; }
}
// One tick of that player. What comes back is where its thumb is, from where it landed.
export function play(m, now, me, foe, sun, open, k, r) {
  m.seen.push({ t: now, me: { ...me }, foe: { ...foe }, sun: { ...sun } }); const late = .34 - .16 * m.good; while (m.seen.length > 1 && m.seen[1].t <= now - late) m.seen.shift();
  if (m.wind > 0) m.wind = Math.max(0, m.wind - STEP); else if (now >= m.at) { m.at = now + .12 + (1 - m.good) * .2 + (m.calm ?? 0) * .4 + r() * .04; const old = m.seen[0]; think(m, old.me, old.foe, old.sun, open, k, r); }
  m.x += (m.ax - m.x) * .13; m.y += (m.ay - m.y) * .13; const l = lean(m.x, m.y), slow = Math.min(1, SLOW * (1 - (m.calm ?? 0) * .5) + m.good * 1.5); l.x *= slow; l.z *= slow; m.lx = l.x; m.lz = l.z; return l;
}

// ---- The match ----
// Would a dash, thrown now, still keep the sun from going over your lip?
export function rescue(s) {
  if (s.you.charge < 1) return false; const open = lips(s), dt = STEP * 2;
  for (let n = 0; n < 24; n++) { const a = n / 24 * 6.283185307179586, l = { x: Math.sin(a), z: Math.cos(a) }, you = { ...s.you }, b = { ...s.sun }; dash(you, l.x, l.z); for (let t = 0; t < .7; t += dt) { roll(you, l, s.k, dt); glide(b, s.k, dt); if (edge(b, open).over) break; if (strike(you, b, s.k)) return true; } }
  return false;
}
const kickoff = (s, way) => { const ball = z => ({ x: 0, z, vx: 0, vz: 0, charge: 1, dash: 0, ux: 0, uz: 0 }); s.you = ball(-9); s.foe = ball(9); s.trace = []; s.threat = 0; s.lay = { x: 0, z: 0, t: 0 }; s.sun = { x: 0, z: s.serve * SERVE, vx: way * s.r.in(3, 5.5), vz: 0 }; s.wait = .7; s.mind = { ...mind(s.k.rival), at: 0 }; s.last = 0; s.from = 0; s.pinch = 0; };
export default {
  id: "bowl", edition: 3, name: "Two and a Sun", kin: "3D", how: "Slide to roll, flick to dash. Most suns over the far lip wins.", tip: "Any touch on the sun shuts your own lip. A dash comes back sooner along the wall.", tint: "#ff7f6e",
  space: true, versus: true, music: { bpm: 112, root: 2, bars: [[0, 4, 7, 14], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 2, 7, 11]] },
  tune: { rival: [.35, -1, 1], top: [TOP, 8, 20], grip: [2.5, 1.5, 9], weight: [3, 1, 12], spring: [.6, .2, 1.2], rub: [.11, 0, .6], dash: [24, 12, 30], charge: [4, 1, 12], bounce: [9, 0, 20] },
  unseen: ["mind", "ox", "oy"],
  begin(s) { Object.assign(s, { serve: 0, mine: 0, theirs: 0, ox: 200, oy: 560, lean: { x: 0, z: 0 }, their: { x: 0, z: 0 }, left: CLOCK, clock: 0, scored: 0, pause: 0, goal: 0, goalAt: -9, saves: 0, foeSaves: 0, dashes: 0, could: false, hits: 0, foeHits: 0, touch: -9, foeTouch: -9, barred: -9, saved: -9 }); kickoff(s, s.r() < .5 ? -1 : 1); s.meter = 1; s.board = "0 – 0"; },
  step(s, i, dt) {
    const { k } = s;
    if (i.pressed || !i.down) { s.ox = i.x; s.oy = i.y; }
    // A thumb that runs out of room drags its middle along, so turning back is always near.
    const dx = i.x - s.ox, dy = i.y - s.oy, d = Math.hypot(dx, dy); if (d > REACH) { s.ox += dx * (1 - REACH / d); s.oy += dy * (1 - REACH / d); }
    // Listen for the flick whether or not there is a charge to spend.
    if (i.pressed) s.trace = []; if (i.down || i.released) { s.trace.push({ x: i.x, y: i.y }); if (s.trace.length > 11) s.trace.shift(); }
    const way = i.down || i.released ? flick(s.trace, i.released) : null;
    s.lean = i.down ? lean(i.x - s.ox, i.y - s.oy) : { x: 0, z: 0 };
    const { you, foe, sun: b } = s;
    if (s.goal) { s.pause -= dt; glide(b, { rub: .1 }, dt); if (s.pause <= 0) { if (s.clock >= CLOCK && s.mine !== s.theirs) return finish(s); s.goal = 0; s.scored = s.clock; kickoff(s, s.r() < .5 ? -1 : 1); s.emit("kick"); } return; }
    // The first kick-off waits for you to look round and lean, though not for ever.
    if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0 && !s.clock && s.t < 5 && !s.lean.x && !s.lean.z) s.wait = dt / 2; return; }
    s.clock += dt; const l = play(s.mind, s.t, turned(foe), turned(you), turned(b), across(lips(s)), k, s.r); s.their = { x: -l.x, z: -l.z };
    if (way && dash(you, way.x, way.z)) { s.dashes++; s.trace = []; s.emit("dash", { who: "you", x: you.x, z: you.z }); }
    // The rival coils for a moment before it goes, and what it coils towards is where it goes.
    if (s.mind.go && !s.mind.wind) { const { x, z } = s.mind.go; s.mind.go = null; s.mind.x = s.mind.y = 0; if (dash(foe, -x, -z)) s.emit("dash", { who: "foe", x: foe.x, z: foe.z }); }
    roll(you, s.lean, k, dt); roll(foe, s.their, k, dt); glide(b, k, dt);
    // Somebody who has never dashed is told of it when a goal shows what it was for.
    if (!s.dashes) { const now = going(b, lips(s), k) < 0; if (now && !s.threat) s.could = rescue(s); s.threat = now ? 1 : 0; }
    const bump = clash(you, foe, k); if (bump > 2) s.emit("bump", { x: (you.x + foe.x) / 2, z: (you.z + foe.z) / 2, p: clamp(bump / 18, 0, 1) });
    // When both touch it at once, whoever is nearer home had the last touch.
    for (const [who, ball] of b.z < 0 ? [["foe", foe], ["you", you]] : [["you", you], ["foe", foe]]) {
      const before = { ...b }, p = who === "you" ? send(ball, b, k) : strike(ball, b, k), at = who === "you" ? "touch" : "foeTouch"; if (!p) continue;
      if (s.t - s[at] > .12 && p > .8) {
        // A save is a sun that was going over your lip until you touched it.
        const own = who === "you" ? -1 : 1, saved = going(before, lips(s), k) === own; if (who === "you") { s.hits++; if (saved) { s.saves++; s.saved = s.t; } } else { s.foeHits++; if (saved) s.foeSaves++; } s.emit(saved ? "save" : "strike", { who, x: b.x, z: b.z, p: clamp(p / 24, 0, 1) });
      } s[at] = s.t; s.last = who === "you" ? 1 : -1; s.from = b.z;
    }
    // Held between the two of you it squirts out sideways, always towards the open middle.
    if (s.t - s.touch < .1 && s.t - s.foeTouch < .1) { s.pinch += dt; if (s.pinch > .35) { const ax = foe.x - you.x, az = foe.z - you.z, n = Math.hypot(ax, az) || 1, way = b.x * -az + b.z * ax > 0 ? -1 : 1; b.vx = -az / n * way * 11; b.vz = ax / n * way * 11; s.pinch = 0; s.emit("squirt", { x: b.x, z: b.z }); } } else s.pinch = Math.max(0, s.pinch - dt * .5);
    // A sun that has lain in one place for two seconds is thrown back towards the middle.
    if (Math.hypot(b.x - s.lay.x, b.z - s.lay.z) > 1.2) s.lay = { x: b.x, z: b.z, t: 0 }; else if ((s.lay.t += dt) > 2) { const d = Math.hypot(b.x, b.z), away = d > 1; b.vx = away ? -b.x / d * 12 : s.r() < .5 ? -9 : 9; b.vz = away ? -b.z / d * 12 : 0; s.lay.t = 0; s.emit("squirt", { x: b.x, z: b.z }); }
    const open = lips(s), { over, hit } = edge(b, open); if (hit > 3 && !open.far && s.last > 0 && b.z > LONG * .8 && Math.abs(b.x) < open.wide) s.barred = s.t;
    if (hit > 3) s.emit("wall", { x: b.x, z: b.z, p: clamp(hit / 18, 0, 1) });
    if (over) { s.goal = over; s.pause = 1.7; s.goalAt = s.t; s.serve = -over; over > 0 ? s.mine++ : s.theirs++; s.emit("goal", { over, x: b.x, z: b.z, speed: Math.round(Math.hypot(b.vx, b.vz)) }); }
    s.left = Math.max(0, CLOCK - s.clock); s.score = s.mine; s.board = s.mine + " – " + s.theirs; const sec = Math.ceil(s.left); s.note = s.clock > CLOCK ? "next goal wins" : Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); s.heat = clamp(.32 + (s.left < 30 ? .3 : 0) + Math.abs(b.z) / LONG * .3, 0, 1); s.meter = s.clock > CLOCK ? clamp(1 - (s.clock - CLOCK) / LATE, 0, 1) : s.left / CLOCK;
    if (!s.goal && (s.clock >= CLOCK && s.mine !== s.theirs || s.clock > CLOCK + LATE)) finish(s);
  },
  draw(g, s) { g.fillStyle = "#10293a"; g.fillRect(-60, -60, 520, s.H + 120); const put = (b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(200 + b.x * 21, 400 - b.z * 21, r * 21, 0, 7); g.fill(); }; put({ x: 0, z: 0 }, 8, "#1d4a5c"); put(s.you, BALL, "#3fe0cf"); put(s.foe, BALL, "#ff6f61"); put(s.sun, SUN, "#ffd257"); },
  // A match is worth playing when it could go either way, so the last one chooses the next rival:
  // stronger after you win, gentler after you lose, and by more when it was not close.
  // It takes big steps while it does not know you and small ones after.
  // Below 0 the steps are twice as long, so somebody who can play is soon past the first rivals.
  fit: form => ({ rival: form?.rival ?? FIRST }),
  form(was, s) { const { rival, n } = was ?? { rival: FIRST, n: 0 }, by = s.mine - s.theirs, much = Math.max(.35, 1 - n * .06) * (rival < 0 ? 2 : 1); return { rival: clamp(Math.round((rival + much * (clamp(by * .04, -.12, .12) + Math.sign(by) * .06)) * 1000) / 1000, -1, 1), n: n + 1 }; },
  cue(s, plays) {
    const { you, sun: b } = s; if (s.goal < 0 && s.could && !s.dashes) return "A flick at the sun would have saved that."; if (s.goal || s.wait > 0) return;
    if (s.clock > CLOCK) return s.clock < CLOCK + 5 ? "Next goal wins. The lips are opening." : undefined;
    if (plays < 6 && s.t - s.barred < 1.5) return "Too far out. Hit it from past your blue line.";
    if (plays < 4 && s.saves === 1 && s.t - s.saved < 2) return "Saved! Your touch shuts your lip.";
    if (plays < 4 && !s.dashes && s.hits > 1 && s.clock > 10 && s.clock < 40 && you.charge >= 1 && b.vz > 0) return "Your ring is full. Flick to dash.";
    if (plays < 5 && b.vz < -4 && b.z < 4 && you.z > b.z + 1.5) return "Get back! Your lip is open.";
    if (plays < 3 && s.clock < 14 && s.hits < 3) return "Hit the sun from behind. Dots show its way.";
    if (plays < 5 && s.clock < 80 && !s.mine && s.hits > 5 && b.vz < 2 && b.z > 4 && b.z < 13 && you.z < b.z - 1) return "Take a run at it. Soft hits roll back.";
  },
  air: s => ({ light: 1, speed: clamp(Math.hypot(s.you.vx, s.you.vz) / 16, 0, 1), lean: clamp(s.you.vx / 14, -1, 1) }),
  fx: {
    strike(k, e, s) { const near = e.who === "you"; k.sound("blow", e.p * (near ? 1 : .8), e.x / WIDE * .7, near ? 0 : 9 + e.z * .4); if (near) { k.shake(1 + e.p * 7); k.buzz(6 + Math.round(e.p * 18)); } },
    save(k, e) { const near = e.who === "you"; k.sound("blow", .9, e.x / WIDE * .7, near ? 0 : 12); k.sound("ring", near ? 5 : 1, e.x / WIDE * .7, near ? 2 : 24, near); k.shake(near ? 9 : 3); if (near) k.buzz(20, 30, 14); },
    bump(k, e) { k.sound("clack", e.p, e.x / WIDE * .7); k.shake(2 + e.p * 6); k.buzz(8 + Math.round(e.p * 14)); },
    wall(k, e) { k.sound("land", e.x / WIDE * .8, 6 + e.z * .4, e.p); }, squirt(k, e) { k.sound("ring", 3, e.x / WIDE * .7, 8); },
    goal(k, e) { if (e.over > 0) { k.sound("chord", [5, 7, 9, 12, 14], .09, .07); k.shake(9); k.buzz(20, 40, 20, 40, 40); } else { k.sound("slip"); k.shake(6); k.buzz(60); } },
    dash(k, e) { const near = e.who === "you"; k.sound("dash", near ? 1 : .6, e.x / WIDE * .7); if (near) k.buzz(12); },
    kick(k) { k.sound("ring", 0, 0, 10); },
  },
  // The simulated player is the rival's own mind behind the other ball. want names a habit instead.
  bot(s, m) {
    m.mind ??= { ...mind(m.skill), ...(m.dashes === false && { dashes: false }) }; const w = m.mind; m.dice ??= random(Math.round(s.k.rival * 100) + m.r.int(1e6)); if (s.goal || s.wait > STEP) { w.seen.length = 0; w.at = w.wind = 0; w.go = null; return { down: true, x: 200 + w.x, y: 560 + w.y }; }
    play(w, s.t, s.you, s.foe, s.sun, lips(s), s.k, m.dice);
    // Its thumb flicks as a person's does: a quick stroke that leaves the glass, and then back.
    if (w.go && w.wind < .08) { if (w.wind) { m.far = (m.far ?? 0) + 1; return { down: true, x: 200 + w.x + w.go.x * m.far * 9, y: 560 + w.y - w.go.z * m.far * 9 }; } const x = 200 + w.x + w.go.x * m.far * 9, y = 560 + w.y - w.go.z * m.far * 9; w.go = null; m.far = 0; w.x = w.y = 0; return { down: false, x, y }; }
    return { down: true, x: 200 + w.x, y: 560 + w.y };
  },
};
function finish(s) { const a = s.mine, b = s.theirs; if (a > b) s.win("You won " + a + " to " + b + "."); else s.end(a < b ? "You lost " + a + " to " + b + "." : "A draw, " + a + " all."); }
