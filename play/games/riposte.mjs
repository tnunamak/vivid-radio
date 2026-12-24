// A line of ten swordsmen. Each blow comes at your eye, and the force in your blade climbs for as
// long as you dare to wait. Flick at his blade and you keep what it climbed to; wait too long and
// it is gone. When he is off balance, slash down and spend it all in one cut, through him and
// through as many of the men behind him as it reaches. After a cut you learn one new trick.
import { Math } from "../kit/maths.mjs";
import { STEP, TAU, clamp, mix, random } from "../kit/run.mjs";
import { sky, glow, disc, ring, line, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

/* ---- The rules ---- */

// Where a blade can come from, left round to right. Down is never his: down is your slash.
export const WAYS = [Math.PI, -Math.PI * .75, -Math.PI / 2, -Math.PI / 4, 0];
const LEFT = -1, ABOVE = 0, RIGHT = 1, sideOf = way => way < 2 ? LEFT : way > 2 ? RIGHT : ABOVE;
export const LINE = 10, BASE = 10, SLOTS = 4, HAIR = .8;
export const HEALTH = [60, 250, 1000, 4000, 16000, 60000, 250000, 1000000, 4000000, 16000000];
const bossAt = n => n === 3 || n === 6 || n === 9;
const REACT = .52; // No blow, however fast, shows its side for less than this before it lands.
const GRACE = .05, OPEN = .24, SWAP = .3, STALL = .4;

// How each man fights. `ways` are the odds of each side; `from` may bend them by the last blow.
export const FOES = {
  pupil: { name: "The Pupil", line: "Slow and honest.", ways: [3, 0, 2, 0, 3], pace: 1.1, hue: "#ff6b5e", hat: 0 },
  hasty: { name: "The Hasty", line: "Two quick blows at a time.", ways: [2, 1, 1, 1, 2], pace: .9, run: [2, 2], hue: "#f5b93d", hat: 1 },
  mule: { name: "The Mule", line: "Nearly always from the same side.", ways: [2, 1, 1, 1, 2], pace: .95, from: "same", hue: "#53c79a", hat: 2 },
  dancer: { name: "The Dancer", line: "Left, right, left, right.", ways: [2, 2, 0, 2, 2], pace: .92, from: "other", run: [1, 3], hue: "#ff78b4", hat: 3 },
  tower: { name: "The Tower", line: "Most blows fall from above.", ways: [1, 0, 6, 0, 1], pace: 1.02, hue: "#4fa3ff", hat: 4 },
  drunk: { name: "The Drunk", line: "Some blows hang, then fall.", ways: [2, 1, 2, 1, 2], pace: .95, stall: .5, hue: "#c58bff", hat: 5 },
  storm: { name: "The Storm", line: "Blow after blow, no rest.", ways: [2, 1, 2, 1, 2], pace: .84, run: [3, 5], hue: "#7fd8ff", hat: 1 },
  liar: { name: "The Liar", line: "His blade lies. His eyes do not.", ways: [2, 1, 1, 1, 2], pace: 1.02, feint: .6, hue: "#b7f04a", hat: 6 },
  still: { name: "The Still One", line: "He waits. Wait longer.", ways: [2, 1, 2, 1, 2], pace: .92, stall: 1, hue: "#e8ecff", hat: 7 },
  master: { name: "The Master", line: "Everything you have met.", ways: [2, 2, 2, 2, 2], pace: .88, run: [1, 3], feint: .25, stall: .25, hue: "#ffd45e", hat: 8 },
};

export const TRICKS = {
  roof: { name: "Roof", tint: "#4fa3ff", line: "Blows from above pay \u00d72\u00bd.", first: true },
  door: { name: "Same Door", tint: "#53c79a", line: "Twice from the same side: the second pays double.", first: true },
  swing: { name: "Pendulum", tint: "#ff78b4", line: "Left after right, or right after left, pays double.", first: true },
  flurry: { name: "Flurry", tint: "#ff8a4a", line: "Keep slashing, any way, while he is open.", first: true },
  opener: { name: "Drawn Blade", tint: "#ffe9a8", line: "Your force starts at 60, not 10.", first: true },
  look: { name: "Long Look", tint: "#9ff5e8", line: "Every blade takes a third longer to reach you.", first: true },
  razor: { name: "Razor", tint: "#ff5a7a", line: "Red blades pay double. Any other parry pays nothing.", first: true },
  wrist: { name: "Iron Wrist", tint: "#b9c3d8", line: "Even an early parry pays \u00d72\u00bd." },
  taunt: { name: "Taunt", tint: "#f5b93d", line: "He strikes faster. Every parry pays more." },
  unbroken: { name: "Unbroken", tint: "#c58bff", line: "The longer your string of parries, the more each one pays." },
  bell: { name: "Third Bell", tint: "#ffd45e", line: "Every third parry pays \u00d72\u00bd." },
  last: { name: "Last Light", tint: "#ff4c5f", line: "On your last heart, every parry pays double." },
  scar: { name: "Scar", tint: "#d99a7a", line: "A wound takes half your force, not all of it." },
  drink: { name: "Clean Win", tint: "#7be36a", line: "Fell a man without a wound: a heart back." },
};
export const LADDER = [
  "Everyone may lie with his blade.",
  "Three tricks, not four.",
  "A wrong flick loses all your force.",
  "Cutting two men gives no heart back.",
  "Two hearts.",
  "Every blow is faster.",
];
const has = (s, id) => s.tricks.includes(id);
export const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");

// How far a blow has come, 0 to 1, after t seconds. Some stop part of the way and then fall.
export function reach(b, t) {
  if (!b.stall) return t / b.long;
  const at = STALL * b.long; return t < at ? t / b.long : t < at + b.stall ? STALL : STALL + (t - at - b.stall) / b.long;
}
export const whenAt = (b, u) => u * b.long + (b.stall && u > STALL ? b.stall : 0);

// What a parry pays when the blade is at u, and which tricks paid. The number on the screen, the
// parry itself and every simulated player ask this one function.
export function pays(s, u, way) {
  const side = sideOf(way), fired = [], use = (id, yes) => { if (!yes || !has(s, id)) return false; fired.push(id); return true; };
  let m = 1 + s.k.steep * u * u * u;
  if (use("taunt", true)) m += 1.5 * u;
  if (use("unbroken", s.chain > 0)) m += .4 * s.chain * u;
  if (u > 0 && m < 2.5 && use("wrist", true)) m = 2.5;
  if (has(s, "razor")) { if (u >= HAIR) { m *= 2; fired.push("razor"); } else return { m: 1, fired: [] }; }
  if (!u) return { m: 1, fired: [] };
  if (use("roof", side === ABOVE)) m *= 2.5;
  if (use("door", s.last === side)) m *= 2;
  if (use("swing", side && s.last === -side)) m *= 2;
  if (use("bell", s.chain % 3 === 2)) m *= 2.5;
  if (use("last", s.hearts === 1)) m *= 2;
  return { m, fired };
}
const start = s => has(s, "opener") ? 60 : BASE;
const now = s => s.phase === "strike" ? clamp(reach(s.blow, s.pt), 0, 1) : 0;

const weighed = (r, odds) => { let at = r() * odds.reduce((a, b) => a + b, 0); for (let i = 0; i < odds.length; i++) if ((at -= odds[i]) < 0) return i; return odds.length - 1; };
// The next side he strikes from. His habits are what a player learns.
export function aims(r, foe, last) {
  let odds = foe.ways;
  if (last != null && foe.from === "same") odds = odds.map((q, i) => sideOf(i) === last ? q * 9 : q);
  if (last != null && foe.from === "other") odds = odds.map((q, i) => sideOf(i) === -last ? q : 0);
  return weighed(r, odds);
}
function wind(s) {
  const foe = FOES[s.line[s.at]], r = s.r;
  if (s.run <= 0) s.run = foe.run ? foe.run[0] + r.int(foe.run[1] - foe.run[0] + 1) : 1;
  let way = aims(r, foe, s.last);
  // The first two blows of all come from two sides, so the rule is seen and not guessed.
  if (s.lesson < 2) way = s.lesson ? 4 : 0;
  const lies = r() < Math.max(foe.feint ?? 0, s.level >= 1 && s.at ? .18 : 0), hangs = !lies && r() < (foe.stall ?? 0);
  // He gets angrier with every blow, so a fight cannot be put off for ever.
  const haste = Math.max(.6, Math.pow(.966, s.fury)) * (1 - .014 * s.at) * (has(s, "taunt") ? .85 : 1) * (has(s, "look") ? 1.34 : 1) * (s.level >= 6 ? .9 : 1);
  const mad = Math.pow(.95, Math.max(0, s.fury - 15)), long = mad * Math.max(lies ? .8 : .58, foe.pace * haste * s.k.pace * (s.quick ? .86 : 1)), ready = Math.max(.2, (s.quick ? .22 : .4) * haste);
  let shown = way; if (lies) do shown = r.int(5); while (sideOf(shown) === sideOf(way));
  s.blow = { way, shown, lies, long, ready: Math.max(ready, REACT * mad - long), stall: hangs ? r.in(.3, .75) : 0, id: s.next++ };
  s.phase = "wind"; s.pt = 0; s.creep = 0; s.emit("wind", { way: shown });
}
function come(s) { s.phase = "come"; s.pt = 0; s.force = start(s); s.chain = 0; s.fury = 0; s.last = null; s.run = 0; s.quick = false; s.open = false; s.clean = true; s.blow = null; s.gold = false; const foe = FOES[s.line[s.at]]; s.note = foe.name; s.max = HEALTH[s.at]; s.meter = s.hp / s.max; s.heat = .3 + s.at * .05; s.emit("foe", { n: s.at }); }

// What one cut of this force would do to the line: how many fall, and what is left of the next.
export function through(s, force) {
  let at = s.at, hp = s.hp, left = force, n = 0;
  while (at < LINE && left >= hp) { left -= hp; at++; n++; hp = HEALTH[at] ?? 0; if (at >= LINE || bossAt(at)) { left = 0; break; } }
  return { n, at, hp: hp - left };
}
function cut(s, a) {
  const was = s.at, q = through(s, s.force), many = s.fell.length + q.n;
  // What the cut took out of the line, times the men it felled.
  let harm = s.hp - (q.n ? 0 : q.hp); for (let i = 1; i <= q.n; i++) harm += was + i < q.at ? HEALTH[was + i] : i === q.n && q.at < LINE ? HEALTH[q.at] - q.hp : 0;
  s.score += Math.round(harm) * Math.max(1, q.n); s.most1 = Math.max(s.most1, s.force); s.hp = q.hp; s.at = q.at;
  for (let i = 0; i < q.n; i++) s.fell.push(s.line[was + i]);
  s.gash = { a, t: s.real, n: q.n, who: s.line[was] }; s.cuts++; s.stop = q.n ? .16 : .06; s.meter = s.at < LINE ? s.hp / HEALTH[s.at] : 0; s.lesson = 9;
  s.emit("cut", { a, n: s.cuts, force: s.force, fell: q.n, many });
  return q.n;
}
function sheathe(s) {
  s.open = false; s.cuts = 0;
  if (!s.fell.length) { s.force = start(s); s.chain = 0; s.gold = false; s.quick = false; s.run = 0; wind(s); return; }
  const back = (s.fell.length > 1 && s.level < 4 ? s.fell.length - 1 : 0) + (has(s, "drink") && s.clean ? 1 : 0), heal = Math.min(back, s.most - s.hearts);
  if (heal > 0) { s.hearts += heal; s.emit("heal", { n: heal }); }
  s.phase = "dead"; s.pt = 0;
  if (s.at >= LINE) s.win("All ten are down. Your best cut was " + comma(s.most1) + ".");
}
function parry(s, u) {
  const b = s.blow, q = pays(s, u, b.way), was = s.force, hit = blade(s, u, b.way);
  s.force = Math.round(s.force * q.m); s.chain++; s.fury += u ? 1 : 2; s.last = sideOf(b.way); s.run--; s.lesson++;
  s.met = { way: b.way, x: Math.round(hit.x), y: Math.round(hit.y), t: s.real, u }; s.fired = q.fired; s.stop = u > .93 ? .15 : u >= HAIR ? .1 : .04;
  s.quick = s.run > 0; s.open = !s.quick && u > 0; s.phase = "reel"; s.pt = 0;
  const gold = s.force >= s.hp, fresh = gold && !s.gold; s.gold = gold;
  s.emit("parry", { u, way: b.way, x: s.met.x, y: s.met.y, n: s.chain, up: s.force / was, fired: q.fired.length, fresh });
}
function wounded(s) {
  const b = s.blow, foe = FOES[s.line[s.at]], lost = s.force, need = s.hp;
  s.hearts--; s.hurt = 1; s.stop = .16; s.clean = false; s.chain = 0; s.run = 0; s.quick = false; s.open = false; s.last = sideOf(b.way);
  s.force = has(s, "scar") ? Math.max(start(s), Math.round(s.force / 2)) : start(s); s.gold = s.force >= s.hp;
  s.met = null; s.lostAt = s.real; s.emit("ouch", { way: b.way, lost });
  if (s.hearts <= 0) { s.end(lost >= need ? foe.name + " got you. You had enough to fell him: " + comma(lost) + "." : foe.name + " got you. You were " + comma(need - lost) + " short of felling him."); return; }
  s.phase = "hurt"; s.pt = 0;
}

const TRICK = id => ({ id, name: TRICKS[id].name, line: TRICKS[id].line, tint: TRICKS[id].tint }), slots = s => s.level >= 2 ? 3 : SLOTS;
function draft(s) {
  const foe = FOES[s.line[s.at]], pool = Object.keys(TRICKS).filter(id => !has(s, id) && (s.drafts > 1 || TRICKS[id].first)).map(TRICK);
  s.drafts++; s.fell = [];
  offer(s, { title: foe.name, line: foe.line + " " + comma(s.hp) + " to fell.", cards: deal(s, pool), extra: s.tricks.length >= slots(s) ? [{ id: "keep", name: "Keep the tricks I have" }] : [] });
}

// One flick a touch, so lifting a thumb never strikes twice. Only a flurry reads the finger as it
// turns, and there every turn is another slash.
function flicked(s, i) {
  if (i.pressed) s.finger = { x: i.x, y: i.y, t: s.real, done: false, a: 0 };
  const f = s.finger; if (!f) return null; let act = null;
  for (const p of i.trail) {
    const dx = p.x - f.x, dy = p.y - f.y, far = Math.hypot(dx, dy);
    if (!f.done) { if (far > 20) { act = { a: Math.atan2(dy, dx), back: Math.min(.06, s.real - f.t) }; f.done = true; f.a = act.a; f.x = p.x; f.y = p.y; } }
    else if (dx * Math.cos(f.a) + dy * Math.sin(f.a) > 0) { f.x = p.x; f.y = p.y; }
    else if (far > 30) { act = { a: Math.atan2(dy, dx), back: 0, turn: true }; f.a = act.a; f.x = p.x; f.y = p.y; }
  }
  if (!i.down) s.finger = null;
  return act;
}
const apart = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);

