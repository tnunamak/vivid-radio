// A ball in an open glass jar. Let go and the whole jar is rubber: warm, springy, the ball
// livelier at every hit, a cloud of gold gathering round it. Hold and the whole jar is lead:
// cold, heavy, and the next thing the ball strikes takes the gold and pours it into the jar.
// Fill the jar to the brim and it bursts. Too lively and the ball leaves by the open top.
import { Math } from "../kit/maths.mjs";
import { clamp, tenth, STEP, TAU } from "../kit/run.mjs";
import { disc, glow, line, ring, text } from "../kit/ink.mjs";

const L = 34, R = 366, RIM = 176, LOW = 566, DEEP = 634, BALL = 15, OUT = RIM - BALL, CRAWL = 140, BRIM = 238;
const SLOPE = (() => { const dx = 200 - L, dy = DEEP - LOW, d = Math.hypot(dx, dy); return [{ x: L, y: LOW, nx: dy / d, ny: -dx / d }, { x: R, y: LOW, nx: -dy / d, ny: -dx / d }]; })();

// The longer it stays rubber, the faster it is allowed to become.
const topSpeed = s => Math.min(1080, 790 + s.streak * 7);

// One tick of flight. The faint path ahead is this same function run on a copy.
function fly(b, heavy, s, dt) {
  b.vy += (heavy ? s.k.sink : s.k.gravity) * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  let hit = null;
  const meet = (nx, ny, deep, what) => {
    b.x += nx * deep; b.y += ny * deep;
    const into = b.vx * nx + b.vy * ny; if (into >= 0) return;
    // A soft touch only rolls. A real one is a hit, and the hit decides what the ball becomes.
    if (into > -45 || hit) { b.vx -= into * nx; b.vy -= into * ny; return; }
    b.vx -= 2 * into * nx; b.vy -= 2 * into * ny;
    const was = Math.hypot(b.vx, b.vy), now = Math.min(topSpeed(s), was * (heavy ? s.k.deaden : s.k.liven + Math.min(.08, s.jar * .009))), f = now / was;
    b.vx *= f; b.vy *= f;
    hit = { x: b.x - nx * BALL, y: b.y - ny * BALL, nx, ny, v: now, was, what };
  };
  if (b.x < L + BALL) meet(1, 0, L + BALL - b.x, -1);
  if (b.x > R - BALL) meet(-1, 0, b.x - (R - BALL), -1);
  for (const q of SLOPE) { const d = (b.x - q.x) * q.nx + (b.y - q.y) * q.ny; if (d < BALL && (q.nx > 0 ? b.x < 204 : b.x > 196)) meet(q.nx, q.ny, BALL - d, -1); }
  for (let i = 0; i < s.pegs.length; i++) {
    const p = s.pegs[i]; if (s.t < p.born) continue;
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < p.r + BALL) meet(dx / d, dy / d, p.r + BALL - d, i);
  }
  return hit;
}

// Every jar has its own bumpers. The high ones are the lid: from below they turn a ball back.
function fill(s) {
  const born = s.jar ? s.t + .7 : 0;
  if (!s.jar) s.pegs = [{ x: 200, y: 322, r: 34 }, { x: 108, y: 462, r: 25 }, { x: 292, y: 462, r: 25 }];
  else {
    const many = Math.min(5, 3 + Math.ceil(s.jar / 3)), pegs = [];
    for (let tries = 0; pegs.length < many && tries < 400; tries++) {
      const r = Math.round(s.r.in(19, 34)), high = !pegs.length;
      const q = { x: Math.round(s.r.in(L + r + BALL * 2 + 6, R - r - BALL * 2 - 6)), y: Math.round(high ? s.r.in(266, 310) : s.r.in(272, 506)), r };
      if (pegs.every(p => Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r + BALL * 2 + 12) && Math.hypot(q.x - s.ball.x, q.y - s.ball.y) > q.r + 56) pegs.push(q);
    }
    // One small gold bumper, up where it is dangerous.
    const gold = pegs.reduce((a, p) => p.y < a.y ? p : a, pegs[0]); gold.gold = true; gold.r = Math.min(gold.r, 23);
    s.pegs = pegs;
  }
  for (const p of s.pegs) { p.born = born; p.lit = false; p.rung = -9; }
  s.goal = Math.round(12 * Math.pow(1.33, s.jar) + s.jar * 5) * 10; s.got = 0;
}

function serve(s) {
  const left = s.r() < .5 ? -1 : 1;
  s.ball = { x: tenth(200 + left * s.r.in(55, 110)), y: 244, vx: tenth(-left * s.r.in(30, 110)), vy: 0 };
  s.trail = []; s.wait = 0; s.slow = 0; s.sq = { t: -9, nx: 0, ny: -1, a: 0 };
}
const spill = s => { s.pot = s.chips = s.streak = 0; s.full = false; s.rate = 1; for (const p of s.pegs) p.lit = false; };
const multOf = s => 1 + s.pegs.reduce((n, p) => n + (p.lit ? 1 : 0), 0) + (s.full ? 2 : 0);

