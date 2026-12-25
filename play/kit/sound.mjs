// Every sound is made here, in one key, so a good run plays a tune.
const SCALE = [0, 2, 4, 7, 9];
// Four bars that never quite come home, as steps from the root. Every pentatonic note sits on them.
const CHORDS = [[0, 4, 7, 14], [-3, 4, 7, 12], [-7, 5, 9, 12], [-5, 2, 7, 14]];
export function createSound() {
  let ac, bus, echo, hiss, on = true, last = {}, root = 0, song = null;
  function ready() {
    if (!on) return false;
    if (!ac) {
      const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false; ac = new A({ latencyHint: "interactive" });
      bus = ac.createGain(); const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.attack.value = .002; c.release.value = .14; bus.gain.value = .85; bus.connect(c).connect(ac.destination);
      const d = ac.createDelay(1), f = ac.createGain(), l = ac.createBiquadFilter(); d.delayTime.value = .19; f.gain.value = .34; l.type = "lowpass"; l.frequency.value = 2400; echo = ac.createGain(); echo.gain.value = .22; echo.connect(d); d.connect(l).connect(f).connect(d); l.connect(bus);
      hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const n = hiss.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== "running") ac.resume().catch(() => {});
    return true;
  }
  const step = n => 261.63 * 2 ** ((n + root) / 12), pitch = i => step(Math.floor(i / 5) * 12 + SCALE[((i % 5) + 5) % 5]);
  function tone(f, { to = f, t = .2, g = .2, type = "sine", at = 0, wet = true } = {}) {
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(24, to), s + t);
    a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .003); a.gain.exponentialRampToValueAtTime(.0004, s + t * 1.3); o.connect(a); a.connect(bus); if (wet) a.connect(echo); o.start(s); o.stop(s + t * 1.35);
  }
  function air(f, { to = f, t = .2, g = .2, q = 1, at = 0 } = {}) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = hiss; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t);
    a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(.0006, s + t); n.connect(b).connect(a).connect(bus); n.start(s, Math.random() * .6, t + .02);
  }
  const often = (id, gap) => { const n = ac.currentTime; if (n - (last[id] ?? -9) < gap) return true; last[id] = n; };
  const play = {
    // A mallet: a clear note with a knock in front of it.
    note(i, g = .2, t = .32) { if (often("n" + i, .02)) return; const f = pitch(i); tone(f, { t, g }); tone(f * 2, { t: t * .5, g: g * .35 }); tone(f * 4.02, { t: .05, g: g * .25, wet: false }); },
    pluck(i, g = .13) { if (often("p", .012)) return; tone(pitch(i), { t: .14, g, type: "triangle" }); },
    chord(list, g = .1, gap = .05) { list.forEach((i, n) => { tone(pitch(i), { t: .7, g, type: "triangle", at: n * gap }); }); },
    thud(p = .5) { if (often("t", .03)) return; tone(150 + 90 * p, { to: 42, t: .13 + .14 * p, g: .25 + .4 * p, wet: false }); air(1900, { to: 300, t: .05 + .07 * p, g: .25 + .35 * p }); },
    snap(p = .5) { if (often("s", .02)) return; air(3800, { to: 1500, t: .045, g: .3 + .4 * p }); tone(420, { to: 130, t: .08, g: .14 + .16 * p, wet: false }); },
    swish(p = .5) { if (often("w", .04)) return; air(600 + 1500 * p, { to: 300, t: .13 + .12 * p, g: .12 + .26 * p, q: .8 }); },
    bad() { if (often("b", .08)) return; tone(190, { to: 62, t: .4, g: .36, type: "triangle", wet: false }); tone(134, { to: 48, t: .45, g: .3, wet: false }); air(900, { to: 160, t: .3, g: .35, q: .7 }); },
    // A string is as bright as it was struck and as low as it is long.
    string(i, p = .5) { if (often("g" + i, .03)) return; const f = pitch(i); for (const [k, g] of [[1, .2], [2, .11 * p], [3, .07 * p], [4.01, .05 * p]]) tone(f * k, { t: .5 / k + .25 * p, g: g * (.4 + p * .6), type: k === 1 ? "triangle" : "sine" }); },
    gulp(p = .5) { if (often("u", .05)) return; tone(120 + 70 * p, { to: 420 + 200 * p, t: .11, g: .3 }); tone(300, { to: 70, t: .22, g: .3, at: .09, wet: false }); },
    drop(i, g = .16) { if (often("d" + i, .02)) return; const f = pitch(i); tone(f * .7, { to: f * 1.5, t: .07, g }); tone(f, { t: .22, g: g * .6, at: .03 }); },
    tick(g = .05) { if (often("k", .03)) return; tone(1400, { t: .02, g, wet: false }); },
    end() { [6, 4, 2, 0].forEach((i, n) => tone(pitch(i), { t: .6, g: .12, type: "triangle", at: .1 + n * .11 })); },
  };
  // The band plays under a match and follows its heat, from one held chord to everyone at once.
  // Asked again every frame, it only ever writes the next tenth of a second.
  function band(tune, heat) {
    if (!tune || heat == null) { song = null; return; } if (!ready() || ac.state !== "running") return;
    root = tune.root ?? 0; const now = ac.currentTime, beat = 60 / (tune.bpm ?? 100) / 4;
    if (!song || song.tune !== tune || now - song.at > 1) song = { tune, at: now + .06, n: 0, heat };
    song.heat += (heat - song.heat) * .02;
    for (; song.at < now + .12; song.at += beat, song.n++) {
      const n = song.n, bar = CHORDS[(n >> 4) % 4], at = song.at - now, h = song.heat, swing = n % 2 ? beat * .12 : 0;
      if (n % 16 === 0) for (const v of bar) { const o = ac.createOscillator(), a = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime + at, long = beat * 17; o.type = "sawtooth"; o.detune.value = (v % 3) * 5 - 5; o.frequency.value = step(v - 12); f.type = "lowpass"; f.frequency.setValueAtTime(260 + 900 * h, t); f.frequency.linearRampToValueAtTime(420 + 1500 * h, t + long * .6); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.021, t + beat * 3); a.gain.setValueAtTime(.021, t + long - beat * 3); a.gain.linearRampToValueAtTime(0, t + long); o.connect(f).connect(a).connect(bus); o.start(t); o.stop(t + long + .02); }
      if (h > .12 && n % 8 === 0) tone(118, { to: 44, t: .16, g: .16 + .1 * h, at, wet: false });
      if (h > .28 && [0, 6, 10].includes(n % 16)) tone(step(bar[0] - 24), { t: beat * 2.4, g: .15, type: "triangle", at, wet: false });
      if (h > .45 && n % 2 === 0) tone(step(bar[(n >> 1) % 4] + (n % 8 === 6 ? 12 : 0)), { t: .16, g: .026 + .02 * h, type: "triangle", at });
      if (h > .6 && n % 4 === 2) air(8200, { t: .03, g: .035 + .035 * h, q: .7, at });
      if (h > .75) { if (n % 2) air(9500, { t: .018, g: .025, q: .7, at: at + swing }); if (n % 16 === 4 || n % 16 === 12) air(1900, { to: 900, t: .11, g: .09, q: .6, at }); }
    }
  }
  // Whether the phone is really playing it: the state it admits to, and a clock that must move.
  const heard = () => ac ? [ac.state, ac.currentTime] : ["none", 0];
  return { ready, band, heard, on: v => { on = v; }, play: (name, ...a) => { try { if (ready()) play[name]?.(...a); } catch { /* A missing sound never stops play. */ } } };
}
