// You are a small light in a deep sea, and getting eaten is how you win. Meet a bigger mouth
// nose first and you go down whole and become the thing that swallowed you. You keep wearing
// it: each skin is a rule that pays, a life, and a place in a line of five where the oldest
// falls off. So every mouth is a question. Is it the skin you need, or only the nearest one?
// Swallows pay catch times luck, so what is worth having depends on what you already wear.
// Points raise the moon. The way out through it is a choice between two different seas.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, text } from "../kit/ink.mjs";

// The world is measured in screen pixels round your own body, which sits still at HOME and
// is always the same size. Growing is everything else shrinking.
const HOME = { x: 200, y: 430 }, R = 20, G = 1.65, PULL = 1.4, ROOM = 5;
export const KINDS = [
  { name: "Glimmer" },
  { name: "Lanternfish", rule: "richer snacks" },
  { name: "Angler", rule: "snacks swim to you" },
  { name: "Moray", rule: "richer dodges" },
  { name: "Manta", rule: "richer dead-straight" },
  { name: "Whale", rule: "richer for each other kind" },
];
export const SEAS = [
  { name: "Open water", rule: "" },
  { name: "The feast", rule: "twice the snacks, faster mouths" },
  { name: "Giants", rule: "only giants, and they count double" },
  { name: "The storm", rule: "they charge in pairs, dodges count double" },
  { name: "The dark", rule: "light burns fast, every catch doubled" },
  { name: "The family", rule: "only two kinds live here" },
];
// How far forward the mouth is, in radii, and how wide it can gape.
const SNOUT = [1, 1.35, 1.05, 1.25, .95, 1.55], GAPE = [.6, .6, 1, .65, .85, .95];
const SKINS = [
  ["#0e6d6a", "#7dffe0", "#eafffb"], ["#12456e", "#4fd8ff", "#d6f6ff"], ["#5a2a12", "#ffab4a", "#fff0c2"],
  ["#4a1350", "#ff6fd8", "#ffd9f4"], ["#27186a", "#9a86ff", "#e3dcff"], ["#123f2c", "#6fe08a", "#dcffe4"],
];
const wrap = a => a - TAU * Math.floor((a + Math.PI) / TAU);
const turn = (from, to, most) => from + clamp(wrap(to - from), -most, most);
const away = q => q.x < -10 || q.x > 410 || q.y < 92 || q.y > 770; // off the edge of the screen
const radius = (s, up) => R * Math.pow(G, up);
const skin = (s, kind) => SKINS[kind];
const kindOf = s => s.skins.length ? s.skins.at(-1).kind : 0;
// The longer you stay in one sea, the faster your light goes and the harder they charge.
const tide = s => { const q = Math.max(0, s.st - s.k.swell) / 45; return s.k.tide * q * (1 + q); };
// What this sea must be paid before the moon comes up. It grows faster than habit does.
export const price = depth => Math.round([110, 300, 800, 2400, 7000, 20000][Math.min(depth, 5)] * Math.pow(2.4, Math.max(0, depth - 5)));

// A giant counts twice, and a skin next to its own kind counts three times.
export const weigh = skins => skins.map((q, i) => (q.jump > 1 ? 2 : 1) * (skins[i - 1]?.kind === q.kind || skins[i + 1]?.kind === q.kind ? 3 : 1));
export function powers(skins) {
  const n = [0, 0, 0, 0, 0, 0]; weigh(skins).forEach((w, i) => { n[skins[i].kind] += w; }); return n;
}
// What going down whole would pay now, for some snacks eaten and some charges dodged.
export function purse(skins, snacks, dodges, sea) {
  const n = powers(skins), storm = sea === 3 ? 2 : 1, others = [1, 2, 3, 4].filter(k => n[k]).length;
  return { catch: (4 + snacks * (2 + n[1] * 2)) * (sea === 4 ? 2 : 1), luck: 1 + dodges * (1 + n[3] * 1.5) * storm + n[5] * others * .5, straight: 1.5 + n[4] * .5 };
}

// What some skins earn in a usual swallow in a sea, as a power of e, and what you would be
// wearing after one more mouth.
export function earns(skins, sea) { const n = powers(skins), p = purse(skins, 7 + Math.min(3, n[2] * .6), 1, sea); return Math.log(p.catch * p.luck * (1 + (p.straight - 1) * .5)); }
const after = (s, c) => [...s.skins, { kind: c.kind, jump: c.up }].slice(-ROOM);

// Is a mouth and my own nose pointing at each other? The first one takes you however you come.
export function lined(s, c) {
  const cone = c.up > 1 ? s.k.cone * .75 : s.k.cone;
  return !s.swallows || Math.abs(wrap(s.h - c.h - Math.PI)) < cone;
}
const mouthOf = (s, c) => { const r = radius(s, c.up), at = r * SNOUT[c.kind] * .82; return { x: c.x + Math.cos(c.h) * at, y: c.y + Math.sin(c.h) * at, r }; };

function born(s, up, dist, around, facing, kind) {
  const x = Math.cos(around) * dist, y = Math.sin(around) * dist * 1.25;
  s.cs.push({ id: s.ids++, up, kind: kind ?? (up > 0 ? s.r.pick(s.deck) : s.r.int(3)), x: tenth(x), y: tenth(y), h: facing ?? Math.atan2(-y, -x) + s.r.in(-.9, .9), state: "swim", at: 0, cool: s.r.in(0, .6), ph: tenth(s.r() * 6), sense: s.r.in(.85, 1.15), bend: s.r.in(-.4, .4) });
}
// Keeps the water stocked: crumbs to eat, and mouths of different kinds to choose from.
function stock(s) {
  const count = up => s.cs.reduce((n, c) => n + (c.up === up), 0), more = s.sea === 1 ? 2 : 1, near = s.sea === 2 ? 0 : 3, giants = s.sea === 2 ? 3 : 1;
  for (const [up, n, lo, hi] of [[-1, 9 * more, 240, 420], [1, near, s.k.near, s.k.near + 160], [2, s.swallows ? giants : 0, 540, 660]]) if (count(up) < n) {
    // Two mouths of one kind are not a choice, so a new one is a kind not already here.
    const here = s.cs.filter(c => c.up > 0).map(c => c.kind), fresh = s.deck.filter(k => !here.includes(k));
    born(s, up, s.r.in(lo, hi), s.r() * TAU, undefined, up > 0 && fresh.length ? s.r.pick(fresh) : undefined);
  }
}

