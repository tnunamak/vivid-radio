import { W, H, clamp } from "../../kit/run.mjs";
import { big, box, disc, glow, line, ring, sky, text } from "../../kit/ink.mjs";
import { SNAP as N } from "./rules.mjs";
import { arrived, freed, thick } from "./sight.mjs";

const ice = "#88f5ff", fire = "#ff8b46", gold = "#ffe88b", deep = "#042534";
const color = [ice, fire], light = ["#f7ffff", "#ffca7d"], name = ["YOU", "RED"];
const pool = { W, H };
function shape(g, points, fill) {
  g.beginPath();
  for (const p of points) g.lineTo(p.x, p.y);
  g.closePath();
  g.fillStyle = fill;
  g.fill("evenodd");
}
function arrow(g, x, y, a, r, fill) {
  g.save(); g.translate(x, y); g.rotate(a);
  shape(g, [{ x: r, y: 0 }, { x: -r, y: -r * .79 }, { x: -r * .45, y: 0 }, { x: -r, y: r * .79 }], fill);
  g.restore();
}
function fry(g, x, y, a, wag, scale = 1, tint = "#fff0ae") {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(scale, scale);
  g.fillStyle = tint;
  g.beginPath();
  g.moveTo(7, 0); g.quadraticCurveTo(3, -6, -5, -.9);
  g.lineTo(-10, wag - 3.8); g.lineTo(-9, wag); g.lineTo(-10, wag + 3.8);
  g.lineTo(-5, .9); g.quadraticCurveTo(3, 6, 7, 0);
  if (scale > 1) { g.lineWidth = 1.8; g.strokeStyle = deep; g.stroke(); }
  g.fill();
  disc(g, 3.4, -.4, 1.1, deep);
  g.restore();
}

// A chain of headings, delayed from bill to tail. The point at the
// front of the beak is the exact end of the scoring line.
function needle(g, n, side, spine, t) {
  const speed = n.speed / N.speed, path = [], widths = [0, 2, 6, 6.8, 5.2, 3, 1.2];
  let x = n.x, y = n.y;
  for (let i = 0; i < spine.length; i++) {
    const a = spine[i] + Math.sin(t - i) * (i / 6) ** 2 * (.25 + .38 * speed);
    const dx = Math.cos(a), dy = Math.sin(a);
    if (i) { x -= dx * (i === 1 ? 10 : 5.5); y -= dy * (i === 1 ? 10 : 5.5); }
    path.push({ x, y, dx, dy });
  }
  const offset = (i, v, u = 0) => {
    const p = path[i];
    return { x: p.x - p.dy * v + p.dx * u, y: p.y + p.dx * v + p.dy * u };
  };
  glow(g, n.x, n.y, 32, color[side], .28);
  for (const sign of [-1, 1]) {
    if (speed > .1) line(g, [offset(1, 4 * sign), offset(3, 10 * sign), offset(5, 14 * sign), offset(6, 17 * sign, -7)], color[side] + "65", 1.25);
    shape(g, [offset(2, 2 * sign), offset(4, 11 * sign), offset(4, 2 * sign)], color[side]);
  }
  shape(g, [path.at(-1), offset(6, -7, -8), offset(6, 0, -5), offset(6, 7, -8)], color[side]);
  const body = widths.map((w, i) => offset(i, w)).concat(widths.map((w, i) => offset(i, -w)).reverse());
  line(g, body, deep, 3, true);
  shape(g, body, side ? fire : "#dfffff");
  if (side) for (const i of [2, 3, 4]) line(g, [offset(i, -widths[i]), offset(i, widths[i], -2)], "#913d24", 2.3);
  else line(g, path.slice(2), "#16bbcf", 2.4);
  line(g, [path[0], offset(2, -3), offset(4, -3)], light[side], 1.8);
  const eye = offset(2, -1, 1);
  disc(g, eye.x, eye.y, 2.6, deep); disc(g, eye.x - .6, eye.y - .7, .85, "white");
  disc(g, n.x, n.y, 2.2, light[side]);
}

// Thick where it can be cut, thin where it can't. Red's is wider and lies below, so both can be seen where they run
// on top of each other.
function wake(g, w, i, t) {
  if (w.length < 2) return;
  const first = w[0].d, last = w.at(-1).d, strong = w.filter(p => thick(first, last, p.d) > 0);
  line(g, w, color[i] + "22", 9);
  line(g, w, deep, i ? 5.5 : 4.2);
  line(g, w, color[i], i ? 3.4 : 2.2);
  if (strong.length > 1) {
    line(g, strong, deep, i ? 13 : 8);
    line(g, strong, color[i], i ? 10.5 : 6);
    g.setLineDash(i ? [5, 9] : [3, 7]); line(g, strong, i ? "#9f4125" : "white", i ? 6 : 2.6); g.setLineDash([]);
  }
  // Loose strands travel with the oldest end.
  const a = w[0], b = w[Math.min(w.length - 1, 5)];
  g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  for (const j of [-1, 0, 1]) line(g, [{ x: 4, y: 0 }, { x: -6, y: j * 2 }, { x: -13 + j * 3, y: j * 4 + Math.sin(t * 8 + j) * 2 }], color[i] + "ac", 1.5);
  g.restore();
}

