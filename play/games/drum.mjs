// A drum skin seen from the near side, with glass marbles on it and brass bells above. Press
// and the skin sinks, the marbles run into the hollow; lift and it flings them back up. Press
// off the middle and they fly across it. A bell pays for every marble in the air when it rings,
// and every throw that leaves before the last one lands raises what it pays.
import { clamp, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, sky, text } from "../kit/ink.mjs";

// The skin is a circle of this radius lying flat; z runs toward the player, h is up.
const RAD = 176, CX = 200, CY = 586, TILT = .6, DIP = 86, MARBLE = 9.5, BELL = 23;
const sx = x => CX + x, sy = (z, h) => CY + z * TILT - h;
const HUES = ["#4fe3ff", "#ff6fae", "#b8ff5c", "#ffb03a", "#b48cff"];

// How far into the hollow a place is, 1 under the finger, nothing at the rim.
function hollow(p, x, z) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .01) return 1;
  const ux = dx / d, uz = dz / d, b = p.x * ux + p.z * uz, reach = -b + Math.sqrt(Math.max(0, b * b + RAD * RAD - p.x * p.x - p.z * p.z));
  const f = clamp(1 - d / Math.max(1, reach), 0, 1); return f * Math.sqrt(f);
}
const ground = (s, x, z) => s.press ? -DIP * s.press.d * hollow(s.press, x, z) : 0;
const depthAfter = (s, held) => Math.min(1, .16 + held / s.k.draw);
// The throw a marble gets from where it lies.
function fling(s, p, x, z) {
  const f = hollow(p, x, z), d = p.d, up = (s.k.lift * (.14 + .86 * d)) * (.5 + .5 * Math.sqrt(f));
  return { vx: -p.x * s.k.sling + (p.x - x) * 1.1 * d, vz: -p.z * s.k.sling + (p.z - z) * 1.1 * d, vh: up };
}

function hangOne(s, q) {
  // Never straight over the middle, where a thumb that does not aim would send everything.
  for (let tries = 0; tries < 60; tries++) {
    const a = s.r() * TAU, far = s.r.in(70, 128), x = Math.round(Math.cos(a) * far), z = Math.round(Math.sin(a) * far * .62), h = Math.round(s.r.in(s.round ? 110 : 100, Math.min(280, 205 + s.round * 22)));
    if (Math.abs(x) < 58 || s.bells.some(b => b !== q && (Math.hypot(b.tx - x, b.tz - z) < 70 || Math.abs(sx(b.tx) - sx(x)) < 46 && Math.abs(sy(b.tz, b.th) - sy(z, h)) < 52))) continue;
    q.tx = x; q.tz = z; q.th = h; return;
  }
}
function hang(s) {
  const n = Math.min(5, 3 + Math.floor(s.round / 2));
  const old = s.bells; s.bells = [];
  for (let i = 0; i < n; i++) {
    const q = old[i] ?? { tx: 0, tz: 0, th: 0, x: 0, z: 0, h: 460 };
    Object.assign(q, { lit: true, rest: s.t + .5, rung: -9, swing: 0 }); s.bells.push(q);
  }
  for (const q of s.bells) hangOne(s, q);
  if (!s.round) { const [a, b, c] = s.bells; Object.assign(a, { tx: -78, tz: -36, th: 148 }); Object.assign(b, { tx: 86, tz: 40, th: 190 }); Object.assign(c, { tx: 62, tz: -62, th: 236 }); for (const q of s.bells) Object.assign(q, { x: q.tx, z: q.tz, h: q.th, rest: 0 }); }
}
function addMarble(s, x, z, h) { s.marbles.push({ x, z, h, vx: 0, vz: 0, vh: 0, air: h > 2, up: false, c: s.made++ % HUES.length }); }
const airborne = s => s.marbles.reduce((n, m) => n + (m.air && (m.h > 14 || m.vh > 90) ? 1 : 0), 0);

