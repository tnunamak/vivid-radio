// Last Light. The whole game, with no drawing, clock or network in it.
// One verb: hold to grab, let go to throw. Mass decides what a grab does.
// The same seed and the same inputs always give the same match.
import { GIFTS, bend } from "./gifts.mjs?v=1";
export const STEP = 1 / 60;
export const RULES = {
  players: 24, radius: 2600,
  start: 60, most: 240, bright: 95, leak: .05, last: 22,
  swim: 330, drag: .55, wall: .0011, top: 980,
  reach: 340, reel: 95, near: 46, heave: 3200, cone: .75,
  burst: 330, burstCost: 4, burstRest: .34, slip: .8, grip: 1.5, tug: 1.2, taut: .42,
  // Swimming flat out is not enough to hurt. Swing, throw or burst on top of speed.
  bite: 400, stone: 1.22, toss: 240, steer: 1.25, spill: .1, guard: .8, steal: .4,
  drain: 6, corals: 130, stones: 60, motes: 330,
  // seconds: wait, then close to this share of the first radius
  tides: [[26, 14, .68], [20, 12, .44], [16, 11, .25], [12, 10, .12], [8, 12, .0]],
  pearls: [34, 82], pearlLight: 70, pearlFeed: 11,
  pods: 30, podsEach: 5, slots: 3,
};

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const size = light => 13 + 1.15 * Math.sqrt(light);
const mass = light => .5 + .105 * Math.sqrt(light);
export const heft = { size, mass };

// The one collision rule. Each side is hurt by the speed the other brought.
export function impact(a, b, nx, ny) {
  const ta = a.vx * nx + a.vy * ny, tb = -(b.vx * nx + b.vy * ny), close = ta + tb;
  if (close <= 0) return null;
  const weight = (x, y) => Math.min(1.7, Math.max(.6, Math.sqrt((x.m === Infinity ? y.m : x.m) / y.m)));
  const pa = Math.max(0, Math.min(close, tb)), pb = Math.max(0, Math.min(close, ta));
  return { close, a: pa > pb * .55 ? pa * weight(b, a) : 0, b: pb > pa * .55 ? pb * weight(a, b) : 0 };
}
// Letting go sends a thing where you point. The swing decides how fast, and
// how far round it can still be turned. The dotted line draws the same answer.
export function thrown(j, b, [ax, ay], R) {
  const s = Math.hypot(b.vx, b.vy), far = Math.hypot(ax, ay);
  if (!far) return [b.vx, b.vy];
  const near = far < 150, x = near ? ax : j.x + ax - b.x, y = near ? ay : j.y + ay - b.y, want = Math.atan2(y, x);
  const from = s > 60 ? Math.atan2(b.vy, b.vx) : want, off = Math.atan2(Math.sin(want - from), Math.cos(want - from));
  const to = from + Math.max(-R.steer, Math.min(R.steer, off)), speed = Math.max(s, R.toss);
  return [Math.cos(to) * speed, Math.sin(to) * speed];
}
export const loss = (push, R) => push < R.bite ? 0 : (push - R.bite) * R.spill + 5;

