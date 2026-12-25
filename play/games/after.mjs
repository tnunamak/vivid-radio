// The pavement shuffle, turned into bowling. Everyone coming your way watches your feet. Slide
// slowly and they drift along with you, so you can lead a crowd wherever you like. Twitch, and they
// all throw themselves the other way, harder the further you led them, into whoever is there.
// Each one who falls makes the pot worth more, a crowd that all falls multiplies it, and it is yours only when you lift your thumb and tip
// your hat. Some crowds never look up from their phones: they cannot be fooled, only walked through. So who
// comes next is what tells you to let go or stay. Nine streets floor the town, and then it goes on.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU, advance, clone, createInput } from "../kit/run.mjs";
import { disc, glow, ring, eyes, text, box } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const PY = 586, LEFT = 40, RIGHT = 360, FAR = 540, BIG = 1.25, LITTER = 18, STREETS = 9, PULL = 1.25, ROW = 62, HIT = 130, SNAP = 330, DRIFT = .8, LED = 170;
// r is how wide a body is. A watcher dives when you step; everyone else only walks, and is a pin.
export const KINDS = {
  walker: { watch: true, r: 21, sp: 60, coats: ["#e8503e", "#d9416b", "#d8662c", "#c23f5c"] },
  phone: { r: 21, sp: 52, coats: ["#66708c"] },
  twin: { watch: true, r: 21, sp: 60, coats: ["#17a398"] },
  waiter: { r: 21, sp: 60, coats: ["#22202c"] },
  cyclist: { r: 20, sp: 120, coats: ["#ffc928"] },
  strong: { r: 31, sp: 46, coats: ["#f0f0f4"], knocks: 3, counts: 5 },
  child: { r: 14, sp: 56, coats: ["#ffd94a"] },
  band: { r: 21, sp: 60, coats: ["#d8243c"] },
  major: { watch: true, r: 21, sp: 60, coats: ["#f4c430"] },
  balloon: { r: 21, sp: 54, coats: ["#a05be0"] },
};
// A card either sends more people out, or changes how you walk. You have two pockets for the second kind.
export const CARDS = {
  waiter: { name: "Two waiters", line: "Their plates burst and floor everyone near.", tint: "#ffffff", crowd: ["waiter", "waiter"] },
  cyclist: { name: "Two cyclists", line: "Knock one and he shoots right across the street.", tint: "#ffc928", crowd: ["cyclist", "cyclist"] },
  twin: { name: "Three twins", line: "They do the opposite of everybody else.", tint: "#3fe0d0", crowd: ["twin", "twin", "twin"] },
  strong: { name: "A strongman", line: "Takes three knocks. Falls like five people.", tint: "#ff8a7a", crowd: ["strong"] },
  school: { name: "A school trip", line: "Four children in a line. Every one counts.", tint: "#ffe06a", crowd: ["school"] },
  balloon: { name: "Balloon seller", line: "Knock him over. He is worth two strikes.", tint: "#c99bff", crowd: ["balloon"] },
  wall: { name: "Rubber walls", line: "Shop fronts throw people back, faster.", tint: "#ff7eb6", trick: true },
  again: { name: "Second helping", line: "Someone on the ground counts again when hit.", tint: "#a8e86a", trick: true },
  push: { name: "Move along", line: "Those you lead push the others along too.", tint: "#8fd8ff", trick: true },
  back: { name: "There and back", line: "Twitch again and those still sliding turn round.", tint: "#ff8a5a", trick: true },
};
// Clear a street by this many times its goal and you choose twice, and get a heart back.
const MORE = 3;
const POCKETS = 2, SIMPLE = ["waiter", "cyclist", "twin", "school", "wall", "balloon"];
// ease scales the goal to what the street allows.
export const LAWS = {
  rain: { name: "Rain", line: "Everyone slides twice as far.", ease: 1.35 },
  fog: { name: "Fog", line: "You see them late, and they see you late.", ease: .8 },
  copy: { name: "Copycats", line: "Today everyone does the opposite.", ease: .85 },
  rush: { name: "Rush hour", line: "Twice as many people.", ease: 1.7 },
  narrow: { name: "Roadworks", line: "Half the street is dug up.", ease: 1 },
  late: { name: "Late for the train", line: "Everybody runs.", ease: .7 },
  band: { name: "The marching band", line: "Full ranks. The men in gold are watching you.", ease: .5, set: true },
  parade: { name: "The parade", line: "Everyone in town, and the band.", ease: 1, set: true },
};
// What one fall is worth on each street, in tens, and what the street wants. Losing your place in the
// town always costs more than one pot can bring, which is what makes letting go a real question.
const payOf = n => { let p = 1; while (--n > 0) p *= 2; return p; };
export const GOALS = [1500, 10000, 48000, 180000, 560000, 1600000, 5000000, 13000000, 50000000];
const CROWD = [5, 7, 9, 11, 13, 15, 17, 19, 26];
// Three streets with a front row of their own, either way round. Twins: only one snap brings both ends
// together. The strongman: he needs everybody thrown at him from far off. The waiter: throw the one who
// watches at him, away from all the others, and his plates floor the rest.
export const SETS = {
  4: { name: "Twins' street", row: [["walker", 92], ["phone", 164], ["phone", 236], ["twin", 308]] },
  6: { name: "Strongman's street", row: [["walker", 56], ["walker", 128], ["phone", 200], ["strong", 272]] },
  8: { name: "Waiters' street", row: [["waiter", 104], ["walker", 148], ["phone", 192], ["phone", 264]] },
};
// Past the ninth street the three rows come round again.
const setOf = n => SETS[n > STREETS && n % 2 === 0 ? 4 + n % 3 * 2 : n];
const nameOf = (n, law) => LAWS[law]?.name ?? setOf(n)?.name ?? "Street " + n;
const lawed = (s, n) => n % STREETS === 0 || n > 2 && n % 2 === 1 || s.level >= 3 && n > 1;
const AFTER = 2.6; // What each street past the ninth asks, against the one before.
export const goalOf = (n, law) => { let g = GOALS[Math.min(n, STREETS) - 1] * (LAWS[law]?.ease ?? 1); for (let k = STREETS; k < n; k++) g *= AFTER; const unit = g < 1000 ? 10 : g < 1e4 ? 100 : g < 1e5 ? 1000 : g < 1e6 ? 10000 : g < 1e7 ? 100000 : g < 1e9 ? 1000000 : 1e8; return Math.round(g / unit) * unit; };
export const fmt = n => n < 100000 ? String(Math.round(n)) : n < 1e6 ? Math.floor(n / 1000) + "k" : n < 1e9 ? (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M" : n < 1e12 ? (n / 1e9).toFixed(n < 1e10 ? 2 : 1) + "B" : (n / 1e12).toFixed(1) + "T";
const sideL = s => s.law === "narrow" ? 105 : LEFT, sideR = s => s.law === "narrow" ? 295 : RIGHT;
// Once the pot is enough, every crowd you stay for comes faster than the last. A street never runs
// out, so what ends a run is staying too long, or not looking where you walk.
export const RUSHED = .25, BLIND = .6;
export const hurry = s => 1 + (s.enough ? RUSHED * (s.waves - s.enough) : 0);
const has = (s, id) => s.tricks.includes(id);
const word = (s, str, color, size, sub = "") => { s.word = { str, color, size, sub, at: s.real }; };
const HAIR = ["#2b1a14", "#5a3620", "#8a5a2b", "#20202a", "#b8b0a8"];

// ---- Who comes, and where they stand. ----
function person(s, kind, x, d, wave) {
  const k = KINDS[kind], q = { id: ++s.made, kind, x: tenth(clamp(x, sideL(s), sideR(s))), d: tenth(d), vx: 0, vd: 0, state: "walk", led: 0, from: 0, wave, sp: tenth(k.sp * s.r.in(.94, 1.06)), left: k.knocks ?? 1, coat: s.r.int(k.coats.length), hair: s.r.int(5), step: tenth(s.r() * 6), counted: 0, passed: false, fall: 0, a: 0, glide: 0, hurt: -9 };
  s.folk.push(q); s.sent[wave].n++; return q;
}
// The town is a pack of cards that is dealt out along the street and then shuffled again.
function next(s) {
  if (!s.pack.length) { s.pack = s.town.slice(); for (let i = s.pack.length - 1; i > 0; i--) { const j = s.r.int(i + 1), a = s.pack[i]; s.pack[i] = s.pack[j]; s.pack[j] = a; } }
  return s.pack.pop();
}
function send(s) {
  const w = ++s.waves, n0 = (CROWD[s.street - 1] ?? Math.min(30, s.street + 11)) + (w > 3 ? 1 : 0), n = Math.round(n0 * (s.law === "rush" ? 1.7 : s.law === "narrow" ? .6 : 1)); s.sent[w] = { n: 0, down: 0, struck: false };
  if (s.street === 1 && w === 1) {
    // The first people you meet: three on their phones between two who watch. Whichever way you
    // flick, one of the two goes through all three.
    for (const x of [92, 308]) person(s, "walker", x, 420, w); for (const x of [146, 200, 254]) person(s, "phone", x, 424, w);
    s.next = s.odo + 230; return;
  }
  if (s.law === "band" || s.law === "parade" && w % 2) {
    // Ranks of four and three, each pair of them a crowd of its own, with just enough room between them to be led astray.
    const ranks = 4; for (const half of [.1, .2]) s.sent[w + half] = { n: 0, down: 0, struck: false };
    for (let r = 0; r < ranks; r++) { const n = 4 - r % 2; for (let c = 0; c < n; c++) person(s, (c + (r >> 1)) % 2 ? "band" : "major", 200 + (c - (n - 1) / 2) * 78, FAR + r * 92, w + (r < 2 ? .1 : .2)); }
    s.next = s.odo + ranks * 92 * .66 + 150; return;
  }
  // Never the first crowd of a street and never two together, or there would be nothing to do.
  s.blind = s.street > 1 && w > 1 && !s.blind && s.r() < BLIND; s.sent[w].blind = s.blind; if (s.blind) { word(s, "HEADS DOWN", "#bdf3ff", 34); s.emit("blind", { n: w }); }
  const cols = s.law === "narrow" ? 3 : 5, gap = s.law === "narrow" ? 72 : 72, mid = 200, wide = Math.min(cols, s.blind ? 3 : 4), rows = Math.ceil(n / (wide - .4)); let left = n, first = true;
  for (let r = 0; r < rows && left > 0; r++) {
    if (first && !s.law && !s.blind && setOf(s.street)) { const flip = s.r() < .5; for (const [kind, x] of setOf(s.street).row) person(s, kind, flip ? 400 - x : x, FAR, w); left -= 4; first = false; continue; }
    const spots = Array.from({ length: cols - (r % 2) }, (_, c) => mid + (c - (cols - 1 - r % 2) / 2) * gap), here = Math.min(left, Math.max(1, wide - (s.r() < .4 ? 1 : 0)), spots.length); left -= here;
    // Somebody is always walking straight at you.
    const at = []; if (first) { at.push(spots.splice(spots.reduce((b, x, i) => Math.abs(x - s.x) < Math.abs(spots[b] - s.x) ? i : b, 0), 1)[0]); }
    while (at.length < here) at.push(spots.splice(s.r.int(spots.length), 1)[0]);
    const kinds = at.map(() => { const k = next(s); return s.blind && KINDS[k]?.watch ? "phone" : k; });
    // A row in which nobody watches cannot be bowled. One of them looks up.
    if (first && !s.blind && !kinds.some(k => KINDS[k]?.watch)) kinds[0] = "walker"; first = false;
    at.forEach((x, i) => {
      const d = FAR + r * ROW + s.r.in(-7, 7), jx = x + s.r.in(-7, 7);
      if (kinds[i] === "school") { for (let c = 0; c < 4; c++) person(s, "child", jx + (c % 2 ? 5 : -5), d + c * 32, w); } else person(s, kinds[i], jx, d, w);
    });
  }
  s.next = s.odo + rows * ROW * .66 + (s.street < 3 ? 190 : 150);
}

// ---- Falling over. ----
const speedOf = q => Math.sqrt(q.vx * q.vx + q.vd * q.vd);
const potOf = s => Math.round(s.base * s.count * s.shine);
function floor(s, q, vx, vd) {
  q.vx = vx; q.vd = vd;
  if (q.state === "down") return;
  q.state = "down"; q.fall = .001; const w = s.sent[q.wave]; if (w) w.down++;
}
function count(s, q, n = 1) {
  q.counted++; s.burst += 1; if (s.full) return;
  s.count += n; s.base += 10 * n * payOf(s.street); s.pot = potOf(s); s.falls += n;
}
// p comes sliding into q. What is left of p's speed goes on through q, a little less each time,
// so how far a chain runs depends on how hard the first one jumped.
function knock(s, q, vx, vd, by) {
  const was = q.state, v = Math.sqrt(vx * vx + vd * vd) || 1, y = PY - q.d;
  if (was === "down") { if (!q.counted || has(s, "again") && q.counted === 1 && s.real - q.hurt > .3) { if (by && !by.counted) count(s, by); count(s, q); q.hurt = s.real; s.emit("knock", { x: q.x, y, n: s.count, v, k: q.kind }); } q.vx += vx * .6; q.vd += vd * .6; return; }
  if (--q.left > 0) { q.d += 5; q.hurt = s.real; s.emit("thump", { x: q.x, y, left: q.left }); return; }
  floor(s, q, vx, vd); q.hurt = s.real; count(s, q, KINDS[q.kind].counts ?? 1);
  if (by && !by.counted) count(s, by);
  s.emit("knock", { x: q.x, y, n: s.count, v, k: q.kind }); spill(s, q.x, q.d, q.kind === "strong" ? 5 : 2);
  if (q.kind === "cyclist") { q.vx = (vx < 0 ? -1 : 1) * 640; q.vd = vd * .4; q.glide = 1; s.emit("zoom", { x: q.x, y, way: Math.sign(q.vx) }); }
  if (q.kind === "balloon") { if (!s.full) s.shine += 2; s.pot = potOf(s); word(s, "POP x" + s.shine, "#e2c6ff", 46); s.emit("pop", { x: q.x, y }); }
  if (q.kind === "waiter") {
    s.stop = Math.max(s.stop, .05); s.emit("plates", { x: q.x, y });
    for (const o of s.folk) { const dx = o.x - q.x, dd = o.d - q.d, l = Math.hypot(dx, dd); if (o === q || o.state === "down" || l > 100 || o.d < 24) continue; knock(s, o, dx / (l || 1) * 330, dd / (l || 1) * 330, q); }
  }
}
function spill(s, x, d, n) {
  for (let i = 0; i < n; i++) s.litter.push({ x: tenth(clamp(x + s.r.in(-16, 16), LEFT, RIGHT)), w: tenth(s.odo + d + s.r.in(-16, 16)), vx: tenth(s.r.in(-190, 190)), vw: tenth(s.r.in(-120, 160)), kind: s.r.int(4), a: tenth(s.r() * TAU) });
  while (s.litter.length > LITTER) s.litter.shift();
}
// Which way this one goes when you go right.
const like = (s, q) => (q.kind === "twin") !== (s.law === "copy") ? -1 : 1;
// The step everybody was watching for.
function feint(s, way) {
  // A pot is full once it earns two cards. The flick that fills it may spill over as far as it likes,
  // but no later one adds anything, so holding on after that is all risk.
  if (s.pot && s.got + s.pot >= s.goal * MORE) s.full = true;
  const first = !s.fooled; s.way = way; s.fooled = true; let divers = 0, led = 0;
  for (const q of s.folk) {
    if (q.state === "down" && has(s, "back") && speedOf(q) > 90 && q.vx * way > 0) { q.vx = -q.vx * 1.15; continue; }
    if (q.state !== "look" || q.d < -10) continue;
    // Equally hard either way. A full lead takes half the street, so where you stand settles which way
    // you can lead them, and where the others stand settles which way to snap.
    const far = first ? .8 : Math.min(1, Math.abs(q.led) / LED); divers++; led = Math.max(led, far);
    floor(s, q, -way * like(s, q) * mix(180, s.k.dive, far), s.r.in(-26, 26));
  }
  if (divers && led > .5) s.leads++;
  s.emit("feint", { x: s.x, way, n: divers, led });
}
const empty = s => { s.pot = s.base = s.count = s.falls = 0; s.shine = 1; s.full = false; s.enough = 0; };
function bank(s) {
  const pot = s.pot; s.got += pot; s.score += pot; s.best = Math.max(s.best, pot); s.tipped = true; s.tips++; s.hat = s.real; s.lift = 0;
  s.emit("bank", { x: s.x, pot, big: pot >= s.goal * .5, n: s.falls }); word(s, "+" + fmt(pot), "#ffe27a", pot >= s.goal * .5 ? 60 : 40); empty(s);
  if (s.got >= s.goal) { s.done = .42; s.more = s.got >= s.goal * MORE ? 1 : 0; s.emit("clear", { n: s.street }); if (s.street === STREETS) s.won = true; word(s, s.street === STREETS ? "THE WHOLE TOWN!" : "+" + fmt(pot), "#ffe27a", s.street === STREETS ? 40 : 64); if (s.more && s.hearts < s.most && s.level < 6) { s.hearts++; s.emit("heal", { x: s.x }); } }
}

// One person edges sideways and stops against the next, or pushes them along if you know how.
function shift(s, q, dx, L, R, deep) {
  let x = clamp(q.x + dx, L, R);
  for (const o of s.folk) {
    if (o === q || o.state === "down" || Math.abs(o.d - q.d) > 30) continue; const apart = KINDS[o.kind].r + KINDS[q.kind].r + 2, gap = o.x - q.x; if (gap * dx <= 0 || Math.abs(o.x - x) >= apart) continue;
    if (has(s, "push") && deep < 5 && KINDS[o.kind].r < 30) shift(s, o, Math.sign(dx) * (apart - Math.abs(o.x - x)), L, R, deep + 1);
    if (Math.abs(o.x - x) < apart) x = dx > 0 ? Math.max(q.x, o.x - apart) : Math.min(q.x, o.x + apart);
  }
  q.x = x;
}

// ---- Streets, and what is chosen between them. ----
function foresee(s) {
  const n = s.street + 1;
  s.nextLaw = n % STREETS === 0 ? "parade" : n % STREETS === 7 ? "band" : lawed(s, n) ? s.r.pick(Object.keys(LAWS).filter(q => !LAWS[q].set && !s.seen.includes(q))) : "";
}
function begin(s, n) {
  s.street = n; s.law = s.nextLaw; if (s.law) s.seen.push(s.law); if (s.seen.length > 5) s.seen.shift();
  s.goal = goalOf(n, s.law); s.got = 0; s.waves = 0; s.sent = {}; s.folk = s.folk.filter(q => q.state === "down"); for (const q of s.folk) q.wave = 0;
  s.pack = []; s.blind = false; s.next = s.odo + (n === 1 ? 0 : 20); s.done = 0; s.lift = 0; empty(s); s.burst = 0; s.rate = 1; s.note = "street " + n + (n > STREETS ? "" : " of " + STREETS);
  if (n > 1) { word(s, nameOf(n, s.law), "#ffffff", 34); s.emit("street", { n, law: s.law }); }
  foresee(s);
}
const cardOf = id => ({ id, name: CARDS[id].name, line: CARDS[id].line, tint: CARDS[id].tint, tag: CARDS[id].trick ? "trick" : "" });
function draft(s) {
  const n = s.street + 1, pool = Object.keys(CARDS).filter(id => (s.street > 1 || SIMPLE.includes(id)) && !(CARDS[id].trick && (has(s, id) || s.tricks.length >= POCKETS)));
  offer(s, { title: nameOf(n, s.nextLaw), line: (s.nextLaw ? LAWS[s.nextLaw].line + " " : s.more ? "Choose twice. " : "") + "Goal " + fmt(goalOf(n, s.nextLaw)) + ".", cards: deal(s, pool.map(cardOf), s.level >= 2 ? 2 : 3) });
}

const LADDER = ["Two hearts instead of three.", "Only two cards to choose from.", "Every street has a law.", "They need leading twice as far.", "Everyone walks faster.", "Hearts never come back."];

const after = {
  id: "after", taught: true, name: "After You", how: "Lead them slowly. Then twitch, and they all dive.", tip: "The further you lead them, the harder they jump. Lift your thumb to keep the pot.", tint: "#7a3b2e",
  music: { root: 2, bpm: 112 }, bloom: .14, cover: .6, demo: 1, unseen: ["k", "litter"], ladder: LADDER,
  tune: { look: [310, 200, 400], dive: [860, 400, 1000], drag: [2.3, 1, 4], walk: [104, 70, 170] },
  begin(s) {
    const hearts = s.level >= 1 ? 2 : 3;
    Object.assign(s, { x: 200, ix: 200, tx: 200, vx: 0, lean: 0, armed: true, way: 0, wait: 0, odo: 0, folk: [], made: 0, waves: 0, sent: {}, next: 0, litter: [], pack: [], town: [...Array(7).fill("walker"), ...Array(5).fill("phone")], tricks: [], picks: [], seen: [], street: 0, law: "", nextLaw: "", goal: 0, got: 0, pot: 0, base: 0, count: 0, falls: 0, shine: 1, full: false, enough: 0, burst: 0, lift: 0, leads: 0, more: 0, best: 0, tips: 0, tipped: false, fooled: false, hat: -9, done: 0, safe: 0, hearts, most: hearts, meter: 0, heat: .25, word: null, note: "" });
    begin(s, 1); send(s);
  },
  chosen(s, id) {
    const c = CARDS[id]; s.picks.push(id);
    if (c.crowd) s.town.push(...c.crowd); else s.tricks.push(id);
    if (s.more) { s.more = 0; draft(s); return; }
    begin(s, s.street + 1);
  },
  step(s, i, dt) {
    // Your feet. A slow thumb walks you across the street. A quick one is only a lean, a lie told
    // with the shoulders: your feet hardly move, so a fake can never throw you into somebody.
    if (i.pressed) { s.ix = i.x; s.lift = 0; s.lean = 0; }
    const thumb = i.down ? i.x - s.ix : 0; if (i.down) s.ix = i.x;
    // A thumb is as quick as it is, however slowly the world is turning.
    const real = dt / s.rate; s.lean += (thumb / real - s.lean) * Math.min(1, real * 22); s.wait = Math.max(0, s.wait - dt); const quick = Math.abs(s.lean), way = Math.sign(s.lean);
    s.tx = clamp(s.tx + thumb * PULL * (quick > SNAP ? .3 : 1), sideL(s) - 6, sideR(s) + 6);
    if (i.released) s.lift = quick > SNAP * .7 ? 0 : .0001; // A flick that runs off the glass is not a letting go.
    const was = s.x; s.x += clamp((s.tx - s.x) * 20 * dt, -460 * dt, 460 * dt); s.vx = (s.x - was) / dt;
    if (quick < 140) s.armed = true;
    if (quick > SNAP && s.wait <= 0 && (s.armed || way !== s.way)) { s.armed = false; s.wait = .14; feint(s, way); }

    const run = (s.law === "late" ? 1.4 : 1) * (s.level >= 5 ? 1.15 : 1) * (1 + .07 * Math.max(0, s.street - STREETS)) * hurry(s), walk = (s.k.walk + s.street * 8) * run;
    s.odo += walk * dt; s.safe = Math.max(0, s.safe - dt);
    s.burst *= Math.exp(-2.4 * dt / s.rate);
    // The bigger the crash, the slower the world, so every body can be watched going over.
    const slow = !s.fooled && s.folk.some(q => q.state === "look" && q.d < 190) ? .22 : clamp(1.12 - s.burst * .075, .42, 1); s.rate += (slow - s.rate) * Math.min(1, dt / s.rate * 9);

    if (!s.done && s.odo >= s.next) send(s);
    const drag = Math.exp(-s.k.drag * (s.law === "rain" ? .5 : 1) * dt), look = s.law === "fog" ? 200 : s.k.look, L = sideL(s) - 8, R = sideR(s) + 8;
    for (const l of s.litter) { l.x = clamp(l.x + l.vx * dt, LEFT - 8, RIGHT + 8); l.w += l.vw * dt; l.a += l.vx * dt * .08; const f = Math.exp(-3 * dt); l.vx *= f; l.vw *= f; }
    const moved = s.x - was;
    for (const q of s.folk) {
      q.d -= walk * dt;
      if (q.state === "down") {
        q.fall += dt; q.x += q.vx * dt; q.d += q.vd * dt; q.a += q.vx * dt * .035;
        q.glide = Math.max(0, q.glide - dt); if (!q.glide) { q.vx *= drag; q.vd *= drag; }
        if (q.x < L || q.x > R) { q.x = clamp(q.x, L, R); const hard = Math.abs(q.vx) > 160; q.vx *= has(s, "wall") ? -Math.min(1.15, Math.max(1, 800 / Math.abs(q.vx))) : -.45; if (hard) s.emit("wall", { x: q.x, y: PY - q.d, bounce: has(s, "wall") }); }
        continue;
      }
      q.step += dt * q.sp * run * .13;
      q.d -= q.sp * run * dt;
      if (KINDS[q.kind].watch && q.state === "walk" && q.d < look && q.d > 0) { q.state = "look"; q.from = q.x; s.emit("look", { x: q.x, y: PY - q.d }); }
      // They go where you go, as people do on a pavement, until somebody is in their way.
      if (q.state === "look" && moved && quick <= SNAP) { q.led = clamp(q.led + moved * like(s, q) / (s.level >= 4 ? 2 : 1), -LED, LED); shift(s, q, moved * like(s, q) * DRIFT, L, R, 0); }
    }
    // Whoever is moving fast enough takes the next one with them.
    let moving = 0;
    for (const p of s.folk) {
      const v = speedOf(p); if (v < HIT || p.d < -40 || p.d > 620) continue; moving++;
      for (const q of s.folk) {
        if (q === p) continue; const dx = q.x - p.x, dd = q.d - p.d, reach = KINDS[p.kind].r + KINDS[q.kind].r + 3; if (Math.abs(dx) > reach || Math.abs(dd) > reach) continue;
        const l = Math.hypot(dx, dd) || 1; if (l > reach || dx * p.vx + dd * p.vd <= 0) continue;
        if (q.state === "down" && q.counted && !(has(s, "again") && q.counted === 1 && s.real - q.hurt > .3)) continue; // They skid over the fallen.
        const ux = dx / l * .62 + p.vx / v * .38, ud = dd / l * .62 + p.vd / v * .38, ul = Math.hypot(ux, ud) || 1, go = v * .92;
        if (p.state !== "down") floor(s, p, p.vx, p.vd);
        const heavy = q.left > 1; knock(s, q, ux / ul * go, ud / ul * go, p);
        if (heavy) { p.vx *= -.7; p.vd = -dd / l * v * .4; if (!p.counted) count(s, p); } else if (!p.glide) { p.vx = p.vx * .72 - dx / l * v * .12; p.vd = p.vd * .72 - dd / l * v * .12; }
        break;
      }
    }
    for (const [id, w] of Object.entries(s.sent)) if (!w.struck && w.n >= 4 && w.down >= w.n && (s.pot > 0 || !moving)) { if (!s.pot) { w.struck = true; continue; }  w.struck = true; if (!s.full) s.shine++; s.pot = potOf(s); s.burst += 3; word(s, "STRIKE x" + s.shine, "#fff2a0", 56); s.emit("strike", { n: +id }); }

    if (!s.enough && s.pot && s.got + s.pot >= s.goal) { s.enough = s.waves; s.emit("enough", { x: s.x }); }
    // Anyone still on their feet can walk into you. The fallen you simply step over.
    for (const q of s.folk) {
      if (q.state === "down" || s.done) continue;
      const gap = Math.abs(q.x - s.x), touch = KINDS[q.kind].r + 6;
      if (s.safe <= 0 && Math.hypot(gap, q.d) < touch) {
        const lost = s.pot, ago = s.enough ? s.waves - s.enough : 0; floor(s, q, (q.x >= s.x ? 1 : -1) * 120, 40); s.hearts--; s.safe = 1.3; s.stop = .14; empty(s);
        word(s, lost ? "lost " + fmt(lost) : "OOF!", "#ffffff", 40); s.emit("bump", { x: (q.x + s.x) / 2, lost });
        if (s.hearts <= 0) { s.end("Walked into on street " + s.street + (lost ? ", holding " + fmt(lost) + (lost >= s.goal - s.got ? ". It was enough" + (ago ? " " + ago + (ago > 1 ? " crowds" : " crowd") + " ago." : ".") : ". You needed " + fmt(s.goal - s.got) + ".") : ", " + fmt(s.goal - s.got) + " short.")); return; }
      }
      if (!q.passed && q.d < 0) { q.passed = true; if (s.safe <= 0 && gap < touch + 13) { if (s.pot && !s.full) { s.count++; s.pot = potOf(s); } s.emit("near", { x: (q.x + s.x) / 2, held: s.pot > 0 }); } }
    }
    if (s.done > 0) { s.done -= dt / s.rate; if (s.done <= 0) { s.done = 0; s.rate = 1; draft(s); } return; }

    // A lifted thumb is a tipped hat, once everything has stopped falling, and the pot is yours.
    if (s.lift > 0 && !i.down) { s.lift += dt / s.rate; if (s.lift > .2 && s.pot && !moving) bank(s); }
    if (s.done) return;
    s.folk = s.folk.filter(q => q.d > -190);
    s.meter = clamp(s.got / s.goal, 0, 1); s.heat = clamp(.2 + s.street * .05 + Math.min(.4, s.count * .02), 0, 1);
  },
  tally: s => ({ streets: s.street - 1, biggest: s.best }),
  card(g, it, x, y, r) {
    const c = CARDS[it.id]; g.translate(x, y); g.scale(r / 40, r / 40);
    if (c.crowd) {
      const kind = c.crowd[0] === "school" ? "child" : c.crowd[0], n = kind === "child" ? 4 : c.crowd.length;
      for (let i = 0; i < n; i++) figure(g, { kind, id: i, coat: i, hair: i, step: i, state: "walk" }, n === 1 ? 0 : kind === "child" ? (i % 2 ? 9 : -9) : (i - (n - 1) / 2) * (n > 2 ? 23 : 32), kind === "child" ? (i - 1.5) * 17 : n > 2 && i === 1 ? -9 : 3, n === 1 ? .95 : kind === "child" ? 1.1 : .78, 0);
      return;
    }
    const man = (kind, dx, dy, more = {}) => figure(g, { kind, id: 1, coat: 0, hair: 1, step: 0, fall: 1, state: "walk", ...more }, dx, dy, .85, 0);
    if (it.id === "wall") { box(g, 22, -34, 10, 68, 4, "#ff7eb6"); man("walker", -14, 6, { state: "down", a: .9 }); g.beginPath(); g.moveTo(-6, -26); g.lineTo(19, -10); g.lineTo(-4, 0); g.strokeStyle = "#fff"; g.lineWidth = 4; g.lineJoin = "round"; g.stroke(); }
    if (it.id === "again") { man("walker", -10, 6, { state: "down", a: 1.4 }); text(g, "x2", 17, -18, 26, "#a8e86a", "center", 900); }
    if (it.id === "push") { man("walker", -21, 0, { state: "look" }); man("phone", 21, 0); arrows(g, 0, -29, 1, "#8fd8ff"); }
    if (it.id === "back") { man("walker", 0, 8, { state: "down", a: 1.2 }); arrows(g, -20, -26, -1, "#ff8a5a"); arrows(g, 20, -26, 1, "#ff8a5a"); }
  },
  draw(g, s) {
    const night = clamp((s.street - 2 + Math.min(1, s.waves / 8)) / 6, 0, 1), scroll = s.odo;
    ground(g, scroll, night, s.real);
    if (s.law === "narrow") for (const x of [sideL(s) - 30, sideR(s) + 30]) works(g, x, x < 200 ? -1 : 1, scroll);
    // Over this chalk line they are watching you.
    const near = PY - (s.law === "fog" ? 200 : s.k.look); g.globalAlpha = .5; g.setLineDash([14, 12]); g.beginPath(); g.moveTo(sideL(s) - 12, near); g.lineTo(sideR(s) + 12, near); g.strokeStyle = "#ffe27a"; g.lineWidth = 3; g.lineCap = "round"; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    for (const l of s.litter) trash(g, l.x, PY - (l.w - s.odo), l);
    const folk = s.folk.filter(q => q.d < 640).sort((a, b) => (a.state === "down" ? 0 : 1) - (b.state === "down" ? 0 : 1) || b.d - a.d);
    g.fillStyle = "rgba(44,14,66,.45)"; for (const q of folk) if (q.state !== "down") shadow(g, q.x, PY - q.d, q.step, KINDS[q.kind].r / 21); shadow(g, s.x, PY, s.odo * .085, 1);
    for (const q of folk) {
      const y = PY - q.d, r = KINDS[q.kind].r;
      if (q.state === "down") {
        // How hard they were hit is how long a streak they leave.
        const v = speedOf(q); if (v > 90) { const l = Math.min(110, v * .16), ux = q.vx / v, uy = -q.vd / v; g.beginPath(); g.moveTo(q.x - uy * r * .8, y + ux * r * .8); g.lineTo(q.x - ux * l, y - uy * l); g.lineTo(q.x + uy * r * .8, y - ux * r * .8); g.closePath(); g.fillStyle = q.glide ? "rgba(255,226,90,.7)" : "rgba(255,246,220,.42)"; g.fill(); }
      } else if (q.state === "look") {
        // How far they have been led is how hard they will jump: a stretched band, pale, gold, then red.
        const far = Math.abs(q.led) / LED, tone = far > .85 ? "#ff5a3a" : far > .4 ? "#ffd23a" : "#fff3cf"; glow(g, q.x, y, 44 + far * 34, tone, .25 + far * .6); ring(g, q.x, y, r + 9, tone, 2 + far * 4);
        if (Math.abs(q.x - q.from) > 14) { g.beginPath(); g.moveTo(q.from, y + 30); g.quadraticCurveTo((q.x + q.from) / 2, y + 40, q.x, y + 26); g.strokeStyle = tone; g.lineWidth = 3 + far * 5; g.lineCap = "round"; g.stroke(); }
      }
      if (q.state !== "down" && s.sent[q.wave]?.blind) glow(g, q.x, y + 14, 34, "#9fdcff", .45);
      // They come faster for every crowd you stay after you had enough, and it shows behind them.
      const rush = Math.min(3, hurry(s) - 1); if (rush > 0 && q.state !== "down") { g.beginPath(); for (const dx of [-15, 0, 15]) { g.moveTo(q.x + dx, y - 24); g.lineTo(q.x + dx, y - 34 - rush * 44); } g.strokeStyle = "rgba(255,246,220,.6)"; g.lineWidth = 3; g.stroke(); }
      figure(g, q, q.x, y, BIG, s.x, s);
      // What they would do about your thumb this instant: come along with a slide, or dive from a flick.
      const t = Math.abs(s.lean) / SNAP; if (q.state === "look" && t > .12) { const flick = t > .62, way = Math.sign(s.lean) * like(s, q) * (flick ? -1 : 1); arrows(g, q.x + way * (flick ? 34 : 28), y - 6, way, flick ? "#ff8a2a" : "#9fdcff", flick ? 8 : 4); }
    }
    you(g, s, night);
    overhead(g, scroll, s.real);
    if (night > 0) { g.fillStyle = "rgba(24,20,86," + night * .26 + ")"; g.fillRect(-260, -260, 920, 1280); }
    if (s.law === "rain") rain(g, s);
    if (s.law === "fog") { const f = g.createLinearGradient(0, 0, 0, near); f.addColorStop(0, "rgba(206,214,232,.98)"); f.addColorStop(.72, "rgba(206,214,232,.9)"); f.addColorStop(1, "rgba(206,214,232,0)"); g.fillStyle = f; g.fillRect(-260, -260, 920, near + 260); }
    const top = g.createLinearGradient(0, 0, 0, 200); top.addColorStop(0, "rgba(40,14,46,.94)"); top.addColorStop(.5, "rgba(60,22,60,.55)"); top.addColorStop(1, "rgba(80,30,60,0)"); g.fillStyle = top; g.fillRect(-260, -260, 920, 460);
    board(g, s); teach(g, s); news(g, s);
  },
  fx: {
    feint(k, e) { k.sound("swish", e.n ? .8 : .3); if (e.n) { k.sound("snap", .4 + e.led * .6); if (e.led > .6) k.ring(e.x, PY, 90, "#ffffff", 7, .3); k.shake(3 + Math.min(6, e.n) + e.led * 4); k.buzz(10); } k.burst(e.x - e.way * 14, PY + 12, "#ffe0b8", { n: 7, speed: 120, size: 3, life: .3 }); },
    look(k) { k.sound("tick", .07); },
    knock(k, e) {
      // Every body is the next note up, so a long chain is a tune climbing out of the noise.
      const n = Math.min(24, e.n); k.sound("note", 2 + n, .2, .3); k.sound("thud", clamp(e.v / 700, .25, .9)); if (e.n % 5 === 0) k.sound("chord", [n, n + 3, n + 5], .07, .04);
      k.burst(e.x, e.y, "#ffffff", { n: 7, speed: 150 + e.v * .35, size: 4.5, life: .4 }); k.burst(e.x, e.y, "#ffb03a", { n: 5, speed: 220, size: 5, life: .6 }); k.ring(e.x, e.y, 40 + Math.min(40, e.v * .06), "#ffffff", 6, .28); k.shake(3 + Math.min(9, e.n * .35)); k.buzz(8);
    },
    thump(k, e) { k.sound("thud", 1); k.sound("gulp", .3); k.shake(7); k.ring(e.x, e.y, 60, "#ff8a7a", 7, .3); k.burst(e.x, e.y, "#ffffff", { n: 12, speed: 240, size: 4 }); },
    plates(k, e) { k.sound("snap", 1); k.sound("chord", [21, 24, 19, 26, 22], .05, .03); k.ring(e.x, e.y, 112, "#ffffff", 12, .4); k.burst(e.x, e.y, "#ffffff", { n: 26, speed: 460, size: 6, life: .5 }); k.shake(10); k.buzz(18); },
    zoom(k, e) { k.sound("chord", [22, 22], .08, .07); k.sound("swish", 1); k.burst(e.x, e.y, "#ffe25a", { n: 16, speed: 360, size: 5, dir: e.way > 0 ? Math.PI : 0, wide: .8 }); },
    pop(k, e) { k.sound("snap", 1); k.sound("chord", [12, 17, 22], .1, .06); for (const c of ["#ff5d8f", "#ffd23a", "#5ad0ff"]) k.burst(e.x, e.y, c, { n: 14, speed: 380, size: 7, life: .7 }); k.flash("#c99bff", .22); },
    wall(k, e) { k.sound("thud", .4); k.burst(e.x, e.y, e.bounce ? "#ff7eb6" : "#ffffff", { n: 6, speed: 180, size: 4 }); if (e.bounce) k.sound("drop", 10, .14); },
    strike(k) { k.sound("chord", [5, 9, 12, 14, 17, 19, 24], .13, .05); k.sound("thud", 1); k.flash("#fff0a0", .4); k.shake(16); k.buzz(40, 30, 60); for (let i = 0; i < 6; i++) k.burst(40 + i * 64, 250 + (i % 2) * 120, ["#ffe27a", "#ff7eb6", "#8fd8ff"][i % 3], { n: 16, speed: 340, size: 6, life: 1, pull: 300 }); k.ring(200, 330, 260, "#ffe27a", 14, .6); },
    enough(k, e) { k.sound("chord", [9, 14], .12, .08); k.ring(e.x, PY, 70, "#ffe27a", 6, .4); },
    blind(k) { k.sound("chord", [3, 0], .07, .12); },
    near(k, e) { k.sound("swish", .4); if (e.held) { k.sound("pluck", 16, .16); k.ring(e.x, PY, 54, "#8fffe0", 5, .3); k.buzz(6); } },
    bank(k, e) { const up = Math.min(8, e.n >> 2); k.sound("chord", [5, 9, 12, 16, 17].map(v => v + up), e.big ? .12 : .09, .05); k.sound("gulp", .5); k.burst(e.x, PY - 40, "#ffe27a", { n: e.big ? 60 : 22, speed: e.big ? 420 : 240, size: 6, dir: -Math.PI / 2, wide: 1.4, pull: 500, life: .9 }); k.ring(e.x, PY, e.big ? 170 : 80, "#ffe27a", e.big ? 11 : 5, .5); if (e.big) { k.flash("#ffe27a", .25); k.shake(7); } k.buzz(e.big ? 34 : 16); },
    offer(k) { k.sound("chord", [7, 12], .06, .08); }, chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
    clear(k) { k.sound("chord", [12, 16, 17, 21, 24], .11, .07); k.flash("#fff2c0", .35); for (let i = 0; i < 7; i++) k.burst(30 + i * 57, 140, ["#ffe27a", "#ff7eb6", "#8fd8ff", "#a8e86a"][i % 4], { n: 12, speed: 260, size: 6, life: 1.1, pull: 500 }); },
    heal(k, e) { k.say(e.x, PY - 70, "♥", "#ff8fa3", 38); },
    street(k, e) { k.sound("chord", e.law ? [0, 3, 7] : [7, 12], .09, .07); },
    bump(k, e) { k.sound("bad"); k.sound("thud", 1); k.shake(16); k.flash("#ff3b52", .4); k.burst(e.x, PY, "#ffd34d", { n: 30, speed: 320, size: 6 }); if (e.lost) k.burst(e.x, PY, "#ffe27a", { n: 40, speed: 420, size: 5, life: 1, pull: 600 }); k.buzz(80); },
  },
  hand, bot: hand({}), pick: (s, ask) => best(s, ask),
  players: {
    planner: { pick: (s, ask) => best(s, ask) }, careless: { pick: (s, ask, r) => r.int(ask.cards.length) }, "banks at once": { hold: 1, pick: (s, ask) => best(s, ask) }, greedy: { hold: 3, pick: (s, ask) => best(s, ask) }, timid: { hold: .2, pick: (s, ask) => best(s, ask) },
    "always wait": { plan: "wait", pick: (s, ask) => best(s, ask) }, "wait long": { plan: "wait", nerve: 150, pick: (s, ask) => best(s, ask) }, "wait to the last": { plan: "flick", nerve: 95, pick: (s, ask) => best(s, ask) },
    glutton: { hold: 10, pick: (s, ask) => best(s, ask) }, "never lets go": { hold: 1e9, pick: (s, ask) => best(s, ask) },
    "thumb length onward": { plan: "thumb length", hold: 1, pick: (s, ask) => best(s, ask) }, "always flick": { plan: "flick", pick: (s, ask) => best(s, ask) }, "always pull back": { plan: "pull back", pick: (s, ask) => best(s, ask) }, "always carry on": { plan: "carry on", pick: (s, ask) => best(s, ask) }, "always middle": { plan: "middle", pick: (s, ask) => best(s, ask) }, "any plan": { plan: "random", pick: (s, ask) => best(s, ask) },
    "only waiters": { pick: love("waiter", "school") }, "only bikes": { pick: love("cyclist", "wall") }, "only twins": { pick: love("twin", "push") }, "only doubles": { pick: love("balloon", "strong") }, "only tricks": { pick: love("push", "wall", "again", "back") },
  },
  tricks: {
    "sway in the middle": (s, m) => ({ down: true, x: 200 + 50 * Math.sin(m.n / 40), y: 680 }),
    "sway wide": (s, m) => ({ down: true, x: 200 + 180 * Math.sin(m.n / 55), y: 680 }),
    "snap side to side": (s, m) => ({ down: true, x: m.n % 180 < 90 ? 90 : 310, y: 680 }),
    "flick and let go": (s, m) => ({ down: m.n % 150 < 24, x: 200 + (m.n % 300 < 150 ? 1 : -1) * Math.min(80, m.n % 150 * 6), y: 680 }),
  },
};
export default after;

// ---- Simulated players: one thumb, a few times a second, a little late. They differ in how they
// choose a plan: lead this way for so long, then twitch that way. ----
const SLIDE = 200;
const PLANS = [-1, 1].flatMap(snap => [[0, 0, snap], [0, .6, snap], ...[-1, 1].flatMap(way => [.3, .6, .85].map(time => [way, time, snap]))]);
function tryOut(s, x, [way, time, snap]) {
  const c = clone(s), input = createInput(), was = c.count, hearts = c.hearts; Object.assign(input, { down: true, x: 200, y: 690 }); c.ix = 200; c.lean = 0; c.fx.length = 0;
  const lead = Math.round(time * 120), end = lead + 150; let fx = 200;
  for (let n = 0; n < end && !c.over && !c.done; n++) { fx += n < lead ? way * SLIDE / 120 : n < lead + 15 ? snap * 4.6 : 0; if (n < lead + 15) input.queue.push({ type: "move", x: fx, y: 690 }); advance(after, c, input); c.fx.length = 0; }
  return { falls: Math.max(0, c.count - was), hurt: hearts - c.hearts };
}
export { PLANS, tryOut };
// The pot is enough. Let go, or stay for the second card and the heart? Judged by who is coming: a crowd
// that watches can be floored, one with its heads down can only cost you, and half a street costs more.
// The odds of being walked into are reckoned, not measured. Worth is points now and the streets to come.
export function weigh(s) {
  const up = s.folk.filter(q => q.state !== "down" && q.d > 0), blind = up.some(q => s.sent[q.wave]?.blind), pace = hurry(s) / (1 + RUSHED), full = s.goal * MORE - s.got;
  const ahead = [.8, .6, .45].reduce((sum, odds, j) => sum + goalOf(s.street + j + 1, "") * odds, 0), whole = hearts => ahead * [0, .7, 1, 1.25][Math.max(0, Math.min(3, hearts))];
  const risk = Math.min(.8, (blind ? .26 : .07) * (s.law === "narrow" ? 1.5 : 1) * pace * pace * (1 + .05 * (s.street - 2))), falls = blind ? 2 : up.reduce((sum, q) => sum + (KINDS[q.kind].counts ?? 1), 0) * .8;
  const after = shine => { const pot = s.pot * (1 + falls / s.count) * (1 + falls / s.count) * shine / s.shine; return pot >= full ? pot + whole(Math.min(s.most, s.hearts + 1)) * 1.08 : pot + whole(s.hearts); };
  const again = s.hearts > 1 ? .75 * s.goal + whole(s.hearts - 1) * .95 : 0, strike = blind ? 0 : .55;
  return { bank: s.pot + whole(s.hearts), hold: (1 - risk) * (strike * after(s.shine + 1) + (1 - strike) * after(s.shine)) + risk * again };
}
// While nobody is coming, looking to see who will be is free.
export function stay(s) {
  if (s.got + s.pot >= s.goal * MORE) return false;
  if (!s.folk.some(q => q.state !== "down" && q.d > 0)) return true;
  const { bank, hold } = weigh(s); return hold > bank;
}
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, slack = 1 - skill; m.fx ??= 200; m.look ??= 0;
    if (s.done || s.over) { m.go = []; m.up = 0; return { down: false }; }
    if (m.up > 0) { m.up--; return { down: false }; }
    m.go ??= [];
    if (m.go.length) { const go = m.go[0]; m.fx += go.v; if (--go.n <= 0) m.go.shift(); if (m.fx < 14 || m.fx > 386) { m.fx = 200; m.up = 4; return { down: false }; } return { down: true, x: m.fx, y: 690 }; }
    if (--m.look > 0) return { down: true, x: m.fx, y: 690 };
    m.look = Math.round(8 + slack * 22 + m.r() * 5);
    const up = s.folk.filter(q => q.state !== "down" && q.d > -20), eyes = up.filter(q => q.state === "look"), need = s.goal - s.got, busy = s.folk.some(q => speedOf(q) >= HIT);
    const threat = (x, spare) => up.reduce((sum, q) => spare.includes(q) || q.d > 230 || Math.abs(q.x - x) > KINDS[q.kind].r + 13 ? sum : sum + 240 - q.d, 0);
    const slide = (dx, time) => { const n = Math.max(1, Math.round(time * 120)); m.go.push({ v: dx / n, n }); };
    const near = Math.min(999, ...eyes.map(q => q.d));
    if (s.pot && !busy && (wish.hold ? s.pot >= need * wish.hold : s.pot >= need && !stay(s)) && !(near < 110)) { m.up = 34; return { down: false }; }
    if (near < (wish.nerve ?? 290) && !busy) {
      let plan;
      if (wish.plan === "random") plan = PLANS[m.r.int(PLANS.length)];
      else if (wish.plan === "flick") plan = [0, 0, m.r() < .5 ? -1 : 1];
      else if (wish.plan === "pull back") { const way = s.x > 200 ? -1 : 1; plan = [way, .6, -way]; }
      else if (wish.plan === "thumb length") { m.side = -(m.side ?? 1); plan = [m.side, .52, m.side]; }
      else if (wish.plan === "carry on") { const way = s.x > 200 ? -1 : 1; plan = [way, .6, way]; }
      else if (wish.plan === "middle") plan = Math.abs(s.x - 200) < 20 ? [0, 0, m.r() < .5 ? -1 : 1] : [s.x > 200 ? -1 : 1, Math.min(.85, Math.abs(s.x - 200) / 250), m.r() < .5 ? -1 : 1];
      else { let top = -99; for (const p of PLANS) { if (wish.plan === "wait" && p[0]) continue; if (m.r() < slack * .5) continue; const q = tryOut(s, 0, p), v = q.falls - q.hurt * 14 + m.r() * slack * 9; if (v > top) { top = v; plan = p; } } }
      if (plan) { const [way, time, snap] = plan, off = () => (m.r() - .5) * slack; if (time) slide(way * SLIDE * time * (1 + off() * .5), time * (1 + off() * .3)); slide(snap * (69 + off() * 40), .125); m.look = 14; return { down: true, x: m.fx, y: 690 }; }
    }
    // Nobody to fool. Edge out of the way of those who are not looking.
    if (threat(s.x, eyes) > 0) { let best = null; for (let x = sideL(s); x <= sideR(s); x += 16) { const v = threat(x, eyes) + Math.abs(x - s.x) * .35; if (!best || v < best.v) best = { v, x }; } const dx = best.x - s.x, worst = Math.min(...up.filter(q => Math.abs(q.x - s.x) < KINDS[q.kind].r + 13).map(q => q.d)); if (Math.abs(dx) > 5) slide(dx / PULL, worst < 95 ? Math.abs(dx) / 300 : Math.abs(dx) / 165); }
    return { down: true, x: m.fx, y: 690 };
  };
}

