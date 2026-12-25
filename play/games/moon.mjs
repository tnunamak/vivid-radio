// A string hangs from the moon and you hold the other end. What your finger does travels up
// it as a wave, turns over at the moon, and comes back down on the other side. A wave going
// up shines blue and a wave coming home shines rose. Stars beside the string ring as it
// brushes them, and each one sings the next note of one long song.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, sky } from "../kit/ink.mjs";

export const NODES = 57, GAP = 10, TOP = 122, FOOT = TOP + (NODES - 1) * GAP;
const heightOf = i => FOOT - i * GAP, nodeAt = y => clamp(Math.round((FOOT - y) / GAP), 1, NODES - 2);
const PAST = 9, HUES = ["#52ffc6", "#4fd8ff", "#7f9bff", "#c77dff"], UP = "#4fe3ff", HOME = "#ff2f92";
// A lullaby in four lines: two that ask, one that climbs, one that comes down to rest.
// Stars take its notes in turn, so ringing them in good time is singing it.
export const SONG = [5, 7, 8, 7, 9, 8, 7, 5, 5, 7, 8, 10, 9, 8, 7, 8, 10, 11, 10, 9, 8, 9, 8, 7, 8, 7, 5, 4, 5, 7, 6, 5];
// Each night has its own sky, so you can see how far you have come.
const SKIES = [["#050818", "#0a1236", "#141a4d", "#2b1f5c"], ["#03141c", "#06303a", "#0d4a4c", "#1c3f5a"], ["#14061f", "#2a0d3d", "#501a54", "#7a2f55"], ["#0b0810", "#1c0f1c", "#361c24", "#5a3426"]];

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
  // Pairs at one height, one on each side: the wave takes one and its echo the other.
  twins: (s, n, side) => Array.from({ length: n - n % 2 }, (_, i) => ({ side: i % 2 ? side : -side, reach: 70 + 30 * (i >> 1 & 1), up: ((i >> 1) + .5) / (n >> 1) })),
  // A ladder that leans out, further at every rung.
  ladder: (s, n, side) => Array.from({ length: n }, (_, i) => ({ side, reach: 54 + i / (n - 1) * 100, up: (i + .5) / n })),
};

function hang(s) {
  // The very first figure has a star on the far side, for the echo to ring by itself.
  const n = Math.min(8, 3 + Math.floor(s.sets * .6)), kind = s.sets === 0 ? "mirror" : s.sets === 1 ? "arc" : s.r.pick(Object.keys(FIGURES).filter(name => name !== s.kind)), side = s.r() < .5 ? -1 : 1;
  s.kind = kind;
  // From the fifth night the stars are restless: they swing, each figure its own way.
  const drift = s.sets >= 4 && s.sets % 3 !== 0 ? Math.min(22, 8 + s.sets) : 0, turn = s.r.in(.9, 1.6), down = s.r() < .5;
  s.stars = FIGURES[kind](s, n, side).map((q, i) => { const y = tenth(clamp(FOOT - 110 - q.up * (FOOT - TOP - 150) + s.r.in(-12, 12), TOP + 40, FOOT - 90)), x = tenth(200 + q.side * q.reach); return { x, y, home: { x, y }, drift, turn, down, phase: i * .9, lit: false, ready: false, born: s.t, near: 0 }; });
  // An ember waits just beyond a star or on the empty side, where a careless echo will find it.
  s.embers = [];
  for (let i = 0, many = Math.max(0, Math.min(5, Math.floor((s.sets - 2) * .34))), tries = 0; i < many && tries < 60; tries++) {
    const y = s.r.in(TOP + 50, FOOT - 110), left = s.r() < .5 ? -1 : 1, near = s.stars.filter(q => (q.x - 200) * left > 0 && Math.abs(q.y - y) < 90);
    const reach = Math.max(s.r.in(70, 150), ...near.map(q => Math.abs(q.x - 200) + 34 + q.drift * 1.4)); if (reach > 184) continue;
    const e = { x: tenth(200 + left * reach), y: tenth(y), born: s.t + .6 }; if ([...s.stars, ...s.embers].every(q => Math.hypot(q.x - e.x, q.y - e.y) > 38)) { s.embers.push(e); i++; }
  }
}
// Where the string is at any height, between two of its beads.
export function stringAt(s, y) { const at = clamp((FOOT - y) / GAP, 0, NODES - 1.001), i = Math.floor(at); return mix(s.now[i], s.now[i + 1], at - i); }

// Now and then something crosses the sky that will not wait.
function comet(s) { const side = s.r() < .5 ? -1 : 1, x = tenth(200 + side * s.r.in(80, 140)); s.comet = { x, y: TOP + 30, side, ready: false, born: s.t }; s.emit("comet", { x, y: TOP + 30 }); }

