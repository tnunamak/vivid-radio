// The enormous turnip, and then what was under it. An old gardener pulls on a root, and the
// root has hold of two things. Lean to one and pull. Whatever comes up grows legs, falls in
// behind him and pulls too, and it can do one job, once: eat a nest, kick a stone, scare off
// the eyes that climb from below. So who is in the line says which way to go next. A mistake
// nobody can answer costs the last one in the line. Send them home, or pull once more.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { box, disc, eyes, glow, line, ring, text } from "../kit/ink.mjs";

const SOIL = 300, HOLE = 150, REACH = 105, STAGES = 9, BAND = 26, GRIP = .15;
export const FAR = 170, LONG = 6, BREAK = 150, QUIET = 62;
const KEEP = { x: 12, y: 672, w: 124, h: 76 };
// What is down there, smallest first, and the one thing each can do for the line.
export const THINGS = [["radish", 10, "pull"], ["boot", 20, "stone"], ["turnip", 50, "pull"], ["gnome", 120, "eyes"], ["chest", 300, "stone"], ["pig", 750, "nest"], ["piano", 1800, "pull"], ["cow", 4200, "nest"], ["carriage", 10000, "stone"], ["cottage", 24000, "eyes"], ["mammoth", 60000, "pull"], ["hippo", 150000, "nest"], ["ship", 360000, "stone"], ["church", 900000, "eyes"], ["whale", 2200000, "nest"], ["castle", 5500000, "pull"], ["dragon", 13000000, "nest"], ["volcano", 32000000, "stone"], ["moon", 80000000, "eyes"]].map(([id, kg, job]) => ({ id, kg, job }));
const LAST = THINGS.length - 1; export const FIRST = [0, 1, 3, 4, 6, 7, 9, 10, 12];
export const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M" : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");
// What a pull is worth goes by how deep it is, never by the side: the choice is who to spend and who to gain.
export const worth = (n, k) => THINGS[Math.min(LAST, FIRST[n - 1] + k)].kg;
// From field 3 a whole root is not enough by itself (one and a half times its six pulls):
// a friend has to have helped with one of the last two, or it takes a second root. From field 5
// it always takes two, and two are only enough when somebody was saved for the deepest pull.
export const GOALS = [80, 2700, 26000, 65000, 1130000, 2900000, 19000000, 50000000, 0];
// Every further two and a half times the goal is another root to pull.
export const MORE = 2.5, rootsFor = (got, goal) => { let n = 0; for (let v = goal * MORE; v <= got && n < 9; v *= MORE) n++; return n; };
const TELLS = { pull: "pulls hard", stone: "will kick one lot of stones", nest: "will eat one lot of wasps", eyes: "will scare the eyes once" };
const banner = (s, str, color = "#fff", size = 30) => { s.big = { str, color, size, at: s.t }; };
export const an = id => (/^[aeiou]/.test(id) ? "An " : "A ") + id;
const top = s => s.line.length ? THINGS[s.line.at(-1)].id : "";

// How hard the line pulls. The ones with nothing better to do are the strong ones.
export const power = s => s.line.reduce((n, tier) => n + (THINGS[tier].job === "pull" ? 3 : 1), 0);
export const speedOf = s => s.thing.end ? 44 + power(s) * 7 : Math.min(250, 122 - s.thing.k * 5 + power(s) * s.k.heave);
export const strong = s => speedOf(s) * .96 >= BREAK;
export const holdOf = s => (.2 + s.thing.k * .07) / (1 + power(s) * .05);
export const climb = s => (14 + s.thing.k * 4 + s.stage * 2.9) * s.k.climb * (s.level >= 3 ? 1.2 : 1);
// Who in the line can still do this job. After it they are tired, but they go on pulling.
export const answer = (s, job, but = []) => s.line.findIndex(tier => THINGS[tier].job === job && !s.tired.includes(tier) && !but.includes(tier));
// Could the line beat what is on this side? Then the pull is worth three.
export const beats = (s, p) => { const kind = p.list.find(f => !f.gone)?.kind; return !!kind && (answer(s, kind) >= 0 || kind === "stone" && strong(s)); };
// One of a kind is enough: whoever comes up to find a fresh friend doing the same job has
// nothing to do but pull. If this side would use that friend up first, the new one is welcome.
export const spare = (s, p) => { const job = THINGS[p.tier].job, i = job === "pull" ? -1 : answer(s, job); if (i < 0) return false; return p.list.find(f => !f.gone)?.kind !== job || job === "stone" && strong(s); };
// The other gardener pulls too: a breath, a warning, a heave.
export const heave = T => { const c = T.age % 2.7; return !T.end ? 0 : c > 2 ? 2 : c > 1.4 ? 1 : 0; };

// ---- What lies under the lawn ----
// What is in the way of each pull, laid down with the root, so the next one can be seen in the
// soil. Pulls two and four have the same on both sides. Three and five differ, and one of
// their two comes back in the pull after: spend that friend now, or have them there. The
// sixth thing hangs straight down, and there is no way round what guards it.
function lay(s) {
  const n = s.stage, kinds = ["stone", ...(n > 1 ? ["nest"] : []), ...(n > 2 ? ["eyes"] : [])]; if (n === 1) return [[], [], ...Array.from({ length: LONG - 2 }, () => ["stone", "stone"])];
  const two = () => { const a = s.r.int(kinds.length), b = (a + 1 + s.r.int(kinds.length - 1)) % kinds.length; return [kinds[a], kinds[b]]; }, same = kind => [kind, kind], third = two(), fifth = two();
  return [[], same(kinds[s.r.int(kinds.length)]), third, same(third[s.r.int(2)]), fifth, n < STAGES ? same(fifth[s.r.int(2)]) : []];
}
function bury(s) {
  const k = s.pulls, n = s.stage, end = n === STAGES && k === LONG - 1, deep = Math.min(205, 80 + k * 42);
  s.v = 0; s.anchor = true; s.stuck = false;
  if (end) { s.thing = { k, deep: 230, d: 230, at: 0, end, pay: 0, beat: false, loose: 1, age: 0, pulls: 0, hurt: 0, paths: [{ tier: LAST, side: 0, R: 62, list: [] }] }; return; }
  // All six are up and on their way home: there is nothing left down there.
  if (k >= LONG) { s.thing = { k, deep, d: deep, at: -1, end, pay: 0, beat: false, loose: 0, age: 0, pulls: 0, hurt: 0, paths: [] }; return; }
  // The two nearest in size that are not up already and do different jobs.
  const from = FIRST[n - 1] + k, near = THINGS.map((_, t) => t).filter(t => !s.line.includes(t)).sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || b - a), one = near[0], others = near.filter(t => THINGS[t].job !== THINGS[one].job);
  const pair = [one, others[n === 1 && k < 2 ? 0 : s.r.int(2)]].sort((a, b) => a - b), flip = s.r() < .5;
  const extra = s.r() < (s.level >= 1 ? .75 : .45) ? 1 : 0, under = i => {
    const kind = s.rows[k][i], count = kind ? Math.min(3, 1 + (k > 2 ? 1 : 0) + extra) : 0;
    return Array.from({ length: count }, (_, j) => ({ kind, q: Math.round((deep - 16) * (count - j - .45) / count) + 14, crack: 0, gone: false, mad: 0 }));
  };
  const paths = pair.map((tier, i) => ({ tier, side: (i > 0) === flip ? -1 : 1, R: Math.min(56, 27 + k * 3 + tier * 1.1), list: under(i) }));
  if (n === 1 && !k && !s.roots) { paths.length = 1; paths[0].side = 0; }
  if (k === LONG - 1) { paths.splice(0, 2, ...paths.filter(p => p.tier === one)); paths[0].side = 0; }
  s.thing = { k, deep, d: deep, at: paths.length > 1 ? -1 : 0, end: false, pay: worth(n, k), beat: false, loose: 0, age: 0, pulls: 0, hurt: 0, paths };
}
function root(s) { s.line = []; s.paid = []; s.tired = []; s.pot = 0; s.shown = 0; s.pulls = 0; s.gap = FAR; s.slack = 0; s.home = 0; s.load = 0; s.popAt = -9; s.rows = lay(s); bury(s); s.roots++; s.emit("root", {}); }
function field(s, n) {
  s.stage = n; s.goal = Math.round(GOALS[n - 1] * s.k.price); s.got = 0; if (n > 1) s.hearts = Math.min(s.most, s.hearts + (n > 4 ? 2 : 1));
  s.note = "field " + n + " of " + STAGES; s.done = 0; root(s); s.wait = n > 1 ? .3 : 0; banner(s, n === STAGES ? "The last field" : "Field " + n, "#d8ffd0", 34); s.emit("field", { n });
}

