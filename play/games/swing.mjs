// Hold to grab the nearest star and swing, let go to fly. The line pulls you in while
// you hold, so a longer hold is a faster exit and a harder one to time.
import { clamp, dist } from "../kit/run.mjs";
import { sky, glow, disc, ball, eyes, spikes, ring, line } from "../kit/ink.mjs";
const G = 1250, REACH = 400, R = 15;
function grow(s) {
  while (s.made < s.x + 1300) {
    const hard = Math.min(1, s.made / 26000), y0 = s.lastY; s.made += s.r.in(230, 300) + hard * 70; s.lastY = clamp(y0 + s.r.in(-150, 150), 260, 640); s.stars.push({ x: s.made, y: s.lastY, id: s.next++ });
    if (s.made > 2200 && s.r() < .3 + hard * .4) s.thorns.push({ x: s.made + s.r.in(100, 150), y: s.lastY + (s.r() < .5 ? s.r.in(-190, -110) : s.r.in(250, 330)), r: 26 + hard * 12, w: s.r() * 6, m: s.r() < hard ? 50 : 0 });
    const n = 5, up = s.r() < .5; for (let q = 0; q < n; q++) s.pearls.push({ x: s.made + 60 + q * 34, y: s.lastY + (up ? 40 - Math.sin(q / (n - 1) * 3.14) * 130 : 210 + Math.sin(q / (n - 1) * 3.14) * 60) });
  }
}
const pick = s => { let best = null; for (const a of s.stars) { const dx = a.x - s.x, dy = a.y - s.y, d = Math.hypot(dx, dy); if (d > REACH || dx < -40 || dy > -40) continue; const v = Math.abs(dx - 130) + Math.abs(dy + 190) * .4; if (!best || v < best.v) best = { a, v }; } return best?.a; };
export default {
  id: "swing", name: "Slingstar", how: "Hold to swing. Let go to fly.", tip: "Let go while you are rising. The longer you hold, the faster you leave.", tint: "#3d6bff", zoom: .62,
  begin(s) { Object.assign(s, { x: 0, y: 330, vx: 330, vy: -120, star: null, rope: 0, stars: [], thorns: [], pearls: [], made: 120, lastY: 330, next: 1, dark: -1000, chain: 0, gems: 0, trail: [], far: 0, held: 0, again: 0 }); s.stars.push({ x: 150, y: 250, id: 0 }); s.made = 150; s.lastY = 300; grow(s); s.cam = { x: -180, y: -40, z: .62 }; },
  step(s, i, dt) {
    if (i.pressed) { s.want = true; s.emit("reach", {}); } if (!i.down) s.want = false;
    if (s.want && !s.star && s.t > s.again) { const a = pick(s); if (a) { s.star = a; s.rope = Math.max(110, dist(a, s)); s.held = 0; s.emit("grab", { x: a.x, y: a.y }); } }
    // Over the top of a star the line slips, so a swing always sends you on.
    if (s.star && s.y < s.star.y - 14) { s.want = false; s.slip = true; }
    if (s.star && (!i.down || s.slip)) { s.slip = false; const v = Math.hypot(s.vx, s.vy), up = Math.atan2(-s.vy, s.vx), clean = s.held > .12 && up > .35 && up < 1.1; if (clean) { s.chain++; const k = Math.min(1.16, 1.07 + s.chain * .01); if (v < 1150) { s.vx *= k; s.vy *= k; } } else { if (s.chain > 2) s.emit("lost", { x: s.x, y: s.y }); s.chain = 0; } if (clean) s.gems += Math.min(30, s.chain * 3); s.emit("free", { x: s.x, y: s.y, clean, n: s.chain, v }); s.star = null; s.again = s.t + .25; }
    s.vy += G * dt; const drag = Math.exp(-(.05 + Math.max(0, Math.hypot(s.vx, s.vy) - 820) * .0012) * dt); s.vx *= drag; s.vy *= drag; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.star) {
      s.held += dt; const a = s.star, dx = s.x - a.x, dy = s.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, was = s.rope; s.rope = s.rope > 165 ? Math.max(165, s.rope - 130 * dt) : s.rope;
      if (d > s.rope) { const out = s.vx * nx + s.vy * ny, full = Math.hypot(s.vx, s.vy); s.x = a.x + nx * s.rope; s.y = a.y + ny * s.rope; s.vx -= out * nx; s.vy -= out * ny; /* The line turns your speed instead of eating it. */ const left = Math.hypot(s.vx, s.vy); const k = Math.min(1.02, was / s.rope) * (left > 40 ? 1 + (full / left - 1) * .92 : 1); s.vx *= k; s.vy *= k; const now = Math.hypot(s.vx, s.vy); if (s.vx > 0 && now < 980) { const push = 1 + 520 * dt / Math.max(120, now); s.vx *= push; s.vy *= push; } }
    }
    for (const p of s.pearls) if (dist(p, s) < 40) { p.gone = true; s.gems++; s.emit("pearl", { x: p.x, y: p.y, n: s.gems }); }
    for (const t of s.thorns) { t.w += dt; if (t.m && !t.y0) t.y0 = t.y; if (t.m) t.y = t.y0 + Math.sin(t.w * 1.4) * t.m; if (!t.hit && dist(t, s) < t.r + R - 5) { t.hit = true; s.vx *= .38; s.vy = -420; s.star = null; s.want = false; s.chain = 0; s.stop = .07; s.emit("ouch", { x: s.x, y: s.y }); } }
    s.far = Math.max(s.far, s.x); s.score = Math.floor(s.far / 20) + s.gems; const edge = 300 + 420 * (1 - Math.exp(-s.t / 75)); s.dark = Math.max(s.dark + edge * dt, s.x - 700 - 500 * Math.exp(-s.t / 15)); if (s.x < s.dark) { s.emit("ouch", { x: s.x, y: s.y }); s.end("The dark caught up."); }
    // The fog throws you back. It costs speed, and speed is what keeps the dark away.
    if (s.y > 1080 && s.vy > 0) { s.y = 1080; s.vy = -1120; s.vx = Math.max(280, s.vx * .6); s.star = null; s.want = false; s.chain = 0; s.emit("fog", { x: s.x, y: 1080 }); } if (s.y < -260) { s.vy += 2600 * dt; }
    s.trail.push({ x: s.x, y: s.y }); if (s.trail.length > 46) s.trail.shift(); for (const k of ["stars", "thorns", "pearls"]) s[k] = s[k].filter(o => !o.gone && o.x > s.x - 760); grow(s);
    const e = 1 - Math.exp(-6 * dt), fit = s.H / s.cam.z; s.cam.x += (s.x - 190 + clamp(s.vx * .12, 0, 110) - s.cam.x) * (1 - Math.exp(-9 * dt)); s.cam.y += (clamp(s.y - fit * .46, -260, 1140 - fit) - s.cam.y) * e;
  },
  draw(g, s) {
    sky(g, s, "#0c1445", "#23307e", "#7a4fa8", "#f29b7b"); const far = Math.min(s.W, s.H);
    for (let i = 0; i < 26; i++) { const x = ((i * 97 - s.cam.x * .06 * (1 + i % 3)) % 460 + 460) % 460 - 30; disc(g, x, (i * 61) % (s.H * .7), 1 + i % 3 * .5, "#ffffff70"); }
    for (const [n, c, h] of [[.12, "#3a2f7f", 250], [.25, "#2a2465", 150]]) { g.beginPath(); g.moveTo(-20, s.H + 20); for (let x = -20; x <= 420; x += 14) { const w = x + s.cam.x * n; g.lineTo(x, s.H - h * .62 - Math.sin(w * .011) * 44 - Math.sin(w * .027 + n * 40) * 20); } g.lineTo(420, s.H + 20); g.fillStyle = c; g.fill(); }
    g.save(); g.scale(s.cam.z, s.cam.z); g.translate(-s.cam.x, -s.cam.y); const next = s.star || pick(s);
    for (const p of s.pearls) { glow(g, p.x, p.y, 22, "#fff3b8", .5); disc(g, p.x, p.y, 7, "#fff3b8"); }
    for (const a of s.stars) { const on = a.id === next?.id; glow(g, a.x, a.y, on ? 74 : 44, on ? "#ffe07a" : "#9fb4ff", .8); disc(g, a.x, a.y, 11, on ? "#fff" : "#cdd8ff"); if (on) ring(g, a.x, a.y, 24 + Math.sin(s.real * 8) * 3, "#ffe07a", 4); }
    for (const t of s.thorns) { spikes(g, t.x, t.y, t.r, 11, "#15082e", t.w); disc(g, t.x, t.y, t.r * .6, t.hit ? "#6b3050" : "#ff3f6b"); }
    if (s.trail.length > 1) for (let n = 2; n < s.trail.length; n += 2) { g.globalAlpha = n / 46 * .7; line(g, [s.trail[n - 2], s.trail[n]], s.chain > 2 ? "#ffe07a" : "#9fd0ff", 3 + n * .34); } g.globalAlpha = 1;
    if (s.star) { line(g, [s, s.star], "#ffe07a40", 12); line(g, [s, s.star], "#fff", 3.5); }
    glow(g, s.x, s.y, 60, "#fff", .7); const a = Math.atan2(s.vy, s.vx), q = 1 + clamp(Math.hypot(s.vx, s.vy) / 3000, 0, .3); g.save(); g.translate(s.x, s.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a); ball(g, 0, 0, R * 1.35, "#fff"); eyes(g, 0, -1, R * 1.35, s.vx, s.vy); g.restore();
    const f = g.createLinearGradient(s.dark - 60, 0, s.dark + 130, 0); f.addColorStop(0, "#07040f"); f.addColorStop(.75, "#2a0b3acc"); f.addColorStop(1, "#2a0b3a00"); g.fillStyle = f; g.fillRect(s.dark - 900, s.cam.y - 100, 1030, 1600); const b = g.createLinearGradient(0, 960, 0, 1180); b.addColorStop(0, "#0a061800"); b.addColorStop(1, "#0a0618"); g.fillStyle = b; g.fillRect(s.cam.x - 50, 960, 800, 400); g.restore();
    if (s.far < 700 && !s.star) return;
  },
  fx: {
    reach() {}, fog(k, e) { k.sound("thud", .7); k.sound("swish", .6); k.burst(e.x, e.y, "#c9b8ff", { n: 20, dir: -1.57, wide: 1.6, speed: 460, size: 9 }); k.shake(6); k.buzz(30); }, grab(k, e) { k.sound("pluck", 5); k.ring(e.x, e.y, 60, "#ffe07a"); k.buzz(6); }, lost() {},
    free(k, e) { k.sound("swish", e.v / 1100); if (e.clean) { k.sound("note", Math.min(14, 3 + e.n), .2); k.say(e.x, e.y - 40, e.n > 1 ? "Clean ×" + e.n : "Clean", "#ffe07a", 34); k.burst(e.x, e.y, "#ffe07a", { n: 14, speed: 380, size: 8 }); k.buzz(12); } },
    pearl(k, e) { k.sound("pluck", 5 + e.n % 7, .09); k.burst(e.x, e.y, "#fff3b8", { n: 4, speed: 160 }); }, ouch(k, e) { k.sound("bad"); k.shake(14); k.flash("#ff3f6b", .3); k.burst(e.x, e.y, "#fff", { n: 24, speed: 520, size: 9 }); k.buzz(80); },
  },
  bot(s, m) {
    const clear = (vx, vy, T) => { if (m.r() > m.skill) return true; for (let t = .05; t < T; t += .05) { const x = s.x + vx * t, y = s.y + vy * t + G * t * t / 2; for (const o of s.thorns) if (!o.hit && Math.hypot(o.x - x, o.y - y) < o.r + R + 6) return false; } return true; };
    const i = m => (m.up = Math.max(0, (m.up || 0) - 1)) > 0;
    if (s.star) { const up = Math.atan2(-s.vy, s.vx), lag = (1 - m.skill) * .5; m.aim ??= .62 + (m.r() - .5) * lag * 1.6; const past = s.x > s.star.x + 20 && s.vx > 0; if (past && up > m.aim && (up > 1.1 || clear(s.vx * 1.1, s.vy * 1.1, .8))) { m.aim = null; m.up = 6; return { down: false }; } return { down: true, x: 200, y: 400 }; }
    if (i(m)) return { down: false }; const a = pick(s); return a && (!clear(s.vx, s.vy, .5) || s.vy > -60 - (1 - m.skill) * m.r() * 400) ? { down: true, x: 200, y: 400 } : { down: false };
  },
};
