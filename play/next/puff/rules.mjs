// Puff: two sides flick pufferfish at a pearl, and each fish holds one breath.
// Pure rules: no page, no clock, no chance beyond the seed. 120 steps a second. The same
// solver moves the real pool, draws the guide and lets the house try its shots.
//
// A round: whoever is farther from the pearl throws, again and again, until they lead or have
// no fish left. The round ends when the side that is behind has nothing left to throw.
//
// What the design left open, and what was chosen:
// - Every fish keeps its breath. Tap a fish to use it, or open water for the latest throw.
// - A touch puffs on the way down, not on the lift, while anything slides. With no breath left
//   or with nothing to brake or shove, the same touch may start the next aim early.
// - All throws go up the pool, so a finger pulled down is read as a slingshot.
// - An exact tie goes to the side that was there first, so a round always has a winner.
// - A puff stops its own fish, then every kick is worked out from where all stood. So two
//   puffs in one step come out the same in either order.
// Changed after trying it:
// - A puff reaches 56 and not 80. The wide ring forgave a bad brake and hid when to press.
// - A puff first stems the speed of what is coming at it, then pushes. With the push alone, a
//   puff in good time only slowed the shot. Only contact can move the pearl.
import { Math } from "../../kit/maths.mjs";
import { STEP, random, tenth } from "../../kit/run.mjs";
export { STEP };

export const N = {
  LEFT: 12, RIGHT: 388, TOP: 84, BOTTOM: 748, // The banks.
  SPOT: { x: 200, y: 662 }, // Where a fish is thrown from.
  FISH: 16, PEARL: 11, EACH: 4, ROUNDS: 2, // Radii, fish a side, rounds to win.
  WATER: 380, // Speed lost every second.
  BANK: .8, BUMP: .94, // Speed kept off a bank, and off another body.
  SHORT: 20, LONG: 140, SOFT: 380, HARD: 880, STEEP: 1.35, // The drag, the speed it gives, the widest angle from straight up.
  RING: 56, KICK: 360, FIRM: .5, STEM: 1, // How far a puff reaches, middle to middle; its push on a body that touches; how well it holds toward the rim; how much of a coming body's speed it stops first.
  OUT: 290, NEAR: 270, FAR: 450, WIDE: 115, // The first pearl's distance, then the range of the later ones.
  SHOWN: 1.7, SKIP: .45, // Seconds a finished round stays up, and how soon a touch may move on.
};

const body = (r, x, y) => ({ x, y, vx: 0, vy: 0, r });
export function start(seed, { opens = 1 } = {}) {
  const r = random(seed), pearls = [{ x: N.SPOT.x + r.in(-30, 30), y: N.SPOT.y - N.OUT }];
  while (pearls.length < N.ROUNDS * 2 - 1) {
    const out = r.in(N.NEAR, N.FAR), side = pearls.length % 2 ? 1 : -1; // Never two in one place.
    pearls.push({ x: N.SPOT.x + side * r.in(35, N.WIDE), y: N.SPOT.y - out });
  }
  const finger = () => ({ down: false, spent: false, x: 0, y: 0, sx: 0, sy: 0 });
  const s = { seed, tick: 0, phase: "aim", wait: 0, round: 0, opens, score: [0, 0], winner: -1, turn: opens, lead: -1, last: -1, throws: 0, pearls, pearl: null, fish: [], left: [0, 0], fingers: [finger(), finger()], events: [] };
  lay(s); return s;
}
function lay(s) {
  const { x, y } = s.pearls[s.round]; s.pearl = body(N.PEARL, x, y); s.fish = []; s.left = [N.EACH, N.EACH];
  s.turn = (s.opens + s.round) % 2; s.lead = -1; s.last = -1; s.phase = "aim"; s.events.push({ kind: "lay", x, y });
}
// Enough of a match to try futures on.
export const copy = s => ({ ...s, pearl: { ...s.pearl }, fish: s.fish.map(f => ({ ...f })), left: [...s.left], score: [...s.score], fingers: s.fingers.map(f => ({ ...f })), events: [] });