// ---- What can happen ----
const parted = (s, kept) => { s.gone = { line: s.line.slice(), kept, at: s.t }; };
function keep(s, own) {
  const pot = s.pot; s.got += pot; s.score += pot; s.best = Math.max(s.best, pot); s.hearts--; s.kept += own ? 1 : 0; s.farm = [...s.farm, ...s.line].sort((a, b) => a - b).slice(-16); parted(s, true); s.gotAt = s.t;
  const full = s.got >= s.goal, more = full ? rootsFor(s.got, s.goal) : 0; s.hearts = Math.min(s.most, s.hearts + more);
  s.emit("keep", { pot, n: s.line.length }); banner(s, more ? "+" + more + (more > 1 ? " roots!" : " root!") : "+" + fmt(pot), "#ffe68a", 40);
  s.line = []; s.pot = 0; s.P = 0;
  if (full) { s.done = .62; s.emit("filled", {}); return; }
  if (s.hearts <= 0) { s.end("Out of roots, " + fmt(s.goal - s.got) + " kg short of field " + (s.stage + 1) + "."); return; }
  root(s); s.wait = .35;
}
const HOW = { nest: "The wasps stung the last hand off the root", eyes: "The eyes bit through the root", heave: "He pulled the root right out of your hands" };
function snap(s, how) {
  const cm = Math.max(1, Math.round(s.thing.d / 3)); s.hearts--; parted(s, false); s.stop = .16; s.emit("snap", { cm }); banner(s, cm < 30 ? cm + " cm from the top!" : "SNAP!", "#ff9a80", 34); s.P = 0;
  if (s.hearts <= 0) { s.end(HOW[how] + ", " + cm + " cm from the top." + (!s.kept && s.goal && s.fallen > 100 ? " KEEP would have saved " + fmt(s.fallen) + " kg." : "")); return; }
  root(s); s.wait = .7;
}
// Nobody could answer it, so the last in the line loses its grip and goes back down the hole.
function lose(s, how) {
  s.v = Math.min(s.v, 0); s.slack = .3; s.stop = .07;
  if (!s.line.length) { snap(s, how); return true; }
  for (let n = s.level >= 5 ? 2 : 1; n > 0 && s.line.length; n--) { const tier = s.line.pop(), kg = s.paid.pop() ?? 0; s.tired = s.tired.filter(t => t !== tier); s.pot = Math.max(0, s.pot - kg); s.fallen += kg; s.fell = { tier, at: s.t, n: s.line.length }; s.emit("lose", { tier, kg, how }); banner(s, "There goes the " + THINGS[tier].id + "!", "#ff9a80", 28); s.big.sub = "-" + fmt(kg) + " kg"; }
  s.shown = s.pot; return false;
}
function help(s, job, y) {
  const i = answer(s, job); if (i < 0) return false;
  const tier = s.line[i]; s.tired.push(tier); s.did = { tier, job, i, y, at: s.t, side: s.thing.paths[s.thing.at]?.side ?? 0 }; s.helped++;
  for (const f of s.thing.paths[s.thing.at]?.list ?? []) if (f.kind === job) f.gone = true;
  s.thing.beat = true; s.gap = Math.min(FAR, s.gap + s.k.cheer); s.emit("help", { tier, job, y }); return true;
}
// Caught from behind: somebody who can scare eyes saves the line, but it is no bonus and only buys half the way.
function rescue(s, y) { const was = s.thing.beat, saved = help(s, "eyes", y); if (saved) { s.thing.beat = was; s.gap = FAR * .5; } return saved; }
function pop(s) {
  const T = s.thing, p = T.paths[T.at], kg = Math.round(T.pay * (T.beat ? s.k.match : 1));
  if (T.end) { s.popAt = s.t; s.score += Math.max(s.pot, 1000) * 2; s.emit("pop", { R: 80, k: 9, tier: LAST }); s.win("You pulled up the gardener from the other side of the world."); return; }
  const near = s.gap < 26, was = strong(s); s.shown = s.pot; s.pot += kg; const idle = spare(s, p); if (idle) s.tired.push(p.tier); s.line.push(p.tier); s.paid.push(kg); s.pulls++; s.popAt = s.t; s.deepest = Math.max(s.deepest, p.tier); s.stop = T.k > 3 ? .1 : .06; s.gap = Math.min(FAR, s.gap + 50);
  banner(s, T.beat ? "x" + s.k.match + "!" : near ? "JUST IN TIME" : an(THINGS[p.tier].id) + "!", T.beat ? "#ffe05a" : near ? "#9fffe0" : "#ffffff", T.beat ? 46 : 30); const job = THINGS[p.tier].job; if (idle) s.big.sub = "You already have one who " + DOES[job]; else if (!s.met.includes(job)) { s.met.push(job); s.big.sub = TELLS[job]; } s.emit("pop", { R: p.R, k: T.k, tier: p.tier, kg, near, beat: T.beat });
  if (!was && strong(s)) s.emit("strong", {});
  if (s.pulls >= LONG && s.stage < STAGES) { s.pot = Math.round(s.pot * 1.5); banner(s, "THE WHOLE ROOT!", "#ffe68a", 38); s.emit("whole", {}); s.home = .7; } else if (s.stage === 1 && s.pot + s.got >= s.goal) s.home = .55;
  bury(s); s.slack = .3;
}
function haul(s, i, dt) {
  // The very first thing comes all the way up once it is tugged, even by a quick swipe, so nobody starts with a failure.
  const T = s.thing, V = speedOf(s), P = T.tugged ? Math.max(s.P, .7) : s.P, was = T.d; T.age += dt;
  // Ease off and yank again: a stone cracks faster under a tug than under a steady pull.
  s.tug = s.eased && P > .75; if (P < .5) s.eased = true; else if (s.tug) s.eased = false;
  if (s.slack > 0) { s.slack -= dt; s.load = P * .5; s.v = 0; return; }
  // Lean, and the root on that side takes the strain. It can be changed until the thing gives.
  if (T.loose < 1 && T.paths.length > 1 && s.touch) {
    const dx = i.x - s.ax; if (Math.abs(dx) > 14) s.lean = dx < 0 ? -1 : 1;
    if (P > .12 && (Math.abs(dx) > 14 || P > .4)) { const at = T.paths.findIndex(p => p.side === s.lean); if (at !== T.at) { T.at = at; T.loose = 0; s.emit("lean", { side: s.lean }); } }
  }
  // Nothing hunts a beginner until two things are up: the first pull and the first choice are free.
  if (!T.end && !(s.stage === 1 && s.roots === 1 && s.pulls < 2)) s.gap -= climb(s) * dt;
  const p = T.paths[T.at], pulls = heave(T); let want = P > GRIP ? V * (P - GRIP) / (1 - GRIP) : -70 * (GRIP - P) / GRIP;
  if (pulls !== T.pulls) { if (pulls) s.emit(pulls === 1 ? "brace" : "heave", { y: SOIL + T.d }); T.pulls = pulls; T.hurt = 0; }
  if (pulls === 2) { want = Math.min(want, 0) - 25; T.hurt += P > .5 || T.age > 30 ? dt : 0; if (T.hurt > .2) { T.hurt = -9; if (lose(s, "heave")) return; } }
  if (T.loose < 1) {
    want = 0; if (p && P > GRIP) T.loose += (.4 + .6 * (P - GRIP) / (1 - GRIP)) * dt / holdOf(s);
    if (T.loose >= 1) { T.loose = 1; s.v = want = V * .7 * P; s.stop = .03 + T.k * .005; s.emit("loose", { y: SOIL + T.d + p.R, x: place(p, T.d + p.R), k: T.k }); }
  }
  s.v += (want - s.v) * Math.min(1, dt / .13); T.d = Math.min(T.deep, T.d - s.v * dt); s.stuck = false; s.load = clamp(P - .45 * Math.max(0, s.v) / V, 0, 1);
  if (p) for (const f of p.list) {
    if (f.gone) continue; const y = SOIL + f.q, x = place(p, f.q);
    if (f.kind === "stone" && T.d <= f.q + (f.crack ? 9 : 0) && was >= f.q) {
      if (s.v >= BREAK || help(s, "stone", y)) { f.gone = true; T.beat = true; s.stop = .035; s.emit("smash", { x, y, force: s.v >= BREAK }); continue; }
      if (s.v > 45) s.emit("bonk", { x, y, v: s.v / V }); T.d = f.q; s.v = 0; s.stuck = true; s.load = P; f.crack += P * dt / 1.6 + (s.tug ? .3 : 0); if (s.tug) s.emit("tug", { x, y, crack: f.crack }); if (f.crack >= 1) { f.gone = true; s.emit("smash", { x, y, force: false }); }
    }
    if (f.kind === "nest") {
      f.mad = clamp(f.mad + (Math.abs(T.d - f.q) < BAND && s.v > QUIET ? dt / (s.level >= 2 ? .12 : .2) : -dt * 2), 0, 1); if (f.mad < 1) continue;
      f.gone = true; if (help(s, "nest", y)) s.emit("eaten", { x, y }); else { s.emit("sting", { x, y }); if (lose(s, "nest")) return; }
    }
    if (f.kind === "eyes" && T.d <= f.q) { f.gone = true; if (help(s, "eyes", y)) s.emit("shoo", { x, y }); else { s.gap -= 60; s.emit("call", { x, y }); banner(s, "They saw you!", "#e4ff7a", 26); } }
  }
  if (s.gap <= 0) { const y = SOIL + T.d + 80; if (rescue(s, y)) { s.emit("shoo", { x: HOLE, y }); } else { s.gap = FAR * .7; s.emit("bite", { y }); if (lose(s, "eyes")) return; } }
  if (T.d <= 0) { pop(s); return; }
  s.creak -= dt; if (s.creak <= 0 && s.load > .2) { s.creak = clamp(.34 - s.load * .26, .07, .3); s.emit("creak", { load: s.load, v: s.v / V }); }
}
// Each side of the root bends away from the hole on its way down.
export const place = (p, q) => { const u = clamp(q / 105, 0, 1); return HOLE + (p.side < 0 ? -82 : p.side * 122) * u * u * (3 - 2 * u); };
const onKeep = (s, i) => s.pot > 0 && s.goal > 0 && s.home <= 0 && i.x >= KEEP.x - 12 && i.x <= KEEP.x + KEEP.w + 8 && i.y >= KEEP.y - 8;

