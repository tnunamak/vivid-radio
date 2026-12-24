// Does the way in work? Beginners with two thumbs play the small seas and the whole one.
// They swim, hold when the button lights, let go when it says so, and press late or early.
// `aims` slides the thumb and leads the target, as someone who has learnt would.
// node scripts/last-light/thumbs.mjs [matches] [match 1 to 4] [rivals 0 to 1] [rules JSON] [one hand]
import { fileURLToPath } from "node:url";
import { createMatch, random, warmth, STEP } from "../../public/last-light/rules.mjs";
import { fillRivals } from "../../public/last-light/rivals.mjs";
import { invite } from "../../public/last-light/cast.mjs";
import { PATH } from "../../public/last-light/path.mjs";
const len = Math.hypot;
export function createThumbs(match, slot, { seed = 1, aims = false, catches = .4, kites = false, slow = 1 } = {}) {
  const me = match.jellies[slot], rnd = random(seed * 31 + 7), input = { x: 0, y: 0, hold: false, burst: false, auto: true, near: true };
  let wait = 0, seen = null, press = 0, way = [0, 0];
  const nearest = (list, ok = () => true) => { let best = null, d = 1e9; for (const b of list) if (b !== me && !b.gone && !b.out && ok(b)) { const e = len(b.x - me.x, b.y - me.y); if (e < d) { d = e; best = b; } } return best; };
  return { think() {
    const hot = me.line ? null : match.incoming(me, .85);
    if (hot && hot.flight !== seen) { seen = hot.flight; press = rnd() < catches ? match.time + Math.max(.08, hot.in - .08 - rnd() * .3) : 0; input.hold = false; wait = 30; }
    if (press && match.time > press) { press = 0; input.hold = true; wait = 18; }
    if (wait-- > 0) return input;
    wait = Math.floor((8 + rnd() * 10) * slow);
    const { tide } = match, safe = tide.to && tide.to.r > 0 ? tide.to : tide, out = len(me.x - safe.x, me.y - safe.y) > safe.r * .85, foe = nearest(match.jellies, f => f !== me.line);
    let to = out ? safe : me.light < 40 ? nearest(match.motes) : null;
    if (me.line) {
      const d = foe ? len(foe.x - me.x, foe.y - me.y) : 1e9; to ||= foe; way = to ? [to.x - me.x, to.y - me.y] : way;
      if (kites && d < 330 && foe) way = [me.x - foe.x, me.y - foe.y];
      if (aims && foe) { const a = Math.atan2(foe.y - me.y, foe.x - me.x) + (rnd() - .5) * .3; input.auto = false; input.x = Math.cos(a) * 420; input.y = Math.sin(a) * 420; input.sx = way[0]; input.sy = way[1]; }
      else { input.auto = true; input.x = way[0]; input.y = way[1]; input.sx = input.sy = undefined; }
      if (warmth(me.wound, match.R) >= 1 && d < 430 && rnd() < .6) input.hold = false; else input.hold = true;
      return input;
    }
    input.auto = true; input.sx = input.sy = undefined; to ||= nearest(match.bodies, b => b.kind === "stone" && !b.holder && !b.hot) || foe;
    if (to) { input.x = to.x - me.x; input.y = to.y - me.y; } input.hold = !input.hold && match.target(me)?.kind === "stone"; return input;
  } };
}
export function game(seed, at, hand = {}, level = .12, rules = {}) {
  const stage = PATH[at], m = createMatch({ seed, players: stage?.players, rules: { ...stage?.rules, ...rules } }), hero = seed % m.R.players; m.jellies[hero].takes = stage?.takes || null; m.jellies[hero].assist = .2;
  const { guests } = invite(random(seed), { players: m.R.players, human: hero, level, spread: .2, styles: stage?.styles }), rivals = fillRivals(m, { seed, human: hero, level, guests, calm: stage?.calm }), me = createThumbs(m, hero, { seed, ...hand }), o = { thrown: 0, landed: 0, caught: 0, took: 0, first: null };
  while (!m.winner && m.time < 300) {
    const i = rivals.map(r => r?.think()); i[hero] = m.jellies[hero].out ? null : me.think();
    for (const e of m.step(i)) { if (e.slot === hero && e.kind === "release" && e.why === "chose" && e.heat) o.thrown++; if (e.kind === "hit" && e.by === hero && !e.graze) { o.landed++; o.first ??= m.time; } if (e.kind === "catch" && e.slot === hero) o.caught++; if (e.kind === "hit" && e.slot === hero) o.took++; }
  }
  return { ...o, place: m.jellies[hero].place || 1, of: m.R.players, lived: m.jellies[hero].outAt ?? m.time, time: m.time };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , n = 24, match = 1, level = .12, rules = "{}", only] = process.argv, mean = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  for (const [name, hand] of [["lets go", {}], ["aims", { aims: true }], ["aims and backs away", { aims: true, kites: true }], ["never catches", { catches: 0 }], ["slow", { catches: .15, slow: 4 }]].filter(([k]) => !only || k === only)) {
    const g = Array.from({ length: +n }, (_, i) => game(500 + i, match - 1, hand, +level, JSON.parse(rules))), f = g.map(x => x.first ?? 99).sort((a, b) => a - b);
    console.log("match", match, name.padEnd(20), "place", mean(g.map(x => x.place)), "of", g[0].of, "wins", g.filter(x => x.place === 1).length, "· lived", mean(g.map(x => x.lived)), "of", mean(g.map(x => x.time)), "· landed", (100 * g.reduce((a, x) => a + x.landed, 0) / g.reduce((a, x) => a + x.thrown, 0)).toFixed(0) + "%", "of", mean(g.map(x => x.thrown)), "· first hit", f[n >> 1].toFixed(0), "· caught", mean(g.map(x => x.caught)));
  }
}
