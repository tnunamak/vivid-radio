import { BLOWS, RATE, even, sung } from "../../kit/bodies.mjs";
import { clamp, random, STEP, TAU } from "../../kit/run.mjs";
import { HALF, R, C, wrap } from "./water.mjs";

// An impact starts wide and noisy, then breaks into air pockets of
// decreasing size. Each bubble bends a little higher as it rings out.
function wash(deep) {
  const dice = random(deep ? 207 : 471);
  const duration = deep ? .67 : .39, out = new Float32Array(Math.round(RATE * duration));
  let low = 0, broad = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, u = t / duration;
    const n = 2 * dice() - 1;
    low += .023 * (n - low);
    broad += (.074 + .35 * (1 - u)) * (n - broad);
    const body = low * Math.sin(Math.PI * (u ** .63));
    const hiss = (broad - low) * u * Math.exp(-u * (deep ? 6 : 12));
    out[i] = body * (deep ? .74 : .4) + hiss * (deep ? 2.2 : 6.5);
  }
  for (let i = 0; i < (deep ? 57 : 32); i++) {
    const u = dice() ** 1.8, start = Math.round(out.length * (.03 + u * .77));
    const f = dice.in(420, 2270) * (.72 + u);
    const life = RATE * dice.in(.017,.059), level = dice.in(.017,.104) * (1 - u * .8);
    for (let j = 0; j < life && start + j < out.length; j++) {
      const age = j / life;
      out[start + j] += level * Math.sin(TAU * f * j / RATE * (1 + .18 * age))
        * Math.exp(-age * 5) * Math.min(1, age * 25);
    }
  }
  return even(out, .0016, .045);
}

function song() {
  const out = new Float32Array(Math.round(RATE * 2.72));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, u = i / out.length;
    phase += TAU / RATE * (135 + 25 * Math.sin(4 * u) + 2.15 * Math.sin(13 * t));
    const w = Math.sin(Math.PI * u) ** 2;
    out[i] = w * (Math.sin(phase) + .47 * Math.sin(phase * 2.01)
      + .33 * Math.sin(phase * 3.02 + Math.sin(t)) + .12 * Math.sin(phase * 5.07));
  }
  return even(out, .03, .17);
}

const instruments = {
  slap: () => wash(false), swell: () => wash(true), whale: song,
  cup: () => BLOWS.thud("water", 1),
  bead: () => sung("water", 2, 1), shell: () => sung("glass", 2, 0),
  string: () => sung("string", 2, 0),
};
const sounds = new Map();
export function sample(name) {
  if (!sounds.has(name)) sounds.set(name, instruments[name]());
  return sounds.get(name);
}

// Bake one sound at a time while the fish is waiting. No microphone,
// speaker or autoplay permission is needed to make the waveforms.
export function prepare() {
  const order = ["cup", "slap", "bead", "shell", "string", "swell", "whale"];
  function next() {
    sample(order.shift());
    if (order.length) requestAnimationFrame(next);
  }
  requestAnimationFrame(next);
}

const notes = [0, 3, 5, 7, 10, 12, 15];
const pitch = n => .84 * 2 ** (n / 12);
const key = a => notes[Math.round(3 + Math.sin(a) * 3)];
export const RETURN = Math.round(HALF / C / STEP);

// Emit the same score into the live room or into an offline recording.
// The note of a takeoff travels all the way to its opposite shore.
export function strikes(s, pressed, play) {
  const root = (s.seed % 5) - 2;
  if (pressed) {
    const f = s.players[0];
    if (f.wet) play("cup", .23, 1.16, f.x / R);
    else play("bead", .053, pitch(root + 12), f.x / R);
  }
  for (const e of s.events) {
    const pan = e.x / R, near = e.who ? .43 : 1;
    if (e.kind === "leap") {
      const strength = e.speed / 72, tone = key(s.players[e.who].a) + root;
      play("slap", (.33 + .25 * strength) * near, .83 + strength * .32, pan);
      play("cup", .25 * near, .81 + .15 * strength, pan);
      play("bead", .11 * near, pitch(tone), pan, .039);
      if (e.kick > 13) play("string", .135 * near, pitch(tone - 12), pan, .021);
    } else if (e.kind === "land") {
      play("swell", near * (.12 + e.speed * .004), .97 + .21 * e.speed / 72, pan);
      play("cup", .30 * near, .81, pan);
    } else if (e.kind === "lift") {
      play("bead", .105 * near, pitch(root + (e.from === e.who ? 7 : 12)), pan);
    } else if (e.kind === "surf") {
      play("swell", .23 * near, .69, pan);
      play("string", .09 * near, pitch(root - 5), pan);
    } else if (e.kind === "scatter") {
      const winner = e.who !== null && s.over;
      const base = root + notes[((s.score[e.who] || 1) - 1) % notes.length];
      const steps = e.who ? [0,-5,-9] : [0,7,12];
      for (const [n, interval] of steps.entries()) {
        play(n === 0 ? "string" : "shell", (.19 - .031 * n) * (e.who ? .79 : 1),
          pitch(base + interval), pan * (1 - .18 * n), n * .063);
      }
      if (winner) for (const [n, interval] of [0,3,7,12,19].entries()) {
        play("shell", .128, pitch(root + interval - (e.who ? 12 : 0)), (n - 2) * .33, .22 + .105 * n);
      }
    }
  }
  for (const w of s.waves) if (s.tick - w.tick === RETURN) {
    const pan = -Math.sin(w.a), level = w.who ? .45 : 1;
    play("shell", .107 * level, pitch(key(w.a) + root), pan);
    play("swell", .19 * level, .73, pan, .009);
  }
  if (s.tick % (RETURN * 8) === RETURN + 39) play("whale", .042, pitch(root + 2), -.19);
}

// A front is audible before contact only if the fish can reach that
// section of beach in time. The pitch rises as the water comes together.
export function air(s, aim) {
  const f = s.players[0];
  const touching = f.wet, at = touching ? f.a : aim.a;
  const arrival = touching ? 0 : (aim.tick - s.tick) * STEP;
  let approach = 0;
  for (const w of s.waves) {
    const until = R * Math.abs(wrap(at - w.a)) / C - (s.tick - w.tick) * STEP;
    if (until > .54 || until < -.06 || arrival > until + .09) continue;
    approach = Math.max(approach, clamp(1 - until / .54,0,1));
  }
  const speed = touching ? Math.abs(f.coast) : Math.hypot(f.vx,f.vy);
  const hold = touching && f.hand ? f.pressure : 0, power = touching ? f.kick / 36 : 0;
  const wind = touching ? speed / 60 : .31 * speed / 72;
  return { pan: f.x / R, hiss: .09 * hold + .18 * wind + .21 * approach,
    cut: 480 + 1400 * wind + 1900 * approach + 320 * hold,
    pitch: 162 + 33 * hold + 58 * power + 65 * approach, hum: .017 * hold + .021 * power + .03 * approach };
}
