// A clumsy person for each game against somebody: sees late, is slow, aims badly, but looks. The
// hands that never look are in kit/thoughtless.mjs. Both play a whole race here: run(setting, seed,
// blind) is true when the player wins it. With blind, a finger f(n), nobody looks. No page loads this.
//
//   node play/clumsy.mjs GAME SETTING RACES   how often the clumsy hand and the best blind one win
import { pathToFileURL } from "node:url";
import { STEP, TAU, clamp, dist, random } from "./kit/run.mjs";
import { THOUGHTLESS, hand } from "./kit/thoughtless.mjs";
import { createHand } from "./heart/river/hands.mjs";
import * as river from "./heart/river/match.mjs";
import * as memory from "./heart/river/remembers.mjs";
import * as water from "./heart/river/rules.mjs";
import * as breath from "./next/by-a-breath/rules.mjs";
import * as cross from "./next/double-cross/rules.mjs";
import * as splash from "./next/second-splash/rules.mjs";
import { HANDS, race } from "./next/second-splash/fair.mjs";
import { onLeft } from "./next/take-me-with-you/meeting.mjs";
import * as moon from "./next/take-me-with-you/rules.mjs";

const bell = dice => Math.sqrt(-2 * Math.log(1 - dice() * .9999)) * Math.cos(TAU * dice());
// Finger places as the page writes them down: [letter, x, y].
function touches(f) {
  let on = null;
  return n => {
    const q = f(n), was = on;
    on = q;
    if (!q) return was ? [["u", was.x, was.y]] : [];
    return !was ? [["d", q.x, q.y]] : was.x === q.x && was.y === q.y ? [] : [["m", q.x, q.y]];
  };
}

