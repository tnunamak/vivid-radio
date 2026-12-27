// Wake points carry distance swum, d. A pearl thus stays put on both
// lines even as their first points slide, or when we turn back past it.
import { Math } from "../../kit/maths.mjs";
import { dist, mix, STEP, TAU } from "../../kit/run.mjs";

const EPS = 1e-8;
const cross = (x, y, u, v) => x * v - y * u;
const lerp = (a, b, f) => ({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), d: mix(a.d, b.d, f) });

function at(wake, d) {
  for (let i = 1; i < wake.length; i++) {
    const a = wake[i - 1], b = wake[i];
    if (d <= b.d) return lerp(a, b, (d - a.d) / (b.d - a.d));
  }
  return wake.at(-1);
}

export function trim(wake, d) {
  if (d <= wake[0].d) return;
  while (wake.length > 1 && wake[1].d <= d) wake.shift();
  if (wake[0].d < d) wake[0] = at(wake, d);
}

// The score, the picture of the catch and a possible cut all follow
// exactly this path. The second crossing may be on the OLD side of the pearl.
export function between(wake, from, to) {
  if (to < from) return between(wake, to, from).reverse();
  return [at(wake, from), ...wake.filter(p => from < p.d && p.d < to), at(wake, to)];
}

export function inside(p, loop) {
  let hit = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if (p.y < Math.min(a.y, b.y) || p.y > Math.max(a.y, b.y)) continue;
    // On the thread is outside on every edge, even a horizontal one.
    if (p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) &&
      Math.abs(cross(b.x - a.x, b.y - a.y, p.x - a.x, p.y - a.y)) < EPS) return false;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

// Segments include their start and exclude their end. A bill exactly on
// a line has yet to cross. On departure the four rays must alternate:
// touching a corner or skating along an edge never plucks it.
function intersection(a, b, c, d, beforeA, beforeC) {
  if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x) ||
      Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y)) return;
  const x = b.x - a.x, y = b.y - a.y, u = d.x - c.x, v = d.y - c.y;
  const det = cross(x, y, u, v);
  if (Math.abs(det) < EPS) return;
  const t = cross(c.x - a.x, c.y - a.y, u, v) / det;
  const f = cross(c.x - a.x, c.y - a.y, x, y) / det;
  if (t < -EPS || t >= 1 - EPS || f < -EPS || f >= 1 - EPS) return;
  if (t <= EPS || f <= EPS) {
    const back = t <= EPS ? beforeA : a, other = f <= EPS ? beforeC : c;
    if (!back || !other) return;
    const p = lerp(a, b, t), zero = Math.atan2(y, x);
    const angle = q => (Math.atan2(q.y - p.y, q.x - p.x) - zero + TAU) % TAU;
    const split = angle(back), left = angle(other), right = angle(d);
    if (Math.min(left, right) < EPS || Math.max(left, right) > TAU - EPS ||
        Math.min(left, right) >= split - EPS || Math.max(left, right) <= split + EPS) return;
  }
  return { t: Math.max(0, t), f: Math.max(0, f) };
}

// Collect both sweeps before spending anything. A contact with fresh
// water belongs to the later bill, at its own fraction of this step.
function contacts(wakes, moves) {
  const all = [];
  for (const i of [0, 1]) {
    if (!moves[i]) continue;
    const line = wakes[i], a = line.at(-2), b = line.at(-1);
    for (const j of [0, 1]) {
      const wake = wakes[j];
      for (let n = 1; n < wake.length; n++) {
        const fresh = moves[j] && n === wake.length - 1;
        if (fresh && (i === j || i === 1)) continue;
        const c = wake[n - 1], d = wake[n];
        const hit = intersection(a, b, c, d, line.at(-3), wake[n - 2]);
        if (!hit) continue;
        const { t, f } = hit, p = lerp(a, b, t), along = mix(c.d, d.d, f);
        const side = fresh && f > t ? j : i;
        const marks = i === 0 ? [p.d, along] : [along, p.d];
        all.push({ time: fresh ? Math.max(t, f) : t, side, together: fresh && Math.abs(t - f) < EPS,
          own: i === j, along, marks, x: p.x, y: p.y });
      }
    }
  }
  return all.sort((a, b) => a.time - b.time);
}

function drop(s) {
  if (s.pearl) s.events.push({ kind: "drop", ...s.pearl });
  s.pearl = null;
}

// Who swims over the other's line breaks it there: what was drawn before that place is gone, and its owner drifts.
// A break must cost at least `long` of the line, and the `fresh` piece right behind the swimmer holds, so two who
// meet head on break nothing.
export const breaks = (wake, d, { long, fresh }, head = wake.at(-1).d) => d - wake[0].d >= long && head - d >= fresh;
// heads: how far each swimmer has come at the moment of the crossing, which lies inside the step.
function snap(s, wakes, group, k, heads) {
  for (const h of group) {
    const side = 1 - h.side, w = wakes[side], d = h.marks[side];
    if (h.own) continue;
    if (h.together || !breaks(w, d, k, heads[side])) { s.events.push({ kind: "hold", side, by: h.side, x: h.x, y: h.y }); continue; } // It held, and that is seen, too.
    const dead = between(w, w[0].d, d), { won, polygon } = k.loyal ? prize(s, side, k.loyal) : {};
    trim(w, d);
    s.needles[side].still = Math.round(k.still / STEP);
    if (won) { s.score[h.side] += won.length; s.fish = s.fish.filter(f => !won.includes(f)); }
    s.events.push({ kind: "snap", side, by: h.side, x: h.x, y: h.y, dead });
    if (won?.length) s.events.push({ kind: "prize", side: h.side, x: h.x, y: h.y, catch: won, polygon: polygon ?? [{ x: h.x, y: h.y }] });
  }
}