export const newest = (s, side) => { for (let i = s.fish.length - 1; i >= 0; i--) if (s.fish[i].side === side) return s.fish[i]; return null; };
// In open water the thumb can stay clear of the action. Aim at an older fish to pick it instead.
export function breath(s, side, x, y) {
  let pick = newest(s, side), distance = 2 * N.FISH;
  if (x !== undefined) for (const f of s.fish) {
    if (!f.breath || f.side !== side) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < distance) { pick = f; distance = d; }
  }
  return pick?.breath ? pick : null;
}
// Protect the next drag during the tail of a slide (under three units left to coast).
// A guard wakes a ring early, so a panicked block can still miss.
export function ready(s, f) {
  return f.breath && (Math.hypot(f.vx, f.vy) > 48 || s.fish.some(o => {
    if (o === f) return false;
    const x = o.x - f.x, y = o.y - f.y, d = Math.hypot(x, y);
    return d < N.RING || (d < 2 * N.RING && x * (o.vx - f.vx) + y * (o.vy - f.vy) < 0);
  }));
}
// How near each side is, measured from middle to middle, and which fish that is.
export function measure(s) {
  const best = [Infinity, Infinity], who = [null, null];
  for (const f of s.fish) { const d = Math.hypot(f.x - s.pearl.x, f.y - s.pearl.y); if (d < best[f.side]) { best[f.side] = d; who[f.side] = f; } }
  return { best, who, lead: best[0] === best[1] ? -1 : best[0] < best[1] ? 0 : 1 };
}
export const moving = s => s.pearl.vx !== 0 || s.pearl.vy !== 0 || s.fish.some(f => f.vx !== 0 || f.vy !== 0);

// Every body moves for dt, meeting whatever it meets in the order it meets it.
function slow(list, dt) { for (const b of list) { if (!b.vx && !b.vy) continue; const v = Math.hypot(b.vx, b.vy), k = v - N.WATER * dt; if (k <= 0) b.vx = b.vy = 0; else { b.vx *= k / v; b.vy *= k / v; } } }
export function flow(list, dt, told) {
  slow(list, dt / 2);
  let left = dt;
  for (let n = 0; n < 40 && left > 0; n++) {
    let t = left, one = null, two = null, wall = 0;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], still = !a.vx && !a.vy;
      if (!still) {
        const tx = a.vx < 0 ? (N.LEFT + a.r - a.x) / a.vx : a.vx > 0 ? (N.RIGHT - a.r - a.x) / a.vx : Infinity, ty = a.vy < 0 ? (N.TOP + a.r - a.y) / a.vy : a.vy > 0 ? (N.BOTTOM - a.r - a.y) / a.vy : Infinity;
        if (tx < t) { t = Math.max(0, tx); one = a; two = null; wall = 1; } if (ty < t) { t = Math.max(0, ty); one = a; two = null; wall = 2; }
      }
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j], vx = b.vx - a.vx, vy = b.vy - a.vy; if (!vx && !vy) continue;
        const x = b.x - a.x, y = b.y - a.y, near = x * vx + y * vy; if (near >= 0) continue; // Already parting.
        const R = a.r + b.r, c = x * x + y * y - R * R; let at = 0;
        if (c > 0) { const v = vx * vx + vy * vy, d = near * near - v * c; if (d < 0) continue; at = (-near - Math.sqrt(d)) / v; }
        if (at < t) { t = at; one = a; two = b; }
      }
    }
    for (const b of list) { b.x += b.vx * t; b.y += b.vy * t; }
    left -= t; if (!one) break;
    if (!two) { const p = Math.abs(wall === 1 ? one.vx : one.vy); if (wall === 1) one.vx *= -N.BANK; else one.vy *= -N.BANK; told?.({ kind: "bank", x: one.x, y: one.y, p, id: one.id ?? -1 }); continue; }
    const x = two.x - one.x, y = two.y - one.y, d = Math.hypot(x, y) || 1, nx = d === 1 && !x && !y ? 1 : x / d, ny = y / d, p = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny, j = p * (1 + N.BUMP) / 2;
    one.vx -= nx * j; one.vy -= ny * j; two.vx += nx * j; two.vy += ny * j;
    told?.({ kind: "bump", x: one.x + nx * one.r, y: one.y + ny * one.r, p, a: one.id ?? -1, b: two.id ?? -1 });
  }
  slow(list, dt / 2);
}
// Full push at a touch, none at the rim, and firm for most of the way between.
export const push = (d, r) => { if (d >= N.RING) return 0; const t = Math.min(1, (N.RING - d) / (N.RING - N.FISH - r)); return N.KICK * t * (1 + N.FIRM * (1 - t)); };
// The fish that puff stop first; then all kicks are measured from the same places.
export function blow(s, sides) {
  puffFish(s, sides.map(side => breath(s, side)).filter(Boolean));
}
export function puffFish(s, out) {
  const all = s.fish, kicks = [], came = new Set(all.filter(b => out.some(f => f !== b && (b.x - f.x) * (b.vx - f.vx) + (b.y - f.y) * (b.vy - f.vy) < 0)));
  for (const f of out) for (const b of all) {
    if (b === f) continue; const x = b.x - f.x, y = b.y - f.y, d = Math.hypot(x, y), k = push(d, b.r); if (!k) continue; const nx = d ? x / d : 0, ny = d ? y / d : -1, coming = out.includes(b) ? 0 : Math.max(0, -(b.vx * nx + b.vy * ny)), total = k + coming * N.STEM; kicks.push([b, nx * total, ny * total]);
  }
  for (const f of out) { s.events.push({ kind: "puff", side: f.side, id: f.id, x: f.x, y: f.y, speed: Math.hypot(f.vx, f.vy), turned: false, own: f.id === s.throws - 1 }); f.vx = f.vy = 0; f.breath = false; }
  // Added up in the order of the bodies, so rounding cannot tell who puffed first.
  for (const b of all) { const mine = kicks.filter(k => k[0] === b); if (!mine.length) continue; let x = 0, y = 0; for (const k of mine) { x += k[1]; y += k[2]; } b.vx += x; b.vy += y; }
  // A shot is turned when it was coming and now it is leaving.
  for (const e of s.events) if (e.kind === "puff") e.turned = all.some(b => came.has(b) && b.side !== e.side && (b.x - e.x) * b.vx + (b.y - e.y) * b.vy > 0 && Math.hypot(b.x - e.x, b.y - e.y) < N.RING);
}

