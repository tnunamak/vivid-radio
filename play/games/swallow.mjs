// You are a small light in a deep sea, and getting eaten is how you win. Meet a bigger mouth
// nose first and you go down whole, become it, and keep wearing its skin. The heart of it is
// that the mouths eat each other: stand between two, let one charge, slip aside, and it takes
// the other. It now wears both, pays three times over, and gives a narrower way in. What you
// wear changes how you move and what others do, the pearls a moon gives you stay, and far
// below waits something vast that will only take a fish dressed to its taste.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, text, wrap as words } from "../kit/ink.mjs";

// The world is measured in screen pixels round your own body, which sits still at HOME and
// is always the same size. Growing is everything else shrinking.
const HOME = { x: 200, y: 430 }, R = 20, G = 1.65, PULL = 1.4, ROOM = 5, SEAS_IN_ALL = 7;
export const KINDS = [
  { name: "Glimmer" },
  { name: "Lanternfish", rule: "dots and mouths are drawn to you" },
  { name: "Angler", rule: "mouths turn to face you" },
  { name: "Moray", rule: "flick back to dash" },
  { name: "Manta", rule: "scoops up dots, shoves mouths behind you" },
  { name: "Whale", rule: "shrugs off bites, turns slowly" },
];
const SHORT = ["", "Lantern", "Angler", "Moray", "Manta", "Whale"];
export const SEAS = {
  open: { name: "Open water", rule: "" },
  feast: { loves: 4, name: "The feast", rule: "more dots. Manta pays double" },
  storm: { loves: 5, name: "The storm", rule: "two charge. Whale pays double" },
  thin: { loves: 3, name: "Thin water", rule: "no dots. Moray pays four times" },
  deep: { loves: 1, name: "The deep", rule: "light burns fast. Lantern pays double" },
  truce: { loves: 2, name: "The truce", rule: "no mouth eats another. Angler pays double" },
  picky: { name: "Picky water", rule: "a 7th dot empties you", boss: true },
  sour: { name: "The rip", rule: "a charge that misses turns back", boss: true },
  vast: { name: "The Vast", rule: "it wants 4 dots and three kinds", boss: true },
};
const CHOSEN = ["feast", "storm", "thin", "deep", "truce"], FIXED = { 3: "picky", 5: "sour", 6: "vast" };
// Lasting gifts from the moons. You hold three, and a fourth pushes out the oldest. One rule
// ties them to the rest: a pearl sleeps until you wear its skin.
export const PEARLS = {
  glut: { kind: 1, name: "Glutton", line: "dots count triple in a single mouth" },
  stomach: { kind: 1, name: "Two stomachs", line: "a swallow keeps half your food" },
  fast: { kind: 2, name: "Hunger", line: "no dots: a single mouth pays five times" },
  crown: { kind: 2, name: "Crown", line: "your second skin counts as in front" },
  three: { kind: 3, name: "Deep throats", line: "a mouth can wear three skins" },
  long: { kind: 3, name: "Long charge", line: "mouths charge half as far again" },
  warm: { kind: 4, name: "Warm water", line: "a slip or a double gives back light" },
  hide: { kind: 5, name: "Thick skin", line: "a bite keeps your food, hurts less" },
  clasp: { kind: 5, name: "Clasp", line: "your oldest skin never falls off" },
};
// What a sea is worth: every payoff and every goal grows with it, so the numbers run away.
export const TIER = [1, 2, 3, 5, 8, 12, 20];
export const GOALS = [24000, 100000, 900000, 3500000, 9000000, 22000000];
// The chain is the multiplier on everything you are paid. Slipping a charge, going in dead
// straight and above all setting one mouth on another add to it. One bite breaks it.
export const CHAIN = 50;
const link = (s, n = 1) => { s.chain = Math.min(CHAIN, s.chain + n); };
const snap = s => { if (s.chain < 2) return; const was = s.chain; s.chain = 1; s.emit("snapped", { was }); };
// A double you made yourself pays this much more than one that swam by.
export const MADE = 4;
// What this sea has been paid, and where it stood before, so the bar can be seen to jump.
const paid = (s, gain) => { if (s.t - s.jumped > 1.2) s.before = s.got; s.got += gain; s.jumped = s.t; };
export const pays = (s, c) => food(s, c) * worthOf(s, c) * s.chain * TIER[s.depth] * (c.made ? MADE : 1);
// How far forward the mouth is, in radii, and how wide it can gape.
const SNOUT = [1, 1.35, 1.05, 1.25, .95, 1.55], GAPE = [.6, .6, 1, .65, .85, .95];
const SKINS = [
  ["#0e6d6a", "#7dffe0", "#eafffb"], ["#12456e", "#4fd8ff", "#d6f6ff"], ["#5a2a12", "#ffab4a", "#fff0c2"],
  ["#4a1350", "#ff6fd8", "#ffd9f4"], ["#27186a", "#9a86ff", "#e3dcff"], ["#123f2c", "#6fe08a", "#dcffe4"],
];
const VAST_SKIN = ["#050a1c", "#8fb4ff", "#eef4ff"];
const wrap = a => a - TAU * Math.floor((a + Math.PI) / TAU);
const turn = (from, to, most) => from + clamp(wrap(to - from), -most, most);
const away = q => q.x < -10 || q.x > 410 || q.y < 92 || q.y > 770; // off the edge of the screen
const top = c => c.kinds.at(-1);
export const radius = c => c.vast ? R * 5 : c.kinds[0] === 0 ? R / G : R * G * (1 + .14 * (c.kinds.length - 1));
const headOf = s => s.skins.length ? s.skins.at(-1) : 0;
const has = (s, id) => s.pearls.includes(id) && s.skins.includes(PEARLS[id].kind);

// How strongly each skin works: one for each worn, one more in front, one more for a pair.
export function powers(skins, crown = false) {
  const n = [0, 0, 0, 0, 0, 0];
  for (const k of skins) n[k]++;
  if (skins.length) n[skins.at(-1)]++;
  if (crown && skins.length > 1) n[skins.at(-2)]++;
  for (const k of new Set(skins.filter((q, i) => i && q === skins[i - 1]))) n[k]++;
  return n;
}
const mine = s => powers(s.skins, has(s, "crown"));
// What you would wear after going down a mouth wearing these.
export function after(s, kinds) {
  const all = [...s.skins, ...kinds];
  while (all.length > ROOM) all.splice(has(s, "clasp") ? 1 : 0, 1);
  return all;
}
// The whole sum: your food times what the mouth is worth.
export const food = (s, c) => 3 + s.food * (has(s, "glut") && c?.kinds.length === 1 ? 3 : 1);
export const worthOf = (s, c) => [0, 10, 80, 240][c.kinds.length] * (c.kinds.includes(SEAS[s.sea].loves) ? 2 : 1) * (s.sea === "thin" ? 2 : 1) * (has(s, "fast") && !s.food && c.kinds.length === 1 ? 5 : 1);
const slots = s => s.level > 3 ? 2 : 3;
const kindsNeeded = s => s.level > 4 ? 4 : 3;
export const tasty = s => s.food >= 4 && new Set(s.skins).size >= kindsNeeded(s);
export const goal = s => GOALS[s.depth] ?? 0;

// Why a mouth would not have you, or null.
export function shut(s, c) {
  if (c.vast) return tasty(s) ? null : new Set(s.skins).size < kindsNeeded(s) ? "wants " + kindsNeeded(s) + " kinds" : "wants you fed";
  return null;
}
// How far off dead-on your nose may be.
export const cone = (s, c) => c.vast ? .36 : s.k.cone * (c.kinds.length > 1 ? .62 : 1) * (c.state === "lunge" ? .6 : 1) + mine(s)[2] * .025;
// Is a mouth and my own nose pointing at each other? The first one takes you however you come.
export const lined = (s, c) => !s.swallows || Math.abs(wrap(s.h - c.h - Math.PI)) < cone(s, c);
const mouthOf = c => { const r = radius(c), at = r * SNOUT[top(c)] * .82; return { x: c.x + Math.cos(c.h) * at, y: c.y + Math.sin(c.h) * at, r }; };

function born(s, kinds, dist, around, facing) {
  const x = Math.cos(around) * dist, y = Math.sin(around) * dist * 1.25;
  const c = { id: s.ids++, kinds, x: tenth(x), y: tenth(y), h: facing ?? Math.atan2(-y, -x) + s.r.in(-.9, .9), state: "swim", at: 0, cool: s.r.in(.3, 1), ph: tenth(s.r() * 6), sense: s.r.in(.9, 1.12), bend: s.r.in(-.5, .5), run: 0, missed: false, again: false, gone: false, vast: false, made: false, sated: 0, script: false };
  s.cs.push(c); return c;
}
const dot = (s, dist, around) => born(s, [0], dist, around);
// Keeps the water stocked: dots to eat, and two or three mouths of different kinds.
// The move, shown before it is asked of you: right after your first swallow one mouth takes
// aim at another close by, and leaves you the double.
function show(s) {
  s.cs = s.cs.filter(c => !c.kinds[0]);
  const prey = born(s, [s.r.pick(s.deck.filter(k => k !== headOf(s)))], 0, 0, 0);
  prey.x = 55; prey.y = -175; prey.h = Math.PI / 2; prey.sated = 4; prey.script = true;
  const hunter = born(s, [s.r.pick(s.deck.filter(k => k !== top(prey) && k !== headOf(s)))], 0, 0, 0);
  hunter.x = -170; hunter.y = -175; hunter.h = 0; hunter.state = "notice"; hunter.at = -.6; hunter.script = true;
}
// Until you have seen it through, nothing else swims in to muddle it.
const teaching = s => s.swallows === 1 && !s.doubles && s.st < 16;
function stock(s) {
  if (s.moons.length) return;
  const dots = s.cs.reduce((n, c) => n + !c.kinds[0], 0), want = s.sea === "feast" ? 14 : s.sea === "thin" ? 0 : 7;
  if (dots < want) dot(s, s.r.in(170, 360), s.r() * TAU);
  const mouths = s.cs.filter(c => c.kinds[0] && !c.vast);
  if (!teaching(s) && mouths.length < (s.sea === "vast" ? 2 : 3)) {
    // Two mouths of one kind are not a choice, so a new one is a kind not already here.
    const here = mouths.map(top), fresh = s.deck.filter(k => !here.includes(k));
    const kind = s.r.pick(fresh.length ? fresh : s.deck);
    // Every few swallows a mouth comes by already wearing two: the big one, narrow to enter.
    const fat = s.sea !== "sour" && s.swallows % 8 === 7 && !mouths.some(c => c.kinds.length > 1);
    born(s, fat ? [s.r.pick(s.deck), kind] : [kind], s.r.in(330, 460), s.r() * TAU);
  }
}

