import { RATE, chamber } from "../../kit/bodies.mjs";
import { clamp, random } from "../../kit/run.mjs";
import { air, pitch, sample, strikes } from "./voices.mjs";

// The room and the continuous rush between impacts share one context.
// A supplied OfflineAudioContext runs the same mix against a recording.
export function oceanSound(context = null) {
  let ac, gate, room, dry, wind, breath, note, filter, place;
  let enabled = true, broken = false;
  const clips = new Map(), voices = new Set();
  function gain(level, next) {
    const n = ac.createGain();
    n.gain.value = level;
    n.connect(next);
    return n;
  }
  function build() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!context && !Audio) return false;
    ac = context ?? new Audio({ latencyHint: "interactive" });
    gate = gain(.85, ac.destination);
    const top = ac.createDynamicsCompressor();
    top.threshold.value = -12; top.knee.value = 8; top.ratio.value = 5;
    top.attack.value = .003; top.release.value = .17;
    top.connect(gate);
    dry = gain(1, top);
    room = ac.createConvolver();
    const wet = ac.createBuffer(2,Math.round(ac.sampleRate * .5),ac.sampleRate);
    for (let i = 0; i < 2; i++) wet.copyToChannel(chamber(i, ac.sampleRate),i);
    room.buffer = wet;
    room.connect(gain(.34, top));
    dry.connect(room);
    place = ac.createStereoPanner(); place.connect(dry);
    wind = gain(0, place); breath = gain(0, place);
    const source = ac.createBufferSource(), rand = random(424);
    source.buffer = ac.createBuffer(1, 65441, RATE);
    const noise = source.buffer.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = rand() * 2 - 1;
    filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = .78;
    source.loop = true; source.connect(filter).connect(wind); source.start();
    note = [1,2.012,3.02].map((ratio,i) => {
      const oscillator = ac.createOscillator();
      oscillator.connect(gain([1,.57,.33][i],breath));
      oscillator.start();
      return { ratio, oscillator };
    });
    return true;
  }
  function ready() {
    if (!enabled || broken) return false;
    try {
      if (!ac && !build()) return false;
      if (!context && ac.state !== "running") ac.resume().catch(() => {});
      return true;
    } catch { broken = true; return false; }
  }
  function buffer(name) {
    if (clips.has(name)) return clips.get(name);
    const data = sample(name), b = ac.createBuffer(1, data.length, RATE);
    b.copyToChannel(data, 0); clips.set(name, b);
    return b;
  }
  function fade(v, when) {
    v.level.gain.setTargetAtTime(0,when,.006);
    v.source.stop(when + .03);
    voices.delete(v);
  }
  function play(at, name, volume, rate, pan, delay = 0) {
    if (!context && voices.size >= 28) fade(voices.values().next().value, at);
    const panner = ac.createStereoPanner(), source = ac.createBufferSource();
    panner.pan.value = clamp(pan * .73,-.8,.8);
    panner.connect(dry);
    const level = gain(volume,panner);
    source.buffer = buffer(name);
    source.playbackRate.value = rate;
    source.connect(level);
    const v = { source, level };
    source.onended = () => {
      voices.delete(v); source.disconnect(); level.disconnect(); panner.disconnect();
    };
    voices.add(v);
    source.start(at + delay);
  }
  function calm(at) {
    wind.gain.setTargetAtTime(0,at,.052);
    breath.gain.setTargetAtTime(0,at,.068);
  }
  function reset() {
    if (!ac || broken) return;
    for (const v of voices) fade(v, ac.currentTime);
    calm(ac.currentTime);
  }
  return {
    ready, reset,
    close() {
      if (!context && ac && ac.state !== "closed") ac.close().catch(() => {});
    },
    heard: () => ac && !broken ? [ac.state,ac.currentTime] : ["none",0],
    on(value) {
      if (enabled === value) return;
      enabled = value;
      if (!ac || broken) return;
      if (!value) reset();
      gate.gain.setTargetAtTime(value ? .85 : 0, ac.currentTime, .007);
      if (!context && !value) ac.suspend().then(() => { if (enabled) ready(); }).catch(() => {});
      if (value) ready();
    },
    hit(s, pressed, at = ac?.currentTime) {
      if (!enabled || !ac || broken || !context && ac.state !== "running" && voices.size > 2) return;
      strikes(s, pressed, (name,g,rate,pan,delay) => play(at,name,g,rate,pan,delay));
      if (s.over) calm(at);
    },
    // Two notes, a splash and the one that answers it. They are the sound
    // of the name, and of a stroke that was right. A miss falls instead.
    answer(s, right, at = ac?.currentTime) {
      if (!enabled || !ac || broken || !context && ac.state !== "running") return;
      const root = (s.seed % 5) - 2;
      if (right) {
        play(at, "string", .36, pitch(root), -.2);
        play(at, "shell", .34, pitch(root + 7), .2, .15);
        play(at, "swell", .16, 1.1, .2, .15);
      } else {
        play(at, "bead", .2, pitch(root + 3), 0);
        play(at, "cup", .22, .62, 0, .13);
      }
    },
    fly(s, aim, at = ac?.currentTime) {
      if (!enabled || !ac || broken || s.over || !s.tick) return;
      const a = air(s,aim);
      wind.gain.setTargetAtTime(a.hiss,at,.046);
      breath.gain.setTargetAtTime(a.hum,at,.032);
      filter.frequency.setTargetAtTime(a.cut,at,.043);
      place.pan.setTargetAtTime(a.pan * .62,at,.052);
      for (const {ratio, oscillator} of note) oscillator.frequency.setTargetAtTime(a.pitch * ratio,at,.044);
    },
  };
}