export default {
  id: "moon", name: "Moonstring", how: "Shake the string. Ring every star. A near miss pulls it closer.", material: "string", tip: "Blue goes up. Rose comes home, on the other side. Let it play, or meet it and stop it.", tint: "#16234f",
  music: { root: -3, bpm: 92 }, bloom: .7, cover: .62, demo: 1, unseen: ["was", "past", "k"],
  tune: { drain: [.062, .02, .15], fade: [.9955, .98, 1], chain: [1.25, .5, 3] },
  begin(s) {
    Object.assign(s, { now: Array(NODES).fill(200), was: Array(NODES).fill(200), past: [], base: 200, grip: 200, stars: [], embers: [], sets: 0, chain: 0, last: -9, song: 0, kind: "", comet: null, hurt: 0, crest: 0, meter: 1, hearts: 3, most: 3, heat: .3 });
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
      // The moment a wave reaches the moon and turns for home.
      const top = Math.abs(s.now[NODES - 3] - 200);
      if (top > 24 && top > s.crest) s.crest = top; else if (s.crest && top < s.crest * .6) { s.emit("turn", { x: 200, y: TOP, big: clamp(s.crest / 120, 0, 1) }); s.crest = 0; }
      if (s.tick % 8 === 0) { s.past.unshift(Array.from({ length: 19 }, (_, n) => Math.round(s.now[n * 3 + 1]))); if (s.past.length > PAST) s.past.pop(); }
    }
    for (const q of s.stars) {
      if (q.to && !q.lit) { q.home.x += (q.to - q.home.x) * Math.min(1, dt * 8); if (!q.drift) q.x = q.home.x; }
      if (q.drift && !q.lit) { const a = (s.t - q.born) * q.turn; q.x = tenth(q.home.x + Math.sin(a) * q.drift * (q.down ? .4 : 1)); q.y = tenth(clamp(q.home.y + Math.sin(a * (q.down ? 1 : .5) + q.phase) * q.drift * (q.down ? 1.4 : .5), TOP + 34, FOOT - 80)); }
      const x = stringAt(s, q.y), side = Math.sign(q.x - 200); q.near = clamp(1 - Math.abs(q.x - x) / 60, 0, 1);
      // It has to be crossed. A string already lying over a new star does not ring it.
      if (!q.ready) { q.ready = s.t - q.born > .25 && (q.x - x) * side > 14; continue; }
      if (q.lit) continue;
      // A swing that comes more than half way and falls back takes the star with it a little.
      const out = (x - 200) * side, far = Math.abs(q.x - 200);
      if (out - far < -7) {
        if (out > far * .5) q.best = true;
        else if (q.best && out < far * .3) { q.best = false; if (far > 58) { q.to = 200 + side * Math.max(54, Math.abs(q.home.x - 200) - 22); q.tug = s.t; s.emit("tug", { x: q.x, y: q.y }); } }
        continue;
      }
      const extra = Math.round(Math.max(0, far - 80) / 6);
      q.lit = true; const before = s.chain; s.chain = s.t - s.last < s.k.chain ? Math.min(5, s.chain + 1) : 1; s.last = s.t; s.score += s.chain + extra; s.meter = Math.min(1, s.meter + .055);
      s.emit("star", { x: q.x, y: q.y, n: s.chain, extra, fresh: s.chain > before, note: SONG[s.song++ % SONG.length] });
    }
    const c = s.comet;
    if (c) {
      c.y += dt * 62; c.x += dt * c.side * 4; const x = stringAt(s, c.y);
      if (!c.ready) c.ready = s.t - c.born > .25 && (c.x - x) * c.side > 14;
      else if ((x - c.x) * c.side >= -12) { const gain = 25 + s.sets * 5; s.score += gain; s.meter = Math.min(1, s.meter + .25); s.stop = .09; s.emit("catch", { x: c.x, y: c.y, gain }); s.comet = null; }
      if (s.comet && s.comet.y > FOOT - 70) { s.emit("gone", { x: c.x, y: c.y }); s.comet = null; }
    }
    for (const q of s.embers) {
      if (q.out || s.t < q.born || s.t < s.hurt || (stringAt(s, q.y) - q.x) * Math.sign(q.x - 200) < -3) continue;
      q.out = true; s.burnt = true; s.hurt = s.t + 1.5; s.hearts--; s.chain = 0; s.stop = .1; s.emit("burn", { x: q.x, y: q.y }); if (s.hearts <= 0) s.end("The string burned through.");
    }
    if (s.stars.every(q => q.lit)) { const gain = s.burnt ? 3 : 10 + s.sets * 5; s.score += gain; s.burnt = false; s.sets++; s.meter = Math.min(1, s.meter + .18); s.emit("figure", { gain, sets: s.sets, stars: s.stars.map(q => ({ x: q.x, y: q.y })) }); if (s.sets % 5 === 0 && s.hearts < 3) { s.hearts++; s.emit("heal"); } if (s.sets % 4 === 3 && !s.comet) comet(s); hang(s); }
    s.meter -= dt * s.k.drain * (1 + Math.min(1.6, s.sets * .07)); if (s.meter <= 0) { s.meter = 0; s.end("The night went dark."); }
    s.heat = clamp(.2 + s.sets * .05 + (s.t - s.last < s.k.chain ? s.chain * .06 : 0), 0, 1); s.note = s.t - s.last < s.k.chain && s.chain > 1 ? "×" + s.chain : "";
  },
  draw(g, s) {
    sky(g, s, ...SKIES[(s.sets / 5 | 0) % SKIES.length]);
    for (let i = 0; i < 70; i++) { const a = i * 2.399, x = (i * 97.3) % 440 - 20, y = (i * i * 7.7 + i * 53) % 800 - 20; g.globalAlpha = .16 + .16 * Math.sin(s.real * 1.3 + a); disc(g, x, y, i % 7 ? .9 : 1.5, "#cfe0ff"); }
    g.globalAlpha = 1;
    // The aurora is where the string has just been.
    g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = g.lineJoin = "round";
    for (let n = s.past.length - 1; n > 0; n--) {
      const old = s.past[n], fade = 1 - n / PAST; g.beginPath(); g.moveTo(old[0], heightOf(1));
      for (let i = 1; i < 18; i++) { const y = heightOf(i * 3 + 1); g.quadraticCurveTo(old[i], y, (old[i] + old[i + 1]) / 2, y - GAP * 1.5); }
      g.strokeStyle = HUES[(n >> 1) % HUES.length]; if (n % 3 === 1) { g.globalAlpha = .1 * fade * fade; g.lineWidth = 18; g.stroke(); } g.globalAlpha = .04 + .16 * fade; g.lineWidth = 1.5; g.stroke();
    }
    g.restore();
    glow(g, 200, TOP - 26, 150, "#fff3cf", .55); disc(g, 200, TOP - 26, 34, "#fff6dd"); disc(g, 190, TOP - 34, 7, "#efdfb8"); disc(g, 211, TOP - 20, 5, "#efdfb8"); disc(g, 200, TOP - 9, 3.5, "#efdfb8");
    for (const q of s.embers) {
      if (q.out) continue; const on = clamp((s.t - q.born + .6) / .6, 0, 1), beat = 1 + .14 * Math.sin(s.real * 9 + q.y); g.globalAlpha = on;
      disc(g, q.x, q.y, 16 * beat, "#1a0004cc"); glow(g, q.x, q.y, 36 * beat, "#ff3b1f", .9); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + s.real, r = i % 2 ? 5 : 12 * beat; g.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); } g.closePath(); g.fillStyle = "#ff6a3d"; g.fill(); disc(g, q.x, q.y, 3.6, "#ffe2a8"); g.globalAlpha = 1;
    }
    for (const q of s.stars) {
      const born = clamp((s.t - q.born) / .35, 0, 1), r = (q.lit ? 5 : 7 + Math.max(0, Math.abs(q.x - 200) - 70) * .07 + q.near * 4) * (.4 + .6 * born);
      if (!q.lit) { g.globalAlpha = s.t - (q.tug ?? -9) < .35 ? .95 : .28; line(g, [{ x: q.x - Math.sign(q.x - 200) * 12, y: q.y }, { x: stringAt(s, q.y), y: q.y }], "#bcd0ff", 1); g.globalAlpha = 1; ring(g, q.x, q.y, r + 6 + 2 * Math.sin(s.real * 4 + q.y), "#ffe9a866", 1.6); }
      glow(g, q.x, q.y, q.lit ? 20 : 44 + q.near * 20, q.lit ? "#8fb4ff" : "#ffdc7a", q.lit ? .5 : .85);
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * .5 : r * 1.25; g.lineTo(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); } g.closePath(); g.fillStyle = q.lit ? "#9db9ff" : "#fff3c4"; g.fill();
    }
    const between = s.tick % 2 ? .5 : 0, pts = []; for (let n = 0; n < NODES; n++) pts.push({ x: s.now[n] + (s.now[n] - s.was[n]) * between, y: heightOf(n) });
    pts[0].x = s.base; g.save(); g.globalCompositeOperation = "lighter"; line(g, pts, "#7fd4ff2e", 13);
    // Which way each part of the wave is travelling: what goes up shines blue, what comes home, rose.
    g.lineCap = "butt";
    for (let n = 1; n < NODES - 2; n++) {
      const up = Math.abs(s.now[n] - s.was[n + 1]), home = Math.abs(s.now[n] - s.was[n - 1]), back = home > up, much = Math.abs(home - up);
      if (much < 3) continue;
      g.globalAlpha = Math.min(1, (much - 2) / 16) * (back ? .9 : .4); g.strokeStyle = back ? HOME : UP; g.lineWidth = 7 + Math.min(9, much * .35); g.beginPath(); g.moveTo(pts[n].x, pts[n].y); g.lineTo(pts[n + 1].x, pts[n + 1].y); g.stroke();
    }
    g.restore(); line(g, pts, "#ffffff", 3);
    const c = s.comet;
    if (c) {
      g.save(); g.globalCompositeOperation = "lighter"; for (let i = 1; i < 9; i++) disc(g, c.x - c.side * i * .6, c.y - i * 9, 9 - i, "rgba(160,255,230," + (.5 - i * .05) + ")"); g.restore();
      glow(g, c.x, c.y, 52, "#7dffd8", .9); disc(g, c.x, c.y, 11, "#eafff8"); ring(g, c.x, c.y, 18 + 3 * Math.sin(s.real * 8), "#9dffe0", 2);
    }
    glow(g, s.base, FOOT, 60, "#bff0ff", .8); disc(g, s.base, FOOT, 15, "#ffffff"); disc(g, s.base, FOOT, 9, "#8fd8ff");
  },
  fx: {
    star(k, e) { k.sound("string", e.note, .4 + e.n * .06); k.sound("note", e.note, .09, .5); k.burst(e.x, e.y, "#ffe08a", { n: 9 + e.n, speed: 150 + e.n * 18, size: 4 }); k.ring(e.x, e.y, 34 + e.n * 4, "#fff3c4", 3); if (e.fresh && (e.n === 3 || e.n === 5)) k.say(e.x, e.y - 18, "×" + e.n, "#fff3c4", 16 + e.n); if (e.extra >= 7) { k.say(e.x, e.y - 40, "+" + e.extra, "#ffdc7a", 14 + e.extra); k.ring(e.x, e.y, 70, "#ffdc7a", 4, .5); } k.buzz(7); },
    turn(k, e) { k.sound("pluck", 0, .05 + .1 * e.big); k.ring(e.x, e.y - 26, 46 + 30 * e.big, HOME, 2 + 3 * e.big, .4); },
    comet(k, e) { k.sound("drop", 12, .12); k.ring(e.x, e.y, 60, "#9dffe0", 3, .6); },
    catch(k, e) { k.sound("chord", [10, 12, 14, 15, 17], .11, .05); k.burst(e.x, e.y, "#b8ffe8", { n: 40, speed: 380, size: 6, life: .9 }); k.ring(e.x, e.y, 130, "#9dffe0", 7, .6); k.shake(8); k.flash("#7dffd8", .2); k.say(e.x, e.y - 24, "comet! +" + e.gain, "#d8fff2", 28); k.buzz(20, 30, 40); },
    gone(k, e) { k.sound("swish", .2); k.say(e.x, e.y - 14, "it got away", "#a8c8d8", 14); },
    burn(k, e) { k.sound("bad"); k.shake(13); k.flash("#ff4a24", .3); k.burst(e.x, e.y, "#ff7a45", { n: 26, speed: 340, size: 6 }); k.buzz(70); },
    tug(k, e) { k.sound("pluck", 5, .08); k.ring(e.x, e.y, 28, "#bcd0ff", 2, .3); },
    heal(k) { k.say(200, 372, "♥", "#ff8fa3", 30); },
    figure(k, e) { k.sound("chord", [3, 5, 7, 9, 12], .09, .045); for (const q of e.stars) { k.burst(q.x, q.y, "#bfe0ff", { n: 7, speed: 190, size: 4 }); k.ring(q.x, q.y, 54, "#9fd0ff", 2, .6); } k.say(200, 330, "+" + e.gain, "#ffffff", 34); k.shake(3); k.buzz(16); },
  },
  // Slide the end of the string somewhere, faster or slower, or hold it still.
  moves(s) { const list = [{ path: [[.12, 0, 0]], from: true }]; for (const to of [30, 75, 115, 150, 200, 250, 285, 325, 370]) for (const time of [.09, .2]) list.push({ path: [[time, to - s.base, 0]], from: true }); return list; },
  worth: s => s.meter * 10 + s.hearts * 12 + s.stars.reduce((sum, q) => sum + q.near * .3, 0),
  tricks: { "sway wide": (s, m) => ({ down: true, x: 200 + 180 * Math.sin(m.n / 18), y: 600 }), "sway gently": (s, m) => ({ down: true, x: 200 + 90 * Math.sin(m.n / 22), y: 600 }), "sway in time": (s, m) => ({ down: true, x: 200 + 110 * Math.sin(m.n / 35.6), y: 600 }) },
};
