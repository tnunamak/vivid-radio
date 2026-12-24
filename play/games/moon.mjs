// A string hangs from the moon and you hold the other end. What your finger does travels up
// it as a wave, turns over at the moon, and comes back down on the other side. Stars beside
// the string ring as it brushes them, high ones high, so a good wave plays a tune both ways.
import { clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, sky } from "../kit/ink.mjs";

export const NODES = 57, GAP = 10, TOP = 122, FOOT = TOP + (NODES - 1) * GAP;
const heightOf = i => FOOT - i * GAP, nodeAt = y => clamp(Math.round((FOOT - y) / GAP), 1, NODES - 2);
const PAST = 16, HUES = ["#52ffc6", "#4fd8ff", "#7f9bff", "#c77dff", "#ff7ad1"];

// Where the stars hang. Every kind of figure asks for a different motion of the hand.
const FIGURES = {
  // One wave plays the lot.
  arc: (s, n, side) => Array.from({ length: n }, (_, i) => ({ side, reach: 58 + 62 * Math.sin((i + .5) / n * Math.PI), up: (i + .5) / n })),
  // Up on one side, and the echo takes the other.
  mirror: (s, n, side) => Array.from({ length: n }, (_, i) => ({ side: i < Math.ceil(n / 2) ? side : -side, reach: s.r.in(56, 92), up: (i % Math.ceil(n / 2) + .5) / Math.ceil(n / 2) })),
  // Left, right, left: the hand must be quick, or let two waves pass through each other.
  zigzag: (s, n, side) => Array.from({ length: n }, (_, i) => ({ side: i % 2 ? side : -side, reach: s.r.in(62, 104), up: (i + .5) / n })),
  // Too far for comfort near the edge, unless a wave meets its own echo there.
  far: (s, n, side) => Array.from({ length: n }, (_, i) => ({ side: i % 3 ? side : -side, reach: i % 2 ? s.r.in(132, 164) : s.r.in(54, 80), up: (i + .5) / n })),
};

function hang(s) {
  const n = Math.min(8, 3 + Math.floor(s.sets * .6)), kind = s.sets === 0 ? "arc" : s.sets === 1 ? "mirror" : s.r.pick(Object.keys(FIGURES)), side = s.r() < .5 ? -1 : 1;
  s.stars = FIGURES[kind](s, n, side).map(q => { const y = clamp(FOOT - 110 - q.up * (FOOT - TOP - 150) + s.r.in(-12, 12), TOP + 40, FOOT - 90); return { x: tenth(200 + q.side * q.reach), y: tenth(y), lit: false, ready: false, born: s.t, near: 0 }; });
  // An ember waits just beyond a star or on the empty side, where a careless echo will find it.
  s.embers = [];
  for (let i = 0, many = Math.min(5, Math.floor((s.sets - 1) * .4)), tries = 0; i < many && tries < 60; tries++) {
    const y = s.r.in(TOP + 50, FOOT - 110), left = s.r() < .5 ? -1 : 1, near = s.stars.filter(q => (q.x - 200) * left > 0 && Math.abs(q.y - y) < 90);
    const reach = Math.max(s.r.in(70, 150), ...near.map(q => Math.abs(q.x - 200) + 34)); if (reach > 184) continue;
    const e = { x: tenth(200 + left * reach), y: tenth(y), born: s.t + .6 }; if ([...s.stars, ...s.embers].every(q => Math.hypot(q.x - e.x, q.y - e.y) > 38)) { s.embers.push(e); i++; }
  }
}
// Where the string is at any height, between two of its beads.
export function stringAt(s, y) { const at = clamp((FOOT - y) / GAP, 0, NODES - 1.001), i = Math.floor(at); return mix(s.now[i], s.now[i + 1], at - i); }

