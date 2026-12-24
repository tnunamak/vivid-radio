// A ball in an open glass jar, and a jar you build yourself. Let go and the jar is rubber:
// every piece the ball strikes gathers gold, and the ball grows livelier. Hold and it is lead:
// the next thing struck pours that gold in. Every piece has one face for each. Twelve jars,
// a goal for each, a few pours and a few strikes, and one new piece between jars.
import { Math } from "../kit/maths.mjs";
import { clamp, tenth, STEP, TAU, random } from "../kit/run.mjs";
import { disc, glow, line, ring, text, box } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const NERVE = 3, L = 34, R = 366, DEEP = 634, LOW = 566, BALL = 15, PR = 24, CRAWL = 140, POP = 560, JARS = 12, TOP = 176, CUT = 232;
const SLOPE = (() => { const dx = 200 - L, dy = DEEP - LOW, d = Math.hypot(dx, dy); return [{ x: L, y: LOW, nx: dy / d, ny: -dx / d }, { x: R, y: LOW, nx: -dy / d, ny: -dx / d }]; })();
// Where a piece can stand. The ball passes between any two of them.
export const SOCKETS = [[128, 282], [272, 282], [200, 356], [92, 412], [308, 412], [200, 476], [124, 532], [276, 532]];

export const PIECES = {
  // The table starts as eight of these. The rest take their places.
  bumper: { name: "Bumper", tint: "#ff6a78", line: "Double gold." },
  bell: { name: "Bell", tint: "#ffd45e", line: "+4 multiplier. Pour in: the next pot keeps up to +16." },
  pearl: { name: "Pearl", tint: "#f2eee4", line: "Grows by 6 every strike, and stays grown all run." },
  spring: { name: "Spring", tint: "#7be36a", line: "Flings the ball hard. Next strike is triple." },
  crown: { name: "Crown", tint: "#ffb020", line: "Pays big. Each crown makes ALL LIT worth 3 more." },
  lantern: { name: "Lantern", tint: "#ff8a5a", line: "Never goes out: one less to light. Pots start at +2." },
  boom: { name: "Boom", tint: "#ff5a7a", line: "Pour in: the whole table goes off. Once a jar.", late: true },
  crucible: { name: "Crucible", tint: "#ff9a3c", line: "Pour in: pot x3, once a jar.", late: true },
  mirror: { name: "Mirror", tint: "#a8d8ff", line: "Repeats the last piece. Pour in: half the pot stays.", late: true },
};
const LAWS = {
  twice: "Only four pours.",
  low: "The jar is cut low. Easy to fly out.",
  dregs: "A pour under a quarter of the goal is lost.",
  short: "Only 70 strikes.",
};
export const GOALS = [1000, 2000, 3500, 6000, 10000, 17000, 27000, 43000, 68000, 100000, 145000, 210000];
const BOSS = n => n % 3 === 0;
const rimOf = s => s.law === "low" || s.level >= 1 && s.jar % 2 === 0 ? CUT : TOP;

// How much a strike is worth for its speed. This is what rubber buys.
export const worthOf = v => clamp(Math.round((v - 180) / 140), 1, 8);
const topSpeed = streak => Math.min(1000, 730 + streak * 14);

// One tick of flight. The faint path ahead is this same function run on a copy.
export function fly(b, heavy, s, dt) {
  // Held in time, lead always stops short of the open top.
  if (heavy && b.vy < 0 && !s.late) { const room = b.y - (s.rim - BALL) - 4; b.vy = room > 0 ? Math.min(0, b.vy + Math.max(s.k.sink, b.vy * b.vy / (2 * room)) * dt) : 0; }
  // Held too late, the ball is already gone: lead weighs no more than rubber on the way out.
  else b.vy += (heavy && !(s.late && b.vy < 0) ? s.k.sink : s.k.gravity) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  let hit = null;
  const meet = (nx, ny, deep, what) => {
    b.x += nx * deep; b.y += ny * deep;
    const into = b.vx * nx + b.vy * ny; if (into >= 0) return;
    // A soft touch only rolls. A real one is a hit, and the hit decides what the ball becomes.
    if (into > -45 || hit) { b.vx -= into * nx; b.vy -= into * ny; return; }
    b.vx -= 2 * into * nx; b.vy -= 2 * into * ny;
    const was = Math.hypot(b.vx, b.vy);
    let now = heavy ? was * s.k.deaden : Math.min(topSpeed(s.streak), was * s.k.liven);
    b.vx *= now / was; b.vy *= now / was;
    const id = what >= 0 ? s.pegs[what].id : null;
    if (!heavy && id === "spring") { const side = SOCKETS[what][0] < 200 ? .42 : SOCKETS[what][0] > 200 ? -.42 : 0; now = Math.max(now, Math.min(topSpeed(s.streak), 920)); const d = Math.hypot(side, 1); b.vx = side / d * now; b.vy = -now / d; }
    hit = { x: b.x - nx * BALL, y: b.y - ny * BALL, nx, ny, v: now, was, what };
  };
  if (b.x < L + BALL) meet(1, 0, L + BALL - b.x, -1);
  if (b.x > R - BALL) meet(-1, 0, b.x - (R - BALL), -1);
  for (const q of SLOPE) { const d = (b.x - q.x) * q.nx + (b.y - q.y) * q.ny; if (d < BALL && (q.nx > 0 ? b.x < 204 : b.x > 196)) meet(q.nx, q.ny, BALL - d, -1); }
  for (let i = 0; i < 8; i++) {
    if (!s.pegs[i]) continue;
    const dx = b.x - SOCKETS[i][0], dy = b.y - SOCKETS[i][1], d = Math.hypot(dx, dy) || 1; if (d < PR + BALL) meet(dx / d, dy / d, PR + BALL - d, i);
  }
  return hit;
}

// A lantern is lit before anything is struck, and again after the lights go out.
export const lanterns = pegs => pegs.map(p => p?.id === "lantern");
// A copy of the pot and the table, for thinking with: a pour, a preview, a simulated player.
export const table = s => ({ pegs: s.pegs.map(q => q && { ...q }), chips: s.chips, mult: s.mult, shine: s.shine, lit: s.lit.slice(), last: s.last, law: s.law, streak: s.streak, boost: s.boost, pot: s.pot });
export const potOf = t => t.chips * t.mult * t.shine;
// Numbers get silly late in a run, and a phone has to hold them.
export const fmt = n => n < 100000 ? String(n) : n < 1e6 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";

// What a strike on the piece in socket i does to the pot. `t` is anything holding the pot:
// the match itself, or a copy a planner is thinking with. Pieces act on each other only by
// striking each other: `rung` is a strike that came from a neighbour, and rings no further.
export function strike(t, i, v, rung, heard) {
  const p = t.pegs[i], gold = worthOf(v);
  p.paid++;
  let chips = gold, mult = 0;
  if (p.id === "bumper") chips = gold * 2 + 4;
  else if (p.id === "bell") { chips = gold * 8; mult = 4; }
  else if (p.id === "pearl") { chips = p.n; p.n += 6; }
  else if (p.id === "crucible") chips = gold;
  else if (p.id === "crown") chips = gold * 20;
  if (p.id !== "spring" && t.boost) { chips *= 3; t.boost = false; }
  if (p.id === "spring") t.boost = true;
  // Every piece newly lit is one more on the multiplier. Light all eight and the whole pot
  // doubles, the lights go out, and they can be lit again for another doubling.
  const fresh = !t.lit[i]; let all = false;
  if (fresh) { t.lit[i] = true; mult++; }
  t.chips += chips; t.mult += mult;
  if (fresh && t.lit.every(Boolean)) { all = true; t.shine = Math.min(512, t.shine * (2 + 3 * t.pegs.filter(q => q?.id === "crown").length)); t.lit = lanterns(t.pegs); }
  heard?.(i, chips, mult, rung, fresh, all);
  if (rung) return;
  if (p.id === "mirror" && t.last >= 0 && t.pegs[t.last] && t.pegs[t.last].id !== "mirror") strike(t, t.last, v, true, heard);
  if (p.id !== "mirror") t.last = i;
}
// What a pour into this thing would bank, and what else it would do. It works on a copy of the
// pot, so the faint path can promise exactly what will happen.
export function pourOf(s, what, v = 700) {
  const p = what >= 0 ? s.pegs[what] : null, t = table(s);
  const out = { pot: s.pot, keep: 0, carry: s.carry, used: null, struck: [] };
  if (p?.id === "boom" && !p.used) { t.pegs[what].used = 1; for (let j = 0; j < 8; j++) if (j !== what && t.pegs[j]) strike(t, j, v, true, (i, chips, mult, rung, fresh, all) => out.struck.push({ i, chips, mult, all })); out.pot = potOf(t); out.used = t.pegs; }
  if (p?.id === "crucible" && !p.used) { out.pot *= 3; t.pegs[what].used = 1; out.used = t.pegs; }
  if (p?.id === "bell") out.carry = Math.min(16, t.mult - 1);
  if (p?.id === "mirror") out.keep = Math.floor(t.chips / 2);
  return out;
}

const stand = id => ({ id, n: 8, used: 0, paid: 0, rung: -9, addAt: -9, from: -1 });
const holds = (s, id) => s.pegs.reduce((n, p) => n + (p?.id === id ? 1 : 0), 0);

// Big news has its own rows, one message to a row, so nothing is ever printed over anything.
export const ROWS = { top: 230, mid: 352, pour: 448, foot: 536, under: 574 };
const banner = (s, row, str, color, size, sub = "") => { s.says[row] = { str, color, size, sub, at: s.t }; };
// A piece that pays pulses and throws its gold to the ball. `from` is the piece that made it.
const paid = (s, i, from = -1) => { const p = s.pegs[i]; p.addAt = s.t; p.from = from; };

function serve(s) {
  const left = s.r() < .5 ? -1 : 1;
  s.ball = { x: tenth(200 + left * s.r.in(20, 120)), y: s.rim + 40, vx: tenth(-left * s.r.in(30, 120)), vy: 0 };
  s.trail = []; s.wait = 0; s.slow = 0; s.doom = false; s.due = 0; s.late = false; s.sq = { t: -9, nx: 0, ny: -1, a: 0 };
}
const spill = s => { s.pot = s.chips = s.streak = 0; s.lit = lanterns(s.pegs); s.mult = 1 + s.carry + 2 * s.lit.filter(Boolean).length; s.shine = 1; s.boost = false; s.last = -1; s.rate = 1; for (const p of s.pegs) if (p) p.paid = 0; };
// The first jar is for learning the two faces: it never runs out of pours.
const allow = (s, law) => s.jar === 1 ? 99 : law === "twice" ? 4 : s.level >= 5 ? 6 : 8;
const patience = (s, law) => law === "short" ? 70 : s.level >= 4 ? 90 : 110;
const goalOf = (s, n) => GOALS[n - 1];

