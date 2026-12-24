// What you pour becomes the machine. A still finger swells a drop and a moving one pulls a rope
// of honey that sets where it hangs: a slow hand lays a ledge that lasts, a quick one a thread
// that gives way after three drops. Combs drip for free, so a ledge is honey spent now to feed
// mouths for as long as it stands. One store pays for both.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, tenth } from "../kit/run.mjs";
import { deal, offer } from "../kit/journey.mjs";
import { follow } from "../kit/mind.mjs";
import { box, disc, eyes, glow, line, ring, sky, text, wrap } from "../kit/ink.mjs";

// Combs live in the walls, so no drip ever falls straight into a mouth. It has to be carried.
export const SOCKETS = [[26, 176], [374, 176], [26, 300], [374, 300], [26, 424], [374, 424]];
const G = 620, FRIC = 1.1, FLOOR = 716, TOP = 140, LIFT = 48, CAP = 30, KEEP = 6, REACH = 440, PER = 40, FAST = 560, SLASH = 1500, SWELL = .34, DT = 1 / 120;
const rad = n => 6 + 3 * Math.sqrt(n);

// The things a hive can be built with. `at` is where one waits until it is dragged.
export const PIECES = {
  comb: { name: "Comb", line: "Drips a 1 from the wall by itself, all day.", tint: "#ffd257", at: null },
  bigcomb: { name: "Deep comb", line: "Drips a whole 2, half as often.", tint: "#ffab4a", at: null },
  cup: { name: "Tip cup", line: "Gathers 3, then pours them as one big drop.", tint: "#8fd6ff", at: [200, 330] },
  fork: { name: "Fork", line: "Cuts a big drop in two. Deals 1s left, then right.", tint: "#ff9ac1", at: [200, 380] },
  fan: { name: "Bee fan", line: "Blows falling honey sideways. No ledge to pay for.", tint: "#bff29a", at: [60, 340] },
  bloom: { name: "Gold bloom", line: "Drops of 2 or more turn gold here: 2 extra.", tint: "#ffe27a", at: [200, 270] },
  jar: { name: "Catch jar", line: "Honey that lands in it goes back to your store.", tint: "#c79bff", at: [330, 660] },
  hands: { name: "Warm hands", line: "Your own whole drops count double.", tint: "#ff8a3c", at: null },
};

// Eight hives. A third of them have a law that turns a habit into a mistake.
export const HIVES = [
  { name: "First hive", goal: 6, say: "Hold still: a drop swells. Lift to feed." },
  { name: "The drip", goal: 9, say: "Drag to pull a ledge from the drip to a mouth." },
  { name: "The queen", goal: 14, law: "queen", say: "She takes only one whole drop of her size." },
  { name: "Three tables", goal: 19, say: "" },
  { name: "Long reach", goal: 25, say: "A white ring takes only drops that big." },
  { name: "Frost", goal: 20, law: "frost", say: "Nothing new will set. Old ledges stay." },
  { name: "Glut", goal: 36, say: "The ringed mouth wants a whole 3." },
  { name: "Ants and the queen", goal: 42, law: "ants", say: "Ants carry off honey that stands still." },
];

function mouth(s, x, y, wants, more = {}) { return { id: s.ids++, x: tenth(x), x0: tenth(x), y: tenth(y), wants, i: 0, in: 0, wild: 0, chew: 0, yuck: 0, sway: 0, ph: tenth(s.r() * TAU), ...more }; }
// Where everyone sits. It is drawn before the card is chosen, and shown.
function layout(s, stage) {
  const flip = s.r() < .5, X = x => flip ? 400 - x : x, j = n => s.r.in(-n, n), h = HIVES[stage], out = { combs: [], mouths: [] };
  const comb = (x, y = 176, n = 1, every = 1.5) => out.combs.push({ x: X(x), y, n, every });
  const at = (x, y, wants, more) => out.mouths.push(mouth(s, X(x) + j(16), y + j(20), wants, more));
  if (stage === 0) { at(110, 520, [1]); at(280, 600, [2]); }
  else if (stage === 1) { comb(26); at(290, 540, [1]); at(160, 640, [2]); }
  else if (h.law === "queen") { comb(26); at(270, 600, [3], { queen: true }); at(120, 480, [1]); }
  else if (stage === 3) { comb(26); at(320, 460, [1]); at(230, 640, [2, 1]); at(90, 560, [3], { sway: 24 }); }
  else if (stage === 4) { comb(374); at(80, 640, [3], { big: true }); at(180, 470, [1, 2]); at(300, 590, [2], { sway: 30 }); }
  else if (h.law === "frost") { comb(26); at(110, 620, [1]); at(230, 560, [2]); at(330, 470, [1, 2]); }
  else if (stage === 6) { comb(26); comb(374, 300, 1, 2.4); at(120, 640, [3], { big: true }); at(300, 620, [2, 4]); at(200, 470, [1], { sway: 60 }); }
  else { comb(374); comb(26, 300, 1, 2.4); at(310, 620, [4], { queen: true }); at(90, 620, [2, 3]); at(240, 460, [1], { sway: 40 }); }
  return out;
}

// ---- the honey itself. Plain data in, plain data out, so a preview and a simulated player
// can pour the same honey a thousand times without touching the match.
function nearest(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [ax + dx * k, ay + dy * k];
}
// Moves one drop a step. Says what took it, if anything did.
function fly(m, d, dt) {
  d.vy += G * dt;
  for (const f of m.bits) if (f.kind === "fan") { const way = f.x < 200 ? 1 : -1, far = (d.x - f.x) * way; if (Math.abs(d.y - f.y) < 62 && far > -20 && far < 190 && d.vx * way < 240) d.vx += way * 620 * dt; }
  d.x += d.vx * dt; d.y += d.vy * dt;
  const r = rad(d.n); let on = 0;
  for (const l of m.ledges) {
    if (d.y < l.top - r - 6 || d.y > l.bottom + r + 6 || d.x < l.left - r - 6 || d.x > l.right + r + 6) continue;
    const p = l.pts, gap = r + l.w / 2;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [cx, cy] = nearest(d.x, d.y, p[i], p[i + 1], p[i + 2], p[i + 3]), dx = d.x - cx, dy = d.y - cy, q = dx * dx + dy * dy;
      if (q >= gap * gap || q < 1e-6) continue;
      const far = Math.sqrt(q), nx = dx / far, ny = dy / far, vn = d.vx * nx + d.vy * ny;
      d.x = cx + nx * gap; d.y = cy + ny * gap; if (vn < 0) { d.vx -= vn * nx; d.vy -= vn * ny; } on = l.id;
    }
  }
  if (on) {
    const k = 1 - FRIC * dt, v = Math.sqrt(d.vx * d.vx + d.vy * d.vy), slow = v > 0 ? Math.max(0, v * k - 26 * dt) / v : 0; d.vx *= slow; d.vy *= slow;
  }
  const sp = d.vx * d.vx + d.vy * d.vy; if (sp > 490000) { const k = 700 / Math.sqrt(sp); d.vx *= k; d.vy *= k; }
  const first = on && d.on !== on ? on : 0; if (on) d.on = on; else if (d.vy > 60) d.on = 0;
  d.rest = on && sp < 100 ? d.rest + dt : 0;
  if (d.x < r + 4) { d.x = r + 4; d.vx = Math.abs(d.vx) * .4; } else if (d.x > 396 - r) { d.x = 396 - r; d.vx = -Math.abs(d.vx) * .4; }
  return first;
}
const wantOf = q => q.wants[q.i % q.wants.length];
const bodyOf = q => q.queen ? 33 : 25;

