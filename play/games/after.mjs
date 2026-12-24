// The pavement shuffle, made into a sport. Everyone coming your way reads which way you are
// stepping and politely goes the other way, until they are close enough to have made up their
// mind. So a slow lean moves the crowd and a quick step moves you, and the game is in the order.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, eyes, text } from "../kit/ink.mjs";

// YOU is how close anyone must come to touch you: a little less than they look, on your side.
const PY = 586, LEFT = 40, RIGHT = 360, TOUCH = 29, YOU = 26, FAR = 520, BIG = 1.25, LITTER = 16;
const KINDS = {
  polite: { coats: ["#e8503e", "#d9416b", "#c9652c", "#a8456f"], sp: 62 },
  mirror: { coats: ["#17a398"], sp: 58 },
  eager: { coats: ["#f2b31c"], sp: 70 },
  phone: { coats: ["#57607a"], sp: 34 },
  pair: { coats: ["#8b5cd6"], sp: 56 },
};
const HAIR = ["#2b1a14", "#5a3620", "#8a5a2b", "#20202a", "#b8b0a8"];

function person(s, kind, x, d, wave, more = {}) {
  const q = { id: ++s.made, kind, x: tenth(clamp(x, LEFT, RIGHT)), d: tenth(d), vx: 0, push: 0, shove: 0, state: "walk", side: 0, wave, sp: tenth(KINDS[kind].sp * s.r.in(.85, 1.15)), coat: s.r.int(4), hair: s.r.int(5), step: tenth(s.r() * 6), passed: false, mate: 0, hand: false, hit: false, oops: 0, trail: [], from: 0, sold: false, bow: 0, fall: 0, ...more };
  q.x0 = q.x; s.folk.push(q); return q;
}

// Every group is laid across the line you are on, so standing still is never a plan.
const GROUPS = {
  one(s, x, w) { person(s, "polite", x, FAR - 90, w); },
  two(s, x, w) { const side = x > 200 ? -1 : 1; person(s, "polite", x, FAR, w); person(s, "polite", x + side * 46, FAR + 74, w); },
  phone(s, x, w) { const side = x > 200 ? -1 : 1; person(s, "phone", x, FAR + 40, w); person(s, "polite", x + side * 52, FAR, w); person(s, "polite", x - side * 50, FAR + 20, w); },
  pair(s, x, w) {
    const at = clamp(x, LEFT + 46, RIGHT - 46), first = s.r() < .5 ? -1 : 1;
    const a = person(s, "pair", at - 24, FAR + (first < 0 ? 0 : 92), w), b = person(s, "pair", at + 24, FAR + (first > 0 ? 0 : 92), w);
    a.mate = b.id; b.mate = a.id; a.hand = b.hand = true;
  },
  wall(s, x, w) {
    const n = Math.min(5, 3 + Math.floor(s.waves / 8)), at = clamp(x, LEFT + (n - 1) * 29, RIGHT - (n - 1) * 29), tilt = s.r() < .5 ? -1 : 1;
    for (let i = 0; i < n; i++) person(s, "polite", at + (i - (n - 1) / 2) * 58, FAR + (tilt > 0 ? i : n - 1 - i) * 22, w);
  },
  mirror(s, x, w) { const side = x > 200 ? -1 : 1; person(s, "mirror", x, FAR, w); person(s, "polite", x + side * 54, FAR + 30, w); if (s.waves > 9) person(s, "mirror", x - side * 56, FAR + 90, w); },
  eager(s, x, w) { const side = x > 200 ? -1 : 1; person(s, "eager", x + side * 26, FAR, w); person(s, "polite", x - side * 30, FAR + 60, w); person(s, "eager", x - side * 84, FAR + 10, w); },
  file(s, x, w) { const side = x > 200 ? -1 : 1; for (let i = 0; i < 4; i++) person(s, i === 3 && s.waves > 8 ? "phone" : "polite", x + side * (i % 2) * 58, FAR + i * 66, w); },
  rush(s, x, w) {
    const n = Math.min(11, 6 + Math.floor((s.waves - 8) / 4)), odd = ["polite", "polite", "polite", "eager", "mirror", "phone"];
    for (let i = 0; i < n; i++) person(s, s.r.pick(odd), i % 3 === 0 ? x + s.r.in(-30, 30) : s.r.in(LEFT, RIGHT), FAR + i * 46 + s.r.in(-12, 12), w);
  },
};
const LESSON = ["one", "one", "two", "phone", "pair", "wall", "mirror", "file", "eager"];
const DEPTH = { one: 0, two: 90, phone: 60, pair: 100, wall: 110, mirror: 90, eager: 70, file: 210, rush: 420 };

function send(s) {
  const n = s.waves++;
  const kind = LESSON[n] ?? (n % (n > 24 ? 3 : 6) === 2 ? "rush" : s.r.pick(["two", "phone", "pair", "wall", "wall", "mirror", "eager", "file"]));
  GROUPS[kind](s, s.x, s.waves);
  s.next = s.odo + DEPTH[kind] + (n < 2 ? 300 : Math.max(n > 26 ? 45 : 80, 215 - n * 8));
  if (kind === "rush") s.emit("rush");
}

const mult = s => Math.min(5, 1 + Math.floor(s.chain / 3));
function style(s, points, word, x, y, big = false) {
  const gain = points * mult(s); s.score += gain; s.chain++; s.quiet = 0; s.emit("style", { x, y, gain, word, big, n: s.chain });
  s.mend += big ? 3 : 1;
  // Each heart won back costs more than the last, so no run goes on for ever.
  if (s.mend >= mending(s)) { s.mend = 0; if (s.hearts < s.most) { s.hearts++; s.heals++; s.emit("heal", { x: s.x }); } }
}
const mending = s => 24 + s.heals * 16;
// What people drop when they collide stays on the stones: oranges, papers, a cup, a hat.
function spill(s, x, d, n) {
  for (let i = 0; i < n; i++) s.litter.push({ x: tenth(clamp(x + s.r.in(-20, 20), LEFT, RIGHT)), w: tenth(s.odo + d + s.r.in(-16, 16)), vx: tenth(s.r.in(-120, 120)), vw: tenth(s.r.in(-90, 90)), kind: s.r.int(4), a: tenth(s.r() * TAU) });
  while (s.litter.length > LITTER) s.litter.shift();
}

