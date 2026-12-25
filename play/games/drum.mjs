// A drum skin stretched like a trampoline, glass marbles on it, brass bells above. Push the
// skin down and the marbles roll to your thumb in a row; let go and it flings them across to
// the other side. Be down again when they land and the skin catches them soundlessly. Each
// bell rung pays one more than the last and plays the next note of a tune, until a marble
// smacks a slack skin and the tune starts over.
import { Math } from "../kit/maths.mjs";
import { clamp, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, text } from "../kit/ink.mjs";

const CX = 200, LOST = 194, Y0 = 560, RX = 180, RY = 42, DIP = 112, THUMB = 34, R = 11, BELL = 20, MOST = 5, LINK = 92;
const HUES = ["#4fe3ff", "#ff6fae", "#b8ff5c", "#ffb03a", "#b48cff", "#fff27a"];
// Sixty-four notes, one for each bell of an unbroken run. Four lines that answer each other.
const TUNE = [
  5, 7, 8, 10, 9, 8, 7, 8, 5, 7, 8, 10, 12, 11, 10, 10,
  13, 12, 10, 8, 10, 9, 7, 7, 8, 10, 9, 7, 8, 7, 6, 5,
  10, 12, 13, 15, 14, 13, 12, 13, 10, 12, 13, 15, 17, 15, 13, 12,
  15, 14, 13, 12, 13, 12, 10, 8, 10, 12, 13, 10, 12, 9, 8, 10,
];
const ROOTS = [0, 3, 4, 2];

// How deep the skin is pushed at x, from the place under the thumb out to nothing at each rim.
function shape(x, px) {
  const u = x < px ? (x - CX + RX) / (px - CX + RX) : (CX + RX - x) / (CX + RX - px);
  // Round at the bottom and soft at the rim, the way a loaded trampoline hangs.
  return u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.cos(Math.PI * Math.pow(u, 1.25))) / 2;
}
const sag = (s, x) => s.press ? DIP * s.press.d * shape(x, s.press.x) : 0;
const depthAt = y => clamp((y - THUMB - Y0) / DIP, .16, 1);
const placeAt = x => clamp(x, CX - RX + 46, CX + RX - 46);
// The throw a marble gets from where it lies. The nearer the thumb, the harder; one that
// has just landed springs higher.
function launch(s, p, m, spring) {
  const near = .66 + .34 * shape(m.x, p.x), apex = 70 + 360 * clamp(p.d, 0, 1);
  // Its place in the row fans it out a little, never enough to throw it away.
  return { vx: (CX - p.x) * s.k.sling * near * (1 - spring) + clamp(m.x - p.x, -44, 44) * .4, vh: Math.sqrt(2 * s.k.gravity * apex * near) * (1 + .15 * spring) };
}
// Threaded bells close enough to be knocked by q when it is struck sideways at speed vx.
const joined = (a, b) => Math.hypot(a.tx - b.tx, a.th - b.th) < LINK;
const knocked = (s, q, vx) => Math.abs(vx) < 30 ? [] : s.bells.filter(b => b !== q && b.lit && (b.tx - q.tx) * vx > 0 && joined(q, b));
// Follow one flight and say which of the lit bells it rings, and where it comes down.
function foresee(s, x, h, vx, vh, skip) {
  const hit = [];
  const add = n => { if (skip?.has(n) || hit.includes(n)) return; hit.push(n); for (const b of knocked(s, s.bells[n], vx)) add(s.bells.indexOf(b)); };
  let t = 0;
  for (; t < 2.6; t += 1 / 30) {
    const px = x + vx * t, ph = h + vh * t - s.k.gravity * t * t / 2;
    for (let n = 0; n < s.bells.length; n++) {
      const q = s.bells[n];
      if (q.lit && !skip?.has(n) && !hit.includes(n) && Math.hypot(px - q.x, ph + R - q.h) < BELL + R - 3) add(n);
    }
    if (ph < 0 && vh - s.k.gravity * t < 0) return { hit, x: px, t };
  }
  return { hit, x: x + vx * t, t };
}