// What a cut takes: the fish that show this side's colour, and no others, wherever on the line it goes through. Nobody
// can see where on a line its ring begins.
function prize(s, side, open) { return { won: s.fish.filter(f => f.whose === side), polygon: closing(s, side, open)?.polygon }; }
// Then the fish themselves carry the colour, so that what is seen and what is taken cannot differ.
export function dye(s, open) {
  const whose = claims(s, [], open);
  for (const f of s.fish) if (whose.has(f.id)) f.whose = whose.get(f.id); else delete f.whose;
}

// k: the numbers of a break, or nothing in the game of the earlier recordings, where a crossing ties the two lines.
export function resolve(s, moves, length, k = null) {
  const wakes = s.needles.map(n => n.wake);
  const hits = contacts(wakes, moves);
  const fray = time => {
    for (const i of [0, 1]) {
      const w = wakes[i], d = w.at(-1).d - moves[i] * (1 - time);
      trim(w, d - length);
      if (s.pearl && s.pearl.marks[i] < w[0].d - EPS) drop(s);
    }
  };
  while (hits.length) {
    const time = hits[0].time;
    fray(time);
    const group = [];
    while (hits.length && hits[0].time < time + EPS) {
      const h = hits.shift();
      // Earlier cuts and fraying may have spent this edge already.
      if (h.own ? h.along > wakes[h.side][0].d + EPS :
        h.marks.every((d, i) => d >= wakes[i][0].d - EPS)) group.push(h);
    }
    if (!group.length) continue;
    const loops = [];
    for (const h of group) {
      if (!h.own || loops.some(l => l.side === h.side)) continue;
      const w = wakes[h.side], end = h.marks[h.side];
      loops.push({ side: h.side, paths: [between(w, h.along, end)], x: h.x, y: h.y, ...(k && { rest: between(w, w[0].d, h.along) }) }); // rest: what lay before the ring goes with it.
      trim(w, end);
    }
    if (loops.length) drop(s);
    else if (k) { snap(s, wakes, group, k, wakes.map((w, i) => w.at(-1).d - moves[i] * (1 - time))); continue; }
    else {
      const h = group[0];
      const tied = group.some(g => g.side !== h.side) || (s.pearl && h.together);
      if (tied) {
        drop(s);
        for (const hit of group) s.events.push({ kind: "drop", x: hit.x, y: hit.y });
        for (const i of [0, 1]) trim(wakes[i], wakes[i].at(-1).d - moves[i] * (1 - time));
        continue;
      }
      if (!s.pearl) {
        s.pearl = { x: h.x, y: h.y, marks: h.marks };
        s.events.push({ kind: "pin", ...s.pearl });
        continue;
      }
      const paths = wakes.map((w, i) => between(w, s.pearl.marks[i], h.marks[i]));
      loops.push({ side: h.side, paths, pearl: s.pearl, x: h.x, y: h.y });
      s.pearl = null;
      for (const i of s.spendBoth ? [0, 1] : [h.side]) trim(wakes[i], wakes[i].at(-1).d - moves[i] * (1 - time));
    }
    // A fish in two simultaneous private loops stays in the water.
    for (const loop of loops) {
      loop.polygon = loop.paths.length === 1 ? loop.paths[0] : loop.paths[0].concat(loop.paths[1].slice().reverse());
      loop.catch = [];
    }
    s.fish = s.fish.filter(f => {
      const claims = loops.filter(l => inside(f, l.polygon));
      if (claims.length !== 1) return true;
      claims[0].catch.push(f);
      s.score[claims[0].side]++;
      return false;
    });
    for (const loop of loops) s.events.push({ kind: "loop", ...loop });
  }
  fray(1);
}

