// A garden, and a magnifying glass. What lies under the glass really is bigger, and in this
// garden the bigger eat the smaller, by the size they are right now. Your crowned beetle
// cannot be steered. You are the glass: stamp it on anything and that creature is suddenly
// huge and pounces on its neighbour. Feed your beetle, or make someone eat its enemy.
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, text } from "../kit/ink.mjs";

export const LENS = 70, ABOVE = 92;
const START = 10, BITE = 1.15, LEFT = 24, RIGHT = 376, HIGH = 126, LOW = 700;
export const radius = m => Math.min(34, 16 * (m / START) ** .16);
const CHAIN = 3, POP = .22;
export const KINDS = ["aphid", "ant", "cricket", "snail", "mouse", "frog", "snake", "hedgehog", "cat", "badger"];
export const kindOf = m => clamp(Math.floor(Math.log(Math.max(1, m) / 2) / Math.log(2.3)), 0, KINDS.length - 1);
export const under = (s, c) => s.lens.on && Math.hypot(c.x - s.lens.x, c.y - s.lens.y) < LENS;
export const size = (s, c) => c.m * (under(s, c) ? s.k.power : 1);

function born(s, m, side) {
  const where = side ?? s.r.int(4), x = where === 0 ? LEFT : where === 1 ? RIGHT : s.r.in(LEFT, RIGHT), y = where === 2 ? HIGH : where === 3 ? LOW : s.r.in(HIGH, LOW);
  s.cs.push({ id: s.ids++, x: tenth(x), y: tenth(y), vx: 0, vy: 0, h: s.r.in(0, TAU), m: tenth(m), heat: 0, was: false, leap: 0, daze: 0, age: 0, gulp: 0, pop: 0 });
}
const crown = s => s.cs.find(c => c.crown);
function stock(s) {
  const k = crown(s); if (!k) return;
  const others = s.cs.filter(c => !c.crown), M = k.m;
  const prey = others.filter(c => c.m * BITE < M).length, game = others.filter(c => c.m >= M / BITE && c.m < M * s.k.power / BITE).length, foes = others.filter(c => c.m > M * s.k.power / BITE).length;
  // Something to eat now, something to eat with help, and something to be afraid of.
  if (foes > 3) { const far = others.filter(c => c.m > M * s.k.power / BITE && !under(s, c)).sort((a, b) => Math.hypot(b.x - k.x, b.y - k.y) - Math.hypot(a.x - k.x, a.y - k.y))[0]; if (far && Math.hypot(far.x - k.x, far.y - k.y) > 180) far.gone = true; }
  if (s.wait > 0 || others.length > 8) return;
  s.wait = .45;
  if (prey < 3) born(s, Math.max(2, M * s.r.in(.25, .7)));
  if (game < 4) born(s, M * s.r.in(1.1, s.k.power * .8));
  if (foes < (s.t < 9 ? 0 : s.t < 28 ? 1 : 2)) born(s, M * s.r.in(s.k.power * 1.25, s.k.power * 2.6));
}
function eat(s, a, b) {
  const worth = size(s, b), mine = under(s, a), twice = mine && under(s, b);
  // A meal is worth as much as it is big beside the eater, up to a bellyful.
  const meal = a.m * s.k.keep * Math.min(3, worth / a.m), rich = clamp(worth / a.m, .5, 3);
  a.m = tenth(a.m + meal); a.gulp = a.crown ? .7 : 1.4; a.leap = 0; b.gone = true;
  // The score counts meals, and meals close together count for more. A beetle's weight
  // doubles and doubles; a score that did the same would say nothing.
  let gain = 0;
  if (a.crown) { s.chain = s.t - s.last < CHAIN ? Math.min(5, s.chain + 1) : 1; s.last = s.t; gain = Math.round(rich * 10) * s.chain; }
  else if (!b.crown && (mine || under(s, b))) gain = 5;
  s.score += gain;
  s.emit(a.crown ? "feast" : b.crown ? "eaten" : "chomp", { x: a.x, y: a.y, gain, n: s.chain, twice, kind: kindOf(b.m), r: radius(worth), grown: a.crown && kindOf(a.m) > kindOf(a.m - meal) ? KINDS[kindOf(a.m)] : "" });
  if (b.crown) {
    s.hearts--; s.stop = .14; s.chain = 0;
    if (s.hearts <= 0) s.end("Your beetle went down a throat: keep the big ones away from it."); else s.rebirth = { t: 1.1, m: Math.max(START, tenth(b.m * .75)) };
  }
  if (a.crown) { s.meals++; s.stop = rich > 1 ? .09 : .04; }
}

