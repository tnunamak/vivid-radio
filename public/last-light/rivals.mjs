// Rivals see what a player on a wide screen sees, react late and aim imperfectly.
// A style is a set of appetites, not a different body. Nobody gets extra light.
import { random, impact, loss, thrown, STEP } from "./rules.mjs?v=1";

export const STYLES = {
  hunter:  { ram: .7,  stone: 1.1, grab: .7,  eat: 1, pearl: .8, fear: .9 },
  slinger: { ram: .4,  stone: 1.7, grab: .7, eat: .7, pearl: .8, fear: .9 },
  wrestler:{ ram: .4,  stone: .8, grab: 1.4, eat: 1, pearl: .9, fear: .7 },
  grazer:  { ram: .3,  stone: .6, grab: .4,  eat: 1.4, pearl: 1, fear: 1.3 },
  gambler: { ram: .6,  stone: .9, grab: .8,  eat: .9, pearl: 2, fear: .8 },
};
const SIGHT = 620;
const len = Math.hypot;

export function createRival(match, slot, { style = "hunter", skill = .5, seed = 1 } = {}) {
  const me = match.jellies[slot], R = match.R, want = STYLES[style] || style, rnd = random(seed * 7919 + slot * 104729);
  const input = { x: 0, y: 0, hold: false, burst: false };
  let next = rnd() * .4, plan = null, since = 0, wander = rnd() * 6.28;
  const slow = .34 - .24 * skill, shake = .34 * (1 - skill) ** 1.4 + .015;

  const aim = (x, y, exact = false) => {
    const d = len(x, y) || 1, a = exact ? 0 : (rnd() - .5) * 2 * shake, c = Math.cos(a), s = Math.sin(a);
    input.x = (x * c - y * s); input.y = (x * s + y * c);
    return d;
  };
  const inside = (x, y, slack = 0) => {
    const { tide } = match, safe = tide.to && (tide.phase === "close" || tide.left < 7) ? tide.to : tide;
    return safe.r - slack - len(x - safe.x, y - safe.y);
  };
  // Reach out for a chosen body: point at it, press, and check what was caught.
  function grab(b) { input.x = b.x - me.x; input.y = b.y - me.y; return match.target(Object.assign(me, { aim: [input.x, input.y] })) === b; }
  function will(b, foe, wide) {
    // Would letting go now carry what I hold into the rival?
    const [tx, ty] = thrown(me, b, [input.x, input.y], R), dx = foe.x - b.x, dy = foe.y - b.y, vx = tx - foe.vx, vy = ty - foe.vy, s = len(vx, vy);
    if (s * (b.kind === "stone" ? R.stone : 1) < R.bite * (.8 + .4 * skill)) return false;
    const t = (dx * vx + dy * vy) / (s * s);
    return t > 0 && t < .9 && Math.abs(dx * vy - dy * vx) / s < b.r + foe.r * wide;
  }
  function choose() {
    const foes = [], stones = [], corals = [];
    let pearl = null, pod = null;
    const reach = R.reach * me.k.reach;
    for (const b of match.bodies) {
      if (b === me || b.gone) continue;
      const d = len(b.x - me.x, b.y - me.y);
      if (d > SIGHT * (b.k?.lantern ? 1.25 : 1) + b.r) continue;
      if (b.kind === "pod") { if (!me.gifts.includes(b.gift) && inside(b.x, b.y) > 30 && (!pod || d < pod[1])) pod = [b, d]; }
      else if (b.kind === "jelly") foes.push([b, d]); else if (b.kind === "stone") stones.push([b, d]);
      else if (b.kind === "coral") corals.push([b, d]); else pearl = [b, d];
    }
    const room = inside(me.x, me.y), options = [];
    const add = (score, kind, more = {}) => options.push({ score: score * (1 + (rnd() - .5) * .5 * (1 - skill)), kind, ...more });
    const { tide } = match, home = tide.to && (tide.phase === "close" || tide.left < 7) ? tide.to : tide;
    if (room < 90) add(room < 0 ? 9 : 2.5 + (90 - room) / 60, "go", { x: home.x, y: home.y });
    if (pearl) add(2.1 * want.pearl * (1 - pearl[1] / 900) * (1.4 - me.light / 200), "pearl", { b: pearl[0] });
    // Early gifts matter most. A full hand is only worth changing on a whim.
    if (pod) add((me.gifts.length < R.slots ? 1.35 : .25) * (1 - pod[1] / 900), "pod", { b: pod[0] });
    for (const [f, d] of foes) {
      const near = 1 - d / SIGHT, edge = Math.min(1.8, Math.sqrt(me.light / Math.max(12, f.light))), busy = f.line ? .25 : 0, weak = f.light < 30 ? .5 : 0;
      add((.55 + near + busy + weak) * want.ram * edge * (me.light > 18 ? 1 : .3), "ram", { b: f });
      if (d < reach + f.r) add((.6 + near + weak) * want.grab * Math.min(1.5, me.m / f.m), "wrestle", { b: f });
      for (const [s, ds] of stones) if (ds < reach + s.r && d < 520)
        add((.75 + near * .7 + busy + weak) * want.stone * (1.1 - ds / 700), "sling", { b: s, foe: f });
      if (f.light > me.light * 1.8) add(near * want.fear * (f.light / me.light - 1) * .8, "flee", { b: f });
    }
    let best = null, most = 0;
    for (const m of match.motes) {
      const d = len(m.x - me.x, m.y - me.y);
      if (d > 430 || inside(m.x, m.y) < 20) continue;
      const v = m.light / (60 + d);
      if (v > most) { most = v; best = m; }
    }
    if (best) add((.35 + most * 26) * want.eat * (me.light < 40 ? 1.7 : 1), "eat", { m: best });
    if (!wander || rnd() < .2) wander = rnd() * 6.28;
    add(.3, "go", { x: home.x + Math.cos(wander) * home.r * .5, y: home.y + Math.sin(wander) * home.r * .5 });
    options.sort((a, b) => b.score - a.score);
    return { ...options[0], corals, at: match.time };
  }
  // Cross distance by swinging, when a coral lies ahead and off to one side.
  function travel(x, y, corals) {
    const dx = x - me.x, dy = y - me.y, d = len(dx, dy);
    if (me.line?.kind === "coral") {
      const v = len(me.vx, me.vy), on = (me.vx * dx + me.vy * dy) / (v * d || 1);
      input.hold = !(on > .9 - .2 * (1 - skill) && v > 200 || match.time - since > 1.5);
      return aim(dx, dy);
    }
    input.hold = false;
    if (d > 260 && skill > .15) for (const [c, cd] of corals) {
      const cx = c.x - me.x, cy = c.y - me.y, on = (cx * dx + cy * dy) / (cd * d);
      if (cd < R.reach * me.k.reach && cd > c.r + 70 && on > .35 && on < .93 && grab(c)) { input.hold = true; since = match.time; return; }
    }
    aim(dx, dy);
  }
  // Imagine one move for a moment ahead, by the same rules, and say what it is worth.
  // Winning is outliving. A good player hits when it is cheap, not whenever it can.
  const greed = 1 - .45 * skill;
  const DT = STEP * 3;
  function imagine(near, move, horizon) {
    const a = { x: me.x, y: me.y, vx: me.vx, vy: me.vy, m: me.m, r: me.r };
    const all = near.map(b => ({ b, kind: b.kind, x: b.x, y: b.y, vx: b.vx, vy: b.vy, m: b.m, w: b.w, r: b.r, light: b.light }));
    const l = len(move.x, move.y) || 1, ux = move.x / l, uy = move.y / l;
    let worth = 0, held = move.line && all.find(o => o.b === move.line), rest = held ? (me.line === move.line ? me.rest : len(held.x - a.x, held.y - a.y)) : 0;
    const free = me.k.flow && match.time - me.letGoAt < me.k.flow;
    if (move.burst) { a.vx += ux * R.burst * me.k.burst; a.vy += uy * R.burst * me.k.burst; worth -= (free ? .3 : R.burstCost * me.k.burstCost) * (me.light < 30 ? 2.4 : 1.5) * (.5 + .5 * skill); }
    if (me.line && !move.line && me.line.w) { const o = all.find(o => o.b === me.line); if (o) [o.vx, o.vy] = thrown(me, me.line, [move.x, move.y], R); }
    const swim = R.swim * me.k.swim, reel = R.reel * me.k.reel;
    for (let t = 0; t < horizon; t += DT) {
      const fade = 1 - t / horizon * .45;
      a.vx += ux * swim * DT / Math.sqrt(a.m); a.vy += uy * swim * DT / Math.sqrt(a.m);
      if (held) {
        const dx = held.x - a.x, dy = held.y - a.y, d = len(dx, dy) || 1, nx = dx / d, ny = dy / d, w = 1 / a.m + held.w;
        if (held.w) {
          const f = R.heave * me.k.heave * Math.sqrt(a.m) * (-ux * ny + uy * nx) * DT;
          held.vx -= ny * f * held.w; held.vy += nx * f * held.w; a.vx += ny * f / a.m * .55; a.vy -= nx * f / a.m * .55;
        }
        rest = Math.max(R.near + held.r, rest - reel * DT);
        const apart = (held.vx - a.vx) * nx + (held.vy - a.vy) * ny + reel;
        if (d >= rest && apart > 0) { const p = apart / w; a.vx += nx * p / a.m; a.vy += ny * p / a.m; held.vx -= nx * p * held.w; held.vy -= ny * p * held.w; }
      }
      a.x += a.vx * DT; a.y += a.vy * DT;
      for (const o of all) { o.x += o.vx * DT; o.y += o.vy * DT; }
      for (const o of all) {
        if (o.done) continue;
        const dx = o.x - a.x, dy = o.y - a.y, d = len(dx, dy);
        if (d < o.r + a.r && d) {
          const nx = dx / d, ny = dy / d, met = impact(a, o, nx, ny);
          if (!met) continue;
          if (o.kind !== "coral") o.done = true;
          if (!(held === o && o.kind !== "jelly")) worth -= value(loss(met.a * (o.kind === "stone" ? R.stone : 1), R), me.light) * 1.25 * fade;
          if (o.kind === "jelly") worth += value(loss(met.b, R), o.light) * fade * greed;
          const p = 1.7 * met.close / (1 / a.m + o.w);
          a.vx -= nx * p / a.m; a.vy -= ny * p / a.m; o.vx += nx * p * o.w; o.vy += ny * p * o.w;
        }
        if (o.kind === "stone" && len(o.vx, o.vy) > 220) for (const f of all) if (f.kind === "jelly" && !f.done && f !== o) {
          const ex = f.x - o.x, ey = f.y - o.y, e = len(ex, ey);
          if (e < f.r + o.r) { const met = impact(o, f, ex / e, ey / e); f.done = true; if (met) worth += value(loss(met.b * R.stone, R), f.light) * fade * greed * (held === o || o.b.by === slot ? 1 : 0); }
        }
      }
    }
    const edge = inside(a.x, a.y); if (edge < 0) worth -= Math.min(20, -edge * .08 + 4);
    return worth;
  }
  const value = (lost, has) => !lost ? 0 : lost >= has ? has + 25 : lost;
  // A good player keeps the plan, but looks for a better move right now.
  function consider() {
    if (skill < .2) return;
    const near = match.bodies.filter(b => b !== me && !b.gone && len(b.x - me.x, b.y - me.y) < 430);
    if (!near.some(b => b.kind === "jelly")) return;
    const horizon = .35 + .5 * skill, turns = 4 + Math.round(skill * 6), moves = [], start = rnd() * 6.28, hold = input.hold && me.line;
    const now = { ...input, line: hold || null };
    for (let i = 0; i < turns; i++) {
      const a = start + i / turns * Math.PI * 2, x = Math.cos(a) * 200, y = Math.sin(a) * 200;
      if (me.light > 14) moves.push({ x, y, burst: true, hold: false });
      if (hold) moves.push({ x, y, hold: true, line: me.line }); else moves.push({ x, y, hold: false });
    }
    if (hold) moves.push({ ...now, hold: false, line: null });
    let best = null, top = imagine(near, now, horizon) + 3.5 + 4 * (1 - skill);
    for (const m of moves) { const v = imagine(near, m, horizon) + (rnd() - .5) * 8 * (1 - skill); if (v > top) { top = v; best = m; } }
    if (best) { aim(best.x, best.y); input.hold = best.hold; input.burst = !!best.burst; }
  }
  function decide() {
      const grabbed = match.jellies.some(j => j.line === me);
      if (grabbed && me.light > 20 && rnd() < .12 + skill * .35) {
        const k = match.jellies.find(j => j.line === me); aim(me.x - k.x, me.y - k.y); input.burst = true; return input;
      }
      const stale = !plan || match.time - plan.at > (me.line ? 2.6 : 1.1) || plan.b?.gone || plan.foe?.gone;
      if (stale) { if (me.line && me.line.kind !== "coral") input.hold = false; plan = choose(); }
      const p = plan, foe = p.foe || p.b;
      if (p.kind === "go") travel(p.x, p.y, p.corals);
      else if (p.kind === "eat") {
        input.hold = false; aim(p.m.x - me.x, p.m.y - me.y);
        if (len(p.m.x - me.x, p.m.y - me.y) < me.r + 20) plan = null;
      } else if (p.kind === "flee") {
        input.hold = false;
        const dx = me.x - p.b.x, dy = me.y - p.b.y, home = match.tide; travel(me.x + dx * 3 + (home.x - me.x) * .6, me.y + dy * 3 + (home.y - me.y) * .6, p.corals);
      } else if (p.kind === "pod") {
        if (me.line === p.b) { input.hold = true; aim(p.b.x - me.x, p.b.y - me.y); }
        else if (len(p.b.x - me.x, p.b.y - me.y) < R.reach * me.k.reach && grab(p.b)) input.hold = !me.hold;
        else travel(p.b.x, p.b.y, p.corals);
      } else if (p.kind === "pearl") {
        if (me.line === p.b) { input.hold = true; aim(match.tide.x - me.x, match.tide.y - me.y); p.at = match.time; }
        else if (len(p.b.x - me.x, p.b.y - me.y) < R.reach * me.k.reach && grab(p.b)) input.hold = !me.hold;
        else travel(p.b.x, p.b.y, p.corals);
      } else if (p.kind === "ram") {
        const d = len(foe.x - me.x, foe.y - me.y), v = len(me.vx, me.vy), t = Math.min(.8, d / Math.max(220, v)) * skill;
        const x = foe.x + foe.vx * t - me.x, y = foe.y + foe.vy * t - me.y;
        if (d > 300) travel(foe.x + foe.vx * t, foe.y + foe.vy * t, p.corals);
        else {
          input.hold = false; aim(x, y);
          const on = v ? (me.vx * x + me.vy * y) / (v * len(x, y)) : 0;
          // A good rival strikes only when it brings more speed than it meets.
          const nx = x / len(x, y), ny = y / len(x, y), mine = me.vx * nx + me.vy * ny + R.burst * .9, theirs = -(foe.vx * nx + foe.vy * ny);
          const fair = mine * Math.sqrt(me.m / foe.m) > R.bite + 60 * skill && mine > theirs * (1 + skill);
          if (d < 230 - 90 * skill + v * .2 && me.light > 24 && (on > .5 || v < 120) && (fair || rnd() > .5 + skill)) input.burst = true;
          else if (!fair && rnd() < skill * .3) plan = null;
        }
      } else if (p.kind === "sling" || p.kind === "wrestle") {
        const b = p.b;
        if (me.line === b) {
          input.hold = true;
          let prey = p.foe;
          if (p.kind === "wrestle") {
            // Throw them at the dark, or at whatever solid thing or rival is close.
            const { tide } = match, out = len(b.x - tide.x, b.y - tide.y) || 1;
            prey = match.jellies.find(j => !j.out && j !== me && j !== b && len(j.x - b.x, j.y - b.y) < 330);
            if (!prey) {
              aim((b.x - tide.x) / out * 200, (b.y - tide.y) / out * 200);
              const v = len(b.vx, b.vy);
              if (v > 330 && (b.vx * (b.x - tide.x) + b.vy * (b.y - tide.y)) / (v * out) > .8) { input.hold = false; plan = null; }
              else if (me.m > b.m * .8 && len(me.x - b.x, me.y - b.y) < 130 && me.light > 24) { aim(b.x - me.x, b.y - me.y); input.hold = false; input.burst = true; plan = null; }
              return input;
            }
          }
          const t = .3 * skill; aim(prey.x + prey.vx * t - me.x, prey.y + prey.vy * t - me.y);
          if (will(b, prey, .4 + (1 - skill))) { input.hold = false; plan = null; }
        } else if (me.hold) { input.hold = false; if (rnd() < .3) plan = null; }
        else if (len(b.x - me.x, b.y - me.y) < R.reach * me.k.reach + b.r && grab(b)) input.hold = true;
        else { input.hold = false; aim(b.x - me.x, b.y - me.y); if (rnd() < .15) plan = null; }
      }
  }
  return {
    style, skill, get doing() { return plan?.kind || "none"; },
    think() {
      input.burst = false;
      if (me.out || match.time < next) return input;
      next = match.time + slow * (.7 + rnd() * .6) * (me.line ? .5 : 1);
      decide(); consider();
      return input;
    },
  };
}
export function fillRivals(match, { seed = 1, human = -1, level = .5, spread = .3 } = {}) {
  const rnd = random(seed ^ 0x9e3779b9), names = Object.keys(STYLES);
  return match.jellies.map((_, slot) => slot === human ? null : createRival(match, slot, {
    style: names[Math.floor(rnd() * names.length)], skill: Math.max(0, Math.min(1, level + (rnd() - .5) * 2 * spread)), seed }));
}