function startJar(s, n) {
  s.jar = n; s.law = s.next.law; s.goal = goalOf(s, n); s.got = 0; s.carry = 0;
  s.pours = allow(s, s.law); s.hitsMax = s.strikes = patience(s, s.law);
  for (const p of s.pegs) if (p) { p.used = 0; p.rung = -9; }
  s.rim = rimOf(s); spill(s); s.pot = 0; s.banks = 0; s.grace = n <= 2;
  s.meter = 1; s.note = "jar " + n + " of " + JARS; serve(s); s.broke = s.t; s.says = {}; banner(s, "top", "JAR " + n, "#ffffff", 34); s.emit("jar", { n });
}
// The law of the jar after this one is settled before anything is chosen for it.
function foresee(s) {
  const n = s.jar + 1;
  const pool = n === 3 ? ["twice", "short", "low"] : ["twice", "short", "low", "dregs"];
  s.next = { law: BOSS(n) || s.level >= 3 && n > 1 ? s.r.pick(pool.filter(q => q !== s.law)) : "" };
}

const OFFERED = Object.keys(PIECES).filter(id => id !== "bumper"), SIMPLE = OFFERED.filter(id => !PIECES[id].late);
const cardOf = id => ({ id, name: PIECES[id].name, line: PIECES[id].line, tint: PIECES[id].tint });
function draft(s) {
  const n = s.jar + 1, pool = (n <= 2 && !s.wins ? SIMPLE : OFFERED).map(cardOf);
  const cards = deal(s, pool, s.level >= 2 ? 2 : 3);
  const extra = [s.level >= 6 ? null : { id: "move", name: "Move a piece", line: "instead of a new one" }, s.rerolls ? { id: "reroll", name: "New cards", line: s.rerolls + " saved" } : { id: "skip", name: "Keep my jar" }].filter(Boolean);
  offer(s, { title: "Jar " + n + ": fill " + fmt(goalOf(s, n)), line: s.next.law ? LAWS[s.next.law] : "Pick a piece for your jar.", cards, extra, see: true });
}

// How long until it leaves the jar on this flight, if nobody holds? Nothing if it will not.
function doomed(s) {
  const b = { ...s.ball };
  for (let n = 0; n < 150 && b.vy < 0; n++) { if (fly(b, false, s, STEP)) return 0; if (b.y < s.rim - BALL) return (n + 1) * STEP; }
  return 0;
}
// How long HOLD! can still be answered: generous at first, sharp by the late jars.
const warnOf = s => clamp(.85 - .04 * (s.jar - 3), .55, .85);
// In the first two jars, while it is being learnt, a ball over the top costs only the pot, once.
function lose(s) {
  const free = s.grace, sub = free ? "a free one, this time" : s.pot ? "lost " + fmt(s.pot) : "";
  s.grace = false; if (!free) s.hearts--;
  s.emit("lost", { x: s.ball.x, y: s.rim, pot: s.pot, free }); banner(s, "top", free && s.pot ? "lost " + fmt(s.pot) : "OUT!", "#ffffff", 40, sub); spill(s); s.doom = false; s.due = 0; s.late = false; s.wait = .7; s.stop = .12;
  if (s.hearts <= 0) s.end("Your last ball flew out of the open top.");
  else dry(s);
}
// Nothing left to gather and nothing to pour: the jar cannot be filled.
function dry(s) {
  if (s.got >= s.goal || s.over) return;
  const short = "jar " + s.jar + ", " + fmt(s.goal - s.got) + " short.";
  if (!s.pours) s.end("You ran out of pours on " + short);
  else if (!s.strikes && !s.pot) s.end("You ran out of strikes on " + short);
}

function pour(s, h) {
  const q = pourOf(s, h.what, h.v), id = h.what >= 0 ? s.pegs[h.what].id : null;
  s.pours--;
  if (q.used) s.pegs = q.used;
  if (id === "boom" && q.used) { banner(s, "top", "BOOM", "#ff8a9a", 52); s.emit("boom", { x: SOCKETS[h.what][0], y: SOCKETS[h.what][1] }); }
  for (const n of q.struck) { paid(s, n.i, h.what); s.emit("ring", { x: SOCKETS[n.i][0], y: SOCKETS[n.i][1], nx: h.nx, ny: h.ny, v: h.v, chips: n.chips, mult: n.mult, rung: true, id: s.pegs[n.i].id, order: 1 }); if (n.all) jackpot(s, n.i); }
  const lost = s.law === "dregs" && q.pot < s.goal / 4, got = lost ? 0 : q.pot;
  s.score += Math.max(0, Math.min(got, s.goal - s.got)); s.got += got; s.banks++; s.biggest = Math.max(s.biggest, got);
  if (lost) banner(s, "pour", "too small: lost", "#c0c8d8", 22); else banner(s, "pour", "+" + fmt(got), "#fff0c0", got >= s.goal * .5 ? 48 : 30);
  delete s.says.mid; delete s.says.foot;
  s.emit("bank", { x: h.x, y: h.y, pot: got, lost, id: got > s.pot ? id : null, big: got >= s.goal * .5 });
  const speed = Math.hypot(s.ball.vx, s.ball.vy);
  // A pour kicks the ball back up into the table, rubber again, so there is no waiting.
  s.spent = true; s.heavy = false; s.turnAt = s.t; const side = clamp(s.ball.vx * .5, -220, 220);
  s.ball.vx = side || (s.ball.x < 200 ? 140 : -140); // As hard as it can without throwing it over the rim.
  s.ball.vy = -Math.min(560, Math.sqrt(2 * s.k.gravity * Math.max(0, s.ball.y - s.rim - 70)));
  s.carry = q.carry; spill(s);
  if (q.keep) { s.chips = q.keep; s.pot = potOf(s); }
  if (s.got >= s.goal) filled(s); else dry(s);
}
function filled(s) {
  s.score += 100;
  // One long ride that fills a jar by itself is the bravest way, and pays best.
  if (s.banks === 1 && s.jar > 1 && s.jar < JARS) { s.rerolls++; if (s.hearts < s.most) s.hearts++; banner(s, "foot", "ONE POUR! a ball and a redraw", "#cfe0ff", 19); s.emit("spare", { n: s.pours }); }
  banner(s, "top", s.jar === JARS ? "ALL TWELVE!" : "FULL!", "#ffe27a", 48); s.emit("filled", { n: s.jar });
  if (s.jar === JARS) { s.score += 500; s.win("You filled all twelve jars."); return; }
  s.shatter = s.real; foresee(s); s.done = .42; s.wait = 0; s.rate = 1;
}

const jackpot = (s, i) => { banner(s, "mid", "ALL LIT \u00d7" + s.shine, "#fff2a0", 36); s.emit("allLit", { x: SOCKETS[i][0], y: SOCKETS[i][1], shine: s.shine }); };

function struck(s, h) {
  const heavy = s.heavy;
  // A lead ball that lands softly only sits there, waiting to be rubber again.
  if (heavy && h.v < CRAWL && !s.pot) { s.spent = true; s.heavy = false; s.turnAt = s.t; s.ball.vy = -POP * .7; s.ball.vx = s.ball.x < 200 ? 110 : -110; return; }
  s.sq = { t: s.t, nx: h.nx, ny: h.ny, a: clamp(h.was / 800, .16, .5) };
  s.hits.unshift({ x: Math.round(h.x), y: Math.round(h.y), nx: h.nx, ny: h.ny, t: s.t, v: Math.round(h.was), what: h.what, lead: heavy }); if (s.hits.length > 4) s.hits.pop();
  const p = h.what >= 0 ? s.pegs[h.what] : null; if (p) p.rung = s.t;
  if (heavy) {
    s.emit("dull", { x: h.x, y: h.y, v: h.was });
    if (s.pot > 0) { pour(s, h); return; }
  } else {
    // With no strikes left the pot cannot grow, so the next thing hit takes it. Waiting for a
    // finger there could go on for ever, the ball bouncing straight up and down.
    if (!s.strikes && s.pot > 0 && s.pours > 0) { pour(s, h); return; }
    if (p) s.streak++;
    if (p && s.strikes > 0) {
      s.strikes--; s.meter = s.strikes / s.hitsMax;
      let n = 0;
      strike(s, h.what, h.v, false, (i, chips, mult, rung, fresh, all) => { s.pegs[i].rung = s.t; paid(s, i, rung ? h.what : -1); s.emit("ring", { x: SOCKETS[i][0], y: SOCKETS[i][1], nx: h.nx, ny: h.ny, v: h.v, chips, mult, rung, fresh, id: s.pegs[i].id, from: rung ? h.what : -1, order: n++ }); if (all) jackpot(s, i); });
      s.pot = potOf(s);
      if (!s.strikes) { banner(s, "foot", "last strike: next hit pours", "#ff9a88", 20); s.emit("last"); }
    } else s.emit("knock", { x: h.x, y: h.y, v: h.v });
  }
  dry(s);
}

// Choosing where the new piece stands, or which two to swap.
function place(s, i) {
  const at = SOCKETS.findIndex(([x, y]) => Math.hypot(i.x - x, i.y - y) < 44);
  if (i.pressed) s.aim = at;
  if (i.down && at !== s.aim) s.aim = -1;
  if (!i.released || at < 0 || at !== s.aim) return;
  s.aim = -1; const q = s.placing;
  if (q.id === "move") {
    if (q.from < 0) { if (s.pegs[at]) { q.from = at; s.emit("lift", { x: SOCKETS[at][0], y: SOCKETS[at][1] }); } return; }
    if (at === q.from) { q.from = -1; return; }
    const was = s.pegs[at]; s.pegs[at] = s.pegs[q.from]; s.pegs[q.from] = was;
  } else {
    // The same piece again keeps what it has grown.
    if (s.pegs[at]?.id !== q.id) s.pegs[at] = stand(q.id);
  }
  s.placing = null; s.emit("set", { x: SOCKETS[at][0], y: SOCKETS[at][1] }); startJar(s, s.jar + 1);
}

