// Swipe one of them and it becomes the ball. Whatever it hits flies too, so the
// crowd is the danger and the crowd is the ammunition.
import { clamp, dist, TAU } from "../kit/run.mjs";
import { sky, glow, disc, ball, eyes, spikes, ring, line } from "../kit/ink.mjs";
const KINDS = { imp: { r: 17, v: 34, m: 1, hp: 1, color: "#ff8f5a" }, dart: { r: 13, v: 92, m: .7, hp: 1, color: "#ffd84f" }, hulk: { r: 31, v: 24, m: 4, hp: 3, color: "#a77bff" }, bomb: { r: 18, v: 34, m: 1.2, hp: 1, color: "#ff3d6e" }, burr: { r: 18, v: 36, m: 1.2, hp: 1, color: "#5dd3c4" } };
const core = s => ({ x: 200, y: s.H * .54, r: 26 });
function enter(s, kind) { const k = KINDS[kind], a = s.r() * TAU, c = core(s); let x = c.x + Math.cos(a) * 420, y = c.y + Math.sin(a) * 520; x = clamp(x, -30, 430); y = clamp(y, s.top - 40, s.H + 30); s.mob.push({ kind, x, y, vx: 0, vy: 0, r: k.r, hp: k.hp, fly: 0, w: s.r() * 6, id: s.next++ }); }
export default {
  id: "flick", name: "Knock-On", how: "Flick one into the others. Protect the pearl.", tip: "One flick can clear a crowd. Look for the line, not the nearest.", tint: "#8a4bff",
  begin(s) { Object.assign(s, { mob: [], hearts: 5, most: 5, wait: .4, next: 1, grip: null, chain: 0, shots: 0, rest: 0, best: 0, shoves: [], count: 0 }); for (let i = 0; i < 9; i++) { enter(s, "imp"); const m = s.mob.at(-1), c = core(s); m.x += (c.x - m.x) * .35; m.y += (c.y - m.y) * .35; } },
  step(s, i, dt) {
    const c = core(s);
    if ((s.wait -= dt) < 0) { const h = s.t; const kind = h > 26 && s.r() < .12 ? "hulk" : h > 16 && s.r() < .16 ? "bomb" : h > 38 && s.r() < .2 ? "burr" : h > 9 && s.r() < .28 ? "dart" : "imp"; enter(s, kind); if (++s.count % 4 === 0) { const lead = s.mob.at(-1), n = 3 + s.r.int(3 + Math.min(4, h / 25)); for (let q = 0; q < n; q++) { enter(s, "imp"); const m = s.mob.at(-1), a = q * 2.4; m.x = lead.x + Math.cos(a) * (18 + q * 9); m.y = lead.y + Math.sin(a) * (18 + q * 9); } } s.wait = Math.max(.16, 1.25 * Math.exp(-h / 50)); }
    if (i.pressed) { let best = null; for (const m of s.mob) { const d = dist(m, i) - m.r; if (d < 34 && !m.fly && (!best || d < best.d)) best = { m, d }; } s.grip = best && best.m.kind !== "burr" ? { id: best.m.id, x: i.x, y: i.y, t: s.real } : null; if (best?.m.kind === "burr") s.emit("prick", best.m); }
    if (s.grip) {
      const m = s.mob.find(q => q.id === s.grip.id), dx = i.x - s.grip.x, dy = i.y - s.grip.y, d = Math.hypot(dx, dy);
      if (!m) s.grip = null;
      else if (d > 20 || i.released && d > 7) { const speed = clamp(d / Math.max(.016, s.real - s.grip.t), 420, 1500), v = (560 + speed * .42) / (m.kind === "hulk" ? 1.9 : 1); m.vx = dx / d * v; m.vy = dy / d * v; m.fly = 1; m.walls = 0; m.led = true; s.chain = 0; s.shots++; s.grip = null; s.emit("flick", { x: m.x, y: m.y, a: Math.atan2(dy, dx), v }); }
      else if (i.released || !i.down) s.grip = null;
    }
    for (const m of s.mob) {
      m.w += dt * 7; const k = KINDS[m.kind];
      if (m.fly > 0) {
        m.x += m.vx * dt; m.y += m.vy * dt; const f = Math.exp(-(m.kind === "hulk" ? .5 : .85) * dt); m.vx *= f; m.vy *= f; m.fly -= dt * .62;
        let hit = false; if (m.x < m.r && m.vx < 0 || m.x > s.W - m.r && m.vx > 0) { m.vx *= -.92; hit = true; } if (m.y < s.top - 20 + m.r && m.vy < 0 || m.y > s.H - m.r && m.vy > 0) { m.vy *= -.92; hit = true; } if (hit) { m.walls++; s.emit("wall", { x: m.x, y: m.y }); }
        if (m.fly <= 0 || Math.hypot(m.vx, m.vy) < 170) pop(s, m);
      } else { const d = dist(m, c), n = (k.v * (1 + Math.min(1.4, s.t / 95))) / d; let ax = (c.x - m.x) * n, ay = (c.y - m.y) * n; for (const o of s.mob) if (o !== m && !o.fly) { const q = dist(o, m), g = o.r + m.r + 3; if (q < g && q > 0) { ax -= (o.x - m.x) / q * 40; ay -= (o.y - m.y) / q * 40; } } const e = 1 - Math.exp(-6 * dt); m.vx += (ax - m.vx) * e; m.vy += (ay - m.vy) * e; m.x += m.vx * dt; m.y += m.vy * dt;
        if (d < m.r + c.r - 4) { m.gone = true; s.hearts--; s.stop = .12; s.emit("bite", { x: m.x, y: m.y }); if (s.hearts <= 0) s.end("The pearl was taken."); } }
    }
    for (const a of s.mob) if (a.fly > 0 && !a.gone) for (const b of s.mob) {
      if (a === b || b.gone || b.fly > .96 || a.last === b.id && s.t - a.when < .15) continue; const d = dist(a, b); if (d > a.r + b.r + 3) continue;
      const nx = (b.x - a.x) / (d || 1), ny = (b.y - a.y) / (d || 1), rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue;
      const ma = KINDS[a.kind].m, mb = KINDS[b.kind].m, j = 1.75 * rel / (1 / ma + 1 / mb); a.vx -= j / ma * nx * .62; a.vy -= j / ma * ny * .62; a.last = b.id; a.when = s.t;
      if (b.fly > 0) { b.vx += j / mb * nx; b.vy += j / mb * ny; continue; }
      s.chain++; const gain = s.chain; s.score += gain; s.best = Math.max(s.best, s.chain); s.stop = Math.min(.05, .012 + s.chain * .004); s.emit("hit", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, n: s.chain, a: Math.atan2(ny, nx), color: KINDS[b.kind].color });
      if (--b.hp > 0) { b.vx = nx * 90; b.vy = ny * 90; continue; }
      if (b.kind === "bomb") { boom(s, b); continue; }
      b.vx = nx * Math.max(330, j / mb); b.vy = ny * Math.max(330, j / mb); b.fly = .8; b.walls = 0;
    }
    s.mob = s.mob.filter(m => !m.gone); for (const w of s.shoves) w.t += dt; s.shoves = s.shoves.filter(w => w.t < .3);
  },
  draw(g, s) {
    sky(g, s, "#2a1a5e", "#3b1f78", "#1c1147"); const c = core(s); for (let i = 1; i < 6; i++) ring(g, c.x, c.y, i * 74 + (s.real * 14) % 74, "#ffffff0b", 2);
    glow(g, c.x, c.y, 130 + Math.sin(s.real * 3) * 8, "#ffe9c2", .5); ball(g, c.x, c.y, c.r, "#fff4e2"); const near = s.mob.filter(m => !m.fly).sort((a, b) => dist(a, c) - dist(b, c))[0]; eyes(g, c.x, c.y, c.r, near ? near.x - c.x : 0, near ? near.y - c.y : 0);
    if (near && dist(near, c) < 90) ring(g, c.x, c.y, c.r + 10 + Math.sin(s.real * 20) * 3, "#ff5d6c", 3);
    for (const m of s.mob) {
      const k = KINDS[m.kind], v = Math.hypot(m.vx, m.vy), held = s.grip?.id === m.id;
      if (m.fly > 0) { line(g, [{ x: m.x, y: m.y }, { x: m.x - m.vx * .09, y: m.y - m.vy * .09 }], k.color + "66", m.r * 1.5); glow(g, m.x, m.y, m.r * 2.6, k.color, .8); }
      if (held) ring(g, m.x, m.y, m.r + 8, "#fff", 4); if (m.kind === "bomb") glow(g, m.x, m.y, 40 + Math.sin(m.w) * 6, "#ff3d6e", .6);
      const q = m.fly > 0 ? 1.18 : 1 + Math.sin(m.w) * .05, a = Math.atan2(m.vy, m.vx); g.save(); g.translate(m.x, m.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a);
      if (m.kind === "burr") spikes(g, 0, 0, m.r, 10, "#2b8f86", m.w * .1); ball(g, 0, 0, m.kind === "burr" ? m.r * .85 : m.r, k.color); if (m.kind === "hulk") for (let h = 0; h < m.hp; h++) disc(g, (h - (m.hp - 1) / 2) * 10, m.r * .55, 3, "#fff"); eyes(g, 0, -m.r * .1, m.r, m.fly > 0 ? m.vx : c.x - m.x, m.fly > 0 ? m.vy : c.y - m.y, { shut: m.fly > 0 && !m.led }); g.restore();
    }
    for (const w of s.shoves) ring(g, w.x, w.y, w.r * (.3 + w.t / .3 * .7), "rgba(255,120,150," + (1 - w.t / .3) + ")", 14 * (1 - w.t / .3));
  },
  fx: {
    flick(k, e) { k.sound("swish", e.v / 1200); k.burst(e.x, e.y, "#fff", { n: 7, dir: e.a + Math.PI, wide: 1, speed: 260, size: 4 }); k.buzz(10); }, wall(k) { k.sound("tick", .08); },
    hit(k, e) { k.sound("note", Math.min(15, e.n - 1), .2); k.sound("snap", Math.min(1, .3 + e.n * .08)); k.burst(e.x, e.y, e.color, { n: 9, speed: 300, dir: e.a, wide: 2 }); k.ring(e.x, e.y, 46, "#fff", 4, .22); k.shake(3 + Math.min(9, e.n)); if (e.n > 1) k.say(e.x, e.y - 18, String(e.n), e.n > 5 ? "#fff06a" : "#fff", 20 + Math.min(26, e.n * 2.4)); k.buzz(9); },
    pop(k, e) { k.burst(e.x, e.y, e.color, { n: 12, speed: 210 }); k.sound("pluck", 6); }, boom(k, e) { k.sound("thud", 1); k.shake(14); k.flash("#ff9fb6", .3); k.burst(e.x, e.y, "#ffb35c", { n: 26, speed: 460, size: 7 }); k.buzz(35); },
    bite(k, e) { k.sound("bad"); k.shake(15); k.flash("#ff4365", .4); k.burst(e.x, e.y, "#fff4e2", { n: 16 }); k.buzz(80); }, prick(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 20, "Too spiky", "#bff5ee", 17); },
  },
  bot(s, m) {
    if (m.f) { const f = m.f; if (++f.n < 9) return { down: true, x: f.x + f.dx * f.n * 7, y: f.y + f.dy * f.n * 7 }; m.f = null; m.rest = 14 + (1 - m.skill) * 46; return { down: false }; }
    if ((m.rest = (m.rest || 0) - 1) > 0) return { down: false };
    const c = core(s), walk = s.mob.filter(q => !q.fly && q.x > 0 && q.x < s.W && q.y > s.top - 20 && q.y < s.H); let best = null;
    for (const a of walk) { if (a.kind === "burr") continue; const risk = 1 / Math.max(20, dist(a, c) - 40) * 140; let go = null; for (let n = 0; n < 24; n++) { const an = n / 24 * TAU, dx = Math.cos(an), dy = Math.sin(an); let v = 0; for (const b of walk) if (b !== a) { const px = b.x - a.x, py = b.y - a.y, along = px * dx + py * dy, off = Math.abs(px * dy - py * dx); if (along > 0 && along < 420 && off < a.r + b.r) v += 1 + (b.kind === "bomb" ? 2 : 0) + 60 / Math.max(30, dist(b, c)); } v += .3 * (dx * (a.x - c.x) + dy * (a.y - c.y)) / dist(a, c); if (!go || v > go.v) go = { v, dx, dy }; } const v = risk + go.v * m.skill * 1.4; if (!best || v > best.v) best = { v, a, ...go }; }
    if (!best) return { down: false }; const e = (1 - m.skill) * (m.r() - .5) * 1.6, co = Math.cos(e), si = Math.sin(e), { dx, dy } = m.skill < .2 ? { dx: (best.a.x - c.x) / dist(best.a, c), dy: (best.a.y - c.y) / dist(best.a, c) } : best; m.f = { n: 0, x: best.a.x, y: best.a.y, dx: dx * co - dy * si, dy: dx * si + dy * co }; return { down: true, x: m.f.x, y: m.f.y };
  },
};
function pop(s, m) { if (m.gone) return; if (m.kind === "bomb") return boom(s, m); m.gone = true; s.emit("pop", { x: m.x, y: m.y, color: KINDS[m.kind].color }); }
function boom(s, b) { b.gone = true; s.shoves.push({ x: b.x, y: b.y, r: 120, t: 0 }); s.stop = .06; s.emit("boom", { x: b.x, y: b.y }); for (const m of s.mob) { const d = dist(m, b); if (m.gone || m === b || d > 120 + m.r) continue; if (m.fly <= 0) { s.chain++; s.score += s.chain; s.best = Math.max(s.best, s.chain); } if (m.kind === "bomb") { boom(s, m); continue; } if (--m.hp > 0) continue; const nx = (m.x - b.x) / (d || 1), ny = (m.y - b.y) / (d || 1); m.vx = nx * 620; m.vy = ny * 620; m.fly = .8; m.walls = 0; } }
