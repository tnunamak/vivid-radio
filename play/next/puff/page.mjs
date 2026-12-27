// The page: a thumb or a mouse against the house, by the real rules. Restart: the button or R.
// Open with ?seed=7 for one draw, ?quiet for no sound, ?calm for no shake.
import { STEP, TAU, clamp } from "../../kit/run.mjs";
import { big as words, disc, glow, ring, rounded, text } from "../../kit/ink.mjs";
import { ladder } from "../../kit/shelf.mjs";
import { createSound } from "../../kit/sound.mjs";
import { createJuice } from "../../kit/juice.mjs";
import { noise } from "../../kit/room.mjs";
import { N, aimOf, breath, guide, measure, note, ready, spot, start, step } from "./rules.mjs";
import { LEVELS, createHouse } from "./house.mjs";
import { SKIN, createLook, drawFish, moveLook } from "./fish.mjs";
const W = 400, H = 760, ask = new URLSearchParams(location.search);
const canvas = document.querySelector("canvas"), g = canvas.getContext("2d");
let rested = 0, pace = 0, waiting = null;
let s, level, house, log, news, mine, looks, wakes, blots, bubbles, ghosts, scale = 1, left = 0, top = 0, dpr = 1, t = 0, hold = 0, ended = 0, thread, notch, path, lastMuch, seen, swing;
// What a person has already done, so a hint goes away once it has worked.
const did = { throw: 0, brake: 0, guard: 0 };

// The kit's sound on a clock of our own, so the hiss of a sliding fish can share it.
let ac = null, kit = null, hiss = null, quiet = ask.has("quiet");
const juice = createJuice({ play: (...a) => kit?.play(...a) }, { calm: ask.has("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches });
function wake() {
  if (quiet) return; if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; }
  try {
    ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: "interactive" }); ac.resume?.().catch(() => {}); kit = createSound({ context: ac }); kit.from({ material: "skin" });
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0), r = noise(5); for (let i = 0; i < d.length; i++) d[i] = r();
    const src = ac.createBufferSource(), band = ac.createBiquadFilter(), out = ac.createGain(); src.buffer = b; src.loop = true; band.type = "bandpass"; band.Q.value = .8; out.gain.value = 0; src.connect(band).connect(out).connect(ac.destination); src.start(); hiss = { band, out };
  } catch { ac = kit = hiss = null; }
}
createSound().prepare("skin");
const play = (name, ...a) => juice.sound(name, ...a), from = x => kit?.place((x / W * 2 - 1) * .8);

// A win brings the next opponent. A loss keeps the same one for a rematch.
const fixed = ask.has("level") && clamp(Math.trunc(+ask.get("level")) || 1, 1, LEVELS.length), rungs = ladder("puff", { most: LEVELS.length }), climb = () => { if (!fixed) rungs.reach(level + 1); };
const meet = to => { level = to; house = createHouse({ side: 1, seed: s.seed, level }); };
// Recording may be switched before the first tick or touch. Then the house of the other time sits down.
const settle = () => { if (s.tick || log.length || fixed) return; const to = rungs.look(); if (to && to !== level) meet(to); };
function restart() {
  const seed = ask.has("seed") && !log?.length ? +ask.get("seed") : Math.random() * 2 ** 31 | 0; s = start(seed); meet(fixed || rungs.anew()); log = []; news = []; mine = null; looks = new Map(); waiting = null; wakes = []; blots = []; bubbles = []; ghosts = []; thread = null; notch = 0; path = null; lastMuch = null; seen = {}; hold = 0; ended = 0; swing = 0; juice.clear();
}
const lookOf = f => { let l = looks.get(f.id); if (!l) looks.set(f.id, l = createLook(f)); return l; };
// The fish that waits to be thrown is only a picture until it is let go.
function waitingFish() {
  if (s.phase !== "aim") return waiting = null; const at = spot(s), id = s.throws; if (waiting?.id !== id || waiting.side !== s.turn) { waiting = { ...at, vx: 0, vy: 0, id, side: s.turn, breath: true }; looks.set(id, createLook(waiting)); looks.get(id).born = 0; } return waiting;
}