export default {
  id: "moon", name: "Moonstring", how: "Shake the string. Ring every star.", tip: "Every wave comes back on the other side. Let it play, or meet it and stop it.", tint: "#16234f",
  music: { root: -3, bpm: 92 }, bloom: .7, cover: .62, demo: 1, unseen: ["was", "past", "k"],
  tune: { drain: [.062, .02, .15], fade: [.9955, .98, 1], chain: [1.25, .5, 3] },
  begin(s) {
    Object.assign(s, { now: Array(NODES).fill(200), was: Array(NODES).fill(200), past: [], base: 200, grip: 200, stars: [], embers: [], sets: 0, chain: 0, last: -9, meter: 1, hearts: 3, most: 3, heat: .3 });
    hang(s);
  },
  step(s, i, dt) {
    if (i.pressed) s.grip = i.x - s.base;
    if (i.down) s.base = clamp(i.x - s.grip, 14, 386);
    // One bead of travel per step is the one speed at which a wave keeps its exact shape.
    if (s.tick % 2 === 0) {
      const next = s.was; next[0] = s.now[0] + (s.base - s.now[0]) * .34;
      for (let n = 1; n < NODES - 1; n++) {
        // Past the edge of the sky the string runs out of slack, so it cannot be pumped for ever.
        const x = (s.now[n - 1] + s.now[n + 1] - 400 - (s.was[n] - 200)) * s.k.fade; next[n] = 200 + (Math.abs(x) > 165 ? Math.sign(x) * (165 + (Math.abs(x) - 165) * .5) : x);
      }
      next[NODES - 1] = 200;
      // A thread bends rather than folds.
      for (let n = 1; n < NODES - 1; n++) next[n] += (next[n - 1] + next[n + 1] - 2 * next[n]) * .035;
      s.was = s.now; s.now = next;
      if (s.tick % 8 === 0) { s.past.unshift(Array.from({ length: 19 }, (_, n) => Math.round(s.now[n * 3 + 1]))); if (s.past.length > PAST) s.past.pop(); }
    }
    for (const q of s.stars) {
      const x = stringAt(s, q.y), side = Math.sign(q.x - 200); q.near = clamp(1 - Math.abs(q.x - x) / 60, 0, 1);
      // It has to be crossed. A string already lying over a new star does not ring it.
      if (!q.ready) { q.ready = s.t - q.born > .25 && (q.x - x) * side > 14; continue; }
      if (q.lit || (x - q.x) * side < -7) continue;
      q.lit = true; s.chain = s.t - s.last < s.k.chain ? Math.min(5, s.chain + 1) : 1; s.last = s.t; s.score += s.chain; s.meter = Math.min(1, s.meter + .055);
      s.emit("star", { x: q.x, y: q.y, n: s.chain, note: Math.round((FOOT - q.y) / (FOOT - TOP) * 12) + 1 });
    }
    for (const q of s.embers) {
      if (q.out || s.t < q.born || (stringAt(s, q.y) - q.x) * Math.sign(q.x - 200) < -6) continue;
      q.out = true; s.burnt = true; s.hearts--; s.chain = 0; s.stop = .1; s.emit("burn", { x: q.x, y: q.y }); if (s.hearts <= 0) s.end("The string burned through.");
    }
    if (s.stars.every(q => q.lit)) { const gain = s.burnt ? 3 : 10 + s.sets * 5; s.score += gain; s.burnt = false; s.sets++; s.meter = Math.min(1, s.meter + .18); s.emit("figure", { gain, sets: s.sets, stars: s.stars.map(q => ({ x: q.x, y: q.y })) }); if (s.sets % 5 === 0 && s.hearts < 3) { s.hearts++; s.emit("heal"); } hang(s); }
    s.meter -= dt * s.k.drain * (1 + Math.min(1.6, s.sets * .07)); if (s.meter <= 0) { s.meter = 0; s.end("The night went dark."); }
    s.heat = clamp(.2 + s.sets * .05 + (s.t - s.last < s.k.chain ? s.chain * .06 : 0), 0, 1); s.note = s.t - s.last < s.k.chain && s.chain > 1 ? "×" + s.chain : "";
  },
  draw(g, s) {
    sky(g, s, "#050818", "#0a1236", "#141a4d", "#2b1f5c");
    for (let i = 0; i < 70; i++) { const a = i * 2.399, x = (i * 97.3) % 440 - 20, y = (i * i * 7.7 + i * 53) % 800 - 20; g.globalAlpha = .16 + .16 * Math.sin(s.real * 1.3 + a); disc(g, x, y, i % 7 ? .9 : 1.5, "#cfe0ff"); }
    g.globalAlpha = 1;
    // The aurora is where the string has just been.
    g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = g.lineJoin = "round";
    for (let n = s.past.length - 1; n > 0; n--) {
      const old = s.past[n], fade = 1 - n / PAST; g.beginPath(); g.moveTo(old[0], heightOf(1));
      for (let i = 1; i < 18; i++) { const y = heightOf(i * 3 + 1); g.quadraticCurveTo(old[i], y, (old[i] + old[i + 1]) / 2, y - GAP * 1.5); }
      g.strokeStyle = HUES[(n >> 2) % HUES.length]; g.globalAlpha = .05 + .1 * fade * fade; g.lineWidth = 26; g.stroke(); g.globalAlpha = .1 + .22 * fade; g.lineWidth = 2; g.stroke();
    }
    g.restore();
    glow(g, 200, TOP - 26, 150, "#fff3cf", .55); disc(g, 200, TOP - 26, 34, "#fff6dd"); disc(g, 190, TOP - 34, 7, "#efdfb8"); disc(g, 211, TOP - 20, 5, "#efdfb8"); disc(g, 200, TOP - 9, 3.5, "#efdfb8");
    for (const q of s.embers) {
      if (q.out) continue; const on = clamp((s.t - q.born + .6) / .6, 0, 1), beat = 1 + .14 * Math.sin(s.real * 9 + q.y); g.globalAlpha = on;
      glow(g, q.x, q.y, 36 * beat, "#ff3b1f", .9); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + s.real, r = i % 2 ? 5 : 12 * beat; g.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); } g.closePath(); g.fillStyle = "#ff6a3d"; g.fill(); disc(g, q.x, q.y, 3.6, "#ffe2a8"); g.globalAlpha = 1;
    }
    for (const q of s.stars) {
      const born = clamp((s.t - q.born) / .35, 0, 1), r = (q.lit ? 5 : 9 + q.near * 4) * (.4 + .6 * born);
      if (!q.lit) { g.globalAlpha = .28; line(g, [{ x: q.x - Math.sign(q.x - 200) * 12, y: q.y }, { x: stringAt(s, q.y), y: q.y }], "#bcd0ff", 1); g.globalAlpha = 1; ring(g, q.x, q.y, r + 6 + 2 * Math.sin(s.real * 4 + q.y), "#ffe9a866", 1.6); }
      glow(g, q.x, q.y, q.lit ? 20 : 44 + q.near * 20, q.lit ? "#8fb4ff" : "#ffdc7a", q.lit ? .5 : .85);
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * .5 : r * 1.25; g.lineTo(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); } g.closePath(); g.fillStyle = q.lit ? "#9db9ff" : "#fff3c4"; g.fill();
    }
    const between = s.tick % 2 ? .5 : 0, pts = []; for (let n = 0; n < NODES; n++) pts.push({ x: s.now[n] + (s.now[n] - s.was[n]) * between, y: heightOf(n) });
    pts[0].x = s.base; g.save(); g.globalCompositeOperation = "lighter"; line(g, pts, "#7fd4ff2e", 13); g.restore(); line(g, pts, "#ffffff", 3);
    glow(g, s.base, FOOT, 60, "#bff0ff", .8); disc(g, s.base, FOOT, 15, "#ffffff"); disc(g, s.base, FOOT, 9, "#8fd8ff");
  },
  fx: {
    star(k, e) { k.sound("string", e.note, .4 + e.n * .06); k.burst(e.x, e.y, "#ffe08a", { n: 9 + e.n, speed: 150 + e.n * 18, size: 4 }); k.ring(e.x, e.y, 34 + e.n * 4, "#fff3c4", 3); if ([3, 5].includes(e.n)) k.say(e.x, e.y - 18, "×" + e.n, "#fff3c4", 16 + e.n); k.buzz(7); },
    burn(k, e) { k.sound("bad"); k.shake(13); k.flash("#ff4a24", .3); k.burst(e.x, e.y, "#ff7a45", { n: 26, speed: 340, size: 6 }); k.buzz(70); },
    heal(k) { k.say(200, 372, "♥", "#ff8fa3", 30); },
    figure(k, e) { k.sound("chord", [3, 5, 7, 9, 12], .09, .045); for (const q of e.stars) { k.burst(q.x, q.y, "#bfe0ff", { n: 7, speed: 190, size: 4 }); k.ring(q.x, q.y, 54, "#9fd0ff", 2, .6); } k.say(200, 330, "+" + e.gain, "#ffffff", 34); k.shake(3); k.buzz(16); },
  },
  // Slide the end of the string somewhere, faster or slower, or hold it still.
  moves(s) { const list = [{ path: [[.12, 0, 0]], from: true }]; for (const to of [30, 75, 115, 150, 200, 250, 285, 325, 370]) for (const time of [.09, .2]) list.push({ path: [[time, to - s.base, 0]], from: true }); return list; },
  worth: s => s.meter * 10 + s.hearts * 12 + s.stars.reduce((sum, q) => sum + q.near * .3, 0),
  tricks: { "sway wide": (s, m) => ({ down: true, x: 200 + 180 * Math.sin(m.n / 18), y: 600 }), "sway gently": (s, m) => ({ down: true, x: 200 + 90 * Math.sin(m.n / 22), y: 600 }), "sway in time": (s, m) => ({ down: true, x: 200 + 110 * Math.sin(m.n / 35.6), y: 600 }) },
};
