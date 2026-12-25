// Sound with a place in it, for games with depth. Struck things are worked out once from how such
// things ring, kept as recordings and played back, so a blow has a body that an oscillator does
// not. Everything is heard in one long stone pipe, from where it happened.
const RATE = 44100;
// Bodies: how high each part rings against the lowest, how loud it is, and how long it lasts.
const BELL = [[.5, .5, 3.2], [1, 1, 2.6], [1.19, .55, 2], [1.5, .4, 1.5], [2, .6, 1.3], [2.51, .3, .8], [3.01, .25, .6], [4.17, .16, .35], [5.43, .1, .2]];
const IRON = [[1, 1, .5], [1.58, .6, .32], [2.24, .5, .22], [2.92, .35, .16], [3.7, .22, .1], [5.1, .14, .06]];
export function noise(seed) { let v = seed | 0; return () => { v = Math.imul(v ^ v >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((v ^ v >>> 13) >>> 0) / 2147483648 - 1; }; }
export function struck(parts, f, seconds, { knock = .3, soft = .002, drop = 0, seed = 7 } = {}) {
  const n = Math.round(seconds * RATE), out = new Float32Array(n), r = noise(seed);
  for (const [ratio, loud, last] of parts) { let turn = 0; const by = 2 * Math.PI * f * ratio / RATE; if (f * ratio > RATE * .45) continue; const heard = Math.min(n, Math.ceil(last * 2 * RATE)); for (let i = 0; i < heard; i++) { const t = i / RATE; turn += by * (1 + drop * Math.exp(-t * 28)); out[i] += Math.sin(turn) * loud * Math.exp(-t * 5 / last); } }
  let low = 0; for (let i = 0; i < n; i++) { const t = i / RATE; low += (r() - low) * .35; out[i] = (out[i] * .3 + low * knock * Math.exp(-t * 90)) * Math.min(1, t / soft) * Math.min(1, (n - i) / 800); }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); if (top) for (let i = 0; i < n; i++) out[i] /= top; return out;
}
// What a long hard pipe gives back: a few clear slaps, then a dark tail.
// It has to be made at the rate the phone plays at, or the browser refuses it.
export function pipe(seconds, side, rate = RATE) {
  const n = Math.round(seconds * rate), out = new Float32Array(n), r = noise(31 + side); let low = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, shut = .5 * Math.exp(-t * 2.4) + .035; low += (r() - low) * shut; out[i] = low * Math.exp(-t * 3.4) * Math.min(1, t / .03) * .5; }
  for (const [at, g] of [[.021, .5], [.037, -.36], [.058, .3], [.083, -.22], [.121, .16]]) out[Math.round((at + side * .0013) * rate)] += g; return out;
}
export const SAMPLES = { bell: () => struck(BELL, 392, 3, { knock: .12, soft: .003 }), iron: () => struck(IRON, 74, .9, { knock: .9, drop: 1.5 }), low: () => struck([[1, 1, .8], [2, .2, .3]], 46, 1, { knock: .25, drop: 2.2 }) };

// Worked out while the title is on screen, so the first touch does not wait for it.
let made = null; const prepare = () => made ??= Object.fromEntries(Object.entries(SAMPLES).map(([name, make]) => [name, make()]));

