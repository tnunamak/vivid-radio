// Every sound of the flat games is made here, in one key, so a good run plays a tune. Things are
// struck, not beeped: see bodies.mjs. A game may name what its world is made of with one field,
// material: "wood", "glass", "clay", "metal", "string", "water" or "skin". One of mostly light sounds may name with
// loud how many times stronger all of it comes out. The ceiling still holds.
import { BLOWS, COMMON, MATERIALS, OCTAVES, RATE, chamber, sung } from "./bodies.mjs";
import { clamp } from "./run.mjs";
const SCALE = [0, 2, 4, 7, 9];
// Four bars that never quite come home, as steps from the root. Every pentatonic note sits on them.
const CHORDS = [[0, 4, 7, 14], [-3, 4, 7, 12], [-7, 5, 9, 12], [-5, 2, 7, 14]];
// No more things than this ring at once. The oldest gives way.
export const MOST = 30;
// Straight up to KNEE, then ever flatter, and never above CEILING whatever is asked of it.
// The input is halved before it, so it holds for sums up to twice as loud as full.
const KNEE = .5, CEILING = .8;
export const ceiling = x => { const a = Math.abs(x); return a < KNEE ? x : Math.sign(x) * (KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE))); };
const LANES = [-.44, -.22, 0, .22, .44];

