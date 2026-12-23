// Small sounds that sit on top of the song and never touch it. All made here.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
export function createSound(context, volume) {
  let ac, bus, grit, hiss, eaten = 0, ate = 0;
  function ready() {
    ac = context(); if (!ac) return false;
    if (!bus) {
      // Loud enough to feel beside a finished record, and never past it.
      bus = ac.createGain(); const soft = ac.createDynamicsCompressor(); soft.threshold.value = -12; soft.knee.value = 8; soft.ratio.value = 6; soft.attack.value = .002; soft.release.value = .12; bus.connect(soft).connect(ac.destination);
      // A small speaker cannot play the low part of a blow. Grit gives it a middle that any speaker can.
      grit = ac.createGain(); grit.gain.value = 5; const bend = ac.createWaveShaper(), body = ac.createBiquadFilter(), level = ac.createGain(), thin = ac.createBiquadFilter(); thin.type = "highpass"; thin.frequency.value = 330; bend.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6)); body.type = "peaking"; body.frequency.value = 760; body.Q.value = .8; body.gain.value = 9; level.gain.value = .6; grit.connect(bend).connect(thin).connect(body).connect(level).connect(bus);
      const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hiss = n;
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    bus.gain.value = volume() * 1.15; return bus.gain.value > 0;
  }
  function tone(f, { to = f, t = .2, g = .2, type = "sine", at = 0, d = false } = {}) {
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
    a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .003); a.gain.setTargetAtTime(0, s + .003 + t * .12, t * .26); o.connect(a).connect(d ? grit : bus); o.start(s); o.stop(s + t * 1.5 + .03);
  }
  function air(f, { to = f, t = .25, g = .2, q = 1.2, at = 0, pan = 0 } = {}) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = hiss; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t);
    a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(.0008, s + t); let end = n.connect(b).connect(a); if (pan && ac.createStereoPanner) { const w = ac.createStereoPanner(); w.pan.value = pan; end = end.connect(w); } end.connect(bus); n.start(s, Math.random() * .5, t + .03);
  }
  const note = i => 392 * 2 ** (SCALE[Math.max(0, Math.min(9, i))] / 12);
  const play = {
    eat(g = 1) { const now = ac.currentTime; eaten = now - ate < .5 ? Math.min(9, eaten + 1) : 0; if (ate && now - ate < .035) return; ate = now; tone(note(eaten) * 2, { t: .13, g: .114 * g }); },
    grab() { tone(300, { to: 640, t: .08, g: .12, type: "triangle", d: true }); air(2400, { t: .04, g: .16 }); },
    // Something hot is on its way, from this side.
    warn(pan) { air(500, { to: 1900, t: .3, g: 2.6, q: 2.4, pan }); },
    miss(early) { air(900, { to: 420, t: .07, g: early ? .12 : .04 }); if (early) tone(190, { to: 150, t: .09, g: .09, type: "triangle" }); },
    refused() { tone(210, { to: 150, t: .1, g: .1, type: "triangle", d: true }); },
    graze() { air(1700, { to: 700, t: .12, g: .416, q: .7 }); },
    ripple() { tone(130, { to: 48, t: .34, g: .3, d: true }); air(300, { to: 2000, t: .26, g: .42, q: .7 }); tone(note(3) * 2, { t: .4, g: .07 }); },
    pair() { [0, 2, 4, 7, 9].forEach((n, i) => tone(note(n) * 2, { t: .6, g: .048, type: "triangle", at: i * .055 })); tone(98, { to: 98, t: .7, g: .096 }); },
    charged() { tone(73, { to: 147, t: 1.3, g: .16, type: "triangle", d: true }); air(260, { to: 1900, t: 1.2, g: .22, q: .6 }); tone(note(5), { t: 1, g: .06, at: .9 }); },
    duel() { for (const at of [0, .42]) { tone(98, { to: 82, t: .42, g: .34, d: true, at }); tone(65, { t: .45, g: .22, at }); } [2, 4].forEach((n, i) => tone(note(n) * 2, { t: 1.1, g: .05, at: .42 + i * .02 })); },
    // The higher the heat, the higher the ring. You can hear how hot it is without looking.
    heat(t) { tone(note([0, 2, 4, 7][t]) * 2, { t: .22, g: .13, type: "triangle" }); if (t === 3) tone(note(9) * 2, { t: .35, g: .078, at: .05 }); air(2600 + t * 900, { t: .05, g: .078 }); },
    release(v, heat = 0, how = "") { const s = Math.min(1, v / 900); air(700 + 1700 * s, { to: 260, t: .16 + .2 * s, g: .12 + .3 * s }); tone(170 + 70 * heat, { to: 60, t: .14, g: .05 + .07 * heat, d: true }); if (how === "clean" && heat) tone(note(5 + heat) * 2, { t: .22, g: .1, at: .015 }); },
    catch(rally, sharp, mine) { const n = Math.min(9, 2 + rally), g = mine ? 1 : .55; tone(330, { to: 110, t: .1, g: .3 * g, d: true }); air(3600, { to: 1500, t: .05, g: .5 * g }); tone(note(n) * 2, { t: .34, g: .17 * g, at: .012 }); tone(note(n) * 4, { t: .16, g: .05 * g, at: .012 }); if (sharp && mine) tone(note(Math.min(9, n + 2)) * 2, { t: .5, g: .14, at: .07 }); },
    shove() { tone(200, { to: 70, t: .16, g: .24, d: true }); air(900, { to: 260, t: .12, g: .34 }); },
    block() { tone(900, { to: 620, t: .12, g: .208, type: "triangle" }); air(4200, { to: 2400, t: .08, g: .364 }); },
    feat() { [4, 5, 7, 9].forEach((n, i) => tone(note(n) * 2, { t: .5, g: .046, type: "triangle", at: i * .07 })); },
    burst() { air(600, { to: 2100, t: .15, g: .576, q: .8 }); tone(190, { to: 90, t: .12, g: .128, d: true }); },
    give(b) { air(3200, { to: 1700, t: .03, g: .7 }); tone(230, { to: 58, t: .2 + .1 * b, g: .22 + .2 * b, d: true }); tone(150, { to: 44, t: .26, g: .22 + .14 * b }); tone(note(4 + Math.round(b * 4)) * 2, { t: .3, g: .09, at: .02 }); },
    take(b) { air(2200, { to: 500, t: .05, g: .6, q: .7 }); tone(150, { to: 42, t: .34, g: .34 + .2 * b, d: true }); tone(96, { to: 34, t: .4, g: .34 }); air(700, { to: 150, t: .34, g: .34, q: .7 }); },
    out(mine) { air(2600, { to: 700, t: .08, g: .6 }); tone(140, { to: 38, t: .5, g: .4, d: true }); for (let i = 0; i < 5; i++) tone(note(mine ? 6 - i : 3 + i) * (mine ? 1 : 2), { t: .5, g: .09, at: .03 + i * .055 }); },
    gift() { [0, 3, 5, 7].forEach((n, i) => tone(note(n) * 1.5, { t: .28, g: .056, type: "triangle", at: i * .05 })); },
    tide() { tone(82, { to: 62, t: 1.3, g: .14, d: true }); air(220, { to: 90, t: 1.4, g: .5, q: .6 }); },
    pearl() { [2, 5, 7, 9].forEach((n, i) => tone(note(n) * 2, { t: .7, g: .035, at: i * .09 })); },
    win() { [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(note(n), { t: 1.5, g: .054, type: "triangle", at: i * .09 })); },
  };
  return (name, ...args) => { try { if (ready()) play[name]?.(...args); } catch { /* A missing sound never stops play. */ } };
}
