// A night garden cut in half. Above, weeds ripen beside your flowers; below, their roots
// glow in the dark earth. Every kind of weed wants its own hand. A sprig wants one quick
// flick. A carrot root is rocked loose, leaning the way each joint runs. A corkscrew is
// wound out in circles. Haul at the wrong thing and you watch it redden, split and break.
// Pull one out whole and it slithers up out of the earth, the clods fly, something grows in
// the hole, and the sleepers below turn over.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, tenth } from "../kit/run.mjs";
import { disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";

const SOIL = 300, SLOTS = [72, 200, 328], BEDS = [136, 264, 368], NIGHT = 90, REACH = 140, DEG = Math.PI / 180;
const rad = a => a * DEG;

// ---- growing a root -------------------------------------------------------
function joint(s, segs, p, angle, len, str, grip) {
  const from = p < 0 ? { x: segs.x, y: SOIL + 6 } : segs.list[p];
  const x = clamp(from.x + Math.sin(angle) * len, 14, 386), y = clamp(from.y + Math.cos(angle) * len, SOIL + 20, 744);
  segs.list.push({ p, a: tenth(Math.atan2(x - from.x, y - from.y) * 10) / 10, x: tenth(x), y: tenth(y), len: Math.round(Math.hypot(x - from.x, y - from.y)), str, grip, loose: 0, strain: 0, load: 0, free: false, wrap: -1 });
  return segs.list.length - 1;
}
// A run of joints that snakes about one heading, thinner and weaker the deeper it goes.
function run(s, segs, p, head, n, len, str, grip, snake = 30) {
  let side = s.r() < .5 ? -1 : 1;
  for (let i = 0; i < n; i++, side = -side) p = joint(s, segs, p, head + side * rad(snake * s.r.in(.6, 1.35)), len * s.r.in(.85, 1.15), Math.max(.52, str - i * .075), grip * s.r.in(.85, 1.15));
  return p;
}
const KINDS = {
  // Two shallow joints and already nearly in seed.
  sprig: { life: [12, 15], build(s, g, worse) { run(s, g, -1, rad(s.r.in(-15, 15)), 3 + worse, 48, .95, .5, 34); } },
  // A corkscrew. Hauling does nothing for it; it has to be wound out the way it curls.
  screw: { life: [23, 27], build(s, g, worse) { g.curl = s.r() < .5 ? -1 : 1; let p = -1; for (let i = 0; i < 5 + worse; i++) p = joint(s, g, p, rad(i % 2 ? -52 : 52) * g.curl, 50, 1.05, .78 + worse * .2); } },
  // One long carrot of a thing: patient, straight, thick.
  tap: { life: [22, 27], build(s, g, worse) { run(s, g, -1, rad(s.r.in(-8, 8)), 6 + worse, 62, 1.15, .8 + worse * .25, 34); } },
  // Two legs. Lean for one and you strain the other.
  fork: { life: [24, 30], build(s, g, worse) { const at = run(s, g, -1, rad(s.r.in(-6, 6)), 2, 57, 1.1, .7, 20), spread = rad(s.r.in(36, 52)); run(s, g, at, -spread, 3 + worse, 57, .92, .65 + worse * .2, 18); run(s, g, at, spread, 3 + worse, 57, .92, .65 + worse * .2, 18); } },
  // Its root has gone sideways and taken a flower's bulb in its arm.
  wrap: { life: [24, 30], build(s, g, worse, bed) { const top = joint(s, g, -1, rad(s.r.in(-6, 6)), 40, 1.15, .6), from = g.list[top], bx = BEDS[bed], by = 384; const hug = joint(s, g, top, Math.atan2(bx - from.x, by - from.y), Math.hypot(bx - from.x, by - from.y), .72, .9 + worse * .2); g.list[hug].wrap = bed; run(s, g, hug, rad(s.r.in(-14, 14)), 3 + worse, 56, 1, .7, 30); } },
  // The grandmother of all weeds, three legs deep, worth the whole night.
  old: { life: [38, 42], build(s, g, worse) { const a = run(s, g, -1, 0, 2, 56, 1.25, .85, 16), lean = s.r() < .5 ? -1 : 1; run(s, g, a, rad(46) * lean, 3, 56, .95, .75 + worse * .2, 20); const b = run(s, g, a, rad(-14) * lean, 2, 56, 1.1, .8, 24); run(s, g, b, rad(-52) * lean, 3, 56, .9, .7, 18); run(s, g, b, rad(20) * lean, 3 + worse, 56, .95, .75, 26); } },
};
function sprout(s, slot, kind, worse = 0) {
  const bed = BEDS.map((x, i) => i).filter(i => !s.flowers[i].lost).sort((a, b) => Math.abs(BEDS[a] - SLOTS[slot]) - Math.abs(BEDS[b] - SLOTS[slot]))[0];
  if (kind === "wrap" && (bed == null || Math.abs(BEDS[bed] - SLOTS[slot]) > 100 || s.weeds.some(w => w.list.some(j => j.wrap === bed)))) kind = "fork";
  const k = KINDS[kind], weed = { id: ++s.made, slot, x: SLOTS[slot] + Math.round(s.r.in(-8, 8)), kind, worse, curl: 0, list: [], ripe: 0, life: s.r.in(...k.life) - worse * 3, born: s.t };
  k.build(s, weed, worse, bed); s.weeds.push(weed); s.emit("sprout", { x: weed.x, y: SOIL });
}
// What comes up next in each bed. The night brings stranger things as it deepens.
function pick(s) {
  if (s.made === 0) return "sprig";
  if (s.made === 1) return "tap";
  if (s.made === 2) return "screw";
  if (s.made === 3) return "fork";
  if (!s.elder && s.t > 52) { s.elder = true; return "old"; }
  return s.r.pick(s.t < 30 ? ["sprig", "tap", "fork", "screw"] : s.t < 60 ? ["sprig", "tap", "fork", "screw", "screw", "wrap", "wrap"] : ["sprig", "sprig", "fork", "screw", "wrap", "old"]);
}

export const fronts = w => w.list.filter(j => !j.free && (j.p < 0 || w.list[j.p].free));
const cm = segs => Math.round(segs.reduce((sum, j) => sum + j.len, 0) / 5);
const held = s => s.weeds.find(w => w.id === s.grab);

// The weed leaves the ground. Its whole shape goes with it, for the picture: how far along
// the root every joint lies, so it can be drawn threading up through its own hole.
function leave(s, w, whole, gain) {
  const kept = w.list.filter(j => whole || j.free), at = [], list = [];
  for (const j of kept) {
    const p = j.p < 0 ? -1 : kept.indexOf(w.list[j.p]), from = p < 0 ? 0 : at[p], to = from + j.len;
    at.push(to); list.push({ p, x: j.x, y: j.y, from, to });
  }
  s.flights.push({ t: s.t, x: w.x, whole, gain, kind: w.kind, curl: w.curl, long: Math.max(1, ...at), list, out: 0 });
  if (s.flights.length > 3) s.flights.shift();
  s.weeds.splice(s.weeds.indexOf(w), 1); if (s.grab === w.id) s.grab = 0;
}
function lose(s, bed, why) {
  const f = s.flowers[bed]; if (!f || f.lost) return; f.lost = true; f.at = s.t; s.hearts--;
  s.emit("torn", { x: BEDS[bed], y: SOIL - 40 });
  if (s.hearts <= 0) s.end(why);
}

// A bud pays once, a flower twice and a seed clock three times, so every weed asks whether to
// take it now or trust yourself to be back in time.
const PALE = .42, CLOCK = .7, pays = w => w.ripe < PALE ? 1 : w.ripe < CLOCK ? 2 : 3;
function win(s, w) {
  const long = cm(w.list); s.streak++;
  const mult = 1 + Math.min(4, s.streak - 1) * .25, times = pays(w), gain = Math.round((long * 2 + 10) * mult * times);
  s.score += gain; s.stop = .08;
  for (const j of w.list) j.free = true;
  leave(s, w, true, gain); s.wait[w.slot] = s.t + 1.5; s.wake = s.t;
  s.blooms.push({ x: Math.round(w.x + s.r.in(-26, 26)), kind: w.kind, t: s.t, size: tenth(.75 + Math.min(.9, long / 110)) });
  if (s.blooms.length > 14) s.blooms.shift();
  s.emit("whole", { x: w.x, y: SOIL, long, gain, times, streak: s.streak });
}
function freed(s, w, j, hearty) {
  j.free = true; j.strain = 0; j.load = 0; s.pops++; s.chain = s.t - s.lastPop < 1.1 ? s.chain + 1 : 1; s.lastPop = s.t; s.stop = .035; s.learned[w.kind] = true;
  s.emit("pop", { x: j.x, y: j.y, n: s.chain, gone: w.list.filter(q => q.free).length });
  // A hearty pull carries on into the next joint.
  if (hearty) for (const q of w.list) if (w.list[q.p] === j) q.loose = q.grip * .2;
}
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
// What the thumb itself is doing, apart from where it has got to: how fast it rises, which
// way it is winding, and each time it turns back on itself.
function hand(s, i, dt) {
  if (!i.down || i.pressed) { s.fx0 = i.x; s.fy0 = i.y; s.rise = 0; s.spin = 0; s.vx = 0; s.vy = 0; s.head = 9; s.side = 0; s.turnX = i.x; return false; }
  const vx = (i.x - s.fx0) / dt, vy = (i.y - s.fy0) / dt; s.fx0 = i.x; s.fy0 = i.y;
  const k = Math.min(1, dt * 22); s.vx += (vx - s.vx) * k; s.vy += (vy - s.vy) * k; s.rise = -s.vy;
  let turned = 0;
  if (Math.hypot(s.vx, s.vy) > 70) {
    const head = Math.atan2(s.vy, s.vx), d = s.head > 8 ? 0 : wrapAngle(head - s.head); s.head = head;
    // Doubling straight back is rocking, not winding.
    if (Math.abs(d) < 2) turned = d;
  }
  s.spin += (turned / dt - s.spin) * Math.min(1, dt * 7);
  const side = Math.sign(s.vx);
  if (Math.abs(s.vx) > 60 && side !== s.side) { const swung = Math.abs(i.x - s.turnX) > 13; s.side = side; s.turnX = i.x; return swung; }
  return false;
}

function pull(s, i, dt) {
  const w = held(s), rocked = hand(s, i, dt);
  let dx = 0, dy = 0;
  if (w && i.down) { dx = i.x - s.ax; dy = Math.min(0, i.y - s.ay); }
  // The stem has a little give, so a shaky thumb is not a yank.
  const ease = Math.min(1, dt * 16), was = Math.atan2(s.px, -s.py + .001), before = Math.hypot(s.px, s.py) / REACH;
  s.px += (dx - s.px) * ease; s.py += (dy - s.py) * ease;
  const T = Math.min(1.45, Math.hypot(s.px, s.py) / REACH), phi = Math.atan2(s.px, -s.py + .001);
  s.pullT = T; s.tension = 0;
  if (!w) return;
  // A sprig is all hair: one quick flick and it is out before it can break.
  if (w.kind === "sprig" && s.rise > 520 && i.y < s.ay - 55) { s.learned.sprig = true; s.emit("flick", { x: w.x }); return win(s, w); }
  const screw = w.kind === "screw";
  const turn = T > .12 && before > .12 ? Math.abs(phi - was) / dt : 0, jerk = Math.max(0, (T - before) / dt);
  const front = fronts(w), share = 1 + .12 * (front.length - 1);
  const wind = screw ? clamp(s.spin * w.curl, -10, 10) : 0;
  s.wind += wind * dt;
  if (screw && Math.abs(s.wind - s.clicked) > 1.3) { s.clicked = s.wind; if (front[0]) s.emit("turn", { x: front[0].x, y: front[0].y, good: wind > 0 }); }
  for (const j of w.list) if (!j.free && !front.includes(j)) { j.strain = 0; j.load = 0; }
  for (const j of front) {
    const miss = phi + j.a, across = screw ? 0 : 1 - Math.cos(miss);
    j.load = T * (screw ? 1.25 : 1 + 1.3 * across) / share;
    const over = j.load - j.str + Math.max(0, jerk - 5) * .02 * T + (screw ? 0 : Math.max(0, turn - 7) * .025 * T);
    j.strain = clamp(j.strain + (over > 0 ? over * 2.3 + .12 : -1.4) * dt, 0, 1);
    s.tension = Math.max(s.tension, j.load / j.str);
    if (screw) { if (Math.abs(wind) > .8) j.loose = Math.max(0, j.loose + wind * s.k.wind * (wind > 0 ? 1 : .6) * dt); }
    // Only an upward pull works a joint, and rocking works it many times faster than hauling.
    else if (T > .2 && -s.py > Math.hypot(s.px, s.py) * .45) {
      const firm = clamp((T - .2) / .4, 0, 1), sweet = Math.max(0, Math.cos(clamp(miss * 1.7, -Math.PI / 2, Math.PI / 2)));
      j.loose += (s.k.creep + Math.min(2.6, turn) * s.k.work) * firm * sweet * dt;
      if (rocked) { s.tocks++; if (sweet > .25) s.learned.rock = true; s.emit("rock", { x: j.x, y: j.y, good: sweet * firm, side: s.side }); }
    }
    if (j.strain >= 1) return snap(s, w, j);
    if (j.loose >= j.grip) freed(s, w, j, screw ? wind > 5 : T > .65);
  }
  if (w.list.every(j => j.free)) return win(s, w);
  s.creak -= dt;
  if (s.creak <= 0 && s.tension > .25 && !s.over) { s.creak = clamp(.3 - s.tension * .2, .07, .25); s.emit("creak", { v: s.tension, x: w.x }); }
}
function snap(s, w, j) {
  const got = Math.round(cm(w.list.filter(q => q.free)) * .5); s.score += got; s.streak = 0; s.stop = .12; s.wake = s.t;
  s.emit("snap", { x: j.x, y: j.y, got });
  const { slot, kind, worse, x } = w; leave(s, w, false, got);
  s.stumps.push({ slot, kind, x, worse: Math.min(2, worse + 1), at: s.t + 3.5, list: w.list.filter(q => !q.free).map(q => ({ x: q.x, y: q.y, p: q.p })) });
  s.wait[slot] = 1e9;
  if (j.wrap >= 0) lose(s, j.wrap, "You tore up the last flower by its bulb.");
}

export default {
  id: "root", name: "Whole Root", how: "Pull weeds out whole. A riper weed pays more, until it seeds.", material: "clay", tip: "Work a root loose, leave it, and come back when its flower pays double.", tint: "#123528",
  music: { root: -5, bpm: 76 }, bloom: .62, cover: .5, demo: 1, unseen: ["k", "flights", "made", "ax", "ay", "blooms", "learned", "fx0", "fy0", "vx", "vy", "head", "side", "turnX", "clicked"],
  tune: { work: [.55, .2, 1.5], creep: [.07, 0, .5], ripen: [1.3, .4, 2.5], wind: [.17, .06, .4] },
  begin(s) {
    Object.assign(s, { weeds: [], stumps: [], flights: [], flowers: BEDS.map(() => ({ lost: false, at: 0 })), blooms: [], learned: {}, wait: [3, 1e9, 14], wake: -9, fx0: 0, fy0: 0, vx: 0, vy: 0, rise: 0, spin: 0, wind: 0, clicked: 0, head: 9, side: 0, turnX: 0, tocks: 0, made: 0, elder: false, grab: 0, ax: 0, ay: 0, px: 0, py: 0, pullT: 0, tension: 0, creak: 0, chain: 0, lastPop: -9, pops: 0, streak: 0, hearts: 3, most: 3, meter: 1, heat: .1 });
    sprout(s, 1, "sprig");
  },
  step(s, i, dt) {
    if (i.pressed) {
      const near = s.weeds.filter(w => Math.abs(w.x - i.x) < 80).sort((a, b) => Math.abs(a.x - i.x) - Math.abs(b.x - i.x))[0];
      s.grab = near?.id ?? 0; s.ax = i.x; s.ay = i.y; s.px = s.py = 0;
      if (near) s.emit("grab", { x: near.x, y: SOIL });
    }
    if (!i.down) s.grab = 0;
    pull(s, i, dt);
    // Each joint that slips out of the hole says so, a step higher than the last.
    for (const f of s.flights) {
      if (!f.whole) continue;
      const gone = f.list.filter(j => j.to <= drawnOut(f, s.t)).length;
      while (f.out < gone) { f.out++; s.emit("slip", { x: f.x, n: f.out, of: f.list.length }); }
    }
    for (const w of [...s.weeds]) {
      w.ripe += dt * s.k.ripen / w.life * (1 + s.t / 260);
      if (w.id !== s.grab) for (const j of w.list) { j.load = 0; j.strain = Math.max(0, j.strain - dt * 1.4); }
      // A weed in your hand cannot quite let its seeds go.
      if (w.id === s.grab && w.ripe > .995) w.ripe = .995;
      if (w.ripe >= 1) {
        const bed = BEDS.map((x, n) => n).filter(n => !s.flowers[n].lost).sort((a, b) => Math.abs(BEDS[a] - w.x) - Math.abs(BEDS[b] - w.x))[0];
        s.streak = 0; s.emit("seed", { x: w.x, y: SOIL - 80, to: bed == null ? w.x : BEDS[bed] });
        s.weeds.splice(s.weeds.indexOf(w), 1); s.wait[w.slot] = s.t + 2;
        lose(s, bed, "The weeds seeded over your last flower.");
      }
    }
    for (const q of [...s.stumps]) if (s.t >= q.at) { s.stumps.splice(s.stumps.indexOf(q), 1); s.wait[q.slot] = 1e9; sprout(s, q.slot, q.kind, q.worse); }
    // The middle bed is first; the sides are dug in their turn.
    for (const slot of [1, 0, 2]) {
      if (s.t < s.wait[slot] || s.weeds.some(w => w.slot === slot)) continue;
      s.wait[slot] = 1e9; sprout(s, slot, pick(s));
    }
    s.meter = Math.max(0, 1 - s.t / NIGHT);
    if (s.t >= NIGHT && !s.over) { s.score += s.hearts * 30; s.end("Dawn came, and " + (s.hearts === 3 ? "every flower is safe." : "the garden still blooms.")); }
    s.heat = clamp(.08 + s.t / NIGHT * .45 + s.tension * .35, 0, 1);
    s.note = "";
  },
  draw(g, s, input) { paint(g, s, input); },
  fx: {
    grab(k, e) { k.sound("drop", 2, .14); k.burst(e.x, e.y, "#9fe8a0", { n: 7, speed: 80, size: 3 }); k.buzz(8); },
    creak(k, e) { const v = clamp(e.v, 0, 1.25); k.sound("pluck", Math.round(v * 14) - 4, .04 + v * .07); if (v > .9) { k.shake((v - .85) * 10); k.sound("tick", .12); k.buzz(6); } },
    // Wood knocking in the earth, one note each way, and soil shaken off the joint.
    rock(k, e) { if (e.good < .15) { k.sound("tick", .04); return; } k.sound("pluck", e.side > 0 ? 2 : -1, .08 + e.good * .08); k.sound("thud", .02 + e.good * .08); k.burst(e.x, e.y, "#8a623c", { n: 2 + Math.round(e.good * 4), speed: 90, size: 3.5, pull: 420, life: .5, dir: e.side > 0 ? -.3 : Math.PI + .3, wide: 1.4 }); k.ring(e.x, e.y, 24, "#eaffc8", 2, .22); k.buzz(7); },
    turn(k, e) { if (e.good) { k.sound("drop", 5, .1); k.ring(e.x, e.y, 26, "#eaffc8", 2, .22); k.burst(e.x, e.y, "#8a623c", { n: 3, speed: 80, size: 3, pull: 400 }); k.buzz(7); } else { k.sound("pluck", -8, .1); k.buzz(12); } },
    pop(k, e) { k.sound("string", Math.min(15, e.gone + 2), .5); k.sound("drop", Math.min(15, e.gone + 4), .12); k.ring(e.x, e.y, 30 + Math.min(20, e.n * 3), "#d6ffb0", 4); k.burst(e.x, e.y, "#c8ff9a", { n: 10, speed: 150, size: 4 }); k.burst(e.x, e.y, "#7a5a3a", { n: 6, speed: 90, size: 4, pull: 260 }); k.buzz(14); },
    flick(k, e) { k.sound("swish", .8); k.sound("snap", .3); k.burst(e.x, SOIL, "#ffffff", { n: 16, speed: 260, size: 3.5, life: .6, dir: -Math.PI / 2, wide: 1 }); },
    snap(k, e) { k.sound("bad"); k.sound("snap", 1); k.shake(12); k.flash("#ff5a2a", .24); k.burst(e.x, e.y, "#ffb070", { n: 26, speed: 300, size: 5 }); k.burst(e.x, e.y, "#d8ff9a", { n: 10, speed: 110, size: 4, pull: 500, life: 1 }); if (e.got) k.say(e.x, e.y + 10, "+" + e.got, "#ffd0b0", 16); k.buzz(60); },
    slip(k, e) { k.sound("string", 2 + e.n, .45); k.sound("swish", e.n / e.of * .6); k.burst(e.x, SOIL, "#8a623c", { n: 6, speed: 250, size: 6, dir: -Math.PI / 2, wide: 2.4, pull: 800, life: .8 }); k.buzz(8 + e.n * 2); },
    whole(k, e) {
      k.sound("gulp", 1); k.sound("thud", 1); k.sound("chord", [3, 5, 7, 10, 12, 15], .1, .07); k.shake(10 + Math.min(5, e.long / 20)); k.flash("#d8ffb8", .14);
      for (let i = 0; i < 2; i++) k.ring(e.x, e.y, 50 + i * 50, ["#f4ffd0", "#9dffb0"][i], 5 - i * 2, .3 + i * .12);
      k.burst(e.x, e.y, "#6e4a2c", { n: 34, speed: 420, size: 9, dir: -Math.PI / 2, wide: 2.3, pull: 800, life: 1 }); k.burst(e.x, e.y, "#d9ff9a", { n: 10 + Math.min(20, e.long / 3), speed: 330, size: 4, life: .9 });
      k.say(200, 140, e.long + " cm", "#f4ffd6", 30 + Math.min(14, e.long / 8)); k.say(200, 180, (e.times > 1 ? "×" + e.times + "  " : "") + "+" + e.gain, "#ffe68a", 18 + e.times * 5); if (e.times > 2) k.sound("chord", [15, 17, 19], .08, .05); k.buzz(30, 40, 60);
    },
    seed(k, e) { k.sound("swish", 1); for (let i = 0; i < 4; i++) k.burst(e.x + (e.to - e.x) * i / 3, e.y - 14 * Math.sin(i), "#f4f0ff", { n: 12, speed: 90, size: 3.5, life: 1.1 }); },
    torn(k, e) { k.sound("bad"); k.sound("thud", 1); k.shake(14); k.flash("#ff2f6a", .28); k.burst(e.x, e.y, "#ff8fc0", { n: 22, speed: 220, size: 6, pull: 240, life: 1.1 }); k.buzz(90); },
    sprout(k, e) { k.burst(e.x, e.y, "#8fdc7a", { n: 5, speed: 70, size: 3 }); },
  },
  // Take a weed and lean some way, rocking or steady; wind it; flick it; or let go.
  moves(s, input) {
    const list = [], to = (ax, ay, T, deg) => [ax + Math.sin(rad(deg)) * T * REACH, ay - Math.cos(rad(deg)) * T * REACH];
    const rock = (ax, ay, T, deg, lead) => { const path = lead ? [[0, ax, ay], [.14, ...to(ax, ay, T, deg)]] : [[.08, ...to(ax, ay, T, deg - 16)]]; let t = path.at(-1)[0]; for (let n = 0; n < 4; n++) { t += .15; path.push([t, ...to(ax, ay, T, deg + (n % 2 ? -16 : 16))]); } return { path }; };
    const circle = (ax, ay, way, lead) => { const path = lead ? [[0, ax, ay]] : [[.05, ax, ay]]; let t = path[0][0]; for (let n = 1; n <= 14; n++) { const a = Math.PI / 2 + way * n / 10 * TAU; t += .065; path.push([t, ax + Math.cos(a) * 38, ay - 38 + Math.sin(a) * 38]); } return { path }; };
    const flick = (ax, ay) => ({ path: [[0, ax, ay], [.06, ax, ay], [.16, ax, ay - 130]], lift: true });
    const w = held(s);
    if (w) {
      for (const T of [.45, .66, .86]) for (const deg of w.kind === "screw" ? [0] : [-48, -28, -8, 8, 28, 48]) list.push(rock(s.ax, s.ay, T, deg));
      for (const way of [1, -1]) list.push(circle(s.ax, s.ay, way));
      if (w.kind === "sprig") list.push(flick(s.ax, s.ay));
      const haul = (T, deg, time) => ({ path: [[0, input.x, input.y], [time, ...to(s.ax, s.ay, T, deg)]] });
      for (const deg of [-30, 0, 30]) list.push(haul(.75, deg, .3));
      list.push(haul(1.3, 0, .25), haul(.2, 0, .3), { path: [[.05, null, null]], lift: true });
    } else {
      for (const q of s.weeds) {
        for (const deg of [-32, 0, 32]) list.push(rock(q.x, SOIL, .62, deg, true));
        list.push(rock(q.x, SOIL, .45, -20, true), rock(q.x, SOIL, .45, 20, true), circle(q.x, SOIL, 1, true), circle(q.x, SOIL, -1, true), flick(q.x, SOIL));
      }
      list.push({ path: [[.3, null, null]], lift: true });
    }
    return list;
  },
  worth: s => s.hearts * 45 + s.weeds.reduce((sum, w) => sum + w.list.reduce((n, j) => n + j.len / 5 * (j.free ? 1.3 : .9 * j.loose / j.grip) - j.strain * 9, 0) - Math.pow(w.ripe, 3) * 34, 0) - s.stumps.length * 12 + (s.over ? 60 : 0),
  tricks: {
    "rock in place": (s, m) => ({ down: m.n % 400 > 8, x: SLOTS[Math.floor(m.n / 400) % 3] + (m.n % 400 < 24 ? 0 : 34 * Math.sin(m.n / 9)), y: m.n % 400 < 24 ? 420 : 320 }),
    "rock gently": (s, m) => ({ down: m.n % 600 > 8, x: SLOTS[Math.floor(m.n / 600) % 3] + (m.n % 600 < 24 ? 0 : 20 * Math.sin(m.n / 8)), y: m.n % 600 < 24 ? 420 : 345 }),
    "haul up": (s, m) => ({ down: m.n % 300 > 8, x: SLOTS[Math.floor(m.n / 300) % 3], y: m.n % 300 < 24 ? 420 : 290 }),
    "flick everything": (s, m) => ({ down: m.n % 90 > 8, x: SLOTS[Math.floor(m.n / 90) % 3], y: m.n % 90 < 30 ? 420 : Math.max(280, 420 - (m.n % 90 - 30) * 9) }),
    "circle everything": (s, m) => ({ down: m.n % 600 > 8, x: SLOTS[Math.floor(m.n / 600) % 3] + 36 * Math.sin(m.n / 12), y: 360 + 36 * Math.cos(m.n / 12) }),
  },
};

// ---- the picture ----------------------------------------------------------
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const HEAT = ["#8dffd0", "#d8ff8a", "#ffd65c", "#ff8a3d", "#ff3d3d"];
const warmth = v => HEAT[clamp(Math.floor(v * 4.2), 0, 4)];

function curve(g, a, b, bend, color, w) { g.beginPath(); g.moveTo(a.x, a.y); const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend, my = (a.y + b.y) / 2 + (b.x - a.x) * bend; g.quadraticCurveTo(mx, my, b.x, b.y); g.strokeStyle = color; g.lineWidth = w; g.lineCap = "round"; g.stroke(); }
function leaf(g, x, y, a, len, color) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -len * .36, len, 0); g.quadraticCurveTo(len * .5, len * .36, 0, 0); g.fillStyle = color; g.fill(); g.restore(); }