// ---- Simulated players. One pair of hands, different wishes. ----
// The hand looks a short way down both faint roads, as a person reads them, and chooses when
// to turn. It thinks a few times a second and lets go a little early or late.
function looking(s, lead, from, most) {
  const b = { ...s.ball }, t = table(s);
  const q = { gain: 0, out: false, dead: false, poured: 0, keep: 0, carry: 0, what: -3, at: 0 };
  let strikes = s.strikes, pieces = 0;
  for (let n = 0; n < most; n++) {
    const heavy = n >= from && n < from + lead, h1 = fly(b, heavy, s, STEP / 2), h2 = fly(b, heavy, s, STEP / 2), h = h1 || h2;
    if (h) {
      if (heavy) {
        if (t.chips > 0) { t.pot = potOf(t); const w = pourOf(t, h.what, h.v); q.poured = w.pot; q.keep = w.keep; q.carry = w.carry; q.what = h.what; q.at = n; break; }
      } else {
        if (h.what >= 0) t.streak++;
        if (h.what >= 0 && strikes > 0) {
          strikes--; const was = potOf(t); strike(t, h.what, h.v, false);
          q.gain += (potOf(t) - was) * (pieces ? .6 : 1) * 30 / Math.max(60, s.goal / 8);
          if (++pieces >= 2 && !lead) break;
        }
      }
    }
    if (b.y < s.rim - BALL) { q.out = true; break; }
  }
  return q;
}
const TURNS = [0, 7, 14, 24, 36, 55, 80, 115];
function reads(s, wish, m, shake, slip) {
  // A new player tries only a tap or a long press and does not wait for a fat pot.
  const skill = m.skill ?? .7, turns = s.jar === 1 && !s.pot ? [0] : skill < .2 ? [0, 24, 80] : skill < .5 ? [0, 14, 36, 80] : TURNS, patience = .45 + .55 * Math.min(1, skill / .7);
  const need = s.goal - s.got, fair = s.jar === 1 ? need : need / Math.max(1, Math.min(6, s.pours));
  const enough = s.jar === 1 ? need : Math.min(need, fair * (wish.hold ?? 1) * patience);
  let best = null;
  for (const lead of turns) {
    const q = looking(s, lead, 0, 200), over = lead && q.what === -3 ? looking(s, lead + slip, 0, 200) : null;
    // A thumb lifts a little late, so a turn that only just misses a pour does not miss it.
    if (over && over.what !== -3) { q.what = over.what; q.poured = over.poured; }
    // Steering with lead must not spill a pour on a small pot by accident.
    const spent = q.what !== -3 ? Math.max(0, fair * 1.4 - Math.min(q.poured, need)) + 6 : 0;
    q.value = q.gain - spent - (q.out || q.dead ? 80 + s.pot * 1.5 : 0) - lead * (s.jar === 1 ? .2 : .03) + m.r() * shake;
    if (!best || q.value > best.value) best = { ...q, lead, from: 0 };
  }
  const ready = s.pot > 0 && s.pours > 0 && (s.pot * (holds(s, "crucible") && s.pegs.some(p => p?.id === "crucible" && !p.used) ? wish.tripled ?? 1 : 1) >= enough || !s.strikes || best.out || best.dead);
  if (!ready) return best;
  let pick = null;
  for (let from = 0; from <= 72; from += 6) {
    const q = looking(s, 9999, from, from + 200); if (q.what === -3) continue;
    const short = s.law === "dregs" && q.poured < s.goal / 4;
    q.value = (short ? 0 : Math.min(q.poured, need) + q.poured * .15) + q.keep * .7 + (q.carry - s.carry) * 8 - from * .05 + m.r() * shake;
    if (!pick || q.value > pick.value) pick = { ...q, lead: 9999, from };
  }
  // Not yet, if nothing worth pouring into is in reach and it is safe to stay up.
  if (!pick || (pick.poured < enough * (s.jar === 1 ? 1 : .8) && !best.out && !best.dead && s.strikes)) return best;
  return pick;
}
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, late = Math.round((1 - skill) * 30) + 2;
    if (s.placing) {
      if (m.spot == null || m.jar !== s.jar + "." + (s.placing.from ?? "")) { m.jar = s.jar + "." + (s.placing.from ?? ""); m.spot = (wish.place ?? WISH.planner.place)(s, m.r); m.k = 0; }
      const [x, y] = SOCKETS[m.spot], k = m.k++ % 40;
      return { down: k >= 20 && k < 30, x, y };
    }
    m.spot = null;
    if (s.done > 0 || s.wait || s.over) return { down: false, x: 200, y: 690 };
    // Seeing HOLD! and getting a finger down takes a person a third of a second or so, more for
    // a new one, and never the same twice.
    if (s.due) {
      if (m.due !== s.due) { // A real eye and thumb: a middle time with a long tail, and now and then they are elsewhere.
        const z = (m.r() + m.r() + m.r() + m.r() - 2) * 1.73;
        m.due = s.due; m.answer = s.real + (m.r() < .15 * (1 - skill) ? 9 : (.48 - .2 * skill) * Math.exp(.31 * z));
      }
      if (s.ball.vy < 0 && s.real >= m.answer && (s.doom || s.heavy)) { m.plan = null; return { down: true, x: 200, y: 690 }; }
      if (s.doom && !s.heavy) { m.plan = null; return { down: false, x: 200, y: 690 }; } // Not seen yet, so nothing else is done about it.
    }
    if (m.ball !== s.broke) { m.ball = s.broke; m.plan = null; }
    // Every strike sends it somewhere new, and the eye needs a moment to follow.
    if (m.plan && s.hits[0] && s.hits[0].t !== m.plan.seen) { m.plan.seen = s.hits[0].t; m.plan.next = Math.min(m.plan.next, m.n + 8 + late); }
    if (!m.plan || m.n >= m.plan.next || s.banks !== m.plan.banks) {
      const q = reads(s, wish, m, (1 - skill) * 80, skill < .5 ? 2 : late + 2);
      const off = () => Math.round((m.r() * 2 - 1) * late);
      const from = q.from ? Math.max(0, q.from + off()) : 0, lead = q.lead === 9999 ? 9999 : q.lead ? Math.max(1, q.lead + off()) : 0;
      // The turn it chose is carried through before it looks again.
      const think = Math.round(20 + (1 - skill) * 60);
      m.plan = { at: m.n, from, lead, banks: s.banks, seen: s.hits[0]?.t, next: m.n + (q.lead === 9999 ? Math.max(think, q.at + 8) : Math.max(think, lead + 2)) };
    }
    const n = m.n - m.plan.at;
    return { down: n >= m.plan.from && n < m.plan.from + m.plan.lead, x: 200, y: 690 };
  };
}

// How good a jar looks, the way a player adds it up: what an average strike gives, how fast
// the multiplier climbs, and what the pours can make of it. It sees no future.
const OFTEN = [1, 1, 1.1, .7, .7, 1, 1.1, 1.1];
export function weigh(pegs, law, level = 0) {
  const pours = law === "twice" ? 4 : level >= 5 ? 6 : 8, strikes = law === "short" ? 70 : level >= 4 ? 90 : 110;
  const stood = pegs.map((p, i) => p ? i : -1).filter(i => i >= 0), all = stood.reduce((a, i) => a + OFTEN[i], 0);
  if (!stood.length) return 0;
  const L = Math.max(1, Math.round(strikes * .8 / pours)), r = random(11);
  let total = 0;
  for (let trial = 0; trial < 5; trial++) {
    let own = pegs.map(p => p && { ...p, used: 0, paid: 0 }), carry = 0, keep = 0;
    for (let n = 0; n < pours; n++) {
      for (const p of own) if (p) p.paid = 0;
      const lit = lanterns(own), t = { pegs: own, chips: keep, mult: 1 + carry + 2 * lit.filter(Boolean).length, shine: 1, lit, last: -1, law, streak: 0, boost: false, carry };
      for (let k = 0; k < L; k++) {
        let at = r() * all, i = stood[0];
        for (const j of stood) { at -= OFTEN[j]; if (at <= 0) { i = j; break; } }
        t.streak++; strike(t, i, 560 + r() * 320, false);
      }
      t.pot = potOf(t);
      // The pour it would pick: what it banks now, and what it leaves for the next pot.
      const worth = q => q.pot + q.keep * 2 + q.carry * L * 6;
      let best = pourOf(t, -1);
      for (const i of stood) { const q = pourOf(t, i); if (worth(q) > worth(best) || q.used && q.pot >= best.pot) best = q; }
      total += best.pot; carry = best.carry; keep = best.keep; if (best.used) own = best.used;
    }
  }
  // A spring throws the ball about, and a low jar loses it.
  const wild = stood.filter(i => pegs[i].id === "spring").length * .05 + (law === "low" ? .15 : 0);
  return total / 5 * (1 - wild * .7);
}
const after = (s, id, i) => s.pegs.map((p, j) => j === i ? p?.id === id ? p : stand(id) : p);
const worthAt = (s, id, i) => weigh(after(s, id, i), s.next.law, s.level) + (id === "pearl" ? (JARS - s.jar) * 9 : 0);
const bestSpot = (s, id) => SOCKETS.map((_, i) => i).reduce((a, i) => worthAt(s, id, i) > worthAt(s, id, a) ? i : a, 0);
function bestSwap(s) {
  let best = null;
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { if (!s.pegs[a] || a === b) continue; const to = s.pegs.slice(); to[b] = s.pegs[a]; to[a] = s.pegs[b]; const v = weigh(to, s.next.law, s.level); if (!best || v > best.v) best = { a, b, v }; }
  return best;
}
const find = (ask, id) => ask.cards.length + ask.extra.findIndex(q => q.id === id);
const named = (ask, ids) => { for (const id of ids) { const i = ask.cards.findIndex(q => q.id === id); if (i >= 0) return i; } return -1; };
const otherSpot = (s, r, id) => { const free = SOCKETS.map((_, i) => i).filter(i => !s.pegs[i]), rest = SOCKETS.map((_, i) => i).filter(i => s.pegs[i]?.id !== id); return free.length ? free[r.int(free.length)] : rest.length ? rest[r.int(rest.length)] : r.int(8); };
const WISH = {
  planner: {
    hold: 3.5, tripled: 3,
    pick(s, ask) {
      const values = ask.cards.map(c => worthAt(s, c.id, bestSpot(s, c.id))), top = values.indexOf(Math.max(...values)), now = weigh(s.pegs, s.next.law, s.level);
      const move = find(ask, "move"), swap = bestSwap(s);
      if (move >= ask.cards.length && swap && swap.v > values[top] * 1.02) return move;
      if (values[top] < now) return find(ask, "reroll") >= ask.cards.length ? find(ask, "reroll") : find(ask, "skip") >= ask.cards.length ? find(ask, "skip") : top;
      return top;
    },
    place(s) { const q = s.placing; if (q.id !== "move") return bestSpot(s, q.id); const swap = bestSwap(s); return q.from < 0 ? swap.a : swap.b === q.from ? swap.a : swap.b; },
  },
  careless: { hold: 1, pick: (s, ask, r) => r.int(ask.cards.length), place: (s, r) => { if (s.placing.id === "move") { const full = s.pegs.map((p, i) => p ? i : -1).filter(i => i >= 0); return s.placing.from < 0 ? full[r.int(full.length)] : (s.placing.from + 1 + r.int(7)) % 8; } return r.int(8); } },
  // Takes whatever is biggest by itself and holds out for huge pots.
  greedy: { hold: 4, tripled: 3, pick: (s, ask) => Math.max(0, named(ask, ["boom", "crucible", "crown", "spring", "pearl", "bell", "mirror"])), place: (s, r) => otherSpot(s, r, s.placing.id) },
  // Safety first and pours early.
  timid: { hold: .55, pick: (s, ask) => Math.max(0, named(ask, ["lantern", "pearl", "bell"])), place: (s, r) => otherSpot(s, r, s.placing.id) },
};
const only = (...ids) => ({ hold: ids[0] === "bell" ? 2.3 : 2, tripled: 3, pick: (s, ask) => { const i = named(ask, ids); return i >= 0 ? i : find(ask, "skip") >= ask.cards.length ? find(ask, "skip") : 0; }, place: (s, r) => s.placing.id === "move" ? r.int(8) : otherSpot(s, r, s.placing.id) });
const players = { ...WISH, "only bells": only("bell"), "only pearls": only("pearl"), "only springs": only("spring"), "only crowns": only("crown", "lantern"), "only mirrors": only("mirror"), "only booms": only("boom", "crucible") };

