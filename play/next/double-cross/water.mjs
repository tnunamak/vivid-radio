import { W, H, clamp } from "../../kit/run.mjs";
import { big, box, disc, glow, line, ring, sky, text } from "../../kit/ink.mjs";
import { N } from "./rules.mjs";

const ice = "#88f5ff", fire = "#ff8b46", gold = "#ffe88b", deep = "#042534";
const color = [ice, fire], light = ["#f7ffff", "#ffca7d"], name = ["YOU", "CPU"];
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

function wake(g, w, i, pinned, t) {
  if (w.length < 2) return;
  line(g, w, deep, 6);
  line(g, w, color[i] + "33", 10);
  line(g, w, i ? fire : ice, pinned ? 5 : 3.7);
  if (i) {
    g.setLineDash([6, 10]); line(g, w, "#9f4125", 2.8); g.setLineDash([]);
  } else line(g, w, "white", 1.25);
  if (pinned) {
    g.setLineDash([4, 12]); g.lineDashOffset = -t * 48;
    line(g, w, i ? "#fffadc" : "#0d708a", 2.6); g.setLineDash([]); g.lineDashOffset = 0;
  }
  // Loose strands travel with the oldest end.
  const a = w[0], b = w[Math.min(w.length - 1, 5)];
  g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  for (const j of [-1, 0, 1]) line(g, [{ x: 4, y: 0 }, { x: -6, y: j * 2 }, { x: -13 + j * 3, y: j * 4 + Math.sin(t * 8 + j) * 2 }], color[i] + "ac", 1.5);
  g.restore();
}

function pearl(g, p, t) {
  glow(g, p.x, p.y, 35, gold, .6);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const r = 16 + Math.sin(6 * t) * 2;
    line(g, [p, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }], gold, 2);
  }
  disc(g, p.x, p.y, 11, deep);
  for (const i of [0, 1]) {
    const a = i * Math.PI + t;
    g.beginPath(); g.arc(p.x, p.y, 9, a, a + Math.PI);
    g.lineWidth = 3.5; g.strokeStyle = color[i]; g.stroke();
  }
  disc(g, p.x, p.y, 5, "#fff6af"); disc(g, p.x - 1, p.y - 1, 2.8, "white");
}

function invitation(g, s, h, i, t) {
  if (!h) return;
  const p = h.p, head = s.needles[i], a = Math.atan2(p.y - head.y, p.x - head.x);
  const dx = p.x - head.x, dy = p.y - head.y;
  const span = Math.hypot(dx, dy);
  if (span < 12) return;
  const x = head.x + dx * .52 - Math.sin(a) * 5, y = head.y + dy * .52 + Math.cos(a) * 5;
  g.save(); g.setLineDash([3, 7]); g.lineDashOffset = -t * 38;
  line(g, [head, { x, y }, p], color[i], 2.6);
  g.restore();
  arrow(g, x, y, a, 9, deep);
  arrow(g, x, y, a, 6, color[i]);
  if (span > 24) ring(g, p.x, p.y, 8, color[i], 2);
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
  for (const [j, path] of e.paths.entries()) {
    line(g, path, c, 9);
    line(g, path, deep, 5);
    line(g, path, color[e.pearl ? j : i], 3.5);
  }
  if (e.pearl) ring(g, e.pearl.x, e.pearl.y, 8, gold, 2);
  if (age < .45) ring(g, e.x, e.y, 8 + 70 * age, light[i], 5 - age * 9);
  g.restore();
}

function closingMark(g, e, age) {
  if (e.pearl && e.catch.length && age < 1) {
    const i = e.side, c = color[i], path = e.paths[i], p = path[Math.max(0, path.length - 9)];
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    g.save();
    g.globalAlpha = clamp((1 - age) * 3, 0, 1);
    ring(g, e.x, e.y, 13, c, 2);
    if (age > .1) {
      disc(g, e.x, e.y, 12, deep);
      arrow(g, e.x, e.y, a, 9, c);
    }
    g.restore();
  }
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
  const label = (e.pearl ? (e.side ? "CPU stole " : "You stole ") : name[e.side] + " +") + e.catch.length;
  const x = clamp(e.x, 67, W - 67);
  const top = Math.min(...e.polygon.map(p => p.y)), bottom = Math.max(...e.polygon.map(p => p.y));
  const lift = 33 + Math.min(1, age * 2) * 20;
  const y = top > N.top + 60 ? top - lift : Math.min(bottom + lift, H - 65);
  g.save(); g.globalAlpha = clamp((1.32 - age) * 4, 0, 1);
  const w = e.pearl ? 124 : 88;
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
    const w = 127 * Math.min(1, s.score[i] / N.goal);
    if (w) box(g, i ? 385 - w : 15, 62, w, 4, 2, color[i]);
  }
}

