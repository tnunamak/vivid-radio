// A drum skin stretched like a trampoline, a handful of glass marbles on it, and a stone thing
// with glowing eyes coming down to crush it. Pull the skin and let go: the handful flies up and
// breaks stones off. Whatever falls while the skin is held down is caught, and flies with the
// next throw. A caught load strains the skin. Let go at the last moment and everything is hotter
// than before; a moment later the skin tears.
import { Math } from "../kit/maths.mjs";
import { clamp, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const CX = 200, Y0 = 560, RX = 180, RY = 42, DIP = 112, THUMB = 34, R = 11, LUMP = 8, LEFT = 10, RIGHT = 390, TOP = 98;
export const HOT = .8, SLOTS = 5, STAGES = 8, MOST = 72;
// What each hot throw in a row makes of the next one: how deep it bites, and what stones pay.
export const BITE = [1, 2, 3, 5, 8, 12, 17], PAYS = [1, 2, 4, 8, 16, 32, 64];
const TUNE = [
  5, 7, 8, 10, 9, 8, 7, 8, 5, 7, 8, 10, 12, 11, 10, 10,
  13, 12, 10, 8, 10, 9, 7, 7, 8, 10, 9, 7, 8, 7, 6, 5,
  10, 12, 13, 15, 14, 13, 12, 13, 10, 12, 13, 15, 17, 15, 13, 12,
  15, 14, 13, 12, 13, 12, 10, 8, 10, 12, 13, 10, 12, 9, 8, 10,
];
const ROOTS = [0, 3, 4, 2];

export const PIECES = {
  cannon: { name: "Cannonball", tint: "#aebbd6", line: "Bites three times as deep. Its weight tears the skin sooner." },
  spark: { name: "Firework", tint: "#ff6fae", line: "Its first hit bursts into six sparks." },
  bounce: { name: "Bouncer", tint: "#7be36a", line: "Leaps from stone to stone, five hits before it falls." },
  ember: { name: "Ember", tint: "#ff8a4a", line: "Sets stone alight. The fire spreads, but burnt stone falls as ash." },
  drill: { name: "Drill", tint: "#4fe3ff", line: "Goes straight through and strikes all in its way." },
  magnet: { name: "Magnet", tint: "#ff5a6a", line: "Falling stones follow it, so they all land together." },
  ram: { name: "Ram", tint: "#ffd45e", line: "Every hit shoves the giant back up." },
  moon: { name: "Moon", tint: "#e8ecff", line: "Falls last. Catching it lets the skin rest by half." },
  kiln: { name: "Kiln", tint: "#ff9a3c", line: "Five caught stones bake into one boulder that bites like ten." },
  echo: { name: "Echo", tint: "#b48cff", line: "Copies the marble that struck last." },
};
const EASY = ["cannon", "spark", "bounce", "ember", "drill"];
// The night's own rule. Each is told before the marble for it is chosen.
export const LAWS = {
  thorns: "It drops thorns. Never catch one.",
  iron: "Iron below. Go round by the walls.",
  sway: "It swings from side to side.",
  mend: "It mends itself. Break it fast.",
  fuses: "Red stones blow up.",
};
export const LADDER = [
  "Giants come down a fifth faster.",
  "The skin tears sooner.",
  "Every giant drops thorns.",
  "A torn skin costs a stage of heat even to marbles.",
  "Only four marbles.",
];

// ---- The giant. Bricks in rows, every second row half a brick along, held up by its eyes. ----
export const COLS = 13, PITCH = 26, ROW = 22.5, STONE = 13.5, EYE = 29;
const SHAPES = [
  // small
  [["....ooooo....", "..ooooooooo..", "..oooooooooo.", "..oooo0oooo..", "...oooooooo..", "....ooooo....", ".....oo......"]],
  // two eyes
  [[".ooo.....ooo.", ".oooooooooooo", "oooooooooooo.", "ooo0ooooo0ooo", "ooooooooooooo", "..oooo.oooo..", "...oo...oo..."],
   ["..ooooooooo..", ".ooooooooooo.", "ooo0ooooo0ooo", "ooooooooooooo", ".oooo...oooo.", ".ooo.....ooo.", "..o.......o.."]],
  // tall and armed
  [["ooo.ooooo.ooo", "ooooooooooooo", ".ooooooooooo.", "..oooo0oooo..", ".ooooooooooo.", "ooooooooooooo", "ooo.ooooo.ooo", ".o...ooo...o."],
   ["...ooooooo...", "..oooooooooo.", ".oo0ooooo0oo.", ".oooooooooooo", "ooooooooooooo", ".oooooooooooo", "..o.oo.oo.oo.", "..o..o..o..o."]],
  // the great ones
  [["ooooooooooooo", "ooooooooooooo", "oo0ooooooo0oo", "ooooooooooooo", "ooooooooooooo", ".ooooo0ooooo.", ".oooooooooooo", "..ooooooooo..", "...oooooo...."]],
];
const spec = n => ({
  shape: [0, 1, 2, 1, 2, 2, 1, 3][n - 1], hp: [1, 1, 2, 3, 4, 6, 8, 10][n - 1],
  eye: [5, 9, 16, 26, 40, 60, 85, 110][n - 1], fall: [5, 7, 8, 8.5, 9, 9.5, 10, 10.5][n - 1],
});
const homeX = (c, r) => CX + (c - 6) * PITCH + (r % 2 ? PITCH / 2 : 0) - PITCH / 4;
const around = i => { const r = Math.floor(i / COLS), c = i % COLS, d = r % 2 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + d], [r - 1, c + d + 1], [r + 1, c + d], [r + 1, c + d + 1]].filter(([a, b]) => a >= 0 && b >= 0 && b < COLS).map(([a, b]) => a * COLS + b); };

function build(s, n) {
  const q = spec(n), law = s.next.law, map = s.r.pick(SHAPES[q.shape]), flip = s.r() < .5, rows = map.length, stones = [], at = Array(rows * COLS).fill(-1);
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    // An odd row is half a brick along, so a mirrored one ends a brick sooner.
    const from = flip ? COLS - 1 - c - (r % 2) : c, mark = map[r][from] ?? "."; if (mark === ".") continue;
    at[r * COLS + c] = stones.length;
    stones.push({ x: tenth(homeX(c, r)), y: r * ROW, hp: q.hp, max: q.hp, kind: mark === "0" ? "eye" : "stone", i: r * COLS + c, hit: -9, burn: 0, fuel: 0, v: (r * 7 + c * 3) % 4 });
  }
  for (const e of stones) if (e.kind === "eye") { e.hp = e.max = q.eye; for (const k of around(e.i)) if (at[k] >= 0) { stones[at[k]].gone = true; at[k] = at[e.i]; } }
  const plain = stones.filter(q => !q.gone && q.kind === "stone"), under = plain.filter(q => q.i / COLS >= rows - 4 && !around(q.i).some(k => k > q.i + 1 && at[k] >= 0));
  if (law === "iron" || n === STAGES) for (const q of under) { q.kind = "iron"; q.hp = q.max = q.max * 5; }
  const fuses = law === "fuses" ? 6 : n > 1 ? 2 : 0;
  for (let k = 0; k < fuses; k++) { const q = s.r.pick(plain); if (q.kind === "stone") q.kind = "fuse"; }
  s.g = { stones: stones.map(({ gone, ...q }) => gone ? null : q), at, y: -rows * ROW - 60, home: TOP + 14, x: 0, v: 0, fall: q.fall * (s.level >= 1 ? 1.2 : 1), low: 0, rows, born: s.t, n: 0, thorn: s.t + 4, mend: s.t + 6 };
  s.g.n = s.g.stones.filter(Boolean).length; s.g.all = s.g.n; measure(s.g);
}
const measure = g => { g.low = 0; g.n = 0; for (const q of g.stones) if (q) { g.n++; g.low = Math.max(g.low, q.y + (q.kind === "eye" ? EYE : STONE)); } };
export const eyesOf = g => g.stones.filter(q => q?.kind === "eye");
const bottom = g => g.y + g.low;
// The brick a ball of size r at x, y is touching, if any: the one it is deepest in.
function touching(g, x, y, r) {
  const row = Math.round((y - g.y) / ROW); if (row < -1 || row > g.rows) return -1;
  let best = -1, deep = 0;
  for (let a = Math.max(0, row - 1); a <= Math.min(g.rows - 1, row + 1); a++) {
    const c = Math.round((x - g.x - homeX(0, a)) / PITCH);
    for (let b = Math.max(0, c - 1); b <= Math.min(COLS - 1, c + 1); b++) {
      const n = g.at[a * COLS + b]; if (n < 0) continue;
      const q = g.stones[n], d = (q.kind === "eye" ? EYE : STONE) + r - Math.hypot(x - g.x - q.x, y - g.y - q.y); if (d > deep) { deep = d; best = n; }
    }
  }
  return best;
}