/* ---- Simulated players: one pair of hands, different wishes ---- */

// Which blade position to aim at. A bolder wish waits for a redder blade.
function dares(s, wish, shaky) {
  if (wish.nerve) return wish.nerve;
  let best = .5, top = -9; const stake = Math.log(s.force / start(s)) * (has(s, "scar") ? .4 : 1) + 1.3 + 1.6 * (s.most - s.hearts + 1);
  for (let u = .45; u <= .96; u += .03) { const spare = (1 - u) * s.blow.long + GRACE, z = spare / (shaky * 1.25), risk = Math.exp(-z * z * .9 - z * .55) * .5, v = Math.log(pays(s, u, s.blow.way).m) * (1 - risk) - risk * stake; if (v > top) { top = v; best = u; } }
  return best;
}
function slashes(s, wish) {
  const q = through(s, s.force); if (wish.any) return s.chain >= wish.any || q.n > 0;
  if (!q.n) return has(s, "flurry") && s.force * 2.6 >= s.hp;
  if (q.at >= LINE || bossAt(q.at) || s.hearts < 2) return true;
  const more = through(s, s.force * 3).n > q.n; return !(more && q.n < (wish.crowd ?? 1) && s.fury < 14);
}
const flick = (m, a) => { m.go = { a, n: 0, x: 200 - Math.cos(a) * 20, y: 560 - Math.sin(a) * 20 }; return { down: true, x: m.go.x, y: m.go.y }; };
const bell4 = r => (r() + r() + r() + r() - 2) * 1.73;
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, shaky = .016 + (1 - skill) * .075, slow = .24 + (1 - skill) * .16;
    if (m.go) { const g = m.go; if (++g.n < 6) return { down: true, x: g.x + Math.cos(g.a) * g.n * 11, y: g.y + Math.sin(g.a) * g.n * 11 }; m.go = null; m.rest = 4; return { down: false }; }
    if (m.rest > 0) { m.rest--; return { down: false }; }
    if (s.phase === "cuts") { if (m.cut !== s.cuts) { m.cut = s.cuts; m.wait = s.real + .05 + (1 - skill) * .2; } if (s.real < m.wait) return { down: false }; return flick(m, s.cuts % 2 ? -Math.PI / 2 + .4 : Math.PI / 2 + .4); }
    if (s.open && (s.phase === "reel" || s.phase === "wind")) { if (m.seen !== s.chain) { m.seen = s.chain; m.will = slashes(s, wish); m.at = s.real + slow * .8 + Math.abs(bell4(m.r)) * .05; } if ((m.will || s.held) && s.real >= m.at) { m.seen = -1; return flick(m, Math.PI / 2); } }
    if (s.phase !== "strike") return { down: false };
    const b = s.blow; if (m.id !== b.id) { m.id = b.id; m.cool = 0; m.when = whenAt(b, dares(s, wish, shaky)) - .03 + bell4(m.r) * shaky * (b.stall ? 1.5 : 1); m.miss = m.r() < (1 - skill) * .1; m.fooled = b.lies && m.r() < (1 - skill) * .5; }
    const seen = b.lies ? whenAt(b, SWAP) + slow : slow - b.ready;
    if (s.pt < m.cool || !(s.held || s.pt >= Math.max(m.when, m.fooled ? 0 : seen))) return { down: false };
    const way = m.miss ? (b.way + 2) % 5 : m.fooled && s.pt < seen + .1 ? b.shown : b.way; m.miss = m.fooled = false; m.cool = s.pt + .2 + slow * .4; return flick(m, WAYS[way]);
  };
}
// What a set of tricks is worth against the men who come next, counted the way a player would:
// how much an ordinary parry multiplies by, and so how many blows he has to live through.
export function blowsFor(tricks, s, at) {
  const foe = FOES[s.line[at]], r = random(5 + at), m = { ...s, tricks, chain: 0, last: null, hearts: s.hearts }, u = tricks.includes("razor") ? .87 : tricks.includes("look") ? .87 : .83;
  let sum = Math.log(tricks.includes("opener") ? 60 : BASE), n = 0; const need = Math.log(HEALTH[at] / (tricks.includes("flurry") ? 3 : 1));
  while (sum < need && n < 40) { const way = aims(r, foe, m.last); sum += Math.log(pays(m, u, way).m); m.last = sideOf(way); m.chain++; n++; }
  const danger = .1 * (tricks.includes("look") ? .6 : 1) * (tricks.includes("taunt") ? 1.3 : 1) * (tricks.includes("wrist") ? .72 : 1) * (tricks.includes("razor") ? 1.25 : 1);
  return n * danger * (tricks.includes("scar") ? .85 : 1) - (tricks.includes("drink") ? .22 : 0) + Math.max(0, sum - need) * -.01;
}
function outlook(s, tricks) { let sum = 0, by = 1; for (let at = s.at; at < Math.min(LINE, s.at + 4); at++) { sum += by * blowsFor(tricks, s, at); by *= .85; } return -sum; }
const dropWorst = (s, tricks) => { let best = 0, top = -1e9; tricks.forEach((_, i) => { const v = outlook(s, tricks.filter((_, j) => j !== i)); if (v > top) { top = v; best = i; } }); return best; };
const named = (ask, ids) => { for (const id of ids) { const i = ask.cards.findIndex(q => q.id === id); if (i >= 0) return i; } return -1; };
const planner = {
  crowd: 2,
  pick(s, ask) {
    if (ask.drop) return ask.cards.findIndex(q => q.id === [...s.tricks][dropWorst(s, [...s.tricks])]);
    const full = s.tricks.length >= slots(s), values = ask.cards.map(c => { const all = [...s.tricks, c.id]; return outlook(s, full ? all.filter((_, i) => i !== dropWorst(s, all)) : all); }), top = values.indexOf(Math.max(...values));
    return full && ask.extra.length && values[top] <= outlook(s, s.tricks) + 1e-9 ? ask.cards.length : top;
  },
};
const only = (...ids) => ({ crowd: 1, pick: (s, ask) => { if (ask.drop) { const i = ask.cards.findIndex(q => !ids.includes(q.id)); return Math.max(0, i); } const i = named(ask, ids); return i >= 0 ? i : ask.extra.length ? ask.cards.length : 0; } });
const players = {
  planner,
  careless: { nerve: .72, crowd: 1, pick: (s, ask, r) => r.int(ask.cards.length) },
  greedy: { nerve: .93, crowd: 4, pick: (s, ask) => Math.max(0, named(ask, ["razor", "taunt", "unbroken", "flurry", "last", "opener"])) },
  timid: { nerve: .55, crowd: 1, pick: (s, ask) => Math.max(0, named(ask, ["wrist", "look", "scar", "drink"])) },
  "slash at once": { any: 1, pick: (s, ask, r) => r.int(ask.cards.length) },
  "only sides": only("door", "swing", "roof"), "only razor": only("razor", "look", "taunt", "bell"), "only wrist": only("wrist", "unbroken", "taunt", "last"), "only flurry": only("flurry", "opener", "drink", "scar"),
};

