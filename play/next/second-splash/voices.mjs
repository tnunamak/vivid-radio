import { BLOWS, RATE, even, sung } from "../../kit/bodies.mjs";
import { clamp, random, STEP, TAU } from "../../kit/run.mjs";
import { HALF, R, C, wrap } from "./water.mjs";
import { ring } from "./ring.mjs";
import { goal } from "./shoal.mjs";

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

// A wet snap bending into a taut double string. Its pitch follows the
// original takeoff, but the sound comes from where the rival folds.
function snap() {
  const out = new Float32Array(Math.round(RATE * .56)), dice = random(316);
  let phase = 0, shell = 0, spray = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += TAU * (377 + 1040 * Math.exp(-t * 57) + 151 * Math.min(1, t * 12)) / RATE;
    shell += TAU * (784 + 620 * Math.exp(-t * 18)) / RATE;
    spray += .28 * (dice() * 2 - 1 - spray);
    out[i] = Math.exp(-t * 39) * (1.1 * spray + .69 * Math.sin(phase * 2.07))
      + Math.exp(-t * 11) * Math.sin(phase)
      + Math.exp(-t * 7) * Math.min(1, t * 24) * (.62 * Math.sin(shell) + .18 * Math.sin(shell * 2));
  }
  return even(out, .001, .046);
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
  slap: () => wash(false), swell: () => wash(true), whale: song, snap,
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
  const order = ["cup", "slap", "bead", "shell", "string", "swell", "whale", "snap"];
  function next() {
    sample(order.shift());
    if (order.length) requestAnimationFrame(next);
  }
  requestAnimationFrame(next);
}