function hang(s) {
  const n = Math.min(6, 3 + Math.floor(s.round / 2)), old = s.bells, sway = Math.min(36, Math.max(0, s.round - 1) * 12);
  s.bells = [];
  for (let i = 0; i < n; i++) {
    let x = 90, h = 200;
    for (let tries = 0; tries < 60; tries++) {
      x = Math.round(s.r.in(44 + sway, 356 - sway)); h = Math.round(s.r.in(112, Math.min(340, 235 + s.round * 24)));
      // Never straight over the middle, where a thumb that does not aim would send everything.
      if (Math.abs(x - CX) > 44 && !s.bells.some(b => Math.hypot(b.tx - x, b.th - h) < 66)) break;
    }
    if (!s.round) [x, h] = [[160, 150], [232, 196], [104, 196]][i];
    // The first set is already hanging, so the still picture reads; later ones drop in.
    const was = old[i] ?? { x, h: s.round ? 520 : h };
    s.bells.push({ tx: x, th: h, x: was.x, h: was.h, lit: true, knock: null, rest: s.t + (s.round ? .9 : 0), rung: -9, swing: 0, sway: i % 2 ? sway : sway * .5, phase: tenth(s.r() * TAU) });
  }
}
function addMarble(s, x, h) { s.marbles.push({ x: tenth(x), h, vx: 0, vh: 0, air: h > 1, spring: 0, gift: h > 1, c: s.made++ % HUES.length }); }
function broke(s, x) { if (s.chain > 1) { s.broke = { n: s.chain, t: s.t }; s.emit("broke", { x, n: s.chain }); } s.chain = 0; }