// ---- The skin. ----
function shape(x, px) {
  const u = x < px ? (x - CX + RX) / (px - CX + RX) : (CX + RX - x) / (CX + RX - px);
  // Round at the bottom and soft at the rim, the way a loaded trampoline hangs.
  return u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.cos(Math.PI * Math.pow(u, 1.25))) / 2;
}
const sag = (s, x) => s.press ? DIP * s.press.d * (1 + s.strain * .16) * shape(x, s.press.x) : 0;
const placeAt = x => clamp(x, CX - RX + 46, CX + RX - 46);
// Pull from low on the glass, or from anywhere downward: either way the skin follows.
const depthAt = i => clamp(Math.max((i.y - THUMB - Y0) / DIP, (i.y - i.sy) / 90), .2, 1);
// Away from the thumb, through the middle of the drum, as a sling throws.
export function launch(s, px, d) {
  const lean = (CX - px) / 118, v = (680 + 560 * clamp(d, 0, 1)) * (1 + s.hot * .04), l = Math.hypot(lean, 1);
  return { vx: v * lean / l, vy: -v / l };
}
const UP = 420, DOWN = 980;
function drift(b, dt) {
  b.vy += (b.vy < 0 ? UP : b.slow ? DOWN * .55 : DOWN) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < LEFT + b.r) { b.x = LEFT + b.r; b.vx = Math.abs(b.vx) * .92; return 1; }
  if (b.x > RIGHT - b.r) { b.x = RIGHT - b.r; b.vx = -Math.abs(b.vx) * .92; return 1; }
  if (b.y < TOP + b.r && b.vy < 0) { b.y = TOP + b.r; b.vy = -b.vy * .5; return 1; }
  return 0;
}
// The road ahead, for the dots under the thumb and for a simulated player: the same flight.
export function foresee(s, px, d) {
  const v = launch(s, px, d), b = { x: px, y: Y0 + DIP * d - R, vx: v.vx, vy: v.vy, r: R }, road = [];
  for (let n = 0; n < 130; n++) {
    drift(b, 1 / 90); if (n % 3 === 0) road.push({ x: b.x, y: b.y });
    const hit = touching(s.g, b.x, b.y, R); if (hit >= 0) return { road, hit, x: b.x, y: b.y };
    if (b.vy > 0 && b.y > Y0) break;
  }
  return { road, hit: -1, x: b.x, y: b.y };
}

const isMarble = b => b.k !== "stone" && b.k !== "chip" && b.k !== "boulder";
const weightOf = b => b.k === "cannon" ? 10 : b.k === "boulder" ? 5 : 1;
export const holds = (s, id) => s.bodies.reduce((n, b) => n + (b.k === id ? 1 : 0), 0);
const marble = (k, x, y = Y0 - R, st = "on") => ({ k, x: tenth(x), y, vx: 0, vy: 0, r: R, st, bite: 0, hits: 0, as: k, slow: k === "moon" });
// How long the skin can hold a load that has fallen into it.
export function holdsFor(s) {
  let load = 0; for (const b of s.bodies) if (b.st === "on") load += weightOf(b);
  return (1.5 - .055 * (s.stage - 1)) * (s.level >= 2 ? .82 : 1) / (1 + Math.min(load, 50) / 90);
}

