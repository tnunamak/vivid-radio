// One cake, and every child has to believe they got the best piece. Nobody counts anything:
// drag the knife and watch their faces. They do not all love the same things, so the fair
// cut is hardly ever down the middle, and the best one leaves every single child gloating.
// The surprise is in the children: a birthday girl who has to win, a baby who wants the
// littlest, twins who only watch each other, a sneeze that spins the whole table.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, sky } from "../kit/ink.mjs";

const CX = 200, CY = 432, HALF = 116, FACE = 49;
const SEATS = { 2: [[68, 224], [332, 654]], 3: [[68, 224], [332, 224], [200, 660]], 4: [[68, 224], [332, 224], [68, 654], [332, 654]] };
const HUES = ["#ff6b5e", "#3fb8ff", "#8ed636", "#b77bff"];
const SKIN = ["#ffd3a8", "#e9a974", "#a86b45", "#ffe0c2", "#c98a5c"], HAIR = ["#3a2116", "#e8a024", "#14121c", "#b0421c", "#6b4323"];
const PASS = -.07, GLAD = .02, BEST = .09;

// ---- the arithmetic nobody sees ----
const SQUARE = () => [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]];
function clip(poly, c, side) {
  const out = [], at = p => (p[0] * c.nx + p[1] * c.ny - c.d) * side;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], u = at(a), v = at(b);
    if (u <= 0) out.push(a);
    if (u < 0 && v > 0 || u > 0 && v < 0) { const t = u / (u - v); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
  }
  return out;
}
function measure(poly) {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], w = p[0] * q[1] - q[0] * p[1]; a += w; x += (p[0] + q[0]) * w; y += (p[1] + q[1]) * w; }
  a /= 2; return a > 1 ? { area: a / (4 * HALF * HALF), x: x / (6 * a), y: y / (6 * a) } : { area: 0, x: 0, y: 0 };
}
const seatDir = (seat, angle) => { const x = seat[0] - CX, y = seat[1] - CY, l = Math.hypot(x, y) || 1, c = Math.cos(-angle), s = Math.sin(-angle); return [(x * c - y * s) / l, (x * s + y * c) / l]; };
// Each cut takes a slice off what is left. The smaller side goes to whoever sits behind it,
// and the last cut shares the rest between the last two.
function serve(cuts, kids, angle) {
  let rest = { poly: SQUARE(), cuts: [] };
  const pieces = [], owner = kids.map(() => -1), seats = SEATS[kids.length], free = () => kids.map((_, i) => i).filter(i => owner[i] < 0);
  const give = (kid, piece) => { owner[kid] = pieces.length; pieces.push({ ...piece, kid }); };
  for (const c of cuts) {
    const sides = [-1, 1].map(side => { const poly = clip(rest.poly, c, side); return { poly, side, ...measure(poly), cuts: [...rest.cuts, { ...c, side }] }; });
    if (sides[0].area < .015 || sides[1].area < .015) continue;
    const left = free(), lean = (kid, p, q) => { const dir = seatDir(seats[kid], angle), l = Math.hypot(p.x - q.x, p.y - q.y) || 1; return (dir[0] * (p.x - q.x) + dir[1] * (p.y - q.y)) / l; };
    if (left.length === 2) {
      const [i, j] = left, [a, b] = sides;
      if (lean(i, a, b) + lean(j, b, a) >= lean(i, b, a) + lean(j, a, b)) { give(i, a); give(j, b); } else { give(i, b); give(j, a); }
      rest = null; break;
    }
    const [small, big] = sides[0].area <= sides[1].area ? sides : [sides[1], sides[0]];
    let who = left[0]; for (const i of left) if (lean(i, small, big) > lean(who, small, big)) who = i;
    give(who, small); rest = big;
  }
  return { pieces, rest: rest && { ...rest, ...measure(rest.poly) }, owner };
}
// How much of one piece, to one child. A topping under the knife is shared.
function worthTo(kid, piece, items) {
  let got = kid.size * piece.area, all = kid.size;
  for (const q of items) {
    const w = kid.likes.includes(q.t), h = kid.hates === q.t; if (!w && !h) continue; if (w) all += 1;
    let part = 1; for (const c of piece.cuts) part = Math.min(part, clamp(.5 + (q.x * c.nx + q.y * c.ny - c.d) * c.side * -1 / 18, 0, 1));
    got += w ? part : -.14 * part;
  }
  return got / all;
}
// What each child feels. Most hold their share against the best anyone else is getting; the
// odd ones have rules of their own. `envy` is filled with whose plate each one is eyeing.
function feelings(table, kids, items, envy = []) {
  const waiting = table.owner.filter(o => o < 0).length, part = Math.max(1, waiting);
  const served = i => table.owner[i] >= 0 ? table.pieces[table.owner[i]] : null, areaOf = i => served(i)?.area ?? (table.rest?.area ?? 0) / part;
  return kids.map((kid, i) => {
    envy[i] = -1;
    if (kid.trait === "twin") { const j = kids.findIndex((q, n) => n !== i && q.trait === "twin"); envy[i] = j; return .16 - Math.abs(areaOf(i) - areaOf(j)) * 2.2; }
    if (kid.trait === "baby") { let low = 9; kids.forEach((_, j) => { if (j !== i && areaOf(j) < low) { low = areaOf(j); envy[i] = j; } }); return clamp(low - areaOf(i), -.6, .6); }
    const share = table.rest ? worthTo(kid, table.rest, items) / part : 0, mine = served(i) ? worthTo(kid, served(i), items) : share;
    let other = 0;
    for (const p of table.pieces) if (p.kid !== i) { const v = worthTo(kid, p, items) - (kids[p.kid].trait === "birthday" ? .15 : 0); if (v > other) { other = v; envy[i] = p.kid; } }
    if (table.rest && waiting > (served(i) ? 0 : 1) && share > other) { other = share; envy[i] = kids.findIndex((_, j) => j !== i && !served(j)); }
    return mine - other - (kid.trait === "birthday" ? .02 : 0);
  });
}
// Is there a way to please everyone? Tried cut by cut, keeping the few best.
export function solve(r, kids, items, angle = 0, pass = PASS, width = 36) {
  let beam = [[]];
  for (let k = 0; k < kids.length - 1; k++) {
    const next = [];
    for (const cuts of beam) for (let n = 0; n < (k ? Math.ceil(width / 4) : width); n++) {
      const a = r() * TAU, c = { nx: Math.cos(a), ny: Math.sin(a), d: r.in(-20, HALF) }, tried = [...cuts, c], m = feelings(serve(tried, kids, angle), kids, items);
      next.push({ tried, v: Math.min(...m) + m.reduce((x, y) => x + y, 0) * .05 });
    }
    next.sort((p, q) => q.v - p.v); beam = next.slice(0, 6).map(p => p.tried);
  }
  return Math.min(...feelings(serve(beam[0], kids, angle), kids, items)) >= pass + .03 ? beam[0] : null;
}
// Would a knife that only ever goes through the middle get away with it?
export function middleWorks(kids, items, angle = 0, pass = PASS) {
  const many = kids.length - 1, lines = Array.from({ length: 8 }, (_, i) => ({ nx: Math.cos(i / 8 * TAU), ny: Math.sin(i / 8 * TAU), d: 0 }));
  const go = cuts => cuts.length === many ? Math.min(...feelings(serve(cuts, kids, angle), kids, items)) >= pass : lines.some(c => go([...cuts, c]));
  return go([]);
}