// ---- Simulated players: one pair of hands, different wishes ----
// What going this way would cost with the line there is now: how near the eyes would be, and
// who would be spent or lost.
export function weigh(s, p, blind = false) {
  const T = s.thing, V = speedOf(s), c = climb(s), kind = p.list[0]?.kind, count = p.list.length, W = weigh.w ?? [1, 1.9, .3, 1, .5]; let time = .75 + holdOf(s) + T.deep / V, risk = 0, extra = 0, who = -1;
  const beat = !blind && beats(s, p);
  if (beat) { if (!(kind === "stone" && strong(s))) { who = answer(s, kind); extra -= s.k.cheer; } }
  else if (kind) { time += (kind === "stone" ? 1.4 : kind === "nest" ? .8 : 0) * count; if (kind === "nest") risk = .12 * count; if (kind === "eyes") extra += 60 * count; }
  const left = Math.min(FAR + 60, s.gap - time * c - extra), job = THINGS[p.tier].job;
  // Who would be left for the next pull, which is worth more than twice this one. If the eyes
  // get here first, somebody has to scare them off or the last in the line is gone.
  const saver = answer(s, "eyes", who < 0 ? [] : [s.line[who]]), out = left >= 0 ? -1 : saver >= 0 ? saver : s.line.length - 1;
  const fresh = new Set(blind ? [] : s.line.filter((t, i) => i !== who && i !== out && !s.tired.includes(t)).map(t => THINGS[t].job)); fresh.add(job); if (!blind && 122 - (T.k + 1) * 5 + (power(s) + (job === "pull" ? 3 : 1)) * s.k.heave >= BREAK / .96) fresh.add("stone");
  // What the soil already shows: will anybody be there for it?
  const row = s.rows[T.k + 1] ?? [], ready = !blind && row.some(q => fresh.has(q)), more = LONG - 1 - T.k, rear = Math.min(4, (s.paid.at(-1) ?? s.goal * .4) / T.pay);
  const next = (ready ? (s.k.match - 1) * worth(s.stage, T.k + 1) / T.pay : 0) + (more > 1 ? ["stone", "nest", "eyes"].filter(q => fresh.has(q)).length * .6 : 0);
  return { left, open: beat ? 0 : count, ready, value: (beat ? s.k.match - 1 : 0) * W[0] - rear * W[1] * (risk + clamp(.6 - left / 100, 0, 1.2)) + left / 50 * W[2] + next * W[3] + (job === "pull" && more > 1 ? W[4] : 0) };
}
const best = (list, f) => list.reduce((a, q, i) => f(q) > f(list[a]) ? i : a, 0);
export const FORKS = {
  answer: (s, P) => best(P, p => weigh(s, p).value), blind: (s, P) => best(P, p => weigh(s, p, true).value), heavy: (s, P) => best(P, p => p.tier), light: (s, P) => best(P, p => -p.tier), left: (s, P) => best(P, p => -p.side), random: (s, P, r) => r.int(P.length),
  // See only this fork; see only the next one; and always gain the same kind of friend first.
  now: (s, P) => best(P, p => beats(s, p) ? 1 : 0), next: (s, P) => best(P, p => weigh(s, p).ready ? 1 : 0), friend: (s, P) => best(P, p => ["pull", "stone", "nest", "eyes"].indexOf(THINGS[p.tier].job)),
  strong: (s, P) => best(P, p => (THINGS[p.tier].job === "pull" ? 99 : 0) + p.tier), wasps: (s, P) => best(P, p => p.tier - 99 * p.list.filter(f => f.kind === "nest").length),
};
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, lag = Math.round(10 + (1 - skill) * 38), T = s.thing, now = s.roots + "." + T.k, idle = { down: false, x: 235, y: 560 };
    m.seen ??= []; m.seen.push([T.d, s.v, s.roots + "." + T.k, s.stuck]); if (m.seen.length > 60) m.seen.shift();
    if (m.n % 40 === 0) m.off = (m.r() * 2 - 1) * (1 - skill) * .2;
    const [d, v, k, stuck] = m.seen[Math.max(0, m.seen.length - 1 - lag)];
    if (s.done > 0 || s.over || s.home > 0) return idle;
    if (m.keep > 0) { m.keep--; return { down: m.keep < 26 && m.keep > 8, x: KEEP.x + 60, y: KEEP.y + 36 }; }
    if (k !== now || s.wait > 0 || s.slack > 0) return idle;
    if (m.at !== now) {
      m.at = now; m.go = T.paths.length > 1 ? FORKS[wish.fork ?? "answer"](s, T.paths, m.r) : 0; m.held = 0;
      if (s.pot && s.goal && !wish.never) {
        const need = s.goal - s.got, full = s.pot >= need, safe = wish.dare ? weigh(s, T.paths[m.go]) : null;
        if (wish.links ? s.line.length >= wish.links || full && wish.links < 6 : full && !(safe && safe.left > 60 && s.pot * MORE < s.goal * 6 && s.line.length > 1) || wish.dare && s.hearts > 1 && s.line.length > 2 && safe.left < 0) { m.keep = 26 + lag; return idle; }
      }
    }
    const p = T.paths[m.go] ?? T.paths[0], nest = p.list.find(f => !f.gone && f.kind === "nest" && f.q - BAND < d + 1 && !(answer(s, "nest") >= 0 && !wish.save)); let go = 1;
    if (nest && d - nest.q - BAND < Math.max(0, v) * (.14 + lag / 120) + 5) go = .3 * Math.min(1, 122 / speedOf(s));
    if (heave(T)) go = .1; if (stuck) m.tug = 26; if (m.tug > 0 && !nest) { m.tug--; if (skill > .5 && m.held % 40 < 15) go = 0; } if (++m.held < 14) return idle; if (!s.touch) return { ...idle, down: true, y: 540 };
    const P = clamp(GRIP + go * (1 - GRIP) + m.off, 0, 1), far = 8 + P * REACH, a = p.side * .7;
    return { down: true, x: tenth(235 + Math.sin(a) * far), y: tenth(540 + Math.cos(a) * far) };
  };
}
const planner = { fork: "answer" };
const players = {
  planner, careless: { fork: "random", links: 4, skill: .35 }, random: { fork: "random" }, greedy: { fork: "heavy", links: 6 }, timid: { fork: "light", links: 2 }, beginner: { fork: "random", never: true, skill: .1 },
  "only heavy": { fork: "heavy" }, "only light": { fork: "light" }, "only left": { fork: "left" }, "only now": { fork: "now" }, "only friend": { fork: "friend" }, "only strong": { fork: "strong" }, "only no wasps": { fork: "wasps" }, daring: { fork: "answer", dare: true },
};

export default {
  id: "root", name: "Whole Root", edition: 2, how: "Lean to one side and pull. What comes up helps you.", material: "clay", tip: "Whoever can help makes a pull worth three. Spend them now, or save them for a deeper one.", tint: "#123528",
  music: { root: -5, bpm: 92 }, bloom: .4, cover: .6, crop: 92, demo: .7, taught: true, unseen: ["big", "gone", "popAt", "gotAt", "creak", "ax", "ay", "did", "fell", "anchor"],
  // match: what a pull is worth when the line beats what is in the way. cheer: how far a job well done throws the eyes back. heave: what one more in the line adds.
  tune: { match: [3, 2, 4], cheer: [40, 20, 90], climb: [1, .7, 1.6], heave: [8, 4, 12], price: [1, .4, 4] },
  ladder: ["There is more in the way.", "Wasps wake sooner.", "The eyes climb faster.", "You start with two roots, not three.", "Every mistake costs two from the line."],
  begin(s) {
    Object.assign(s, { stage: 0, goal: 0, got: 0, pot: 0, shown: 0, best: 0, deepest: 0, line: [], paid: [], rows: [], pulls: 0, P: 0, v: 0, gap: FAR, slack: 0, wait: 0, home: 0, done: 0, stuck: false, thing: null, popAt: -9, gotAt: -9, creak: 0, load: 0, big: null, gone: null, did: null, fell: null, ax: 0, ay: 0, lean: 1, anchor: false, tug: false, eased: false, farm: [], touch: false, onKeep: false, roots: 0, kept: 0, fallen: 0, helped: 0, tired: [], met: [], hearts: s.level >= 4 ? 2 : 3, most: 6, heat: .2 });
    field(s, 1); s.big = null;
  },
  step(s, i, dt) {
    if (s.done > 0) { s.P = 0; s.done -= dt; if (s.done <= 0) field(s, s.stage + 1); return; }
    if (i.pressed) { s.onKeep = onKeep(s, i); s.ax = i.x; s.ay = i.y; }
    if (i.released && s.onKeep) { s.onKeep = false; if (onKeep(s, i)) { keep(s, true); return; } }
    if (!i.down) s.onKeep = false;
    // Every thing is a pull of its own: the thumb starts again from wherever it is.
    if (s.anchor && s.slack <= 0 && s.wait <= 0) { s.anchor = false; s.ax = i.x; s.ay = i.y; }
    const pull = i.down && !s.onKeep && !s.anchor ? clamp((Math.hypot(i.x - s.ax, i.y - s.ay) - 8) / REACH, 0, 1) : 0;
    if (s.stage === 1 && !s.thing.k && pull > .1) s.thing.tugged = true;
    s.touch = i.down && !s.onKeep; s.P += (pull - s.P) * Math.min(1, dt * 18);
    s.heat = clamp(.15 + s.line.length * .09 + (s.gap < 60 ? .3 : 0), 0, 1);
    if (s.home > 0) { s.home -= dt; if (s.home <= 0) keep(s, false); return; }
    if (s.wait > 0) { s.wait -= dt; return; }
    haul(s, i, dt);
  },
  hand, bot: hand(planner), players,
  // Thumbs that never look at what is in the way or who is in the line.
  tricks: {
    "pull left": (s, m) => ({ down: m.n % 200 > 8, x: m.n % 200 < 24 ? 235 : 165, y: m.n % 200 < 24 ? 520 : 620 }),
    "pull each side in turn": (s, m) => ({ down: m.n % 200 > 8, x: m.n % 200 < 24 ? 235 : m.n % 400 < 200 ? 165 : 305, y: m.n % 200 < 24 ? 520 : 620 }),
    "pull at half strength": (s, m) => ({ down: m.n % 420 > 8, x: m.n % 420 < 24 ? 235 : 205, y: m.n % 420 < 24 ? 520 : 568 }),
    "tug and tug": (s, m) => ({ down: m.n % 400 > 8, x: m.n % 40 < 15 ? 235 : 170, y: m.n % 40 < 15 ? 520 : 620 }),
    "pull twice, then KEEP": (s, m) => { const k = m.n % 640; return k > 560 ? { down: k > 580 && k < 610, x: 72, y: 708 } : { down: k % 280 > 8, x: k % 280 < 24 ? 235 : 165, y: k % 280 < 24 ? 520 : 620 }; },
  },
  tally: s => ({ stages: s.won ? STAGES : s.stage - 1, deepest: s.deepest, best: s.best, helped: s.helped }),
  draw(g, s, input) { paint(g, s, input); },
  fx: {
    root(k) { k.sound("drop", 2, .1); },
    field(k) { k.sound("chord", [0, 4, 7], .08, .07); },
    lean(k, e) { k.sound("pluck", e.side < 0 ? 2 : 5, .09); k.buzz(6); },
    // The creak climbs with the load, so the ear knows before the eye.
    creak(k, e) { const v = e.load; k.sound("pluck", Math.round(v * 12) - 5, .04 + v * .07); if (e.v > .3) { k.sound("thud", .04 + e.v * .1); k.burst(HOLE, SOIL, "#8a623c", { n: 2 + Math.round(e.v * 4), speed: 60 + e.v * 130, size: 3.5, dir: -1.57, wide: 2.2, pull: 700 }); } k.buzz(3); },
    loose(k, e) { k.sound("thud", .4 + e.k * .1); k.sound("snap", .4 + e.k * .08); k.sound("string", 3 + e.k, .8); k.shake(3 + e.k * 1.3); k.burst(e.x, e.y, "#b08a60", { n: 10 + e.k * 3, speed: 190 + e.k * 20, size: 5, pull: 600 }); k.ring(e.x, e.y, 60 + e.k * 9, "#ffffff", 4, .25); k.buzz(18 + e.k * 4); },
    brace(k, e) { k.sound("chord", [2, 6], .08, .09); k.ring(HOLE, e.y + 60, 70, "#ff9a60", 4, .5); k.buzz(12); },
    heave(k, e) { k.sound("thud", .9); k.sound("string", 0, .8); k.shake(9); k.ring(HOLE, e.y + 60, 100, "#4ab0ff", 6, .3); k.buzz(45); },
    tug(k, e) { k.sound("thud", .7 + e.crack * .3); k.sound("pluck", Math.round(e.crack * 10), .14); k.shake(4 + e.crack * 5); k.burst(e.x, e.y, "#e8eeff", { n: 10, speed: 220, size: 4, pull: 600 }); k.buzz(22); },
    bonk(k, e) { k.sound("thud", .5 + e.v * .5); k.shake(3 + e.v * 6); k.burst(e.x, e.y, "#c8d4f0", { n: 8, speed: 150, size: 3.5, pull: 500 }); k.buzz(25); },
    smash(k, e) { k.sound("snap", 1); k.sound("thud", .9); k.shake(e.force ? 10 : 7); k.burst(e.x, e.y, "#c8d4f0", { n: 22, speed: 360, size: 6, pull: 700 }); k.ring(e.x, e.y, 80, "#ffe9a0", 5, .3); if (e.force) k.say(e.x, e.y - 30, "SMASH", "#ffe9a0", 22); k.buzz(35); },
    help(k, e) { k.sound("chord", [9, 14], .09, .05); k.sound("swish", .8); k.burst(HOLE, SOIL, JOBS[e.job].tint, { n: 14, speed: 260, size: 5, dir: -1.57, wide: 2 }); k.ring(HOLE, SOIL, 60, JOBS[e.job].tint, 5, .3); k.buzz(20, 20, 20); },
    eaten(k, e) { k.sound("gulp", 1); k.burst(e.x, e.y, "#ffd428", { n: 20, speed: 260, size: 4.5 }); k.say(e.x, e.y - 34, "GULP", "#ffd45e", 24); },
    shoo(k, e) { k.sound("chord", [12, 16, 19], .1, .04); k.flash("#fff6c0", .3); k.ring(e.x, e.y, 150, "#fff6c0", 8, .4); k.say(e.x, e.y - 34, "BOO!", "#fff6c0", 26); },
    call(k, e) { k.sound("bad"); k.ring(e.x, e.y, 90, "#c8ff5a", 5, .4); k.shake(5); k.buzz(40); },
    sting(k, e) { k.sound("bad"); k.sound("string", 12, .8); k.shake(8); k.burst(e.x, e.y, "#ffd428", { n: 22, speed: 300, size: 4 }); k.flash("#ff9a20", .22); k.buzz(60); },
    bite(k, e) { k.sound("bad"); k.sound("gulp", 1); k.shake(12); k.flash("#a8ff40", .2); k.ring(HOLE, e.y, 90, "#d8ff70", 6, .3); k.buzz(70); },
    lose(k) { k.sound("string", -4, .8); },
    snap(k) { k.sound("bad"); k.sound("thud", 1); k.sound("chord", [4, 2, 0, -3], .1, .09); k.shake(16); k.flash("#ff3a20", .34); k.burst(HOLE, SOIL, "#d8ff9a", { n: 24, speed: 380, size: 5, dir: -1.57, wide: 2 }); k.buzz(90, 40, 120); },
    pop(k, e) {
      const n = e.k; k.sound("gulp", 1); k.sound("thud", 1); k.sound("chord", [n, n + 2, n + 4, n + 7].slice(0, 2 + Math.min(2, n >> 1)), .1, .05); if (n > 3) k.sound("snap", 1);
      k.burst(HOLE, SOIL, "#7a5236", { n: 24 + n * 7, speed: 330 + n * 40, size: 7 + n, dir: -1.57, wide: 2.3, pull: 800, life: 1 }); k.burst(HOLE, SOIL, "#6fe08a", { n: 10 + n * 2, speed: 300, size: 4, dir: -1.57, wide: 2, pull: 500, life: .8 });
      k.ring(HOLE, SOIL, 70 + n * 18, "#fff6c8", 6, .35); k.shake(6 + n * 1.6); k.flash("#fff0c0", .08 + n * .025); if (e.near) { k.sound("chord", [12, 16, 19], .1, .05); k.flash("#90ffe0", .25); } k.buzz(25 + n * 6);
    },
    strong(k) { k.sound("chord", [0, 7, 12], .1, .03); k.say(342, 236, "STRONG!", "#ffb09a", 18); k.ring(260, SOIL - 30, 110, "#ff8a70", 6, .4); },
    whole(k) { k.sound("chord", [0, 4, 7, 12, 16, 19], .12, .07); k.flash("#fff2c0", .4); k.shake(12); k.buzz(40, 40, 80); },
    keep(k, e) { k.sound("chord", [3, 5, 7, 10, 12, 15].slice(0, 2 + e.n), .1, .06); k.sound("swish", .8); for (let i = 0; i < 4; i++) k.burst(210 + i * 50, SOIL - 20, "#ffe27a", { n: 9, speed: 240, size: 4.5, pull: 500, life: .8 }); k.shake(5); k.buzz(20, 30, 20); },
    filled(k) { k.sound("chord", [7, 10, 12, 15, 19], .11, .07); k.flash("#fff2c0", .3); for (let x = 40; x < 400; x += 80) k.burst(x, 106, "#ffe27a", { n: 10, speed: 220, size: 4, pull: 400, life: .9 }); k.buzz(30, 40, 50); },
  },
};