/* ---- The picture ---- */

// The blade is a stick in space: it starts out to one side and swings round towards the eye.
const EYE = { x: 200, y: 430, f: 300 };
const place = (x, y, z) => { const k = 1 / (1 - Math.min(z, 215) / EYE.f); return { x: EYE.x + (x - EYE.x) * k, y: EYE.y + (y - EYE.y) * k + z * .85, k }; };
function hold(u, way) { const a = WAYS[way], e = 1 - Math.pow(1 - u, 1.35), out = mix(74, 66, e); return { x: 200 + Math.cos(a) * out, y: 404 + Math.sin(a) * out * .92, z: 46 * e, turn: mix(-.12, 1.95, e), a }; }
function along(h, far) { return place(h.x + Math.cos(h.a) * Math.cos(h.turn) * far, h.y + Math.sin(h.a) * Math.cos(h.turn) * far, h.z + Math.sin(h.turn) * far); }
function blade(s, u, way) { return along(hold(u, way), 118); }
const HEAT = ["#ffffff", "#fff0b0", "#ffd45e", "#ff9a3c", "#ff3f3f"], heatOf = u => HEAT[u >= HAIR ? 4 : u >= .68 ? 3 : u >= .54 ? 2 : u >= .4 ? 1 : 0];
const HOURS = [["#2b0d24", "#5c1733", "#d2563c", "#ffb066"], ["#0b1030", "#2a2360", "#6a4a9c", "#e6e0ff"], ["#1c0410", "#5a0c1c", "#b3202c", "#ff7a50"], ["#20304e", "#8a5a78", "#ffb46e", "#fff2c4"]];
const shape = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], n) => g[n ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };

