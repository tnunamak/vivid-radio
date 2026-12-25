// What does each game give somebody who has read only its `how` line? A clumsy hand per game does
// the obvious thing the line says, late and a little off, with no plan and nothing clever. It is
// set beside the two simulated players and beside every hand that does not look at all.
//
//   node play/newcomer.mjs [game ...]
//
// Flags: (a) trying earns less than 1.2 times the best thoughtless hand, (b) the newcomer's run
// is over in under 20 s, (c) their first point takes longer than 10 s. "sharp" is the same clumsy
// hand with no lateness and no error. Where it too cannot beat the thoughtless hands, suspect the
// hand before the game. A blind habit that pays little in its first ten matches plays no more, so
// that the whole thing takes a few minutes.
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Math } from "./kit/maths.mjs";
import { STEP, TAU, clamp, dist } from "./kit/run.mjs";
import { follow, play } from "./kit/mind.mjs";
import { TRICKS } from "./kit/tricks.mjs";
import { load } from "./games/index.mjs";

const SEEDS = 30, SCREEN = 10, CAP = 180;
const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
// How late, in seconds, and how far off, in units of a 400-wide field.
export const HANDS = { lost: { lag: .45, off: 40 }, newcomer: { lag: .35, off: 25 }, sharp: { lag: 0, off: 0 } };

const ticks = t => Math.round(t / STEP);
// What the eye saw a moment ago, which is what the thumb acts on.
const late = (m, h, now) => { (m.seen ??= []).push(now); while (m.seen.length > ticks(h.lag) + 1) m.seen.shift(); return m.seen[0]; };
const miss = (m, h) => { const a = m.r() * TAU; return { x: Math.cos(a) * h.off, y: Math.sin(a) * h.off }; };
const near = (p, e) => ({ x: clamp(p.x + e.x, 6, 394), y: clamp(p.y + e.y, 60, 755) });
const up = { down: false }, at = p => ({ down: true, x: p.x, y: p.y });
const nearest = (list, p) => list.reduce((a, q) => !a || dist(q, p) < dist(a, p) ? q : a, null);
// Press at a, slide to b, linger, lift.
const slide = (a, b, time = .3, hold = .08) => follow({ path: [[0, a.x, a.y], [time, b.x, b.y], [time + hold, b.x, b.y]], lift: true }, {});
// One gesture after another: `next` is asked for a new one only when the thumb is free and rested.
const gestures = (h, rest, see, next) => (s, m) => {
  const seen = late(m, h, see(s));
  if (m.go) { const want = m.go(); if (want) return want; m.go = null; m.wait = ticks(rest + h.lag); }
  if ((m.wait = (m.wait ?? ticks(h.lag)) - 1) > 0) return up;
  m.go = next(seen, m, s); return m.go?.() ?? up;
};
// A thumb that stays down and drifts toward where it wants to be, never faster than a hand moves.
const toward = (m, to, speed = 500) => { const p = m.at ??= { x: 200, y: 560 }, d = dist(p, to), k = d > 0 ? Math.min(1, speed * STEP / d) : 0; p.x += (to.x - p.x) * k; p.y += (to.y - p.y) * k; return at(p); };
// The error is drawn again now and then, not on every tick.
const wobble = (m, h, every = .6) => { if (!m.e || m.n >= m.until) { m.e = miss(m, h); m.until = m.n + ticks(every); } return m.e; };
// A beat that can be watched coming is not reacted to, it is aimed for: late on the whole, and never the same twice.
const beat = (m, h) => h.lag * .4 + (m.r() - .5) * h.lag;