function live(s, c, dt) {
  c.age += dt; c.gulp = Math.max(0, c.gulp - dt); c.daze -= dt; c.leap -= dt; c.pop = Math.max(0, c.pop - dt);
  const mine = size(s, c);
  const lit = under(s, c);
  // The sun comes through the glass. Too long under it and anything starts to smoke.
  c.heat = clamp(c.heat + (lit ? dt / s.k.burn : -dt / 1.3), 0, 1);
  if (c.heat >= 1) { c.heat = .35; c.daze = 1.1; c.m = tenth(Math.max(2, c.m * .7)); s.emit("singe", { x: c.x, y: c.y, crown: !!c.crown }); }
  let prey = null, threat = null, near = 1e9, fear = 1e9;
  const sight = c.crown ? 190 : 105;
  for (const o of s.cs) {
    if (o === c || o.gone) continue;
    const d = Math.hypot(o.x - c.x, o.y - c.y), other = size(s, o);
    if (mine > other * BITE) { if (d < sight + radius(mine) && d - radius(other) < near) { near = d - radius(other); prey = o; } }
    else if (other > mine * BITE && d < 74 + radius(other) && d - radius(other) < fear) { fear = d - radius(other); threat = o; }
  }
  // The glass is felt at once: the thing swells, and suddenly being the biggest thing around
  // is not something a creature thinks twice about.
  if (lit && !c.was) {
    c.pop = POP; const pounce = !!prey && near < 130;
    if (pounce) { c.leap = .45; c.gulp = Math.min(c.gulp, .1); }
    s.emit("swell", { x: c.x, y: c.y, r: radius(mine), crown: !!c.crown, pounce });
  }
  c.was = lit;
  let tx, ty, speed;
  if (c.daze > 0) { tx = Math.cos(c.h); ty = Math.sin(c.h); speed = 8; }
  else if (threat && fear < 70 && !(prey && c.leap > 0)) { tx = c.x - threat.x; ty = c.y - threat.y; speed = c.crown ? 58 : 34; }
  else if (prey) { tx = prey.x - c.x; ty = prey.y - c.y; speed = c.leap > 0 ? 290 : c.crown ? 68 : 40; }
  else { c.h += Math.sin(c.age * 1.7 + c.id) * dt * 2; tx = Math.cos(c.h) + (200 - c.x) / 260; ty = Math.sin(c.h) + (430 - c.y) / 420; speed = c.crown ? 14 : 20; }
  // Nothing likes a corner.
  const l = Math.hypot(tx, ty) || 1, wall = 46;
  let ux = tx / l + clamp((LEFT + wall - c.x) / wall, 0, 1) - clamp((c.x - RIGHT + wall) / wall, 0, 1), uy = ty / l + clamp((HIGH + wall - c.y) / wall, 0, 1) - clamp((c.y - LOW + wall) / wall, 0, 1);
  const u = Math.hypot(ux, uy) || 1, grip = Math.min(1, dt * (c.leap > 0 ? 20 : 6));
  c.vx = mix(c.vx, ux / u * speed, grip); c.vy = mix(c.vy, uy / u * speed, grip);
  c.x = clamp(c.x + c.vx * dt, LEFT, RIGHT); c.y = clamp(c.y + c.vy * dt, HIGH, LOW);
  if (speed > 15) c.h = Math.atan2(c.vy, c.vx);
  if (prey && !prey.gone && c.gulp <= 0 && (c.leap > 0 && !prey.crown || prey.age > (prey.crown ? 2.2 : .8)) && Math.hypot(prey.x - c.x, prey.y - c.y) < radius(mine) + radius(size(s, prey)) * .35) eat(s, c, prey);
}

// Those who cannot eat each other do not stand on each other either.
function jostle(s) {
  for (let i = 0; i < s.cs.length; i++) for (let j = i + 1; j < s.cs.length; j++) {
    const a = s.cs[i], b = s.cs[j], A = size(s, a), B = size(s, b);
    if (A > B * BITE && a.gulp <= 0 || B > A * BITE && b.gulp <= 0) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = (radius(a.m) + radius(b.m)) * 1.35 - d;
    if (over <= 0) continue;
    const push = over * .12, ux = dx / d, uy = dy / d;
    a.x = clamp(a.x - ux * push, LEFT, RIGHT); a.y = clamp(a.y - uy * push, HIGH, LOW); b.x = clamp(b.x + ux * push, LEFT, RIGHT); b.y = clamp(b.y + uy * push, HIGH, LOW);
  }
}