export default {
  id: "lead", taught: true, name: "Rubber or Lead", how: "Let go: it bounces up gold. Hold: lead, and pour it in.", tip: "Hold in mid air to steer it, then let go before it lands. That costs nothing.", tint: "#4a1410",
  music: { root: -5, bpm: 96 }, bloom: .22, cover: .72, crop: 150, demo: 1, unseen: ["sq", "trail", "hits", "turnAt", "broke", "shatter", "k", "aim"],
  tune: { gravity: [700, 500, 1300], sink: [2200, 600, 3200], liven: [1.1, 1.03, 1.25], deaden: [.6, .35, .8] },
  ladder: ["Every second jar is cut low.", "Only two cards to choose from.", "Every jar has a law.", "90 strikes instead of 110.", "Six pours instead of eight.", "No moving a piece."],
  begin(s) {
    Object.assign(s, { jar: 0, law: "", next: { law: "" }, goal: 0, got: 0, pot: 0, chips: 0, mult: 1, shine: 1, lit: Array(8).fill(false), carry: 0, boost: false, last: -1, streak: 0, pours: 0, strikes: 0, hitsMax: 64, pegs: Array(8).fill(null), says: {}, rim: TOP, heavy: false, spent: false, turnAt: -9, doom: false, due: 0, late: false, crawl: 1, grace: true, broke: -9, shatter: -9, banks: 0, biggest: 0, rerolls: 0, hits: [], meter: 1, hearts: 2, most: 3, heat: .2, done: 0, placing: null, aim: -1 });
    s.pegs = SOCKETS.map(() => stand("bumper"));
    startJar(s, 1);
  },
  step(s, i, dt) {
    if (s.placing) { s.heavy = false; s.rate = 1; place(s, i); return; }
    // A full jar shatters with the ball still in the air, and the choice is there at once.
    if (s.done > 0) {
      const b = s.ball; s.done -= dt; s.heavy = false; fly(b, false, s, dt); if (b.y < s.rim + BALL) { b.y = s.rim + BALL; b.vy = Math.abs(b.vy); }
      if (s.tick % 2 === 0) { s.trail.unshift([Math.round(b.x), Math.round(b.y)]); if (s.trail.length > 22) s.trail.pop(); }
      if (s.done <= 0) { s.done = 0; draft(s); } return;
    }
    // A pour uses up the hold: the ball is rubber again until the finger has lifted.
    if (!i.down) s.spent = false;
    const down = i.down && !s.spent;
    if (down !== s.heavy) { s.heavy = down; s.turnAt = s.t; if (!s.wait) s.emit("turn", { heavy: down, x: s.ball.x, y: s.ball.y }); }
    if (s.wait) { s.wait = Math.max(0, s.wait - dt); if (!s.wait) { serve(s); s.emit("serve", { x: s.ball.x, y: s.ball.y }); } return; }
    const b = s.ball, rising = b.vy < 0;
    for (let n = 0; n < 2; n++) {
      const h = fly(b, s.heavy, s, dt / 2);
      if (h) { s.due = 0; s.late = false; struck(s, h); }
      if (s.wait || s.over || s.done) return;
      if (b.y < s.rim - BALL) { lose(s); return; }
    }
    if (rising && b.vy >= 0 && b.y < s.rim + 34 && !s.heavy && s.streak) {
      // Flying high is worth something: a ball that all but leaves adds to the multiplier.
      s.mult += NERVE; s.pot = potOf(s); banner(s, "top", "CLOSE!", "#ffffff", 34, "+" + NERVE + " multiplier"); s.emit("skim", { x: b.x, y: b.y, rim: s.rim });
    }
    // Nothing lies still: a ball that has come to rest on the floor or on a piece hops, and a
    // lead one with nothing to pour turns back to rubber to do it.
    const slow = b.vx * b.vx + b.vy * b.vy < (s.heavy ? 32400 : 8100);
    s.slow = slow ? s.slow + dt : 0;
    if (s.slow > (b.y > 510 ? .1 : .5)) { b.vx += b.x < 200 ? 90 : -90; b.vy = b.y > 510 ? -POP : b.y < s.rim + 130 ? 0 : -260; s.slow = 0; if (s.heavy) { s.heavy = false; s.spent = true; s.turnAt = s.t; } s.emit("serve", { x: b.x, y: b.y }); }
    if (s.tick % 2 === 0) { s.trail.unshift([Math.round(b.x), Math.round(b.y)]); if (s.trail.length > 22) s.trail.pop(); }
    // A ball about to leave the jar hangs there a moment, so everyone sees how close it was.
    // And one that is about to leave slows right down. The finger has warnOf(s) seconds of real
    // time to get on the glass; after that, holding will not bring it back.
    // Held in time, or falling again: the next rise to the rim is a fresh warning.
    if (b.vy >= 0 || (s.heavy && !s.late)) { s.due = 0; s.late = false; }
    const eta = !s.heavy && b.vy < 0 ? doomed(s) : 0;
    s.doom = eta > 0;
    if (s.doom && !s.due) { s.due = s.real + warnOf(s); s.crawl = clamp(eta / (warnOf(s) / .7), .05, .6); s.spent = false; s.emit("danger", { x: b.x, y: s.rim }); } // A finger already down counts.
    if (s.doom && s.real >= s.due) s.late = true;
    s.rate = s.doom ? s.crawl : 1;
    s.heat = clamp(.15 + s.streak * .05 + s.jar * .06 + (BOSS(s.jar) ? .15 : 0), 0, 1);
  },
  chosen(s, id) {
    if (id === "skip") { startJar(s, s.jar + 1); return; }
    if (id === "reroll") { s.rerolls--; draft(s); return; }
    s.aim = -1; s.heavy = false; s.placing = { id, from: -1 };
  },
  hand,
  bot: hand(WISH.planner),
  pick: WISH.planner.pick,
  players,
  tally: s => ({ jars: s.won ? JARS : s.jar - 1, biggest: s.biggest }),
  tricks: {
    "brief taps": (s, m) => ({ down: m.n % 100 < 14, x: 200, y: 690 }), "very brief taps": (s, m) => ({ down: m.n % 60 < 6, x: 200, y: 690 }),
    "long rubber, short lead": (s, m) => ({ down: m.n % 260 > 200, x: 200, y: 690 }), "hold when rising": s => ({ down: s.ball.vy < -200, x: 200, y: 690 }),
    "hold when fast": s => ({ down: Math.hypot(s.ball.vx, s.ball.vy) > 650, x: 200, y: 690 }),
  },
  card(g, it, x, y, r) { if (PIECES[it.id]) piece(g, it.id, x, y, r, 0, { count: it.id === "pearl" ? 6 : null }); },
  draw(g, s) {
    const b = s.ball, speed = Math.hypot(b.vx, b.vy), hot = clamp((speed - 260) / 760, 0, 1), heavy = s.heavy, flying = !s.wait && !s.over && !s.placing && !s.done && !s.ask;
    // How far the jar has turned to lead. It takes a tenth of a second, so the eye feels it go.
    const m = heavy ? clamp((s.t - s.turnAt) / .09 + .25, 0, 1) : 1 - clamp((s.t - s.turnAt) / .12 + .2, 0, 1);
    room(g, s, m);
    if (s.ask) { plan(g, s); shards(g, s); return; }
    jarPath(g, s); g.closePath(); g.fillStyle = m > .5 ? "#7fb4ff0c" : "#ffb08a0e"; g.fill();
    if (!s.placing) gold(g, s);
    pieces(g, s, m);
    if (flying) paths(g, s);
    if (flying) wake(g, s, hot, m);
    glass(g, s, m);
    if (s.placing) { choosing(g, s); return; }
    if (flying || s.done) sphere(g, s, hot, speed);
    shards(g, s);
    board(g, s);
    teach(g, s);
    news(g, s);
    if (flying && s.doom && !s.heavy) {
      const beat = .5 + .5 * Math.sin(s.real * 22);
      glow(g, 200, s.rim, 190, "#ff3020", .3 + .25 * beat);
      const word = s.late ? "TOO LATE" : "HOLD!", left = clamp((s.due - s.real) / warnOf(s), 0, 1);
      text(g, word, 202, s.rim + 42, 40, "#2a0604", "center", 900); text(g, word, 200, s.rim + 39, 40, s.late ? "#c8a0a0" : beat > .5 ? "#ffffff" : "#ff8a6a", "center", 900);
      // What is left of the time to do it in.
      if (!s.late) { box(g, 140, s.rim + 64, 120, 8, 4, "#2a0604c0"); box(g, 140, s.rim + 64, Math.max(8, 120 * left), 8, 4, "#ffffff"); }
    }
  },
  fx: {
    turn(k, e) { if (e.heavy) { k.sound("thud", .12); k.ring(e.x, e.y, 44, "#b9d4ff", 4, .18); k.buzz(12); } else { k.sound("drop", 9, .08); k.ring(e.x, e.y, 48, "#ff8a5a", 3, .26); k.buzz(4); } },
    ring(k, e, s) {
      const info = PIECES[e.id], note = clamp(Math.round((e.v - 180) / 85) + (s ? Math.min(6, s.streak >> 1) : 0), 0, 14);
      if (e.rung) { k.sound("pluck", note + 3 + e.order * 2, .12); k.ring(e.x, e.y, 34, info.tint, 3, .3); }
      else k.sound("note", note, .14 + Math.min(.16, e.v / 5000), .28);
      k.burst(e.x, e.y, info.tint, { n: 5 + Math.min(14, e.chips), speed: e.v * .34, size: 3.6, dir: Math.atan2(e.ny, e.nx), wide: e.rung ? 6.28 : 2.6, pull: 500, life: .42 });
      if (e.mult > 1) { k.sound("chord", [10, 14], .05, .05); k.ring(e.x, e.y, 52, "#ffd45e", 5, .35); }
      if (e.id === "spring" && !e.rung) { k.sound("swish", .9); k.shake(3); }
      if (e.fresh) { k.ring(e.x, e.y, 46, "#ffe27a", 4, .3); k.sound("pluck", note + 5, .09); }
      if (e.v > 850) k.shake((e.v - 750) / 80); k.buzz(e.rung ? 3 : 7);
    },
    allLit(k, e) {
      const big = Math.min(4, e.shine / 4);
      k.sound("chord", [7, 10, 12, 15, 17, 19, 22], .12, .045); k.sound("snap", 1); k.sound("thud", .7);
      for (const [x, y] of SOCKETS) k.burst(x, y, "#ffe27a", { n: 7 + big * 3, speed: 210, size: 3.6, pull: 300, life: .7 });
      k.ring(200, 400, 240, "#ffe27a", 9, .6); k.flash("#ffc040", .3); k.shake(9 + big * 3); k.buzz(30, 20, 40);
    },
    boom(k, e) {
      k.sound("thud", 1); k.sound("snap", 1); k.sound("chord", [0, 7, 12, 19], .09, .06);
      k.ring(e.x, e.y, 300, "#ff5a7a", 12, .5); k.flash("#ff8060", .4); k.shake(18); k.buzz(60);
      for (const [x, y] of SOCKETS) k.burst(x, y, "#ffc060", { n: 14, speed: 320, size: 4.5, pull: 400, life: .7 });
    },
    knock(k, e) { k.sound("note", clamp(Math.round((e.v - 250) / 110), 0, 8), .06, .18); k.burst(e.x, e.y, "#ffc090", { n: 4, speed: e.v * .2, size: 2.6, pull: 500, life: .3 }); },
    last(k) { k.sound("tick", .2); },
    dull(k, e) { k.sound("thud", clamp(e.v / 800, .2, 1)); k.burst(e.x, e.y, "#a8bedc", { n: 8 + Math.round(e.v / 90), speed: 90 + e.v * .2, size: 3.4, pull: 900, life: .4 }); k.shake(2 + e.v / 130); k.buzz(14); },
    bank(k, e, s) {
      if (e.lost) { k.sound("bad"); return; }
      k.sound("chord", e.big ? [5, 7, 9, 10, 12, 14] : [5, 9, 12], e.big ? .09 : .065, .055); k.sound("gulp", e.big ? .9 : .4);
      if (e.id) k.sound("snap", 1);
      // The gold leaves the ball and falls into what is already there.
      k.burst(e.x, e.y, "#ffd45e", { n: e.big ? 60 : 24, speed: e.big ? 300 : 180, size: e.big ? 6 : 4.5, pull: 1100, life: .9 });
      k.ring(e.x, e.y, e.big ? 130 : 60, "#ffe9a8", e.big ? 9 : 4, .45); if (e.big) { k.flash("#ffd890", .26); k.shake(9); } k.buzz(e.big ? 34 : 16);
    },
    skim(k, e) { k.sound("drop", 14, .2); k.sound("tick", .12); k.ring(e.x, e.rim, 60, "#ffffff", 3, .4); k.burst(e.x, e.rim, "#ffffff", { n: 14, speed: 200, size: 3, pull: 500 }); k.buzz(10, 30, 10); },
    lost(k, e) {
      k.sound("bad"); k.shake(14); k.buzz(80); k.flash("#ff5a3a", .3);
      k.burst(e.x, e.y, "#ff9a70", { n: 40, speed: 340, size: 6, pull: 500, life: .9 });
      if (e.pot) k.burst(e.x, e.y, "#ffd45e", { n: 30, speed: 260, size: 4, pull: 600, life: 1 });
    },
    serve(k, e) { k.sound("drop", 7); k.ring(e.x, e.y, 40, "#ffffff", 3, .3); },
    offer(k) { k.sound(520, .07, "sine", .05); k.sound(780, .09, "sine", .04); },
    chosen(k) { k.sound(440, .09, "triangle", .08); k.buzz(10); },
    spare(k) { k.sound("tick", .2); },
    danger(k) { k.sound("tick", .6); k.buzz(20, 30, 20); },
    lift(k, e) { k.sound("tick", .2); k.ring(e.x, e.y, 40, "#ffffff", 3, .25); },
    set(k, e) { k.sound("thud", .5); k.sound("chord", [7, 12], .08, .05); k.ring(e.x, e.y, 70, "#ffffff", 5, .35); k.burst(e.x, e.y, "#ffffff", { n: 18, speed: 220, size: 3.4 }); k.buzz(20); },
    jar(k, e, s) { k.sound("chord", BOSS(e.n) ? [0, 3, 7, 10] : [7, 12], .09, .06); if (s?.law) k.sound("bad"); },
    filled(k, e, s) { k.sound("chord", [3, 7, 10, 12, 15, 19], .11, .07); k.sound("snap", 1); k.sound("thud", .8); k.flash("#fff2c0", .45); k.shake(16); const rim = s?.rim ?? TOP; for (const x of [L, R]) for (let y = rim + 70; y < LOW; y += 72) k.burst(x, y, "#ffe9a8", { n: 9, speed: 300, size: 4, pull: 500, life: .9 }); k.buzz(40, 40, 60); },
  },
};