function shift(s, dx, dy) {
  for (const c of s.cs) { c.x += dx; c.y += dy; }
  for (const m of s.moons) { m.x += dx; m.y += dy; }
  s.ox += dx; s.oy += dy;
}
// Everything round you shrinks by a size, or grows back when a skin is lost.
function rescale(s, jump) {
  const scale = Math.pow(G, -jump);
  for (const q of s.cs) { if (q.vast) continue; q.x *= scale; q.y *= scale; if (q.kinds[0]) { q.state = "rest"; q.at = 0; q.run = 0; } }
}
// Down it goes. You are that creature now, where it was, facing as it faced.
function swallow(s, c) {
  const from = { x: c.x, y: c.y }, off = Math.abs(wrap(s.h - c.h - Math.PI)), old = headOf(s), worth = worthOf(s, c), ate = food(s, c);
  s.cs = s.cs.filter(q => q !== c); shift(s, -from.x, -from.y); rescale(s, 1);
  const before = s.skins.length + c.kinds.length, lostClasp = has(s, "clasp") ? s.skins[1] : s.skins[0];
  s.skins = after(s, c.kinds);
  s.h = c.h; s.was = { x: from.x, y: from.y, jump: 1, z: G, kind: old, eaten: true }; s.sw = 0; s.safe = 1.6; s.dashing = 0;
  // Nose to nose, dead straight: the one for a steady hand.
  const straight = s.swallows > 0 && off < .18, gain = Math.round(ate * worth * s.chain * TIER[s.depth] * (c.made ? MADE : 1) * (straight ? 1.5 : 1));
  const chain = s.chain; if (c.made) link(s, 4); if (straight) link(s);
  s.score += gain; paid(s, gain); s.swallows++; s.stop = .16; s.rate = .3; s.shrugged = 0;
  s.glow = Math.min(1, s.glow + (c.kinds.length === 1 ? .2 : s.sea === "deep" ? 1 : .6));
  // The two boss seas punish a habit, and never refuse you.
  s.food = has(s, "stomach") ? Math.floor(s.food / 2) : 0;
  if (c.kinds.length > 1) { s.doubles++; s.stop = .28; if (has(s, "warm")) s.glow = Math.min(1, s.glow + .25); }
  // Whatever it had been chasing scatters: a shoal to feed on, for as long as you dare.
  const a0 = s.r() * TAU, shoal = s.sea === "thin" ? 0 : s.sea === "feast" ? 14 : 8;
  for (let i = 0; i < shoal; i++) dot(s, s.r.in(90, 230), a0 + s.r.in(-1.1, 1.1));
  s.emit("gulp", { x: HOME.x + from.x, y: HOME.y + from.y, gain, chain, ate, worth, straight, skins: c.kinds.length, deep: s.skins.length, sea: s.depth, lost: before > ROOM ? lostClasp : 0 });
  if (s.swallows === 1) show(s);
  if (!s.moons.length && goal(s) && s.got >= goal(s)) rise(s);
}
// The moon comes up twice over: two ways out, each with its own sea and its own pearl. The
// mouths leave, and nothing burns while you choose.
function rise(s) {
  const next = s.depth + 1, plain = next === 1, laws = CHOSEN.filter(n => n !== s.sea), pearls = Object.keys(PEARLS).filter(p => !s.pearls.includes(p) && !s.offered.includes(p));
  s.offered = [];
  for (const side of [-1, 1]) {
    // One new thing at a time: the first moons bring only pearls, the next ones a sea's rule.
    const law = plain ? "open" : FIXED[next] ?? laws.splice(s.r.int(laws.length), 1)[0], pearl = s.own ? pearls.splice(s.r.int(pearls.length), 1)[0] : "";
    s.offered.push(pearl); s.moons.push({ law, pearl, x: side * 108, y: -205 });
  }
  s.cs = s.cs.filter(c => !c.kinds[0]); s.emit("rise");
}
function moonrise(s, moon) {
  const gain = Math.round(goal(s) / 4); s.score += gain; s.depth++; s.sea = moon.law; s.cs = []; s.moons = []; s.safe = 2; s.sw = 0; s.st = 0; s.got = 0; s.before = 0; s.shrugged = 0; s.glow = Math.min(1, s.glow + .35);
  if (moon.pearl) { s.pearls.push(moon.pearl); s.chose.push(moon.pearl); } while (s.pearls.length > slots(s)) s.pearls.shift();
  s.was = { x: 0, y: 0, jump: 1, z: G * G, moon: true }; s.stop = .3; s.rate = .25;
  if (s.sea === "vast") { const v = born(s, [5], 430, -Math.PI / 2, Math.PI / 2); v.vast = true; v.y = -470; v.cool = 4; }
  s.emit("moon", { gain, sea: s.depth, pearl: moon.pearl });
}
// Your light is all you have. A bite takes some of it and the skin you wear in front.
function bite(s, c) {
  if (s.shrugged < Math.ceil(mine(s)[5] / 2)) { s.shrugged++; s.safe = 1.6; s.stop = .1; s.emit("shrug"); return; }
  const lost = [];
  for (let i = s.level > 1 ? 2 : 1; i > 0 && s.skins.length > (has(s, "clasp") ? 1 : 0); i--) lost.push(s.skins.pop());
  s.bitten++; snap(s); s.safe = 2.6; s.stop = .14; s.dashing = 0; s.hurt = s.t; s.biter = c.vast ? "the Vast" : (top(c) === 2 ? "an " : "a ") + KINDS[top(c)].name;
  if (!has(s, "hide")) s.food = 0;
  s.glow -= has(s, "hide") ? .18 : .34;
  if (s.glow <= 0) { s.glow = 0; s.end("A bite from " + s.biter + " put out your light," + nigh(s)); return; }
  if (lost.length) { rescale(s, -1); s.sw = 0; s.was = { x: 0, y: 0, jump: -1, z: 1 / G, kind: lost[0] }; }
  s.emit("peel", { skin: lost[0] ?? 0 });
}