const SHELL = ["#9be05a", "#c9622d", "#7ec26a", "#d99a6c", "#b9aec2", "#4cc46c", "#c8c23c", "#8a6a52", "#e8944a", "#8d94a6"];
// Every creature is drawn facing right.
function beast(g, kind, r, walk, mine) {
  const col = mine ? "#2f6bff" : SHELL[kind], dark = mine ? "#14296b" : "#2a1d14", step = Math.sin(walk);
  g.lineCap = g.lineJoin = "round";
  const legs = (n, len, w) => { g.strokeStyle = dark; g.lineWidth = w; for (let i = 0; i < n; i++) for (const side of [-1, 1]) { const x = r * (.5 - i / (n - 1 || 1)), sw = Math.sin(walk + i * 2 + side) * r * .22; g.beginPath(); g.moveTo(x, side * r * .4); g.lineTo(x + sw, side * r * len); g.stroke(); } };
  const oval = (x, y, a, b, fill) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = fill; g.fill(); };
  const face = (x, y, q, gap) => { for (const side of [-1, 1]) { disc(g, x, y + side * gap, q, "#fff"); disc(g, x + q * .35, y + side * gap, q * .55, "#10131c"); } };
  if (kind === 0) { legs(3, .95, r * .12); oval(0, 0, r * .9, r * .68, col); face(r * .55, 0, r * .22, r * .3); }
  else if (kind === 1 || mine) {
    legs(3, 1.2, r * .15); oval(-r * .15, 0, r * 1.02, r * .84, col); oval(r * .72, 0, r * .46, r * .52, dark);
    g.strokeStyle = dark; g.lineWidth = r * .1; g.beginPath(); g.moveTo(r * .4, 0); g.lineTo(-r * 1.12, 0); g.stroke();
    for (const [x, y] of [[-.2, -.42], [-.65, .3], [.2, .35]]) oval(r * x, r * y, r * .17, r * .14, mine ? "#8fd0ff" : "#5b210c");
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r, side * r * .2); g.quadraticCurveTo(r * 1.6, side * r * .3, r * 1.55, side * r * .75 + step * r * .1); g.stroke(); }
    face(r * .9, 0, r * .19, r * .27);
  } else if (kind === 2) {
    g.strokeStyle = col; g.lineWidth = r * .2; for (const side of [-1, 1]) { g.beginPath(); g.moveTo(-r * .2, side * r * .3); g.lineTo(-r * .9, side * r * (1.15 + step * .1)); g.lineTo(-r * 1.55, side * r * .55); g.stroke(); }
    legs(2, 1, r * .11); oval(-r * .2, 0, r * 1.1, r * .45, col); oval(r * .8, 0, r * .45, r * .42, col); face(r * .98, 0, r * .2, r * .24);
    g.strokeStyle = col; g.lineWidth = r * .07; for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r, side * r * .15); g.quadraticCurveTo(r * 1.9, side * r * .2, r * 1.5, side * r * 1.1); g.stroke(); }
  } else if (kind === 3) {
    oval(r * .25, 0, r * 1.25, r * .42, "#e6c9a0"); oval(-r * .25, 0, r * .92, r * .92, col);
    g.strokeStyle = "#6b3a22"; g.lineWidth = r * .15; g.beginPath(); for (let i = 0; i < 44; i++) { const a = i * .34, q = r * .76 * (1 - i / 48); g[i ? "lineTo" : "moveTo"](-r * .25 + Math.cos(a) * q, Math.sin(a) * q); } g.stroke();
    g.strokeStyle = "#e6c9a0"; g.lineWidth = r * .13; for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r * 1.2, side * r * .18); g.lineTo(r * 1.7, side * r * (.5 + step * .08)); g.stroke(); disc(g, r * 1.7, side * r * (.5 + step * .08), r * .17, "#fff"); disc(g, r * 1.75, side * r * (.5 + step * .08), r * .09, "#10131c"); }
  } else if (kind === 4) {
    g.strokeStyle = "#e79aa8"; g.lineWidth = r * .14; g.beginPath(); g.moveTo(-r * .9, 0); g.quadraticCurveTo(-r * 1.7, -step * r * .6, -r * 2.2, step * r * .4); g.stroke();
    oval(-r * .15, 0, r, r * .68, col); oval(r * .7, 0, r * .55, r * .42, col); disc(g, r * 1.26, 0, r * .12, "#ff8da0");
    for (const side of [-1, 1]) { disc(g, r * .45, side * r * .55, r * .36, col); disc(g, r * .45, side * r * .55, r * .22, "#eaa6b4"); g.strokeStyle = "#fff9"; g.lineWidth = r * .04; g.beginPath(); g.moveTo(r * 1.1, side * r * .1); g.lineTo(r * 1.55, side * r * .5); g.stroke(); }
    face(r * .86, 0, r * .14, r * .2);
  } else if (kind === 5) {
    g.strokeStyle = col; g.lineWidth = r * .32; for (const side of [-1, 1]) { g.beginPath(); g.moveTo(-r * .4, side * r * .5); g.lineTo(-r * .1, side * r * 1.1); g.lineTo(-r * 1.1, side * r * (1.05 + step * .12)); g.stroke(); g.beginPath(); g.moveTo(r * .45, side * r * .5); g.lineTo(r * .85, side * r * .95); g.stroke(); }
    oval(0, 0, r, r * .76, col); oval(r * .6, 0, r * .55, r * .66, col); oval(-r * .25, 0, r * .45, r * .3, "#2f8a47");
    for (const side of [-1, 1]) { disc(g, r * .72, side * r * .48, r * .28, col); disc(g, r * .76, side * r * .48, r * .2, "#fff6b0"); disc(g, r * .83, side * r * .48, r * .11, "#10131c"); }
    g.strokeStyle = "#1d5c30"; g.lineWidth = r * .08; g.beginPath(); g.arc(r * .55, 0, r * .52, -.7, .7); g.stroke();
  } else if (kind === 6) {
    g.strokeStyle = col; g.lineWidth = r * .55; g.beginPath(); for (let i = 0; i < 16; i++) g[i ? "lineTo" : "moveTo"](r * (1 - i * .2), Math.sin(walk * .6 - i * .62) * r * .48 * Math.min(1, i / 4)); g.stroke();
    g.strokeStyle = "#7a6d12"; g.lineWidth = r * .14; g.setLineDash([r * .2, r * .3]); g.stroke(); g.setLineDash([]);
    oval(r * 1.05, 0, r * .55, r * .42, col); face(r * 1.22, 0, r * .16, r * .22);
    g.strokeStyle = "#ff4a5e"; g.lineWidth = r * .08; if (step > .3) { g.beginPath(); g.moveTo(r * 1.6, 0); g.lineTo(r * 2.05, 0); g.lineTo(r * 2.25, -r * .15); g.moveTo(r * 2.05, 0); g.lineTo(r * 2.25, r * .15); g.stroke(); }
  } else if (kind === 7) {
    legs(2, 1, r * .2); g.beginPath(); for (let i = 0; i <= 30; i++) { const a = .5 + i / 30 * (TAU - 1), q = r * (i % 2 ? 1.02 : 1.36); g[i ? "lineTo" : "moveTo"](Math.cos(a) * q - r * .1, Math.sin(a) * q * .84); } g.closePath(); g.fillStyle = "#5a4232"; g.fill();
    oval(-r * .1, 0, r * .9, r * .72, col); oval(r * .8, 0, r * .55, r * .42, "#e8cfa8"); disc(g, r * 1.36, 0, r * .14, "#10131c"); face(r * .92, 0, r * .13, r * .2);
  } else {
    const fur = col, mark = kind === 9 ? "#f2f2f2" : "#a85a20";
    g.strokeStyle = fur; g.lineWidth = r * .3; g.beginPath(); g.moveTo(-r * .9, 0); g.quadraticCurveTo(-r * 1.8, step * r * .7, -r * 1.7, -r * .5 + step * r * .4); g.stroke();
    legs(2, .95, r * .3); oval(-r * .2, 0, r * 1.02, r * .7, fur); disc(g, r * .7, 0, r * .62, fur);
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r * .5, side * r * .5); g.lineTo(r * .55, side * r * 1.02); g.lineTo(r * .95, side * r * .45); g.closePath(); g.fillStyle = fur; g.fill(); }
    if (kind === 9) oval(r * .9, 0, r * .48, r * .17, mark); else for (let i = 0; i < 3; i++) oval(-r * (.1 + i * .34), 0, r * .08, r * .5, mark);
    face(r * .95, 0, r * .19, r * .3); disc(g, r * 1.3, 0, r * .1, "#ff8da0");
  }
}
function creature(g, s, c, scale) {
  // It arrives big, past big, and settles.
  const u = 1 - c.pop / POP - 1, swell = scale > 1 ? 1 + (scale - 1) * (1 + 3.4 * u * u * u + 2.4 * u * u) : 1;
  const r = radius(c.m) * swell, kind = c.crown ? 1 : kindOf(c.m), walk = c.age * (6 + Math.hypot(c.vx, c.vy) * .12) + c.id;
  g.save(); g.translate(c.x, c.y);
  g.globalAlpha = .34; g.beginPath(); g.ellipse(r * .18, r * .4, r * 1.15, r * .8, 0, 0, TAU); g.fillStyle = "#000"; g.fill(); g.globalAlpha = 1;
  if (c.crown) { glow(g, 0, 0, Math.min(62, r * 3.6), "#ffd34d", .42 + .1 * Math.sin(s.real * 4)); ring(g, 0, 0, r * 1.75 + 3, "#ffdf6e", 2.4); }
  const puff = 1 + Math.max(0, c.gulp - (c.crown ? .55 : 1.25)) * .5; g.rotate(c.h); g.scale(puff, puff); beast(g, kind, r, walk, c.crown); g.restore();
  if (c.heat > .3) {
    const h = (c.heat - .3) / .7; g.beginPath(); g.arc(c.x, c.y, r * 1.5 + 5, -Math.PI / 2, -Math.PI / 2 + TAU * c.heat); g.strokeStyle = h > .6 ? "#ff5a2a" : "#ffb02e"; g.lineWidth = 2 + h * 2.5; g.stroke();
    for (let i = 0; i < 3; i++) { const q = (s.real * 1.6 + i / 3) % 1; g.globalAlpha = h * (1 - q) * .8; disc(g, c.x + Math.sin(q * 7 + i * 2) * 7, c.y - r - q * 30, 2.5 + q * 5, "#d9d4c8"); } g.globalAlpha = 1;
  }
  return r;
}
// The crown rides over the glass, so you never lose whose side you are on.
function crownOver(g, c, r) {
  const y = c.y - r * 1.75 - 9, w = 10 + r * .18; g.beginPath(); g.moveTo(c.x - w, y); g.lineTo(c.x - w * 1.15, y - w); g.lineTo(c.x - w * .45, y - w * .45); g.lineTo(c.x, y - w * 1.15); g.lineTo(c.x + w * .45, y - w * .45); g.lineTo(c.x + w * 1.15, y - w); g.lineTo(c.x + w, y); g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#3a2200"; g.lineWidth = 3.5; g.stroke(); g.fillStyle = "#ffd84a"; g.fill();
}
// Who means to eat whom is the whole game, so it is drawn: gold teeth at what you may
// take, red at what may take your beetle.
function omens(g, s) {
  const k = crown(s); if (!k) return; const mine = size(s, k);
  for (const c of s.cs) {
    if (c.crown) continue;
    const other = size(s, c), r = radius(other);
    if (mine > other * BITE) continue;
    if (other > mine * BITE) {
      glow(g, c.x, c.y, r * 2.6, "#ff2a1f", .55, false); ring(g, c.x, c.y, r * 1.5 + 4, "#ff5a4fdd", 2);
      if (Math.hypot(c.x - k.x, c.y - k.y) < 120 + r) { g.globalAlpha = .6; g.setLineDash([2, 7]); line(g, [c, k], "#ff5c5c", 2.4); g.setLineDash([]); g.globalAlpha = 1; }
    } else if (mine * s.k.power > other * BITE && !under(s, k)) { g.setLineDash([3, 5]); ring(g, c.x, c.y, r * 1.5 + 4, "#ffe27a99", 1.6); g.setLineDash([]); }
  }
}
// Ninety leaves are painted once, not sixty times a second.
const beds = new Map();
function bed(bright, H) {
  const key = bright + " " + H; let c = beds.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = 880; c.height = (H + 40) * 2; const g = c.getContext("2d"); g.scale(2, 2); g.translate(20, 20);
  ground(g, { real: 0, H, W: 400 }, bright); beds.set(key, c); return c;
}
function glass(g, x, y, faint) {
  g.globalAlpha = faint ? .55 : 1;
  line(g, [{ x, y: y + LENS + 3 }, { x, y: y + LENS + 62 }], "#4a2c12", 14); line(g, [{ x: x - 2, y: y + LENS + 3 }, { x: x - 2, y: y + LENS + 60 }], "#c98a46", 5);
  ring(g, x, y, LENS, "#8a5a1c", 9); ring(g, x, y, LENS - 1, "#f4c96a", 4); ring(g, x, y, LENS - 6, "#ffffff44", 1.5);
  g.beginPath(); g.arc(x, y, LENS - 13, Math.PI * 1.08, Math.PI * 1.42); g.strokeStyle = "#ffffffaa"; g.lineWidth = 5; g.lineCap = "round"; g.stroke();
  g.globalAlpha = 1;
}
function ground(g, s, bright) {
  sky(g, s, bright ? "#6fa032" : "#12301c", bright ? "#5b8c2a" : "#1d4424", bright ? "#4c7a24" : "#223818");
  for (const [x, y, q] of [[70, 230, 150], [330, 390, 170], [120, 580, 180], [300, 690, 130]]) glow(g, x + Math.sin(s.real * .3 + y) * 14, y, q, bright ? "#fff3a0" : "#8fbf3a", bright ? .3 : .22);
  for (let i = 0; i < 90; i++) {
    const x = (i * 149.7) % 430 - 15, y = (i * 97.3 + i * i * 11) % 720 + 70, a = i * 2.4, q = 15 + (i * 7) % 24;
    g.save(); g.translate(x, y); g.rotate(a + Math.sin(s.real * .9 + i) * .03); g.globalAlpha = bright ? .7 : .42;
    g.beginPath(); g.moveTo(-q, 0); g.quadraticCurveTo(0, -q * .66, q, 0); g.quadraticCurveTo(0, q * .66, -q, 0); g.fillStyle = bright ? ["#7fb335", "#9ac83f", "#679c30"][i % 3] : ["#24502c", "#356a30", "#1c3f28"][i % 3]; g.fill();
    g.strokeStyle = bright ? "#cbe878" : "#4d8a3e"; g.lineWidth = .9; g.beginPath(); g.moveTo(-q, 0); g.lineTo(q, 0); for (let v = -1; v <= 1; v++) { g.moveTo(v * q * .35, 0); g.lineTo(v * q * .35 + q * .22, -q * .24); g.moveTo(v * q * .35, 0); g.lineTo(v * q * .35 + q * .22, q * .24); } g.stroke(); g.restore();
  }
  g.lineCap = "round";
  for (let i = 0; i < 46; i++) { const x = (i * 83.9) % 400, y = (i * 191.7) % 640 + 110; g.strokeStyle = bright ? "#d8f08a99" : "#6da84a66"; g.lineWidth = 1.6; g.beginPath(); for (let n = -1; n <= 1; n++) { g.moveTo(x, y); g.quadraticCurveTo(x + n * 3, y - 9, x + n * 8 + Math.sin(s.real + i) * 1.6, y - 16 + Math.abs(n) * 4); } g.stroke(); }
  for (let i = 0; i < 18; i++) {
    const x = (i * 211.3) % 400, y = (i * 131.9) % 620 + 120;
    if (i % 3) { disc(g, x, y, 3.6, "#cdefff44"); disc(g, x - 1.2, y - 1.2, 1.1, "#fff"); }
    else { for (let p = 0; p < 6; p++) disc(g, x + Math.cos(p * TAU / 6 + i) * 4.6, y + Math.sin(p * TAU / 6 + i) * 4.6, 3.2, i % 2 ? "#f6b7da" : "#fff1c9"); disc(g, x, y, 2.6, "#f2a93b"); }
  }
}