// ---- Breaking things. ----
function crumble(s, q, x, y, ash) {
  s.g.stones[s.g.stones.indexOf(q)] = null; for (let n = 0; n < s.g.at.length; n++) if (s.g.at[n] >= 0 && !s.g.stones[s.g.at[n]]) s.g.at[n] = -1;
  const pay = (q.kind === "eye" ? 20 : 5) * q.max * PAYS[s.hot]; s.score += pay; s.haul += pay; s.hauled = s.t; s.broke++;
  const px = s.g.x + q.x, py = s.g.y + q.y;
  s.emit(q.kind === "eye" ? "eye" : "stone", { x: px, y: py, n: s.broke, pay, ash: !!ash, heat: s.hot });
  if (ash || q.kind === "fuse" || q.kind === "eye") return;
  if (s.bodies.length >= MOST) return;
  // Where it flies depends on where it was struck and on nothing else.
  s.bodies.push({ k: "stone", x: tenth(px), y: tenth(py), vx: tenth(clamp((px - x) * 5, -110, 110) + (q.v - 1.5) * 16), vy: 30 + q.v * 22, r: LUMP, st: "down", bite: 0, hits: 0, v: q.v });
}
function hurt(s, q, n, x, y, ash) {
  if (q.hp <= 0) return 0;
  const dealt = Math.min(n, q.hp); q.hp -= dealt; q.hit = s.t;
  if (q.hp > 0) { if (q.kind === "eye") s.emit("ouch", { x: s.g.x + q.x, y: s.g.y + q.y, left: q.hp / q.max }); return dealt; }
  crumble(s, q, x, y, ash); s.cut = true;
  if (q.kind === "eye") s.rate = Math.min(s.rate, .4); // A breath to see it go out.
  if (q.kind === "fuse") {
    const fx = s.g.x + q.x, fy = s.g.y + q.y; s.emit("blast", { x: fx, y: fy });
    for (const o of s.g.stones.slice()) if (o && o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 62) hurt(s, o, Math.ceil(BITE[s.hot] * 2) + 1, fx, fy);
  }
  return dealt;
}
// Stone that no longer hangs from an eye comes down, all at once.
function letFall(s) {
  const { g } = s, held = new Set(), next = [];
  for (const q of g.stones) if (q?.kind === "eye") { held.add(g.at[q.i]); next.push(q.i, ...around(q.i)); }
  const seen = new Set(next);
  while (next.length) { const i = next.pop(), n = g.at[i] ?? -1; if (n < 0) continue; held.add(n); for (const k of around(i)) if (!seen.has(k)) { seen.add(k); next.push(k); } }
  const loose = g.stones.filter((q, n) => q && !held.has(n));
  if (loose.length) { for (const q of loose) crumble(s, q, g.x + q.x, g.y + q.y - 20); s.emit("slide", { n: loose.length, x: g.x + loose[0].x, y: g.y + loose[0].y }); }
  measure(g);
}
function strike(s, b, n) {
  const { g } = s, q = g.stones[n], qx = g.x + q.x, qy = g.y + q.y, as = b.as, burn = as === "ember", size = q.kind === "eye" ? EYE : STONE;
  const first = !b.hits++, d = Math.hypot(b.x - qx, b.y - qy) || 1, nx = (b.x - qx) / d, ny = (b.y - qy) / d, power = Math.max(1, b.bite);
  if (as === "drill") { if (b.last === n) return; b.last = n; hurt(s, q, Math.ceil(power * .7), b.x, b.y); g.v -= 2; return; }
  if (burn && q.kind !== "eye") { q.burn = Math.max(q.burn, s.t + .3); q.fuel = 4 + s.hot; }
  const dealt = hurt(s, q, power, b.x, b.y, burn);
  g.v -= Math.min(9, 1.6 + dealt * 1.2 / q.max) + (as === "ram" ? 34 : 0);
  if (isMarble(b)) s.struck = as;
  if (as === "ram") s.emit("ram", { x: b.x, y: b.y });
  if (as === "spark" && first) {
    s.emit("fizz", { x: b.x, y: b.y });
    for (let k = 0; k < 6 && s.bodies.length < MOST + 12; k++) { const a = (k + .5) / 6 * TAU; s.bodies.push({ k: "chip", x: b.x, y: b.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 5, st: "up", bite: BITE[s.hot], hits: 0, as: "chip", life: s.t + .5 }); }
  }
  b.bite = Math.max(0, power - dealt);
  if (!isMarble(b)) { if (b.bite <= 0) b.dead = true; return; }
  if (b.bite > 0) { b.vx *= .94; b.vy *= .94; return; }
  // A marble comes back. What a bouncer comes back with is another go.
  const lively = as === "bounce" && b.hits < 5, v = Math.max(Math.hypot(b.vx, b.vy) * (lively ? .9 : .45), lively ? 620 : 190), into = b.vx * nx + b.vy * ny;
  b.x = qx + nx * (size + b.r + .5); b.y = qy + ny * (size + b.r + .5);
  if (into < 0) { b.vx -= 2 * into * nx; b.vy -= 2 * into * ny; }
  const l = Math.hypot(b.vx, b.vy) || 1; b.vx *= v / l; b.vy *= v / l; b.bite = 1;
  if (lively) {
    b.bite = BITE[s.hot]; let to = null, far = 1e9;
    for (const o of g.stones) if (o) { const e = Math.hypot(g.x + o.x - b.x, g.y + o.y - b.y) - (o.kind === "eye" ? 90 : 0) + (o === q ? 300 : 0); if (e > 30 && e < far) { far = e; to = o; } }
    if (to) { const dx = g.x + to.x - b.x, dy = g.y + to.y - b.y, e = Math.hypot(dx, dy) || 1; b.vx = dx / e * 620; b.vy = dy / e * 620; b.free = to.i; }
  }
}
function tear(s, thorn) {
  let lost = 0; for (const b of s.bodies) if (b.st === "on") { if (isMarble(b)) { b.st = "away"; b.back = tenth(s.t + 1); } else { b.dead = true; lost++; } }
  s.emit("tear", { x: s.press.x, lost, was: PAYS[s.hot], thorn: !!thorn }); s.tears++; s.torn = s.t; s.hot = 0; s.strain = 0; s.press = null; s.fell = false;
}
function throwAll(s) {
  const p = s.press, v = launch(s, p.x, p.d), on = s.bodies.filter(b => b.st === "on"), hot = s.strain >= HOT && p.d > .55 && s.fell;
  s.press = null; s.boom = { x: p.x, d: p.d, t: s.t, hot };
  if (!on.length) { s.emit("throw", { x: p.x, d: p.d, n: 0, heat: s.hot, hot: false }); return; }
  if (hot) { s.hot = Math.min(6, s.hot + 1); s.close = s.strain > .955; }
  const lumps = on.filter(b => b.k === "stone");
  for (let k = holds(s, "kiln"); k > 0; k--) while (lumps.length >= 5) { const five = lumps.splice(0, 5); five[0].k = "boulder"; five[0].r = 14; for (const b of five.slice(1)) b.dead = true; }
  for (const b of on) if (!b.dead) {
    const off = b.x - p.x, near = 1 - Math.min(.16, Math.abs(off) / 700);
    b.vx = v.vx * near + off * 1.1; b.vy = v.vy * near; b.st = "up"; b.hits = 0; b.last = -1; b.as = b.k;
    if (b.k === "echo") { const it = s.struck && s.struck !== "echo" ? s.struck : s.bodies.find(q => isMarble(q) && q.k !== "echo" && q.k !== "glass")?.k; b.as = it ?? "glass"; }
    b.bite = BITE[s.hot] * (b.as === "cannon" ? 3 : b.k === "boulder" ? 10 : 1);
  }
  s.haul = 0; s.throws++; s.strain = 0; s.fell = false; s.creaked = 0;
  s.emit("throw", { x: p.x, d: p.d, n: on.length, heat: s.hot, hot, close: hot && s.close });
}
function land(s, b, floor) {
  if (s.press) {
    b.st = "on"; b.y = floor - b.r; s.press.v += Math.min(1.4, b.vy * .0012); b.vx *= .25; b.vy = 0; s.fell = true; s.caught++;
    if (b.k === "moon") { s.strain *= .5; s.emit("rest", { x: b.x }); }
    s.emit("catch", { x: b.x, y: floor, big: isMarble(b) }); return;
  }
  if (isMarble(b)) {
    // A slack skin is a shallow bowl: a missed marble hops back to the middle, and is colder.
    if (b.vy > 200) { b.y = floor - b.r; b.vy = -b.vy * .34; b.vx = b.vx * .3 - (b.x - CX) * .5; if (b.hits) { b.hits = 0; if (s.hot) { s.hot--; s.emit("cool", { x: b.x, heat: s.hot }); } } s.emit("smack", { x: b.x }); }
    else { b.st = "on"; b.y = floor - b.r; b.vy = 0; b.vx *= .3; }
  } else { b.dead = true; s.emit("dust", { x: b.x }); }
}

// ---- Between giants. ----
function foretell(s) {
  const n = s.stage + 1, pool = n < 3 ? ["fuses"] : Object.keys(LAWS).filter(q => q !== s.g.law && !s.met.includes(q) && (n > 4 || q !== "mend"));
  s.next = { law: n > STAGES ? "" : s.r.pick(pool.length ? pool : ["thorns", "iron", "sway"]) };
}
const cardOf = (s, id) => { const out = goes(s); return { id, name: PIECES[id].name, line: PIECES[id].line, tint: PIECES[id].tint, tag: out ? "for " + (out === "glass" ? "Glass" : PIECES[out].name) : "" }; };
const room = s => s.level >= 5 ? SLOTS - 1 : SLOTS;
// Which marble makes way: nobody, while there is room, then glass, then the one held longest.
export const goes = s => s.hand.length < room(s) ? "" : s.hand.includes("glass") ? "glass" : s.hand[0];
function draft(s) {
  const pool = (s.stage === 1 ? EASY : Object.keys(PIECES)).map(id => ({ ...PIECES[id], id }));
  offer(s, { title: s.stage + 1 === STAGES ? "The last giant" : "Giant " + (s.stage + 1) + " of " + STAGES, line: LAWS[s.next.law] ?? "", cards: deal(s, pool).map(q => cardOf(s, q.id)), extra: s.stage > 2 ? [{ id: "skip", name: "Keep my marbles" }] : [], see: true });
}
function enter(s, n) {
  s.stage = n; const law = s.next.law; s.met = [...s.met, law].slice(-3); build(s, n); s.g.law = law; s.done = 0; s.note = n + " of " + STAGES; s.emit("giant", { n });
}

