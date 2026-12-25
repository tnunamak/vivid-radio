// A line of ten swordsmen. Each blow swings at your eye through three marks, and every blow puts a
// new number on each. Block on a mark and your force is multiplied by its number, but each mark
// works once: only a cut brings them back. A late mark can grow higher and is harder to hit, so
// every blow asks which mark to spend on it: is this as good as that mark gets, or is another
// worth keeping for a better blow? A mark at its highest number burns. A cut goes through him and
// through as many men behind as it reaches, and a cut that fells nobody can still be the right one.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix } from "../kit/run.mjs";
import { sky, glow, disc, ring, line, box, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

/* ---- The rules ---- */

// Where a blade can come from, left round to right. Down is never his: down is your slash.
export const WAYS = [Math.PI, -Math.PI * .75, -Math.PI / 2, -Math.PI / 4, 0];
const LEFT = -1, ABOVE = 0, RIGHT = 1, sideOf = way => way < 2 ? LEFT : way > 2 ? RIGHT : ABOVE;
export const LINE = 10, BASE = 10;
export const HEALTH = [60, 500, 2500, 7000, 30000, 70000, 200000, 500000, 1200000, 6000000];
const bossAt = n => n === 4 || n === 9;
const REACT = .62; // No blow, however fast, shows its side and its numbers for less than this before it lands.
const GRACE = .035, OPEN = .24, FALL = .27, SWAP = .3, STALL = .22;
const SLOW = 0, EVEN = 1, FAST = 2, LONG = [1.3, .8, .34], READY = [.56, .5, .46], NEAR = .045;

// The marks on the path of his blade. The first and the last are only there with a card. `pay` is
// the number while he teaches; after that every blow draws one of `rolls` for each mark. Without
// new numbers the order would not matter: a set used up pays the same product whichever came first.
const MARK = [
  { from: .1, to: .3, pay: 2, rolls: [2, 2, 5], hue: "#7fd8ff" },
  { from: .3, to: .6, pay: 2, rolls: [2, 3, 6], hue: "#ffffff" },
  { from: .6, to: .85, pay: 3, rolls: [2, 4, 9], hue: "#ffd45e" },
  { from: .85, to: 1, pay: 4, rolls: [3, 6, 12], hue: "#ff4a3d" },
  { from: .95, to: 1, pay: 6, rolls: [5, 9, 18], hue: "#ff5ad0" },
];
const DAWN = 0, WHITE = 1, GOLD = 2, RED = 3, HAIR = 4;

// How each man fights. `ways` are the odds of each side; `mix` the odds of a slow, an even and a
// fast blow. A man is his mix: it decides which marks are easy to take from him.
export const FOES = {
  pupil: { name: "The Pupil", line: "Slow and honest.", ways: [3, 0, 2, 0, 3], mix: [3, 1, 0], hue: "#ff6b5e", hat: 0 },
  hasty: { name: "The Hasty", line: "Mostly fast blows, two at a time.", ways: [2, 1, 1, 1, 2], mix: [1, 1, 4], run: [2, 2], hue: "#f5b93d", hat: 1 },
  mule: { name: "The Mule", line: "Nearly always from the same side.", ways: [2, 1, 1, 1, 2], mix: [2, 1, 2], from: "same", hue: "#53c79a", hat: 2 },
  dancer: { name: "The Dancer", line: "Left, right. Slow, fast.", ways: [2, 2, 0, 2, 2], mix: [1, 0, 1], from: "other", hue: "#ff78b4", hat: 3 },
  tower: { name: "The Tower", line: "Most blows fall from above.", ways: [1, 0, 6, 0, 1], mix: [3, 0, 2], hue: "#4fa3ff", hat: 4 },
  drunk: { name: "The Drunk", line: "Some blows hang, then fall.", ways: [2, 1, 2, 1, 2], mix: [1, 2, 1], stall: .5, hue: "#c58bff", hat: 5 },
  storm: { name: "The Storm", line: "Blow after blow, no rest.", ways: [2, 1, 2, 1, 2], mix: [1, 2, 2], run: [3, 4], hue: "#7fd8ff", hat: 1 },
  liar: { name: "The Liar", line: "His blade lies. His eyes do not.", ways: [2, 1, 1, 1, 2], mix: [2, 1, 2], feint: .5, hue: "#b7f04a", hat: 6 },
  still: { name: "The Still One", line: "He waits. Wait longer.", ways: [2, 1, 2, 1, 2], mix: [1, 1, 2], stall: 1, hue: "#e8ecff", hat: 7 },
  master: { name: "The Master", line: "Everything you have met.", ways: [2, 2, 2, 2, 2], mix: [1, 1, 2], run: [1, 3], feint: .25, stall: .25, hue: "#ffd45e", hat: 8 },
};

export const TRICKS = {
  twice: { name: "Red Twice", tint: "#ff4a3d", line: "The red mark works twice before you cut.", first: true },
  dawn: { name: "First Light", tint: "#7fd8ff", line: "A new mark, the moment he moves. Small numbers, but easy.", first: true },
  hair: { name: "Hairline", tint: "#ff5ad0", line: "A new mark, a hair from your eye. It can pay \u00d718." },
  full: { name: "Full Set", tint: "#ffffff", line: "Use every mark, and the last one pays double.", first: true },
  opener: { name: "Drawn Blade", tint: "#ffe9a8", line: "Your force starts at 20, not 10.", first: true },
  whet: { name: "Whetstone", tint: "#b9c3d8", line: "Every cut adds 4 to your starting force, until you are hit.", first: true },
  roof: { name: "Roof", tint: "#4fa3ff", line: "Block from above, and the mark stays open." },
  quick: { name: "Quick Eyes", tint: "#f5b93d", line: "Fast blows pay double.", first: true },
  follow: { name: "Follow Through", tint: "#ff9a3c", line: "After a cut that fells nobody, your force starts at double." },
  look: { name: "Long Look", tint: "#9ff5e8", line: "Every blade takes a quarter longer to reach you.", first: true },
  scar: { name: "Scar", tint: "#d99a7a", line: "A wound takes half your force, not all of it." },
  blood: { name: "First Blood", tint: "#ff7a6b", line: "The first mark you use after a cut pays double.", first: true },
  same: { name: "Same Side", tint: "#53c79a", line: "Block the same side twice running, and the second pays double.", first: true },
  stand: { name: "Last Stand", tint: "#ffb066", line: "On your last heart, every mark pays double." },
  drink: { name: "Clean Win", tint: "#7be36a", line: "Fell a man without a wound: a heart back." },
};
export const LADDER = [
  "Everyone may lie with his blade.",
  "Every man takes half as much again to fell.",
  "A wrong flick loses all your force.",
  "Cutting two men gives no heart back.",
  "Two hearts.",
  "Every blow is faster.",
];
const has = (s, id) => s.tricks.includes(id);
export const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");
const healthOf = (s, at) => Math.round((HEALTH[at] ?? 0) * s.k.health * (s.level >= 2 ? 1.5 : 1));

// How far a blow has come, 0 to 1, after t seconds. Some stop part of the way and then fall.
export function reach(b, t) {
  if (!b.stall) return t / b.long;
  const at = STALL * b.long; return t < at ? t / b.long : t < at + b.stall ? STALL : STALL + (t - at - b.stall) / b.long;
}
export const whenAt = (b, u) => u * b.long + (b.stall && u > STALL ? b.stall : 0);

// The marks this player has, and how many times each still works before a cut.
export function marks(s) {
  const list = [];
  for (let id = 0; id < 5; id++) if ((id !== DAWN || has(s, "dawn")) && (id !== HAIR || has(s, "hair"))) list.push({ id, ...MARK[id], to: id === RED && has(s, "hair") ? .95 : MARK[id].to, left: (id === RED && has(s, "twice") ? 2 : 1) - s.used[id] });
  return list;
}
// A thumb a hair off a mark that still works gets that mark. Red has to be earned.
function aimed(s, u, long) {
  const list = marks(s); if (under(list, u)?.left > 0) return u; const e = NEAR / long;
  const q = list.find(q => q.left > 0 && q.id < RED && u > q.from - e && u < q.to + e); return q ? clamp(u, q.from, q.to - .001) : u;
}
// The number this blow puts on a mark, and whether it is the highest that mark ever shows.
export const offers = (q, blow) => blow?.pays?.[q.id] ?? q.pay, burns = (q, blow) => q.left > 0 && !!blow?.pays && offers(q, blow) === q.rolls[2];
const under = (list, u) => { let hit = null; for (const q of list) if (u >= q.from) hit = q; return hit; };
// What a block pays when the blade is at u, and which tricks paid. The number on the screen, the
// block itself and every simulated player ask this one function.
export function pays(s, u, blow, list = marks(s)) {
  const q = under(list, u), fired = []; if (!q || q.left < 1) return { m: 1, mark: q?.id ?? -1, spent: !!q, fired };
  let m = offers(q, blow); const stays = has(s, "roof") && sideOf(blow.way) === ABOVE;
  if (stays) fired.push("roof");
  if (has(s, "quick") && blow.pace === FAST) { m *= 2; fired.push("quick"); }
  if (has(s, "full") && !stays && list.reduce((n, w) => n + w.left, 0) === 1) { m *= 2; fired.push("full"); }
  if (has(s, "blood") && !stays && !s.used.some(n => n)) { m *= 2; fired.push("blood"); }
  if (has(s, "same") && s.side === sideOf(blow.way)) { m *= 2; fired.push("same"); }
  if (has(s, "stand") && s.hearts === 1) { m *= 2; fired.push("stand"); }
  if (q.id === RED && s.used[RED]) fired.push("twice");
  if (q.id === DAWN) fired.push("dawn"); if (q.id === HAIR) fired.push("hair");
  return { m, mark: q.id, spent: false, stays, fired };
}
const start = s => (has(s, "opener") ? 20 : BASE) + (has(s, "whet") ? 4 * s.whet : 0);
const halved = (s, force) => Math.max(start(s), Math.round(force / 2));
const now = s => s.phase === "strike" ? clamp(reach(s.blow, s.pt), 0, 1) : 0;
const clear = s => { s.used = [0, 0, 0, 0, 0]; s.force = start(s); s.gold = s.force >= s.hp; };

const weighed = (r, odds) => { let at = r() * odds.reduce((a, b) => a + b, 0); for (let i = 0; i < odds.length; i++) if ((at -= odds[i]) < 0) return i; return odds.length - 1; };
// The next side he strikes from. His habits are what a player learns.
export function aims(r, foe, last) {
  let odds = foe.ways;
  if (last != null && foe.from === "same") odds = odds.map((q, i) => sideOf(i) === last ? q * 9 : q);
  if (last != null && foe.from === "other") odds = odds.map((q, i) => sideOf(i) === -last ? q : 0);
  return weighed(r, odds);
}
// He gets angrier with every blow, and after a dozen he loses patience: no fight can be put off for ever.
const haste = s => Math.max(.45, Math.pow(.984, s.fury) * Math.pow(.96, Math.max(0, s.fury - 12))) * (1 - .012 * s.at) * (has(s, "look") ? 1.25 : 1) * (s.level >= 6 ? .84 : 1) * s.k.pace;
function wind(s) {
  const foe = FOES[s.line[s.at]], r = s.r, teach = s.lesson < 2;
  if (s.run <= 0) s.run = foe.run ? foe.run[0] + r.int(foe.run[1] - foe.run[0] + 1) : 1;
  // The first two blows of all come from two sides, so the rule is seen and not guessed.
  const way = teach ? s.lesson ? 4 : 0 : aims(r, foe, s.last); let pace = teach ? SLOW : weighed(r, foe.mix);
  const lies = !teach && r() < Math.max(foe.feint ?? 0, s.level >= 1 && s.at ? .18 : 0), hangs = !lies && pace !== FAST && r() < (foe.stall ?? 0), h = haste(s);
  if (lies) pace = EVEN;
  const long = Math.max(lies ? 1 : .26, LONG[pace] * h), ready = Math.max(s.open ? .34 : .18, READY[pace] * h * (s.flow ? .6 : 1), REACT - long);
  let shown = way; if (lies) do shown = r.int(5); while (sideOf(shown) === sideOf(way));
  s.blow = { way, shown, lies, pace, long, ready, stall: hangs ? r.in(.3, .7) : 0, id: s.next++, pays: s.lesson < 9 ? null : MARK.map(q => r.pick(q.rolls)) };
  s.phase = "wind"; s.pt = 0; s.on = -1; s.emit("wind", { way: shown, pace });
  if (s.blow.pays && !s.lit) { s.lit = true; s.emit("lit"); }
}
function come(s) { s.phase = "come"; s.pt = 0; clear(s); s.chain = 0; s.fury = 0; s.last = null; s.side = null; s.run = 0; s.flow = false; s.open = false; s.clean = true; s.blow = null; s.nicks = []; const foe = FOES[s.line[s.at]]; s.note = foe.name; s.max = healthOf(s, s.at); s.meter = s.hp / s.max; s.heat = .3 + s.at * .05; s.emit("foe", { n: s.at }); }

// What one cut of this force would do to the line: how many fall, and what is left of the next.
export function through(s, force) {
  let at = s.at, hp = s.hp, left = force, n = 0, harm = 0;
  while (at < LINE && left >= hp) { left -= hp; harm += hp; at++; n++; hp = healthOf(s, at); if (at >= LINE || bossAt(at)) { left = 0; break; } }
  return { n, at, hp: hp - left, harm: harm + left };
}
// A long fight is worth less: half the score once he has lost patience, then a quarter.
export const share = s => s.fury > 40 ? .25 : s.fury > 20 ? .5 : 1;
function cut(s, a) {
  const was = s.at, q = through(s, s.force), force = s.force, who = s.line[was];
  s.score += Math.round(q.harm * share(s)) * Math.max(1, q.n); s.most1 = Math.max(s.most1, force); s.hp = q.hp; s.at = q.at; if (q.n) s.lesson = 9; s.open = false;
  s.gash = { a, t: s.real, n: q.n, who, men: s.line.slice(was, was + q.n) }; s.falls = 1; s.stop = q.n ? .16 : .07; s.meter = s.at < LINE ? s.hp / healthOf(s, s.at) : 0; s.whet++;
  s.emit("cut", { a, force, fell: q.n, share: clamp(q.harm / s.max, 0, 1) });
  if (!q.n) { s.nicks = [...s.nicks.slice(-5), { a, big: clamp(q.harm / s.max, .08, 1) }]; clear(s); if (has(s, "follow")) { s.force *= 2; s.gold = s.force >= s.hp; } s.chain = 0; s.flow = false; s.run = 0; wind(s); return; }
  const back = (q.n > 1 && s.level < 4 ? q.n - 1 : 0) + (has(s, "drink") && s.clean ? 1 : 0), heal = Math.min(back, s.most - s.hearts);
  if (heal > 0) { s.hearts += heal; s.emit("heal", { n: heal }); }
  s.phase = "dead"; s.pt = 0;
  if (s.at >= LINE) s.win("All ten are down. Your best cut was " + comma(s.most1) + ".");
}
function parry(s, at) {
  const b = s.blow; let u = at;
  // While he teaches, a block always finds a mark that still works.
  if (s.lesson < 2) { const list = marks(s); if (!(under(list, u)?.left > 0)) u = list.find(q => q.left > 0).from + .05; }
  else u = aimed(s, u, b.long);
  const q = pays(s, u, b), hit = blade(u, b.way), was = s.force, hot = q.m > 1 && offers(MARK[q.mark], b) === MARK[q.mark].rolls[2] && !!b.pays;
  // Off the marks, half your force goes: waiting for a better blow is never free.
  s.force = q.m > 1 ? Math.round(s.force * q.m) : halved(s, s.force); s.chain++; s.fury += q.m > 1 ? 1 : 4; s.last = s.side = sideOf(b.way); s.run--;
  if (q.m > 1 && !q.stays) s.used[q.mark]++;
  s.met = { way: b.way, x: Math.round(hit.x), y: Math.round(hit.y), t: s.real, u, mark: q.m > 1 ? q.mark : -1 }; s.fired = q.fired; s.stop = q.m === 1 ? .02 : q.mark === HAIR ? .15 : q.mark === RED ? .1 : .045;
  s.flow = s.run > 0; s.open = !s.flow; s.phase = "reel"; s.pt = 0;
  const gold = s.force >= s.hp, fresh = gold && !s.gold; s.gold = gold;
  // The lesson goes on until he can be felled: a slash too soon only costs the force it held.
  if (s.lesson !== 1 || gold) s.lesson++;
  // Wrong flicks can use up a whole set before he is ready to fall: light the marks again.
  if (s.lesson < 2 && !marks(s).some(q => q.left > 0)) s.used = [0, 0, 0, 0, 0];
  s.emit("parry", { u, mark: s.met.mark, spent: q.spent, x: s.met.x, y: s.met.y, way: b.way, n: s.chain, up: s.force / was, fired: q.fired.length, fresh, hot });
}
function wounded(s) {
  const b = s.blow, foe = FOES[s.line[s.at]], lost = s.force;
  s.hearts--; s.hurt = 1; s.stop = .16; s.clean = false; s.chain = 0; s.run = 0; s.flow = false; s.open = false; s.last = sideOf(b.way); s.side = null; s.whet = 0;
  if (has(s, "scar")) { s.force = Math.max(start(s), Math.round(s.force / 2)); s.gold = s.force >= s.hp; } else clear(s);
  s.met = null; s.lostAt = s.real; s.emit("ouch", { way: b.way, lost });
  if (s.hearts <= 0) { s.end(foe.name + "\u2019s " + ["slow", "", "fast"][b.pace] + (b.pace === EVEN ? "" : " ") + "blow from " + ["the left", "above", "the right"][sideOf(b.way) + 1] + " got you. " + (lost >= s.hp ? "You had the force to fell him." : "He had " + comma(s.hp) + " left. You held " + comma(lost) + ".")); return; }
  s.phase = "hurt"; s.pt = 0;
}

const TRICK = id => ({ id, name: TRICKS[id].name, line: TRICKS[id].line, tint: TRICKS[id].tint });
function draft(s) {
  const foe = FOES[s.line[s.at]], pool = Object.keys(TRICKS).filter(id => !has(s, id) && (s.drafts > 1 || TRICKS[id].first)).map(TRICK);
  s.drafts++; offer(s, { title: foe.name, line: foe.line, cards: deal(s, pool) });
}

// One flick a touch, so lifting a thumb never strikes twice.
function flicked(s, i) {
  if (i.pressed) s.finger = { x: i.x, y: i.y, t: s.real, done: false };
  const f = s.finger; if (!f) return null; let act = null;
  if (!f.done) for (const p of i.trail) { const dx = p.x - f.x, dy = p.y - f.y; if (Math.hypot(dx, dy) > 20) { act = { a: Math.atan2(dy, dx), back: Math.min(.06, s.real - f.t) }; f.done = true; break; } }
  if (!i.down) s.finger = null;
  return act;
}
const apart = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);