export default {
  id: "drum", name: "Drumskin", how: "Push the skin down and let go. Be down again when they land.", material: "skin", tip: "Let go just as a marble lands and it springs straight up. Wait, and it is flung across.", tint: "#2a1a3c",
  music: { root: 0, bpm: 104 }, bloom: .46, cover: .44, demo: 1, unseen: ["k", "made", "boom", "broke"],
  tune: { gravity: [720, 450, 1100], sling: [.92, .5, 1.7], drain: [.028, .01, .08], heft: [800, 400, 1400] },
  begin(s) {
    Object.assign(s, { marbles: [], bells: [], made: 0, round: 0, press: null, boom: null, broke: null, chain: 0, best: 0, dark: false, dusk: 0, relit: 0, thrown: 0, caught: 0, meter: 1, heat: .2 });
    hang(s);
    for (const x of [150, 200, 250]) addMarble(s, x, 0);
  },
  step(s, i, dt) {
    if (i.pressed) { s.press = { x: tenth(placeAt(i.x)), d: 0, v: 0 }; s.emit("press", { x: s.press.x }); }
    const p = s.press;
    if (p && i.down) {
      // The skin chases the thumb on a spring, so it gives, overshoots a little and settles.
      p.x = tenth(placeAt(i.x)); p.v += (depthAt(i.y) - p.d) * 620 * dt; p.v *= Math.exp(-22 * dt);
      const was = Math.floor(p.d * 4); p.d = clamp(p.d + p.v * dt, 0, 1.15);
      if (Math.floor(p.d * 4) > was) s.emit("creak", { x: p.x, n: Math.floor(p.d * 4) });
    }
    if (p && !i.down) {
      let thrown = 0, sprung = 0;
      for (const m of s.marbles) {
        const floor = -sag(s, m.x);
        let spring = m.spring;
        if (m.air) { if (m.h > floor + 24 || m.vh > 0) continue; spring = Math.min(1, -m.vh / s.k.heft); }
        const v = launch(s, p, m, spring);
        m.vx = v.vx; m.vh = v.vh; m.h = floor; m.air = true; m.spring = 0; m.gift = false; m.last = false; thrown++; if (spring > .4 && p.d > .3) sprung++;
      }
      s.boom = { x: p.x, d: p.d, t: s.t }; s.press = null; if (thrown) s.thrown++;
      s.emit("throw", { x: p.x, d: p.d, n: thrown }); if (sprung) s.emit("spring", { x: p.x, n: sprung });
    }
    const g = s.k.gravity, list = s.marbles;
    for (let n = list.length - 1; n >= 0; n--) {
      const m = list[n];
      m.spring *= Math.exp(-4.5 * dt);
      if (m.air) {
        m.vh -= g * dt; m.x += m.vx * dt; m.h += m.vh * dt;
        const floor = -sag(s, m.x), far = Math.abs(m.x - CX), out = far > LOST;
        // Coming down on the brass hoop kicks a marble back in, with a ping.
        if (m.vh < 0 && m.h <= 0 && m.h > -14 && !out && far > RX - R) { m.vh = -m.vh * .5 + 60; m.vx = -Math.sign(m.x - CX) * (50 + Math.abs(m.vx) * .4); m.h = 1; s.emit("hoop", { x: m.x }); continue; }
        if (m.vh < 0 && m.h <= floor) {
          // While the first bells hang, the hoop throws everything back. Nobody loses what they have not learnt to keep.
          if (out && !s.round) { m.x = CX + Math.sign(m.x - CX) * (RX - R); m.vx = -Math.sign(m.x - CX) * 130; m.vh = 260; m.h = 1; s.emit("hoop", { x: m.x }); continue; }
          if (out) { if (m.h < -10) { list.splice(n, 1); broke(s, m.x); s.emit("lost", { x: m.x }); } continue; }
          const hit = -m.vh; m.last = false;
          m.h = floor;
          if (s.press) {
            // Caught: the skin takes the blow, dips, and holds what it took for a moment.
            m.air = false; m.vh = 0; m.vx *= .2; m.spring = Math.min(1, hit / s.k.heft); m.gift = false;
            s.press.v += hit * .0024; if (hit > 160) { s.caught++; s.emit("catch", { x: m.x, v: hit }); }
          } else if (hit > 140) {
            // A slack skin is a shallow bowl: a missed marble hops back toward the middle.
            m.vh = hit * .4; m.vx = m.vx * .3 - (m.x - CX) * .5; s.emit("smack", { x: m.x, v: hit }); if (!m.gift) broke(s, m.x); m.gift = false;
          } else { m.air = false; m.vh = 0; m.vx *= .3; }
        }
      } else {
        if (s.press) { const dx = s.press.x - m.x; m.vx += Math.sign(dx) * 1100 * (.3 + s.press.d) * Math.min(1, Math.abs(dx) / 14) * dt; }
        m.vx *= Math.exp(-(s.press ? 7 : 2.5) * dt); m.x += m.vx * dt;
        const lip = RX - R - 4;
        if (Math.abs(m.x - CX) > lip) { m.x = CX + Math.sign(m.x - CX) * lip; m.vx *= -.4; }
        m.h = -sag(s, m.x);
      }
    }
    // Marbles on the skin sit side by side, never in a heap.
    const down = list.filter(m => !m.air).sort((a, b) => a.x - b.x);
    for (let n = 0; n < 3; n++) for (let a = 0; a + 1 < down.length; a++) {
      const gap = down[a + 1].x - down[a].x, want = R * 2.15;
      if (gap < want) { const k = (want - gap) / 2; down[a].x -= k; down[a + 1].x += k; }
    }
    for (let n = 0; n < s.bells.length; n++) {
      const q = s.bells[n];
      q.x += (q.tx + q.sway * Math.sin(s.t * 1.15 + q.phase) - q.x) * Math.min(1, dt * 7); q.h += (q.th - q.h) * Math.min(1, dt * 6);
      if (s.t < q.rest) continue;
      const m = (q.knock && s.t >= q.knock.t ? q.knock : null) ?? list.find(m => m.air && Math.hypot(m.x - q.x, m.h + R - q.h) < BELL + R - 1); if (!m) continue;
      q.knock = null; q.rest = s.t + .5; q.rung = s.t; q.swing = clamp(m.vx / 180 || .5, -1, 1);
      m.vh = m.vh * .8 + 30; m.vx *= .9;
      if (!q.lit) { s.emit("clunk", { x: q.x, h: q.h }); continue; }
      q.lit = false; s.chain++; if (s.chain > s.best) s.best = s.chain;
      const gain = Math.min(s.chain, 40); s.score += gain; if (s.dark) { s.dark = false; s.meter = .2 * Math.pow(.8, s.relit++); s.emit("relit", { x: q.x, h: q.h }); } else s.meter = Math.min(1, s.meter + .04);
      s.emit("bell", { x: q.x, h: q.h, n: s.chain, gain });
      // It swings the way it was struck and knocks the next one on its thread.
      for (const b of knocked(s, q, m.vx / .9)) if (!b.knock) { b.knock = { t: s.t + .14, vx: m.vx / .9, vh: 0 }; s.emit("knock", { x: (q.x + b.x) / 2, h: (q.h + b.h) / 2 }); }
      if (s.bells.every(b => !b.lit)) {
        s.round++; s.meter = Math.min(1, s.meter + .16);
        const bonus = 10 * s.round; s.score += bonus;
        const more = s.round % 2 && list.length < MOST ? 1 : 0; if (more) addMarble(s, CX + s.r.in(-40, 40), 420);
        s.emit("chime", { bonus, bells: s.bells.map(b => ({ x: b.x, h: b.h })) }); hang(s); break;
      }
    }
    s.meter -= dt * s.k.drain * (1 + Math.pow(s.t / 42, 2));
    if (!list.length) s.end("Every marble went over the rim.");
    else if (s.meter <= 0) {
      s.meter = 0;
      // What is in the air when the lamps die may still ring a bell and light them again, a little weaker every time.
      if (!s.dark) { s.dark = true; for (const m of list) m.last = m.air; if (list.some(m => m.last)) s.emit("dark", {}); }
      if (!list.some(m => m.air && m.last)) s.end("The lamps went out before the bells were done.");
    }
    // The light comes and goes softly, so that rescues in quick succession do not make the room flicker.
    s.dusk += ((s.dark ? .74 : clamp((.3 - s.meter) / .3, 0, 1) * .45) - s.dusk) * Math.min(1, dt * 5);
    s.note = "";
    s.heat = clamp(.12 + s.chain * .06, 0, 1);
  },
  draw(g, s) {
    sky(g, s, "#090714", "#150e2a", "#2a1a42", "#140a1e");
    glow(g, 200, 340, 300, "#54307a", .4 + Math.min(.35, s.chain * .03));
    for (let i = 0; i < 46; i++) { g.globalAlpha = .1 + .12 * Math.sin(s.real * 1.1 + i * 2.4); disc(g, (i * 97.3) % 400, 100 + (i * i * 13.7) % 380, i % 6 ? 1 : 1.8, "#ffe6c0"); }
    g.globalAlpha = 1;
    count(g, s);
    drum(g, s);
    // The room dims as the lamps run low, and goes black when they are out.
    if (s.dusk > .005) { g.globalAlpha = s.dusk; g.fillStyle = "#04020a"; g.fillRect(-60, -60, 520, 1100); g.globalAlpha = 1; }
    landings(g, s);
    const ringing = s.press && !s.over ? aim(g, s) : null;
    s.bells.forEach((q, n) => { for (const b of s.bells.slice(n + 1)) if (q.lit && b.lit && joined(q, b)) line(g, [{ x: q.x, y: Y0 - q.h }, { x: b.x, y: Y0 - b.h }], "#ffd45eaa", 3); });
    s.bells.forEach((q, n) => bell(g, s, q, ringing?.has(n)));
    for (const m of s.marbles) marble(g, s, m);
    teach(g, s);
  },
  fx: {
    press(k, e) { k.sound("thud", .1); k.ring(e.x, Y0, 34, "#ffe2b8", 2, .25); k.buzz(6); },
    creak(k, e) { k.sound("pluck", e.n * 2 - 6, .06 + e.n * .02); k.buzz(3 + e.n * 3); },
    throw(k, e) {
      k.sound("thud", .2 + e.d * .7); k.sound("swish", e.d);
      if (e.n) { k.sound("drop", Math.round(e.d * 8), .08 + e.d * .08); k.burst(e.x, Y0 + 10, "#ffd9a0", { n: Math.round(4 + e.d * 18), speed: 80 + e.d * 240, size: 3, pull: 500, life: .45, dir: -Math.PI / 2, wide: 2.2 }); k.ring(e.x, Y0, 40 + e.d * 100, "#ffe2b8", 2 + e.d * 4, .35); }
      k.shake(e.d * e.d * 6); k.buzz(8 + e.d * 28);
    },
    spring(k, e) { k.sound("drop", 10 + e.n, .2); k.sound("chord", [10, 14, 17], .07, .03); k.ring(e.x, Y0, 92, "#9dfff0", 4, .4); k.burst(e.x, Y0, "#c8fff6", { n: 18, speed: 340, size: 4, dir: -Math.PI / 2, wide: 1.2 }); k.shake(6); k.buzz(14, 30, 20); },
    catch(k, e) { k.sound("thud", .05 + Math.min(.25, e.v / 3000)); k.sound("tick", .06); k.ring(e.x, Y0 + 40, 20, "#bfe8ff", 2, .2); k.buzz(8); },
    hoop(k, e) { k.sound("note", 17, .13, .2); k.ring(e.x, Y0, 26, "#ffd88a", 3, .3); k.burst(e.x, Y0, "#ffe9b0", { n: 8, speed: 140, size: 3 }); k.shake(3); k.buzz(18); },
    smack(k, e) { k.sound("tick", .12); k.sound("pluck", -9, .16); k.burst(e.x, Y0, "#e8c9a0", { n: 7, speed: 90, size: 3, pull: 300 }); k.buzz(15); },
    broke(k, e) { k.sound("note", -3, .2, .5); if (e.n > 4) { k.sound("note", -5, .14, .7); k.shake(4); } },
    clunk(k, e) { k.sound("pluck", -4, .08); k.ring(e.x, Y0 - e.h, 30, "#8a7aa8", 2, .25); },
    bell(k, e) {
      const y = Y0 - e.h, note = TUNE[(e.n - 1) % TUNE.length], bar = ROOTS[Math.floor((e.n - 1) / 4) % 4];
      k.sound("note", note, .24, .8);
      // The longer the run, the fuller the band: a low note, then a harmony above.
      if (e.n % 4 === 1 && e.n > 4) k.sound("chord", [bar - 5, bar, bar + 2], .055, .02);
      if (e.n > 8) k.sound("note", note - 3, .09, .6);
      if (e.n > 16) k.sound("note", note + 5, .05, .4);
      k.say(e.x, y - 30, "+" + e.gain, "#ffe58a", clamp(17 + e.n, 18, 34));
      k.burst(e.x, y, HUES[e.n % HUES.length], { n: 8 + Math.min(24, e.n * 2), speed: 140 + Math.min(200, e.n * 14), size: 4, pull: 200, life: .65 });
      k.ring(e.x, y, 36 + Math.min(70, e.n * 6), "#fff0c0", 3, .45); if (e.n % 8 === 0) { k.flash("#ffd890", .18); k.shake(7); } k.buzz(12);
    },
    knock(k, e) { k.sound("swish", .4); k.sound("tick", .1); k.burst(e.x, Y0 - e.h, "#ffe27a", { n: 8, speed: 120, size: 3 }); k.ring(e.x, Y0 - e.h, 30, "#ffe27a", 3, .25); },
    chime(k, e) {
      k.sound("chord", [0, 5, 7, 9, 10, 12, 14], .09, .06);
      for (const q of e.bells) { k.burst(q.x, Y0 - q.h, "#fff0b0", { n: 14, speed: 250, size: 4 }); k.ring(q.x, Y0 - q.h, 72, "#ffe27a", 4, .6); }
      k.say(200, 214, "+" + e.bonus, "#ffffff", 34); k.flash("#ffe0a0", .22); k.shake(7); k.buzz(20, 40, 30);
    },
    dark(k) { k.sound("thud", .5); k.sound("note", -7, .2, 1); k.buzz(40); },
    relit(k, e) { k.sound("chord", [0, 7, 12, 16], .12, .04); k.flash("#ffe6b0", .35); k.ring(e.x, Y0 - e.h, 170, "#fff0c0", 6, .7); k.burst(e.x, Y0 - e.h, "#fff0b0", { n: 30, speed: 340, size: 5 }); k.shake(8); k.buzz(20, 30, 50); },
    lost(k, e) { const x = clamp(e.x, 30, 370); k.sound("bad"); k.burst(x, Y0, "#ff7a6a", { n: 18, speed: 170, size: 5, pull: 600 }); k.ring(x, Y0, 50, "#ff5a48", 4, .5); k.shake(9); k.flash("#ff3a2a", .15); k.buzz(60); },
  },
  // Push down somewhere and let go at once or stay; with the skin held, slide and let go.
  moves(s, input, r) {
    const list = [], deep = [620, 660, 710], xs = [52, 90, 126, 160, 200, 240, 274, 310, 348];
    if (s.press && input.down) {
      const to = (x, y, time) => [[0, input.x, input.y], [time, x, y]];
      for (let n = 0; n < xs.length; n++) for (let d = 0; d < 3; d++) if ((n + d + r.int(2)) % 2 === 0) list.push({ path: to(xs[n], deep[d], .14), lift: true });
      for (const time of [.15, .35, .7]) list.push({ path: to(input.x, input.y, time) });
      list.push({ path: to(input.x, input.y, .06), lift: true });
    } else {
      for (let n = 0; n < xs.length; n++) {
        list.push({ path: [[0, xs[n], deep[n % 3]], [.22, xs[n], deep[n % 3]]], lift: true });
        list.push({ path: [[0, xs[n], deep[(n + 1 + r.int(2)) % 3]], [.3, xs[n], deep[(n + 1) % 3]]] });
      }
      list.push({ path: [[.18, null, null]], lift: true }, { path: [[.45, null, null]], lift: true });
    }
    return list;
  },
  worth(s) {
    // Bells a marble in flight is going to reach are as good as rung; one heading over the
    // rim is as good as gone.
    let coming = 0, over = 0, adrift = 0, lined = 0;
    const taken = new Set();
    // A held skin lined up on lit bells is worth something, as their glow says.
    if (s.press) {
      const ready = new Set();
      for (const m of s.marbles) { if (m.air) continue; const v = launch(s, s.press, m, m.spring); for (const n of foresee(s, m.x, m.h, v.vx, v.vh).hit) ready.add(n); }
      lined = ready.size;
    }
    for (const m of s.marbles) {
      if (!m.air) continue;
      const f = foresee(s, m.x, m.h, m.vx, m.vh, taken);
      for (const n of f.hit) { taken.add(n); coming++; }
      if (Math.abs(f.x - CX) > LOST) over++; else if (!s.press && s.chain > 1) adrift = 1;
    }
    return s.marbles.length * 28 + s.meter * 45 + s.round * 14 + s.chain * 2 + coming * (s.chain + 12) + lined * (s.chain * .3 + 6)
      + (s.dark ? (coming ? 30 : -40) : 0) - over * 25 - adrift * s.chain * .6 - s.bells.reduce((n, b) => n + (b.lit ? 4 : 0), 0);
  },
  tricks: {
    "hold in the middle": (s, m) => ({ down: m.n % 200 < 170, x: CX, y: 700 }),
    "pump one side": (s, m) => ({ down: m.n % 240 > 14, x: 120, y: 680 }),
    "pump both sides": (s, m) => ({ down: m.n % 260 > 14, x: Math.floor(m.n / 260) % 2 ? 110 : 290, y: 690 }),
    "sweep and pump": (s, m) => ({ down: m.n % 230 > 12, x: CX + 140 * Math.sin(m.n / 331), y: 660 + 45 * Math.sin(m.n / 197) }),
    "quick taps": (s, m) => ({ down: m.n % 70 < 14, x: CX + (Math.floor(m.n / 70) % 2 ? 80 : -80), y: 690 }),
  },
};

