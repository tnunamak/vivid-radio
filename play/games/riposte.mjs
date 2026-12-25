// A duel in one thumb. The arrow says which way, the ring says when. Answer enough
// blows cleanly and the guard breaks; then it is your turn.
import { Math } from "../kit/maths.mjs";
import { clamp, TAU, mix } from "../kit/run.mjs";
import { sky, glow, disc, ring, line, eyes } from "../kit/ink.mjs";
export const CLEAN = .075, FAIR = .17;
// The first foes forgive a late or early hand. By the sixth the window is the true one.
export const fair = s => FAIR + .18 * clamp((6 - s.foes) / 5, 0, 1);
const WAY = [0, 1, 2, 3, 4, 5, 6, 7].map(n => n * TAU / 8), MASKS = ["#ff6b5e", "#f5b93d", "#53c79a", "#4fa3ff", "#a97bff", "#ff78b4"];
const mid = s => ({ x: 200, y: s.H * .47 });
const off = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);
function foe(s) { const n = s.foes++, k = Math.min(1, n / 14); s.guard = s.wall = Math.round(3 + k * 5); s.life = s.full = 5 + Math.min(7, Math.floor(n * .7)); s.hue = MASKS[n % 6]; s.look = n; s.blows = []; s.open = 0; s.rest = .9; s.came = s.real; s.emit("foe", { n: s.foes }); }
function phrase(s) {
  // A phrase is a small rhythm. Later foes play faster ones, bend a blow, or hold one back.
  const n = s.foes, k = Math.min(1, n / 16), beat = mix(.68, .34, Math.sqrt(k)), lead = mix(1.12, .58, Math.sqrt(k)); let t = s.t + lead, was = -1; const len = 2 + s.r.int(n < 2 ? 2 : 4);
  for (let i = 0; i < len; i++) {
    let way; do way = n < 3 ? s.r.int(4) * 2 : s.r.int(8); while (way === was); was = way; const roll = s.r(); let kind = "cut"; if (n > 1 && roll < .16) kind = "thrust"; else if (n > 2 && roll < .16 + k * .22) kind = "feint"; else if (n > 3 && roll < .28 + k * .32) kind = "late";
    const wind = lead + (kind === "late" ? .3 : 0) + (kind === "feint" ? .12 : 0); if (kind === "late") t += .3; if (kind === "feint") t += .12; s.blows.push({ way, kind, at: t, from: t - wind, id: s.next++, turn: kind === "feint" ? (way + s.r.pick([2, 4, 6])) % 8 : way }); t += beat * (s.r() < .3 ? .5 + .5 * (1 - k) : 1);
  }
}
export default {
  id: "riposte", name: "Riposte", how: "Swipe the way the arrow points, as the ring closes.", material: "metal", tip: "A circle is a thrust: tap it. Purple arrows lie, then turn.", tint: "#d8324f",
  begin(s) { Object.assign(s, { hearts: 5, most: 5, foes: 0, streak: 0, next: 1, blows: [], numb: 0, cuts: [], hurt: 0, reel: 0, kills: 0, sweep: null, lean: 0 }); foe(s); },
  step(s, i, dt) {
    s.numb = Math.max(0, s.numb - dt); s.hurt *= Math.exp(-7 * dt); s.reel *= Math.exp(-9 * dt); s.lean *= Math.exp(-8 * dt); for (const c of s.cuts) c.t += dt; s.cuts = s.cuts.filter(c => c.t < .22);
    // A swipe counts once it has clearly gone somewhere. The same finger may turn and cut again.
    let act = null; if (i.pressed) { s.sweep = { x: i.x, y: i.y, t: s.real, done: false }; const b = s.blows[0]; if (b?.kind === "thrust" && Math.abs(b.at - s.t) < fair(s) + .06 && !s.open) act = { tap: true }; } const w = s.sweep;
    if (w && !act) { for (const p of i.trail) { const d = Math.hypot(p.x - w.x, p.y - w.y); if (d > 26 && !w.done) { act = { a: Math.atan2(p.y - w.y, p.x - w.x) }; w.done = true; w.a = act.a; w.fx = p.x; w.fy = p.y; } else if (w.done) { const back = (p.x - w.fx) * Math.cos(w.a) + (p.y - w.fy) * Math.sin(w.a); if (back > 0) { w.fx = p.x; w.fy = p.y; } else if (Math.hypot(p.x - w.fx, p.y - w.fy) > 24) { act = { a: Math.atan2(p.y - w.fy, p.x - w.fx) }; w.a = act.a; w.fx = p.x; w.fy = p.y; } } } if (!i.down) s.sweep = null; }
    if (act && !act.tap) { const m = mid(s); s.cuts.push({ a: act.a, t: 0, x: m.x, y: m.y, hot: !!s.open }); }
    if (s.open > 0) {
      s.open -= dt; s.rate = 1;
      if (act && !act.tap && (s.lastA == null || off(act.a, s.lastA) > .5)) { s.lastA = act.a; s.life--; s.hits++; s.reel = 1; s.lean = Math.cos(act.a); s.stop = .045; const gain = s.hits * 2; s.score += gain; s.emit("slash", { a: act.a, n: s.hits, gain, ...mid(s) }); if (s.life <= 0) { s.kills++; const g2 = 20 + s.kills * 5; s.score += g2; s.stop = .16; s.emit("kill", { ...mid(s), gain: g2, hue: s.hue }); if (s.kills % 4 === 0 && s.hearts < s.most) { s.hearts++; s.emit("heal"); } foe(s); return; } }
      if (s.open <= 0) { s.open = 0; s.guard = s.wall; s.rest = .5; s.emit("close"); } return;
    }
    if (!s.blows.length && (s.rest -= dt) <= 0) { phrase(s); s.rest = mix(.55, .22, Math.min(1, s.foes / 14)); }
    const b = s.blows[0]; if (!b) return; if (b.kind === "feint" && !b.flip && b.at - s.t < .36) { b.flip = true; b.way = b.turn; s.emit("flip"); }
    const gap = s.t - b.at;
    if (act && gap > -.42 && !s.numb) {
      const right = b.kind === "thrust" ? act.tap : !act.tap && off(act.a, WAY[b.way]) < .62;
      if (right && Math.abs(gap) <= fair(s)) { const clean = Math.abs(gap) <= CLEAN; s.blows.shift(); s.streak++; s.guard -= clean ? 1 : .4; const gain = clean ? 3 + Math.min(12, Math.floor(s.streak / 4)) : 1; s.score += gain; s.reel = clean ? .7 : .3; s.stop = clean ? .06 : .02; s.lean = Math.cos(WAY[b.way]) * .5; s.emit("parry", { clean, a: WAY[b.way], n: s.streak, tap: b.kind === "thrust", early: gap < 0, ...mid(s) });
        if (s.guard <= .01) { s.open = 2.3; s.hits = 0; s.lastA = null; s.blows = []; s.stop = .12; s.emit("break", mid(s)); } return; }
      if (gap > -fair(s) - .1) { s.numb = .16; b.spoiled = true; s.emit("wrong", { early: right && gap < 0 }); }
    }
    if (gap > fair(s)) { s.blows.shift(); s.hearts--; s.streak = 0; s.hurt = 1; s.stop = .1; for (const q of s.blows) { q.at += .5; q.from += .5; } s.emit("ouch", { a: WAY[b.way] }); if (s.hearts <= 0) s.end("Foe " + s.foes + " got through."); }
    s.note = s.streak > 4 ? s.streak + " in a row" : "Foe " + s.foes;
  },
  draw(g, s) {
    sky(g, s, "#2b0d24", "#5c1733", "#d2563c"); const m = mid(s), b = s.blows[0], open = s.open > 0; glow(g, 200, s.H * .5, 330, open ? "#ffe07a" : "#ff8a4c", .55); disc(g, 200, s.H * .47, 128, open ? "#ffe9a8" : "#ffb066"); g.fillStyle = "#1d0a1c"; g.beginPath(); g.moveTo(-60, s.H + 40); for (let x = -60; x <= 460; x += 20) g.lineTo(x, s.H * .8 + Math.sin(x * .03) * 7); g.lineTo(460, s.H + 40); g.fill();
    for (let n = 0; n < 16; n++) { const x = (n * 53) % 400, h = 60 + (n * 37) % 90, sway = Math.sin(s.real * 1.3 + n) * 9; line(g, [{ x, y: s.H * .82 }, { x: x + sway, y: s.H * .82 - h }], "#1d0a1c", 4); disc(g, x + sway, s.H * .82 - h, 5, "#1d0a1c"); }
    // The foe: a robe, a mask, a blade held where the next blow starts.
    const came = clamp((s.real - s.came) * 3.4, 0, 1), y = m.y + 30 + (1 - came) * -260 + Math.sin(s.real * 2.2) * 4, x = m.x + s.lean * 34; g.save(); g.translate(x, y); g.rotate(s.lean * .18); const q = 1 + s.reel * .08; g.scale(q, q);
    g.beginPath(); g.moveTo(-30, -40); g.quadraticCurveTo(-118, 80, -96, 214); g.lineTo(96, 214); g.quadraticCurveTo(118, 80, 30, -40); g.fillStyle = "#2a1030"; g.fill(); g.beginPath(); g.moveTo(-14, -20); g.lineTo(14, 214); g.lineTo(-34, 214); g.closePath(); g.fillStyle = s.hue; g.fill(); disc(g, 0, -62, 47, "#2a1030"); disc(g, 0, -58, 39, open ? "#fff" : s.hue); const kind = s.look % 3; if (kind === 0) for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 18, -92); g.lineTo(d * 44, -128); g.lineTo(d * 38, -80); g.fillStyle = s.hue; g.fill(); } if (kind === 1) { g.beginPath(); g.moveTo(-10, -98); g.lineTo(0, -138); g.lineTo(10, -98); g.fillStyle = "#ffe9a8"; g.fill(); } if (kind === 2) for (const d of [-1, 0, 1]) disc(g, d * 22, -102 - (d ? 0 : 6), 9, s.hue); eyes(g, 0, -60, 40, 0, 1, { shut: open || s.reel > .4 });
    let a = -2.2; if (b && !open) { const u = clamp((s.t - b.from) / (b.at - b.from), 0, 1), back = WAY[b.way] + Math.PI; a = u < .86 ? back + Math.sin(u * 3) * .15 : mix(back, back + 2.4, (u - .86) / .14); } if (open) a = 1.9; const hx = Math.cos(a) * 62, hy = Math.sin(a) * 52 + 20; line(g, [{ x: hx, y: hy }, { x: hx + Math.cos(a) * 122, y: hy + Math.sin(a) * 122 }], "#fff", 9); line(g, [{ x: hx, y: hy }, { x: hx + Math.cos(a) * 110, y: hy + Math.sin(a) * 110 }], "#b9c8e8", 3); disc(g, hx, hy, 13, "#2a1030"); g.restore();
    const gx = 200 - (s.wall - 1) * 11; if (!open) for (let n = 0; n < s.wall; n++) { const f = clamp(s.guard - n, 0, 1); disc(g, gx + n * 22, m.y - 176, 8, "#0005"); if (f > 0) disc(g, gx + n * 22, m.y - 176, 8 * f, "#fff"); } else for (let n = 0; n < s.full; n++) disc(g, 200 - (s.full - 1) * 11 + n * 22, m.y - 176, 8, n < s.life ? "#ff4c5f" : "#0005");
    const arrow = (z, u, alpha) => { g.globalAlpha = alpha; const c = z.kind === "thrust" ? "#ff4c5f" : z.kind === "feint" && !z.flip ? "#c58bff" : "#fff", cy = m.y + 20; if (z.kind === "thrust") { disc(g, m.x, cy, 32, "#ff4c5fcc"); disc(g, m.x, cy, 13, "#fff"); } else { const w = WAY[z.way]; g.save(); g.translate(m.x, cy); g.rotate(w); g.beginPath(); g.moveTo(-74, -11); g.lineTo(24, -11); g.lineTo(24, -36); g.lineTo(82, 0); g.lineTo(24, 36); g.lineTo(24, 11); g.lineTo(-74, 11); g.closePath(); g.fillStyle = c; g.strokeStyle = "#1d0a1c"; g.lineWidth = 8; g.lineJoin = "round"; g.stroke(); g.fill(); g.restore(); } const near = Math.abs(1 - u) * (z.at - z.from) < CLEAN; ring(g, m.x, cy, 88 + (1 - u) * 150, near ? "#ffe07a" : c, near ? 10 : 5); g.globalAlpha = 1; };
    if (!open) { const z = b; if (z && s.t > z.from) { ring(g, m.x, m.y + 20, 88, "#ffffff60", 3); arrow(z, (s.t - z.from) / (z.at - z.from), clamp((s.t - z.from) * 9, 0, 1)); } const nx = s.blows[1]; if (nx) { const w = WAY[nx.way], cx = 200, cy = s.H - 70; g.globalAlpha = .75; if (nx.kind === "thrust") disc(g, cx, cy, 11, "#ff4c5f"); else { g.save(); g.translate(cx, cy); g.rotate(w); g.beginPath(); g.moveTo(-18, -4); g.lineTo(4, -4); g.lineTo(4, -13); g.lineTo(22, 0); g.lineTo(4, 13); g.lineTo(4, 4); g.lineTo(-18, 4); g.fillStyle = nx.kind === "feint" ? "#c58bff" : "#fff"; g.fill(); g.restore(); } g.globalAlpha = 1; } }
    else { ring(g, m.x, m.y + 10, 120 + Math.sin(s.real * 14) * 6, "#fff", 4); line(g, [{ x: 200 - 90 * s.open / 2.3, y: m.y - 150 }, { x: 200 + 90 * s.open / 2.3, y: m.y - 150 }], "#ffe07a", 8); }
    for (const c of s.cuts) { const p = c.t / .22, L = 210, dx = Math.cos(c.a), dy = Math.sin(c.a), w = (1 - p) * (c.hot ? 26 : 15); g.beginPath(); g.moveTo(c.x - dx * L, c.y + 20 - dy * L); g.quadraticCurveTo(c.x - dy * w, c.y + 20 + dx * w, c.x + dx * L, c.y + 20 + dy * L); g.quadraticCurveTo(c.x + dy * w, c.y + 20 - dx * w, c.x - dx * L, c.y + 20 - dy * L); g.fillStyle = "#fff"; g.fill(); }
    if (s.hurt > .05) { g.globalAlpha = s.hurt * .4; g.fillStyle = "#ff2244"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
  },
  fx: {
    foe(k, e) { k.sound("thud", .7); k.say(200, 170, "Foe " + e.n, "#fff", 30); }, flip(k) { k.sound("swish", .7); }, wrong(k, e) { k.sound("tick", .14); k.say(200, 560, e.early ? "Too early" : "Wrong way", "#ffffffc0", 20); }, close(k) { k.sound("swish", .2); },
    parry(k, e) { const x = e.x + Math.cos(e.a) * 40, y = e.y + 20 + Math.sin(e.a) * 40; k.sound("snap", e.clean ? 1 : .4); if (e.clean) k.sound("note", 5 + e.n % 9, .24, .5); k.burst(x, y, e.clean ? "#ffe07a" : "#fff", { n: e.clean ? 26 : 9, speed: e.clean ? 560 : 260, dir: e.tap ? null : e.a, wide: 2 }); k.ring(e.x, e.y + 20, e.clean ? 150 : 100, e.clean ? "#ffe07a" : "#fff", e.clean ? 9 : 4, .28); k.shake(e.clean ? 9 : 3); k.say(e.x, e.y - 118, e.clean ? "Perfect" : e.early ? "Early" : "Late", e.clean ? "#ffe07a" : "#ffffffb8", e.clean ? 27 : 18); k.buzz(e.clean ? 20 : 8); },
    break(k, e) { k.sound("thud", 1); k.sound("chord", [5, 7, 9], .13, .02); k.shake(15); k.flash("#fff", .5); k.say(e.x, e.y - 130, "Your turn", "#fff", 44); k.burst(e.x, e.y, "#fff", { n: 34, speed: 520, size: 7 }); k.buzz(20, 30, 40); }, slash(k, e) { k.sound("snap", 1); k.sound("note", 4 + e.n, .22); k.burst(e.x, e.y, "#ffd9a0", { n: 18, dir: e.a, wide: .9, speed: 640 }); k.shake(10); k.say(e.x, e.y - 60 - e.n * 5, "+" + e.gain, "#fff", 22 + e.n); k.buzz(14); },
    kill(k, e) { k.sound("chord", [0, 4, 5, 7, 9], .13, .03); k.sound("thud", 1); k.shake(16); k.flash("#fff", .6); k.burst(e.x, e.y, e.hue, { n: 60, speed: 620, size: 10, life: .9, pull: 500 }); k.say(e.x, e.y - 20, "+" + e.gain, "#ffe07a", 40); k.buzz(40); }, heal(k) { k.say(200, 230, "+♥", "#ff9fb0", 28); }, ouch(k) { k.sound("bad"); k.shake(16); k.buzz(90); },
  },
  bot(s, m) {
    if (m.go) { const q = m.go; if (++q.n < 5) return { down: true, x: q.x + Math.cos(q.a) * q.n * 14, y: q.y + Math.sin(q.a) * q.n * 14 }; m.go = null; m.rest = 5; return { down: false }; } if ((m.rest = (m.rest || 0) - 1) > 0) return { down: false };
    const start = a => { m.go = { n: 0, x: 200 - Math.cos(a) * 30, y: 420 - Math.sin(a) * 30, a }; return { down: true, x: m.go.x, y: m.go.y }; };
    if (s.open > 0) { m.rest = Math.round((1 - m.skill) * 34); m.t = (m.t || 0) + 2.3; if (m.rest > 0 && m.r() < .8) { return { down: false }; } return start(m.t); }
    const b = s.blows[0]; if (!b) return { down: false }; if (m.id !== b.id) { m.id = b.id; m.err = (m.r() + m.r() - 1) * (.05 + (1 - m.skill) * .27); m.flub = m.r() < (1 - m.skill) * .14 + (b.kind === "feint" ? .1 * (1.3 - m.skill) : 0) + Math.min(.12, s.foes * .005); } if (s.t < b.at + m.err - .025) return { down: false }; m.id = null;
    if (m.flub) { m.id = b.id; m.err = 9; return start(WAY[(b.way + 3) % 8]); } if (b.kind === "thrust") { m.rest = 6; m.id = b.id; m.err = 9; return { down: true, x: 200, y: 420 }; } m.id = b.id; m.err = 9; return start(WAY[b.way]);
  },
};
