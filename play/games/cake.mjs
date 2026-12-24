// One cake, and every child has to believe they got the best piece. Nobody counts anything:
// drag the knife and watch their faces. They do not all love the same things, so the fair
// cut is hardly ever down the middle, and the best one leaves every single child gloating.
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, ring, sky, text } from "../kit/ink.mjs";

const CX = 200, CY = 432, HALF = 116, FACE = 42;
const SEATS = { 2: [[68, 222], [332, 650]], 3: [[68, 222], [332, 222], [200, 656]], 4: [[68, 222], [332, 222], [68, 650], [332, 650]] };
const HUES = ["#ff6b5e", "#3fb8ff", "#8ed636", "#b77bff"];
const SKIN = ["#ffd3a8", "#e9a974", "#a86b45", "#ffe0c2", "#c98a5c"], HAIR = ["#3a2116", "#e8a024", "#14121c", "#b0421c", "#6b4323"];
const PASS = -.06, GLAD = .03, BEST = .14;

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
    const w = kid.likes.includes(q.t) ? 1 : 0; if (!w) continue; all += w;
    let part = 1; for (const c of piece.cuts) part = Math.min(part, clamp(.5 + (q.x * c.nx + q.y * c.ny - c.d) * c.side * -1 / 18, 0, 1));
    got += w * part;
  }
  return got / all;
}
// What each child feels: my share, against the best anyone else is getting.
function feelings(table, kids, items) {
  const waiting = table.owner.filter(o => o < 0).length;
  return kids.map((kid, i) => {
    const share = table.rest ? worthTo(kid, table.rest, items) / Math.max(1, waiting) : 0, mine = table.owner[i] < 0 ? share : worthTo(kid, table.pieces[table.owner[i]], items);
    let other = 0; for (const p of table.pieces) if (p.kid !== i) other = Math.max(other, worthTo(kid, p, items));
    if (table.rest && waiting > (table.owner[i] < 0 ? 1 : 0)) other = Math.max(other, share);
    return mine - other;
  });
}
// Is there a way to please everyone? Tried cut by cut, keeping the few best.
export function solve(r, kids, items, angle = 0, width = 36) {
  let beam = [[]];
  for (let k = 0; k < kids.length - 1; k++) {
    const next = [];
    for (const cuts of beam) for (let n = 0; n < (k ? Math.ceil(width / 4) : width); n++) {
      const a = r() * TAU, c = { nx: Math.cos(a), ny: Math.sin(a), d: r.in(-20, HALF) }, tried = [...cuts, c], m = feelings(serve(tried, kids, angle), kids, items);
      next.push({ tried, v: Math.min(...m) + m.reduce((x, y) => x + y, 0) * .05 });
    }
    next.sort((p, q) => q.v - p.v); beam = next.slice(0, 6).map(p => p.tried);
  }
  return Math.min(...feelings(serve(beam[0], kids, angle), kids, items)) >= PASS ? beam[0] : null;
}
// Would a knife that only ever goes through the middle get away with it?
export function middleWorks(kids, items, angle = 0) {
  const many = kids.length - 1, lines = Array.from({ length: 8 }, (_, i) => ({ nx: Math.cos(i / 8 * TAU), ny: Math.sin(i / 8 * TAU), d: 0 }));
  const go = cuts => cuts.length === many ? Math.min(...feelings(serve(cuts, kids, angle), kids, items)) >= PASS : lines.some(c => go([...cuts, c]));
  return go([]);
}

// ---- the parties ----
const TASTE = { big: { size: 1, likes: [] }, cherry: { size: .12, likes: ["cherry"] }, cream: { size: .12, likes: ["cream"] }, choc: { size: .12, likes: ["choc"] }, corner: { size: .12, likes: ["corner"] }, fruit: { size: .18, likes: ["cherry", "cream"] }, sweet: { size: .18, likes: ["choc", "cream"] } };
const CORNERS = [-1, 1].flatMap(x => [-1, 1].map(y => ({ t: "corner", x: x * (HALF - 20), y: y * (HALF - 20) })));