// Where the next fish waits: the spot, or the nearest clear water beside or above it.
export function spot(s) {
  const all = [s.pearl, ...s.fish], clear = (x, y) => all.every(b => Math.hypot(b.x - x, b.y - y) > b.r + N.FISH + 1);
  for (let up = 0; up < 6; up++) for (let i = 0; i < 40; i++) { const x = N.SPOT.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9, y = N.SPOT.y - up * 34; if (x > N.LEFT + N.FISH && x < N.RIGHT - N.FISH && clear(x, y)) return { x, y }; }
  return { ...N.SPOT };
}
// What a finger is asking for, or null while the drag is still too short to mean anything.
export function aimOf(f) {
  if (!f.down || f.spent) return null; let x = f.x - f.sx, y = f.y - f.sy; const long = Math.hypot(x, y); if (long < N.SHORT) return null;
  if (y > 0) { x = -x; y = -y; }
  const a = Math.max(-N.STEEP, Math.min(N.STEEP, Math.atan2(x, -y))), much = Math.min(1, (long - N.SHORT) / (N.LONG - N.SHORT));
  return { a, much, v: N.SOFT + much * (N.HARD - N.SOFT) };
}
// The drag that asks for this throw: the house uses the same finger a person does.
export const dragOf = ({ a, v }) => { const long = N.SHORT + .05 + (N.LONG - N.SHORT) * Math.max(0, Math.min(1, (v - N.SOFT) / (N.HARD - N.SOFT))); return { x: Math.sin(a) * long, y: -Math.cos(a) * long }; };
export function launch(s, side, { a, v }) {
  const { x, y } = spot(s), f = { ...body(N.FISH, x, y), vx: Math.sin(a) * v, vy: -Math.cos(a) * v, side, id: s.throws++, breath: true };
  s.fish.push(f); s.left[side]--; s.last = side; s.phase = "slide"; s.events.push({ kind: "throw", side, id: f.id, x, y, a, v }); return f;
}
// Trace the real banks up to the first collision. Keep the exact contact frame,
// before the solver spends the rest of the step bouncing away.
export function guide(s, aim) {
  const { x, y } = spot(s), path = [{ x, y }];
  const f = { ...body(N.FISH, x, y), vx: Math.sin(aim.a) * aim.v, vy: -Math.cos(aim.a) * aim.v };
  const pool = [f, { ...s.pearl }, ...s.fish.map(o => ({ ...o }))];
  let hit;
  function mark(e) {
    if (hit) return;
    const p = { x: f.x, y: f.y };
    if (e.kind === "bank") { path.push(p); return; }
    const other = pool.find(o => o !== f && (o.id ?? -1) === e.b);
    hit = { ...p, hit: { x: other.x, y: other.y, r: other.r } };
  }
  for (let i = 1; !hit && (f.vx || f.vy); i++) {
    flow(pool, STEP, mark);
    if (!hit && i % 3 === 0) path.push({ x: f.x, y: f.y });
  }
  path.push(hit ?? { x: f.x, y: f.y });
  return path;
}
export const after = s => { const { lead } = measure(s), front = lead < 0 ? 1 - s.last : lead, next = 1 - front; return { front, next, done: s.left[next] === 0 }; };