// ---- The picture ----
const INK = "#1a1426";
const shape = (g, fill, d, edge = INK, w = 4) => { g.beginPath(); d(g); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(); } };
const poly = (...pts) => g => { pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); g.closePath(); };
const oval = (x, y, a, b, turn = 0) => g => g.ellipse(x, y, a, b, turn, 0, TAU);
const slab = (x, y, w, h, r = 4) => g => g.roundRect(x, y, w, h, r);
const pen = (g, color, w, ...pts) => line(g, pts.map(([x, y]) => ({ x, y })), color, w);
// Every thing, drawn 100 wide about its own middle. The face goes on top.
const LOOKS = {
  radish: [0, 4, g => { shape(g, "#ff5a86", oval(0, 6, 38, 36)); shape(g, "#fff", poly([-14, 38], [14, 38], [2, 58]), null); for (const a of [-.6, 0, .6]) shape(g, "#5fd46a", oval(Math.sin(a) * 24, -38 - Math.cos(a) * 8, 9, 20, a)); }],
  boot: [-8, -8, g => { shape(g, "#a8693a", g => { g.moveTo(-34, -46); g.lineTo(10, -46); g.lineTo(12, 6); g.quadraticCurveTo(48, 8, 48, 34); g.lineTo(-34, 34); g.closePath(); }); shape(g, "#5a3320", slab(-37, 32, 88, 12, 5)); shape(g, "#d79a5c", slab(-38, -52, 52, 13, 5)); pen(g, "#ffe1a8", 4, [10, -20], [-2, -14]); pen(g, "#ffe1a8", 4, [12, -4], [0, 2]); }],
  turnip: [0, 2, g => { shape(g, "#fff3e2", g => { g.moveTo(0, 56); g.bezierCurveTo(-70, 30, -52, -34, 0, -32); g.bezierCurveTo(52, -34, 70, 30, 0, 56); }); g.save(); g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-70, 30, -52, -34, 0, -32); g.bezierCurveTo(52, -34, 70, 30, 0, 56); g.clip(); g.fillStyle = "#b45ad0"; g.fillRect(-60, -40, 120, 30); g.restore(); for (const a of [-.7, 0, .7]) shape(g, "#5fd46a", oval(Math.sin(a) * 26, -42 - Math.cos(a) * 6, 9, 21, a)); }],
  gnome: [0, 2, g => { shape(g, "#3a78d8", oval(0, 32, 30, 24)); shape(g, "#ffd2ae", oval(0, 2, 24, 22)); shape(g, "#fff", g => { g.moveTo(-26, 8); g.quadraticCurveTo(0, 20, 26, 8); g.quadraticCurveTo(18, 48, 0, 52); g.quadraticCurveTo(-18, 48, -26, 8); }); shape(g, "#ff5146", poly([-32, -8], [32, -8], [6, -62])); disc(g, 0, 11, 6, "#ff9d86"); }],
  chest: [0, 14, g => { shape(g, "#9a5a28", slab(-44, -8, 88, 48, 6)); shape(g, "#c07a38", g => { g.moveTo(-44, -8); g.quadraticCurveTo(-44, -42, 0, -42); g.quadraticCurveTo(44, -42, 44, -8); g.closePath(); }); for (const x of [-34, 26]) shape(g, "#ffd45e", slab(x, -36, 9, 76, 2), null); shape(g, "#ffd45e", slab(-10, -16, 20, 16, 4)); }],
  pig: [-10, -4, g => { shape(g, "#ff9fb8", oval(4, 6, 46, 34)); shape(g, "#ff86a6", poly([-34, -22], [-26, -46], [-12, -28])); shape(g, "#ff86a6", poly([12, -26], [28, -44], [30, -18])); shape(g, "#ff7a9c", oval(-14, 14, 15, 11)); disc(g, -19, 14, 3, INK); disc(g, -9, 14, 3, INK); pen(g, "#ff86a6", 5, [48, 0], [56, -8], [50, -14], [58, -20]); }],
  piano: [0, -14, g => { shape(g, "#3a2f5c", slab(-46, -44, 92, 82, 6)); shape(g, "#5a4a88", slab(-46, -48, 92, 12, 5)); shape(g, "#fff", slab(-50, 8, 100, 16, 2)); for (let i = 0; i < 8; i++) { pen(g, INK, 1.6, [-38 + i * 12, 8], [-38 + i * 12, 24]); if (i % 4 !== 2) { g.fillStyle = INK; g.fillRect(-41 + i * 12, 8, 6, 9); } } }],
  cow: [-8, -10, g => { shape(g, "#fff", oval(4, 4, 46, 34)); for (const [x, y, a, b] of [[26, -6, 15, 12], [-22, 22, 11, 8], [22, 24, 9, 6]]) shape(g, "#3a2f48", oval(x, y, a, b), null); shape(g, "#ffb8c0", oval(-10, 14, 20, 12)); disc(g, -17, 13, 3, INK); disc(g, -3, 13, 3, INK); shape(g, "#ffe6b0", poly([-34, -22], [-46, -46], [-22, -30])); shape(g, "#ffe6b0", poly([14, -28], [34, -46], [28, -20])); }],
  carriage: [0, -6, g => { shape(g, "#ff9438", oval(0, -4, 46, 36)); for (const a of [16, 32]) shape(g, "#00000000", oval(0, -4, a, 36), "#c8601c", 3); shape(g, "#5fd46a", slab(-6, -54, 12, 16, 3)); for (const x of [-26, 26]) { shape(g, "#ffd45e", oval(x, 34, 17, 17)); disc(g, x, 34, 9, "#5a3a10"); pen(g, "#ffd45e", 3, [x - 14, 34], [x + 14, 34]); pen(g, "#ffd45e", 3, [x, 20], [x, 48]); } }],
  hippo: [-8, -14, g => { shape(g, "#9a8fd0", oval(8, 6, 46, 34)); shape(g, "#b0a4e4", oval(-16, 14, 32, 20)); disc(g, -28, 6, 3.5, INK); disc(g, -10, 6, 3.5, INK); shape(g, "#fff", slab(-30, 28, 8, 9, 2)); shape(g, "#fff", slab(-10, 28, 8, 9, 2)); for (const x of [-26, 14]) shape(g, "#9a8fd0", oval(x, -30, 8, 9)); }],
  mammoth: [-10, -14, g => { shape(g, "#a8623a", g => { g.moveTo(-40, 34); g.quadraticCurveTo(-52, -44, 0, -46); g.quadraticCurveTo(54, -42, 50, 34); for (let i = 0; i < 6; i++) g.lineTo(50 - (i + .5) * 15, i % 2 ? 40 : 26); g.closePath(); }); shape(g, "#8a4c2a", oval(24, -12, 16, 20)); pen(g, INK, 19, [-22, 2], [-30, 26], [-22, 42]); pen(g, "#a8623a", 13, [-22, 2], [-30, 26], [-22, 42]); g.lineCap = "round"; for (const s of [-1, 1]) { g.beginPath(); g.arc(-22 + s * 16, 8, 24, .3, 2.2); g.strokeStyle = INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = "#fff6dc"; g.lineWidth = 6; g.stroke(); } }],
  cottage: [0, 10, g => { shape(g, "#fff0d0", slab(-38, -10, 76, 50, 3)); shape(g, "#e0563c", slab(18, -52, 13, 26, 2)); shape(g, "#d8583e", poly([-52, -6], [0, -52], [52, -6])); for (const x of [-30, 14]) shape(g, "#ffd45e", slab(x, 0, 16, 15, 2), INK, 3); shape(g, "#7a4a2c", slab(-8, 20, 17, 20, 3)); }],
  whale: [-14, 0, g => { shape(g, "#4a9ae0", g => { g.moveTo(-50, 8); g.quadraticCurveTo(-46, -36, 0, -34); g.quadraticCurveTo(34, -32, 40, -6); g.lineTo(38, -30); g.lineTo(60, -40); g.lineTo(56, 0); g.quadraticCurveTo(44, 40, -4, 38); g.quadraticCurveTo(-48, 36, -50, 8); }); shape(g, "#d8f0ff", g => { g.moveTo(-49, 14); g.quadraticCurveTo(-6, 26, 34, 18); g.quadraticCurveTo(20, 38, -4, 37); g.quadraticCurveTo(-44, 36, -49, 14); }, null); pen(g, "#bfe8ff", 5, [-14, -36], [-16, -50], [-28, -54]); pen(g, "#bfe8ff", 5, [-14, -36], [-12, -50], [0, -54]); }],
  church: [0, 16, g => { shape(g, "#d8d4ea", slab(-16, -4, 62, 44, 2)); shape(g, "#6a5aa8", poly([-20, -2], [14, -26], [50, -2])); shape(g, "#ece8f8", slab(-44, -22, 34, 62, 2)); shape(g, "#6a5aa8", poly([-50, -20], [-27, -64], [-4, -20])); disc(g, -27, -8, 8, "#ffd45e"); for (const x of [2, 26]) shape(g, "#ffb0d8", g => { g.moveTo(x, 34); g.lineTo(x, 16); g.arc(x + 6, 16, 6, Math.PI, 0); g.lineTo(x + 12, 34); g.closePath(); }, INK, 3); }],
  ship: [0, 24, g => { pen(g, "#6a4020", 6, [0, 14], [0, -58]); shape(g, "#2c2540", g => { g.moveTo(-34, -44); g.quadraticCurveTo(0, -30, 34, -44); g.lineTo(30, -2); g.quadraticCurveTo(0, 10, -30, -2); g.closePath(); }); disc(g, 0, -22, 9, "#fff"); disc(g, -3, -23, 2.5, INK); disc(g, 4, -23, 2.5, INK); shape(g, "#a8602c", g => { g.moveTo(-54, 2); g.lineTo(-40, 12); g.lineTo(42, 12); g.lineTo(56, -4); g.quadraticCurveTo(48, 44, 0, 44); g.quadraticCurveTo(-44, 42, -54, 2); }); }],
  castle: [0, 14, g => { const tower = (x, y, w, c) => { shape(g, "#c8c4dc", slab(x, y, w, 42 - y, 1)); shape(g, c, poly([x - 5, y], [x + w / 2, y - 26], [x + w + 5, y])); }; shape(g, "#b8b4d0", slab(-36, -8, 72, 50, 1)); tower(-50, -12, 22, "#ff6a8a"); tower(28, -12, 22, "#ff6a8a"); tower(-13, -28, 26, "#ffb040"); shape(g, "#4a3050", g => { g.moveTo(-10, 42); g.lineTo(-10, 32); g.arc(0, 32, 10, Math.PI, 0); g.lineTo(10, 42); g.closePath(); }, INK, 3); }],
  dragon: [-12, -20, g => { shape(g, "#2f9a58", poly([6, -6], [30, -58], [58, -36], [48, -14], [56, 4], [20, 12])); shape(g, "#4fd07a", oval(8, 16, 40, 27)); shape(g, "#4fd07a", oval(-16, -14, 29, 24)); shape(g, "#9af0a8", oval(-26, -4, 18, 11)); disc(g, -33, -7, 2.6, INK); disc(g, -23, -7, 2.6, INK); shape(g, "#ffe6b0", poly([-26, -34], [-30, -56], [-14, -38])); shape(g, "#ffe6b0", poly([-4, -36], [8, -54], [8, -28])); shape(g, "#4fd07a", poly([40, 26], [66, 40], [62, 18], [44, 12])); }],
  volcano: [0, 10, g => { shape(g, "#7a4a5c", poly([-56, 42], [-18, -30], [18, -30], [56, 42])); shape(g, "#ff7a30", g => { g.moveTo(-20, -30); g.quadraticCurveTo(0, -20, 20, -30); g.lineTo(28, -8); g.lineTo(18, -14); g.lineTo(10, 6); g.lineTo(0, -12); g.lineTo(-12, 0); g.lineTo(-16, -14); g.lineTo(-26, -8); g.closePath(); }); for (const [x, y, r] of [[-6, -42, 10], [10, -48, 12], [0, -58, 9]]) disc(g, x, y, r, "#ffb84a"); }],
  moon: [0, 0, g => { shape(g, "#fff2c0", oval(0, 0, 50, 50)); for (const [x, y, r] of [[-28, -24, 9], [28, 18, 11], [-14, 34, 7], [30, -22, 6]]) disc(g, x, y, r, "#e6d08a"); }],
};
function thing(g, tier, x, y, r, { turn = 0, look = [0, 0], shut = false, squash = 0 } = {}) {
  const [ex, ey, paint] = LOOKS[THINGS[tier].id]; g.save(); g.translate(x, y); g.rotate(turn); g.scale(r / 50 * (1 + squash), r / 50 * (1 - squash)); paint(g); eyes(g, ex, ey, 34, look[0], look[1], { shut }); g.restore();
}
function legs(g, x, base, r, t, run) { for (const q of [-1, 1]) { const k = run ? Math.sin(t * 26 + q * 1.57) : 0; line(g, [{ x: x + q * r * .34, y: base - r * .42 }, { x: x + q * r * .34 + k * r * .3, y: base - r * .1 - Math.max(0, k) * r * .16 }, { x: x + q * r * .34 + k * r * .3 - r * .2, y: base - r * .06 - Math.max(0, k) * r * .16 }], INK, Math.max(2, r * .15)); } }