function scatter(r, types) {
  const items = [];
  for (const t of types) for (let tries = 0; tries < 30; tries++) {
    const q = { t, x: Math.round(r.in(-HALF + 30, HALF - 30)), y: Math.round(r.in(-HALF + 30, HALF - 30)) };
    if ([...items, ...CORNERS].every(p => Math.hypot(p.x - q.x, p.y - q.y) > 46) || tries === 29) { items.push(q); break; }
  }
  return items;
}
const at = (t, x, y) => ({ t, x, y });
const SCRIPT = [
  { who: ["cherry", "big"], items: [at("cherry", -62, -18)], time: 14 },
  { who: ["fruit", "big"], items: [at("cherry", 56, -48), at("cream", 62, 50)], time: 12 },
  { who: ["cherry", "big", "choc"], items: [at("cherry", -50, -54), at("choc", 24, 60)], time: 13 },
  { who: ["cherry", "big"], items: [at("cherry", -60, 18), at("cream", -6, -60)], time: 11, change: "cream" },
  { who: ["cream", "corner", "big"], items: [at("cream", 0, 0), at("cream", -40, 46)], time: 12, turn: .22 },
];
function party(s) {
  const n = ++s.round, plan = SCRIPT[n - 1];
  let who, items, time, turn = 0, change = null, tilt = 0;
  if (plan) { ({ who, items, time, turn = 0, change = null } = plan); if (turn) tilt = s.r.in(-.3, .3); }
  else {
    const many = n < 8 ? s.r.pick([2, 3, 3]) : s.r.pick([3, 3, 4]);
    time = Math.max(5, 11 - (n - 5) * .55); turn = n % 3 === 0 ? 0 : (s.r() < .5 ? -1 : 1) * Math.min(.55, .12 + n * .022);
    if (turn) tilt = s.r.in(-.3, .3);
    for (let tries = 0; tries < 12; tries++) {
      // Usually one child only wants size. Sometimes two do, and sometimes nobody does,
      // so shaving off each topping and leaving the rest is not a recipe.
      const pool = ["cherry", "cream", "choc", "corner", "fruit", "sweet"], greedy = s.r.pick([1, 1, 2, 0]); who = Array(greedy).fill("big");
      while (who.length < many) who.push(pool.splice(s.r.int(pool.length), 1)[0]);
      for (let i = who.length - 1; i > 0; i--) { const j = s.r.int(i + 1); [who[i], who[j]] = [who[j], who[i]]; }
      const types = []; for (const w of who) for (const t of TASTE[w].likes) if (t !== "corner") types.push(t); if (s.r() < .5) types.push(s.r.pick(["cherry", "cream", "choc"]));
      items = scatter(s.r, types);
      const kids = who.map(w => TASTE[w]), all = [...items, ...CORNERS];
      const good = !middleWorks(kids, all, tilt) && solve(s.r, kids, all, tilt);
      // A child who changes their mind must still be pleasable afterwards.
      change = null;
      const i = who.findIndex(w => ["cherry", "cream", "choc"].includes(w));
      if (good && i >= 0 && s.r() < .3) { const to = ["cherry", "cream", "choc"].find(t => t !== who[i] && items.some(q => q.t === t)); if (to && solve(s.r, kids.map((k, n) => n === i ? { ...k, likes: [to] } : k), all, tilt)) change = to; }
      if (good) break;
    }
  }
  const first = s.r.int(5);
  s.kids = who.map((w, i) => ({ likes: TASTE[w].likes.slice(), size: TASTE[w].size, skin: (first + i * 2) % 5, hair: (first + i) % 5, u: 0, level: 2, pop: 0, m: 0 }));
  s.items = [...items.map(q => ({ ...q })), ...CORNERS.map(q => ({ ...q }))];
  s.change = change ? { kid: who.findIndex(w => ["cherry", "cream", "choc"].includes(w)), to: change, at: time * .55, done: false } : null;
  Object.assign(s, { phase: "cut", time, left: time, turn, angle: tilt, cuts: [], knife: null, clock: 0 });
  s.emit("party", { n: s.kids.length, turn: !!turn });
}