// ---- the parties ----
const TASTE = { big: { size: 1, likes: [] }, cherry: { size: .12, likes: ["cherry"] }, cream: { size: .12, likes: ["cream"] }, choc: { size: .12, likes: ["choc"] }, corner: { size: .12, likes: ["corner"] }, fruit: { size: .18, likes: ["cherry", "cream"] }, sweet: { size: .18, likes: ["choc", "cream"] } };
const CORNERS = [-1, 1].flatMap(x => [-1, 1].map(y => ({ t: "corner", x: x * (HALF - 20), y: y * (HALF - 20) })));
const TOPS = ["cherry", "cream", "choc"];
// A child is written "taste" or "taste:trait".
function child(word) {
  const [taste, trait = null] = word.split(":"), k = { ...TASTE[taste], likes: TASTE[taste].likes.slice(), trait };
  if (trait === "yuck") k.hates = "cream";
  return k;
}
const CAPTION = { birthday: "the birthday girl!", yuck: "no cream. EVER.", baby: "baby wants a tiny bit", twin: "the twins are watching", shy: "somebody is shy", grab: "sticky fingers...", sneeze: "someone has a cold", change: "a fickle one" };

function scatter(r, types) {
  const items = [];
  for (const t of types) for (let tries = 0; tries < 30; tries++) {
    const q = { t, x: Math.round(r.in(-HALF + 30, HALF - 30)), y: Math.round(r.in(-HALF + 30, HALF - 30)) };
    if ([...items, ...CORNERS].every(p => Math.hypot(p.x - q.x, p.y - q.y) > 46) || tries === 29) { items.push(q); break; }
  }
  return items;
}
const at = (t, x, y) => ({ t, x, y });
// The first parties meet the children one at a time.
const SCRIPT = [
  { who: ["cherry", "big"], items: [at("cherry", -62, -18)], time: 14 },
  { who: ["fruit", "big"], items: [at("cherry", 56, -48), at("cream", 62, 50)], time: 14 },
  { who: ["choc:birthday", "big"], items: [at("cherry", -54, 69), at("choc", 3, 14)], time: 16, meet: "birthday" },
  { who: ["big:yuck", "cherry", "big"], items: [at("cream", -61, 62), at("cream", 50, 11), at("cherry", 0, 5)], time: 16, meet: "yuck" },
  { who: ["big:baby", "cherry", "big"], items: [at("cherry", -46, 30), at("choc", 50, -40)], time: 16, meet: "baby" },
  { who: ["cream", "corner", "big:sneeze"], items: [at("cream", -19, 1), at("cream", -42, -51)], time: 16, meet: "sneeze" },
  { who: ["cherry:shy", "big"], items: [at("cherry", 11, 77), at("choc", 81, 32)], time: 18, meet: "shy" },
  { who: ["cherry:grab", "cherry", "big"], items: [at("cherry", -56, -44), at("cherry", 52, -10), at("cherry", -10, 58)], time: 18, meet: "grab" },
  { who: ["big:twin", "big:twin", "cherry"], items: [at("cherry", 44, -52), at("cream", -30, 30)], time: 18, meet: "twin", turn: .2 },
];
// How near to fair is near enough. Early parties are easy to please.
const passAt = n => n < 10 ? -.13 : n < 16 ? -.1 : PASS;
// Plans a surprise, and says whether the table can still be pleased after it.
function surprise(r, kind, who, items, tilt, turn, pass) {
  const kids = who.map(child), all = [...items, ...CORNERS], i = who.findIndex(w => w.endsWith(":" + kind));
  if (kind === "sneeze") { const by = r.pick([-1, 1]) * r.in(1.1, 2.4); return { event: { kind, kid: i, at: r.in(3.2, 5.5), by }, good: !!solve(r, kids, all, tilt + by + turn * 4, pass) }; }
  if (kind === "grab") {
    const want = kids[i].likes[0], q = items.findIndex(x => x.t === want); if (q < 0) return { good: false };
    return { event: { kind, kid: i, at: r.in(3, 5), item: q, t: want }, good: !!solve(r, kids, [...items.filter((_, n) => n !== q), ...CORNERS], tilt, pass) };
  }
  if (kind === "change") {
    const n = who.findIndex(w => TOPS.includes(w)), to = n >= 0 && TOPS.find(t => t !== who[n] && items.some(q => q.t === t)); if (!to) return { good: false };
    return { event: { kind, kid: n, at: r.in(3.5, 6), t: to }, good: !!solve(r, kids.map((k, m) => m === n ? { ...k, likes: [to] } : k), all, tilt, pass) };
  }
  return { good: true };
}
function invent(s, n) {
  const many = n < 12 ? 3 : s.r.pick([3, 3, 4]), turn = n % 3 === 0 ? 0 : (s.r() < .5 ? -1 : 1) * Math.min(.5, .1 + n * .018), tilt = turn ? s.r.in(-.3, .3) : 0;
  const KINDS = ["birthday", "yuck", "baby", "twin", "shy", "grab", "sneeze", "change"];
  let plan = null;
  for (let tries = 0; tries < 14 && !plan; tries++) {
    const first = s.r.pick(KINDS.filter(k => k !== s.odd)), odd = [first];
    if (n > 15) odd.push(s.r.pick(["birthday", "shy", "baby", "yuck"].filter(k => k !== first)));
    const pool = ["cherry", "cream", "choc", "corner", "fruit", "sweet"], take = () => pool.splice(s.r.int(pool.length), 1)[0], who = [];
    for (const k of odd) {
      if (who.length >= many) break;
      if (k === "twin") who.push("big:twin", "big:twin"); else if (k === "baby" || k === "yuck") who.push("big:" + k); else if (k === "sneeze") who.push("big:sneeze"); else if (k === "change") who.push(TOPS[s.r.int(3)]); else who.push((k === "grab" ? TOPS[s.r.int(3)] : take()) + ":" + k);
    }
    while (who.length < many) who.push(s.r() < .3 ? "big" : take());
    for (let i = who.length - 1; i > 0; i--) { const j = s.r.int(i + 1); [who[i], who[j]] = [who[j], who[i]]; }
    const types = []; for (const w of who) { const k = child(w); for (const t of k.likes) if (t !== "corner") types.push(t); if (k.trait === "grab") types.push(k.likes[0]); if (k.hates) types.push(k.hates, k.hates); }
    if (s.r() < .5) types.push(s.r.pick(TOPS));
    const items = scatter(s.r, types), kids = who.map(child), all = [...items, ...CORNERS];
    if (middleWorks(kids, all, tilt, passAt(n)) || !solve(s.r, kids, all, tilt, passAt(n))) continue;
    const after = surprise(s.r, first, who, items, tilt, turn, passAt(n)); if (!after.good) continue;
    plan = { who, items, turn, tilt, meet: first, event: after.event };
  }
  // Every table that cannot be checked falls back to one that is known to work.
  plan ??= { who: ["cherry", "big"], items: scatter(s.r, ["cherry"]), turn: 0, tilt: 0 };
  return { ...plan, time: Math.max(10, 17 - (n - 9) * .5) };
}
function party(s) {
  const n = ++s.round, written = SCRIPT[n - 1];
  let plan;
  if (written) { plan = { ...written, turn: written.turn ?? 0, tilt: written.turn ? s.r.in(-.3, .3) : 0 }; if (["sneeze", "grab"].includes(written.meet)) plan.event = surprise(s.r, written.meet, written.who, written.items, plan.tilt, plan.turn, passAt(n)).event; }
  else plan = invent(s, n);
  const first = s.r.int(5);
  s.kids = plan.who.map((w, i) => ({ ...child(w), skin: (first + i * 2) % 5, hair: (first + i) % 5, u: 0, level: 2, pop: 0, m: 0, envy: -1, chew: 0, ahh: 0 }));
  const twins = s.kids.filter(k => k.trait === "twin"); if (twins.length === 2) Object.assign(twins[1], { skin: twins[0].skin, hair: twins[0].hair });
  s.items = [...plan.items.map(q => ({ ...q })), ...CORNERS.map(q => ({ ...q }))];
  s.event = plan.event ? { ...plan.event, done: false } : null;
  s.odd = plan.meet ?? "";
  // Early parties are easy to please. Later ones are not.
  s.pass = passAt(n);
  Object.assign(s, { phase: "cut", time: plan.time, left: plan.time, turn: plan.turn, angle: plan.tilt, spin: 0, cuts: [], knife: null, slash: null, clock: 0, mark: null });
  s.emit("party", { n: s.kids.length, turn: !!plan.turn, meet: plan.meet ?? "" });
}