export function draw(g, s, { clock, spines, tails, effects, hints, whose, started, taught, practice, quiet, calm }) {
  const t = calm ? 0 : clock;
  sky(g, pool, "#041823", "#084458", "#063547", "#041823");
  for (let i = 0; i < 88; i++) {
    const x = (i * 137.64 + 3 * Math.sin(t + i)) % W, y = 89 + (i * 76.37 + t * 3) % 604;
    disc(g, x, y, i % 3 * .4 + .6, "#86e5e92e");
  }
  for (const h of hints) if (h) shape(g, h.polygon, "#ffe67742");
  for (const e of effects) {
    const age = clock - e.at;
    if (e.kind === "loop") patch(g, e, e.finish ? Math.min(.7, age) : age);
    if ((e.kind === "pin" || e.kind === "drop") && age < .42) {
      g.save(); g.globalAlpha = 1 - age / .42;
      ring(g, e.x, e.y, 11 + age * 80, gold, 3); g.restore();
    }
  }
  for (const f of s.fish) {
    const a = Math.atan2(f.vy, f.vx), wag = Math.sin(f.id + t * 9) * 1.8;
    fry(g, f.x, f.y + 4, a, wag, 1, "#031c2e77");
    fry(g, f.x, f.y, a, wag, 1, whose?.has(f.id) ? color[whose.get(f.id)] : undefined);
  }
  for (const [i, n] of s.needles.entries()) wake(g, n.wake, i, s.pearl, t);
  for (const [i, h] of hints.entries()) invitation(g, s, h, i, t);
  for (const e of effects) if (e.kind === "loop") {
    breach(g, e, clock - e.at, calm, quiet);
    closingMark(g, e, clock - e.at);
  }
  for (const [i, n] of s.needles.entries()) needle(g, n, i, spines[i], calm ? 0 : t * 5 + tails[i]);
  if (s.pearl) {
    pearl(g, s.pearl, t);
    // The pearl may sit under a tail, but never hide a steering point.
    for (const [i, n] of s.needles.entries()) if (Math.hypot(n.x - s.pearl.x, n.y - s.pearl.y) < 15) {
      disc(g, n.x, n.y, 3.5, deep); disc(g, n.x, n.y, 2.5, color[i]);
    }
  }
  if (!practice) board(g, s, effects, clock);
  if (!taught && (!started || !s.score[0] && s.t < 3 && Math.hypot(s.needles[0].x - 166, s.needles[0].y - 456) < 34)) {
    const [x, y] = N.opening;
    const end = x + 92 + Math.sin(t * 5) * 8;
    line(g, [{ x: x + 18, y: y - 55 }, { x: end, y: y - 55 }], "white", 2);
    arrow(g, end, y - 55, 0, 8, "white");
    big(g, "Drag right to cross your wake", 196, y + 89, 18, "white", 5, deep);
    if (!started) {
      text(g, "YOU", x - 8, y - 80, 13, ice);
      text(g, "CPU", s.needles[1].x + 18, s.needles[1].y - 24, 13, light[1]);
    }
  }
  const tip = s.pearl ? "Cross again to steal" : started && !taught && s.t < 8 ? "Circle fish to score" : "DOUBLE CROSS";
  text(g, tip, 200, 736, 14, s.pearl ? gold : "#94cacc");
  if (s.over) {
    const end = effects.find(e => e.kind === "end");
    if (clock - end.at > .65) {
      const y = s.needles[s.winner ?? 0].y > H / 2 ? 216 : 545;
      box(g, 45, y - 53, 310, 106, 22, "#021822ed");
      text(g, s.winner === null ? "Draw" : s.winner ? "CPU wins" : "You win", 200, y - 14, 30, light[s.winner] ?? gold);
      text(g, "Touch to race again", 200, y + 22, 17, "white");
    }
  }
}
