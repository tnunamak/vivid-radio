// How a pufferfish looks, seen from above. Nothing here changes a match.
// The breath can be read from across the pool: held, the cheeks bulge and the fish is round;
// spent, it is slim and pale with half shut eyes. The tail is a loose chain, so a launch cracks it
// and a dead stop folds it over the nose.
import { TAU, clamp } from "../../kit/run.mjs";
import { disc, eyes } from "../../kit/ink.mjs";
export const SKIN = [
  { body: "#ffc23d", dark: "#a85a12", belly: "#fff3cf", edge: "#7a3d0c", line: "#ffd879", cheek: "#ff9a4d", shine: "#ffe2b8" },
  { body: "#c65b9b", dark: "#5a1f58", belly: "#ffe0ee", edge: "#48164a", line: "#ff9ccb", cheek: "#ff86b4", shine: "#ffe0ee" },
];
const LINKS = 5, GAP = 6;
export function createLook(f, a = -Math.PI / 2) {
  const it = { a, big: 0, bigv: 0, hold: 0, full: f.breath === false ? 0 : 1, squash: 0, swell: 0, born: 0, tail: [] };
  for (let i = 0; i < LINKS; i++) { const x = f.x - Math.cos(a) * (14 + i * GAP), y = f.y - Math.sin(a) * (14 + i * GAP); it.tail.push({ x, y, px: x, py: y }); } return it;
}
// Once every step. wind is 0 to 1 while the fish is being drawn back.
export function moveLook(it, f, dt, wind = 0, t = 0) {
  const v = Math.hypot(f.vx, f.vy); if (v > 25) { const want = Math.atan2(f.vy, f.vx), d = Math.atan2(Math.sin(want - it.a), Math.cos(want - it.a)); it.a += d * Math.min(1, dt * 30); }
  it.born = Math.min(1, it.born + dt / .14); it.full += ((f.breath ? 1 + .32 * it.swell : 0) - it.full) * Math.min(1, dt * 14); it.squash *= Math.exp(-dt * 14);
  it.hold = Math.max(0, it.hold - dt); const want = it.hold > 0 ? 1 : 0, stiff = want ? 1900 : 260; it.bigv += ((want - it.big) * stiff - it.bigv * (want ? 46 : 26)) * dt; it.big += it.bigv * dt;
  const back = it.a + Math.PI, root = { x: f.x + Math.cos(back) * 12, y: f.y + Math.sin(back) * 12 }; let from = root;
  it.tail.forEach((p, i) => {
    const vx = (p.x - p.px) * .93, vy = (p.y - p.py) * .93; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy;
    const curl = wind * (1.15 + .55 * i) + Math.sin(t * (v > 40 ? 26 : 3.2 + wind * 40) - i * .9) * (v > 40 ? .12 + v / 2600 : .1 + wind * .05), a = back + curl * (wind ? 1 : i / 2.5), k = Math.min(1, dt * (wind ? 34 : it.big > .1 ? 1 : 9));
    p.x += (from.x + Math.cos(a) * GAP - p.x) * k; p.y += (from.y + Math.sin(a) * GAP - p.y) * k;
    const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy) || 1; p.x = from.x + dx / d * GAP; p.y = from.y + dy / d * GAP; from = p;
  });
}
export function drawFish(g, it, f, { look = null, side = f.side, dim = 1, t = 0 } = {}) {
  const c = SKIN[side], big = Math.max(0, it.big), v = Math.hypot(f.vx, f.vy), full = it.full, pop = .4 + .6 * it.born, long = 1 + Math.min(.42, v / 1500), breathe = full * Math.sin(t * 3 + (f.id ?? 0)) * .03;
  g.save(); g.globalAlpha *= dim; g.fillStyle = "#0a2a3040"; g.beginPath(); g.ellipse(f.x + 5, f.y + 8, 17 + big * 26, 14 + big * 24, 0, 0, TAU); g.fill();
  // The tail, over the face when a stop folds it there.
  const tail = () => { g.beginPath(); g.moveTo(f.x + Math.cos(it.a + Math.PI) * 9, f.y + Math.sin(it.a + Math.PI) * 9); for (const p of it.tail.slice(0, 4)) g.lineTo(p.x, p.y); g.strokeStyle = c.edge; g.lineWidth = 9; g.lineCap = g.lineJoin = "round"; g.stroke(); g.strokeStyle = c.body; g.lineWidth = 5.5; g.stroke();
    const e = it.tail[4], b = it.tail[2], a = Math.atan2(e.y - b.y, e.x - b.x); g.save(); g.translate(it.tail[3].x, it.tail[3].y); g.rotate(a); g.beginPath(); g.moveTo(-2, 0); g.lineTo(13, -9); g.quadraticCurveTo(8, 0, 13, 9); g.closePath(); g.fillStyle = side ? c.belly : c.dark; g.strokeStyle = c.edge; g.lineWidth = 2; g.stroke(); g.fill(); g.restore(); };
  if (big < .12) tail();
  if (big < .55) {
    g.save(); g.translate(f.x, f.y); g.rotate(it.a); g.scale(pop, pop); const wide = (10.5 + 5 * full) * (1 + breathe) / long ** .7 + big * 22 + it.squash * 4, tall = 16.5 * long + big * 18 - it.squash * 4;
    for (const s of [-1, 1]) { g.save(); g.scale(1, s); g.beginPath(); g.moveTo(-1, wide - 4); g.quadraticCurveTo(-8, wide + 9 + Math.sin(t * 9) * 2, -13, wide + 3); g.quadraticCurveTo(-8, wide, -8, wide - 5); g.fillStyle = c.dark; g.fill(); g.restore(); }
    g.beginPath(); g.ellipse(0, 0, tall, wide, 0, 0, TAU); g.fillStyle = c.body; g.fill(); g.save(); g.clip();
    if (side) { g.strokeStyle = c.dark; g.lineWidth = 3.4; for (let x = -13; x < 6; x += 7.5) { g.beginPath(); g.moveTo(x * long, -wide); g.quadraticCurveTo((x + 4) * long, 0, x * long, wide); g.stroke(); } } else { for (const [x, y, r] of [[-10, -4, 3], [-9, 5, 2.4], [-2, 0, 3.1], [-3, -9, 2.3], [-2, 9, 2.4], [4, -5, 1.7], [4, 5, 1.7]]) { g.beginPath(); g.ellipse(x * long, y * wide / 15, r * long * (1 + v / 900), r, 0, 0, TAU); g.fillStyle = c.dark; g.fill(); } }
    if (full < .5) { g.fillStyle = "#cfd8d466"; g.fillRect(-40, -40, 80, 80); } g.restore();
    g.beginPath(); g.ellipse(0, 0, tall, wide, 0, 0, TAU); g.strokeStyle = c.edge; g.lineWidth = 2; g.stroke();
    // Cheeks: two blushing balloons beside the mouth. This is the telltale.
    if (full > .08) for (const s of [-1, 1]) { const q = 8.6 * full * (1 + breathe * 3), y = s * (wide - 4.5); g.beginPath(); g.ellipse(3, y, q + 1.6, q * .9 + 1.6, 0, 0, TAU); g.fillStyle = c.edge; g.fill(); g.beginPath(); g.ellipse(3, y, q, q * .9, 0, 0, TAU); g.fillStyle = c.cheek; g.fill(); g.beginPath(); g.arc(3, y, q * .6, s > 0 ? .2 : -1.4, s > 0 ? 1.4 : -.2); g.strokeStyle = c.shine; g.lineWidth = 1.8; g.lineCap = "round"; g.stroke(); }
    let lx = 1, ly = 0; if (look) { const a = Math.atan2(look.y - f.y, look.x - f.x) - it.a; lx = Math.cos(a); ly = Math.sin(a); }
    for (const s of [-1, 1]) { const y = s * 5.4; disc(g, 10, y, 5.6, c.edge); disc(g, 10, y, 4.7, "#fff"); disc(g, 10 + lx * 1.7, y + ly * 1.7, 2.7, "#14202e"); if (full < .4) { g.beginPath(); g.arc(10, y, 5.2, Math.PI * .5, Math.PI * 1.5); g.fillStyle = c.edge; g.fill(); } }
    disc(g, 17 * long, 0, 2.2, c.edge); g.restore();
  } else {
    // For a blink, a face as wide as a saucer.
    const r = 16 + big * 25; g.save(); g.translate(f.x, f.y); g.rotate(Math.sin(t * 60) * .04 * clamp(big, 0, 1));
    g.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, q = i % 2 ? r * .95 : r + 8 * big; g[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = c.belly; g.strokeStyle = c.edge; g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke(); g.fill();
    disc(g, 0, 0, r * .95, c.body); g.save(); g.beginPath(); g.arc(0, 0, r * .95, 0, TAU); g.clip(); if (side) { g.strokeStyle = c.dark; g.lineWidth = 6; for (const x of [-.75, -.4, 0, .4, .75]) { g.beginPath(); g.moveTo(x * r, -r); g.quadraticCurveTo(x * r * .7, -r * .55, x * r * .6, -r * .42); g.stroke(); } } else for (const [x, y, q] of [[-.6, -.55, .12], [0, -.74, .13], [.6, -.55, .12], [-.8, -.1, .08], [.8, -.1, .08], [.3, -.5, .07], [-.3, -.5, .07]]) disc(g, x * r, y * r, q * r, c.dark);
    g.beginPath(); g.ellipse(0, r * .55, r * .78, r * .6, 0, 0, TAU); g.fillStyle = c.belly; g.fill(); g.restore();
    eyes(g, 0, -r * .1, r * 1.15, 0, .3, { gap: .4 }); g.beginPath(); g.ellipse(0, r * .38, r * .15, r * .2, 0, 0, TAU); g.fillStyle = c.edge; g.fill();
    for (const s of [-1, 1]) { g.globalAlpha = .5; disc(g, s * r * .62, r * .28, r * .14, "#ff8f7a"); g.globalAlpha = 1; } g.restore();
  }
  if (big >= .12 && big < .55) tail(); g.restore();
}
