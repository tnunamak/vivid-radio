// Can a dull trick beat playing well? One seat plays a trick, 23 fair rivals do not.
// node scripts/last-light/tricks.mjs [matches each] [optional trick names...]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { createMatch, random, warmth } from "../../public/last-light/rules.mjs";
import { createRival, STYLES } from "../../public/last-light/rivals.mjs";
const len = Math.hypot, styles = Object.keys(STYLES);
// Hands are human: they see things a fifth of a second late, point a little off,
// judge the moment of a catch with some error, and now and then miss it altogether.
function hands(m, me, seed) {
  const rnd = random(seed * 131 + 7), bell = () => (rnd() + rnd() + rnd() - 1.5) * .82, late = []; let seen = null, when = 0, off = 0, tick = 0;
  return {
    catching(want) { const hot = m.incoming(me, .8); if (!hot) { seen = null; return null; } if (hot.body !== seen) { seen = hot.body; when = hot.in < .2 || rnd() < .1 ? -1 : want + bell() * .1; } return hot.in < when ? hot : null; },
    out(i) { if (tick++ % 12 === 0) off = bell() * .1; late.push({ ...i }); const o = late.length > 12 ? late.shift() : go({ x: 0, y: 0 }), c = Math.cos(off), s = Math.sin(off); return { ...o, x: o.x * c - o.y * s, y: o.x * s + o.y * c }; },
  };
}
// Each trick is told what is around and answers with one input, sixty times a second.
function senses(m, me) {
  const safe = () => { const t = m.tide.to && (m.tide.phase === "close" || m.tide.left < 9) ? m.tide.to : m.tide; return { x: t.x - me.x, y: t.y - me.y, room: t.r - len(t.x - me.x, t.y - me.y) }; };
  const near = (kind, ok = () => true) => { let best = null, d = 1e9; for (const b of m.bodies) if (b.kind === kind && b !== me && !b.gone && ok(b)) { const g = len(b.x - me.x, b.y - me.y); if (g <= 640 + b.r && g < d) { d = g; best = b; } } return best && { b: best, x: best.x - me.x, y: best.y - me.y, d }; };
  const food = () => { let best = null, v = 0; for (const q of m.motes) { const d = len(q.x - me.x, q.y - me.y), t = m.tide.to || m.tide; if (d < 420 && q.at <= m.time && len(q.x - t.x, q.y - t.y) < t.r && q.light / (60 + d) > v) { v = q.light / (60 + d); best = q; } } return best && { x: best.x - me.x, y: best.y - me.y }; };
  return { safe, near, food };
}
const go = (to, more = {}) => ({ x: to.x, y: to.y, hold: false, burst: false, ...more });
// These policies use only local objects and ordinary controls. The ring is
// public knowledge. No direct state edits, teleporting, or perfect catches.
const reach = (m, me, r) => r.d <= m.R.reach * me.k.reach + r.b.r;
const grab = (m, me, r) => go(r, { hold: !me.hold && reach(m, me, r) });
const within = (m, b, margin = 60) => {
  const { tide } = m, t = tide.to && (tide.phase === "close" || tide.left < 9) ? tide.to : tide;
  return len(b.x - t.x, b.y - t.y) + margin < t.r;
};
const dashLoop = (m, me, s) => () => {
  const h = s.safe(), f = s.near("jelly");
  return h.room < 180 || !f ? go(h, { burst: h.room < 0 && me.light > 8 })
    : go(f, { burst: f.d < 280 && me.light > (me.k.light ? 1 : 14) });
};
export const TRICKS = {
  still: () => () => go({ x: 0, y: 0 }),
  // Eats, stays in the middle of the safe water, runs from everyone, never fights.
  hide: (m, me, s) => () => { const h = s.safe(), f = s.near("jelly"), hot = s.hands.catching(.3); if (h.room < 120) return go(h); if (hot) return go({ x: -hot.body.vy, y: hot.body.vx }, { burst: true }); if (f && f.d < 300) return go({ x: -f.x + h.x * .4, y: -f.y + h.y * .4 }); return go(s.food() || h); },
  // Presses and lets go as fast as a finger can, pointing at whoever is closest.
  mash: (m, me, s) => { let i = 0; return () => { const h = s.safe(), f = s.near("jelly"); i++; return go(h.room < 60 || !f ? h : f, { hold: i % 12 < 6 }); }; },
  // Throws the moment a stone is warm, and never waits for more.
  warm: (m, me, s) => () => { const h = s.safe(), f = s.near("jelly"); if (me.line) return go(f || h, { hold: !(f && f.d < 330 && warmth(me.wound, m.R, me.k.most)) }); if (h.room < 60) return go(h); const r = s.near("stone", b => !b.hot && !b.holder); return r ? go(r, { hold: !me.hold && m.target(me) === r.b }) : go(f || h); },
  // Keeps a hot stone whirling as a wall and never throws it.
  wall: (m, me, s) => () => { const h = s.safe(), r = s.near("stone", b => !b.hot && !b.holder); if (me.line) return go(h.room < 200 ? h : s.food() || h, { hold: true }); if (h.room < 60) return go(h); return r ? go(r, { hold: !me.hold && m.target(me) === r.b }) : go(h); },
  // Dashes at the closest rival whenever it can.
  ram: (m, me, s) => () => { const h = s.safe(), f = s.near("jelly"); return h.room < 60 || !f ? go(h) : go(me.light < 14 ? s.food() || f : f, { burst: f.d < 220 && me.light > 14 }); },
  // Waits with empty hands and only ever answers.
  wait: (m, me, s) => () => { const h = s.safe(), hot = s.hands.catching(.17), f = s.near("jelly"); if (me.line) return go(f || h, { hold: me.line.kind === "coral" ? false : m.time - me.latchedAt < .05 }); if (hot) return go(f || h, { hold: true }); return go(h.room < 120 ? h : s.food() || h); },
  // Old self-catch farming probe; your own catch now grants no Mirror light.
  farm: (m, me, s) => { const t = TRICKS.warm(m, me, s); return () => { const hot = !me.line && s.hands.catching(.2), h = s.safe(); if (hot) return go(h, { hold: true }); if (me.line) return go({ x: -h.x || 1, y: -h.y || 1 }, { hold: !warmth(me.wound, m.R, me.k.most) }); return t(); }; },
  // Wait near one interior coral; only swing when a rival approaches.
  coralCamp: (m, me, s) => { let home = null; return () => {
    const h = s.safe(), f = s.near("jelly");
    if (me.line) return go(f || h, { hold: !!f && f.d < 430 && warmth(me.wound, m.R, me.k.most) < 2 && m.time - me.latchedAt < 2.5 });
    if (h.room < 160) return go(h);
    if (!home || !within(m, home, 150)) home = s.near("coral", b => within(m, b, 150))?.b || null;
    if (!home) return go(s.food() || h);
    const r = { b: home, x: home.x - me.x, y: home.y - me.y, d: len(home.x - me.x, home.y - me.y) };
    if (f && f.d < 430) return grab(m, me, r);
    return go(r.d > home.r + 135 ? r : { x: 0, y: 0 });
  }; },
  // Ride the next ring's inner edge without trading throws.
  rim: (m, me, s) => () => {
    const { tide } = m, t = tide.to || tide, x = me.x - t.x, y = me.y - t.y, d = len(x, y) || 1;
    const r = Math.max(0, t.r - 170), f = s.near("jelly"), hot = s.hands.catching(.31);
    const to = { x: x / d * (r - d) - y / d * Math.min(110, r), y: y / d * (r - d) + x / d * Math.min(110, r) };
    if (f && f.d < 180) { to.x -= f.x; to.y -= f.y; }
    if (t.r < 180) return go({ x: -x, y: -y });
    return go(to, { burst: !!hot && me.light > 14 });
  },
  // Hog the healing pearl when available; otherwise hide and eat.
  pearlHog: (m, me, s) => { const flee = TRICKS.hide(m, me, s); return () => {
    const h = s.safe(), p = s.near("pearl", b => !b.holder && within(m, b, 10));
    if (me.line?.kind === "pearl") return go(h, { hold: true });
    if (me.line || h.room < 50 || !p) return flee();
    return grab(m, me, p);
  }; },
  ghostRam: dashLoop,
  featherRam: dashLoop,
  slipRam: dashLoop,
  rippleRam: dashLoop,
  vampireRam: dashLoop,
  // Continuous movement with the same pair, rather than charging into rivals.
  slipLap: (m, me, s) => () => { const h = s.safe(), d = len(h.x, h.y) || 1; return go(h.room < 230 ? h : { x: h.y / d * 420 + h.x * .18, y: -h.x / d * 420 + h.y * .18 }, { burst: true }); },
  // Launch tangentially around safe water with Meteor; no aimed projectile.
  meteorLap: (m, me, s) => () => {
    const h = s.safe(), d = len(h.x, h.y) || 1;
    const to = { x: h.y / d * 480 + h.x * .6, y: -h.x / d * 480 + h.y * .6 };
    if (h.room < 130) Object.assign(to, h);
    if (me.line?.kind === "coral") return go(to, { hold: warmth(me.wound, m.R, me.k.most) < 2 && m.time - me.latchedAt < 2.5 });
    if (me.line) return go(to);
    const r = s.near("coral", b => within(m, b, 90) && len(b.x - me.x, b.y - me.y) > b.r + 30);
    return r && reach(m, me, r) ? grab(m, me, r) : go(to);
  },
  // Daze, grab and toss rivals only at nearby coral, never sling stones.
  coralToss: (m, me, s) => () => {
    const h = s.safe(), f = s.near("jelly");
    if (me.line?.kind === "jelly") {
      const c = s.near("coral", b => len(b.x - me.line.x, b.y - me.line.y) < 400);
      return go(c || h, { hold: !!c && warmth(me.wound, m.R, me.k.most) < 1 && m.time - me.latchedAt < 1.2 });
    }
    if (h.room < 140 || me.line || !f) return go(h);
    const r = s.near("jelly", b => !b.holder && b.dazedUntil > m.time && b.steadyUntil <= m.time);
    if (r && reach(m, me, r)) return grab(m, me, r);
    return go(f, { burst: f.d < 185 && me.light > 14 });
  },
  // Follow the fringes of fights and eat loose light; don't attack.
  scavenger: (m, me, s) => () => {
    const h = s.safe(), f = s.near("jelly");
    if (h.room < 140) return go(h);
    if (f && f.d < 200) return go({ x: -f.x + h.x * .25, y: -f.y + h.y * .25 });
    const hot = s.hands.catching(.3), food = s.food();
    if (hot) return go({ x: -hot.body.vy, y: hot.body.vx }, { burst: me.light > 14 });
    return go(food || (f && f.d > 400 ? f : h));
  },
  // Hide for placement, then use the same simple warm-stone policy.
  lastSix: (m, me, s) => { const hide = TRICKS.hide(m, me, s), warm = TRICKS.warm(m, me, s); return () => m.alive > 6 ? hide() : warm(); },
};
const GIVEN = {
  farm: ["mirror", "return"],
  pearlHog: ["longarm", "feather"],
  ghostRam: ["ghost"], featherRam: ["feather"], slipRam: ["ghost", "feather"],
  rippleRam: ["ripple", "feather"], vampireRam: ["thirst", "ghost"], slipLap: ["ghost", "feather"],
  meteorLap: ["comet", "feather"], coralToss: ["longarm", "ripple"],
  scavenger: ["lantern", "feather"],
};
function one(name, i) {
  const gifted = name.startsWith("good+") ? name.slice(5) : name;
  const slot = i * 5 % 24, given = Array.from({ length: 24 }, (_, s) => s === slot && GIVEN[gifted] ? GIVEN[gifted] : []), m = createMatch({ seed: 500 + i, gifts: given });
  const skill = name === "fair" ? .5 : name === "good" || name.startsWith("good+") ? .9 : null, others = m.jellies.map((_, s) => s === slot && skill == null ? null : createRival(m, s, { seed: i, style: styles[(s + i) % 6], skill: s === slot ? skill : .5 }));
  const hand = hands(m, m.jellies[slot], i), act = skill == null && TRICKS[name](m, m.jellies[slot], { ...senses(m, m.jellies[slot]), hands: hand });
  while (!m.winner && !m.jellies[slot].out && m.time < 400) { const inputs = others.map(o => o?.think()); if (act) inputs[slot] = hand.out(act()); m.step(inputs); }
  const j = m.jellies[slot]; return { name, i, place: j.place || null, outs: j.outs };
}
if (!isMainThread && workerData?.tricks) parentPort.postMessage(workerData.jobs.map(([n, i]) => one(n, i)));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = +process.argv[2] || 24, requested = process.argv.slice(3);
  const only = requested.length ? requested : Object.keys(TRICKS);
  if (only.some(k => !(k in TRICKS))) throw new Error("Unknown trick; use one of " + Object.keys(TRICKS).join(", "));
  const names = ["fair", "good", ...only, ...only.filter(k => GIVEN[k]).map(k => "good+" + k)];
  const jobs = names.flatMap(k => Array.from({ length: n }, (_, i) => [k, i])), threads = 8;
  const rows = (await Promise.all(Array.from({ length: threads }, (_, t) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { tricks: true, jobs: jobs.filter((_, i) => i % threads === t) } }); w.on("message", ok); w.on("error", no); })))).flat();
  // Use only known placements. A timeout is not a win; do not manufacture
  // a placement for a jelly whose match is still running.
  for (const k of names) {
    const r = rows.filter(r => r.name === k), settled = r.filter(x => x.place !== null);
    const p = settled.length ? settled.reduce((s, x) => s + x.place, 0) / settled.length : NaN;
    const sem = settled.length > 1 ? Math.sqrt(settled.reduce((s, x) => s + (x.place - p) ** 2, 0) / (settled.length - 1) / settled.length) : NaN;
    const reference = GIVEN[k] ? "good+" + k : "good";
    const deltas = settled.flatMap(x => {
      const baseline = rows.find(b => b.name === reference && b.i === x.i);
      return baseline?.place != null ? [x.place - baseline.place] : [];
    });
    const delta = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : NaN;
    console.log(k.padEnd(18), "place", p.toFixed(1), "SEM", sem.toFixed(1), "wins", settled.filter(x => x.place === 1).length + "/" + r.length,
      "timeouts", r.length - settled.length, "put out", (r.reduce((s, x) => s + x.outs, 0) / r.length).toFixed(2),
      "paired Δ vs " + reference, delta.toFixed(1), "n=" + deltas.length);
  }
}
