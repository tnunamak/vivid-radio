// A ball in an open glass jar. Let go and it is rubber: livelier at every hit, and the pot
// swells. Hold and it is lead: it falls harder, dies at every hit, and whatever it strikes
// banks the pot. Too lively and it leaves by the open top. Too dead and it goes out.
import { clamp, tenth, STEP, TAU } from "../kit/run.mjs";
import { disc, glow, ring, sky, text } from "../kit/ink.mjs";

const L = 34, R = 366, RIM = 176, LOW = 566, DEEP = 634, BALL = 15, OUT = RIM - BALL, CRAWL = 140;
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
  s.goal = Math.round(12 * 1.33 ** s.jar + s.jar * 5) * 10; s.got = 0;
}

function serve(s) {
  const left = s.r() < .5 ? -1 : 1;
  s.ball = { x: tenth(200 + left * s.r.in(55, 110)), y: 244, vx: tenth(-left * s.r.in(30, 110)), vy: 0 };
  s.trail = []; s.wait = 0; s.slow = 0; s.sq = { t: -9, nx: 0, ny: -1, a: 0 };
}
const spill = s => { s.pot = s.chips = s.streak = 0; s.full = false; for (const p of s.pegs) p.lit = false; };
const multOf = s => 1 + s.pegs.reduce((n, p) => n + (p.lit ? 1 : 0), 0) + (s.full ? 2 : 0);

function lose(s, how) {
  s.hearts--; s.emit("lost", { how, x: s.ball.x, y: how === "out" ? RIM : s.ball.y, pot: s.pot }); spill(s); s.wait = 1; s.stop = .12;
  if (s.hearts <= 0) s.end(how === "out" ? "Your last ball flew out of the open top." : "Your last ball went dead on the glass.");
}