/* ---- Simulated players: one pair of hands, different wishes ---- */

const cdf = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), p = .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
// Aim at the middle of a mark on a blow this long: how likely is each mark, and a wound?
const spot = q => q.id >= RED ? q.from + (q.to - q.from) * .4 : (q.from + q.to) / 2;
function odds(list, aim, long, shaky) {
  const c = spot(aim) * long, up = u => cdf(((u >= 1 ? long + GRACE : u * long) - c) / shaky);
  const e = NEAR / long, free = q => q.left > 0 && q.id < RED;
  // Neighbours give up the sliver beside a mark that still works.
  return { hit: list.map((q, n) => { const lo = free(q) && !(list[n - 1]?.left > 0) ? q.from - e : q.left < 1 && n && free(list[n - 1]) ? q.from + e : q.from, hi = free(q) && !(list[n + 1]?.left > 0) ? q.to + e : q.left < 1 && list[n + 1] && free(list[n + 1]) ? q.to - e : q.to; return Math.max(0, up(Math.min(1, hi)) - up(lo)); }), wound: 1 - up(1) };
}
// What a whole set of marks is worth to these tricks, for each blow it takes.
export function yields(s, tricks) {
  const t = { ...s, tricks, side: null, used: [0, 0, 0, 0, 0], whet: Math.max(3, s.whet) }; let best = 0, f = start(t), n = 0;
  while (n < 9) { const free = marks(t).filter(q => q.left > 0).sort((a, b) => b.pay - a.pay)[0]; if (!free) break; const q = pays(t, spot(free), { way: 0, pace: n % 2 ? FAST : SLOW }); f *= q.m; t.used[free.id]++; n++; best = Math.max(best, f / (n + .4)); }
  return best * (tricks.includes("roof") ? 1.7 : 1) * (tricks.includes("follow") ? 2 : 1);
}
// Nine blows that stand for all: every pair of low, middle and high numbers on two marks, once.
const DRAWS = [0, 1, 2].flatMap(a => [0, 1, 2].map(b => [a, b, (a + b) % 3])).map(([a, b, c]) => [MARK[0].rolls[c], MARK[1].rolls[a], MARK[2].rolls[b], MARK[3].rolls[c], MARK[4].rolls[a]]);
const USUAL = { way: 0, pace: EVEN, pays: [3, 4, 5, 7, 10] };
// Looks past this blow at the numbers the next may bring, as a player who knows the man would.
export function think(s, shaky, wish) {
  const foe = FOES[s.line[s.at]], h = haste(s), list0 = marks(s), rate = yields(s, s.tricks) * (wish.rate ?? 1), pain = rate * 2 * (wish.pain ?? 1) * [0, 26, 14, 8][Math.min(3, s.hearts)], all = foe.mix.reduce((a, b) => a + b, 0), memo = new Map(), chances = new Map();
  const chance = (t, list, aim, long) => { const key = aim.id + ":" + long + ":" + t.used.join(""); if (!chances.has(key)) chances.set(key, odds(list, aim, long, shaky)); return chances.get(key); };
  const worth = f => { const q = through(s, f); return q.harm + q.n * rate * 2; };
  const after = (t, d) => { const key = t.used.join("") + ":" + t.force + ":" + d; if (memo.has(key)) return memo.get(key); let v = worth(t.force); if (d > 0) v = Math.max(v, onward(t, d)); else { let f = t.force, n = 0; for (const q of marks(t)) for (let j = 0; j < q.left; j++) { f *= Math.pow(pays(t, spot(q), USUAL).m, .9); n++; } if (n) v = Math.max(v, worth(f) - rate * n * 1.3); } memo.set(key, v); return v; };
  const onward = (t, d) => { let sum = 0; foe.mix.forEach((o, pace) => { if (o) for (const pays of DRAWS) sum += o / all / DRAWS.length * best(t, { way: 0, pace, pays }, Math.max(.26, LONG[pace] * h), d - 1).v; }); return sum - rate; };
  const best = (t, blow, long, d) => {
    const off = { ...t, force: halved(t, t.force) }, list = marks(t), next = list.map(q => { const p = pays(t, spot(q), blow, list); if (p.m === 1) return after(off, d); const used = t.used.slice(); if (!p.stays) used[q.id]++; return after({ ...t, used, force: t.force * p.m, side: null }, d); });
    // Meeting the blade before any mark is always there: safe, worth nothing, and he tires of it.
    let top = { v: after(off, d) - rate * .3, aim: { id: WHITE, from: .05, to: .05 } };
    for (const aim of list) { if (aim.left < 1 || (wish.safe && aim.id > GOLD)) continue; const o = chance(t, list, aim, long); let v = o.wound * (start(t) * .5 - pain), rest = 1 - o.wound; o.hit.forEach((p, n) => { v += p * next[n]; rest -= p; }); v += Math.max(0, rest) * after(off, d); if (v > top.v) top = { v, aim }; }
    return top;
  };
  const base = { tricks: s.tricks, used: s.used, force: s.force, whet: s.whet, hearts: s.hearts, side: s.side };
  return { aim: () => best(base, s.blow, s.blow.long, 1).aim, cut: () => worth(s.force) >= best(base, s.blow, s.blow.long, 1).v - rate, free: list0.filter(q => q.left > 0) };
}
// Which mark to go for, and whether to cut now, for each kind of wish.
function plans(s, wish, shaky, r) {
  const list = marks(s), free = list.filter(q => q.left > 0 && !(wish.safe && q.id > GOLD)), kills = through(s, s.force).n > 0;
  // With enough to fell him, a slow blow and a mark still open may be worth a second man.
  const more = wish.full && s.hearts > 1 && s.blow.pace !== FAST && free.some(q => through(s, s.force * pays(s, spot(q), s.blow).m).n > through(s, s.force).n);
  // The lazy one: the same spot on every blow, whatever comes, and a slash as soon as that spot is used.
  if (wish.at) return { aim: () => ({ id: GOLD, from: wish.at, to: wish.at }), cut: () => kills || !(under(list, wish.at)?.left > 0) };
  if (!wish.order) { const t = think(s, shaky, wish); return { aim: t.aim, cut: () => !free.length || (wish.full ? (kills && !more) || (s.force > start(s) * 1.5 && !free.some(q => odds(list, q, s.blow.long, shaky).hit[list.indexOf(q)] > .6)) : t.cut()) }; }
  // The critics': the latest mark he can hit, no mark when he can hit none, a slash when all are dark or he would fall.
  // `burning` takes a burning mark first of all, `most` the highest number, `luck` the best for its mark.
  if (wish.order === "reach") {
    const can = free.filter(q => odds(list, q, s.blow.long, shaky).hit[list.indexOf(q)] > .55), most = by => can.reduce((a, q) => !a || by(q) >= by(a) ? q : a, null), hot = wish.burning ? can.find(q => burns(q, s.blow)) : wish.most ? most(q => offers(q, s.blow)) : wish.luck ? most(q => offers(q, s.blow) / q.rolls.reduce((a, b) => a + b)) : null;
    return { aim: () => hot || can[can.length - 1] || { id: WHITE, from: .05, to: .05 }, cut: () => !free.length || kills || (!can.length && s.force > start(s)) };
  }
  const way = { up: q => q[0], down: q => q[q.length - 1], any: q => q[r.int(q.length)], mid: q => q[Math.floor(q.length / 2)] }[wish.order];
  return { aim: () => free.length ? way(free) : list[1], cut: () => !free.length || kills || (wish.any && s.chain >= wish.any) };
}
const flick = (m, a) => { m.go = { a, n: 0, x: 200 - Math.cos(a) * 20, y: 560 - Math.sin(a) * 20 }; return { down: true, x: m.go.x, y: m.go.y }; };
const bell4 = r => (r() + r() + r() + r() - 2) * 1.73;
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, shaky = .026 + (1 - skill) * .08, slow = .24 + (1 - skill) * .16;
    if (m.go) { const g = m.go; if (++g.n < 6) return { down: true, x: g.x + Math.cos(g.a) * g.n * 11, y: g.y + Math.sin(g.a) * g.n * 11 }; m.go = null; m.rest = 4; return { down: false }; }
    if (m.rest > 0) { m.rest--; return { down: false }; }
    // The last look before a cut is at the blow already on its way: he may cut to be rid of it.
    if (s.open && s.phase === "reel" && m.sure !== s.next) { m.sure = s.next; m.will = !marks(s).some(q => q.left > 0); m.at = s.real + slow; m.seen = m.will ? s.next : -1; }
    if (s.open && (s.phase === "wind" || m.will)) { if (s.phase === "wind" && m.seen !== s.blow.id) { m.seen = s.blow.id; m.will = plans(s, wish, shaky, m.r).cut(); m.at = s.real + slow * .75 + Math.abs(bell4(m.r)) * .02; } if ((m.will || s.held) && s.real >= m.at) { m.will = false; return flick(m, Math.PI / 2); } }
    if (s.phase !== "strike") return { down: false };
    const b = s.blow; if (m.id !== b.id) { m.id = b.id; m.cool = 0; m.when = whenAt(b, spot(plans(s, wish, shaky, m.r).aim())) - .02 + bell4(m.r) * shaky * (b.stall ? 1.3 : 1); m.miss = m.r() < (1 - skill) * .025; m.fooled = b.lies && m.r() < (1 - skill) * .3; }
    const seen = b.lies ? whenAt(b, SWAP) + slow : slow - b.ready;
    if (s.real < m.cool || !(s.held || s.pt >= Math.max(m.when, m.fooled ? 0 : seen))) return { down: false };
    const way = m.miss ? (b.way + 2) % 5 : m.fooled && s.pt < seen + .1 ? b.shown : b.way; m.miss = m.fooled = false; m.cool = s.real + .2 + slow * .4; return flick(m, WAYS[way]);
  };
}
function outlook(s, tricks) {
  const foe = FOES[s.line[s.at]], fast = foe.mix[FAST] / foe.mix.reduce((a, b) => a + b, 0);
  return Math.log(yields(s, tricks)) + (tricks.includes("look") ? .75 : 0) + (tricks.includes("drink") ? .7 : 0) + (tricks.includes("scar") ? .3 : 0) - (tricks.includes("hair") ? 1.2 + fast * .5 : 0) + (tricks.includes("quick") ? .6 + fast * .4 : 0) + (tricks.includes("follow") ? .3 : 0) + (tricks.includes("whet") ? .3 : 0) + (tricks.includes("same") ? foe.from === "same" ? 1 : foe.from === "other" ? 0 : .5 : 0) + (tricks.includes("stand") && s.hearts > 1 ? .2 : 0);
}
const named = (ask, ids) => { for (const id of ids) { const i = ask.cards.findIndex(q => q.id === id); if (i >= 0) return i; } return 0; };
const wise = (s, ask) => { const values = ask.cards.map(c => outlook(s, [...s.tricks, c.id])); return values.indexOf(Math.max(...values)); };
const only = (...ids) => ({ pick: (s, ask) => named(ask, ids) });
const players = {
  planner: { full: true, pick: wise }, "cuts early": { pick: wise },
  careless: { order: "any", pick: (s, ask, r) => r.int(ask.cards.length) },
  "early to late": { order: "up", pick: wise }, "always the latest": { order: "down", pick: wise }, "middle first": { order: "mid", pick: wise },
  timid: { safe: true, order: "down", pick: (s, ask) => named(ask, ["dawn", "look", "opener", "whet", "drink", "scar"]) },
  "latest he can hit": { order: "reach", pick: wise }, "burning first else latest": { order: "reach", burning: true, pick: wise }, "biggest he can hit": { order: "reach", most: true, pick: wise }, "best for its mark": { order: "reach", luck: true, pick: wise },
  "one safe spot": { at: .45, pick: wise }, "one late spot": { at: .9, pick: wise },
  "slash at once": { any: 1, order: "down", pick: (s, ask, r) => r.int(ask.cards.length) },
  "only red": only("twice", "hair", "quick", "look"), "only cuts": only("follow", "whet", "opener", "twice"), "only sets": only("full", "dawn", "opener"), "only quick": only("whet", "opener", "quick", "roof"), "only edge": only("stand", "blood", "same", "quick"), "only safe": only("drink", "look", "scar", "dawn"),
};