const at = e => ({ x: (e.clientX - left) / scale, y: (e.clientY - top) / scale }), send = (type, e) => { settle(); const did = { type, ...at(e) }; news.push(did); note(log, s.tick, 0, did); }; // Written down at once, for the page around this one.
canvas.addEventListener("pointerdown", e => { wake(); juice.touch = e.pointerType === "touch"; if (s.phase === "over") { if (performance.now() - ended > 450) restart(); return; } if (mine !== null) return; mine = e.pointerId; canvas.setPointerCapture(mine); send("down", e); });
canvas.addEventListener("pointermove", e => { if (e.pointerId === mine) send("move", e); });
canvas.addEventListener("pointerup", e => { if (e.pointerId === mine) { mine = null; send("up", e); } });
canvas.addEventListener("pointercancel", e => { if (e.pointerId === mine) { mine = null; send("cancel", e); } });
document.querySelector("button").onclick = () => { wake(); restart(); };
document.querySelector("#sound").onclick = () => { quiet = !quiet; if (quiet) ac?.suspend().catch(() => {}); else wake(); };
addEventListener("keydown", e => { if (e.key === "r") restart(); });
let pool = null;
function size() { dpr = Math.min(2.5, devicePixelRatio || 1); scale = Math.min(innerWidth / W, innerHeight / H); left = (innerWidth - W * scale) / 2; top = (innerHeight - H * scale) / 2; canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; pool = null; }
addEventListener("resize", size);

function bubble(x, y, vx, vy, r, life) { if (bubbles.length < 160) bubbles.push({ x, y, vx, vy, r, t: 0, life }); }
function heard(e) {
  if (e.kind === "throw") {
    const p = (e.v - N.SOFT) / (N.HARD - N.SOFT); from(e.x); play("swish", .35 + .65 * p); play("snap", .25 + .5 * p); juice.buzz(8); wakes.push({ id: e.id, side: e.side, pts: [{ x: e.x, y: e.y }], live: true });
    for (let i = 0; i < 9 + p * 10; i++) bubble(e.x + (Math.random() - .5) * 16, e.y + 14, (Math.random() - .5) * 90 - Math.sin(e.a) * 60, 40 + Math.random() * 90 * (1 + p), 1.5 + Math.random() * 3, .5 + Math.random() * .4);
    if (!e.side) { did.throw++; lastMuch = p; }
  } else if (e.kind === "puff") {
    const l = lookOf(s.fish.find(f => f.id === e.id)); l.hold = .2; l.bigv += 24; hold = Math.max(hold, .05); from(e.x); play("gulp", 1.1); play("thud", 1.15); juice.shake(e.side ? 4 : 5.5); juice.buzz(24);
    blots.push({ x: e.x, y: e.y, side: e.side, t: 0 }); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + Math.random() * .1, v = 210 + Math.random() * 50; bubble(e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 30, Math.cos(a) * v, Math.sin(a) * v, 2 + Math.random() * 3.5, .35 + Math.random() * .3); }
    if (!e.side) did[e.own ? "brake" : "guard"]++;
    if (!e.own && e.turned) { if (!e.side) juice.say(e.x, e.y - 58, "Swatted!", SKIN[e.side].line, 22); hold = .085; play("snap", 1); }
  } else if (e.kind === "bump") {
    const p = clamp(e.p / 620, 0, 1.2); if (e.p < 12) return; from(e.x); if (e.a === -1 || e.b === -1) { play("drop", 5 + Math.round(p * 5), .1 + .2 * p); play("tick", .12 + p * .2); } else play("thud", .2 + p);
    for (const id of [e.a, e.b]) if (looks.has(id)) looks.get(id).squash = Math.min(1, p * 1.6); if (p > .35) { hold = Math.max(hold, .028); juice.shake(p * 5); } juice.ring(e.x, e.y, 14 + p * 26, "#fff", 3 + p * 3, .25); for (let i = 0; i < 4 + p * 10; i++) { const a = Math.random() * TAU; bubble(e.x, e.y, Math.cos(a) * 160 * p, Math.sin(a) * 160 * p, 1.5 + Math.random() * 2.5, .4); }
  } else if (e.kind === "bank") { const p = clamp(e.p / 700, 0, 1); if (e.p < 15) return; from(e.x); play("tick", .1 + p * .3); if (p > .3) play("thud", p * .5); juice.ring(e.x, e.y, 10 + p * 22, "#cfeee6", 3, .3); }
  else if (e.kind === "lead") { play("drop", e.side ? 1 : 6, .16); swing = 1; }
  else if (e.kind === "settle") for (const w of wakes) w.live = false;
  else if (e.kind === "round" || e.kind === "over") { rested = 0; const won = !e.side; if (e.kind === "over") { ended = performance.now(); mine = null; if (won) climb(); } won ? play("chord", e.kind === "over" ? [5, 9, 12, 16, 19, 24] : [7, 12, 16], .12, .08) : e.kind === "over" ? play("end") : play("chord", [4, 2, 0], .1, .11); if (won) juice.buzz(12, 40, 12); }
  else if (e.kind === "lay") { for (const f of seen.fish ?? []) if (looks.has(f.id)) ghosts.push({ f, look: looks.get(f.id), t: 0 }); wakes = []; blots = []; thread = null; lastMuch = null; seen.laid = t; }
}