function lose(s, how) {
  s.hearts--; s.emit("lost", { how, x: s.ball.x, y: how === "out" ? RIM : s.ball.y, pot: s.pot }); spill(s); s.wait = 1; s.stop = .12;
  if (s.hearts <= 0) s.end(how === "out" ? "Your last ball flew out of the open top." : "Your last ball went dead on the glass.");
}

function struck(s, h) {
  const heavy = s.heavy;
  s.sq = { t: s.t, nx: h.nx, ny: h.ny, a: clamp(h.was / 800, .16, .5) };
  s.hits.unshift({ x: Math.round(h.x), y: Math.round(h.y), nx: h.nx, ny: h.ny, t: s.t, v: Math.round(h.was), what: h.what, lead: heavy }); if (s.hits.length > 4) s.hits.pop();
  const peg = h.what >= 0 ? s.pegs[h.what] : null; if (peg) peg.rung = s.t;
  if (heavy) {
    const pot = s.pot;
    s.emit("dull", { x: h.x, y: h.y, v: h.was });
    if (pot > 0) {
      s.score += pot; s.got += pot; s.banks++; s.meter = Math.min(1, s.meter + .5 * Math.min(1.2, pot / s.goal));
      s.emit("bank", { x: h.x, y: h.y, pot, big: pot >= s.goal * .7 }); spill(s);
    }
  } else {
    s.streak++; s.best = Math.max(s.best, s.streak); s.chips += Math.max(1, Math.round((h.v - 250) / 110)) + (peg?.gold ? 12 : 0);
    let fresh = false; if (peg && !peg.lit) { peg.lit = true; fresh = true; }
    if (fresh && !s.full && s.pegs.every(p => p.lit)) { s.full = true; s.emit("full", { x: h.x, y: h.y }); }
    s.pot = s.chips * multOf(s);
    s.emit("ring", { x: h.x, y: h.y, nx: h.nx, ny: h.ny, v: h.v, fresh, gold: !!peg?.gold, n: s.streak, mult: multOf(s) });
  }
  if (h.v < CRAWL) { lose(s, "dead"); return; }
  if (s.got >= s.goal) { s.jar++; s.meter = Math.min(1, s.meter + .4); if (s.jar % 3 === 0 && s.hearts < s.most) { s.hearts++; s.emit("heal"); } fill(s); s.broke = s.t; s.emit("jar", { n: s.jar + 1 }); }
}