// One step of the whole hive. `say` hears what happened, or nobody does.
export function run(m, dt, say) {
  m.clock += dt;
  for (const c of m.combs) if ((c.wait -= dt) <= 0) { c.wait += c.every; m.drops.push(drop(c.x, c.y + 16, c.n)); say?.("drip", c); }
  for (const f of m.bits) {
    if (f.kind === "comb" || f.kind === "bigcomb") { if ((f.wait -= dt) <= 0) { const big = f.kind === "bigcomb"; f.wait += big ? 3 : 1.5; m.drops.push(drop(f.x, f.y + 16, big ? 2 : 1)); say?.("drip", f); } }
    else if (f.kind === "cup" && f.tip > 0 && (f.tip -= dt) <= 0) { const d = drop(f.x, f.y + 34, f.n, f.gold, f.wild); d.from = f.id; m.drops.push(d); f.n = 0; f.wild = 0; f.gold = false; say?.("tip", f); }
  }
  for (const q of m.mouths) { q.x = q.sway ? q.x0 + q.sway * Math.sin(m.clock * 1.1 + q.ph) : q.x0; if (q.chew > 0) q.chew -= dt; if (q.yuck > 0) q.yuck -= dt; }
  for (const d of m.drops) {
    if (d.dead) continue;
    const was = d.y, hit = fly(m, d, dt);
    if (hit) { const l = m.ledges.find(q => q.id === hit); if (l.left3 != null && --l.left3 <= 0) l.dies = 1.1; }
    for (const f of m.bits) {
      if (d.dead) break;
      const dx = d.x - f.x, dy = d.y - f.y, r = rad(d.n);
      if (f.kind === "cup" && d.from !== f.id && f.tip <= 0 && was <= f.y && d.y > f.y && Math.abs(dx) < 27) { d.dead = true; f.n += d.n; f.wild += d.wild; f.gold = f.gold || d.gold; if (f.n >= 3) f.tip = .3; say?.("cup", f); }
      else if (f.kind === "jar" && was <= f.y && d.y > f.y && Math.abs(dx) < 30) { d.dead = true; m.honey = Math.min(CAP, m.honey + d.n); say?.("jar", f, d.n); }
      else if (f.kind === "bloom" && !d.gold && d.n > 1 && dx * dx + dy * dy < (24 + r) * (24 + r)) { d.gold = true; say?.("gold", f); }
      else if (f.kind === "fork" && d.from !== f.id && dx * dx + dy * dy < (13 + r) * (13 + r)) {
        d.from = f.id; d.vy = -60; d.y = f.y - 6;
        if (d.n > 1) { const half = drop(f.x + 9, d.y, d.n >> 1, d.gold, d.wild >> 1); half.vx = 105; half.vy = -60; half.from = f.id; d.n -= half.n; d.wild -= half.wild; d.x = f.x - 9; d.vx = -105; m.drops.push(half); }
        else { d.vx = f.side * 105; d.x = f.x + f.side * 9; f.side = -f.side; }
        say?.("fork", f);
      }
    }
    if (d.dead) continue;
    for (const q of m.mouths) {
      if (q.chew > 0 || !takes(q, d)) continue;
      const dx = d.x - q.x, dy = d.y - q.y, gap = bodyOf(q) + rad(d.n) * .4;
      if (dx * dx + dy * dy >= gap * gap) continue;
      d.dead = true; feed(m, q, d, say); break;
    }
    if (d.dead) continue;
    if (d.y > FLOOR) { d.dead = true; m.lost += d.n; say?.("spill", d); }
    else if (m.ants && d.rest > 2.2) { d.dead = true; m.lost += d.n; say?.("ant", d); }
  }
  // Drops that touch run together.
  const ds = m.drops;
  for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
    const a = ds[i], b = ds[j]; if (a.dead || b.dead || a.n + b.n > 9 || a.from !== b.from && (a.from && a.vy < 0 || b.from && b.vy < 0)) continue;
    const gap = (rad(a.n) + rad(b.n)) * .82, dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy >= gap * gap) continue;
    const n = a.n + b.n; a.x = (a.x * a.n + b.x * b.n) / n; a.y = (a.y * a.n + b.y * b.n) / n; a.vx = (a.vx * a.n + b.vx * b.n) / n; a.vy = (a.vy * a.n + b.vy * b.n) / n; a.n = n; a.wild += b.wild; a.gold = a.gold || b.gold; a.rest = Math.min(a.rest, b.rest); b.dead = true; say?.("merge", a);
  }
  if (ds.some(d => d.dead)) m.drops = ds.filter(d => !d.dead);
  if (m.drops.length > 22) m.drops.splice(0, m.drops.length - 22);
  for (const l of m.ledges) if (l.dies != null && (l.dies -= dt) <= 0) { l.gone = true; say?.("break", l); }
  if (m.ledges.some(l => l.gone)) m.ledges = m.ledges.filter(l => !l.gone);
}
// `wild` is how much of a drop came from a comb. Your own honey is the rest.
function drop(x, y, n, gold = false, wild = n) { return { x, y, vx: 0, vy: 30, n, wild, gold, rest: 0, on: 0, from: 0 }; }
// A mouth drinks what it still wants and the rest runs on down. Honey counts for what it is.
// Comb honey that arrives as one drop of exactly the right size counts twice, and a mouth
// filled with comb honey pays some of it back to your store. The queen takes no small drops.
function feed(m, q, d, say) {
  const want = wantOf(q), take = Math.min(d.n, want - q.in), whole = d.n === want && !q.in, wild = Math.min(d.wild, take);
  if (d.n > take) { const rest = drop(q.x, q.y + bodyOf(q) + 4, d.n - take, d.gold, d.wild - wild); rest.from = q.id; m.drops.push(rest); }
  q.in += take; q.wild += wild; const pts = take + (d.gold ? 2 : 0) + (whole && want > 1 ? m.hands ? take : wild : 0);
  m.got += pts;
  if (q.in < want) return say?.("sip", q, pts);
  // Half the comb honey comes back. Halves are kept until they make a whole.
  if (!m.strict || whole) m.half += q.wild;
  const back = m.half >> 1; m.half &= 1; m.honey = Math.min(CAP, m.honey + back); q.in = 0; q.wild = 0; q.i++; q.chew = q.queen ? 4 : 2.6; say?.("fed", q, pts, whole, back, d.gold);
}
// Whether a mouth will have a drop at all.
const takes = (q, d) => d.from !== q.id && (!q.queen && !q.big || d.n >= wantOf(q));

// Where the next drop from a place will run: the line of it, and who it reaches.
export function trace(m, x, y, n = 1, limit = 6) {
  const ghost = { ledges: m.ledges, bits: m.bits }, out = [], queue = [drop(x, y, n)];
  while (queue.length && out.length < 4) {
    const d = queue.shift(), pts = [tenth(d.x), tenth(d.y)]; let hit = null, how = "floor";
    for (let k = 0; k < limit * 60 && how === "floor"; k++) {
      const was = d.y; fly(ghost, d, 1 / 60); if (k % 3 === 0) pts.push(d.x, d.y);
      for (const f of m.bits) {
        const dx = d.x - f.x, dy = d.y - f.y, r = rad(d.n);
        if (f.kind === "cup" && d.from !== f.id && was <= f.y && d.y > f.y && Math.abs(dx) < 27) how = "cup";
        else if (f.kind === "jar" && was <= f.y && d.y > f.y && Math.abs(dx) < 30) how = "jar";
        else if (f.kind === "bloom" && !d.gold && d.n > 1 && dx * dx + dy * dy < (24 + r) * (24 + r)) d.gold = true;
        else if (f.kind === "fork" && d.from !== f.id && dx * dx + dy * dy < (13 + r) * (13 + r)) { const q = drop(f.x + 9, f.y - 6, Math.max(1, d.n >> 1), d.gold); q.vx = 105; q.vy = -60; q.from = f.id; queue.push(q); d.from = f.id; d.n = Math.max(1, d.n - (d.n >> 1)); d.x = f.x - 9; d.y = f.y - 6; d.vx = -105; d.vy = -60; }
      }
      for (const q of m.mouths) { if (!takes(q, d)) continue; const dx = d.x - q.x, dy = d.y - q.y, gap = bodyOf(q) + rad(d.n) * .4; if (dx * dx + dy * dy < gap * gap) { how = "mouth"; hit = q; break; } }
      if (d.y > FLOOR) { d.y = FLOOR; break; }
      if (d.rest > .5) how = "rest";
    }
    pts.push(d.x, d.y); out.push({ pts, how, hit, n: d.n, gold: d.gold });
  }
  return out;
}

// ---- ledges
function ledge(id, pts, fat) {
  const l = { id, pts, w: fat ? 11 : 5, fat, left3: fat ? null : 3, dies: null, gone: false };
  bound(l); return l;
}
function bound(l) { let a = 999, b = -999, c = 999, d = -999; for (let i = 0; i < l.pts.length; i += 2) { a = Math.min(a, l.pts[i]); b = Math.max(b, l.pts[i]); c = Math.min(c, l.pts[i + 1]); d = Math.max(d, l.pts[i + 1]); } l.left = a; l.right = b; l.top = c; l.bottom = d; }
export function length(pts) { let n = 0; for (let i = 0; i + 3 < pts.length; i += 2) n += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]); return n; }
export const cost = (len, fat) => Math.max(1, Math.round(len / (fat ? PER : PER * 3)));
const crosses = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
export function cuts(ledges, pts) {
  return ledges.filter(l => { for (let i = 0; i + 3 < pts.length; i += 2) for (let j = 0; j + 3 < l.pts.length; j += 2) if (crosses(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], l.pts[j], l.pts[j + 1], l.pts[j + 2], l.pts[j + 3])) return true; return false; });
}