/* ---- The picture ---- */

// His blade is drawn from the hilt to the tip, and the tip runs down one curve from his side to
// your eye. The marks lie on that curve, so where the blade is and what it pays are one sight.
const curve = (a, b, c, e) => (1 - e) * (1 - e) * a + 2 * e * (1 - e) * b + e * e * c;
function hold(u, way) {
  const a = WAYS[way], cx = Math.cos(a), cy = Math.sin(a), e = u * (.82 + .18 * u), up = way === 2;
  return { x: 200 + cx * mix(70, 62, e) + (up ? 16 : 0), y: 410 + cy * mix(78, 24, e), tx: up ? curve(212, 384, 212, e) : curve(200 + cx * 162, 200 + cx * 232, 200 + cx * 34, e), ty: up ? curve(222, 372, 652, e) : curve(352 + cy * 172, 524 + cy * 120, 656, e), k: 1 + 3.4 * e * e };
}
const lerp = (h, q, p) => ({ x: mix(h.x, q.x, p), y: mix(h.y, q.y, p), tx: mix(h.tx, q.tx, p), ty: mix(h.ty, q.ty, p), k: mix(h.k, q.k, p) });
const along = (h, p) => ({ x: mix(h.x, h.tx, p), y: mix(h.y, h.ty, p) });
function blade(u, way) { return along(hold(u, way), .74); }
const GUARD = { x: 226, y: 462, tx: 176, ty: 356, k: 1 };
const HOURS = [["#2b0d24", "#5c1733", "#d2563c", "#ffb066"], ["#0b1030", "#2a2360", "#6a4a9c", "#e6e0ff"], ["#1c0410", "#5a0c1c", "#b3202c", "#ff7a50"], ["#20304e", "#8a5a78", "#ffb46e", "#fff2c4"]];
const shape = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], n) => g[n ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };

function sword(g, h, color) {
  const a = along(h, -.08), b = along(h, .84), c = along(h, 1), d = Math.hypot(c.x - a.x, c.y - a.y) || 1, nx = -(c.y - a.y) / d, ny = (c.x - a.x) / d, wa = 4, wb = 6 * h.k;
  const body = [[a.x + nx * wa, a.y + ny * wa], [b.x + nx * wb, b.y + ny * wb], [c.x, c.y], [b.x - nx * wb, b.y - ny * wb], [a.x - nx * wa, a.y - ny * wa]];
  g.beginPath(); body.forEach(([x, y], n) => g[n ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#160816"; g.lineWidth = 8; g.stroke(); g.fillStyle = color; g.fill();
  shape(g, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [b.x - nx * wb, b.y - ny * wb], [a.x - nx * wa, a.y - ny * wa]], "#ffffff80");
  const q = along(h, .04); line(g, [{ x: q.x + nx * 13, y: q.y + ny * 13 }, { x: q.x - nx * 13, y: q.y - ny * 13 }], "#160816", 7);
}
const swept = (from, to, way, inner) => { const out = [], back = []; for (let j = 0; j <= 7; j++) { const h = hold(mix(from, to, j / 7), way), q = along(h, inner); out.push([h.tx, h.ty]); back.unshift([q.x, q.y]); } return [...out, ...back]; };
// A piece of the road the end of his blade runs down. It widens as it nears you.
const road = (u, way) => along(hold(u, way), .86);
function band(from, to, way, more) {
  const out = [], back = []; for (let j = 0; j <= 6; j++) { const u = mix(from, to, j / 6), q = road(u, way), a = road(u - .02, way), b = road(u + .02, way), d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = 15 + 17 * u + more, nx = -(b.y - a.y) / d * w, ny = (b.x - a.x) / d * w; out.push([q.x + nx, q.y + ny]); back.unshift([q.x - nx, q.y - ny]); }
  return [...out, ...back];
}
// The marks on the path. One that still works is bright and says what it pays; a used one is a
// dark gap. The one his blade is in now swells.
function path(g, s, list, way, u, show) {
  for (const q of list) {
    const live = q.left > 0, inside = u >= q.from && (u < q.to || q.to === 1), past = u >= q.to && q.to < 1, pts = band(q.from + .012, q.to - .012, way, inside ? 6 : 0), mid = road((q.from + q.to) / 2, way);
    if (!past && burns(q, s.blow)) {
      // As high as this mark ever goes: tongues of flame stand off the outer edge of the mark.
      g.globalAlpha = show; glow(g, mid.x, mid.y, 88, "#ff9a3c", .9);
      const out = Math.abs(pts[3][0] - 200) > Math.abs(pts[10][0] - 200) ? pts : pts.slice().reverse();
      for (let j = 0; j < 6; j++) { const a = out[j], b = out[j + 1], o = out[13 - j], dx = a[0] - o[0], dy = a[1] - o[1], d = Math.hypot(dx, dy) || 1, far = 23 + 9 * Math.sin(s.real * 17 + j * 2.4); shape(g, [a, b, [(a[0] + b[0]) / 2 + dx / d * far, (a[1] + b[1]) / 2 + dy / d * far - 6]], j % 2 ? "#ffd45e" : "#ff8a2c"); }
    }
    g.beginPath(); pts.forEach(([x, y], n) => g[n ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.lineJoin = "round";
    g.globalAlpha = show * (past ? .2 : live ? inside ? 1 : .82 : .7); g.fillStyle = live ? q.hue : "#12060f"; g.fill();
    g.globalAlpha = show * (past ? .15 : live ? .9 : .45); g.strokeStyle = live ? "#160816" : q.hue; g.lineWidth = live ? 3 : 1.5; g.stroke();
    if (!live || past) continue;
    g.globalAlpha = show; const m = pays(s, spot(q), s.blow, list).m, size = (q.id === DAWN ? 17 : q.id === HAIR ? 19 : 24) * (m > 9 ? .8 : 1) + (inside ? 8 : 0), ink = q.id === RED ? "#fff" : "#1a0814"; text(g, "\u00d7" + m, mid.x, mid.y, size, ink, "center", 900); if (q.left > 1) for (const d of [-6, 6]) disc(g, mid.x + d, mid.y + size * .75, 3.5, ink);
  }
  g.globalAlpha = 1;
}
const HATS = [
  (g, c) => { for (const d of [-1, 1]) shape(g, [[200 + d * 16, 286], [200 + d * 42, 250], [200 + d * 37, 302]], c); },
  (g, c) => { shape(g, [[190, 282], [200, 236], [210, 282]], c); disc(g, 200, 282, 11, c); },
  (g, c) => { shape(g, [[124, 304], [200, 250], [276, 304]], "#2a1524"); line(g, [{ x: 128, y: 304 }, { x: 272, y: 304 }], c, 5); },
  (g, c) => { for (const d of [-1, 0, 1]) { disc(g, 200 + d * 26, 278 - (d ? 0 : 9), 14, c); disc(g, 200 + d * 26, 278 - (d ? 0 : 9), 5, "#fff"); } },
  (g, c) => { shape(g, [[166, 298], [172, 226], [228, 226], [234, 298]], "#1b0b20"); line(g, [{ x: 168, y: 284 }, { x: 232, y: 284 }], c, 9); },
  (g, c) => { line(g, [{ x: 204, y: 282 }, { x: 240, y: 252 }, { x: 262, y: 270 }], c, 9); },
  (g, c) => { for (const d of [-1, 1]) line(g, [{ x: 200 + d * 22, y: 292 }, { x: 200 + d * 54, y: 268 }, { x: 200 + d * 44, y: 232 }], c, 9); },
  (g, c) => { ring(g, 200, 312, 60, c, 4); },
  (g, c) => { for (const d of [-1, 1]) shape(g, [[200 + d * 4, 284], [200 + d * 62, 216], [200 + d * 30, 292]], c); disc(g, 200, 276, 9, "#fff"); },
];
// One man, his chest at (200, 404). Everything he is about to do shows in his hands, and what he
// means shows in which way he looks.
function man(g, foe, { h, look = 0, shut = false, lean = 0, tall = 1, color = "#fff", ink = "#1c0a22" }) {
  g.save(); g.translate(200, 700); g.rotate(lean * .07); g.scale(tall, tall); g.translate(-200, -700);
  g.beginPath(); g.moveTo(152, 366); g.quadraticCurveTo(168, 440, 160, 478); g.quadraticCurveTo(112, 600, 92, 712); g.lineTo(308, 712); g.quadraticCurveTo(288, 600, 240, 478); g.quadraticCurveTo(232, 440, 248, 366); g.quadraticCurveTo(200, 342, 152, 366); g.fillStyle = ink; g.fill();
  shape(g, [[180, 360], [220, 360], [200, 432]], foe.hue); shape(g, [[160, 466], [240, 466], [243, 488], [157, 488]], foe.hue); shape(g, [[196, 488], [226, 488], [238, 640], [214, 650]], foe.hue);
  line(g, [{ x: 186, y: 500 }, { x: 160, y: 706 }], "#ffffff14", 4);
  const hx = 200 + look * 6; g.save(); g.translate(look * 6, 0); disc(g, 200, 314, 44, ink); disc(g, 200, 318, 36, foe.hue); HATS[foe.hat](g, foe.hue); g.restore();
  // Eyes: two bright cuts in a dark band. They slide to the side he means to use.
  const ex = hx + look * 11; g.save(); g.beginPath(); g.arc(hx, 318, 36, 0, TAU); g.clip(); g.fillStyle = ink; g.fillRect(hx - 40, 306, 80, 21); g.restore();
  for (const d of [-1, 1]) if (shut) line(g, [{ x: ex + d * 13 - 6, y: 313 }, { x: ex + d * 13 + 6, y: 320 }], "#fff", 3); else { shape(g, [[ex + d * 6, 319], [ex + d * 21, 310], [ex + d * 20, 321], [ex + d * 8, 324]], "#fff"); }
  g.restore();
  if (h) arms(g, foe, { h, lean, color, ink });
}
function arms(g, foe, { h, lean = 0, color = "#fff", ink = "#1c0a22" }) {
  const p = along(h, -.03), q = along(h, -.13), r = 13;
  for (const [d, to] of [[-1, q], [1, p]]) { const sx = 200 + d * 42 + lean * 20, sy = 378, mx = (sx + to.x) / 2 + d * 26, my = (sy + to.y) / 2 + 30; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(mx, my, to.x, to.y); g.strokeStyle = foe.hue; g.lineWidth = 34; g.lineCap = "round"; g.stroke(); g.strokeStyle = ink; g.lineWidth = 29; g.stroke(); }
  sword(g, h, color); disc(g, p.x, p.y, r, "#f3c9a6"); disc(g, q.x, q.y, r, "#e2b08a");
}
const shownWay = (s, u) => s.blow.lies && u < SWAP ? s.blow.shown : s.blow.way;
// How he stands at this moment. A slow blow is drawn far back; a fast one starts short, and shivers.
function stance(s) {
  const b = s.blow, sway = Math.sin(s.world * 2.2) * 5, side = way => Math.cos(WAYS[way]);
  const cocked = (way, pace) => { const h = hold(0, way), q = hold(.16, way); if (pace === SLOW) { h.tx += side(way) * 14 + (way === 2 ? 22 : 0); h.ty -= way === 2 ? 14 : 40; h.y -= 14; } else if (pace === FAST) { h.tx = mix(q.x, q.tx, .82) + Math.sin(s.real * 70) * 2.5; h.ty = mix(q.y, q.ty, .82); } return h; };
  if (s.phase === "strike") {
    const u = now(s), way = shownWay(s, u), swap = b.lies && u >= SWAP && u < SWAP + .12, h = u < .14 ? lerp(cocked(way, b.pace), hold(.14, way), u / .14) : swap ? lerp(hold(u, b.shown), hold(u, way), (u - SWAP) / .12) : hold(u, way);
    return { h, look: side(b.way), lean: side(way) * (1 - 1.6 * u), tall: 1 + .07 * u, u, way };
  }
  if (s.phase === "wind") { const e = 1 - Math.pow(1 - clamp(s.pt / Math.min(.16, b.ready), 0, 1), 2); return { h: lerp(GUARD, cocked(b.shown, b.pace), e), look: side(b.way) * e, lean: side(b.shown) * e * [1.7, 1, .5][b.pace], tall: b.pace === SLOW ? 1 + .04 * e : b.pace === FAST ? 1 - .04 * e : 1, u: 0, way: b.shown }; }
  if (s.phase === "reel" && s.met) { const e = Math.exp(-s.pt * 9), h = hold(0, s.met.way), dir = side(s.met.way); return { h: { ...h, tx: h.tx + dir * 60 * e, ty: h.ty - 70 * e }, look: 0, shut: true, lean: (dir || .4) * (1 + 1.6 * e), tall: 1 - .05 * e, u: 0, way: -1 }; }
  return { h: { ...GUARD, ty: GUARD.ty + sway }, look: 0, lean: sway * .01, u: 0, way: -1 };
}
// The men still waiting, on the ridge. Those the blade in your hand would also reach are lit.
function ridge(g, s, reached) {
  const busy = s.phase === "wind" || s.phase === "strike";
  for (let j = Math.min(4, LINE - 1 - s.at); j >= 1; j--) {
    const at = s.at + j, foe = FOES[s.line[at]], side = j % 2 ? -1 : 1, x = 200 + side * (j < 3 ? 142 : 88) , k = (j < 3 ? .3 : .22) * (bossAt(at) ? 1.25 : 1), lit = reached > j;
    if (lit) glow(g, x, 560, 74, "#ffd45e", .9);
    g.save(); g.globalAlpha = lit || !busy ? 1 : .4; g.translate(x, 616 + Math.sin(s.world * 1.7 + j) * 2); g.scale(k, k); g.translate(-200, -712); man(g, lit ? { ...foe, hue: "#ffe27a" } : foe, { ink: lit ? "#5a2408" : "#1c0a22" }); g.restore();
  }
}
function scene(g, s, reached, dead) {
  const [a, b, c, sun] = HOURS[s.at < 4 ? 0 : s.at < 7 ? 1 : s.at < 9 ? 2 : 3], st = dead ? null : stance(s), u = st?.u ?? 0; sky(g, s, a, b, c);
  if (u) { g.globalAlpha = .6 * u * u; g.fillStyle = "#0a0208"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
  glow(g, 200, 372, 300, sun, .5); disc(g, 200, 372, 138 + 8 * u, u >= .85 ? "#ff6a4a" : sun);
  g.fillStyle = "#1d0a1c"; g.beginPath(); g.moveTo(-60, s.H + 40); for (let x = -60; x <= 460; x += 20) g.lineTo(x, 612 + Math.sin(x * .03) * 7); g.lineTo(460, s.H + 40); g.fill();
  for (let n = 0; n < 14; n++) { const x = (n * 53) % 400, high = 40 + (n * 37) % 70, sway = Math.sin(s.world * 1.3 + n) * 9; line(g, [{ x, y: 620 }, { x: x + sway, y: 620 - high }], "#1d0a1c", 3); }
  if (s.at < LINE) ridge(g, s, reached);
  // Petals fall with the world's own clock, so they all but stop when the blade is close.
  for (let n = 0; n < 22; n++) { const fall = (s.world * (46 + n % 5 * 14) + n * 97) % 860 - 50, x = (n * 71 + s.world * 22 + Math.sin(s.world * 1.4 + n) * 26) % 460 - 30; g.save(); g.translate(x, fall); g.rotate(s.world * (1 + n % 3) + n); g.fillStyle = "#ffd0c0b0"; g.fillRect(-4, -2, 8, 4); g.restore(); }
  if (dead) { man(g, FOES[dead], { h: { x: 236, y: 474, tx: 330, ty: 560, k: 1 }, shut: true, ink: "#2a0a14" }); return st; }
  if (s.at >= LINE) return st;
  const foe = FOES[s.line[s.at]], arrive = s.phase === "come" ? 1 - Math.pow(1 - clamp(s.pt / .3, 0, 1), 3) : 1;
  g.save(); if (arrive < 1) { g.translate(200, 640); g.scale(.3 + .7 * arrive, .3 + .7 * arrive); g.translate(-200, -640); }
  const list = marks(s), lit = under(list, u), swing = s.phase === "strike" || s.phase === "wind"; st.color = u && lit ? lit.left > 0 ? lit.hue : "#8b7f92" : "#ffffff";
  man(g, foe, { ...st, h: null });
  // Every cut that did not fell him stays on him, as long as the share of him it took.
  g.save(); g.translate(200, 700); g.rotate((st.lean ?? 0) * .07); g.translate(-200, -700);
  s.nicks.forEach((q, n) => { const fresh = n === s.nicks.length - 1 ? Math.exp(-(s.real - s.gash.t) * 3) : 0, a = q.a + (n % 2 ? .55 : -.45), r = 24 + 62 * Math.sqrt(q.big), x = 200 + (n * 17) % 34 - 17, y = 400 + (n * 29) % 74; mark(g, x, y, r + 40 * fresh, a, "#160816", (10 + 10 * fresh) / r); mark(g, x, y, r + 40 * fresh, a, fresh > .3 ? "#fff" : "#ffd9a0", (4 + 9 * fresh) / r); });
  g.restore();
  if (swing && st.way >= 0) path(g, s, list, st.way, u, s.phase === "wind" ? clamp(s.pt / .12, 0, 1) : 1);
  if (u > .02) { g.globalAlpha = .4; shape(g, swept(Math.max(0, u - .17), u, st.way, .5), st.color); g.globalAlpha = 1; }
  arms(g, foe, st);
  // He is open. When there is enough to fell him, the line to cut along is gold.
  if (s.open) { const gold = s.gold, beat = .5 + .5 * Math.sin(s.real * 20); g.globalAlpha = gold ? .75 + .25 * beat : .3; if (gold) glow(g, 200, 480, 190, "#ffc040", .7); line(g, [{ x: 200, y: 290 }, { x: 200, y: 690 }], gold ? "#ffe27a" : "#ffffff", gold ? 7 : 3); g.globalAlpha = 1; }
  g.restore(); return st;
}
// Your own blade. It burns brighter the more it holds, jumps to wherever his was met, and wears
// one gem for each mark: bright while the mark works, dark once it is used.
function mine(g, s, u) {
  const age = s.met ? s.real - s.met.t : 9, hit = age < .26, rich = clamp(Math.log(s.force / 10) / 7, 0, 1), color = rich > .75 ? "#8fe8ff" : rich > .5 ? "#fff" : rich > .25 ? "#ffe27a" : "#ffd9b0", low = { x: 330, y: 830 };
  let tip = { x: 262 + Math.sin(s.world * 2) * 5, y: 640 - 20 * u };
  if (hit) { const p = clamp(age / .05, 0, 1), dx = s.met.x + Math.cos(WAYS[s.met.way]) * 26, dy = s.met.y + Math.sin(WAYS[s.met.way]) * 26; if (age < .16) { g.globalAlpha = .5 * (1 - age / .16); shape(g, [[low.x, low.y], [tip.x, tip.y], [dx, dy]], color); g.globalAlpha = 1; } tip = { x: mix(tip.x, dx, p), y: mix(tip.y, dy, p) }; }
  const d = Math.hypot(tip.x - low.x, tip.y - low.y), nx = -(tip.y - low.y) / d, ny = (tip.x - low.x) / d;
  if (rich > .1) glow(g, tip.x, tip.y, 40 + 90 * rich, color, .4 + .5 * rich);
  shape(g, [[low.x + nx * 21, low.y + ny * 21], [tip.x + nx * 10 + (low.x - tip.x) * .1, tip.y + ny * 10 + (low.y - tip.y) * .1], [tip.x, tip.y], [low.x - nx * 21, low.y - ny * 21]], "#160816"); shape(g, [[low.x + nx * 16, low.y + ny * 16], [tip.x + nx * 7 + (low.x - tip.x) * .1, tip.y + ny * 7 + (low.y - tip.y) * .1], [tip.x, tip.y], [low.x - nx * 12, low.y - ny * 12]], color);
  let n = 0; for (const q of marks(s)) for (let j = 0; j < q.left + s.used[q.id]; j++) { const p = clamp((40 + 21 * n++) / d, 0, .9), x = mix(tip.x, low.x, p), y = mix(tip.y, low.y, p), on = j < q.left; disc(g, x, y, 8, "#160816"); disc(g, x, y, on ? 6 : 3, on ? q.hue : "#5a4a58"); }
}
function number(g, s, u) {
  if (s.at >= LINE || s.phase === "dead") return;
  const list = marks(s), q = u ? pays(s, u, s.blow, list) : null, lit = u ? under(list, u) : null, n = Math.round(s.force * (q?.m ?? 1)), kills = through(s, n).n, wide = comma(n).length, since = s.met ? s.real - s.met.t : 9, pop = Math.exp(-since * 11), size = Math.min(330 / (wide * .56), 42 + 6 * Math.log(n / 10 + 1)) * (1 + .3 * pop + (q?.m > 1 ? .1 : 0)), lost = s.real - s.lostAt < .5;
  const color = lost ? "#ff5a6a" : q?.spent ? "#a99db0" : kills ? "#ffe27a" : q?.m > 1 ? lit.hue : "#fff", jolt = u > .85 && q.m > 1 ? Math.sin(s.real * 90) * 2 : 0;
  text(g, comma(n), 202 + jolt, 134, size, "#0008", "center", 900); text(g, comma(n), 200 + jolt, 131, size, color, "center", 900);
  text(g, kills > 1 ? "fells " + kills : kills ? "enough to fell him" : comma(s.hp) + " to fell" + (share(s) < 1 ? share(s) < .5 ? ", quarter score" : ", half score" : ""), 200, 131 + size * .4 + 20, 16, kills ? "#ffe27a" : "#ffffffc8");
  // How near this is to enough, counted in blocks and not in points: every block moves it a step.
  const full = clamp(Math.log(n / start(s)) / Math.log(Math.max(1.5, s.hp / start(s))), 0, 1), y = 131 + size * .4 + 36; box(g, 130, y, 140, 6, 3, "#00000060"); if (full > .02) box(g, 130, y, 140 * full, 6, 3, color === "#fff" ? "#ffffffd0" : color);
}
// The tricks you hold. One that paid swells for a moment, so a big number has a reason.
function held(g, s) { s.tricks.forEach((id, n) => { const on = s.fired.includes(id) && s.met ? Math.exp(-(s.real - s.met.t) * 3) : 0, x = 28 + n * 38, y = s.H - 26 - 14 * on; g.globalAlpha = .55 + .45 * on; glyph(g, id, x, y, 14 + 7 * on); g.globalAlpha = 1; }); }
function ghost(g, s, x, y, a, far) {
  const p = s.real % .95 / .95, e = p < .6 ? 1 - Math.pow(1 - p / .6, 3) : 1, fade = p < .6 ? 1 : 1 - (p - .6) / .4, tx = x + Math.cos(a) * far * e, ty = y + Math.sin(a) * far * e;
  g.globalAlpha = .55 * fade; line(g, [{ x, y }, { x: tx, y: ty }], "#fff", 16); g.globalAlpha = fade; disc(g, tx, ty, 19, "#fff"); ring(g, tx, ty, 27, "#fff", 3); g.globalAlpha = 1;
}
const mark = (g, x, y, r, a, c, w = .2) => line(g, [{ x: x - Math.cos(a) * r, y: y - Math.sin(a) * r }, { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }], c, r * w);
const pips = (g, x, y, r, list) => list.forEach((c, n) => { const at = (n - (list.length - 1) / 2) * r * .5; mark(g, x + at, y - (n - (list.length - 1) / 2) * r * .0, r * .42, 1.25, c, .3); });
const GLYPH = {
  twice: (g, x, y, r) => pips(g, x, y, r, ["#ff4a3d", "#ff4a3d"]),
  dawn: (g, x, y, r) => pips(g, x, y, r, ["#7fd8ff", "#ffffff50", "#ffffff50"]), hair: (g, x, y, r) => pips(g, x, y, r, ["#ffffff50", "#ffffff50", "#ff5ad0"]),
  full: (g, x, y, r) => pips(g, x, y, r, ["#fff", "#ffd45e", "#ff4a3d"]),
  opener: (g, x, y, r, c) => { mark(g, x, y, r * .7, -.8, c); mark(g, x - r * .28, y + r * .28, r * .3, .8, c, .4); },
  whet: (g, x, y, r, c) => { shape(g, [[x - r * .6, y + r * .15], [x + r * .6, y + r * .15], [x + r * .45, y + r * .5], [x - r * .45, y + r * .5]], c); mark(g, x, y - r * .2, r * .6, -.35, "#fff", .14); },
  roof: (g, x, y, r, c) => { mark(g, x, y + r * .15, r * .4, Math.PI / 2, c); line(g, [{ x: x - r * .55, y }, { x, y: y - r * .55 }, { x: x + r * .55, y }], c, r * .2); },
  quick: (g, x, y, r, c) => shape(g, [[x + r * .2, y - r * .7], [x - r * .45, y + r * .1], [x - r * .02, y + r * .1], [x - r * .2, y + r * .7], [x + r * .45, y - r * .12], [x + r * .02, y - r * .12]], c),
  follow: (g, x, y, r, c) => { for (const [d, w] of [[-.3, .7], [.12, .5], [.45, .28]]) mark(g, x + d * r, y, r * w, 1.1, c, .2); },
  look: (g, x, y, r, c) => { g.beginPath(); g.ellipse(x, y, r * .68, r * .38, 0, 0, TAU); g.strokeStyle = c; g.lineWidth = r * .16; g.stroke(); disc(g, x, y, r * .2, c); },
  scar: (g, x, y, r, c) => { mark(g, x, y, r * .65, 1, c); for (const d of [-.3, .05, .4]) mark(g, x + d * r * .5, y + d * r * .8, r * .22, -.4, c, .5); },
  blood: (g, x, y, r, c) => { shape(g, [[x, y - r * .7], [x + r * .42, y + r * .16], [x - r * .42, y + r * .16]], c); disc(g, x, y + r * .22, r * .43, c); },
  same: (g, x, y, r, c) => { for (const d of [-.22, .22]) line(g, [{ x: x + r * (d + .22), y: y - r * .45 }, { x: x + r * (d - .22), y }, { x: x + r * (d + .22), y: y + r * .45 }], c, r * .18); },
  stand: (g, x, y, r, c) => { mark(g, x, y - r * .1, r * .6, Math.PI / 2, "#fff", .22); mark(g, x, y + r * .2, r * .3, 0, c, .5); shape(g, [[x - r * .6, y + r * .62], [x + r * .6, y + r * .62], [x + r * .3, y + r * .36], [x - r * .3, y + r * .36]], c); },
  drink: (g, x, y, r, c) => { shape(g, [[x, y + r * .6], [x - r * .6, y - r * .08], [x, y - r * .2], [x + r * .6, y - r * .08]], c); disc(g, x - r * .3, y - r * .2, r * .32, c); disc(g, x + r * .3, y - r * .2, r * .32, c); },
};
function glyph(g, id, x, y, r) { disc(g, x, y, r, "#1a1030"); ring(g, x, y, r, TRICKS[id].tint, Math.max(1.5, r * .08)); GLYPH[id](g, x, y, r, TRICKS[id].tint); }

export default {
  id: "riposte", taught: true, name: "Riposte", how: "Flick at his blade to block it. Then slash down.", tip: "A mark works once until you cut. Its number is new on every blow.", tint: "#d8324f",
  music: { root: -3, bpm: 112 }, bloom: .24, demo: 1, cover: .5, crop: 96, ladder: LADDER, unseen: ["met", "gash", "finger", "world"],
  tune: { health: [1, .4, 3], pace: [1, .7, 1.5] },
  begin(s) {
    const some = list => list.splice(s.r.int(list.length), 1)[0], early = ["hasty", "mule", "dancer", "tower"], a = some(early), b = some(early), c = some(early), rest = [...early, "drunk", "storm", "still"];
    const line = ["pupil", a, b, c, "liar", some(rest), some(rest), some(rest), some(rest), "master"];
    Object.assign(s, { line, at: 0, hp: 0, max: 0, force: BASE, used: [0, 0, 0, 0, 0], on: -1, whet: 0, tricks: [], most: s.level >= 5 ? 2 : 3, hearts: s.level >= 5 ? 2 : 3, lesson: 0, held: false, next: 1, chain: 0, fury: 0, last: null, side: null, lit: false, run: 0, flow: false, open: false, gold: false, clean: true, fired: [], drafts: 0, most1: 0, numb: 0, hurt: 0, lostAt: -9, world: 0, met: null, gash: null, nicks: [], falls: 0, finger: null });
    s.hp = healthOf(s, 0);
    come(s);
  },
  step(s, i, dt) {
    const u = now(s); s.world += dt * (u > .5 ? mix(1, .08, (u - .5) * 2) : 1); s.hurt *= Math.exp(-6 * dt); s.numb = Math.max(0, s.numb - dt);
    const act = flicked(s, i), down = act && apart(act.a, Math.PI / 2) < .72; s.held = false;
    if (s.phase === "dead") { if ((s.pt += dt) > FALL * s.falls && s.falls < s.gash.n) s.emit("fall", { n: ++s.falls, a: s.gash.a }); if (s.pt > FALL * s.gash.n + .15) draft(s); return; }
    if (s.phase === "come" || s.phase === "hurt") { if ((s.pt += dt) > (s.phase === "come" ? s.at ? .42 : .2 : .5)) wind(s); return; }
    if (s.open && down) { cut(s, act.a); return; }
    if (s.phase === "reel") { if ((s.pt += dt) > (s.open ? OPEN : .1)) wind(s); return; }
    const b = s.blow;
    if (s.phase === "wind") {
      // The first time there is enough to fell a man, he waits to be cut.
      if (act && !down && !(s.open && s.gold)) s.emit("early");
      if (s.open && s.gold && s.lesson < 9 && s.pt >= b.ready - .03) { s.held = true; return; }
      if ((s.pt += dt) >= b.ready) { s.phase = "strike"; s.pt = 0; s.open = false; s.emit("strike", { pace: b.pace }); }
      return;
    }
    if (act && !s.numb) {
      if (down) s.emit("shut");
      else if (apart(act.a, WAYS[b.way]) < .9) { parry(s, clamp(reach(b, Math.max(0, s.pt - act.back)), .01, 1)); return; }
      else { s.numb = .12; s.force = Math.max(start(s), s.level >= 3 ? 0 : Math.round(s.force / 2)); s.gold = s.force >= s.hp; s.lostAt = s.real; s.emit("wrong", { all: s.level >= 3 }); }
    }
    // The first two blows stop on a mark and wait, so nobody is cut before they know what to do.
    if (s.lesson < 2 && u >= (s.lesson ? .91 : .74)) { s.held = true; return; }
    s.pt += dt; const v = now(s), list = marks(s), q = under(list, v);
    if (b.lies && u < SWAP && v >= SWAP) s.emit("swap", { way: b.way });
    if (q && q.id !== s.on) { s.on = q.id; s.emit("mark", { id: q.id, live: q.left > 0, n: s.chain, hot: burns(q, b) }); }
    const late = s.pt - whenAt(b, 1), f = s.finger, moving = f && !f.done && Math.hypot(i.x - f.x, i.y - f.y) > 5;
    if (late > GRACE + (moving ? .05 : 0)) wounded(s);
  },
  chosen(s, id) { s.tricks.push(id); come(s); },
  hand, bot: hand(players.planner), pick: wise, players,
  // Men felled, under the name the shared tests know a stage by.
  tally: s => ({ jars: s.at, biggest: s.most1 }), build: s => s.tricks,
  card(g, it, x, y, r) { glyph(g, it.id, x, y, r); },
  draw(g, s) {
    const age = s.gash ? s.real - s.gash.t : 9, turn = s.gash?.n ? Math.min(s.gash.n - 1, Math.floor(age / FALL)) : 0, part = age - turn * FALL, split = s.gash?.n && age < FALL * s.gash.n + .83, u = s.over && !s.won ? 1 : now(s);
    const reached = s.at < LINE && s.phase !== "dead" ? through(s, s.force * (u ? pays(s, u, s.blow).m : 1)).n : 0;
    if (!split) scene(g, s, reached, null);
    else {
      // The cut goes through the picture itself, and the two halves slide apart.
      const a = s.gash.a + (turn % 2 ? .5 : 0), dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, e = 1 - Math.pow(1 - clamp((part - .06) / .7, 0, 1), 3), wide = 10 + 74 * e;
      g.fillStyle = part < .2 ? "#fff6d8" : "#2a0b20"; g.fillRect(-60, -60, 520, s.H + 120); if (part >= .2 && part < .5) { g.globalAlpha = 1 - (part - .2) / .3; g.fillStyle = "#fff6d8"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
      for (const side of [-1, 1]) {
        g.save(); g.beginPath(); const ox = 200 + nx * side * wide * .5, oy = 440 + ny * side * wide * .5, far = 900; g.moveTo(ox - dx * far, oy - dy * far); g.lineTo(ox + dx * far, oy + dy * far); g.lineTo(ox + dx * far + nx * side * far, oy + dy * far + ny * side * far); g.lineTo(ox - dx * far + nx * side * far, oy - dy * far + ny * side * far); g.closePath(); g.clip();
        g.translate(nx * side * wide * .5 + dx * side * 34 * e, ny * side * wide * .5 + dy * side * 34 * e); scene(g, s, 0, s.gash.men[turn]); g.restore();
      }
    }
    if (s.gash && part < .2) { const p = part / .2, a = s.gash.a + (turn % 2 ? .5 : 0), dx = Math.cos(a), dy = Math.sin(a), w = (1 - p) * 40; shape(g, [[200 - dx * 560, 440 - dy * 560], [200 - dy * w, 440 + dx * w], [200 + dx * 560, 440 + dy * 560], [200 + dy * w, 440 - dx * w]], "#fff"); }
    if (s.ask || split) return;
    mine(g, s, u); number(g, s, u); held(g, s);
    if (s.lesson < 2 && (s.phase === "wind" || s.phase === "strike")) ghost(g, s, 200, 702, WAYS[s.blow.way], 130);
    else if (s.held && s.open) ghost(g, s, 262, 420, Math.PI / 2, 190);
    if (s.hurt > .04) { g.globalAlpha = s.hurt * .5; g.fillStyle = "#ff1838"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
  },
  fx: {
    offer(k) { k.sound("chord", [7, 12], .06, .08); }, chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
    foe(k, e) { k.sound("thud", .5); if (e.n) k.sound("swish", .5); }, wind(k, e) { k.sound("swish", [.45, .25, .1][e.pace]); if (e.pace === FAST) k.sound("tick", .12); }, strike(k, e) { k.sound("swish", [.5, .8, 1][e.pace]); }, early(k) { k.sound("tick", .1); k.say(200, 250, "Not yet", "#d8cfe0", 22); }, shut(k) { k.sound("tick", .1); }, swap(k) { k.sound("swish", 1); k.sound("tick", .1); },
    // Each mark his blade enters has its own note, and a used one is only a knock.
    mark(k, e) { if (e.live) { k.sound("pluck", [2, 5, 9, 14, 19][e.id] + (e.hot ? 12 : 0), .1 + e.id * .03 + (e.hot ? .06 : 0)); if (e.id >= RED) k.buzz(5); } else k.sound("tick", .07); },
    lit(k) { k.say(200, 250, "New numbers on every blow", "#ffb066", 20); },
    parry(k, e) {
      if (e.hot) { k.sound("chord", [12, 16, 19, 24], .1, .03); k.flash("#ffb066", .35); k.ring(e.x, e.y, 200, "#ff9a3c", 9, .4); k.burst(e.x, e.y, "#ff9a3c", { n: 44, speed: 640, size: 6, life: .7, pull: 300 }); }
      const a = [Math.PI, -2.36, -1.57, -.79, 0][e.way];
      if (e.mark < 0) { k.sound("tick", .16); k.sound("thud", .25); k.burst(e.x, e.y, "#cfc4d4", { n: 7, speed: 170, size: 3 }); k.say(clamp(e.x, 60, 340), e.y - 34, (e.spent ? "Used" : "Too soon") + (e.up < 1 ? ": halved" : ""), "#d8cfe0", 24); return; }
      const c = MARK[e.mark].hue, big = e.mark >= RED, w = [.3, .35, .6, 1, 1.2][e.mark];
      k.sound("snap", .5 + w * .5); k.sound("note", [2, 5, 9, 14, 19][e.mark], .22, .5); k.burst(e.x, e.y, c, { n: 10 + Math.round(w * 32), speed: 280 + 460 * w, size: 3 + 3 * w, dir: a, wide: 2.4, pull: 500 }); k.ring(e.x, e.y, 60 + 120 * w, c, 3 + 7 * w, .3); k.shake(3 + 9 * w); k.buzz(big ? 26 : 10);
      k.say(e.x, e.y - 34, "\u00d7" + Math.round(e.up), c, 26 + 14 * w);
      if (big) { k.sound("thud", .8); k.sound("chord", [9, 12, 14], .06, .03); k.burst(e.x, e.y, "#fff", { n: 22, speed: 800, size: 3, life: .3 }); } if (e.mark === HAIR || e.u > .96) { k.flash("#fff", .45); k.say(200, 250, "BY A HAIR", "#fff", 36); }
      if (e.fresh) { k.sound("chord", [7, 12, 16], .09, .04); k.ring(200, 440, 240, "#ffe27a", 8, .45); }
    },
    wrong(k, e) { k.sound("bad"); k.say(200, 250, e.all ? "Wrong side: all lost" : "Wrong side: halved", "#ff9aa6", 24); k.shake(6); k.buzz(30); },
    cut(k, e) {
      k.sound("snap", 1); k.sound("swish", 1); k.shake(e.fell ? 16 : 9); k.buzz(e.fell ? 60 : 20); k.burst(200, 440, "#ffd9a0", { n: 24, dir: e.a, wide: .8, speed: 760 });
      if (e.fell) { k.sound("thud", 1); k.sound("chord", [0, 5, 7, 10, 12, 14 + e.fell, 17 + e.fell], .12, .035); k.flash("#fff", .7); k.burst(200, 440, "#ffe27a", { n: 60, speed: 700, size: 7, life: .9, pull: 500 }); if (e.fell > 1) k.say(200, 330, ["", "", "TWO", "THREE", "FOUR"][e.fell] + " MEN \u00d7" + e.fell, "#fff", 50); }
      if (!e.fell) k.sound("chord", [5, 9, 14], .07, .03);
      k.say(200, e.fell ? 440 : 500, comma(e.force), e.fell ? "#ffd45e" : "#fff", Math.min(e.fell ? 74 : 26 + 34 * e.share, 560 / comma(e.force).length));
    },
    fall(k, e) { k.sound("snap", 1); k.sound("thud", 1); k.sound("chord", [3 + e.n * 3, 8 + e.n * 3, 12 + e.n * 3], .12, .02); k.shake(14 + e.n * 3); k.flash("#fff", .5); k.buzz(50); k.burst(200, 440, "#ffe27a", { n: 40, speed: 760, size: 6, life: .7, pull: 500 }); },
    heal(k, e) { k.sound("chord", [12, 16], .08, .08); k.say(200, 520, "\u2665".repeat(e.n), "#ff8fa3", 40); },
    ouch(k, e) { k.sound("bad"); k.sound("thud", 1); k.shake(16); k.buzz(120); k.burst(200, 131, "#ff5a6a", { n: 26, speed: 300, size: 6, pull: 900 }); k.say(200, 250, "Too late", "#ff9aa6", 30); },
  },
};
