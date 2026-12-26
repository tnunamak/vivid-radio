import { clamp } from "../../kit/run.mjs";
import { BLOWS, COMMON, RATE, even, sung, chamber } from "../../kit/bodies.mjs";
import { noise, struck } from "../../kit/room.mjs";
import { END, SEA } from "./fall.mjs";
import { keyOf, score } from "./score.mjs";

const ratio = steps => 2 ** (steps / 12);
const pan = x => clamp((x - 200) / 280, -.72, .72);

function splash() {
  const r = noise(41), wave = new Float32Array(Math.round(.63 * RATE));
  let low = 0, mid = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / RATE;
    mid += (r() - mid) * .36;
    low += .085 * (mid - low);
    wave[i] = (mid - low * .72) * Math.exp(-t * 8.3);
  }
  // A few bubbles rise in pitch as they break out through the wash.
  for (let n = 0; n < 24; n++) {
    const at = Math.floor((r() + 1) * .131 * RATE);
    const hz = 740 + r() * 490;
    for (let k = 0; k < .08 * RATE; k++) {
      const t = k / RATE;
      wave[at + k] += .12 * Math.sin(2 * Math.PI * t * hz * (.9 + 1.8 * t)) * Math.exp(-t * 61);
    }
  }
  return even(wave, .003);
}

// One resonator for a touch, one for a body, one for water. The two
// close pitches of the bell beat against one another after the strike.
const voices = {
  thread: () => sung("string", 1),
  knock: () => BLOWS.thud("clay", 1),
  pearl: () => sung("glass", 2),
  wash: () => COMMON.swish(2),
  depth: () => COMMON.bass(),
  drop: () => sung("water", 1),
  splash,
  bell: () => even(struck([
    [1, 1, 2.25], [1.005, .53, 1.62], [1.5, .34, 1.23], [2.01, .25, .7],
    [2.72, .23, .41], [3.93, .16, .33], [5.37, .05, .18],
  ], 262, 2.38, { knock: .13, soft: .002, drop: .038 }), .001, .094),
};
const bank = new Map();
export const instruments = Object.keys(voices);
export function wave(name) {
  if (!bank.has(name)) bank.set(name, voices[name]());
  return bank.get(name);
}

// Long bell decays can cost several frames to make on a phone. Keep
// them off the drawing thread. A touch still sounds during warmup.
let warming;
export function prepare() {
  return warming ??= new Promise(done => {
    let maker;
    function local() {
      maker?.terminate();
      const todo = instruments.filter(k => !bank.has(k));
      function next() {
        if (!todo.length) { done(); return; }
        wave(todo.shift());
        setTimeout(next, 35);
      }
      setTimeout(next, 60);
    }
    try {
      maker = new Worker(new URL("./resonate.mjs", import.meta.url), { type: "module" });
      maker.onmessage = ({ data: [name, samples] }) => {
        bank.set(name, samples);
        if (bank.size === instruments.length) {
          maker.terminate();
          done();
        }
      };
      maker.onerror = local;
    } catch { local(); }
  });
}

function gain(ac, volume, to) {
  const bus = ac.createGain();
  bus.gain.value = volume;
  bus.connect(to);
  return bus;
}

// The moving finger bows a glass edge. Two almost coincident partials
// track the stretch in the line. Moving the future adds noisy friction.
function bow(ac, out) {
  const space = ac.createStereoPanner(), tone = gain(ac, 0, space), air = gain(ac, 0, space);
  space.connect(out);
  const modes = [[1, .79], [1.013, .42], [2.013, .21], [3.07, .068]].map(([h, level]) => {
    const v = ac.createOscillator();
    v.connect(gain(ac, level, tone));
    v.start();
    return { v, h };
  });
  const rustle = ac.createBufferSource(), filter = ac.createBiquadFilter(), r = noise(76);
  const data = ac.createBuffer(1, RATE, RATE);
  const floats = data.getChannelData(0);
  for (let i = 0; i < floats.length; i++) floats[i] = r();
  rustle.buffer = data;
  rustle.loop = true;
  filter.type = "bandpass";
  filter.Q.value = .83;
  rustle.connect(filter);
  filter.connect(air);
  rustle.start();
  let previous, end, last, velocity = 0;
  return (s, now) => {
    const g = s?.grab;
    if (!g) {
      if (previous) {
        tone.gain.setTargetAtTime(0, now, .035);
        air.gain.setTargetAtTime(0, now, .046);
      }
      previous = null;
      return;
    }
    if (g === previous && now - last < .012) return;
    const p = s.path, t = s.cursor, distance = Math.hypot(g.x - p.x[t], g.y - p.y[t]);
    const stretch = Math.min(1, distance / 140);
    const pitch = 196 * ratio(keyOf(s) + 8 * (1 - p.y[t] / SEA) + stretch * 4);
    velocity = previous === g ? Math.min(1, .7 * velocity + Math.abs(p.x[END] - end) / 146) : .17;
    for (const { v, h } of modes) v.frequency.setTargetAtTime(pitch * h, now, .023);
    space.pan.setTargetAtTime(pan(.57 * p.x[END] + .43 * g.x), now, .038);
    tone.gain.setTargetAtTime(.018 + .047 * stretch + .019 * velocity, now, .021);
    air.gain.setTargetAtTime(.014 + .16 * velocity, now, .022);
    filter.frequency.setTargetAtTime(470 + 750 * stretch + 1600 * velocity, now, .038);
    previous = g;
    end = p.x[END];
    last = now;
  };
}