// A hint is a straight cut a bill can make from here. Stop at the first
// strand in the way. Check that both ends would still be in the water.
export function offer(board, side, k) {
  if (!board.pearl) return null;
  const a = board.needles[side].wake, b = board.needles[1 - side].wake;
  const head = a.at(-1), pearl = board.pearl.marks, route = between(a, pearl[side], head.d);
  let best = null;
  for (let d = b.at(-1).d - k.sample / 2; d > b[0].d; d -= k.sample) {
    const p = at(b, d), far = dist(head, p);
    if (far < EPS || far > k.reach || head.d + far - pearl[side] > k.length) continue;
    const end = lerp(head, p, 1 + k.follow / far);
    const first = line => {
      let nearest = Infinity;
      for (let j = 1; j < line.length; j++) {
        const hit = intersection(head, end, line[j - 1], line[j], a.at(-2), line[j - 2]);
        if (hit) nearest = Math.min(nearest, hit.t * (far + k.follow));
      }
      return nearest;
    };
    if (first(a) <= far + EPS || Math.abs(first(b) - far) > EPS) continue;
    const polygon = route.concat(between(b, d, pearl[1 - side]));
    // Most of the pool is outside a possible cut. Only wind around
    // fish near it, since both bills look for these gaps in motion.
    let left = p.x, right = p.x, top = p.y, bottom = p.y, count = 0;
    for (const q of polygon) {
      left = Math.min(left, q.x); right = Math.max(right, q.x);
      top = Math.min(top, q.y); bottom = Math.max(bottom, q.y);
    }
    for (const f of board.fish) {
      if (f.x > left && f.x < right && f.y > top && f.y < bottom && inside(f, polygon)) count++;
    }
    const value = count / (far + k.commit);
    if (count && (!best || value > best.value)) best = { p, end, polygon, count, value };
  }
  return best;
}

// The ring that this line has begun around some fish, if at most `open` of its length is still missing. It starts at the point j of the line.
// The fish are counted along the way: every piece of the line turns those around that it passes on one side (as in inside()).
export function ring(board, side, open = .4) {
  const w = board.needles[side].wake, { fish } = board, head = w.at(-1), odd = new Uint8Array(fish.length); let best = null;
  const passes = (a, b, p) => (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x;
  for (let j = w.length - 1, last = Infinity; j >= 0; j--) {
    if (j < w.length - 1) for (let i = 0; i < fish.length; i++) if (passes(w[j + 1], w[j], fish[i])) odd[i] ^= 1;
    if (last - w[j].d < 14 && j) continue; last = w[j].d;
    const long = head.d - w[j].d, left = dist(head, w[j]);
    if (long < 90 || left > long * open) continue;
    let count = 0; for (let i = 0; i < fish.length; i++) count += odd[i] ^ passes(w[j], head, fish[i]);
    if (count && (!best || count > best.count || count === best.count && left < best.left)) best = { count, left, j };
  }
  return best && { polygon: w.slice(best.j), ...best };
}

// The ring that closes if this swimmer now goes to its own line by the shortest way. Not the one with the most fish, as in ring():
// a fish that is out of the ring that closes has to be seen to be out before it closes. Behind the swimmer 30 of its line are too fresh.
export function closing(board, side, open = .4) {
  const w = board.needles[side].wake, head = w.at(-1); let best = null, wide = null, left = 0;
  for (let j = w.length - 1; j >= 0; j--) {
    const long = head.d - w[j].d, was = left; left = dist(head, w[j]); if (long < 30 || left > long * open) continue;
    if (!best || left < best.left) best = { left, j };
    if (long >= TURN && left <= was && (!wide || left < wide.left)) wide = { left, j }; // Where the line still leads away, it is the end of the turn.
  }
  // In a sharp turn a swimmer comes near the line right behind it, mostly to go on along it. Such a ring with one fish or none in
  // it counts only when it is about to run into that line. Otherwise all the fish of the big ring would turn gold for a moment.
  if (wide && head.d - w[best.j].d < TURN && !hits(w)) { const small = w.slice(best.j); if (board.fish.filter(f => inside(f, small)).length < 2) best = wide; }
  return best && { polygon: w.slice(best.j), ...best };
}
const TURN = 130, AHEAD = 8; // A ring shorter than TURN may be nothing but a turn.
function hits(w) { // Whether it crosses its own turn if it goes straight on for AHEAD.
  const head = w.at(-1), was = w.at(-2), far = dist(was, head); if (!far) return false; const to = lerp(was, head, 1 + AHEAD / far);
  for (let j = w.length - 1; j > 0 && head.d - w[j].d < TURN; j--) if (head.d - w[j].d > AHEAD && intersection(head, to, w[j - 1], w[j], was, w[j - 2])) return true; return false;
}

// Whose fish are these, if everybody closed their loop now by the shortest way? While two lines are tied, a cut
// that somebody is near says it too. Whoever is nearest to closing has the fish. What is shown of it is not held
// for a moment, not even against flickering: a fish that shows a colour is caught in it, and one that is out shows none.
// open: how much of a ring may still be missing. Where a cut takes the fish of a ring, they show whose they are a little sooner.
// Returns the side of every fish that is in somebody's loop, by its id.
export function claims(board, hints = [], open) {
  const all = [];
  for (const [side, h] of hints.entries()) if (h && dist(board.needles[side], h.p) < 90) all.push({ side, polygon: h.polygon, left: dist(board.needles[side], h.p) });
  for (const side of [0, 1]) {
    if (board.needles[side].still > 0) continue; // Nobody closes a loop whose line has just been broken.
    const best = closing(board, side, open);
    if (best) all.push({ side, ...best });
  }
  const whose = new Map(); all.sort((a, b) => b.left - a.left);
  for (const { side, polygon } of all) for (const f of board.fish) if (inside(f, polygon)) whose.set(f.id, side);
  return whose;
}