function touch(s, side, e, puffs) {
  const f = s.fingers[side], x = tenth(e.x), y = tenth(e.y);
  if (e.type === "down") {
    Object.assign(f, { down: true, spent: false, x, y, sx: x, sy: y });
    const fish = s.phase === "slide" && breath(s, side, x, y);
    if (fish && ready(s, fish)) { f.spent = true; if (!puffs.some(p => p.side === side)) puffs.push(fish); }
    else if (s.phase === "shown") { f.spent = true; if (side === 0 && s.wait < N.SHOWN - N.SKIP) s.wait = 0; }
  } else if (!f.down) return;
  else if (e.type === "move") { f.x = x; f.y = y; }
  else if (e.type === "up") { f.x = x; f.y = y; const aim = s.phase === "aim" && s.turn === side ? aimOf(f) : null; f.down = false; if (aim) launch(s, side, aim); }
  else f.down = false; // The phone took the finger away. Nothing is thrown.
}
// One step. hands is [my events, their events], each { type: down | move | up | cancel, x, y }.
export function step(s, hands = []) {
  s.events = []; s.tick++; if (s.phase === "over") return s;
  const puffs = []; for (const side of [0, 1]) for (const e of hands[side] ?? []) touch(s, side, e, puffs);
  if (puffs.length) puffFish(s, puffs);
  if (s.phase === "slide") {
    flow([s.pearl, ...s.fish], STEP, e => s.events.push(e));
    const { lead } = measure(s); if (lead >= 0 && lead !== s.lead) { s.lead = lead; s.events.push({ kind: "lead", side: lead }); }
    if (!moving(s)) {
      const { front, next, done } = after(s); s.lead = front; s.events.push({ kind: "settle", front, done });
      if (!done) { s.phase = "aim"; s.turn = next; }
      else { s.score[front]++; s.phase = s.score[front] >= N.ROUNDS ? "over" : "shown"; s.wait = N.SHOWN; if (s.phase === "over") s.winner = front; s.events.push({ kind: s.phase === "over" ? "over" : "round", side: front }); }
    }
  } else if (s.phase === "shown" && (s.wait -= STEP) <= 0) { s.round++; lay(s); }
  return s;
}

// A match written down: [step, side, first letter of the event, x, y]. Playing it back gives the same match.
export const note = (log, tick, side, e) => { log.push([tick, side, e.type[0], tenth(e.x), tenth(e.y)]); };
const WORD = { d: "down", m: "move", u: "up", c: "cancel" };
export function replay(seed, log, ticks, options) {
  const s = start(seed, options); let at = 0;
  while (s.tick < ticks) { const hands = [[], []]; for (; at < log.length && log[at][0] === s.tick; at++) { const [, side, k, x, y] = log[at]; hands[side].push({ type: WORD[k], x, y }); } step(s, hands); }
  return s;
}