// ---- What it looks and sounds like. ----
const FX = {
  press(k, e) { k.sound("thud", .1); k.ring(e.x, Y0, 34, "#ffe2b8", 2, .25); k.buzz(6); },
  // Four creaks, each higher than the last, and on the fourth it is ready.
  creak(k, e) { if (e.n < 4) { k.sound("string", 1 + e.n * 2, .35 + e.n * .15); k.buzz(4 + e.n * 4); } else { k.sound("chord", [12, 14, 17], .1, .015); k.ring(e.x, Y0 + 60, 120, "#ffffff", 7, .3); k.buzz(30); } },
  throw(k, e) {
    k.sound("thud", .2 + e.d * .7); k.sound("swish", e.d); if (!e.n) return;
    k.sound("drop", Math.round(e.d * 8) + e.heat, .14);
    const c = GLOW[e.heat]; k.burst(e.x, Y0 + 10, c, { n: Math.round(8 + e.d * 14 + e.heat * 5), speed: 160 + e.d * 240 + e.heat * 50, size: 3 + e.heat * .5, pull: 500, life: .45, dir: -Math.PI / 2, wide: 2 });
    k.ring(e.x, Y0, 60 + e.d * 90 + e.heat * 20, c, 3 + e.d * 4, .35); k.shake(e.d * 4 + e.heat * 1.6); k.buzz(10 + e.d * 24);
    if (e.hot) { k.sound("chord", [5 + e.heat, 9 + e.heat, 12 + e.heat], .1, .03); k.say(e.x, Y0 + 104, (e.close ? "BY A THREAD \u00d7" : "\u00d7") + PAYS[e.heat], c, e.close ? 28 : 34 + e.heat * 3); if (e.heat >= 4) k.flash(c, .1 + e.heat * .03); }
  },
  catch(k, e) { k.sound("thud", e.big ? .28 : .08); if (e.big) k.sound("tick", .07); k.ring(e.x, e.y, e.big ? 26 : 14, "#bfe8ff", 2, .2); k.buzz(e.big ? 10 : 4); },
  smack(k, e) { k.sound("pluck", -9, .16); k.burst(e.x, Y0, "#e8c9a0", { n: 6, speed: 90, size: 3, pull: 300 }); k.buzz(15); },
  cool(k, e) { k.sound("note", -3, .2, .5); k.say(e.x, Y0 - 40, "dropped: \u00d7" + PAYS[e.heat], "#9fb0d8", 20); },
  dust(k, e) { k.sound("tick", .05); k.burst(e.x, Y0, "#8d84a8", { n: 4, speed: 80, size: 3, pull: 200, life: .35 }); },
  stone(k, e) {
    const note = TUNE[(e.n - 1) % TUNE.length]; k.sound("note", note, .16, .5); k.sound("snap", .25);
    if (e.n % 8 === 1) { const bar = ROOTS[Math.floor(e.n / 8) % 4]; k.sound("chord", [bar - 5, bar, bar + 2], .05, .02); }
    k.burst(e.x, e.y, e.ash ? "#ff7a3a" : GLOW[e.heat], { n: 4 + e.heat, speed: 150 + e.heat * 25, size: 3.5, pull: 260, life: .45 }); k.shake(2 + e.heat * .7); k.buzz(6);
  },
  ouch(k, e) { k.sound("string", -4 + Math.round((1 - e.left) * 8), .9); k.ring(e.x, e.y, 46, "#fff3b0", 4, .25); k.shake(4); },
  eye(k, e) { k.sound("chord", [0, 5, 7, 10, 12, 15], .1, .03); k.sound("thud", 1); k.burst(e.x, e.y, "#fff0a0", { n: 44, speed: 420, size: 6, life: .8 }); k.ring(e.x, e.y, 150, "#fff3b0", 10, .5); k.flash("#fff0c0", .25); k.shake(13); k.buzz(40, 30, 40); },
  blast(k, e) { k.sound("thud", 1); k.burst(e.x, e.y, "#ff6a4a", { n: 26, speed: 360, size: 6 }); k.ring(e.x, e.y, 74, "#ffb08a", 8, .35); k.shake(8); k.buzz(25); },
  slide(k, e) { if (e.n > 3) { k.sound("bad"); k.shake(4 + Math.min(8, e.n * .4)); } },
  fall(k, e) { k.sound("chord", [0, 5, 7, 9, 10, 12, 14, 17], .1, .05); k.flash("#fff0c8", .4); k.shake(16); k.ring(e.x, e.y, 260, "#ffe9a8", 14, .8); k.buzz(60, 40, 80); },
  ram(k, e) { k.sound("thud", .9); k.ring(e.x, e.y, 60, "#ffd45e", 7, .3); },
  fizz(k, e) { k.sound("snap", .9); k.burst(e.x, e.y, "#ff9ac8", { n: 12, speed: 260, size: 4 }); },
  rest(k, e) { k.sound("chord", [7, 12], .08, .05); k.ring(e.x, Y0 + 40, 70, "#e8ecff", 5, .4); },
  mend(k, e) { k.sound("tick", .04); k.ring(e.x, e.y, 24, "#9dffcf", 3, .3); },
  thorn(k, e) { k.sound("string", -6, 1); k.ring(e.x, e.y, 50, "#ff4a5a", 5, .4); k.buzz(20); },
  snap(k, e) { k.sound("snap", 1); k.burst(e.x, e.y, "#ff5a6a", { n: 18, speed: 260, size: 4 }); },
  tink(k, e) { k.sound("note", 17, .16, .3); k.ring(e.x, Y0, 30, "#ffd0d4", 3, .3); k.burst(e.x, Y0, "#ff5a6a", { n: 8, speed: 170, size: 3, dir: -Math.PI / 2, wide: 2 }); },
  tear(k, e) { k.sound("bad"); k.sound("swish", 1); k.burst(e.x, Y0 + 70, "#ff7a5a", { n: 26, speed: 240, size: 5, pull: 700, dir: Math.PI / 2, wide: 2.4 }); k.say(200, Y0 - 50, e.thorn ? "THORN!" : "TORN", "#ff8a78", 36); if (e.was > 1) k.say(200, Y0 - 16, "\u00d7" + e.was + " lost", "#ffc0b4", 20); k.shake(12); k.flash("#ff3a2a", .2); k.buzz(90); },
  giant(k) { k.sound("string", -8, 1); k.sound("string", -3, .8); k.shake(5); },
  offer(k) { k.sound("chord", [7, 12], .06, .08); },
  chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
  crush(k) { k.sound("bad"); k.shake(16); k.flash("#ff3a2a", .4); k.buzz(200); },
};
const GLOW = ["#ffd9a0", "#ffc25e", "#ff9a3c", "#ff6a3a", "#ff4f8a", "#c98cff", "#d8fbff"];