// Who sleeps down here. Picture only. A pull above makes them lift their heads; a strain
// makes an ear twitch.
function sleepers(g, s) {
  const age = s.t - s.wake, stir = clamp(Math.min(age * 5, (1.9 - age) * 2), 0, 1), uneasy = s.tension > .85, breath = 1 + .045 * Math.sin(s.real * 1.6), flick = uneasy ? Math.sin(s.real * 40) * 3 : 0;
  const den = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = "#0b0610"; g.fill(); glow(g, x, y + 6, rx * 1.3, "#ff9a3c", .2 + stir * .25); };
  // A fox curled with her tail over her nose.
  den(66, 676, 62, 42);
  g.save(); g.translate(66, 680); g.scale(breath, breath);
  disc(g, 4, 0, 27, "#b9582c"); g.save(); g.translate(-stir * 3, -stir * 17); g.beginPath(); g.ellipse(-18, -4, 18, 15, -.3, 0, TAU); g.fillStyle = "#d46c33"; g.fill();
  for (const [ex, ey] of [[-31, -13], [-13, -20]]) { g.beginPath(); g.moveTo(ex - 6, ey + 6); g.lineTo(ex - 1 + flick, ey - 11 - stir * 5); g.lineTo(ex + 7, ey + 3); g.fillStyle = "#d46c33"; g.fill(); }
  eyes(g, -20, -5, 13, stir ? .4 : 0, -stir, { shut: stir < .3, gap: .5, ink: "#2a0f08" }); disc(g, -31, 1, 3, "#2a0f08"); g.restore();
  g.beginPath(); g.moveTo(30, 4); g.bezierCurveTo(26, 34, -26, 30, -34, 6); g.bezierCurveTo(-14, 16, 8, 16, 30, 4); g.fillStyle = "#e07a3a"; g.fill(); disc(g, -30, 9, 7, "#f7e7d2");
  g.restore();
  // A dormouse in a walnut of a room.
  den(346, 560, 34, 27);
  g.save(); g.translate(346, 564 - stir * 8); g.scale(breath, 2 - breath); disc(g, 0, 0, 17, "#c99a62"); disc(g, -12, -13, 6.5, "#c99a62"); disc(g, -12, -13, 3.5, "#f0b9a0"); disc(g, 3, -17, 6.5, "#c99a62"); disc(g, 3, -17, 3.5, "#f0b9a0"); eyes(g, -5, -3, 12, 0, -stir, { shut: stir < .3 && !uneasy, gap: .5, ink: "#2a1a08" }); line(g, [{ x: 15, y: 6 }, { x: 8, y: 16 }, { x: -8, y: 15 }, { x: -17, y: 8 }], "#c99a62", 5); g.restore();
  if (!stir && !uneasy) for (let i = 0; i < 3; i++) { const p = (s.real * .35 + i / 3) % 1; g.globalAlpha = (1 - p) * .7; text(g, "z", 368 + p * 14, 540 - p * 34, 9 + p * 7, "#cfd8ff"); g.globalAlpha = 1; }
}

