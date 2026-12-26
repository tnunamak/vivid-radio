import { createSound } from "../../kit/sound.mjs";
import { clamp, random } from "../../kit/run.mjs";
import { handOf, stroke } from "./hands.mjs";
import { K, inMoon, tucked, wrap } from "./rules.mjs";
import { measure, throwPower } from "./motion.mjs";

const scale = [0, 2, 4, 7, 9];
const pitch = i => 146.83 * 2 ** (Math.floor(i / 5) + scale[(i + 5) % 5] / 12);

// A taut line has a pitch. The pitch bends with the hand on the other end.
// A deliberate fold silences it even when the other hand keeps pulling.
export function tension(s) {
  const g = s.grip;
  if (!g || g.loaded < 0 || s.over || !g.effort) return null;
  const p = s.bodies[0], b = s.bodies[g.id], t = s.tick - g.loaded;
  const pull = stroke(handOf(b), t, g.nx, g.ny);
  const length = Math.hypot(wrap(p.x - b.x), p.y - b.y);
  const lift = clamp((pull.x * g.nx + pull.y * g.ny) * .12, -.47, .47);
  const level = clamp(Math.floor(p.y / 5), 0, 5);
  return {
    hz: pitch(level) * (1.7 - .66 * length / K.arm + lift),
    bow: g.effort * (.22 + .78 * clamp(g.pull / 2.6, 0, 1)),
    pan: clamp(wrap(b.x - p.x) / 3, -.8, .8),
  };
}

function air(ac) {
  // One stream of rough silk feeds the wind and the hiss of the water.
  const tape = ac.createBuffer(1, Math.round(ac.sampleRate * 1.7), ac.sampleRate);
  const r = random(7786), samples = tape.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = r() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = tape; src.loop = true;
  const bus = ac.createGain(); bus.connect(ac.destination);
  function branch(node, hz) {
    const gain = ac.createGain(), pan = ac.createStereoPanner();
    gain.gain.value = 0;
    node.connect(gain).connect(pan).connect(bus);
    return { gain: gain.gain, hz, pan: pan.pan };
  }
  function noise(type, resonance) {
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = resonance;
    src.connect(f); return branch(f, f.frequency);
  }
  function tone() {
    const o = ac.createOscillator();
    const v = branch(o, o.frequency);
    o.start(); return v;
  }
  const wind = noise("bandpass", .73), surf = noise("lowpass", .66);
  const bow = tone(), overtone = tone(), bass = tone();
  const cloth = noise("bandpass", .9), drum = tone();
  src.start();
  function set(voice, hz, level, pan, lag) {
    const t = ac.currentTime;
    voice.hz.setTargetAtTime(hz, t, lag);
    voice.gain.setTargetAtTime(level, t, lag);
    voice.pan.setTargetAtTime(pan, t, lag);
  }
  function on(yes) {
    const t = ac.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(yes ? 1 : 0, t, .004);
    if (!yes) reset();
  }
  function reset() {
    for (const v of [wind, surf, bow, overtone, bass, cloth, drum]) {
      v.gain.cancelScheduledValues(ac.currentTime);
      v.gain.setTargetAtTime(0, ac.currentTime, .008);
    }
  }
  function whip(e) {
    const power = throwPower(e), t = ac.currentTime;
    if (power < .08) return;
    const side = clamp(e.vx / 14, -.69, .69);
    const crack = (voice, from, to, high, life) => {
      voice.hz.cancelScheduledValues(t);
      voice.hz.setValueAtTime(from, t);
      voice.hz.exponentialRampToValueAtTime(to, t + life * 3);
      voice.pan.setValueAtTime(side, t);
      voice.gain.cancelScheduledValues(t);
      voice.gain.setTargetAtTime(high * power * power, t, .0025);
      voice.gain.setTargetAtTime(0, t + .012, life);
    };
    crack(cloth, 3500 + 2400 * power, 680, .26, .034);
    crack(drum, 127 + power * 72, 49, .175, .069);
  }
  function tick(s) {
    if (s.over) { reset(); return; }
    const b = s.bodies[0], speed = clamp(Math.hypot(b.vx, b.vy) / 18, 0, 1), line = tension(s);
    const atSea = clamp(1 - b.y / 14, 0, 1), slip = tucked(s.finger) ? .056 : 0;
    const phase = (s.tick % measure) / measure, swell = .5 - .5 * Math.cos(phase * Math.PI * 2);
    const drag = .074 * speed * speed + .06 * (line?.bow ?? 0) + slip;
    set(wind, 330 + 1970 * speed + slip * 12000, drag, clamp(-b.vx / 9, -.7, .7), .047);
    set(surf, 380 + 270 * swell, .011 + atSea * (.027 + .023 * swell), -.14, .13);
    set(bass, pitch((Math.floor(s.tick / measure) % 3 === 2) ? 3 : 0) / 2,
      .012 + .028 * swell * swell + (line?.bow ?? 0) * .019, .06, .067);
    set(bow, line?.hz ?? 185, (line?.bow ?? 0) * .046, line?.pan ?? 0, .014);
    set(overtone, (line?.hz ?? 185) * 2.01, (line?.bow ?? 0) * .018, -(line?.pan ?? 0), .017);
  }
  return { tick, on, reset, whip };
}