export default {
  id: "drum", name: "Drumskin", how: "Press the skin, then lift. Press one side to throw to the other.", tip: "Throw again before the last marble lands. Every bell pays more.", tint: "#2a1a3c",
  music: { root: 0, bpm: 104 }, bloom: .4, cover: .44, demo: 1, unseen: ["k", "made", "boom"],
  tune: { gravity: [760, 450, 1100], lift: [760, 560, 940], sling: [1.2, .5, 1.9], draw: [.62, .3, 1.2], drain: [.023, .01, .08] },
  begin(s) {
    Object.assign(s, { marbles: [], bells: [], made: 0, round: 0, press: null, boom: null, mult: 1, meter: 1, heat: .2, up: 0, best: 0 });
    hang(s);
    for (let i = 0; i < 10; i++) addMarble(s, tenth(Math.cos(i * 2.4) * (18 + i * 9)), tenth(Math.sin(i * 2.4) * (18 + i * 8)), 0);
  },
  step(s, i, dt) {
    if (i.pressed) {
      let x = i.x - CX, z = (i.y - CY) / TILT; const d = Math.hypot(x, z), k = d > RAD * .86 ? RAD * .86 / d : 1;
      s.press = { x: tenth(x * k), z: tenth(z * k), d: depthAfter(s, 0), held: 0, mark: 0 }; s.emit("press", { x: s.press.x, z: s.press.z });
    }
    if (s.press && i.down) {
      const p = s.press; let x = i.x - CX, z = (i.y - CY) / TILT; const d = Math.hypot(x, z), k = d > RAD * .86 ? RAD * .86 / d : 1;
      p.x = tenth(x * k); p.z = tenth(z * k); p.held += dt; p.d = depthAfter(s, p.held);
      const mark = Math.floor(p.d * 3); if (mark > p.mark) { p.mark = mark; s.emit("creak", { x: p.x, z: p.z, n: mark }); }
    }
    if (s.press && !i.down) {
      const p = s.press, flying = s.marbles.reduce((n, m) => n + (m.air && m.h > 55 ? 1 : 0), 0);
      let thrown = 0, again = 0;
      for (const m of s.marbles) {
        if (m.air && m.h > ground(s, m.x, m.z) + 16) continue;
        const v = fling(s, p, m.x, m.z), wild = 10 * p.d;
        m.vx = v.vx + s.r.in(-wild, wild); m.vz = v.vz + s.r.in(-wild, wild); m.vh = v.vh; m.h = ground(s, m.x, m.z); m.air = true; thrown++; if (m.up) again++; m.up = p.d > .3;
      }
      // Sent one back up while others were still high: the juggle goes on.
      if (again && flying && p.d > .3) { s.mult = Math.min(6, s.mult + 1); s.emit("juggle", { n: s.mult }); }
      s.boom = { x: p.x, z: p.z, d: p.d, t: s.t }; s.emit("throw", { x: p.x, z: p.z, d: p.d, n: thrown }); s.press = null;
    }
    // Skin and marbles.
    const g = s.k.gravity, list = s.marbles;
    for (let n = list.length - 1; n >= 0; n--) {
      const m = list[n];
      if (m.air) {
        m.vh -= g * dt; m.x += m.vx * dt; m.z += m.vz * dt; m.h += m.vh * dt;
        const floor = ground(s, m.x, m.z), out = Math.hypot(m.x, m.z) > RAD - MARBLE * .5;
        if (m.vh < 0 && m.h <= floor) {
          if (out) { if (m.h < -4) { list.splice(n, 1); s.emit("lost", { x: m.x, z: m.z }); } continue; }
          const hit = -m.vh;
          m.h = floor;
          // A hollow catches. A flat skin bounces.
          if (s.press || hit < 130) { m.air = false; m.vh = 0; m.vx *= .25; m.vz *= .25; if (s.press && hit > 130) s.emit("catch", { x: m.x, z: m.z, v: hit }); }
          else { m.vh = hit * .42; m.vx *= .72; m.vz *= .72; s.emit("bounce", { x: m.x, z: m.z, v: hit }); }
        }
      } else {
        if (s.press) {
          // Downhill is towards the finger.
          const dx = s.press.x - m.x, dz = s.press.z - m.z, d = Math.hypot(dx, dz) || 1, pull = 760 * s.press.d * (.35 + hollow(s.press, m.x, m.z)) * Math.min(1, d / 14);
          m.vx += dx / d * pull * dt; m.vz += dz / d * pull * dt;
        }
        const slow = Math.exp(-(s.press ? 4 : 2.2) * dt); m.vx *= slow; m.vz *= slow; m.x += m.vx * dt; m.z += m.vz * dt; m.h = ground(s, m.x, m.z);
        const far = Math.hypot(m.x, m.z), lip = RAD - MARBLE - 3;
        if (far > lip) { const nx = m.x / far, nz = m.z / far, v = m.vx * nx + m.vz * nz; m.x = nx * lip; m.z = nz * lip; if (v > 0) { m.vx -= 1.5 * v * nx; m.vz -= 1.5 * v * nz; } }
      }
    }
    // Marbles on the skin keep their elbows out.
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const m = list[a], o = list[b]; if (m.air || o.air) continue;
      const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz), want = MARBLE * 1.9;
      if (d < want) { const k = (want - d) / 2 / (d || 1), px = (d ? dx : 1) * k, pz = (d ? dz : 0) * k; m.x -= px; m.z -= pz; o.x += px; o.z += pz; }
    }
    s.up = airborne(s); if (s.up > s.best) s.best = s.up;
    if (!list.some(m => m.air)) { for (const m of list) m.up = false; if (s.mult > 1) { s.mult = 1; s.emit("settle"); } }
    for (const q of s.bells) {
      q.x += (q.tx - q.x) * Math.min(1, dt * 4); q.z += (q.tz - q.z) * Math.min(1, dt * 4); q.h += (q.th - q.h) * Math.min(1, dt * 4);
      // A bell still waiting comes slowly down to meet you.
      if (q.lit && s.woke) q.th = Math.max(104, q.th - dt * 1.4);
      if (s.t < q.rest) continue;
      const m = list.find(m => m.air && Math.hypot(m.x - q.x, (m.z - q.z) * .8, m.h - q.h) < BELL + MARBLE + 7); if (!m) continue;
      // A bell already rung only clunks until the whole set has been rung.
      const lit = q.lit, gain = lit ? Math.max(1, s.up) * s.mult * 2 : 0;
      s.score += gain; q.lit = false; q.rest = s.t + 1.1; q.rung = s.t; q.swing = clamp(m.vx / 200 || .5, -1, 1);
      // The marble comes off the brass.
      m.vh = Math.abs(m.vh) * .35 + 60; m.vx *= .7; m.vz *= .7;
      s.emit("bell", { x: q.x, z: q.z, h: q.h, gain, up: s.up, lit, note: Math.round(q.h / 26) });
      if (s.bells.every(b => !b.lit)) {
        s.round++; s.meter = Math.min(1, s.meter + .4);
        const bonus = 40 * s.round * s.mult; s.score += bonus;
        const more = Math.min(2, 14 - list.length); for (let n = 0; n < more; n++) addMarble(s, s.r.in(-50, 50), s.r.in(-40, 40), 300 + n * 40);
        s.emit("chime", { bonus, more, round: s.round + 1, bells: s.bells.map(b => ({ x: b.x, z: b.z, h: b.h })) }); hang(s); break;
      }
    }
    s.meter -= dt * s.k.drain * (1 + Math.min(1.8, s.round * .1));
    if (!list.length) s.end("Every marble went over the rim.");
    else if (s.meter <= 0) { s.meter = 0; s.end("The lamps went out before the bells were done."); }
    s.note = list.length + " marbles" + (s.mult > 1 ? "  ·  juggle ×" + s.mult : "");
    s.heat = clamp(.15 + s.up * .04 + s.mult * .09, 0, 1);
  },
  draw(g, s) {
    sky(g, s, "#090714", "#140d28", "#231338", "#12091c");
    glow(g, 200, 330, 300, "#4a2a6a", .45);
    for (let i = 0; i < 46; i++) { g.globalAlpha = .1 + .12 * Math.sin(s.real * 1.1 + i * 2.4); disc(g, (i * 97.3) % 400, 100 + (i * i * 13.7) % 380, i % 6 ? 1 : 1.8, "#ffe6c0"); }
    g.globalAlpha = 1;
    drum(g, s);
    // Shadows first: they are how height is read.
    for (const q of s.bells) { const y = sy(q.z, ground(s, q.x, q.z)); g.beginPath(); g.ellipse(sx(q.x), y, BELL * 1.05, BELL * TILT, 0, 0, TAU); g.strokeStyle = q.lit ? "#ffd46a99" : "#00000055"; g.lineWidth = q.lit ? 1.8 : 1.2; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); }
    for (const m of s.marbles) {
      const floor = ground(s, m.x, m.z), high = Math.max(0, m.h - floor), k = 1 / (1 + high / 180);
      if (high > 50) { g.strokeStyle = HUES[m.c]; g.globalAlpha = .22; g.lineWidth = 1; g.beginPath(); g.moveTo(sx(m.x), sy(m.z, floor) + 3); g.lineTo(sx(m.x), sy(m.z, m.h)); g.stroke(); }
      g.globalAlpha = .6 * k + .2; g.beginPath(); g.ellipse(sx(m.x), sy(m.z, floor) + 3, MARBLE * (.55 + .55 * k), MARBLE * TILT * (.55 + .55 * k), 0, 0, TAU); g.fillStyle = "#140508"; g.fill(); g.globalAlpha = 1;
    }
    if (s.press && !s.over) aim(g, s);
    const things = [...s.bells.map(q => ({ z: q.z, q })), ...s.marbles.map(m => ({ z: m.z, m }))].sort((a, b) => a.z - b.z);
    for (const t of things) t.q ? bell(g, s, t.q) : marble(g, s, t.m);
    if (s.press) { const p = s.press, y = sy(p.z, -DIP * p.d); ring(g, sx(p.x), y, 30 - p.d * 8, "#ffe9c844", 2); g.beginPath(); g.arc(sx(p.x), y, 36, -Math.PI / 2, -Math.PI / 2 + TAU * p.d); g.strokeStyle = p.d >= 1 ? "#ffffff" : "#ffc46a"; g.lineWidth = 4; g.stroke(); }
    if (s.up > 1) { g.globalAlpha = .9; text(g, String(s.up * s.mult), 200, 124, 38, "#fff0cc", "center", 900); g.globalAlpha = .7; text(g, s.up + " in the air" + (s.mult > 1 ? " × " + s.mult : ""), 200, 150, 13, "#fff0cc"); g.globalAlpha = 1; }
  },
  fx: {
    press(k, e) { k.sound("thud", .08); k.ring(sx(e.x), sy(e.z, 0), 36, "#ffe2b8", 2, .25); k.buzz(5); },
    creak(k, e) { k.sound("pluck", e.n * 2 - 5, .07 + e.n * .02); k.buzz(4 + e.n * 3); },
    throw(k, e) {
      k.sound("thud", .25 + e.d * .7); k.sound("swish", e.d);
      k.ring(sx(e.x), sy(e.z, 0), 50 + e.d * 90, "#ffe2b8", 2 + e.d * 4, .35); k.burst(sx(e.x), sy(e.z, 0), "#ffd9a0", { n: Math.round(5 + e.d * 16), speed: 90 + e.d * 210, size: 3, pull: 500, life: .45, dir: -Math.PI / 2, wide: 2.4 });
      k.shake(e.d * 5); k.buzz(10 + e.d * 25);
    },
    juggle(k, e) { k.sound("drop", 4 + e.n * 2, .15); k.say(200, 232, "juggle ×" + e.n, "#b8ff9a", 16 + e.n * 2); },
    catch(k, e) { k.sound("tick", .07); k.ring(sx(e.x), sy(e.z, -20), 16, "#bfe8ff", 2, .22); },
    bounce(k, e) { k.sound("pluck", -8 + Math.round(e.v / 90), .05); },
    settle(k) { k.sound("tick", .05); },
    bell(k, e) {
      const x = sx(e.x), y = sy(e.z, e.h);
      if (!e.lit) { k.sound("note", e.note - 5, .05, .2); k.ring(x, y, 30, "#8a7aa8", 2, .25); return; }
      k.sound("note", e.note, .17 + Math.min(.12, e.gain / 200), .7); k.sound("note", e.note + 5, .08, .5);
      k.say(x, y - 30, "+" + e.gain, "#ffe58a", clamp(16 + e.gain / 3, 16, 42));
      k.burst(x, y, "#ffd45e", { n: 8 + Math.min(20, e.up * 2), speed: 180, size: 4, pull: 260, life: .6 });
      k.ring(x, y, 34 + Math.min(70, e.gain), "#fff0c0", 3, .4); if (e.gain >= 40) { k.shake(6); k.flash("#ffd890", .16); } k.buzz(12);
    },
    chime(k, e) {
      k.sound("chord", [5, 7, 9, 10, 12, 14, 17], .1, .07);
      for (const q of e.bells) { k.burst(sx(q.x), sy(q.z, q.h), "#fff0b0", { n: 14, speed: 250, size: 4 }); k.ring(sx(q.x), sy(q.z, q.h), 70, "#ffe27a", 4, .6); }
      k.say(200, 250, "ALL RUNG  +" + e.bonus, "#ffffff", 30); if (e.more > 0) k.say(200, 290, "+" + e.more + " marbles", "#8fe8ff", 18); k.flash("#ffe0a0", .2); k.shake(6); k.buzz(20, 40, 30);
    },
    lost(k, e) { const x = sx(e.x), y = sy(e.z, 0); k.sound("bad"); k.burst(x, y, "#ff7a6a", { n: 14, speed: 150, size: 4, pull: 600 }); k.say(clamp(x, 50, 350), y - 16, "lost", "#ff9a8a", 18); k.shake(5); k.buzz(40); },
  },
  // Press somewhere on the skin for a while and let go, or wait.
  moves(s, input, r) {
    const list = [{ path: [[.08, null, null]], lift: true }, { path: [[.22, null, null]], lift: true }, { path: [[.45, null, null]], lift: true }];
    const spots = [[0, 0]]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; spots.push([Math.cos(a) * 62, Math.sin(a) * 62], [Math.cos(a + .39) * 128, Math.sin(a + .39) * 128]); }
    for (let n = 0; n < spots.length; n++) { const [x, z] = spots[n], hold = [.04, .16, .3, .48][(n + r.int(4)) % 4]; list.push({ path: [[0, CX + x, CY + z * TILT], [hold, CX + x, CY + z * TILT]], lift: true }); }
    return list;
  },
  worth(s) {
    // A bell that something already in flight will reach is as good as half rung.
    let coming = 0;
    for (const q of s.bells) {
      if (!q.lit) continue;
      const hit = s.marbles.some(m => {
        if (!m.air) return false;
        for (let t = .05; t < 1.3; t += .05) if (Math.hypot(m.x + m.vx * t - q.x, (m.z + m.vz * t - q.z) * .8, m.h + m.vh * t - s.k.gravity * t * t / 2 - q.h) < BELL + MARBLE) return true;
        return false;
      });
      coming += hit ? 1 : 0;
    }
    return s.marbles.length * 25 + s.meter * 120 + s.round * 60 + coming * (15 + s.up * s.mult * .7) - s.bells.reduce((n, b) => n + (b.lit ? 20 : 0), 0);
  },
  tricks: {
    "hold in the middle": (s, m) => ({ down: m.n % 130 < 90, x: CX, y: CY }), "tap the middle": (s, m) => ({ down: m.n % 90 < 6, x: CX, y: CY }),
    "round the rim": (s, m) => { const a = Math.floor(m.n / 110) * 2.2; return { down: m.n % 110 < 70, x: CX + 110 * Math.cos(a), y: CY + 66 * Math.sin(a) }; },
    "side to side": (s, m) => ({ down: m.n % 110 < 60, x: CX + (Math.floor(m.n / 110) % 2 ? 90 : -90), y: CY }),
    "quick side taps": (s, m) => ({ down: m.n % 50 < 10, x: CX + (Math.floor(m.n / 50) % 2 ? 90 : -90), y: CY }),
  },
};