// The match in the sea. It swims as the game's own greedy swimmer, seen a third of a second late,
// and lets go about half a second after every strike it notices, whether or not the strike is a bluff.
function swimmer(seed) {
  const LATE = 40, swims = createHand("greedy", seed, 0, { late: LATE }), dice = random(seed + 5), was = [-1, -1, -1];
  const open = { down: false, dx: 0, dy: 0, strike: false };
  let at = -1, off = 0;
  return s => {
    const does = swims(s);
    let began = -1;
    for (const i of [1, 2]) { const now = s.players[i].strike; if (now >= 0 && was[i] < 0) began = s.tick - now; was[i] = now; }
    if (off > 0) { off--; return open; }
    if (s.heart.tower !== 0) { at = -1; return does; }
    if (began >= 0 && at < 0) at = Math.max(began + LATE, began + (.48 + .15 * bell(dice)) * water.HZ);
    if (at < 0 || s.tick < at) return does;
    at = -1; off = Math.round((.14 + .08 * dice()) * water.HZ);
    return open;
  };
}
// Strikes at whoever has the heart as soon as it is in reach, at any stake, and pulls straight back
// before the leap, always. It aims well and reads the rivals' signs while it holds the heart, but what
// it does when it has none it never decides. Without feints it means every one of these strikes.
export function bluffer(seed, feints = true) {
  const { HZ, W } = water, LATE = 32, MOVE = .06, dice = random(seed), past = [], from = [0, 0, 0], was = [-1, -1, -1], out = { down: false, dx: 0, dy: 0, strike: false };
  let off = 0, drift = 0, act = null, side = dice() < .5 ? -1 : 1, back = 0;
  const go = (x, y, strike = false) => { x += drift * Math.abs(y); y += drift * Math.abs(x); const d = Math.hypot(x, y) || 1; return Object.assign(out, { down: true, dx: x / d, dy: y / d, strike }); };
  const open = () => Object.assign(out, { down: false, dx: 0, dy: 0, strike: false });
  // How sure it reads a sign grows with the time it had for it.
  function sees(s, i) {
    const at = s.tick + (s.k.coil + .15 + .05 * bell(dice)) * HZ, had = (at - from[i] - LATE) / HZ - MOVE, G = memory.GROWS;
    const sum = had <= 0 ? 0 : had < G ? had * had / 2 / G : G / 2 + had - G, right = dice() < (s.memory ? .5 + .42 * (1 - Math.exp(-sum / .025)) : 1);
    return { at, end: s.tick + (s.k.coil + .5) * HZ, holds: right === !!s.players[i].drop };
  }
  return s => {
    const heart = s.heart, me = s.players[0];
    past.push({ t: s.tick, heart: { ...heart }, all: s.players.map(p => ({ ...p })) }); if (past.length > LATE + 1) past.shift();
    const old = past[0], late = (s.tick - old.t) / HZ, on = p => ({ x: p.x + p.vx * late, y: p.y + p.vy * late }), at = on(old.heart), fish = old.all.map((p, i) => i ? on(p) : me), by = old.heart.tower;
    if (s.tick % 30 === 0) drift = .12 * (dice() * 2 - 1);
    for (const i of [1, 2]) {
      const now = s.players[i].strike;
      if (now < 0 && !(s.memory && s.memory.tells(i))) from[i] = 0; else from[i] ||= s.tick;
      if (now >= 0 && was[i] < 0 && heart.tower === 0 && !act) act = sees(s, i);
      was[i] = now;
    }
    if (off > 0) { off--; return open(); }
    if (heart.tower === 0) {
      if (act && !act.holds && s.tick >= act.at) { act = null; off = Math.round((.14 + .08 * dice()) * HZ); return open(); }
      if (act && s.tick > act.end) act = null;
      let x = (water.current(s, me.y - 60) - me.x) * 1.2, y = me.y > 300 ? -60 : me.y < 220 ? 40 : -10;
      for (const p of fish.slice(1)) { const d = dist(me, p) || 1; if (d < 130) { x += (me.x - p.x) / d * (130 - d) * .6; y += (me.y - p.y) / d * (130 - d) * .6; } }
      return go(x, y);
    }
    act = null;
    if (back && me.strike >= back) { back = 0; return go(me.x - me.ax, me.y - me.ay, true); }
    if (by === 0 || by > 0 && me.strike >= 0) return go(me.vx, me.vy);
    if (by < 0 && old.heart.by !== 0) return go(at.x + old.heart.vx * .15 - me.x, at.y + old.heart.vy * .15 - me.y);
    // Beside the line between the rival and its heart, on the side where the other one is not.
    const rival = by < 0 ? at : fish[by], other = fish[by === 1 ? 2 : 1], mx = (rival.x + at.x) / 2, my = (rival.y + at.y) / 2, inside = x => x > 20 && x < W - 20;
    if (!inside(mx + side * 150) || by > 0 && Math.sign(other.x - mx) === side && Math.abs(other.x - mx) > Math.abs(me.x - mx) && inside(mx - side * 150)) side = -side;
    if (by > 0 && !me.tumble && !me.tired && me.strike < 0) {
      const u = water.across(rival.y, at.y), x = rival.x + u * (at.x - rival.x) - me.x, y = rival.y + u * (at.y - rival.y) - me.y;
      if (dice() < 3 / HZ && Math.hypot(x, y) <= s.k.reach) { const pull = Math.round(s.k.coil * HZ * (.65 + .3 * dice())); back = feints ? pull : 0; return go(x, y, true); }
    }
    const high = Math.sign(other.x - mx) === Math.sign(me.x - mx) ? me.y > other.y ? 80 : -80 : 20;
    return go(mx + side * 150 - me.x, clamp(my + high, 80, 540) - me.y);
  };
}
// How many rings the player has more than the better of the two rivals at the end. rules: older ones, of a match with a memory.
export function ahead(evening, seed, blind, player = swimmer, rules) {
  const s = river.start(seed * 7919 + 13, { evening, ...memory.intoTune(evening >= memory.FROM ? memory.START : null, rules) });
  const beat = Math.round((.5 + seed % 5 * .07) * water.HZ), end = 108 * water.HZ, f = blind && touches(blind), me = blind || player(seed * 3 + 1);
  for (let t = 1; t <= end; t++) {
    const pulse = t % beat === 0, opens = t === end ? -6000 : t % 2880 === 0 ? -5000 : 0;
    if (f) river.step(s, [...f(t - 1), ...pulse ? [["w", 0, 0]] : [], ...opens ? [["w", opens, 60]] : []]);
    else water.step(s, [me(s), s.hands[0](s), s.hands[1](s)], { beat: pulse, opening: opens ? .6 : null });
  }
  const [a, b, c] = [0, 1, 2].map(i => s.flowers[i] + s.rings[i] - water.loose(s, i));
  return a - Math.max(b, c);
}
const match = (...all) => ahead(...all) >= 0;

