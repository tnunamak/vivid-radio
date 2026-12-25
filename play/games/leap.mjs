// Pull back and let go, in the air, as often as you can earn it. Time crawls while
// you aim but the dark below does not, so a slow choice is paid for in height.
import { Math } from "../kit/maths.mjs";
import { clamp, dist } from "../kit/run.mjs";
import { sky, glow, disc, ball, eyes, spikes, line } from "../kit/ink.mjs";
const G = 1050, PULL = 7.4, TOP = 1000, R = 15, HANG = 1.2;
// Each wall in a row since the last lantern gives a weaker leap, so walls save you but never carry you.
const launch = (i, tired = 0) => { let x = (i.sx - i.x) * PULL, y = (i.sy - i.y) * PULL; const v = Math.hypot(x, y); if (v > TOP) { x *= TOP / v; y *= TOP / v; } const k = Math.pow(.6, tired); return { x: x * k, y: y * k, v: Math.min(v, TOP) }; };
function grow(s) {
  while (s.made > s.cam.y - 500) {
    const h = -s.made, hard = Math.min(1, h / 14000); s.made -= s.r.in(92, 124) + hard * 34; const x = s.r.in(46, 354), kind = s.r() < .1 + hard * .16 && h > 900 ? "shell" : "puff";
    s.things.push({ kind, x, y: s.made, x0: x, r: kind === "shell" ? 19 : 18, sway: s.r() < .25 + hard * .5 ? s.r.in(20, 70) : 0, p: s.r() * 6 });
    if (h > 700 && s.r() < .16 + hard * .34) s.things.push({ kind: "thorn", x: s.r.in(40, 360), y: s.made - 56, x0: 0, r: 15, sway: 0, p: 0 });
    if (s.r() < .3) s.things.push({ kind: "pearl", x: s.r.in(40, 360), y: s.made - 40, x0: 0, r: 12, sway: 0, p: 0 });
  }
}
export default {
  id: "leap", name: "Leap", how: "Pull back and let go. Hit a lantern and you can leap again.", material: "glass", tip: "Every lantern gives your leap back. Never touch a wall and the chain keeps growing.", tint: "#e0567c",
  begin(s) { Object.assign(s, { x: 200, y: -40, vx: 0, vy: 0, ready: true, stuck: 0, chain: 0, dark: 330, things: [], made: -40, high: 0, extra: 0, aim: null, walls: 0, turn: 0, hang: 0, squash: 0, trail: [] }); s.floor = 0; s.cam.y = -s.H * .72; s.things.push({ kind: "puff", x: 200, y: -230, x0: 200, r: 20, sway: 0, p: 0 }); s.made = -230; grow(s); },
  step(s, i, dt) {
    if (i.pressed) s.aim = true;
    if (!i.down && !i.released) s.aim = null; const v = launch(i, Math.max(0, s.walls - 1)); s.pull = i.down && s.aim ? v : null;
    s.rate = i.down && s.aim && s.ready && !s.stuck && v.v > 30 ? .13 : 1;
    if (i.released) { if (s.aim && s.ready && v.v > 130) { s.vx = v.x; s.vy = v.y; s.ready = false; s.hang = 0; s.stuck = 0; s.floor = null; s.rate = 1; s.squash = 1; s.emit("leap", { x: s.x, y: s.y, vx: v.x, vy: v.y }); } s.aim = null; }
    const real = 1 / 120, climbed = -s.high / 10; if (s.high < -480) s.dark -= (46 + Math.min(74, climbed / 22)) * real; s.dark = Math.min(s.dark, s.cam.y + s.H + 210);
    // The ground holds until you have really left it, so the first tries are free.
    if (s.floor === null && s.high > -480 && s.vy > 0 && s.y > -R) { s.floor = 0; s.ready = true; s.stuck = 0; s.chain = 0; s.walls = 0; s.emit("wall", { x: s.x, y: s.y }); }
    if (s.floor !== null) { s.y = s.floor - R; s.vx = s.vy = 0; }
    else if (s.stuck) { s.y += 26 * dt; }
    else { s.vy += G * dt; if (s.hang > 0) { s.hang -= dt; s.vy = Math.min(s.vy, 30); } s.vx *= 1 - .25 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < R || s.x > s.W - R) { s.stuck = s.x < R ? -1 : 1; s.x = clamp(s.x, R, s.W - R); s.vx = s.vy = 0; if (s.chain > 2) s.emit("lost", { x: s.x, y: s.y, n: s.chain }); s.chain = 0; s.walls++; s.ready = true; s.emit("wall", { x: s.x, y: s.y }); } }
    s.squash *= Math.exp(-6 * dt); s.trail.push({ x: s.x, y: s.y }); if (s.trail.length > 26) s.trail.shift();
    for (const t of s.things) {
      if (t.sway) t.x = clamp(t.x0 + Math.sin(s.t * 1.3 + t.p) * t.sway, 26, 374);
      if (t.gone || s.stuck && t.kind !== "pearl" || dist(t, s) > t.r + R + (t.kind === "puff" ? 7 : t.kind === "pearl" ? 10 : -2)) continue;
      if (t.kind === "pearl") { t.gone = true; s.extra += 5; s.emit("pearl", { x: t.x, y: t.y }); continue; }
      if (t.kind === "thorn") { if (s.t < (s.hurt || 0)) continue; s.hurt = s.t + .7; const d = dist(t, s) || 1; s.vx = (s.x - t.x) / d * 420; s.vy = Math.max(180, (s.y - t.y) / d * 420); s.chain = 0; s.ready = true; s.stop = .1; s.emit("ouch", { x: t.x, y: t.y }); continue; }
      const speed = Math.hypot(s.vx, s.vy); if (t.kind === "shell" && speed < 520) { s.ready = true; const d = dist(t, s) || 1; s.vx = (s.x - t.x) / d * 340; s.vy = (s.y - t.y) / d * 340; s.x = t.x + (s.x - t.x) / d * (t.r + R + 1); s.y = t.y + (s.y - t.y) / d * (t.r + R + 1); s.emit("clank", { x: t.x, y: t.y }); continue; }
      t.gone = true; s.walls = 0; s.chain++; s.ready = true; const gain = s.chain * (t.kind === "shell" ? 6 : 2); s.extra += gain; s.vy = Math.min(s.vy * .35, -300); s.vx *= .6; s.stop = .045; s.hang = HANG * clamp(1 + s.high / 5000, 0, 1); /* low down there is time to look for the next one */ s.emit("pop", { x: t.x, y: t.y, n: s.chain, gain, shell: t.kind === "shell" });
    }
    s.things = s.things.filter(t => !t.gone && t.y < s.dark + 80); s.high = Math.min(s.high, s.y); s.score = Math.floor(-Math.min(0, s.high + 40) / 10) + s.extra;
    const to = Math.min(s.y - s.H * .56, s.cam.y); s.cam.y += (to - s.cam.y) * (1 - Math.exp(-7 * real)); grow(s);
    if (s.y > s.dark) { s.emit("sunk", { x: s.x, y: s.dark }); s.end("The dark caught you."); }
  },
  draw(g, s) {
    const h = Math.min(1, -s.high / 16000); sky(g, s, h > .5 ? "#1a1145" : "#5b2a6e", h > .5 ? "#3a1c66" : "#c44a70", h > .5 ? "#7a2f7d" : "#ffa36b");
    g.save(); g.translate(0, -s.cam.y * .25 % 380); for (let i = -1; i < 4; i++) for (const [x, y, r] of [[60, 80, 90], [330, 210, 120], [180, 320, 70]]) glow(g, x, i * 380 + y, r, "#ffe0a8", .16); g.restore();
    g.save(); g.translate(0, -s.cam.y);
    if (s.high > -900) { g.fillStyle = "#3a1440"; g.fillRect(-60, 0, 520, 500); }
    for (const t of s.things) {
      if (t.y < s.cam.y - 40) continue;
      if (t.kind === "pearl") { glow(g, t.x, t.y, 20, "#fff", .5); ball(g, t.x, t.y, 6, "#fff5e0"); }
      else if (t.kind === "thorn") { spikes(g, t.x, t.y, t.r, 9, "#2a0b30", s.t); disc(g, t.x, t.y, t.r * .6, "#ff4365"); }
      else { const b = Math.sin(s.real * 2 + t.p) * 2; glow(g, t.x, t.y + b, t.r * 2.6, t.kind === "shell" ? "#7fd4ff" : "#ffd36b", .6); ball(g, t.x, t.y + b, t.r, t.kind === "shell" ? "#4b8fd6" : "#ffc247"); if (t.kind === "shell") { g.beginPath(); g.arc(t.x, t.y + b, t.r + 3, 3.5, 5.9); g.strokeStyle = "#d8f1ff"; g.lineWidth = 4; g.stroke(); } eyes(g, t.x, t.y + b, t.r, s.x - t.x, s.y - t.y); }
    }
    const p = s.pull; if (p && s.ready && p.v > 60) { let x = s.x, y = s.y, vx = p.x, vy = p.y; for (let n = 0; n < 16; n++) { for (let q = 0; q < 4; q++) { vy += G / 90; x += vx / 90; y += vy / 90; } if (x < R || x > 400 - R) break; g.globalAlpha = .9 - n * .05; disc(g, x, y, 5 - n * .22, "#fff"); } g.globalAlpha = 1; line(g, [{ x: s.x, y: s.y }, { x: s.x - p.x / PULL * .5, y: s.y - p.y / PULL * .5 }], "#ffffff70", 4); }
    s.trail.forEach((q, n) => { g.globalAlpha = n / 26 * .35; disc(g, q.x, q.y, n / 26 * R * .9, s.chain > 2 ? "#fff3a8" : "#ffd9e4"); }); g.globalAlpha = 1;
    const a = Math.atan2(s.vy, s.vx), q = 1 + clamp(Math.hypot(s.vx, s.vy) / 2600, 0, .35); glow(g, s.x, s.y, 46, s.ready ? "#fff" : "#7a4a78", s.ready ? .7 : .3); g.save(); g.translate(s.x, s.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a); ball(g, 0, 0, R, s.ready ? "#fff4ee" : "#c79ab8"); eyes(g, 0, -1, R, s.vx, s.vy, { shut: !s.ready && s.vy > 500 }); g.restore();
    g.beginPath(); g.moveTo(-60, s.dark + 700); for (let x = -60; x <= 460; x += 20) g.lineTo(x, s.dark + Math.sin(x * .03 + s.real * 3) * 7); g.lineTo(460, s.dark + 700); g.fillStyle = "#12061f"; g.fill(); line(g, Array.from({ length: 27 }, (_, n) => ({ x: n * 20 - 60, y: s.dark + Math.sin((n * 20 - 60) * .03 + s.real * 3) * 7 })), "#ff5d8f", 4);
    g.restore();
  },
  fx: {
    leap(k, e) { k.sound("swish", Math.hypot(e.vx, e.vy) / TOP); k.burst(e.x, e.y, "#fff", { n: 8, dir: Math.atan2(-e.vy, -e.vx), wide: .9, speed: 260, size: 4 }); k.buzz(8); },
    pop(k, e) { k.sound("note", Math.min(14, e.n), .22); k.sound("snap", .6); k.burst(e.x, e.y, e.shell ? "#9fdcff" : "#ffd36b", { n: 14, speed: 300 }); k.ring(e.x, e.y, 60, "#fff"); if (e.n > 1) k.say(e.x, e.y - 14, "×" + e.n, e.n > 5 ? "#fff06a" : "#fff", 20 + Math.min(20, e.n * 2)); k.shake(3 + Math.min(6, e.n)); k.buzz(12); },
    pearl(k, e) { k.sound("pluck", 9); k.burst(e.x, e.y, "#fff", { n: 5, speed: 120, size: 3 }); }, wall(k, e) { k.sound("tick", .1); k.burst(e.x, e.y, "#ffd9e4", { n: 5, speed: 90, size: 3 }); }, clank(k, e) { k.sound("thud", .4); k.shake(4); k.say(e.x, e.y - 20, "Faster!", "#d8f1ff", 18); },
    lost(k, e) { k.say(e.x, e.y - 20, "Chain " + e.n, "#ffd9e4", 18); }, ouch(k, e) { k.sound("bad"); k.shake(12); k.flash("#ff4365", .3); k.burst(e.x, e.y, "#ff4365"); k.buzz(50); }, sunk(k, e) { k.sound("bad"); k.shake(14); k.burst(e.x, e.y, "#ff5d8f", { n: 26, speed: 320, dir: -1.57, wide: 1.6, pull: 500 }); k.buzz(80); },
  },
  bot(s, m) {
    // Aims for the best lantern it can truly reach, then lets the curve do the rest.
    if (m.go > 0) { m.go--; const e = m.go < 8 ? 1 : .4 + .6 * (1 - m.go / m.n); return { down: m.go > 0, x: 200 - m.v.x * e / PULL, y: 400 - m.v.y * e / PULL }; }
    if (!s.ready || (m.rest = (m.rest || 0) - 1) > 0 || !s.stuck && s.floor === null && s.vy < -120 * m.skill) return { down: false, x: 200, y: 400 };
    let best = null; for (const t of s.things) { if (t.kind !== "puff" && t.kind !== "shell") continue; const up = s.y - t.y; if (up < 20 || up > 430) continue; for (const T of [.3, .42, .55]) { const vx = (t.x - s.x) / T, vy = (t.y - s.y) / T - G * T / 2; if (Math.hypot(vx, vy) > TOP * .98) continue; let bad = 0; for (const h of s.things) if (h.kind === "thorn") for (let q = .05; q < T; q += .04) if (Math.hypot(s.x + vx * q - h.x, s.y + vy * q + G * q * q / 2 - h.y) < 34) bad = 1; const v = up - T * 160 - bad * 600 * m.skill - (t.kind === "shell" ? 80 : 0); if (!best || v > best.v) best = { v, x: vx, y: vy }; } }
    const off = (1 - m.skill) * 200; m.v = best && best.v > -200 ? { x: best.x + (m.r() - .5) * off, y: best.y + (m.r() - .5) * off } : { x: (s.stuck ? -s.stuck : s.x < 200 ? -1 : 1) * 460, y: -860 }; m.n = m.go = Math.round(20 + (1 - m.skill) * 40); m.rest = Math.round((1 - m.skill) * 26); return { down: true, x: 200, y: 400 };
  },
};