function shift(s, dx, dy) {
  for (const c of s.cs) { c.x += dx; c.y += dy; }
  for (const m of s.moons) { m.x += dx; m.y += dy; }
  s.ox += dx; s.oy += dy;
}
// Everything round you shrinks by some sizes, or grows back when a skin is lost.
function rescale(s, jump) {
  const scale = Math.pow(G, -jump);
  for (const q of s.cs) { q.x *= scale; q.y *= scale; q.up -= jump; if (q.up > 0) { q.state = "rest"; q.at = 0; } }
  // What is too small to see, or too big to fit, is let go.
  s.cs = s.cs.filter(q => q.up >= -2 && q.up <= 2 && q.up !== 0);
}
// Down it goes. You are that creature now, where it was, facing as it faced.
function swallow(s, c) {
  const jump = c.up, from = { x: c.x, y: c.y }, off = Math.abs(wrap(s.h - c.h - Math.PI)), old = kindOf(s), pay = purse(s.skins, s.snacks, s.dodges, s.sea);
  s.cs = s.cs.filter(q => q !== c); shift(s, -from.x, -from.y); rescale(s, jump);
  s.skins.push({ kind: c.kind, jump }); const lost = s.skins.length > ROOM ? s.skins.shift() : null;
  s.h = c.h; s.was = { x: from.x, y: from.y, jump, z: Math.pow(G, jump), kind: old, eaten: true }; s.sw = 0; s.safe = 1.6; s.glow = 1; s.bites = 0;
  // Nose to nose, dead straight: the one for a steady hand.
  const straight = s.swallows > 0 && off < .2, gain = Math.round(pay.catch * pay.luck * (straight ? pay.straight : 1));
  s.score += gain; s.got += gain; s.swallows++; s.snacks = s.dodges = 0; s.stop = .16; s.rate = .3;
  // Whatever it had been chasing scatters: a shoal to feed on, for as long as you dare.
  const a0 = s.r() * TAU; for (let i = 0; i < (s.sea === 1 ? 14 : 8); i++) born(s, -1, s.r.in(90, 230), a0 + s.r.in(-1.1, 1.1));
  const w = weigh(s.skins).at(-1);
  s.emit("gulp", { x: HOME.x + from.x, y: HOME.y + from.y, gain, jump, straight, big: gain > price(s.depth) * .3, pair: s.skins.at(-2)?.kind === c.kind, w, catch: pay.catch, luck: pay.luck, deep: s.skins.length, sea: s.sea, lost: lost ? lost.kind : 0 });
  if (!s.moons.length && s.got >= price(s.depth)) rise(s);
}
// The moon comes up twice over: two ways out, to two different seas.
function rise(s) {
  const laws = [1, 2, 3, 4, 5].filter(n => n !== s.sea), a = s.r.in(-2.2, -.9);
  for (const side of [-1, 1]) { const law = laws.splice(s.r.int(laws.length), 1)[0], q = a + side * .75; s.moons.push({ law, x: tenth(Math.cos(q) * 560), y: tenth(Math.sin(q) * 560) }); }
  s.emit("rise");
}
function moonrise(s, moon) {
  const gain = Math.round(price(s.depth) / 4); s.score += gain; s.depth++; s.sea = moon.law; s.cs = []; s.moons = []; s.glow = 1; s.safe = 1.5; s.sw = 0; s.st = 0; s.got = 0; s.snacks = s.dodges = 0;
  const all = [1, 2, 3, 4, 5]; s.deck = s.sea === 5 ? [all.splice(s.r.int(5), 1)[0], all.splice(s.r.int(4), 1)[0]] : all;
  s.was = { x: 0, y: 0, jump: 2, z: Math.pow(G, 3), moon: true }; s.stop = .3; s.rate = .25; s.emit("moon", { gain, sea: s.depth });
}
// A bite, or the dark, takes the skin you are wearing. With none left it takes you.
function peel(s, why, dark) {
  if (dark) s.faded++; else s.bitten++;
  const gone = s.skins.pop(); s.safe = 3; s.bites = 0; s.snacks = s.dodges = 0; s.stop = .14; s.glow = dark ? .5 : Math.max(.4, s.glow);
  if (!gone) { if (s.spare) { s.spare = false; s.emit("spared"); } else { s.glow = dark ? 0 : s.glow; s.end(why); } return; }
  rescale(s, -gone.jump); s.sw = 0; s.was = { x: 0, y: 0, jump: -gone.jump, z: Math.pow(G, -gone.jump), kind: gone.kind };
  s.emit("peel", { skin: gone.kind, dark });
}

function swim(s, c, dt, hunters) {
  const r = radius(s, c.up), d = Math.hypot(c.x, c.y), at = Math.atan2(-c.y, -c.x), pace = Math.min(1.7, 1 + s.depth * .07 + tide(s) * .1) + (s.sea === 1 ? .15 : 0);
  let v = 24;
  c.at += dt; c.cool -= dt; c.ph += dt * (c.state === "lunge" ? 14 : 4);
  if (c.up > 0 && !s.swallows) {
    // The very first mouth has only one idea, and is faster than you. Running shows you why not to.
    if (c === s.cs.find(q => q.up > 0)) { c.h = turn(c.h, at, dt * 5); v = 90 + Math.min(190, c.at * 60); if (d < 150) c.state = "lunge"; } else v = 20;
  } else if (c.up > 0) {
    if (c.state === "swim") {
      // It drifts across your water and only goes for what is in front of its nose.
      c.h = turn(c.h, at + c.bend * 2, dt * (d > 250 ? 1.1 : .25)); v = d > 300 ? 80 : 26;
      const sees = (95 + r * 1.9) * c.sense;
      if (c.cool <= 0 && s.safe <= 0 && d < sees && Math.abs(wrap(at - c.h)) < 1.9 && hunters < (s.sea === 3 ? 2 : s.depth > 3 ? 2 : 1)) { c.state = "notice"; c.at = 0; s.emit("notice", { x: HOME.x + c.x, y: HOME.y + c.y, big: c.up > 1 }); }
    } else if (c.state === "notice") {
      // It takes aim, then commits, and that last moment is when to move.
      if (c.at < s.k.warn - .15) c.h = turn(c.h, at, dt * 4.2); v = -10;
      if (c.at >= s.k.warn) { c.state = "lunge"; c.at = 0; s.emit("lunge", { x: HOME.x + c.x, y: HOME.y + c.y }); }
    } else if (c.state === "lunge") {
      // A charge can hardly steer, so a step to the side beats it.
      c.h = turn(c.h, at, dt * s.k.home); v = s.k.lunge * pace * (c.up > 1 ? 1.12 : 1) * clamp(c.at * 7, .3, 1);
      if (c.at > .9) { c.state = "rest"; c.at = 0; }
    } else { v = 34; c.h += dt * .5 * (c.bend > 0 ? 1 : -1); if (c.at > 1.5) { c.state = "swim"; c.at = 0; c.cool = 2; } }
  } else {
    const lure = s.lure, pulled = lure && d < 100 + lure * 22, scared = !lure && d < 90;
    c.h = turn(c.h, pulled ? at : scared ? at + Math.PI : c.h + Math.sin(c.ph * .5 + c.id), dt * (pulled || scared ? 5 : 1)); v = pulled ? 45 + lure * 9 : scared ? 66 : 18;
  }
  c.x += Math.cos(c.h) * v * dt; c.y += Math.sin(c.h) * v * dt;
}

