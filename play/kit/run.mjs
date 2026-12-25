// The clock every game runs on. No page, no sound: the same touches always give the same match.
import { Math } from "./maths.mjs";
import { answer } from "./journey.mjs";
export const W = 400, H = 760, STEP = 1 / 120, TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const tenth = v => Math.round(v * 10) / 10 + 0; // Never minus nought, which a written-down match forgets.

function roll(s) {
  let t = s.rand = s.rand + 0x6D2B79F5 | 0;
  t = Math.imul(t ^ t >>> 15, 1 | t);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function dice(s) {
  const r = () => roll(s);
  r.in = (lo, hi) => lo + r() * (hi - lo);
  r.pick = list => list[Math.floor(r() * list.length)];
  r.int = n => Math.floor(r() * n);
  return r;
}
export const random = seed => dice({ rand: seed | 0 });

// A game names the numbers that shape it as { gravity: [normal, lowest, highest] }.
// Nothing else about a game may be adjusted from outside.
export function tuned(game, changes = {}) {
  const k = {};
  for (const [name, [normal]] of Object.entries(game.tune ?? {})) k[name] = normal;
  for (const [name, value] of Object.entries(changes)) {
    if (!Object.hasOwn(k, name)) throw new Error(game.name + " has no number called " + name + ".");
    const [, lowest, highest] = game.tune[name];
    if (!(value >= lowest && value <= highest)) throw new Error(name + " goes from " + lowest + " to " + highest + ".");
    k[name] = value;
  }
  return k;
}

// A match is plain data, so it can be copied, saved, or handed to a player that wants to
// try ten futures. Only these five helpers hang off it, out of sight.
function attach(s) {
  const hide = (name, value) => Object.defineProperty(s, name, { value, writable: true, enumerable: false });
  hide("fx", []);
  hide("r", dice(s));
  hide("emit", (kind, e) => { s.fx.push({ ...e, kind }); });
  hide("end", why => { if (!s.over) { s.over = true; s.why = why; s.emit("end"); } });
  hide("win", why => { if (!s.over) { s.won = true; s.end(why); } });
  return s;
}
export const clone = s => attach(structuredClone(s));
export const createInput = () => ({ x: W / 2, y: 400, sx: 0, sy: 0, down: false, pressed: false, released: false, trail: [], queue: [], held: 0 });

// level is how many rungs of the game's own ladder of harder rules are in force.
export function begin(game, seed, height = H, changes, level = 0) {
  // rate slows time for the rules; stop freezes them for a blow. Real time still passes.
  const s = attach({ W, H: height, top: 92, t: 0, real: 0, tick: 0, rate: 1, stop: 0, score: 0, over: false, why: "", since: 0, woke: false, cam: { x: 0, y: 0, z: 1 }, rand: seed | 0, k: tuned(game, changes) });
  if (game.ladder) { if (!Number.isInteger(level) || level < 0 || level > game.ladder.length) throw new Error("Levels go from 0 to " + game.ladder.length + "."); Object.assign(s, { level, won: false, ask: null }); }
  game.begin(s);
  return s;
}

// One tick of real time. At most one press or release is taken per tick, in order, so a
// tap that starts and ends between two frames still happens, and none is lost in a freeze.
export function advance(game, s, input) {
  s.real += STEP; s.tick++;
  if (s.over) { s.since += STEP; input.queue.length = 0; input.down = false; return; }
  // Nothing moves until the first touch, so nobody loses while still reading.
  if (!s.woke) {
    if (!input.queue.some(e => e.type === "down" || e.type === "wake")) { input.queue.length = 0; return; }
    s.woke = true;
  }
  if (s.stop > 0) { s.stop -= STEP; return; }
  input.pressed = input.released = false; input.trail.length = 0;
  while (input.queue.length) {
    const e = input.queue.shift();
    if (e.type === "wake") continue;
    input.x = tenth(e.x); input.y = tenth(e.y);
    if (input.down) input.trail.push({ x: input.x, y: input.y });
    if (e.type === "down") {
      input.down = input.pressed = true; input.sx = input.x; input.sy = input.y; input.held = 0;
      input.trail.push({ x: input.x, y: input.y });
      break;
    }
    if (e.type === "up") { if (!input.down) continue; input.down = false; input.released = true; break; }
    // The phone took the finger away. It was not a decision, so nothing is let go.
    if (e.type === "cancel") { if (!input.down) continue; input.down = false; break; }
  }
  if (input.down) input.held += STEP;
  // A question holds everything still until it is answered.
  if (s.ask) { answer(game, s, input); return; }
  const dt = STEP * s.rate;
  s.t += dt;
  game.step(s, input, dt);
}

// A simulated player holds the same finger a person does.
export function finger(input, want, put = (type, x, y) => input.queue.push({ type, x, y })) {
  if (!want) return;
  const x = want.x ?? input.x, y = want.y ?? input.y;
  if (want.down && !input.down) put("down", x, y);
  else if (!want.down && input.down) put("up", x, y);
  else if (input.x !== x || input.y !== y) put("move", x, y);
}
