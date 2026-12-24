// Rivals see what a player on a wide screen sees, react late and aim imperfectly.
// They play by the same rules with the same body. A style is a set of appetites.
import { makes } from "./gifts.mjs?v=5";
import { random, release, warmth, STEP } from "./rules.mjs?v=5";

export const STYLES = {
  hunter:  { sling: 1.15, comet: 1,   shove: .9,  eat: .9, bloom: 1,   pearl: .8, fear: .7, patience: .5 },
  slinger: { sling: 1.7,  comet: .4,  shove: .5,  eat: .8, bloom: 1,   pearl: .7, fear: 1,  patience: .9 },
  comet:   { sling: .5,   comet: 2,   shove: .8,  eat: .9, bloom: .9,  pearl: .8, fear: .7, patience: .6 },
  brawler: { sling: .8,   comet: .6,  shove: 2,   eat: .9, bloom: .9,  pearl: 1,  fear: .5, patience: .2 },
  grazer:  { sling: .7,   comet: .4,  shove: .4,  eat: 1.6, bloom: 1.2, pearl: 1, fear: 1.5, patience: .8 },
  gambler: { sling: .9,   comet: .8,  shove: .9,  eat: .7, bloom: 1.5, pearl: 2,  fear: .6, patience: 1 },
};
const SIGHT = 640, len = Math.hypot, turn = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createRival(match, slot, { style = "hunter", skill = .5, seed = 1, care = null } = {}) {
  const me = match.jellies[slot], R = match.R, want = STYLES[style] || style, rnd = random(seed * 7919 + slot * 104729);
  const input = { x: 0, y: 0, hold: false, burst: false };
  me.assist = .02;
  // Nobody plans a move this sea leaves out.
  const may = kind => !R.takes || R.takes.includes(kind), moves = { comet: may("coral"), wrestle: may("jelly"), shove: R.dashes, pod: may("pod"), pearl: may("pearl") };
  let calmer = 0, next = rnd() * .5, calm = 1.5 + rnd() * 3, plan = null, wander = rnd() * 6.28, seen = null, answer = null, reach = 0;
  const slow = .3 - .2 * skill, shake = .3 * (1 - skill) ** 1.3 + .012, bell = () => (rnd() + rnd() + rnd() - 1.5) * .82;

  const aim = (x, y, exact = false) => { const a = exact ? 0 : bell() * shake, c = Math.cos(a), s = Math.sin(a); input.x = x * c - y * s; input.y = x * s + y * c; };
  const home = () => { const { tide } = match; return tide.to && (tide.phase === "close" || tide.left < 8) ? tide.to : tide; };
  const inside = (x, y) => { const h = home(); return h.r - len(x - h.x, y - h.y); };
  // Nobody attacks without a pause. The better the rival, the shorter the breath.
  const breathe = () => { if (care?.first === slot && plan?.foe?.slot === care.slot) { care.first = -1; care.until = match.time + 1.5; calmer = match.time + 10; } calm = match.time + (1.5 - .6 * skill) * (1 + rnd() * 1.6) * (.6 + want.patience * .6); plan = null; };
  const far = b => len(b.x - me.x, b.y - me.y);
  // Where a rival will be when a throw at this speed gets there.
  function lead(foe, from, speed) {
    let t = 0; for (let i = 0; i < 2; i++) t = len(foe.x + foe.vx * t - from.x, foe.y + foe.vy * t - from.y) / speed;
    t *= .25 + .7 * skill; return [foe.x + foe.vx * t - me.x, foe.y + foe.vy * t - me.y];
  }
  // Point at a chosen thing, and press only if that is what would be caught.
  function grab(b) {
    aim(b.x - me.x, b.y - me.y, true); me.aim[0] = input.x; me.aim[1] = input.y;
    if (me.hold || me.emptyUntil > match.time) { input.hold = false; return false; }
    return input.hold = match.target(me) === b;
  }
  // A crowd on one player is no fun and no contest. At most a few go for you at once.
  // The rival that has read you answers the thing you always do.
  const reads = habit => care?.reads?.slot === slot && care.reads.habit === habit && match.time < care.reads.until;
  const opens = () => care && care.first === slot && match.time < care.until;
  const allowed = f => !care || f.slot !== care.slot || opens() || match.time >= care.until && (match.time >= calmer || me.lastHurt === f.slot) && (care.on.has(slot) || care.on.size < care.most());

  function choose() {
    const foes = [], stones = [], corals = [], loose = []; let pearl = null, pod = null;
    for (const b of match.bodies) {
      if (b === me || b.gone) continue;
      const d = far(b); if (d > SIGHT + b.r) continue;
      if (b.kind === "coral") corals.push([b, d]);
      else if (b.kind === "jelly") { foes.push([b, d]); if (b.dazedUntil > match.time + .12 && b.steadyUntil <= match.time && !b.holder && d < reach) loose.push([b, d]); }
      else if (b.holder && b.holder !== me) continue;
      else if (b.kind === "pod") { if (!me.gifts.includes(b.gift) && inside(b.x, b.y) > 20) { const v = d * (makes(b.gift, me.gifts) ? 1 - .5 * skill : 1); if (!pod || v < pod[2]) pod = [b, d, v]; } }
      else if (b.kind === "stone") { if (!b.hot) stones.push([b, d]); }
      else if (b.kind === "pearl") pearl = [b, d];
    }
    const room = inside(me.x, me.y), h = home(), options = [];
    const add = (score, kind, more = {}) => moves[kind] === false || options.push({ score: score * (1 + (rnd() - .5) * .5), kind, ...more });
    if (room < 110) add(room < 0 ? 9 : 2 + (110 - room) / 60, "go", { x: h.x, y: h.y, corals });
    if (me.line?.kind === "stone") for (const [f, d] of foes) if (allowed(f) && (!opens() || f.slot === care.slot)) add((opens() && f.slot === care.slot ? 40 : 3) * (1.3 - d / SIGHT) * (f.guardUntil > match.time ? .4 : 1), "throw", { foe: f });
    if (me.line?.kind === "stone" && !foes.length) add(1, "go", { x: h.x, y: h.y, corals });
    if (opens()) { const f = match.jellies[care.slot]; if (far(f) > SIGHT * .7) add(20, "go", { x: f.x, y: f.y, corals: [] }); }
    if (pearl) add(2 * want.pearl * (1 - pearl[1] / 900) * (1.5 - me.light / 160), "pearl", { b: pearl[0] });
    if (pod) add((me.gifts.length < R.slots ? 2 : .12) * want.bloom * (1 - pod[1] / 1000), "pod", { b: pod[0] });
    for (const [f] of loose) if (allowed(f)) add(2.6 * (.4 + skill), "wrestle", { foe: f });
    for (const [f, d] of foes) {
      if (!allowed(f) || (opens() ? f.slot !== care.slot : match.time < calm)) continue;
      const near = 1 - d / SIGHT, weak = f.light < 26 ? .6 : 0, edge = Math.min(1.4, .5 + me.light / 100);
      let s = null, best = 1e9; for (const [b, ds] of stones) { const c = ds + len(b.x - f.x, b.y - f.y) * .4; if (ds < 420 && c < best) { best = c; s = b; } }
      if (s && opens() && f.slot === care.slot) add(40, "arm", { b: s, foe: f });
      else if (s) add((.75 + near * .7 + weak) * want.sling * edge * (1.15 - far(s) / 500), "arm", { b: s, foe: f });
      let c = null, bc = 1e9; for (const [b, dc] of corals) { const v = dc + len(b.x - f.x, b.y - f.y) * .5; if (dc < reach + b.r + 60 && dc > b.r + 30 && v < bc) { bc = v; c = b; } }
      if (c && d < 560) add((.6 + near * .6 + weak) * want.comet * edge, "comet", { b: c, foe: f });
      const busy = f.line && f.line.kind !== "coral";
      if (reads("long") && f.slot === care.slot && f.line?.kind === "stone" && f.wound > .45 && d < 330 && me.light > 14) add(12, "shove", { foe: f });
      if (d < 260 && me.light > 14 && f.steadyUntil <= match.time) add((.2 + near * .5 + (busy ? .9 * skill : 0)) * want.shove, "shove", { foe: f });
      if (me.light < 30 && d < 380) add(near * want.fear * (1.6 - me.light / 40), "flee", { foe: f, corals });
    }
    let bite = null, most = 0;
    for (const m of match.motes) { const d = len(m.x - me.x, m.y - me.y); if (d > 420 || inside(m.x, m.y) < 20) continue; const v = m.light / (60 + d); if (v > most) { most = v; bite = m; } }
    if (bite) add((.35 + most * 26) * want.eat * (me.light < 40 ? 1.8 : 1), "eat", { m: bite });
    if (rnd() < .2) wander = rnd() * 6.28;
    add(.32, "go", { x: h.x + Math.cos(wander) * h.r * .5, y: h.y + Math.sin(wander) * h.r * .5, corals });
    options.sort((a, b) => b.score - a.score);
    const p = options[0]; p.at = match.time; p.heat = 1 + (rnd() < .35 + .5 * want.patience ? 1 : 0) + (rnd() < want.patience * skill * .6 ? 1 : 0);
    p.heat = Math.min(opens() ? 2 : p.heat, me.k.most);
    if (care) { if (p.foe?.slot === care.slot) care.on.add(slot); else care.on.delete(slot); }
    return p;
  }
  // Let go of a coral when the whirl points the right way, or as near as this hand can tell.
  function fling(x, y, heat) {
    aim(x, y, true); me.aim[0] = input.x; me.aim[1] = input.y; input.hold = true;
    const go = release(me, R); if (go.heat < heat) return false;
    const late = match.time - me.latchedAt > 2.4, ready = go.how === "clean" || late || rnd() > .55 + skill * .43;
    if (ready) { aim(x, y); input.hold = false; } return ready;
  }
  function travel(x, y, corals = []) {
    const dx = x - me.x, dy = y - me.y, d = len(dx, dy);
    if (me.line?.kind === "coral") return fling(dx, dy, 1);
    input.hold = false;
    if (d > 420 && skill > .12 && !me.line) for (const [c, cd] of corals) {
      const cx = c.x - me.x, cy = c.y - me.y, on = (cx * dx + cy * dy) / (cd * d);
      if (cd < reach && cd > c.r + 40 && on > .3 && grab(c)) return;
    }
    if (me.line && rnd() < .1) return; aim(dx, dy);
  }
  function decide() {
    reach = R.reach * me.k.reach;
    if (me.holder) { aim(me.x - me.holder.x, me.y - me.holder.y); if (R.dashes && me.light > 8 && rnd() < .18 + skill * .5) input.burst = true; input.hold = false; return; }
    if (me.dazedUntil > match.time) { input.hold = false; return; }
    const p0 = plan, stale = !p0 || match.time - p0.at > (me.line ? 3 : 1.2) || p0.b?.gone || p0.foe?.out || (p0.kind === "arm" && p0.b.holder && p0.b.holder !== me);
    if (stale) plan = choose();
    // Something already in hand, by plan or by a catch, is for throwing.
    if (me.line?.kind === "stone" && !["throw", "arm"].includes(plan.kind)) plan = choose();
    if (me.line?.kind === "jelly" && plan.kind !== "wrestle") plan = { kind: "wrestle", foe: me.line, at: match.time };
    const p = plan, { foe } = p;
    if (p.kind === "go") travel(p.x, p.y, p.corals);
    else if (p.kind === "eat") { input.hold = false; aim(p.m.x - me.x, p.m.y - me.y); if (len(p.m.x - me.x, p.m.y - me.y) < me.r + 20) plan = null; }
    else if (p.kind === "flee") { const h = home(), dx = me.x - foe.x, dy = me.y - foe.y; travel(me.x + dx * 3 + (h.x - me.x) * .5, me.y + dy * 3 + (h.y - me.y) * .5, p.corals); }
    else if (p.kind === "pod" || p.kind === "pearl") {
      const b = p.b, d = far(b);
      if (me.line === b) { input.hold = true; if (p.kind === "pearl") { p.at = match.time; const h = home(); aim(h.x - me.x, h.y - me.y); } }
      else if (d > (p.kind === "pearl" ? 70 : 30) && d < reach * (.5 + rnd() * .5) && (me.gifts.length >= R.slots || p.kind === "pearl" || rnd() < .3)) grab(b);
      else { input.hold = false; aim(b.x - me.x, b.y - me.y); }
    } else if (p.kind === "arm" || p.kind === "throw") {
      const b = p.b || me.line;
      if (me.line && me.line.kind === "stone") {
        input.hold = true;
        const d = far(foe), heat = warmth(me.wound, R, me.k.most), [x, y] = lead(foe, me.line, [300, 520, 700, 880][Math.max(1, heat)]);
        aim(x, y); me.aim[0] = input.x; me.aim[1] = input.y;
        const go = release(me, R, null), range = [0, 280, 470, 720][heat] + me.r, held = match.time - me.latchedAt;
        const catching = foe.k && !foe.line && held < 2 && (reads("catch") && foe.slot === care.slot && foe.emptyUntil <= match.time || rnd() < skill * .3);
        if (opens() && match.time < care.from) return;
        if (heat && d < range && !catching && (heat >= p.heat || d < 130 || me.caught) && (go.how === "clean" || rnd() > .35 + skill * .5 || held > 2.5)) { input.hold = false; breathe(); }
        else if (held > 2.8) { input.hold = false; breathe(); }
      } else if (me.line) input.hold = false;
      else if (!b || b.gone) plan = null;
      else if (far(b) < reach * .9 + b.r) { if (!grab(b) && !me.hold && rnd() < .25) plan = null; }
      else { input.hold = false; aim(b.x - me.x, b.y - me.y); }
    } else if (p.kind === "comet") {
      if (me.line === p.b) { const [x, y] = lead(foe, me, 620); if (fling(x, y, Math.min(2, p.heat))) breathe(); }
      else if (me.line) input.hold = false;
      else if (far(p.b) < reach + p.b.r) { if (!grab(p.b) && !me.hold && rnd() < .3) plan = null; } else { input.hold = false; aim(p.b.x - me.x, p.b.y - me.y); }
    } else if (p.kind === "shove") {
      input.hold = false; const d = far(foe), [x, y] = lead(foe, me, 560); aim(x, y);
      if (d < 150 + 50 * skill && match.time - me.burstAt > (me.k.rest || R.burstRest)) { input.burst = true; breathe(); }
      else if (match.time - p.at > .9) plan = null;
    } else if (p.kind === "wrestle") {
      if (me.line === foe) {
        input.hold = true; const h = home(), heat = warmth(me.wound, R, me.k.most);
        // Throw them at a rival, a coral, or the dark: whichever is close.
        let best = null, near = 420; for (const b of match.bodies) if (!b.gone && b !== me && b !== foe && (b.kind === "coral" || b.kind === "jelly")) { const d = len(b.x - foe.x, b.y - foe.y); if (d < near) { near = d; best = b; } }
        const d = len(foe.x - h.x, foe.y - h.y) || 1; if (best) aim(best.x - me.x, best.y - me.y); else aim((foe.x - h.x) / d * 300, (foe.y - h.y) / d * 300);
        if (heat >= Math.min(2, p.heat || 1) || match.time - me.latchedAt > 1.2) { input.hold = false; breathe(); }
      } else if (!grab(foe) && !me.hold) plan = null;
    }
  }
  // Catching is a reflex, not a plan. One look, one answer, timed by hand.
  function reflex() {
    const hot = me.line || me.dazedUntil > match.time ? null : match.incoming(me, .62);
    if (!hot) { if (answer && match.time > answer.until) answer = seen = null; return false; }
    if (hot.body !== seen) {
      seen = hot.body; const r = rnd(), able = hot.in > .1 + .12 * (1 - skill);
      // A return dares you to return it. The longer a rally runs, the keener both are to keep it.
      const nerve = Math.min(.5, hot.body.rally * .28) * Math.min(1, .25 + skill);
      const how = !able ? "none" : r < .05 + .62 * skill ** 1.3 + nerve ? "catch" : r < .3 + .6 * skill + nerve && R.dashes ? "dash" : "none";
      answer = { how, at: match.time + Math.max(0, hot.in - (how === "catch" ? .15 : .3)) + bell() * (.02 + .2 * (1 - skill)), until: match.time + 1 };
    }
    if (!answer || answer.how === "none" || match.time < answer.at) { if (answer?.how === "catch") input.hold = false; return answer?.how === "catch"; }
    if (answer.how === "catch") {
      if (me.hold) { input.hold = false; return true; }
      // It goes back to whoever sent it.
      const from = match.jellies[hot.body.by]; input.hold = true; next = match.time + .12;
      plan = from && !from.out && from !== me && allowed(from) && hot.body.kind === "stone" ? { kind: "throw", foe: from, heat: 1, at: match.time } : null;
    }
    else { const b = hot.body, side = (me.x - b.x) * b.vy - (me.y - b.y) * b.vx < 0 ? 1 : -1; input.x = -b.vy * side; input.y = b.vx * side; input.burst = true; next = match.time + .25; }
    answer = { how: "none", until: match.time + .5 }; return true;
  }
  return {
    style, skill, get doing() { return plan?.kind || "none"; }, get foe() { return plan?.foe ?? null; },
    think() {
      input.burst = false;
      if (me.out) { care?.on.delete(slot); return input; }
      if (reflex() || match.time < next) return input;
      next = match.time + slow * (.7 + rnd() * .6) * (me.line ? .35 : 1);
      decide(); return input;
    },
  };
}
export function fillRivals(match, { seed = 1, human = -1, level = .5, spread = .3, guests = null } = {}) {
  const rnd = random(seed ^ 0x9e3779b9), names = Object.keys(STYLES);
  // One neighbour opens on you with a throw you can see coming. The others wait for it,
  // so nobody starts in an empty sea or under three rivals at once.
  const care = human < 0 ? null : { slot: human, first: (human + (rnd() < .5 ? 1 : match.jellies.length - 1)) % match.jellies.length, from: 4 - 1.5 * level, until: 9, on: new Set(), most: () => match.alive <= 3 ? 3 : level < .25 || match.time < 20 ? 1 : 2 };
  const all = match.jellies.map((_, slot) => slot === human ? null : createRival(match, slot, { seed, care,
    style: guests?.[slot]?.style || names[Math.floor(rnd() * names.length)], skill: guests?.[slot]?.skill ?? Math.max(0, Math.min(1, level + (rnd() - .5) * 2 * spread)) }));
  all.first = care ? care.first : -1;
  // One of `near` learns what the player keeps doing, once a match. It gets no
  // stronger and sees nothing hidden. It only stops falling for the same thing.
  const lately = { long: [], catch: 0, quick: 0 };
  all.read = (events, near) => {
    if (!care) return null;
    for (const e of events) if (e.slot === human) {
      if (e.kind === "release" && e.on === "stone" && e.why === "chose" && e.heat) { lately.long.push(e.heat > 1 && !e.caught); if (lately.long.length > 4) lately.long.shift(); }
      if (e.kind === "catch" && e.from !== human) lately.catch++;
    }
    if (care.reads || match.time < 24 || level < .2 || match.alive < 4) return null;
    const habit = lately.long.filter(Boolean).length >= 3 ? "long" : lately.catch >= 4 ? "catch" : null; if (!habit) return null;
    const me = match.jellies[human], close = near.map(s => match.jellies[s]).filter(j => j && !j.out && len(j.x - me.x, j.y - me.y) < 900).sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y))[0];
    if (!close) return null;
    return care.reads = { slot: close.slot, habit, until: match.time + 45 };
  };
  return all;
}