function run(dt) {
  settle(); const hands = [news, house(s)]; news = []; for (const e of hands[1]) note(log, s.tick, 1, e);
  seen.fish = s.fish; if (s.tick === 0) seen.laid = t; step(s, hands); for (const e of s.events) heard(e);
  const w = waitingFish(); let fast = 0;
  for (const f of s.fish) { const l = lookOf(f), v = Math.hypot(f.vx, f.vy); fast = Math.max(fast, v); moveLook(l, f, dt, 0, t); if (v > 170 && Math.random() < v / 2600) bubble(f.x - Math.cos(l.a) * 22, f.y - Math.sin(l.a) * 22, (Math.random() - .5) * 26, (Math.random() - .5) * 26, 1 + Math.random() * 2.4, .7); }
  if (w) { const l = looks.get(w.id), aim = aimOf(s.fingers[w.side]); if (aim) { l.a += (aim.a - Math.PI / 2 - l.a) * Math.min(1, dt * 45); const n = Math.ceil(aim.much * 9); if (n !== notch && !w.side) play("tick", .05 + aim.much * .14); notch = n; } else l.a += (-Math.PI / 2 - l.a) * dt * 10; moveLook(l, w, dt, aim ? .25 + .75 * aim.much : 0, t); }
  for (const w2 of wakes) if (w2.live) { const f = s.fish.find(q => q.id === w2.id), z = w2.pts.at(-1); if (f && Math.hypot(f.x - z.x, f.y - z.y) > 5) w2.pts.push({ x: f.x, y: f.y }); }
  if (hiss) { const v = fast / N.HARD, now = ac.currentTime, on = hold > 0 ? 0 : v; hiss.out.gain.setTargetAtTime(on > .02 ? .012 + .1 * on : 0, now, on ? .02 : .004); hiss.band.frequency.setTargetAtTime(700 + 3600 * v, now, .02); }
}