function struck(s, h) {
  const heavy = s.heavy;
  s.sq = { t: s.t, nx: h.nx, ny: h.ny, a: clamp(h.was / 900, .12, .42) };
  const peg = h.what >= 0 ? s.pegs[h.what] : null; if (peg) peg.rung = s.t;
  if (heavy) {
    const pot = s.pot;
    s.emit("dull", { x: h.x, y: h.y, v: h.was });
    if (pot > 0) {
      s.score += pot; s.got += pot; s.meter = Math.min(1, s.meter + .5 * Math.min(1.2, pot / s.goal));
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
  if (s.got >= s.goal) { s.jar++; s.meter = Math.min(1, s.meter + .4); if (s.jar % 3 === 0 && s.hearts < s.most) { s.hearts++; s.emit("heal"); } fill(s); s.emit("jar", { n: s.jar + 1 }); }
}

export default {
  id: "lead", name: "Rubber or Lead", how: "Hold for lead: it banks. Let go for rubber: it grows.", tip: "Hold in mid air to pull it down, then let go before it lands. That costs nothing.", tint: "#3a1020",
  music: { root: -5, bpm: 96 }, bloom: .34, cover: .66, demo: 1, unseen: ["sq", "trail", "k"],
  tune: { gravity: [700, 500, 1300], sink: [1300, 600, 2600], liven: [1.1, 1.03, 1.25], deaden: [.6, .35, .8], drain: [.03, .01, .1] },
  begin(s) {
    Object.assign(s, { jar: 0, pot: 0, chips: 0, streak: 0, best: 0, full: false, got: 0, goal: 0, heavy: false, meter: 1, hearts: 3, most: 3, heat: .2 });
    serve(s); fill(s);
  },
  step(s, i, dt) {
    if (i.down !== s.heavy) { s.heavy = i.down; if (!s.wait) s.emit("turn", { heavy: i.down, x: s.ball.x, y: s.ball.y }); }
    s.meter -= dt * s.k.drain * (1 + Math.min(1.5, s.jar * .12));
    // Out of time with a pot in the air is still out of time.
    if (s.meter <= 0) { s.meter = 0; s.end("The lamp burned out before you banked enough."); return; }
    s.note = "jar " + (s.jar + 1) + " · " + s.got + "/" + s.goal;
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
    if (s.tick % 3 === 0) { s.trail.unshift([Math.round(b.x), Math.round(b.y)]); if (s.trail.length > 12) s.trail.pop(); }
    s.heat = clamp(.15 + s.streak * .06 + s.jar * .04, 0, 1);
  },
  draw(g, s) {
    const b = s.ball, speed = Math.hypot(b.vx, b.vy), hot = clamp((speed - 280) / 800, 0, 1), heavy = s.heavy;
    const skin = heavy ? "#7f93ab" : heatColor(hot);
    sky(g, s, "#07060e", "#100b19", "#1a0f1f", "#0c070d");
    // A shelf, and the light the ball throws on the wall behind it.
    glow(g, 200, 400, 300, "#3a2250", .5);
    if (!s.wait) glow(g, b.x, b.y, 130 + hot * 70, heavy ? "#35507a" : skin, heavy ? .26 : .18 + hot * .16);
    g.fillStyle = "#1c1016"; g.fillRect(-20, 648, 440, 160); g.fillStyle = "#5a3428"; g.fillRect(-20, 648, 440, 3);
    glow(g, 200, 652, 170, "#8a4a30", .25);
    jarPath(g); g.fillStyle = "#9fd8ff0b"; g.fill();
    // The pot, big and quiet, behind everything that moves.
    if (s.pot > 0) {
      g.globalAlpha = .2 + Math.min(.3, s.pot / s.goal * .3);
      text(g, String(s.pot), 200, 394, s.pot > 999 ? 82 : 104, "#ffd9b0", "center", 900);
      g.globalAlpha = .7; text(g, s.chips + " × " + multOf(s) + "  ·  hold to bank", 200, 552, 15, "#ffd9b0"); g.globalAlpha = 1;
    } else { g.globalAlpha = .13; text(g, "jar " + (s.jar + 1), 200, 400, 40, "#cfe6ff"); g.globalAlpha = 1; }
    for (const p of s.pegs) peg(g, s, p);
    if (!s.wait && !s.over) paths(g, s);
    // Ball and its wake.
    if (!s.wait) {
      g.save(); g.globalCompositeOperation = "lighter";
      for (let i = s.trail.length - 1; i >= 0; i--) { const f = 1 - i / 12; g.globalAlpha = f * f * (heavy ? .12 : .08 + hot * .2); disc(g, s.trail[i][0], s.trail[i][1], BALL * (.35 + .55 * f), skin); }
      g.restore(); g.globalAlpha = 1;
      const age = s.t - s.sq.t, squash = age < .16 ? s.sq.a * Math.cos(age / .16 * Math.PI * 1.5) * (1 - age / .16) : 0;
      const stretch = age < .16 ? 0 : heavy ? 0 : clamp(speed / 6000, 0, .16);
      g.save(); g.translate(b.x, b.y);
      const a = squash ? Math.atan2(s.sq.ny, s.sq.nx) : Math.atan2(b.vy, b.vx), along = 1 - squash + stretch;
      g.rotate(a); g.scale(along, 1 / along); g.rotate(-a);
      if (heavy) {
        const m = g.createRadialGradient(-5, -7, 1, 0, 0, BALL + 2); m.addColorStop(0, "#dbe6f4"); m.addColorStop(.3, "#7f93ab"); m.addColorStop(1, "#242d3c"); disc(g, 0, 0, BALL + 1, m); ring(g, 0, 0, BALL + 1, "#a9bdd8", 1.5);
        g.fillStyle = "#1b2330"; for (const [x, y] of [[4, 3], [-6, 5], [6, -5]]) disc(g, x, y, 1.7, "#1b2330");
      } else {
        glow(g, 0, 0, 30 + hot * 14, skin, .5 + hot * .25);
        const m = g.createRadialGradient(-4, -5, 1, 0, 0, BALL); m.addColorStop(0, "#ffffff"); m.addColorStop(.35 + hot * .2, skin); m.addColorStop(1, heatColor(hot * .55)); disc(g, 0, 0, BALL, m);
      }
      g.restore();
    }
    glass(g, s);
    // What the ball is right now, where the thumb rests under it.
    const name = heavy ? "LEAD" : "RUBBER", c = heavy ? "#a9c2e6" : "#ff8a70";
    glow(g, 200, 694, 100, heavy ? "#35507a" : "#8a2030", .5);
    text(g, name, 200, 686, 30, c, "center", 900);
    text(g, heavy ? "every hit banks, and slows it" : s.streak ? "streak " + s.streak + " · every hit is livelier" : "every hit is livelier", 200, 712, 13, c + "cc");
  },
  fx: {
    turn(k, e) { if (e.heavy) { k.sound("tick", .09); k.ring(e.x, e.y, 26, "#a9c2e6", 2, .2); } else { k.sound("tick", .05); k.ring(e.x, e.y, 30, "#ff8a70", 2, .2); } },
    ring(k, e) {
      const note = clamp(Math.round((e.v - 180) / 85), 0, 12);
      k.sound("note", note, .12 + Math.min(.16, e.v / 5000), .28); if (e.fresh) k.sound("pluck", note + 5, .09);
      k.burst(e.x, e.y, heatColor(clamp((e.v - 200) / 750, 0, 1)), { n: 5 + Math.round(e.v / 90), speed: e.v * .34, size: 3.6, dir: Math.atan2(e.ny, e.nx), wide: 2.4, pull: 500, life: .4 });
      k.ring(e.x, e.y, 16 + e.v / 38, "#ffd9b0", 2.5, .25);
      if (e.gold) { k.sound("chord", [10, 12], .04, .06); k.say(e.x, e.y - 14, "+12", "#ffd45e", 18); }
      else if (e.fresh) k.say(e.x, e.y - 14, "×" + e.mult, "#ffe2b8", 16);
      if (e.v > 800) k.shake(3); k.buzz(6);
    },
    dull(k, e) { k.sound("thud", clamp(e.v / 1000, .1, .9)); k.burst(e.x, e.y, "#8ea2bd", { n: 6, speed: 90 + e.v * .1, size: 3, pull: 700, life: .35 }); k.shake(e.v / 170); },
    bank(k, e) {
      k.sound("chord", e.big ? [5, 7, 9, 10, 12, 14] : [5, 9, 12], e.big ? .09 : .065, .055);
      k.say(e.x, e.y - 26, "+" + e.pot, "#fff0c0", e.big ? 40 : Math.min(30, 18 + e.pot / 12));
      k.burst(e.x, e.y, "#ffd45e", { n: Math.min(40, 8 + e.pot / 5), speed: e.big ? 360 : 220, size: e.big ? 6 : 4, pull: -500, life: .8 });
      k.ring(e.x, e.y, e.big ? 110 : 50, "#ffe9a8", e.big ? 7 : 4, .45); if (e.big) { k.flash("#ffd890", .22); k.shake(7); } k.buzz(e.big ? 30 : 14);
    },
    full(k, e) { k.sound("chord", [7, 10, 12, 15, 17], .1, .05); k.say(200, 300, "ALL LIT  +2×", "#ffe27a", 30); k.ring(e.x, e.y, 150, "#ffe27a", 6, .6); k.flash("#ffc060", .18); },
    skim(k, e) { k.sound("drop", 14, .2); k.say(e.x, e.y + 26, "CLOSE! +8", "#ffffff", 20); k.ring(e.x, OUT + BALL, 46, "#ffffff", 2, .35); k.buzz(10, 30, 10); },
    lost(k, e) {
      k.sound("bad"); k.shake(12); k.buzz(80); k.flash(e.how === "out" ? "#ff5a3a" : "#203050", .25);
      k.burst(e.x, e.y, e.how === "out" ? "#ff9a70" : "#8090a8", { n: 30, speed: e.how === "out" ? 320 : 120, size: 5, pull: e.how === "out" ? 500 : -60, life: .9 });
      k.say(200, 250, e.how === "out" ? "OUT!" : "DEAD", "#ffffff", 40); if (e.pot) k.say(200, 292, "lost " + e.pot, "#ff9a88", 22);
    },
    serve(k, e) { k.sound("drop", 7); k.ring(e.x, e.y, 34, "#ffffff", 2, .3); },
    heal(k) { k.say(200, 232, "♥", "#ff8fa3", 30); },
    jar(k, e) { k.sound("chord", [3, 7, 10, 12, 15, 19], .1, .07); k.say(200, 214, "JAR " + e.n, "#bfe4ff", 34); k.shake(3); },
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

const HEAT = [[176, 28, 58], [232, 44, 56], [255, 92, 40], [255, 178, 62], [255, 244, 214]];
function heatColor(h) {
  // Rounded, so the cache of glows stays small.
  const at = Math.round(clamp(h, 0, 1) * 12) / 12 * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(at)), f = at - i;
  return "rgb(" + HEAT[i].map((v, n) => Math.round(v + (HEAT[i + 1][n] - v) * f)).join(",") + ")";
}
function jarPath(g) {
  g.beginPath(); g.moveTo(L, RIM); g.lineTo(L, LOW); g.lineTo(200, DEEP); g.lineTo(R, LOW); g.lineTo(R, RIM);
}
function glass(g, s) {
  g.save(); g.lineCap = g.lineJoin = "round";
  // The thick base, then the walls, then two streaks of window light.
  g.beginPath(); g.moveTo(L - 7, LOW + 2); g.lineTo(200, DEEP + 7); g.lineTo(R + 7, LOW + 2); g.lineTo(R + 7, 640); g.quadraticCurveTo(R + 7, 650, R - 6, 650); g.lineTo(L + 6, 650); g.quadraticCurveTo(L - 7, 650, L - 7, 638); g.closePath(); g.fillStyle = "#7fc4ee1c"; g.fill();
  g.translate(0, 0); jarPath(g); g.strokeStyle = "#8fd0ff22"; g.lineWidth = 16; g.stroke(); jarPath(g); g.strokeStyle = "#bfe4ff99"; g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = "#ffffff30"; g.lineWidth = 6; g.beginPath(); g.moveTo(L + 9, RIM + 22); g.lineTo(L + 9, LOW - 80); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.moveTo(R - 10, RIM + 180); g.lineTo(R - 10, LOW - 20); g.stroke();
  // The lips of the open mouth, and the line a ball must not cross.
  for (const x of [L, R]) { disc(g, x, RIM, 6.5, "#d8f0ff"); glow(g, x, RIM, 20, "#8fd0ff", .7); }
  const near = s.wait ? 0 : clamp((RIM + 190 - s.ball.y) / 190, 0, 1) * (s.ball.vy < 0 ? 1 : .4);
  g.setLineDash([3, 9]); g.strokeStyle = near > .5 ? "#ff6a50" : "#bfe4ff"; g.globalAlpha = .25 + near * .7; g.lineWidth = 2; g.beginPath(); g.moveTo(L + 12, OUT); g.lineTo(R - 12, OUT); g.stroke(); g.setLineDash([]);
  g.restore();
}
function peg(g, s, p) {
  const born = clamp((s.t - p.born) / .25 + 1, 0, 1), rung = clamp(1 - (s.t - p.rung) / .3, 0, 1), r = p.r * (.4 + .6 * born) * (1 + rung * .08);
  g.globalAlpha = .35 + .65 * born;
  const rim = p.gold ? "#ffd45e" : p.lit ? "#ffab6a" : "#7fa8d8";
  if (p.lit || rung || p.gold) glow(g, p.x, p.y, r * 2.1, rim, (p.lit ? .45 : .2) + rung * .5);
  const m = g.createRadialGradient(p.x - r * .4, p.y - r * .5, 1, p.x, p.y, r);
  const [a, b, c] = p.gold ? ["#fff3c0", "#b8801e", "#4a2c08"] : p.lit ? ["#ffd8b0", "#a84a30", "#3a1418"] : ["#8fb0d8", "#2b3a5a", "#131a2e"];
  m.addColorStop(0, a); m.addColorStop(.45, b); m.addColorStop(1, c);
  disc(g, p.x, p.y, r + 3.5, "#07060ecc"); disc(g, p.x, p.y, r, m); ring(g, p.x, p.y, r - 1, rim, 2); ring(g, p.x, p.y, r * .58, rim + "55", 1.2);
  g.beginPath(); g.ellipse(p.x - r * .34, p.y - r * .46, r * .3, r * .15, -.6, 0, TAU); g.fillStyle = "#ffffff66"; g.fill();
  if (p.lit) disc(g, p.x, p.y, 4, "#fff0d0");
  g.globalAlpha = 1;
}
// The next two hits if the finger stays as it is, and the first if it changes.
function paths(g, s) {
  const walk = (heavy, hits) => {
    const b = { ...s.ball }, dots = [], marks = []; let out = false;
    for (let i = 0, n = 0; i < 190 && n < hits; i++) {
      const h = fly(b, heavy, s, STEP);
      if (h) { marks.push(h); n++; }
      if (b.y < OUT) { out = true; dots.push([b.x, OUT, n]); break; }
      if (i % 6 === 5) dots.push([b.x, b.y, n]);
    }
    return { dots, marks, out };
  };
  for (const heavy of [!s.heavy, s.heavy]) {
    const mine = heavy === s.heavy, { dots, marks, out } = walk(heavy, mine ? 2 : 1), c = heavy ? "#a9c2e6" : "#ff9a78";
    for (const [x, y, n] of dots) { g.globalAlpha = mine ? n ? .55 : .95 : .52; disc(g, x, y, mine ? n ? 2.6 : 3.4 : 2, c); }
    g.globalAlpha = mine ? .7 : .25; for (const h of marks) ring(g, h.x, h.y, 7, c, 2);
    if (out) { const [x] = dots.at(-1); g.globalAlpha = mine ? 1 : .4; g.strokeStyle = "#ff4a34"; g.lineWidth = mine ? 4 : 2; g.beginPath(); g.moveTo(x - 7, OUT - 7); g.lineTo(x + 7, OUT + 7); g.moveTo(x + 7, OUT - 7); g.lineTo(x - 7, OUT + 7); g.stroke(); }
    g.globalAlpha = 1;
  }
}