// The old gardener, facing the root, leaning back on it.
function gardener(g, x, base, r, turn, shut, color = "#e8564a") {
  g.save(); g.translate(x, base); g.rotate(turn); g.scale(r / 50, r / 50);
  pen(g, INK, 13, [-14, -28], [-18, -4], [-28, -3]); pen(g, INK, 13, [14, -28], [20, -4], [10, -3]);
  shape(g, "#3f6fd0", oval(0, -50, 30, 30)); shape(g, "#ffd2ae", oval(-4, -92, 25, 24)); shape(g, "#fff", oval(-10, -80, 21, 12)); disc(g, -18, -90, 7, "#ff9d86");
  shape(g, "#f0c860", oval(-2, -110, 38, 8)); shape(g, "#f0c860", g => { g.moveTo(-22, -112); g.quadraticCurveTo(-20, -138, 0, -138); g.quadraticCurveTo(18, -138, 20, -112); g.closePath(); }); shape(g, color, slab(-22, -118, 42, 7, 2), null);
  eyes(g, -8, -98, 30, -.8, .4, { shut }); g.restore();
}
// The four jobs, each drawn the same wherever it appears: over a head it says who can, in the
// ground it says what is needed.
export const JOBS = {
  pull: { tint: "#ff8a70", art: g => { shape(g, "#fff", poly([-13, 30], [13, 30], [13, -2], [32, -2], [0, -36], [-32, -2], [-13, -2]), null); } },
  stone: { tint: "#a8b8dc", art: g => { shape(g, "#dfe8ff", poly([-32, 22], [-26, -14], [-4, -30], [24, -18], [34, 22]), INK, 5); pen(g, INK, 6, [2, -28], [-6, -6], [8, 4], [0, 22]); } },
  nest: { tint: "#ffc83c", art: g => { for (const q of [-1, 1]) shape(g, "#ffffffd0", oval(q * 13, -20, 10, 17, q * .5), INK, 4); shape(g, "#ffd428", oval(0, 8, 30, 21), INK, 5); for (const x of [-9, 9]) pen(g, INK, 7, [x, -8], [x, 24]); } },
  eyes: { tint: "#b8f05a", art: g => { for (const q of [-1, 1]) { shape(g, "#e4ff7a", oval(q * 17, 0, 14, 17), null); shape(g, INK, oval(q * 17, 0, 4.5, 13), null); } } },
};
function badge(g, job, x, y, r) { const { tint, art } = JOBS[job]; disc(g, x, y, r + 1.5, INK); disc(g, x, y, r, job === "eyes" ? "#1c2416" : job === "pull" ? "#e0503c" : job === "stone" ? "#4a5878" : "#7a4c10"); ring(g, x, y, r, tint, Math.max(1.4, r * .14)); g.save(); g.translate(x, y); g.scale(r / 50, r / 50); art(g); g.restore(); }
// Where everybody stands: the newest at the back, the gardener in front. Heavier is bigger.
const tall = tier => 33 + tier * 1.25;
function stand(line) {
  const list = [], n = line.length; let x = HOLE + 24, was = 0;
  for (let i = 0; i <= n; i++) { const r = Math.max(i ? 11 : 13, (i ? tall(line[i - 1]) : 27) * Math.pow(.82, n - i)); x += i ? (was + r) * .8 : r * .5; was = r; list.push({ x, r }); }
  const over = x + was - 392; if (over > 0) { const k = (392 - was - HOLE - 24) / (x - HOLE - 24); for (const q of list) q.x = HOLE + 24 + (q.x - HOLE - 24) * k; }
  return list;
}
const ease = t => 1 - (1 - t) * (1 - t) * (1 - t), clock = s => s.t + s.since, FLY = .42;
function crowd(g, s) {
  const n = s.line.length, now = clock(s), age = now - s.popAt, to = stand(s.line), P = s.over && !s.won ? 0 : s.P, at = [];
  const shake = P * Math.sin(s.real * 60) * .012 * (1 + (s.stuck ? 2 : 0)), shy = clamp((now - (s.fell?.at ?? -9)) / .25, 0, 1);
  for (let i = n; i >= 0; i--) {
    const { x, r } = to[i], late = age - i * .025;
    // When it comes free they all go over on their backs, and scramble up again.
    const fell = n && late > 0 && late < .62 ? Math.sin(late / .62 * Math.PI) * 1.05 : 0, turn = P * .4 + shake + fell, slip = P * 5 + fell * r * .4 + (1 - shy) * 9; at[i] = { x: x + slip, r };
    if (!i) { gardener(g, x + slip, SOIL + 2, r, turn, P > .75 || s.stuck); continue; }
    if (i === n && age < FLY || s.did && s.did.tier === s.line[i - 1] && now - s.did.at < .5) continue;
    const hop = fell * r * .3, y = SOIL + 2 - r * 1.2 - hop; legs(g, x + slip, SOIL + 2 - hop, r, s.real, false); thing(g, s.line[i - 1], x + slip, y, r, { turn, look: [-1, .3], shut: P > .8 || fell > .3, squash: P * .06 });
  }
  for (let i = 1; i <= n; i++) if (i < n || age > FLY) line(g, [{ x: at[i].x - at[i].r * .5, y: SOIL - at[i].r }, { x: at[i - 1].x + at[i - 1].r * .4, y: SOIL - at[i - 1].r * .9 }], INK, Math.max(2, at[i].r * .13));
  // What each can do, over its head. The one needed next bounces.
  const T = s.thing, p = T.paths[T.at], want = p?.list.find(f => !f.gone && f.q <= T.d + 2)?.kind, up = want ? answer(s, want) : -1;
  for (let i = 1; i <= n; i++) if (i < n || age > FLY) { const on = up === i - 1; if (s.tired.includes(s.line[i - 1])) continue; badge(g, THINGS[s.line[i - 1]].job, at[i].x + 2, SOIL - at[i].r * 2.3 - 11 - (on ? Math.abs(Math.sin(s.real * 9)) * 7 : 0), on ? 15 : 12); }
  return at[0];
}
// A line that was kept runs off cheering. One that lost its grip goes back down the hole.
function parting(g, s) {
  const now = clock(s), e = s.gone, age = e ? now - e.at : 9; if (age < 1.3 && e.kept) { const spots = stand(e.line); e.line.forEach((tier, j) => { const p = spots[j + 1], r = p.r, t = Math.max(0, age - (e.line.length - j) * .03), x = p.x + t * t * 520 + t * 60; if (x < 470) { const hop = Math.abs(Math.sin(t * 13 + j)) * r * .7; legs(g, x, SOIL + 2 - hop, r, s.real, true); thing(g, tier, x, SOIL + 2 - r * 1.2 - hop, r, { turn: .15, look: [1, 0] }); } }); }
}
// These two happen in front of the ground: somebody running down the root to do a job, and somebody falling.
function trips(g, s) {
  const now = clock(s), d = s.did, a = d ? now - d.at : 9, f = s.fell, b = f ? now - f.at : 9;
  if (a < .6) { const u = clamp(a / .2, 0, 1), y = mix(SOIL - 30, d.y, u), x = place({ side: d.side }, Math.max(0, y - SOIL)), r = 30 + Math.sin(clamp(a / .45, 0, 1) * Math.PI) * 22; g.globalAlpha = a > .42 ? (.6 - a) / .18 : 1; glow(g, x, y, r * 2, JOBS[d.job].tint, .7); thing(g, d.tier, x, y, r, { turn: Math.sin(a * 26) * .35, look: [0, 1] }); g.globalAlpha = 1; }
  if (b < .95) { const u = clamp(b / .34, 0, 1), x = mix(330, HOLE, u * u), y = u < 1 ? SOIL - 40 - Math.sin(u * Math.PI) * 60 : SOIL - 40 + (b - .34) * (b - .34) * 1500, r = 34 * (1 - clamp((b - .34) * 1.1, 0, .6)); g.globalAlpha = clamp((.95 - b) * 5, 0, 1); thing(g, f.tier, x, y, r, { turn: -b * 9, look: [0, -1] }); g.globalAlpha = 1; }
}
// A root on its way down, bending to one side.
function cord(g, p, a, b, color, wide, wob = 0) {
  const n = Math.max(2, Math.ceil((b - a) / 12)); g.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n, q = mix(a, b, u); g[i ? "lineTo" : "moveTo"](place(p, q) + Math.sin(u * Math.PI * 3) * wob, SOIL + q); }
  g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#0c0a18"; g.lineWidth = wide + 4; g.stroke(); g.strokeStyle = color; g.lineWidth = wide; g.stroke();
}
function danger(g, s, p, f, on) {
  const T = s.thing, x = place(p, f.q), y = SOIL + f.q, near = on && T.loose >= 1 && T.d - f.q < 90 && T.d > f.q - BAND;
  if (f.kind === "stone") {
    const burst = strong(s); if (f.gone) { for (const q of [-1, 1]) shape(g, "#5a6684", poly([x + q * 34, y + 6], [x + q * 40, y - 12], [x + q * 62, y - 9], [x + q * 60, y + 8]), INK, 3); return; }
    if (burst) glow(g, x, y - 4, 70, "#ffd45e", on ? .55 : .3);
    shape(g, burst ? "#e8d49a" : "#93a0c4", poly([x - 56, y + 9], [x - 50, y - 13], [x - 20, y - 20], [x + 16, y - 17], [x + 48, y - 14], [x + 57, y + 8], [x + 10, y + 13]), INK, 3.5); pen(g, "#ffffff80", 3, [x - 44, y - 10], [x - 18, y - 15], [x + 14, y - 12]);
    if (burst || f.crack > .02) { const w = burst ? 26 : 8 + f.crack * 40; pen(g, INK, 3, [x, y - 16], [x - 5, y - 4], [x + 6, y + 2], [x, y + 11]); for (const q of [-1, 1]) pen(g, INK, 3, [x, y - 3], [x + q * w * .6, y + 4], [x + q * w, y - 8]); }
    return;
  }
  if (f.gone) return;
  if (f.kind === "nest") {
    const wake = near && s.v > QUIET, j = wake || f.mad ? Math.sin(s.real * 70) * 2.5 : 0, c = wake ? "#ff5a38" : "#ffb83c"; glow(g, x, y, 62, c, wake ? .8 : .35); if (near) { ring(g, x, y, 30 + f.mad * 14, c, 3); }
    for (let k = -2; k <= 2; k++) shape(g, k % 2 ? "#f0b04a" : "#d88a2c", oval(x + j, y + k * 9, 27 - Math.abs(k) * 5, 7), INK, 2.5); disc(g, x + j, y + 5, 6, INK);
    for (let k = 0; k < (wake ? 7 : 3); k++) { const a = s.real * (wake ? 9 : 2.4) + k * 2.1, q = 34 + k % 3 * 7, wx = x + Math.cos(a) * q, wy = y + Math.sin(a * 1.3) * q * .6; g.globalAlpha = .6; disc(g, wx - 1, wy - 4, 3.5, "#fff"); g.globalAlpha = 1; disc(g, wx, wy, 3.6, "#ffd428"); disc(g, wx + 1, wy, 1.6, INK); }
    return;
  }
  const blink = Math.sin(s.real * 1.9 + f.q) > .96; shape(g, "#05030a", oval(x, y, 36, 17), "#3a4a20", 3); glow(g, x, y, 46, "#c8ff5a", .3); for (const q of [-1, 1]) { shape(g, "#d8ff70", oval(x + q * 13, y, 8, blink ? 1.5 : 9), null); if (!blink) shape(g, INK, oval(x + q * 13, y - 1, 2.4, 7), null); }
}
// What is coming up is caked in earth, and the earth falls off as it rises.
function clod(g, s, p, on) {
  const T = s.thing, d = on ? T.d : T.deep, fresh = clamp((clock(s) - Math.max(s.popAt, s.gotAt) - .1) / .3, 0, 1), r = p.R * (.4 + .6 * ease(fresh)), j = on && (s.stuck || T.loose < 1) ? Math.sin(s.real * 75) * s.P * (1.5 + T.loose * 3) : 0, y = SOIL + d + p.R, x = place(p, d + p.R) + j, left = clamp(d / T.deep, 0, 1);
  glow(g, x, y, r * 2, JOBS[THINGS[p.tier].job].tint, on ? .4 : .22);
  if (T.end) { const h = heave(T); g.save(); g.translate(x, y); g.scale(1, -1); gardener(g, 0, -r, r * .8, [Math.sin(s.real * 3) * .06, -.5, .6 + Math.sin(s.real * 50) * .05][h], h > 0, "#4ab0ff"); g.restore(); return; }
  thing(g, p.tier, x, y, r, { turn: on ? Math.sin(s.real * 2) * .05 : 0, shut: !on, look: [0, -1], squash: on ? clamp(-s.v / 1600, -.12, 0) : 0 });
  const [a, , c] = GROUND[s.stage - 1];
  for (let k = 0; k < 14; k++) { if (k / 14 > left) continue; const q = k * 2.39996, e = r * (.8 + k % 3 * .16); disc(g, x + Math.cos(q) * e, y + Math.sin(q) * e, r * (.13 + (k * 5 % 7) * .02), k % 3 ? a : c); }
  if (T.loose < 1 || !on) { const by = y + r + 13; const idle = T.paths.length > 1 && spare(s, p), was = g.globalAlpha; if (idle) g.globalAlpha = was * .35; badge(g, THINGS[p.tier].job, x, by + 5, 15); g.globalAlpha = was; if (T.paths.length > 1 && (idle || s.stage < 4)) text(g, idle ? "have one" : DOES[THINGS[p.tier].job], x, by + 30, 13, idle ? "#ffb0a0" : "#fff6d0", "center", 800); }
}
const DOES = { pull: "pulls hard", stone: "kicks stones", nest: "eats wasps", eyes: "scares eyes" };
// One number for both sides, a gold x3 on whatever the line could beat, and what comes next.
function prize(g, s) {
  const T = s.thing; if (T.end || T.loose >= 1) return; const str = "+" + fmt(T.pay), size = Math.min(26, 150 / str.length);
  if (T.paths.length > 1) { text(g, str, 171, SOIL + T.deep + 12, size + .5, "#0c0820", "center", 900); text(g, str, 170, SOIL + T.deep + 10, size, "#fff6d0", "center", 900); }
  else if (T.paths.length && T.k) text(g, str, 292, SOIL + T.deep, size, "#fff6d0", "center", 900);
  const row = [...new Set(s.rows[T.k + 1] ?? [])], y = SOIL + T.deep;
  if (T.paths.length > 1 && row.length) { text(g, "NEXT", 170, y + 36, 13, "#ffffffb0", "center", 850); row.forEach((kind, i) => badge(g, kind, 170 + (i * 2 - row.length + 1) * 17, y + 59, 14)); text(g, "+" + fmt(worth(s.stage, T.k + 1)), 170, y + 84, 14, "#ffffffc0", "center", 850); }
  for (const p of T.paths) if (beats(s, p)) { const f = p.list.find(q => !q.gone), x = place(p, f.q), y = SOIL + f.q + 1, on = 1 + .08 * Math.sin(s.real * 7); g.save(); g.translate(x, y); g.scale(on, on); g.font = "900 27px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = "#0c0820"; g.strokeText("x" + s.k.match, 0, 0); g.fillStyle = "#ffe05a"; g.fillText("x" + s.k.match, 0, 0); g.restore(); }
}
function stalker(g, s) {
  const T = s.thing; if (T.end) return; const p = T.paths[T.at] ?? { side: 0, R: 40 }, y = SOIL + T.d + p.R * 2 + s.gap + 14, close = clamp(1 - s.gap / 90, 0, 1), blink = Math.sin(s.real * 1.7) > .97, x = place(p, 200) + Math.sin(s.real * 1.3) * 8 * (1 - close), r = 13 + close * 7; if (y > 790) return;
  glow(g, x, y + 8, 70 + close * 50, close > .5 ? "#ff5a30" : "#c8ff5a", .25 + close * .5);
  g.beginPath(); g.moveTo(x - 60, 780); g.quadraticCurveTo(x - 58, y - 26, x, y - 28); g.quadraticCurveTo(x + 58, y - 26, x + 60, 780); g.closePath(); g.fillStyle = "#05030a"; g.fill();
  for (const q of [-1, 1]) { g.save(); g.translate(x + q * 21, y); g.rotate(q * -.25); if (blink) line(g, [{ x: -r, y: 0 }, { x: r, y: 0 }], "#d8ff70", 3); else { shape(g, close > .5 ? "#ffd040" : "#d8ff70", oval(0, 0, r, r * .72), null); shape(g, INK, oval(0, -2 - close * 2, 3.4, r * .6), null); } g.restore(); }
  if (close > .3) for (let k = -3; k <= 3; k++) shape(g, "#fff", poly([x + k * 11 - 5, y + 20], [x + k * 11, y + 20 + 13 * close], [x + k * 11 + 5, y + 20]), null);
}
function board(g, s) {
  const pot = s.pot, now = clock(s), up = clamp((now - s.popAt) / .4, 0, 1), show = pot > s.shown && up < 1 ? mix(s.shown, pot, ease(up)) : pot;
  // The goal is a cart to fill: what is in it, and in pale what this line would add.
  if (s.goal) {
    const got = clamp(s.got / s.goal, 0, 1), will = clamp((s.got + pot) / s.goal, 0, 1), full = will >= 1, beat = .5 + .5 * Math.sin(s.real * 8);
    box(g, 22, 100, 356, 13, 6.5, "#00000070"); if (will > .01) { g.globalAlpha = full ? .6 + .4 * beat : .45; box(g, 22, 100, Math.max(13, 356 * will), 13, 6.5, full ? "#fff0a0" : "#ffd45e"); g.globalAlpha = 1; } if (got > .01) box(g, 22, 100, Math.max(13, 356 * got), 13, 6.5, "#7be36a");
    if (full && (s.stage < 2 || s.done)) {} else if (full) { const n = rootsFor(s.got + pot, s.goal); let next = s.goal; for (let k = 0; k <= n; k++) next *= MORE; box(g, 22, 100, Math.max(13, 356 * clamp((s.got + pot - next / MORE) / (next - next / MORE), 0, 1)), 13, 6.5, "#ff8fb0"); text(g, "+" + (n + 1) + (n ? " roots at " : " root at ") + fmt(next), 378, 126, 14, "#ffc0d0", "right", 800); } else text(g, fmt(s.goal) + " kg", 378, 126, 14, "#ffffffc0", "right", 800);
  } else { const h = heave(s.thing); text(g, s.thing.end ? ["PULL!", "EASE OFF...", "HE PULLS BACK!"][h] : "Somebody has hold of the other end", 200, 110, s.thing.end ? 22 : 16, ["#cfe8ff", "#ffd060", "#ff8a70"][h], "center", 900); }
  if (show > 0) { const w = 1 + .28 * Math.sin(clamp((now - s.popAt) / .3, 0, 1) * Math.PI); g.save(); g.translate(200, 146); const size = Math.min(56, 34 + s.line.length * 5); g.scale(w, w); text(g, fmt(show), 2, 3, size, "#0008", "center", 900); text(g, fmt(show), 0, 0, size, "#fff6d0", "center", 900); g.restore(); }
  const b = s.big, age = b ? (now - b.at) * (b.sub ? .7 : 1) : 9;
  if (age < 1.05) { const p = age < .1 ? .6 + age * 5 : age < .18 ? 1.1 - (age - .1) : 1; g.save(); g.globalAlpha = age > .8 ? (1.05 - age) / .25 : 1; g.translate(200, 192); g.scale(p, p); g.font = "900 " + b.size + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = "#0c0820e0"; const wide = g.measureText(b.str).width; if (wide > 370) g.scale(370 / wide, 370 / wide); g.strokeText(b.str, 0, 0); g.fillStyle = b.color; g.fillText(b.str, 0, 0); if (b.sub) { g.lineWidth = 5; g.font = "800 16px ui-rounded, system-ui, sans-serif"; g.strokeText(b.sub, 0, 25); g.fillStyle = "#ffe9a0"; g.fillText(b.sub, 0, 25); } g.restore(); }
}
function button(g, s) {
  if (!s.pot || !s.goal || s.done || s.over || s.home > 0) return; const full = s.got + s.pot >= s.goal, beat = .5 + .5 * Math.sin(s.real * 8), { x, y, w, h } = KEEP, on = s.onKeep ? .94 : full ? 1 + beat * .03 : 1;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(on, on); if (full) glow(g, 0, 0, 110, "#ffd45e", .3 + .3 * beat); box(g, -w / 2, -h / 2, w, h, 22, full ? "#ffd45e" : "#27405a"); g.strokeStyle = full ? "#fff6c8" : "#8fc4e8"; g.lineWidth = 2.5; g.stroke();
  text(g, "KEEP", 0, -9, 26, full ? "#3a2408" : "#fff", "center", 900); text(g, full ? "fills it!" : "bank " + fmt(s.pot) + " kg", 0, 17, 14, full ? "#3a2408" : "#bfe0f4", "center", 800); g.restore();
}
function ghost(g, s, ways) { const u = s.real * .8 % 1, k = ease(clamp(u * 1.6, 0, 1)); for (const w of ways) { const x = 215 + w * 70 * k, y = 575 + (w ? 80 : 115) * k; g.globalAlpha = clamp(4 - u * 4, 0, 1); line(g, [{ x: 215, y: 575 }, { x, y }], "#ffffff70", 8); disc(g, x, y, 21, "#ffffffd0"); } g.globalAlpha = 1; }
function lesson(g, s) {
  if (s.stage > 3 || s.over || s.done || s.home > 0) return; const T = s.thing, p = T.paths[T.at], f = p?.list.find(q => !q.gone && q.q <= T.d + 2 && T.d - q.q < 110), idle = !s.touch || s.P < .1, say = (str, c) => { box(g, 146, 700, 244, 34, 17, "#0b0714d0"); text(g, str, 268, 717, 15, c); };
  if (s.stage === 1 && !T.k && idle && !T.tugged && T.paths.length < 2) { ghost(g, s, [0]); text(g, "PULL", 215, 542, 30, "#fff", "center", 900); }
  else if (T.paths.length > 1 && idle && s.stage < 3 && T.loose < 1 && s.slack <= 0) { ghost(g, s, [-1, 1]); if (s.stage === 1) say(T.paths.some(q => beats(s, q)) ? "x" + s.k.match + " where they can help" : "Who do you want in the line?", "#fff"); }
  else if (s.stage === 2 && s.got + s.pot >= s.goal && s.pot) say("KEEP them, or pull once more", "#ffe68a");
  else if (s.stage < 3 && s.touch && !T.tugged && s.P > .02 && s.P < .4 && f?.kind !== "nest" && !s.stuck && !s.anchor && s.slack <= 0) say("Pull further", "#fff");
  else if (f && T.loose >= 1 && answer(s, f.kind) < 0) { if (f.kind === "nest") say("Wasps: go past slowly", "#ffc85a"); else if (f.kind === "stone" && s.stuck) say("Tug, tug, tug!", "#dfe8ff"); }
  else if (!T.end && s.gap < 110) say("It climbs after you. Hurry!", "#ffd45e");
}
function paint(g, s) {
  const T = s.thing, open = !s.done && s.home <= 0; sky(g, s); const front = crowd(g, s); parting(g, s); g.drawImage(ground(s.stage), -20, SOIL, 440, 480);
  const cur = T.paths[T.at], hot = ["#7ff0c8", "#c8f59a", "#ffe070", "#ff9a40"][Math.min(3, Math.floor(s.load * 3.6))];
  if (open) {
    stalker(g, s);
    for (const p of T.paths) if (p !== cur) { const dim = cur ? T.loose >= 1 ? .22 : .55 : 1; g.globalAlpha = dim; cord(g, p, 0, T.deep + p.R, "#4f9a88", 5); for (const f of p.list) danger(g, s, p, f, false); g.globalAlpha = dim; clod(g, s, p, false); g.globalAlpha = 1; }
    if (cur) { const p = cur; g.globalAlpha = .5; g.fillStyle = "#05030a"; g.beginPath(); for (let q = T.d; q < 480; q += 40) { const r = p.R * .8; g.moveTo(place(p, q) + r, SOIL + q + p.R); g.arc(place(p, q), SOIL + q + p.R, r, 0, TAU); } g.fill(); g.globalAlpha = 1; for (const f of p.list) if (f.kind !== "nest") danger(g, s, p, f, true); cord(g, p, 0, T.d + 6, hot, 7, s.slack > 0 ? 8 * s.slack : s.stuck ? Math.sin(s.real * 80) * 2 : 0); for (const f of p.list) if (f.kind === "nest") danger(g, s, p, f, true); }
    const hx = front.x - front.r * .55, hy = SOIL - front.r * 1.15, pts = [{ x: HOLE, y: SOIL }, { x: mix(HOLE, hx, .35), y: mix(SOIL, hy, .75) }, { x: hx, y: hy }]; line(g, pts, "#0c0a18", 10); line(g, pts, cur ? hot : "#4f9a88", 6);
    if (cur) clod(g, s, cur, true); prize(g, s);
  }
  // The lawn swells before it bursts.
  const swell = cur && open ? clamp(1 - T.d / 46, 0, 1) * (s.slack > 0 ? 0 : 1) : 0;
  g.fillStyle = "#2f8a52"; g.beginPath(); g.moveTo(-20, SOIL + 7); g.lineTo(-20, SOIL - 1); g.lineTo(HOLE - 80, SOIL - 1); g.quadraticCurveTo(HOLE, SOIL - 1 - swell * 46, HOLE + 80, SOIL - 1); g.lineTo(420, SOIL - 1); g.lineTo(420, SOIL + 7); g.lineTo(HOLE + 70, SOIL + 7); g.quadraticCurveTo(HOLE, SOIL + 7 - swell * 40, HOLE - 70, SOIL + 7); g.closePath(); g.fill();
  g.beginPath(); for (let x = 2; x < 400; x += 7) { const lift = Math.abs(x - HOLE) < 80 ? swell * 23 * Math.cos((x - HOLE) / 80 * 1.57) : 0; g.moveTo(x, SOIL - lift); g.lineTo(x + Math.sin(x + s.real * 1.4) * 2.4, SOIL - 6 - x % 5 - lift); } g.strokeStyle = "#58c878"; g.lineWidth = 2; g.stroke();
  trips(g, s);
  // What has just come up flies over everybody and lands at the back, huge for a moment.
  const age = clock(s) - s.popAt;
  if (age < FLY && !s.done && (s.line.length || s.won)) { const u = age / FLY, to = s.won ? { x: 300, r: 40 } : stand(s.line).at(-1), R = s.won ? 60 : tall(s.line.at(-1)) + 16, x = mix(HOLE, to.x, u * u * (3 - 2 * u)), y = mix(SOIL - 10, SOIL - to.r * 1.2, u) - Math.sin(u * Math.PI) * 118, r = mix(R * 1.25, to.r, u * u); glow(g, x, y, r * 2, "#fff2c0", .5 * (1 - u)); if (s.won) gardener(g, x, y + r, r, u * TAU, false, "#4ab0ff"); else thing(g, s.line.at(-1), x, y, r, { turn: (1 - u) * -3, look: [0, -1] }); }
  board(g, s); button(g, s); lesson(g, s);
}
// The ground, painted once for each field and kept.
const GROUND = [["#33213a", "#1c1226", "#7a4f38"], ["#3b2420", "#1d1016", "#8a5a34"], ["#2a2b45", "#121428", "#5a628e"], ["#3a1f35", "#1a0c1c", "#a04a6a"], ["#1f3438", "#0b1a1f", "#3f8a80"], ["#41241a", "#1e0c0a", "#c8622c"], ["#25204a", "#0d0a22", "#7a62d8"], ["#3a2c12", "#171006", "#d8a83c"], ["#3a1420", "#150408", "#ff5a4a"], ["#1a2430", "#05080e", "#9fd8ff"]], sheets = new Map();
function ground(n) {
  let c = sheets.get(n); if (c) return c; c = document.createElement("canvas"); c.width = 800; c.height = 920; const g = c.getContext("2d"), [a, b, d] = GROUND[n - 1]; g.scale(2, 2);
  const f = g.createLinearGradient(0, 0, 0, 460); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, 400, 460);
  const r = q => { const v = Math.sin(q * 127.1 + n * 31.7) * 43758.5; return v - Math.floor(v); };
  for (let k = 0; k < 5; k++) { const y = 40 + k * 92; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 400; x += 20) g.lineTo(x, y + Math.sin(x * .02 + k * 2 + n) * 9 + Math.sin(x * .05 + k) * 4); g.lineTo(400, y + 34); g.lineTo(0, y + 34); g.closePath(); g.globalAlpha = .1; g.fillStyle = k % 2 ? "#000" : d; g.fill(); }
  for (let k = 0; k < 90; k++) { const x = r(k) * 400, y = 14 + r(k + 100) * 440, q = 1.5 + r(k + 200) * 5; g.globalAlpha = .12 + r(k + 300) * .2; g.beginPath(); g.ellipse(x, y, q * 1.5, q, r(k) * 3, 0, TAU); g.fillStyle = k % 3 ? d : "#000"; g.fill(); }
  // Bones, crystals and lost spoons.
  for (let k = 0; k < 7; k++) { const x = 235 + r(k + 40) * 150, y = 70 + k * 56, t = r(k + 7) * 3; g.save(); g.translate(x, y); g.rotate(t); g.globalAlpha = .3; if (k % 2) { g.strokeStyle = "#e8dcc8"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); for (const q of [-1, 1]) { disc(g, q * 10, -3, 3.4, "#e8dcc8"); disc(g, q * 10, 3, 3.4, "#e8dcc8"); } } else { g.fillStyle = d; g.beginPath(); g.moveTo(-6, 8); g.lineTo(-4, -8); g.lineTo(2, -13); g.lineTo(7, 8); g.closePath(); g.fill(); } g.restore(); }
  sheets.set(n, c); return c;
}
// Every field has its own evening, and everybody you have kept stands on the hill in it.
const EVENINGS = [["#0a1030", "#23307a", "#5a5aa8"], ["#140a34", "#4a2a78", "#b05a90"], ["#04182c", "#0e4a66", "#3a9a90"], ["#1c0a2c", "#6a2458", "#e07858"], ["#02101c", "#0c3a3c", "#4a9a5a"], ["#1c0808", "#6a2018", "#e8923a"], ["#0a0626", "#38228c", "#8a6af0"], ["#1a1204", "#5a4010", "#e8c050"], ["#02040c", "#0a1c30", "#3a78a8"]];
let heaven = null, seen = "";
function sky(g, s) {
  const key = s.stage + "." + s.farm.join();
  if (key !== seen) {
    seen = key; heaven ??= Object.assign(document.createElement("canvas"), { width: 800, height: 640 }); const c = heaven.getContext("2d"), f = c.createLinearGradient(0, 0, 0, 640), [a, b, d] = EVENINGS[s.stage - 1]; c.setTransform(1, 0, 0, 1, 0, 0); f.addColorStop(0, a); f.addColorStop(.55, b); f.addColorStop(1, d); c.fillStyle = f; c.fillRect(0, 0, 800, 640); c.scale(2, 2);
    for (let k = 0; k < 70; k++) { const v = Math.sin(k * 91.7) * 4375.5, u = Math.sin(k * 47.3) * 9137.1; c.globalAlpha = .3 + (k % 5) * .13; disc(c, (v - Math.floor(v)) * 400, (u - Math.floor(u)) * 210, k % 9 ? .9 : 1.7, "#fff"); }
    c.globalAlpha = 1; const mx = 346 - s.stage * 9, my = 150 + s.stage * 6; glow(c, mx, my, 80, "#fff0d0", .45); disc(c, mx, my, 18 + s.stage, "#fff4d8"); disc(c, mx + 8, my - 5, 16 + s.stage, b);
    const hill = (x, y, k) => y + Math.sin(x * k + y) * 14 + Math.sin(x * k * 2.3) * 6, dark = (y, k, alpha) => { c.beginPath(); c.moveTo(0, 320); for (let x = 0; x <= 400; x += 10) c.lineTo(x, hill(x, y, k)); c.lineTo(400, 320); c.closePath(); c.fillStyle = a; c.globalAlpha = alpha; c.fill(); c.globalAlpha = 1; };
    dark(252, .021, .55); s.farm.forEach((tier, i) => { const q = i * 7 % 16, x = q < 6 ? 14 + q * 22 : 212 + (q - 6) * 19, r = 8 + tier * .75; thing(c, tier, x, hill(x, 252, .021) - r * .7, r); }); dark(282, .034, .8);
  }
  g.fillStyle = EVENINGS[s.stage - 1][0]; g.fillRect(-260, -260, 920, 262); g.drawImage(heaven, -4, 0, 408, 320);
}