export default {
  id: "lead", taught: true, name: "Rubber or Lead", how: "Let go: it bounces up gold. Hold: lead, and pour it in.", material: "metal", tip: "Hold in mid air to pull it down, then let go before it lands. That costs nothing.", tint: "#4a1410",
  music: { root: -5, bpm: 96 }, bloom: .22, cover: .66, demo: 1, unseen: ["sq", "trail", "hits", "turnAt", "broke", "k"],
  tune: { gravity: [700, 500, 1300], sink: [1300, 600, 2600], liven: [1.1, 1.03, 1.25], deaden: [.6, .35, .8], drain: [.03, .01, .1] },
  begin(s) {
    Object.assign(s, { jar: 0, pot: 0, chips: 0, streak: 0, best: 0, full: false, got: 0, goal: 0, heavy: false, turnAt: -9, broke: -9, banks: 0, hits: [], meter: 1, hearts: 3, most: 3, heat: .2 });
    serve(s); fill(s);
  },
  step(s, i, dt) {
    if (i.down !== s.heavy) { s.heavy = i.down; s.turnAt = s.t; if (!s.wait) s.emit("turn", { heavy: i.down, x: s.ball.x, y: s.ball.y }); }
    s.meter -= dt * s.k.drain * (1 + Math.min(3, s.jar * .14));
    // Out of time with a pot in the air is still out of time.
    if (s.meter <= 0) { s.meter = 0; s.end("The lamp burned out before you banked enough."); return; }
    s.note = "jar " + (s.jar + 1);
    if (s.wait) { s.wait = Math.max(0, s.wait - dt); if (!s.wait) { serve(s); s.emit("serve", { x: s.ball.x, y: s.ball.y }); } return; }
    const b = s.ball, rising = b.vy < 0;
    for (let n = 0; n < 2; n++) {
      const h = fly(b, s.heavy, s, dt / 2);
      if (h) struck(s, h);
      if (s.wait || s.over) return;
      if (b.y < OUT) { lose(s, "out"); return; }
    }
    // The top of a flight that all but left the jar is worth something, and everyone saw it.
    if (rising && b.vy >= 0 && b.y < RIM + 26 && !s.heavy && s.streak) { s.chips += 8; s.pot = s.chips * multOf(s); s.emit("skim", { x: b.x, y: b.y }); }
    const speed = Math.hypot(b.vx, b.vy);
    s.slow = speed < 70 && b.y > 480 ? s.slow + dt : 0; if (s.slow > .25) { lose(s, "dead"); return; }
    if (s.tick % 2 === 0) { s.trail.unshift([Math.round(b.x), Math.round(b.y)]); if (s.trail.length > 22) s.trail.pop(); }
    // A ball about to leave the jar hangs there a moment, so everyone sees how close it was.
    s.rate = !s.heavy && b.vy < -60 && b.y < RIM + 64 ? .6 : 1;
    s.heat = clamp(.15 + s.streak * .06 + s.jar * .04, 0, 1);
  },
  draw(g, s) {
    const b = s.ball, speed = Math.hypot(b.vx, b.vy), hot = clamp((speed - 260) / 760, 0, 1), heavy = s.heavy;
    // How far the jar has turned to lead. It takes a tenth of a second, so the eye feels it go.
    const m = heavy ? clamp((s.t - s.turnAt) / .09 + .25, 0, 1) : 1 - clamp((s.t - s.turnAt) / .12 + .2, 0, 1);
    room(g, s, m);
    jarPath(g); g.closePath(); g.fillStyle = m > .5 ? "#7fb4ff0c" : "#ffb08a0e"; g.fill();
    gold(g, s);
    for (let i = 0; i < s.pegs.length; i++) peg(g, s, s.pegs[i], i, m);
    if (!s.wait && !s.over) paths(g, s);
    if (!s.wait) wake(g, s, hot, m);
    glass(g, s, m);
    if (!s.wait) sphere(g, s, hot, speed);
    shards(g, s);
    // The first few banks are all the teaching it needs.
    if (s.banks < 2) { g.globalAlpha = .9; text(g, "let go: it bounces and gathers gold", 200, 690, 15, "#ffb59a"); text(g, "hold: lead. the next hit pours it in", 200, 714, 15, "#b9d4ff"); g.globalAlpha = 1; }
  },
  fx: {
    turn(k, e) { if (e.heavy) { k.sound("thud", .12); k.ring(e.x, e.y, 44, "#b9d4ff", 4, .18); k.buzz(12); } else { k.sound("drop", 9, .08); k.ring(e.x, e.y, 48, "#ff8a5a", 3, .26); k.buzz(4); } },
    ring(k, e) {
      const note = clamp(Math.round((e.v - 180) / 85), 0, 12);
      k.sound("note", note, .12 + Math.min(.16, e.v / 5000), .28); if (e.fresh) k.sound("pluck", note + 5, .09);
      k.burst(e.x, e.y, heatColor(clamp((e.v - 200) / 750, 0, 1)), { n: 5 + Math.round(e.v / 80), speed: e.v * .38, size: 4, dir: Math.atan2(e.ny, e.nx), wide: 2.4, pull: 500, life: .42 });
      k.ring(e.x, e.y, 14 + e.v / 44, "#ffd9b0", 2, .2);
      if (e.gold) { k.sound("chord", [10, 12], .04, .06); k.burst(e.x, e.y, "#ffd45e", { n: 14, speed: 260, size: 4 }); }
      else if (e.fresh) { k.ring(e.x, e.y, 46, "#ffe27a", 4, .3); }
      if (e.v > 700) k.shake((e.v - 600) / 90); k.buzz(6);
    },
    dull(k, e) { k.sound("thud", clamp(e.v / 800, .2, 1)); k.burst(e.x, e.y, "#a8bedc", { n: 8 + Math.round(e.v / 90), speed: 90 + e.v * .2, size: 3.4, pull: 900, life: .4 }); k.shake(2 + e.v / 110); k.buzz(14); },
    bank(k, e) {
      k.sound("chord", e.big ? [5, 7, 9, 10, 12, 14] : [5, 9, 12], e.big ? .09 : .065, .055); k.sound("gulp", e.big ? .9 : .4);
      k.say(e.x, e.y - 30, "+" + e.pot, "#fff0c0", e.big ? 46 : Math.min(34, 20 + e.pot / 12));
      // The gold leaves the ball and falls into what is already there.
      k.burst(e.x, e.y, "#ffd45e", { n: Math.min(60, 10 + e.pot / 4), speed: e.big ? 300 : 180, size: e.big ? 6 : 4.5, pull: 1100, life: .9 });
      k.ring(e.x, e.y, e.big ? 130 : 60, "#ffe9a8", e.big ? 9 : 4, .45); if (e.big) { k.flash("#ffd890", .26); k.shake(9); } k.buzz(e.big ? 34 : 16);
    },
    full(k, e) { k.sound("chord", [7, 10, 12, 15, 17], .1, .05); k.say(200, 300, "ALL LIT", "#ffe27a", 34); k.ring(e.x, e.y, 170, "#ffe27a", 7, .6); k.flash("#ffc060", .2); },
    skim(k, e) { k.sound("drop", 14, .2); k.sound("tick", .12); k.say(e.x, e.y + 44, "CLOSE!", "#ffffff", 26); k.ring(e.x, OUT + BALL, 60, "#ffffff", 3, .4); k.burst(e.x, RIM, "#ffffff", { n: 14, speed: 200, size: 3, pull: 500 }); k.buzz(10, 30, 10); },
    lost(k, e) {
      k.sound("bad"); k.shake(14); k.buzz(80); k.flash(e.how === "out" ? "#ff5a3a" : "#203050", .3);
      k.burst(e.x, e.y, e.how === "out" ? "#ff9a70" : "#8090a8", { n: 40, speed: e.how === "out" ? 340 : 120, size: 6, pull: e.how === "out" ? 500 : -60, life: .9 });
      if (e.pot) k.burst(e.x, e.y, "#ffd45e", { n: 30, speed: 260, size: 4, pull: 600, life: 1 });
      k.say(200, 250, e.how === "out" ? "OUT!" : "SPLAT!", "#ffffff", 44); if (e.pot) k.say(200, 296, "lost " + e.pot, "#ff9a88", 24);
    },
    serve(k, e) { k.sound("drop", 7); k.ring(e.x, e.y, 40, "#ffffff", 3, .3); },
    heal(k) { k.say(200, 232, "♥", "#ff8fa3", 34); },
    jar(k, e) { k.sound("chord", [3, 7, 10, 12, 15, 19], .11, .07); k.sound("snap", 1); k.sound("thud", .8); k.flash("#fff2c0", .5); k.shake(16); k.say(200, 214, "JAR " + e.n, "#ffffff", 40); for (const x of [L, R]) for (let y = BRIM; y < LOW; y += 82) k.burst(x, y, "#ffe9a8", { n: 8, speed: 300, size: 4, pull: 500, life: .9 }); k.buzz(40, 40, 60); },
  },
  // Keep the finger down for a while, or keep it off for a while. That is all there is.
  moves() {
    return [...[.04, .09, .16, .26, .4].map(t => ({ path: [[0, 200, 690], [t, 200, 690]], lift: false })),
      ...[.04, .09, .16, .26, .4, .6, .85].map(t => ({ path: [[t, null, null]], lift: true }))];
  },
  worth(s) {
    const b = s.ball, high = (b.vx * b.vx + b.vy * b.vy) / (2 * s.k.gravity) + DEEP - b.y;
    return s.hearts * 45 + s.meter * 60 + s.pot * .3 + s.jar * 40 - (s.wait ? 0 : Math.max(0, 200 - high) * .25);
  },
  tricks: {
    "brief taps": (s, m) => ({ down: m.n % 100 < 14, x: 200, y: 690 }), "very brief taps": (s, m) => ({ down: m.n % 60 < 6, x: 200, y: 690 }),
    "long rubber, short lead": (s, m) => ({ down: m.n % 260 > 200, x: 200, y: 690 }), "hold when rising": s => ({ down: s.ball.vy < -200, x: 200, y: 690 }),
    "hold when fast": s => ({ down: Math.hypot(s.ball.vx, s.ball.vy) > 650, x: 200, y: 690 }),
  },
};