// How much of a pulled root has come up through the hole: slow while the earth still has
// it, then all at once.
const SLITHER = .48;
function drawnOut(f, t) { const p = clamp((t - f.t) / SLITHER, 0, 1); return f.long * p * (.3 + .7 * p); }
// The place a given length down the root, following the branch that ends at joint n.
function along(f, n, a) {
  let j = f.list[n];
  while (j.p >= 0 && a < j.from) j = f.list[j.p];
  const b = j.p < 0 ? { x: f.x, y: SOIL + 6 } : f.list[j.p], u = clamp((a - j.from) / Math.max(1, j.to - j.from), 0, 1);
  return { x: b.x + (j.x - b.x) * u, y: b.y + (j.y - b.y) * u };
}
function extraction(g, s, f) {
  const age = s.t - f.t, life = f.whole ? 1.8 : .7; if (age > life || !f.list.length) return;
  const up = f.whole ? drawnOut(f, s.t) : f.long * Math.min(1, age / .25), squash = Math.min(1, 165 / f.long), toss = f.whole ? clamp((age - SLITHER) / .4, 0, 1) : 0, rise = 1 - Math.pow(1 - toss, 3), lean = (200 - f.x) / 200 || .2;
  const where = (n, a) => {
    if (a > up) return along(f, n, a - up);
    // Above ground it whips like an eel.
    const d = up - a, lash = Math.sin(d * .045 - age * 26) * 16 * Math.min(1, d / 60) * (1 - toss * .7);
    return { x: f.x + lean * d * d * squash * .0016 + lash + (200 - f.x) * rise * .75, y: SOIL - d * squash * (1 - .15 * toss) - rise * 55 };
  };
  g.save(); g.globalAlpha = clamp((life - age) / .4, 0, 1); g.lineCap = g.lineJoin = "round";
  if (!f.whole) g.translate(0, -age * age * 90);
  for (const [color, wide] of [[f.whole ? "#d8ff9a55" : "#ffb07044", 22], [f.whole ? "#f6ffe0" : "#d8a074", 11], ["#ffffff66", 3]]) {
    f.list.forEach((j, n) => {
      g.beginPath();
      for (let k = 0; k <= 7; k++) { const q = where(n, j.from + (j.to - j.from) * k / 7); k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
      g.strokeStyle = color; g.lineWidth = Math.max(2, wide * (1 - .5 * j.from / f.long)); g.stroke();
    });
  }
  // Clinging hairs and crumbs, and the green top leading the way.
  f.list.forEach((j, n) => { const q = where(n, j.to); line(g, [q, { x: q.x + (n % 2 ? 13 : -13), y: q.y + 8 + 4 * Math.sin(age * 20 + n) }], "#cfe8a8aa", 1.4); disc(g, q.x + 3, q.y + 3, 3.4, "#6e4a2c"); });
  const top = where(0, 0);
  for (let i = 0; i < 5; i++) leaf(g, top.x, top.y, -Math.PI / 2 + (i - 2) * .5 + Math.sin(age * 14 + i) * .18, 42, i % 2 ? "#7fdc74" : "#63c46a");
  g.restore();
}
// Clods thrown from the hole: they tumble, land on the grass and lie there.
function clods(g, s, f) {
  const age = s.t - f.t; if (!f.whole || age > 2.2) return;
  g.globalAlpha = clamp((2.2 - age) / .5, 0, 1);
  for (let i = 0; i < 22; i++) {
    const a = Math.max(0, age - hash(i * 7 + f.x) * SLITHER * .9), vx = (hash(i * 3 + f.t) - .5) * 300, vy = 170 + hash(i * 5 + f.t) * 330, land = vy / 450;
    if (a <= 0) continue;
    const t = Math.min(a, land), x = f.x + vx * t, y = SOIL - (vy * t - 450 * t * t) + (a > land ? 3 : 0), r = 3 + hash(i + 4) * 7, turn = t * (hash(i) - .5) * 20;
    g.beginPath(); for (let k = 0; k < 5; k++) { const q = turn + k / 5 * TAU, d = r * (k % 2 ? .7 : 1); g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } g.closePath(); g.fillStyle = i % 3 ? "#5a3a2a" : "#8a623c"; g.fill();
  }
  g.globalAlpha = 1;
}
// The hole it leaves, and the empty run under it, slowly closing from the bottom.
function hole(g, s, f) {
  const age = s.t - f.t; if (!f.whole || age > 9) return;
  const open = clamp((9 - age) / 9, 0, 1), up = drawnOut(f, s.t);
  g.lineCap = "round";
  f.list.forEach((j, n) => {
    if (j.to > up + 1 && age < SLITHER) return;
    const a = along(f, n, j.from), b = { x: j.x, y: j.y }, keep = clamp(open * 1.6 - j.from / f.long * .6, 0, 1);
    if (keep <= 0) return;
    curve(g, a, b, (hash(n) - .5) * .3, "rgba(2,0,6," + (.85 * keep).toFixed(2) + ")", 13 * keep + 2);
    curve(g, a, b, (hash(n) - .5) * .3, "rgba(255,214,150," + (.14 * keep).toFixed(2) + ")", 2);
  });
  g.beginPath(); g.ellipse(f.x, SOIL + 3, 24 * clamp(open * 1.5, 0, 1), 8 * clamp(open * 1.5, 0, 1), 0, 0, TAU); g.fillStyle = "#07030c"; g.fill();
  g.globalAlpha = clamp(open * 3, 0, 1); for (const side of [-1, 1]) { g.beginPath(); g.moveTo(f.x + side * 16, SOIL + 4); g.quadraticCurveTo(f.x + side * 27, SOIL - 13, f.x + side * 44, SOIL + 4); g.fillStyle = "#6e4a2c"; g.fill(); } g.globalAlpha = 1;
}
// Where a weed came out clean, something better grows, and stays for the rest of the night.
function bloom(g, s, b) {
  const grow = clamp((s.t - b.t - .7) / 1.6, 0, 1); if (!grow) return;
  const k = b.size * (1 - Math.pow(1 - grow, 3)), sway = Math.sin(s.real * 1.2 + b.x) * 2.5 * k, x = b.x, y = SOIL - 1;
  if (b.kind === "sprig") { for (const [dx, h, r] of [[-9, 14, 7], [4, 24, 10], [15, 10, 5]]) { line(g, [{ x: x + dx * k, y }, { x: x + dx * k + sway * .3, y: y - h * k }], "#bfe9ff", 2.5 * k); glow(g, x + dx * k, y - h * k, r * 3 * k, "#6fe8ff", .6); g.beginPath(); g.ellipse(x + dx * k + sway * .3, y - h * k, r * k, r * .65 * k, 0, Math.PI, TAU); g.fillStyle = "#8ff0ff"; g.fill(); } }
  else if (b.kind === "tap") { for (let i = -3; i <= 3; i++) { const h = (46 - Math.abs(i) * 7) * k; curve(g, { x, y }, { x: x + i * 11 * k + sway, y: y - h }, -i * .05, "#4fd08a", 3 * k); for (let n = 1; n < 4; n++) leaf(g, x + (i * 11 * k + sway) * n / 4, y - h * n / 4, -Math.PI / 2 + i * .7, 9 * k, "#4fd08a"); } }
  else if (b.kind === "fork") { for (const [dx, h] of [[-13, 36], [2, 52], [16, 30]]) { curve(g, { x, y }, { x: x + dx * k + sway, y: y - h * k }, dx * .012, "#4a9a6a", 2.4); const bx = x + dx * k + sway, by = y - h * k; glow(g, bx, by + 3, 20 * k, "#8f8fff", .7); g.beginPath(); g.moveTo(bx - 7 * k, by + 10 * k); g.quadraticCurveTo(bx - 6 * k, by - 5 * k, bx, by - 3 * k); g.quadraticCurveTo(bx + 6 * k, by - 5 * k, bx + 7 * k, by + 10 * k); g.closePath(); g.fillStyle = "#aab4ff"; g.fill(); } }
  else if (b.kind === "screw") { g.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30, r = 7 * (1 - a) * k; g.lineTo(x + Math.sin(a * 19) * r + sway * a, y - a * 56 * k); } g.strokeStyle = "#ffcf6a"; g.lineWidth = 2.5; g.stroke(); glow(g, x + sway, y - 58 * k, 34 * k, "#ffb347", .85); disc(g, x + sway, y - 58 * k, 6.5 * k, "#ffe9a8"); }
  else { const h = (b.kind === "old" ? 86 : 42) * k, n = b.kind === "old" ? 14 : 8; curve(g, { x, y }, { x: x + sway, y: y - h }, .08, "#3f9a62", (b.kind === "old" ? 8 : 3.5) * k); glow(g, x + sway, y - h, 46 * k, b.kind === "old" ? "#fff0a0" : "#e8e4ff", .75); for (let i = 0; i < n; i++) leaf(g, x + sway, y - h, i / n * TAU + s.real * .12, (b.kind === "old" ? 28 : 18) * k, b.kind === "old" ? (i % 2 ? "#ffd86a" : "#fff0b0") : (i % 2 ? "#d8d4ff" : "#ffffff")); disc(g, x + sway, y - h, 5 * k, "#ffb347"); }
}
// A pale fingertip shows the hand a new weed wants, until the player has done it once.
function fingertip(g, x, y, a = 1) { g.globalAlpha = a; glow(g, x, y, 34, "#ffffff", .4); disc(g, x, y, 14, "#ffffff55"); ring(g, x, y, 14, "#ffffff", 2.5); g.globalAlpha = 1; }
function lesson(g, s, q) {
  const t = s.real, x = q.x, y = SOIL - 8;
  if (q.kind === "sprig") { const p = (t * .9) % 1, f = clamp((p - .35) / .2, 0, 1), at = y - f * f * 120; if (f > 0) line(g, [{ x, y }, { x, y: at }], "#ffffff77", 6); fingertip(g, x, at, p > .7 ? (1 - p) / .3 : 1); return; }
  if (q.kind === "screw") { const a = t * 6 * q.curl; for (let i = 7; i >= 0; i--) { const b = a - i * .28 * q.curl; if (i) disc(g, x + Math.cos(b) * 40, y - 46 + Math.sin(b) * 40, 5 - i * .45, "#ffffff88"); else fingertip(g, x + Math.cos(b) * 40, y - 46 + Math.sin(b) * 40); } return; }
  // Up, then side to side: the root below leans with it.
  const p = (t * .5) % 1, lift = clamp(p / .25, 0, 1), sway = p > .25 ? Math.sin((p - .25) * 34) * 30 : 0, at = y - lift * 74;
  line(g, [{ x, y }, { x: x + sway, y: at }], "#ffffff66", 3);
  if (p > .25) for (const side of [-1, 1]) line(g, [{ x: x + side * 44, y: at - 8 }, { x: x + side * 53, y: at }, { x: x + side * 44, y: at + 8 }], "#ffffffaa", 2.5);
  fingertip(g, x + sway, at, p > .9 ? (1 - p) * 10 : 1);
}

