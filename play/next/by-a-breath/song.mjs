// Two related voices. As each hole opens, its column of air sounds lower
// and loses its upper partials. Their pitch and presence trade at a pass.
// The shape of the whistled phrase follows the same bars as the slow rings.
import { clamp, random } from "../../kit/run.mjs";
import { noise } from "../../kit/room.mjs";
import { musicAlready } from "../../kit/music.mjs";
import { sung, chamber, RATE } from "../../kit/bodies.mjs";

const ratio = semitones => 2 ** (semitones / 12);
const ease = (param, value, now, seconds) => param.setTargetAtTime(value, now, seconds);
const sat = n => clamp(n, 0, 1);

export function voice(s, f, i) {
  const a = s.rings[i], other = s.rings[1 - i];
  const start = i ? 88 : 132;
  const stretch = clamp(1.06 / a.r, .67, 2.3);
  const wind = sat((a.dh - 1.05) * .51);
  const close = sat((3.6 - Math.hypot(a.x - other.x, a.h - other.h)) / 2.7);
  const through = f.coming === i ? f.promise : 0;
  const snap = i === f.who ? f.pass : 0;
  const shake = sat(Math.abs(a.rate) * .66 + Math.abs(a.da) * .18);
  const distance = i ? .36 + .42 * close : 1;
  const hiss = (wind * .07 + shake * .13 + through * .17 + snap * .13) * distance;
  const note = (.008 + .026 * wind + .064 * through + .026 * shake + .038 * snap) * distance;
  const base = start * stretch * (1 + .083 * shake + .13 * through + .24 * snap);
  return {
    base, note, hiss, cutoff: (i ? 380 : 720) + 1580 * wind + 1450 * shake + 1700 * snap,
    pan: clamp((a.x - f.x) * .68 + .28 * a.bank + (i ? .12 : -.12), -.82, .82),
  };
}

// Both common device rates are cheap to hold while we wait for a touch.
function samples() {
  const grit = noise(1478);
  const sand = Float32Array.from({ length: 65536 }, () => grit());
  const drops = Array.from({ length: 5 }, (_, octave) => sung("water", octave));
  const echo = new Map();
  function room(rate) {
    if (!echo.has(rate)) echo.set(rate, [chamber(0, rate, .66), chamber(1, rate, .66)]);
    return echo.get(rate);
  }
  room(44100); room(48000);
  return { sand, drops, room };
}