function meet(s, c) {
  const r = radius(s, c.up), d = Math.hypot(c.x, c.y);
  if (c.up < 0) {
    if (d > R + r * .7) return false;
    s.bites = s.t - s.bit < 1.4 ? s.bites + 1 : 1; s.bit = s.t; s.snacks++; s.glow = Math.min(1, s.glow + s.k.crumb);
    s.emit("snack", { x: HOME.x + c.x, y: HOME.y + c.y, n: s.bites, color: skin(s, c.kind)[1] }); c.gone = true; return false;
  }
  const m = mouthOf(s, c), near = Math.hypot(m.x, m.y);
  if (near < R * .9 + r * .42 && s.sw > 1.2) {
    // The front half only: nobody is swallowed by a tail.
    const front = Math.abs(wrap(Math.atan2(-c.y, -c.x) - c.h)) < 1.25;
    if ((front || !s.swallows) && lined(s, c)) { swallow(s, c); return true; }
    if (front && c.state === "lunge" && s.safe <= 0 && near < R * .55 + r * .32) {
      const a = Math.atan2(m.y, m.x), x = HOME.x + Math.cos(a) * 14, y = HOME.y + Math.sin(a) * 14;
      shift(s, Math.cos(a) * 46, Math.sin(a) * 46); s.h = c.h + 1.2 * Math.sign(wrap(s.h - c.h) || 1); s.emit("chew", { x, y });
      peel(s, "Chewed from the side with no skin left to lose."); return true;
    }
  }
  // Slipping past a charging mouth is luck, and luck multiplies the next swallow.
  if (s.swallows && c.state === "lunge" && !c.missed && s.safe <= 0 && d < R + r * 1.6 && c.at > .2 && Math.abs(wrap(Math.atan2(-c.y, -c.x) - c.h)) > 1.5) { c.missed = true; s.slipped++; if (s.dodges < 6) s.dodges++; s.emit("miss", { x: HOME.x, y: HOME.y, n: s.dodges }); }
  if (c.state !== "lunge") c.missed = false;
  // Bodies are soft and push each other aside.
  const soft = R * .6 + r * .5;
  if (d < soft && d > .1) { c.x += c.x / d * (soft - d) * .2; c.y += c.y / d * (soft - d) * .2; }
  return false;
}

const unseen = (q, r) => q.x < -r || q.x > 400 + r || q.y < -r - 20 || q.y > 780 + r;
const at = (s, c) => ({ x: HOME.x + c.x, y: HOME.y + c.y });

let pool = null, painted = "";
function water(s, deep) {
  const stamp = deep[0] + (s.real * 10 | 0) + ":" + (s.ox * .1 | 0);
  if (!pool) { pool = document.createElement("canvas"); pool.width = 115; pool.height = 205; }
  if (stamp === painted) return pool;
  painted = stamp;
  const g = pool.getContext("2d"); g.setTransform(.25, 0, 0, .25, 7.5, 7.5); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  const sea = g.createLinearGradient(0, 0, 0, 760); sea.addColorStop(0, deep[2]); sea.addColorStop(.5, deep[1]); sea.addColorStop(1, deep[0]);
  g.fillStyle = sea; g.fillRect(-30, -30, 460, 820);
  // Light from very far above.
  g.globalCompositeOperation = "lighter"; g.globalAlpha = .13;
  const ray = g.createLinearGradient(0, 0, 0, 640); ray.addColorStop(0, "#2c7fb8"); ray.addColorStop(1, "rgba(20,70,110,0)"); g.fillStyle = ray;
  for (let i = 0; i < 4; i++) { const x = 40 + i * 118 + Math.sin(s.real * .23 + i * 2) * 40 + (s.ox * .03) % 60; g.beginPath(); g.moveTo(x - 14, -20); g.lineTo(x + 18, -20); g.lineTo(x + 130, 700); g.lineTo(x + 30, 700); g.closePath(); g.fill(); }
  return pool;
}
// Every creature is drawn facing right, at any size.
function body(g, sp, r, ph, [deep, rim, light], a = 1) {
  const wag = Math.sin(ph);
  // Small bodies are plain: nobody sees their shading, and each blend costs a phone.
  let flank = deep; if (r > 14) { flank = g.createLinearGradient(0, -r, 0, r); flank.addColorStop(0, rim); flank.addColorStop(.42, deep); flank.addColorStop(.8, deep); flank.addColorStop(1, rim); }
  g.lineJoin = g.lineCap = "round"; g.fillStyle = flank; g.strokeStyle = rim; g.lineWidth = Math.max(1.2, r * .065);
  const paint = () => { g.fill(); g.stroke(); };
  const lamp = (x, y, q) => { glow(g, x, y, q * 4, rim, .7 * a); disc(g, x, y, q, light); };
  const eye = (x, y, q) => { glow(g, x, y, q * 3, light, .6 * a); disc(g, x, y, q, light); disc(g, x + q * .25, y, q * .55, "#07101f"); };
  if (sp === 0) {
    for (const side of [-1, 0, 1]) { g.beginPath(); g.moveTo(-r * .5, side * r * .3); g.quadraticCurveTo(-r * 1.4, side * r * .7 + wag * r * .4, -r * (2.3 - Math.abs(side) * .4), side * r * .5 - wag * r * .35); g.stroke(); }
    g.beginPath(); g.moveTo(r * 1.05, 0); g.bezierCurveTo(r, -r, -r * .4, -r * .95, -r * .9, 0); g.bezierCurveTo(-r * .4, r * .95, r, r, r * 1.05, 0); paint();
    eye(r * .42, -r * .28, r * .2);
  } else if (sp === 1) {
    g.beginPath(); g.moveTo(-r * 1.1, 0); g.lineTo(-r * 1.95, -r * .7 + wag * r * .3); g.quadraticCurveTo(-r * 1.55, wag * r * .25, -r * 1.95, r * .7 + wag * r * .3); g.closePath(); paint();
    g.beginPath(); g.moveTo(-r * .2, -r * .55); g.quadraticCurveTo(-r * .5, -r * 1.15, -r * .9, -r * .95); g.lineTo(-r * .75, -r * .4); g.closePath(); paint();
    g.beginPath(); g.moveTo(r * 1.4, 0); g.bezierCurveTo(r * .9, -r * .9, -r * .6, -r * .72, -r * 1.2, 0); g.bezierCurveTo(-r * .6, r * .72, r * .9, r * .9, r * 1.4, 0); paint();
    for (let i = 0; i < 5; i++) lamp(r * (.5 - i * .34), r * (.3 - i * i * .012), r * .085);
    eye(r * .72, -r * .25, r * .22);
  } else if (sp === 2) {
    g.beginPath(); g.moveTo(-r * .8, -r * .2); g.lineTo(-r * 1.65, -r * .65 + wag * r * .3); g.lineTo(-r * 1.5, r * .6 + wag * r * .3); g.lineTo(-r * .8, r * .25); g.closePath(); paint();
    g.beginPath(); g.ellipse(0, 0, r * 1.05, r * .95, 0, 0, TAU); paint();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-r * (.75 - i * .3), -r * (.66 + i * .09)); g.lineTo(-r * (.95 - i * .3), -r * (1.05 + i * .06)); g.stroke(); }
    g.beginPath(); g.moveTo(r * .2, -r * .9); g.quadraticCurveTo(r * 1.1, -r * 1.85, r * 1.55, -r * 1.05 + wag * r * .15); g.stroke(); lamp(r * 1.55, -r * 1.05 + wag * r * .15, r * .19);
    eye(r * .3, -r * .48, r * .2);
  } else if (sp === 3) {
    const spine = Array.from({ length: 12 }, (_, i) => ({ x: r * (.8 - i * .42), y: Math.sin(ph - i * .65) * r * .5 * Math.min(1, i / 4), w: r * (.66 - i * .048) }));
    g.beginPath(); spine.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p.x, p.y - p.w)); for (let i = 11; i >= 0; i--) g.lineTo(spine[i].x, spine[i].y + spine[i].w); g.closePath(); paint();
    g.beginPath(); g.ellipse(r * .65, 0, r * .72, r * .66, 0, 0, TAU); paint();
    for (let i = 1; i < 11; i++) lamp(spine[i].x, spine[i].y, r * (.13 - i * .008));
    eye(r * .8, -r * .3, r * .17);
  } else if (sp === 4) {
    const flap = 1 + wag * .14;
    g.beginPath(); g.moveTo(-r * .8, 0); g.lineTo(-r * 3, wag * r * .5); g.stroke();
    g.beginPath(); g.moveTo(r * .95, -r * .45); g.quadraticCurveTo(r * .35, -r * 1.2 * flap, -r * .75, -r * 2.05 * flap); g.quadraticCurveTo(-r * .45, -r * .8, -r * 1.15, 0); g.quadraticCurveTo(-r * .45, r * .8, -r * .75, r * 2.05 * flap); g.quadraticCurveTo(r * .35, r * 1.2 * flap, r * .95, r * .45); g.closePath(); paint();
    for (const side of [-1, 1]) { for (let i = 1; i < 4; i++) lamp(r * (.45 - i * .32), side * r * i * .42 * flap, r * .075); g.beginPath(); g.moveTo(r * .9, side * r * .45); g.quadraticCurveTo(r * 1.55, side * r * .55, r * 1.45, side * r * .2); g.stroke(); eye(r * .6, side * r * .55, r * .13); }
  } else {
    g.beginPath(); g.moveTo(-r * 1.9, 0); g.quadraticCurveTo(-r * 2.3, -r * .15 + wag * r * .2, -r * 2.85, -r * .8 + wag * r * .3); g.quadraticCurveTo(-r * 2.45, wag * r * .25, -r * 2.85, r * .8 + wag * r * .3); g.quadraticCurveTo(-r * 2.3, r * .15 + wag * r * .2, -r * 1.9, 0); paint();
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(r * .35, side * r * .75); g.quadraticCurveTo(-r * .1, side * r * (1.85 + wag * .12), -r * .95, side * r * (1.65 + wag * .2)); g.quadraticCurveTo(-r * .35, side * r * 1.1, -r * .35, side * r * .8); g.closePath(); paint(); }
    g.beginPath(); g.moveTo(r * 1.6, 0); g.bezierCurveTo(r * 1.55, -r * 1.25, -r * .5, -r * 1.05, -r * 2, 0); g.bezierCurveTo(-r * .5, r * 1.05, r * 1.55, r * 1.25, r * 1.6, 0); paint();
    for (let i = 0; i < 26; i++) { const x = r * (1.1 - (i * .618 % 1) * 2.4), y = r * ((i * .377 % 1) - .5) * 1.1 * (x < -r * .6 ? .5 : 1); disc(g, x, y, r * (i % 6 ? .02 : .042), light); }
    for (const y of [-.22, 0, .22]) { g.beginPath(); g.moveTo(r * 1.3, r * y * 1.6); g.quadraticCurveTo(r * .5, r * y * 2.2, -r * .4, r * y * 1.4); g.globalAlpha *= .5; g.stroke(); g.globalAlpha /= .5; }
    eye(r * .75, -r * .68, r * .13);
  }
}
// The one thing that must be read at a glance: a throat that opens, and burns gold when
// your line is true.
function maw(g, sp, r, open, lit) {
  const tip = r * SNOUT[sp], wide = r * GAPE[sp] * (.16 + open * .72), back = tip - r * (.6 + open * .35);
  g.beginPath(); g.moveTo(back, 0); g.quadraticCurveTo(tip - r * .4, -wide, tip + r * .08, -wide); g.quadraticCurveTo(tip - r * .14, 0, tip + r * .08, wide); g.quadraticCurveTo(tip - r * .4, wide, back, 0); g.closePath();
  g.fillStyle = lit ? "#ffcf3d" : "#3a0616"; g.fill(); g.strokeStyle = lit ? "#fff6c9" : "#ff5470"; g.lineWidth = Math.max(1.5, r * .08); g.stroke();
  if (lit) { glow(g, tip - r * .2, 0, r * (1.1 + open), "#ffd23c", .9); disc(g, tip - r * .3, 0, wide * .38, "#fff8d8"); }
  if (open > .25 && r > 14) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const x = tip - r * (.08 + i * .2), y = side * wide * (.93 - i * .13); g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * .1, y - side * r * .2 * open); g.lineTo(x - r * .17, y - side * r * .01); g.closePath(); g.fillStyle = lit ? "#fffdf0" : "#e8f4ff"; g.fill(); }
}
function creature(g, x, y, h, sp, r, ph, colors, open = null, lit = false, a = 1) {
  const m = g.getTransform(), sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f, far = r * 3.4 * Math.hypot(m.a, m.b);
  if (sx < -far || sy < -far || sx > g.canvas.width + far || sy > g.canvas.height + far) return;
  g.save(); g.translate(x, y); g.rotate(h); g.globalAlpha *= a;
  if (Math.cos(h) < 0) g.scale(1, -1);
  body(g, sp, r, ph, colors, a); if (open != null) maw(g, sp, r, open, lit);
  g.restore();
}

