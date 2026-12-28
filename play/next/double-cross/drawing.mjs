// The drawing that a match leaves behind: the winner's three biggest rings with the fish that were in them, side by
// side, and below them the cut that cost the loser most. That ring is seen whole, is cut, and its fish swim out.
// Both pictures paint the same list (ending), each with its own rope and thread.
import { W, clamp, dist, mix } from "../../kit/run.mjs";
import { closing } from "../../kit/closing.mjs";
import { PARTS } from "./closing.mjs";
import { LEVELS, numbers } from "./rules.mjs";
import { curled } from "./sight.mjs";
import { closing as nearest, ring } from "./wake.mjs";

const MOST = 3, WORTH = 5, TOOK = 3, CATCHES = 260; // CATCHES: how far the pen is ahead when a closed ring is all on fire.
const SLASH = 62; // Half of the stroke that goes through a line.
const soft = p => p * p * (3 - 2 * p), spin = a => Math.atan2(Math.sin(a), Math.cos(a));
// Where everything of an ending lies. Red pulls the rope with the knots behind him.
export const PLACE = { left: 40, right: W - 40, top: 100, bottom: 505, above: 280, cut: { y: 381, r: 82, words: 488 },
  best: 535, result: 570, score: 607, red: { x: 264, y: 680, size: 2.15 }, says: { x: 172, y: 638 }, pool: { x: 60, y: 638 }, touch: { x: 330, y: 662 }, again: 700,
  rope: { from: -12, to: 200, y: 690, first: 12, step: 17, wide: 8.8, tall: 14.5, wave: 2 } };
// The same rope across the whole picture, for the one ending that is about it (./crown.mjs).
export const BIG = { from: -12, to: W + 12, y: 412, first: 56, step: 48, wide: 29, tall: 56, wave: 0 };

// The two lines about a water. The last ring leaves the top free for them, and there they stay. Elsewhere they take the place of the result, which has been
// read by then: right above the sign that was touched, and as big.
export const rule = it => it.crown ? [168, 208] : [552, 592];
export const heard = (it, says) => !says || it.crown ? it : { ...it, words: it.words * (1 - says.show), second: it.second * (1 - says.show) };

// Watches a match and keeps what its drawing may need. It only looks. whose: the colours that were seen right before this step, for
// what the end says of a cut is what was seen: so many fish leapt away.
export function tale() {
  const rings = [], cuts = [];
  return { rings, cuts, saw(s, whose) {
    for (const e of s.events) {
      if (e.kind === "loop" && e.catch.length) rings.push({ side: e.side, line: e.polygon, fish: e.catch.map(f => ({ ...f })), at: s.tick });
      if (e.kind !== "snap") continue;
      // Where a cut takes the fish, the rules say which, and they have left the water by now.
      if (numbers(s).loyal) { const got = s.events.find(q => q.kind === "prize" && q.side === e.by); if (got?.polygon.length > 2) cuts.push({ side: e.side, took: true, line: got.polygon, at: e.dead.at(-1), fish: got.catch.map(f => ({ ...f })), angle: s.needles[e.by].angle }); continue; }
      // The line as it was right before the cut, and the ring that it had begun there.
      const wake = [...e.dead, ...s.needles[e.side].wake.slice(1)], needles = [], at = e.dead.at(-1); needles[e.side] = { wake };
      const it = [nearest, ring].map(f => f({ needles, fish: s.fish }, e.side, .62)).find(q => q?.polygon[0].d < at.d), fish = s.fish.filter(f => whose.get(f.id) === e.side).map(f => ({ ...f }));
      if (it && fish.length) cuts.push({ side: e.side, line: it.polygon, at, fish, angle: s.needles[e.by].angle });
    }
  } };
}

const biggest = (rings, side, n) => rings.filter(r => r.side === side).sort((a, b) => b.fish.length - a.fish.length || b.at - a.at).slice(0, n).sort((a, b) => a.at - b.at);

// What is drawn, in the places of the match. turn: the dearest cut into the loser's line. A winner has to have cut well
// for it, and to a loser it says what to do better. took: whoever cut got the fish, and that is worth more than fish set free.
export function drawing({ rings, cuts }, winner) {
  if (winner === null) return { rings: [0, 1].flatMap(side => biggest(rings, side, 1)), turn: null };
  const turn = cuts.filter(c => c.side !== winner && c.fish.length >= (winner ? 1 : c.took ? TOOK : WORTH)).reduce((best, c) => !best || c.fish.length >= best.fish.length ? c : best, null);
  return { rings: biggest(rings, winner, MOST), turn };
}