const isComb = f => f.kind === "comb" || f.kind === "bigcomb";
export const free = (bits, combs, own) => SOCKETS.filter(([x, y]) => !combs.some(c => c.x === x && c.y === y) && !bits.some(f => f.id !== own && f.x === x && f.y === y));
const bit = (s, kind, combs = s.combs) => { const [x, y] = kind === "comb" || kind === "bigcomb" ? free(s.bits, combs)[0] ?? SOCKETS[3] : PIECES[kind].at ?? [0, 0]; return { id: s.ids++, kind, x, y, n: 0, wild: 0, gold: false, tip: 0, wait: .6, side: -1 }; };
const slots = s => s.level >= 5 ? 2 : 3;
const hive = s => HIVES[s.stage];

function enter(s) {
  const q = s.ahead, h = HIVES[s.stage];
  Object.assign(s, { mouths: q.mouths, combs: q.combs.map(c => ({ ...c, wait: .5 })), drops: [], got: 0, light: s.k.light, go: false, clock: 0, lost: 0, act: null, drag: 0, frost: h.law === "frost", ants: h.law === "ants" || s.level >= 2, ahead: null, moved: false, rate: 1 });
  if (s.level >= 3) s.ledges = [];
  for (const f of s.bits) { f.n = 0; f.wild = 0; f.gold = false; f.tip = 0; f.wait = .6; if (isComb(f) && s.combs.some(c => c.x === f.x && c.y === f.y)) [f.x, f.y] = free(s.bits, s.combs, f.id)[0]; }
  s.turns++; s.emit("hive");
}
function cleared(s) {
  const spare = Math.floor(s.light / 6), pay = 3 + spare; s.honey = Math.min(CAP, s.honey + pay); s.score += Math.round(s.light) * 2 + 20; s.act = null; s.go = false; s.rate = 1;
  s.emit("clear", { pay, spare });
  if (s.stage === HIVES.length - 1) return s.win("Eight hives fed and the queen asleep.");
  s.ahead = layout(s, s.stage + 1);
  const early = s.stage === 0, pool = (early ? ["comb", "cup", "fan", "bigcomb", "jar"] : Object.keys(PIECES)).filter(k => !s.bits.some(f => f.kind === k && (k === "hands" || k === "jar"))).map(id => ({ id, ...PIECES[id] }));
  const next = HIVES[s.stage + 1];
  s.turns++; offer(s, { what: "take", see: true, title: "Take one", line: "Next: " + next.name + ". Feed " + next.goal + "." + (next.law ? " " + next.say : ""), cards: deal(s, pool), extra: [{ id: "skip", name: "Take 8 honey instead" }] });
}
function next(s) { s.stage++; enter(s); }

// The thumb. Still: a drop swells. Moving: a rope pours, and sets where it was pulled.
function penAt(input) { return { x: clamp(input.x, 10, 390), y: clamp(input.y - LIFT, TOP, FLOOR - 16) }; }
function touch(s, input, dt) {
  const p = penAt(input), real = dt / s.rate;
  if (input.pressed) {
    const held = s.go ? null : s.bits.find(f => f.kind !== "hands" && Math.hypot(f.x - p.x, f.y - p.y) < 36 || f.kind !== "hands" && Math.hypot(f.x - input.x, f.y - input.y) < 30);
    if (held) { s.drag = held.id; s.emit("lift", held); return; }
    s.go = true; s.act = { kind: "hold", x: tenth(p.x), y: tenth(p.y), ox: tenth(p.x), oy: tenth(p.y), t: 0, size: 1, pts: [tenth(p.x), tenth(p.y)], len: 0 }; s.emit("dip", p);
    return;
  }
  if (s.drag) {
    const f = s.bits.find(q => q.id === s.drag);
    // A comb goes to whichever empty hole in the wall is nearest; the rest go anywhere.
    if (input.down || input.released) {
      if (isComb(f)) [f.x, f.y] = free(s.bits, s.combs, f.id).reduce((a, b) => Math.hypot(b[0] - input.x, b[1] - input.y) < Math.hypot(a[0] - input.x, a[1] - input.y) ? b : a);
      else { f.x = tenth(clamp(p.x, 34, 366)); f.y = tenth(clamp(p.y, 190, 670)); }
    }
    if (!input.down) { s.drag = 0; if (input.released) s.emit("place", f); }
    return;
  }
  const a = s.act; if (!a) return;
  if (!input.down && !input.released) { s.act = null; s.rate = 1; return; }
  a.t += real;
  const n = a.pts.length, far = Math.hypot(p.x - a.pts[n - 2], p.y - a.pts[n - 1]);
  if (a.kind === "hold" && Math.hypot(p.x - a.ox, p.y - a.oy) > 20) { a.kind = "draw"; }
  if (a.kind === "hold") {
    const size = Math.max(0, Math.min(1 + Math.floor(a.t / SWELL), 6, s.honey));
    if (size > a.size) s.emit("swell", { x: a.x, y: a.y, n: size }); a.size = size; a.x = tenth(p.x); a.y = tenth(p.y); a.pts = [a.x, a.y];
  } else if ((far >= 14 || input.released && far > 3) && a.len < REACH) {
    a.pts.push(tenth(p.x), tenth(p.y)); a.len += far;
    s.emit("ink", { x: p.x, y: p.y, fat: a.len / Math.max(.05, a.t) < FAST, n: a.pts.length >> 1 });
  }
  s.rate = a.kind === "draw" ? .3 : 1;
  if (!input.released) return;
  s.act = null; s.rate = 1;
  if (a.kind === "hold") {
    if (a.size < 1) { s.emit("dry", p); return; }
    s.honey -= a.size; s.drops.push(drop(a.x, a.y, a.size, false, 0)); s.poured += a.size; s.emit("drop", { x: a.x, y: a.y, n: a.size }); return;
  }
  const speed = a.len / Math.max(.05, a.t), cut = speed > SLASH ? cuts(s.ledges, a.pts) : [];
  if (cut.length) { for (const l of cut) { const back = Math.floor(cost(length(l.pts), l.fat) / 2); s.honey = Math.min(CAP, s.honey + back); s.emit("cut", { x: p.x, y: p.y, back, pts: l.pts }); } s.ledges = s.ledges.filter(l => !cut.includes(l)); return; }
  if (a.len < 30) return;
  if (s.frost) { s.emit("frozen", p); return; }
  lay(s, a.pts, speed < FAST);
}
// Smoothed, paid for, and if the store is short only as long as it can pay for.
function lay(s, raw, fat) {
  if (s.honey < 1) return s.emit("dry", { x: raw[0], y: raw[1] });
  const most = (s.honey + .49) * (fat ? PER : PER * 3), pts = [raw[0], raw[1]]; let len = 0;
  for (let i = 2; i < raw.length; i += 2) {
    const end = i === raw.length - 2, x = end ? raw[i] : tenth((raw[i - 2] + 2 * raw[i] + raw[i + 2]) / 4), y = end ? raw[i + 1] : tenth((raw[i - 1] + 2 * raw[i + 1] + raw[i + 3]) / 4), step = Math.hypot(x - pts.at(-2), y - pts.at(-1));
    if (len + step > most) break; len += step; pts.push(x, y);
  }
  if (pts.length < 4) return;
  const price = Math.min(s.honey, cost(len, fat)), l = ledge(s.ids++, pts, fat);
  s.honey -= price; s.ledges.push(l); s.built += price;
  if (s.ledges.length > KEEP) { const old = s.ledges.shift(); s.emit("break", old); }
  s.emit("set", { x: pts.at(-2), y: pts.at(-1), fat, price, pts });
}