// Along the bottom: the skins you wear, oldest first, and what a swallow would pay. The moon
// beside them fills as this sea is paid.
function wardrobe(g, s) {
  if (!s.swallows) return;
  const w = weigh(s.skins), y = 716, full = s.skins.length === ROOM;
  for (let i = 0; i < ROOM; i++) {
    const x = 40 + i * 46, q = s.skins[i]; ring(g, x, y, 19, q ? SKINS[q.kind][1] + (full && !i ? "50" : "cc") : "#ffffff22", 1.5); if (!q) continue;
    if (s.skins[i + 1]?.kind === q.kind) line(g, [{ x: x + 19, y }, { x: x + 27, y }], "#ffe27a", 5);
    creature(g, x + (q.kind > 2 ? 4 : 0), y, 0, q.kind, q.kind === 4 ? 7.5 : q.kind === 5 || q.kind === 3 ? 7 : 9, s.real * 3, SKINS[q.kind], null, false, full && !i ? .45 : 1);
    if (w[i] > 1) text(g, "×" + w[i], x + 13, y - 19, 13, "#ffe27a");
  }
  const pay = purse(s.skins, s.snacks, s.dodges, s.sea), luck = Math.round(pay.luck * 10) / 10;
  text(g, String(pay.catch), 306, y, 21, "#ffffff", "right"); text(g, "×" + luck, 311, y, 21, luck > 1 ? "#ffe27a" : "#ffffff70", "left");
  const part = clamp(s.got / price(s.depth), 0, 1), mx = 374, r = 14; disc(g, mx, y, r, "#22314f"); if (part >= 1) glow(g, mx, y, 34, "#ffe9a0", .8);
  g.save(); g.beginPath(); g.arc(mx, y, r, 0, TAU); g.clip(); g.fillStyle = "#fff1c0"; g.fillRect(mx - r, y + r - 2 * r * part, 2 * r, 2 * r); g.restore(); ring(g, mx, y, r, "#fff1c0a0", 1.5);
}