// Worked out once for every match on this page, while the title is up where that is possible.
const waves = new Map(), wave = (name, make) => { if (!waves.has(name)) waves.set(name, make()); return waves.get(name); };
const blowOf = (name, of, turn) => wave(name + of + turn, () => BLOWS[name](of, turn)), noteOf = (of, octave, turn) => wave(of + octave + "/" + turn, () => sung(of, octave, turn)), other = (name, turn) => wave(name + turn, () => COMMON[name](turn));
export function prepare(of) {
  if (!Object.hasOwn(MATERIALS, of ?? "")) of = "wood"; const todo = [];
  for (let turn = 0; turn < 4; turn++) for (const name in BLOWS) todo.push(() => blowOf(name, of, turn));
  for (const it of new Set([of, "water", "string"])) for (let octave = 0; octave < OCTAVES.length; octave++) for (let turn = 0; turn < (it === of ? 2 : 1); turn++) todo.push(() => noteOf(it, octave, turn));
  for (const name of ["swish", "bad", "gulp"]) for (let turn = 0; turn < 2; turn++) todo.push(() => other(name, turn)); for (const name of ["kick", "bass", "brush", "hat"]) todo.push(() => other(name, 0));
  // A little at a time, so the picture on the title keeps moving. What is not ready is made when asked for.
  const some = () => { const from = performance.now(); while (todo.length && performance.now() - from < 4) { const data = todo.shift()(); if (globalThis.AudioBuffer) copy(data); } if (todo.length) setTimeout(some, 16); }; some();
}
// The phone's own copy of a recording. It needs no running sound, so the title can make it too.
const copies = new WeakMap(), copy = data => { let b = copies.get(data); if (!b) { b = new AudioBuffer({ length: data.length, sampleRate: RATE }); b.copyToChannel(data, 0); copies.set(data, b); } return b; };
// Give it a context of your own to write the sound of a recorded match to a file.
export function createSound({ context = null } = {}) {
  let ac, gate, half, near, far, bed, on = true, broken = false, of = "wood", root = 0, loud = 1, song = null, last = {}, turns = {}, tired = {}, climbs = {}, lane = 2, ducked = { at: -9, deep: 0 }, kept = new Map();
  const live = new Set();
  function build() {
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A && !context) return false; ac = context ?? new A({ latencyHint: "interactive" });
    const gain = (g, to) => { const n = ac.createGain(); n.gain.value = g; if (to) n.connect(to); return n; };
    gate = gain(1, ac.destination); const top = ac.createWaveShaper(); top.curve = Float32Array.from({ length: 4097 }, (_, i) => ceiling((i / 2048 - 1) * 2)); top.connect(gate);
    half = gain(.5 * loud, top); const out = ac.createDynamicsCompressor(); out.threshold.value = -12; out.knee.value = 10; out.ratio.value = 4; out.attack.value = .004; out.release.value = .16; out.connect(half);
    // One small room for everything. The low part stays out of it, or it turns to mud.
    const room = ac.createConvolver(), thin = ac.createBiquadFilter(), b = ac.createBuffer(2, Math.round(ac.sampleRate * .5), ac.sampleRate); for (const side of [0, 1]) b.copyToChannel(chamber(side, ac.sampleRate).subarray(0, b.length), side); room.buffer = b; thin.type = "highpass"; thin.frequency.value = 320; thin.connect(room); room.connect(gain(.9, out));
    const lanes = wet => { const dry = gain(1, out); dry.connect(gain(wet, thin)); return LANES.map(p => { const n = ac.createStereoPanner(); n.pan.value = p; n.connect(dry); return n; }); };
    near = lanes(.16); far = lanes(.42);
    // The band steps back for a moment whenever something is struck, and keeps out of the middle.
    bed = gain(1, gain(.72, out)); bed.in = ac.createBiquadFilter(); bed.in.type = "peaking"; bed.in.frequency.value = 1700; bed.in.Q.value = .7; bed.in.gain.value = -4; bed.in.connect(bed); return true;
  }
  // A phone whose sound cannot be set up plays on in silence.
  function ready() { if (!on || broken) return false; try { if (!ac && !build()) return false; } catch (e) { broken = true; console.error(e); return false; } if (!context && ac.state !== "running") ac.resume().catch(() => {}); return true; }
  const recording = data => { if (globalThis.AudioBuffer) return copy(data); let b = kept.get(data); if (!b) { b = ac.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); kept.set(data, b); } return b; };
  // A sound written ahead that has not begun never does. Fading it would first undo the volume
  // planned for it, and it would then begin at full.
  const hush = (v, soon = .012) => { const t = ac.currentTime; if (v.from >= t) { v.src.stop(t); v.out.disconnect(); live.delete(v); return; } v.out.gain.cancelScheduledValues(t); v.out.gain.setTargetAtTime(0, t, soon); v.src.stop(t + soon * 5); live.delete(v); };
  // A filter is the dearest thing to make, so one that has fallen silent is kept for the next sound.
  const spare = [], pair = () => { const it = spare.pop(); if (it) { it.out.gain.cancelScheduledValues(0); return it; } const dull = ac.createBiquadFilter(), out = ac.createGain(); dull.Q.value = .5; dull.connect(out); return { dull, out }; };
  function track(src, from, out, group, again) { const v = { src, from, out, group }; live.add(v); src.onended = () => { live.delete(v); src.disconnect(); out.disconnect(); if (again) spare.push(again); }; }
  // One thing sounding. t is when a hand is laid on it, bright is how much of its top is heard.
  function sound(data, { rate = 1, g = .2, at = 0, bright = 12000, t = 0, to = near[lane], group = "hit" } = {}) {
    if (group === "hit") { let n = 0, old = null; for (const v of live) if (v.group === "hit") { n++; old ??= v; } if (n >= MOST) hush(old); }
    const src = ac.createBufferSource(), it = pair(), { dull, out } = it, s = ac.currentTime + at; src.buffer = recording(data); src.playbackRate.value = rate; dull.frequency.value = bright; out.gain.setValueAtTime(g, s); src.connect(dull); out.connect(to);
    track(src, s, out, group, it); src.start(s); const whole = data.length / RATE / rate; if (t && t < whole) { out.gain.setTargetAtTime(0, s + t, t * .3 + .03); src.stop(s + Math.min(whole, t * 2.5 + .2)); }
  }
  const often = (id, gap) => { const n = ac.currentTime; if (n - (last[id] ?? -9) < gap) return true; last[id] = n; };
  // The same blow over and over is heard less and less, and never twice alike. A harder one is new again.
  function wear(id, p, much = .2) { const n = ac.currentTime, w = tired[id] ?? { n: -9, v: 0, p: 0 }; w.v = p > w.p + .22 ? 1 : w.v * Math.exp((w.n - n) / .4) + 1; w.p = n - w.n > .6 ? p : Math.max(p, w.p * .97); w.n = n; tired[id] = w; return 1 / (1 + much * (w.v - 1)); }
  const turn = (id, many) => { const before = turns[id] ?? -1, next = (before + 1 + Math.floor(Math.random() * (many - 1))) % many; return turns[id] = next; }, about = much => 1 + (Math.random() - .5) * 2 * much;
  function duck(deep) { const n = ac.currentTime; const since = n - ducked.at; if (since < .05 && deep <= ducked.deep) return; if (since < .12) deep = Math.max(deep, ducked.deep); ducked = { at: n, deep }; const q = bed.gain; q.cancelScheduledValues(n); q.setTargetAtTime(1 - deep, n, .006); q.setTargetAtTime(1, n + .09, .17); }
  const step = n => 261.63 * 2 ** ((n + root) / 12), pitch = i => step(Math.floor(i / 5) * 12 + SCALE[((i % 5) + 5) % 5]);
  // A pitch on some material. What would whistle comes down an octave, and high notes need less.
  function sing(f, g, { what = of, t = .3, bright = .5, at = 0, to = far[lane], group } = {}) {
    while (f > 3200) f /= 2; const octave = clamp(Math.round(Math.log2(f / OCTAVES[0])), 0, OCTAVES.length - 1), many = group ? 1 : 2;
    sound(noteOf(what, octave, what === of ? turn("sing" + octave, many) : 0), { rate: f / OCTAVES[octave], g: g * (group ? 1 : .78) * (f > 900 ? (900 / f) ** .45 : 1), at, t, bright: Math.min(14000, 700 + f * (1.2 + 7 * bright * bright)), to, group });
  }
  // Notes that keep rising grow brighter and gather company. A game stops counting somewhere, and
  // then the same note comes again and again: the company climbs on where the note cannot.
  function rise(id, i) { const n = ac.currentTime, c = climbs[id] ??= { i: 0, n: -9, up: 0, held: 0 }; if (n - c.n > 3.5 || i < c.i) c.up = c.held = 0; else if (i > c.i) { c.up++; c.held = 0; } else if (c.up > 3) c.held++; c.i = i; c.n = n; return c; }
  function company(c, i, g, t) { if (c.held) sing(pitch(i + [2, 3, 5][(c.held - 1) % 3]), g * .4, { t, bright: .5, at: .035 }); else if (c.up > 3 && g > .08) sing(pitch(i) * 2, g * .05 * Math.min(6, c.up - 3), { t, bright: .4, at: .012 }); }
  const play = {
    // A mallet on whatever the game is made of. g is how hard, t how long it may ring.
    note(i, g = .2, t = .32) { if (often("n" + i, .02)) return; const c = rise("n", i), k = wear("n" + i, g * 3, .12), hard = clamp(g * 3, .1, .8); sing(pitch(i), g * 1.85 * k * about(.06), { t: t * 1.5, bright: hard * (.75 + .06 * Math.min(8, c.up)) }); company(c, i, g * k, t); duck(.25 + g); },
    pluck(i, g = .13) { if (often("p", .012)) return; const k = wear("p" + i, g * 3, .14); sing(pitch(i), g * 1.15 * k * about(.08), { t: .16, bright: .35 + g, to: near[lane] }); duck(.15 + g * .6); },
    chord(list, g = .1, gap = .05) { const k = wear("c", g * 3, .1), much = g * 1.85 * k * (4 / Math.max(4, list.length)) ** .35; list.forEach((i, n) => sing(pitch(i), much * about(.05), { t: .8, bright: .38, at: n * gap, to: far[clamp(lane + n % 3 - 1, 0, 4)] })); duck(.25 + g * 1.5); },
    thud(p = .5) { if (often("t", .03)) return; p = clamp(p, 0, 1.3); const k = wear("t", p), much = .13 + .56 * p; sound(blowOf("thud", of, turn("t", 4)), { rate: (1.12 - .16 * p) * about(.03), g: much * k * about(.07), bright: 900 + 7500 * p * k }); duck(Math.min(.8, .15 + .7 * p)); },
    snap(p = .5) { if (often("s", .02)) return; p = clamp(p, 0, 1.2); const k = wear("s", p); sound(blowOf("snap", of, turn("s", 4)), { rate: (1.05 - .08 * p) * about(.035), g: (.13 + .33 * p) * k * about(.07), bright: 2600 + 6500 * p * k }); duck(.15 + .4 * p); },
    swish(p = .5) { if (often("w", .04)) return; p = clamp(p || 0, 0, 1.2); const k = wear("w", p); sound(other("swish", turn("w", 2)), { rate: (.72 + .5 * p) * about(.06), g: (.03 + .15 * p) * k, bright: 2200 + 5000 * p }); },
    bad() { if (often("b", .08)) return; sound(other("bad", turn("b", 2)), { rate: about(.02), g: .46 * wear("b", 1), bright: 3200 }); duck(.85); },
    // A string is as bright as it was struck and as low as it is long.
    string(i, p = .5) { if (often("g" + i, .03)) return; const c = rise("g", i), k = wear("g" + i, p, .12), g = .36 * (.4 + p * .6) * k; sing(pitch(i), g * about(.06), { what: "string", t: .3 + .5 * p, bright: .25 + p * .6 }); company(c, i, g * .7, .4); duck(.2 + .3 * p); },
    gulp(p = .5) { if (often("u", .05)) return; sound(other("gulp", turn("u", 2)), { rate: (1.25 - .32 * p) * about(.03), g: (.16 + .24 * p) * wear("u", p), bright: 1800 + 4000 * p }); duck(.2 + .4 * p); },
    drop(i, g = .16) { if (often("d" + i, .02)) return; const c = rise("d", i), k = wear("d" + i, g * 3, .12); sing(pitch(i), g * 1.35 * k * about(.08), { what: "water", t: .3, bright: .35 + g }); company(c, i, g * .7 * k, .3); duck(.1 + g); },
    tick(g = .05) { if (often("k", .03)) return; sound(blowOf("tick", of, turn("k", 4)), { rate: about(.05), g: Math.min(.3, .02 + g * .8) * wear("k", g), bright: 7000 }); },
    end() { [6, 4, 2, 0].forEach((i, n) => sing(pitch(i), .21 - n * .016, { t: .8, bright: .4 - n * .05, at: .1 + n * .11 })); duck(.4); },
  };
  // The band plays under a match and follows its heat, from one held chord to everyone at once.
  // Asked again every frame, it only ever writes the next tenth of a second.
  function band(tune, heat) {
    if (!tune || heat == null) { if (song) { song = null; for (const v of [...live]) if (v.group === "band") hush(v, tune ? .25 : .06); } return; } if (!ready() || !context && ac.state !== "running") return;
    root = tune.root ?? 0; const now = ac.currentTime, beat = 60 / (tune.bpm ?? 100) / 4;
    if (!song || song.tune !== tune || now - song.at > 1) song = { tune, at: now + .06, n: 0, heat, bar: -1 };
    // After a hitch it picks up where the beat is now. It never plays what it missed all at once.
    while (song.at < now) { song.at += beat; song.n++; }
    song.heat += (heat - song.heat) * .02;
    const hit = (name, g, at, more) => sound(other(name, 0), { g, at, to: bed.in, group: "band", ...more });
    for (; song.at < now + .12; song.at += beat, song.n++) {
      const n = song.n, bar = CHORDS[(n >> 4) % 4], at = song.at - now, h = song.heat, late = n % 2 ? beat * .12 : 0;
      if (n >> 4 !== song.bar) { song.bar = n >> 4; pad(bar, at, beat * (17 - n % 16), beat, h); }
      if (h > .12 && n % 8 === 0) hit("kick", .045 + .03 * h, at);
      if (h > .28 && [0, 6, 10].includes(n % 16)) hit("bass", .05, at, { rate: step(bar[0] - 24) / 65.4, t: beat * 2.2, bright: 700 + 900 * h });
      if (h > .45 && n % 2 === 0) sing(step(bar[(n >> 1) % 4] + (n % 8 === 6 ? 12 : 0)), (.034 + .02 * h) * (n % 8 ? 1 : 1.25), { t: .2, bright: .25 + .15 * h, at, to: bed.in, group: "band" });
      if (h > .6 && n % 4 === 2) hit("hat", .022 + .012 * h, at);
      if (h > .75) { if (n % 2) hit("hat", .012, at + late); if (n % 16 === 4 || n % 16 === 12) hit("brush", .06, at); }
    }
  }
  function pad(bar, at, long, beat, h) {
    const t = ac.currentTime + at, f = ac.createBiquadFilter(), a = ac.createGain(); f.type = "lowpass"; f.frequency.setValueAtTime(420 + 900 * h, t); f.frequency.linearRampToValueAtTime(620 + 1500 * h, t + long * .6); f.connect(a).connect(bed.in);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.026, t + Math.min(beat * 3, long * .3)); a.gain.setValueAtTime(.026, t + long * .75); a.gain.linearRampToValueAtTime(0, t + long);
    bar.forEach((v, i) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.detune.value = [-6, 5, -3, 7][i]; o.frequency.value = step(v - 12); o.connect(f); track(o, t, a, "band"); o.start(t); o.stop(t + long + .02); });
  }
  // Off means off now: what is ringing, what the room gives back and what was already written ahead.
  function turned(v) {
    if (on === v) return; on = v; if (!ac) return; const t = ac.currentTime, q = gate.gain; q.cancelScheduledValues(t); q.setValueAtTime(v ? 0 : 1, t); q.linearRampToValueAtTime(v ? 1 : 0, t + .01);
    if (!v) { song = null; for (const it of [...live]) hush(it, .004); }
  }
  // A new match: what this world is made of. Nothing of the last game's key or streak is left.
  const from = game => { of = Object.hasOwn(MATERIALS, game?.material ?? "") ? game.material : "wood"; root = game?.music?.root ?? 0; loud = game?.loud ?? 1; if (half) half.gain.value = .5 * loud; song = null; last = {}; turns = {}; tired = {}; climbs = {}; lane = 2; };
  // Where the next sounds come from, from -1 on the left to 1 on the right. Nothing means the middle.
  const place = x => { lane = Number.isFinite(x) ? clamp(Math.round(x * 2), -2, 2) + 2 : 2; };
  // Whether the phone is really playing it: the state it admits to, and a clock that must move.
  const heard = () => ac ? [ac.state, ac.currentTime] : ["none", 0];
  return { prepare, ready, band, heard, from, place, on: turned, play: (name, ...a) => { try { if (!ready() || !context && ac.state !== "running" && live.size > 3) return; /* A phone that holds its sound back would let out all it had saved at once. */ if (typeof name === "number") sing(name, (a[2] ?? .05) * 1.2, { t: a[0] ?? .1, bright: .4 }); else if (Object.hasOwn(play, name)) play[name](...a); } catch { /* A missing sound never stops play. */ } } };
}