// A charging mouth takes whatever is in front of it, its own neighbours included.
function eats(s, a) {
  if (s.sea === "truce") return;
  const m = mouthOf(a), fx = Math.cos(a.h), fy = Math.sin(a.h);
  for (const o of s.cs) {
    if (o === a || o.gone || o.vast || !o.kinds[0]) continue;
    const r = radius(o);
    if (Math.hypot(o.x - m.x, o.y - m.y) > r * 1.1 + radius(a) * .5 || (o.x - a.x) * fx + (o.y - a.y) * fy <= 0) continue;
    o.gone = true; a.kinds = [...o.kinds, ...a.kinds].slice(has(s, "three") ? -3 : -2);
    a.state = "gulp"; a.at = 0; a.run = 0; a.again = false; s.cooked++; if (!a.script) s.own++; link(s, 4); a.made = true; a.sated = 5; a.script = false; s.glow = Math.min(1, s.glow + .3);
    // Setting one on another pays on the spot, before you even go down it.
    const gain = food(s, a) * 60 * s.chain * TIER[s.depth]; s.score += gain; paid(s, gain); s.stop = .1; s.rate = .5;
    s.emit("feast", { x: HOME.x + o.x, y: HOME.y + o.y, gain, ate: top(o), by: top(a), n: a.kinds.length });
    if (!s.moons.length && goal(s) && s.got >= goal(s)) rise(s);
    return;
  }
}
export const reachOf = s => has(s, "long") ? 430 : 290;
export const sight = (s, c) => (100 + radius(c) * 1.9) * c.sense * (1 + mine(s)[1] * .12);
function swim(s, c, dt, hunters) {
  const r = radius(c), d = Math.hypot(c.x, c.y), at = Math.atan2(-c.y, -c.x), p = mine(s);
  c.at += dt; c.cool -= dt; c.ph += dt * (c.state === "lunge" ? 14 : 4);
  let v = 24;
  if (!c.kinds[0]) {
    const call = p[1] && d < 90 + p[1] * 45, scared = !call && d < 80;
    c.h = turn(c.h, call ? at : scared ? at + Math.PI : c.h + Math.sin(c.ph * .5 + c.id), dt * (call || scared ? 5 : 1)); v = call ? 35 + p[1] * 14 : scared ? 58 : 18;
  } else if (c.vast) {
    // It does not hurry. It turns to look, takes a long breath, and comes.
    if (c.state === "swim") { c.h = turn(c.h, at, dt * .7); v = d > 320 ? 70 : d < 220 ? -30 : 0; if (c.cool <= 0 && d < 420 && s.safe <= 0) { c.state = "notice"; c.at = 0; s.emit("notice", { x: HOME.x + c.x, y: HOME.y + c.y, big: true }); } }
    else if (c.state === "notice") { if (c.at < .8) c.h = turn(c.h, at, dt * 2); v = -20; if (c.at >= 1.2) { c.state = "lunge"; c.at = 0; c.run = 0; s.emit("lunge", { x: HOME.x + c.x, y: HOME.y + c.y }); } }
    else if (c.state === "lunge") { v = 210; c.run += v * dt; if (c.run > 260) { c.state = "rest"; c.at = 0; } }
    else { v = 0; if (c.at > 3) { c.state = "swim"; c.at = 0; c.cool = 3.5; } }
  } else if (!s.swallows) {
    // The very first mouth has only one idea, and is faster than you.
    if (c === s.cs.find(q => q.kinds[0])) { c.h = turn(c.h, at, dt * 5); v = 90 + Math.min(190, c.at * 60); if (d < 150) c.state = "lunge"; } else v = 20;
  } else if (c.sated > 0 && c.state !== "gulp") {
    c.sated -= dt; v = 8; c.h = turn(c.h, at, dt * 1.2);
  } else if (c.state === "swim") {
    // It hangs about, and only goes for what is in front of its nose.
    if (c.id === s.keen) { c.h = turn(c.h, at, dt * 3.5); v = d > 150 ? 150 : 50; }
    else if (p[2] && d < 300) c.h = turn(c.h, at, dt * (.3 + p[2] * .25));
    else c.h = turn(c.h, at + c.bend * 2.4, dt * (d > 220 ? 1.4 : .3));
    if (c.id !== s.keen) v = d > 300 ? 78 : d > 190 ? 40 : 14;
    if (c.cool <= 0 && s.safe <= 0 && d < sight(s, c) && Math.abs(wrap(at - c.h)) < 1.7 && hunters < (s.sea === "storm" ? 2 : 1)) { c.state = "notice"; c.at = 0; c.again = false; s.emit("notice", { x: HOME.x + c.x, y: HOME.y + c.y }); }
  } else if (c.state === "notice") {
    // It takes aim, then commits, and that last moment is when to move.
    if (c.at < s.k.warn - .15 && !c.script) c.h = turn(c.h, at, dt * 4.2);
    v = -8;
    if (c.at >= s.k.warn) { c.state = "lunge"; c.at = 0; c.run = 0; c.missed = false; s.emit("lunge", { x: HOME.x + c.x, y: HOME.y + c.y }); }
  } else if (c.state === "lunge") {
    // A charge can hardly steer, so a step to the side beats it.
    if (!c.script) c.h = turn(c.h, at, dt * s.k.home);
    const pace = 1 + s.depth * .06 + Math.max(0, s.st - s.k.swell) / 600 + (c.kinds.length - 1) * .1;
    v = s.k.lunge * pace * clamp(c.at * 7, .3, 1); c.run += v * dt;
    if (c.run > reachOf(s)) { const again = (s.level > 2 || s.sea === "sour") && c.missed && !c.again; c.state = again ? "notice" : "rest"; c.at = again ? s.k.warn - .5 : 0; c.again = again; c.run = 0; }
  } else {
    v = c.state === "gulp" ? 10 : 30; if (c.state === "rest") c.h += dt * .5 * (c.bend > 0 ? 1 : -1);
    if (c.at > (c.state === "gulp" ? .5 : 1.3)) { c.state = "swim"; c.at = 0; c.cool = 1.4; }
  }
  c.x += Math.cos(c.h) * v * dt; c.y += Math.sin(c.h) * v * dt;
  // A manta's wake shoves the mouths behind you.
  if (p[4] && c.kinds[0] && !c.vast && c.state !== "lunge" && c.x * Math.cos(s.h) + c.y * Math.sin(s.h) < 0 && d < 60 + p[4] * 24 && d > 1) { const push = (40 + p[4] * 22) * dt * (s.v / 140); c.x += c.x / d * push; c.y += c.y / d * push; }
}

function meet(s, c) {
  const r = radius(c), d = Math.hypot(c.x, c.y);
  if (!c.kinds[0]) {
    if (d > R + r * .7 + powers(s.skins)[4] * 11) return false;
    s.bites = s.t - s.bit < 1.4 ? s.bites + 1 : 1; s.bit = s.t; if (s.food < 9 && s.swallows) s.food++; s.dots++;
    if (s.sea === "picky" && s.food > 6) { s.food = 0; s.emit("emptied"); }
    s.glow = Math.min(1, s.glow + (s.sea === "deep" || s.sea === "feast" ? .08 : .03));
    s.emit("snack", { x: HOME.x + c.x, y: HOME.y + c.y, n: s.bites, food: food(s) }); c.gone = true; return false;
  }
  const m = mouthOf(c), near = Math.hypot(m.x, m.y);
  // The front half only: nobody is swallowed by a tail.
  const front = Math.abs(wrap(Math.atan2(-c.y, -c.x) - c.h)) < 1.25;
  // The two in the first lesson act it out: you cannot spoil it, and they cannot hurt you.
  if (!c.script && near < R * .9 + r * (c.vast ? .2 : .42) && s.sw > 1) {
    const no = shut(s, c);
    if ((front || !s.swallows) && lined(s, c) && !no) {
      if (c.vast) { s.score += (600 + Math.round(s.glow * 400)) * s.chain * TIER[s.depth]; s.stop = .3; s.emit("vast"); s.win("The Vast swallowed you whole."); return true; }
      swallow(s, c); return true;
    }
    if (front && c.state === "lunge" && s.safe <= 0 && s.dashing <= 0 && near < R * .72 + r * (c.vast ? .2 : .38)) {
      const a = Math.atan2(m.y, m.x), x = HOME.x + Math.cos(a) * 14, y = HOME.y + Math.sin(a) * 14;
      shift(s, Math.cos(a) * 46, Math.sin(a) * 46); s.h = wrap(c.h + 1.2 * Math.sign(wrap(s.h - c.h) || 1)); s.emit("chew", { x, y });
      bite(s, c); return true;
    }
    if (front && no && s.sw > 1.2 && s.t - s.refused > 1.2 && lined(s, c)) {
      s.refused = s.t; shift(s, m.x / (near || 1) * 40, m.y / (near || 1) * 40);
      s.emit("spit", { why: no });
      return true;
    }
  }
  // Slipping past a charging mouth.
  if (s.swallows && c.state === "lunge" && !c.missed && s.safe <= 0 && d < R + r * 1.6 && c.at > .2 && Math.abs(wrap(Math.atan2(-c.y, -c.x) - c.h)) > 1.5) {
    c.missed = true; s.slipped++; link(s); if (has(s, "warm")) s.glow = Math.min(1, s.glow + .09); s.emit("miss", { warm: has(s, "warm") });
  }
  // Bodies are soft and push each other aside.
  const soft = R * .6 + r * .5;
  if (d < soft && d > .1) { c.x += c.x / d * (soft - d) * .2; c.y += c.y / d * (soft - d) * .2; }
  return false;
}
// How fast the light burns: faster the deeper, and faster the longer you stay.
export function burn(s) {
  const tide = Math.max(0, s.st - s.k.swell) / 70;
  return s.k.drain * (1 + s.depth * .09) * (1 + tide) * (s.sea === "deep" ? 1.7 : 1) * (s.level > 0 && food(s) >= 9 ? 1.7 : 1);
}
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