export default {
  id: "swallow", name: "Swallow Me", how: "Swim to your finger. Get eaten, nose first.", material: "water", tip: "Two skins of one kind side by side count triple. Wait for the one you need.", tint: "#06283f",
  music: { root: -5, bpm: 84 }, bloom: .75, cover: .5, demo: 1, taught: true, unseen: ["k", "ox", "oy", "ids", "was"],
  tune: { drain: [.06, .02, .16], crumb: [.05, .01, .1], near: [340, 260, 600], swell: [25, 10, 80], cone: [.58, .35, 1.3], warn: [.55, .3, 1], lunge: [260, 160, 380], home: [.4, .1, 1], tide: [1, 0, 3] },
  begin(s) {
    Object.assign(s, { skins: [], depth: 0, sea: 0, deck: [1, 2, 3, 4, 5], h: -Math.PI / 2, v: 0, cs: [], moons: [], ids: 1, glow: 1, meter: 1, spare: true, safe: 0, sw: 9, st: 0, got: 0, was: null, ox: 0, oy: 0, bites: 0, bit: -9, snacks: 0, dodges: 0, swallows: 0, bitten: 0, faded: 0, slipped: 0, lure: 0, low: false, heat: .15, note: "" });
    // The first mouth comes straight down to meet you, and will not be refused.
    born(s, 1, 250, -Math.PI / 2, Math.PI / 2, 1);
    for (let i = 0; i < 9; i++) born(s, -1, s.r.in(70, 300), s.r() * TAU);
  },
  step(s, i, dt) {
    const real = dt / s.rate;
    s.sw += real; s.st += dt; s.safe -= dt; s.lure = Math.min(6, powers(s.skins)[2]);
    s.rate = s.sw < .25 && !(s.was && s.was.jump < 0) ? .3 : Math.min(1, s.rate + real * 1.5);
    if (i.pressed) s.emit("touch", { x: i.x, y: i.y });
    let want = 46;
    if (i.down) {
      const dx = i.x - HOME.x, dy = i.y - HOME.y, far = Math.hypot(dx, dy);
      if (far > 8) { s.h = wrap(turn(s.h, Math.atan2(dy, dx), dt * 6.2)); want = 50 + 100 * clamp((far - 8) / 60, 0, 1); } else want = 20;
    }
    s.v = mix(s.v, want, Math.min(1, dt * 7));
    shift(s, -Math.cos(s.h) * s.v * dt, -Math.sin(s.h) * s.v * dt);
    let hunters = s.cs.reduce((n, c) => n + (c.up > 0 && (c.state === "notice" || c.state === "lunge")), 0);
    for (const c of s.cs) { const was = c.state; swim(s, c, dt, hunters); if (was === "swim" && c.state === "notice") hunters++; }
    for (const c of s.cs) if (!c.gone && !s.over && meet(s, c)) break;
    s.cs = s.cs.filter(c => !c.gone && (Math.abs(c.x) < 700 && Math.abs(c.y) < 860));
    for (const m of s.moons) {
      const d = Math.hypot(m.x, m.y);
      // A moon waits, and never lets you lose it.
      if (d > 620) { m.x *= 620 / d; m.y *= 620 / d; }
      if (d < 80 && s.sw > .6) { moonrise(s, m); break; }
    }
    stock(s);
    // Until something has eaten you once there is no hurry at all.
    if (s.sw > 1 && s.swallows) s.glow -= dt * s.k.drain * (1 + s.depth * .1 + tide(s)) * (s.sea === 4 ? 1.5 : 1);
    if (s.glow < .28 && !s.low) { s.low = true; s.emit("faint"); } else if (s.glow > .4) s.low = false;
    if (s.glow <= 0 && !s.over) peel(s, "Your light went out before anything ate you.", true);
    s.meter = s.glow; s.note = s.depth ? SEAS[s.sea].name : "";
    s.heat = clamp(.15 + s.skins.length * .1 + s.depth * .12 + (hunters ? .15 : 0), 0, 1);
  },
  draw(g, s) {
    const deep = [["#020a1a", "#04182e", "#062a44"], ["#030a20", "#0a1540", "#122363"], ["#0a0718", "#1b0f36", "#2b1850"]][s.depth % 3];
    // The water and its light are all soft, so they are painted small, a few times a second,
    // and stretched. A full screen of gradients every frame is what a phone cannot afford.
    g.imageSmoothingEnabled = true; g.drawImage(water(s, deep), -30, -30, 460, 820);
    // Something vast, a long way down, that you are not yet big enough to matter to.
    const roam = (v, span) => ((v % span) + span) % span - span / 2;
    {
      const vx = 200 + roam(s.ox * .07 + s.real * 11, 1100), vy = 250 + roam(s.oy * .07 + 90, 900);
      const lean = .18 + Math.sin(s.real * .1) * .15;
      glow(g, vx, vy, 330, "#1d5f8f", .3); creature(g, vx, vy, lean, s.depth % 2 ? 4 : 5, 150, s.real * .9, ["#01040c", "#123456", "#4f8fc4"], null, false, .78);
    }
    for (let i = 0; i < 6; i++) {
      const x = roam(i * 233 + s.ox * .14 + Math.sin(s.real * .3 + i) * 20, 560) + 200, y = roam(i * 171 + s.oy * .14 - s.real * 9, 900) + 380, q = 9 + i % 3 * 6, pulse = 1 + Math.sin(s.real * 2.2 + i) * .16, col = ["#4fd8ff", "#b48cff", "#52ffc6"][i % 3];
      glow(g, x, y, q * 3.4, col, .16); g.globalAlpha = .26; g.strokeStyle = col; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, q * pulse, q * .75 / pulse, 0, Math.PI, TAU); g.closePath(); g.stroke();
      for (let n = -1; n <= 1; n++) { g.beginPath(); g.moveTo(x + n * q * .5, y); g.quadraticCurveTo(x + n * q * .9 + Math.sin(s.real * 2 + i + n) * 6, y + q, x + n * q * .5, y + q * 2.1); g.stroke(); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 70; i++) {
      const layer = i % 3 + 1, x = roam(i * 137.5 + s.ox * layer * .25, 460) + 200, y = roam(i * 91.7 + s.oy * layer * .25 + s.real * 4 * layer, 800) + 380;
      g.globalAlpha = .12 + layer * .09; disc(g, x, y, layer * .55, "#a9d8ff");
    }
    g.globalAlpha = 1;
    // The pull back: everything shrinks toward you.
    const p = clamp(s.sw / PULL, 0, 1), ease = p < .3 ? 0 : 1 - Math.pow(1 - (p - .3) / .7, 3), was = s.was;
    // The camera leans in for the meal, then lets go of everything.
    const punch = was?.eaten ? 1 + .55 * Math.sin(clamp(s.sw / .66, 0, 1) * Math.PI) : 1, z = (was ? Math.exp(Math.log(was.z) * (1 - ease)) : 1) * punch, glide = was ? Math.pow((1 - clamp(s.sw / .34, 0, 1)), 2) : 0;
    g.save(); g.translate(HOME.x + (was?.x ?? 0) * glide, HOME.y + (was?.y ?? 0) * glide); g.scale(z, z); g.translate(-HOME.x, -HOME.y);
    for (const moon of s.moons) {
      const m = at(s, moon); if (Math.hypot(moon.x, moon.y) > 700) continue;
      glow(g, m.x, m.y, 270, "#9fc4ff", .42); glow(g, m.x, m.y, 150, "#fff0c0", .55);
      const disc0 = g.createRadialGradient(m.x - 22, m.y - 24, 8, m.x, m.y, 92); disc0.addColorStop(0, "#fffdf0"); disc0.addColorStop(.7, "#f3e3ac"); disc0.addColorStop(1, "#c9b97e");
      // The moon lies on the water in slices that never hold still.
      for (let i = -10; i <= 10; i++) { const y = i * 9, half = Math.sqrt(Math.max(0, 1 - Math.pow(y / 94, 2))) * 104 * (1 + .14 * Math.sin(i * 2.3 + s.real * 3.1)), wob = Math.sin(s.real * 2.6 + i * .9) * (3 + Math.abs(i) * 1.2); if (half < 4) continue; g.fillStyle = disc0; g.save(); g.translate(wob, 0); g.beginPath(); g.ellipse(m.x, m.y + y, half, 3.9, 0, 0, TAU); g.fill(); g.restore(); }
      g.globalAlpha = .34; for (const [x, y, q] of [[-30, -22, 17], [26, 14, 23], [-12, 40, 11], [34, -36, 9]]) disc(g, m.x + x + Math.sin(s.real * 2.6 + y / 10) * 5, m.y + y, q, "#a8925a"); g.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { const q = (s.real * .4 + i / 3) % 1; g.globalAlpha = (1 - q) * .55; g.beginPath(); g.ellipse(m.x, m.y, 100 + q * 100, 100 + q * 100, 0, 0, TAU); g.strokeStyle = "#ffeeb8"; g.lineWidth = 2; g.stroke(); } g.globalAlpha = 1;
    }
    for (const c of s.cs) if (c.up < 0) { const q = at(s, c), r = radius(s, c.up), col = SKINS[c.kind]; if (z === 1 && unseen(q, 45)) continue; glow(g, q.x, q.y, r * 3.4, col[1], .42); creature(g, q.x, q.y, c.h, 0, Math.max(3, r * .85), c.ph * 2, col); }
    const hunters = s.cs.filter(c => c.up > 0).sort((a, b) => b.up - a.up);
    for (const c of hunters) {
      const q = at(s, c), r = radius(s, c.up), col = SKINS[c.kind], m = mouthOf(s, c); if (z === 1 && unseen(q, r * 3.2)) continue;
      const good = lined(s, c), d = Math.hypot(c.x, c.y);
      const awake = c.state === "notice" || c.state === "lunge", close = clamp((300 - d) / 130, 0, 1);
      // The way in, shown as a beam out of the mouth.
      if (close > 0 && c.state !== "rest" || awake) {
        const cone = c.up > 1 ? s.k.cone * .75 : s.k.cone, far = 62 + r * 1.1 + (c.state === "lunge" ? 60 : 0), mx = HOME.x + m.x, my = HOME.y + m.y, shade = g.createRadialGradient(mx, my, 0, mx, my, far), tone = good ? "255,214,70" : awake ? "255,70,100" : "130,190,255";
        shade.addColorStop(0, "rgba(" + tone + "," + (good ? .55 : awake ? .42 : .2) + ")"); shade.addColorStop(1, "rgba(" + tone + ",0)");
        g.save(); g.globalAlpha = awake ? 1 : close; g.globalCompositeOperation = "lighter"; g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, far, c.h - cone * .7, c.h + cone * .7); g.closePath(); g.fillStyle = shade; g.fill(); g.restore();
      }
      glow(g, q.x, q.y, r * 2.8, awake ? "#ff3b6a" : col[1], awake ? .5 : .24);
      const open = c.state === "lunge" ? 1 : c.state === "notice" ? .35 + .5 * clamp(c.at / s.k.warn, 0, 1) : c.state === "rest" ? .15 : .2 + (good && d < 190 ? .55 : 0);
      creature(g, q.x, q.y, c.h, c.kind, r, c.ph, col, open, good && d < 280 && c.state !== "rest");
      if (c.state === "notice") {
        const t = clamp(c.at / s.k.warn, 0, 1);
        ring(g, q.x, q.y, r * (3 - 1.7 * t), "#ff4d74", 2 + t * 3);
        const bx = clamp(q.x, 26, 374), by = clamp(q.y - r - 24, 108, 730); glow(g, bx, by, 26, "#ff3b6a", .9); text(g, "!", bx, by, 30 + 8 * (1 - t), "#fff");
      }
    }
    // You. Your own light is what is left of you.
    {
      const me = kindOf(s), col = SKINS[me], beat = 1 + Math.sin(s.real * (s.glow < .28 ? 14 : 3)) * (s.glow < .28 ? .18 : .05), blink = s.safe > 0 && s.sw > 1 && s.tick % 16 < 8;
      const eating = was?.eaten && s.sw < .62;
      if (!eating) glow(g, HOME.x, HOME.y, (40 + 110 * s.glow) * beat, col[1], .2 + .35 * s.glow); if (!eating) ring(g, HOME.x, HOME.y, (30 + 44 * s.glow) * beat, col[1] + "40", 1.5);
      // Where your nose points.
      for (let n = 1; !eating && n <= 4; n++) { g.globalAlpha = .75 - n * .15; disc(g, HOME.x + Math.cos(s.h) * (R * SNOUT[me] + 5 + n * 11), HOME.y + Math.sin(s.h) * (R * SNOUT[me] + 5 + n * 11), 3.4 - n * .5, "#ffffff"); }
      g.globalAlpha = 1;
            // The meal, seen from outside: everything else dims, the mouth closes over the little
      // light you were, it slides down inside, and the whole great body catches fire.
      if (eating) {
        const dim = .68 * (1 - clamp((s.sw - .38) / .24, 0, 1)); g.fillStyle = "rgba(0,2,10," + dim + ")"; g.fillRect(HOME.x - 700, HOME.y - 900, 1400, 1800);
        const down = clamp((s.sw - .03) / .27, 0, 1), lit = clamp((s.sw - .28) / .1, 0, 1), swell = 1 + .2 * Math.sin(clamp((s.sw - .28) / .3, 0, 1) * Math.PI);
        const fire = col, old = SKINS[was.kind], nose = R * SNOUT[me];
        glow(g, HOME.x, HOME.y, R * (3 + 4 * lit), "#ffb020", (.1 + .5 * lit) * (1 - clamp((s.sw - .42) / .2, 0, 1)));
        creature(g, HOME.x, HOME.y, s.h, me, R * swell, s.real * 5, lit > .5 && s.sw < .46 ? ["#b86a08", "#ffe27a", "#ffffff"] : fire, 1 - clamp((s.sw - .1) / .18, 0, 1), false, .7);
        const sx = -was.x / was.z, sy = -was.y / was.z, mx = Math.cos(s.h) * nose * .8, my = Math.sin(s.h) * nose * .8, early = clamp(down / .4, 0, 1), late = clamp((down - .4) / .6, 0, 1);
        const x = HOME.x + mix(mix(sx, mx, early), 0, late), y = HOME.y + mix(mix(sy, my, early), 0, late), size = R / was.z * (1 - .45 * late);
        if (lit < 1) { glow(g, x, y, size * 3, "#ffffff", .65); creature(g, x, y, Math.atan2(my - sy, mx - sx) || s.h + Math.PI, was.kind, size, s.real * 14, [old[1], "#ffffff", "#ffffff"]); }
      } else creature(g, HOME.x, HOME.y, s.h, me, R, s.real * (4 + s.v / 14), [col[1], "#ffffff", "#ffffff"], null, false, blink ? .35 : 1);
    }
    // What each mouth would make you. This is the choice, so it is written beside it.
    if (s.sw > PULL) for (const c of hunters) {
      const q = at(s, c); if (away(q)) continue;
      const r = radius(s, c.up), x = clamp(q.x, 100, 300), y = clamp(q.y + r + 20, 118, 640), twin = kindOf(s) === c.kind && s.skins.length;
      if (!s.swallows) continue;
      g.globalAlpha = clamp((360 - Math.hypot(c.x, c.y)) / 120, 0, 1); text(g, KINDS[c.kind].rule, x, y, 14, SKINS[c.kind][1]);
      const count = (c.up > 1 ? 2 : 1) * (twin ? 3 : 1); if (count > 1) text(g, "counts ×" + count + (twin ? " · a pair" : ""), x, y + 17, 13, "#ffe27a"); g.globalAlpha = 1;
    }
    for (const moon of s.moons) { const q = at(s, moon); if (away(q)) continue; const x = clamp(q.x, 142, 258); text(g, SEAS[moon.law].name, x, q.y - 128, 20, "#fff6d0"); text(g, SEAS[moon.law].rule, x, q.y - 107, 13, "#dfe9ff"); }
    g.restore();
    // The moon swallows the whole sea: it closes round you as a ring of light and draws shut.
    if (was?.moon && s.sw < 1.5) {
      const q = clamp(s.sw / 1.5, 0, 1), big = 520 * Math.pow(1 - q, 2) + 24, fade = 1 - Math.pow(q, 3);
      const hole = g.createRadialGradient(HOME.x, HOME.y, big * .55, HOME.x, HOME.y, big + 90);
      hole.addColorStop(0, "rgba(255,246,200,0)"); hole.addColorStop(.35, "rgba(255,240,180," + .95 * fade + ")"); hole.addColorStop(.6, "rgba(190,170,110," + .6 * fade + ")"); hole.addColorStop(1, "rgba(2,6,20," + .92 * fade + ")");
      g.fillStyle = hole; g.fillRect(-60, -60, 520, 880);
      for (let i = 0; i < 24; i++) { const a = i * 2.4 + s.sw * 2, d = big + 8 + (i % 5) * 7; glow(g, HOME.x + Math.cos(a) * d, HOME.y + Math.sin(a) * d, 12, "#fff6c8", fade); }
    }
    if (was && (was.eaten || was.moon) && s.sw > .18 && s.sw < 2.4) {
      const q = s.sw - .18, a = clamp(Math.min(q * 8, (2.2 - q) * 3), 0, 1), me = kindOf(s), sea = SEAS[s.sea];
      g.globalAlpha = a; const y = 176;
      text(g, was.moon ? sea.name : "you are the " + KINDS[me].name, 200, y, 24, "#fff6d0");
      const rule = was.moon ? s.sea === 5 ? "only " + s.deck.map(k => KINDS[k].name).join(" and ") : sea.rule : KINDS[me].rule, w = was.moon ? 1 : weigh(s.skins).at(-1);
      text(g, rule + (w > 1 ? " · counts ×" + w : ""), 200, y + 28, 16, was.moon ? "#dfe9ff" : SKINS[me][1]);
      g.globalAlpha = 1;
    }
    if (!s.swallows && s.woke) text(g, "Let it eat you", 200, 250, 26, "#fff6d0");
    wardrobe(g, s);
    // What is coming from off the edge of the screen.
    const marks = hunters.map(c => ({ ...at(s, c), big: c.up > 1, col: SKINS[c.kind][1] })).concat(s.moons.map(m => ({ ...at(s, m), big: true, col: "#fff1c0", name: SEAS[m.law].name })));
    for (const q of marks) {
      if (!away(q)) continue;
      const x = clamp(q.x, 13, 387), y = clamp(q.y, 104, 746), a = Math.atan2(q.y - y, q.x - x), size = q.big ? 11 : 6;
      glow(g, x, y, size * 3, q.col, .7); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(size, 0); g.lineTo(-size * .7, -size * .8); g.lineTo(-size * .7, size * .8); g.closePath(); g.fillStyle = q.col; g.fill(); g.restore();
      if (q.name) text(g, q.name, clamp(x - Math.cos(a) * 30, 60, 340), clamp(y - Math.sin(a) * 26, 122, 640), 15, "#fff1c0");
    }
    // The dark closes in as your light runs low.
    const dark = clamp(1 - s.glow / .55, 0, 1);
    if (dark > 0) { const shade = g.createRadialGradient(HOME.x, HOME.y, 90, HOME.x, HOME.y, 460 - 190 * dark); shade.addColorStop(0, "rgba(0,0,6,0)"); shade.addColorStop(1, "rgba(0,0,6," + (.9 * dark) + ")"); g.fillStyle = shade; g.fillRect(-40, 0, 480, 800); }
  },
  fx: {
    touch(k, e) { k.ring(e.x, e.y, 30, "#bff4ff", 2, .4); k.sound("tick", .05); },
    snack(k, e) { k.sound("note", 4 + (e.n - 1) % 8, .13, .2); k.burst(e.x, e.y, e.color, { n: 7, speed: 110, size: 3.2 }); k.ring(HOME.x, HOME.y, 30, e.color, 2, .25); },
    notice(k, e) { k.sound("drop", e.big ? -6 : -3, .22); k.buzz(12); },
    lunge(k) { k.sound("swish", .9); },
    miss(k, e) { k.sound("swish", .4); k.sound("note", 7 + e.n * 2, .1, .3); k.say(HOME.x + 62, HOME.y - 30, "dodged", "#ffe27a", 17); },
    chew(k, e) { k.sound("bad"); k.sound("snap", 1); k.shake(14); k.flash("#ff2452", .38); k.burst(e.x, e.y, "#ff6a86", { n: 30, speed: 300, size: 5 }); k.buzz(60, 40, 60); },
    peel(k, e) { k.sound("snap", 1); if (e.dark) k.flash("#000010", .5); k.burst(HOME.x, HOME.y, SKINS[e.skin][1], { n: 34, speed: 260, size: 5, life: .9 }); k.say(HOME.x, HOME.y - 54, KINDS[e.skin].name + " lost", "#ff8da3", 22); },
    spared(k) { k.sound("bad"); k.shake(8); k.say(HOME.x, HOME.y - 54, "last chance", "#ff8da3", 24); },
    rise(k) { k.sound("chord", [0, 7, 12, 16], .14, .08); k.say(HOME.x, 612, "two moons are up: choose a sea", "#fff1c0", 19); },
    gulp(k, e) {
      const low = e.deep + e.sea;
      k.sound("gulp", 1); k.sound("thud", 1); k.sound("chord", [low, low + 2, low + 4, low + 5, low + 7, low + 9], .075, .075);
      if (e.pair) k.sound("chord", [low + 10, low + 12, low + 14, low + 16], .11, .06);
      if (e.straight) { k.sound("note", low + 12, .3, .7); k.ring(HOME.x, HOME.y, 150, "#ffffff", 3, .5); k.say(HOME.x, HOME.y + 104, "dead straight", "#ffffff", 18); }
      k.shake(e.big ? 14 : 8); k.flash("#ffdf80", .14);
      k.burst(HOME.x, HOME.y, "#ffe27a", { n: 18, speed: 520, size: 3.5, life: .7 });
      k.ring(HOME.x, HOME.y, 240, "#ffe9a0", 6, .7);
      k.say(HOME.x, HOME.y - 135, "+" + e.gain, "#ffffff", e.big ? 46 : 32); k.buzz(30, 20, 80);
    },
    moon(k, e) { k.sound("chord", [0, 4, 7, 9, 12, 14, 16, 19], .12, .09); k.sound("thud", 1); k.flash("#fff3c4", .4); k.shake(10); for (let i = 0; i < 4; i++) k.ring(HOME.x, HOME.y, 130 + i * 90, "#fff3c4", 8 - i, .9 + i * .2); k.burst(HOME.x, HOME.y, "#fff3c4", { n: 70, speed: 480, size: 5, life: 1.3 }); k.say(HOME.x, HOME.y + 130, "+" + e.gain, "#fff6dd", 40); k.buzz(80, 40, 120); },
    faint(k) { k.sound("drop", -8, .25); k.say(HOME.x, HOME.y + 52, "fading", "#ff9db0", 18); },
    end(k, e, s) { k.burst(HOME.x, HOME.y, SKINS[kindOf(s)][1], { n: 34, speed: 130, size: 4, life: 1.4 }); },
  },
  // Point the nose some way round the clock, gently or flat out, for a moment or a while.
  moves(s) {
    const hold = (x, y, time) => ({ path: [[0, x, y], [time, x, y]] }), list = [hold(HOME.x, HOME.y, .2), hold(HOME.x + 26, HOME.y, .2)];
    const toward = (x, y, time) => { const d = Math.hypot(x, y) || 1; list.push(hold(HOME.x + x / d * 75, HOME.y + y / d * 75, time)); };
    for (const time of [.14, .4]) for (let i = 0; i < 12; i++) list.push(hold(HOME.x + Math.cos(i / 12 * TAU) * 75, HOME.y + Math.sin(i / 12 * TAU) * 75, time));
    // At a creature, or at the water in front of its mouth.
    for (const c of s.cs.filter(c => c.up > 0)) {
      const reach = radius(s, c.up) * SNOUT[c.kind] + 60;
      toward(c.x, c.y, .3); toward(c.x + Math.cos(c.h) * reach, c.y + Math.sin(c.h) * reach, .6);
    }
    for (const m of s.moons) toward(m.x, m.y, .6);
    return list;
  },
  worth(s) {
    const p = purse(s.skins, s.snacks, s.dodges, s.sea), scale = price(s.depth), near = Math.max(0, ...s.cs.filter(c => c.up > 0).map(c => 1 - Math.hypot(c.x, c.y) / 560));
    return scale * (s.glow * .5 + s.skins.length * .5 + s.depth * 3 + (s.spare ? .5 : 0) + near * .06 + (s.moons.length ? .8 - Math.min(...s.moons.map(m => Math.hypot(m.x, m.y))) / 900 : 0)) + p.catch * p.luck * .7;
  },
  // Players with the same hand who want different things, for depth.mjs. `want` says how good
  // it would be to wear a skin, `feed` how many snacks to eat first, `sea` which moon to take.
  players: {
    planner: { want: (s, c) => earns(after(s, c), s.sea), feed: s => 5 + Math.min(4, powers(s.skins)[1]), sea: (s, law) => earns(s.skins, law) },
    careless: { want: () => 0, feed: () => 6, sea: () => 0 },
    hasty: { want: (s, c) => earns(after(s, c), s.sea), feed: () => 0, sea: (s, law) => earns(s.skins, law) },
    greedy: { want: (s, c) => earns(after(s, c), s.sea), feed: () => 30, sea: (s, law) => earns(s.skins, law) },
    ...Object.fromEntries([1, 2, 3, 4, 5].map(k => ["only " + KINDS[k].name.toLowerCase(), { want: (s, c) => c.kind === k ? 2 : 0, feed: () => 6, sea: () => 0 }])),
  },
  tally: s => ({ depth: s.depth, swallows: s.swallows, bitten: s.bitten, faded: s.faded, slipped: s.slipped }),
  // A person's way of playing it: feed, choose, get in front of the mouth, go in.
  hand: (who, shake = 10) => (s, m) => {
    const to = (x, y) => { const d = Math.hypot(x, y) || 1; if (m.n % 18 === 0 || m.wx == null) { m.wx = m.r.in(-shake, shake); m.wy = m.r.in(-shake, shake); } return { down: true, x: HOME.x + x / d * 80 + m.wx, y: HOME.y + y / d * 80 + m.wy }; };
    const mouths = s.cs.filter(c => c.up > 0), fed = s.snacks >= who.feed(s) || s.glow < .35, best = Math.max(-9, ...mouths.map(c => who.want(s, c)));
    const threat = mouths.filter(c => c.state === "notice" || c.state === "lunge").sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
    if (threat && s.swallows) {
      // It is coming either way. Face it to be eaten, or step out of its line.
      if (fed && who.want(s, threat) > best - .15) return to(threat.x, threat.y);
// Whichever side you are already swimming to: changing your mind is how you get bitten.
      const side = Math.sign(-Math.cos(s.h) * Math.sin(threat.h) + Math.sin(s.h) * Math.cos(threat.h)) || 1; return to(-Math.sin(threat.h) * side, Math.cos(threat.h) * side);
    }
    if (s.moons.length) { const moon = s.moons.reduce((a, b) => who.sea(s, b.law) > who.sea(s, a.law) ? b : a); return to(moon.x, moon.y); }
    const snacks = s.cs.filter(c => c.up < 0 && Math.hypot(c.x, c.y) < 260);
    if (!fed && snacks.length && s.swallows) { m.aim = 0; const q = snacks.reduce((a, b) => Math.hypot(b.x, b.y) < Math.hypot(a.x, a.y) ? b : a); return to(q.x, q.y); }
    let c = mouths.find(q => q.id === m.aim);
    if (!c) { const good = q => who.want(s, q) - Math.hypot(q.x, q.y) / 700 * (s.glow < .3 ? 3 : 1); c = mouths.reduce((a, b) => !a || good(b) > good(a) ? b : a, null); m.aim = c?.id; }
    if (!c) return to(0, -1);
    const r = radius(s, c.up), fx = Math.cos(c.h), fy = Math.sin(c.h), along = -c.x * fx - c.y * fy, off = Math.abs(-c.x * fy + c.y * fx);
    if (along > r && off < 20 + r * .4) return to(c.x + fx * r, c.y + fy * r);
    const far = r * SNOUT[c.kind] + 80, side = Math.sign(-c.x * -fy + -c.y * fx) || 1, wide = along < 0 ? r + 60 : 0;
    return to(c.x + fx * far - fy * side * wide, c.y + fy * far + fx * side * wide);
  },
  tricks: {
    "hold up": () => ({ down: true, x: 200, y: 250 }),
    "lazy circle": (s, m) => ({ down: true, x: 200 + 80 * Math.cos(m.n / 50), y: 430 + 80 * Math.sin(m.n / 50) }),
    "tight spin": (s, m) => ({ down: true, x: 200 + 60 * Math.cos(m.n / 18), y: 430 + 60 * Math.sin(m.n / 18) }),
    "back and forth": (s, m) => ({ down: true, x: 200, y: (m.n / 90 | 0) % 2 ? 560 : 300 }),
  },
};