function box(line) {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity; for (const p of line) { l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); b = Math.max(b, p.y); }
  return { x: (l + r) / 2, y: (t + b) / 2, w: r - l, h: b - t };
}
// The rings beside each other, in the order in which they were won and as they were in size to each other. Of all ways to
// put them into rows the one that leaves them biggest.
const ROWS = [[], [[1]], [[2], [1, 1]], [[3], [2, 1], [1, 2], [1, 1, 1]]], GAP = 16;
function shelve(lines, top, bottom) {
  const boxes = lines.map(box), wide = PLACE.right - PLACE.left, high = bottom - top; let best = null;
  for (const rows of ROWS[lines.length]) {
    let i = 0; const all = rows.map(n => boxes.slice(i, i += n)), w = Math.max(...all.map(q => q.reduce((sum, b) => sum + b.w, 0))), h = all.reduce((sum, q) => sum + Math.max(...q.map(b => b.h)), 0);
    const k = Math.min(1.25, (wide - GAP * (Math.max(...rows) - 1)) / w, (high - GAP * (rows.length - 1)) / h); if (!best || k > best.k) best = { k, all, h };
  }
  if (!best) return [];
  const { k, all, h } = best, space = Math.min(3 * GAP, (high - h * k) / (all.length + 1)); let y = (top + bottom - h * k - space * (all.length - 1)) / 2;
  return all.flatMap(row => {
    const tall = Math.max(...row.map(b => b.h)) * k, w = row.reduce((sum, b) => sum + b.w, 0) * k, gap = row.length > 1 ? Math.min(2.5 * GAP, (wide - w) / (row.length - 1)) : 0, middle = y + tall / 2; let x = W / 2 - (w + gap * (row.length - 1)) / 2; y += tall + space;
    return row.map(b => { const to = { x: x + b.w * k / 2, y: middle }; x += b.w * k + gap; return (p, on) => ({ ...p, x: mix(p.x, to.x + (p.x - b.x) * k, on), y: mix(p.y, to.y + (p.y - b.y) * k, on) }); });
  });
}

