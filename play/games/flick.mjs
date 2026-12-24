// Take hold of one, aim it, let go. Whatever it hits flies too, so the crowd is the danger
// and the crowd is the ammunition. Three shots; a shot that knocks three on comes back.
import { Math } from "../kit/maths.mjs";
import { clamp, dist, TAU } from "../kit/run.mjs";
import { sky, glow, disc, ball, eyes, spikes, ring, line } from "../kit/ink.mjs";
const KINDS = { imp: { r: 17, v: 34, m: 1, hp: 1, color: "#ff8f5a" }, dart: { r: 13, v: 92, m: .7, hp: 1, color: "#ffd84f" }, hulk: { r: 31, v: 24, m: 4, hp: 3, color: "#a77bff" }, bomb: { r: 18, v: 34, m: 1.2, hp: 1, color: "#ff3d6e" }, burr: { r: 18, v: 36, m: 1.2, hp: 1, color: "#5dd3c4" } };
const core = s => ({ x: 200, y: s.H * .54, r: 26 });
function enter(s, kind) { const k = KINDS[kind], a = s.r() * TAU, c = core(s); let x = c.x + Math.cos(a) * 420, y = c.y + Math.sin(a) * 520; x = clamp(x, -30, 430); y = clamp(y, s.top - 40, s.H + 30); s.mob.push({ kind, x, y, vx: 0, vy: 0, r: k.r, hp: k.hp, fly: 0, w: s.r() * 6, id: s.next++ }); }
const meet = (s, a, dx, dy) => { let best = null; for (const m of s.mob) { if (m === a || m.fly > .96) continue; const px = m.x - a.x, py = m.y - a.y, along = px * dx + py * dy, off = Math.abs(px * dy - py * dx), gap = a.r + m.r; if (along <= 0 || off >= gap) continue; const d = along - Math.sqrt(gap * gap - off * off); if (!best || d < best.d) best = { m, d: Math.max(0, d) }; } return best; };
export default {
  id: "flick", name: "Knock-On", how: "Drag one to aim it. Let go to fire it at the rest.", tip: "Knock on three or more and the shot is free. Aim for the crowd.", tint: "#8a4bff",
  begin(s) { Object.assign(s, { mob: [], hearts: 5, most: 5, wait: .4, next: 1, grip: null, chain: 0, shots: 0, rest: 0, best: 0, shoves: [], count: 0, ammo: 3, runs: {}, aim: null }); for (let i = 0; i < 14; i++) { enter(s, "imp"); const m = s.mob.at(-1), c = core(s), lead = s.mob[i - i % 5]; if (i % 5) { m.x = lead.x + Math.cos(i * 2.4) * 36; m.y = lead.y + Math.sin(i * 2.4) * 36; } else { m.x += (c.x - m.x) * .4; m.y += (c.y - m.y) * .4; } } },
  step(s, i, dt) {
    const c = core(s);
    if ((s.wait -= dt) < 0) { const h = s.t; const kind = h > 26 && s.r() < .12 ? "hulk" : h > 16 && s.r() < .16 ? "bomb" : h > 38 && s.r() < .2 ? "burr" : h > 9 && s.r() < .28 ? "dart" : "imp"; enter(s, kind); if (++s.count % 3 === 0) { const lead = s.mob.at(-1), n = 4 + s.r.int(4 + Math.min(5, h / 20)); for (let q = 0; q < n; q++) { enter(s, "imp"); const m = s.mob.at(-1), a = q * 2.4; m.x = lead.x + Math.cos(a) * (18 + q * 9); m.y = lead.y + Math.sin(a) * (18 + q * 9); } } s.wait = Math.max(.16, 1.25 * Math.exp(-h / 50)); }
    if (i.pressed) { let best = null; for (const m of s.mob) { const d = dist(m, i) - m.r; if (d < 34 && !m.fly && (!best || d < best.d)) best = { m, d }; } s.grip = best && best.m.kind !== "burr" ? { id: best.m.id, x: i.x, y: i.y, t: s.real } : null; if (best?.m.kind === "burr") s.emit("prick", best.m); }
    s.ammo = Math.min(3, s.ammo + dt / 2); s.aim = null; s.rate = 1; if (!i.down && !i.released) s.grip = null;
    if (s.grip) {
      const m = s.mob.find(q => q.id === s.grip.id), dx = i.x - s.grip.x, dy = i.y - s.grip.y, d = Math.hypot(dx, dy);
      if (!m) s.grip = null;
      else if (i.down) { if (d > 18) { s.aim = { id: m.id, dx: dx / d, dy: dy / d }; s.rate = .4; } }
      else if (d > 18 && s.ammo < 1) { s.grip = null; s.emit("dry", { x: m.x, y: m.y }); }
      else if (d > 18) { const v = 1080 / (m.kind === "hulk" ? 1.9 : 1); m.vx = dx / d * v; m.vy = dy / d * v; m.fly = 1; m.walls = 0; m.led = true; m.shot = ++s.shots; s.runs[m.shot] = 0; s.ammo--; s.grip = null; s.emit("flick", { x: m.x, y: m.y, a: Math.atan2(dy, dx), v }); }
      else s.grip = null;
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
      b.shot = a.shot; const n = knock(s, a.shot); s.stop = Math.min(.05, .012 + n * .004); s.emit("hit", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, n, a: Math.atan2(ny, nx), color: KINDS[b.kind].color });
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
    const t = s.aim && s.mob.find(m => m.id === s.aim.id); if (t) {
      // Where it goes, what it meets first, and which way that one is sent.
      const { dx, dy } = s.aim, hit = meet(s, t, dx, dy), far = hit ? hit.d : 460, on = s.ammo >= 1; for (let q = t.r + 10; q < far; q += 17) { g.globalAlpha = 1 - q / 620; disc(g, t.x + dx * q, t.y + dy * q, 4.5, on ? "#fff" : "#8d7bb8"); } g.globalAlpha = 1;
      if (hit) { const x = t.x + dx * hit.d, y = t.y + dy * hit.d, a = Math.atan2(hit.m.y - y, hit.m.x - x); ring(g, x, y, t.r, "#ffffffb0", 3); line(g, [{ x: hit.m.x + Math.cos(a) * (hit.m.r + 4), y: hit.m.y + Math.sin(a) * (hit.m.r + 4) }, { x: hit.m.x + Math.cos(a) * (hit.m.r + 46), y: hit.m.y + Math.sin(a) * (hit.m.r + 46) }], "#fff06a", 5); }
    }
    for (let n = 0; n < 3; n++) { const x = c.x + (n - 1) * 17, y = c.y + c.r + 17, f = clamp(s.ammo - n, 0, 1); disc(g, x, y, 6, "#1c1147"); disc(g, x, y, 6 * f, f < 1 ? "#a98cff" : "#fff06a"); }
    for (const w of s.shoves) ring(g, w.x, w.y, w.r * (.3 + w.t / .3 * .7), "rgba(255,120,150," + (1 - w.t / .3) + ")", 14 * (1 - w.t / .3));
  },
  fx: {
    flick(k, e) { k.sound("swish", e.v / 1200); k.burst(e.x, e.y, "#fff", { n: 7, dir: e.a + Math.PI, wide: 1, speed: 260, size: 4 }); k.buzz(10); }, wall(k) { k.sound("tick", .08); },
    hit(k, e) { k.sound("note", Math.min(15, e.n - 1), .2); k.sound("snap", Math.min(1, .3 + e.n * .08)); k.burst(e.x, e.y, e.color, { n: 9, speed: 300, dir: e.a, wide: 2 }); k.ring(e.x, e.y, 46, "#fff", 4, .22); k.shake(3 + Math.min(9, e.n)); if (e.n > 1) k.say(e.x, e.y - 18, String(e.n), e.n > 5 ? "#fff06a" : "#fff", 20 + Math.min(26, e.n * 2.4)); k.buzz(9); },
    pop(k, e) { k.burst(e.x, e.y, e.color, { n: 12, speed: 210 }); k.sound("pluck", 6); }, boom(k, e) { k.sound("thud", 1); k.shake(14); k.flash("#ff9fb6", .3); k.burst(e.x, e.y, "#ffb35c", { n: 26, speed: 460, size: 7 }); k.buzz(35); },
    bite(k, e) { k.sound("bad"); k.shake(15); k.flash("#ff4365", .4); k.burst(e.x, e.y, "#fff4e2", { n: 16 }); k.buzz(80); }, free(k) { k.sound("chord", [4, 7], .08); }, dry(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 24, "Wait…", "#cbb8ff", 18); }, prick(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 20, "Too spiky", "#bff5ee", 17); },
  },
  bot(s, m) {
    if (m.f) { const f = m.f; if (++f.n < 9 + (1 - m.skill) * 8) return { down: true, x: f.x + f.dx * Math.min(f.n, 9) * 7, y: f.y + f.dy * Math.min(f.n, 9) * 7 }; m.f = null; m.rest = 10 + (1 - m.skill) * 46; return { down: false }; }
    if ((m.rest = (m.rest || 0) - 1) > 0) return { down: false };
    const c = core(s), walk = s.mob.filter(q => !q.fly && q.x > 0 && q.x < s.W && q.y > s.top - 20 && q.y < s.H), near = Math.min(...walk.map(q => dist(q, c))); if (s.ammo < 1 || s.ammo < 2 && near > 190 && m.skill > .5) return { down: false };
    // Looks for the shot whose first hit is sent into the thick of the crowd.
    let best = null; for (const a of walk) { if (a.kind === "burr") continue; for (let n = 0; n < 32; n++) { const an = n / 32 * TAU, dx = Math.cos(an), dy = Math.sin(an), hit = meet(s, a, dx, dy); let v = 170 / Math.max(24, dist(a, c) - 40); if (!hit || hit.d > 330) v += .4 * (dx * (a.x - c.x) + dy * (a.y - c.y)) / dist(a, c); else { const x = a.x + dx * hit.d, y = a.y + dy * hit.d, h = hit.m, u = Math.atan2(h.y - y, h.x - x), hx = Math.cos(u), hy = Math.sin(u); v += 1 + (h.kind === "bomb" ? 3 : 0) + 40 / Math.max(30, dist(h, c)); for (const o of walk) if (o !== a && o !== h) { const px = o.x - h.x, py = o.y - h.y, d = Math.hypot(px, py), t = (px * hx + py * hy) / d; if (d < 210 && t > .3) v += t * (1 - d / 260) * (o.kind === "bomb" ? 3 : 1.3); } } v += m.r() * (1 - m.skill) * 9; if (!best || v > best.v) best = { v, a, dx, dy }; } }
    if (!best) return { down: false }; const e = (1 - m.skill) * (m.r() - .5) * 2.6, co = Math.cos(e), si = Math.sin(e), { dx, dy } = best; m.f = { n: 0, x: best.a.x, y: best.a.y, dx: dx * co - dy * si, dy: dx * si + dy * co }; return { down: true, x: m.f.x, y: m.f.y };
  },
  // The laziest hand that still looks: take the nearest and fire it anywhere.
  tricks: { "fire the nearest anywhere": (s, m) => { const k = m.n % 34; if (!k) { const c = core(s); m.t = s.mob.filter(q => !q.fly && q.kind !== "burr" && q.x > 0 && q.x < s.W && q.y > s.top && q.y < s.H).sort((a, b) => dist(a, c) - dist(b, c))[0]; m.a = m.r() * TAU; if (m.t) m.t = { x: m.t.x, y: m.t.y }; } return m.t ? { down: k < 11, x: m.t.x + Math.cos(m.a) * k * 6, y: m.t.y + Math.sin(m.a) * k * 6 } : null; } },
};
// Every hit in one shot is worth one more than the last. The third gives the shot back.
function knock(s, id) { if (!(id in s.runs)) return 1; const n = ++s.runs[id]; s.score += n; s.best = Math.max(s.best, n); if (n === 3) { s.ammo = Math.min(3, s.ammo + 1); s.emit("free", {}); } return n; }
function pop(s, m) { if (m.gone) return; if (m.kind === "bomb") return boom(s, m); m.gone = true; s.emit("pop", { x: m.x, y: m.y, color: KINDS[m.kind].color }); }
function boom(s, b) { b.gone = true; s.shoves.push({ x: b.x, y: b.y, r: 120, t: 0 }); s.stop = .06; s.emit("boom", { x: b.x, y: b.y }); for (const m of s.mob) { const d = dist(m, b); if (m.gone || m === b || d > 120 + m.r) continue; if (m.fly <= 0) { knock(s, b.shot); } if (m.kind === "bomb") { boom(s, m); continue; } if (--m.hp > 0) continue; const nx = (m.x - b.x) / (d || 1), ny = (m.y - b.y) / (d || 1); m.vx = nx * 620; m.vy = ny * 620; m.shot = b.shot; m.fly = .8; m.walls = 0; } }