const local = (s, x, y) => { const c = Math.cos(-s.angle), q = Math.sin(-s.angle), dx = x - CX, dy = y - CY; return [dx * c - dy * q, dx * q + dy * c]; };
function lineOf(s, k) {
  if (Math.hypot(k.x2 - k.x1, k.y2 - k.y1) < 36) return null;
  const a = local(s, k.x1, k.y1), b = local(s, k.x2, k.y2), l = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, d = nx * a[0] + ny * a[1];
  if (d < 0) { nx = -nx; ny = -ny; d = -d; }
  return { nx: Math.round(nx * 1000) / 1000, ny: Math.round(ny * 1000) / 1000, d: tenth(d) };
}
const levelOf = m => m >= BEST ? 4 : m >= GLAD ? 3 : m >= PASS ? 2 : m >= -.17 ? 1 : 0;
const tableNow = s => { const line = s.knife && lineOf(s, s.knife); return serve(line ? [...s.cuts, line] : s.cuts, s.kids, s.angle); };
const untouched = s => !s.cuts.length && !(s.knife && lineOf(s, s.knife));

function judge(s) {
  // Candles out with the cake still in one lump: whoever has no plate howls.
  const table = serve(s.cuts, s.kids, s.angle), m = feelings(table, s.kids, s.items).map((v, i) => table.rest && table.owner[i] < 0 ? -1 : v), dry = m.every(v => v >= PASS), best = m.every(v => v >= BEST);
  s.phase = "served"; s.clock = 0; s.knife = null; s.kids.forEach((k, i) => { k.m = m[i]; });
  if (dry) {
    s.streak++; const base = m.reduce((sum, v) => sum + 10 + Math.round(clamp(v, 0, .6) * 60), 0), quick = Math.round(s.left), gain = Math.round((base + quick) * (best ? 3 : 1) * Math.min(3, 1 + (s.streak - 1) * .15));
    s.score += gain; if (best) { s.golden++; if (s.hearts < s.most && s.golden % 3 === 0) { s.hearts++; s.emit("heal"); } }
    s.best = best; s.emit(best ? "gloat" : "happy", { gain });
  } else {
    s.streak = 0; s.best = false; s.hearts--; s.stop = .12; s.emit("tears", { who: m.map((v, i) => v < PASS ? i : -1).filter(i => i >= 0), n: s.kids.length });
  }
}