// Somebody is about to cut a line: a stroke through it at the place, in a ring that fills up until the cut comes.
function warning(g, s, m, t) {
  const n = s.needles[m.side], a = Math.atan2(m.y - n.y, m.x - n.x), far = Math.hypot(m.x - n.x, m.y - n.y), c = color[m.side], r = m.side ? 17 : 13;
  g.save(); g.globalAlpha = m.show;
  if (m.side) for (let d = 26 + t * 40 % 16; d < far - 26; d += 16) arrow(g, n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, a, 6, c);
  ring(g, m.x, m.y, r, deep, 6); ring(g, m.x, m.y, r, c + "77", 2.5);
  g.beginPath(); g.arc(m.x, m.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * m.sure); g.strokeStyle = c; g.lineWidth = 4; g.stroke();
  const x = -Math.sin(m.along) * (r + 5), y = Math.cos(m.along) * (r + 5), stroke = [{ x: m.x - x, y: m.y - y }, { x: m.x + x, y: m.y + y }];
  line(g, stroke, deep, 8); line(g, stroke, light[m.side], 4.4);
  g.restore();
}

// A broken line: the piece that is lost falls apart from the break to its old end, and its owner tumbles.
function broken(g, e, age, s) {
  if (age > 1.15) return;
  const last = e.dead.at(-1).d, long = last - e.dead[0].d, rest = e.dead.filter(p => p.d <= last - long * clamp((age - .25) / .9, 0, 1));
  g.save(); g.globalAlpha = clamp(1.15 - age, 0, 1);
  for (let i = 0; i < rest.length - 4; i += 9) { // Crumbs that drift away from where the line was.
    const a = rest[i], b = rest[i + 4], off = Math.sin(i * 7) * 26 * age, x = -(b.y - a.y), y = b.x - a.x, far = Math.hypot(x, y) || 1;
    line(g, [a, b].map(p => ({ x: p.x + x / far * off, y: p.y + y / far * off })), color[e.side], e.side ? 5 : 3.6);
  }
  g.restore();
  if (age < .5) { glow(g, e.x, e.y, 55, gold, 1 - age / .5); ring(g, e.x, e.y, 10 + 95 * age, gold, 5 - 8 * age); }
  const lost = s.needles[e.side];
  if (age < .95) for (let i = 0; i < 6; i++) { const p = (age * 1.5 + i / 6) % 1; ring(g, lost.x + 24 * Math.sin(i * 2.4 + 1), lost.y + 14 * Math.cos(i * 1.9) - 34 * p, 3 + i % 3 * 2, color[e.side], 1.6 * Math.sin(p * Math.PI)); }
}

function patch(g, e, age) {
  const i = e.side, won = e.catch.length, c = color[i];
  g.save();
  g.globalAlpha = won ? clamp((1.14 - age) * 1.7, 0, 1) : clamp(1 - age * 2.6, 0, 1);
  shape(g, e.polygon, won ? c + "87" : deep + "88");
  if (won && i === 1) {
    g.save(); g.clip("evenodd");
    for (let x = -H; x < W; x += 13) line(g, [{ x, y: 0 }, { x: x + H, y: H }], "#ffc47171", 5);
    g.restore();
  }
  for (const path of e.paths) {
    line(g, path, c, 9);
    line(g, path, deep, 5);
    line(g, path, c, 3.5);
  }
  if (age < .45) ring(g, e.x, e.y, 8 + 70 * age, light[i], 5 - age * 9);
  g.restore();
}

function breach(g, e, age, calm, quiet) {
  for (const [j, f] of e.catch.entries()) {
    const p = clamp((age - .065 * Math.min(j, 5)) / .69, 0, 1);
    if (p === 1) continue;
    if (p === 0) { fry(g, f.x, f.y, Math.atan2(f.vy, f.vx), 0); continue; }
    const up = 4 * p * (1 - p), side = e.side ? 1 : -1;
    const travel = calm ? 8 : 26 + f.id % 3 * 9;
    const high = calm ? 16 : 48 + f.id % 4 * 11;
    const x = f.x + side * travel * p, y = f.y - high * up;
    const angle = Math.atan2(high * (8 * p - 4), side * travel);
    ring(g, f.x, f.y, 3 + 12 * p, "#fffcdd90", 1.6);
    const tail = Math.max(0, p - .12);
    line(g, [{ x: f.x + side * travel * tail, y: f.y - high * 4 * tail * (1 - tail) }, { x, y }], "#ffffff90", 2);
    glow(g, x, y, 24, color[e.side], .6);
    fry(g, x, y, angle, Math.sin(30 * p), 1 + up * .55, color[e.side]);
  }
  if (!e.catch.length || quiet) return;
  const label = name[e.side] + " +" + e.catch.length;
  const x = clamp(e.x, 67, W - 67);
  const top = Math.min(...e.polygon.map(p => p.y)), bottom = Math.max(...e.polygon.map(p => p.y));
  const lift = 33 + Math.min(1, age * 2) * 20;
  const y = top > N.top + 60 ? top - lift : Math.min(bottom + lift, H - 65);
  g.save(); g.globalAlpha = clamp((1.32 - age) * 4, 0, 1);
  const w = 88;
  box(g, x - w / 2, y - 15, w, 30, 15, color[e.side]);
  text(g, label, x, y, 17, deep);
  g.restore();
}