const NOTES = [0, 2, 4, 7, 9], semis = i => Math.floor(i / 5) * 12 + NOTES[((i % 5) + 5) % 5];
// Four bars of one slow line. Each part of the band comes in as the chain of rings grows.
const BARS = [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], RUN = [0, 2, 1, 3, 2, 1, 3, 2];
// Give it a context of your own to write the sound of a recorded match to a file.
export function createRoom({ context = null } = {}) {
  let ac, out, dry, wet, kept, wind, on = true, song = null, dim = null;
  function build() {
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A && !context) return false; ac = context ?? new A({ latencyHint: "interactive" });
    const keep = (left, right = null, rate = RATE) => { const b = ac.createBuffer(right ? 2 : 1, left.length, rate); b.copyToChannel(left, 0); if (right) b.copyToChannel(right, 1); return b; };
    out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 6; out.attack.value = .003; out.release.value = .16; const loud = ac.createGain(); loud.gain.value = .8; // Whatever happens at once, the sum bends before full instead of breaking. Below .7 nothing changes.
    const roof = ac.createWaveShaper(), bend = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); bend[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * (1 - Math.exp((.7 - a) / .27))); } roof.curve = bend; const half = ac.createGain(); half.gain.value = .5;
    out.connect(loud).connect(half).connect(roof).connect(ac.destination);
    // The music goes through one filter that closes as the light goes.
    dim = ac.createBiquadFilter(); dim.type = "lowpass"; dim.frequency.value = 6000; dim.connect(out);
    dry = ac.createGain(); dry.connect(out); wet = ac.createConvolver(); wet.buffer = keep(pipe(1.7, 0, ac.sampleRate), pipe(1.7, 1, ac.sampleRate), ac.sampleRate); const back = ac.createGain(); back.gain.value = .5; wet.connect(back).connect(out);
    kept = Object.fromEntries(Object.entries(prepare()).map(([name, wave]) => [name, keep(wave)]));
    // The sound of rolling: noise through the pipe, brighter and louder with speed and lean.
    const r = noise(5), n = new Float32Array(RATE * 2); let low = 0; for (let i = 0; i < n.length; i++) { low += (r() - low) * .2; n[i] = low * (.75 + .25 * Math.sin(i / RATE * Math.PI * 2 * 11)); }
    const src = ac.createBufferSource(), band = ac.createBiquadFilter(), gain = ac.createGain(), pan = ac.createStereoPanner(); src.buffer = keep(n); src.loop = true; band.type = "lowpass"; band.frequency.value = 200; band.Q.value = 2; gain.gain.value = 0; src.connect(band).connect(gain).connect(pan).connect(out); src.start(); wind = { band, gain, pan, src };
    return true;
  }
  // A phone whose sound cannot be set up plays on in silence.
  let broken = false; function ready() { if (!on || broken) return false; try { if (!ac && !build()) return false; } catch (e) { broken = true; console.error(e); return false; } if (!context && ac.state !== "running") ac.resume().catch(() => {}); return true; }
  // far is in metres: further is quieter, duller and more of the pipe.
  function hit(name, { rate = 1, g = .5, pan = 0, far = 0, at = 0, room = .4, to = dry } = {}) {
    const src = ac.createBufferSource(), dull = ac.createBiquadFilter(), gain = ac.createGain(), side = ac.createStereoPanner(), send = ac.createGain(), when = ac.currentTime + at, near = 1 / (1 + far * .035);
    src.buffer = kept[name]; src.playbackRate.value = rate; dull.type = "lowpass"; dull.frequency.value = 500 + 15000 * near * near; gain.gain.value = g * near; side.pan.value = Math.max(-1, Math.min(1, pan)); send.gain.value = room * (1 + far * .03); src.connect(dull).connect(gain).connect(side); side.connect(to); side.connect(send).connect(wet); src.start(when);
  }
  function tone(semi, { type = "triangle", t = .3, g = .05, at = 0, cut = 0, rise = .005 } = {}) {
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.value = 220 * 2 ** (semi / 12); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + rise); a.gain.exponentialRampToValueAtTime(.0004, s + t);
    if (cut) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f).connect(a); } else o.connect(a); a.connect(dim); o.start(s); o.stop(s + t + .02);
  }
  const play = {
    blow(p, pan, far = 0) { hit("iron", { rate: .82 + .3 * p, g: .5 + .45 * p, pan, far, room: .5 }); hit("low", { rate: .9 + .25 * p, g: .5 + .4 * p, pan: pan * .5, far, room: .15 }); },
    clack(p, pan) { hit("iron", { rate: 1.9 + .3 * p, g: .3 + .4 * p, pan, room: .5 }); hit("iron", { rate: 1.27, g: .3 + .3 * p, pan, room: .3 }); hit("low", { rate: 1.3, g: .3 + .4 * p, pan, room: .1 }); },
    ring(n, pan, far, gold) { const up = 2 ** (semis(Math.min(14, n)) / 12); hit("bell", { rate: up, g: .4, pan, far, room: .8 }); if (gold) { hit("bell", { rate: up * 1.5, g: .3, pan, far, at: .07, room: .9 }); hit("bell", { rate: up * 2, g: .24, pan, far, at: .14, room: 1 }); } },
    dash(p, pan) { hit("low", { rate: 2.4, g: .5 * p, pan, room: .5 }); hit("iron", { rate: .5, g: .22 * p, pan, room: .6 }); },
    land(pan, far, p = .5) { hit("low", { rate: 1.5, g: .2 + .4 * p, pan, far, room: .7 }); },
    past(pan) { hit("low", { rate: .8, g: .5, pan, room: 1 }); hit("bell", { rate: .63, g: .2, pan, room: 1 }); },
    slip() { hit("low", { rate: .55, g: .9, room: 1 }); hit("bell", { rate: .42, g: .35, room: 1 }); hit("bell", { rate: .445, g: .3, room: 1 }); },
    chord(list, g = .1, gap = .05) { list.forEach((i, n) => hit("bell", { rate: 2 ** (semis(i - 5) / 12), g: g * 2.4, at: n * gap, room: .9 })); },
    end() { [7, 4, 2, 0].forEach((i, n) => hit("bell", { rate: 2 ** (semis(i - 5) / 12), g: .28, at: .1 + n * .24, room: 1 })); },
  };
  function band(tune, heat, { light = 1, speed = 0, lean = 0 } = {}) {
    if (broken) return; if (wind) { const t = ac.currentTime, going = on && tune && heat != null; wind.gain.gain.setTargetAtTime(going ? .1 + .16 * Math.min(1, speed) : 0, t, .06); wind.band.frequency.setTargetAtTime(150 + 260 * speed + 420 * Math.abs(lean), t, .05); wind.pan.pan.setTargetAtTime(lean * .6, t, .05); dim.frequency.setTargetAtTime(300 + 7000 * light * light, t, .2); }
    if (!tune || heat == null) { song = null; return; } if (!ready() || !context && ac.state !== "running") return;
    const now = ac.currentTime, beat = 60 / tune.bpm / 4; if (!song || now - song.at > 1) song = { at: now + .06, n: 0, heat }; song.heat += (heat - song.heat) * .03;
    for (; song.at < now + .12; song.at += beat, song.n++) {
      const n = song.n, bar = (tune.bars ?? BARS)[(n >> 4) % 4], at = Math.max(0, song.at - now), h = song.heat, root = tune.root ?? 0;
      if (n % 16 === 0) for (const v of bar.slice(0, 3)) for (const off of [-.05, .06]) tone(v - 12 + root + off, { type: "sawtooth", t: beat * 18, g: .017, at, cut: 380 + 900 * h, rise: beat * 4 });
      if (n % 16 === 0 || h > .3 && n % 16 === 10) tone(bar[0] - 24 + root, { t: beat * 6, g: .13, at });
      if (h > .24 && n % 8 === 0) hit("low", { g: .34 + .2 * h, at, room: .08, to: dim });
      if (h > .4 && n % 2 === 0) tone(bar[RUN[(n >> 1) % 8]] + 12 + root, { t: .22, g: .03 + .02 * h, at });
      if (h > .6 && n % 8 === 4) hit("iron", { rate: 3.1, g: .13, at, room: .5, to: dim });
      if (h > .75 && n % 4 === 2) hit("iron", { rate: 7, g: .07, at, room: .2, to: dim });
    }
  }
  return { prepare, ready, band, heard: () => ac ? [ac.state, ac.currentTime] : ["none", 0], on: v => { on = v; if (!v && wind) wind.gain.gain.setTargetAtTime(0, ac.currentTime, .03); }, play: (name, ...a) => { try { if (ready()) play[name]?.(...a); } catch { /* A missing sound never stops play. */ } } };
}
