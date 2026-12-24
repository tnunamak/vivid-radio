// The pavement shuffle, made into a sport. Everyone coming your way reads which way you are
// stepping and politely goes the other way, until they are close enough to have made up their
// mind. So a slow lean moves the crowd and a quick step moves you, and the game is in the order.
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, eyes, text } from "../kit/ink.mjs";

const PY = 586, LEFT = 40, RIGHT = 360, TOUCH = 29, FAR = 520, BIG = 1.25;
const KINDS = {
  polite: { coats: ["#e8503e", "#d9416b", "#c9652c", "#a8456f"], sp: 62 },
  mirror: { coats: ["#17a398"], sp: 58 },
  eager: { coats: ["#f2b31c"], sp: 70 },
  phone: { coats: ["#57607a"], sp: 34 },
  pair: { coats: ["#8b5cd6"], sp: 56 },
};
const HAIR = ["#2b1a14", "#5a3620", "#8a5a2b", "#20202a", "#b8b0a8"];

function person(s, kind, x, d, wave, more = {}) {
  const q = { id: ++s.made, kind, x: tenth(clamp(x, LEFT, RIGHT)), d: tenth(d), vx: 0, push: 0, shove: 0, state: "walk", side: 0, wave, sp: tenth(KINDS[kind].sp * s.r.in(.85, 1.15)), coat: s.r.int(4), hair: s.r.int(5), step: tenth(s.r() * 6), passed: false, mate: 0, hand: false, hit: false, oops: 0, trail: [], ...more };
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
  const kind = LESSON[n] ?? (n % 6 === 2 ? "rush" : s.r.pick(["two", "phone", "pair", "wall", "wall", "mirror", "eager", "file"]));
  GROUPS[kind](s, s.x, s.waves);
  s.next = s.odo + DEPTH[kind] + (n < 2 ? 300 : Math.max(80, 215 - n * 8));
  if (kind === "rush") s.emit("rush");
}

const mult = s => Math.min(5, 1 + Math.floor(s.chain / 3));
function style(s, points, word, x, y, big = false) {
  const gain = points * mult(s); s.score += gain; s.chain++; s.quiet = 0; s.emit("style", { x, y, gain, word, big, n: s.chain });
  s.mend += big ? 3 : 1;
  if (s.mend >= 24) { s.mend = 0; if (s.hearts < s.most) { s.hearts++; s.emit("heal", { x: s.x }); } }
}