const HEAT = [[196, 30, 60], [240, 48, 52], [255, 104, 34], [255, 188, 56], [255, 248, 214]];
function heatColor(h) {
  // Rounded, so the cache of glows stays small.
  const at = Math.round(clamp(h, 0, 1) * 12) / 12 * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(at)), f = at - i;
  return "rgb(" + HEAT[i].map((v, n) => Math.round(v + (HEAT[i + 1][n] - v) * f)).join(",") + ")";
}
const airs = new Map();
function air(name, colors, light) {
  let c = airs.get(name);
  if (!c) { c = document.createElement("canvas"); c.width = 400; c.height = 760; const g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 760); colors.forEach((q, i) => f.addColorStop(i / 3, q)); g.fillStyle = f; g.fillRect(0, 0, 400, 760); glow(g, 200, 410, 310, light, .55); airs.set(name, c); }
  return c;
}
// The air in the room: embers rising while the jar is rubber, weight raining down while it is lead.
function room(g, s, m) {
  // Each of the two airs is painted once; turning is only a matter of which sheet lies on top.
  if (m < 1) g.drawImage(air("warm", ["#0c0408", "#24080f", "#43140f", "#14060a"], "#7a2418"), 0, 0, 400, 760);
  if (m > 0) { g.globalAlpha = m; g.drawImage(air("cold", ["#02050b", "#07111f", "#122640", "#060b14"], "#24466e"), 0, 0, 400, 760); g.globalAlpha = 1; }
  if (m < .5) for (let i = 0; i < 34; i++) { const y = 660 - ((s.real * (16 + i % 5 * 7) + i * 71) % 560), x = (i * 97.3) % 392 + 4 + Math.sin(s.real * 1.3 + i) * 9; g.globalAlpha = .5 * Math.min(1, (y - 110) / 200); disc(g, x, y, i % 4 ? 1.3 : 2.4, "#ff9a50"); }
  else for (let i = 0; i < 34; i++) { const y = 110 + ((s.real * (520 + i % 5 * 90) + i * 131) % 540), x = (i * 97.3) % 392 + 4; g.globalAlpha = .1 + (i % 4) * .045; g.fillStyle = "#b9d4ff"; g.fillRect(x, y, i % 5 ? 1.2 : 2, 22 + i % 3 * 12); }
  g.globalAlpha = 1;
  g.fillStyle = m > .5 ? "#0e141f" : "#22100e"; g.fillRect(-20, 648, 440, 160); g.fillStyle = m > .5 ? "#39547a" : "#8a4228"; g.fillRect(-20, 648, 440, 3);
}
const level = (s, v) => DEEP + 4 - (DEEP + 4 - BRIM) * clamp(v / s.goal, 0, 1);
// What has been banked stands in the jar as molten gold. The line above it is where it would
// reach if the cloud round the ball were poured in now.
function gold(g, s) {
  const fresh = clamp((s.t - s.broke) / .5, 0, 1), top = level(s, s.got * fresh), would = level(s, s.got + s.pot);
  const wave = x => Math.sin(x * .045 + s.real * 2.6) * 3.4 + Math.sin(x * .019 - s.real * 1.7) * 2.6;
  g.save(); jarPath(g); g.closePath(); g.clip();
  if (s.got) {
    g.beginPath(); g.moveTo(L, DEEP + 10); for (let x = L; x <= R; x += 16) g.lineTo(x, top + wave(x)); g.lineTo(R, top + wave(R)); g.lineTo(R, DEEP + 10); g.closePath();
    const f = g.createLinearGradient(0, top, 0, DEEP); f.addColorStop(0, "#ffcf52a0"); f.addColorStop(.25, "#d98a1e78"); f.addColorStop(1, "#7a360a90"); g.fillStyle = f; g.fill();
    g.beginPath(); for (let x = L; x <= R; x += 16) g[x === L ? "moveTo" : "lineTo"](x, top + wave(x)); g.strokeStyle = "#fff0b0"; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 9; i++) { const y = DEEP - ((s.real * (10 + i % 4 * 6) + i * 47) % Math.max(20, DEEP - top)); g.globalAlpha = .5; disc(g, L + 20 + (i * 83) % 292, y, 1.5 + i % 3, "#ffe9a0"); } g.globalAlpha = 1;
  }
  if (s.pot > 0 && !s.wait) {
    const brim = s.got + s.pot >= s.goal, beat = .5 + .5 * Math.sin(s.real * (brim ? 12 : 4));
    g.fillStyle = "#ffd45e"; g.globalAlpha = brim ? .1 + .12 * beat : .07; g.fillRect(L, would, R - L, Math.max(0, top - would));
    g.globalAlpha = brim ? .7 + .3 * beat : .6; g.setLineDash([9, 7]); g.lineDashOffset = -s.real * 24; line(g, [{ x: L, y: would }, { x: R, y: would }], brim ? "#fff6c0" : "#ffd45e", brim ? 4 : 2); g.setLineDash([]); g.globalAlpha = 1;
    if (brim) glow(g, 200, BRIM, 190, "#ffc040", .2 + .2 * beat);
  }
  g.restore();
  // The brim: reach it and the jar bursts.
  for (const [x, way] of [[L, -1], [R, 1]]) { g.beginPath(); g.moveTo(x + way * 4, BRIM); g.lineTo(x + way * 18, BRIM - 9); g.lineTo(x + way * 18, BRIM + 9); g.closePath(); g.fillStyle = "#ffd45e"; g.fill(); glow(g, x + way * 10, BRIM, 24, "#ffc040", .7); }
}
function wake(g, s, hot, m) {
  const t = s.trail; if (t.length < 2) return;
  const b = s.ball, pts = [[b.x, b.y], ...t], n = pts.length, heavy = s.heavy;
  g.save(); g.globalCompositeOperation = "lighter";
  const ribbon = (wide, color, a) => {
    const left = [], right = [];
    for (let i = 0; i < n; i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1, w = wide * (1 - i / n); left.push([pts[i][0] - dy / d * w, pts[i][1] + dx / d * w]); right.push([pts[i][0] + dy / d * w, pts[i][1] - dx / d * w]); }
    g.beginPath(); left.concat(right.reverse()).forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.globalAlpha = a; g.fillStyle = color; g.fill();
  };
  if (heavy) { ribbon(BALL, "#6f98d8", .3); ribbon(BALL * .35, "#dbe8ff", .35); }
  else {
    ribbon(BALL * (.95 + hot * .35), heatColor(hot * .3), .26 + hot * .1); ribbon(BALL * .65, heatColor(hot * .6), .3); ribbon(BALL * .24, heatColor(.3 + hot * .6), .5);
    // Past a certain heat it throws sparks.
    if (hot > .35) for (let i = 2; i < n; i += 2) { const j = i * 3.7 + Math.floor(s.real * 20); g.globalAlpha = (1 - i / n) * hot; disc(g, pts[i][0] + Math.sin(j) * 17, pts[i][1] + Math.cos(j * 1.7) * 17, 2.2, "#ffd9a0"); }
  }
  g.restore(); g.globalAlpha = 1;
}
function sphere(g, s, hot, speed) {
  const b = s.ball, heavy = s.heavy, skin = heavy ? "#7f93ab" : heatColor(hot), r = BALL + 3;
  if (heavy) { glow(g, b.x, b.y, 62, "#4f7ec8", .5); g.globalAlpha = .55; for (const [dx, len] of [[-11, 34], [0, 54], [11, 30]]) line(g, [{ x: b.x + dx, y: b.y - r }, { x: b.x + dx, y: b.y - r - len }], "#b9d4ff", 2); g.globalAlpha = 1; }
  else { glow(g, b.x, b.y, 56 + hot * 34, skin, .42 + hot * .14); }
  disc(g, b.x, b.y, r + 4, "#1a0604b0");
  const age = s.t - s.sq.t, squash = age < .17 ? s.sq.a * (heavy ? .7 : 1) * Math.cos(age / .17 * Math.PI * 1.5) * (1 - age / .17) : 0;
  const stretch = squash || heavy ? 0 : clamp(speed / 4200, 0, .24);
  g.save(); g.translate(b.x, b.y);
  const a = squash ? Math.atan2(s.sq.ny, s.sq.nx) : Math.atan2(b.vy, b.vx), along = 1 - squash + stretch;
  g.rotate(a); g.scale(along, 1 / along); g.rotate(-a);
  const f = g.createRadialGradient(-6, -7, 1, 0, 0, r + 1);
  if (heavy) { f.addColorStop(0, "#eef5ff"); f.addColorStop(.28, "#8ea3bf"); f.addColorStop(.75, "#39465c"); f.addColorStop(1, "#141a26"); }
  else { f.addColorStop(0, "#ffffff"); f.addColorStop(.3 + hot * .3, skin); f.addColorStop(1, heatColor(hot * .5)); }
  disc(g, 0, 0, r, f); ring(g, 0, 0, r, heavy ? "#c4d8f6" : "#ffffffb0", heavy ? 2.5 : 1.5);
  if (heavy) for (const [x, y, q] of [[5, 4, 2.4], [-7, 6, 1.8], [8, -6, 1.5]]) disc(g, x, y, q, "#121824");
  g.restore();
  if (s.pot <= 0) return;
  // The pot is a swarm of gold that follows the ball, and its worth rides on top.
  const motes = Math.min(30, Math.round(Math.sqrt(s.pot) * 1.1));
  for (let i = 0; i < motes; i++) { const q = s.real * (2.2 + i % 4 * .5) + i * 2.399, d = r + 8 + (i % 5) * 4.5; disc(g, b.x + Math.cos(q) * d, b.y + Math.sin(q) * d * .82, 1.6 + (i % 3) * .7, i % 4 ? "#ffd45e" : "#fff4c0"); }
  
  const size = Math.min(40, 17 + Math.sqrt(s.pot) * .65), y = b.y < 250 ? b.y + 48 + size * .4 : b.y - 40 - size * .5, x = clamp(b.x, 56, 344), mult = multOf(s);
  g.font = "900 " + Math.round(size) + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = "#1a0806d0"; g.strokeText(s.pot, x, y); g.fillStyle = "#ffe69a"; g.fillText(s.pot, x, y);
  if (mult > 1) { const w = g.measureText(s.pot).width / 2 + 16; disc(g, x + w, y - size * .3, 12, "#ffd45e"); text(g, "×" + mult, x + w, y - size * .3 + .5, 13, "#3a1808", "center", 900); }
}
function jarPath(g) {
  g.beginPath(); g.moveTo(L, RIM); g.lineTo(L, LOW); g.lineTo(200, DEEP); g.lineTo(R, LOW); g.lineTo(R, RIM);
}
// One wall of the jar. Rubber walls belly out where they are struck and shiver; lead ones do not give.
function wall(g, s, ax, ay, bx, by, m) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len;
  for (let i = 1; i <= 24; i++) {
    const u = i / 24, x = ax + dx * u, y = ay + dy * u; let push = 0;
    for (const h of s.hits) { const age = s.t - h.t; if (h.what >= 0 || h.lead || age > .5) continue; const d = Math.abs((h.x - ax) * ny - (h.y - ay) * nx); if (d > 8) continue; const far = Math.hypot(h.x - x, h.y - y); push += Math.min(18, h.v / 45) * Math.exp(-far * far / 2400) * Math.cos(age * 34) * Math.pow(1 - age / .5, 2); }
    const slack = push * (1 - m) * Math.min(1, u * 5, (1 - u) * 5);
    g.lineTo(x - nx * slack, y - ny * slack);
  }
}
function glass(g, s, m) {
  g.save(); g.lineCap = g.lineJoin = "round";
  const path = () => { g.beginPath(); g.moveTo(L, RIM); wall(g, s, L, RIM, L, LOW, m); wall(g, s, L, LOW, 200, DEEP, m); wall(g, s, 200, DEEP, R, LOW, m); wall(g, s, R, LOW, R, RIM, m); };
  g.beginPath(); g.moveTo(L - 7, LOW + 2); g.lineTo(200, DEEP + 7); g.lineTo(R + 7, LOW + 2); g.lineTo(R + 7, 640); g.quadraticCurveTo(R + 7, 650, R - 6, 650); g.lineTo(L + 6, 650); g.quadraticCurveTo(L - 7, 650, L - 7, 638); g.closePath(); g.fillStyle = m > .5 ? "#2c3b56" : "#ff9a701c"; g.fill();
  const glowing = m > .5 ? "#6f9ce030" : "#ff6a4038", edge = m > .5 ? "#a8c4f0" : "#ffb090";
  path(); g.strokeStyle = glowing; g.lineWidth = 16 + m * 4; g.stroke(); path(); g.strokeStyle = edge; g.lineWidth = 2.5 + m * 4.5; g.stroke();
  g.strokeStyle = "#ffffff30"; g.lineWidth = 6; g.beginPath(); g.moveTo(L + 10, RIM + 22); g.lineTo(L + 10, LOW - 80); g.stroke();
  // Where lead strikes, it cracks light.
  for (const h of s.hits) { const age = s.t - h.t; if (!h.lead || age > .3) continue; g.globalAlpha = 1 - age / .3; for (let i = -3; i <= 3; i++) { const a = Math.atan2(h.ny, h.nx) + i * .48, q = 14 + h.v / 22 * (i % 2 ? .55 : 1); line(g, [{ x: h.x, y: h.y }, { x: h.x + Math.cos(a) * q * .55 + i * 2, y: h.y + Math.sin(a) * q * .55 }, { x: h.x + Math.cos(a) * q, y: h.y + Math.sin(a) * q }], "#e4efff", 2.2); } g.globalAlpha = 1; }
  for (const x of [L, R]) { disc(g, x, RIM, 7 + m, edge); glow(g, x, RIM, 22, edge, .7); }
  // The line a ball must not cross, and it wakes as the ball climbs toward it.
  const near = s.wait ? 0 : clamp((RIM + 190 - s.ball.y) / 190, 0, 1) * (s.ball.vy < 0 ? 1 : .4);
  g.setLineDash([4, 8]); g.strokeStyle = near > .45 ? "#ff6a50" : "#ffffff"; g.globalAlpha = .22 + near * .75; g.lineWidth = 2 + near * 2; g.beginPath(); g.moveTo(L + 12, OUT); g.lineTo(R - 12, OUT); g.stroke(); g.setLineDash([]);
  if (near > .5) glow(g, s.ball.x, OUT, 80 * near, "#ff5030", near * .5);
  g.restore();
}
// Soft round sweets while the jar is rubber; squared iron while it is lead.
function peg(g, s, p, i, m) {
  const born = clamp((s.t - p.born) / .25 + 1, 0, 1), rung = clamp(1 - (s.t - p.rung) / .34, 0, 1), r = p.r * (.4 + .6 * born);
  const h = s.hits.find(q => q.what === i && q.t === p.rung), wob = rung && !s.heavy ? Math.sin((s.t - p.rung) * 40) * .2 * rung * rung : 0;
  g.save(); g.translate(p.x, p.y); g.globalAlpha = .35 + .65 * born;
  if (p.lit || rung || p.gold) glow(g, 0, 0, r * (1.6 + rung * .5), p.gold ? "#ffd45e" : p.lit ? "#e07020" : "#ff6a60", (p.lit ? .22 : .18) + rung * .35);
  if (h && wob) { const a = Math.atan2(h.ny, h.nx); g.rotate(a); g.scale(1 - wob, 1 + wob); g.rotate(-a); }
  const shape = q => { g.beginPath(); if (m < .5) g.arc(0, 0, q, 0, TAU); else { for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; g.lineTo(Math.cos(a) * q * 1.07, Math.sin(a) * q * 1.07); } g.closePath(); } };
  const f = g.createRadialGradient(-r * .4, -r * .5, 1, 0, 0, r * 1.1);
  const [a, b, c] = m > .5 ? (p.gold ? ["#fff0c0", "#8a7038", "#2a2210"] : ["#c4d6f0", "#56688a", "#1a2234"]) : p.gold ? ["#fff6c8", "#e09a1c", "#6a3604"] : p.lit ? ["#ffc890", "#d0561a", "#571408"] : ["#ffc0b8", "#c0304c", "#4a0c24"];
  f.addColorStop(0, a); f.addColorStop(.45, b); f.addColorStop(1, c);
  shape(r + 3.5); g.fillStyle = "#07040ab0"; g.fill(); shape(r); g.fillStyle = f; g.fill(); g.strokeStyle = p.lit ? "#ffd45e" : "#ffffff40"; g.lineWidth = p.lit ? 3 : 1.5; g.stroke();
  if (m < .5) { g.beginPath(); g.ellipse(-r * .34, -r * .46, r * .3, r * .15, -.6, 0, TAU); g.fillStyle = "#ffffff80"; g.fill(); }
  else for (let k = 0; k < 4; k++) { const q = (k + .5) / 4 * TAU; disc(g, Math.cos(q) * r * .66, Math.sin(q) * r * .66, 2, "#e4efff90"); }
  // A lit bumper wears a star, and every star is one more on the pot.
  if (p.lit) { g.beginPath(); for (let k = 0; k < 10; k++) { const q = k / 10 * TAU - Math.PI / 2, d = k % 2 ? r * .22 : r * .5; g.lineTo(Math.cos(q) * d, Math.sin(q) * d); } g.closePath(); g.fillStyle = "#fff8dc"; g.fill(); }
  g.restore(); g.globalAlpha = 1;
}
// The old jar, in pieces.
function shards(g, s) {
  const age = s.t - s.broke; if (age > .9) return;
  g.globalAlpha = 1 - age / .9;
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? R : L, y = BRIM - 40 + (i * 67) % 390, vx = (side === L ? -1 : 1) * (20 + i * 29 % 110) + (i % 5 - 2) * 40, x = side + vx * age, py = y - (60 + i * 17 % 130) * age + 620 * age * age, a = age * (3 + i % 5) * (i % 2 ? 1 : -1), q = 9 + i % 4 * 5;
    g.beginPath(); g.moveTo(x + Math.cos(a) * q, py + Math.sin(a) * q); g.lineTo(x + Math.cos(a + 2.3) * q * .7, py + Math.sin(a + 2.3) * q * .7); g.lineTo(x + Math.cos(a + 4) * q * .5, py + Math.sin(a + 4) * q * .5); g.closePath(); g.fillStyle = "#d8ecff90"; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 1.2; g.stroke();
  }
  g.globalAlpha = 1;
}
// Where it will go. The bright road is what happens if the finger stays as it is; the faint
// one is the other choice. A cross means it leaves the jar there, a grey ring that it dies.
function paths(g, s) {
  const walk = (heavy, hits) => {
    const b = { ...s.ball }, dots = [], marks = []; let out = false;
    for (let i = 0, n = 0; i < 230 && n < hits; i++) {
      const h = fly(b, heavy, s, STEP);
      if (h) { marks.push(h); n++; if (h.v < CRAWL) break; }
      if (b.y < OUT) { out = true; dots.push([b.x, OUT, n]); break; }
      if (i % 5 === 4) dots.push([b.x, b.y, n]);
    }
    return { dots, marks, out };
  };
  for (const heavy of [!s.heavy, s.heavy]) {
    const mine = heavy === s.heavy, { dots, marks, out } = walk(heavy, mine ? 3 : 1), c = heavy ? "#b9d4ff" : "#ffc090";
    for (let i = 1; i < dots.length; i++) { const [x, y, n] = dots[i]; g.globalAlpha = mine ? [.95, .6, .34][n] ?? .3 : .42; disc(g, x, y, mine ? [4, 3, 2.3][n] ?? 2 : 2.2, c); }
    for (let i = 0; i < marks.length; i++) { const h = marks[i]; g.globalAlpha = mine ? 1 - i * .28 : .5; if (h.v < CRAWL) { ring(g, h.x, h.y, 11, "#8a94a8", 4); line(g, [{ x: h.x - 8, y: h.y + 8 }, { x: h.x + 8, y: h.y - 8 }], "#8a94a8", 3); } else ring(g, h.x, h.y, mine ? 9 : 7, c, mine ? 2.5 : 1.8); }
    // Where the first lead hit would pour the gold.
    if (heavy && s.pot > 0 && marks[0]) { const h = marks[0]; g.globalAlpha = mine ? 1 : .75; g.beginPath(); g.moveTo(h.x, h.y - 17); g.quadraticCurveTo(h.x + 10, h.y - 3, h.x, h.y + 2); g.quadraticCurveTo(h.x - 10, h.y - 3, h.x, h.y - 17); g.fillStyle = "#ffd45e"; g.fill(); g.strokeStyle = "#3a1808"; g.lineWidth = 1.5; g.stroke(); }
    if (out) { const [x] = dots.at(-1); g.globalAlpha = mine ? 1 : .45; for (const [w, col] of mine ? [[9, "#2a0806"], [5, "#ff4a34"]] : [[2.5, "#ff4a34"]]) { line(g, [{ x: x - 9, y: OUT - 9 }, { x: x + 9, y: OUT + 9 }], col, w); line(g, [{ x: x + 9, y: OUT - 9 }, { x: x - 9, y: OUT + 9 }], col, w); } }
    g.globalAlpha = 1;
  }
}