function water() {
  const c = document.createElement("canvas"), k = scale * dpr; c.width = canvas.width; c.height = canvas.height; const p = c.getContext("2d"), r = noise(77), u = () => (r() + 1) / 2; p.fillStyle = "#17343c"; p.fillRect(0, 0, c.width, c.height); p.setTransform(k, 0, 0, k, left * dpr, top * dpr);
  for (let i = 0; i < 150; i++) { const x = u() * 520 - 60, y = u() * 900 - 70, q = 14 + u() * 34; p.beginPath(); p.ellipse(x, y, q, q * (.6 + u() * .35), u() * 3, 0, TAU); p.fillStyle = ["#1d4049", "#214953", "#19383f", "#2a525a"][i % 4]; p.fill(); }
  p.save(); p.beginPath(); rounded(p, N.LEFT - 5, N.TOP - 5, N.RIGHT - N.LEFT + 10, N.BOTTOM - N.TOP + 10, 24); p.fillStyle = "#0d262d"; p.fill(); p.restore();
  p.beginPath(); rounded(p, N.LEFT, N.TOP, N.RIGHT - N.LEFT, N.BOTTOM - N.TOP, 20); p.clip(); const f = p.createLinearGradient(0, N.TOP, 0, N.BOTTOM); f.addColorStop(0, "#2c8f95"); f.addColorStop(.55, "#4fb3a9"); f.addColorStop(1, "#8accb0"); p.fillStyle = f; p.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) { const x = u() * W, y = N.TOP + u() * (N.BOTTOM - N.TOP), q = 1 + u() * 3.4; p.globalAlpha = .1 + u() * .14; disc(p, x, y, q, i % 3 ? "#e9f3cf" : "#1c5f66"); }
  // Light through the surface, in soft rounded nets, and a darker middle for depth.
  p.filter = "blur(" + 1.6 * k + "px)"; p.globalAlpha = .13; p.strokeStyle = "#f4ffe9"; p.lineWidth = 3; for (let i = 0; i < 74; i++) { const x = u() * W, y = N.TOP + u() * (N.BOTTOM - N.TOP), q = 16 + u() * 26; p.beginPath(); p.ellipse(x, y, q, q * (.5 + u() * .4), u() * 3, 0, TAU); p.stroke(); } p.filter = "none";
  p.globalAlpha = .35; p.strokeStyle = "#0d3b42"; p.lineWidth = 10; p.beginPath(); rounded(p, N.LEFT - 2, N.TOP - 2, N.RIGHT - N.LEFT + 4, N.BOTTOM - N.TOP + 4, 22); p.stroke(); return c;
}
const dashed = (pts, color, w, dash, a) => { if (pts.length < 2) return; g.save(); g.globalAlpha = a; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.setLineDash(dash); g.stroke(); g.restore(); };
function drawPearl(p, k) {
  g.save(); g.translate(p.x, p.y); g.scale(k, k); g.fillStyle = "#0a2a3055"; g.beginPath(); g.ellipse(4, 6, 12, 10, 0, 0, TAU); g.fill(); g.restore(); glow(g, p.x, p.y, 34, "#fff2c9", .5); disc(g, p.x, p.y, N.PEARL * k, "#f6efe6");
  g.save(); g.beginPath(); g.arc(p.x, p.y, N.PEARL * k, 0, TAU); g.clip(); disc(g, p.x + 3, p.y + 4, 9, "#e9c9d655"); disc(g, p.x - 3, p.y - 3, 7, "#ffffff"); disc(g, p.x - 4, p.y - 4, 2.6, "#fff"); g.restore(); ring(g, p.x, p.y, N.PEARL * k, "#7b6a74", 1.4);
}
// The thread from the pearl to whoever is closest. It swings over when the lead changes.
function drawThread(m) {
  const f = m.lead < 0 ? null : m.who[m.lead]; if (!f) return; thread ??= { x: f.x, y: f.y }; const k = 1 - Math.exp(-.35); swing *= .9; thread.x += (f.x - thread.x) * (swing > .02 ? k : 1); thread.y += (f.y - thread.y) * (swing > .02 ? k : 1);
  const p = s.pearl, x = (p.x + thread.x) / 2, y = (p.y + thread.y) / 2, dx = thread.x - p.x, dy = thread.y - p.y, d = Math.hypot(dx, dy) || 1, sag = Math.sin(t * 5) * 3 + swing * Math.sin(t * 40) * 14;
  for (const [color, w] of [["#5b3b0a88", 5], ["#ffe08a", 2.6]]) { g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(x - dy / d * sag, y + dx / d * sag, thread.x, thread.y); g.strokeStyle = color; g.lineWidth = w; g.lineCap = "round"; g.stroke(); }
  if (d < 230) { g.save(); g.globalAlpha = .8 * clamp((230 - d) / 60, 0, 1); g.setLineDash([6, 7]); g.lineDashOffset = -t * 6; ring(g, p.x, p.y, d, "#ffe08a", 2.2); g.restore(); }
}
// The board is at rest throughout an aim. Keep the line until the hand moves.
function aiming() {
  if (!waiting) return null;
  const aim = aimOf(s.fingers[waiting.side]);
  if (!aim) return null;
  if (!path || path.id !== waiting.id || path.a !== aim.a || path.v !== aim.v) {
    path = { ...aim, id: waiting.id, pts: guide(s, aim) };
  }
  return path;
}
function drawAim(aim) {
  const w = waiting; if (!w) return; const l = looks.get(w.id), c = SKIN[w.side];
  if (aim) {
    const pts = aim.pts; let run = 0; const near = [pts[0]]; for (let i = 1; i < pts.length && run < 150; i++) { run += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); near.push(pts[i]); }
    dashed(near.slice(2), "#0d3b42", 7, [1, 9 + aim.much * 10], .35); dashed(near.slice(2), "#fff", 4.5, [1, 9 + aim.much * 10], .95);
    if (!w.side) {
      const z = pts.at(-1);
      dashed(pts.slice(near.length - 1), "#fff", 3, [1, 10], .7);
      g.save();
      g.setLineDash([4, 5]);
      ring(g, z.x, z.y, N.FISH, "#fff", 2);
      g.restore();
      if (z.hit) {
        const h = z.hit, length = N.FISH + h.r;
        const beyond = d => ({ x: h.x + (h.x - z.x) * d / length, y: h.y + (h.y - z.y) * d / length });
        const leg = [beyond(h.r + 3), beyond(h.r + 37)];
        dashed(leg, "#0d3b42", 5, [], .65);
        dashed(leg, "#fff", 2.5, [], 1);
      }
    }
    g.save(); g.lineCap = "round"; g.globalAlpha = .3; g.beginPath(); g.arc(w.x, w.y, 31, Math.PI * .75, Math.PI * 2.25); g.strokeStyle = "#0d3b42"; g.lineWidth = 5; g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(w.x, w.y, 31, Math.PI * .75, Math.PI * (.75 + 1.5 * Math.max(.02, aim.much))); g.strokeStyle = c.line; g.stroke();
    if (!w.side && lastMuch !== null) { const a = Math.PI * (.75 + 1.5 * lastMuch); g.beginPath(); g.moveTo(w.x + Math.cos(a) * 27, w.y + Math.sin(a) * 27); g.lineTo(w.x + Math.cos(a) * 36, w.y + Math.sin(a) * 36); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); } g.restore();
  } else if (!w.side && !did.throw) { const k = t % 1.7 / 1.7, y = w.y - 10 - Math.min(1, k * 1.5) * 95; g.save(); g.globalAlpha = k < .7 ? .8 : Math.max(0, .8 - (k - .7) * 3.2); dashed([{ x: w.x + 44, y: w.y - 10 }, { x: w.x + 44, y }], "#fff", 5, [1, 10], g.globalAlpha); disc(g, w.x + 44, y, 13, "#ffffffcc"); ring(g, w.x + 44, y, 13 + k * 8, "#fff", 2); g.restore(); }
  drawFish(g, l, w, { t, look: aim ? null : s.pearl });
}
function drawTop() {
  for (const side of [0, 1]) {
    const x = side ? W - 14 : 14, d = side ? -1 : 1, c = SKIN[side]; text(g, side ? level + " · " + LEVELS[level - 1].name : "You", x, 24, 17, c.line, side ? "right" : "left");
    for (let i = 0; i < N.ROUNDS; i++) { const px = x + d * ((side ? 84 : 56) + i * 26); disc(g, px, 24, 9.5, "#0006"); if (i < s.score[side]) { disc(g, px, 24, 8, c.line); disc(g, px - 2, 22, 3, "#fff"); } else ring(g, px, 24, 8, "#ffffff44", 1.5); }
    const spare = s.left[side]; for (let i = 0; i < N.EACH; i++) { const px = x + d * (10 + i * 27), on = i < spare; g.save(); g.globalAlpha = on ? 1 : .22; g.translate(px, 55); g.fillStyle = on ? c.body : "#fff"; g.beginPath(); g.ellipse(0, 0, 9, 7.5, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-d * 7, 0); g.lineTo(-d * 14, -5); g.lineTo(-d * 14, 5); g.fill(); disc(g, d * 4, -2, 1.8, "#14202e"); g.restore(); }
  }
}
function say() {
  if (s.phase === "over") return "";
  const again = s.last === s.turn, name = LEVELS[level - 1].name;
  if (s.phase === "aim") {
    if (s.turn) {
      if (s.lead < 0) return "Closest to the pearl wins";
      return again ? name + " throws again" : "You lead. " + name + " throws";
    }
    if (!did.throw) return "Drag toward the pearl, let go";
    if (again && s.fish.some(f => !f.side && f.breath)) return "Throw again. You kept a puff";
    return again ? "Still farther. Throw again" : "Your throw";
  }
  if (s.phase === "slide") {
    const latest = breath(s, 0);
    if (s.fish.some(f => !f.side && f !== latest && ready(s, f))) return "Tap a ringed fish to puff";
    if (latest && ready(s, latest)) return !s.last ? (did.brake < 2 ? "Tap to stop or shove" : "") : did.guard < 3 ? "Tap when it comes close" : "";
  }
  return "";
}
function draw() {
  pool ??= water(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(pool, 0, 0); const [jx, jy] = juice.offset(), k = scale * dpr; g.setTransform(k, 0, 0, k, (left + jx * scale) * dpr, (top + jy * scale) * dpr);
  const m = measure(s), over = s.phase === "shown" || s.phase === "over";
  for (const w of wakes) dashed(w.pts, SKIN[w.side].line, 3, [], over ? .5 : .2); for (const b of blots) { g.save(); g.globalAlpha = over ? .6 : .22; g.setLineDash([2, 7]); ring(g, b.x, b.y, N.RING, SKIN[b.side].line, 2.5); g.restore(); }
  for (const b of blots) if (b.t < .3) { const e = 1 - (1 - b.t / .3) ** 3; g.save(); g.globalAlpha = 1 - b.t / .3; ring(g, b.x, b.y, 20 + (N.RING - 20) * e, "#fff", 9 * (1 - b.t / .3) + 1); g.restore(); }
  // Show which saved breaths cross the planned throw. As the shot arrives,
  // the full ring lights only while a tap will actually shove a fish.
  const aim = aiming();
  if (!over) for (const f of s.fish) {
    if (!f.breath) continue;
    const inside = o => o !== f && Math.hypot(o.x - f.x, o.y - f.y) < N.RING;
    const pass = !s.turn && aim?.pts.some(inside);
    const close = s.phase === "slide" && s.fish.some(inside);
    const brake = !f.side && s.phase === "slide" && (f.vx || f.vy) &&
      ready(s, f) && inside(s.pearl);
    const active = f === breath(s, f.side) && (s.phase !== "slide" || ready(s, f));
    const r = active || close || brake || pass || lookOf(f).swell > .15 ? N.RING : 23;
    g.save();
    g.globalAlpha = close ? .24 : .08;
    disc(g, f.x, f.y, r, SKIN[f.side].line);
    g.globalAlpha = close || pass ? 1 : active && s.phase === "aim" ? .5 : .8;
    ring(g, f.x, f.y, r, SKIN[f.side].line, close || brake || pass ? 4 : 2);
    if (brake) ring(g, f.x, f.y, r - 4, "#fff", 2);
    if (!f.side && (close || pass)) ring(g, f.x, f.y, 21, "#fff", 2.5);
    g.restore();
  }
  drawThread(m); for (const o of ghosts) { g.save(); g.globalAlpha = Math.max(0, 1 - o.t / .3); drawFish(g, o.look, o.f, { t }); g.restore(); }
  const arrive = clamp((t - (seen.laid ?? 0)) / .3, 0, 1); drawPearl(s.pearl, .2 + .8 * (1 - (1 - arrive) ** 3) + (arrive < 1 ? Math.sin(arrive * Math.PI) * .5 : 0));
  const slider = s.fish.reduce((a, f) => Math.hypot(f.vx, f.vy) > Math.hypot(a?.vx ?? 0, a?.vy ?? 0) ? f : a, null), order = [...s.fish].sort((a, b) => lookOf(b).big - lookOf(a).big);
  for (const f of order) drawFish(g, lookOf(f), f, { t, look: slider && slider !== f ? slider : s.pearl });
  drawAim(aim); for (const b of bubbles) { g.globalAlpha = Math.min(1, (1 - b.t / b.life) * 1.6) * .8; ring(g, b.x, b.y, b.r, "#eafff8", 1.4); } g.globalAlpha = 1; juice.draw(g); drawTop();
  const line = say(); if (line) { const quick = s.phase === "slide"; text(g, line, W / 2, 729 + 1.5, quick ? 21 : 18, "#0008"); text(g, line, W / 2, 729, quick ? 21 : 18, "#fff"); }
  if (over && (rested += pace) > .3) {
    const f = m.who[1 - m.lead]; if (f) dashed([s.pearl, f], "#fff", 2, [3, 6], .6); const by = Math.abs(m.best[0] - m.best[1]) / (N.FISH * 2), why = !Number.isFinite(by) ? "" : by < .15 ? "by a whisker" : by < .95 ? "by " + Math.round(by * 100) + "% of a fish" : by < 1.1 ? "by a whole fish" : "by " + by.toFixed(1) + " fish", won = m.lead === 0, all = s.phase === "over", y = s.pearl.y > 330 ? 170 : 560;
    const name = LEVELS[level - 1].name;
    words(g, all ? (won ? "You win" : name + " wins") : won ? "Your round" : name + " wins the round", W / 2, y, all ? 50 : 38, SKIN[m.lead].line, 9, "#0d2b33e6"); words(g, why + (all ? "   " + s.score.join(" to ") : ""), W / 2, y + 42, 20, "#fff", 6, "#0d2b33e6"); if (all) words(g, won && level < LEVELS.length ? "Touch to meet " + LEVELS[level].name : "Touch to play again", W / 2, 722, 19, "#fff", 6, "#0d2b33e6");
  }
}
// Stretch only a fast approach with a live choice. At 700 units/s there would otherwise
// be just two frames between entering a ring and impact. Only the page clock changes.
function lean() {
  if (s.phase !== "slide") { for (const l of looks.values()) l.swell = 0; return 1; }
  let pace = 1;
  for (const f of s.fish) {
    if (f.side || !f.breath) continue;
    let swell = 0;
    for (const o of [s.pearl, ...s.fish]) {
      if (o === f) continue;
      const x = o.x - f.x, y = o.y - f.y, vx = o.vx - f.vx, vy = o.vy - f.vy;
      const speed = Math.hypot(vx, vy), d = Math.hypot(x, y);
      if (speed < 115 || d > 115 || x * vx + y * vy >= 0) continue;
      if (Math.abs(x * vy - y * vx) > N.RING * speed) continue;
      const near = clamp((115 - d) / 50, 0, 1);
      swell = Math.max(swell, near);
      pace = Math.min(pace, 1 - near * (1 - Math.max(.18, 115 / speed)));
    }
    looks.get(f.id).swell = swell;
  }
  return pace;
}
let before = 0, owed = 0;
function frame(now) {
  requestAnimationFrame(frame); // First, so that one bad picture is only one.
  let dt = Math.min((now - before) / 1000, 1 / 12); before = now; t += dt; pace = dt; if (hold > 0) { hold -= dt; if (hiss) hiss.out.gain.setTargetAtTime(0, ac.currentTime, .004); for (const l of looks.values()) if (l.hold > 0) l.big = Math.min(1, l.big + dt * 22); } else { owed = Math.min(owed + dt * lean(), 1 / 12); while (owed >= STEP) { owed -= STEP; run(STEP); if (hold > 0) { owed = 0; break; } } }
  for (const b of bubbles) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.exp(-4 * dt); b.vx *= d; b.vy *= d; } bubbles = bubbles.filter(b => b.t < b.life); for (const b of blots) b.t += dt; for (const o of ghosts) o.t += dt; ghosts = ghosts.filter(o => o.t < .3);
  juice.step(dt); draw();
}
size(); restart(); requestAnimationFrame(now => { before = now; frame(now); });
// For whoever looks at the page from outside: the match as it stands, and its log.
globalThis.puff = { get s() { return s; }, get log() { return { seed: s.seed, log, ticks: s.tick }; } };
// For the page around this one, which records the match: ../desk.mjs.
globalThis.playing = { get s() { return s; }, get log() { return log; }, get level() { return level; }, sound: { ready: wake, heard: () => ac ? [ac.state, ac.currentTime] : ["none", 0] }, get muted() { return quiet; } };