function sword(g, h, color, long = 150) {
  const a = along(h, -12), b = along(h, long * .84), c = along(h, long), d = Math.hypot(c.x - a.x, c.y - a.y) || 1, nx = -(c.y - a.y) / d, ny = (c.x - a.x) / d, wa = 3.4 * a.k, wb = 6 * b.k;
  const body = [[a.x + nx * wa, a.y + ny * wa], [b.x + nx * wb, b.y + ny * wb], [c.x, c.y], [b.x - nx * wb, b.y - ny * wb], [a.x - nx * wa, a.y - ny * wa]];
  g.beginPath(); body.forEach(([x, y], n) => g[n ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.lineJoin = "round"; g.strokeStyle = "#160816"; g.lineWidth = 7; g.stroke(); g.fillStyle = color; g.fill();
  shape(g, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [b.x - nx * wb, b.y - ny * wb], [a.x - nx * wa, a.y - ny * wa]], "#ffffff70");
  const q = along(h, 6), w = 11 * q.k; line(g, [{ x: q.x + nx * w, y: q.y + ny * w }, { x: q.x - nx * w, y: q.y - ny * w }], "#160816", 6 * q.k);
}
function smear(g, u, way, color) {
  const near = [], far = []; for (let n = 0; n < 8; n++) { const h = hold(Math.max(0, u - n * .03), way), p = along(h, 150), q = along(h, 70); far.push([p.x, p.y]); near.unshift([q.x, q.y]); }
  g.globalAlpha = .28; shape(g, [...far, ...near], color); g.globalAlpha = 1;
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
  if (!h) return;
  const p = along(h, -4), q = along(h, -16), r = 13 * p.k;
  for (const [d, to] of [[-1, q], [1, p]]) { const sx = 200 + d * 42 + lean * 20, sy = 378, mx = (sx + to.x) / 2 + d * 26, my = (sy + to.y) / 2 + 30; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(mx, my, to.x, to.y); g.strokeStyle = foe.hue; g.lineWidth = 34; g.lineCap = "round"; g.stroke(); g.strokeStyle = ink; g.lineWidth = 29; g.stroke(); }
  sword(g, h, color); disc(g, p.x, p.y, r, "#f3c9a6"); disc(g, q.x, q.y, r, "#e2b08a");
}
const shownWay = (s, u) => s.blow.lies && u < SWAP ? s.blow.shown : s.blow.way;
// How he stands at this moment.
function stance(s) {
  const b = s.blow, sway = Math.sin(s.world * 2.2) * .05;
  if (s.phase === "strike") {
    const u = now(s), way = shownWay(s, u), h = hold(u, way), quick = b.lies && u >= SWAP && u < SWAP + .12;
    if (quick) { const p = (u - SWAP) / .12, was = hold(u, b.shown); h.x = mix(was.x, h.x, p); h.y = mix(was.y, h.y, p); if (p < .5) { h.a = was.a; h.turn = mix(was.turn, 1.5, p * 2); } else h.turn = mix(1.5, h.turn, p * 2 - 1); }
    return { h, look: Math.cos(WAYS[b.way]), lean: Math.cos(WAYS[way]) * (1 - u) - Math.cos(WAYS[way]) * u * .6, tall: 1 + .07 * u, color: heatOf(u), u, way };
  }
  if (s.phase === "wind") { const e = clamp(s.pt / Math.min(.16, b.ready), 0, 1), h = hold(0, b.shown); h.turn = mix(1.2, -.12, e) + sway; h.x = mix(200, h.x, e); h.y = mix(430, h.y, e); return { h, look: Math.cos(WAYS[b.way]) * e, lean: Math.cos(WAYS[b.shown]) * e, u: 0, way: b.shown }; }
  if (s.phase === "reel" && s.met) { const e = Math.exp(-s.pt * 9), h = hold(0, s.met.way); h.turn = -.2 - .9 * e; h.a += .5 * (1 - e); return { h, look: 0, shut: true, lean: Math.cos(h.a) * (1 + 1.6 * e), tall: 1 - .05 * e, u: 0, way: -1 }; }
  const h = hold(0, 3); h.x = 226; h.y = 452; h.turn = .25 + sway; h.a = -1.9; return { h, look: 0, lean: sway, u: 0, way: -1 };
}
// The men still waiting, on the ridge. Those the blade in your hand would also reach are lit.
function ridge(g, s, reached) {
  for (let j = Math.min(4, LINE - 1 - s.at); j >= 1; j--) {
    const at = s.at + j, foe = FOES[s.line[at]], side = j % 2 ? -1 : 1, x = 200 + side * (j < 3 ? 142 : 88) , k = (j < 3 ? .3 : .22) * (bossAt(at) ? 1.25 : 1), lit = reached > j;
    if (lit) glow(g, x, 560, 74, "#ffd45e", .9);
    g.save(); g.translate(x, 616 + Math.sin(s.world * 1.7 + j) * 2); g.scale(k, k); g.translate(-200, -712); man(g, lit ? { ...foe, hue: "#ffe27a" } : foe, { ink: lit ? "#5a2408" : "#1c0a22" }); g.restore();
  }
}
function scene(g, s, reached, dead) {
  const [a, b, c, sun] = HOURS[s.at >= 9 ? 3 : Math.floor(s.at / 3)], st = dead ? null : stance(s), u = st?.u ?? 0; sky(g, s, a, b, c);
  if (u) { g.globalAlpha = .6 * u * u; g.fillStyle = "#0a0208"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
  glow(g, 200, 372, 300, sun, .5); disc(g, 200, 372, 138 + 8 * u, u >= HAIR ? "#ff6a4a" : sun);
  g.fillStyle = "#1d0a1c"; g.beginPath(); g.moveTo(-60, s.H + 40); for (let x = -60; x <= 460; x += 20) g.lineTo(x, 612 + Math.sin(x * .03) * 7); g.lineTo(460, s.H + 40); g.fill();
  for (let n = 0; n < 14; n++) { const x = (n * 53) % 400, high = 40 + (n * 37) % 70, sway = Math.sin(s.world * 1.3 + n) * 9; line(g, [{ x, y: 620 }, { x: x + sway, y: 620 - high }], "#1d0a1c", 3); }
  if (s.at < LINE) ridge(g, s, reached);
  // Petals fall with the world's own clock, so they all but stop when the blade is close.
  for (let n = 0; n < 22; n++) { const fall = (s.world * (46 + n % 5 * 14) + n * 97) % 860 - 50, x = (n * 71 + s.world * 22 + Math.sin(s.world * 1.4 + n) * 26) % 460 - 30; g.save(); g.translate(x, fall); g.rotate(s.world * (1 + n % 3) + n); g.fillStyle = "#ffd0c0b0"; g.fillRect(-4, -2, 8, 4); g.restore(); }
  if (dead) { man(g, FOES[dead], { h: { ...hold(0, 3), x: 240, y: 470, turn: .3, a: .9 }, shut: true, ink: "#2a0a14" }); return st; }
  if (s.at >= LINE) return st;
  const foe = FOES[s.line[s.at]], arrive = s.phase === "come" ? 1 - Math.pow(1 - clamp(s.pt / .3, 0, 1), 3) : 1;
  g.save(); if (arrive < 1) { g.translate(200, 640); g.scale(.3 + .7 * arrive, .3 + .7 * arrive); g.translate(-200, -640); }
  if (u) smear(g, u, st.way, st.color);
  man(g, foe, st);
  // He is open. When there is enough to fell him, the line to cut along is gold.
  if (s.open) { const gold = s.gold, beat = .5 + .5 * Math.sin(s.real * 20); g.globalAlpha = gold ? .75 + .25 * beat : .3; if (gold) glow(g, 200, 480, 190, "#ffc040", .7); line(g, [{ x: 200, y: 290 }, { x: 200, y: 690 }], gold ? "#ffe27a" : "#ffffff", gold ? 7 : 3); g.globalAlpha = 1; }
  g.restore(); return st;
}
// Your own blade. It burns brighter the more it holds, and jumps to wherever his was met.
function mine(g, s, u) {
  const age = s.met ? s.real - s.met.t : 9, hit = age < .26, rich = clamp(Math.log(s.force / 10) / 9, 0, 1), color = rich > .75 ? "#8fe8ff" : rich > .5 ? "#fff" : rich > .25 ? "#ffe27a" : "#ffd9b0", low = { x: 292, y: 812 };
  let tip = { x: 244 + Math.sin(s.world * 2) * 5, y: 640 - 24 * u };
  if (hit) { const p = clamp(age / .05, 0, 1), dx = s.met.x + Math.cos(WAYS[s.met.way]) * 26, dy = s.met.y + Math.sin(WAYS[s.met.way]) * 26; if (age < .16) { g.globalAlpha = .5 * (1 - age / .16); shape(g, [[low.x, low.y], [tip.x, tip.y], [dx, dy]], color); g.globalAlpha = 1; } tip = { x: mix(tip.x, dx, p), y: mix(tip.y, dy, p) }; }
  const d = Math.hypot(tip.x - low.x, tip.y - low.y), nx = -(tip.y - low.y) / d, ny = (tip.x - low.x) / d;
  if (rich > .1) glow(g, tip.x, tip.y, 40 + 90 * rich, color, .4 + .5 * rich);
  shape(g, [[low.x + nx * 19, low.y + ny * 19], [tip.x + nx * 8 + (low.x - tip.x) * .1, tip.y + ny * 8 + (low.y - tip.y) * .1], [tip.x, tip.y], [low.x - nx * 19, low.y - ny * 19]], "#160816"); shape(g, [[low.x + nx * 14, low.y + ny * 14], [tip.x + nx * 5 + (low.x - tip.x) * .1, tip.y + ny * 5 + (low.y - tip.y) * .1], [tip.x, tip.y], [low.x - nx * 10, low.y - ny * 10]], color);
}
function number(g, s, u) {
  if (s.at >= LINE || s.phase === "dead") return;
  const q = u ? pays(s, u, s.blow.way) : null, n = Math.round(s.force * (q?.m ?? 1)), kills = through(s, n).n, wide = comma(n).length, pop = s.met ? Math.exp(-(s.real - s.met.t) * 11) : 0, size = Math.min(330 / (wide * .56), 40 + 5.2 * Math.log(n / 10 + 1)) * (1 + .3 * pop + .12 * u), lost = s.real - s.lostAt < .5;
  const color = lost ? "#ff5a6a" : kills ? "#ffe27a" : u ? heatOf(u) : "#fff", jolt = u > HAIR ? Math.sin(s.real * 90) * 2 : 0;
  text(g, comma(n), 202 + jolt, 134, size, "#0008", "center", 900); text(g, comma(n), 200 + jolt, 131, size, color, "center", 900);
  text(g, kills > 1 ? "fells " + kills : kills ? "enough" : comma(s.hp) + " to fell", 200, 176, 16, kills ? "#ffe27a" : "#ffffffb8");
}
// The tricks you hold. One that paid swells for a moment, so a big number has a reason.
function held(g, s) { s.tricks.forEach((id, n) => { const on = s.fired.includes(id) && s.met ? Math.exp(-(s.real - s.met.t) * 3) : 0, x = 28 + n * 38, y = s.H - 26 - 14 * on; g.globalAlpha = .55 + .45 * on; glyph(g, id, x, y, 14 + 7 * on); g.globalAlpha = 1; }); }
function ghost(g, s, x, y, a, far) {
  const p = s.real % .95 / .95, e = p < .6 ? 1 - Math.pow(1 - p / .6, 3) : 1, fade = p < .6 ? 1 : 1 - (p - .6) / .4, tx = x + Math.cos(a) * far * e, ty = y + Math.sin(a) * far * e;
  g.globalAlpha = .55 * fade; line(g, [{ x, y }, { x: tx, y: ty }], "#fff", 16); g.globalAlpha = fade; disc(g, tx, ty, 19, "#fff"); ring(g, tx, ty, 27, "#fff", 3); g.globalAlpha = 1;
}
const mark = (g, x, y, r, a, c, w = .2) => line(g, [{ x: x - Math.cos(a) * r, y: y - Math.sin(a) * r }, { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }], c, r * w);
const GLYPH = {
  roof: (g, x, y, r, c) => { mark(g, x, y - r * .1, r * .6, Math.PI / 2, c); line(g, [{ x: x - r * .55, y: y - r * .1 }, { x, y: y - r * .65 }, { x: x + r * .55, y: y - r * .1 }], c, r * .2); },
  door: (g, x, y, r, c) => { for (const d of [-.32, .32]) line(g, [{ x: x + r * .5, y: y + d * r }, { x: x - r * .5, y: y + d * r }], c, r * .2); disc(g, x - r * .55, y - r * .32, r * .2, c); disc(g, x - r * .55, y + r * .32, r * .2, c); },
  swing: (g, x, y, r, c) => { for (const d of [-1, 1]) line(g, [{ x: x + d * r * .1, y: y - r * .5 }, { x: x + d * r * .6, y }, { x: x + d * r * .1, y: y + r * .5 }], c, r * .2); },
  flurry: (g, x, y, r, c) => { for (const d of [-.36, 0, .36]) mark(g, x + d * r, y, r * .6, 1.2, c, .22); },
  opener: (g, x, y, r, c) => { mark(g, x, y, r * .7, -.8, c); mark(g, x - r * .28, y + r * .28, r * .3, .8, c, .4); },
  look: (g, x, y, r, c) => { g.beginPath(); g.ellipse(x, y, r * .68, r * .38, 0, 0, TAU); g.strokeStyle = c; g.lineWidth = r * .16; g.stroke(); disc(g, x, y, r * .2, c); },
  razor: (g, x, y, r) => { mark(g, x, y, r * .72, -.8, "#ff3f3f", .34); mark(g, x + r * .1, y + r * .1, r * .6, -.8, "#fff", .1); },
  wrist: (g, x, y, r, c) => { ring(g, x, y, r * .48, c, r * .28); },
  taunt: (g, x, y, r, c) => { mark(g, x, y - r * .16, r * .42, Math.PI / 2, c, .5); disc(g, x, y + r * .55, r * .14, c); },
  unbroken: (g, x, y, r, c) => { for (const d of [-.45, 0, .45]) ring(g, x + d * r, y, r * .28, c, r * .13); },
  bell: (g, x, y, r, c) => { for (const n of [0, 1, 2]) disc(g, x + (n - 1) * r * .48, y, r * (n === 2 ? .27 : .14), c); },
  last: (g, x, y, r, c) => { shape(g, [[x, y + r * .6], [x - r * .6, y - r * .08], [x, y - r * .2], [x + r * .6, y - r * .08]], c); disc(g, x - r * .3, y - r * .2, r * .32, c); disc(g, x + r * .3, y - r * .2, r * .32, c); },
  scar: (g, x, y, r, c) => { mark(g, x, y, r * .65, 1, c); for (const d of [-.3, .05, .4]) mark(g, x + d * r * .5, y + d * r * .8, r * .22, -.4, c, .5); },
  drink: (g, x, y, r, c) => { line(g, [{ x: x - r * .5, y }, { x: x - r * .1, y: y + r * .42 }, { x: x + r * .55, y: y - r * .42 }], c, r * .22); },
};
function glyph(g, id, x, y, r) { disc(g, x, y, r, "#1a1030"); ring(g, x, y, r, TRICKS[id].tint, Math.max(1.5, r * .08)); GLYPH[id](g, x, y, r, TRICKS[id].tint); }

export default {
  id: "riposte", taught: true, name: "Riposte", how: "Flick at his blade, as late as you dare. Then slash down.", tip: "The later you block, the more it pays. A red blade is about to land.", tint: "#d8324f",
  music: { root: -3, bpm: 112 }, bloom: .24, demo: 1, cover: .5, crop: 96, ladder: LADDER, unseen: ["met", "gash", "finger", "world"],
  tune: { steep: [3, 2, 6], pace: [1, .7, 1.5] },
  begin(s) {
    const early = ["hasty", "mule", "dancer", "tower"], some = list => list.splice(s.r.int(list.length), 1)[0], a = some(early), b = some(early), rest = [...early, "drunk", "storm"];
    const line = ["pupil", a, b, "liar", some(rest), some(rest), "still", some(rest), some(rest), "master"];
    Object.assign(s, { line, at: 0, hp: HEALTH[0], max: HEALTH[0], force: BASE, tricks: [], want: null, most: s.level >= 5 ? 2 : 3, hearts: s.level >= 5 ? 2 : 3, lesson: 0, held: false, next: 1, chain: 0, fury: 0, last: null, run: 0, quick: false, open: false, gold: false, clean: true, cuts: 0, fell: [], fired: [], drafts: 0, most1: 0, numb: 0, hurt: 0, lostAt: -9, world: 0, met: null, gash: null, finger: null, creep: 0 });
    come(s);
  },
  step(s, i, dt) {
    const u = now(s); s.world += dt * (u > .5 ? mix(1, .08, (u - .5) * 2) : 1); s.hurt *= Math.exp(-6 * dt); s.numb = Math.max(0, s.numb - dt);
    const act = flicked(s, i), down = act && apart(act.a, Math.PI / 2) < .72; s.held = false;
    if (s.phase === "dead") { if ((s.pt += dt) > .42) draft(s); return; }
    if (s.phase === "come" || s.phase === "hurt") { if ((s.pt += dt) > (s.phase === "come" ? s.at ? .42 : .2 : .5)) wind(s); return; }
    if (s.phase === "cuts") {
      if (act) cut(s, act.a);
      if ((s.pt += dt) > .62 || s.cuts >= 5 || s.at >= LINE || (s.fell.length && bossAt(s.at))) sheathe(s);
      return;
    }
    if (s.open && down && !act.turn) { s.open = false; cut(s, act.a); if (has(s, "flurry") && s.at < LINE && !(s.fell.length && bossAt(s.at))) { s.phase = "cuts"; s.pt = 0; } else sheathe(s); return; }
    if (s.phase === "reel") { if ((s.pt += dt) > (s.open ? OPEN : .1)) wind(s); return; }
    const b = s.blow;
    if (s.phase === "wind") {
      // The first time there is enough to fell a man, he waits to be cut.
      if (s.open && s.gold && s.lesson < 9 && s.pt >= b.ready - .03) { s.held = true; return; }
      if (act && !down && !act.turn && !b.lies && s.pt > .12 && apart(act.a, WAYS[b.way]) < .9) { parry(s, 0); return; }
      if ((s.pt += dt) >= b.ready) { s.phase = "strike"; s.pt = 0; s.open = false; s.emit("strike"); }
      return;
    }
    if (down && !act.turn) s.emit("shut");
    if (act && !down && !act.turn && !s.numb) {
      if (apart(act.a, WAYS[b.way]) < .9) { parry(s, clamp(reach(b, Math.max(0, s.pt - act.back)), .01, 1)); return; }
      s.numb = .2; s.force = Math.max(start(s), s.level >= 3 ? 0 : Math.round(s.force / 2)); s.gold = s.force >= s.hp; s.lostAt = s.real; s.emit("wrong", { all: s.level >= 3 });
    }
    // The first two blows stop short and wait, so nobody is cut before they know what to do.
    if (s.lesson < 2 && u >= .86) { s.held = true; return; }
    s.pt += dt; const v = now(s);
    if (b.lies && u < SWAP && v >= SWAP) s.emit("swap", { way: b.way });
    while (s.creep < 8 && v > .3 + s.creep * .085) { s.creep++; s.emit("creep", { n: s.creep, chain: s.chain }); }
    const late = s.pt - whenAt(b, 1), f = s.finger, moving = f && !f.done && Math.hypot(i.x - f.x, i.y - f.y) > 5;
    if (late > GRACE + (moving ? .05 : 0)) wounded(s);
  },
  chosen(s, id, ask) {
    if (ask.drop) { s.tricks = s.tricks.filter(q => q !== id); s.tricks.push(s.want); s.want = null; come(s); return; }
    if (id === "keep") { come(s); return; }
    if (s.tricks.length < slots(s)) { s.tricks.push(id); come(s); return; }
    s.want = id; offer(s, { title: "Which one goes?", line: "For " + TRICKS[id].name + ".", cards: s.tricks.map(TRICK), drop: true });
  },
  hand, bot: hand(planner), pick: planner.pick, players,
  // Men felled, under the name the shared tests know a stage by.
  tally: s => ({ jars: s.at, biggest: s.most1 }), build: s => s.tricks,
  card(g, it, x, y, r) { glyph(g, it.id, x, y, r); },
  draw(g, s) {
    const age = s.gash ? s.real - s.gash.t : 9, split = s.gash?.n && age < 1.1, u = s.over && !s.won ? 1 : now(s);
    const reached = s.at < LINE && s.phase !== "dead" ? through(s, s.force * (u ? pays(s, u, s.blow.way).m : 1)).n : 0;
    if (!split) scene(g, s, reached, null);
    else {
      // The cut goes through the picture itself, and the two halves slide apart.
      const a = s.gash.a, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, e = 1 - Math.pow(1 - clamp((age - .1) / .8, 0, 1), 3), wide = 10 + 74 * e;
      g.fillStyle = "#fff6d8"; g.fillRect(-60, -60, 520, s.H + 120);
      for (const side of [-1, 1]) {
        g.save(); g.beginPath(); const ox = 200 + nx * side * wide * .5, oy = 440 + ny * side * wide * .5, far = 900; g.moveTo(ox - dx * far, oy - dy * far); g.lineTo(ox + dx * far, oy + dy * far); g.lineTo(ox + dx * far + nx * side * far, oy + dy * far + ny * side * far); g.lineTo(ox - dx * far + nx * side * far, oy - dy * far + ny * side * far); g.closePath(); g.clip();
        g.translate(nx * side * wide * .5 + dx * side * 34 * e, ny * side * wide * .5 + dy * side * 34 * e); scene(g, s, 0, s.gash.who); g.restore();
      }
    }
    if (s.gash && age < .24) { const p = age / .24, a = s.gash.a, dx = Math.cos(a), dy = Math.sin(a), w = (1 - p) * 40; shape(g, [[200 - dx * 560, 440 - dy * 560], [200 - dy * w, 440 + dx * w], [200 + dx * 560, 440 + dy * 560], [200 + dy * w, 440 - dx * w]], "#fff"); }
    if (s.ask || split) return;
    mine(g, s, u); number(g, s, u); held(g, s);
    if (s.lesson < 2 && (s.phase === "wind" || s.phase === "strike")) ghost(g, s, 200, 600, WAYS[s.blow.way], 130);
    else if (s.held && s.open) ghost(g, s, 262, 420, Math.PI / 2, 190);
    if (s.hurt > .04) { g.globalAlpha = s.hurt * .5; g.fillStyle = "#ff1838"; g.fillRect(-60, -60, 520, s.H + 120); g.globalAlpha = 1; }
  },
  fx: {
    foe(k, e) { k.sound("thud", .5); if (e.n) k.sound("swish", .5); }, wind(k) { k.sound("swish", .25); }, strike(k) { k.sound("swish", .8); }, shut(k) { k.sound("tick", .1); }, swap(k) { k.sound("swish", 1); k.sound("tick", .1); },
    creep(k, e) { k.sound("pluck", e.n + Math.min(9, e.chain) + 1, .05 + e.n * .012); if (e.n > 5) k.buzz(3); },
    parry(k, e) {
      const a = [Math.PI, -2.36, -1.57, -.79, 0][e.way], red = e.u >= HAIR, c = heatOf(e.u);
      if (!e.u) { k.sound("tick", .12); k.burst(e.x, e.y, "#fff", { n: 6, speed: 160, size: 3 }); k.say(200, 236, "Too soon", "#ffffffc0", 20); return; }
      k.sound("snap", .5 + e.u * .5); k.sound("note", 5 + Math.min(14, e.n), .2, .45); k.burst(e.x, e.y, red ? "#ffd45e" : "#fff", { n: 8 + Math.round(e.u * 34), speed: 260 + 520 * e.u, size: 3 + 3 * e.u, dir: a, wide: 2.4, pull: 500 }); k.ring(e.x, e.y, 60 + 130 * e.u, c, 3 + 8 * e.u, .3); k.shake(3 + 11 * e.u * e.u); k.buzz(red ? 26 : 10);
      if (red) { k.sound("thud", .8); k.sound("chord", [9, 12, 14], .06, .03); k.burst(e.x, e.y, "#fff", { n: 22, speed: 800, size: 3, life: .3 }); } if (e.u > .93) { k.flash("#fff", .45); k.say(200, 250, "BY A HAIR", "#fff", 38); }
      if (e.fresh) { k.sound("chord", [7, 12, 16], .09, .04); k.ring(200, 440, 240, "#ffe27a", 8, .45); }
    },
    wrong(k, e) { k.sound("bad"); k.say(200, 250, e.all ? "Wrong side: all lost" : "Wrong side: halved", "#ff9aa6", 24); k.shake(6); k.buzz(30); },
    cut(k, e) {
      k.sound("snap", 1); k.sound("swish", 1); k.shake(e.fell ? 16 : 9); k.buzz(e.fell ? 60 : 20); k.burst(200, 440, "#ffd9a0", { n: 24, dir: e.a, wide: .8, speed: 760 });
      if (e.fell) { k.sound("thud", 1); k.sound("chord", [0, 5, 7, 10, 12, 14 + e.many, 17 + e.many], .12, .035); k.flash("#fff", .7); k.burst(200, 440, "#ffe27a", { n: 60, speed: 700, size: 7, life: .9, pull: 500 }); if (e.many > 1) k.say(200, 330, ["", "", "TWO MEN \u00d72", "THREE MEN \u00d73"][Math.min(3, e.many)], "#fff", 50); }
      k.say(200, e.fell ? 440 : 250, comma(e.force), e.fell ? "#ffd45e" : "#fff", e.fell ? Math.min(74, 560 / comma(e.force).length) : 34);
    },
    heal(k, e) { k.sound("chord", [12, 16], .08, .08); k.say(200, 520, "\u2665".repeat(e.n), "#ff8fa3", 40); },
    ouch(k, e) { k.sound("bad"); k.sound("thud", 1); k.shake(16); k.buzz(120); k.burst(200, 131, "#ff5a6a", { n: 26, speed: 300, size: 6, pull: 900 }); k.say(200, 250, "Too late", "#ff9aa6", 30); },
  },
};