export default {
  id: "after", taught: true, name: "After You", how: "Slide sideways. They watch your step and go the other way.", tip: "A slow lean moves the whole street. A quick step moves only you.", tint: "#7a3b2e",
  music: { root: 2, bpm: 104 }, bloom: .12, cover: .6, demo: 1, unseen: ["k"],
  tune: { look: [300, 200, 380], commit: [90, 50, 150], drift: [82, 40, 130], walk: [108, 70, 160] },
  begin(s) {
    Object.assign(s, { x: 200, grip: 0, tx: 200, vx: 0, lean: 0, odo: 0, far: 0, folk: [], made: 0, waves: 0, next: 0, chain: 0, quiet: 0, mend: 0, safe: 0, way: 0, heals: 0, litter: [], pile: 0, pileAt: -9, hearts: 3, most: 3, heat: .25, meter: 0 });
    send(s); s.folk[0].d = 390;
  },
  step(s, i, dt) {
    if (i.pressed) s.grip = s.x - i.x;
    if (i.down) s.tx = clamp(i.x + s.grip, LEFT - 8, RIGHT + 8);
    if (i.pressed && s.t < .05) s.emit("go", { x: s.x });
    const was = s.x; s.x += clamp(s.tx - s.x, -330 * dt, 330 * dt); s.vx = (s.x - was) / dt;
    s.lean += (s.vx - s.lean) * Math.min(1, dt * 13);
    // The evening crowd never stops quickening.
    const walk = s.k.walk + Math.min(75, s.t * .85) + Math.max(0, s.t - 80) * .9, gone = walk * dt;
    s.odo += gone; s.far += gone; while (s.far >= 48) { s.far -= 48; s.score += 1; }
    s.safe = Math.max(0, s.safe - dt); s.quiet += dt; if (s.quiet > 6) s.chain = 0;
    if (s.odo >= s.next) send(s);

    for (const l of s.litter) { l.x = clamp(l.x + l.vx * dt, LEFT - 8, RIGHT + 8); l.w += l.vw * dt; l.a += l.vx * dt * .08; const drag = Math.exp(-3 * dt); l.vx *= drag; l.vw *= drag; }
    const dir = Math.abs(s.lean) > 16 ? Math.sign(s.lean) : 0, push = Math.min(s.k.drift, Math.abs(s.lean) * 1.8);
    if (dir && dir !== s.way) { s.way = dir; s.emit("feint", { x: s.x, way: dir }); }
    for (const q of s.folk) {
      // As the evening goes on people make up their minds sooner, and there is less time to lead them.
      const commit = s.k.commit + (q.kind === "eager" ? 105 : 0) + clamp((s.t - 45) * 1.1, 0, 100);
      if (q.state === "walk" && q.kind !== "phone" && q.d < s.k.look) { q.state = "look"; q.from = s.x; s.emit("look", { x: q.x, y: PY - q.d, k: q.kind }); }
      let want = 0;
      if (q.state === "look") {
        if (q.d <= commit) {
          q.state = "set"; q.vx *= .3;
          // Sold: they were in your way, you leaned, and they have gone and committed somewhere else.
          if (Math.abs(q.x0 - q.from) < 56 && Math.abs(q.x - q.x0) > 26 && Math.abs(q.x - s.x) > TOUCH + 4) { q.sold = true; style(s, 5, "SOLD", q.x, PY - q.d); s.emit("sold", { x: q.x, y: PY - q.d, from: q.x0, n: s.chain }); }
          else s.emit("set", { x: q.x, y: PY - q.d });
        }
        else if (dir) { q.side = q.kind === "mirror" ? dir : -dir; want = q.side * push; }
      }
      q.vx += (want - q.vx) * Math.min(1, dt * 9);
    }
    // Hands: a couple goes where both want. Only two minds pulling apart will break the grip.
    for (const a of s.folk) {
      if (!a.hand) continue; const b = s.folk.find(p => p.id === a.mate);
      if (!b || !b.hand) { a.hand = false; continue; }
      if (a.x > b.x) continue;
      if (a.side === -1 && b.side === 1) { a.hand = b.hand = false; a.shove = -150; b.shove = 150; s.stop = .1; style(s, 20, "", (a.x + b.x) / 2, PY - (a.d + b.d) / 2, true); s.emit("split", { x: (a.x + b.x) / 2, y: PY - (a.d + b.d) / 2 }); continue; }
      const v = (a.vx + b.vx) / 2; a.vx = b.vx = v;
    }
    for (const q of s.folk) {
      q.shove *= Math.exp(-2.6 * dt); q.oops = Math.max(0, q.oops - dt); q.bow = Math.max(0, q.bow - dt); q.fall = q.fall && q.fall + dt;
      q.x = clamp(q.x + (q.vx + q.shove + q.push) * dt, LEFT, RIGHT); q.push *= Math.exp(-4 * dt);
      const speed = q.oops > 0 ? q.sp * .15 : q.sp;
      q.d -= (walk + speed) * dt; q.step += dt * speed * .13;
      // Where they have trodden stays on the stone, so a change of mind draws a curve.
      if (s.tick % 18 === 0 && q.state !== "walk" && q.d < 460) { q.trail.push([Math.round(q.x), Math.round(s.odo + q.d)]); if (q.trail.length > 6) q.trail.shift(); }
    }
    // Send one person into another and they stop to apologise.
    for (let a = 0; a < s.folk.length; a++) for (let b = a + 1; b < s.folk.length; b++) {
      const p = s.folk[a], q = s.folk[b]; if (p.mate === q.id || p.d > 440 || p.d < 20) continue;
      const dx = q.x - p.x, dd = q.d - p.d; if (Math.abs(dx) > TOUCH || Math.abs(dd) > 22) continue;
      const apart = (dx < 0 ? -1 : 1) * (TOUCH - Math.abs(dx)) / 2; p.x -= apart; q.x += apart;
      if (p.state !== "oops" || q.state !== "oops") {
        const yours = Math.abs(p.x - p.x0) > 14 || Math.abs(q.x - q.x0) > 14, fresh = [p, q].filter(o => !o.fall);
        const side = dx < 0 ? -1 : 1;
        p.state = q.state = "oops"; p.vx = q.vx = 0; p.shove = -side * 70; q.shove = side * 70; p.oops = q.oops = 1.6; p.hand = q.hand = false;
        for (const o of fresh) o.fall = dt;
        // One collision after another is a pile-up, and each is worth more.
        s.pile = s.t - s.pileAt < 1.6 ? s.pile + 1 : 1; s.pileAt = s.t; s.stop = .1;
        const x = (p.x + q.x) / 2, d = (p.d + q.d) / 2;
        spill(s, x, d, 5);
        if (yours) style(s, 15 * s.pile, "", x, PY - d, true); s.emit("tangle", { x, y: PY - d, pile: s.pile, yours });
      }
    }
    for (const q of s.folk) {
      const mate = q.hand && s.folk.find(p => p.id === q.mate);
      // Bodies, and the arm between two people holding hands.
      let touch = Math.hypot(q.x - s.x, q.d) < YOU;
      if (mate && q.x < mate.x && s.x > q.x && s.x < mate.x) touch ||= Math.abs(mix(q.d, mate.d, (s.x - q.x) / (mate.x - q.x))) < 12;
      if (touch && s.safe <= 0 && !q.hit) {
        q.hit = true; q.state = "oops"; q.oops = .8; q.hand = false; if (mate) mate.hand = false;
        const away = q.x >= s.x ? 1 : -1; q.shove = away * 170; s.hearts--; s.safe = 1.2; s.chain = 0; s.mend = 0; s.stop = .12;
        s.emit("bump", { x: (q.x + s.x) / 2, y: PY - 10, k: q.kind }); if (s.hearts <= 0) s.end("Three bumps, and you gave up and took the bus.");
      }
      if (!q.passed && q.d < 0) {
        q.passed = true; if (q.hit || s.safe > .7) continue;
        const gap = Math.abs(q.x - s.x) - TOUCH, moved = Math.abs(q.x - q.x0), took = moved > 26 && Math.abs(s.x - q.x0) < 28, close = gap < 13;
        const other = q.mate && s.folk.find(p => p.id === q.mate);
        if (other && !other.passed && !other.hit && (s.x - q.x) * (s.x - other.x) < 0) { q.bow = other.bow = 1; style(s, 40, "RIGHT BETWEEN THEM", 200, PY - 90, true); s.emit("between", { x: s.x }); }
        else if (took) { q.bow = 1; style(s, close ? 16 : 10, close ? "SILKY" : "AFTER YOU", q.x, PY - 26); s.emit("bow", { x: q.x, y: PY, n: s.chain }); }
        else if (close) { if (moved > 14) style(s, 4, "CLOSE", q.x, PY - 26); else s.emit("near", { x: (q.x + s.x) / 2, y: PY }); }
      }
    }
    // A whole group got out of your way and nobody touched you.
    for (const q of s.folk) {
      if (!q.passed || q.done) continue;
      const group = s.folk.filter(p => p.wave === q.wave); if (!group.every(p => p.passed)) continue;
      for (const p of group) p.done = true;
      if (group.length >= 4 && !group.some(p => p.hit) && group.filter(p => Math.abs(p.x - p.x0) > 30).length >= Math.ceil(group.length * .6)) style(s, 30, "THE SEA PARTS", 200, 300, true);
    }
    s.folk = s.folk.filter(q => q.d > -190);
    s.meter = s.hearts < s.most ? s.mend / mending(s) : 0;
    s.heat = clamp(.2 + s.waves * .035 + Math.min(.25, s.chain * .02), 0, 1); s.note = mult(s) > 1 ? "×" + mult(s) : "";
  },
  draw(g, s) {
    const night = clamp((s.t - 25) / 80, 0, 1), scroll = s.odo;
    ground(g, scroll, night, s.real);
    for (const l of s.litter) trash(g, l.x, PY - (l.w - s.odo), l);
    const folk = s.folk.filter(q => q.d < 500).sort((a, b) => b.d - a.d);
    // Long shadows first, all of them, so they lie on the stone and never on a coat.
    g.fillStyle = "rgba(44,14,66,.55)";
    for (const q of folk) shadow(g, q.x, PY - q.d, q.step);
    shadow(g, s.x, PY, s.odo * .085);
    for (const q of folk) for (let i = 0; i < q.trail.length; i++) {
      const [x, w] = q.trail[i], y = PY - (w - s.odo); g.globalAlpha = .12 + i * .09;
      oval(g, x + (i % 2 ? 6 : -6), y, 3.2, 5, "#ffe9b8");
    }
    g.globalAlpha = 1;
    // What each of them can see: a soft beam that ends on you, gone once they have decided.
    for (const q of folk) {
      if (q.state !== "look") continue;
      const y = PY - q.d, f = g.createLinearGradient(q.x, y, s.x, PY), warm = q.kind === "mirror" ? "150,255,235" : "255,244,205";
      f.addColorStop(0, "rgba(" + warm + ",.85)"); f.addColorStop(1, "rgba(" + warm + ",.05)");
      const l = Math.hypot(s.x - q.x, PY - y) || 1, nx = (PY - y) / l, ny = -(s.x - q.x) / l;
      g.beginPath(); g.moveTo(q.x + nx * 3, y + ny * 3); g.lineTo(s.x + nx * 19, PY + ny * 19); g.lineTo(s.x - nx * 19, PY - ny * 19); g.lineTo(q.x - nx * 3, y - ny * 3); g.closePath(); g.fillStyle = f; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
      g.setLineDash([2, 10]); g.lineDashOffset = -s.real * 40; g.beginPath(); g.moveTo(q.x, y); g.lineTo(s.x, PY); g.strokeStyle = "rgba(" + warm + ",.75)"; g.lineWidth = 2.5; g.lineCap = "round"; g.stroke(); g.setLineDash([]);
    }
    for (const q of folk) {
      if (!q.hand || q.mate < q.id) continue; const b = s.folk.find(p => p.id === q.mate); if (!b) continue;
      g.lineCap = "round"; g.beginPath(); g.moveTo(q.x, PY - q.d); g.quadraticCurveTo((q.x + b.x) / 2, PY - (q.d + b.d) / 2 + 12, b.x, PY - b.d); g.strokeStyle = "#4a2a7a"; g.lineWidth = 9; g.stroke(); g.strokeStyle = "#b793f0"; g.lineWidth = 5; g.stroke();
      const hx = (q.x + b.x) / 2, hy = PY - (q.d + b.d) / 2 + 6; disc(g, hx, hy, 6, "#f7c9a0"); heart(g, hx, hy - 15 + Math.sin(s.real * 5) * 1.5, 5, "#ff5d7a");
    }
    // A sale leaves a stroke of gold from where they stood to where you sent them.
    g.lineCap = "round";
    for (const q of folk) {
      if (!q.sold || q.passed) continue;
      const y = PY - q.d, way = Math.sign(q.x - q.x0), len = Math.abs(q.x - q.x0);
      const f = g.createLinearGradient(q.x0, 0, q.x, 0); f.addColorStop(0, "rgba(255,214,90,0)"); f.addColorStop(1, "rgba(255,230,120,.95)");
      g.beginPath(); g.moveTo(q.x0, y + 22); g.quadraticCurveTo(q.x0 + way * len * .6, y + 34, q.x, y + 14); g.strokeStyle = f; g.lineWidth = 9; g.stroke();
      // The space they left is the way through.
      g.setLineDash([4, 9]); g.lineDashOffset = -s.real * 30; g.beginPath(); g.moveTo(q.x0, y - 16); g.lineTo(q.x0, y + 40); g.strokeStyle = "rgba(255,240,170,.9)"; g.lineWidth = 4; g.stroke(); g.setLineDash([]);
    }
    for (const q of folk) body(g, s, q);
    // You. The arrow in front of your feet is exactly what they are reading.
    const lean = clamp(s.lean / 90, -1, 1), strong = Math.min(1, Math.abs(lean)), blink = s.safe > 0 && Math.floor(s.real * 14) % 2;
    glow(g, s.x, PY, 62, "#fff6d8", .22 + night * .4);
    if (Math.abs(s.lean) > 16) for (let i = 0; i < 3; i++) {
      const way = Math.sign(s.lean), x = s.x + way * (20 + i * 13), a = strong * (1 - i * .25);
      g.beginPath(); g.moveTo(x, PY - 46); g.lineTo(x + way * 10, PY - 37); g.lineTo(x, PY - 28); g.strokeStyle = "rgba(255,255,255," + a + ")"; g.lineWidth = 5; g.lineJoin = g.lineCap = "round"; g.stroke();
    }
    if (!blink) {
      g.save(); g.translate(s.x, PY); g.scale(BIG, BIG); g.rotate(lean * .28);
      const swing = Math.sin(s.odo * .085); disc(g, -7, -8 * swing - 2, 5.5, "#2a1a30"); disc(g, 7, 8 * swing - 2, 5.5, "#2a1a30");
      oval(g, 0, 2, 20.5, 14, "#fff"); oval(g, 0, 2, 19, 12.5, "#1d4fd8"); oval(g, 0, 0, 17, 10, "#3b7bff"); disc(g, -16, 3 + swing * 5, 4.5, "#3b7bff"); disc(g, 16, 3 - swing * 5, 4.5, "#3b7bff");
      disc(g, 0, -1, 11, "#ffd2a6"); g.beginPath(); g.arc(0, 0, 11.6, -.15, Math.PI + .15); g.fillStyle = "#3a2418"; g.fill(); ring(g, 0, 5, 7.5, "#ff4d3d", 4);
      g.restore();
    }
    ring(g, s.x, PY, 29, "rgba(255,255,255,.75)", 2);
    if (s.t < 5 && s.chain === 0) {
      const a = clamp(5 - s.t, 0, 1), sway = Math.sin(s.real * 2.2) * 62; g.globalAlpha = a * .9;
      disc(g, 200 + sway, 690, 15, "rgba(255,255,255,.55)"); ring(g, 200 + sway, 690, 21, "#fff", 2);
      for (const way of [-1, 1]) { g.beginPath(); g.moveTo(200 + way * 98, 680); g.lineTo(200 + way * 112, 690); g.lineTo(200 + way * 98, 700); g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); }
      g.globalAlpha = 1;
    }
    overhead(g, scroll, s.real);
    // Evening comes on: the street cools and the lamps take over.
    if (night > 0) { g.fillStyle = "rgba(24,20,86," + night * .3 + ")"; g.fillRect(-20, -20, 440, 800); }
    for (let i = 0; i < 4; i++) { const y = ((i * 230 + scroll) % 920) - 80, x = i % 2 ? 374 : 26; glow(g, x, y, 90, "#ffb45a", .18 + night * .6); disc(g, x, y, 8, "#3a2338"); disc(g, x, y, 5, "#ffe7b0"); }
    const top = g.createLinearGradient(0, 0, 0, 190); top.addColorStop(0, night > .5 ? "rgba(20,14,60,.92)" : "rgba(92,34,62,.88)"); top.addColorStop(.5, "rgba(120,44,60,.42)"); top.addColorStop(1, "rgba(120,44,60,0)"); g.fillStyle = top; g.fillRect(-20, -20, 440, 210);
  },
  fx: {
    go(k, e) { k.sound("chord", [5, 9, 12], .09, .04); k.ring(e.x, PY, 48, "#ffffff", 4, .45); },
    feint(k, e) { k.sound("pluck", e.way > 0 ? 2 : 0, .07); k.burst(e.x - e.way * 14, PY + 12, "#ffe0b8", { n: 4, speed: 80, size: 3, life: .3 }); },
    look(k, e) { k.sound("pluck", e.k === "mirror" ? 9 : e.k === "eager" ? 7 : 5, .09); k.ring(e.x, e.y - 8, 24, "#fff3c4", 2, .3); },
    set(k) { k.sound("tick", .07); },
    near(k, e) { k.sound("swish", .2); k.burst(e.x, e.y, "#ffffff", { n: 4, speed: 90, size: 3, life: .3 }); },
    style(k, e) {
      // The words for the big ones are said by the thing that happened.
      if (e.big && !e.word) return;
      k.sound("note", 4 + Math.min(14, e.n), .18); k.burst(e.x, e.y, "#ffe48a", { n: e.big ? 30 : 8, speed: e.big ? 320 : 160, size: e.big ? 6 : 4 }); k.ring(e.x, e.y, e.big ? 110 : 34, "#fff3c4", e.big ? 7 : 3, e.big ? .6 : .35);
      if (e.word !== "SOLD") k.say(e.x, e.y - 24, e.word + " +" + e.gain, e.big ? "#ffffff" : "#fff0b8", e.big ? 26 : 16);
      if (e.big) { k.sound("chord", [5, 7, 9, 12], .09, .05); k.shake(5); k.buzz(14, 30, 14); } else k.buzz(6);
    },
    // The feint worked: two bright notes that climb with the run of them.
    sold(k, e) {
      const n = Math.min(10, e.n); k.sound("note", 6 + n, .24, .2); k.sound("chord", [9 + n, 12 + n], .1, .08);
      k.say(e.x, e.y - 38, "SOLD!", "#ffe66b", 22 + n); k.ring(e.x, e.y, 46 + n * 3, "#ffe66b", 6, .45); k.burst(e.x, e.y, "#ffe66b", { n: 12, speed: 210, size: 4, life: .45 }); k.buzz(12);
    },
    bow(k, e) { k.sound("chord", [7, 9, 12, 14].map(v => v + Math.min(6, e.n >> 1)), .09, .045); k.burst(e.x, e.y, "#fff3c4", { n: 10, speed: 150, size: 3, dir: Math.PI / 2, wide: 2 }); },
    split(k, e) {
      k.sound("chord", [14, 12, 9, 7, 5], .13, .07); k.sound("thud", .7); k.flash("#ff8fb0", .22); k.shake(8);
      // Their heart breaks in two, and each half goes its own way.
      for (const way of [-1, 1]) { k.burst(e.x + way * 8, e.y - 20, "#ff4f74", { n: 16, speed: 260, size: 7, life: .8, dir: way < 0 ? Math.PI : 0, wide: 1.1, pull: 300 }); k.say(e.x + way * 46, e.y - 24, way < 0 ? "♥" : "♥", "#ff4f74", 40); }
      k.say(e.x, e.y - 62, "THEY LET GO!", "#ffffff", 30); k.buzz(30, 40, 30);
    },
    between(k, e) { k.sound("chord", [5, 9, 12, 14, 17], .13, .05); k.flash("#fff0b8", .2); for (const way of [-1, 1]) k.burst(e.x + way * 30, PY - 10, way < 0 ? "#ff8fb0" : "#ffe66b", { n: 20, speed: 320, size: 5, life: .8 }); },
    tangle(k, e) {
      k.sound("gulp", .7); k.sound("thud", .9); k.sound("pluck", 9 + e.pile * 2, .14); k.shake(7 + e.pile * 2);
      k.burst(e.x, e.y, "#ffffff", { n: 22, speed: 280, size: 6 }); k.burst(e.x, e.y, "#ffa63d", { n: 10, speed: 240, size: 7, life: .7, pull: 500 }); k.ring(e.x, e.y, 70 + e.pile * 16, "#ffffff", 8, .5);
      k.say(e.x, e.y - 34, e.pile > 1 ? "PILE-UP ×" + e.pile : "BONK!", e.pile > 1 ? "#ffd24a" : "#ffffff", 34 + Math.min(12, e.pile * 4));
      k.say(e.x - 40, e.y + 24, "sorry!", "#ffd9ea", 14); k.say(e.x + 40, e.y + 42, "no, SORRY", "#ffd9ea", 14); k.buzz(25, 30, 25);
    },
    bump(k, e) { k.sound("bad"); k.sound("thud", .8); k.shake(12); k.flash("#ff3b52", .28); k.burst(e.x, e.y, "#ffd34d", { n: 24, speed: 300, size: 6 }); k.say(e.x, e.y - 40, e.k === "phone" ? "HEY!" : "oof. sorry!", "#ffffff", 24); k.buzz(60); },
    heal(k, e) { k.sound("chord", [3, 7, 10], .08, .08); k.say(e.x, PY - 60, "♥", "#ff8fa3", 34); },
    rush(k) { k.sound("chord", [0, 2, 4], .1, .11); k.say(200, 150, "RUSH HOUR", "#ffe7b0", 28); },
  },
  // Stay, step smartly, or lean slowly, to each side.
  moves(s) {
    const list = [{ path: [[.2, 0, 0]], from: true }, { path: [[.5, 0, 0]], from: true }];
    for (const way of [-1, 1]) {
      for (const far of [22, 45, 75, 120, 190]) list.push({ path: [[.12, way * far, 0]], from: true });
      for (const far of [25, 55, 95]) list.push({ path: [[.55, way * far, 0]], from: true });
    }
    return list;
  },
  worth(s) {
    let v = s.hearts * 55;
    for (const q of s.folk) if (!q.passed && q.sold) v += 2;
    for (const q of s.folk) if (!q.passed && q.d < 170 && q.state !== "look" && Math.abs(q.x - s.x) < TOUCH + 3) v -= 4;
    return v;
  },
  tricks: {
    "sway in the middle": (s, m) => ({ down: true, x: 200 + 50 * Math.sin(m.n / 40), y: 680 }),
    "sway wide": (s, m) => ({ down: true, x: 200 + 180 * Math.sin(m.n / 55), y: 680 }),
    "snap side to side": (s, m) => ({ down: true, x: m.n % 180 < 90 ? 90 : 310, y: 680 }),
    "hug the wall": (s, m) => ({ down: true, x: m.n < 2 ? 200 : 20, y: 680 }),
  },
};