export const NEWCOMERS = {
  // "Swim to your finger. Get eaten, nose first." A finger on the nearest big mouth, coming at it from the front.
  swallow: h => (s, m) => {
    const me = { x: 200, y: 430 }, mouths = late(m, h, s.cs.filter(c => c.up > 0).map(c => { const r = 20 * Math.pow(1.65, c.up), fx = Math.cos(c.h), fy = Math.sin(c.h); return { x: 200 + c.x, y: 430 + c.y, r, fx, fy }; })), c = nearest(mouths, me);
    if (!c) return at({ x: 200, y: 300 });
    // Nose first means from where its nose points: not there yet, so swim round to there.
    const ahead = (me.x - c.x) * c.fx + (me.y - c.y) * c.fy, off = Math.abs((me.x - c.x) * c.fy - (me.y - c.y) * c.fx), go = ahead > c.r && off < 20 + c.r * .4 ? c.r : c.r + 80;
    return at(near({ x: c.x + c.fx * go, y: c.y + c.fy * go }, wobble(m, h)));
  },
  // "Shake the string. Ring every star." Flick between the middle and past the lowest dark star, on its side.
  moon: h => (s, m) => {
    const dark = late(m, h, s.stars.filter(q => !q.lit).map(q => ({ x: q.x, y: q.y }))), q = dark.reduce((a, b) => !a || b.y > a.y ? b : a, null), e = wobble(m, h, 1.2);
    // Nobody shakes like a clock. A beat that never changes leaves places on the string where the waves always cancel.
    if (!(m.n < m.turn)) { m.out = !m.out; m.turn = m.n + ticks(.2 + m.r() * .3); }
    return { down: true, x: q && m.out ? q.x + Math.sign(q.x - 200) * 40 + e.x : 200, y: 600 };
  },
  // "Drag the pond to fold it. Land frogs on fireflies." Carry the closest frog to its firefly.
  pleat: h => gestures(h, .4, s => ({ frogs: s.frogs.map(q => ({ x: q.x, y: q.y })), flies: s.flies.map(q => ({ x: q.x, y: q.y })) }), (seen, m) => {
    let best = null; for (const a of seen.frogs) for (const b of seen.flies) { const d = dist(a, b); if (d > 45 && (!best || d < best.d)) best = { a, b, d }; }
    return best && slide(near(best.a, miss(m, h)), near(best.b, miss(m, h)), .45);
  }),
  // "Slide sideways. They watch your step and go the other way." Step out of the way of the next one.
  after: h => (s, m) => {
    const seen = late(m, h, { x: s.x, folk: s.folk.filter(q => !q.passed && q.d > 0 && q.d < 280).map(q => ({ x: q.x, d: q.d })) }), q = seen.folk.filter(p => Math.abs(p.x - seen.x) < 48).sort((a, b) => a.d - b.d)[0];
    if (q) { const side = q.x > 200 ? -1 : 1; m.to = clamp(q.x + side * 110 + wobble(m, h).x, 40, 360); }
    return { down: true, x: m.n ? m.to ?? 200 : 200, y: 680 };
  },
  // "Tap the water. Where two rings cross, jellies wake." Tap twice, just above a jelly on either side.
  splash: h => gestures(h, .1, s => s.jellies.map(q => ({ x: q.x, y: q.y })), (seen, m) => {
    if (m.other) { const b = m.other; m.other = null; m.pause = true; return slide(b, b, .05, 0); }
    if (m.pause) { m.pause = false; m.wait = ticks(1.6); return null; }
    if (!seen.length) return null;
    const q = seen[m.r.int(seen.length)], a = near({ x: q.x - 55, y: q.y - 50 }, miss(m, h)); m.other = near({ x: q.x + 55, y: q.y - 50 }, miss(m, h)); return slide(a, a, .05, 0);
  }),
  // "Let go: it bounces up gold. Hold: lead, to pour it in a mouth." Watch it bounce a while, then hold over a mouth.
  lead: h => (s, m) => {
    const b = s.ball, seen = late(m, h, b && { x: b.x, y: b.y, vy: b.vy, doom: s.doom, banks: s.banks, mouths: s.jar === 1 ? s.pegs.map((p, i) => p && i).filter(i => i != null) : s.mouths, placing: !!s.placing, wait: s.wait });
    if (s.placing) { const k = m.k = (m.k ?? 0) + 1; if (k % 60 === 1) m.spot = SOCKET[m.r.int(8)]; return { down: k % 60 > 20 && k % 60 < 32, ...near(m.spot, miss(m, { off: h.off / 3 })) }; }
    if (!seen || s.done > 0 || seen.wait) return up;
    if (m.banks !== seen.banks) { m.banks = seen.banks; m.since = m.n; m.hold = 0; }
    if (seen.doom) return at({ x: 200, y: 690 }); // The word on the glass says HOLD!
    if (m.hold > 0) { m.hold--; return at({ x: 200, y: 690 }); }
    const e = wobble(m, h, .4);
    if (m.n - (m.since ?? 0) > ticks(3) && seen.vy > 0 && seen.mouths.some(i => Math.abs(SOCKET[i].x - seen.x + e.x) < 35 && SOCKET[i].y - seen.y > 30)) { m.hold = ticks(.6); m.since = m.n; }
    return up;
  },
  // "Lean to one side and pull. What comes up helps you." Pick a side and haul; let go and haul again if nothing gives.
  root: h => (s, m) => {
    const seen = late(m, h, { key: s.roots + "." + s.thing.k, busy: s.wait > 0 || s.done > 0 || s.home > 0, d: s.thing.d });
    if (m.key !== seen.key || seen.busy) { m.key = seen.key; m.from = m.n; m.side = m.r() < .5 ? -1 : 1; m.still = 0; return up; }
    m.still = Math.abs(seen.d - m.d) < .02 ? m.still + 1 : 0; m.d = seen.d;
    if (m.still > ticks(2.5)) { m.from = m.n; m.still = 0; return up; }
    const k = m.n - m.from, e = wobble(m, h, 1);
    return k < ticks(.15) ? up : k < ticks(.3) ? at({ x: 235, y: 520 }) : toward(m, { x: 235 + m.side * (80 + e.x), y: 620 + e.y }, 600);
  },
  // "Push the skin down and let go. Be down again when they land." Push where one is marked to land, then
  // slide about until the dotted flight lights a bell, as the picture invites, or give up and let go.
  drum: h => (s, m) => {
    const g = s.k.gravity, seen = late(m, h, { lights: s.press && lights(s), marbles: s.marbles.map(q => ({ air: q.air, falling: q.air && q.vh < 0 && q.h < 230, to: q.x + q.vx * (q.vh + Math.sqrt(q.vh * q.vh + 2 * g * Math.max(0, q.h))) / g })) }), falling = seen.marbles.filter(q => q.falling);
    m.k = (m.k ?? 0) + 1;
    if (m.down) {
      if (seen.marbles.some(q => q.air)) m.k = 0;
      // Down until they have landed and rolled together.
      if (m.k > ticks(.4)) { m.to ??= m.r.in(60, 340); toward(m, { x: m.to, y: m.y }, 130); if (Math.abs(m.at.x - m.to) < 2) m.to = null; }
      if (m.k > ticks(2.5) || m.k > ticks(.6) && seen.lights) { m.down = false; m.k = 0; return up; }
    } else if (falling.length || m.k > ticks(1.6) && !seen.marbles.some(q => q.air)) { const e = miss(m, h); m.down = true; m.k = 0; m.to = null; m.y = 685 + e.y; m.at = { x: clamp((falling.length ? falling[0].to : m.r.in(60, 340)) + e.x, 40, 360), y: m.y }; }
    return m.down ? at(m.at) : up;
  },
  // "Drag a knife across. Lift when every face is happy." Cut through the middle, swing the end about, lift on smiles.
  cake: h => (s, m) => {
    const seen = late(m, h, { phase: s.phase, cuts: s.cuts.length, happy: s.kids.every(k => k.u > 0) });
    if (s.phase !== "cut" || seen.phase !== "cut") { m.k = -ticks(.4 + h.lag); return up; }
    m.k = (m.k ?? -ticks(.4 + h.lag)) + 1;
    if (m.k < 0) return up;
    if (m.k === 0) { m.a = m.r() * TAU; m.e = miss(m, h); m.f = miss(m, h); }
    const t = m.k * STEP, from = near({ x: 200 + Math.cos(m.a) * 170, y: 432 + Math.sin(m.a) * 170 }, m.e), end = m.a + Math.PI + (t > .6 ? Math.sin((t - .6) * 2.5) * .5 : 0);
    if (t > 3 || t > .7 && seen.happy) { m.k = -ticks(.6 + h.lag); return up; }
    const k = Math.min(1, t / .6), to = near({ x: 200 + Math.cos(end) * 170, y: 432 + Math.sin(end) * 170 }, m.f);
    return at({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
  },
  // "Pull honey through the air. Slow is fat, fast is fine." A stroke over whoever has waited longest, slower for bigger ones.
  honey: h => gestures(h, .7, s => s.guests.filter(c => c.state === "wait").map(c => ({ x: c.x, y: c.y, p: c.p, kind: c.kind })), (seen, m) => {
    const c = seen.reduce((a, b) => !a || b.p < a.p ? b : a, null); if (!c) return null;
    const speed = [330, 230, 150, 100][c.kind], long = [70, 80, 100, 130][c.kind], e = miss(m, h), y = clamp(c.y - 170 + e.y, 110, 500);
    return slide({ x: c.x + e.x - long / 2, y }, { x: c.x + e.x + long / 2, y }, long / speed, 0);
  }),
  // "Pull back and let go. Hit a lantern and you can leap again." Aim at the next lantern up; the dotted flight shows the way.
  leap: h => gestures(h, .1, s => ({ x: s.x, y: s.y, ready: s.ready, rising: !s.stuck && s.floor === null && s.vy < 0, things: s.things.filter(t => t.kind === "puff" || t.kind === "shell").map(t => ({ x: t.x, y: t.y })) }), (seen, m, s) => {
    if (!s.ready || seen.rising) return null;
    const q = nearest(seen.things.filter(t => seen.y - t.y > 30 && seen.y - t.y < 430), seen), e = miss(m, h), T = .45;
    const vx = q ? (q.x + e.x - s.x) / T : (s.x < 200 ? 300 : -300), vy = q ? (q.y + e.y - s.y) / T - 1050 * T / 2 : -850;
    return slide({ x: 200, y: 400 }, { x: 200 - vx / 7.4, y: 400 - vy / 7.4 }, .35, .1);
  }),
  // "Swipe through the ball, at a tile." Swipe as the ball arrives, toward any tile.
  rally: h => (s, m) => {
    if (m.go) { const want = m.go(); if (want) return want; m.go = null; }
    const b = s.balls.filter(q => q.vz < 0).sort((a, z) => a.z - z.z)[0]; if (!b) { m.id = null; return up; }
    const id = b.id + ":" + s.rally; if (m.id !== id) { m.id = id; m.seen = s.real; m.late = beat(m, h); m.done = false; }
    if (m.done || s.real - m.seen < h.lag || (b.z - 70) / -b.vz > -m.late) return up;
    m.done = true;
    const k = 620 / (620 + Math.max(0, b.z)), e = miss(m, h), p = near({ x: 200 + b.x * k, y: s.H - 370 + (300 - b.y) * k }, e), t = s.tiles[m.r.int(s.tiles.length)];
    const q = t ? { x: 200 + (t.c - 2) * 72 * .544, y: s.H - 370 + (300 - 150 - t.r * 84) * .544 } : { x: 200, y: 200 }, d = dist(p, q) || 1, dx = (q.x - p.x) / d, dy = Math.min(-.4, (q.y - p.y) / d);
    m.go = slide({ x: p.x - dx * 35, y: p.y - dy * 35 }, { x: p.x + dx * 40, y: p.y + dy * 40 }, .06, 0); return m.go();
  },
  // "Swipe the way the arrow points, as the ring closes." A ring with no arrow gets a tap.
  riposte: h => (s, m) => {
    if (m.go) { const want = m.go(); if (want) return want; m.go = null; }
    const swipe = a => { const p = near({ x: 200, y: 420 }, miss(m, h)); m.go = slide({ x: p.x - Math.cos(a) * 35, y: p.y - Math.sin(a) * 35 }, { x: p.x + Math.cos(a) * 45, y: p.y + Math.sin(a) * 45 }, .06, 0); return m.go(); };
    const seen = late(m, h, { open: s.open > 0, way: s.blows[0]?.way, id: s.blows[0]?.id });
    // The foe stands open: swipe this way and that.
    if (s.open > 0) { if (!seen.open || (m.wait = (m.wait ?? 0) - 1) > 0) return up; m.wait = ticks(.2 + h.lag); m.turn = (m.turn ?? 0) + 2.3; return swipe(m.turn); }
    const b = s.blows[0]; if (!b) return up;
    if (m.id !== b.id) { m.id = b.id; m.late = beat(m, h); m.done = false; }
    if (m.done || s.t < b.at + m.late - .03) return up;
    m.done = true;
    if (b.kind === "thrust") { m.go = slide({ x: 200, y: 420 }, { x: 200, y: 420 }, .05, 0); return m.go(); }
    return swipe((seen.id === b.id ? seen.way : b.way) * TAU / 8);
  },
  // "Fill a row or column to score a poker hand." Put a card in the fullest line. The square under it lights, so it lands where meant.
  flush: h => gestures(h, .6, s => ({ grid: s.grid.map(Boolean), hand: s.hand?.map(Boolean), phase: s.phase }), (seen, m, s) => {
    const top = s.top + 62 + Math.max(0, (s.H - 740) * .5);
    if (s.phase === "pick") { const p = near({ x: 200, y: s.H * .36 + m.r.int(s.offer.length) * 112 }, miss(m, h)); return slide(p, p, .1); }
    if (s.phase !== "play") return null;
    let best = null; for (let k = 0; k < 25; k++) { if (s.grid[k]) continue; const row = Math.floor(k / 5), col = k % 5; let a = 0, b = 0; for (let i = 0; i < 5; i++) { a += seen.grid[row * 5 + i]; b += seen.grid[i * 5 + col]; } const v = Math.max(a, b) + m.r() * .5; if (!best || v > best.v) best = { v, k }; }
    const cards = [0, 1, 2].filter(n => s.hand[n]); if (!best || !cards.length) return null;
    const a = { x: 88 + cards[m.r.int(cards.length)] * 112, y: Math.min(s.H - 92, top + 350 + 92) }, b = { x: 25 + (best.k % 5 + .5) * 70, y: top + (Math.floor(best.k / 5) + .5) * 70 };
    let y = b.y; for (let i = 0; i < 80 && y - Math.min(74, Math.max(0, a.y - y) * .6) < b.y; i++) y++;
    return slide(a, { x: b.x, y }, .5, .2);
  }),
  // "Drag one to aim it. Let go to fire it at the rest." The one closest to the middle, fired at the thick of the others.
  flick: h => gestures(h, .5, s => s.mob.filter(q => !q.fly && q.kind !== "burr" && q.x > 0 && q.x < s.W && q.y > s.top && q.y < s.H).map(q => ({ x: q.x, y: q.y })), (seen, m, s) => {
    const a = nearest(seen, { x: 200, y: s.H * .54 }); if (!a || seen.length < 2) return null;
    const rest = seen.filter(q => q !== a), to = { x: rest.reduce((t, q) => t + q.x, 0) / rest.length, y: rest.reduce((t, q) => t + q.y, 0) / rest.length }, b = nearest(rest, a), aim = dist(to, a) > 50 ? to : b;
    const p = near(a, miss(m, h)), e = miss(m, h), dx = aim.x + e.x - a.x, dy = aim.y + e.y - a.y, d = Math.hypot(dx, dy) || 1;
    return slide(p, { x: p.x + dx / d * 70, y: p.y + dy / d * 70 }, .3, .1);
  }),
  // "Drag to swim. Every loop, you come back." Swim to the nearest pearl.
  echo: h => (s, m) => {
    const seen = late(m, h, { x: s.x, y: s.y, pearls: s.pearls.filter(p => !p.gone).map(p => ({ x: p.x, y: p.y })) }), q = nearest(seen.pearls, seen);
    if (!m.f) { m.f = { x: 200, y: 400 }; return at(m.f); }
    if (q) { const e = wobble(m, h), dx = q.x + e.x - s.tx, dy = q.y + e.y - s.ty, d = Math.hypot(dx, dy), v = Math.min(d, 320 * STEP) / (d || 1); m.f.x += dx * v / 1.3; m.f.y += dy * v / 1.3; }
    return at(m.f);
  },
  // "Hold to dive. Let go to fly." Hold while the ground is falling away, let go on the way up. The hills are seen coming.
  hills: h => (s, m) => {
    if (m.n % ticks(.5) === 0) m.late = beat(m, h);
    const i = x => clamp(x / 10 - s.base, 0, s.ys.length - 2) | 0, x = s.x - s.vx * m.late + wobble(m, h, .5).x;
    return { down: s.ys[i(x + 20)] > s.ys[i(x - 10)], x: 200, y: 500 };
  },
  // "Drag, let go to drop. Match two to merge." Drop it on one the same, or else anywhere.
  merge: h => gestures(h, .5, s => ({ now: s.now, list: s.list.map(c => ({ k: c.k, x: c.x, y: c.y })) }), (seen, m, s) => {
    const same = seen.list.filter(c => c.k === s.now).sort((a, b) => a.y - b.y)[0], x = clamp((same ? same.x : m.r.in(50, 350)) + miss(m, h).x, 40, 360);
    return slide({ x: 200, y: 300 }, { x, y: 300 }, .4, .1);
  }),
  // "Drag blocks in. Fill rows and columns." The first block that fits, into the fullest lines. Its shadow shows the square.
  blocks: h => gestures(h, .6, s => s.grid.map(q => q != null), (seen, m, s) => {
    const top = s.top + 34 + Math.max(0, (s.H - 720) * .5);
    for (let n = 0; n < 3; n++) {
      const piece = s.hand[n]; if (!piece) continue;
      const p = SHAPES[piece.k], wide = Math.max(...p.map(q => q[0])) + 1, tall = Math.max(...p.map(q => q[1])) + 1; let best = null;
      for (let r = 0; r <= 8 - tall; r++) for (let c = 0; c <= 8 - wide; c++) {
        if (p.some(([a, b]) => s.grid[(r + b) * 8 + c + a] != null)) continue;
        let v = m.r(); for (const [a, b] of p) for (let i = 0; i < 8; i++) v += seen[(r + b) * 8 + i] + seen[i * 8 + c + a];
        if (!best || v > best.v) best = { v, c, r };
      }
      if (!best) continue;
      const a = { x: 72 + n * 128, y: Math.min(s.H - 80, top + 360 + 100) }, y0 = top + (best.r + tall / 2) * 45; let y = y0;
      for (let k = 0; k < 160 && y - 60 - clamp((a.y - y) * .25, 0, 60) < y0; k++) y++;
      return slide(a, { x: 20 + (best.c + wide / 2) * 45, y }, .5, .2);
    }
    return null;
  }),
};
// Whether the dotted flight from under the thumb passes through a bell that is still lit.
function lights(s) {
  const p = s.press, g = s.k.gravity, vx = (200 - p.x) * s.k.sling, vh = Math.sqrt(2 * g * (70 + 360 * clamp(p.d, 0, 1)));
  for (let t = 0; t < 2; t += 1 / 30) { const x = p.x + vx * t, h = vh * t - g * t * t / 2 - 112 * p.d; if (s.bells.some(q => q.lit && Math.hypot(x - q.x, h + 11 - q.h) < 28)) return true; }
  return false;
}
// Numbers the games keep to themselves.
const SOCKET = [[128, 282], [272, 282], [200, 356], [92, 412], [308, 412], [200, 476], [124, 532], [276, 532]].map(([x, y]) => ({ x, y }));
const SHAPES = ["1", "11", "111", "1111", "11111", "1/1", "1/1/1", "1/1/1/1", "1/1/1/1/1", "11/11", "111/111", "11/11/11", "111/111/111", "10/11", "01/11", "11/10", "11/01", "100/111", "001/111", "111/100", "111/001", "10/10/11", "01/01/11", "11/10/10", "11/01/01", "010/111", "111/010", "10/11/10", "01/11/01", "110/011", "011/110", "100/100/111", "111/100/100", "001/001/111", "111/001/001"].map(t => t.split("/").flatMap((row, r) => [...row].flatMap((q, c) => q === "1" ? [[c, r]] : [])));

// One match: what it paid, how long it lasted, when the first point came and the longest wait for one.
export function measure(game, who, seed) {
  let score = 0, first = null, last = 0, wait = 0;
  const blind = TRICKS[who] ?? game.tricks?.[who], mine = HANDS[who];
  const how = mine ? { hand: NEWCOMERS[game.id](mine) } : blind ? { hand: blind } : { skill: Number(who) };
  // Somebody who has read one line chooses a card at random. The simulated players choose as they do.
  if (mine || blind) how.pick = (s, ask, r) => r.int(ask.cards.length);
  const { s } = play(game, { seed, seconds: CAP, ...how, each: ({ s }) => { if (s.score > score) { const t = s.tick * STEP; first ??= t; wait = Math.max(wait, t - last); last = t; score = s.score; } } });
  const seconds = s.tick * STEP;
  return { score: Math.round(s.score), seconds, first: first ?? Infinity, wait: Math.max(wait, seconds - last) };
}

if (!isMainThread && workerData === "newcomer") {
  const games = new Map((await load()).map(g => [g.id, g]));
  parentPort.on("message", ({ n, id, who, seed }) => parentPort.postMessage({ n, got: measure(games.get(id), who, seed) }));
} else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = (await load()).filter(g => NEWCOMERS[g.id]), asked = process.argv.slice(2), games = asked.length ? asked.map(id => all.find(g => g.id === id) ?? (() => { throw new Error("No newcomer for " + id + "."); })()) : all;
  const players = ["lost", "newcomer", ".35", ".7", "sharp"], blinds = g => [...Object.keys(TRICKS), ...Object.keys(g.tricks ?? {})];
  const crew = Array.from({ length: availableParallelism() }, () => new Worker(new URL(import.meta.url), { workerData: "newcomer" })), sum = {};
  const runAll = jobs => { let next = 0; return Promise.all(crew.map(w => new Promise((done, fail) => {
    const feed = () => next < jobs.length ? w.postMessage({ n: next, ...jobs[next++] }) : (w.removeAllListeners("message"), w.removeAllListeners("error"), done());
    w.on("message", m => { const j = jobs[m.n]; (sum[j.id + "|" + j.who] ??= [])[j.seed - 9000] = m.got; feed(); }).on("error", fail); feed();
  }))); };
  const jobs = (g, list, from, to) => list.flatMap(who => Array.from({ length: to - from }, (_, i) => ({ id: g.id, who, seed: 9000 + from + i })));
  // Every blind habit plays ten matches, and the three that paid most play the other twenty.
  const often = ["hold on", "do nothing"];
  await runAll(games.flatMap(g => [...jobs(g, [...players, ...often], 0, SEEDS), ...jobs(g, blinds(g).filter(who => !often.includes(who)), 0, SCREEN)]));
  const top = g => blinds(g).map(who => [who, middle(sum[g.id + "|" + who].map(r => r.score))]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0]);
  const best3 = new Map(games.map(g => [g.id, top(g)]));
  await runAll(games.flatMap(g => jobs(g, best3.get(g.id).filter(who => !often.includes(who)), SCREEN, SEEDS)));
  crew.forEach(w => w.terminate());
  const of = (g, who) => Object.fromEntries(["score", "seconds", "first", "wait"].map(k => [k, middle(sum[g.id + "|" + who].map(r => r[k]))]));
  const sec = t => t === Infinity ? "never" : t.toFixed(t < 10 ? 1 : 0) + "s", run = q => q.score + "/" + sec(q.seconds);
  console.log("middle score/seconds over " + SEEDS + " seeds, capped at " + CAP + "s. first and wait are the newcomer's.");
  for (const g of games) {
    const [lost, newcomer, low, high, sharp] = players.map(who => of(g, who)), still = of(g, "hold on"), never = of(g, "do nothing");
    const [name, best] = best3.get(g.id).map(who => [who, of(g, who)]).sort((a, b) => b[1].score - a[1].score)[0];
    const flags = [newcomer.score < best.score * 1.2 && "a:blind pays", newcomer.seconds < 20 && "b:short", newcomer.first > 10 && "c:slow start"].filter(Boolean);
    console.log([g.id.padEnd(8), "lost " + run(lost), "new " + run(newcomer), ".35 " + run(low), ".7 " + run(high), "sharp " + run(sharp), "still " + run(still), "never " + run(never), "blind " + run(best) + " (" + name + ")", "first " + sec(newcomer.first), "wait " + sec(newcomer.wait), flags.join(", ")].join(" | "));
  }
}