// ---- The picture. ----
const DARK = { bumper: "#5a1220", bell: "#5c3c08", pearl: "#4a3f4c", spring: "#14461a", crown: "#5c3a04", lantern: "#5c2008", boom: "#560a1c", crucible: "#5c2606", mirror: "#1a3a58" };
function sign(g, id, q, color) {
  const path = pts => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * q, y * q)); g.closePath(); g.fillStyle = color; g.fill(); };
  const stroke = (pts, w) => line(g, pts.map(([x, y]) => ({ x: x * q, y: y * q })), color, w * q);
  if (id === "bumper") { ring(g, 0, 0, q * .55, color, q * .18); disc(g, 0, 0, q * .2, color); }
  else if (id === "bell") { g.beginPath(); g.moveTo(-q * .62, q * .32); g.quadraticCurveTo(-q * .38, q * .1, -q * .4, -q * .18); g.arc(0, -q * .18, q * .4, Math.PI, 0); g.quadraticCurveTo(q * .38, q * .1, q * .62, q * .32); g.closePath(); g.fillStyle = color; g.fill(); disc(g, 0, q * .5, q * .15, color); disc(g, 0, -q * .62, q * .1, color); }
  else if (id === "pearl") { disc(g, 0, 0, q * .52, color); disc(g, -q * .18, -q * .2, q * .14, "#ffffff"); }
  else if (id === "crown") { path([[-.62, .42], [-.66, -.42], [-.3, -.06], [0, -.62], [.3, -.06], [.66, -.42], [.62, .42]]); stroke([[-.6, .62], [.6, .62]], .14); }
  else if (id === "lantern") { path([[-.3, -.34], [.3, -.34], [.46, .1], [.3, .5], [-.3, .5], [-.46, .1]]); stroke([[-.3, -.46], [.3, -.46]], .14); stroke([[0, -.72], [0, -.5]], .12); disc(g, 0, q * .08, q * .17, "#fff4c0"); }
  else if (id === "boom") { disc(g, -q * .08, q * .14, q * .44, color); stroke([[.14, -.2], [.34, -.44]], .2); const pts = []; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, d = k % 2 ? .1 : .26; pts.push([.46 + Math.cos(a) * d, -.55 + Math.sin(a) * d]); } path(pts); }
  else if (id === "spring") { stroke([[-.34, .6], [.34, .42], [-.34, .2], [.34, 0], [0, -.14]], .16); path([[0, -.72], [.42, -.18], [-.42, -.18]]); }
  else if (id === "crucible") { path([[-.62, -.3], [.62, -.3], [.38, .55], [-.38, .55]]); disc(g, -q * .24, -q * .5, q * .1, color); disc(g, q * .14, -q * .62, q * .13, color); }
  else if (id === "mirror") { path([[-.1, -.55], [-.68, 0], [-.1, .55]]); path([[.1, -.55], [.68, 0], [.1, .55]]); }
}
// A piece is a soft round sweet while the jar is rubber and a plate of iron while it is lead.
// Its colour and its sign stay, so it is the same thing in both.
function star(g, q, color) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, d = k % 2 ? q * .45 : q; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fillStyle = color; g.fill(); }
function piece(g, id, x, y, r, m, { rung = 0, count = null, spent = false, lit = false } = {}) {
  const info = PIECES[id];
  g.save(); g.translate(x, y);
  if (rung || lit) glow(g, 0, 0, r * (1.7 + rung), lit ? "#ffb020" : info.tint, .28 + rung * .5);
  const shape = q => { g.beginPath(); if (m < .5) g.arc(0, 0, q, 0, TAU); else { for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; g.lineTo(Math.cos(a) * q * 1.07, Math.sin(a) * q * 1.07); } g.closePath(); } };
  shape(r + 3); g.fillStyle = "#07040ac0"; g.fill();
  // A plain bumper is a sweet with nothing on it: unlit red, lit gold, the whole table to fill.
  const plain = id === "bumper";
  let fill = m > .5 ? (plain ? (lit ? "#9a6a18" : "#6a2740") : "#2b364c") : DARK[id];
  if (plain && m < .5) { fill = g.createRadialGradient(-r * .4, -r * .5, 1, 0, 0, r * 1.1); const [a, b, c] = lit ? ["#fff2c0", "#e88a14", "#7a3004"] : ["#ffc0b8", "#c0304c", "#4a0c24"]; fill.addColorStop(0, a); fill.addColorStop(.45, b); fill.addColorStop(1, c); }
  shape(r); g.fillStyle = fill; g.fill(); g.strokeStyle = lit ? "#ffe27a" : plain ? (m < .5 ? "#ffffff50" : "#e0788e") : info.tint; g.lineWidth = (lit ? 3.5 : 2.5) + rung * 2; g.stroke();
  if (m < .5) { g.beginPath(); g.ellipse(-r * .3, -r * .55, r * .3, r * .14, -.5, 0, TAU); g.fillStyle = "#ffffff55"; g.fill(); }
  g.save(); g.scale(1 + rung * .18, 1 + rung * .18); if (spent) g.globalAlpha *= .3; if (!plain) sign(g, id, r * .92, info.tint); else if (m >= .5 && !lit) disc(g, 0, 0, r * .28, "#e0788e"); g.restore();
  if (lit) { if (plain) star(g, r * .55, "#fff8dc"); else { g.save(); g.translate(r * .72, -r * .72); star(g, 11, "#0b0710"); star(g, 8.5, "#ffe27a"); g.restore(); } }
  if (count != null) { const q = count > 99 ? 14 : 11; disc(g, r * .72, r * .7, q, "#0b0710"); ring(g, r * .72, r * .7, q, info.tint, 1.5); text(g, count, r * .72, r * .72, 13, "#fff"); }
  g.restore();
}
const countOf = p => p.id === "pearl" ? p.n : null;
function pieces(g, s, m) {
  for (let i = 0; i < 8; i++) {
    const p = s.pegs[i], [x, y] = SOCKETS[i];
    if (!p) { ring(g, x, y, 5, "#ffffff18", 2); continue; }
    const rung = clamp(1 - (s.t - p.rung) / .34, 0, 1);
    const spent = (p.id === "boom" || p.id === "crucible") && p.used > 0;
    const fall = s.jar > 1 && !s.placing ? 1 - clamp((s.t - s.broke - i * .03) / .2, 0, 1) : 0;
    g.globalAlpha = 1 - fall; piece(g, p.id, x, y - fall * fall * 90, PR, m, { rung, count: countOf(p), spent, lit: !s.placing && s.lit[i] }); g.globalAlpha = 1;
    if (p.id === "spring") { const side = x < 200 ? .42 : x > 200 ? -.42 : 0, d = Math.hypot(side, 1), ux = side / d, uy = -1 / d; line(g, [{ x: x + ux * 29, y: y + uy * 29 }, { x: x + ux * 46, y: y + uy * 46 }], "#7be36a90", 3); }
  }
}
// Is there big news across this height just now?
const busy = (s, y) => Object.entries(s.says).some(([row, w]) => s.t - w.at < 1.1 && y > ROWS[row] - w.size * .6 - 24 && y < ROWS[row] + (w.sub ? 66 : w.size * .6 + 24));
// A payment is seen, not read: the piece flashes, and its gold flies to the ball. A piece set
// off by another shows the spark that did it. The only number is the pot on the ball.
function pulses(g, s) {
  for (let i = 0; i < 8; i++) {
    const p = s.pegs[i]; if (!p) continue; const age = s.t + s.since - p.addAt; if (!(age < .36) || p.addAt < 0) continue;
    const [x, y] = SOCKETS[i], tint = p.id === "bumper" ? "#ffd45e" : PIECES[p.id].tint, k = age / .36;
    g.globalAlpha = 1 - k; ring(g, x, y, PR + 6 + k * 22, tint, 5 * (1 - k) + 1);
    if (p.id === "bell") ring(g, x, y, PR + 16 + k * 36, tint, 3);
    if (p.from >= 0 && p.from !== i && age < .24) { const [a, b] = SOCKETS[p.from]; g.globalAlpha = 1 - age / .24; line(g, [{ x: a, y: b }, { x, y }], tint, 6); line(g, [{ x: a, y: b }, { x, y }], "#ffffff", 2); }
    if (!s.wait && age < .3) { const u = age / .3; g.globalAlpha = 1; for (let n = 0; n < 3; n++) { const v = clamp(u * 1.25 - n * .12, 0, 1); disc(g, x + (s.ball.x - x) * v * v, y + (s.ball.y - y) * v * v - Math.sin(v * Math.PI) * 30, 5 - n, n ? "#ffd45e" : "#fff8dc"); } }
    g.globalAlpha = 1;
  }
  // One socket left to light: it calls for the ball.
  const dark = s.lit.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  if (dark.length === 1 && s.pegs[dark[0]] && !s.wait && !s.done) { const [x, y] = SOCKETS[dark[0]], beat = .5 + .5 * Math.sin(s.real * 12); glow(g, x, y, 60, "#ffe27a", .35 + .35 * beat); ring(g, x, y, PR + 7 + beat * 6, "#fff6c0", 3); }
}
function news(g, s) {
  pulses(g, s);
  for (const [row, w] of Object.entries(s.says)) {
    const age = s.t + s.since - w.at; if (!(age < 1.1)) continue;
    const pop = age < .1 ? .7 + age * 4.5 : age < .2 ? 1.15 - (age - .1) * 1.5 : 1;
    g.save(); g.globalAlpha = age > .8 ? (1.1 - age) / .3 : 1; g.translate(200, ROWS[row]); g.scale(pop, pop);
    g.font = "900 " + w.size + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = "#1a0806e0"; g.strokeText(w.str, 0, 0); g.fillStyle = w.color; g.fillText(w.str, 0, 0);
    if (w.sub) { g.font = "900 24px ui-rounded, system-ui, sans-serif"; const at = w.size * .5 + 16; g.strokeText(w.sub, 0, at); g.fillStyle = "#ffd45e"; g.fillText(w.sub, 0, at); }
    g.restore();
  }
}
// What must be done, and what is left to do it with.
function board(g, s) {
  const full = s.got >= s.goal;
  text(g, "gold", 34, 108, 13, "#ffdf9a", "left", 700);
  g.font = "900 34px ui-rounded, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = full ? "#fff6c0" : "#ffd45e"; g.fillText(fmt(s.got), 34, 134);
  const w = g.measureText(fmt(s.got)).width; text(g, "/ " + fmt(s.goal), 40 + w, 137, 18, "#ffffffb0", "left", 800);
  const most = allow(s, s.law);
  if (most < 9) text(g, "pours", 258, 108, 13, "#b9d4ff", "center", 700);
  if (most < 9) for (let i = 0; i < most; i++) drop(g, 258 + (i - (most - 1) / 2) * 11, 136, i < s.pours ? "#b9d4ff" : "#ffffff20");
  text(g, "strikes", 366, 108, 13, "#ffb59a", "right", 700);
  text(g, s.strikes, 366, 134, 30, s.strikes <= 6 ? "#ff6a50" : "#fff", "right", 900);
  if (s.law) { box(g, 60, 154, 280, 22, 11, "#ff5a3a30"); text(g, LAWS[s.law], 200, 166, 13, "#ffd9cc", "center", 800); }
}
function drop(g, x, y, fill) { g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + 9, y + 2, x + 6, y + 6); g.arc(x, y + 3, 6.7, .45, Math.PI - .45); g.quadraticCurveTo(x - 9, y + 2, x, y - 10); g.fillStyle = fill; g.fill(); }
// Choosing: the jar you have, above the three cards.
function plan(g, s) {
  const at = ([x, y]) => [200 + (x - 200) * .72, 126 + (y - 282) * .56];
  text(g, "your jar", 34, 108, 13, "#aeb8dd", "left", 700);
  line(g, [{ x: 66, y: 112 }, { x: 66, y: 258 }, { x: 200, y: 286 }, { x: 334, y: 258 }, { x: 334, y: 112 }], "#ffffff40", 3);
  for (let i = 0; i < 8; i++) {
    const p = s.pegs[i], [x, y] = at(SOCKETS[i]);
    if (p) piece(g, p.id, x, y, 17, 0, { count: p.id === "pearl" ? p.n : null }); else ring(g, x, y, 6, "#ffffff30", 2);
  }
}
function choosing(g, s) {
  const q = s.placing, move = q.id === "move";
  text(g, move ? q.from < 0 ? "Tap the piece to move" : "Tap where it goes" : "Tap a spot for the " + PIECES[q.id].name, 200, 208, 20, "#fff", "center", 900);
  for (let i = 0; i < 8; i++) {
    const [x, y] = SOCKETS[i], on = s.aim === i, beat = .5 + .5 * Math.sin(s.real * 5 + i);
    if (move && q.from === i) ring(g, x, y, PR + 9, "#ffffff", 4);
    else if (move && q.from < 0 && !s.pegs[i]) continue;
    else { g.setLineDash([6, 5]); ring(g, x, y, PR + 8, on ? "#ffffff" : "#ffffff" + (beat > .5 ? "90" : "60"), on ? 4 : 2); g.setLineDash([]); }
    if (on && !move) piece(g, q.id, x, y, PR, 0);
  }
  text(g, "Jar " + (s.jar + 1) + ": fill " + fmt(goalOf(s, s.jar + 1)), 200, 668, 18, "#ffd45e", "center", 900);
  if (s.next.law) text(g, LAWS[s.next.law], 200, 694, 15, "#ffd9cc");
  if (!move) text(g, PIECES[q.id].line, 200, 724, 13, "#cfd6f4", "center", 700);
}
// The first jar is the whole lesson, one line at a time.
function teach(g, s) {
  if (s.jar > 2 || s.wait || s.over || s.done) return;
  const say = (a, c, b) => { text(g, a, 200, 686, 16, c); if (b) text(g, b, 200, 712, 14, "#ffffffb0", "center", 700); };
  if (s.jar === 1) {
    // The first jar is one long ride: nothing asks for a pour until a pour would fill it.
    if (s.pot >= s.goal - s.got) say("Now hold: it turns to lead.", "#b9d4ff", "The next thing it hits pours it all in.");
    else if (!s.banks) say("Finger up: it bounces.", "#ffb59a", "Light all eight and the pot doubles.");
    else say("Hold in mid air to steer it.", "#b9d4ff", "Let go before it lands. That costs nothing.");
  } else if (s.banks < 1) say("Now you only get " + allow(s, s.law) + " pours a jar.", "#ffd45e", "Fill it in one pour and win back a ball.");
}
const HEAT = [[196, 30, 60], [240, 48, 52], [255, 104, 34], [255, 188, 56], [255, 248, 214]];
function heatColor(h) {
  // Rounded, so the cache of glows stays small.
  const at = Math.round(clamp(h, 0, 1) * 12) / 12 * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(at)), f = at - i;
  return "rgb(" + HEAT[i].map((v, n) => Math.round(v + (HEAT[i + 1][n] - v) * f)).join(",") + ")";
}
const airs = new Map();
function air(name, colors, light) {
  let c = airs.get(name);
  if (!c) { c = document.createElement("canvas"); c.width = 400; c.height = 760; const g = c.getContext("2d"), f = g.createLinearGradient(0, 0, 0, 760); colors.forEach((q, i) => f.addColorStop(i / 3, q)); g.fillStyle = f; g.fillRect(0, 0, 400, 760); glow(g, 200, 410, 310, light, .55); airs.set(name, c); }
  return c;
}
// The air in the room: embers rising while the jar is rubber, weight raining down while it is lead.
function room(g, s, m) {
  // Each of the two airs is painted once; turning is only a matter of which sheet lies on top.
  if (m < 1) g.drawImage(air("warm", ["#0c0408", "#24080f", "#43140f", "#14060a"], "#7a2418"), 0, 0, 400, 760);
  if (m > 0) { g.globalAlpha = m; g.drawImage(air("cold", ["#02050b", "#07111f", "#122640", "#060b14"], "#24466e"), 0, 0, 400, 760); g.globalAlpha = 1; }
  if (m < .5) for (let i = 0; i < 34; i++) { const y = 660 - ((s.real * (16 + i % 5 * 7) + i * 71) % 560), x = (i * 97.3) % 392 + 4 + Math.sin(s.real * 1.3 + i) * 9; g.globalAlpha = .5 * Math.min(1, (y - 110) / 200); disc(g, x, y, i % 4 ? 1.3 : 2.4, "#ff9a50"); }
  else for (let i = 0; i < 34; i++) { const y = 110 + ((s.real * (520 + i % 5 * 90) + i * 131) % 540), x = (i * 97.3) % 392 + 4; g.globalAlpha = .1 + (i % 4) * .045; g.fillStyle = "#b9d4ff"; g.fillRect(x, y, i % 5 ? 1.2 : 2, 22 + i % 3 * 12); }
  g.globalAlpha = 1;
  g.fillStyle = m > .5 ? "#0e141f" : "#22100e"; g.fillRect(-20, 648, 440, 160); g.fillStyle = m > .5 ? "#39547a" : "#8a4228"; g.fillRect(-20, 648, 440, 3);
}
const brimOf = s => s.rim + 64;
const level = (s, v) => DEEP + 4 - (DEEP + 4 - brimOf(s)) * clamp(v / s.goal, 0, 1);
// What has been banked stands in the jar as molten gold. The line above it is where it would
// reach if the cloud round the ball were poured in now.
function gold(g, s) {
  const BRIM = brimOf(s), fresh = clamp((s.t - s.broke) / .5, 0, 1), top = level(s, s.got * fresh), would = level(s, s.got + s.pot);
  const wave = x => Math.sin(x * .045 + s.real * 2.6) * 3.4 + Math.sin(x * .019 - s.real * 1.7) * 2.6;
  g.save(); jarPath(g, s); g.closePath(); g.clip();
  if (s.got) {
    g.beginPath(); g.moveTo(L, DEEP + 10); for (let x = L; x <= R; x += 16) g.lineTo(x, top + wave(x)); g.lineTo(R, top + wave(R)); g.lineTo(R, DEEP + 10); g.closePath();
    g.fillStyle = "#7a440c30"; g.fill();
    g.beginPath(); for (let x = L; x <= R; x += 16) g[x === L ? "moveTo" : "lineTo"](x, top + wave(x)); g.strokeStyle = "#ffe9a0"; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 9; i++) { const y = DEEP - ((s.real * (10 + i % 4 * 6) + i * 47) % Math.max(20, DEEP - top)); g.globalAlpha = .5; disc(g, L + 20 + (i * 83) % 292, y, 1.5 + i % 3, "#ffe9a0"); } g.globalAlpha = 1;
  }
  if (s.pot > 0 && !s.wait) {
    const brim = s.got + s.pot >= s.goal, beat = .5 + .5 * Math.sin(s.real * (brim ? 12 : 4));
    g.globalAlpha = brim ? .7 + .3 * beat : .45; g.setLineDash([9, 7]); g.lineDashOffset = -s.real * 24; line(g, [{ x: L, y: would }, { x: R, y: would }], brim ? "#fff6c0" : "#ffd45e", brim ? 4 : 2); g.setLineDash([]); g.globalAlpha = 1;
    if (brim) glow(g, 200, BRIM, 190, "#ffc040", .2 + .2 * beat);
  }
  g.restore();
  // The brim: reach it and the jar is full.
  for (const [x, way] of [[L, -1], [R, 1]]) { g.beginPath(); g.moveTo(x + way * 4, BRIM); g.lineTo(x + way * 18, BRIM - 9); g.lineTo(x + way * 18, BRIM + 9); g.closePath(); g.fillStyle = "#ffd45e"; g.fill(); glow(g, x + way * 10, BRIM, 24, "#ffc040", .7); }
}
function wake(g, s, hot, m) {
  const t = s.trail; if (t.length < 2) return;
  const b = s.ball, pts = [[b.x, b.y], ...t], n = pts.length, heavy = s.heavy;
  g.save(); g.globalCompositeOperation = "lighter";
  const ribbon = (wide, color, a) => {
    const left = [], right = [];
    for (let i = 0; i < n; i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1, w = wide * (1 - i / n); left.push([pts[i][0] - dy / d * w, pts[i][1] + dx / d * w]); right.push([pts[i][0] + dy / d * w, pts[i][1] - dx / d * w]); }
    g.beginPath(); left.concat(right.reverse()).forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.globalAlpha = a; g.fillStyle = color; g.fill();
  };
  if (heavy) { ribbon(BALL, "#6f98d8", .3); ribbon(BALL * .35, "#dbe8ff", .35); }
  else {
    ribbon(BALL * (.95 + hot * .35), heatColor(hot * .3), .26 + hot * .1); ribbon(BALL * .65, heatColor(hot * .6), .3); ribbon(BALL * .24, heatColor(.3 + hot * .6), .5);
    // Past a certain heat it throws sparks.
    if (hot > .35) for (let i = 2; i < n; i += 2) { const j = i * 3.7 + Math.floor(s.real * 20); g.globalAlpha = (1 - i / n) * hot; disc(g, pts[i][0] + Math.sin(j) * 17, pts[i][1] + Math.cos(j * 1.7) * 17, 2.2, "#ffd9a0"); }
  }
  g.restore(); g.globalAlpha = 1;
}
function sphere(g, s, hot, speed) {
  const b = s.ball, heavy = s.heavy, skin = heavy ? "#7f93ab" : heatColor(hot), r = BALL + 3;
  if (heavy) { glow(g, b.x, b.y, 62, "#4f7ec8", .5); g.globalAlpha = .55; for (const [dx, len] of [[-11, 34], [0, 54], [11, 30]]) line(g, [{ x: b.x + dx, y: b.y - r }, { x: b.x + dx, y: b.y - r - len }], "#b9d4ff", 2); g.globalAlpha = 1; }
  else { glow(g, b.x, b.y, 56 + hot * 34, skin, .42 + hot * .14); }
  disc(g, b.x, b.y, r + 13, "#07020470"); disc(g, b.x, b.y, r + 4, "#1a0604e0"); ring(g, b.x, b.y, r + 3, "#ffffff", 2);
  const age = s.t - s.sq.t, squash = age < .17 ? s.sq.a * (heavy ? .7 : 1) * Math.cos(age / .17 * Math.PI * 1.5) * (1 - age / .17) : 0;
  const stretch = squash || heavy ? 0 : clamp(speed / 4200, 0, .24);
  g.save(); g.translate(b.x, b.y);
  const a = squash ? Math.atan2(s.sq.ny, s.sq.nx) : Math.atan2(b.vy, b.vx), along = 1 - squash + stretch;
  g.rotate(a); g.scale(along, 1 / along); g.rotate(-a);
  const f = g.createRadialGradient(-6, -7, 1, 0, 0, r + 1);
  if (heavy) { f.addColorStop(0, "#eef5ff"); f.addColorStop(.28, "#8ea3bf"); f.addColorStop(.75, "#39465c"); f.addColorStop(1, "#141a26"); }
  else { f.addColorStop(0, "#ffffff"); f.addColorStop(.3 + hot * .3, skin); f.addColorStop(1, heatColor(hot * .5)); }
  disc(g, 0, 0, r, f); ring(g, 0, 0, r, heavy ? "#c4d8f6" : "#ffffffb0", heavy ? 2.5 : 1.5);
  if (heavy) for (const [x, y, q] of [[5, 4, 2.4], [-7, 6, 1.8], [8, -6, 1.5]]) disc(g, x, y, q, "#121824");
  g.restore();
  if (s.pot <= 0) return;
  // The pot is a swarm of gold that follows the ball, and its worth rides on top.
  const motes = Math.min(40, Math.round(Math.sqrt(s.pot) * .9));
  for (let i = 0; i < motes; i++) { const q = s.real * (2.2 + i % 4 * .5) + i * 2.399, d = r + 8 + (i % 5) * 4.5; disc(g, b.x + Math.cos(q) * d, b.y + Math.sin(q) * d * .82, 1.6 + (i % 3) * .7, i % 4 ? "#ffd45e" : "#fff4c0"); }
  
  // The one big number. It swells as the pot nears what the jar still needs, and a ring round
  // the ball closes with it: whole and white means a pour now fills the jar.
  const need = Math.max(1, s.goal - s.got), part = clamp(s.pot / need, 0, 1), fills = part >= 1, beat = .5 + .5 * Math.sin(s.real * 14);
  g.beginPath(); g.arc(b.x, b.y, r + 9, -Math.PI / 2, -Math.PI / 2 + TAU * part); g.strokeStyle = fills ? "#ffffff" : "#ffd45e"; g.lineWidth = fills ? 6 + beat * 3 : 4.5; g.stroke();
  if (fills) glow(g, b.x, b.y, 90, "#ffe27a", .35 + .3 * beat);
  const size = Math.round(24 + 26 * part + (fills ? beat * 4 : 0)), above = b.y - 36 - size * .5, under = b.y + 44 + size * .5, mult = s.mult * s.shine, word = fmt(s.pot);
  let y = b.y < 270 || busy(s, above) && !busy(s, under) ? under : above; while (y < 560 && busy(s, y)) y += 22; // Never on top of a word.
  g.font = "900 " + size + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = "#1a0806e0";
  const half = g.measureText(word).width / 2, x = clamp(b.x, 40 + half, 326 - half);
  g.strokeText(word, x, y); g.fillStyle = fills ? "#ffffff" : "#ffe69a"; g.fillText(word, x, y);
  if (mult > 1) { const big = mult >= 100 ? 17 : 14; disc(g, x + half + big + 3, y - size * .25, big, s.shine > 1 ? "#fff6c0" : "#ffd45e"); text(g, "×" + mult, x + half + big + 3, y - size * .25 + .5, 13, "#3a1808", "center", 900); }
  if (fills) text(g, "FILLS IT", x, y + (y > b.y ? 1 : -1) * (size * .5 + 10), 15, "#ffffff", "center", 900);
}
function jarPath(g, s) {
  g.beginPath(); g.moveTo(L, s.rim); g.lineTo(L, LOW); g.lineTo(200, DEEP); g.lineTo(R, LOW); g.lineTo(R, s.rim);
}
// One wall of the jar. Rubber walls belly out where they are struck and shiver; lead ones do not give.
function wall(g, s, ax, ay, bx, by, m) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len;
  for (let i = 1; i <= 24; i++) {
    const u = i / 24, x = ax + dx * u, y = ay + dy * u; let push = 0;
    for (const h of s.hits) { const age = s.t - h.t; if (h.what >= 0 || h.lead || age > .5) continue; const d = Math.abs((h.x - ax) * ny - (h.y - ay) * nx); if (d > 8) continue; const far = Math.hypot(h.x - x, h.y - y); push += Math.min(18, h.v / 45) * Math.exp(-far * far / 2400) * Math.cos(age * 34) * Math.pow(1 - age / .5, 2); }
    const slack = push * (1 - m) * Math.min(1, u * 5, (1 - u) * 5);
    g.lineTo(x - nx * slack, y - ny * slack);
  }
}
function glass(g, s, m) {
  g.save(); g.lineCap = g.lineJoin = "round";
  const path = () => { g.beginPath(); g.moveTo(L, s.rim); wall(g, s, L, s.rim, L, LOW, m); wall(g, s, L, LOW, 200, DEEP, m); wall(g, s, 200, DEEP, R, LOW, m); wall(g, s, R, LOW, R, s.rim, m); };
  g.beginPath(); g.moveTo(L - 7, LOW + 2); g.lineTo(200, DEEP + 7); g.lineTo(R + 7, LOW + 2); g.lineTo(R + 7, 640); g.quadraticCurveTo(R + 7, 650, R - 6, 650); g.lineTo(L + 6, 650); g.quadraticCurveTo(L - 7, 650, L - 7, 638); g.closePath(); g.fillStyle = m > .5 ? "#2c3b56" : "#ff9a701c"; g.fill();
  const glowing = m > .5 ? "#6f9ce030" : "#ff6a4038", edge = m > .5 ? "#a8c4f0" : "#ffb090";
  path(); g.strokeStyle = glowing; g.lineWidth = 16 + m * 4; g.stroke(); path(); g.strokeStyle = edge; g.lineWidth = 2.5 + m * 4.5; g.stroke();
  g.strokeStyle = "#ffffff30"; g.lineWidth = 6; g.beginPath(); g.moveTo(L + 10, s.rim + 22); g.lineTo(L + 10, LOW - 80); g.stroke();
  // Where lead strikes, it cracks light.
  for (const h of s.hits) { const age = s.t - h.t; if (!h.lead || age > .3) continue; g.globalAlpha = 1 - age / .3; for (let i = -3; i <= 3; i++) { const a = Math.atan2(h.ny, h.nx) + i * .48, q = 14 + h.v / 22 * (i % 2 ? .55 : 1); line(g, [{ x: h.x, y: h.y }, { x: h.x + Math.cos(a) * q * .55 + i * 2, y: h.y + Math.sin(a) * q * .55 }, { x: h.x + Math.cos(a) * q, y: h.y + Math.sin(a) * q }], "#e4efff", 2.2); } g.globalAlpha = 1; }
  for (const x of [L, R]) { disc(g, x, s.rim, 7 + m, edge); glow(g, x, s.rim, 22, edge, .7); }
  // The line a ball must not cross, and it wakes as the ball climbs toward it.
  const OUT = s.rim - BALL, near = s.wait || s.placing ? 0 : clamp((s.rim + 190 - s.ball.y) / 190, 0, 1) * (s.ball.vy < 0 ? 1 : .4);
  g.setLineDash([4, 8]); g.strokeStyle = near > .45 ? "#ff6a50" : "#ffffff"; g.globalAlpha = .22 + near * .75; g.lineWidth = 2 + near * 2; g.beginPath(); g.moveTo(L + 12, OUT); g.lineTo(R - 12, OUT); g.stroke(); g.setLineDash([]);
  if (near > .5) glow(g, s.ball.x, OUT, 80 * near, "#ff5030", near * .5);
  g.restore();
}
// The old jar, in pieces. It goes by the real clock, so it keeps falling behind the cards.
function shards(g, s) {
  const age = s.real - s.shatter; if (!(age < .9)) return;
  g.globalAlpha = 1 - age / .9;
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? R : L, y = s.rim + 20 + (i * 67) % 390, vx = (side === L ? -1 : 1) * (20 + i * 29 % 110) + (i % 5 - 2) * 40, x = side + vx * age, py = y - (60 + i * 17 % 130) * age + 620 * age * age, a = age * (3 + i % 5) * (i % 2 ? 1 : -1), q = 10 + i % 4 * 6;
    g.beginPath(); g.moveTo(x + Math.cos(a) * q, py + Math.sin(a) * q); g.lineTo(x + Math.cos(a + 2.3) * q * .7, py + Math.sin(a + 2.3) * q * .7); g.lineTo(x + Math.cos(a + 4) * q * .5, py + Math.sin(a + 4) * q * .5); g.closePath(); g.fillStyle = "#d8ecff90"; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 1.2; g.stroke();
  }
  g.globalAlpha = 1;
}
// Where it will go. The bright road is what happens if the finger stays as it is; the faint
// one is the other choice. A number is what that strike adds, a drop is what a pour would
// bank, a cross means it leaves the jar there.
function paths(g, s) {
  const OUT = s.rim - BALL;
  const walk = (heavy, hits) => {
    const b = { ...s.ball }, dots = [], marks = []; let out = false;
    for (let i = 0, n = 0; i < 230 && n < hits; i++) {
      const h = fly(b, heavy, s, STEP);
      if (h) { marks.push(h); n++; }
      if (b.y < OUT) { out = true; dots.push([b.x, OUT, n]); break; }
      if (i % 5 === 4) dots.push([b.x, b.y, n]);
    }
    return { dots, marks, out };
  };
  for (const heavy of [!s.heavy, s.heavy]) {
    const mine = heavy === s.heavy, { dots, marks, out } = walk(heavy, mine ? heavy ? 1 : 3 : 1), c = heavy ? "#b9d4ff" : "#ffc090";
    for (let i = 1; i < dots.length; i++) { const [x, y, n] = dots[i]; g.globalAlpha = mine ? [.95, .55, .3][n] ?? .3 : .42; disc(g, x, y, mine ? [4, 3, 2.3][n] ?? 2 : 2.2, c); }
    for (let i = 0; i < marks.length; i++) { const h = marks[i]; g.globalAlpha = mine ? 1 - i * .28 : .5; ring(g, h.x, h.y, mine ? 9 : 7, c, mine ? 2.5 : 1.8); }
    g.globalAlpha = 1;
    const h = marks[0];
    // The next piece it will light stands out before it gets there.
    if (mine && !heavy && h && h.what >= 0 && !s.lit[h.what]) { const [x, y] = SOCKETS[h.what]; ring(g, x, y, PR + 5, "#07020490", 7); ring(g, x, y, PR + 5, "#ffffff", 2.5); }
    // Where the first lead hit would pour the gold: a fat bright drop if that fills the jar.
    if (h && heavy && s.pot > 0 && s.pours > 0) {
      const q = pourOf(s, h.what, h.v), lost = s.law === "dregs" && q.pot < s.goal / 4, fills = !lost && q.pot >= s.goal - s.got;
      g.save(); g.translate(h.x, h.y - 8); if (fills) { const k = 1.7 + .25 * Math.sin(s.real * 14); g.scale(k, k); glow(g, 0, 0, 26, "#ffe27a", .8); }
      g.globalAlpha = mine ? 1 : .85; drop(g, 0, 0, lost ? "#8a94a8" : fills ? "#ffffff" : "#ffd45e"); g.restore(); g.globalAlpha = 1;
    }
    if (out) { const [x] = dots.at(-1); g.globalAlpha = mine ? 1 : .45; for (const [w, col] of mine ? [[9, "#2a0806"], [5, "#ff4a34"]] : [[2.5, "#ff4a34"]]) { line(g, [{ x: x - 9, y: OUT - 9 }, { x: x + 9, y: OUT + 9 }], col, w); line(g, [{ x: x + 9, y: OUT - 9 }, { x: x - 9, y: OUT + 9 }], col, w); } }
    g.globalAlpha = 1;
  }
}