// ---- a person's way of playing, for the simulated players. One hand, one pair of eyes: it looks
// at the hive, drags its pieces where they help, cuts what no longer does, pulls what pays for
// itself, and drops by hand when the machine will not make it. Players differ only in what
// they are willing to pay and what they take.
const swell = (x, y, n) => ({ path: [[0, x, y + LIFT], [(n - 1) * SWELL + .16, x, y + LIFT]], lift: true });
function pour(pts, speed) {
  const path = [[0, pts[0], pts[1] + LIFT]]; let t = 0;
  for (let i = 2; i < pts.length; i += 2) { t += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]) / speed; path.push([t, pts[i], pts[i + 1] + LIFT]); }
  return { path, lift: true };
}
const straight = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 20)), out = []; for (let i = 0; i <= n; i++) out.push(tenth(ax + (bx - ax) * i / n), tenth(ay + (by - ay) * i / n)); return out; };
// How the hive would do, left alone, for some seconds.
function flow(s, bits, ledges, seconds) {
  const m = { clock: 0, got: 0, honey: 0, half: 0, lost: 0, drops: [], ants: s.ants, strict: s.strict, hands: bits.some(f => f.kind === "hands"), ledges: ledges.map(l => ({ ...l, left3: l.left3, dies: null, gone: false })), bits: bits.map(f => ({ ...f, n: 0, wild: 0, gold: false, tip: 0, wait: .6 })), mouths: s.mouths.map(q => ({ ...q, chew: 0, in: 0, wild: 0 })), combs: s.combs.map(c => ({ ...c, wait: .5 })) };
  const need = hive(s).goal - s.got; let at = seconds;
  for (let t = 0; t < seconds; t += 1 / 50) { run(m, 1 / 50); if (m.got >= need && at === seconds) at = t; }
  return { got: m.got, honey: m.honey, at, need };
}
// What a setup is worth to somebody with this much light left.
function value(s, bits, ledges, light) {
  const seen = Math.min(light, 24), f = flow(s, bits, ledges, seen), all = f.got * light / seen;
  // A margin over the goal is worth having, because a thumb is not as exact as a plan.
  return Math.min(f.need, all) + Math.min(f.need * .4, Math.max(0, all - f.need)) * .4 + (f.at < seen ? (light - f.at) * .2 : 0) + Math.min(f.honey * light / seen, CAP - s.honey) * .5;
}
// Ledges worth thinking about: from where honey runs now to each mouth.
function candidates(s, bits = s.bits, ledges = s.ledges) {
  const m = { ledges, bits, mouths: s.mouths }, starts = [], out = [];
  for (const c of [...s.combs, ...bits.filter(isComb).map(f => ({ x: f.x, y: f.y, n: 1 }))]) for (const t of trace(m, c.x, c.y + 16, c.n, 4)) {
    starts.push([c.x + (c.x < 200 ? -4 : 4), c.y + 44]);
    for (let i = 2; i < t.pts.length; i += 2) if (t.pts[i + 1] > c.y + 190 && t.pts[i - 1] <= c.y + 190) starts.push([t.pts[i], t.pts[i + 1] + 14]);
  }
  for (const f of bits) if (f.kind === "cup" || f.kind === "fork") starts.push([f.x, f.y + 52]);
  const goals = [...s.mouths.map(q => [q.x0, q.y, bodyOf(q)]), ...bits.filter(f => f.kind === "cup" || f.kind === "jar" || f.kind === "fork").map(f => [f.x, f.y, 14])];
  for (const [sx, sy] of starts) for (const [gx, gy] of goals) {
    const way = gx > sx ? 1 : -1; if (Math.abs(gx - sx) < 30) continue;
    for (const [off, rise] of [[34, 62], [64, 92]]) {
      const ax = clamp(sx - way * 18, 12, 388), bx = gx - way * off, by = gy - rise; if (by < sy + 14 || (bx - ax) * way < 20) continue;
      const pts = straight(ax, sy, bx, by); if (length(pts) <= REACH) out.push(pts);
    }
  }
  return out;
}
const SPOTS = [70, 135, 200, 265, 330].flatMap(x => [250, 350, 450, 550].map(y => [x, y]));
const FANS = [40, 90, 310, 360].flatMap(x => [220, 300, 380, 460, 540].map(y => [x, y]));
// Where each piece would do best, then which ledges pay for themselves. `who.price` is what a
// unit of honey is worth to this player, set against fed honey.
export function design(s, who, bits = s.bits, honey = s.honey, light = s.light) {
  let set = bits.map(f => ({ ...f })), ledges = s.ledges.slice(), store = honey, id = 9000; const moves = [], pulls = [], cut = [];
  if (who.price < 50) {
    for (const l of ledges.slice()) if (value(s, set, ledges.filter(q => q !== l), light) >= value(s, set, ledges, light) + (who.price > 1 ? .5 : -.01)) { ledges = ledges.filter(q => q !== l); cut.push(l.id); store += Math.floor(cost(length(l.pts), l.fat) / 2); }
  }
  const lay1 = () => {
    let best = null; const base = value(s, set, ledges, light);
    for (const pts of candidates(s, set, ledges)) {
      const fat = light > 14, price = cost(length(pts), fat); if (price > store - who.reserve) continue;
      const gain = value(s, set, [...ledges, ledge(id, pts, fat)], light) - base - price * who.price;
      if (gain > .4 && (!best || gain > best.gain)) best = { gain, pts, fat, price };
    }
    if (!best || !s.frost && ledges.length >= KEEP) return false;
    ledges.push(ledge(id++, best.pts, best.fat)); pulls.push(best); store -= best.price; return true;
  };
  if (!s.frost && who.price < 50) lay1();
  // Pieces that stay put are tried in every spot with the ledges so far; a cup or a fork
  // earns nothing until something leads to it, so it is tried where the honey already runs.
  for (const f of set) {
    if (f.kind === "hands") continue;
    let spots = isComb(f) ? free(set, s.combs, f.id) : f.kind === "fan" ? FANS : SPOTS;
    if (f.kind === "bloom" || f.kind === "cup" || f.kind === "fork" || f.kind === "jar") {
      spots = []; for (const c of sources({ combs: s.combs, bits: set })) for (const t of trace({ ledges, bits: set.filter(q => q !== f), mouths: s.mouths }, c.x, c.y + 16, c.n, 4)) for (let i = f.kind === "jar" && t.how === "floor" ? t.pts.length - 8 : 8; i < t.pts.length; i += 10) if (t.pts[i + 1] > 210 && t.pts[i + 1] < 640) spots.push([tenth(clamp(t.pts[i], 34, 366)), tenth(t.pts[i + 1] + 16)]);
      if (f.kind === "cup") for (const q of s.mouths) if (wantOf(q) >= 3) spots.push([tenth(q.x0), tenth(q.y - 110)]);
    }
    const was = [f.x, f.y]; let best = [value(s, set, ledges, light), was];
    for (const spot of spots.slice(0, 24)) {
      [f.x, f.y] = spot; let v = value(s, set, ledges, light);
      // A cup alone feeds nothing; see whether a ledge to it would change that.
      if (f.kind === "cup" && !s.frost) for (const q of s.mouths) if (wantOf(q) >= 3 && Math.abs(q.x0 - f.x) < 40) v += .1;
      if (v > best[0] + .05) best = [v, spot];
    }
    [f.x, f.y] = best[1]; if (f.x !== was[0] || f.y !== was[1]) moves.push({ id: f.id, x: f.x, y: f.y });
  }
  if (!s.frost && who.price < 50) for (let i = 0; i < 3 && lay1(); i++);
  return { moves, pulls, cut, value: value(s, set, ledges, light), store };
}
// The same hive as it will be, with a set of pieces, so a card can be weighed before it is taken.
function tried(s, bits) {
  const q = s.ahead, h = HIVES[s.stage + 1];
  return { stage: s.stage + 1, level: s.level, got: 0, honey: s.honey, light: s.k.light, mouths: q.mouths, combs: q.combs.map(c => ({ ...c, wait: .5 })), bits, ledges: s.level >= 3 ? [] : s.ledges, frost: h.law === "frost", ants: h.law === "ants" || s.level >= 2, strict: s.strict };
}
function outlook(s, bits, honey, who) {
  const t = tried(s, bits); t.honey = honey;
  const d = design(t, who, bits, honey, t.light);
  // What the hand can add on top, by dropping what the store can afford.
  return d.value + Math.min(Math.max(0, hive(t).goal - d.value), d.store * (bits.some(f => f.kind === "hands") ? 1.7 : .9)) * .7 + d.store * .15;
}
const combsOf = (s, bits) => bits.map(f => isComb(f) && s.ahead.combs.some(c => c.x === f.x && c.y === f.y) ? { ...f, x: free(bits, s.ahead.combs, f.id)[0][0], y: free(bits, s.ahead.combs, f.id)[0][1] } : f);
function weigh(s, ask) {
  const who = { price: 0, reserve: 0 };
  if (ask.what === "swap") {
    const scores = ask.cards.map(c => outlook(s, combsOf(s, [...s.bits.filter(f => String(f.id) !== c.id), bit({ ids: 500, bits: s.bits.filter(f => String(f.id) !== c.id), combs: s.ahead.combs }, ask.got, s.ahead.combs)]), s.honey, who));
    const keep = outlook(s, combsOf(s, s.bits), s.honey, who), top = Math.max(...scores);
    return keep >= top ? ask.cards.length : scores.indexOf(top);
  }
  const scores = ask.cards.map(c => {
    let bits = s.bits.slice(); if (bits.length >= slots(s)) bits = bits.slice(1);
    return outlook(s, combsOf(s, [...bits, bit({ ids: 500, bits, combs: s.ahead.combs }, c.id, s.ahead.combs)]), s.honey, who) + LASTS[c.id];
  });
  const skip = outlook(s, combsOf(s, s.bits), Math.min(CAP, s.honey + 8), who), top = Math.max(...scores);
  return skip > top ? ask.cards.length : scores.indexOf(top);
}
// What a piece is still worth after the hive in view.
const LASTS = { comb: 3, bigcomb: 2.5, cup: 2, fork: 1.5, fan: 1.5, bloom: 1.5, jar: 1, hands: 2 };
// What each piece would be worth for the hive to come, added to what is already held.
export function appraise(s, kinds, who = { price: .2, reserve: 0 }) {
  return Object.fromEntries([["none", s.honey], ...kinds.map(k => [k, s.honey])].map(([k, honey]) => {
    const bits = k === "none" ? s.bits : [...s.bits, bit({ ids: 500, bits: s.bits, combs: s.ahead.combs }, k, s.ahead.combs)];
    return [k, outlook(s, combsOf(s, bits), honey, who)];
  }));
}
function only(kind) {
  return (s, ask, r) => {
    if (ask.what === "swap") { const i = ask.cards.findIndex(c => c.kind !== kind); return ask.got === kind && i >= 0 ? i : ask.cards.length; }
    const i = ask.cards.findIndex(c => c.id === kind); if (i >= 0) return i;
    return s.bits.length < slots(s) - 1 ? r.int(ask.cards.length) : ask.cards.length;
  };
}
function playing(who, shake = 4) {
  return (s, m) => {
    const me = m.me ??= { stage: -1, todo: [], doing: null, wait: 0 };
    if (me.stage !== s.stage || me.moved !== s.moved) { me.stage = s.stage; me.moved = s.moved; me.todo = null; me.doing = null; me.wait = .5; me.look = 6; }
    if (me.doing) { const want = me.doing(); if (want) return want; me.doing = null; me.wait = .3; }
    if ((me.wait -= DT) > 0) return { down: false };
    const act = gesture => { me.doing = follow(gesture, { down: false, x: 200, y: 500 }, { shake, r: m.r }); return me.doing(); };
    if (!me.todo) {
      const d = s.stage === 0 ? { moves: [], cut: [], pulls: [] } : design(s, who, s.bits, s.honey, s.light);
      me.todo = [
        ...d.moves.map(v => ({ move: v })),
        ...d.cut.map(id => ({ cut: id })),
        ...d.pulls.map(p => ({ pull: p })),
      ];
    }
    // Look again now and then. Someone who never looks at the light keeps building to the end.
    if (!me.todo.length && s.go && s.stage > 0 && !s.frost && (me.look -= DT) <= 0) {
      me.look = 9;
      if (s.light > 5) me.todo = design(s, who, s.bits, s.honey, s.light).pulls.map(p => ({ pull: p }));
    }
    const job = me.todo.shift();
    if (job) {
      if (job.move) {
        const f = s.bits.find(q => q.id === job.move.id); if (!f || s.go) return { down: false };
        // Press on the piece itself, then carry it so the pen ends where it should sit.
        return act({ path: [[0, f.x, f.y], [.25, job.move.x, job.move.y + LIFT]], lift: true });
      }
      if (job.cut) {
        const l = s.ledges.find(q => q.id === job.cut); if (!l) return { down: false };
        const i = (l.pts.length >> 2) * 2, x = l.pts[i], y = l.pts[i + 1], x2 = l.pts[i + 2] ?? x + 10, y2 = l.pts[i + 3] ?? y, d = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / d, ny = (x2 - x) / d, cx = (x + x2) / 2, cy = (y + y2) / 2;
        return act(pour(straight(cx + nx * 55, cy + ny * 55, cx - nx * 55, cy - ny * 55), 2400));
      }
      return act(pour(job.pull.pts, job.pull.fat ? 430 : 800));
    }
    // By hand: when the machine will not get there in time.
    if (s.ask || s.over) return { down: false };
    const need = hive(s).goal - s.got, coming = sources(s).length ? flow(s, s.bits, s.ledges, Math.min(16, s.light)) : { got: 0 }, will = coming.got * s.light / Math.max(1, Math.min(16, s.light));
    me.wait = .25;
    const falling = s.drops.reduce((n, d) => n + (d.vy > 40 && !d.from && !d.on ? d.n : 0), 0);
    if (!s.go) return act({ path: [[0, 200, 690], [.1, 215, 690]], lift: true });
    if (!who.eager && (will >= need * 1.25 || s.light > 24 && who.reserve > 5)) return { down: false };
    // Late, and the store is what stands between: cash old ledges in.
    if (s.honey < 2 && s.light < 14 && s.ledges.length && will < need * .5) { me.todo = [{ cut: s.ledges[0].id }]; return { down: false }; }
    const keep = s.light < 16 ? 0 : who.reserve;
    let best = null;
    for (const q of s.mouths) {
      if (q.chew > .15) continue;
      const n = wantOf(q) - q.in; if (n > s.honey - keep || n > 6 || n < 1) continue;
      if (s.drops.some(d => Math.abs(d.x - q.x) < 34 && d.y < q.y && d.y > q.y - 200 && d.vy > 0)) continue;
      const worthIt = 1 - (q.sway ? .2 : 0);
      if (!best || worthIt > best.worthIt || worthIt === best.worthIt && n > best.n) best = { q, n, worthIt };
    }
    if (!best || falling >= need) return { down: false };
    const { q, n } = best, lead = q.sway ? q.x0 + q.sway * Math.sin((s.clock + .3 + (n - 1) * SWELL + .45) * 1.1 + q.ph) : q.x;
    for (const up of [110, 70, 46]) { const y = q.y - up, t = trace({ ledges: s.ledges, bits: s.bits, mouths: s.mouths }, lead, y, n, 3)[0]; if (t.hit === q) return act(swell(lead, y, n)); }
    return act(swell(lead, q.y - 46, n));
  };
}

