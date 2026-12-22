// Small sounds that sit on top of the song and never touch it. All made here.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
export function createSound(context, volume) {
  let ac, bus, hiss, eaten = 0, ate = 0;
  function ready() {
    ac = context(); if (!ac) return false;
    if (!bus) {
      bus = ac.createGain(); const soft = ac.createDynamicsCompressor(); bus.connect(soft).connect(ac.destination);
      const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hiss = n;
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    bus.gain.value = volume() * .5; return bus.gain.value > 0;
  }
  function tone(f, { to = f, t = .2, g = .2, type = "sine", at = 0 } = {}) {
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
    a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .006); a.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(a).connect(bus); o.start(s); o.stop(s + t + .03);
  }
  function air(f, { to = f, t = .25, g = .2, q = 1.2, at = 0 } = {}) {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(), s = ac.currentTime + at; n.buffer = hiss; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t);
    a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(.0008, s + t); n.connect(b).connect(a).connect(bus); n.start(s, Math.random() * .5, t + .03);
  }
  const note = i => 392 * 2 ** (SCALE[Math.max(0, Math.min(9, i))] / 12);
  const play = {
    eat(g = 1) { const now = ac.currentTime; eaten = now - ate < .5 ? Math.min(9, eaten + 1) : 0; if (now - ate < .035) return; ate = now; tone(note(eaten) * 2, { t: .13, g: .045 * g }); },
    grab() { tone(300, { to: 620, t: .07, g: .11, type: "triangle" }); air(2400, { t: .04, g: .1 }); },
    miss() { air(900, { to: 500, t: .06, g: .05 }); },
    release(v) { const s = Math.min(1, v / 800); air(500 + 900 * s, { to: 260, t: .16 + .2 * s, g: .05 + .16 * s }); },
    burst() { air(420, { to: 1500, t: .16, g: .2, q: .8 }); tone(150, { to: 70, t: .16, g: .16 }); },
    give(b) { tone(170, { to: 48, t: .24, g: .32 + .2 * b }); air(3200, { to: 900, t: .15, g: .16 }); tone(note(4 + Math.round(b * 4)) * 2, { t: .3, g: .06, at: .02 }); },
    take(b) { tone(110, { to: 34, t: .4, g: .45 + .2 * b }); air(700, { to: 140, t: .32, g: .28, q: .7 }); },
    out(mine) { for (let i = 0; i < 5; i++) tone(note(mine ? 6 - i : 3 + i) * (mine ? 1 : 2), { t: .5, g: .08, at: i * .055 }); tone(70, { to: 30, t: .6, g: .4 }); },
    gift() { [0, 3, 5, 7].forEach((n, i) => tone(note(n) * 1.5, { t: .28, g: .08, type: "triangle", at: i * .05 })); },
    tide() { tone(58, { to: 44, t: 1.7, g: .3 }); air(130, { to: 70, t: 1.6, g: .25, q: .6 }); },
    pearl() { [2, 5, 7, 9].forEach((n, i) => tone(note(n) * 2, { t: .7, g: .05, at: i * .09 })); },
    win() { [0, 2, 4, 5, 7, 9].forEach((n, i) => tone(note(n), { t: 1.5, g: .09, type: "triangle", at: i * .09 })); },
  };
  return (name, ...args) => { try { if (ready()) play[name]?.(...args); } catch { /* A missing sound never stops play. */ } };
}
