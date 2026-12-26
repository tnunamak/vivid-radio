// The brushes every game shares.
import { TAU } from "./run.mjs";
const glows = new Map(), skies = new Map();
export function sky(g, s, ...colors) {
  const key = colors.join() + s.H; let f = skies.get(key);
  if (!f) { f = g.createLinearGradient(0, 0, 0, s.H); colors.forEach((c, i) => f.addColorStop(i / (colors.length - 1), c)); if (skies.size > 40) skies.clear(); skies.set(key, f); }
  g.fillStyle = f; g.fillRect(-260, -260, s.W + 520, s.H + 520);
}
function lamp(color) {
  let c = glows.get(color); if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.fillStyle = color; g.fillRect(0, 0, 64, 64); f.addColorStop(0, "#000"); f.addColorStop(.35, "#0007"); f.addColorStop(1, "#0000"); g.globalCompositeOperation = "destination-in"; g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  if (glows.size > 80) glows.clear(); glows.set(color, c); return c;
}
export function glow(g, x, y, r, color, a = 1, add = true) { if (a <= 0) return; const was = g.globalCompositeOperation, al = g.globalAlpha; if (add) g.globalCompositeOperation = "lighter"; g.globalAlpha = al * Math.min(1, a); g.drawImage(lamp(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = al; g.globalCompositeOperation = was; }
export function disc(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = fill; g.fill(); }
export function ring(g, x, y, r, color, w = 2) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.strokeStyle = color; g.lineWidth = w; g.stroke(); }
export function line(g, pts, color, w, close) { if (pts.length < 2) return; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); if (close) g.closePath(); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.stroke(); }
// A rectangle with round corners, as a path. Older phones cannot draw one by themselves.
export function rounded(g, x, y, w, h, r) { if (g.roundRect) return g.roundRect(x, y, w, h, r); r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function box(g, x, y, w, h, r, fill) { g.beginPath(); rounded(g, x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } }
export function text(g, str, x, y, size, color, align = "center", weight = 800) { g.font = weight + " " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(str, x, y); }
// A score short enough to read in passing: 950, 12,300, 340k, 1.25M.
export const fmt = n => n < 99999.5 ? String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",") : n < 999500 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 9.995e6 ? 2 : 1) + "M";
// Big words with a dark edge, to be read over anything. edge is how wide it is.
export function big(g, str, x, y, size, color, edge = 7, dark = "#240c2ce0") { g.font = "900 " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = edge; g.strokeStyle = dark; g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y); }
// Words that turn a corner. Returns how many lines they took.
export function wrap(g, str, x, y, wide, size, color, align = "center", most = 3, weight = 650) {
  g.font = weight + " " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; const lines = [""];
  for (const word of str.split(" ")) { const more = lines.at(-1) ? lines.at(-1) + " " + word : word; if (g.measureText(more).width > wide && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = more; }
  lines.slice(0, most).forEach((q, i) => text(g, q, x, y + i * size * 1.24, size, color, align, weight)); return Math.min(most, lines.length);
}
// Two eyes make anything alive. They look where they are told.
export function eyes(g, x, y, r, lx = 0, ly = 0, { shut = false, gap = .34, ink = "#14202e" } = {}) {
  const l = Math.hypot(lx, ly) || 1, k = Math.min(1, Math.hypot(lx, ly)), ox = lx / l * k * r * .09, oy = ly / l * k * r * .09;
  for (const side of [-1, 1]) {
    const ex = x + side * r * gap, ey = y;
    if (shut) { g.beginPath(); g.arc(ex, ey - r * .04, r * .14, .15 * Math.PI, .85 * Math.PI); g.strokeStyle = ink; g.lineWidth = Math.max(1.2, r * .07); g.lineCap = "round"; g.stroke(); continue; }
    disc(g, ex, ey, r * .23, "#fff"); disc(g, ex + ox, ey + oy, r * .13, ink); disc(g, ex + ox - r * .045, ey + oy - r * .05, r * .045, "#fff");
  }
}
export function ball(g, x, y, r, color, light = "#ffffff55") { disc(g, x, y, r, color); g.beginPath(); g.ellipse(x - r * .3, y - r * .42, r * .36, r * .2, -.6, 0, TAU); g.fillStyle = light; g.fill(); }
export function fish(g, x, y, r, a, color, wag = 0) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, r, r * .56, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-r * .7, 0); g.lineTo(-r * 1.55, -r * .52 + wag * r * .4); g.lineTo(-r * 1.3, wag * r * .3); g.lineTo(-r * 1.55, r * .52 + wag * r * .4); g.closePath(); g.fill();
  disc(g, r * .48, -r * .12, r * .15, "#fff"); disc(g, r * .52, -r * .12, r * .08, "#14202e"); g.restore();
}
export function spikes(g, x, y, r, n, fill, turn = 0) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = turn + i / (n * 2) * TAU, q = i % 2 ? r * .68 : r * 1.25; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = fill; g.fill(); }