export default {
  id: "honey", name: "Honey Works", how: "Hold to drop honey. Drag to build with it.", tip: "A ledge is honey spent once that feeds all day.", tint: "#6a3408",
  music: { root: 2, bpm: 84 }, bloom: .45, cover: .7, demo: 1, unseen: ["ids", "poured", "built"],
  tune: { light: [40, 20, 70] },
  ladder: [
    "Sips pay no honey back. Only a whole drop does.",
    "Ants come to every hive. Honey must keep moving.",
    "Ledges melt between hives.",
    "Halfway through, the mouths change seats.",
    "Room for two pieces only.",
  ],
  begin(s) {
    Object.assign(s, { turns: 0, stage: 0, honey: 14, half: 0, ids: 1, bits: [], ledges: [], poured: 0, built: 0, hands: false, strict: s.level >= 1, ahead: null, heat: .15, note: "" });
    s.ahead = layout(s, 0); enter(s); s.fx.length = 0;
  },
  step(s, input, dt) {
    touch(s, input, dt);
    if (s.go) {
      const was = s.light; s.light -= dt;
      const say = (kind, o, a, b, c, gold) => s.emit(kind, { x: tenth(o.x ?? o.pts[0]), y: tenth(o.y ?? o.pts[1]), a: a ?? o.n ?? 0, whole: !!b, back: c ?? 0, gold: !!gold, queen: !!o.queen, pts: o.pts });
      const before = s.got; run(s, dt, say); s.score += (s.got - before) * 10;
      if (s.level >= 4 && !s.moved && s.light < s.k.light / 2) { s.moved = true; const seats = s.mouths.map(q => [q.x0, q.y]); s.mouths.forEach((q, i) => { [q.x0, q.y] = seats[(i + 1) % seats.length]; }); s.emit("move"); }
      if (s.got >= hive(s).goal) cleared(s);
      else if (s.light <= 0) { s.light = 0; const short = hive(s).goal - s.got; s.end(hive(s).name + ": the light went " + short + " short" + (s.honey < 2 ? ", and the store was dry." : ".")); }
      else if (was > 8 && s.light <= 8) s.emit("dusk");
    }
    const h = hive(s); s.meter = s.light / s.k.light;
    s.note = "Hive " + (s.stage + 1) + " of " + HIVES.length + "  ·  fed " + s.got + " of " + h.goal;
    s.heat = clamp(.12 + s.stage * .07 + (s.go ? s.got / h.goal * .25 : 0), 0, 1);
  },
  chosen(s, id, ask) {
    if (ask.what === "swap") {
      if (id !== "keep") { s.bits = s.bits.filter(f => String(f.id) !== id); s.hands = s.bits.some(f => f.kind === "hands"); take(s, ask.got); }
      return next(s);
    }
    if (id === "skip") { s.honey = Math.min(CAP, s.honey + 8); return next(s); }
    if (s.bits.length >= slots(s)) return offer(s, { what: "swap", got: id, see: true, title: "Give one up", line: "You have room for " + slots(s) + ". " + PIECES[id].name + " takes its place.", cards: s.bits.map(f => ({ ...PIECES[f.kind], id: String(f.id), kind: f.kind })), extra: [{ id: "keep", name: "Keep what I have" }] });
    take(s, id); next(s);
  },

  // ---- simulated players
  // For the general mind: swells over the hungry, ledges from where the honey runs now, and waiting.
  moves(s, input, r) {
    const list = [{ path: [[.3, null, null]], lift: true }, { path: [[.8, null, null]], lift: true }];
    for (const q of s.mouths) {
      const want = wantOf(q) - q.in;
      for (let n = Math.max(1, want - 1); n <= Math.min(6, want + 1); n++) list.push(swell(q.x + r.in(-6, 6), q.y - r.in(60, 130), n));
    }
    const lines = candidates(s);
    for (let i = 0; i < 10 && lines.length; i++) list.push(pour(lines.splice(r.int(lines.length), 1)[0], r() < .7 ? 420 : 800));
    for (let i = 0; i < 6; i++) list.push(swell(r.in(30, 370), r.in(TOP, 560), 1 + r.int(4)));
    return list;
  },
  worth(s) {
    let sum = s.honey * 6 + s.stage * 500; const need = hive(s).goal - s.got, m = { ledges: s.ledges, bits: s.bits, mouths: s.mouths };
    let coming = 0;
    for (const c of sources(s)) for (const t of trace(m, c.x, c.y + 16, c.n, 4)) if (t.hit) coming += Math.min(t.n, wantOf(t.hit)) * s.light / 2.2;
    for (const d of s.drops) { const t = trace(m, d.x, d.y, d.n, 2)[0]; if (t.hit) coming += d.n === wantOf(t.hit) && d.wild > 1 ? d.n * 2 : Math.min(d.n, wantOf(t.hit)); }
    return sum + Math.min(need, coming) * 9 + s.mouths.reduce((n, q) => n + q.in * 6, 0);
  },
  players: {
    planner: { pick: weigh, price: 0, reserve: 0 },
    careless: { pick: (s, ask, r) => r.int(ask.cards.length), price: 0, reserve: 0 },
    greedy: { pick: weigh, price: 99, reserve: 0, eager: true },
    timid: { pick: weigh, price: 2.5, reserve: 10 },
    ...Object.fromEntries(["comb", "bigcomb", "cup", "fan", "fork", "bloom", "jar", "hands"].map(k => ["only " + k, { pick: only(k), price: 0, reserve: 0 }])),
  },
  tally: s => ({ hives: s.won ? HIVES.length : s.stage, built: s.built, poured: s.poured, turns: s.turns, lost: s.lost, t: Math.round(s.real) }),
  hand: who => playing(who),

  // ---- what is seen
  draw(g, s, input) {
    const h = hive(s);
    meadow(g, s);
    if (s.ask) return preview(g, s);
    // Where the free honey runs, so a ledge can be aimed without a steady hand.
    const a = s.act, trying = a?.kind === "draw" && a.len >= 30 && !s.frost && !(a.len / Math.max(.05, a.t) > SLASH) ? ledge(-1, a.pts, a.len / Math.max(.05, a.t) < FAST) : null, m = { ledges: trying ? [...s.ledges, trying] : s.ledges, bits: s.bits, mouths: s.mouths }, marked = new Map();
    for (const c of sources(s)) for (const t of trace(m, c.x, c.y + 16, c.n)) path(g, s, t, marked);
    if (a?.kind === "hold" && a.size > 0) for (const t of trace(m, a.x, a.y, a.size, 4)) path(g, s, t, marked, true);
    for (const q of s.mouths) creature(g, s, q, marked.get(q));
    for (const f of s.bits) piece(g, s, f, !s.go);
    for (const c of s.combs) comb(g, c.x, c.y, c.n, "#e8930f", s.go ? c.wait / c.every : 1);
    for (const l of s.ledges) rope(g, l.pts, l.fat, l.dies != null ? .5 + .5 * Math.sin(s.real * 30) : 1, l.left3);
    for (const d of s.drops) bead(g, d.x, d.y, d.n, d.gold);
    // What the thumb is doing, just above it.
    if (a) {
      const p = penAt(input);
      if (a.kind === "draw") { const fast = a.len / Math.max(.05, a.t); rope(g, a.pts.concat([p.x, p.y]), fast < FAST, .85, null); const price = s.frost ? 0 : cost(a.len, fast < FAST); if (fast <= SLASH) text(g, s.frost ? "frost" : price > s.honey ? "no more honey" : (fast < FAST ? "ledge " : "thread ") + price, clamp(p.x, 60, 340), p.y - 26, 15, s.frost ? "#bfe4ff" : price > s.honey ? "#ff9d8a" : "#fff0c4"); }
      else { bead(g, a.x, a.y, a.size, false); for (let i = 0; i < Math.min(6, s.honey); i++) disc(g, a.x - 20 + i * 8, a.y - rad(a.size) - 10, i < a.size ? 3 : 2, i < a.size ? "#fff6c9" : "#ffffff40"); }
      line(g, [{ x: p.x, y: p.y + (a.kind === "hold" ? rad(a.size) + 2 : 4) }, { x: input.x, y: input.y - 14 }], "#ffe9bd30", 1.5);
    }
    store(g, s);
    // One thing said at a time.
    if (!s.go && !a && !s.drag) {
      const words = s.bits.some(f => f.kind !== "hands") && s.stage === 1 ? "Drag your new piece to move it. " + h.say : h.say || "Look. Then pour.";
      text(g, h.name, 200, 236, 24, "#fff2c4"); wrap(g, words, 200, 264, 300, 15, "#f6d9a8", "center", 3);
      if (s.stage === 0) { const u = (s.real * .6) % 1, q = s.mouths[0], y = q.y - 150, n = 1; ring(g, q.x, y, rad(n) + 8, "#fff3c9", 2); if (u > .35) bead(g, q.x, y, n, false); text(g, "hold, lift", q.x, y - 30, 14, "#ffe9bd"); finger2(g, q.x, y + LIFT, u < .8); }
      if (s.stage === 1) { const u = Math.min(1, (s.real * .45) % 1.3), from = s.combs[0], to = s.mouths[0], x0 = from.x + (to.x > from.x ? -22 : 22), y0 = from.y + 140, x1 = to.x + (to.x > from.x ? -50 : 50), y1 = to.y - 80; rope(g, [x0, y0, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u], true, .35, null); finger2(g, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + LIFT, true); }
    }
  },
  card(g, it, x, y, r, s) { const kind = it.kind ?? it.id; picture(g, kind, x, y, r / 34); },

  fx: {
    hive(k, e, s) { k.clear(); k.sound("chord", [0, 4, 7, 9].map(n => n + s.stage % 3), .08, .12); },
    dip(k, e) { k.sound("gulp", .1); k.ring(e.x, e.y, 20, "#ffd27a", 2); k.buzz(5); },
    swell(k, e) { k.sound("note", 2 + e.n * 2, .12, .18); k.ring(e.x, e.y, rad(e.n) + 10, "#fff2b8", 2, .25); k.buzz(6); },
    drop(k, e) { k.sound("drop", 12 - e.n, .14); },
    ink(k, e) { if (e.n % 3 === 0) k.sound("note", e.fat ? 2 + e.n % 12 / 2 | 0 : 9 + e.n % 9 / 2 | 0, .05, e.fat ? .3 : .12); },
    set(k, e) { k.sound("chord", e.fat ? [2, 7] : [9, 14], .09, .05); k.sound("thud", .2); k.buzz(12); for (let i = 0; i < e.pts.length; i += 6) k.burst(e.pts[i], e.pts[i + 1], "#ffe27a", { n: 2, speed: 40, size: 2.5, life: .5 }); k.say(e.x, e.y - 16, "-" + e.price, "#ffc27a", 15); },
    cut(k, e) { k.sound("snap", .8); k.shake(5); k.buzz(20); for (let i = 0; i < e.pts.length; i += 4) k.burst(e.pts[i], e.pts[i + 1], "#ffb43a", { n: 3, speed: 110, size: 3.5, pull: 500 }); if (e.back) k.say(e.x, e.y - 20, "+" + e.back + " back", "#fff0c4", 16); },
    break(k, e) { k.sound("tick", .1); k.burst(e.x, e.y, "#ffd257", { n: 10, speed: 90, size: 3, pull: 400 }); },
    frozen(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 20, "nothing sets in the frost", "#bfe4ff", 15); },
    dry(k) { k.sound("bad"); k.say(178, 112, "store is empty", "#ff9d8a", 15); },
    lift(k, e) { k.sound("pluck", 7, .1); k.ring(e.x, e.y, 34, "#ffffff", 2); },
    place(k, e) { k.sound("chord", [4, 9], .08, .04); k.ring(e.x, e.y, 46, "#ffe27a", 3); k.buzz(10); },
    drip(k) { k.sound("tick", .03); },
    cup(k, e) { k.sound("note", 4 + e.a * 2, .12, .2); },
    tip(k, e) { k.sound("gulp", .5); k.ring(e.x, e.y + 24, 26, "#8fd6ff", 3); },
    jar(k, e) { k.sound("pluck", 9, .09); k.say(e.x, e.y - 24, "+" + e.a, "#d9c6ff", 14); },
    gold(k, e) { k.sound("note", 14, .08, .3); k.burst(e.x, e.y, "#fff6c9", { n: 7, speed: 90, size: 3 }); },
    fork(k, e) { k.sound("tick", .12); k.ring(e.x, e.y, 20, "#ff9ac1", 2); },
    merge(k, e) { k.sound("gulp", .25); k.ring(e.x, e.y, 18 + e.a * 2, "#ffd27a", 2); },
    sip(k, e) { k.sound("note", 6, .14, .2); k.burst(e.x, e.y, "#ffcf4a", { n: 5, speed: 70, size: 3, pull: 260 }); if (e.a) k.say(e.x, e.y - 40, "+" + e.a, "#ffe27a", 16); },
    fed(k, e) {
      const note = Math.min(14, 4 + Math.round(e.a));
      k.sound("note", note, .26, .5); k.burst(e.x, e.y, "#ffcf4a", { n: 10 + e.a * 2, speed: 160, size: 4.5, pull: 260 }); k.say(e.x, e.y - 42, (e.whole && e.a > 2 ? "whole drop +" : "+") + Math.round(e.a), e.whole ? "#fff2b8" : "#ffd27a", Math.min(34, 17 + e.a * 1.5)); k.buzz(14);
      if (e.whole && e.a > 2) { k.sound("chord", [5, 9, 12], .1, .05); k.sound("thud", .4); k.ring(e.x, e.y, 56 + e.a * 4, "#fff2b8", 5, .5); }
      if (e.queen) { k.sound("chord", [5, 7, 9, 12, 14, 17], .13, .05); k.sound("thud", 1); k.flash("#ffd98a", .3); k.shake(11); k.buzz(40, 30, 80); }
    },
    spill(k, e) { k.sound("thud", .06); k.burst(e.x, FLOOR, "#e8930f", { n: 4, speed: 70, size: 3, dir: -Math.PI / 2, wide: 2, pull: 400 }); },
    ant(k, e) { k.sound("tick", .1); k.say(e.x, e.y - 18, "ants", "#ff9d8a", 14); },
    dusk(k) { k.sound("chord", [0, 3], .12, .2); k.flash("#7a2a6a", .2); },
    move(k) { k.sound("chord", [3, 6, 10], .1, .1); k.say(200, 330, "they change seats", "#eed0ff", 22); },
    clear(k, e) {
      k.sound("chord", [0, 2, 4, 5, 7, 9, 10, 12], .12, .07); k.sound("thud", 1); k.flash("#ffdf80", .45); k.shake(12); k.buzz(40, 30, 40, 30, 120);
      for (let i = 0; i < 3; i++) k.ring(200, 420, 110 + i * 90, "#ffd257", 8 - i * 2, .7 + i * .2);
      for (let i = 0; i < 6; i++) k.burst(40 + i * 64, 500 + i % 2 * 80, ["#ff9ac1", "#ffd257", "#9db1ff"][i % 3], { n: 14, speed: 220, size: 6, life: 1.1, pull: 180 });
      k.say(200, 200, "hive fed", "#fff2b8", 34);
    },
    offer(k) { k.sound("chord", [7, 12], .06, .08); },
    take(k) { k.sound("pluck", 12, .09); },
    chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
  },
};
function take(s, id) { if (id === "hands") s.hands = true; s.bits.push(bit(s, id)); s.emit("take", { id }); }
export const sources = s => [...s.combs, ...s.bits.filter(f => f.kind === "comb" || f.kind === "bigcomb").map(f => ({ x: f.x, y: f.y, n: f.kind === "comb" ? 1 : 2 }))];

