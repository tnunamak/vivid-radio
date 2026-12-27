import { musicAlready } from "../../kit/music.mjs";
import { clamp } from "../../kit/run.mjs";
import { END, SEA } from "./fall.mjs";
import { keyOf, score } from "./score.mjs";

const ratio = steps => 2 ** (steps / 12);
const pan = x => clamp((x - 200) / 280, -.72, .72);

// A touch can arrive before any of the samples, or with workers
// disabled. In both cases the bow and the pitched strikes play live.
const bank = new Map();
let warming, acoustics;
export function prepare() {
  return warming ??= new Promise(done => {
    let maker;
    function finish() {
      maker?.terminate();
      done();
    }
    try {
      maker = new Worker(new URL("./resonate.mjs", import.meta.url), { type: "module" });
      maker.onmessage = ({ data }) => {
        if (data.name) bank.set(data.name, data);
        else {
          acoustics = data;
          finish();
        }
      };
      maker.onmessageerror = finish;
      maker.onerror = e => { e.preventDefault(); finish(); };
    } catch { finish(); }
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
function bow(ac, out, rustle) {
  const space = ac.createStereoPanner(), tone = gain(ac, 0, space), air = gain(ac, 0, space);
  space.connect(out);
  const modes = [[1, .79], [1.013, .42], [2.013, .21], [3.07, .068]].map(([h, level]) => {
    const v = ac.createOscillator();
    v.connect(gain(ac, level, tone));
    v.start();
    return { v, h };
  });
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = .83;
  rustle.connect(filter);
  filter.connect(air);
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
export function orchestra(ac, tune = !musicAlready()) {
  const volume = gain(ac, .82, ac.destination);
  const top = ac.createWaveShaper();
  top.curve = Float32Array.from({ length: 2049 }, (_, j) => .96 * Math.tanh((j / 1024 - 1) * 2.35));
  top.connect(volume);
  const dry = gain(ac, .5, top);
  const mains = gain(ac, 1, dry), rustle = ac.createBufferSource();
  const friction = bow(ac, mains, rustle);
  function surround() {
    if (!acoustics || ac.state === "closed") return;
    const { air, echo, rate } = acoustics;
    rustle.buffer = ac.createBuffer(1, air.length, rate);
    rustle.buffer.copyToChannel(air, 0);
    rustle.loop = true;
    rustle.start();
    const sides = echo[ac.sampleRate];
    if (!sides) return;
    const room = ac.createConvolver(), impulse = ac.createBuffer(2, sides[0].length, ac.sampleRate);
    for (const [i, samples] of sides.entries()) impulse.copyToChannel(samples, i);
    room.buffer = impulse;
    const thin = ac.createBiquadFilter();
    thin.type = "highpass";
    thin.frequency.value = 345;
    mains.connect(thin);
    thin.connect(room);
    room.connect(gain(ac, .28, dry));
  }
  if (acoustics) surround();
  else prepare().then(surround);
  const buffers = new Map(), live = new Set();
  let latest = -1;
  function play(now, name, pitch, level, x, after = 0) {
    let buffer = buffers.get(name);
    if (!buffer && bank.has(name)) {
      const { samples, rate } = bank.get(name);
      buffer = ac.createBuffer(1, samples.length, rate);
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
      }, tune);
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
  let ac, music, muted = false;
  function open() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    return new Audio({ latencyHint: "interactive" });
  }
  // Asking the system for its output device can take several pictures.
  // Do it while the sky opens, with no voices attached. A browser that
  // requires a gesture will get its first chance again in ready().
  function prime() {
    if (muted || ac) return;
    try {
      ac = open();
      ac.suspend().catch(() => {});
    } catch {
      ac?.close?.().catch(() => {});
      ac = null;
    }
  }
  function ready() {
    if (muted) return;
    try {
      if (!ac || ac.state === "closed") {
        ac = open();
        music = null;
      }
      const first = !music;
      if (first) music = orchestra(ac);
      if (first || ac.state !== "running") ac.resume().catch(() => {});
    } catch {
      // A busy audio device can be available at the next gesture.
      ac?.close?.().catch(() => {});
      ac = music = null;
    }
  }
  return {
    prime, ready,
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
      if (value) { if (music) ready(); }
      else { music?.stop(); ac?.suspend().catch(() => {}); }
    },
    tick(s) { if (music && !muted && ac.state !== "closed" && ac.state !== "interrupted") music.tick(s); },
  };
}