// ---- What a planner thinks a card is worth: enough people who watch, then things for them to hit. ----
function best(s, ask) {
  const n = s.town.length, watch = s.town.filter(k => KINDS[k]?.watch).length / n, holds = k => s.town.filter(q => q === k).length;
  const value = { balloon: 5 - holds("balloon") * .3, waiter: 4.8 - holds("waiter") * .3, strong: 4, twin: 3 + (.5 - watch) * 12, school: 3.8, cyclist: 2.4, push: 3.2, wall: 3, again: 2.8, back: 2.6 };
  const rate = id => value[id] - (CARDS[id].crowd && id !== "twin" ? Math.max(0, .42 - watch) * 14 : 0);
  return ask.cards.reduce((b, q, i) => rate(q.id) > rate(ask.cards[b].id) ? i : b, 0);
}
function love(...ids) { return (s, ask, r) => { for (const id of ids) { const i = ask.cards.findIndex(q => q.id === id); if (i >= 0) return i; } return r.int(ask.cards.length); }; }

// ---- The picture. ----
function oval(g, x, y, rx, ry, fill, a = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); }
function arrows(g, x, y, way, color, w = 5) { for (let i = 0; i < 2; i++) { const at = x + way * i * 10; g.beginPath(); g.moveTo(at - way * 5, y - 10); g.lineTo(at + way * 5, y); g.lineTo(at - way * 5, y + 10); g.strokeStyle = color; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(); } }
function hat(g, x, y, k, a) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); oval(g, 0, 0, 17, 5, "#1c1020"); g.beginPath(); g.moveTo(-10, 0); g.lineTo(-11, -20); g.lineTo(11, -20); g.lineTo(10, 0); g.closePath(); g.fillStyle = "#2c1a34"; g.fill(); g.fillStyle = "#ff4d3d"; g.fillRect(-10.3, -7, 20.6, 5); g.restore(); }
function shadow(g, x, y, step, k) {
  const sw = Math.sin(step) * 9;
  g.save(); g.translate(x, y); g.scale(BIG * k, BIG * k); g.rotate(-.5); g.beginPath();
  g.moveTo(0, -5); g.lineTo(34, -9 - sw * .6); g.lineTo(35, -3 - sw * .3); g.lineTo(27, 0); g.lineTo(35, 3 + sw * .3); g.lineTo(34, 9 + sw * .6); g.lineTo(0, 5); g.closePath();
  g.ellipse(52, 0, 24, 10, 0, 0, TAU); g.moveTo(92, 0); g.ellipse(82, 0, 10, 9, 0, 0, TAU); g.fill("nonzero"); g.restore();
}
// One person from above, face up. Everybody shares a body; a hat or a tray says who it is.
function figure(g, q, x, y, k, meX, s) {
  const kind = KINDS[q.kind], coat = kind.coats[q.coat % kind.coats.length], down = q.state === "down", swing = down ? 0 : Math.sin(q.step), real = s?.real ?? 0, ripe = q.state === "look" && Math.abs(q.led ?? 0) > 50, size = kind.r / 21 * k;
  const up = down ? Math.sin(clamp(q.fall / .32, 0, 1) * Math.PI) * .3 : ripe ? Math.abs(Math.sin(real * 14 + q.id)) * .07 : 0;
  g.save(); g.translate(x, y); g.scale(size * (1 + up), size * (1 + up)); if (down) g.rotate(q.a); else if (q.led) g.rotate(-q.led / LED * .3);
  if (q.kind === "cyclist") { g.fillStyle = "#1c1424"; box(g, -3.5, -31, 7, 22, 3.5, "#1c1424"); box(g, -3.5, 14, 7, 22, 3.5, "#1c1424"); g.fillStyle = "#e8e8f0"; g.fillRect(-15, 14, 30, 3.5); }
  // Feet, then arms: flung wide when they fall.
  if (down) { for (const side of [-1, 1]) { oval(g, side * 9, 21 + Math.sin(real * 15 + side) * 3, 5, 7.5, "#2a1a30", side * .4); g.beginPath(); g.moveTo(side * 12, -4); g.lineTo(side * 27, -15 + Math.sin(real * 13 + side) * 4); g.strokeStyle = coat; g.lineWidth = 8; g.lineCap = "round"; g.stroke(); disc(g, side * 27, -15, 4, "#f8c89e"); } }
  else { oval(g, -7, 9 * swing + 3, 4.5, 6, "#2a1a30"); oval(g, 7, -9 * swing + 3, 4.5, 6, "#2a1a30"); disc(g, -17, -3 + swing * 7, 4.5, coat); disc(g, 17, -3 - swing * 7, 4.5, coat); }
  oval(g, 0, -5, 20.5, 15.5, "#3c1638"); oval(g, 0, -5, 19, 14, coat); g.beginPath(); g.ellipse(0, -7, 15, 10, 0, Math.PI, TAU); g.fillStyle = "rgba(255,230,180,.28)"; g.fill();
  if (q.kind === "strong") for (let i = -1; i < 2; i++) { g.fillStyle = "#e23b4e"; g.fillRect(-15, -9 + i * 7, 30, 3.5); }
  if (q.kind === "waiter") { g.beginPath(); g.moveTo(-6, 5); g.lineTo(0, 14); g.lineTo(6, 5); g.fillStyle = "#fff"; g.fill(); }
  const hy = q.kind === "phone" && !down ? 6 : 3; disc(g, 0, hy, 11, "#f8c89e");
  g.beginPath(); g.arc(0, hy - 1.5, 11.6, Math.PI * 1.02, TAU * .99); g.quadraticCurveTo(0, hy - 6, -11.5, hy - 2.2); g.fillStyle = HAIR[q.hair % 5]; g.fill();
  if (down) { for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 4.5 - 2.5, hy - 1); g.lineTo(side * 4.5 + 2.5, hy + 4); g.moveTo(side * 4.5 + 2.5, hy - 1); g.lineTo(side * 4.5 - 2.5, hy + 4); g.strokeStyle = "#40202a"; g.lineWidth = 1.8; g.stroke(); } oval(g, 0, hy + 7.5, 3, 2.6, "#8a3440"); }
  else if (q.kind === "phone") { eyes(g, 0, hy - 1, 13, 0, 1, { shut: true }); box(g, -6.5, 14, 13, 17, 2.5, "#1a1c2c"); g.fillStyle = "#bdf3ff"; g.fillRect(-4.5, 16, 9, 12); }
  else {
    const look = q.state === "look" ? clamp((meX - q.x) / 90, -1, 1) : 0;
    eyes(g, 0, hy + 1, ripe ? 19 : 14.5, look || 0, 1, { gap: ripe ? .31 : .37 });
    oval(g, 0, hy + 7.5, ripe ? 2.6 : 3, ripe ? 2.6 : 1, "#8a3440");
  }
  if (q.kind === "twin") for (const side of [-1, 1]) ring(g, side * 5.4, hy + 1, 5, "#063f3c", 1.8);
  if (q.kind === "strong") { g.beginPath(); g.moveTo(-7, hy + 7); g.quadraticCurveTo(0, hy + 2, 7, hy + 7); g.strokeStyle = "#2b1a14"; g.lineWidth = 3; g.lineCap = "round"; g.stroke(); }
  if (q.kind === "child") { oval(g, 0, -8, 14, 5, "#ff8a2a"); disc(g, 0, -10, 8, "#ff9d3a"); }
  if (q.kind === "band") { oval(g, 0, -10, 12, 10, "#17131f"); if (!down) { disc(g, 0, 17, 9.5, "#fff6e0"); ring(g, 0, 17, 9.5, "#f4c430", 3); } }
  if (q.kind === "major") { oval(g, 0, -10, 12.5, 9, "#ffffff"); disc(g, 0, -16, 5, "#d8243c"); if (!down) { g.beginPath(); g.moveTo(17, 8); g.lineTo(27, -22); g.strokeStyle = "#fff6e0"; g.lineWidth = 3.5; g.lineCap = "round"; g.stroke(); disc(g, 27, -23, 4.5, "#fff1a0"); } }
  if (q.kind === "cyclist") { g.beginPath(); g.arc(0, hy - 2, 12.5, Math.PI, TAU); g.fillStyle = "#e8354a"; g.fill(); }
  if (q.kind === "waiter" && !down) { disc(g, 20, -16, 14, "#5b6478"); disc(g, 20, -16, 12.5, "#eef2fa"); disc(g, 16, -18, 4.5, "#ff9d3a"); disc(g, 24, -14, 4, "#e8354a"); disc(g, 21, -21, 3, "#7fcf5a"); }
  if (q.kind === "balloon" && !down) for (const [a, b, c] of [[-13, -25, "#ff5d8f"], [12, -27, "#ffd23a"], [0, -37, "#5ad0ff"]]) { g.beginPath(); g.moveTo(8, -4); g.lineTo(a, b); g.strokeStyle = "#ffffff90"; g.lineWidth = 1.2; g.stroke(); disc(g, a, b, 11, c); disc(g, a - 3, b - 4, 2.8, "#ffffffb0"); }
  g.restore();
  if (q.kind === "strong" && !down) for (let i = 0; i < 3; i++) disc(g, x - 12 + i * 12, y - 42, 4, i < (q.left ?? 3) ? "#ff5a4a" : "#00000060");
}
// A slide is footsteps on the ground, blue. A flick is all shoulders, orange, with the feet left behind.
// In between it warms from one to the other, so you can feel the edge before you cross it.
function stride(g, s) {
  const t = Math.abs(s.lean) / SNAP, way = Math.sign(s.lean); if (t < .12) return;
  if (t < .62) { for (let i = 1; i < 5; i++) { g.globalAlpha = .75 - i * .15; oval(g, s.x - way * (14 + i * 15), PY + 16 + (i % 2 ? 7 : -5), 7, 4, "#9fdcff"); } g.globalAlpha = 1; arrows(g, s.x + way * 40, PY, way, "#9fdcff", 4); return; }
  const hot = clamp((t - .62) / .38, 0, 1); g.globalAlpha = .35 + hot * .6; g.beginPath(); g.moveTo(s.x - way * 10, PY + 20); g.lineTo(s.x + way * (30 + hot * 34), PY - 20); g.lineTo(s.x + way * (30 + hot * 34), PY + 14); g.closePath(); g.fillStyle = hot >= 1 ? "#ff5a2a" : "#ffb03a"; g.fill(); g.globalAlpha = 1;
  ring(g, s.x, PY, 41, hot >= 1 ? "#ff5a2a" : "#ffb03a", 2 + hot * 6);
}
function you(g, s, night) {
  const quick = Math.abs(s.lean) / SNAP, lean = Math.sign(s.lean) * (quick < .62 ? quick * .12 : clamp(.08 + (quick - .62) * 1.6, 0, 1)), blink = s.safe > 0 && Math.floor(s.real * 14) % 2, tip = clamp(1 - (s.real - s.hat) / .55, 0, 1), over = s.folk.some(q => q.state === "down" && Math.abs(q.d) < 34 && Math.abs(q.x - s.x) < 38) ? 1.16 : 1;
  glow(g, s.x, PY, 62, "#fff6d8", .25 + night * .4);
  stride(g, s);
  if (!blink) {
    g.save(); g.translate(s.x + lean * 13, PY); g.scale(BIG * over, BIG * over); g.rotate(lean * .6);
    const swing = Math.sin(s.odo * .085); disc(g, -7, -8 * swing - 2, 5.5, "#2a1a30"); disc(g, 7, 8 * swing - 2, 5.5, "#2a1a30");
    oval(g, 0, 2, 20.5, 14, "#fff"); oval(g, 0, 2, 19, 12.5, "#1d4fd8"); oval(g, 0, 0, 17, 10, "#3b7bff"); disc(g, -16, 3 + swing * 5, 4.5, "#3b7bff"); disc(g, 16, 3 - swing * 5, 4.5, "#3b7bff");
    disc(g, 0, -1, 11, "#3a2418"); ring(g, 0, 5, 7.5, "#ff4d3d", 4);
    // Seen from above a top hat is two rings. Tipped, it comes right off.
    if (tip > 0 || s.lift > 0) { const k = tip > 0 ? Math.sin(tip * Math.PI) : Math.min(1, s.lift / .2) * .4; hat(g, 16 + k * 10, -8 - k * 26, 1, .5 + k * .5); } else { disc(g, 0, -1, 15, "#1c1020"); disc(g, 0, -1, 10, "#ff4d3d"); disc(g, 0, -1.5, 8.6, "#35203e"); }
    g.restore();
  }
  const need = s.goal - s.got, full = s.pot ? clamp(s.pot / need, 0, 1) : 0; ring(g, s.x, PY, 34, "rgba(255,255,255,.5)", 2);
  if (full) { g.beginPath(); g.arc(s.x, PY, 34, -Math.PI / 2, -Math.PI / 2 + TAU * full); g.strokeStyle = "#ffe27a"; g.lineWidth = 6; g.lineCap = "round"; g.stroke(); }
}
function big(g, str, x, y, size, color, edge = 7) { g.font = "900 " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = edge; g.strokeStyle = "#240c2ce0"; g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y); }
// One number. It is the pot while there is one, and what the street still wants when there is not.
function board(g, s) {
  if (s.done > 0 || s.over) return; const need = s.goal - s.got, done = s.pot >= need;
  if (!s.pot) { text(g, fmt(need) + " to go", 200, 116, 20, "#ffe9c8"); return; }
  const kick = clamp(s.burst * .05, 0, .3), beat = done ? Math.sin(s.real * 12) * .04 : 0, size = Math.min(76, 38 + Math.log(s.pot) * 4.2);
  g.save(); g.translate(200, 128); g.scale(1 + kick + beat, 1 + kick + beat); big(g, fmt(s.pot), 0, 0, size, done ? "#ffe27a" : "#ffffff", 9); g.restore();
  big(g, !done ? fmt(need) + " to go" : s.got + s.pot >= s.goal * MORE ? "FULL, two cards" + (s.hearts < s.most ? " and a heart" : "") : "two cards" + (s.hearts < s.most ? " and a heart" : "") + " at " + fmt(s.goal * MORE - s.got), 200, 174, 17, done ? "#ffe27a" : "#ffe9c8", 5);
}
// Lead them where there is room to walk, then snap away from where most of the others stand.
export function hint(s) {
  const up = s.folk.filter(q => q.state !== "down" && q.d > 0 && q.d < 400), eyes = up.filter(q => q.state === "look"), mid = eyes.reduce((sum, q) => sum + q.x, 0) / (eyes.length || 1), side = up.reduce((sum, q) => sum + (KINDS[q.kind].watch ? 0 : Math.sign(q.x - mid)), 0);
  return [s.x > 200 ? -1 : 1, side >= 0 ? -1 : 1];
}
function teach(g, s) {
  if (s.ask || s.over) return;
  const thumb = (x, y, a) => { g.globalAlpha = a; disc(g, x, y, 19, "rgba(255,255,255,.55)"); ring(g, x, y, 25, "#ffffff", 3); };
  if (!s.fooled) {
    const go = s.folk.some(q => q.state === "look" && q.d < 190), t = s.real % 1.1; thumb(200 + (go ? clamp((t - .35) * 8, 0, 1) * 90 : 0), 690, .95);
    if (go) { arrows(g, 236, 690, 1, "#ffffff", 6); arrows(g, 164, 690, -1, "#ffffff", 6); big(g, "NOW", 200, 640, 34, "#ffe27a"); }
  } else if (!s.tipped && s.enough && s.burst < 1.2) { const t = s.real % 1, up = clamp((t - .3) * 4, 0, 1); thumb(200, 700 - up * 26, 1 - up * .6); big(g, "LET GO TO KEEP IT", 200, 650, 22, "#ffe27a", 6); }
  else if (s.leads < 2 && s.street < 4 && s.folk.some(q => q.state === "look") && s.burst < 1) { const t = s.real % 1.5, [lead, snap] = hint(s), x = t < .9 ? lead * t / .9 * 80 : lead * 80 + snap * Math.min(1, (t - .9) / .15) * 90; thumb(200 + x, 690, .8); big(g, t < .9 ? "slowly" : "SNAP", 200, 645, t < .9 ? 22 : 34, t < .9 ? "#ffffff" : "#ffe27a", 6); }
  g.globalAlpha = 1;
}
function news(g, s) {
  const w = s.word; if (!w) return; const age = s.real - w.at; if (!(age < .8)) return;
  const pop = age < .09 ? .5 + age * 8 : age < .18 ? 1.22 - (age - .09) * 2.4 : 1; g.save(); g.globalAlpha = age > .55 ? (.8 - age) / .25 : 1; g.translate(200, 262); g.scale(pop, pop); big(g, w.str, 0, 0, w.size, w.color, 10); if (w.sub) big(g, w.sub, 0, w.size * .5 + 16, 18, "#ffffff", 6); g.restore();
}
function works(g, x, way, scroll) {
  g.fillStyle = "#5a3a2a"; g.fillRect(way < 0 ? -20 : x + 4, -20, way < 0 ? x + 16 : 420 - x, 800);
  for (let i = -1; i < 14; i++) { const y = (i * 62 + scroll % 62); g.fillStyle = i % 2 ? "#ff8a2a" : "#fff3e0"; g.fillRect(x - 6, y, 13, 62); }
}
function rain(g, s) { g.beginPath(); for (let i = 0; i < 46; i++) { const x = (i * 97 + s.real * 60) % 420 - 10, y = (i * 173 + s.real * (900 + i % 5 * 90)) % 820 - 30; g.moveTo(x, y); g.lineTo(x - 4, y + 22); } g.strokeStyle = "rgba(200,225,255,.42)"; g.lineWidth = 2; g.stroke(); g.fillStyle = "rgba(30,50,110,.2)"; g.fillRect(-260, -260, 920, 1280); }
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