// ---- pictures
function path(g, s, t, marked, hand) {
  const q = t.hit; let color = "#ffd9a055";
  if (q) { const fits = t.n === wantOf(q) - q.in; color = fits ? "#fff6c9" : "#ffd27a"; marked.set(q, fits ? 2 : marked.get(q) ?? 1); }
  else if (t.how === "cup" || t.how === "jar" || t.how === "rest") color = "#8fd6ffaa";
  const pts = []; for (let i = 0; i < t.pts.length; i += 2) pts.push({ x: t.pts[i], y: t.pts[i + 1] });
  g.setLineDash([2, 10]); g.lineDashOffset = -s.real * (hand ? 60 : 34); line(g, pts, color, q ? 3.2 : 2.4); g.setLineDash([]);
  if (t.how === "floor") { const p = pts.at(-1); line(g, [{ x: p.x - 7, y: p.y - 5 }, { x: p.x + 7, y: p.y + 5 }], "#ff7a7a99", 2); line(g, [{ x: p.x + 7, y: p.y - 5 }, { x: p.x - 7, y: p.y + 5 }], "#ff7a7a99", 2); }
}
function rope(g, pts, fat, a, uses) {
  const p = []; for (let i = 0; i < pts.length; i += 2) p.push({ x: pts[i], y: pts[i + 1] });
  if (p.length < 2) return;
  g.globalAlpha = a;
  if (fat) { line(g, p, "#4a1800", 16); line(g, p, "#c96f00", 12); line(g, p, "#ffac12", 7); g.translate(-1, -2.5); line(g, p, "#fff1c0", 2); g.translate(1, 2.5); }
  else { line(g, p, "#4a1800", 8); line(g, p, "#ffd76a", 4); if (uses != null) { const m = p[p.length >> 1]; for (let i = 0; i < uses; i++) disc(g, m.x - (uses - 1) * 5 + i * 10, m.y - 11, 3, "#fff1c0"); } }
  g.globalAlpha = 1;
}
function bead(g, x, y, n, gold) {
  const r = rad(n);
  glow(g, x, y, r * 2.6, gold ? "#fff3a0" : "#ff9a1f", gold ? .8 : .4);
  disc(g, x, y, r + 1.2, "#8a3d00"); disc(g, x, y, r, gold ? "#ffe45c" : "#ffa51c"); disc(g, x - r * .34, y - r * .4, r * .22, "#fffbe8");
  if (n > 1) text(g, String(n), x, y + 1, n > 9 ? 12 : 14, "#4a1800", "center", 900);
}
function comb(g, x, y, n, color, wait) {
  g.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.PI / 2; g.lineTo(x + Math.cos(q) * 24, y - 6 + Math.sin(q) * 22); } g.closePath(); g.fillStyle = "#7a3d0c"; g.fill(); g.strokeStyle = color; g.lineWidth = 4; g.stroke();
  const grow = clamp(1 - wait, 0, 1); disc(g, x, y + 10 + grow * 7, rad(n) * (.4 + .6 * grow), "#ffa51c"); text(g, String(n), x, y - 8, 15, "#ffe9bd");
}
function picture(g, kind, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k);
  if (kind === "comb" || kind === "bigcomb") comb(g, 0, -4, kind === "comb" ? 1 : 2, PIECES[kind].tint, 0);
  else if (kind === "cup") { g.beginPath(); g.moveTo(-28, -8); g.quadraticCurveTo(-24, 26, 0, 26); g.quadraticCurveTo(24, 26, 28, -8); g.strokeStyle = "#8fd6ff"; g.lineWidth = 6; g.lineCap = "round"; g.stroke(); g.fillStyle = "#8fd6ff33"; g.fill(); }
  else if (kind === "fork") { line(g, [{ x: -26, y: 18 }, { x: 0, y: -10 }, { x: 26, y: 18 }], "#ff9ac1", 6); disc(g, 0, -10, 9, "#ff9ac1"); disc(g, 0, -10, 4, "#4a1030"); }
  else if (kind === "fan") { disc(g, 0, 0, 20, "#2f6b45"); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(Math.cos(i * TAU / 3) * 9, Math.sin(i * TAU / 3) * 9, 11, 6, i * TAU / 3, 0, TAU); g.fillStyle = "#bff29a"; g.fill(); } disc(g, 0, 0, 4, "#14302a"); }
  else if (kind === "bloom") { glow(g, 0, 0, 44, "#ffe27a", .5); for (let i = 0; i < 6; i++) ring(g, Math.cos(i * TAU / 6) * 15, Math.sin(i * TAU / 6) * 15, 9, "#ffe27a", 3); disc(g, 0, 0, 7, "#ffab4a"); }
  else if (kind === "jar") { box(g, -24, -8, 48, 36, 12, "#c79bff33"); g.strokeStyle = "#c79bff"; g.lineWidth = 4; g.stroke(); line(g, [{ x: -30, y: -12 }, { x: 30, y: -12 }], "#c79bff", 5); }
  else { g.beginPath(); g.moveTo(0, -28); g.lineTo(22, 0); g.lineTo(0, 28); g.lineTo(-22, 0); g.closePath(); g.fillStyle = "#e4761c"; g.fill(); g.strokeStyle = "#ffd9a0"; g.lineWidth = 3; g.stroke(); line(g, [{ x: -8, y: -6 }, { x: 4, y: -16 }], "#fff0c4", 3); }
  g.restore();
}
function piece(g, s, f, loose) {
  if (f.kind === "hands") return;
  if (loose) { g.setLineDash([4, 7]); ring(g, f.x, f.y, 36, "#ffffff66", 1.5); g.setLineDash([]); }
  if (f.kind === "comb" || f.kind === "bigcomb") return comb(g, f.x, f.y, f.kind === "comb" ? 1 : 2, PIECES[f.kind].tint, s.go ? f.wait / (f.kind === "comb" ? 1.5 : 3) : 1);
  if (f.kind === "fan") { const way = f.x < 200 ? 1 : -1; for (let i = 0; i < 4; i++) { const u = (s.real * .9 + i * .25) % 1, x = f.x + way * (24 + u * 150), y = f.y - 30 + i * 20; g.globalAlpha = .35 * (1 - u); line(g, [{ x, y }, { x: x + way * 22, y }], "#bff29a", 2); g.globalAlpha = 1; } }
  picture(g, f.kind, f.x, f.y, 1);
  if (f.kind === "cup" && f.n) bead(g, f.x, f.y + 9, f.n, f.gold);
}
function finger2(g, x, y, down) { g.globalAlpha = down ? .85 : .45; disc(g, x, y, down ? 13 : 16, "#ffffff44"); ring(g, x, y, down ? 13 : 16, "#fff", 2); g.globalAlpha = 1; }
function store(g, s) {
  const x = 14, y = 110, w = 120;
  box(g, x, y, w, 12, 6, "#00000055"); if (s.honey > 0) box(g, x, y, Math.max(10, w * s.honey / CAP), 12, 6, "#ffac12");
  text(g, "honey " + s.honey, x + w + 8, y + 6, 15, s.honey < 3 ? "#ff9d8a" : "#ffe9bd", "left");
}
// The hive to come, small, over the cards: chance is drawn before the choice.
function preview(g, s) {
  if (!s.ahead) return;
  const k = .36, ox = 200 - 200 * k, oy = 40;
  g.save(); g.translate(ox, oy); g.scale(k, k);
  box(g, 0, 120, 400, 600, 24, "#00000066");
  for (const l of s.ledges) rope(g, l.pts, l.fat, s.level >= 3 ? 0 : 1, null);
  for (const q of s.ahead.mouths) creature(g, s, q, 0);
  for (const c of s.ahead.combs) comb(g, c.x, c.y, c.n, "#e8930f", 0);
  for (const f of s.bits) piece(g, s, f, false);
  g.restore();
}