export function createMatch({ seed = 1, rules: change = {}, players, gifts = [] } = {}) {
  const R = { ...RULES, ...change };
  if (players) R.players = players;
  const rnd = random(seed);
  const jellies = [], bodies = [], motes = [], events = [];
  let id = 0, time = 0, alive = R.players, winner = null;
  const tide = { x: 0, y: 0, r: R.radius, from: null, to: null, stage: -1, phase: "wait", left: 0 };

  const disc = (r, inner = 0) => {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(inner * inner + rnd() * (r * r - inner * inner));
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  function place(r, gap, tries = 30) {
    let best = null, room = -1;
    for (let i = 0; i < tries; i++) {
      const [x, y] = disc(r);
      let free = Infinity;
      for (const b of bodies) free = Math.min(free, Math.hypot(b.x - x, b.y - y) - b.r);
      if (free > room) { room = free; best = [x, y]; }
      if (free > gap) break;
    }
    return best;
  }
  function body(kind, x, y, r, m) {
    const b = { id: id++, kind, x, y, vx: 0, vy: 0, r, m, w: m === Infinity ? 0 : 1 / m, gone: false,
      by: -1, byUntil: 0 };
    bodies.push(b);
    return b;
  }
  // Everyone starts on a wide ring, equally far from the middle and each other,
  // with a coral to swing on and a stone to throw already in reach.
  const seats = Array.from({ length: R.players }, (_, i) => {
    const a = (i + .5) / R.players * Math.PI * 2, d = R.radius * (.8 - .24 * (i % 2));
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, a };
  });
  for (const s of seats) {
    const turn = s.a + (rnd() < .5 ? 1 : -1) * (1.7 + rnd() * .5);
    s.stone = [s.x + Math.cos(turn) * 165, s.y + Math.sin(turn) * 165];
    body("coral", s.x - Math.cos(turn) * 200, s.y - Math.sin(turn) * 200, 30 + rnd() * 14, Infinity).look = rnd();
  }
  // Open water round each seat, so nobody is hemmed in at the start.
  for (const s of seats) s.keep = body("seat", s.x, s.y, 120, 1);
  for (let i = R.players; i < R.corals; i++) {
    const r = 24 + rnd() * rnd() * 46, [x, y] = place(R.radius * .98, 120);
    body("coral", x, y, r, Infinity).look = rnd();
  }
  for (const s of seats) bodies.splice(bodies.indexOf(s.keep), 1);
  // Coral never moves, so each patch of sea remembers the coral that can touch it.
  const reef = new Map(), cell = v => Math.floor(v / 160) + 2048;
  for (const c of bodies) {
    const far = c.r + size(R.most) + 8;
    for (let x = cell(c.x - far); x <= cell(c.x + far); x++) for (let y = cell(c.y - far); y <= cell(c.y + far); y++) {
      const key = x * 4096 + y; if (!reef.has(key)) reef.set(key, []); reef.get(key).push(c);
    }
  }
  for (let i = 0; i < R.stones; i++) {
    const r = i < R.players ? 19 : 15 + rnd() * 13, [x, y] = seats[i]?.stone || place(R.radius * .92, 50);
    body("stone", x, y, r, (r / 20) ** 2 * 1.5).look = rnd();
  }
  for (let i = 0; i < R.players; i++) {
    const j = body("jelly", seats[i].x, seats[i].y, size(R.start), mass(R.start));
    Object.assign(j, { slot: i, light: R.start, aim: [0, 0], hold: false, line: null, rest: 0, burstAt: -9,
      slipUntil: 0, guardUntil: 0, shed: 0, place: 0, outs: 0, held: false, latchedAt: 0, dealt: 0, out: false, dark: 0,
      gifts: [...(gifts[i] || [])], k: null, letGoAt: -9, best: 0 });
    j.k = bend(j.gifts); weigh(j); jellies.push(j);
  }
  for (let i = 0; i < R.motes; i++) mote(...disc(R.radius * .96), 0, 0, 2);
  function mote(x, y, vx, vy, light, wait = 0) {
    motes.push({ x, y, vx, vy, light, at: time + wait, id: id++ });
  }
  // A bag deals every gift once before any repeats, so a match is never all one thing.
  let bag = [];
  function pod(x, y, gift) {
    if (!gift) {
      if (!bag.length) { bag = Object.keys(GIFTS); for (let i = bag.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [bag[i], bag[k]] = [bag[k], bag[i]]; } }
      gift = bag.pop();
    }
    const b = body("pod", x, y, 15, .35);
    b.gift = gift; b.at = time + .7;
    return b;
  }
  for (let i = 0; i < R.pods; i++) pod(...place(R.radius * .9, 90));
  function take(j, b) {
    if (b.gone || b.at > time || j.gifts.includes(b.gift)) return;
    b.gone = true;
    for (const l of jellies) if (l.line === b) letGo(l, "taken");
    j.gifts.push(b.gift);
    // A fourth gift pushes the oldest one back into the sea.
    if (j.gifts.length > R.slots) drop(j, j.gifts.shift());
    j.k = bend(j.gifts); weigh(j);
    say("gift", { slot: j.slot, gift: b.gift, x: b.x, y: b.y });
  }
  function drop(j, gift) {
    const a = rnd() * Math.PI * 2, b = pod(j.x + Math.cos(a) * 30, j.y + Math.sin(a) * 30, gift);
    b.vx = j.vx * .3 + Math.cos(a) * 190; b.vy = j.vy * .3 + Math.sin(a) * 190; b.at = time + 1.1;
  }
  const say = (kind, detail) => events.push({ kind, time, ...detail });

  function weigh(j) { j.r = size(j.light); j.m = mass(j.light) * j.k.mass; j.w = 1 / j.m; }

  // The same function lights up the thing a press would grab, so the choice
  // is always visible before it is made.
  function target(j) {
    const [ax, ay] = j.aim, far = Math.hypot(ax, ay);
    if (!far) return null;
    const ux = ax / far, uy = ay / far, reach = R.reach * j.k.reach, d = Math.min(far, reach);
    let best = null, score = Infinity;
    for (const b of bodies) {
      if (b === j || b.gone || b.slipUntil > time) continue;
      const dx = b.x - j.x, dy = b.y - j.y, gap = Math.hypot(dx, dy);
      if (gap - b.r > reach || gap < 1 || (b.kind === "pod" && j.gifts.includes(b.gift))) continue;
      const turn = Math.acos(Math.max(-1, Math.min(1, (dx * ux + dy * uy) / gap)));
      if (turn > R.cone + b.r / gap) continue;
      const s = Math.max(0, Math.hypot(dx - ux * d, dy - uy * d) - b.r) + turn * 90;
      if (s < score) { score = s; best = b; }
    }
    return best;
  }
  function letGo(j, why) {
    const b = j.line;
    if (!b) return;
    j.line = null; j.letGoAt = time;
    if (b.kind !== "coral") { b.by = j.slot; b.byUntil = time + 2.5; b.split = j.k.splinter && b.kind === "stone"; }
    if (why === "chose" && (b.kind === "stone" || b.kind === "jelly")) [b.vx, b.vy] = thrown(j, b, j.aim, R);
    if (j.k.whip && why === "chose") {
      const on = b.kind === "coral" ? j : b, s = Math.hypot(on.vx, on.vy);
      if (s > 160) { on.vx *= j.k.whip; on.vy *= j.k.whip; }
    }
    say("release", { slot: j.slot, target: b.id, on: b.kind, why, speed: Math.hypot(b.vx, b.vy) });
  }
  function burst(j) {
    const [ax, ay] = j.aim, d = Math.hypot(ax, ay);
    const free = j.k.flow && time - j.letGoAt < j.k.flow, cost = free ? 0 : R.burstCost * j.k.burstCost;
    if (!d || time - j.burstAt < R.burstRest || j.light <= cost + 1) return;
    j.light -= cost; j.burstAt = time; if (free) j.letGoAt = -9; weigh(j);
    j.vx += ax / d * R.burst * j.k.burst; j.vy += ay / d * R.burst * j.k.burst;
    if (j.k.backwash) for (const b of bodies) {
      const dx = b.x - j.x, dy = b.y - j.y, g = Math.hypot(dx, dy);
      if (b === j || b.gone || !b.w || g > 190 || !g || (dx * ax + dy * ay) / (g * d) > -.25) continue;
      const p = j.k.backwash * (1 - g / 260) * Math.min(1.3, b.w);
      b.vx += dx / g * p; b.vy += dy / g * p; b.by = j.slot; b.byUntil = time + 2;
    }
    // A burst also slips any line that holds you.
    for (const k of jellies) if (k.line === j) { letGo(k, "slipped"); j.slipUntil = time + R.slip; }
    if (cost) for (let i = 0; i < 3; i++) mote(j.x - ax / d * j.r, j.y - ay / d * j.r, -ax / d * 90 + (rnd() - .5) * 120, -ay / d * 90 + (rnd() - .5) * 120, R.burstCost / 6, .5);
    say("burst", { slot: j.slot });
  }
  function scatter(j, light, vx, vy) {
    const n = Math.max(3, Math.min(26, Math.round(light / 3.2)));
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, s = 60 + rnd() * 230;
      mote(j.x, j.y, vx * .35 + Math.cos(a) * s, vy * .35 + Math.sin(a) * s, light / n, .3);
    }
  }
  function out(j, by, how) {
    if (j.out) return;
    if (j.k.ember) {
      j.light = j.k.ember; j.gifts = j.gifts.filter(g => g !== "ember"); j.k = bend(j.gifts); weigh(j);
      j.guardUntil = time + 1.6; for (const k of jellies) if (k.line === j) letGo(k, "slipped");
      return say("ember", { slot: j.slot, x: j.x, y: j.y });
    }
    letGo(j, "out");
    for (const g of j.gifts) drop(j, g);
    for (const k of jellies) if (k.line === j) letGo(k, "out");
    j.out = j.gone = true; j.place = alive--; j.outAt = time;
    if (by >= 0 && by !== j.slot) jellies[by].outs++;
    say("out", { slot: j.slot, by, how, place: j.place, x: j.x, y: j.y });
    if (alive === 1) {
      winner = jellies.find(k => !k.out); winner.place = 1;
      say("win", { slot: winner.slot });
    }
  }
  // A thrown jelly is its thrower's weapon until it recovers.
  function blame(b) { return b.byUntil > time ? b.by : b.kind === "jelly" ? b.slot : -1; }
  function hurt(j, from, push, nx, ny) {
    // push: the closing speed the other body brought, scaled by its weight.
    if (push < R.bite || j.guardUntil > time) return 0;
    let lost = loss(push, R) * j.k.frail;
    // A hit never puts out a bright jelly. It leaves a last flicker to escape with.
    if (j.light > R.last) lost = Math.min(lost, j.light - 5);
    const by = from.kind === "coral" ? j.by : blame(from) === j.slot && from.kind === "jelly" ? from.slot : blame(from);
    j.guardUntil = time + R.guard;
    if (by >= 0 && by !== j.slot) jellies[by].dealt += Math.min(lost, j.light);
    if (j.line) letGo(j, "hit");
    say("hit", { slot: j.slot, by, lost, push, with: from.kind, x: j.x + nx * j.r, y: j.y + ny * j.r });
    // Whoever landed it drinks a share at once. The rest is anyone's.
    const spilled = Math.min(lost, j.light) * .92, thief = by >= 0 && by !== j.slot && !jellies[by].out ? jellies[by] : null;
    if (thief) { thief.light = Math.min(R.most, thief.light + spilled * R.steal); weigh(thief); say("steal", { slot: by, from: j.slot, light: spilled * R.steal }); }
    scatter(j, spilled * (thief ? 1 - R.steal : 1), j.vx, j.vy);
    if (from.split) splinter(from);
    if (lost >= j.light) { j.light = 0; out(j, by, from.kind); } else { j.light -= lost; weigh(j); }
    return lost;
  }
  // The pieces fly on in a fan. They sink out of play after a few seconds.
  function splinter(b) {
    b.split = false;
    for (const side of [-1, 1]) {
      const c = Math.cos(side * .5), s = Math.sin(side * .5), n = body("stone", b.x, b.y, b.r * .62, b.m * .45);
      n.vx = (b.vx * c - b.vy * s) * 1.1; n.vy = (b.vx * s + b.vy * c) * 1.1; n.x += n.vx * .03; n.y += n.vy * .03;
      n.by = b.by; n.byUntil = time + 2; n.look = b.look; n.sinks = time + 5;
    }
    say("splinter", { x: b.x, y: b.y });
  }
  function collide(a, b) {
    if (a.kind === "pod" || b.kind === "pod") {
      const p = a.kind === "pod" ? a : b, j = p === a ? b : a;
      if (j.kind === "jelly") take(j, p);
      if (j.kind !== "coral" || p.gone) return;
    }
    const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy), low = a.r + b.r;
    if (gap >= low || !gap) return;
    const nx = dx / gap, ny = dy / gap, w = a.w + b.w;
    if (!w) return;
    const fix = (low - gap) / w;
    a.x -= nx * fix * a.w; a.y -= ny * fix * a.w; b.x += nx * fix * b.w; b.y += ny * fix * b.w;
    const met = impact(a, b, nx, ny);
    if (!met) return;
    const { close } = met, e = a.kind === "coral" || b.kind === "coral" ? .82 : .62, p = (1 + e) * close / w;
    a.vx -= nx * p * a.w; a.vy -= ny * p * a.w; b.vx += nx * p * b.w; b.vy += ny * p * b.w;
    if (close > 90) say("knock", { a: a.id, b: b.id, x: a.x + nx * a.r, y: a.y + ny * a.r, close });
    // Your own speed never hurts you, unless somebody threw you: then coral does.
    const flung = (x, y) => x.kind === "jelly" && y.kind === "coral" && x.byUntil > time && x.by !== x.slot;
    if (flung(a, b)) return hurt(a, b, close * .9, nx, ny);
    if (flung(b, a)) return hurt(b, a, close * .9, -nx, -ny);
    // Stones are hard: they hurt at speeds a soft bell would not.
    if (a.kind === "jelly" && !(a.line === b && b.kind !== "jelly")) hurt(a, b, met.a * (b.kind === "stone" ? R.stone : 1), nx, ny);
    if (b.kind === "jelly" && !(b.line === a && a.kind !== "jelly")) hurt(b, a, met.b * (a.kind === "stone" ? R.stone : 1), -nx, -ny);
  }
  function pull(j) {
    const b = j.line;
    if (!b) return;
    if (b.gone) return letGo(j, "gone");
    const dx = b.x - j.x, dy = b.y - j.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (d > R.reach * j.k.reach * 1.6) return letGo(j, "snapped");
    // A rival can only be held long enough to throw.
    if (b.kind === "jelly" && time - j.latchedAt > R.grip * j.k.grip) return letGo(j, "tired");
    // Two lines on one stone cannot last either. It slips free of both.
    if (b.kind === "stone" || b.kind === "pod") {
      if (jellies.some(k => k !== j && k.line === b)) {
        b.tugged = (b.tugged || 0) + STEP / 2;
        if (b.tugged > R.tug) { b.tugged = 0; b.slipUntil = time + R.slip; for (const k of jellies) if (k.line === b) letGo(k, "slipped"); return; }
      } else b.tugged = 0;
    }
    if (b.kind === "jelly") {
      if (j.k.leech && b.light > 6) { const f = j.k.leech * STEP; b.light -= f; j.light = Math.min(R.most, j.light + f); weigh(b); weigh(j); }
      if (b.k.barbs && j.light > 6) { j.light -= b.k.barbs * STEP; weigh(j); }
    }
    // Reeling gives speed only until the line is short. Another swing needs another grab.
    const low = Math.max(R.near + b.r, j.reeled * R.taut), reel = j.rest > low ? R.reel * j.k.reel * (b.kind === "pod" ? 4 : 1) : 0;
    j.rest = Math.max(low, j.rest - reel * STEP);
    if (b.w) {
      // Heave what you hold towards where you point. It pushes back on you.
      const [ax, ay] = j.aim, l = Math.hypot(ax, ay);
      if (l) {
        const side = ax / l * -ny + ay / l * nx, f = b.kind === "pod" ? 0 : R.heave * j.k.heave * Math.sqrt(j.m) * side * STEP;
        b.vx += -ny * f * b.w; b.vy += nx * f * b.w;
        j.vx -= -ny * f * j.w * .55; j.vy -= nx * f * j.w * .55;
      }
    }
    if (d <= j.rest) return;
    const w = j.w + b.w, over = (d - j.rest) / w * .5;
    j.x += nx * over * j.w; j.y += ny * over * j.w; b.x -= nx * over * b.w; b.y -= ny * over * b.w;
    const apart = (b.vx - j.vx) * nx + (b.vy - j.vy) * ny + reel;
    if (apart > 0) {
      const p = apart / w;
      j.vx += nx * p * j.w; j.vy += ny * p * j.w; b.vx -= nx * p * b.w; b.vy -= ny * p * b.w;
    }
  }
  function tides() {
    if (tide.stage < 0 || (tide.phase === "close" && tide.left <= 0)) {
      tide.stage++;
      const next = R.tides[tide.stage];
      if (!next) { tide.phase = "done"; tide.left = Infinity; return; }
      const r = R.radius * next[2], room = Math.max(0, tide.r - r) * .8, [ox, oy] = disc(room);
      tide.to = { x: tide.x + ox, y: tide.y + oy, r };
      tide.from = { x: tide.x, y: tide.y, r: tide.r };
      tide.phase = "wait"; tide.left = next[0];
      if (tide.stage && tide.to.r > 0) for (let i = 0; i < R.podsEach; i++) { const [px, py] = disc(tide.to.r * .85); pod(tide.to.x + px, tide.to.y + py); }
      say("tide", { stage: tide.stage, ...tide.to });
    } else if (tide.phase === "wait" && tide.left <= 0) {
      tide.phase = "close"; tide.left = R.tides[tide.stage][1]; say("closing", { stage: tide.stage });
    }
    tide.left -= STEP;
    if (tide.phase === "close") {
      const t = 1 - Math.max(0, tide.left) / R.tides[tide.stage][1], { from, to } = tide;
      tide.x = from.x + (to.x - from.x) * t; tide.y = from.y + (to.y - from.y) * t; tide.r = from.r + (to.r - from.r) * t;
    }
  }
  let pearls = 0, tick = 0;
  // inputs[slot] = {x, y, hold, burst}: x and y point from the jelly.
  function step(inputs) {
    events.length = 0;
    if (winner) { time += STEP; return events; }
    time += STEP; tick++; tides();
    if (pearls < R.pearls.length && time >= R.pearls[pearls]) {
      pearls++;
      const [ox, oy] = disc(tide.to.r * .6), b = body("pearl", tide.to.x + ox, tide.to.y + oy, 21, 2.1);
      b.light = R.pearlLight; say("pearl", { x: b.x, y: b.y });
    }
    for (const j of jellies) {
      if (j.out) continue;
      const input = inputs[j.slot];
      if (input) {
        j.aim[0] = input.x; j.aim[1] = input.y;
        if (input.hold && !j.hold) {
          const b = target(j);
          if (b) {
            j.line = b; j.rest = j.reeled = Math.hypot(b.x - j.x, b.y - j.y); j.latchedAt = time;
            say("grab", { slot: j.slot, target: b.id, on: b.kind });
          } else say("miss", { slot: j.slot });
        }
        if (!input.hold && j.hold) letGo(j, "chose");
        j.hold = !!input.hold;
        if (input.burst) burst(j);
      }
      const [ax, ay] = j.aim, d = Math.hypot(ax, ay), lazy = Math.min(1, d / 60);
      if (d) { const f = R.swim * j.k.swim * lazy * STEP / Math.sqrt(j.m); j.vx += ax / d * f; j.vy += ay / d * f; }
      if (Math.hypot(j.x - tide.x, j.y - tide.y) > tide.r) {
        j.dark += STEP; j.light -= R.drain * (1 + tide.stage * .45) * STEP;
        if (j.light <= 0) { j.light = 0; out(j, j.byUntil > time ? j.by : -1, "dark"); if (winner) return events; continue; }
        weigh(j);
      } else j.dark = 0;
      // Too much light leaks out behind you, for anyone to follow and eat.
      if (j.light > R.bright) {
        const lost = (j.light - R.bright) * R.leak * STEP;
        j.light -= lost; j.shed += lost; weigh(j);
        if (j.shed > 2) { j.shed -= 2; mote(j.x, j.y, 0, 0, 2, 1.2); }
      }
    }
    for (const j of jellies) if (!j.out) pull(j);
    for (const b of bodies) {
      if (b.gone || !b.w) continue;
      const s = Math.hypot(b.vx, b.vy), k = Math.max(0, 1 - (R.drag + s * R.wall) * STEP), cap = s > R.top ? R.top / s : 1;
      b.vx *= k * cap; b.vy *= k * cap; b.x += b.vx * STEP; b.y += b.vy * STEP;
      if (b.sinks && b.sinks < time) { b.gone = true; for (const j of jellies) if (j.line === b) letGo(j, "gone"); continue; }
      if (b.kind === "pearl") {
        const holders = jellies.filter(j => j.line === b);
        for (const j of holders) {
          const fed = Math.min(b.light, R.pearlFeed * STEP / holders.length);
          b.light -= fed; j.light = Math.min(R.most, j.light + fed); weigh(j);
        }
        if (b.light <= .01) { b.gone = true; say("drained", { x: b.x, y: b.y }); }
      }
    }
    const touch = (a, b) => {
      const low = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y;
      if (dx < low && dx > -low && dy < low && dy > -low) collide(a, b);
    };
    const loose = bodies.filter(b => b.w && !b.gone);
    for (let i = 0; i < loose.length; i++) {
      const a = loose[i];
      for (const c of reef.get(cell(a.x) * 4096 + cell(a.y)) || []) { if (a.gone) break; touch(a, c); }
      for (let k = i + 1; k < loose.length && !a.gone; k++) if (!loose[k].gone) touch(a, loose[k]);
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      if (m.vx || m.vy) { m.x += m.vx * STEP; m.y += m.vy * STEP; m.vx *= .965; m.vy *= .965; if (Math.abs(m.vx) + Math.abs(m.vy) < 2) m.vx = m.vy = 0; }
      // Resting motes are looked at every third step. Moving ones always.
      if (m.at > time || (!m.vx && !m.vy && (m.id + tick) % 3)) continue;
      for (const j of jellies) {
        const dx = j.x - m.x;
        const wide = j.k.lantern ? 175 : 90;
        if (dx > wide || dx < -wide || j.out) continue;
        const dy = j.y - m.y, d = dx * dx + dy * dy, near = j.r + 46 * (j.k.lantern || 1);
        if (d > near * near) continue;
        if (d < (j.r + 7) ** 2) {
          j.light = Math.min(R.most, j.light + m.light); weigh(j);
          say("eat", { slot: j.slot, light: m.light, x: m.x, y: m.y });
          motes[i] = motes[motes.length - 1]; motes.pop(); break;
        }
        const g = Math.sqrt(d); m.vx += dx / g * 26; m.vy += dy / g * 26; break;
      }
    }
    return events;
  }
  return { R, bodies, jellies, motes, tide, step, target,
    get time() { return time; }, get alive() { return alive; }, get winner() { return winner; } };
}