const notes = [0, 3, 5, 7, 10, 12, 15];
export const pitch = n => .84 * 2 ** (n / 12);
const key = a => notes[Math.round(3 + Math.sin(a) * 3)];
// A catch that counts twice sounds twice, a step higher, this many seconds later.
export const SECOND = .26;
// While somebody is one catch from the end a heart beats, once with every pulse
// of that number, and lower when it is a rival.
export const BEAT = Math.round(.62 / STEP);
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
  // Leave space for White's takeoff and its answer across the sea.
  // The crowd keeps its water sounds but not five sets of ornaments.
  const crowd = s.players.length > 2;
  const hit = s.splash?.tick === s.tick ? s.splash : null;
  if (hit) {
    const tone = root + key(hit.origin) - (hit.who ? 5 : 13);
    play("snap", .43, pitch(tone), s.players[hit.who].x / R);
  }
  const four = !s.over && s.players.length > 1 && s.score.includes(goal(s) - 1), his = four && s.score.slice(1).includes(goal(s) - 1);
  if (four && s.tick % BEAT === 0) {
    play("cup", .2, his ? .5 : .74, 0);
    play("cup", .13, his ? .46 : .69, 0, .15);
  }
  for (const e of s.events) {
    if (hit && ((e.who === hit.who && (e.kind === "wash" || e.kind === "spill" || e.kind === "lift")) ||
        (e.stolen && !s.over))) continue;
    const far = crowd && e.who > 0;
    const pan = e.x / R, near = e.who ? (far ? .23 : .43) : 1;
    if (e.kind === "leap") {
      const strength = e.speed / 72, tone = key(s.players[e.who].a) + root;
      play("slap", (.33 + .25 * strength) * near, .83 + strength * .32, pan);
      if (!far) {
        play("cup", .25 * near, .81 + .15 * strength, pan);
        play("bead", .11 * near, pitch(tone), pan, .039);
      }
      if (e.kick > 13 && (!far || e.from === 0)) {
        play("string", .135 * near, pitch(tone - 12), pan, .021);
        if (!e.who) play("bead", .086, pitch(tone + 7), pan, .102);
      }
    } else if (e.kind === "land") {
      play("swell", near * (.12 + e.speed * .004), .97 + .21 * e.speed / 72, pan);
      if (!far) play("cup", .30 * near, .81, pan);
    } else if (e.kind === "lift" && !far) {
      play("bead", .105 * near, pitch(root + (e.from === e.who ? 7 : 12)), pan);
    } else if (e.kind === "surf") {
      play("swell", .23 * near, .69, pan);
      if (!far || e.from === 0) play("string", .12 * near, pitch(root - 5), pan);
      if (!e.who) play("bead", .097, pitch(root + 7), pan, .079);
    } else if (e.kind === "wash" && (!e.who || !e.from)) {
      // Answer the takeoff in its own key at the fish that rolled.
      const tick = s.players[e.who].lastWash;
      const wave = s.waves.find(w => w.tick === tick && w.who === e.from);
      const tone = key(wave?.a ?? 0) + root;
      play("slap", .31, .69, pan);
      play("shell", .128, pitch(tone - (e.who ? 0 : 12)), pan, .013);
    } else if (e.kind === "bump" && (!e.who || !e.from)) {
      play("cup", .26, .65, pan);
    } else if (e.kind === "spill" && (!e.who || !e.from)) {
      // A bite slipped by. A short broken fall, before the three
      // notes that belong to whoever eventually gets the school.
      play("bead", .15, pitch(root + 10), pan);
      play("shell", .112, pitch(root - 2), clamp(pan + e.side * .24, -1, 1), .052);
    } else if (e.kind === "hold") {
      // A rival runs against the ring from outside and is turned away.
      play("cup", .3, .58, pan);
      play("shell", .12, pitch(root - 5), pan, .012);
      play("swell", .13, 1.24, pan, .02);
    } else if (e.kind === "lit" && ring(s)?.lit) {
      // The own wave has him, unless he leaps in this very tick: the two notes of the name, close together.
      play("string", .2, pitch(root), pan);
      play("shell", .19, pitch(root + 7), pan, .075);
    } else if (e.kind === "take" && !e.who) {
      // A bite on the wing. Save the chord until it counts.
      play("bead", .12, pitch(root + 10), pan);
      // He carries it now, and that is what the race is about.
      if (s.home) play("shell", .15, pitch(root + 5), pan, .06);
    } else if (e.kind === "rob" && !e.who) {
      // White has robbed somebody: a knock, and two steps up.
      play("snap", .4, pitch(root), pan);
      for (const [n, interval] of [7, 14].entries()) play("string", .2, pitch(root + interval), pan * .5, .09 + .1 * n);
    } else if (e.kind === "rob" && !e.from) {
      // He was robbed: the same knock, lower, and it falls apart.
      play("snap", .4, pitch(root - 9), pan);
      for (const [n, interval] of [3, -2, -10].entries()) play("shell", .17 - .02 * n, pitch(root + interval), pan, .08 + .1 * n);
    } else if (e.kind === "rob") {
      play("cup", .16, .7, pan);
    } else if (e.kind === "scatter") {
      const winner = e.who !== null && s.over;
      const steps = e.who ? [0,-5,-9] : [0,7,12], twice = e.second ? 1 : 0;
      for (let k = 0; k <= twice; k++) {
        const base = root + notes[Math.max(0, (s.score[e.who] || 1) - 1 - twice + k) % notes.length];
        for (const [n, interval] of steps.entries()) {
          play(n === 0 ? "string" : "shell", (.19 - .031 * n) * (e.who ? .79 : 1),
            pitch(base + interval), pan * (1 - .18 * n), n * .063 + k * SECOND);
        }
      }
      // A rival has four: one long low string under his three notes.
      if (e.who && four && s.score[e.who] === goal(s) - 1 && e === s.events.findLast(q => q.kind === "scatter" && q.who === e.who)) play("string", .24, pitch(root - 17), pan, .19);
      if (winner) for (const [n, interval] of [0,3,7,12,19].entries()) {
        play("shell", .128, pitch(root + interval - (e.who ? 12 : 0)), (n - 2) * .33, .22 + .105 * n + twice * SECOND);
      }
    }
  }
  for (const w of s.waves) if (s.tick - w.tick === RETURN && (!crowd || !w.who)) {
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
  const draw = touching ? f.hand?.draw ?? 0 : 0;
  const caught = f.hand?.seat && aim.pass ? 1 : 0;
  const hold = touching && f.hand ? f.pressure : 0, power = touching ? f.kick / 36 : 0;
  const wind = touching ? speed / 60 : .31 * speed / 72;
  return { pan: f.x / R, hiss: .09 * hold + .18 * wind + .21 * approach,
    cut: 480 + 1400 * wind + 1900 * approach + 320 * hold + 580 * draw,
    pitch: 162 + 33 * hold + 58 * power + 65 * approach + 48 * draw + 55 * caught,
    hum: .017 * hold + .021 * power + .03 * approach + .012 * draw + .015 * caught };
}