export default {
  id: "drum", name: "Drumskin", how: "Pull the skin down and let go. Be down again when it falls.", tip: "The skin glows white just before it tears. Let go then.", tint: "#2a1a3c",
  music: { root: 0, bpm: 104 }, bloom: .46, cover: .6, demo: .7, taught: true, letsGo: ["throw"], unseen: ["k", "boom", "met", "dealt"], ladder: LADDER,
  tune: {},
  begin(s) {
    Object.assign(s, { bodies: [], hand: ["glass", "glass", "glass"], g: null, stage: 0, next: { law: "" }, met: [], press: null, boom: null, strain: 0, fell: false, creaked: 0, hot: 0, heat: .15, thorn: null, haul: 0, hauled: -9, broke: 0, throws: 0, caught: 0, tears: 0, torn: -9, struck: "", cut: false, done: 0, close: false, meter: 1 });
    enter(s, 1); s.g.y = s.g.home;
    [160, 200, 240].forEach(x => s.bodies.push(marble("glass", x)));
  },
  chosen(s, id) {
    if (id !== "skip") {
      const out = goes(s); let b = null;
      if (out) { s.hand.splice(s.hand.indexOf(out), 1); b = s.bodies.find(q => q.k === out); }
      s.hand.push(id);
      if (b) { b.k = b.as = id; b.slow = id === "moon"; } else s.bodies.push({ ...marble(id, CX, 300, "up"), vy: -120 });
    }
    enter(s, s.stage + 1); s.rate = .4;
  },
  step(s, i, dt) {
    const { g } = s; s.rate = Math.min(1, s.rate + dt * 1.6);
    if (i.pressed) { s.press = { x: tenth(placeAt(i.x)), d: 0, v: 0 }; s.strain = 0; s.creaked = 0; s.emit("press", { x: s.press.x }); }
    const p = s.press;
    if (p && i.down) {
      p.x = tenth(placeAt(i.x)); p.v += (depthAt(i) - p.d) * 620 * dt; p.v *= Math.exp(-22 * dt); p.d = clamp(p.d + p.v * dt, 0, 1.2);
      if (s.fell) {
        s.strain += dt / holdsFor(s) * (.4 + .6 * Math.min(1, p.d));
        const step = s.strain >= HOT ? 4 : Math.floor(s.strain / HOT * 4); if (step > s.creaked) { s.creaked = step; s.emit("creak", { x: p.x, n: step }); }
        if (s.strain >= 1) tear(s);
      }
    } else if (p && i.released) throwAll(s);
    else if (p) { s.press = null; s.strain = 0; s.fell = false; } // The phone took the finger away.

    // The giant comes down, and blows push it back.
    const low = bottom(g);
    if (g.y < g.home && !g.here) { g.y += Math.max(60, (g.home - g.y) * 5) * dt; if (g.y >= g.home) { g.y = g.home; g.here = true; } }
    else if (!s.done && s.throws) { g.here = true; g.v += (g.fall - g.v) * Math.min(1, dt * 3.2); g.y = Math.max(g.home - 26, g.y + g.v * (low > Y0 - 6 ? .7 : 1) * dt); }
    if (g.law === "sway") g.x = tenth(Math.min(1, (s.t - g.born) / 3) * 34 * Math.sin((s.t - g.born) * .9));
    for (const q of g.stones.slice()) if (q && q.fuel > 0 && s.t > q.burn) {
      q.burn = s.t + .26; hurt(s, q, Math.max(1, Math.ceil(q.max * .5)), g.x + q.x, g.y + q.y, true); q.fuel--;
      const near = around(q.i).map(k => g.stones[g.at[k] ?? -1]).filter(o => o && o.kind !== "eye" && o.fuel <= 0); if (near.length && q.fuel > 0) { const o = near[(q.v + q.fuel) % near.length]; o.fuel = q.fuel; o.burn = s.t + .26; }
    }
    if (g.law === "mend" && s.t > g.mend && !s.done) {
      g.mend = s.t + 1.1; let to = -1, far = 1e9;
      for (let k = 0; k < g.at.length; k++) if (g.at[k] < 0 && around(k).some(o => g.at[o] >= 0)) { const r = Math.floor(k / COLS), x = homeX(k % COLS, r), y = r * ROW, d = Math.min(...eyesOf(g).map(e => Math.hypot(e.x - x, e.y - y))); if (d < far) { far = d; to = k; } }
      if (to >= 0 && g.n < g.all) { const r = Math.floor(to / COLS); g.at[to] = g.stones.length; g.stones.push({ x: tenth(homeX(to % COLS, r)), y: r * ROW, hp: spec(s.stage).hp, max: spec(s.stage).hp, kind: "stone", i: to, hit: -9, burn: 0, fuel: 0, v: to % 4, grown: s.t }); measure(g); s.emit("mend", { x: g.x + homeX(to % COLS, r), y: g.y + r * ROW }); }
    }
    if ((g.law === "thorns" || s.level >= 3 && s.stage > 1) && s.t > g.thorn && !s.done && g.here) { g.thorn = s.t + s.r.in(3.4, 5.2); const e = s.r.pick(eyesOf(g)); if (e) { s.thorn = { x: g.x + e.x, y: g.y + e.y, vx: tenth(clamp(s.r.in(110, 290) - e.x - g.x, -90, 90) * .9) }; s.emit("thorn", { x: s.thorn.x, y: s.thorn.y }); } }
    if (s.thorn) {
      const q = s.thorn; q.y += 250 * dt; q.x = clamp(q.x + q.vx * dt, 40, 360);
      const by = s.bodies.find(b => b.st === "up" && b.vy < 0 && Math.hypot(b.x - q.x, b.y - q.y) < b.r + 15);
      if (by) { s.thorn = null; s.score += 25 * PAYS[s.hot]; s.emit("snap", { x: q.x, y: q.y }); }
      else if (q.y > Y0 + sag(s, q.x) - 10) { s.thorn = null; if (s.press) tear(s, true); else s.emit("tink", { x: q.x }); }
    }

    // Falling stones lean toward a falling magnet.
    const pulls = s.bodies.filter(b => b.k === "magnet" && b.st !== "away");
    for (const b of s.bodies) {
      if (b.st === "away") { if (s.t >= b.back) { b.st = "up"; b.x = b.x < CX ? 60 : 340; b.y = Y0 - 230; b.vx = b.x < CX ? 60 : -60; b.vy = 0; b.hits = 0; b.bite = 1; } continue; }
      if (b.st === "on") {
        if (p && s.press) { const dx = p.x - b.x; b.vx += Math.sign(dx) * 1500 * (.3 + p.d) * Math.min(1, Math.abs(dx) / 14) * dt; }
        b.vx *= Math.exp(-(s.press ? 7 : 2.5) * dt); b.x = clamp(b.x + b.vx * dt, CX - RX + b.r + 4, CX + RX - b.r - 4); b.y += 700 * dt; continue;
      }
      if (b.st === "down" && pulls.length) { const m = pulls[0]; b.vx += clamp((m.x - b.x) * 9, -900, 900) * dt; if (m.y > b.y) b.vy += 1100 * dt; else if (m.st === "up") b.vy -= Math.min(500, b.vy * 2) * dt; }
      const wall = drift(b, dt); if (wall && b.k === "chip") b.dead = true;
      if (b.st === "up") {
        if (b.life && s.t > b.life) { b.dead = true; continue; }
        const n = touching(g, b.x, b.y, b.r); if (n >= 0) strike(s, b, n);
      }
      if (b.vy > 0) { const floor = Y0 + sag(s, b.x); if (b.y > floor - b.r) land(s, b, floor); }
    }
    if (s.cut) { s.cut = false; letFall(s); if (!eyesOf(g).length && !s.done) { for (const q of g.stones.slice()) if (q) crumble(s, q, g.x + q.x, g.y + q.y - 20); s.done = s.t; s.rate = .3; s.thorn = null; s.emit("fall", { n: s.stage, haul: s.haul, x: CX, y: g.y + 90 }); } }
    if (s.bodies.some(b => b.dead)) s.bodies = s.bodies.filter(b => !b.dead);
    pile(s);

    if (s.done) {
      if (s.stage === STAGES) { if (s.t - s.done > .9) s.win("You broke all eight giants."); }
      else if (s.t - s.done > .16) { s.press = null; s.strain = 0; s.fell = false; foretell(s); draft(s); }
    } else if (bottom(g) > Y0 + 40) {
      const e = eyesOf(g), left = e.reduce((a, q) => a + q.hp / q.max, 0); s.emit("crush", {});
      s.end("Giant " + s.stage + " came through. " + (e.length > 1 ? e.length + " eyes were left." : "Its last eye had " + Math.ceil(left * 100) + "% left."));
    }
    s.meter = clamp((Y0 - bottom(g)) / 230, 0, 1); s.heat = clamp(.15 + s.hot * .15, 0, 1);
  },
  draw,
  card(g, it, x, y, r) { g.translate(x, y); g.scale(r / 15, r / 15); look(g, it.id, 0, 0, 11, 0); },
  fx: FX,
  hand, tally: s => ({ stages: s.won ? STAGES : s.stage - 1, hot: s.hot, tears: s.tears }), build: s => s.hand.filter(k => k !== "glass"),
  bot: (s, m) => (m.play ??= hand({ greed: .9 }))(s, m), pick: (s, ask, r) => PICKS.planner(s, ask, r),
  players: {
    planner: { greed: .9, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    careless: { greed: .9, blind: true, pick: (s, ask, r) => r.int(ask.cards.length) },
    timid: { greed: .5, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    greedy: { greed: .97, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    ...Object.fromEntries(["cannon", "spark", "bounce", "ember", "drill", "ram", "kiln", "moon"].map(id => ["only " + id, { greed: .9, pick: (s, ask, r) => { const n = ask.cards.findIndex(q => q.id === id); return n >= 0 ? n : r.int(ask.cards.length); } }])),
  },
  tricks: {
    "hold in the middle": (s, m) => ({ down: m.n % 200 < 170, x: CX, y: 700 }),
    "pump the middle": (s, m) => ({ down: m.n % 150 > 14, x: CX, y: 690 }),
    "pump both sides": (s, m) => ({ down: m.n % 200 > 14, x: Math.floor(m.n / 200) % 2 ? 130 : 270, y: 690 }),
    "sweep and pump": (s, m) => ({ down: m.n % 170 > 12, x: CX + 100 * Math.sin(m.n / 331), y: 690 }),
    "quick taps": (s, m) => ({ down: m.n % 70 < 14, x: CX + (Math.floor(m.n / 70) % 2 ? 60 : -60), y: 690 }),
  },
};

// Lumps and marbles lie in a heap in the hollow, never inside each other.
function pile(s) {
  const on = s.bodies.filter(b => b.st === "on").sort((a, b) => a.x - b.x);
  for (let n = 0; n < 2; n++) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = on[i], b = on[j], R2 = a.r + b.r, dx = b.x - a.x; if (dx > R2 + 4) break;
    const dy = b.y - a.y, d = Math.hypot(dx, dy) || .1; if (d >= R2) continue;
    const k = (R2 - d) / 2 / d, ex = (dx || .1) * k, ey = dy * k; a.x -= ex; b.x += ex; a.y -= ey; b.y += ey;
  }
  for (const b of on) { b.x = clamp(b.x, CX - RX + b.r + 4, CX + RX - b.r - 4); const floor = Y0 + sag(s, b.x) - b.r; if (b.y > floor || !s.press && b.y > floor - 3) b.y = floor; if (!s.press && b.y < floor) b.y = Math.min(floor, b.y + 6); }
}

// ---- Simulated players: one pair of hands, different nerve and different wishes. ----
const lands = (s, b) => { const h = Y0 - b.y, v = -b.vy, a = v > 0 ? UP : DOWN; return v > 0 ? v / a + Math.sqrt(2 * Math.max(0, h + v * v / 2 / a) / DOWN) : (v + Math.sqrt(v * v + 2 * DOWN * Math.max(0, h))) / DOWN; };
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, slip = 1 - skill, on = s.bodies.filter(b => b.st === "on").length;
    let soon = 9; for (const b of s.bodies) if ((b.st === "down" || b.st === "up") && b.vy > -200) soon = Math.min(soon, lands(s, b));
    const thorn = s.thorn ? (Y0 - s.thorn.y) / 250 : 9;
    if (!s.press) {
      m.held = 0; if (m.wait > 0) { m.wait--; return { down: false }; }
      if (thorn < .25 || !(soon < .3 || on && soon > .5)) return { down: false };
      let best = null;
      for (let x = 66; x <= 334; x += 19) {
        const f = foresee(s, x, .95), q = s.g.stones[f.hit]; let v = -6 + m.r() * (4 + 14 * slip);
        if (q) { const eye = Math.min(...eyesOf(s.g).map(e => Math.hypot(e.x - q.x, e.y - q.y))); v = q.kind === "eye" ? 14 : q.kind === "fuse" ? 9 : q.kind === "iron" ? -2 : 6 - eye / 30; v += m.r() * (3 + 14 * slip); }
        if (!best || v > best.v) best = { v, x };
      }
      m.at = wish.blind ? 66 + m.r() * 268 : best.x + (m.r() - .5) * 24 * slip;
      // A hot moment is aimed for, and missed by as much as a thumb misses.
      m.nerve = wish.greed + (m.r() + m.r() - 1) * (.05 + .34 * slip); m.deep = 0;
      return { down: true, x: m.at, y: 700 };
    }
    m.held++;
    const quick = Math.round(6 + 22 * slip);
    if (thorn < .2 + .1 * skill && on) { m.wait = 44; return { down: false }; }
    if (thorn < .2) { m.wait = 44; return { down: false }; }
    if (on && !s.fell && soon > .6 && m.held > quick + 14) { m.wait = 4; return { down: false }; }
    if (s.fell && s.strain >= m.nerve) { m.wait = 3; return { down: false }; }
    return { down: true, x: m.at, y: 700 };
  };
}
const PICKS = {
  // What a marble would add to this hand, on the giant that is coming.
  planner(s, ask, r) {
    const has = id => s.hand.filter(q => q === id).length, law = s.next.law, hits = has("bounce"), out = goes(s);
    const value = id => ({
      cannon: 5 + (law === "iron" ? 3 : 0) + has("moon") - has("cannon") * 1.5, spark: 5 + has("echo") - (law === "iron" ? 1 : 0), bounce: 5.5 + has("ember") + has("ram"),
      ember: 4.5 + hits + (law === "iron" ? 2 : 0) + (law === "mend" ? 1 : 0) - has("kiln") * 3 - has("ember") * 2, drill: 5 + (law === "iron" ? 1 : 0), magnet: 4 + has("kiln") * 2 + has("cannon") - has("magnet") * 5,
      ram: 4 + s.stage * .3 + hits - has("ram"), moon: 4 + has("cannon") * 1.5 + has("kiln") - has("moon") * 2, kiln: 5 + s.stage * .3 + has("magnet") * 2 - has("ember") * 3 - has("kiln") * 4, echo: 3.5 + s.hand.filter(q => q !== "glass").length * .4,
    })[id] ?? 0;
    const scores = ask.cards.map(q => value(q.id) + r() * .5), best = scores.indexOf(Math.max(...scores));
    return ask.extra.length && out && out !== "glass" && scores[best] < value(out) - .5 ? ask.cards.length : best;
  },
};