// The run so far, huge and faint behind the bells. When it breaks, the old number falls away.
function count(g, s) {
  if (s.chain > 0) { const age = s.bells.reduce((a, q) => Math.min(a, s.t - q.rung), 9), k = 1 + Math.max(0, .25 - age) * 1.4; g.globalAlpha = .22 + Math.min(.36, s.chain * .02); text(g, String(s.chain), 200, 156, Math.min(96, 54 + s.chain * 2.4) * k, s.chain < 8 ? "#ffe9c0" : s.chain < 16 ? "#ffd45e" : "#8ffff0", "center", 900); g.globalAlpha = 1; }
  const b = s.broke;
  if (b && s.t - b.t < .9) { const a = s.t - b.t; g.globalAlpha = .6 * (1 - a / .9); g.save(); g.translate(200, 156 + a * a * 420); g.rotate(a * .7); text(g, String(b.n), 0, 0, Math.min(108, 58 + b.n * 3), "#ff6a5a", "center", 900); g.restore(); g.globalAlpha = 1; }
}
// Where each falling marble will come down, so the thumb knows it must be there.
function landings(g, s) {
  for (const m of s.marbles) {
    if (!m.air) continue;
    const t = (m.vh + Math.sqrt(m.vh * m.vh + 2 * s.k.gravity * Math.max(0, m.h))) / s.k.gravity, x = m.x + m.vx * t, soon = clamp(1 - t / 1.1, 0, 1), out = Math.abs(x - CX) > LOST;
    g.beginPath(); g.ellipse(clamp(x, 12, 388), Y0 + sag(s, x), 5 + soon * 9, 2.5 + soon * 4, 0, 0, TAU);
    g.globalAlpha = .25 + soon * .65; g.fillStyle = out ? "#ff5a48" : HUES[m.c]; g.fill();
    // Over a held skin, a green stroke shows the way up that is open at the moment of landing.
    if (s.press && soon > .3 && !out) line(g, [{ x, y: Y0 - 34 }, { x, y: Y0 - 34 - 70 * soon }], "#9dfff0", 3);
    if (!s.press && s.chain > 0 && soon > .45 && !out) ring(g, x, Y0, 30 - soon * 17, "#ffffff", 2);
    g.globalAlpha = 1;
  }
}
// The path of the throw as it stands, and the bells it would ring.
function aim(g, s) {
  const p = s.press, ready = s.marbles.filter(m => !m.air), ringing = new Set();
  for (const m of ready) { const v = launch(s, p, m, m.spring); for (const n of foresee(s, m.x, m.h, v.vx, v.vh).hit) ringing.add(n); }
  const mid = { x: p.x }, hot = Math.max(0, ...ready.map(m => m.spring)), v = launch(s, p, mid, hot), h = -DIP * p.d, air = foresee(s, p.x, h, v.vx, v.vh);
  const run = (s.real * 1.6) % 1;
  for (let i = 0; i < 26; i++) {
    const t = (i + run) / 26 * air.t, x = p.x + v.vx * t, y = Y0 - (h + v.vh * t - s.k.gravity * t * t / 2) - R;
    if (y > Y0 + 6) continue;
    g.globalAlpha = (ready.length ? .9 : .35) * (1 - i / 34); disc(g, x, y, 4.6 - i * .11, hot > .7 ? "#9dfff0" : "#fff6dc");
  }
  const out = Math.abs(air.x - CX) > LOST, lx = clamp(air.x, 12, 388);
  g.globalAlpha = .9; g.beginPath(); g.ellipse(lx, Y0, 17, 8, 0, 0, TAU); g.strokeStyle = out ? "#ff4a3a" : "#fff3d0"; g.lineWidth = out ? 4 : 2; g.stroke();
  if (out) { line(g, [{ x: lx - 9, y: Y0 - 9 }, { x: lx + 9, y: Y0 + 9 }], "#ff4a3a", 4); line(g, [{ x: lx + 9, y: Y0 - 9 }, { x: lx - 9, y: Y0 + 9 }], "#ff4a3a", 4); }
  g.globalAlpha = 1;
  return ringing;
}
// The skin as it is drawn: after a release it springs past flat and rings down.
function drawn(s, x) {
  if (s.press) return sag(s, x);
  const b = s.boom, age = b ? s.t - b.t : 9;
  return age < .9 ? -DIP * .62 * b.d * shape(x, b.x) * Math.cos(age * 27) * Math.exp(-age * 7.5) : 0;
}
function drum(g, s) {
  const depth = x => drawn(s, x);
  const half = x => RY * Math.sqrt(Math.max(0, 1 - Math.pow((x - CX) / RX, 2)));
  const xs = []; for (let i = 0; i <= 36; i++) xs.push(CX - RX * Math.cos(i / 36 * Math.PI));
  if (s.press) xs.push(s.press.x), xs.sort((a, c) => a - c);
  const at = (x, f) => Y0 + f * half(x) + depth(x) * (f < 0 ? 1 + f * .55 : 1);
  // The shell, its cords and its two brass lugs.
  g.beginPath(); g.moveTo(CX - RX - 7, Y0); g.lineTo(CX - RX + 6, 700); g.ellipse(CX, 700, RX - 6, RY, 0, Math.PI, 0, true); g.lineTo(CX + RX + 7, Y0); g.ellipse(CX, Y0, RX + 7, RY + 5, 0, 0, Math.PI, false);
  const wood = g.createLinearGradient(CX - RX, 0, CX + RX, 0); wood.addColorStop(0, "#1c0a14"); wood.addColorStop(.3, "#73282f"); wood.addColorStop(.55, "#a3423a"); wood.addColorStop(1, "#22091a"); g.fillStyle = wood; g.fill();
  g.strokeStyle = "#e8b86a77"; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, x = CX + Math.cos(a) * (RX - 1), y = i % 2 ? 696 + Math.sin(a) * RY : Y0 + 10 + Math.sin(a) * RY; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  // The mouth of the drum, dark inside, seen when the skin goes down into it.
  g.beginPath(); g.ellipse(CX, Y0, RX, RY, 0, 0, TAU); g.fillStyle = "#12050d"; g.fill();
  // The skin itself: its back edge, its front edge, and everything stretched between.
  g.beginPath();
  xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1)));
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], at(xs[i], 1));
  g.closePath();
  const low = s.press ? s.press.d : 0, hide = g.createLinearGradient(0, Y0 - RY, 0, Y0 + RY + DIP * low); hide.addColorStop(0, "#6d4440"); hide.addColorStop(.35, "#b08568"); hide.addColorStop(.75, "#d8b48a"); hide.addColorStop(1, "#8a5c4c"); g.fillStyle = hide; g.fill();
  g.save(); g.clip();
  if (s.press) glow(g, s.press.x, at(s.press.x, 0), 120, "#3a0416", .75 * s.press.d, false);
  g.strokeStyle = "#fff0d455"; g.lineWidth = 1.1;
  // Straight threads on a flat skin, so any bend is a slope.
  for (const f of [-.66, -.33, 0, .33, .66]) { g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, f)) : g.moveTo(x, at(x, f))); g.stroke(); }
  for (let x = CX - RX + 30; x < CX + RX; x += 30) { g.beginPath(); g.moveTo(x, at(x, -1)); g.lineTo(x, at(x, 0)); g.lineTo(x, at(x, 1)); g.stroke(); }
  g.restore();
  g.lineCap = g.lineJoin = "round";
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, 1)) : g.moveTo(x, at(x, 1))); g.strokeStyle = "#e8b86a"; g.lineWidth = 6; g.stroke();
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1))); g.strokeStyle = "#e8b86a99"; g.lineWidth = 4; g.stroke();
  for (const side of [-1, 1]) { disc(g, CX + side * (RX + 2), Y0, 10, "#8a5a24"); disc(g, CX + side * (RX + 2), Y0, 6.5, "#ffd88a"); }
}
function bell(g, s, q, next) {
  const age = s.t - q.rung, swing = age < 1.2 ? Math.sin(age * 16) * Math.exp(-age * 3.5) * .55 * q.swing : Math.sin(s.real * 1.3 + q.tx) * .04;
  const x = q.x, y = Y0 - q.h, r = BELL;
  g.strokeStyle = q.lit ? "#ffdc9a44" : "#8a7aa833"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, 92); g.lineTo(x, y - r); g.stroke();
  g.save(); g.translate(x, y - r); g.rotate(swing); g.translate(0, r);
  if (q.lit) glow(g, 0, 2, r * (next ? 3.4 : 2.4), next ? "#fff0b0" : "#ffb83a", next ? .95 : .5);
  if (age < .3) glow(g, 0, 0, r * 3, "#fff0c0", 1 - age / .3);
  g.beginPath(); g.moveTo(-r * 1.08, r * .62); g.quadraticCurveTo(-r * .7, r * .45, -r * .68, -r * .25); g.bezierCurveTo(-r * .66, -r * 1.2, r * .66, -r * 1.2, r * .68, -r * .25); g.quadraticCurveTo(r * .7, r * .45, r * 1.08, r * .62); g.closePath();
  const brass = g.createLinearGradient(-r, 0, r, 0), c = q.lit ? ["#8a4a10", "#ffd45e", "#fff6cc", "#b86a18"] : ["#1f1830", "#4a3a66", "#6f5f92", "#2a2040"];
  brass.addColorStop(0, c[0]); brass.addColorStop(.38, c[1]); brass.addColorStop(.52, c[2]); brass.addColorStop(1, c[3]); g.fillStyle = brass; g.fill();
  g.beginPath(); g.ellipse(0, r * .62, r * 1.08, r * .26, 0, 0, TAU); g.fillStyle = q.lit ? "#6a3408" : "#140e22"; g.fill(); g.strokeStyle = c[1]; g.lineWidth = 1.6; g.stroke();
  disc(g, -swing * r * 1.4, r * .78, r * .2, c[2]); disc(g, 0, -r, r * .16, c[1]);
  g.restore();
  if (next) ring(g, x, y, r + 11 + 2 * Math.sin(s.real * 12), "#ffffff", 2.5);
}
function marble(g, s, m) {
  // A marble just flung rides the skin up rather than passing through it.
  const x = m.x, y = (m.air && m.vh > 0 ? Math.min(Y0 - m.h, Y0 + drawn(s, m.x)) : Y0 - m.h) - R, c = HUES[m.c];
  if (m.air) {
    glow(g, x, y, R * 2.8, c, .55);
    if (s.dark && m.last) { glow(g, x, y, R * 5, "#fff0c0", .7); ring(g, x, y, R + 7 + 2 * Math.sin(s.real * 16), "#ffffff", 2.5); }
    const speed = Math.hypot(m.vx, m.vh);
    if (speed > 60) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = c; g.lineCap = "round"; for (let i = 1; i <= 3; i++) { g.globalAlpha = .26 / i; g.lineWidth = R * (1.7 - i * .35); g.beginPath(); g.moveTo(x, y); g.lineTo(x - m.vx * .032 * i, y + m.vh * .032 * i); g.stroke(); } g.restore(); g.globalAlpha = 1; }
  } else if (m.spring > .25) glow(g, x, y, R * 3.4, "#9dfff0", m.spring);
  disc(g, x, y, R + 1.3, "#1a0a14cc"); disc(g, x, y, R, c); disc(g, x + R * .25, y + R * .3, R * .5, "#00000030"); disc(g, x - R * .34, y - R * .38, R * .3, "#ffffffdd");
}
// A pale fingertip shows the two things to do, and goes away once they are done.
function teach(g, s) {
  if (s.press || s.over) return;
  const first = !s.thrown, falling = !s.caught && s.marbles.some(m => m.air && m.vh < 0 && m.h < 260);
  if (!first && !falling) return;
  const p = (s.real * .8) % 1, x = first ? 130 : clamp(s.marbles.find(m => m.air && m.vh < 0)?.x ?? 200, 50, 350), y = Y0 + 8 + (first ? Math.min(1, p * 1.7) * 92 : 30);
  g.globalAlpha = first && p > .75 ? (1 - p) * 4 : .85;
  glow(g, x, y, 46, "#ffffff", .35); disc(g, x, y, 17, "#ffffff66"); ring(g, x, y, 17, "#ffffff", 2.5);
  if (first) for (let n = 1; n < 4; n++) disc(g, x, y - n * 24, 4, "#ffffff77");
  g.globalAlpha = 1;
}
