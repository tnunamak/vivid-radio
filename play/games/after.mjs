// The pavement shuffle, turned into bowling. Everyone coming your way watches you. Twitch one way
// and they throw themselves the other, harder the closer you let them come, into whoever is there.
// Each one who falls makes the pot worth more. It is yours only when you lift your thumb, stand
// still and tip your hat. The street is walked nine times, and between walks you choose who comes.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, eyes, text, box } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const PY = 586, LEFT = 40, RIGHT = 360, FAR = 540, BIG = 1.25, LITTER = 18, STREETS = 9, PULL = 1.25, ROW = 62, HIT = 130;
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
// A card either sends more people out, or changes how you walk. You have three pockets for the second kind.
export const CARDS = {
  waiter: { name: "Two waiters", line: "Their plates burst and floor everyone near.", tint: "#ffffff", crowd: ["waiter", "waiter"] },
  cyclist: { name: "Two cyclists", line: "Knock one and he shoots right across the street.", tint: "#ffc928", crowd: ["cyclist", "cyclist"] },
  twin: { name: "Three twins", line: "They step the way you step, into the others.", tint: "#3fe0d0", crowd: ["twin", "twin", "twin"] },
  strong: { name: "A strongman", line: "Takes three knocks. Falls like five people.", tint: "#ff8a7a", crowd: ["strong"] },
  school: { name: "A school trip", line: "Four children in a line. Every one counts.", tint: "#ffe06a", crowd: ["school"] },
  balloon: { name: "Balloon seller", line: "Knock him over and the pot doubles.", tint: "#c99bff", crowd: ["balloon"] },
  home: { name: "Flat battery", line: "Four of the phone people look up, and watch you.", tint: "#8fb7ff", late: true },
  bow: { name: "Good manners", line: "Tip your hat and all who watch stop to bow.", tint: "#ffb98a", trick: true },
  wall: { name: "Rubber walls", line: "Shop fronts throw people back, faster.", tint: "#ff7eb6", trick: true },
  again: { name: "Second helping", line: "Someone on the ground counts again when hit.", tint: "#a8e86a", trick: true },
  twice: { name: "Fool me twice", line: "Those who hop aside go on watching you.", tint: "#8fd8ff", trick: true },
  brave: { name: "Cold blood", line: "LAST SECOND dives fly twice as far.", tint: "#ff6a5a", trick: true },
};
const POCKETS = 3, SIMPLE = ["waiter", "cyclist", "twin", "school", "wall", "balloon"];
// ease scales the goal to what the street allows.
export const LAWS = {
  rain: { name: "Rain", line: "Everyone slides twice as far.", ease: 1.35 },
  fog: { name: "Fog", line: "You see them late, and they see you late.", ease: .8 },
  copy: { name: "Copycats", line: "Today everyone steps the way you step.", ease: .85 },
  rush: { name: "Rush hour", line: "Twice as many people.", ease: 1.7 },
  narrow: { name: "Roadworks", line: "Half the street is dug up.", ease: 1 },
  late: { name: "Late for the train", line: "Everybody runs.", ease: .7 },
  band: { name: "The marching band", line: "Full ranks. One man in each is watching you.", ease: 1, set: true },
  parade: { name: "The parade", line: "Everyone in town, and the band.", ease: 1, set: true },
};
export const GOALS = [500, 2000, 5000, 10000, 20000, 40000, 80000, 140000, 250000];
const CROWD = [5, 7, 9, 11, 13, 15, 17, 19, 26];
const lawed = (s, n) => n === STREETS || n > 2 && n % 2 === 1 || s.level >= 3 && n > 1;
export const goalOf = (n, law) => { const g = GOALS[n - 1] * (LAWS[law]?.ease ?? 1), unit = g > 5000 ? 500 : g > 1000 ? 100 : 10; return Math.round(g / unit) * unit; };
export const fmt = n => n < 100000 ? String(Math.round(n)) : n < 1e6 ? Math.floor(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
const sideL = s => s.law === "narrow" ? 105 : LEFT, sideR = s => s.law === "narrow" ? 295 : RIGHT;
const has = (s, id) => s.tricks.includes(id);
const word = (s, str, color, size, sub = "") => { s.word = { str, color, size, sub, at: s.real }; };
const HAIR = ["#2b1a14", "#5a3620", "#8a5a2b", "#20202a", "#b8b0a8"];

// ---- Who comes, and where they stand. ----
function person(s, kind, x, d, wave) {
  const k = KINDS[kind], q = { id: ++s.made, kind, x: tenth(clamp(x, sideL(s), sideR(s))), d: tenth(d), vx: 0, vd: 0, state: "walk", hop: 0, wave, sp: tenth(k.sp * s.r.in(.94, 1.06)), left: k.knocks ?? 1, coat: s.r.int(k.coats.length), hair: s.r.int(5), step: tenth(s.r() * 6), counted: 0, ripe: false, passed: false, fall: 0, a: 0, bow: 0, glide: 0, hurt: -9, dove: false };
  s.folk.push(q); s.sent[wave].n++; return q;
}
// The town is a pack of cards that is dealt out along the street and then shuffled again.
function next(s) {
  if (!s.pack.length) { s.pack = s.town.slice(); for (let i = s.pack.length - 1; i > 0; i--) { const j = s.r.int(i + 1), a = s.pack[i]; s.pack[i] = s.pack[j]; s.pack[j] = a; } }
  return s.pack.pop();
}
function send(s) {
  const w = ++s.waves, n0 = CROWD[s.street - 1] + (w > 3 ? 1 : 0), n = Math.round(n0 * (s.law === "rush" ? 1.7 : s.law === "narrow" ? .6 : 1)); s.sent[w] = { n: 0, down: 0, struck: false };
  if (s.street === 1 && w === 1) {
    // The first people you meet: one who watches, between two who do not.
    person(s, "walker", 200, 420, w); for (const x of [128, 272]) person(s, "phone", x, 424, w); for (const x of [66, 334]) person(s, "phone", x, 446, w);
    s.next = s.odo + 230; return;
  }
  if (s.law === "band" || s.law === "parade" && w % 2) {
    // Five abreast fills the street. The way through is wherever the one who watches was standing.
    const ranks = s.law === "band" ? 2 + (w > 3 ? 1 : 0) : 4; let last = -1;
    for (let r = 0; r < ranks; r++) { let at = s.r.int(5); if (at === last) at = (at + 2) % 5; last = at; for (let c = 0; c < 5; c++) person(s, c === at ? "major" : "band", 60 + c * 70, FAR + r * 112 + Math.abs(c - at) * 5, w); }
    s.next = s.odo + ranks * 112 * .66 + 130; return;
  }
  const cols = s.law === "narrow" ? 3 : 5, gap = s.law === "narrow" ? 72 : 72, mid = 200, wide = Math.min(cols, 4), rows = Math.ceil(n / (wide - .4)); let left = n, first = true;
  for (let r = 0; r < rows && left > 0; r++) {
    const spots = Array.from({ length: cols - (r % 2) }, (_, c) => mid + (c - (cols - 1 - r % 2) / 2) * gap), here = Math.min(left, Math.max(1, wide - (s.r() < .4 ? 1 : 0)), spots.length); left -= here;
    // Somebody is always walking straight at you.
    const at = []; if (first) { at.push(spots.splice(spots.reduce((b, x, i) => Math.abs(x - s.x) < Math.abs(spots[b] - s.x) ? i : b, 0), 1)[0]); }
    while (at.length < here) at.push(spots.splice(s.r.int(spots.length), 1)[0]);
    const kinds = at.map(() => next(s));
    // A row in which nobody watches cannot be bowled. One of them looks up.
    if (first && !kinds.some(k => KINDS[k]?.watch)) kinds[0] = "walker"; first = false;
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
  q.state = "down"; q.ripe = false; q.hop = 0; q.fall = .001; const w = s.sent[q.wave]; if (w) w.down++;
}
function count(s, q, n = 1) {
  q.counted++; s.count += n; s.base += 10 * n; s.pot = potOf(s); s.fuse = 1; s.burst += 1; s.falls += n;
}
// p comes sliding into q. What is left of p's speed goes on through q, a little less each time,
// so how far a chain runs depends on how hard the first one jumped.
function knock(s, q, vx, vd, by) {
  const was = q.state, v = Math.sqrt(vx * vx + vd * vd) || 1, y = PY - q.d;
  if (was === "down") { if (!q.counted || has(s, "again") && q.counted === 1 && s.real - q.hurt > .3) { if (by && !by.counted) count(s, by); count(s, q); q.hurt = s.real; s.emit("knock", { x: q.x, y, n: s.count, v, k: q.kind }); } q.vx += vx * .6; q.vd += vd * .6; return; }
  if (--q.left > 0) { q.d += 5; q.hurt = s.real; s.fuse = 1; s.emit("thump", { x: q.x, y, left: q.left }); return; }
  floor(s, q, vx, vd); q.hurt = s.real; count(s, q, KINDS[q.kind].counts ?? 1);
  if (by && !by.counted) count(s, by);
  s.emit("knock", { x: q.x, y, n: s.count, v, k: q.kind }); spill(s, q.x, q.d, q.kind === "strong" ? 5 : 2);
  if (q.kind === "cyclist") { q.vx = (vx < 0 ? -1 : 1) * 640; q.vd = vd * .4; q.glide = 1; s.emit("zoom", { x: q.x, y, way: Math.sign(q.vx) }); }
  if (q.kind === "balloon") { s.shine *= 2; s.pot = potOf(s); word(s, "DOUBLE!", "#e2c6ff", 40); s.emit("pop", { x: q.x, y }); }
  if (q.kind === "waiter") {
    s.stop = Math.max(s.stop, .05); s.emit("plates", { x: q.x, y });
    for (const o of s.folk) { const dx = o.x - q.x, dd = o.d - q.d, l = Math.hypot(dx, dd); if (o === q || o.state === "down" || l > 100 || o.d < 24) continue; knock(s, o, dx / (l || 1) * 330, dd / (l || 1) * 330, q); }
  }
}
function spill(s, x, d, n) {
  for (let i = 0; i < n; i++) s.litter.push({ x: tenth(clamp(x + s.r.in(-16, 16), LEFT, RIGHT)), w: tenth(s.odo + d + s.r.in(-16, 16)), vx: tenth(s.r.in(-190, 190)), vw: tenth(s.r.in(-120, 160)), kind: s.r.int(4), a: tenth(s.r() * TAU) });
  while (s.litter.length > LITTER) s.litter.shift();
}
// The step everybody was watching for.
function feint(s, way) {
  s.way = way; s.fooled = true; let divers = 0, near = 999;
  for (const q of s.folk) {
    if (q.state !== "look" || q.d < -10) continue;
    const go = (q.kind === "twin") !== (s.law === "copy") ? way : -way;
    if (q.d > s.k.nerve) { q.state = "hop"; q.hop = .26; q.vx = go * 185; continue; }
    const close = clamp(1 - (q.d - 40) / (s.k.nerve - 40), 0, 1), last = q.d < 84; divers++; near = Math.min(near, q.d);
    floor(s, q, go * mix(270, s.k.dive, close) * (last && has(s, "brave") ? 1.6 : 1), s.r.in(-26, 26)); q.dove = true;
  }
  s.emit("feint", { x: s.x, way, n: divers });
  if (divers && near < 84) { s.last = s.real; s.count += 2; s.pot = potOf(s); word(s, "LAST SECOND", "#ffffff", 30); s.emit("last", { x: s.x }); }
}
const empty = s => { s.pot = s.base = s.count = s.falls = 0; s.shine = 1; s.fuse = 0; };
function bank(s) {
  const pot = s.pot; s.got += pot; s.score += pot; s.best = Math.max(s.best, pot); s.tipped = true; s.tips++; s.hat = s.real; s.lift = 0;
  s.emit("bank", { x: s.x, pot, big: pot >= s.goal * .5, n: s.falls }); word(s, "+" + fmt(pot), "#ffe27a", pot >= s.goal * .5 ? 60 : 40); empty(s);
  if (has(s, "bow")) for (const q of s.folk) if (q.state === "look") { q.state = "bow"; q.bow = 1.5; }
  if (s.got >= s.goal) { s.done = .42; s.emit("clear", { n: s.street }); word(s, s.street === STREETS ? "THE WHOLE TOWN!" : "+" + fmt(pot), "#ffe27a", s.street === STREETS ? 40 : 64); if (s.hearts < s.most && s.level < 6) { s.hearts++; s.emit("heal", { x: s.x }); } }
}

// ---- Streets, and what is chosen between them. ----
function foresee(s) {
  const n = s.street + 1; if (n > STREETS) return;
  s.nextLaw = n === STREETS ? "parade" : n === 5 ? "band" : lawed(s, n) ? s.r.pick(Object.keys(LAWS).filter(q => !LAWS[q].set && !s.seen.includes(q))) : "";
}
function begin(s, n) {
  s.street = n; s.law = s.nextLaw; if (s.law) s.seen.push(s.law); if (s.seen.length > 5) s.seen.shift();
  s.goal = goalOf(n, s.law); s.got = 0; s.waves = 0; s.sent = {}; s.folk = s.folk.filter(q => q.state === "down"); for (const q of s.folk) q.wave = 0;
  s.pack = []; s.next = s.odo + (n === 1 ? 0 : 20); s.last = -9; s.done = 0; s.lift = 0; empty(s); s.burst = 0; s.rate = 1; s.note = "street " + n + " of " + STREETS;
  if (n > 1) { word(s, s.law ? LAWS[s.law].name : "Street " + n, "#ffffff", 34); s.emit("street", { n, law: s.law }); }
  foresee(s);
}
const cardOf = id => ({ id, name: CARDS[id].name, line: CARDS[id].line, tint: CARDS[id].tint, tag: CARDS[id].trick ? "trick" : "" });
function draft(s) {
  const n = s.street + 1, pool = Object.keys(CARDS).filter(id => (s.street > 2 || SIMPLE.includes(id)) && !(CARDS[id].trick && (has(s, id) || s.tricks.length >= POCKETS)) && !(id === "home" && s.town.filter(k => k === "phone").length < 4));
  offer(s, { title: s.nextLaw ? LAWS[s.nextLaw].name : "Street " + n, line: (s.nextLaw ? LAWS[s.nextLaw].line + " " : "") + "Goal " + fmt(goalOf(n, s.nextLaw)) + ".", cards: deal(s, pool.map(cardOf), s.level >= 2 ? 2 : 3) });
}

const LADDER = ["Two hearts instead of three.", "Only two cards to choose from.", "Every street has a law.", "The pot burns away faster.", "Everyone walks faster.", "Hearts never come back."];

export default {
  id: "after", taught: true, name: "After You", how: "Twitch one way. They all dive the other.", tip: "The closer you let them come, the harder they jump. Lift your thumb to keep the pot.", tint: "#7a3b2e",
  music: { root: 2, bpm: 112 }, bloom: .14, cover: .6, demo: 1, unseen: ["k", "litter"], ladder: LADDER,
  tune: { nerve: [195, 140, 260], look: [285, 200, 380], dive: [640, 400, 900], drag: [2.3, 1, 4], fuse: [3.1, 1.5, 6], walk: [104, 70, 170] },
  begin(s) {
    const hearts = s.level >= 1 ? 2 : 3;
    Object.assign(s, { x: 200, grip: 0, tx: 200, vx: 0, lean: 0, armed: true, way: 0, wait: 0, odo: 0, folk: [], made: 0, waves: 0, sent: {}, next: 0, litter: [], pack: [], town: [...Array(7).fill("walker"), ...Array(5).fill("phone")], tricks: [], picks: [], seen: [], street: 0, law: "", nextLaw: "", goal: 0, got: 0, pot: 0, base: 0, count: 0, falls: 0, shine: 1, fuse: 0, burst: 0, lift: 0, last: -9, best: 0, tips: 0, tipped: false, fooled: false, hat: -9, done: 0, safe: 0, hearts, most: hearts, meter: 0, heat: .25, word: null, note: "" });
    begin(s, 1); send(s);
  },
  chosen(s, id) {
    const c = CARDS[id]; s.picks.push(id);
    if (c.crowd) s.town.push(...c.crowd); else if (c.trick) s.tricks.push(id); else { let n = 4; s.town = s.town.map(k => k === "phone" && n-- > 0 ? "walker" : k); }
    begin(s, s.street + 1);
  },
  step(s, i, dt) {
    // Your feet. The thumb pulls you along from wherever it is; a quick pull is a step they all see.
    if (i.pressed) { s.grip = s.tx - i.x * PULL; s.lift = 0; }
    if (i.down) { const at = i.x * PULL + s.grip; s.tx = clamp(at, sideL(s) - 6, sideR(s) + 6); if (at !== s.tx) s.grip = s.tx - i.x * PULL; }
    if (i.released) s.lift = .0001;
    s.tx = clamp(s.tx, sideL(s) - 6, sideR(s) + 6);
    const was = s.x; s.x += clamp((s.tx - s.x) * 20 * dt, -460 * dt, 460 * dt); s.vx = (s.x - was) / dt; s.lean += (s.vx - s.lean) * Math.min(1, dt * 22);
    s.wait = Math.max(0, s.wait - dt); const quick = Math.abs(s.lean), way = Math.sign(s.lean);
    if (quick < 90) s.armed = true;
    if (quick > 205 && s.wait <= 0 && (s.armed || way !== s.way)) { s.armed = false; s.wait = .14; feint(s, way); }

    const run = (s.law === "late" ? 1.4 : 1) * (s.level >= 5 ? 1.15 : 1), walk = (s.k.walk + s.street * 8) * run;
    s.odo += walk * dt; s.safe = Math.max(0, s.safe - dt);
    s.burst *= Math.exp(-2.4 * dt / s.rate);
    // The bigger the crash, the slower the world, so every body can be watched going over.
    const slow = !s.fooled && s.folk.some(q => q.ripe) ? .22 : clamp(1.12 - s.burst * .075, .42, 1); s.rate += (slow - s.rate) * Math.min(1, dt / s.rate * 9);

    if (!s.done && s.waves < 8 && s.odo >= s.next) send(s);
    const drag = Math.exp(-s.k.drag * (s.law === "rain" ? .5 : 1) * dt), look = s.law === "fog" ? s.k.nerve : s.k.look, L = sideL(s) - 8, R = sideR(s) + 8;
    for (const l of s.litter) { l.x = clamp(l.x + l.vx * dt, LEFT - 8, RIGHT + 8); l.w += l.vw * dt; l.a += l.vx * dt * .08; const f = Math.exp(-3 * dt); l.vx *= f; l.vw *= f; }
    for (const q of s.folk) {
      q.d -= walk * dt;
      if (q.state === "down") {
        q.fall += dt; q.x += q.vx * dt; q.d += q.vd * dt; q.a += q.vx * dt * .035;
        q.glide = Math.max(0, q.glide - dt); if (!q.glide) { q.vx *= drag; q.vd *= drag; }
        if (q.x < L || q.x > R) { q.x = clamp(q.x, L, R); const hard = Math.abs(q.vx) > 160; q.vx *= has(s, "wall") && Math.abs(q.vx) < 700 ? -1.15 : -.45; if (hard) s.emit("wall", { x: q.x, y: PY - q.d, bounce: has(s, "wall") }); }
        continue;
      }
      q.step += dt * q.sp * run * .13;
      if (q.state === "bow") { q.bow -= dt; if (q.bow <= 0) q.state = "look"; continue; }
      q.d -= q.sp * run * dt;
      if (KINDS[q.kind].watch && q.state === "walk" && q.d < look) q.state = "look";
      if (q.state === "look" && !q.ripe && q.d < s.k.nerve) { q.ripe = true; s.emit("ripe", { x: q.x, y: PY - q.d }); }
      if (q.state === "hop") { q.hop -= dt; q.x = clamp(q.x + q.vx * dt, L, R); if (q.hop <= 0) { q.vx = 0; q.state = has(s, "twice") ? "look" : "wise"; } }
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
    for (const [id, w] of Object.entries(s.sent)) if (!w.struck && w.n >= 4 && w.down >= w.n && s.pot > 0) { w.struck = true; s.shine *= 2; s.pot = potOf(s); s.burst += 3; word(s, "STRIKE!", "#fff2a0", 62, "everyone down, pot x2"); s.emit("strike", { n: +id }); }

    // Anyone still on their feet can walk into you. The fallen you simply step over.
    for (const q of s.folk) {
      if (q.state === "down" || s.done) continue;
      const gap = Math.abs(q.x - s.x), touch = KINDS[q.kind].r + 6;
      if (q.state !== "bow" && s.safe <= 0 && Math.hypot(gap, q.d) < touch) {
        const lost = s.pot; floor(s, q, (q.x >= s.x ? 1 : -1) * 120, 40); s.hearts--; s.safe = 1.3; s.stop = .14; empty(s);
        word(s, lost ? "lost " + fmt(lost) : "OOF!", "#ffffff", 40); s.emit("bump", { x: (q.x + s.x) / 2, lost });
        if (s.hearts <= 0) { s.end("Walked into on street " + s.street + (lost ? ", holding " + fmt(lost) + "." : ", " + fmt(s.goal - s.got) + " short.")); return; }
      }
      if (!q.passed && q.d < 0) { q.passed = true; if (s.safe <= 0 && gap < touch + 13) { if (s.pot) { s.count++; s.pot = potOf(s); s.fuse = 1; } s.emit("near", { x: (q.x + s.x) / 2, held: s.pot > 0 }); } }
    }
    if (s.done > 0) { s.done -= dt / s.rate; if (s.done <= 0) { s.done = 0; s.rate = 1; if (s.street === STREETS) s.win("You floored the whole parade."); else draft(s); } return; }

    // The pot. It burns while nothing falls. A lifted thumb is a tipped hat, and the pot is yours.
    if (!moving && s.pot) s.fuse -= dt / (s.k.fuse * (s.level >= 4 ? .75 : 1) * (s.street === 1 ? 1.3 : 1));
    if (s.lift > 0 && !i.down) { s.lift += dt / s.rate; if (s.lift > .2 && s.pot && !moving) bank(s); }
    if (s.done) return;
    if (s.pot && s.fuse <= 0) { if (s.street === 1) bank(s); else { const lost = s.pot; empty(s); word(s, "lost " + fmt(lost), "#d8d0e8", 34, "too slow to tip your hat"); s.emit("fizzle", { x: s.x }); } }
    s.folk = s.folk.filter(q => q.d > -190);
    if (!s.done && s.waves >= 8 && !s.folk.some(q => q.state !== "down" && q.d > -20) && !moving) { if (s.pot) bank(s); if (!s.done) { s.end("Street " + s.street + " is over, " + fmt(s.goal - s.got) + " short of " + fmt(s.goal) + "."); return; } }
    s.meter = clamp(s.got / s.goal, 0, 1); s.heat = clamp(.2 + s.street * .05 + Math.min(.4, s.count * .02), 0, 1);
  },
  tally: s => ({ streets: s.won ? STREETS : s.street - 1, biggest: s.best }),
  card(g, it, x, y, r) {
    const c = CARDS[it.id]; g.translate(x, y); g.scale(r / 40, r / 40);
    if (c.crowd) {
      const kind = c.crowd[0] === "school" ? "child" : c.crowd[0], n = kind === "child" ? 4 : c.crowd.length;
      for (let i = 0; i < n; i++) figure(g, { kind, id: i, coat: i, hair: i, step: i, state: "walk" }, n === 1 ? 0 : kind === "child" ? (i % 2 ? 9 : -9) : (i - (n - 1) / 2) * (n > 2 ? 23 : 32), kind === "child" ? (i - 1.5) * 17 : n > 2 && i === 1 ? -9 : 3, n === 1 ? .95 : kind === "child" ? 1.1 : .78, 0);
      return;
    }
    const man = (kind, dx, dy, more = {}) => figure(g, { kind, id: 1, coat: 0, hair: 1, step: 0, fall: 1, state: "walk", ...more }, dx, dy, .85, 0);
    if (it.id === "home") { man("phone", -17, 0); arrows(g, 7, 0, 1, "#ffffff"); man("walker", 26, 0, { state: "look" }); }
    if (it.id === "bow") { hat(g, 0, 10, 1.7, -.35); }
    if (it.id === "wall") { box(g, 22, -34, 10, 68, 4, "#ff7eb6"); man("walker", -14, 6, { state: "down", a: .9 }); g.beginPath(); g.moveTo(-6, -26); g.lineTo(19, -10); g.lineTo(-4, 0); g.strokeStyle = "#fff"; g.lineWidth = 4; g.lineJoin = "round"; g.stroke(); }
    if (it.id === "again") { man("walker", -10, 6, { state: "down", a: 1.4 }); text(g, "x2", 17, -18, 26, "#a8e86a", "center", 900); }
    if (it.id === "twice") { man("walker", 0, 4, { state: "look" }); text(g, "?!", 22, -24, 24, "#8fd8ff", "center", 900); }
    if (it.id === "brave") { man("walker", 12, 2, { state: "down", a: 1.2 }); for (let i = 0; i < 3; i++) { box(g, -36, -12 + i * 12, 22, 4, 2, "#ff6a5a"); } }
  },
  draw(g, s) {
    const night = clamp((s.street - 2 + s.waves / 8) / 6, 0, 1), scroll = s.odo;
    ground(g, scroll, night, s.real);
    if (s.law === "narrow") for (const x of [sideL(s) - 30, sideR(s) + 30]) works(g, x, x < 200 ? -1 : 1, scroll);
    // Come over this line and they will dive. It is chalked across the street in front of you.
    const near = PY - s.k.nerve; g.globalAlpha = .5; g.setLineDash([14, 12]); g.beginPath(); g.moveTo(sideL(s) - 12, near); g.lineTo(sideR(s) + 12, near); g.strokeStyle = "#ffe27a"; g.lineWidth = 3; g.lineCap = "round"; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    for (const l of s.litter) trash(g, l.x, PY - (l.w - s.odo), l);
    const folk = s.folk.filter(q => q.d < 640).sort((a, b) => (a.state === "down" ? 0 : 1) - (b.state === "down" ? 0 : 1) || b.d - a.d);
    g.fillStyle = "rgba(44,14,66,.45)"; for (const q of folk) if (q.state !== "down") shadow(g, q.x, PY - q.d, q.step, KINDS[q.kind].r / 21); shadow(g, s.x, PY, s.odo * .085, 1);
    for (const q of folk) {
      const y = PY - q.d, r = KINDS[q.kind].r;
      if (q.state === "down") {
        // How hard they were hit is how long a streak they leave.
        const v = speedOf(q); if (v > 90) { const l = Math.min(110, v * .16), ux = q.vx / v, uy = -q.vd / v; g.beginPath(); g.moveTo(q.x - uy * r * .8, y + ux * r * .8); g.lineTo(q.x - ux * l, y - uy * l); g.lineTo(q.x + uy * r * .8, y - ux * r * .8); g.closePath(); g.fillStyle = q.glide ? "rgba(255,226,90,.7)" : "rgba(255,246,220,.42)"; g.fill(); }
      } else if (q.ripe && q.state === "look") {
        // Ready to jump. The nearer, the brighter.
        const close = clamp(1 - (q.d - 40) / (s.k.nerve - 40), 0, 1), hot = q.d < 84; glow(g, q.x, y, 52 + close * 26, hot ? "#ff5a3a" : "#ffd23a", .55 + close * .4); ring(g, q.x, y, r + 10, hot ? "#ff6a4a" : "#ffe27a", 3.5 + close * 3);
      }
      figure(g, q, q.x, y, BIG, s.x, s);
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
    feint(k, e) { k.sound("swish", e.n ? .8 : .3); if (e.n) { k.sound("snap", .5); k.shake(3 + Math.min(6, e.n)); k.buzz(10); } k.burst(e.x - e.way * 14, PY + 12, "#ffe0b8", { n: 7, speed: 120, size: 3, life: .3 }); },
    ripe(k) { k.sound("tick", .09); },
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
    last(k, e) { k.sound("chord", [14, 19], .12, .05); k.ring(e.x, PY, 90, "#ffffff", 7, .35); k.flash("#ff6a4a", .16); k.buzz(20); },
    strike(k) { k.sound("chord", [5, 9, 12, 14, 17, 19, 24], .13, .05); k.sound("thud", 1); k.flash("#fff0a0", .4); k.shake(16); k.buzz(40, 30, 60); for (let i = 0; i < 6; i++) k.burst(40 + i * 64, 250 + (i % 2) * 120, ["#ffe27a", "#ff7eb6", "#8fd8ff"][i % 3], { n: 16, speed: 340, size: 6, life: 1, pull: 300 }); k.ring(200, 330, 260, "#ffe27a", 14, .6); },
    near(k, e) { k.sound("swish", .4); if (e.held) { k.sound("pluck", 16, .16); k.ring(e.x, PY, 54, "#8fffe0", 5, .3); k.buzz(6); } },
    bank(k, e) { const up = Math.min(8, e.n >> 2); k.sound("chord", [5, 9, 12, 16, 17].map(v => v + up), e.big ? .12 : .09, .05); k.sound("gulp", .5); k.burst(e.x, PY - 40, "#ffe27a", { n: e.big ? 60 : 22, speed: e.big ? 420 : 240, size: 6, dir: -Math.PI / 2, wide: 1.4, pull: 500, life: .9 }); k.ring(e.x, PY, e.big ? 170 : 80, "#ffe27a", e.big ? 11 : 5, .5); if (e.big) { k.flash("#ffe27a", .25); k.shake(7); } k.buzz(e.big ? 34 : 16); },
    offer(k) { k.sound("chord", [7, 12], .06, .08); }, chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
    fizzle(k) { k.sound("bad"); k.buzz(30); },
    clear(k) { k.sound("chord", [12, 16, 17, 21, 24], .11, .07); k.flash("#fff2c0", .35); for (let i = 0; i < 7; i++) k.burst(30 + i * 57, 140, ["#ffe27a", "#ff7eb6", "#8fd8ff", "#a8e86a"][i % 4], { n: 12, speed: 260, size: 6, life: 1.1, pull: 500 }); },
    heal(k, e) { k.say(e.x, PY - 70, "♥", "#ff8fa3", 38); },
    street(k, e) { k.sound("chord", e.law ? [0, 3, 7] : [7, 12], .09, .07); },
    bump(k, e) { k.sound("bad"); k.sound("thud", 1); k.shake(16); k.flash("#ff3b52", .4); k.burst(e.x, PY, "#ffd34d", { n: 30, speed: 320, size: 6 }); if (e.lost) k.burst(e.x, PY, "#ffe27a", { n: 40, speed: 420, size: 5, life: 1, pull: 600 }); k.buzz(80); },
  },
  hand, bot: hand({}), pick: (s, ask) => best(s, ask),
  players: {
    planner: { pick: (s, ask) => best(s, ask) }, timid: { nerve: 170, hold: .12, pick: (s, ask) => best(s, ask) }, greedy: { nerve: 62, hold: 3, pick: (s, ask) => best(s, ask) }, careless: { pick: (s, ask, r) => r.int(ask.cards.length) }, clumsy: { skill: .35, pick: (s, ask, r) => r.int(ask.cards.length) },
    "only waiters": { pick: love("waiter", "school") }, "only bikes": { pick: love("cyclist", "wall") }, "only twins": { pick: love("twin", "home") }, "only doubles": { pick: love("balloon", "strong") }, "only tricks": { pick: love("brave", "wall", "again", "twice", "bow") },
  },
  tricks: {
    "sway in the middle": (s, m) => ({ down: true, x: 200 + 50 * Math.sin(m.n / 40), y: 680 }),
    "sway wide": (s, m) => ({ down: true, x: 200 + 180 * Math.sin(m.n / 55), y: 680 }),
    "snap side to side": (s, m) => ({ down: true, x: m.n % 180 < 90 ? 90 : 310, y: 680 }),
    "flick and let go": (s, m) => ({ down: m.n % 150 < 24, x: 200 + (m.n % 300 < 150 ? 1 : -1) * Math.min(80, m.n % 150 * 6), y: 680 }),
  },
};

// ---- A simulated player: a thumb that looks up a few times a second and is a little late. ----
// nerve is how close it lets them come, hold how much of the street's goal it dares to carry.
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, slack = 1 - skill; m.fx ??= 200; m.look ??= 0;
    if (s.done || s.over) { m.go = null; m.up = 0; return { down: false }; }
    if (m.up > 0) { m.up--; return { down: false }; }
    if (m.go) { m.fx += m.go.v; if (--m.go.n <= 0) m.go = null; if (m.fx < 14 || m.fx > 386) { m.fx = 200; m.go = null; m.up = 5; return { down: false }; } return { down: true, x: m.fx, y: 690 }; }
    if (--m.look > 0) return { down: true, x: m.fx, y: 690 };
    m.look = Math.round(5 + slack * 22 + m.r() * 5);
    const up = s.folk.filter(q => q.state !== "down" && q.state !== "bow" && q.d > -20), ripe = up.filter(q => q.ripe && q.state === "look"), need = s.goal - s.got, busy = s.folk.some(q => speedOf(q) >= HIT);
    const threat = (x, spare) => up.reduce((sum, q) => spare.includes(q) || q.d > 230 || Math.abs(q.x - x) > KINDS[q.kind].r + 13 ? sum : sum + 240 - q.d, 0);
    const slide = (dx, time) => { const n = Math.max(1, Math.round(time * 120)); m.go = { v: (dx / PULL + (m.r() - .5) * slack * 30) / n, n }; };
    if (s.pot && !busy && (s.pot >= need * (wish.hold > 1 ? wish.hold : 1) || s.pot >= need * (wish.hold ?? 9) || s.fuse < .3 + slack * .3 && !ripe.some(q => q.d < 150))) { m.up = 40; return { down: false }; }
    if (ripe.length) {
      const closest = Math.min(...ripe.map(q => q.d)), dare = (wish.nerve ?? 92) + slack * 50 * m.r();
      if (closest < dare || !s.fooled) {
        let pick = null;
        for (const way of [-1, 1]) {
          let gain = 0;
          for (const p of ripe) { const go = (p.kind === "twin") !== (s.law === "copy") ? way : -way, reach = 110 + (195 - p.d) * 1.1; for (const q of up) { const dx = (q.x - p.x) * go; if (q !== p && dx > 12 && dx < reach + 40 && Math.abs(q.d - p.d) < 40) gain += KINDS[q.kind].watch ? 1 : q.kind === "waiter" || q.kind === "cyclist" || q.kind === "balloon" ? 3 : 1.5; } }
          for (const far of [48, 80, 115, 150]) { const x = clamp(s.x + way * far, sideL(s), sideR(s)), v = gain * 25 - threat(x, ripe) - (Math.abs(x - s.x) < 34 ? 200 : 0) + m.r() * slack * 160; if (!pick || v > pick.v) pick = { v, dx: way * far }; }
        }
        slide(pick.dx, .13); m.look = 14; return { down: true, x: m.fx, y: 690 };
      }
    }
    // Nobody to fool yet. Edge out of the way of those who are not looking.
    const here = threat(s.x, ripe);
    if (here > 0) { let best = null; for (let x = sideL(s); x <= sideR(s); x += 16) { const v = threat(x, ripe) + Math.abs(x - s.x) * .35; if (!best || v < best.v) best = { v, x }; } const dx = best.x - s.x, worst = Math.min(...up.filter(q => Math.abs(q.x - s.x) < KINDS[q.kind].r + 13).map(q => q.d)); if (Math.abs(dx) > 5) slide(dx, worst < 95 ? Math.abs(dx) / 420 : Math.abs(dx) / 165); }
    return { down: true, x: m.fx, y: 690 };
  };
}

// ---- What a planner thinks a card is worth: enough people who watch, then things for them to hit. ----
function best(s, ask) {
  const n = s.town.length, watch = s.town.filter(k => KINDS[k]?.watch).length / n, holds = k => s.town.filter(q => q === k).length;
  const value = { waiter: 5 - holds("waiter") * .7, school: 5 - holds("school"), balloon: 4.6 - holds("balloon") * .5, cyclist: 3.4, twin: 3 + (.5 - watch) * 12, strong: 2.6, home: 2 + (.5 - watch) * 14, wall: 3.6, again: 3 + holds("cyclist") * .3, twice: 3.4, brave: 4, bow: 2.8 };
  return ask.cards.reduce((b, q, i) => (value[q.id] - (CARDS[q.id].crowd && !["twin"].includes(q.id) ? Math.max(0, .42 - watch) * 14 : 0)) > (value[ask.cards[b].id] - (CARDS[ask.cards[b].id].crowd && ask.cards[b].id !== "twin" ? Math.max(0, .42 - watch) * 14 : 0)) ? i : b, 0);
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
  const kind = KINDS[q.kind], coat = kind.coats[q.coat % kind.coats.length], down = q.state === "down", swing = down ? 0 : Math.sin(q.step), real = s?.real ?? 0, ripe = q.ripe && q.state === "look", size = kind.r / 21 * k, bow = q.state === "bow";
  const up = down ? Math.sin(clamp(q.fall / .32, 0, 1) * Math.PI) * .3 : ripe ? Math.abs(Math.sin(real * 14 + q.id)) * .07 : 0;
  g.save(); g.translate(x, y); g.scale(size * (1 + up), size * (1 + up)); if (down) g.rotate(q.a); else if (q.state === "hop") g.rotate(Math.sign(q.vx) * .25);
  if (q.kind === "cyclist") { g.fillStyle = "#1c1424"; box(g, -3.5, -31, 7, 22, 3.5, "#1c1424"); box(g, -3.5, 14, 7, 22, 3.5, "#1c1424"); g.fillStyle = "#e8e8f0"; g.fillRect(-15, 14, 30, 3.5); }
  // Feet, then arms: flung wide when they fall.
  if (down) { for (const side of [-1, 1]) { oval(g, side * 9, 21 + Math.sin(real * 15 + side) * 3, 5, 7.5, "#2a1a30", side * .4); g.beginPath(); g.moveTo(side * 12, -4); g.lineTo(side * 27, -15 + Math.sin(real * 13 + side) * 4); g.strokeStyle = coat; g.lineWidth = 8; g.lineCap = "round"; g.stroke(); disc(g, side * 27, -15, 4, "#f8c89e"); } }
  else { oval(g, -7, 9 * swing + 3, 4.5, 6, "#2a1a30"); oval(g, 7, -9 * swing + 3, 4.5, 6, "#2a1a30"); disc(g, -17, -3 + swing * 7, 4.5, coat); disc(g, 17, -3 - swing * 7, 4.5, coat); }
  oval(g, 0, -5, 20.5, 15.5, "#3c1638"); oval(g, 0, -5, 19, 14, coat); g.beginPath(); g.ellipse(0, -7, 15, 10, 0, Math.PI, TAU); g.fillStyle = "rgba(255,230,180,.28)"; g.fill();
  if (q.kind === "strong") for (let i = -1; i < 2; i++) { g.fillStyle = "#e23b4e"; g.fillRect(-15, -9 + i * 7, 30, 3.5); }
  if (q.kind === "waiter") { g.beginPath(); g.moveTo(-6, 5); g.lineTo(0, 14); g.lineTo(6, 5); g.fillStyle = "#fff"; g.fill(); }
  const hy = q.kind === "phone" && !down ? 6 : bow ? 9 : 3; disc(g, 0, hy, 11, "#f8c89e");
  g.beginPath(); g.arc(0, hy - 1.5, 11.6, Math.PI * 1.02, TAU * .99); g.quadraticCurveTo(0, hy - 6, -11.5, hy - 2.2); g.fillStyle = HAIR[q.hair % 5]; g.fill();
  if (down) { for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 4.5 - 2.5, hy - 1); g.lineTo(side * 4.5 + 2.5, hy + 4); g.moveTo(side * 4.5 + 2.5, hy - 1); g.lineTo(side * 4.5 - 2.5, hy + 4); g.strokeStyle = "#40202a"; g.lineWidth = 1.8; g.stroke(); } oval(g, 0, hy + 7.5, 3, 2.6, "#8a3440"); }
  else if (q.kind === "phone") { eyes(g, 0, hy - 1, 13, 0, 1, { shut: true }); box(g, -6.5, 14, 13, 17, 2.5, "#1a1c2c"); g.fillStyle = "#bdf3ff"; g.fillRect(-4.5, 16, 9, 12); }
  else {
    const look = q.state === "look" ? clamp((meX - q.x) / 90, -1, 1) : 0, wise = q.state === "wise";
    eyes(g, 0, hy + 1, ripe ? 19 : 14.5, look || 0, wise ? .2 : 1, { gap: ripe ? .31 : .37, shut: bow });
    if (wise) for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 8.5, hy - 5); g.lineTo(side * 2.5, hy - 2.8); g.strokeStyle = "#40202a"; g.lineWidth = 2.4; g.stroke(); }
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
function you(g, s, night) {
  const lean = clamp(s.lean / 260, -1, 1), blink = s.safe > 0 && Math.floor(s.real * 14) % 2, tip = clamp(1 - (s.real - s.hat) / .55, 0, 1), over = s.folk.some(q => q.state === "down" && Math.abs(q.d) < 34 && Math.abs(q.x - s.x) < 38) ? 1.16 : 1;
  glow(g, s.x, PY, 62, "#fff6d8", .25 + night * .4);
  if (!blink) {
    g.save(); g.translate(s.x, PY); g.scale(BIG * over, BIG * over); g.rotate(lean * .42);
    const swing = Math.sin(s.odo * .085); disc(g, -7, -8 * swing - 2, 5.5, "#2a1a30"); disc(g, 7, 8 * swing - 2, 5.5, "#2a1a30");
    oval(g, 0, 2, 20.5, 14, "#fff"); oval(g, 0, 2, 19, 12.5, "#1d4fd8"); oval(g, 0, 0, 17, 10, "#3b7bff"); disc(g, -16, 3 + swing * 5, 4.5, "#3b7bff"); disc(g, 16, 3 - swing * 5, 4.5, "#3b7bff");
    disc(g, 0, -1, 11, "#3a2418"); ring(g, 0, 5, 7.5, "#ff4d3d", 4);
    // Seen from above a top hat is two rings. Tipped, it comes right off.
    if (tip > 0 || s.lift > 0) { const k = tip > 0 ? Math.sin(tip * Math.PI) : Math.min(1, s.lift / .2) * .4; hat(g, 16 + k * 10, -8 - k * 26, 1, .5 + k * .5); } else { disc(g, 0, -1, 15, "#1c1020"); disc(g, 0, -1, 10, "#ff4d3d"); disc(g, 0, -1.5, 8.6, "#35203e"); }
    g.restore();
  }
  // What is left before the pot is gone burns round your feet.
  if (s.pot && !s.over) { const f = clamp(s.fuse, 0, 1), low = f < .4, c = low ? (Math.floor(s.real * 9) % 2 ? "#ffffff" : "#ff5a3a") : "#ffe27a"; ring(g, s.x, PY, 38, "rgba(20,8,30,.55)", 9); g.beginPath(); g.arc(s.x, PY, 38, -Math.PI / 2, -Math.PI / 2 + TAU * f); g.strokeStyle = c; g.lineWidth = low ? 8 : 6; g.lineCap = "round"; g.stroke(); }
  else ring(g, s.x, PY, 30, "rgba(255,255,255,.6)", 2);
}
function big(g, str, x, y, size, color, edge = 7) { g.font = "900 " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = edge; g.strokeStyle = "#240c2ce0"; g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y); }
// One number. It is the pot while there is one, and what the street still wants when there is not.
function board(g, s) {
  if (s.done > 0 || s.over) return; const need = s.goal - s.got, done = s.pot >= need;
  if (!s.pot) { text(g, fmt(need) + " to go", 200, 116, 20, "#ffe9c8"); return; }
  const kick = clamp(s.burst * .05, 0, .3), beat = done ? Math.sin(s.real * 12) * .04 : 0, size = Math.min(76, 38 + Math.log(s.pot) * 4.2);
  g.save(); g.translate(200, 138); g.scale(1 + kick + beat, 1 + kick + beat); big(g, fmt(s.pot), 0, 0, size, done ? "#ffe27a" : "#ffffff", 9); g.restore();
  big(g, done ? "ENOUGH! LET GO" : fmt(need) + " to go", 200, 190, 17, done ? "#ffe27a" : "#ffe9c8", 5);
}
function teach(g, s) {
  if (s.ask || s.over) return;
  const thumb = (x, y, a) => { g.globalAlpha = a; disc(g, x, y, 19, "rgba(255,255,255,.55)"); ring(g, x, y, 25, "#ffffff", 3); };
  if (!s.fooled) {
    const go = s.folk.some(q => q.ripe), t = s.real % 1.1; thumb(200 + (go ? clamp((t - .35) * 8, 0, 1) * 90 : 0), 690, .95);
    if (go) { arrows(g, 236, 690, 1, "#ffffff", 6); arrows(g, 164, 690, -1, "#ffffff", 6); big(g, "NOW", 200, 640, 34, "#ffe27a"); }
  } else if (!s.tipped && s.pot && s.burst < 1.2) { const t = s.real % 1, up = clamp((t - .3) * 4, 0, 1); thumb(200, 700 - up * 26, 1 - up * .6); big(g, "LET GO TO KEEP IT", 200, 650, 22, "#ffe27a", 6); }
  g.globalAlpha = 1;
}
function news(g, s) {
  const w = s.word; if (!w) return; const age = s.real - w.at; if (!(age < 1)) return;
  const pop = age < .09 ? .5 + age * 8 : age < .18 ? 1.22 - (age - .09) * 2.4 : 1; g.save(); g.globalAlpha = age > .72 ? (1 - age) / .28 : 1; g.translate(200, 262); g.scale(pop, pop); big(g, w.str, 0, 0, w.size, w.color, 10); if (w.sub) big(g, w.sub, 0, w.size * .5 + 16, 18, "#ffffff", 6); g.restore();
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