// The kit's struck instruments and the moving string use one audio clock.
// Build the noise, room and filters behind the first moon. Only a gesture
// starts the clock. Browsers that require a gesture to build retry then.
export function instrument(context = null) {
  let ac, kit, room, enabled = true, failed = false, lastDrop = -200, solo = false;
  let suspend, resting = false;
  function warm() {
    if (!enabled || failed) return false;
    if (room) return true;
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio && !context) return false;
      ac = context ?? new Audio({ latencyHint: "interactive" });
      if (!context && ac.state === "running") {
        resting = true;
        ac.suspend().catch(() => {});
      }
      kit = createSound({ context: ac }); kit.from({ material: "string", music: { root: 2 } });
      kit.ready();
      room = air(ac);
      return true;
    } catch {
      if (!context) ac?.close?.().catch(() => {});
      ac = kit = null;
      return false;
    }
  }
  function ready() {
    if (!warm()) return false;
    try {
      if (!context && (resting || ac.state !== "running")) ac.resume().catch(() => {});
      resting = false;
      return true;
    } catch {
      failed = true;
      return false;
    }
  }
  function reset() {
    lastDrop = -200; solo = false;
    kit?.from({ material: "string", music: { root: 2 } });
    room?.reset();
  }
  function on(value, leaving = false) {
    enabled = value;
    kit?.on(value); room?.on(value);
    if (!ac || context) return;
    clearTimeout(suspend);
    function stop() {
      if (!enabled && ac.state === "running") {
        resting = true;
        ac.suspend().catch(() => {});
      }
    }
    // A tab can freeze before a timer gets another turn. Only the mute
    // button can count on those last few milliseconds for a fade.
    if (!value && leaving) stop();
    else if (!value) suspend = setTimeout(stop, 35);
  }
  function tick(s) {
    if (!enabled || !room || failed) return;
    // A slow resume may still be in flight when the two wrists meet.
    // Save that first snap, never a backlog of sounds from an interruption.
    if (!context && ac.state !== "running" &&
        !(s.catches === 1 && s.events.some(e => e.kind === "catch"))) return;
    const p = s.bodies[0], level = clamp(Math.floor(p.y / 4.5), 0, 6);
    for (const e of s.events) {
      const q = s.bodies[e.id], side = e.kind === "splash" ? e.x : q?.x ?? p.x;
      kit.place(wrap(side - p.x) / 5);
      if (e.kind === "catch") {
        kit.play("snap", .34);
        kit.play("pluck", level + (q.hand ? 5 : q.silk), .18);
      } else if (e.kind === "challenge") {
        kit.place(wrap(s.bodies[e.by].x - p.x) / 4);
        if (e.goal) kit.play("chord", [level + 1, level + 3, level + 6], .125, .16);
        else kit.play("string", level + 3, .24);
      } else if (e.kind === "steal" || e.kind === "save" && e.id === e.by) {
        kit.play("chord", [level + 2, level + 5, level + 7], .092, .069);
      } else if (e.kind === "throw" && e.push >= 3) {
        kit.play("chord", [level + 6, level + 2, level - 2], .071, .085);
      } else if (e.kind === "taken") {
        kit.play("snap", .27);
        if (e.next != null) kit.place(wrap(s.bodies[e.next].x - p.x) / 4);
        kit.play("chord", [level + 4, level + 1], .109, .12);
      } else if (e.kind === "taut") {
        kit.play("string", level - 2, .48);
      } else if (e.kind === "release" && e.who !== "cancel") {
        room.whip(e);
        kit.play("swish", clamp(Math.hypot(e.vx, e.vy) / 15, .18, 1));
        if (e.vy > 6) kit.play("pluck", level + 4, .14);
      } else if (e.kind === "moon") {
        kit.play("chord", [0, 3, 5, 7, 9, 13], .155, .123);
      } else if (e.kind === "beaten") {
        kit.place(s.moon < 0 ? .44 : -.44);
        kit.play("chord", [7, 5, 3, 0], .129, .185);
      } else if (e.kind === "echo") {
        kit.play("chord", [level + 5, level], .086, .166);
      } else if (e.kind === "splash") {
        if (e.id === 0) {
          kit.play("thud", clamp(e.impact / 18, .3, 1));
          kit.play("gulp", .82);
          kit.play("drop", 1, .23);
        } else if (s.tick - lastDrop > 48 && p.y < 8 && Math.abs(wrap(side - p.x)) < 4) {
          kit.play("drop", (e.id % 5) - 1, .082);
          lastDrop = s.tick;
        }
      }
    }
    const inside = !s.grip && inMoon(s, p);
    if (inside && !solo) { kit.place(0); kit.play("chord", [8, 6], .081, .16); }
    solo = inside;
    if (s.tick % 2 === 0 || s.over || s.events.length) room.tick(s);
  }
  return { warm, ready, on, tick, reset, heard: () => ac ? [ac.state, ac.currentTime] : ["none", 0] };
}