export default {
  id: "cake", name: "Nobody Cries", how: "Drag a knife across. Lift when every face is happy.", tip: "A sliver with the cherry can beat half a cake. It depends who is looking.", tint: "#6b1f4e",
  music: { root: 5, bpm: 112 }, bloom: .1, cover: .62, demo: 1, unseen: ["k", "items", "change"],
  tune: { pace: [1, .6, 1.6] },
  begin(s) { Object.assign(s, { round: 0, streak: 0, golden: 0, best: false, hearts: 3, most: 3, meter: 1, heat: .3 }); party(s); },
  step(s, i, dt) {
    s.clock += dt;
    if (s.phase === "cut") {
      s.angle += s.turn * dt; s.left -= dt / s.k.pace;
      const c = s.change;
      if (c && !c.done && s.time - s.left > s.time - c.at) { c.done = true; const k = s.kids[c.kid]; k.likes = [c.to]; k.pop = 1; s.emit("fancy", { x: SEATS[s.kids.length][c.kid][0], y: SEATS[s.kids.length][c.kid][1], t: c.to }); }
      // A finger put down early is remembered: the knife starts as soon as there is cake to cut.
      if (i.down && !s.knife) { s.knife = { x1: i.x, y1: i.y, x2: i.x, y2: i.y }; s.emit("knife", { x: i.x, y: i.y }); }
      if (s.knife) {
        if (i.down || i.released) { s.knife.x2 = i.x; s.knife.y2 = i.y; }
        if (!i.down) {
          const line = i.released && lineOf(s, s.knife); s.knife = null;
          if (line && serve([...s.cuts, line], s.kids, s.angle).pieces.length > serve(s.cuts, s.kids, s.angle).pieces.length) {
            s.cuts.push(line); s.emit("cut", { n: s.cuts.length });
            if (serve(s.cuts, s.kids, s.angle).rest === null) judge(s);
          }
        }
      }
      if (s.phase === "cut" && s.left <= 0) {
        s.left = 0; const line = s.knife && lineOf(s, s.knife);
        if (line) s.cuts.push(line);
        judge(s);
      }
    } else if (s.clock > (s.best ? 2 : 1.6)) {
      if (s.hearts <= 0) s.end("The party ended in tears."); else party(s);
    }
    // Faces.
    const m = s.phase === "served" ? s.kids.map(k => k.m) : untouched(s) ? null : feelings(tableNow(s), s.kids, s.items);
    let sum = 0;
    s.kids.forEach((k, n) => {
      const v = m ? m[n] : null, level = v == null ? 2 : levelOf(v), to = v == null ? 0 : clamp(v >= PASS ? .25 + v * 4 : -.45 + v * 4, -1, 1);
      k.u += (to - k.u) * Math.min(1, dt * 13); k.pop = Math.max(0, k.pop - dt * 3.5); sum += level;
      if (level !== k.level) { if (s.phase === "cut") s.emit("mood", { n, up: level > k.level, level }); k.level = level; k.pop = 1; }
    });
    s.meter = s.phase === "cut" ? s.left / s.time : 0;
    s.heat = clamp(.2 + s.round * .045 + (s.phase === "cut" && s.left < 3 ? .2 : 0), 0, 1);
    s.note = s.streak > 1 ? "×" + Math.min(3, 1 + (s.streak - 1) * .15).toFixed(1) : "";
  },
  draw(g, s) {
    cloth(g, s);
    const served = s.phase === "served", table = served ? serve(s.cuts, s.kids, s.angle) : tableNow(s), seats = SEATS[s.kids.length], dry = served && s.kids.every(k => k.m >= PASS);
    glow(g, CX, CY, 250, "#ffcf8a", .35);
    // The plate, then every piece of cake, pulled a little apart and tinted for its owner.
    disc(g, CX + 6, CY + 14, 176, "#0005"); disc(g, CX, CY, 174, "#e9a93a"); disc(g, CX, CY, 168, "#3b0e38"); ring(g, CX, CY, 156, "#ffd27a55", 2);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU + s.angle; disc(g, CX + Math.cos(a) * 171, CY + Math.sin(a) * 171, 2.4, "#fff3c4"); }
    const bits = table.pieces.map(p => ({ ...p, hue: HUES[p.kid] })); if (table.rest) bits.push({ ...table.rest, hue: null });
    const go = served ? ease(clamp((s.clock - .35) / .6, 0, 1)) : 0;
    for (const p of bits) {
      const c = Math.cos(s.angle), q = Math.sin(s.angle), px = p.x * c - p.y * q, py = p.x * q + p.y * c, apart = bits.length > 1 ? (served ? .2 : .1) : 0;
      let ox = px * apart, oy = py * apart, size = 1;
      if (served && p.kid != null && go > 0) { const seat = seats[p.kid], tx = mix(CX, seat[0], .58) - CX - px, ty = mix(CY, seat[1], .58) - CY - py; ox = mix(ox, tx, go); oy = mix(oy, ty, go); size = 1 - go * .35; }
      g.save(); g.translate(CX + px + ox, CY + py + oy); g.scale(size, size); g.translate(-px, -py); g.rotate(s.angle);
      cake(g, p, s.items, p.hue);
      g.restore();
    }
    // While the knife is moving, crumbs trot from each piece to the child it is meant for.
    if (!served) for (const p of table.pieces) {
      const c = Math.cos(s.angle), q = Math.sin(s.angle), x = CX + (p.x * c - p.y * q) * 1.1, y = CY + (p.x * q + p.y * c) * 1.1, [tx, ty] = seats[p.kid];
      for (let n = 0; n < 6; n++) { const f = ((n + s.real * 2) % 6) / 6, e = f * .72; disc(g, mix(x, tx, e), mix(y, ty, e), 5 - f * 2, "#fff"); disc(g, mix(x, tx, e), mix(y, ty, e), 3.6 - f * 1.6, HUES[p.kid]); }
    }
    // The knife.
    const k = s.knife;
    if (k && Math.hypot(k.x2 - k.x1, k.y2 - k.y1) > 8) {
      const a = Math.atan2(k.y2 - k.y1, k.x2 - k.x1), real = !!lineOf(s, k);
      g.save(); g.translate(k.x1, k.y1); g.rotate(a);
      g.setLineDash([9, 8]); g.lineDashOffset = -s.real * 30; g.beginPath(); g.moveTo(-300, 0); g.lineTo(500, 0); g.strokeStyle = real ? "#fff" : "#fff6"; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
      g.translate(Math.hypot(k.x2 - k.x1, k.y2 - k.y1), 0);
      g.beginPath(); g.moveTo(14, 0); g.lineTo(-10, -9); g.lineTo(-92, -9); g.lineTo(-92, 1); g.closePath(); g.fillStyle = "#e9f4ff"; g.fill(); g.strokeStyle = "#7b8ca8"; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); g.roundRect(-136, -10, 46, 12, 6); g.fillStyle = "#a2462e"; g.fill(); disc(g, -124, -4, 2.2, "#ffd9a0"); disc(g, -104, -4, 2.2, "#ffd9a0");
      g.restore();
    }
    s.kids.forEach((kid, i) => {
      const [x, y] = seats[i], shown = served ? clamp(kid.m >= PASS ? .35 + kid.m * 4 : -.75 + kid.m * 3, -1, 1) : kid.u;
      face(g, s, kid, i, x, y, served ? mix(kid.u, shown, ease(clamp(s.clock / .3, 0, 1))) : kid.u, served && dry);
      wish(g, kid, x, y + (y < CY ? -66 : 68), HUES[i]);
    });
    // Candles burn down the time: one for each second left.
    if (!served) {
      const n = Math.ceil(s.left), hurry = s.left < 3;
      for (let i = 0; i < n; i++) {
        const x = 200 + (i - (n - 1) / 2) * Math.min(21, 280 / n), y = 108; g.fillStyle = i % 2 ? "#8fd8ff" : "#ff9ac2"; g.fillRect(x - 4, y, 8, 26); g.fillStyle = "#fff8"; g.fillRect(x - 4, y + 7, 8, 4);
        const f = 1 + .25 * Math.sin(s.real * 14 + i * 2.1); glow(g, x, y - 8, 22 * f, hurry ? "#ff4a2a" : "#ffb02e", .9); oval(g, x, y - 8, 4.5, 8.5 * f, hurry ? "#ff7a5a" : "#ffe27a");
      }
    } else if (s.best) { const a = clamp(s.clock / .2, 0, 1); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + s.real; glow(g, CX + Math.cos(t) * 180 * a, CY + Math.sin(t) * 200 * a, 30, HUES[i % 4], .8); } }
    if (s.round === 1 && !served && s.cuts.length === 0 && !s.knife) {
      const t = (s.real * .6) % 1, a = Math.sin(t * Math.PI), x = 190, y = mix(272, 590, ease(t));
      g.globalAlpha = a * .8; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(x, 272); g.lineTo(x, y); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.setLineDash([]); disc(g, x, y, 15, "#fff8"); ring(g, x, y, 21, "#fff", 2); g.globalAlpha = 1;
    }
  },
  fx: {
    party(k, e) { k.sound("chord", [2, 4, 7], .06, .06); if (e.turn) k.say(200, 300, "it turns!", "#ffe7b0", 26); },
    knife(k, e) { k.sound("swish", .25); k.burst(e.x, e.y, "#ffffff", { n: 5, speed: 90, size: 3, life: .3 }); },
    // Sliding the knife plays the faces: each child has a note, higher when happier.
    mood(k, e) { k.sound(e.up ? "note" : "drop", e.level * 2 + e.n + (e.up ? 2 : -3), .11); if (e.level === 4) k.buzz(6); },
    fancy(k, e) { k.sound("drop", 10, .2); k.sound("drop", 13, .2); k.ring(e.x, e.y, 66, "#ffe36b", 6, .6); k.say(e.x, e.y - 30, "changed my mind!", "#ffe36b", 17); },
    cut(k) { k.sound("snap", .7); k.sound("thud", .2); k.shake(4); k.burst(CX, CY, "#ffd9a0", { n: 16, speed: 240, size: 4 }); k.buzz(12); },
    happy(k, e) { k.sound("chord", [5, 7, 9, 12], .09, .06); k.say(200, 318, "+" + e.gain, "#ffffff", 34); },
    gloat(k, e) {
      k.sound("chord", [5, 9, 12, 14, 17], .11, .08); k.sound("chord", [0, 7, 12], .08, .2); k.shake(6); k.flash("#ffe9a0", .25); k.buzz(20, 40, 30);
      for (const c of HUES) k.burst(200, 432, c, { n: 24, speed: 420, size: 6, life: 1, pull: 300 });
      k.say(200, 310, "EVERYONE WON!", "#fff3a8", 31); k.say(200, 352, "+" + e.gain, "#ffffff", 34);
    },
    tears(k, e) { k.sound("bad"); k.sound("gulp", .1); k.shake(11); k.flash("#4a7dff", .2); for (const i of e.who) { const [x, y] = SEATS[e.n][i]; k.burst(x, y, "#9fdcff", { n: 20, speed: 220, size: 5, pull: 500, life: .9 }); k.say(x, y - 20, "WAAH!", "#cfeaff", 24); } k.buzz(80); },
    heal(k) { k.say(200, 270, "♥", "#ff8fa3", 40); k.sound("chord", [7, 11, 14], .08, .09); },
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
function cloth(g, s) {
  sky(g, s, "#3a0f3d", "#64194b", "#8a2450", "#561747");
  g.fillStyle = "rgba(255,190,200,.07)";
  for (let x = -20; x < 440; x += 56) g.fillRect(x, -20, 28, 800);
  for (let y = -4; y < 790; y += 56) g.fillRect(-20, y, 440, 28);
  // Paper scraps left from the party.
  for (let i = 0; i < 26; i++) { const x = (i * 157) % 390 + 5, y = (i * 263 + 97) % 660 + 90; g.save(); g.translate(x, y); g.rotate(i * 1.7); g.fillStyle = HUES[i % 4]; g.globalAlpha = .5; g.fillRect(-4, -2, 8, 4); g.restore(); }
  g.globalAlpha = 1;
}
function path(g, poly, dy = 0) { g.beginPath(); poly.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y + dy)); g.closePath(); }
function cake(g, piece, items, hue) {
  if (piece.poly.length < 3) return;
  path(g, piece.poly, 15); g.fillStyle = "#7a3a22"; g.fill();
  path(g, piece.poly, 9); g.fillStyle = "#f7d79a"; g.fill();
  path(g, piece.poly, 4); g.fillStyle = "#e85d8a"; g.fill();
  path(g, piece.poly); g.fillStyle = "#ffb3c9"; g.fill();
  g.save(); g.clip();
  // Piped edge and a dusting of sugar, which stay on whichever side they fall.
  for (let i = -HALF; i <= HALF; i += 23) for (const [x, y] of [[i, -HALF + 3], [i, HALF - 3], [-HALF + 3, i], [HALF - 3, i]]) { disc(g, x, y, 10, "#fff4ee"); disc(g, x - 2, y - 3, 4, "#ffffff"); }
  for (let i = 0; i < 60; i++) { g.fillStyle = ["#fff", "#ffe36b", "#8fd8ff", "#c9ff8a"][i % 4]; g.fillRect((i * 67) % 196 - 98, (i * 113 + 31) % 196 - 98, 6, 2.5); }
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
function wish(g, kid, x, y, hue) {
  const things = kid.likes.length ? kid.likes : ["big"], w = 20 + things.length * 36, pop = 1 + kid.pop * .08;
  g.save(); g.translate(clamp(x, w / 2 + 6, 394 - w / 2), y); g.scale(pop, pop);
  g.beginPath(); g.roundRect(-w / 2, -20, w, 40, 20); g.fillStyle = "#fffaf2"; g.fill(); stroke(g, hue, 3.5);
  things.forEach((t, i) => {
    const px = (i - (things.length - 1) / 2) * 36;
    if (t === "big") { g.beginPath(); g.roundRect(px - 20, -12, 40, 25, 4); g.fillStyle = "#e85d8a"; g.fill(); g.fillStyle = "#ffb3c9"; g.fillRect(px - 20, -12, 40, 9); g.fillStyle = "#f7d79a"; g.fillRect(px - 20, 2, 40, 6); for (const way of [-1, 1]) { g.beginPath(); g.moveTo(px + way * 22, -6); g.lineTo(px + way * 27, 0); g.lineTo(px + way * 22, 6); stroke(g, "#8a2450", 2.5); } }
    else if (t === "corner") { g.fillStyle = "#ffb3c9"; g.fillRect(px - 11, -11, 22, 22); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(g, px + a * 10, b * 10, 5, "#f2a900"); }
    else topping(g, t, px, t === "cherry" ? 3 : 1, t === "choc" ? .9 : .95);
  });
  g.restore();
}
function face(g, s, kid, i, x, y, u, party) {
  const r = FACE, sad = Math.max(0, -u), joy = Math.max(0, u), shake = sad > .25 && sad < .8 ? Math.sin(s.real * 38 + i) * sad * 1.6 : 0, hop = party ? Math.abs(Math.sin(s.real * 9 + i * 1.7)) * 9 : joy > .75 ? Math.abs(Math.sin(s.real * 8 + i)) * 4 : 0;
  const pop = 1 + Math.sin(kid.pop * Math.PI) * .12, ink = "#3b1c26", skin = SKIN[kid.skin], hair = HAIR[kid.hair], lx = (CX - x) / 190, ly = (CY - y) / 230;
  g.save(); g.translate(x + shake, y - hop); g.scale(pop * (1 + sad * .03), pop * (1 - sad * .03));
  glow(g, 0, 0, r * 1.9, HUES[i], .35 + joy * .35);
  // Shoulders in the colour of their piece.
  oval(g, 0, r * .92, r * .82, r * .34, HUES[i]);
  if (kid.hair === 1) for (const side of [-1, 1]) disc(g, side * r * 1.02, r * .05, r * .3, hair);
  if (kid.hair === 3) for (const side of [-1, 1]) oval(g, side * r * .82, r * .35, r * .28, r * .62, hair, side * .15);
  for (const side of [-1, 1]) disc(g, side * r * .94, r * .08, r * .17, skin);
  disc(g, 0, 0, r, skin);
  g.beginPath(); g.arc(0, -1, r * 1.03, Math.PI * 1.04, Math.PI * 1.96); g.quadraticCurveTo(r * .35, -r * .42, -r * .1, -r * .66); g.quadraticCurveTo(-r * .5, -r * .34, -r * .99, -r * .17); g.closePath(); g.fillStyle = hair; g.fill();
  if (kid.hair === 2) for (let n = -3; n <= 3; n++) disc(g, n * r * .27, -r * .86 + n * n * r * .035, r * .24, hair);
  if (kid.hair === 4) { g.beginPath(); g.moveTo(-6, -r * .98); g.quadraticCurveTo(2, -r * 1.42, 13, -r * 1.2); stroke(g, hair, 6); }
  // Cheeks redden with feeling either way.
  g.globalAlpha = .28 + Math.abs(u) * .45; for (const side of [-1, 1]) oval(g, side * r * .58, r * .24, r * .2, r * .13, "#ff5a6e"); g.globalAlpha = 1;
  const ey = -r * .05;
  for (const side of [-1, 1]) {
    const ex = side * r * .38;
    if (u > .8) { // Stars in the eyes.
      g.beginPath(); for (let n = 0; n < 10; n++) { const a = n / 10 * TAU - Math.PI / 2 + Math.sin(s.real * 3) * .25, d = n % 2 ? r * .1 : r * .25; g.lineTo(ex + Math.cos(a) * d, ey + Math.sin(a) * d); } g.closePath(); g.fillStyle = "#ffd21f"; g.fill(); stroke(g, ink, 2);
    } else if (u > .45 || u < -.82) { // Squeezed shut, for joy or for howling.
      g.beginPath(); if (u > 0) { g.moveTo(ex - r * .18, ey + r * .06); g.quadraticCurveTo(ex, ey - r * .2, ex + r * .18, ey + r * .06); } else { g.moveTo(ex + side * r * .17, ey - r * .13); g.lineTo(ex - side * r * .13, ey); g.lineTo(ex + side * r * .17, ey + r * .1); } stroke(g, ink, 3.6);
    } else {
      const big = r * (.17 + sad * .09); oval(g, ex, ey, big, big * 1.1, "#fff"); disc(g, ex + lx * r * .06, ey + ly * r * .06, big * (.62 + sad * .14), ink);
      disc(g, ex + lx * r * .06 - big * .24, ey + ly * r * .06 - big * .28, big * .24, "#fff");
      if (sad > .18) { disc(g, ex + big * .26, ey + big * .28, big * .15, "#fff"); g.beginPath(); g.arc(ex, ey + big * .15, big * .95, .15 * Math.PI, .85 * Math.PI); stroke(g, "#8fd4ff", 3.5); }
    }
    // Brows: up in the middle means trouble.
    g.beginPath(); g.moveTo(ex - side * r * .17, ey - r * (.31 + sad * .17 + joy * .06)); g.quadraticCurveTo(ex, ey - r * (.38 + joy * .08), ex + side * r * .18, ey - r * (.31 - sad * .1 + joy * .04)); stroke(g, ink, 3);
  }
  const my = r * .48;
  if (u > .4) { // A great open grin.
    const w = r * (.34 + joy * .14); g.beginPath(); g.moveTo(-w, my - r * .1); g.quadraticCurveTo(0, my - r * .02, w, my - r * .1); g.quadraticCurveTo(w * .7, my + r * (.12 + joy * .3), 0, my + r * (.13 + joy * .3)); g.quadraticCurveTo(-w * .7, my + r * (.12 + joy * .3), -w, my - r * .1); g.fillStyle = "#7a1f30"; g.fill(); oval(g, 0, my + r * (.05 + joy * .19), w * .5, r * .09, "#ff7b8a"); g.fillStyle = "#fff"; g.fillRect(-r * .12, my - r * .065, r * .24, r * .09);
  } else if (u < -.72) { // Wailing.
    oval(g, 0, my + r * .07, r * .3, r * (.24 + .05 * Math.sin(s.real * 17 + i)), "#7a1f30"); oval(g, 0, my + r * .2, r * .17, r * .08, "#ff7b8a");
  } else if (u < -.2) { // The wobbling lip.
    g.beginPath(); for (let n = 0; n <= 12; n++) { const t = n / 12 * 2 - 1, wave = Math.sin(t * 9 + s.real * 22) * r * .045 * Math.min(1, sad * 1.6); g[n ? "lineTo" : "moveTo"](t * r * .34, my + r * .06 + t * t * r * .16 * sad + wave); } stroke(g, ink, 3.6);
    g.beginPath(); g.moveTo(-r * .16, my + r * .2); g.quadraticCurveTo(0, my + r * (.17 + .02 * Math.sin(s.real * 30)), r * .16, my + r * .2); stroke(g, "#d9546a", 5);
  } else { g.beginPath(); g.moveTo(-r * .27, my - u * r * .05); g.quadraticCurveTo(0, my + u * r * .5 + r * .03, r * .27, my - u * r * .05); stroke(g, ink, 3.6); }
  // Tears: one welling, then two streams.
  if (u < -.45 && u >= -.72) { const t = (s.real * .9 + i * .3) % 1; drop(g, r * .55, r * (.14 + t * .35), r * .11); }
  if (u <= -.72) for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * r * .5, r * .08); g.quadraticCurveTo(side * r * .82, r * .3, side * r * .8, r * .95); stroke(g, "#8fd4ff", 7); for (let n = 0; n < 2; n++) { const t = (s.real * 2 + n * .5 + i * .2) % 1; drop(g, side * r * (1 + t * .35), r * (.1 + t * t * .9), r * .09); } }
  g.restore();
}
function drop(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r * 1.8); g.quadraticCurveTo(x + r * 1.3, y, x, y + r); g.quadraticCurveTo(x - r * 1.3, y, x, y - r * 1.8); g.fillStyle = "#9fdcff"; g.fill(); disc(g, x - r * .3, y, r * .3, "#fff"); }