function instrument(ac, sounds) {
  const amplifier = (value, to) => {
    const node = ac.createGain(); node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const filter = (type, hz, q, output) => {
    const node = ac.createBiquadFilter();
    node.type = type; node.frequency.value = hz; node.Q.value = q;
    node.connect(output);
    return node;
  };
  const pan = (pos, to) => {
    const node = ac.createStereoPanner();
    node.pan.value = pos; node.connect(to); return node;
  };
  const bank = (samples, hz = RATE) => {
    const b = ac.createBuffer(1, samples.length, hz);
    b.copyToChannel(samples, 0); return b;
  };
  const gate = amplifier(.86, ac.destination);
  const guard = ac.createDynamicsCompressor();
  guard.threshold.value = -12; guard.knee.value = 6; guard.ratio.value = 7;
  guard.attack.value = .004; guard.release.value = .15; guard.connect(gate);
  const wall = filter("lowpass", 4300, .55, guard);
  const dry = amplifier(1, wall);
  const room = ac.createConvolver(), echo = amplifier(.31, wall);
  const ir = ac.createBuffer(2, Math.floor(ac.sampleRate * .66), ac.sampleRate);
  const echoSamples = sounds.room(ac.sampleRate);
  for (let i = 0; i < 2; i++) ir.copyToChannel(echoSamples[i].subarray(0, ir.length), i);
  room.buffer = ir; room.connect(echo);
  dry.connect(amplifier(.49, room));
  const sand = bank(sounds.sand, 32768);
  const drops = sounds.drops.map(samples => bank(samples));
  function droplet(hz) {
    const oct = clamp(Math.round(Math.log2(hz / 131)), 0, 4);
    return { buffer: drops[oct], rate: hz / (131 * 2 ** oct) };
  }

  // Permanent voices change colour as a ring contracts. A spectrum of
  // overtones keeps the same gesture audible through a small loudspeaker.
  function throat(side) {
    const place = pan(0, dry);
    const tone = amplifier(0, place), air = amplifier(0, place);
    const breath = filter("bandpass", 760, .83, air);
    const src = ac.createBufferSource(); src.buffer = sand; src.loop = true; src.playbackRate.value = side ? .72 : 1;
    src.connect(breath);
    const osc = ac.createOscillator();
    const phase = Float32Array.from(side ? [0,1,.42,.24,.43,.18,.08,.12,.07] : [0,1,.33,.49,.12,.28,.11,.085]);
    osc.setPeriodicWave(ac.createPeriodicWave(new Float32Array(phase.length), phase));
    osc.connect(tone);
    return {
      start() { src.start(0, side ? .53 : .09); osc.start(); },
      shape(spec, t) {
        ease(place.pan, spec.pan, t, .043);
        ease(osc.frequency, spec.base, t, .033);
        ease(tone.gain, spec.note, t, .031);
        ease(air.gain, spec.hiss, t, .019);
        ease(breath.frequency, spec.cutoff, t, .034);
      },
      rest(t) { ease(tone.gain, 0, t, .075); ease(air.gain, 0, t, .092); },
    };
  }
  const swell = [throat(0), throat(1)], playing = new Set();
  function live(src, through, t, length, offset = 0) {
    const stem = { src, through };
    playing.add(stem);
    src.onended = () => { playing.delete(stem); src.disconnect(); through.disconnect(); };
    src.start(t, offset);
    src.stop(t + length);
  }
  function plink(t, hz, energy, side) {
    const drop = droplet(hz), src = ac.createBufferSource();
    const gain = amplifier(energy, pan(side, dry));
    src.buffer = drop.buffer; src.playbackRate.value = drop.rate; src.connect(gain);
    live(src, gain, t, drop.buffer.duration / drop.rate);
  }
  function rush(t, duration, level, from, to, side) {
    const src = ac.createBufferSource(), gain = amplifier(0, pan(side, dry));
    const band = filter("bandpass", from, .69, gain);
    src.buffer = sand; src.loop = true; src.connect(band);
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + duration * .134);
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    live(src, gain, t, duration, (t * .82) % 1.7);
  }
  function sing(t, length, energy, tones, side, low = false) {
    const src = ac.createOscillator();
    const place = pan(side, dry), gain = amplifier(0, place);
    const partials = Float32Array.from(low ? [0,1,.64,.31,.41,.16,.09] : [0,.75,1,.32,.09,.15,.08,.021]);
    src.setPeriodicWave(ac.createPeriodicWave(new Float32Array(partials.length), partials));
    src.connect(gain);
    src.frequency.setValueAtTime(tones[0], t);
    for (let i = 1; i < tones.length; i++) src.frequency.exponentialRampToValueAtTime(tones[i], t + length * i / (tones.length - 1));
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(energy, t + length * (low ? .13 : .31));
    gain.gain.linearRampToValueAtTime(energy * .54, t + length * .69);
    gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    place.pan.setValueAtTime(side, t);
    place.pan.linearRampToValueAtTime(side * .52, t + length);
    live(src, gain, t, length);
  }
  function clear() {
    const now = ac.currentTime;
    for (const v of playing) {
      v.through.gain.cancelScheduledValues(now);
      ease(v.through.gain, 0, now, .013);
      v.src.stop(now + .06);
    }
    for (const v of swell) v.rest(now);
    ease(wall.frequency, 4300, now, .032);
  }
  function on(enabled) {
    const t = ac.currentTime;
    ease(gate.gain, enabled ? .86 : 0, t, .009);
    if (!enabled) clear();
  }
  return { wall, swell, on, clear, sing, rush, plink };
}