const local = (s, x, y) => { const c = Math.cos(-s.angle), q = Math.sin(-s.angle), dx = x - CX, dy = y - CY; return [dx * c - dy * q, dx * q + dy * c]; };
function lineOf(s, k) {
  if (Math.hypot(k.x2 - k.x1, k.y2 - k.y1) < 36) return null;
  const a = local(s, k.x1, k.y1), b = local(s, k.x2, k.y2), l = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, d = nx * a[0] + ny * a[1];
  if (d < 0) { nx = -nx; ny = -ny; d = -d; }
  return { nx: Math.round(nx * 1000) / 1000, ny: Math.round(ny * 1000) / 1000, d: tenth(d) };
}
const levelOf = (m, pass) => m >= BEST ? 4 : m >= GLAD ? 3 : m >= pass ? 2 : m >= pass - .11 ? 1 : 0;
const tableNow = s => { const line = s.knife && lineOf(s, s.knife); return serve(line ? [...s.cuts, line] : s.cuts, s.kids, s.angle); };
const untouched = s => !s.cuts.length && !(s.knife && lineOf(s, s.knife));

function judge(s) {
  // Whoever has no plate howls.
  const table = serve(s.cuts, s.kids, s.angle), envy = [], m = feelings(table, s.kids, s.items, envy).map((v, i) => table.rest && table.owner[i] < 0 ? -1 : v), dry = m.every(v => v >= s.pass), best = m.every(v => v >= BEST);
  s.phase = "served"; s.clock = 0; s.knife = null; s.kids.forEach((k, i) => { k.m = m[i]; k.envy = envy[i]; });
  // Every dry face counts, so nearly right is worth more than hopelessly wrong.
  const base = m.reduce((sum, v) => sum + (v >= s.pass ? 10 + Math.round(clamp(v, 0, .5) * 100) : 0), 0);
  if (dry) {
    s.streak++; const quick = Math.round(s.left * 2), gain = Math.round((base + quick) * (best ? 3 : 1) * Math.min(3, 1 + (s.streak - 1) * .15));
    s.score += gain; if (best) { s.golden++; if (s.hearts < s.most && s.golden % 3 === 0) { s.hearts++; s.emit("heal"); } }
    s.best = best; s.emit(best ? "gloat" : "happy", { gain });
  } else {
    // The first two parties are for learning whose face means what.
    const spared = s.round <= 2; s.streak = 0; s.best = false; if (!spared) s.hearts--; s.stop = .12; s.score += base; s.emit("tears", { who: m.map((v, i) => v < s.pass ? i : -1).filter(i => i >= 0), n: s.kids.length, gain: base, spared });
  }
}