// Double Cross. Draws a loop round the school that pays best for the way, slowly and with a shake.
function looper(seed) {
  const { N } = cross, PACE = 115, LATE = 48, SHAKE = 16, dice = random(seed * 7919 + 13), seen = [], shake = () => (dice() - .5) * 2 * SHAKE;
  const inside = p => ({ x: clamp(p.x, N.left, N.right), y: clamp(p.y, N.top, N.bottom) });
  function school(old) {
    let best = null;
    for (const f of old.fish) for (const lap of [38, 53, 70, 84]) {
      const near = old.fish.filter(q => dist(f, q) <= lap - 6), mean = k => near.reduce((sum, q) => sum + q[k], 0) / near.length;
      const c = { x: clamp(mean("x"), N.left + lap, N.right - lap), y: clamp(mean("y"), N.top + lap, N.bottom - lap) };
      const n = old.fish.filter(q => dist(c, q) <= lap - 4 - SHAKE * .4).length, worth = n / (Math.max(20, dist(old.needles[0], c) - lap) + TAU * lap + 25);
      if (n && (!best || worth > best.worth)) best = { ...c, lap, worth };
    }
    return best;
  }
  function around(from, c) {
    const a = Math.atan2(from.y - c.y, from.x - c.x), outside = dist(from, c) > c.lap, way = dice() < .5 ? 1 : -1;
    const at = (angle, far) => inside({ x: c.x + Math.cos(angle) * far + shake(), y: c.y + Math.sin(angle) * far + shake() });
    const steps = Array.from({ length: 15 }, (_, i) => at(a + way * TAU * (i + 1) / 16, c.lap));
    return [at(a, c.lap + (outside ? -8 : 8)), ...steps, at(a + way * TAU / 16, c.lap + (outside ? 25 : -25))];
  }
  let route = [], aim = null, finger = null;
  return s => {
    if (s.tick % 6 === 0) seen.push(cross.view(s));
    const old = seen[0]?.tick + LATE <= s.tick ? seen.shift() : null;
    if (!finger) { finger = { down: true, x: 200, y: 380 }; aim = { x: s.needles[0].x, y: s.needles[0].y }; return finger; }
    if (old && !route.length) { const c = school(old); if (c) route = around(aim, c); }
    if (route.length) {
      const far = dist(aim, route[0]), part = Math.min(1, PACE * STEP / (far || 1)), dx = (route[0].x - aim.x) * part, dy = (route[0].y - aim.y) * part;
      aim = { x: aim.x + dx, y: aim.y + dy }; finger = { down: true, x: finger.x + dx / N.gain, y: finger.y + dy / N.gain };
      if (part === 1) route.shift();
    }
    return finger;
  };
}

// Take Me With You. Takes the hand that leads highest, pulls down against its own drift, and lets go
// a little early or late. Three times in ten it misses that the pair already leads to the moon.
function climber(seed) {
  const LATE = 50, AIM = 22, TIME = 16, BLIND = .3, { wrap } = moon, dice = random(seed * 13 + 5), seen = [];
  let finger = null, stage = "", at = 0, next = 0, first = true, lift = 0, dx = 0, dy = 0, from = 0;
  const down = (x = 200) => { finger = { x, y: 400 }; stage = "reach"; return [["d", x, 400]]; }, up = () => { const e = [["u", finger.x, finger.y]]; finger = null; next = at + 10; return e; };
  function look(s) {
    const me = s.bodies[0], offered = id => { if (id == null) return null; const b = s.bodies[id], c = moon.course(s, b); return { war: moon.duel(s, id) || s.contest?.id === id || s.contest?.by === id, left: onLeft(s, b), worth: (c === "moon" ? 100 : c === "rise" ? 20 : 0) + b.vy + b.y - me.y }; };
    const g = s.grip, b = g && s.bodies[g.id];
    return { grip: g && { moon: moon.course(s, b) === "moon", loaded: g.loaded, rise: b.vy - me.vy, y: b.y - me.y }, hands: [offered(s.focus), offered(s.other)].filter(Boolean), chosen: s.focus != null, vx: me.vx, drift: wrap(s.moon - me.x) };
  }
  return s => {
    seen.push(look(s)); if (seen.length > LATE + 1) seen.shift();
    const old = seen[0], t = s.tick, waited = t - at;
    if (first) { if (t < 1) return []; first = false; return down(); }
    if (!finger) {
      if (t < next || !old.chosen) return [];
      let c = old.hands.toSorted((a, b) => b.worth - a.worth)[0]; if (dice() < BLIND * .2) c = old.hands[0];
      at = t; return down(old.hands.length > 1 || c.war ? c.left ? 150 : 250 : 200);
    }
    const drop = () => { at = t; return up(); };
    if (stage === "reach") { if (old.grip && s.grip) { stage = dice() < BLIND ? "missed" : "held"; at = t; return []; } return waited > 130 && !s.grip ? drop() : []; }
    if (!s.grip) return drop();
    if (stage !== "pull") {
      const g = old.grip; if (!g || g.moon && stage === "held" || !(g.loaded >= 0) && waited < 26) return [];
      stage = "pull"; at = t; from = finger.x; dy = 104 + bell(dice) * AIM;
      lift = clamp(31 + g.y * 5 + g.rise * 1.65, 22, 54) + bell(dice) * TIME; dx = clamp(9 * (old.vx - .8 * old.drift), -52, 52) + bell(dice) * AIM; return [];
    }
    if (waited >= Math.max(14, lift)) return drop();
    const part = Math.min(1, waited / 20); finger = { x: from + dx * part, y: 400 + dy * part };
    return part < 1 || waited < 22 ? [["m", finger.x, finger.y]] : [];
  };
}