function board(g, s, effects, clock) {
  const time = Math.max(0, Math.ceil(N.seconds - s.t));
  text(g, "0:" + String(time).padStart(2, "0"), W / 2, 31, 27, time <= 5 ? gold : "#fff");
  text(g, "FIRST TO " + N.goal, W / 2, 58, 12, "#99cdd0");
  for (const i of [0, 1]) {
    const x = i ? 365 : 35, sign = i ? -1 : 1;
    const hit = effects.some(e => e.side === i && e.catch?.length && clock - e.at < .55);
    if (hit) glow(g, x, 37, 60, color[i], .5);
    text(g, s.score[i], x, 37, hit ? 40 : 33, light[i]);
    text(g, name[i], x + sign * 50, 34, 15, color[i]);
    box(g, i ? 258 : 15, 62, 127, 4, 2, "#e2fffe28");
    const w = 127 * arrived(s, i, effects, clock, () => .5);
    if (w) box(g, i ? 385 - w : 15, 62, w, 4, 2, color[i]);
  }
}

export function draw(g, s, { clock, spines, tails, effects, whose, marks, next, started, taught, practice, quiet, calm }) {
  const t = calm ? 0 : clock;
  sky(g, pool, "#041823", "#084458", "#063547", "#041823");
  for (let i = 0; i < 88; i++) {
    const x = (i * 137.64 + 3 * Math.sin(t + i)) % W, y = 89 + (i * 76.37 + t * 3) % 604;
    disc(g, x, y, i % 3 * .4 + .6, "#86e5e92e");
  }
  for (const e of effects) {
    const age = clock - e.at;
    if (e.kind === "loop") patch(g, e, e.finish ? Math.min(.7, age) : age);
  }
  const loose = freed(effects, clock);
  for (const f of s.fish) {
    const p = loose.get(f.id), up = p === undefined ? 0 : Math.sin(p * Math.PI); // Its loop was cut: it leaps up, gold again.
    if (up) ring(g, f.x, f.y, 6 + 13 * p, gold, 2.4 * (1 - p));
    const a = Math.atan2(f.vy, f.vx), wag = Math.sin(f.id + t * 9) * 1.8;
    fry(g, f.x, f.y + 4, a, wag, 1, "#031c2e77");
    fry(g, f.x, f.y - (calm ? 0 : 9 * up), a, wag, 1 + .7 * up, whose?.has(f.id) ? color[whose.get(f.id)] : undefined);
  }
  for (const i of [1, 0]) wake(g, s.needles[i].wake, i, t);
  for (const e of effects) if (e.kind === "snap") broken(g, e, clock - e.at, s);
  for (const e of effects) if (e.kind === "loop") {
    breach(g, e, clock - e.at, calm, quiet);
  }
  for (const [i, n] of s.needles.entries()) needle(g, n, i, spines[i], calm ? 0 : t * 5 + tails[i]);
  for (const m of marks) warning(g, s, m, t);
  if (!practice) board(g, s, effects, clock);
  if (!taught && (!started || !s.score[0] && s.t < 3 && Math.hypot(s.needles[0].x - 166, s.needles[0].y - 456) < 34)) {
    const [x, y] = N.opening;
    const end = x + 92 + Math.sin(t * 5) * 8;
    line(g, [{ x: x + 18, y: y - 55 }, { x: end, y: y - 55 }], "white", 2);
    arrow(g, end, y - 55, 0, 8, "white");
    big(g, "Drag right to cross your wake", 196, y + 89, 18, "white", 5, deep);
    if (!started) {
      if (!practice && !quiet && !taught) text(g, "Level " + s.level, W / 2, 122, 18, "white");
      text(g, "YOU", x - 8, y - 80, 13, ice);
      text(g, "RED", s.needles[1].x + 18, s.needles[1].y - 24, 13, light[1]);
    }
  }
  const tip = started && !taught && s.t < 8 ? "Circle fish to score" : "DOUBLE CROSS";
  text(g, tip, 200, 736, 14, "#94cacc");
  if (s.over) {
    const end = effects.find(e => e.kind === "end");
    if (clock - end.at > .65) {
      const y = s.needles[s.winner ?? 0].y > H / 2 ? 216 : 545;
      box(g, 45, y - 53, 310, 128, 22, "#021822ed");
      text(g, s.winner === null ? "Draw" : s.winner ? "Red wins" : "You win", 200, y - 14, 30, light[s.winner] ?? gold);
      text(g, "Touch to race again", 200, y + 22, 17, "white");
      text(g, "Next: level " + next, 200, y + 50, 16, "#94cacc");
    }
  }
}