// Where the marble lying under the finger would go if it lifted now.
function aim(g, s) {
  const p = s.press, v = fling(s, p, p.x, p.z); let x = p.x, z = p.z, h = -DIP * p.d, vh = v.vh;
  for (let i = 1; i < 90; i++) {
    const dt = .03; vh -= s.k.gravity * dt; x += v.vx * dt; z += v.vz * dt; h += vh * dt;
    if (vh < 0 && h <= 0) break;
    if (i % 2) continue;
    g.globalAlpha = Math.max(.15, .9 - i / 110); disc(g, sx(x), sy(z, h), 2.6, "#fff3d0"); g.globalAlpha *= .45; disc(g, sx(x), sy(z, 0), 1.8, "#1a0608");
  }
  g.globalAlpha = .8; g.beginPath(); g.ellipse(sx(x), sy(z, 0), 12, 12 * TILT, 0, 0, TAU); g.strokeStyle = Math.hypot(x, z) > RAD - MARBLE ? "#ff5a48" : "#fff3d0"; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
}
function drum(g, s) {
  const b = s.boom, age = b ? s.t - b.t : 9;
  // The skin springs past flat and rings down.
  const height = (x, z) => {
    let h = ground(s, x, z);
    if (age < .9 && !s.press) { const d = Math.hypot(x - b.x, z - b.z); h += DIP * .55 * b.d * hollow(b, x, z) * -Math.cos(age * 26) * Math.exp(-age * 7) + 5 * b.d * Math.sin(d * .09 - age * 24) * Math.exp(-age * 4) * clamp((RAD - Math.hypot(x, z)) / 40, 0, 1) * clamp(age * 500 - d, 0, 1); }
    return h;
  };
  const at = (r, a) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; return [sx(x), sy(z, height(x, z))]; };
  // The shell, with its cords.
  g.beginPath(); g.moveTo(CX - RAD - 9, CY); g.lineTo(CX - RAD - 2, CY + 66); g.ellipse(CX, CY + 66, RAD + 2, (RAD + 2) * TILT, 0, Math.PI, 0, true); g.lineTo(CX + RAD + 9, CY); g.ellipse(CX, CY, RAD + 9, (RAD + 9) * TILT, 0, 0, Math.PI, false);
  const wood = g.createLinearGradient(CX - RAD, 0, CX + RAD, 0); wood.addColorStop(0, "#1c0a14"); wood.addColorStop(.3, "#7a2b30"); wood.addColorStop(.55, "#a8443a"); wood.addColorStop(1, "#22091a"); g.fillStyle = wood; g.fill();
  g.strokeStyle = "#e8b86a88"; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI, x = CX + Math.cos(a) * (RAD + 7), y = CY + Math.sin(a) * (RAD + 7) * TILT + (i % 2 ? 58 : 8); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  // The skin.
  g.beginPath(); g.ellipse(CX, CY, RAD, RAD * TILT, 0, 0, TAU);
  const hide = g.createRadialGradient(CX - 40, CY - 50, 20, CX, CY, RAD * 1.1); hide.addColorStop(0, "#c9a57e"); hide.addColorStop(.65, "#9a6c52"); hide.addColorStop(1, "#5e3836"); g.fillStyle = hide; g.fill();
  g.save(); g.beginPath(); g.ellipse(CX, CY, RAD, RAD * TILT + 1, 0, 0, TAU); g.clip();
  if (s.press) {
    const p = s.press, y = sy(p.z, -DIP * p.d);
    const dark = g.createRadialGradient(sx(p.x), y, 2, sx(p.x), y - 8, 130); dark.addColorStop(0, "rgba(30,4,16," + (.35 + .6 * p.d).toFixed(2) + ")"); dark.addColorStop(1, "rgba(70,20,30,0)"); g.fillStyle = dark; g.fillRect(0, 300, 400, 460);
  }
  // A stretched net shows every slope.
  g.strokeStyle = "#ffe4bc66"; g.lineWidth = 1.1;
  // Straight threads on a flat skin, so any bend is a slope.
  const run = (along) => { for (let u = -150; u <= 150; u += 30) { const half = Math.sqrt(RAD * RAD - u * u); g.beginPath(); for (let i = 0; i <= 22; i++) { const v = -half + i / 22 * half * 2, x = along ? v : u, z = along ? u : v, y = sy(z, height(x, z)); i ? g.lineTo(sx(x), y) : g.moveTo(sx(x), y); } g.stroke(); } };
  run(true); run(false);
  // Contour rings ride down into the hollow.
  if (s.press) {
    const p = s.press;
    for (const f of [.14, .32, .56, .82]) {
      g.beginPath();
      for (let i = 0; i <= 36; i++) {
        const a = i / 36 * TAU, ux = Math.cos(a), uz = Math.sin(a), along = p.x * ux + p.z * uz, reach = -along + Math.sqrt(Math.max(0, along * along + RAD * RAD - p.x * p.x - p.z * p.z)), d = reach * (1 - f ** (2 / 3)), x = p.x + ux * d, z = p.z + uz * d, y = sy(z, -DIP * p.d * f);
        i ? g.lineTo(sx(x), y) : g.moveTo(sx(x), y);
      }
      g.strokeStyle = "rgba(48,8,20," + (p.d * (.3 + f * .6)).toFixed(2) + ")"; g.lineWidth = 2 + f * 3 * p.d; g.stroke();
    }
  }
  g.restore();
  g.beginPath(); g.ellipse(CX, CY, RAD + 4.5, (RAD + 4.5) * TILT, 0, 0, TAU); g.strokeStyle = "#e8b86a"; g.lineWidth = 9; g.stroke();
  g.beginPath(); g.ellipse(CX, CY - 2, RAD + 3, (RAD + 3) * TILT, 0, 0, TAU); g.strokeStyle = "#fff0c8aa"; g.lineWidth = 1.6; g.stroke();
}
function bell(g, s, q) {
  const age = s.t - q.rung, swing = age < 1.2 ? Math.sin(age * 16) * Math.exp(-age * 3.5) * .5 * q.swing : Math.sin(s.real * 1.3 + q.tx) * .04;
  const x = sx(q.x), y = sy(q.z, q.h), r = BELL;
  g.strokeStyle = q.lit ? "#ffdc9a55" : "#8a7aa844"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, 92); g.lineTo(x, y - r); g.stroke();
  g.save(); g.translate(x, y - r); g.rotate(swing); g.translate(0, r);
  if (q.lit) glow(g, 0, 2, r * 2.6, "#ffb83a", .55 + .1 * Math.sin(s.real * 4 + q.tx));
  if (age < .3) glow(g, 0, 0, r * 3, "#fff0c0", 1 - age / .3);
  g.beginPath(); g.moveTo(-r * 1.08, r * .62); g.quadraticCurveTo(-r * .7, r * .45, -r * .68, -r * .25); g.bezierCurveTo(-r * .66, -r * 1.2, r * .66, -r * 1.2, r * .68, -r * .25); g.quadraticCurveTo(r * .7, r * .45, r * 1.08, r * .62); g.closePath();
  const brass = g.createLinearGradient(-r, 0, r, 0), c = q.lit ? ["#8a4a10", "#ffd45e", "#fff6cc", "#b86a18"] : ["#1f1830", "#5a4a78", "#8a7aa8", "#2a2040"];
  brass.addColorStop(0, c[0]); brass.addColorStop(.38, c[1]); brass.addColorStop(.52, c[2]); brass.addColorStop(1, c[3]); g.fillStyle = brass; g.fill();
  g.beginPath(); g.ellipse(0, r * .62, r * 1.08, r * .26, 0, 0, TAU); g.fillStyle = q.lit ? "#6a3408" : "#140e22"; g.fill(); g.strokeStyle = c[1]; g.lineWidth = 1.6; g.stroke();
  disc(g, -swing * r * 1.4, r * .78, r * .2, c[2]); disc(g, 0, -r * 1.0, r * .16, c[1]);
  g.restore();
}
function marble(g, s, m) {
  const high = Math.max(0, m.h - ground(s, m.x, m.z)), r = MARBLE * (1 + Math.min(.45, high / 500)), x = sx(m.x), y = sy(m.z, m.h) - MARBLE * .6, c = HUES[m.c];
  if (m.air && high > 10) {
    glow(g, x, y, r * 2.6, c, .55);
    const vy = m.vz * TILT - m.vh, speed = Math.hypot(m.vx, vy);
    if (speed > 60) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = c; g.lineCap = "round"; for (let i = 1; i <= 2; i++) { g.globalAlpha = .28 / i; g.lineWidth = r * (1.6 - i * .4); g.beginPath(); g.moveTo(x, y); g.lineTo(x - m.vx * .035 * i, y - vy * .035 * i); g.stroke(); } g.restore(); g.globalAlpha = 1; }
  }
  disc(g, x, y, r + 1.2, "#1a0a14cc"); disc(g, x, y, r, c); disc(g, x + r * .25, y + r * .3, r * .5, "#00000030"); disc(g, x - r * .34, y - r * .38, r * .3, "#ffffffdd");
}