// By a Breath. Steers for the red ring's wake, squeezes at the very end to stay in front, and now
// and then steers the wrong way.
function breather(s, seed) {
  const LATE = 9, PACE = .035, MISS = .45, WRONG = .15, dice = random(seed ^ 424242), seen = [], part = v => clamp(v, -1, 1);
  let x = 0, y = 0, tx = 0, ty = 0;
  return () => {
    const [me, red] = s.rings, t = s.tick;
    if (t % 6 === 0) { seen.push({ x: red.x - me.x, h: red.h - me.h, r: me.r, top: s.height - me.h, v: red.dx, dx: me.dx }); if (seen.length > LATE + 1) seen.shift(); }
    if (t >= 54 && t % 36 === 0) {
      const q = seen[0], squeeze = q.top < 5 && q.r < .95;
      tx = part(q.r < .84 && q.h < .12 && q.top < 5 ? q.x > 0 ? -1 : 1 : (q.x + .25 * q.v) * 1.55 - .19 * q.dx); if (dice() < WRONG) tx = -tx;
      tx = part(tx + dice.in(-MISS, MISS)); ty = squeeze ? -1 : +(q.top > 2.54 && q.top < 6.62 && q.h < -.15); if (ty) ty = part(ty + dice.in(-MISS, MISS));
    }
    const far = Math.hypot(tx - x, ty - y), f = far < PACE ? 1 : PACE / far; x += (tx - x) * f; y += (ty - y) * f;
    return { down: true, x: 200 + breath.REACH * x, y: 430 + breath.REACH * y };
  };
}

export const GAMES = {
  river: { settings: [1, 7], run: match },
  "double-cross": { settings: [1, 2, 3, 4], run(level, seed, blind) {
    const s = cross.start(seed * 7919 + 101, { snap: true, level }), me = blind || looper(seed * 2);
    for (let n = 0; !s.over && s.tick < 24000; n++) { const q = me(blind ? n : s); cross.step(s, q ? { down: true, x: q.x, y: q.y } : null); }
    return s.over && s.winner === 0;
  } },
  "take-me-with-you": { settings: [1, 18], run(level, seed, blind) {
    const s = moon.start(seed * 7919 + 500011, { level }), me = blind ? touches(blind) : climber(seed);
    for (let n = 0; !s.over && s.tick < 18000; n++) moon.step(s, me(blind ? n : s));
    return s.winner === 0;
  } },
  "second-splash": { settings: ["1/1", "2/1", "1/4", "2/4"], run(setting, seed, blind) {
    const [tide, level] = setting.split("/").map(Number), number = 7000 + 131 * seed;
    if (!blind) return race(number, HANDS.clumsy, seed, { level, tide }).winner === 0;
    const s = splash.start(number, { level, tide, home: true });
    for (let n = 0, was = null; !s.over && s.tick < 9000; n++) { const q = blind(n); splash.step(s, q ? { down: true, ...q } : was ? { down: false, ...was } : undefined); was = q; }
    return s.winner === 0;
  } },
  "by-a-breath": { settings: [1], run(_, seed, blind) {
    const s = breath.start(900001 + 7919 * seed), me = blind || breather(s, seed);
    for (let n = 0; !s.over && s.tick < 15600; n++) { const q = me(n); breath.step(s, q ? { down: true, ...q } : undefined); }
    return s.winner === 0;
  } },
};
// Of 100 races, how many are won? spec: a hand of kit/thoughtless.mjs, or nothing for the clumsy one.
export function wins(game, setting, spec, races, first = 0, player) {
  let won = 0;
  for (let seed = first + 1; seed <= first + races; seed++) won += GAMES[game].run(setting, seed, spec && hand(spec, seed), player);
  return 100 * won / races;
}
// The best blind hand: all of them on a few races, the best three again on many others.
export function best(game, setting, races, { few = 16, first = 0 } = {}) {
  const rank = (specs, n, from) => specs.map(spec => ({ spec, wins: wins(game, setting, spec, n, from) })).sort((a, b) => b.wins - a.wins);
  return rank(rank(THOUGHTLESS, few, first + 10000).slice(0, 3).map(q => q.spec), races, first)[0];
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [game, setting, races = 150] = process.argv.slice(2), key = GAMES[game].settings.find(s => String(s) === setting) ?? setting;
  const began = Date.now(), clumsy = wins(game, key, null, +races), mid = Date.now(), blind = best(game, key, +races);
  console.log(game, setting, "clumsy", clumsy.toFixed(0), "best blind", blind.wins.toFixed(0), JSON.stringify(blind.spec), `${((mid - began) / 1000).toFixed(1)}s ${((Date.now() - mid) / 1000).toFixed(1)}s`);
}