// Along the bottom: the skins you wear, oldest first, and your food. Over them, your pearls.
function wardrobe(g, s) {
  if (!s.swallows) return;
  const y = 718, full = s.skins.length === ROOM, p = mine(s);
  for (let i = 0; i < ROOM; i++) {
    const x = 34 + i * 45, k = s.skins[i], front = i === s.skins.length - 1;
    ring(g, x, y, front ? 21 : 18, k ? SKINS[k][1] + (full && !i && !has(s, "clasp") ? "55" : "cc") : "#ffffff22", front ? 2.5 : 1.5); if (!k) continue;
    if (s.skins[i + 1] === k) line(g, [{ x: x + 20, y }, { x: x + 25, y }], "#ffe27a", 5);
    creature(g, x + (k > 2 ? 4 : 0), y, 0, k, k === 4 ? 7.5 : k === 5 || k === 3 ? 7 : 9, s.real * 3, SKINS[k], null, false, full && !i && !has(s, "clasp") ? .5 : 1);
  }
  disc(g, 278, y, 4, "#bff4ff"); text(g, String(food(s)), 298, y, 26, s.sea === "picky" && s.food >= 6 || s.level > 0 && food(s) >= 9 ? "#ff8da3" : "#ffffff");
  // The whale's shrugs, as shields.
  const left = Math.ceil(p[5] / 2) - s.shrugged;
  for (let i = 0; i < left; i++) ring(g, 334 + i * 15, y, 6, "#6fe08a", 2.5);
  // A pearl wears its skin's colour, and is only lit while you wear that skin.
  s.pearls.forEach((id, i) => { const x = 14 + i * 126, q = PEARLS[id], on = has(s, id); if (on) disc(g, x + 5, 685, 5, SKINS[q.kind][1]); else ring(g, x + 5, 685, 4.5, SKINS[q.kind][1] + "90", 1.5); text(g, q.name, x + 15, 685, 13, on ? "#ffe9a0" : "#8d93b0", "left"); });
}
// Seven seas as seven lights, how far this one is paid, and the chain that multiplies it all.
function chart(g, s) {
  if (!s.swallows) return;
  for (let i = 0; i < SEAS_IN_ALL; i++) { const x = 164 + i * 12, boss = FIXED[i]; if (i <= s.depth) disc(g, x, 100, 4, boss ? "#ff9db0" : "#ffe27a"); else ring(g, x, 100, boss ? 4.5 : 3, boss ? "#ff9db0" : "#ffffff60", 1.5); }
  if (s.sea !== "vast") {
    // How far this sea is paid. The newest part flies in white, then settles to gold.
    const need = goal(s), age = s.t - s.jumped, part = clamp(s.got / need, 0, 1), old = age < 1.2 ? clamp(s.before / need, 0, 1) : part, shown = mix(old, part, clamp(age / .35, 0, 1));
    g.fillStyle = "#ffffff2e"; g.beginPath(); g.roundRect(40, 108, 320, 18, 9); g.fill();
    g.save(); g.clip(); g.fillStyle = "#e0b93a"; g.fillRect(40, 108, 320 * old, 18); if (shown > old) { g.fillStyle = "#ffffff"; g.fillRect(40 + 320 * old, 108, 320 * (shown - old), 18); } g.restore();
    if (age < .6 && shown > old) glow(g, 40 + 320 * shown, 117, 34, "#fff2b0", 1 - age / .6);
    g.fillStyle = "#050a1ecc"; g.beginPath(); g.roundRect(144, 109, 112, 16, 8); g.fill(); text(g, short(Math.min(s.got, need)) + " / " + short(need), 200, 117, 13, "#ffffff");
  } else {
    // The terms, ticked off as you meet them.
    const kinds = new Set(s.skins).size, need = kindsNeeded(s), a = s.food >= 4, b = kinds >= need;
    text(g, (a ? "✓ " : s.food + "/4 ") + "dots", 130, 118, 15, a ? "#8dffb0" : "#ffd0d8");
    text(g, (b ? "✓ " : kinds + "/" + need + " ") + "kinds", 270, 118, 15, b ? "#8dffb0" : "#ffd0d8");
  }
  // The chain swells each time it grows.
  if (s.chain > 1) {
    const hot = clamp(s.chain / 30, 0, 1), col = hot > .6 ? "#ff6fd8" : hot > .3 ? "#ffab4a" : "#ffe27a", size = 24 + 26 * hot;
    glow(g, 200, 148, size * 1.5, col, .25 + .35 * hot); text(g, "×" + s.chain, 200, 150, size * (1 + .04 * Math.sin(s.real * (4 + 10 * hot))), col);
  }
}
// One short line when something new matters, and never two.
function lesson(s) {
  if (!s.woke) return "";
  if (!s.swallows) return "Let it eat you";
  if (s.depth > 0 || s.moons.length) return "";
  if (s.swallows === 1 && s.sw > 2.6) return s.food < 2 ? "Eat dots" : "Nose first again";
  if (s.swallows >= 3 && !s.cooked && s.sw > 2.6 && s.st < 50) return "Between two, then slip";
  if (s.cooked && !s.doubles && s.st < 80) return "Now eat the double";
  return "";
}
// Who a charge would take if you are not there.
function inPath(s, c) {
  const fx = Math.cos(c.h), fy = Math.sin(c.h), long = reachOf(s) - (c.state === "lunge" ? c.run : 0);
  let prey = null, near = 1e9;
  for (const o of s.cs) {
    if (o === c || !o.kinds[0] || o.vast || s.sea === "truce") continue;
    const along = (o.x - c.x) * fx + (o.y - c.y) * fy, off = Math.abs((o.x - c.x) * fy - (o.y - c.y) * fx);
    if (along > radius(c) && along < long + radius(c) * SNOUT[top(c)] + radius(o) * .8 && off < radius(o) * .8 + radius(c) * .3 && along < near) { prey = o; near = along; }
  }
  return prey;
}
function chargePath(g, s, c) {
  const fx = Math.cos(c.h), fy = Math.sin(c.h), long = reachOf(s) - (c.state === "lunge" ? c.run : 0);
  g.save(); g.setLineDash([9, 11]); g.lineDashOffset = -s.real * 70; line(g, [at(c), { x: HOME.x + c.x + fx * (long + 30), y: HOME.y + c.y + fy * (long + 30) }], "#ff5c80b0", 3); g.restore();
}
const at = c => ({ x: HOME.x + c.x, y: HOME.y + c.y });
const nigh = s => s.sea === "vast" ? " with the Vast in sight." : " " + short(Math.max(1, goal(s) - s.got)) + " short of the moon.";
const short = n => n < 10000 ? String(Math.round(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0) + "k" : (n / 1e6).toFixed(1) + "m";
// A mouth that has eaten another wears it: the other one's colours ride its flanks.
function monster(g, s, c, open, lit) {
  const q = at(c), r = radius(c), col = c.vast ? VAST_SKIN : SKINS[top(c)];
  const worn = c.kinds.slice(0, -1);
  worn.forEach((k, i) => {
    const side = i ? -1 : 1, a = c.h + side * 2.1, rider = SKINS[k], x = q.x + Math.cos(a) * r * 1.25, y = q.y + Math.sin(a) * r * 1.25;
    glow(g, x, y, r * 1.5, rider[1], .5); creature(g, x, y, c.h, k, r * .5, c.ph * 1.3 + 2, rider);
  });
  if (worn.length) ring(g, q.x, q.y, r * 1.75, "#ffe27a90", 2.5);
  creature(g, q.x, q.y, c.h, top(c), r, c.ph, col, open, lit);
}

// The two moons, each a way out with its own sea and its own pearl.
function moonface(g, s, m) {
  glow(g, m.x, m.y, 150, "#9fc4ff", .4); glow(g, m.x, m.y, 84, "#fff0c0", .55);
  const disc0 = g.createRadialGradient(m.x - 12, m.y - 13, 4, m.x, m.y, 52); disc0.addColorStop(0, "#fffdf0"); disc0.addColorStop(.7, "#f3e3ac"); disc0.addColorStop(1, "#c9b97e");
  // A moon lies on the water in slices that never hold still.
  for (let i = -7; i <= 7; i++) { const y = i * 7, half = Math.sqrt(Math.max(0, 1 - Math.pow(y / 52, 2))) * 56 * (1 + .14 * Math.sin(i * 2.3 + s.real * 3.1)), wob = Math.sin(s.real * 2.6 + i * .9) * (2 + Math.abs(i)); if (half < 4) continue; g.fillStyle = disc0; g.beginPath(); g.ellipse(m.x + wob, m.y + y, half, 3.1, 0, 0, TAU); g.fill(); }
  for (let i = 0; i < 3; i++) { const q = (s.real * .4 + i / 3) % 1; g.globalAlpha = (1 - q) * .55; ring(g, m.x, m.y, 56 + q * 36, "#ffeeb8", 2); } g.globalAlpha = 1;
}
function moonwords(g, s, moon) {
  if (s.sw < .4) return;
  const q = at(moon), left = moon === s.moons[0], x = clamp(q.x, left ? 96 : 300, left ? 100 : 304), y = clamp(q.y + 84, 200, 330), sea = SEAS[moon.law], boss = sea.boss;
  g.fillStyle = "rgba(3,8,24,.74)"; g.beginPath(); g.roundRect(x - 92, y - 16, 184, 176, 14); g.fill();
  text(g, sea.name, x, y + 2, 17, boss ? "#ff9db0" : "#fff6d0");
  words(g, sea.rule || "calm", x, y + 22, 170, 13, "#dfe9ff", "center", 3, 700);
  line(g, [{ x: x - 60, y: y + 62 }, { x: x + 60, y: y + 62 }], "#ffffff30", 1);
  const pearl = PEARLS[moon.pearl]; if (!pearl) return;
  const worn = s.skins.includes(pearl.kind);
  text(g, pearl.name, x, y + 77, 16, "#ffe27a");
  // The skin that wakes it: bright if you wear it now.
  glow(g, x, y + 138, worn ? 26 : 12, SKINS[pearl.kind][1], worn ? .7 : .2); creature(g, x + (pearl.kind > 2 ? 4 : 0), y + 138, 0, pearl.kind, 9, s.real * 3, SKINS[pearl.kind], null, false, worn ? 1 : .4);
  words(g, pearl.line, x, y + 97, 170, 13, "#ffe9b0", "center", 2, 700);
  if (s.pearls.length >= slots(s)) text(g, "− " + PEARLS[s.pearls[0]].name, x, y + 156, 13, "#ff9db0");
}
// The thing at the bottom of the sea.
function vastBody(g, s, c, open, lit) {
  const q = at(c), r = radius(c);
  glow(g, q.x, q.y, r * 2.4, c.state === "lunge" || c.state === "notice" ? "#ff3b6a" : "#3d6fd0", .5);
  creature(g, q.x, q.y, c.h, 5, r, c.ph * .4, VAST_SKIN, open, lit);
  if (!lit) return;
  text(g, "nose first, in here", clamp(q.x + Math.cos(c.h) * r * 1.7, 80, 320), clamp(q.y + Math.sin(c.h) * r * 1.7, 150, 640), 15, "#ffe27a");
}
// The planner's taste: a double first; the skin that wakes a pearl it holds; the skin this
// sea asks for; and, near the end, the kinds the Vast will want.
function plan() {
  const wears = (s, id) => s.pearls.includes(id) && s.skins.includes(PEARLS[id].kind);
  const want = (s, c) => {
    const p = powers(s.skins), taste = [0, 3, p[2] < 4 ? 8 : 3, s.glow < .5 ? 8 : 3, 0, s.sea === "storm" && p[5] < 2 ? 14 : 3];
    for (const id of s.pearls) if (!s.skins.includes(PEARLS[id].kind)) taste[PEARLS[id].kind] += 25;
    return (c.made ? 120 : 0) + (c.kinds.includes(SEAS[s.sea].loves) ? 30 : 0) + (c.kinds.length - 1) * 30 + c.kinds.reduce((a, k) => a + taste[k], 0) + (s.depth >= 4 ? c.kinds.filter(k => !s.skins.includes(k)).length * 25 : 0) + (s.sea === "vast" ? c.kinds.filter(k => !s.skins.includes(k)).length * 100 : 0);
  };
  return {
    want, careful: true,
    // How to play depends on what is awake: Glutton grazes, Hunger rushes, the rest set doubles up.
    feed: s => {
      const n = wears(s, "fast") || s.sea === "thin" ? 0 : wears(s, "glut") ? 6 : 1;
      return s.sea === "picky" ? Math.min(n, 3) : s.glow < .45 || s.st > 55 ? Math.min(n, 1) : n;
    },
    lures: s => s.glow > .6 && !["vast", "truce"].includes(s.sea),
    // A pearl is worth most when you already wear its skin, and the next sea lets it work.
    moon: (s, m) => {
      const q = PEARLS[m.pearl]; if (!q) return 0;
      const worn = s.skins.filter(k => k === q.kind).length;
      let v = { glut: 6, stomach: 2, fast: 6, crown: 3, three: 7, long: 3, warm: 5, hide: 3, clasp: 3 }[m.pearl] * (worn ? 1 + Math.min(2, worn) * .3 : .5);
      if (m.pearl === "glut" && (m.law === "thin" || m.law === "picky" || s.pearls.includes("fast"))) v *= .4;
      if (m.pearl === "glut" && m.law === "feast") v += 3;
      if (m.pearl === "fast" && (m.law === "thin" || m.law === "picky")) v += 3;
      if (m.pearl === "fast" && s.pearls.includes("glut")) v *= .4;
      if ((m.pearl === "three" || m.pearl === "long") && m.law === "truce") v *= .5;
      if (m.pearl === "warm" && (m.law === "deep" || m.law === "storm")) v += 3;
      if (m.pearl === "hide" && m.law === "storm") v += 3;
      if (q.kind === SEAS[m.law].loves) v += 3;
      return v;
    },
  };
}
export default {
  id: "swallow", name: "Swallow Me", how: "Swim to your finger. Get eaten, nose first.", tip: "Stand between two mouths and slip aside. One eats the other: a richer meal.", tint: "#06283f",
  music: { root: -5, bpm: 84 }, bloom: .75, cover: .212, demo: 1, taught: true, unseen: ["k", "ox", "oy", "ids", "was", "offered", "chose"],
  ladder: ["With 9 food or more, your light burns faster.", "A bite tears off two skins.", "A charge that misses turns round in every sea.", "You can hold two pearls, not three.", "The Vast wants four kinds of skin."],
  tune: { drain: [.085, .012, .2], near: [340, 260, 600], swell: [40, 10, 80], cone: [.6, .35, 1.3], warn: [.55, .3, 1], lunge: [285, 160, 380], home: [.4, .1, 1] },
  begin(s) {
    Object.assign(s, { skins: [], pearls: [], chose: [], offered: [], depth: 0, sea: "open", deck: [1, 2, 3, 4, 5], h: -Math.PI / 2, v: 0, cs: [], moons: [], ids: 1, glow: 1, meter: 1, safe: 0, sw: 9, st: 0, got: 0, food: 0, before: 0, jumped: -9, was: null, ox: 0, oy: 0, bites: 0, bit: -9, swallows: 0, dots: 0, cooked: 0, own: 0, doubles: 0, chain: 1, lull: 0, keen: 0, bitten: 0, slipped: 0, shrugged: 0, hurt: -9, biter: "", refused: -9, dashing: 0, rested: 0, low: false, heat: .15, note: "" });
    // The first mouth comes straight down to meet you, and will not be refused.
    born(s, [1], 250, -Math.PI / 2, Math.PI / 2);
    for (let i = 0; i < 7; i++) dot(s, s.r.in(70, 300), s.r() * TAU);
  },
  step(s, i, dt) {
    const real = dt / s.rate, p = mine(s);
    s.sw += real; s.st += dt; s.safe -= dt; s.dashing -= dt; s.rested -= dt;
    s.rate = s.sw < .25 && !(s.was && s.was.jump < 0) ? .3 : Math.min(1, s.rate + real * 1.5);
    if (i.pressed) s.emit("touch", { x: i.x, y: i.y });
    let want = 46;
    if (i.down) {
      const dx = i.x - HOME.x, dy = i.y - HOME.y, far = Math.hypot(dx, dy);
      if (far > 8) {
        const to = Math.atan2(dy, dx), rate = Math.max(3, 6.2 - p[5] * .55 - 0);
        // A moray flicks right round and bolts.
        if (p[3] && far > 40 && s.rested <= 0 && Math.abs(wrap(to - s.h)) > 2.3) { s.h = to; s.dashing = .2 + p[3] * .03; s.rested = Math.max(.9, 2.3 - p[3] * .28); s.emit("dash"); }
        else s.h = wrap(turn(s.h, to, dt * rate));
        want = 50 + 100 * clamp((far - 8) / 60, 0, 1);
      } else want = p[4] ? 20 + p[4] * 14 : 20;
    }
    if (s.dashing > 0) want = 330 + p[3] * 25;
    s.v = mix(s.v, want, Math.min(1, dt * (s.dashing > 0 ? 30 : 7)));
    shift(s, -Math.cos(s.h) * s.v * dt, -Math.sin(s.h) * s.v * dt);
    let hunters = s.cs.reduce((n, c) => n + (c.kinds[0] && (c.state === "notice" || c.state === "lunge")), 0);
    // The water is never quiet for long: after a short lull the nearest mouth comes for you.
    s.lull = hunters || s.moons.length || !s.swallows || s.sw < 1 ? 0 : s.lull + dt;
    s.keen = s.lull > 2.2 ? s.cs.reduce((a, c) => c.kinds[0] && !c.vast && c.sated <= 0 && c.state === "swim" && (!a || Math.hypot(c.x, c.y) < Math.hypot(a.x, a.y)) ? c : a, null)?.id ?? 0 : 0;
    for (const c of s.cs) { const was = c.state; swim(s, c, dt, hunters); if (was === "swim" && c.state === "notice") hunters++; }
    for (const c of s.cs) if (!c.gone && !s.over && c.state === "lunge" && c.kinds[0] && !c.vast && s.swallows) eats(s, c);
    for (const c of s.cs) if (!c.gone && !s.over && meet(s, c)) break;
    s.cs = s.cs.filter(c => !c.gone && (c.vast || Math.abs(c.x) < 640 && Math.abs(c.y) < 800));
    for (const m of s.moons) {
      // A moon waits, and never lets you lose it.
      const d = Math.hypot(m.x, m.y);
      if (d > 330) { m.x *= 330 / d; m.y *= 330 / d; }
      if (d < 62 && s.sw > 1.2) { moonrise(s, m); break; }
    }
    stock(s);
    // Until something has eaten you once there is no hurry at all, nor while the moons are up.
    if (s.sw > 1 && s.swallows && !s.moons.length) s.glow -= dt * burn(s);
    if (s.glow < .28 && !s.low) { s.low = true; s.emit("faint"); } else if (s.glow > .4) s.low = false;
    if (s.glow <= 0 && !s.over) { s.glow = 0; s.end((s.t - s.hurt < 6 ? "A bite from " + s.biter + " left you dark," : s.st > 70 ? "You lingered and your light ran out," : "Your light ran out,") + nigh(s)); }
    s.meter = s.glow; s.note = "";
    s.heat = clamp(.15 + s.skins.length * .08 + s.depth * .1 + (hunters ? .2 : 0), 0, 1);
  },
  draw(g, s) {
    const deep = [["#020a1a", "#04182e", "#062a44"], ["#030a20", "#0a1540", "#122363"], ["#0a0718", "#1b0f36", "#2b1850"]][s.depth % 3];
    // The water and its light are all soft, so they are painted small, a few times a second,
    // and stretched. A full screen of gradients every frame is what a phone cannot afford.
    g.imageSmoothingEnabled = true; g.drawImage(water(s, deep), -30, -30, 460, 820);
    // Something vast, a long way down. It comes nearer with every sea.
    const roam = (v, span) => ((v % span) + span) % span - span / 2;
    if (s.sea !== "vast") {
      const vx = 200 + roam(s.ox * .07 + s.real * 11, 1100), vy = 250 + roam(s.oy * .07 + 90, 900), size = 110 + s.depth * 16;
      glow(g, vx, vy, size * 2.2, "#1d5f8f", .2 + s.depth * .03); creature(g, vx, vy, .18 + Math.sin(s.real * .1) * .15, 5, size, s.real * .9, ["#01040c", "#123456", "#4f8fc4"], null, false, .6 + s.depth * .04);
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
    const q0 = clamp(s.sw / PULL, 0, 1), ease = q0 < .3 ? 0 : 1 - Math.pow(1 - (q0 - .3) / .7, 3), was = s.was;
    // The camera leans in for the meal, then lets go of everything.
    const punch = was?.eaten ? 1 + .55 * Math.sin(clamp(s.sw / .66, 0, 1) * Math.PI) : 1, z = (was ? Math.exp(Math.log(was.z) * (1 - ease)) : 1) * punch, glide = was ? Math.pow((1 - clamp(s.sw / .34, 0, 1)), 2) : 0;
    g.save(); g.translate(HOME.x + (was?.x ?? 0) * glide, HOME.y + (was?.y ?? 0) * glide); g.scale(z, z); g.translate(-HOME.x, -HOME.y);
    for (const moon of s.moons) moonface(g, s, at(moon));
    for (const c of s.cs) if (!c.kinds[0]) { const q = at(c), r = radius(c), col = SKINS[(c.id % 5) + 1]; if (z === 1 && away(q)) continue; glow(g, q.x, q.y, r * 3.2, col[1], .42); creature(g, q.x, q.y, c.h, 0, r * .85, c.ph * 2, col); }
    const hunters = s.cs.filter(c => c.kinds[0]), busy = hunters.filter(c => c.state === "notice" || c.state === "lunge");
    // The charge is drawn under the bodies, with a ring round whoever it would take.
    // One mouth matters at a time: the one about to charge (or the one waiting for you, or
    // the nearest), and whoever it would eat. Everything else sinks back into the dark.
    const near = list => list.reduce((a, c) => !a || Math.hypot(c.x, c.y) < Math.hypot(a.x, a.y) ? c : a, null);
    const focus = s.swallows ? near(busy) ?? near(hunters.filter(c => c.sated > 0)) ?? near(hunters.filter(c => Math.hypot(c.x, c.y) < 330)) : null;
    const prey = focus && !focus.vast ? inPath(s, focus) : null, lit8 = c => !focus || c === focus || c === prey || c.vast;
    const marked = prey && busy.includes(focus) ? [prey] : [];
    let veiled = !focus;
    for (const c of hunters.slice().sort((a, b) => lit8(a) - lit8(b))) {
      if (!veiled && lit8(c)) { veiled = true; g.fillStyle = "rgba(2,6,20,.62)"; g.fillRect(HOME.x - 700, HOME.y - 900, 1400, 1800); if (busy.includes(focus)) chargePath(g, s, focus); }
      const q = at(c), r = radius(c), col = c.vast ? VAST_SKIN : SKINS[top(c)], m = mouthOf(c); if (z === 1 && (q.x < -r * 3 || q.x > 400 + r * 3 || q.y < 60 - r * 3 || q.y > 770 + r * 3)) continue;
      const no = shut(s, c), good = lined(s, c) && !no, d = Math.hypot(c.x, c.y), awake = c.state === "notice" || c.state === "lunge", close = clamp((300 + r - d) / 130, 0, 1);
      // The way in, shown as a beam out of the mouth.
      if ((close > 0 && c.state !== "rest" && c.state !== "gulp" || awake) && !no) {
        const wide = cone(s, c), far = 62 + r * 1.1, mx = HOME.x + m.x, my = HOME.y + m.y, shade = g.createRadialGradient(mx, my, 0, mx, my, far), tone = good ? "255,214,70" : awake ? "255,70,100" : "130,190,255";
        shade.addColorStop(0, "rgba(" + tone + "," + (good ? .6 : awake ? .42 : .24) + ")"); shade.addColorStop(1, "rgba(" + tone + ",0)");
        g.save(); g.globalAlpha = awake ? 1 : close; g.globalCompositeOperation = "lighter"; g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, far, c.h - wide * .8, c.h + wide * .8); g.closePath(); g.fillStyle = shade; g.fill(); g.restore();
      }
      glow(g, q.x, q.y, r * 2.6, awake ? "#ff3b6a" : col[1], awake ? .45 : .24);
      const open = no ? 0 : c.state === "lunge" || c.state === "gulp" ? 1 : c.state === "notice" ? .35 + .5 * clamp(c.at / s.k.warn, 0, 1) : c.state === "rest" ? .15 : .2 + (good && d < 190 ? .55 : 0);
      if (c.vast) vastBody(g, s, c, open, good && d < 340); else monster(g, s, c, open, good && d < 280 && c.state !== "rest");
      if (marked.includes(c)) { ring(g, q.x, q.y, r * 1.9 + Math.sin(s.real * 12) * 3, "#ffe27a", 3.5); }
      if (c.state === "notice") {
        const t = clamp(c.at / s.k.warn, 0, 1);
        ring(g, q.x, q.y, r * (2.6 - 1.4 * t), "#ff4d74", 2 + t * 3);
        const bx = clamp(q.x, 26, 374), by = clamp(q.y - r - 24, 146, 660); glow(g, bx, by, 26, "#ff3b6a", .9); text(g, "!", bx, by, 30 + 8 * (1 - t), "#fff");
      }
    }
    // You. Your own light is what is left of you.
    {
      const me = headOf(s), col = SKINS[me], beat = 1 + Math.sin(s.real * (s.glow < .28 ? 14 : 3)) * (s.glow < .28 ? .18 : .05), blink = s.safe > 0 && s.sw > 1 && s.tick % 16 < 8;
      const eating = was?.eaten && s.sw < .62;
      if (!eating) glow(g, HOME.x, HOME.y, (40 + 100 * s.glow) * beat, col[1], .2 + .35 * s.glow); if (!eating) ring(g, HOME.x, HOME.y, (28 + 40 * s.glow) * beat, col[1] + "40", 1.5);
      // Where your nose points.
      for (let n = 1; !eating && n <= 4; n++) { g.globalAlpha = .75 - n * .15; disc(g, HOME.x + Math.cos(s.h) * (R * SNOUT[me] + 5 + n * 11), HOME.y + Math.sin(s.h) * (R * SNOUT[me] + 5 + n * 11), 3.4 - n * .5, "#ffffff"); }
      g.globalAlpha = 1;
      if (s.dashing > 0) for (let n = 1; n <= 3; n++) creature(g, HOME.x - Math.cos(s.h) * n * 20, HOME.y - Math.sin(s.h) * n * 20, s.h, me, R, s.real * 9, col, null, false, .4 - n * .1);
      // The meal, seen from outside: everything else dims, the mouth closes over the little
      // light you were, it slides down inside, and the whole great body catches fire.
      if (eating) {
        const dim = .68 * (1 - clamp((s.sw - .38) / .24, 0, 1)); g.fillStyle = "rgba(0,2,10," + dim + ")"; g.fillRect(HOME.x - 700, HOME.y - 900, 1400, 1800);
        const down = clamp((s.sw - .03) / .27, 0, 1), lit = clamp((s.sw - .28) / .1, 0, 1), swell = 1 + .2 * Math.sin(clamp((s.sw - .28) / .3, 0, 1) * Math.PI);
        const old = SKINS[was.kind], nose = R * SNOUT[me];
        glow(g, HOME.x, HOME.y, R * (3 + 4 * lit), "#ffb020", (.1 + .5 * lit) * (1 - clamp((s.sw - .42) / .2, 0, 1)));
        creature(g, HOME.x, HOME.y, s.h, me, R * swell, s.real * 5, lit > .5 && s.sw < .46 ? ["#b86a08", "#ffe27a", "#ffffff"] : col, 1 - clamp((s.sw - .1) / .18, 0, 1), false, .7);
        const sx = -was.x / was.z, sy = -was.y / was.z, mx = Math.cos(s.h) * nose * .8, my = Math.sin(s.h) * nose * .8, early = clamp(down / .4, 0, 1), late = clamp((down - .4) / .6, 0, 1);
        const x = HOME.x + mix(mix(sx, mx, early), 0, late), y = HOME.y + mix(mix(sy, my, early), 0, late), size = R / was.z * (1 - .45 * late);
        if (lit < 1) { glow(g, x, y, size * 3, "#ffffff", .65); creature(g, x, y, Math.atan2(my - sy, mx - sx) || s.h + Math.PI, was.kind, size, s.real * 14, [old[1], "#ffffff", "#ffffff"]); }
      } else creature(g, HOME.x, HOME.y, s.h, me, R, s.real * (4 + s.v / 14), [col[1], "#ffffff", "#ffffff"], null, false, blink ? .35 : 1);
    }
    // What each mouth would make you, and what it pays. This is the choice.
    const shown = s.swallows ? s.cs.filter(c => c.kinds[0] && !c.vast) : [];
    const aim = list => list.reduce((a, c) => !a || Math.hypot(c.x, c.y) < Math.hypot(a.x, a.y) ? c : a, null);
    const lead = aim(shown.filter(c => c.state === "notice" || c.state === "lunge")) ?? aim(shown.filter(c => c.sated > 0)) ?? aim(shown);
    if (s.sw > PULL && lead) for (const c of [lead, inPath(s, lead)].filter(Boolean)) {
      const q = at(c); if (away(q) || c.vast || Math.hypot(c.x, c.y) > 330) continue;
      const r = radius(c), x = clamp(q.x, 60, 340), y = clamp(q.y + r + 18, 176, 642), twice = c.kinds.includes(SEAS[s.sea].loves);
            text(g, "+" + short(pays(s, c)), x, y, c.kinds.length > 1 || twice ? 19 : 15, twice || c.kinds.length > 1 ? "#ffe27a" : SKINS[top(c)][1]);
    }
    g.restore();
    for (const moon of s.moons) moonwords(g, s, moon);
    // The moon swallows the whole sea: it closes round you as a ring of light and draws shut.
    if (was?.moon && s.sw < 1.5) {
      const q = clamp(s.sw / 1.5, 0, 1), big = 520 * Math.pow(1 - q, 2) + 24, fade = 1 - Math.pow(q, 3);
      const hole = g.createRadialGradient(HOME.x, HOME.y, big * .55, HOME.x, HOME.y, big + 90);
      hole.addColorStop(0, "rgba(255,246,200,0)"); hole.addColorStop(.35, "rgba(255,240,180," + .95 * fade + ")"); hole.addColorStop(.6, "rgba(190,170,110," + .6 * fade + ")"); hole.addColorStop(1, "rgba(2,6,20," + .92 * fade + ")");
      g.fillStyle = hole; g.fillRect(-60, -60, 520, 880);
      for (let i = 0; i < 24; i++) { const a = i * 2.4 + s.sw * 2, d = big + 8 + (i % 5) * 7; glow(g, HOME.x + Math.cos(a) * d, HOME.y + Math.sin(a) * d, 12, "#fff6c8", fade); }
    }
    if (was?.moon && s.sw > .18 && s.sw < 2.6) {
      const sea = SEAS[s.sea];
      g.globalAlpha = clamp(Math.min((s.sw - .18) * 8, (2.6 - s.sw) * 3), 0, 1);
      text(g, sea.name, 200, 180, 26, sea.boss ? "#ff9db0" : "#fff6d0"); words(g, sea.rule, 200, 208, 340, 16, "#dfe9ff", "center", 2, 800);
      // The end of the run is announced once, when the first setup is long behind you.
      if (s.depth === 2) words(g, "The Vast wants " + kindsNeeded(s) + " kinds of skin", 200, 244, 340, 15, "#8fb4ff", "center", 2, 800);
      g.globalAlpha = 1;
    } else { const say = lesson(s); if (say) words(g, say, 200, s.swallows ? 184 : 250, 360, s.swallows ? 20 : 26, "#fff6d0", "center", 2, 800); }
    wardrobe(g, s); chart(g, s);
    // What is coming from off the edge of the screen.
    for (const c of s.cs) {
      if (!c.kinds[0]) continue;
      const q = at(c); if (!away(q)) continue;
      const x = clamp(q.x, 13, 387), y = clamp(q.y, 140, 660), a = Math.atan2(q.y - y, q.x - x), size = c.vast ? 16 : c.kinds.length > 1 ? 11 : 7, col = c.vast ? "#8fb4ff" : SKINS[top(c)][1];
      glow(g, x, y, size * 3, col, .7); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(size, 0); g.lineTo(-size * .7, -size * .8); g.lineTo(-size * .7, size * .8); g.closePath(); g.fillStyle = col; g.fill(); g.restore();
      if (c.vast) text(g, "the Vast", clamp(x - Math.cos(a) * 44, 50, 350), clamp(y - Math.sin(a) * 30, 146, 660), 15, "#cfe0ff");
    }
    // The dark closes in as your light runs low.
    const dark = clamp(1 - s.glow / .55, 0, 1);
    if (dark > 0) { const shade = g.createRadialGradient(HOME.x, HOME.y, 90, HOME.x, HOME.y, 460 - 190 * dark); shade.addColorStop(0, "rgba(0,0,6,0)"); shade.addColorStop(1, "rgba(0,0,6," + (.9 * dark) + ")"); g.fillStyle = shade; g.fillRect(-40, 0, 480, 800); }
  },
  fx: {
    touch(k, e) { k.ring(e.x, e.y, 30, "#bff4ff", 2, .4); k.sound("tick", .05); },
    snack(k, e) { k.sound("note", 4 + (e.n - 1) % 8, .13, .2); k.burst(e.x, e.y, "#bff4ff", { n: 7, speed: 110, size: 3.2 }); k.ring(HOME.x, HOME.y, 30, "#bff4ff", 2, .25); },
    notice(k, e) { k.sound("drop", e.big ? -9 : -3, .22); k.buzz(12); },
    lunge(k) { k.sound("swish", .9); },
    dash(k) { k.sound("swish", 1); k.ring(HOME.x, HOME.y, 70, "#ff6fd8", 3, .3); k.buzz(10); },
    miss(k, e) { k.sound("swish", .4); k.sound("note", 9, .1, .3); k.say(HOME.x + 62, HOME.y - 30, "+1", "#ffe27a", 22); },
    // One mouth goes down another: the best moment that is not yours.
    feast(k, e) {
      k.sound("gulp", 1); k.sound("thud", .8); k.sound("chord", [e.ate * 2, e.by * 2 + 4, e.by * 2 + 9], .12, .08); k.shake(9);
      k.burst(e.x, e.y, SKINS[e.ate][1], { n: 26, speed: 260, size: 5, life: .8 }); k.ring(e.x, e.y, 110, "#ffe27a", 5, .55); k.ring(e.x, e.y, 60, SKINS[e.ate][1], 4, .35); k.say(clamp(e.x, 80, 320), clamp(e.y - 50, 190, 640), "+" + e.gain, "#ffe27a", Math.min(56, 18 + 6 * String(e.gain).length)); k.flash("#ffe27a", .12); k.burst(e.x, e.y, "#ffe27a", { n: 30, speed: 420, size: 3.5, life: .8 }); k.ring(e.x, e.y, 200, "#ffe27a", 4, .7); k.buzz(25, 30, 45);
    },
    chew(k, e) { k.sound("bad"); k.sound("snap", 1); k.shake(14); k.flash("#ff2452", .38); k.burst(e.x, e.y, "#ff6a86", { n: 30, speed: 300, size: 5 }); k.buzz(60, 40, 60); },
    peel(k, e) { k.sound("snap", 1); k.burst(HOME.x, HOME.y, SKINS[e.skin][1], { n: 34, speed: 260, size: 5, life: .9 }); if (e.skin) k.say(HOME.x, HOME.y - 54, KINDS[e.skin].name + " torn off", "#ff8da3", 22); else k.say(HOME.x, HOME.y - 54, "bitten", "#ff8da3", 22); },
    shrug(k) { k.sound("thud", 1); k.sound("snap", .5); k.shake(8); k.ring(HOME.x, HOME.y, 90, "#6fe08a", 6, .4); k.say(HOME.x, HOME.y - 54, "shrugged off", "#8dffb0", 22); },
    emptied(k) { k.sound("drop", -5, .3); k.shake(6); k.burst(HOME.x, HOME.y, "#ff6a86", { n: 20, speed: 200, size: 3.5 }); },
    // The multiplier breaks where you can see it.
    snapped(k, e) { k.sound("snap", 1); k.sound("drop", -10, .4); k.shake(18); k.flash("#ff2452", .3); k.burst(200, 150, "#ffab4a", { n: 20 + e.was * 2, speed: 380, size: 6, life: 1.1 }); k.ring(200, 150, 120, "#ff6a86", 7, .5); k.say(200, 214, "×" + e.was + " broken", "#ff6a86", 38); k.buzz(90, 50, 90); },
    spit(k, e) { k.sound("drop", -4, .3); k.shake(5); k.say(HOME.x, HOME.y - 54, e.why, "#ff9db0", 20); },
    rise(k) { k.sound("chord", [0, 7, 12, 16], .14, .08);  },
    gulp(k, e) {
      const low = e.deep + e.sea;
      k.sound("gulp", 1); k.sound("thud", 1); k.sound("chord", [low, low + 2, low + 4, low + 5, low + 7, low + 9], .075, .075);
      if (e.skins > 1) k.sound("chord", [low + 10, low + 12, low + 14, low + 16, low + 19], .11, .07);
      if (e.straight) { k.sound("note", low + 12, .3, .7); k.ring(HOME.x, HOME.y, 150, "#ffffff", 3, .5);  }
      const big = e.skins > 1;
      if (big) { k.flash("#ffffff", .35); for (let i = 1; i < 4; i++) k.ring(HOME.x, HOME.y, 160 + i * 130, i % 2 ? "#ff6fd8" : "#4fd8ff", 9 - i * 2, .7 + i * .25); k.burst(HOME.x, HOME.y, "#ffffff", { n: 60, speed: 620, size: 5, life: 1.2 }); k.sound("chord", [low + 19, low + 21, low + 23, low + 26], .16, .09); k.buzz(80, 40, 120); }
      k.shake(big ? 18 : 8); k.flash("#ffdf80", .14);
      k.burst(HOME.x, HOME.y, "#ffe27a", { n: big ? 34 : 18, speed: 520, size: 3.5, life: .7 });
      k.ring(HOME.x, HOME.y, 240, "#ffe9a0", 6, .7);
      const size = Math.min(58, 18 + 6 * String(e.gain).length);
      k.say(HOME.x, HOME.y - 112, "+" + e.gain, "#ffffff", size); k.buzz(30, 20, 80);
    },
    moon(k, e) { k.sound("chord", [0, 4, 7, 9, 12, 14, 16, 19], .12, .09); k.sound("thud", 1); k.flash("#fff3c4", .4); k.shake(10); for (let i = 0; i < 4; i++) k.ring(HOME.x, HOME.y, 130 + i * 90, "#fff3c4", 8 - i, .9 + i * .2); k.burst(HOME.x, HOME.y, "#fff3c4", { n: 70, speed: 480, size: 5, life: 1.3 }); if (e.pearl) k.say(HOME.x, HOME.y + 130, PEARLS[e.pearl].name, "#ffe9a0", 26); k.buzz(80, 40, 120); },
    vast(k) { k.sound("chord", [-12, -5, 0, 4, 7, 12, 16, 19, 24], .2, .11); k.sound("thud", 1); k.flash("#cfe0ff", .6); k.shake(16); for (let i = 0; i < 6; i++) k.ring(HOME.x, HOME.y, 100 + i * 100, "#cfe0ff", 10 - i, 1 + i * .25); k.burst(HOME.x, HOME.y, "#cfe0ff", { n: 120, speed: 520, size: 6, life: 1.6 }); k.buzz(120, 60, 200); },
    faint(k) { k.sound("drop", -8, .25); k.say(HOME.x, HOME.y + 56, "fading", "#ff9db0", 18); },
    end(k, e, s) { k.burst(HOME.x, HOME.y, SKINS[headOf(s)][1], { n: 34, speed: 130, size: 4, life: 1.4 }); if (s.won) k.sound("chord", [5, 9, 12, 16, 19, 24], .12, .09); },
  },
  // Point the nose some way round the clock, gently or flat out, for a moment or a while.
  moves(s) {
    const hold = (x, y, time) => ({ path: [[0, x, y], [time, x, y]] }), list = [hold(HOME.x, HOME.y, .2), hold(HOME.x + 26, HOME.y, .2)];
    const toward = (x, y, time) => { const d = Math.hypot(x, y) || 1; list.push(hold(HOME.x + x / d * 75, HOME.y + y / d * 75, time)); };
    for (const time of [.14, .4]) for (let i = 0; i < 12; i++) list.push(hold(HOME.x + Math.cos(i / 12 * TAU) * 75, HOME.y + Math.sin(i / 12 * TAU) * 75, time));
    // At a creature, or at the water in front of its mouth.
    for (const c of s.cs) if (c.kinds[0]) {
      const reach = radius(c) * SNOUT[top(c)] + 60;
      toward(c.x, c.y, .3); toward(c.x + Math.cos(c.h) * reach, c.y + Math.sin(c.h) * reach, .6);
    }
    for (const m of s.moons) toward(m.x, m.y, .6);
    return list;
  },
  worth(s) {
    const near = Math.max(0, ...s.cs.filter(c => c.kinds[0]).map(c => (c.kinds.length * 2 - 1) * (1 - Math.hypot(c.x, c.y) / 560)));
    return s.glow * 150 + s.depth * 300 + s.got + food(s) * 4 + near * 8 + (s.moons.length ? 100 - Math.min(...s.moons.map(m => Math.hypot(m.x, m.y))) / 3 : 0);
  },
  // Players with the same hand who want different things, for depth.mjs.
  players: {
    planner: { ...plan() },
    "never lures": { ...plan(), lures: () => false },
    "always lures": { ...plan(), careful: false, lures: () => true },
    "blind to pearls": { ...plan(), feed: () => 1 },
    careless: { want: () => 0, feed: () => 4, lures: () => false, moon: () => 0 },
    hasty: { ...plan(), feed: () => 0, lures: () => false },
    greedy: { ...plan(), feed: () => 9, lures: () => false },
    timid: { ...plan(), feed: () => 3, lures: () => false, flees: true },
    ...Object.fromEntries([1, 2, 3, 4, 5].map(k => ["only " + SHORT[k].toLowerCase(), { ...plan(), want: (s, c) => c.kinds.filter(q => q === k).length * 100 + (c.kinds.length - 1) }])),
    ...Object.fromEntries(["stomach", "glut", "fast", "three", "long", "clasp", "hide", "warm"].map(id => ["loves " + id, { ...plan(), moon: (s, m) => m.pearl === id ? 10 : 0 }])),
    grazer: { ...plan(), feed: s => s.sea === "picky" ? 5 : s.sea === "thin" ? 2 : 6, lures: () => false, moon: (s, m) => ({ glut: 9, stomach: 8, hide: 5 })[m.pearl] ?? 0 },
    rusher: { ...plan(), feed: () => 0, lures: () => false, moon: (s, m) => ({ fast: 9, clasp: 3 })[m.pearl] ?? 0 },
    lurer: { ...plan(), careful: false, lures: s => s.glow > .2 && s.sea !== "vast", moon: (s, m) => ({ three: 9, long: 8, warm: 6 })[m.pearl] ?? 0 },
    "any moon": { ...plan(), moon: () => 0 },
  },
  // What this run was made of: every pearl taken from a moon, and the skins it ended in.
  build: s => [...s.chose, ...new Set(s.skins.map(k => SHORT[k].toLowerCase()))],
  tally: s => ({ sea: s.depth + 1, stages: s.depth + (s.won ? 1 : 0), swallows: s.swallows, cooked: s.cooked, doubles: s.doubles, bitten: s.bitten, slipped: s.slipped }),
  // A person's way of playing it: feed, set two mouths up, choose, get in front, go in. It
  // sees a charge coming a third of a second late, and its finger shakes.
  hand: (who, shake = 8) => (s, m) => {
    const to = (x, y) => { const d = Math.hypot(x, y) || 1; if (m.n % 18 === 0 || m.wx == null) { m.wx = m.r.in(-shake, shake); m.wy = m.r.in(-shake, shake); } return { down: true, x: HOME.x + x / d * 80 + m.wx, y: HOME.y + y / d * 80 + m.wy }; };
    const slow = () => ({ down: true, x: HOME.x, y: HOME.y });
    const far = c => Math.hypot(c.x, c.y), mouths = s.cs.filter(c => c.kinds[0] && !c.vast), vast = s.cs.find(c => c.vast);
    const nearest = list => list.reduce((a, b) => !a || far(b) < far(a) ? b : a, null);
    if (s.moons.length) { const moon = s.moons.reduce((a, b) => who.moon(s, b) > who.moon(s, a) ? b : a); return to(moon.x, moon.y); }
    m.seen ??= {};
    const awake = s.cs.filter(c => c.kinds[0] && (c.state === "notice" || c.state === "lunge"));
    for (const c of awake) m.seen[c.id] ??= s.t;
    for (const id in m.seen) if (!awake.some(c => c.id === +id)) delete m.seen[id];
    const threat = nearest(awake.filter(c => s.t - m.seen[c.id] >= .3));
    const need = s.sea === "vast" ? kindsNeeded(s) - new Set(s.skins).size : 0;
    const feed = s.sea === "vast" ? 4 : who.feed(s), fed = s.food >= feed || s.glow < .3;
    // What it would swallow now. A shut mouth is not on offer.
    const value = c => shut(s, c) ? -1e6 : who.want(s, c) - far(c) / (s.glow < .4 ? 2 : 7);
    const pick = list => list.reduce((a, b) => !a || value(b) > value(a) ? b : a, null);
    const enter = c => {
      const r = radius(c), fx = Math.cos(c.h), fy = Math.sin(c.h), along = -c.x * fx - c.y * fy, off = Math.abs(-c.x * fy + c.y * fx);
      if (along > r * .7 && off < 16 + r * .3) return to(c.x + fx * r, c.y + fy * r);
      const out = r * SNOUT[top(c)] + 70, side = Math.sign(-c.x * -fy + -c.y * fx) || 1, wide = along < 0 ? r + 60 : 0;
      return to(c.x + fx * out - fy * side * wide, c.y + fy * out + fx * side * wide);
    };
    const step = c => { const side = Math.sign(-Math.cos(s.h) * Math.sin(c.h) + Math.sin(s.h) * Math.cos(c.h)) || 1; return to(-Math.sin(c.h) * side, Math.cos(c.h) * side); };
    // The end of it.
    if (vast && need <= 0 && tasty(s)) {
      if (vast.state === "lunge" && s.t - (m.seen[vast.id] ?? s.t) >= .3 && !lined(s, vast)) return step(vast);
      if (threat && !threat.vast && !lined(s, threat)) return step(threat);
      return enter(vast);
    }
    const singles = mouths.filter(c => c.kinds.length < (has(s, "three") ? 3 : 2) && far(c) < 360);
    const luring = who.lures(s) && s.swallows >= 2 && singles.length >= 1 && mouths.length >= 2 && !mouths.some(c => c.made && !shut(s, c)) && s.cooked < 99;
    if (threat && s.swallows) {
      const best = Math.max(-1e6, ...mouths.map(value));
      const takes = value(threat) > -1e5 && !who.flees && (fed || s.glow < .4) && value(threat) > best - 4 && !(luring && threat.kinds.length === 1 && s.glow > .5 && m.tries < 3);
      if (threat.vast) return step(threat);
      if (takes) return to(threat.x, threat.y);
      // Put someone else behind you, then get out of the way.
      if (luring && threat.state === "notice") {
        const prey = nearest(singles.filter(c => c !== threat));
        if (prey) { const dx = threat.x - prey.x, dy = threat.y - prey.y, d = Math.hypot(dx, dy) || 1, q = clamp(d * .4, 55, 95); return to(prey.x + dx / d * q, prey.y + dy / d * q); }
      }
      if (threat.state === "notice" && s.t - m.seen[threat.id] < s.k.warn - .1) return slow();
      return step(threat);
    }
    const dots = s.cs.filter(c => !c.kinds[0] && far(c) < 280 && !mouths.some(q => Math.hypot(c.x - q.x, c.y - q.y) < radius(q) * 2));
    if (!fed && dots.length && s.swallows) { m.aim = 0; const q = nearest(dots); return to(q.x, q.y); }
    if (luring && s.glow > .45 && singles.length >= 2 && (m.waited ?? 0) < 2.5) {
      // Get between the two nearest and wait to be noticed.
      const a = nearest(singles), b = nearest(singles.filter(c => c !== a));
      if (Math.hypot(a.x - b.x, a.y - b.y) < 330) {
        m.waited = (m.waited ?? 0) + 1 / 120;
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; return Math.hypot(x, y) < 16 ? slow() : to(x, y);
      }
    }
    if (m.sw !== s.swallows + s.cooked) { m.sw = s.swallows + s.cooked; m.waited = 0; }
    let c = mouths.find(q => q.id === m.aim && value(q) > -1e5);
    if (!c || m.n % 90 === 0) { const good = pick(mouths); c = good && (!c || value(good) > value(c) + 5) ? good : c; m.aim = c?.id; }
    if (!c || value(c) < -1e5) { const q = nearest(dots); return q ? to(q.x, q.y) : slow(); }
    return enter(c);
  },
  tricks: {
    "hold up": () => ({ down: true, x: 200, y: 250 }),
    "lazy circle": (s, m) => ({ down: true, x: 200 + 80 * Math.cos(m.n / 50), y: 430 + 80 * Math.sin(m.n / 50) }),
    "tight spin": (s, m) => ({ down: true, x: 200 + 60 * Math.cos(m.n / 18), y: 430 + 60 * Math.sin(m.n / 18) }),
    "back and forth": (s, m) => ({ down: true, x: 200, y: (m.n / 90 | 0) % 2 ? 560 : 300 }),
  },
};