function oval(g, x, y, rx, ry, fill, a = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); }
function heart(g, x, y, r, fill) { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .6, y - r * 1.5, x, y - r * .4); g.bezierCurveTo(x + r * .6, y - r * 1.5, x + r * 1.9, y - r * .3, x, y + r); g.fillStyle = fill; g.fill(); }
// A low sun behind your left shoulder: legs that scissor, then a body and a head stretched far.
function shadow(g, x, y, step) {
  const sw = Math.sin(step) * 9;
  g.save(); g.translate(x, y); g.scale(BIG, BIG); g.rotate(-.5); g.beginPath();
  g.moveTo(0, -5); g.lineTo(34, -9 - sw * .6); g.lineTo(35, -3 - sw * .3); g.lineTo(27, 0); g.lineTo(35, 3 + sw * .3); g.lineTo(34, 9 + sw * .6); g.lineTo(0, 5); g.closePath();
  g.ellipse(52, 0, 24, 10, 0, 0, TAU); g.moveTo(92, 0); g.ellipse(82, 0, 10, 9, 0, 0, TAU); g.fill("nonzero"); g.restore();
}
function body(g, s, q) {
  const x = q.x, y = PY - q.d, kind = KINDS[q.kind], coat = kind.coats[q.coat % kind.coats.length], swing = q.oops > 0 ? 0 : Math.sin(q.step), turn = clamp(q.vx / 80, -1, 1), dazed = q.oops > 0;
  // Knocked over: flat on their back with their feet going. Bowing: a sweep of the whole body.
  const down_ = q.fall ? clamp(q.fall / .18, 0, 1) * clamp(q.oops / .3, 0, 1) : 0, bow = q.bow > 0 ? Math.sin(clamp((1 - q.bow) * 1.6, 0, 1) * Math.PI) : 0, toward = Math.sign(s.x - q.x) || 1;
  const lay = (q.id % 2 ? 1 : -1) * (1.35 + Math.sin(s.real * 3 + q.id) * .06);
  g.save(); g.translate(x, y - (q.fall ? Math.max(0, Math.sin(clamp(q.fall / .3, 0, 1) * Math.PI)) * 22 : 0)); g.scale(BIG * (1 + down_ * .18 + bow * .08), BIG * (1 + down_ * .18 + bow * .08)); g.rotate(-turn * .3 + lay * down_ + toward * bow * .5);
  // Feet lead toward the bottom of the screen, and point where the person has chosen to go.
  if (down_ > .5) for (const side of [-1, 1]) oval(g, side * 8 + Math.sin(s.real * 16 + side) * 4, -24, 5, 7.5, "#2a1a30", side * .4);
  else { oval(g, -7 + turn * 8, 9 * swing + 3, 4.5, 6, "#2a1a30", -turn * .5); oval(g, 7 + turn * 8, -9 * swing + 3, 4.5, 6, "#2a1a30", -turn * .5); }
  disc(g, -17, -3 + swing * 7, 4.5, coat); disc(g, 17, -3 - swing * 7, 4.5, coat);
  oval(g, 0, -5, 20.5, 15.5, "#3c1638"); oval(g, 0, -5, 19, 14, coat); g.beginPath(); g.ellipse(0, -7, 15, 10, 0, Math.PI, TAU); g.fillStyle = "rgba(255,230,180,.32)"; g.fill();
  const down = q.kind === "phone" ? 6 : 3;
  disc(g, 0, down, 11, "#f8c89e");
  g.beginPath(); g.arc(0, down - 1.5, 11.6, Math.PI * 1.02, TAU * .99); g.quadraticCurveTo(0, down - 6, -11.5, down - 2.2); g.fillStyle = HAIR[q.hair]; g.fill();
  if (q.kind === "phone") {
    eyes(g, 0, down - 1, 13, 0, 1, { shut: true }); g.beginPath(); g.roundRect(-6.5, 14, 13, 17, 2.5); g.fillStyle = "#1a1c2c"; g.fill(); g.fillStyle = "#bdf3ff"; g.fillRect(-4.5, 16, 9, 12); glow(g, 0, 20, 24, "#7fe6ff", .7);
  } else if (dazed) {
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 4.5 - 2.5, down - 1); g.lineTo(side * 4.5 + 2.5, down + 4); g.moveTo(side * 4.5 + 2.5, down - 1); g.lineTo(side * 4.5 - 2.5, down + 4); g.strokeStyle = "#40202a"; g.lineWidth = 1.7; g.stroke(); }
  } else {
    // Eyes on you while deciding. Once decided, eyes ahead and a firm little brow.
    const look = q.state === "look" ? clamp((s.x - q.x) / 90, -1, 1) : 0;
    eyes(g, 0, down + 1, 14.5, look + turn * .3, q.state === "set" ? .2 : 1, { gap: .37 });
    if (q.state === "set") for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 8.5, down - 5); g.lineTo(side * 2.5, down - 2.8); g.strokeStyle = "#40202a"; g.lineWidth = 2; g.stroke(); }
    oval(g, turn * 3, down + 7.5, Math.abs(turn) > .3 ? 2.4 : 3, Math.abs(turn) > .3 ? 2.4 : 1, "#8a3440");
  }
  if (q.kind === "eager") { oval(g, 0, -13, 13, 4, "#fff0b0"); }
  if (q.kind === "mirror") { for (const side of [-1, 1]) ring(g, side * 5.4, down + 1, 5, "#063f3c", 1.6); }
  g.restore();
  if (q.sold && !q.passed && !dazed) { text(g, "?!", x + 2, y - 33, 17, "#3c1638"); text(g, "?!", x, y - 35, 17, "#ffe66b"); }
  if (bow > .3) { ring(g, x, y, 26 + (1 - q.bow) * 18, "rgba(255,230,120," + q.bow + ")", 3); }
  if (dazed) for (let i = 0; i < 3; i++) { const a = s.real * 7 + i * TAU / 3; disc(g, x + Math.cos(a) * 19, y - 22 + Math.sin(a) * 4, 2.6, "#ffe066"); }
  // Which way they are going, said twice as large as the body says it.
  if (!dazed && Math.abs(q.vx) > 14) {
    const way = Math.sign(q.vx), a = clamp(Math.abs(q.vx) / 70, .2, 1);
    for (let i = 0; i < 2; i++) { const at = x + way * (28 + i * 9); g.beginPath(); g.moveTo(at, y - 8); g.lineTo(at + way * 7, y); g.lineTo(at, y + 8); g.strokeStyle = "rgba(60,18,40," + a * (1 - i * .35) + ")"; g.lineWidth = 6; g.lineJoin = g.lineCap = "round"; g.stroke(); g.strokeStyle = "rgba(255,240,200," + a * (1 - i * .35) + ")"; g.lineWidth = 3; g.stroke(); }
  }
  if (q.kind === "mirror" && q.state === "walk") text(g, "⇄", x, y - 30, 13, "#d8fff8");
}
// The walk goes through the town: old square, flower market, canal bridge, night market.
// Which one a stone belongs to is set by how far up the walk it lies, so each arrives from the top.
const STRETCH = 1900;
const DISTRICTS = [
  { base: "#9c5047", tones: ["#c9744f", "#c16d4d", "#b9664b", "#cf7b52"], name: "OLD SQUARE" },
  { base: "#4f7a68", tones: ["#d9c9a0", "#cfc096", "#e3d3ab", "#c6b98f"], name: "FLOWER MARKET" },
  { base: "#1f6f8a", tones: ["#b07a48", "#a26e40", "#bb8450", "#96663c"], name: "CANAL BRIDGE" },
  { base: "#1c1640", tones: ["#4a3f78", "#43386e", "#524784", "#3d3466"], name: "NIGHT MARKET" },
];
const where = w => DISTRICTS[Math.floor(Math.max(0, w) / STRETCH) % DISTRICTS.length];
const wrap = (v, m) => (v % m + m) % m;
function ground(g, scroll, night, real) {
  const h = 58, first = Math.floor(scroll / h), at = y => scroll + PY - y;
  for (let r = -2; r < 15; r++) {
    const row = r - first, y = row * h + scroll, q = where(at(y + h / 2)), kind = DISTRICTS.indexOf(q), n0 = Math.abs(row * 31);
    g.fillStyle = q.base; g.fillRect(-260, y - 1, 920, h + 1);
    if (kind === 2) {
      // Planks across the water, and the water moving below.
      for (let i = 0; i < 2; i++) { g.fillStyle = q.tones[(n0 + i) % 4]; g.fillRect(26, y + i * 29, 348, 26); disc(g, 36, y + i * 29 + 13, 2.2, "#4a2f1e"); disc(g, 364, y + i * 29 + 13, 2.2, "#4a2f1e"); }
      for (const x of [6, 394]) { const w = Math.sin(real * 2 + row * 1.7 + x) * 6; g.fillStyle = "rgba(190,240,255,.5)"; g.fillRect(x - 8 + w, y + 20 + (row & 1) * 16, 15, 2.5); }
      g.fillStyle = "#e8c48a"; g.fillRect(19, y, 7, h); g.fillRect(374, y, 7, h); disc(g, 22.5, y + 8, 6, "#6b4226"); disc(g, 377.5, y + 8, 6, "#6b4226");
      if (n0 % 7 === 0) duck(g, n0 & 2 ? 390 : 10, y + 30 + Math.sin(real * 2 + row) * 3);
      continue;
    }
    for (let c = -1; c < 5; c++) {
      const x = 26 + c * 88 + (row & 1) * 44, l = Math.max(26, x), w = Math.min(374, x + 86) - l; if (w <= 0) continue;
      const n = Math.abs(row * 31 + c * 17); g.fillStyle = q.tones[n % 4]; g.fillRect(l, y, w, h - 2);
      if (n % 11 === 0) { g.fillStyle = "rgba(120,60,50,.16)"; g.fillRect(l + w * .3, y + 22, w * .4, 9); }
      if (kind === 1 && n % 3 === 0) for (let i = 0; i < 3; i++) oval(g, l + (n * 13 + i * 29) % w, y + (n * 7 + i * 19) % h, 4, 2.4, ["#ff7ea8", "#ffffff", "#ffb03a"][(n + i) % 3], n + i);
      if (kind === 3 && n % 9 === 0) glow(g, l + w / 2, y + 28, 40, ["#ff4fd0", "#35e0ff", "#ffc24a"][n % 3], .35);
    }
    if (kind === 0) {
      g.fillStyle = "#4d2b4c"; g.fillRect(-260, y, 282, h); g.fillStyle = "#f3c794"; g.fillRect(22, y, 5, h); g.fillRect(373, y, 4, h); g.fillRect(9, y + 10, 4, 30);
      g.fillStyle = "#6d3346"; g.fillRect(377, y, 283, h); g.fillStyle = row & 1 ? "#ffd47a" : "#ff9d6b"; g.fillRect(382, y + 6, 18, 44);
      g.fillStyle = "rgba(255,196,120," + (.14 + night * .14) + ")"; g.fillRect(348, y + 6, 26, 44);
    } else if (kind === 1) {
      // Stalls of cut flowers under striped awnings, down both sides.
      for (const x of [0, 374]) {
        const tone = ["#ff5d8f", "#ffb03a", "#8d6cff", "#ff6b4a"][wrap(row + (x ? 2 : 0), 4)];
        g.fillStyle = "#2f5548"; g.fillRect(x, y, 26, h);
        if (row & 1) { for (let i = 0; i < 7; i++) disc(g, x + 6 + (i * 11) % 17, y + 6 + i * 7.4, 6.5, i % 3 ? tone : "#fff3e0"); }
        else { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#fff3e0" : tone; g.fillRect(x, y + i * 14.5, 30, 14.5); } }
      }
    } else {
      for (const x of [0, 374]) {
        g.fillStyle = "#140f30"; g.fillRect(x, y, 26, h);
        const tone = ["#ff4fd0", "#35e0ff", "#ffc24a", "#7dff8a"][wrap(row * 3 + (x ? 1 : 0), 4)];
        if (row & 1) glow(g, x + 13, y + 28, 40, tone, .8); g.fillStyle = tone; g.fillRect(x + 7, y + 12, 12, 30);
      }
    }
  }
  // Tall things up the street throw bars of shade across the whole pavement.
  g.fillStyle = "rgba(70,20,78,.25)";
  for (let i = 0; i < 3; i++) { const y = ((i * 370 + scroll) % 1110) - 260; g.beginPath(); g.moveTo(26, y + 130); g.lineTo(374, y - 62); g.lineTo(374, y + 6); g.lineTo(26, y + 198); g.fill(); }
  // Pigeons sit about until someone is nearly on them, then they are off.
  for (let i = Math.floor((scroll - 200) / 430); i < (scroll + 700) / 430; i++) {
    if (i < 1) continue;
    const y = PY - (i * 430 - scroll), x = 60 + wrap(i * 137, 280), up = clamp((y - (PY - 120)) / 140, 0, 1);
    for (let n = 0; n < 4; n++) {
      const way = n % 2 ? 1 : -1, px = x + (n - 1.5) * 17 + way * up * up * 260, py = y + wrap(n * 23, 30) - up * 120;
      if (up > 0) { const flap = Math.sin(real * 26 + n) * 9; g.beginPath(); g.moveTo(px - 13, py - flap); g.lineTo(px, py); g.lineTo(px + 13, py - flap); g.strokeStyle = "#e8e4f4"; g.lineWidth = 4; g.lineCap = g.lineJoin = "round"; g.stroke(); }
      else { oval(g, px, py, 7, 5, "#8d8aa6"); disc(g, px + way * 7, py - 3 + (Math.sin(real * 6 + n * 2) > .6 ? 4 : 0), 3, "#5f5c7c"); }
    }
  }
}
// What hangs over the street: a gate where each district begins, and its lights.
function overhead(g, scroll, real) {
  const top = scroll + PY + 80;
  for (let i = Math.max(1, Math.floor((top - 900) / STRETCH)); i * STRETCH < top; i++) {
    const y = PY - (i * STRETCH - scroll), q = DISTRICTS[i % DISTRICTS.length]; if (y > 800) continue;
    g.fillStyle = "#3c1638"; g.fillRect(8, y - 24, 16, 48); g.fillRect(376, y - 24, 16, 48);
    g.globalAlpha = .9; g.beginPath(); g.moveTo(16, y - 6); g.quadraticCurveTo(200, y - 46, 384, y - 6); g.lineTo(384, y + 16); g.quadraticCurveTo(200, y - 24, 16, y + 16); g.closePath(); g.fillStyle = q.base; g.fill(); g.strokeStyle = "#ffe7b0"; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    text(g, q.name, 200, y - 20, 15, "#fff6d8");
  }
  // Strings of lanterns or bunting cross the way, district by district.
  for (let i = Math.floor((scroll - 200) / 520); i * 520 < top; i++) {
    const w = i * 520 + 260, y = PY - (w - scroll), kind = DISTRICTS.indexOf(where(w)); if (i < 0 || kind === 0 && i % 2) continue;
    const colours = [["#ffd47a", "#ff7a59", "#fff3e0"], ["#ff5d8f", "#ffffff", "#ffb03a"], ["#ffe7b0", "#9fe8ff", "#ffe7b0"], ["#ff4fd0", "#35e0ff", "#ffc24a"]][kind];
    g.beginPath(); g.moveTo(14, y - 14); g.quadraticCurveTo(200, y + 26, 386, y - 14); g.strokeStyle = "rgba(50,20,45,.55)"; g.lineWidth = 1.5; g.stroke();
    for (let n = 0; n < 9; n++) {
      const t = (n + .5) / 9, x = 14 + 372 * t, hy = y - 14 + 80 * t * (1 - t) + 6, sway = Math.sin(real * 2 + n + i) * 1.5, c = colours[n % 3];
      if (kind === 3) { if (n % 2 === 0) glow(g, x + sway, hy + 2, 20, c, .7); oval(g, x + sway, hy + 2, 5.5, 7, c); }
      else { g.beginPath(); g.moveTo(x - 7, hy - 5); g.lineTo(x + 7, hy - 5); g.lineTo(x + sway * 2, hy + 8); g.closePath(); g.fillStyle = c; g.globalAlpha = .85; g.fill(); g.globalAlpha = 1; }
    }
  }
}
function duck(g, x, y) { oval(g, x, y, 8, 6, "#ffe066"); disc(g, x, y - 7, 4.5, "#ffe066"); oval(g, x, y - 12, 2.2, 3, "#ff8a3d"); }
function trash(g, x, y, l) {
  if (y < -20 || y > 790) return;
  if (l.kind === 0) { disc(g, x, y, 6.5, "#ff9322"); disc(g, x - 2, y - 2, 2, "#ffd08a"); disc(g, x + 1, y - 6, 1.6, "#3f7a34"); return; }
  g.save(); g.translate(x, y); g.rotate(l.a);
  if (l.kind === 1) { g.fillStyle = "#fff8ea"; g.fillRect(-7, -9, 14, 18); g.fillStyle = "#b9aec4"; for (let i = -5; i < 6; i += 4) g.fillRect(-4, i, 8, 1.5); }
  else if (l.kind === 2) { oval(g, 7, 5, 9, 6, "rgba(90,45,25,.7)"); g.fillStyle = "#f4f0e8"; g.fillRect(-5, -8, 10, 14); g.fillStyle = "#c4574a"; g.fillRect(-5, -3, 10, 5); }
  else { disc(g, 0, 0, 10, "#3c1638"); disc(g, 0, 0, 6, "#7a4f86"); ring(g, 0, 0, 6, "#ffd47a", 2); }
  g.restore();
}