// The tune is implicit in the record. One beat has a whole number of
// simulation ticks. All player notes start on the input or the contact,
// even when the next beat is a long way off.
export function song({ context = null, tune = !musicAlready() } = {}) {
  let ac = context, audio, sounds, enabled = true, unsupported = false, started = false;
  let root, beat, phrase, r, previous, previousCall, previousLift, previousTouch, lastRoll, lastFollow, lastPull;
  let lastKick, primed;
  function device() {
    if (!ac || ac.state === "closed") {
      ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: "interactive" });
      audio = null;
      started = false;
    }
    sounds ??= samples();
    audio ??= instrument(ac, sounds);
  }
  function prepare() {
    // Cold device setup alone can take a whole touch. Do it behind the
    // opening picture, with no live sound sources. Some browsers require
    // a gesture even for construction. Give those another try in ready.
    try {
      device();
      if (!context && ac.state === "running") ac.suspend().catch(() => {});
    } catch {
      sounds ??= samples();
    }
  }
  function ready() {
    if (unsupported || !enabled) return;
    try {
      device();
      if (!context && (!started || ac.state !== "running")) ac.resume().catch(() => {});
      if (started) return;
      for (const v of audio.swell) v.start();
      started = true;
    } catch {
      unsupported = true;
    }
  }
  function clear() {
    previous = null;
    audio?.clear();
  }
  function begin(s) {
    previous = s;
    r = random(s.seed ^ 126019);
    root = r.pick([98, 110, 116.54, 130.813]);
    beat = (s.sea?.beat ?? 74) / 120;
    phrase = r.pick([[0, 5, 9, 7], [0, -3, 4, 7], [0, 7, 9, 4]]);
    previousCall = previousLift = previousTouch = lastRoll = lastFollow = lastKick = -5;
    primed = true;
    lastPull = 0;
  }
  function tick(s, at) {
    if (!audio || !enabled || (!context && ac.state !== "running" && s.tick !== 1)) return;
    if (s !== previous) begin(s);
    const t = at ?? ac.currentTime, q = s.tick - 1;
    const { plink, sing, rush } = audio, a = s.rings[0], b = s.rings[1];
    const side = clamp((a.x - b.x) * .43, -.62, .62);
    const beats = s.sea?.beat ?? 74, count = Math.floor(q / beats), bar = Math.floor(count / 4);
    const key = root * ratio(phrase[Math.floor(bar / 2) % phrase.length]);
    if (s.hand?.tick === q && t > previousTouch + .09) {
      previousTouch = t;
      plink(t, root * (q ? 5.98 : 4) / a.r, q ? .135 : .18, side);
      rush(t, q ? .16 : .41, q ? .11 : .29, 1640, 370, side);
    }
    if (lastPull > .32 && a.pull < .17 && t > previousLift + .18) {
      previousLift = t;
      plink(t, root * 4.5 * (1 + a.open), .143, side);
      rush(t, .22, .16, 580, 2300, side);
    }
    lastPull = a.pull;
    if (a.pull > -.28) primed = true;
    if (primed && a.kick > 1.65 && t > lastKick + .48) {
      primed = false;
      lastKick = t;
      rush(t, .47, .46, 720, 4200, side);
      sing(t, .41, .21, [root*.67, root*1.1, root*2, root*3], side, true);
      plink(t + .087, root * 6, .14, side);
    }
    if (Math.abs(a.da) > 2.75 && t > lastRoll + .29) {
      lastRoll = t;
      rush(t, .19, .16, 930, 3100, a.bank * .63);
    }
    if (tune && q % beats === 0 && s.height - a.h > 5) {
      if (count % 8 === 0) {
        sing(t, beat * 4.6, .029, [key*.5, key*.497, key*.5], -.36, true);
      } else if (count % 8 === 3 || count % 8 === 7 && bar % 3 === 0) {
        const child = count % 8 === 7;
        if (t > previousCall + beat * 3) {
          previousCall = t;
          const tone = key * (child ? 1.5 : .749);
          const contour = child ? [1.35,1.2,1.18,1.24,1.49,1.51] : [.91,.98,1.13,1.14,1.16,.96,.83];
          sing(t, (child ? 2.24 : 3.8) * beat, child ? .045 : .065, contour.map(v => v * tone), child ? .52 : -.64);
        }
      }
      if (bar % 4 === 2 || s.height - a.h < 17) {
        plink(t, key * r.pick([1.5,2,3,4]), .048, r.in(-.58,.58));
      }
    }
    for (const e of s.events) {
      if (e.kind === "through") {
        const rival = e.who === 1, k = root * (rival ? .75 : 1);
        const strength = .72 + .35 * sat(e.clear);
        const pan = (rival ? -side+.18 : side-.18);
        rush(t, .58, .29 * strength, rival ? 1280 : 2200, 240, pan);
        sing(t, .39, .17 * strength, [k*.78,k*1.34,k*1.64,k*2], pan, true);
        plink(t + .035, k * 4, .15, pan);
        plink(t + .12, k * (rival ? 3 : 6), .11, -pan * .7);
      } else if (e.kind === "wake") {
        plink(t, key * (e.who ? 3 : 4), e.who ? .085 : .15, e.who ? -side : side);
        rush(t, .24, .14, 1100, 350, side);
      } else if (e.kind === "beside") {
        rush(t, .22, .14, 720, 1930, e.who ? -side : side);
      } else if (e.kind === "finish") {
        const won = e.who === 0;
        for (const v of audio.swell) v.rest(t);
        ease(audio.wall.frequency, 15000, t, .044);
        rush(t, .95, .6, 1300, 9200, -.25);
        rush(t+.08, 1.65, .29, 4700, 1350, .31);
        sing(t, 1.8, .13, [root*.52,root*.48,root*.5], 0, true);
        (won ? [2,3,4,5,8] : [4,3,2,1.5]).forEach((n, j) => {
          plink(t + .09 + j*.122, n*root, .18-j*.014, (j-2)*.24);
        });
      }
    }
  }
  function follow(s, f, at) {
    if (!audio || !enabled || !s.tick || s.over || (!context && ac.state !== "running")) return;
    if (previous !== s) begin(s);
    const t = at ?? ac.currentTime;
    if (t - lastFollow < .019) return;
    lastFollow = t;
    for (let i = 0; i < 2; i++) audio.swell[i].shape(voice(s, f, i), t);
    ease(audio.wall.frequency, 2900 + f.rise * 2100 + f.near * 3100, t, .22);
  }
  const on = value => { enabled = value; audio?.on(value); };
  const heard = () => ac ? [ac.state, ac.currentTime] : ["none", 0];
  return { prepare, ready, on, heard, tick, clear, follow };
}