export default {
  id: "cake", name: "Nobody Cries", how: "Drag a knife across. Lift when every face is happy.", material: "clay", tip: "A sliver with the cherry can beat half a cake. It depends who is looking.", tint: "#6b1f4e",
  music: { root: 5, bpm: 112 }, bloom: .1, cover: .62, demo: 1, unseen: ["k", "items", "event"],
  tune: { pace: [1, .6, 1.6] },
  begin(s) { Object.assign(s, { round: 0, streak: 0, golden: 0, best: false, odd: "", hearts: 3, most: 3, meter: 1, heat: .3 }); party(s); },
  step(s, i, dt) {
    s.clock += dt;
    if (s.phase === "cut") {
      // The candles are only a bonus for being quick. They never cut for you.
      const spun = s.spin * Math.min(1, dt * 7); s.spin -= spun; s.angle += s.turn * dt + spun; s.left = Math.max(0, s.left - dt / s.k.pace);
      const e = s.event;
      if (e && !e.done) {
        const kid = s.kids[e.kid], [x, y] = SEATS[s.kids.length][e.kid];
        kid.ahh = e.kind === "sneeze" ? clamp(1 - (e.at - s.clock) / 1.4, 0, 1) : e.kind === "grab" ? clamp(1 - (e.at - s.clock) / 1.1, 0, 1) : 0;
        if (s.clock >= e.at) {
          e.done = true; kid.ahh = 0; kid.pop = 1;
          if (e.kind === "sneeze") { s.spin = e.by; s.emit("sneeze", { x, y }); }
          else if (e.kind === "grab") { const q = s.items[e.item], c = Math.cos(s.angle), n = Math.sin(s.angle); s.items.splice(e.item, 1); e.tx = q.x; e.ty = q.y; kid.chew = 2.2; s.emit("grab", { x, y, fx: CX + q.x * c - q.y * n, fy: CY + q.x * n + q.y * c, t: q.t }); }
          else { kid.likes = [e.t]; s.emit("fancy", { x, y }); }
        }
      }
      // A finger put down early is remembered: the knife starts as soon as there is cake to cut.
      if (i.down && !s.knife) { s.knife = { x1: i.x, y1: i.y, x2: i.x, y2: i.y }; s.mark = { x: i.x, y: i.y, n: 0 }; s.emit("knife", { x: i.x, y: i.y }); }
      if (s.knife) {
        if (i.down || i.released) { s.knife.x2 = i.x; s.knife.y2 = i.y; }
        // The blade whispers as it goes.
        if (s.mark && Math.hypot(i.x - s.mark.x, i.y - s.mark.y) > 34) { s.mark = { x: i.x, y: i.y, n: s.mark.n + 1 }; s.emit("slide", { x: i.x, y: i.y, n: s.mark.n, deep: Math.hypot(i.x - CX, i.y - CY) < HALF * 1.2 }); }
        if (!i.down) {
          const line = i.released && lineOf(s, s.knife), k = s.knife; s.knife = null;
          if (line && serve([...s.cuts, line], s.kids, s.angle).pieces.length > serve(s.cuts, s.kids, s.angle).pieces.length) {
            s.cuts.push(line); s.slash = { at: s.real, x1: k.x1, y1: k.y1, x2: k.x2, y2: k.y2 }; s.emit("cut", { n: s.cuts.length, ...k });
            if (serve(s.cuts, s.kids, s.angle).rest === null) judge(s);
          }
        }
      }
    } else if (s.clock > (s.best ? 1.8 : 1.6) || (i.pressed && s.clock > .55)) { // A tap hurries the next cake in.
      if (s.hearts <= 0) s.end("The party ended in tears."); else party(s);
    }
    // Faces.
    const envy = [], m = s.phase === "served" ? s.kids.map(k => k.m) : untouched(s) ? null : feelings(tableNow(s), s.kids, s.items, envy);
    let sum = 0;
    s.kids.forEach((k, n) => {
      const v = m ? m[n] : null, level = v == null ? 2 : levelOf(v, s.pass), to = v == null ? 0 : clamp(v >= s.pass ? .25 + (v - Math.min(0, s.pass)) * 4 : -.45 + (v - s.pass) * 5, -1, 1);
      if (s.phase === "cut") k.envy = v == null ? -1 : envy[n];
      k.u += (to - k.u) * Math.min(1, dt * 13); k.pop = Math.max(0, k.pop - dt * 3.5); k.chew = Math.max(0, k.chew - dt); sum += level;
      if (level !== k.level) { if (s.phase === "cut") s.emit("mood", { n, up: level > k.level, level }); k.level = level; k.pop = 1; }
    });
    s.meter = s.phase === "cut" ? s.left / s.time : 0;
    s.heat = clamp(.2 + s.round * .04 + (s.event && !s.event.done ? .15 : 0), 0, 1);
    s.note = s.streak > 1 ? "×" + Math.min(3, 1 + (s.streak - 1) * .15).toFixed(1) : "";
  },
  draw(g, s) {
    cloth(g, s);
    const served = s.phase === "served", table = served ? serve(s.cuts, s.kids, s.angle) : tableNow(s), seats = SEATS[s.kids.length], dry = served && s.kids.every(k => k.m >= s.pass);
    // The plate, then every piece of cake, pulled a little apart and tinted for its owner.
    glow(g, CX, CY, 230, "#ffcf8a", .25);
    disc(g, CX + 6, CY + 14, 176, "#0005"); disc(g, CX, CY, 174, "#e9a93a"); disc(g, CX, CY, 168, "#3b0e38"); ring(g, CX, CY, 156, "#ffd27a55", 2);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU + s.angle; disc(g, CX + Math.cos(a) * 171, CY + Math.sin(a) * 171, 2.4, "#fff3c4"); }
    // Arrows round the rim say which way it turns.
    if (s.turn && !served) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + s.real * s.turn * 3, way = Math.sign(s.turn); g.beginPath(); g.arc(CX, CY, 162, a, a + way * .34, way < 0); stroke(g, "#ffe27a", 4); const e = a + way * .34; g.beginPath(); g.moveTo(CX + Math.cos(e - way * .07) * 154, CY + Math.sin(e - way * .07) * 154); g.lineTo(CX + Math.cos(e + way * .02) * 162, CY + Math.sin(e + way * .02) * 162); g.lineTo(CX + Math.cos(e - way * .07) * 170, CY + Math.sin(e - way * .07) * 170); stroke(g, "#ffe27a", 4); }
    const bits = table.pieces.map(p => ({ ...p, hue: HUES[p.kid] })); if (table.rest) bits.push({ ...table.rest, hue: null });
    const go = served ? ease(clamp((s.clock - .45) / .6, 0, 1)) : 0;
    // A fresh cut springs apart and wobbles.
    const since = s.slash ? s.real - s.slash.at : 9, spring = since < 1 ? Math.exp(-6 * since) * Math.cos(since * 24) : 0;
    for (const p of bits) {
      const c = Math.cos(s.angle), q = Math.sin(s.angle), px = p.x * c - p.y * q, py = p.x * q + p.y * c, apart = bits.length > 1 ? (served ? .2 : .11) + spring * .22 : 0;
      let ox = px * apart, oy = py * apart, size = 1;
      if (served && p.kid != null && go > 0) { const seat = seats[p.kid], tx = mix(CX, seat[0], .56) - CX - px, ty = mix(CY, seat[1], .56) - CY - py; ox = mix(ox, tx, go); oy = mix(oy, ty, go); size = 1 - go * .38; }
      g.save(); g.translate(CX + px + ox, CY + py + oy); g.scale(size * (1 + spring * .05), size * (1 - spring * .05)); g.translate(-px, -py); g.rotate(s.angle);
      cake(g, p, s.items, p.hue);
      g.restore();
    }
    // While the knife is moving, crumbs trot from each piece to the child it is meant for.
    if (!served) for (const p of table.pieces) {
      const c = Math.cos(s.angle), q = Math.sin(s.angle), x = CX + (p.x * c - p.y * q) * 1.1, y = CY + (p.x * q + p.y * c) * 1.1, [tx, ty] = seats[p.kid];
      for (let n = 0; n < 5; n++) { const f = ((n + s.real * 2) % 5) / 5, e = f * .7; disc(g, mix(x, tx, e), mix(y, ty, e), 5 - f * 2, "#fff"); disc(g, mix(x, tx, e), mix(y, ty, e), 3.6 - f * 1.6, HUES[p.kid]); }
    }
    const k = s.knife, look = k ? { x: k.x2, y: k.y2 } : { x: CX, y: CY };
    s.kids.forEach((kid, i) => {
      const [x, y] = seats[i], enter = served ? 1 : clamp((s.clock - i * .09) / .28, 0, 1), big = enter < 1 ? 1.2 * enter - .2 * enter * enter + Math.sin(enter * Math.PI) * .18 : 1;
      const u = served ? mix(kid.u, clamp(kid.m >= s.pass ? .4 + kid.m * 4 : -.8 + (kid.m - s.pass) * 3, -1, 1), ease(clamp(s.clock / .3, 0, 1))) : kid.u;
      const eyed = kid.envy >= 0 && u < -.15 ? seats[kid.envy] : null, crier = served && !dry ? s.kids.findIndex(q => q.m < s.pass) : -1;
      g.save(); g.translate(x, y); g.scale(Math.max(.01, big), Math.max(.01, big)); g.translate(-x, -y);
      face(g, s, kid, i, x, y, u, { party: served && dry, served, look: eyed ? { x: eyed[0], y: eyed[1] } : served && u > 0 && crier >= 0 ? { x: seats[crier][0], y: seats[crier][1] } : look, glare: !!eyed, taunt: served && u > .4 && crier >= 0 });
      g.restore();
      wish(g, kid, x, y + (y < CY ? -74 : 74), HUES[i], served);
    });
    // The thief's arm stretches all the way out to the plate, and snaps back with the prize.
    const e = s.event;
    if (e?.kind === "grab" && !served) {
      const kid = s.kids[e.kid], out = e.done ? clamp((kid.chew - 1.8) / .4, 0, 1) : ease(kid.ahh);
      if (out > 0) {
        const [x, y] = seats[e.kid], c = Math.cos(s.angle), n = Math.sin(s.angle), q = e.done ? { x: e.tx, y: e.ty } : s.items[e.item], tx = CX + q.x * c - q.y * n, ty = CY + q.x * n + q.y * c;
        const sx = x + (x < CX ? 30 : -30), sy = y + 40, hx = mix(sx, tx, out), hy = mix(sy, ty, out), wave = Math.sin(out * Math.PI) * 26;
        g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + hx) / 2 + wave, (sy + hy) / 2 - wave, hx, hy); stroke(g, "#3b1c26", 19); stroke(g, SKIN[kid.skin], 14);
        disc(g, hx, hy, 15, "#3b1c26"); disc(g, hx, hy, 12.5, SKIN[kid.skin]); for (let i = -1; i <= 1; i++) disc(g, hx + i * 8, hy + 11, 4.5, SKIN[kid.skin]);
        if (e.done) topping(g, e.t, hx, hy, 1.1);
      }
    }
    // The blade sweeps through where the finger went.
    if (since < .35) {
      const q = s.slash, dx = q.x2 - q.x1, dy = q.y2 - q.y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, head = clamp(since / .09, 0, 1), from = { x: q.x1 - ux * 170, y: q.y1 - uy * 170 }, to = { x: q.x2 + ux * 170, y: q.y2 + uy * 170 }, fade = 1 - since / .35;
      g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = fade;
      for (const [c, w] of [["#ff8fb8", 22], ["#fff0c0", 10], ["#ffffff", 4]]) { g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(mix(from.x, to.x, head), mix(from.y, to.y, head)); stroke(g, c, w * fade + 1); }
      g.restore();
    }
    // The knife.
    if (k && Math.hypot(k.x2 - k.x1, k.y2 - k.y1) > 8) {
      const a = Math.atan2(k.y2 - k.y1, k.x2 - k.x1), long = Math.hypot(k.x2 - k.x1, k.y2 - k.y1), real = !!lineOf(s, k);
      g.save(); g.translate(k.x1, k.y1); g.rotate(a);
      g.setLineDash([9, 8]); g.lineDashOffset = -s.real * 30; g.beginPath(); g.moveTo(-300, 0); g.lineTo(500, 0); stroke(g, real ? "#ffffffaa" : "#fff5", 2); g.setLineDash([]);
      // The score it leaves in the icing, from where it went in to where it is.
      if (real) { g.beginPath(); g.moveTo(0, 0); g.lineTo(long, 0); stroke(g, "#ff6fa055", 14); g.beginPath(); g.moveTo(0, 0); g.lineTo(long, 0); stroke(g, "#ffffff", 4.5); }
      g.translate(long, 0);
      g.beginPath(); g.moveTo(26, 0); g.quadraticCurveTo(6, -17, -22, -18); g.lineTo(-112, -16); g.lineTo(-112, 3); g.closePath(); g.fillStyle = "#dce9f7"; g.fill(); stroke(g, "#56698a", 2);
      g.beginPath(); g.moveTo(22, -1); g.lineTo(-112, -3); g.lineTo(-112, 2); g.closePath(); g.fillStyle = "#ffffff"; g.fill();
      const shine = -105 + (s.real * 190) % 120; g.beginPath(); g.moveTo(shine, -14); g.lineTo(shine + 10, -14); g.lineTo(shine - 2, -2); g.lineTo(shine - 12, -2); g.closePath(); g.fillStyle = "#ffffffcc"; g.fill();
      g.beginPath(); g.roundRect(-168, -18, 58, 21, 10); g.fillStyle = "#a2462e"; g.fill(); stroke(g, "#5a2015", 2); disc(g, -153, -8, 3, "#ffd9a0"); disc(g, -128, -8, 3, "#ffd9a0");
      g.restore();
      glow(g, k.x2, k.y2, 34, "#ffffff", .5);
    }
    // Candles burn down the bonus.
    if (!served) {
      const n = Math.ceil(s.left);
      for (let i = 0; i < n; i++) {
        const x = 200 + (i - (n - 1) / 2) * Math.min(19, 280 / n), y = 108; g.fillStyle = i % 2 ? "#8fd8ff" : "#ff9ac2"; g.fillRect(x - 3.5, y, 7, 18);
        const f = 1 + .25 * Math.sin(s.real * 14 + i * 2.1); glow(g, x, y - 7, 15 * f, "#ffb02e", .8); oval(g, x, y - 7, 3.6, 6.5 * f, "#ffe27a");
      }
    } else if (s.best) { const a = clamp(s.clock / .2, 0, 1); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + s.real; glow(g, CX + Math.cos(t) * 180 * a, CY + Math.sin(t) * 200 * a, 30, HUES[i % 4], .8); } }
    if (s.round === 1 && !served && s.cuts.length === 0 && !s.knife) {
      const t = (s.real * .6) % 1, a = Math.sin(t * Math.PI), x = 190, y = mix(272, 590, ease(t));
      g.globalAlpha = a * .8; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(x, 272); g.lineTo(x, y); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.setLineDash([]); disc(g, x, y, 15, "#fff8"); ring(g, x, y, 21, "#fff", 2); g.globalAlpha = 1;
    }
  },
  // Words go in the gap between the top two children, never on a face.
  fx: {
    party(k, e) { k.sound("chord", [2, 4, 7], .06, .06); if (e.meet) { k.say(200, 232, CAPTION[e.meet], "#ffe7b0", 15); k.sound("chord", [9, 7, 11], .1, .11); } },
    knife(k, e) { k.sound("swish", .25); k.burst(e.x, e.y, "#ffffff", { n: 5, speed: 90, size: 3, life: .3 }); },
    slide(k, e) { k.sound("pluck", 5 + e.n % 8, e.deep ? .09 : .04); if (e.deep) { k.burst(e.x, e.y, ["#ffffff", "#ffe36b", "#ff9ac2"][e.n % 3], { n: 4, speed: 120, size: 3, life: .35, pull: 500 }); k.buzz(3); } },
    // Sliding the knife plays the faces: each child has a note, higher when happier.
    mood(k, e) { k.sound(e.up ? "note" : "drop", e.level * 2 + e.n + (e.up ? 2 : -3), .11); if (e.level === 4) k.buzz(6); },
    fancy(k, e) { k.sound("drop", 10, .2); k.sound("drop", 13, .2); k.ring(e.x, e.y, 76, "#ffe36b", 7, .7); k.burst(e.x, e.y - 74, "#ffe36b", { n: 16, speed: 180, size: 5 }); },
    sneeze(k, e) { k.sound("swish", 1); k.sound("thud", 1); k.shake(15); k.burst(e.x, e.y + 16, "#d8f6ff", { n: 60, speed: 620, size: 6, life: .8, dir: Math.atan2(CY - e.y, CX - e.x), wide: 1.1 }); k.say(200, 232, "AH-CHOO!", "#d8f6ff", 30); k.buzz(60); },
    grab(k, e) { k.sound("gulp", .9); k.sound("drop", 12, .2); for (let i = 0; i <= 8; i++) k.burst(mix(e.fx, e.x, i / 8), mix(e.fy, e.y + 20, i / 8), e.t === "cherry" ? "#ff2d55" : e.t === "cream" ? "#fffdf6" : "#86492a", { n: 4, speed: 60 + i * 6, size: 6 - i * .3, life: .4 + i * .04 }); k.ring(e.fx, e.fy, 30, "#ffffff", 4, .4); k.say(200, 232, "NOM.", "#ffe7b0", 28); k.buzz(30); },
    cut(k, e) {
      k.sound("snap", .8); k.sound("thud", .35); k.sound("string", 9 + e.n * 2, .8); k.shake(6); k.buzz(14, 20, 24);
      for (let i = 1; i < 8; i++) { const x = mix(e.x1, e.x2, i / 8), y = mix(e.y1, e.y2, i / 8); if (Math.hypot(x - CX, y - CY) < HALF * 1.3) k.burst(x, y, ["#ffd9a0", "#ff9ac2", "#ffffff", "#8fd8ff"][i % 4], { n: 7, speed: 230, size: 4.5, pull: 420 }); }
    },
    happy(k, e) { k.sound("chord", [5, 7, 9, 12], .09, .06); k.say(200, 232, "+" + e.gain, "#ffffff", 34); },
    gloat(k, e) {
      k.sound("chord", [5, 9, 12, 14, 17], .11, .08); k.sound("chord", [0, 7, 12], .08, .2); k.shake(6); k.flash("#ffe9a0", .2); k.buzz(20, 40, 30);
      for (const c of HUES) k.burst(200, 432, c, { n: 24, speed: 420, size: 6, life: 1, pull: 300 });
      k.say(200, 214, "NOBODY CRIES!", "#fff3a8", 21); k.say(200, 250, "+" + e.gain, "#ffffff", 32);
    },
    tears(k, e) { k.sound("bad"); k.sound("gulp", .1); k.shake(11); k.flash("#4a7dff", .18); for (const i of e.who) { const [x, y] = SEATS[e.n][i]; k.burst(x, y, "#9fdcff", { n: 26, speed: 260, size: 5, pull: 500, life: .9 }); k.ring(x, y, 90, "#9fdcff", 5, .5); } if (e.gain) k.say(200, 232, "+" + e.gain, "#cfeaff", 22); if (e.spared) k.say(200, 262, "they forgive you", "#ffd7ee", 18); k.buzz(80); },
    heal(k) { k.say(200, 200, "♥", "#ff8fa3", 36); k.sound("chord", [7, 11, 14], .08, .09); },
  },
  // A straight line across the table. A person slides the knife about and watches the faces
  // before lifting, so each option here is the happiest of a few nearby ones.
  moves(s, i, r) {
    if (s.phase !== "cut") return [{ path: [[.2, null, null]], lift: true }];
    const list = [], l = 150;
    for (let n = 0; n < 30; n++) {
      let best = null, top = -Infinity;
      for (let t = 0; t < 4; t++) {
        const a = (n % 10 + r.in(-.5, .5)) / 10 * Math.PI, d = r.in(-110, 110), nx = Math.cos(a), ny = Math.sin(a), x = CX + nx * d, y = CY + ny * d;
        const k = { x1: clamp(x + ny * l, 4, 396), y1: y - nx * l, x2: clamp(x - ny * l, 4, 396), y2: y + nx * l }, line = lineOf(s, k);
        const m = line ? feelings(serve([...s.cuts, line], s.kids, s.angle), s.kids, s.items) : null, v = m ? Math.min(...m) : -2;
        if (v > top) { top = v; best = k; }
      }
      list.push({ path: [[0, best.x1, best.y1], [.34, best.x2, best.y2], [.5, best.x2, best.y2]], lift: true });
    }
    return list;
  },
  worth(s) {
    let v = s.hearts * 80 + s.round * 4;
    if (s.phase === "cut" && s.cuts.length) { const m = feelings(serve(s.cuts, s.kids, s.angle), s.kids, s.items); v += Math.min(...m) * 120 + m.reduce((a, b) => a + clamp(b, -.3, .3), 0) * 20; }
    return v;
  },
  tricks: {
    // Down the middle, across the middle, on the slant: whatever it takes, but always the middle.
    "always the middle": (s, m) => { const k = m.n % 40, way = Math.floor(m.n / 40) % 2, x = way ? 40 + Math.min(k, 20) * 16 : 200, y = way ? CY : 280 + Math.min(k, 20) * 15.2; return { down: k < 24, x, y }; },
    "slanted middle": (s, m) => { const k = m.n % 40, t = Math.min(k, 20) / 20, way = Math.floor(m.n / 40) % 2 ? -1 : 1; return { down: k < 24, x: CX - way * 140 + way * 280 * t, y: CY - 140 + 280 * t }; },
  },
};

