import { NAME } from "./name.mjs";
import { W, H, clamp, mix } from "../../kit/run.mjs";
import { big, box, disc, glow, line, ring, sky, text } from "../../kit/ink.mjs";
import { LAST, LEVELS, SNAP as N } from "./rules.mjs";
import { PLACE, heard, rule } from "./drawing.mjs";
import { BEATEN, STILL, VIOLET } from "./evening.mjs";
import { arrived, freed, ripe, scored } from "./sight.mjs";
import { under } from "../../kit/moment.mjs";
import { ended, runs } from "./last.mjs";

const ice = "#88f5ff", fire = "#ff8b46", gold = "#ffe88b", deep = "#042534";
const color = [ice, fire], light = ["#f7ffff", "#ffca7d"], name = ["YOU", "RED"];
const pool = { W, H }, WATERS = [["#041823", "#084458", "#063547", "#041823"], ["#170b25", "#3f1e5c", "#31184b", "#170b25"]]; // Plain and violet.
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
// A colour comes and goes softly, as in the full picture. hue: how far each fish has it, -1 yours, 1 Red's.
const hue = new Map(), GOLD = [255, 240, 174], TINTS = [[136, 245, 255], [255, 139, 70]]; let painted = 0;
function tint(id, side, ease) {
  const goal = side === undefined ? 0 : side ? 1 : -1, was = hue.get(id) ?? goal, h = was + (goal - was) * ease, on = Math.abs(h); hue.set(id, h);
  return `rgb(${GOLD.map((v, i) => Math.round(mix(v, TINTS[+(h > 0)][i], on)))})`;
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
function needle(g, n, side, spine, t, scars = 0, hot = 0) {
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
  if (side) for (let i = 0; i < scars; i++) { // The marks that lost matches have left on Red, in the light of the line that made them.
    const j = i < 6 ? 2 + i % 3 : 5, way = i % 2 ? 1 : -1, last = i >= scars - 1, cut = [offset(j, 6 * way, 3), offset(j, -1 * way, -3)];
    g.save(); g.globalAlpha *= clamp(scars - i, 0, 1); if (last && hot) glow(g, cut[0].x, cut[0].y, 30, ice, hot); line(g, cut, "#3b0712", 4.2); line(g, cut, "#d8fbff", 2.2); g.restore();
  }
  const eye = offset(2, -1, 1);
  disc(g, eye.x, eye.y, 2.6, deep); disc(g, eye.x - .6, eye.y - .7, .85, "white");
  disc(g, n.x, n.y, 2.2, light[side]);
}

// fire: how much of a line burns.
function burning(g, strong, i, t, fire = 1) {
  g.save(); g.globalAlpha *= fire;
  line(g, strong, color[i] + "40", i ? 19 : 15);
  line(g, strong, i ? "#f0501e" : "#3fb4ff", i ? 9 : 7);
  for (let j = 1; j < strong.length - 1; j += 5) { // Tongues of fire, to both sides in turn.
    const p = strong[j], a = strong[j - 1], b = strong[j + 1], far = Math.hypot(b.x - a.x, b.y - a.y) || 1, up = (j % 2 ? 1 : -1) * (7 + 5 * Math.sin(t * 9 + p.d * .4)) / far;
    line(g, [p, { x: p.x - (b.y - a.y) * up - (b.x - a.x) * 4 / far, y: p.y + (b.x - a.x) * up - (b.y - a.y) * 4 / far }], i ? "#ff7a2c" : "#6fd0ff", 2.6);
  }
  line(g, strong, light[i], i ? 4.4 : 3); g.restore();
}
function thread(g, w, i) { line(g, w, deep, i ? 4.6 : 3.8); line(g, w, color[i] + "c0", i ? 2.2 : 1.6); }

// It burns where it can be cut, and is a thin thread where it can't. Red's fire is wider and lies below, so both can
// be seen where they run on top of each other.
function wake(g, w, i, t, burns) {
  if (w.length < 2) return;
  const first = w[0].d, last = w.at(-1).d, strong = burns > .5 ? w.filter(p => ripe(first, last, p.d) > 0) : [];
  thread(g, w, i);
  if (strong.length > 1) burning(g, strong, i, t);
  // Loose strands travel with the oldest end.
  const a = w[0], b = w[Math.min(w.length - 1, 5)];
  g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  for (const j of [-1, 0, 1]) line(g, [{ x: 4, y: 0 }, { x: -6, y: j * 2 }, { x: -13 + j * 3, y: j * 4 + Math.sin(t * 8 + j) * 2 }], color[i] + "ac", 1.5);
  g.restore();
}

// Red is about to cut a line: a blade across it at the place, which grows until the cut comes, and arrows on Red's way.
function warning(g, s, m, t) {
  const n = s.needles[m.side], a = Math.atan2(m.y - n.y, m.x - n.x), far = Math.hypot(m.x - n.x, m.y - n.y), c = color[m.side], r = 12 + 14 * m.sure;
  g.save(); g.globalAlpha = m.show;
  for (let d = 26 + t * 40 % 16; d < far - 26; d += 16) arrow(g, n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, a, 6, c);
  const u = Math.cos(m.along), v = Math.sin(m.along), blade = (r, half) => shape(g, [{ x: m.x - v * r, y: m.y + u * r }, { x: m.x + u * half, y: m.y + v * half }, { x: m.x + v * r, y: m.y - u * r }, { x: m.x - u * half, y: m.y - v * half }], half > 6 ? deep : half > 4 ? c : "white");
  blade(r + 4, 7.5); blade(r, 5); blade(r * .8, 2.4);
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

// The last touch: a flash where it was, and light that runs once round the ring to both sides.
function strikes(g, { deed: e, strike: p }) {
  if (p >= 1) return; const a = Math.min(1, 2.5 * (1 - p));
  glow(g, e.x, e.y, 60 + 70 * p, gold, a); ring(g, e.x, e.y, 10 + 90 * p, gold, 4 * (1 - p) + 1);
  for (let i = 0; i < 7; i++) for (const q of runs(e, clamp(p - i * .04, 0, 1))) glow(g, q.x, q.y, 28 - 3 * i, "white", a * (1 - i / 8));
}
// The number that the last fish leap into, on the glass and not in the water, and those that are on their way.
function counts(g, { n, x, y, size, show, gold: enough, beat, burst }) {
  if (show <= 0) return; g.save(); g.globalAlpha = show; glow(g, x, y, size * (1.1 + .5 * burst), enough ? gold : ice, .25 + .15 * beat + .25 * burst);
  if (burst) ring(g, x, y, size * (1.7 - burst), gold, 5 * burst + 1); big(g, String(n), x, y, size, enough ? gold : ice, size / 9, deep); g.restore();
}
function leaps(g, { deed: e, number: q, gain, view }, t) {
  const to = under(view, q);
  for (const [j, f] of e.catch.entries()) {
    const p = gain(j), s = p * p * (3 - 2 * p), up = Math.sin(p * Math.PI) * (20 + j % 3 * 9), x = mix(f.x, to.x, s), y = mix(f.y, to.y, s) - up; if (p >= 1) continue;
    if (p) glow(g, x, y, 24, color[e.side], .6); fry(g, x, y, p ? Math.atan2(to.y - f.y - up, to.x - f.x) : Math.atan2(f.vy, f.vx), Math.sin(30 * p + t * 9), 1 + .4 * (p > 0), color[e.side]);
  }
}

function patch(g, e, age, nought) {
  const i = e.side, won = e.catch.length, c = color[i];
  g.save();
  if (e.kind === "prize") { g.globalAlpha = clamp((.7 - age) * 2, 0, 1); shape(g, e.polygon, c + "87"); return g.restore(); }
  g.globalAlpha = won ? clamp((1.14 - age) * 1.7, 0, 1) : clamp(1 - age * 2.6, 0, 1);
  shape(g, e.polygon, won ? c + "87" : deep + "88");
  if (won && i === 1) {
    g.save(); g.clip("evenodd");
    for (let x = -H; x < W; x += 13) line(g, [{ x, y: 0 }, { x: x + H, y: H }], "#ffc47171", 5);
    g.restore();
  }
  if (e.rest?.length > 2) line(g, e.rest.slice(Math.floor(clamp(age * 2, 0, 1) * (e.rest.length - 2))), c, 2.2); // What lay before the ring runs into it.
  if (nought && !won && e.paths[0].at(-1).d - e.paths[0][0].d > 130) { g.globalAlpha = clamp((1 - age) * 3, 0, 1); text(g, "+0", e.x, clamp(e.y - 28 - 12 * age, N.top + 14, H), 20, "#dfeef0"); g.globalAlpha = clamp(1 - age * 2.6, 0, 1); }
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
  const x = e.kind === "prize" && e.spot ? e.spot.x : clamp(e.x, 67, W - 67); // Over a cut there are words.
  const top = Math.min(...e.polygon.map(p => p.y)), bottom = Math.max(...e.polygon.map(p => p.y));
  const lift = 33 + Math.min(1, age * 2) * 20;
  const y = e.kind === "prize" && e.spot ? e.spot.y : top > N.top + 60 ? top - lift : Math.min(bottom + lift, H - 65);
  g.save(); g.globalAlpha = clamp((1.32 - age) * 4, 0, 1);
  const w = 88;
  box(g, x - w / 2, y - 15, w, 30, 15, color[e.side]);
  text(g, label, x, y, 17, deep);
  g.restore();
}

function board(g, s, effects, clock, quiet, calm, time_ = 1, all = 1, last = null) { // How much is there of the clock, and of the rest.
  const time = Math.max(0, Math.ceil(N.seconds - s.t));
  g.save(); g.globalAlpha = time_; text(g, "0:" + String(time).padStart(2, "0"), W / 2, 31, 27, time <= 5 ? gold : "#fff"); g.globalAlpha = all;
  const begins = s.t && s.t < 2.4 && !quiet, near = Math.max(...s.score) >= N.goal - 6 && !s.over; if (begins) big(g, "First to " + N.goal + "!", W / 2, 100, 23, gold, 5, deep);
  ring(g, W / 2, 62, 14 + (!calm && (begins || near) ? 1.5 * Math.sin(clock * 9) : 0), gold, 2.2); text(g, N.goal, W / 2, 63, 15, "white");
  for (const i of [0, 1]) {
    const x = i ? 365 : 35;
    const hit = effects.some(e => e.side === i && e.catch?.length && clock - e.at < .55);
    if (hit) glow(g, x, 37, 60, color[i], .5);
    const high = s.score[i] === Math.max(...s.score), more = last?.swell ? last.swell * (high ? 13 : 5) : 0; text(g, scored(s, i, last), x, 37, (last?.number && high ? 33 + 7 * last.number.beat : hit ? 40 : 33) + more, light[i]);
    box(g, i ? 220 : 15, 60, 165, 6, 3, "#e2fffe38");
    const w = 165 * arrived(s, i, effects, clock, () => .5, last);
    if (w) box(g, i ? 385 - w : 15, 60, w, 6, 3, color[i]);
  }
  g.restore();
}

// What was won on the water, the cut that decided most, what it came to, and Red, who shows what comes next.
function closes(g, it, t, says) {
  it = heard(it, says);
  const solid = (a, f) => { if (a <= 0) return; g.save(); g.globalAlpha = Math.min(1, a); f(); g.restore(); };
  for (const q of [...it.lines, ...it.rope.lines]) { solid(q.fill * q.solid * .3, () => shape(g, q.line, color[q.side])); solid(q.solid, () => { thread(g, q.line, q.side); if (q.fire) burning(g, q.line, q.side, t, q.fire); }); }
  for (const f of it.fish) solid(f.solid, () => fry(g, f.x, f.y, Math.atan2(f.vy, f.vx), Math.sin(f.id + t * 7) * 1.8, 1.1, color[f.side]));
  for (const q of it.rope.open) solid(.75 * q.show, () => ring(g, q.x, q.y, q.size - .7, ice, 1.5));
  for (const q of it.sparks) glow(g, q.x, q.y, q.size, light[q.side] ?? gold, 1);
  const { red, cut, touch } = it, won = it.winner === 0, tint = it.news ? gold : light[it.winner] ?? "white";
  if (cut) solid(cut.show, () => big(g, cut.took ? `${cut.by ? "Red" : "You"} took ${cut.fish} fish!` : cut.by ? `Red cut ${cut.fish} fish!` : `You cut ${cut.fish}!`, 200, PLACE.cut.words, 24, light[cut.by], 5, deep));
  if (it.crown) { solid(it.words, () => big(g, BEATEN, 200, PLACE.result, 37, gold, 6, deep)); solid(it.second, () => big(g, "Won by " + it.lead, 200, PLACE.score, 19, ice, 4, deep)); }
  else solid(it.words, () => { big(g, it.winner === null ? "Draw" : (won ? "Won by " : "Red won by ") + it.lead, 200, PLACE.result, 38, tint, 6, deep); for (const i of [0, 1]) big(g, String(it.score[i]), i ? 232 : 168, PLACE.score, 25, light[i], 5, deep); text(g, ":", 200, PLACE.score, 22, "white"); });
  if (it.news) solid(it.second, () => { big(g, "Your biggest win!", 200, PLACE.best, 22, gold, 5, deep); for (let i = 0; i < 10; i++) { const a = (i % 2) * Math.PI + ((i >> 1) - 2) * .36; glow(g, 200 + 156 * Math.cos(a), PLACE.result - 8 + 48 * Math.sin(a), 13 + 4 * Math.sin(t * 4 + i * 2), gold, 1); } });
  else if (it.best) solid(it.second * .85, () => text(g, "Your biggest win: " + it.best, 200, PLACE.best, 17, "#cfe9ee"));
  if (red) solid(red.show, () => {
    g.translate(red.x, red.y); g.scale(red.size, red.size);
    needle(g, { x: 0, y: 0, speed: N.speed * (.25 + .75 * red.swims) }, 1, Array.from({ length: 7 }, (_, i) => -.62 * red.turn * (1 - i / 6) ** 2), t * 5 + (1 - red.swims) * 14, red.scars, red.hot);
  });
  solid(it.tells, () => big(g, "Red remembers.", PLACE.says.x, PLACE.says.y, 17, light[1], 4, deep));
  if (says) solid(says.show, () => says.text.split("\n").forEach((text, i) => big(g, text, 200, rule(it)[i], i ? 31 : 37, "white", 6, deep)));
  const { x, y } = PLACE.touch, beat = .5 + .5 * Math.sin(t * 4.2);
  solid(touch, () => { glow(g, x, y, 60, gold, .7); disc(g, x, y, 16 - 2.5 * beat, "#ffffff38"); ring(g, x, y, 16 - 2.5 * beat, "white", 2); big(g, "Again", x, PLACE.again, 30, gold, 6, deep); });
  solid(touch * (1 - beat), () => ring(g, x, y, 18 + 12 * beat, gold, 2.2));
}

function names(g, it, t) {
  const solid = (a, f) => { if (a <= 0) return; g.save(); g.globalAlpha *= Math.min(1, a); f(); g.restore(); };
  for (const q of it.lines) { if (q.fill) solid(q.fill * .3, () => shape(g, q.line, color[q.side])); solid(q.solid, () => { thread(g, q.line, q.side); if (q.fire) burning(g, q.line, q.side, t, q.fire); }); }
  for (const f of it.fish) solid(f.solid, () => fry(g, f.x, f.y, f.a, Math.sin(f.x + t * 7) * 1.8, f.size, f.side === null ? undefined : color[f.side]));
  for (const q of it.sparks) glow(g, q.x, q.y, q.size, q.side === 2 ? gold : light[q.side], q.solid);
}

export function draw(g, s, { clock, spines, tails, effects, whose, marks, end, started, level, practice, quiet, calm, burns = 1, water = STILL, says, title, last = null, scars = s.evening ? LEVELS : s.level - 1 }) {
  const t = calm ? 0 : clock, near = last?.view.near ?? 1, dim = last ? last.dark : 0, beaten = last?.fall ? 1 - s.winner : -1;
  g.save(); if (near > 1) { g.scale(near, near); g.translate(-last.view.x, -last.view.y); } // All but what lies on the glass.
  const { x: fromX, y: fromY, r, was, is } = water; sky(g, pool, ...WATERS[r < Infinity ? was : is]);
  if (r < Infinity) { g.save(); g.beginPath(); g.arc(fromX, fromY, r, 0, 7); g.clip(); sky(g, pool, ...WATERS[is]); g.restore(); ring(g, fromX, fromY, r, is ? "#c79bff" : "#8fe6f2", 5); }
  for (let i = 0; i < 88; i++) {
    const x = (i * 137.64 + 3 * Math.sin(t + i)) % W, y = 89 + (i * 76.37 + t * 3) % 604;
    disc(g, x, y, i % 3 * .4 + .6, "#86e5e92e");
  }
  if (dim && last.deed) { const { x, y } = last.deed, shade = g.createRadialGradient(x, y, 60, x, y, 230); shade.addColorStop(0, "#01080f00"); shade.addColorStop(1, "#01080f"); g.save(); g.globalAlpha = .6 * dim; g.fillStyle = shade; g.fillRect(0, 0, W, H); g.restore(); }
  const over = s.over && end?.(ended({ last, clock, effects })), left = over ? over.left : 1; // How much of the match is still there.
  for (const e of effects) {
    const age = clock - e.at;
    if (e.catch && left) patch(g, e, e.finish ? Math.min(.7, age) : age, !s.evening);
  }
  if (left) {
    g.save(); g.globalAlpha = left;
    const loose = freed(effects, clock), gone = clock - painted, ease = gone < 0 || gone > .5 ? 1 : 1 - Math.exp(-gone * 14); painted = clock;
    for (const f of s.fish) { g.globalAlpha = left * (1 - .45 * dim) * (title?.dim(f.y) ?? 1);
      const p = loose.get(f.id), up = p === undefined ? 0 : Math.sin(p * Math.PI); // Its loop was cut: it leaps up, gold again.
      if (up) ring(g, f.x, f.y, 6 + 13 * p, gold, 2.4 * (1 - p));
      const a = Math.atan2(f.vy, f.vx), wag = Math.sin(f.id + t * 9) * 1.8;
      fry(g, f.x, f.y + 4, a, wag, 1, "#031c2e77");
      fry(g, f.x, f.y - (calm ? 0 : 9 * up), a, wag, (f.id >= LAST ? 1.4 : 1) + .7 * up, tint(f.id, whose?.get(f.id), ease));
    }
    g.globalAlpha = left;
    if (title) names(g, title, t);
    for (const i of [1, 0]) { g.globalAlpha = left * (1 - .55 * dim) * (i === beaten ? 1 - .6 * last.fall : 1); wake(g, s.needles[i].wake, i, t, burns); } g.globalAlpha = left;
    for (const e of effects) if (e.kind === "snap") broken(g, e, clock - e.at, s);
    for (const e of effects) if (e.kind === "loop") {
      if (last?.number && e === last.deed) continue; breach(g, e, clock - e.at, calm, quiet || e === last?.deed);
    }
    for (const [i, n] of s.needles.entries()) if (i === beaten) { // Its light goes out, it rolls over and sinks a little.
      const p = last.fall; g.globalAlpha = left * (1 - .62 * p); needle(g, { ...n, speed: 0, y: n.y + 9 * p * !calm }, i, spines[i].map((a, j) => a + (Math.PI * 1.1 + .22 * j) * p * !calm), tails[i], scars); g.globalAlpha = left;
      if (!calm) for (let j = 0; j < 6; j++) { const q = (clock * 1.5 + j / 6) % 1; ring(g, n.x + 24 * Math.sin(j * 2.4 + 1), n.y + 14 * Math.cos(j * 1.9) - 34 * q, 3 + j % 3 * 2, color[i], 1.6 * Math.sin(q * Math.PI)); }
    } else needle(g, n, i, spines[i], calm ? 0 : t * 5 + tails[i], i && !practice ? scars : 0);
    g.restore();
  }
  for (const e of effects) { const p = clock - e.at; // A crossing where the line holds rings. The last school comes up out of a wide ring.
    if (e.kind === "hold" && p < .5) { glow(g, e.x, e.y, 24, light[e.by], 1 - 2 * p); ring(g, e.x, e.y, 5 + 42 * p, color[e.by], 2.6 - 4 * p); }
    if (e.kind === "rise" && p < .95) { glow(g, e.x, e.y, 80, gold, .7 * (1 - p)); ring(g, e.x, e.y, 14 + 62 * p, gold, 3.4 - 3 * p); }
  }
  if (left) for (const m of marks) warning(g, s, { ...m, show: m.show * left * (1 - (last?.strike ?? 0)) }, t);
  if (last?.deed) { if (last.number) leaps(g, last, t); if (!calm) strikes(g, last); }
  g.restore(); if (!practice) board(g, s, effects, clock, quiet, calm, left, over?.board, last);
  if (level && !practice) text(g, s.evening ? VIOLET : "Level " + s.level, W / 2, title ? 97 : 122, 18, "white");
  const tip = started && !practice && s.t < 8 ? "Circle fish to score" : NAME.toUpperCase();
  if (!over && !title) text(g, tip, 200, 704, 14, "#94cacc");
  if (last?.number) counts(g, last.number);
  if (over) closes(g, over, t, says);
}