// The ring that was cut, as one line from the cut once round to the cut. It was not closed yet, so it is drawn as it lies
// when it is pulled tight: around everything that was in it.
function round({ line, at }) {
  const turns = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), sorted = [...line].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = points => { const all = []; for (const p of points) { while (all.length > 1 && turns(all.at(-2), all.at(-1), p) <= 0) all.pop(); all.push(p); } return all.slice(0, -1); }, tight = [...half(sorted), ...half(sorted.reverse())];
  let all = tight.flatMap((a, i) => { const b = tight[(i + 1) % tight.length], n = Math.max(1, Math.round(dist(a, b) / 5)); return Array.from({ length: n }, (_, k) => ({ x: mix(a.x, b.x, k / n), y: mix(a.y, b.y, k / n) })); });
  for (let k = 0; k < 4; k++) all = all.map((p, i) => { const a = all.at(i - 1), b = all[(i + 1) % all.length]; return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 }; });
  const first = all.reduce((best, p, i) => dist(p, at) < dist(all[best], at) ? i : best, 0); let long = 0;
  all = [...all.slice(first), ...all.slice(0, first + 1)]; return all.map((p, i) => ({ ...p, d: long += i ? dist(p, all[i - 1]) : 0 }));
}
// The cut happens again: p from 0, where the ring is whole, to 1, where its fish are out. on: how far it is in its place.
function play(turn) {
  const line = round(turn), { x, y } = box(line), cut = line[0], r = Math.max(...line.map(p => Math.hypot(p.x - x, p.y - y))), k = Math.min(1.25, PLACE.cut.r / r), a = Math.atan2(cut.y - y, cut.x - x);
  // It is turned until the gap looks to the side. There is water for the fish, and the words lie below.
  const goal = Math.cos(a) < 0 ? Math.PI : 0, out = goal ? -1 : 1, middle = W / 2 - out * 48, away = line[Math.min(4, line.length - 1)], bend = Math.sign((away.x - cut.x) * (cut.y - y) - (away.y - cut.y) * (cut.x - x)) || 1;
  const move = (p, on) => { const by = spin(goal - a) * on, c = Math.cos(by), s = Math.sin(by), m = mix(1, k, on), u = (p.x - x) * m, v = (p.y - y) * m; return { ...p, x: mix(x, middle, on) + u * c - v * s, y: mix(y, PLACE.cut.y, on) + u * s + v * c }; };
  // The stroke comes from the side that it came from, and always goes well through.
  const slant = spin(turn.angle - a), lean = Math.abs(slant) > Math.PI / 2 ? slant - Math.PI * Math.sign(slant) : slant, by = a + (lean < 0 ? -1 : 1) * clamp(Math.abs(lean), .6, 1), way = Math.abs(slant) > Math.PI / 2 ? -1 : 1;
  const blade = Array.from({ length: 26 }, (_, i) => { const far = (i / 25 * 2 - 1) * SLASH / k * way; return { x: cut.x + far * Math.cos(by), y: cut.y + far * Math.sin(by), d: i * 5 }; });
  const n = turn.fish.length;
  return (p, on, show) => {
    const hit = clamp(p / .3, 0, 1), open = soft(clamp((p - .22) / .4, 0, 1)), flee = clamp((p - .3) / .7, 0, 1), at = q => move(q, on), long = line.at(-1).d, gap = 12 * open;
    const loose = open ? curled(curled(line.filter(q => q.d >= gap && q.d <= long - gap), true, open * .7, bend), false, open * .7, -bend) : line, strand = loose.map(at), lines = [{ side: turn.side, line: strand, fill: .6 * (1 - open), fire: 1 - .65 * open, solid: show }], sparks = [], gate = at(cut);
    if (hit) { const cutting = blade.filter(q => q.d <= hit * 125).map(at); if (cutting.length > 1) { lines.push({ side: 1 - turn.side, line: cutting, fill: 0, fire: 1 - .5 * open, solid: 1 }); sparks.push({ ...cutting.at(-1), size: hit < 1 ? 34 : 18, side: 1 - turn.side }); } }
    if (open) { for (const q of [strand[0], strand.at(-1)]) sparks.push({ ...q, size: 15, side: turn.side }); if (open < 1) sparks.push({ ...gate, size: 80 * Math.sin(open * Math.PI), side: 2 }); }
    // They leave one after the other, through the gap. The last ones are still on their way.
    const fish = turn.fish.map((f, i) => {
      const from = at(f), late = n > 1 ? i / (n - 1) : 0, q = soft(clamp(flee * 1.5 - .5 * late, 0, 1)) * (1 - .3 * late), fan = goal + ((i * .618 + .3) % 1 - .5) * 2.1, far = 44 + 20 * (i % 4), to = { x: gate.x + far * Math.cos(fan), y: gate.y + far * Math.sin(fan) };
      const go = u => ({ x: (1 - u) ** 2 * from.x + 2 * u * (1 - u) * gate.x + u * u * to.x, y: (1 - u) ** 2 * from.y + 2 * u * (1 - u) * gate.y + u * u * to.y }), here = go(q), next = go(Math.min(1.02, q + .02));
      return { ...f, ...here, vx: q ? next.x - here.x : f.vx, vy: q ? next.y - here.y : f.vy, side: q < .45 ? turn.side : turn.took ? 1 - turn.side : null, solid: show };
    });
    return { lines, fish, sparks };
  };
}