const LOOKS = { 1: ["#ff9ac1", "#b0487a"], 2: ["#7fe3b0", "#2f8f74"], 3: ["#9db1ff", "#4a57b5"], 4: ["#e2a6ff", "#7b45a8"] };
function creature(g, s, q, hope) {
  const want = wantOf(q), [color, dark] = LOOKS[q.queen ? 4 : Math.min(3, want)], R = bodyOf(q) + (q.chew > 2 ? Math.sin(s.real * 14) * 2 : 0), x = q.x, y = q.y + Math.sin(s.real * 2.2 + q.ph) * 1.5, busy = q.chew > .5 && !q.yuck;
  g.beginPath(); g.moveTo(q.x0, 740); g.quadraticCurveTo(q.x0, (y + 740) / 2, x, y + R * .9); g.strokeStyle = "#245236"; g.lineWidth = 4; g.stroke();
  g.beginPath(); g.ellipse(x, y + R, R * 1.15, R * .26, 0, 0, TAU); g.fillStyle = "#2f6b45"; g.fill();
  if (hope === 2) glow(g, x, y, R * 2.4, "#fff2b8", .6);
  for (const side of [-1, 1]) { g.beginPath(); g.ellipse(x + side * R * 1.1, y - R * .05 + Math.sin(s.real * 9 + q.ph) * 3, R * .4, R * .2, side * -.5, 0, TAU); g.fillStyle = "#ffffff38"; g.fill(); }
  disc(g, x, y, R, color); g.beginPath(); g.ellipse(x, y + R * .3, R * .84, R * .6, 0, 0, Math.PI); g.fillStyle = dark + "66"; g.fill();
  // A fussy mouth says so: it drinks nothing smaller than its number.
  if (q.big) { ring(g, x, y, R + 6, "#ffffff", 3); text(g, "whole", x, y - R - 16, 13, "#fff", "center", 800); }
  if (q.queen) { g.beginPath(); g.moveTo(x - R * .42, y - R * .86); g.lineTo(x - R * .5, y - R * 1.4); g.lineTo(x - R * .2, y - R * 1.12); g.lineTo(x, y - R * 1.52); g.lineTo(x + R * .2, y - R * 1.12); g.lineTo(x + R * .5, y - R * 1.4); g.lineTo(x + R * .42, y - R * .86); g.closePath(); g.fillStyle = "#ffd257"; g.fill(); }
  eyes(g, x, y - R * .62, R * .8, 0, -1, { shut: busy || q.yuck > 0, gap: .44, ink: "#1c0d24" });
  // The mouth says what it wants, in figures, with how much it has had.
  const m = R * .58, my = y + R * .18;
  if (busy) { g.beginPath(); g.arc(x, my - 4, m * .8, .15 * Math.PI, .85 * Math.PI); g.strokeStyle = "#3a1020"; g.lineWidth = 3; g.stroke(); }
  else {
    disc(g, x, my, m, "#2a0a1c");
    if (q.in) { g.save(); g.beginPath(); g.arc(x, my, m - 1, 0, TAU); g.clip(); g.fillStyle = "#e48505"; g.fillRect(x - m, my + m - 2 * m * q.in / want, 2 * m, 2 * m); g.restore(); }
    ring(g, x, my, m + 1, hope === 2 ? "#ffffff" : hope ? "#ffd27a" : color, hope ? 3 : 1.5); text(g, String(want), x, my + 1, q.queen ? 22 : 18, "#fff", "center", 900);
  }
  if (q.wants.length > 1) text(g, "next " + q.wants[(q.i + 1) % q.wants.length], x, y + R + 14, 13, "#e9d8ff");
}

