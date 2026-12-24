// The clock every game runs on. No page, no sound: the same presses always give the same match.
export const W = 400, STEP = 1 / 120;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const TAU = Math.PI * 2;
const roll = s => { let t = s.rand = s.rand + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dice = s => { const r = () => roll(s); r.in = (lo, hi) => lo + r() * (hi - lo); r.pick = list => list[Math.floor(r() * list.length)]; r.int = n => Math.floor(r() * n); return r; };
export const random = seed => dice({ rand: seed | 0 });
// A match is plain data, so it can be copied, saved, or handed to an agent that
// wants to try ten futures. Only these four helpers hang off it, out of sight.
function attach(s) {
  const hide = (k, value) => Object.defineProperty(s, k, { value, writable: true, enumerable: false });
  hide("fx", []); hide("r", dice(s)); hide("emit", (kind, e) => { s.fx.push({ ...e, kind }); });
  hide("end", why => { if (!s.over) { s.over = true; s.why = why; s.emit("end"); } }); return s;
}
export const clone = s => attach(structuredClone(s));
export const createInput = () => ({ x: W / 2, y: 400, sx: 0, sy: 0, down: false, pressed: false, released: false, trail: [], queue: [], held: 0 });
export function begin(game, seed, H = 760) {
  // rate slows time for the rules; stop freezes them for a blow. Real time still passes.
  const s = attach({ W, H, top: 92, t: 0, real: 0, tick: 0, rate: 1, stop: 0, score: 0, over: false, why: "", since: 0, woke: false, cam: { x: 0, y: 0, z: 1 }, rand: seed | 0 });
  game.begin(s); return s;
}
// One tick of real time. At most one press or release is taken per tick, in order, so a
// tap that starts and ends between two frames still happens, and none is lost in a freeze.
export function advance(game, s, input) {
  s.real += STEP; s.tick++;
  if (s.over) { s.since += STEP; input.queue.length = 0; input.down = false; return; }
  // Nothing moves until the first touch, so nobody loses while still reading.
  if (!s.woke) { if (!input.queue.some(e => e.type === "down" || e.type === "wake")) { input.queue.length = 0; return; } s.woke = true; }
  if (s.stop > 0) { s.stop -= STEP; return; }
  input.pressed = input.released = false; input.trail.length = 0;
  while (input.queue.length) {
    const e = input.queue.shift(); if (e.type === "wake") continue; e.x = input.x = Math.round(e.x * 10) / 10; e.y = input.y = Math.round(e.y * 10) / 10; if (input.down) input.trail.push({ x: e.x, y: e.y });
    if (e.type === "down") { input.down = input.pressed = true; input.sx = e.x; input.sy = e.y; input.held = 0; input.trail.push({ x: e.x, y: e.y }); break; }
    if (e.type === "up") { if (!input.down) continue; input.down = false; input.released = true; break; }
    // The phone took the finger away. It was not a decision, so nothing is let go.
    if (e.type === "cancel") { if (!input.down) continue; input.down = false; break; }
  }
  if (input.down) input.held += STEP;
  const dt = STEP * s.rate; s.t += dt; game.step(s, input, dt);
}
// A simulated player holds the same finger a person does.
export function finger(input, want) {
  if (!want) return;
  if (want.down && !input.down) input.queue.push({ type: "down", x: want.x, y: want.y });
  else if (!want.down && input.down) input.queue.push({ type: "up", x: want.x ?? input.x, y: want.y ?? input.y });
  else if (input.x !== want.x || input.y !== want.y) input.queue.push({ type: "move", x: want.x ?? input.x, y: want.y ?? input.y });
}
export function simulate(game, seed, skill, { seconds = 240, H = 760, each, log, hand = game.bot } = {}) {
  const s = begin(game, seed, H), input = createInput(), mind = { skill, r: random(seed * 7 + 1) };
  input.queue.push({ type: "wake", x: input.x, y: input.y }); mind.n = 0;
  for (let n = seconds / STEP; n > 0 && !s.over; n--) {
    if (s.stop <= 0) { finger(input, hand(s, mind)); mind.n++; } if (log && s.stop <= 0) for (const e of input.queue) log.push([s.tick, e.type[0], Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10]);
    advance(game, s, input); each?.(s, input); s.fx.length = 0;
  }
  return s;
}
// The same seed and the same finger give the same match, on any machine.
export function replay(game, { seed, H, log, ticks }) {
  const s = begin(game, seed, H), input = createInput(), kinds = { d: "down", u: "up", m: "move", c: "cancel", w: "wake" };
  for (let i = 0; s.tick < ticks; ) { while (i < log.length && log[i][0] <= s.tick) { const [, k, x, y] = log[i++]; input.queue.push({ type: kinds[k], x, y }); } advance(game, s, input); s.fx.length = 0; }
  return s;
}