export default {
  id: "glass", name: "The Big Glass", how: "Stamp the glass on a creature: it swells, and it pounces.", tip: "Make someone else huge, and it may eat what was coming for your beetle.", tint: "#2e5a23",
  music: { root: 2, bpm: 104 }, bloom: .4, cover: .45, demo: 1, unseen: ["k", "ids"],
  tune: { power: [4.5, 2, 8], keep: [.11, .03, .3], burn: [2.1, 1, 6], seconds: [60, 30, 120] },
  begin(s) {
    Object.assign(s, { cs: [], ids: 1, lens: { x: 200, y: 520, on: false }, hearts: 3, most: 3, meter: 1, meals: 0, chain: 0, last: -9, heat: .25, score: 0, rebirth: null, wait: 0, top: 92, note: "" });
    born(s, START); Object.assign(s.cs[0], { crown: true, x: 200, y: 520, h: -Math.PI / 2 });
    // The first lesson: something a little too big, right beside you.
    born(s, 22); Object.assign(s.cs[1], { x: 232, y: 440 });
    born(s, 4); Object.assign(s.cs[2], { x: 90, y: 560 });
    born(s, 140); Object.assign(s.cs[3], { x: 330, y: 190 });
    born(s, 15); born(s, 28);
  },
  step(s, i, dt) {
    const l = s.lens;
    if (i.down) {
      const x = clamp(i.x, 0, 400), y = clamp(i.y - ABOVE, 100, 720);
      if (!l.on) s.emit("lower", { x, y });
      l.on = true; l.x = x; l.y = y;
    } else l.on = false;
    for (const c of s.cs) if (!c.gone && !s.over) live(s, c, dt);
    s.cs = s.cs.filter(c => !c.gone); jostle(s);
    if (s.rebirth && (s.rebirth.t -= dt) <= 0) { born(s, s.rebirth.m); Object.assign(s.cs.at(-1), { crown: true, x: 200, y: 480 }); s.cs = s.cs.filter(c => c.crown || Math.hypot(c.x - 200, c.y - 480) > 110); s.rebirth = null; s.emit("hatch", { x: 200, y: 480 }); }
    s.wait -= dt; stock(s);
    s.cs = s.cs.filter(c => !c.gone);
    const k = crown(s);
    if (k) s.note = s.t - s.last < CHAIN && s.chain > 1 ? "×" + s.chain : "a beetle the size of a " + KINDS[kindOf(k.m)];
    s.meter = clamp(1 - s.t / s.k.seconds, 0, 1); s.heat = clamp(.25 + s.t / s.k.seconds * .7, 0, 1);
    if (s.t >= s.k.seconds && !s.over) s.end(k ? "Dusk fell on a beetle the size of a " + KINDS[kindOf(k.m)] + "." : "Dusk fell before your beetle came back.");
  },
  draw(g, s) {
    g.drawImage(bed(false, s.H), -20, -20, 440, s.H + 40); omens(g, s);
    // Before the first touch the glass rests on your beetle, so the first picture says what it does.
    const l = s.lens, on = l.on || !s.woke, inside = c => on && Math.hypot(c.x - l.x, c.y - l.y) < LENS, order = s.cs.slice().sort((a, b) => a.m - b.m);
    let royal = null; const paint = (c, scale) => { const r = creature(g, s, c, scale); if (c.crown) royal = [c, r]; };
    for (const c of order) if (!inside(c)) paint(c, 1);
    if (on) {
      // Inside the glass is a brighter, larger garden.
      g.globalAlpha = .4; disc(g, l.x + 8, l.y + 14, LENS + 5, "#000"); g.globalAlpha = 1;
      g.save(); g.beginPath(); g.arc(l.x, l.y, LENS, 0, TAU); g.clip();
      const q = LENS / 1.9; g.drawImage(bed(true, s.H), (l.x + 20 - q) * 2, (l.y + 20 - q) * 2, q * 4, q * 4, l.x - LENS, l.y - LENS, LENS * 2, LENS * 2);
      glow(g, l.x, l.y, LENS * 1.3, "#fff2b0", .16);
      g.restore();
      const grow = s.k.power ** .42;
      for (const c of order) if (inside(c)) paint(c, grow);
      glass(g, l.x, l.y, false);
    } else glass(g, l.x, l.y, true);
    if (royal) crownOver(g, ...royal);
    const dusk = clamp(s.t / s.k.seconds, 0, 1); g.fillStyle = "rgba(60,20,70," + dusk * dusk * .3 + ")"; g.fillRect(-260, -260, 920, s.H + 520);
    const top = g.createLinearGradient(0, 0, 0, 130); top.addColorStop(0, "#061008ee"); top.addColorStop(1, "#06100800"); g.fillStyle = top; g.fillRect(-20, 0, 440, 130);
    if (s.rebirth) { ring(g, 200, 480, 20 + s.rebirth.t * 40, "#ffdf6e", 3); text(g, "a new egg", 200, 480, 18, "#ffdf6e"); }
  },
  fx: {
    lower(k, e) { k.sound("tick", .07); k.ring(e.x, e.y, LENS + 14, "#ffe9a0", 3, .25); },
    swell(k, e) { k.sound("drop", e.crown ? 7 : Math.max(0, 9 - Math.round(e.r / 4)), .2); k.ring(e.x, e.y, e.r * 2.6, e.crown ? "#ffdf6e" : "#fff6c8", 5, .25); k.burst(e.x, e.y, "#ffe9a0", { n: e.pounce ? 10 : 5, speed: e.pounce ? 210 : 120, size: 3.5 }); if (e.pounce) k.sound("swish", .8); k.buzz(8); },
    feast(k, e) {
      k.sound("gulp", clamp(e.r / 40, 0, 1)); k.sound("chord", [e.kind, e.kind + 2, e.kind + 4].concat(e.twice ? [e.kind + 7, e.kind + 9] : []), .08, .06);
      k.burst(e.x, e.y, "#ffe27a", { n: 10 + e.r, speed: 220, size: 4.5 }); k.ring(e.x, e.y, 30 + e.r * 2, "#fff0a0", 4, .4); k.shake(2 + e.r / 6); k.buzz(14);
      k.say(e.x, e.y - 34, "+" + e.gain + (e.n > 1 ? " ×" + e.n : ""), "#fff6c0", 17 + e.n * 3);
      if (e.grown) k.say(200, 150, "big as a " + e.grown + "!", "#ffdf6e", 22);
    },
    chomp(k, e) { k.sound("snap", clamp(e.r / 40, 0, .8)); k.burst(e.x, e.y, SHELL[e.kind], { n: 10, speed: 150, size: 3.5 }); if (e.gain) { k.sound("pluck", e.kind, .12); k.say(e.x, e.y - 20, "+" + e.gain, "#d8f5b0", 14); } },
    eaten(k, e) { k.sound("bad"); k.shake(12); k.flash("#ff4030", .35); k.burst(e.x, e.y, "#6f9bff", { n: 30, speed: 260, size: 5 }); k.say(e.x, e.y - 30, "swallowed!", "#ff9a8a", 26); k.buzz(60, 40, 60); },
    singe(k, e) { k.sound("swish", 1); k.sound("thud", .3); k.burst(e.x, e.y, "#ff9a3c", { n: 14, speed: 150, size: 4 }); k.say(e.x, e.y - 24, "scorched", "#ffb26b", e.crown ? 22 : 15); if (e.crown) { k.shake(7); k.buzz(30); } },
    hatch(k, e) { k.sound("drop", 7); k.ring(e.x, e.y, 80, "#ffdf6e", 5, .5); },
    end(k) { k.sound("chord", [0, 4, 7, 9], .1, .1); },
  },
  // Lift the glass, or lay it on something, between two things, or anywhere.
  moves(s, input, r) {
    const hold = (x, y, time) => ({ path: [[0, x, y + ABOVE], [time, x, y + ABOVE]] }), list = [{ path: [[.25, null, null]], lift: true }, { path: [[.6, null, null]], lift: true }];
    const k = crown(s);
    if (k) { for (const t of [.3, .8]) list.push(hold(k.x, k.y, t)); for (const c of s.cs.filter(c => !c.crown).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y)).slice(0, 8)) { const dx = c.x - k.x, dy = c.y - k.y, d = Math.hypot(dx, dy) || 1; list.push(hold(c.x, c.y, .5), hold((k.x + c.x) / 2, (k.y + c.y) / 2, .6), hold(k.x - dx / d * 50, k.y - dy / d * 50, .5)); } }
    for (let i = 0; i < 8; i++) list.push(hold(r.in(30, 370), r.in(140, 690), .4));
    return list;
  },
  worth(s) {
    const k = crown(s); if (!k) return s.hearts * 60;
    let chance = 0, danger = 0;
    for (const c of s.cs) if (!c.crown) { const d = Math.hypot(c.x - k.x, c.y - k.y); if (k.m * s.k.power > c.m * BITE) chance = Math.max(chance, 1 - d / 450); if (c.m > k.m * BITE) danger = Math.max(danger, 1 - d / 110); }
    return s.hearts * 60 + Math.log(k.m) * 25 + chance * 15 - danger * 30 - k.heat * 10;
  },
  tricks: {
    "glass on the crown": s => { const k = crown(s); return k ? { down: true, x: k.x, y: k.y + ABOVE } : null; },
    "blink on the crown": (s, m) => { const k = crown(s); return k ? { down: m.n % 260 < 190, x: k.x, y: k.y + ABOVE } : null; },
    "stamp on the crown": (s, m) => { const k = crown(s); return k ? { down: m.n % 90 < 30, x: k.x, y: k.y + ABOVE } : null; },
    "stamp anywhere": (s, m) => ({ down: m.n % 50 < 20, x: 40 + (m.n - m.n % 50) * 3.7 % 320, y: 240 + (m.n - m.n % 50) * 5.3 % 500 }),
    "park it": () => ({ down: true, x: 200, y: 500 }),
    "sweep": (s, m) => ({ down: true, x: 200 + 150 * Math.sin(m.n / 70), y: 260 + (m.n / 2 % 500) }),
  },
};