const SKINS = [["#5b5480", "#8a80b4", "#2b2646"], ["#3f6b78", "#74a8ae", "#1b3440"], ["#7a4a5c", "#b57a88", "#38202e"], ["#4a6a4e", "#86ab82", "#1f3324"], ["#7a6240", "#bb9b68", "#372a1a"], ["#48588c", "#7e94cc", "#1f2746"], ["#6b4a86", "#a67fc6", "#302040"], ["#3c3c4c", "#7a7a92", "#17171f"]];
const plates = new Map();
// A stone is drawn once in each of its few looks and then only copied.
function plate(key, size, paint) {
  let c = plates.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = size * 6; const g = c.getContext("2d"); g.scale(3, 3); g.translate(size, size); paint(g); plates.set(key, c); return c;
}
const put = (g, c, x, y, size, k = 1) => g.drawImage(c, x - size * k, y - size * k, size * 2 * k, size * 2 * k);
function block(kind, v, skin, worn) {
  return plate([kind, v, skin, worn].join(), 18, g => {
    const [mid, lit, dark] = kind === "iron" ? ["#59616f", "#aab6c8", "#20242c"] : kind === "fuse" ? ["#a8323a", "#ff7a6a", "#46101a"] : SKINS[skin], pts = [];
    for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU, r = 14.6 + ((v * 7 + k * 5) % 5 - 2) * .45; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r }); }
    const path = q => { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x * q, p.y * q) : g.moveTo(p.x * q, p.y * q)); g.closePath(); };
    g.lineJoin = "round"; path(1); g.fillStyle = dark; g.fill(); path(.88); const f = g.createLinearGradient(-6, -13, 6, 13); f.addColorStop(0, lit); f.addColorStop(.45, mid); f.addColorStop(1, dark); g.fillStyle = f; g.fill();
    g.globalAlpha = .5; path(.62); g.fillStyle = mid; g.fill(); g.globalAlpha = 1;
    if (kind === "iron") for (const [x, y] of [[-6, -4], [6, -4], [0, 7]]) disc(g, x, y, 1.8, "#dfe8f4");
    if (kind === "fuse") { disc(g, 0, 0, 5.4, "#ffd06a"); disc(g, 0, 0, 2.8, "#fff6d8"); }
    if (worn) { g.strokeStyle = worn > 1 ? "#ffcf8a" : "#ffcf8a99"; g.lineWidth = worn > 1 ? 2 : 1.3; g.beginPath(); g.moveTo(-9, -5); g.lineTo(-2, -1); g.lineTo(-4, 6); g.moveTo(-2, -1); g.lineTo(6, -7); if (worn > 1) { g.moveTo(-1, 0); g.lineTo(8, 5); } g.stroke(); }
  });
}
function giant(g, s) {
  const { g: q } = s, skin = s.stage - 1, near = clamp((bottom(q) - (Y0 - 110)) / 110, 0, 1);
  if (near > 0) glow(g, CX, bottom(q), 240, "#ff3a2a", near * (.4 + .2 * Math.sin(s.real * 9)));
  glow(g, CX + q.x, q.y + q.low / 2, 230, SKINS[skin][1], .28);
  for (const o of q.stones) {
    if (!o || o.kind === "eye") continue;
    const x = q.x + o.x, y = q.y + o.y, age = s.t - o.hit, jolt = age < .15 ? (1 - age / .15) * -4 : 0, grow = o.grown != null ? clamp((s.t - o.grown) * 5, .2, 1) : 1;
    put(g, block(o.kind, o.v, skin, o.hp >= o.max ? 0 : o.hp > o.max / 2 ? 1 : 2), x, y + jolt, 18, grow);
    if (age < .1) glow(g, x, y, 24, "#ffffff", 1 - age / .1);
    if (o.fuel > 0) glow(g, x, y - 4, 24 + 4 * Math.sin(s.real * 20 + o.i), "#ff7a2a", .95);
    if (o.kind === "fuse") glow(g, x, y, 24, "#ff5a4a", .4 + .25 * Math.sin(s.real * 5));
  }
  // It watches the hottest thing in the air.
  const it = s.bodies.find(b => b.st === "up" && isMarble(b)) ?? s.bodies.find(b => isMarble(b)) ?? { x: CX, y: Y0 };
  for (const e of q.stones) if (e?.kind === "eye") eye(g, q.x + e.x, q.y + e.y, e, it, s);
}
function eye(g, x, y, e, it, s) {
  const age = s.t - e.hit, hurt = age < .22 ? 1 - age / .22 : 0, left = e.hp / e.max, r = EYE;
  disc(g, x, y, r + 1, "#120a18"); glow(g, x, y, r * 2.6, left < .35 ? "#ff6a3a" : "#ffd45e", .5 + .3 * hurt);
  g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, r * .9, r * (.8 - hurt * .55), 0, 0, TAU); g.fillStyle = hurt > .4 ? "#ffffff" : left < .35 ? "#ffb27a" : "#ffe9a8"; g.fill(); g.clip();
  const dx = it.x - x, dy = it.y - y, d = Math.hypot(dx, dy) || 1, px = dx / d * r * .32, py = dy / d * r * .28;
  disc(g, px, py, r * .46, left < .35 ? "#c8321e" : "#c8761e"); disc(g, px, py, r * .27, "#1a0a10"); disc(g, px - r * .16, py - r * .18, r * .1, "#fff");
  g.restore();
  // How much of it is left, around the rim.
  g.beginPath(); g.arc(x, y, r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.strokeStyle = left < .35 ? "#ff6a3a" : "#ffd45e"; g.lineWidth = 3.5; g.lineCap = "butt"; g.stroke();
}
// Each marble has its own look, on the skin, in the air and on its card.
function look(g, k, x, y, r, real) {
  const c = PIECES[k]?.tint ?? "#7fd0ff"; disc(g, x, y, r + 1.3, "#1a0a14cc"); disc(g, x, y, r, c);
  g.lineCap = "round"; g.strokeStyle = "#1a0f22"; g.fillStyle = "#1a0f22"; g.lineWidth = r * .2;
  if (k === "cannon") { disc(g, x, y, r, "#3c4458"); disc(g, x - r * .2, y - r * .2, r * .62, "#5d6880"); }
  if (k === "spark") for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + .3; line(g, [{ x: x - Math.cos(a) * r * .6, y: y - Math.sin(a) * r * .6 }, { x: x + Math.cos(a) * r * .6, y: y + Math.sin(a) * r * .6 }], "#fff", r * .18); }
  if (k === "bounce") line(g, [{ x: x - r * .6, y: y + r * .4 }, { x: x - r * .2, y: y - r * .45 }, { x: x + r * .2, y: y + r * .4 }, { x: x + r * .6, y: y - r * .45 }], "#12401a", r * .2);
  if (k === "ember") { disc(g, x, y + r * .15, r * .62, "#ffd45e"); disc(g, x, y + r * .3, r * .34, "#fff6d0"); }
  if (k === "drill") { g.beginPath(); g.moveTo(x, y - r * .8); g.lineTo(x + r * .55, y + r * .5); g.lineTo(x - r * .55, y + r * .5); g.closePath(); g.fillStyle = "#0d4a5c"; g.fill(); }
  if (k === "magnet") { g.beginPath(); g.arc(x, y + r * .1, r * .42, 0, Math.PI, true); g.strokeStyle = "#fff"; g.lineWidth = r * .3; g.lineCap = "butt"; g.stroke(); }
  if (k === "ram") { g.beginPath(); g.moveTo(x, y - r * .65); g.lineTo(x + r * .6, y); g.lineTo(x + r * .24, y); g.lineTo(x + r * .24, y + r * .6); g.lineTo(x - r * .24, y + r * .6); g.lineTo(x - r * .24, y); g.lineTo(x - r * .6, y); g.closePath(); g.fillStyle = "#6a3c08"; g.fill(); }
  if (k === "moon") { disc(g, x + r * .28, y - r * .1, r * .74, "#8f98c8"); }
  if (k === "kiln") { disc(g, x, y, r * .66, "#7a2a10"); disc(g, x, y + r * .1, r * .4, "#ffd45e"); }
  if (k === "echo") { ring(g, x, y, r * .3, "#fff", r * .14); ring(g, x, y, r * .62, "#ffffffaa", r * .12); }
  disc(g, x - r * .36, y - r * .42, r * .24, "#ffffffcc");
}
function body(g, s, b) {
  if (b.st === "away") return;
  const y = b.st === "up" && b.vy < 0 && b.y > Y0 - 20 ? Math.min(b.y, Y0 + drawn(s, b.x) - b.r) : b.y, c = GLOW[s.hot];
  if (b.st === "up") {
    glow(g, b.x, y, b.r * (2.2 + s.hot * .22), c, .5 + s.hot * .06);
    if (Math.hypot(b.vx, b.vy) > 200) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = isMarble(b) ? PIECES[b.k]?.tint ?? "#7fd0ff" : c; g.lineCap = "round"; g.globalAlpha = .3; g.lineWidth = b.r * 1.3; g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x - b.vx * (.04 + s.hot * .006), y - b.vy * (.04 + s.hot * .006)); g.stroke(); g.restore(); }
  }
  if (b.k === "chip") { disc(g, b.x, y, b.r, "#ffd0e4"); return; }
  if (isMarble(b)) { look(g, b.k, b.x, y, b.r); return; }
  const near = b.st === "on" ? s.strain : 0;
  put(g, block("stone", b.v ?? 0, s.stage - 1, 0), b.x, y, 18, b.r / 13); if (b.st !== "up" && (s.hot || near)) glow(g, b.x, y, b.r * 1.9, c, .12 + s.hot * .07 + near * .3);
}
function draw(g, s) {
  sky(g, s, "#090714", "#150e2a", "#2a1a42", "#140a1e");
  glow(g, 200, 470, 320, s.hot ? GLOW[s.hot] : "#54307a", .3 + s.hot * .05);
  for (let i = 0; i < 40; i++) { g.globalAlpha = .1 + .12 * Math.sin(s.real * 1.1 + i * 2.4); disc(g, (i * 97.3) % 400, 100 + (i * i * 13.7) % 430, i % 6 ? 1 : 1.8, "#ffe6c0"); }
  g.globalAlpha = 1;
  number(g, s); giant(g, s); drum(g, s); if (s.press && !s.over) aim(g, s);
  for (const b of s.bodies) body(g, s, b);
  if (s.thorn) thorn(g, s, s.thorn);
  teach(g, s);
}
// One number: what this throw has brought down so far.
function number(g, s) {
  const age = s.t - s.hauled; if (!s.haul || age > 1.3) return;
  const y = s.done ? 236 : clamp((bottom(s.g) + Y0) / 2, 380, 500), k = 1 + Math.max(0, .12 - age) * 1.6; g.globalAlpha = clamp((1.3 - age) * 2, 0, 1) * .92;
  text(g, "+" + s.haul.toLocaleString("en-US"), CX, y, Math.min(76, 34 + 8 * Math.log(s.haul) / 1.6) * k, GLOW[s.hot], "center", 900); g.globalAlpha = 1;
}
function thorn(g, s, q) { glow(g, q.x, q.y, 46, "#ff3a4a", .8); g.save(); g.translate(q.x, q.y); g.rotate(s.real * 5); g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, r = k % 2 ? 8 : 19; g[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = "#ff4a5a"; g.fill(); disc(g, 0, 0, 6, "#3a0612"); g.restore(); }
// Where the middle of the handful will strike as things stand.
function aim(g, s) {
  const p = s.press; if (!s.bodies.some(b => b.st === "on")) return;
  const f = foresee(s, p.x, p.d), run = Math.floor(s.real * 30) % 2;
  f.road.forEach((q, i) => { if (q.y < Y0 - 6 && i % 2 === run) { g.globalAlpha = .85; disc(g, q.x, q.y, 3.6, "#fff6dc"); } }); g.globalAlpha = 1;
  if (f.hit >= 0) { const q = s.g.stones[f.hit]; ring(g, s.g.x + q.x, s.g.y + q.y, q.kind === "eye" ? EYE + 6 : 19, "#ffffff", 3); }
}
// The nearer to tearing, the tighter the ring and the whiter the skin.
function strainRing(g, s) {
  const p = s.press; if (!p || !s.fell) return;
  const hot = s.strain >= HOT, y = Y0 + sag(s, p.x) - 22, r = 58 + 74 * Math.max(0, 1 - s.strain / HOT);
  if (hot) { glow(g, p.x, y, 150, "#ffffff", .8); ring(g, p.x, y, 58 + 4 * Math.sin(s.real * 60), "#ffffff", 7); }
  else { g.globalAlpha = .35 + s.strain * .6; ring(g, p.x, y, r, GLOW[Math.min(6, s.hot + 1)], 3 + s.strain * 3); g.globalAlpha = .5; ring(g, p.x, y, 58, "#ffffff", 1.5); g.globalAlpha = 1; }
}
// A pale fingertip shows the pull, once.
function teach(g, s) {
  if (s.over || s.throws || s.press) return;
  const p = (s.real * .7) % 1, y = Y0 + 14 + Math.min(1, p * 1.7) * 96, x = CX;
  g.globalAlpha = p > .75 ? (1 - p) * 4 : .9; glow(g, x, y, 46, "#ffffff", .35); disc(g, x, y, 17, "#ffffff66"); ring(g, x, y, 17, "#ffffff", 2.5); g.globalAlpha = 1;
}
// The skin as it is drawn: after a release it springs past flat and rings down.
function drawn(s, x) {
  if (s.press) return sag(s, x);
  const b = s.boom, age = b ? s.t - b.t : 9;
  return age < .9 ? -DIP * .62 * b.d * shape(x, b.x) * Math.cos(age * 27) * Math.exp(-age * 7.5) : 0;
}
function drum(g, s) {
  const depth = x => drawn(s, x);
  const half = x => RY * Math.sqrt(Math.max(0, 1 - Math.pow((x - CX) / RX, 2)));
  const xs = []; for (let i = 0; i <= 36; i++) xs.push(CX - RX * Math.cos(i / 36 * Math.PI));
  if (s.press) xs.push(s.press.x), xs.sort((a, c) => a - c);
  const at = (x, f) => Y0 + f * half(x) + depth(x) * (f < 0 ? 1 + f * .55 : 1);
  // The shell, its cords and its two brass lugs.
  g.beginPath(); g.moveTo(CX - RX - 7, Y0); g.lineTo(CX - RX + 6, 700); g.ellipse(CX, 700, RX - 6, RY, 0, Math.PI, 0, true); g.lineTo(CX + RX + 7, Y0); g.ellipse(CX, Y0, RX + 7, RY + 5, 0, 0, Math.PI, false);
  const wood = g.createLinearGradient(CX - RX, 0, CX + RX, 0); wood.addColorStop(0, "#1c0a14"); wood.addColorStop(.3, "#73282f"); wood.addColorStop(.55, "#a3423a"); wood.addColorStop(1, "#22091a"); g.fillStyle = wood; g.fill();
  g.strokeStyle = "#e8b86a77"; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, x = CX + Math.cos(a) * (RX - 1), y = i % 2 ? 696 + Math.sin(a) * RY : Y0 + 10 + Math.sin(a) * RY; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  // The mouth of the drum, dark inside, seen when the skin goes down into it.
  g.beginPath(); g.ellipse(CX, Y0, RX, RY, 0, 0, TAU); g.fillStyle = "#12050d"; g.fill();
  // The skin itself: its back edge, its front edge, and everything stretched between.
  g.beginPath();
  xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1)));
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], at(xs[i], 1));
  g.closePath();
  const low = s.press ? s.press.d : 0, hide = g.createLinearGradient(0, Y0 - RY, 0, Y0 + RY + DIP * low); const white = s.press && s.strain >= HOT; hide.addColorStop(0, white ? "#ffd9a0" : "#6d4440"); hide.addColorStop(.35, white ? "#fff0d0" : "#b08568"); hide.addColorStop(.75, white ? "#ffffff" : "#d8b48a"); hide.addColorStop(1, white ? "#ffd9a0" : "#8a5c4c"); g.fillStyle = hide; g.fill();
  g.save(); g.clip();
  if (s.press) glow(g, s.press.x, at(s.press.x, 0), 120, "#3a0416", .75 * s.press.d, false);
  g.strokeStyle = "#fff0d455"; g.lineWidth = 1.1;
  // Straight threads on a flat skin, so any bend is a slope.
  for (const f of [-.66, -.33, 0, .33, .66]) { g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, f)) : g.moveTo(x, at(x, f))); g.stroke(); }
  for (let x = CX - RX + 30; x < CX + RX; x += 30) { g.beginPath(); g.moveTo(x, at(x, -1)); g.lineTo(x, at(x, 0)); g.lineTo(x, at(x, 1)); g.stroke(); }
  g.restore(); strainRing(g, s);
  g.lineCap = g.lineJoin = "round";
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, 1)) : g.moveTo(x, at(x, 1))); g.strokeStyle = s.hot ? GLOW[s.hot] : "#e8b86a"; g.lineWidth = 6 + s.hot * .5; g.stroke();
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1))); g.strokeStyle = "#e8b86a99"; g.lineWidth = 4; g.stroke();
  for (const side of [-1, 1]) { disc(g, CX + side * (RX + 2), Y0, 10, "#8a5a24"); disc(g, CX + side * (RX + 2), Y0, 6.5, "#ffd88a"); }
}