// A real-time and an offline audio context take the same dated notes.
export function orchestra(ac) {
  const volume = gain(ac, .82, ac.destination);
  const top = ac.createWaveShaper();
  top.curve = Float32Array.from({ length: 2049 }, (_, j) => .96 * Math.tanh((j / 1024 - 1) * 2.35));
  top.connect(volume);
  const dry = gain(ac, .5, top);
  const room = ac.createConvolver();
  const size = Math.round(ac.sampleRate * .5), space = ac.createBuffer(2, size, ac.sampleRate);
  for (let side = 0; side < 2; side++) space.copyToChannel(chamber(side, ac.sampleRate), side);
  room.buffer = space;
  const thin = ac.createBiquadFilter();
  thin.type = "highpass";
  thin.frequency.value = 345;
  thin.connect(room);
  room.connect(gain(ac, .28, dry));
  const mains = gain(ac, 1, dry);
  mains.connect(thin);
  const friction = bow(ac, mains);
  const buffers = new Map(), live = new Set();
  let latest = -1;
  function play(now, name, pitch, level, x, after = 0) {
    let buffer = buffers.get(name);
    if (!buffer && bank.has(name)) {
      const samples = bank.get(name);
      buffer = ac.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      buffers.set(name, buffer);
    }
    const lane = ac.createStereoPanner(), amp = gain(ac, level, lane);
    const hit = buffer ? ac.createBufferSource() : ac.createOscillator();
    if (buffer) {
      hit.buffer = buffer;
      hit.playbackRate.value = ratio(pitch);
    } else {
      hit.frequency.value = 262 * ratio(pitch);
      amp.gain.setValueAtTime(level * .43, now + after);
      amp.gain.exponentialRampToValueAtTime(.0001, now + after + .21);
    }
    lane.pan.value = pan(x);
    hit.connect(amp);
    lane.connect(mains);
    live.add(hit);
    hit.onended = () => { live.delete(hit); lane.disconnect(); };
    hit.start(now + after);
    if (!buffer) hit.stop(now + after + .22);
  }
  return {
    tick(s, now = ac.currentTime) {
      score(s, (name, pitch, level, x, after) => {
        if (name === "drop" && now - latest < .063 && !after) return;
        if (name === "drop") latest = now;
        play(now, name, pitch, level, x, after);
      });
      friction(s, now);
    },
    stop() {
      friction(null, ac.currentTime);
      for (const hit of live) hit.stop();
      live.clear();
    },
    mute(value) { volume.gain.setTargetAtTime(value ? 0 : .82, ac.currentTime, .01); },
  };
}

export function soundscape() {
  let ac, music, muted = false, failed = false;
  function ready() {
    if (muted || failed) return;
    try {
      if (!music) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        ac = new Audio({ latencyHint: "interactive" });
        music = orchestra(ac);
      }
      if (ac.state !== "running") ac.resume().catch(() => {});
    } catch {
      // An unavailable audio device must not cost the player a touch.
      failed = true;
    }
  }
  return {
    ready,
    heard: () => ac ? [ac.state, ac.currentTime] : ["none", 0],
    get muted() { return muted; },
    mute(value) {
      muted = value;
      if (muted) music?.stop();
      else ready();
      music?.mute(muted);
    },
    halt() { music?.stop(); },
    visible(value) {
      if (value) { if (ac) ready(); }
      else { music?.stop(); ac?.suspend().catch(() => {}); }
    },
    tick(s) { if (music && !muted) music.tick(s); },
  };
}