// ---- the looks ----
const ease = t => t * t * (3 - 2 * t);
function oval(g, x, y, rx, ry, fill, a = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a, 0, TAU); g.fillStyle = fill; g.fill(); }
function stroke(g, color, w) { g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.stroke(); }
// Painted once and stamped.
const stamps = new Map();
function stamp(key, w, h, paint, fine = 2) {
  let c = stamps.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w * fine; c.height = h * fine; const g = c.getContext("2d"); g.scale(fine, fine); paint(g); stamps.set(key, c); }
  return c;
}
function cloth(g) {
  g.drawImage(stamp("cloth", 440, 800, c => {
    const f = c.createLinearGradient(0, 20, 0, 780); ["#3a0f3d", "#64194b", "#8a2450", "#561747"].forEach((q, i) => f.addColorStop(i / 3, q)); c.fillStyle = f; c.fillRect(0, 0, 440, 800);
    c.fillStyle = "rgba(255,190,200,.07)";
    for (let x = 0; x < 460; x += 56) c.fillRect(x, 0, 28, 800);
    for (let y = 16; y < 800; y += 56) c.fillRect(0, y, 440, 28);
    // Paper scraps left from the party.
    for (let i = 0; i < 26; i++) { const x = (i * 157) % 390 + 25, y = (i * 263 + 97) % 660 + 110; c.save(); c.translate(x, y); c.rotate(i * 1.7); c.fillStyle = HUES[i % 4]; c.globalAlpha = .5; c.fillRect(-4, -2, 8, 4); c.restore(); }
  }, 1), -20, -20);
}
// Icing, piped edge and a dusting of sugar, which stay on whichever side they fall.
function icing(g) {
  g.translate(HALF, HALF); g.fillStyle = "#ffb3c9"; g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  for (let i = -HALF; i <= HALF; i += 23) for (const [x, y] of [[i, -HALF + 3], [i, HALF - 3], [-HALF + 3, i], [HALF - 3, i]]) { disc(g, x, y, 10, "#fff4ee"); disc(g, x - 2, y - 3, 4, "#ffffff"); }
  for (let i = 0; i < 60; i++) { g.fillStyle = ["#fff", "#ffe36b", "#8fd8ff", "#c9ff8a"][i % 4]; g.fillRect((i * 67) % 196 - 98, (i * 113 + 31) % 196 - 98, 6, 2.5); }
}
function path(g, poly, dy = 0) { g.beginPath(); poly.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y + dy)); g.closePath(); }
function cake(g, piece, items, hue) {
  if (piece.poly.length < 3) return;
  path(g, piece.poly, 15); g.fillStyle = "#7a3a22"; g.fill();
  path(g, piece.poly, 9); g.fillStyle = "#f7d79a"; g.fill();
  path(g, piece.poly, 4); g.fillStyle = "#e85d8a"; g.fill();
  g.save(); path(g, piece.poly); g.clip();
  g.drawImage(stamp("icing", HALF * 2, HALF * 2, icing), -HALF, -HALF, HALF * 2, HALF * 2);
  if (hue) { path(g, piece.poly); g.globalAlpha = .22; g.fillStyle = hue; g.fill(); g.globalAlpha = 1; }
  // Toppings are cut where the knife goes through them.
  for (const q of items) topping(g, q.t, q.x, q.y, 1.25);
  g.restore();
  if (hue) { path(g, piece.poly); stroke(g, "#fff", 7); path(g, piece.poly); stroke(g, hue, 4); }
}
function topping(g, t, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k);
  if (t === "cherry") {
    oval(g, 3, 8, 14, 7, "rgba(90,0,30,.3)"); disc(g, 0, 0, 13, "#d40f3c"); disc(g, -1, -1, 10.5, "#ff2d55"); oval(g, -4, -5, 4, 2.6, "#ffd0da", -.6);
    g.beginPath(); g.moveTo(1, -9); g.quadraticCurveTo(3, -20, 13, -21); stroke(g, "#2f7d32", 2.8); oval(g, 14, -20, 5, 2.6, "#5ec43f", .5);
  } else if (t === "cream") {
    oval(g, 3, 8, 17, 8, "rgba(150,60,80,.25)"); for (const [px, py, r] of [[0, 4, 15], [0, -2, 11.5], [1, -8, 8], [3, -13, 4]]) { disc(g, px, py, r, "#e9dfd4"); disc(g, px - 1.5, py - 2, r * .84, "#fffdf6"); }
  } else if (t === "choc") {
    g.rotate(-.25); g.fillStyle = "rgba(60,20,10,.3)"; g.fillRect(-12, -9, 29, 27); g.beginPath(); g.roundRect(-15, -14, 29, 27, 4); g.fillStyle = "#5a2c17"; g.fill();
    for (const px of [-12, 1]) for (const py of [-11, 1]) { g.beginPath(); g.roundRect(px, py, 10, 9, 2); g.fillStyle = "#86492a"; g.fill(); }
  } else {
    // A corner: a gold rosette, so anyone can see there are four of them.
    for (let i = 0; i < 6; i++) disc(g, Math.cos(i) * 7.5, Math.sin(i) * 7.5, 4.6, "#ffc534"); disc(g, 0, 0, 6, "#fff0a0");
  }
  g.restore();
}
// What this child is after, in pictures.
function wish(g, kid, x, y, hue, served) {
  const hidden = kid.trait === "shy" && !served, things = hidden ? ["?"] : kid.trait === "baby" ? ["crumb"] : kid.trait === "twin" ? ["same"] : kid.trait === "yuck" ? ["big", "no"] : kid.likes.length ? kid.likes : ["big"];
  const w = 20 + things.length * 36, pop = 1 + kid.pop * .08;
  g.save(); g.translate(clamp(x, w / 2 + 6, 394 - w / 2), y); g.scale(pop, pop);
  g.beginPath(); g.roundRect(-w / 2, -20, w, 40, 20); g.fillStyle = "#fffaf2"; g.fill(); stroke(g, hue, 3.5);
  const slab = (px, wide, tall) => { g.beginPath(); g.roundRect(px - wide / 2, -tall / 2, wide, tall, 3); g.fillStyle = "#e85d8a"; g.fill(); g.fillStyle = "#ffb3c9"; g.fillRect(px - wide / 2, -tall / 2, wide, tall * .36); g.fillStyle = "#f7d79a"; g.fillRect(px - wide / 2, tall * .1, wide, tall * .24); };
  things.forEach((t, i) => {
    const px = (i - (things.length - 1) / 2) * 36;
    if (t === "big") { slab(px, 30, 25); for (const way of [-1, 1]) { g.beginPath(); g.moveTo(px + way * 17, -6); g.lineTo(px + way * 22, 0); g.lineTo(px + way * 17, 6); stroke(g, "#8a2450", 2.5); } }
    else if (t === "crumb") { slab(px, 11, 10); for (const way of [-1, 1]) { g.beginPath(); g.moveTo(px + way * 16, -6); g.lineTo(px + way * 10, 0); g.lineTo(px + way * 16, 6); stroke(g, "#8a2450", 2.5); } }
    else if (t === "same") { slab(px - 12, 13, 17); slab(px + 12, 13, 17); g.fillStyle = "#8a2450"; g.fillRect(px - 3, -5, 6, 3); g.fillRect(px - 3, 2, 6, 3); }
    else if (t === "no") { topping(g, "cream", px, 2, .9); ring(g, px, 0, 15, "#e0163a", 4); g.beginPath(); g.moveTo(px - 10, 10); g.lineTo(px + 10, -10); stroke(g, "#e0163a", 4); }
    else if (t === "?") { g.font = "900 28px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#8a2450"; g.fillText("?", px, 2); }
    else if (t === "corner") { g.fillStyle = "#ffb3c9"; g.fillRect(px - 11, -11, 22, 22); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(g, px + a * 10, b * 10, 5, "#f2a900"); }
    else topping(g, t, px, t === "cherry" ? 3 : 1, t === "choc" ? .9 : .95);
  });
  g.restore();
}
function face(g, s, kid, i, x, y, u, { party, served, look, glare, taunt }) {
  const baby = kid.trait === "baby", r = FACE * (baby ? .86 : 1), sad = Math.max(0, -u), joy = Math.max(0, u), ahh = kid.ahh, sneezer = s.event?.kind === "sneeze" && s.event.kid === i, chew = kid.chew > 0 && !served;
  const bawl = u <= -.72, shake = bawl ? Math.sin(s.real * 46 + i) * 3 : sad > .25 ? Math.sin(s.real * 38 + i) * sad * 1.6 : 0, hop = party ? Math.abs(Math.sin(s.real * 9 + i * 1.7)) * 11 : joy > .75 ? Math.abs(Math.sin(s.real * 8 + i)) * 5 : 0;
  const pop = 1 + Math.sin(kid.pop * Math.PI) * .14 + (sneezer ? ahh * .14 : 0), ink = "#3b1c26", skin = SKIN[kid.skin], hair = HAIR[kid.hair];
  const dx = look.x - x, dy = look.y - y, far = Math.hypot(dx, dy) || 1, lx = dx / far, ly = dy / far;
  g.save(); g.translate(x + shake, y - hop); g.scale(pop * (1 + sad * .03), pop * (1 - sad * .03));
  if (sneezer && ahh > 0) g.rotate(-ahh * .22 * Math.sign(200 - x || 1));
  else if (taunt) g.rotate(Math.sin(s.real * 7 + i) * .12);
  glow(g, 0, 0, r * 1.8, HUES[i], .3 + joy * .35);
  // Shoulders in the colour of their piece.
  oval(g, 0, r * .92, r * .82, r * .34, HUES[i]);
  if (kid.hair === 1) for (const side of [-1, 1]) disc(g, side * r * 1.02, r * .05, r * .3, hair);
  if (kid.hair === 3) for (const side of [-1, 1]) oval(g, side * r * .82, r * .35, r * .28, r * .62, hair, side * .15);
  for (const side of [-1, 1]) disc(g, side * r * .94, r * .08, r * .17, skin);
  disc(g, 0, 0, r, skin);
  // A howl turns the whole face red, a coming sneeze turns the nose pink.
  if (sad > .55) { g.globalAlpha = Math.min(.5, (sad - .55) * 1.2); disc(g, 0, 0, r, "#ff2f3f"); g.globalAlpha = 1; }
  if (baby) { g.beginPath(); g.moveTo(-4, -r * .96); g.quadraticCurveTo(-2, -r * 1.36, 10, -r * 1.22); g.quadraticCurveTo(14, -r * 1.08, 4, -r * 1.1); stroke(g, hair, 5); }
  else {
    g.beginPath(); g.arc(0, -1, r * 1.03, Math.PI * 1.04, Math.PI * 1.96); g.quadraticCurveTo(r * .35, -r * .42, -r * .1, -r * .66); g.quadraticCurveTo(-r * .5, -r * .34, -r * .99, -r * .17); g.closePath(); g.fillStyle = hair; g.fill();
    if (kid.hair === 2) for (let n = -3; n <= 3; n++) disc(g, n * r * .27, -r * .86 + n * n * r * .035, r * .24, hair);
    if (kid.hair === 4) { g.beginPath(); g.moveTo(-6, -r * .98); g.quadraticCurveTo(2, -r * 1.42, 13, -r * 1.2); stroke(g, hair, 6); }
  }
  if (kid.trait === "birthday") { g.beginPath(); g.moveTo(-r * .52, -r * .82); g.lineTo(-r * .6, -r * 1.38); g.lineTo(-r * .25, -r * 1.1); g.lineTo(0, -r * 1.48); g.lineTo(r * .25, -r * 1.1); g.lineTo(r * .6, -r * 1.38); g.lineTo(r * .52, -r * .82); g.closePath(); g.fillStyle = "#ffd21f"; g.fill(); stroke(g, "#a86a00", 2.5); for (const [a, b] of [[-.6, -1.38], [0, -1.48], [.6, -1.38]]) disc(g, a * r, b * r, 4, "#ff5a8a"); glow(g, 0, -r * 1.2, r, "#ffe27a", .5 + .3 * Math.sin(s.real * 5)); }
  if (kid.trait === "twin") for (const side of [-1, 1]) { const bx = r * .62, by = -r * .78; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + side * 15, by - 10); g.lineTo(bx + side * 15, by + 8); g.closePath(); g.fillStyle = "#35e0d0"; g.fill(); disc(g, bx, by, 4.5, "#0e8a80"); }
  // Cheeks redden with feeling either way, and bulge round a stolen mouthful.
  g.globalAlpha = .28 + Math.abs(u) * .45; for (const side of [-1, 1]) oval(g, side * r * .58, r * .24, r * .2, r * .13, "#ff5a6e"); g.globalAlpha = 1;
  const ey = -r * .05, blink = (s.real * .37 + i * .29) % 1 < .045;
  for (const side of [-1, 1]) {
    const ex = side * r * .38;
    if (sneezer && ahh > .45 || chew) { g.beginPath(); g.moveTo(ex - r * .17, ey); g.quadraticCurveTo(ex, ey + (chew ? -r * .18 : r * .12), ex + r * .17, ey); stroke(g, ink, 3.6); }
    else if (taunt && side > 0) { g.beginPath(); g.moveTo(ex + r * .17, ey - r * .12); g.lineTo(ex - r * .12, ey); g.lineTo(ex + r * .17, ey + r * .11); stroke(g, ink, 4); }
    else if (u > .8 && !taunt) { // Stars in the eyes.
      g.beginPath(); for (let n = 0; n < 10; n++) { const a = n / 10 * TAU - Math.PI / 2 + Math.sin(s.real * 3) * .25, d = n % 2 ? r * .11 : r * .27; g.lineTo(ex + Math.cos(a) * d, ey + Math.sin(a) * d); } g.closePath(); g.fillStyle = "#ffd21f"; g.fill(); stroke(g, ink, 2);
    } else if ((u > .45 && !taunt) || bawl) { // Squeezed shut, for joy or for howling.
      g.beginPath(); if (u > 0) { g.moveTo(ex - r * .18, ey + r * .06); g.quadraticCurveTo(ex, ey - r * .2, ex + r * .18, ey + r * .06); } else { g.moveTo(ex + side * r * .2, ey - r * .15); g.lineTo(ex - side * r * .14, ey); g.lineTo(ex + side * r * .2, ey + r * .12); } stroke(g, ink, 4);
    } else if (blink && !glare) { g.beginPath(); g.moveTo(ex - r * .16, ey); g.lineTo(ex + r * .16, ey); stroke(g, ink, 3); }
    else {
      const big = r * (.19 + (glare ? 0 : sad * .08)), px = ex + lx * big * .42, py = ey + ly * big * .42;
      oval(g, ex, ey, big, big * 1.1, "#fff"); disc(g, px, py, big * (glare ? .5 : .62), ink); disc(g, px - big * .22, py - big * .26, big * .22, "#fff");
      // The stink eye: a heavy lid, and a long look at whoever did better.
      if (glare) { g.beginPath(); g.ellipse(ex, ey, big * 1.08, big * 1.2, 0, Math.PI, TAU); g.closePath(); g.fillStyle = skin; g.fill(); g.beginPath(); g.moveTo(ex - big * 1.1, ey); g.lineTo(ex + big * 1.1, ey); stroke(g, ink, 3); }
    }
    // Brows: up in the middle means trouble, down in the middle means war.
    const low = glare && u > -.72 ? 1 : 0;
    g.beginPath(); g.moveTo(ex - side * r * .17, ey - r * (low ? .2 : .31 + sad * .17 + joy * .06)); g.quadraticCurveTo(ex, ey - r * (low ? .3 : .38 + joy * .08), ex + side * r * .2, ey - r * (low ? .42 : .31 - sad * .1 + joy * .04)); stroke(g, ink, low ? 4.5 : 3);
  }
  const my = r * .48;
  if (chew) { const bite = Math.sin(s.real * 17); oval(g, bite * 3, my + r * .05, r * .2, r * (.08 + .05 * Math.abs(bite)), "#7a1f30"); oval(g, r * .52 + bite * 2, r * .3, r * .26, r * .22, skin); disc(g, -r * .2, my + r * .14, 3.5, "#ff2d55"); }
  else if (sneezer && ahh > 0) { oval(g, 0, my + r * .04, r * (.1 + ahh * .14), r * (.08 + ahh * .2), "#7a1f30"); oval(g, 0, r * .2, r * (.13 + ahh * .05), r * (.1 + ahh * .03), "#ff7b8a"); }
  else if (taunt) { // Nyah.
    const w = r * .42; g.beginPath(); g.moveTo(-w, my - r * .1); g.quadraticCurveTo(0, my + r * .14, w, my - r * .1); stroke(g, ink, 4.5);
    const wag = Math.sin(s.real * 15) * r * .08; g.beginPath(); g.roundRect(-r * .19 + wag, my - r * .02, r * .38, r * .52, r * .19); g.fillStyle = "#ff6f8d"; g.fill(); stroke(g, "#b8304e", 2.5); g.beginPath(); g.moveTo(wag, my + r * .06); g.lineTo(wag, my + r * .34); stroke(g, "#d9546a", 2);
  } else if (u > .4) { // A great open grin.
    const w = r * (.34 + joy * .14); g.beginPath(); g.moveTo(-w, my - r * .1); g.quadraticCurveTo(0, my - r * .02, w, my - r * .1); g.quadraticCurveTo(w * .7, my + r * (.12 + joy * .3), 0, my + r * (.13 + joy * .3)); g.quadraticCurveTo(-w * .7, my + r * (.12 + joy * .3), -w, my - r * .1); g.fillStyle = "#7a1f30"; g.fill(); oval(g, 0, my + r * (.05 + joy * .19), w * .5, r * .09, "#ff7b8a"); g.fillStyle = "#fff"; g.fillRect(-r * .12, my - r * .065, r * .24, r * .09);
  } else if (bawl) { // Wailing, with a mouth far too big for the head.
    const gape = .36 + .09 * Math.sin(s.real * 17 + i); oval(g, 0, my + r * .1, r * .5, r * gape, "#6a1428"); oval(g, 0, my + r * (.1 + gape * .62), r * .3, r * .13, "#ff7b8a"); g.fillStyle = "#fff"; g.fillRect(-r * .13, my + r * (.1 - gape), r * .26, r * .11); oval(g, 0, my + r * (.14 - gape * .55), r * .05, r * .09, "#ff7b8a");
  } else if (u < -.2) { // The wobbling lip.
    g.beginPath(); for (let n = 0; n <= 12; n++) { const t = n / 12 * 2 - 1, wave = Math.sin(t * 9 + s.real * 22) * r * .045 * Math.min(1, sad * 1.6); g[n ? "lineTo" : "moveTo"](t * r * .34, my + r * .06 + t * t * r * .16 * sad + wave); } stroke(g, ink, 3.6);
    g.beginPath(); g.moveTo(-r * .18, my + r * .22); g.quadraticCurveTo(0, my + r * (.17 + .02 * Math.sin(s.real * 30)), r * .18, my + r * .22); stroke(g, "#d9546a", 6);
  } else { g.beginPath(); g.moveTo(-r * .27, my - u * r * .05); g.quadraticCurveTo(0, my + u * r * .5 + r * .03, r * .27, my - u * r * .05); stroke(g, ink, 3.6); }
  if (baby && !bawl && u < .4) { disc(g, 0, my + r * .04, r * .2, "#35b8ff"); ring(g, 0, my + r * .2, r * .13, "#35b8ff", 4); disc(g, 0, my + r * .04, r * .07, "#d8f4ff"); }
  if (kid.trait === "yuck" && sad > .2) oval(g, 0, my + r * .33, r * .17, r * .24, "#7ac943", .2);
  // Tears: one welling, then two fountains.
  if (u < -.45 && !bawl) { const t = (s.real * .9 + i * .3) % 1; drop(g, r * .55, r * (.14 + t * .35), r * .11); }
  if (bawl) for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * r * .52, r * .04); g.bezierCurveTo(side * r * 1.1, -r * .35, side * r * 1.35, r * .2, side * r * 1.3, r * .95); stroke(g, "#8fd4ff", 9); for (let n = 0; n < 3; n++) { const t = (s.real * 2 + n / 3 + i * .2) % 1; drop(g, side * r * (.9 + t * .7), r * (-.3 + t * t * 1.6), r * .1); } }
  // The shy one peeks between its fingers until the knife makes it forget to hide.
  if (kid.trait === "shy" && !served && Math.abs(u) < .2) for (const side of [-1, 1]) for (let n = 0; n < 3; n++) { g.beginPath(); g.moveTo(side * r * (.62 - n * .02), r * .9); g.lineTo(side * r * (.2 + n * .22), r * .3 + n * 3); stroke(g, "#00000033", 13); g.beginPath(); g.moveTo(side * r * (.62 - n * .02), r * .9); g.lineTo(side * r * (.2 + n * .22), r * .3 + n * 3); stroke(g, skin, 10.5); }
  g.restore();
}
function drop(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r * 1.8); g.quadraticCurveTo(x + r * 1.3, y, x, y + r); g.quadraticCurveTo(x - r * 1.3, y, x, y - r * 1.8); g.fillStyle = "#9fdcff"; g.fill(); disc(g, x - r * .3, y, r * .3, "#fff"); }