export default {
  id: "after", name: "After You", how: "Slide sideways. They watch your step and go the other way.", tip: "A slow lean moves the whole street. A quick step moves only you.", tint: "#7a3b2e",
  music: { root: 2, bpm: 104 }, bloom: .12, cover: .6, demo: 1, unseen: ["k"],
  tune: { look: [300, 200, 380], commit: [90, 50, 150], drift: [82, 40, 130], walk: [108, 70, 160] },
  begin(s) {
    Object.assign(s, { x: 200, grip: 0, tx: 200, vx: 0, lean: 0, odo: 0, far: 0, folk: [], made: 0, waves: 0, next: 0, chain: 0, quiet: 0, mend: 0, safe: 0, way: 0, hearts: 3, most: 3, heat: .25, meter: 0 });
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
    s.odo += gone; s.far += gone; while (s.far >= 24) { s.far -= 24; s.score += 1; }
    s.safe = Math.max(0, s.safe - dt); s.quiet += dt; if (s.quiet > 6) s.chain = 0;
    if (s.odo >= s.next) send(s);

    const dir = Math.abs(s.lean) > 16 ? Math.sign(s.lean) : 0, push = Math.min(s.k.drift, Math.abs(s.lean) * 1.8);
    if (dir && dir !== s.way) { s.way = dir; s.emit("feint", { x: s.x, way: dir }); }
    for (const q of s.folk) {
      const commit = q.kind === "eager" ? s.k.commit + 105 : s.k.commit;
      if (q.state === "walk" && q.kind !== "phone" && q.d < s.k.look) { q.state = "look"; s.emit("look", { x: q.x, y: PY - q.d, k: q.kind }); }
      let want = 0;
      if (q.state === "look") {
        if (q.d <= commit) { q.state = "set"; q.vx *= .3; if (!q.passed) s.emit("set", { x: q.x, y: PY - q.d }); }
        else if (dir) { q.side = q.kind === "mirror" ? dir : -dir; want = q.side * push; }
      }
      q.vx += (want - q.vx) * Math.min(1, dt * 9);
    }
    // Hands: a couple goes where both want. Only two minds pulling apart will break the grip.
    for (const a of s.folk) {
      if (!a.hand) continue; const b = s.folk.find(p => p.id === a.mate);
      if (!b || !b.hand) { a.hand = false; continue; }
      if (a.x > b.x) continue;
      if (a.side === -1 && b.side === 1) { a.hand = b.hand = false; a.shove = -120; b.shove = 120; s.emit("split", { x: (a.x + b.x) / 2, y: PY - (a.d + b.d) / 2 }); continue; }
      const v = (a.vx + b.vx) / 2; a.vx = b.vx = v;
    }
    for (const q of s.folk) {
      q.shove *= Math.exp(-2.6 * dt); q.oops = Math.max(0, q.oops - dt);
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
        const yours = Math.abs(p.x - p.x0) > 14 || Math.abs(q.x - q.x0) > 14;
        p.state = q.state = "oops"; p.vx = q.vx = p.shove = q.shove = 0; p.oops = q.oops = 1.2; p.hand = q.hand = false;
        if (yours) style(s, 15, "BONK", (p.x + q.x) / 2, PY - p.d - 20, true); s.emit("tangle", { x: (p.x + q.x) / 2, y: PY - p.d });
      }
    }
    for (const q of s.folk) {
      const mate = q.hand && s.folk.find(p => p.id === q.mate);
      // Bodies, and the arm between two people holding hands.
      let touch = Math.hypot(q.x - s.x, q.d) < TOUCH;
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
        if (other && !other.passed && !other.hit && (s.x - q.x) * (s.x - other.x) < 0) style(s, 40, "RIGHT THROUGH", s.x, PY - 70, true);
        else if (took) style(s, close ? 14 : 9, close ? "SILKY" : "AFTER YOU", q.x, PY - 26);
        else if (close) { if (moved > 14) style(s, 6, "CLOSE", q.x, PY - 26); else { s.score += 2; s.emit("near", { x: (q.x + s.x) / 2, y: PY }); } }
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
    s.meter = s.hearts < s.most ? s.mend / 24 : 0;
    s.heat = clamp(.2 + s.waves * .035 + Math.min(.25, s.chain * .02), 0, 1); s.note = mult(s) > 1 ? "×" + mult(s) : "";
  },
  draw(g, s) {
    const night = clamp((s.t - 25) / 80, 0, 1), scroll = s.odo;
    ground(g, scroll, night);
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
    // Evening comes on: the street cools and the lamps take over.
    if (night > 0) { g.fillStyle = "rgba(24,20,86," + night * .45 + ")"; g.fillRect(-20, -20, 440, 800); }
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
      k.sound("note", 4 + Math.min(14, e.n), .18); k.burst(e.x, e.y, "#ffe48a", { n: e.big ? 26 : 9, speed: e.big ? 300 : 160, size: e.big ? 6 : 4 }); k.ring(e.x, e.y, e.big ? 90 : 34, "#fff3c4", e.big ? 6 : 3, e.big ? .6 : .35);
      k.say(e.x, e.y - 24, e.word + " +" + e.gain, e.big ? "#ffffff" : "#fff0b8", e.big ? 27 : 16);
      if (e.big) { k.sound("chord", [5, 7, 9, 12], .09, .05); k.shake(4); k.buzz(14, 30, 14); } else k.buzz(6);
    },
    split(k, e) { k.sound("chord", [7, 9, 14], .12, .06); k.burst(e.x, e.y, "#ff6f8d", { n: 18, speed: 210, size: 5 }); k.say(e.x, e.y - 30, "they let go!", "#ffd9ea", 18); },
    tangle(k, e) { k.sound("gulp", .4); k.sound("thud", .2); k.burst(e.x, e.y, "#fff3c4", { n: 14, speed: 200, size: 4 }); k.say(e.x - 26, e.y + 26, "sorry!", "#ffd9ea", 13); k.say(e.x + 28, e.y + 40, "sorry!", "#ffd9ea", 13); },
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
  g.save(); g.translate(x, y); g.scale(BIG, BIG); g.rotate(-turn * .3 + (dazed ? Math.sin(s.real * 20) * .12 : 0));
  // Feet lead toward the bottom of the screen, and point where the person has chosen to go.
  oval(g, -7 + turn * 8, 9 * swing + 3, 4.5, 6, "#2a1a30", -turn * .5); oval(g, 7 + turn * 8, -9 * swing + 3, 4.5, 6, "#2a1a30", -turn * .5);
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
  if (dazed) for (let i = 0; i < 3; i++) { const a = s.real * 7 + i * TAU / 3; disc(g, x + Math.cos(a) * 19, y - 22 + Math.sin(a) * 4, 2.6, "#ffe066"); }
  // Which way they are going, said twice as large as the body says it.
  if (!dazed && Math.abs(q.vx) > 14) {
    const way = Math.sign(q.vx), a = clamp(Math.abs(q.vx) / 70, .2, 1);
    for (let i = 0; i < 2; i++) { const at = x + way * (28 + i * 9); g.beginPath(); g.moveTo(at, y - 8); g.lineTo(at + way * 7, y); g.lineTo(at, y + 8); g.strokeStyle = "rgba(60,18,40," + a * (1 - i * .35) + ")"; g.lineWidth = 6; g.lineJoin = g.lineCap = "round"; g.stroke(); g.strokeStyle = "rgba(255,240,200," + a * (1 - i * .35) + ")"; g.lineWidth = 3; g.stroke(); }
  }
  if (q.kind === "mirror" && q.state === "walk") text(g, "⇄", x, y - 30, 13, "#d8fff8");
}
function ground(g, scroll, night) {
  g.fillStyle = "#9c5047"; g.fillRect(-260, -260, 920, 1280);
  const tones = ["#c9744f", "#c16d4d", "#b9664b", "#cf7b52"], h = 58, first = Math.floor(scroll / h);
  for (let r = -2; r < 15; r++) {
    const row = r - first, y = row * h + scroll;
    for (let c = -1; c < 5; c++) {
      const x = 26 + c * 88 + (row & 1) * 44, l = Math.max(26, x), w = Math.min(374, x + 86) - l; if (w <= 0) continue;
      const n = Math.abs(row * 31 + c * 17); g.fillStyle = tones[n % 4]; g.fillRect(l, y, w, h - 2);
      if (n % 11 === 0) { g.fillStyle = "rgba(120,60,50,.16)"; g.fillRect(l + w * .3, y + 22, w * .4, 9); }
    }
  }
  // The road on one side, shop windows on the other.
  g.fillStyle = "#4d2b4c"; g.fillRect(-260, -260, 286, 1280); g.fillStyle = "#f3c794"; g.fillRect(22, -260, 5, 1280);
  g.fillStyle = "#6d3346"; g.fillRect(374, -260, 290, 1280); g.fillStyle = "#f3c794"; g.fillRect(373, -260, 4, 1280);
  for (let i = -1; i < 9; i++) {
    const y = ((i * 104 + scroll) % 936 + 936) % 936 - 90;
    g.fillStyle = i % 3 ? "#ffd47a" : "#ff9d6b"; g.fillRect(382, y, 18, 70); g.fillStyle = "#6d3346"; g.fillRect(382, y + 33, 18, 4);
    g.fillStyle = "rgba(255,196,120," + (.14 + night * .14) + ")"; g.beginPath(); g.moveTo(374, y); g.lineTo(326, y + 26); g.lineTo(326, y + 96); g.lineTo(374, y + 70); g.fill();
    g.fillStyle = "#f3c794"; g.fillRect(9, y + 20, 4, 40);
  }
  // Tall things up the street throw bars of shade across the whole pavement.
  g.fillStyle = "rgba(70,20,78,.3)";
  for (let i = 0; i < 3; i++) { const y = ((i * 370 + scroll) % 1110) - 260; g.beginPath(); g.moveTo(26, y + 130); g.lineTo(374, y - 62); g.lineTo(374, y + 6); g.lineTo(26, y + 198); g.fill(); }
}