function paint(g, s, input) {
  const t = s.real, dawn = clamp((s.t - NIGHT * .75) / (NIGHT * .25), 0, 1);
  sky(g, s, "#070a22", "#141a48", "#3a2a63", "#5a3a6c");
  glow(g, 200, SOIL, 340, "#ff9a7a", dawn * .75); glow(g, 40, SOIL - 10, 170, "#ffd9a0", dawn);
  for (let i = 0; i < 46; i++) { g.globalAlpha = (.3 + .25 * Math.sin(t * 1.4 + i * 2.4)) * (1 - dawn * .7); disc(g, hash(i) * 400, hash(i + 50) * 210, i % 9 ? 1 : 1.8, "#dfe6ff"); } g.globalAlpha = 1;
  // The moon crosses the sky, so the night can be read without a clock.
  const night = clamp(s.t / NIGHT, 0, 1), mx = 360 - night * 320, my = 178 - Math.sin(night * Math.PI) * 66;
  glow(g, mx, my, 62, "#fff0c8", .5); disc(g, mx, my, 20, "#fff4d8"); disc(g, mx + 9, my - 6, 17, "#1b204d");
  // Far hedges.
  g.fillStyle = "#1a2350"; g.beginPath(); g.moveTo(-20, SOIL); for (let x = -20; x <= 420; x += 44) g.quadraticCurveTo(x + 22, SOIL - 66 - hash(x + 9) * 34, x + 44, SOIL - 26); g.lineTo(420, SOIL); g.fill();
  g.fillStyle = "#132b3d"; g.beginPath(); g.moveTo(-20, SOIL); for (let x = -20; x <= 420; x += 31) g.quadraticCurveTo(x + 15, SOIL - 34 - hash(x + 3) * 24, x + 31, SOIL - 10); g.lineTo(420, SOIL); g.fill();

  // The earth, with a light far underneath it.
  const earth = g.createLinearGradient(0, SOIL, 0, 760); earth.addColorStop(0, "#2a1822"); earth.addColorStop(.25, "#190d1c"); earth.addColorStop(.75, "#0d0715"); earth.addColorStop(1, "#1a0c18");
  g.fillStyle = earth; g.fillRect(-260, SOIL, 920, 760);
  glow(g, 210, 790, 270, "#ffb347", .5 + .06 * Math.sin(t)); glow(g, 210, 782, 130, "#fff0b0", .35);
  for (const [y, c, a] of [[430, "#38203066", 9], [585, "#25163466", 13], [700, "#3b201e66", 8]]) { g.beginPath(); g.moveTo(-20, y); for (let x = -20; x <= 420; x += 40) g.quadraticCurveTo(x + 20, y + (x / 40 % 2 ? a : -a), x + 40, y); g.lineWidth = 16; g.strokeStyle = c; g.stroke(); }
  for (let i = 0; i < 46; i++) { const x = hash(i + 7) * 400, y = SOIL + 22 + hash(i + 90) * 430; g.beginPath(); g.ellipse(x, y, 2 + hash(i) * 7, 1.5 + hash(i + 2) * 4, hash(i + 4) * 3, 0, TAU); g.fillStyle = i % 3 ? "#35212f" : "#4a2f36"; g.fill(); }
  // Crystals and a buried shell.
  for (const [x, y, c, n] of [[382, 708, "#7fe8ff", 0], [250, 726, "#d59bff", 1], [16, 470, "#8fffc4", 2]]) { glow(g, x, y, 34, c, .45 + .2 * Math.sin(t * 1.3 + n * 2)); for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 8 - 4, y + 8); g.lineTo(x + i * 11, y - 11 - (i ? 0 : 8)); g.lineTo(x + i * 8 + 4, y + 8); g.fillStyle = c; g.globalAlpha = .75; g.fill(); g.globalAlpha = 1; } }
  g.strokeStyle = "#c9a98066"; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .26, r = 1.5 + i * .3; g.lineTo(150 + Math.cos(a) * r, 690 + Math.sin(a) * r); } g.stroke();
  sleepers(g, s);
  for (const f of s.flights) hole(g, s, f);
  for (let i = 0; i < 8 + Math.min(22, s.blooms.length * 3); i++) { const x = (hash(i + 31) * 400 + Math.sin(t * .4 + i) * 14), y = 340 + hash(i + 17) * 390 + Math.cos(t * .5 + i * 3) * 9, on = .35 + .35 * Math.sin(t * 2 + i * 4); glow(g, x, y, 9, "#d8ff7a", on); disc(g, x, y, 1.3, "#f6ffc8"); }

  // Cracks spread from a straining stem.
  const w = held(s), T = w ? s.pullT : 0, worst = w ? s.tension : 0, shiver = worst > .75 ? Math.sin(t * 70) * (worst - .75) * 5 : 0;
  // Grass lip.
  g.fillStyle = "#1f4a39"; g.beginPath(); g.moveTo(-20, SOIL + 8); for (let x = -20; x <= 420; x += 8) g.lineTo(x, SOIL - 3 - hash(x) * 4 - (w ? Math.max(0, 1 - Math.abs(x - w.x) / 46) * T * 15 : 0)); g.lineTo(420, SOIL + 8); g.fill();
  g.strokeStyle = "#3f8a58"; g.lineWidth = 1.6; for (let i = 0; i < 90; i++) { const x = hash(i + 200) * 400, h = 5 + hash(i + 300) * 11; g.beginPath(); g.moveTo(x, SOIL - 1); g.quadraticCurveTo(x, SOIL - h * .6, x + Math.sin(t + i) * 2 + 3, SOIL - h); g.stroke(); }

  for (const b of s.blooms) bloom(g, s, b);

  // Flowers and their bulbs.
  s.flowers.forEach((f, n) => {
    const x = BEDS[n], wrapper = s.weeds.find(q => q.list.some(j => j.wrap === n && !j.free)), hug = wrapper?.list.find(j => j.wrap === n), tug = hug && wrapper === w ? hug.strain : 0;
    if (f.lost) { line(g, [{ x, y: SOIL }, { x: x + 9, y: SOIL - 18 }, { x: x + 22, y: SOIL - 8 }], "#5d5040", 3); disc(g, x + 23, SOIL - 7, 5, "#6b4a58"); return; }
    const bx = x, by = 392 - tug * 22, hx = x + Math.sin(t * 1.1 + n * 2) * 2.5, hy = SOIL - 50 - n % 2 * 9;
    curve(g, { x: bx, y: by - 14 }, { x, y: SOIL }, n % 2 ? .12 : -.12, "#3f9a6288", 2.5); curve(g, { x, y: SOIL }, { x: hx, y: hy }, .08, "#3f9a62", 3);
    leaf(g, x, SOIL - 4, -2.4, 22, "#3f9a62"); leaf(g, x, SOIL - 8, -.7, 19, "#37865a");
    glow(g, hx, hy, 40, "#ff7ac0", .65);
    for (let i = 0; i < 6; i++) leaf(g, hx, hy, i / 6 * TAU + t * .05, 16, i % 2 ? "#ff8fc8" : "#ffb3da");
    disc(g, hx, hy, 6, "#ffe27a"); eyes(g, hx, hy, 9, 0, 0, { shut: !(tug > .3 || (w && Math.abs(w.x - x) < 90 && worst > .8)), gap: .34 });
    glow(g, bx, by, 30, tug > .4 ? "#ff5a5a" : "#ff9ad0", .3 + tug * .6);
    g.beginPath(); g.moveTo(bx, by - 17); g.bezierCurveTo(bx + 19, by - 4, bx + 14, by + 13, bx, by + 13); g.bezierCurveTo(bx - 14, by + 13, bx - 19, by - 4, bx, by - 17); g.fillStyle = "#b9859d"; g.fill();
    g.strokeStyle = "#a96b85"; g.lineWidth = 1.2; for (const d of [-6, 0, 6]) { g.beginPath(); g.moveTo(bx, by - 15); g.quadraticCurveTo(bx + d * 2, by, bx + d * .6, by + 11); g.stroke(); }
    for (const d of [-7, -2, 4, 9]) line(g, [{ x: bx + d * .5, y: by + 12 }, { x: bx + d, y: by + 21 }], "#c99ab0", 1);
  });

  // Stumps wait to come back.
  for (const q of s.stumps) {
    const near = clamp(1 - (q.at - s.t) / 3.5, 0, 1);
    for (const j of q.list) curve(g, j, q.list.find(o => o !== j && Math.hypot(o.x - j.x, o.y - j.y) < 1) ?? { x: j.x, y: j.y - 24 }, .06, "#c98a5a66", 4);
    glow(g, q.x, SOIL, 20 + near * 20, "#ff9a50", near);
    disc(g, q.x, SOIL - 2, 4 + near * 3, "#8a5a3a");
  }

  // Roots.
  for (const q of [...s.weeds].sort((a, b) => (a === w) - (b === w))) {
    const mine = q === w, born = s.woke ? clamp((s.t - q.born) / .5, 0, 1) : 1;
    // What has let go rides up with your hand.
    const lx = mine ? s.px * .13 : 0, ly = mine ? s.py * .13 : 0;
    // What still holds leans a little with the hand too, less the deeper it lies, so
    // rocking is seen all the way down.
    const give = j => mine ? Math.max(0, 1 - (q.list[j].y - SOIL) / 330) : 0;
    const at = j => j < 0 ? { x: q.x + lx + (mine ? shiver : 0), y: SOIL + 6 + ly } : q.list[j].free ? { x: q.list[j].x + lx, y: q.list[j].y + ly } : { x: q.list[j].x + s.px * .11 * give(j) + (mine ? shiver * 1.5 : 0), y: q.list[j].y };
    const depth = j => { let n = 0; while (j.p >= 0) { j = q.list[j.p]; n++; } return n; };
    g.globalAlpha = born;
    for (let n = 0; n < q.list.length; n++) {
      const j = q.list[n], a = at(j.p), b = at(n), thick = Math.max(3.5, (q.kind === "old" ? 15 : q.kind === "tap" ? 13 : 10) - depth(j) * 1.25), bend = (hash(q.id * 31 + n) - .5) * .3;
      const front = !j.free && (j.p < 0 || q.list[j.p].free), stress = mine && front ? Math.max(j.load / j.str, j.strain) : 0, hue = stress > .25 ? warmth(stress) : j.free ? "#e4ffb8" : "#4fd6b0";
      curve(g, a, b, bend, hue + (j.free ? "55" : stress > .25 ? "66" : "2e"), thick + 10);
      // A corkscrew curls hard; everything else only wanders.
      const curl = q.kind === "screw" ? (n % 2 ? -.34 : .34) * q.curl : bend;
      curve(g, a, b, curl, j.free ? "#f1ffd2" : stress > .25 ? hue : front ? "#7fdfc0" : "#3f8f86", thick * (1 - (stress > .5 ? (stress - .5) * .75 : 0)));
      curve(g, a, b, curl, "#ffffff44", Math.max(1, thick * .25));
      // Near breaking it splits: white wood shows and fibres stand out of the neck.
      if (stress > .7) { const torn = clamp((stress - .7) * 2.6 + j.strain * .5, 0, 1); for (let h = 0; h < 7; h++) { const f = .55 + hash(n + h * 3) * .45, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, side = h % 2 ? 1 : -1, out = (6 + hash(h + n) * 16) * torn; line(g, [{ x, y }, { x: x + side * out * .5, y: y - out * .4 }, { x: x + side * out, y: y - out * .2 + Math.sin(t * 60 + h) * 2 }], "#fff4e0", 1.8); } curve(g, { x: a.x + (b.x - a.x) * .62, y: a.y + (b.y - a.y) * .62 }, b, curl * .4, "#fff4e0", 2 + torn * 2); }
      // Fine hairs that tear away as the joint comes loose.
      for (let h = 0; h < 3; h++) { const f = .25 + h * .25, hx = a.x + (b.x - a.x) * f, hy = a.y + (b.y - a.y) * f, side = (h + n) % 2 ? 1 : -1; if (!j.free && j.loose / j.grip < f) line(g, [{ x: hx, y: hy }, { x: hx + side * (10 + hash(n * 7 + h) * 8), y: hy + 5 }], "#6fc8ac77", 1); }
      if (j.wrap >= 0 && !j.free) { g.strokeStyle = stress > .25 ? hue : "#7fdfc0"; g.lineWidth = 3.5; for (const [ry, tilt] of [[-4, .25], [6, -.2]]) { g.beginPath(); g.ellipse(j.x, j.y + ry, 18, 7, tilt, 0, TAU); g.stroke(); } }
    }
    // The joints that hold next: a ring that fills as it loosens and reddens as it strains.
    if (born >= 1) for (const j of fronts(q)) {
      const stress = mine ? Math.max(j.load / j.str, j.strain) : 0, f = j.loose / j.grip, hue = warmth(stress), r = 11 + (mine ? Math.sin(t * 8) * 1 : 0);
      glow(g, j.x, j.y, 22 + stress * 18, hue, mine ? .5 + stress * .4 : .25);
      ring(g, j.x, j.y, r, "#ffffff30", 3);
      if (f > 0) { g.beginPath(); g.arc(j.x, j.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, f)); g.strokeStyle = "#ffffff"; g.lineWidth = 3.5; g.stroke(); }
      disc(g, j.x, j.y, 4, hue);
      // Which way this piece wants to come.
      if (mine && q.kind === "screw") for (let h = 0; h < 2; h++) { const a0 = t * 5 * q.curl + h * Math.PI, end = a0 + 1.7 * q.curl; g.beginPath(); g.arc(j.x, j.y, 21, a0, end, q.curl < 0); g.strokeStyle = "#ffffffcc"; g.lineWidth = 2.5; g.stroke(); const ex = j.x + Math.cos(end) * 21, ey = j.y + Math.sin(end) * 21, d = end + q.curl * Math.PI / 2; line(g, [{ x: ex - Math.cos(d - .7) * 7, y: ey - Math.sin(d - .7) * 7 }, { x: ex, y: ey }, { x: ex - Math.cos(d + .7) * 7, y: ey - Math.sin(d + .7) * 7 }], "#ffffffcc", 2.5); }
      else if (mine) { const ux = -Math.sin(j.a), uy = -Math.cos(j.a), k = 19 + 4 * Math.sin(t * 6); line(g, [{ x: j.x + ux * k - uy * -5 - ux * 6, y: j.y + uy * k - ux * 5 - uy * 6 }, { x: j.x + ux * k, y: j.y + uy * k }, { x: j.x + ux * k - uy * 5 - ux * 6, y: j.y + uy * k + ux * 5 - uy * 6 }], "#ffffffcc", 2.5); }
      if (j.strain > .05) { g.beginPath(); g.arc(j.x, j.y, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * j.strain); g.strokeStyle = "#ff3d3d"; g.lineWidth = 3; g.stroke(); }
      if (mine && stress > .7) for (let c = 0; c < 4; c++) { const a = c * 1.7 + j.x, len = (stress - .7) * 70; line(g, [{ x: j.x + Math.cos(a) * 12, y: j.y + Math.sin(a) * 12 }, { x: j.x + Math.cos(a + .25) * (12 + len * .6), y: j.y + Math.sin(a + .25) * (12 + len * .6) }, { x: j.x + Math.cos(a - .1) * (12 + len), y: j.y + Math.sin(a - .1) * (12 + len) }], "#ffd9a0aa", 1.4); }
    }
    g.globalAlpha = 1;

    // The weed itself, above ground, ripening.
    const tx = q.x + (mine ? s.px * .62 + shiver * 2 : Math.sin(t * 1.3 + q.id) * 3), ty = SOIL - (q.kind === "sprig" ? 34 : q.kind === "old" ? 66 : 50) * born + (mine ? s.py * .5 : 0);
    const base = at(-1), green = mine && worst > .7 ? "#c9d65a" : "#63c46a";
    curve(g, { x: base.x, y: Math.min(base.y, SOIL) }, { x: tx, y: ty }, mine ? 0 : .08, green, (q.kind === "old" ? 11 : 7) * (1 - T * (mine ? .3 : 0)));
    const lean = Math.atan2(ty - SOIL, tx - q.x) + Math.PI / 2;
    for (const [side, size] of [[-1, 1], [1, .9]]) leaf(g, q.x + (tx - q.x) * .18, SOIL + (ty - SOIL) * .18, lean + (side < 0 ? Math.PI + .35 : -.35), (q.kind === "old" ? 58 : 42) * size * born, green);
    const r = q.ripe, hx = tx + (r > .75 ? Math.sin(t * 34) * (r - .75) * 7 : 0);
    // Each kind shows what it is above ground too.
    if (q.kind === "screw") { g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * 2.4 * TAU, d = 3 + i * .55; g.lineTo(tx + Math.cos(a * q.curl) * d, ty - 4 + Math.sin(a * q.curl) * d * .8); } g.strokeStyle = "#b9f08a"; g.lineWidth = 2.5; g.stroke(); }
    if (q.kind === "sprig") for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .36 + Math.sin(t * 3 + i + q.id) * .06, ex = tx + Math.cos(a) * 25, ey = ty + Math.sin(a) * 25; line(g, [{ x: tx, y: ty }, { x: ex, y: ey }], "#dfffd099", 1.2); disc(g, ex, ey, 2, "#f4ffe8"); }
    if (r < PALE) { disc(g, hx, ty, 6 + r * 6, "#86d86e"); disc(g, hx, ty - 3, 3, "#ffe36a"); }
    else if (r < CLOCK) { glow(g, hx, ty, 24, "#ffd23a", .5); for (let i = 0; i < 10; i++) leaf(g, hx, ty, i / 10 * TAU, 13, "#ffd447"); disc(g, hx, ty, 5, "#ff9a2a"); }
    else { const pr = 11 + (r - .7) * 26; glow(g, hx, ty, pr * 2.4, r > .85 ? "#ff8a8a" : "#e8e4ff", .5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + i % 2 * .2, x = hx + Math.cos(a) * pr, y = ty + Math.sin(a) * pr; line(g, [{ x: hx, y: ty }, { x, y }], "#ffffff88", 1); disc(g, x, y, 2.2, "#ffffff"); } disc(g, hx, ty, 4, "#b9a8d8"); }
    // How long it has before it seeds.
    if (r > PALE) { const n = pays(q), y = ty - 44 - 5 * Math.abs(Math.sin(t * (n * 2))); text(g, "×" + n, hx + 1, y + 2, 14 + n * 4, "#000a"); text(g, "×" + n, hx, y, 14 + n * 4, n > 2 ? "#ffffff" : "#ffd447"); g.beginPath(); g.arc(hx, ty, 24, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - r)); g.strokeStyle = r > .8 ? "#ff6a6a" : "#ffffff77"; g.lineWidth = 2.5; g.stroke(); }
  }

  // What you have just pulled out. The night holds its breath while a whole one comes up.
  const last = s.flights.findLast(f => f.whole && s.t - f.t < 1.6);
  if (last) { g.globalAlpha = .4 * clamp(Math.min((s.t - last.t) / .12, (1.6 - s.t + last.t) / .5), 0, 1); g.fillStyle = "#05030e"; g.fillRect(-260, -260, 920, 1280); g.globalAlpha = 1; glow(g, last.x, SOIL - 40, 200, "#d8ff9a", .28 * clamp(1 - (s.t - last.t) / 1.2, 0, 1)); }
  for (const f of s.flights) { extraction(g, s, f); clods(g, s, f); }

  // Your hand on the stem: it stretches, warms, and past its limit frays and trembles.
  if (w && input.down) {
    const hue = warmth(worst), buzz = worst > .85 ? Math.sin(t * 90) * (worst - .85) * 14 : 0, ex = w.x + s.px + buzz, ey = SOIL - 46 + s.py, from = { x: w.x + s.px * .62, y: SOIL - 50 + s.py * .5 };
    line(g, [from, { x: (from.x + ex) / 2 - buzz * 2, y: (from.y + ey) / 2 }, { x: ex, y: ey }], hue, 2 + 4 * (1 - Math.min(1, T)));
    if (worst > .8) for (let i = 0; i < 6; i++) { const f = .15 + i * .14, x = from.x + (ex - from.x) * f, y = from.y + (ey - from.y) * f, out = (worst - .8) * 34 * (i % 2 ? 1 : -1); line(g, [{ x, y }, { x: x + out, y: y + 5 + Math.sin(t * 50 + i) * 3 }], "#ffd9a0", 1.6); }
    glow(g, ex, ey, 26 + T * 26, hue, .7); ring(g, ex, ey, 14, hue, 3);
  }
  // The lesson: on a weed you have not yet learned, or one you are holding and not moving.
  const idle = !s.over && s.t - s.lastPop > 1.4;
  if (w && input.down) { const unlearnt = w.kind === "screw" ? !s.learned.screw && Math.abs(s.spin) < 2 : w.kind !== "sprig" && !s.learned.rock && idle && s.tocks < 3; if (unlearnt) lesson(g, s, w); }
  else if (!s.over) { const q = s.weeds.find(q => q.kind === "screw" ? !s.learned.screw : q.kind === "sprig" ? !s.learned.sprig : !s.learned.rock); if (q) lesson(g, s, q); }
}