// Everything behind that never moves is painted once and laid down whole.
let night = null;
function meadow(g, s) {
  const m = g.getTransform(), k = Math.min(3, Math.hypot(m.a, m.b)) || 1, frost = hive(s).law === "frost" && !s.ask;
  if (!night || night.k !== k || night.H !== s.H || night.frost !== frost) {
    night = document.createElement("canvas"); night.width = Math.ceil(440 * k); night.height = Math.ceil((s.H + 40) * k); Object.assign(night, { k, H: s.H, frost });
    const p = night.getContext("2d"); p.setTransform(k, 0, 0, k, 20 * k, 20 * k); backdrop(p, s, frost);
  }
  g.fillStyle = "#120924"; g.fillRect(-260, -260, 920, s.H + 520);
  g.drawImage(night, -20, -20, 440, s.H + 40);
}
function backdrop(g, s, frost) {
  if (frost) sky(g, s, "#0b1230", "#152452", "#2a4a70", "#54708a"); else sky(g, s, "#120924", "#2a1240", "#55203f", "#8a3f2c");
  glow(g, 292, 350, 270, frost ? "#9fd0ff" : "#ff9a3c", .3); disc(g, 292, 350, 104, frost ? "#d8ecff1c" : "#ffc86a1c");
  for (const [x, y, r, n, turn] of [[36, 420, 66, 7, .2], [376, 520, 52, 6, .6], [150, 640, 40, 5, 1.1]]) {
    g.strokeStyle = "#1a0d2699"; g.lineWidth = r * .13; g.beginPath(); g.moveTo(x - 14, 770); g.quadraticCurveTo(x + 24, (y + 770) / 2, x, y); g.stroke();
    g.fillStyle = "#1e0e2ecc"; for (let i = 0; i < n; i++) { const q = i / n * TAU + turn; g.beginPath(); g.ellipse(x + Math.cos(q) * r * .6, y + Math.sin(q) * r * .42, r * .55, r * .23, Math.atan2(Math.sin(q) * .7, Math.cos(q)), 0, TAU); g.fill(); }
    disc(g, x, y, r * .24, "#3a1a30");
  }
  for (let i = 0; i < 44; i++) { const x = i * 9.4, h = 16 + (i * 37 % 23); g.beginPath(); g.moveTo(x - 6, 764); g.quadraticCurveTo(x, 752 - h, x + 3, 744 - h); g.quadraticCurveTo(x + 3, 752 - h, x + 7, 764); g.fillStyle = i % 2 ? "#132b22" : "#1a3a26"; g.fill(); }
}
