// The drop-and-merge jar, rebuilt to compare against. Two alike become one bigger.
import { Math } from "../kit/maths.mjs";
import { clamp } from "../kit/run.mjs";
import { settle } from "../kit/circles.mjs";
import { sky, glow, ball, eyes, box, line, text } from "../kit/ink.mjs";
const SIZES = [15, 21, 28, 36, 45, 55, 66, 78, 91, 104, 118], HUES = ["#ff6f7d", "#ffa14a", "#ffd84f", "#a8df62", "#4fd1a1", "#4cc3ec", "#6c94ff", "#a07cff", "#e277e8", "#ff8bb4", "#fff1c4"], L = 24, RR = 376;
const floor = s => s.H - 40, brim = s => floor(s) - 480, next = s => s.r.pick([0, 0, 0, 1, 1, 2, 2, 3]);
export default {
  id: "merge", edition: 2, name: "Pile Up", kin: "Like Suika", how: "Drag, let go to drop. Match two to merge.", material: "clay", tip: "When one drop sets off several merges, each pays more. Line them up by size.", tint: "#ff8bb4", calm: true,
  begin(s) { Object.assign(s, { list: [], hold: 200, now: 0, then: 1, wait: 0, full: 0, chain: 0, quiet: 0, biggest: 0, id: 1 }); s.now = next(s); s.then = next(s); },
  // A chain is what one drop sets off. Dropping again starts a new one, so haste does not build it.
  step(s, i, dt) {
    s.wait = Math.max(0, s.wait - dt); const r = SIZES[s.now]; if (i.down || i.released) s.hold = clamp(i.x, L + r, RR - r); if (i.released && !s.wait) { s.list.push({ id: s.id++, k: s.now, x: s.hold, y: brim(s) - 34, vx: 0, vy: 260, r, a: 0, born: s.t, pop: 0 }); s.now = s.then; s.then = next(s); s.wait = .42; s.chain = 0; s.emit("drop"); }
    s.quiet += dt; if (s.quiet > .9) s.chain = 0; const pairs = []; settle(s.list, dt, { left: L, right: RR, floor: floor(s), gravity: 1700, passes: 7, touch: (a, b) => { if (a.k === b.k && !a.gone && !b.gone) { a.gone = b.gone = true; pairs.push([a, b]); } } });
    for (const c of s.list) { c.pop = Math.max(0, (c.pop || 0) - dt * 5); if (c.hit > 330 && s.t - (c.knock || 0) > .15 && !c.gone) { c.knock = s.t; s.emit("knock", { p: clamp(c.hit / 1500, .1, .6) }); } }
    for (const [a, b] of pairs) { s.quiet = 0; s.chain++; const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, gain = (k + 1) * (k + 2) / 2 * s.chain; s.score += gain; s.biggest = Math.max(s.biggest, k); if (k < SIZES.length) s.list.push({ id: s.id++, k, x, y, vx: 0, vy: -40, r: SIZES[k], a: (a.a + b.a) / 2, born: s.t, pop: 1 }); s.emit("merge", { x, y, k, n: s.chain, gain, hue: HUES[Math.min(k, 10)], r: SIZES[Math.min(k, 10)] }); } s.list = s.list.filter(c => !c.gone);
    const over = s.list.some(c => s.t - c.born > 1.2 && c.y - c.r < brim(s)); s.full = over ? s.full + dt : Math.max(0, s.full - dt * 2); s.meter = undefined; if (s.full > 2) s.end("The jar overflowed."); s.note = s.chain > 1 ? "Chain ×" + s.chain : "";
  },
  draw(g, s) {
    sky(g, s, "#ffe3cf", "#ffc9b8", "#f7a7a8"); const T = brim(s), F = floor(s), r = SIZES[s.now]; box(g, L - 9, T - 6, RR - L + 18, F - T + 15, 26, "#ffffff5e"); line(g, [{ x: L, y: T }, { x: RR, y: T }], s.full > .1 ? Math.sin(s.real * 18) > 0 ? "#ff3d5e" : "#ff9aa8" : "#ffffffc0", 4);
    if (!s.wait) line(g, [{ x: s.hold, y: T - 34 }, { x: s.hold, y: F }], "#ffffff70", 3); const one = (c, x, y, rr, a) => { g.save(); g.translate(x, y); g.rotate(a); ball(g, 0, 0, rr, HUES[c]); eyes(g, 0, -rr * .05, rr * .92, 0, 0, { shut: false }); g.beginPath(); g.arc(0, rr * .2, rr * .16, .2, 2.94); g.strokeStyle = "#14202e"; g.lineWidth = Math.max(1.5, rr * .05); g.stroke(); g.restore(); };
    for (const c of s.list) one(c.k, c.x, c.y, c.r * (1 + Math.sin(c.pop * 3.14) * .16), c.a || 0); if (!s.over) one(s.now, s.hold, T - 34 - Math.max(0, r - 30) * .4, r * (1 - s.wait), 0); text(g, "Next", 350, s.top + 4, 13, "#9c4a55", "center", 700); one(s.then, 350, s.top + 34, 15 + s.then * 2, 0);
  },
  fx: { drop(k) { k.sound("tick", .07); }, knock(k, e) { k.sound("thud", e.p * .4); }, merge(k, e) { k.sound("note", clamp(e.k + e.n - 1, 0, 15), .2); k.sound("thud", .2 + e.k * .07); k.burst(e.x, e.y, e.hue, { n: 10 + e.k * 3, speed: 180 + e.k * 34, size: 5 + e.k * .5 }); k.ring(e.x, e.y, e.r * 1.6, "#fff", 6); k.shake(1 + e.k); k.say(e.x, e.y - e.r, "+" + e.gain, "#fff", 18 + e.k * 2); k.buzz(6 + e.k * 4); } },
  bot(s, m) { if (m.hold > 0) { m.hold--; return { down: true, x: m.x, y: 300 }; } if (m.hold === 0) { m.hold = -1; m.rest = 60 + Math.round(m.r() * 40); return { down: false }; } if (--m.rest > 0 || s.wait) return { down: false }; let best = null; for (let x = 40; x <= 360; x += 10) { let topY = floor(s), hit = null; const r = SIZES[s.now]; for (const c of s.list) { const dx = Math.abs(c.x - x); if (dx < c.r + r) { const y = c.y - Math.sqrt(Math.pow(c.r + r, 2) - dx * dx); if (y < topY) { topY = y; hit = c; } } } let v = topY * .5 + m.r() * (1 - m.skill) * 260; if (hit?.k === s.now) v += 220; else if (hit) v -= Math.abs(hit.k - s.now) * 14; v -= x * .12; if (!best || v > best.v) best = { v, x }; } m.x = best.x; m.hold = 14; return { down: true, x: best.x, y: 300 }; },
};