const slack = done => soft(Math.min(1, done * 1.6)) * (1.4 - .4 * done); // It is tied loosely, and pulled tight.
// Your own rope, with a knot for every Red that was ever beaten. A knot is a closed ring of the line itself, the move of the game.
// The rope burns as far as the last knot. From there to Red it is thread, with an open ring for every Red still to come.
// knots: 1.5 is one knot, and one half tied. fire is low, or the flames would fill the rings.
export function rope(knots, x = 0, place = PLACE.rope) {
  if (!knots) return { lines: [], open: [] };
  const { from, to, y, first, step, wide, tall, wave } = place, k = step / PLACE.rope.step, all = [], lie = u => y + wave * Math.sin(u * .045), tied = i => clamp(knots - i, 0, 1); let long = 0, last = 0;
  for (let u = from; u <= to; u += .5 * k) {
    const i = clamp(Math.round((u - first) / step), 0, LEVELS - 1), done = tied(i), q = (u - first) / step - i + .5, on = done && q > 0 && q < 1, a = q * 2 * Math.PI, loose = slack(done);
    const p = { x: x + u + (on ? wide * loose * Math.sin(a) : 0), y: lie(u) - (on ? tall * loose * (1 - Math.cos(a)) / 2 : 0) }; if (all.length) long += dist(p, all.at(-1)); all.push({ ...p, d: long }); if (on) last = all.length - 1;
  }
  return { lines: [{ line: all.slice(0, last + 1), fire: .35 }, { line: all.slice(last), fire: 0 }].filter(q => q.line.length > 1).map(q => ({ ...q, side: 0, fill: 0, solid: 1 })),
    open: Array.from({ length: LEVELS }, (_, i) => ({ x: x + first + i * step, y: lie(first + i * step) - 5.5 * k, size: 4.5 * k, show: 1 - tied(i) })).filter(q => q.show) };
}
// The closed ring of one knot, without the rope to its sides: from where the line crosses itself round to there.
export function knot(i, place, done = 1) {
  const { y, first, step } = place, wide = place.wide * slack(done), tall = place.tall * slack(done), // Of a rope without a wave.
    at = q => { const u = first + (i + q - .5) * step; return { x: u + wide * Math.sin(q * 2 * Math.PI), y: y - tall * (1 - Math.cos(q * 2 * Math.PI)) / 2 }; };
  let low = .01, high = .25; for (let k = 0; k < 20; k++) { const q = (low + high) / 2; if (at(q).x < first + i * step) low = q; else high = q; }
  let long = 0; const line = Array.from({ length: 41 }, (_, k) => at(low + (1 - 2 * low) * k / 40)); return line.map((p, k) => ({ ...p, d: long += k ? dist(p, line[k - 1]) : 0 }));
}

// Everything that an ending shows, for the seconds since the end. had, scars: how many scars Red had before this match, and has now.
// best: the biggest win before this match, 0 if there was none. tell: nobody has said yet what a scar is. evening: such a match ties no knot, so there is no rope.
export function ending(kept, { winner, score, had, scars, best = 0, tell = false, calm = false, evening = null }) {
  const { rings, turn } = drawing(kept, winner), lead = Math.abs(score[0] - score[1]), order = closing(PARTS, calm), news = winner === 0 && best > 0 && lead > best, fresh = scars - had;
  const moves = shelve(rings.map(q => q.line), PLACE.top, turn ? PLACE.above : PLACE.bottom), again = turn && play(turn), long = rings.map(q => q.line.at(-1).d - q.line[0].d), all = long.reduce((a, b) => a + b, 0);
  return age => {
    const on = order(age), place = soft(on.clear), pen = soft(on.drawing) * (all + CATCHES), lines = [], fish = [], sparks = []; let drawn = 0;
    rings.forEach((q, i) => {
      const far = clamp(pen - drawn, 0, long[i]), first = q.line[0].d; drawn += long[i]; if (!far) return;
      const done = far === long[i], line = (done ? q.line : q.line.filter(p => p.d <= first + far)).map(p => moves[i](p, place)); if (line.length < 2) return;
      const fire = done ? soft(clamp((pen - drawn) / (CATCHES - 1), 0, 1)) : 0; // It takes fire when it closes.
      lines.push({ side: q.side, line, fill: .3 + .5 * fire, fire, solid: 1 });
      if (done) for (const f of q.fish) fish.push({ ...moves[i](f, place), side: q.side, solid: 1 }); else sparks.push({ ...line.at(-1), size: 34, side: q.side });
    });
    if (again && on.drawing) { const it = again(on.turn, place, clamp(on.drawing * 3, 0, 1)); lines.push(...it.lines); fish.push(...it.fish); sparks.push(...it.sparks); }
    const come = soft(on.rival), k = PLACE.red;
    return { left: 1 - on.clear, board: 1 - on.board, lines, rope: come && !evening ? rope(mix(had, scars, on.change), -(1 - come) * 330) : rope(0), fish, sparks, score, best: news ? lead : winner === 0 ? best : 0, news, lead, winner, words: on.result, second: on.best, touch: on.touch,
      // Whoever lost sees Red's cut happen, and nobody counts it for them.
      cut: turn && winner !== 1 ? { by: 1 - turn.side, fish: turn.fish.length, took: !!turn.took, show: clamp((on.turn - .2) / .25, 0, 1) } : null, tells: tell && fresh ? on.change : 0,
      // New scars open before the eyes, one after the other, each with one flash.
      red: come ? { x: k.x - (1 - come) * 330, y: k.y, size: k.size, show: Math.min(1, come * 3), swims: 1 - come, scars: mix(had, scars, on.change), hot: fresh && !calm ? Math.abs(Math.sin(on.change * fresh * Math.PI)) : 0, turn: soft(on.change) } : null };
  };
}
