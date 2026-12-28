// One strike of the player at a rival that holds the heart, in the real sea, by the real rules. tight: this rival holds on, and the strike robs it. loose: it lets go, and the strike goes past. Up to the strike both are the same, step for step.
import {begin, step, HZ, current, crossing} from "/play/heart/river/rules.mjs"
import {createView} from "/play/heart/river/view.mjs"
import {remember} from "/play/heart/river/remembers.mjs"
import {createBelief} from "/s/river-belief.js"
export function scene({which, seed, who = 1, side = 1, start = 3.2}) {
  const tight = which === "tight", s = begin(seed, {}, who), START = Math.round(start * HZ), T = Math.round(.55 * HZ), other = 3 - who, h0 = s.heart
  Object.assign(s, {evening: 5, score: [0, 0, 0], over: false, winner: -1, lesson: {at: 20, n: 0, free: 0, who: 0, tries: 0, saves: 0}}); s.flowers = [24, 31, 18]; h0.loose = 5; s.rings[who] = 5
  s.players[0].x = s.players[who].x + side * 130; s.players[0].y = 400; s.players[other].x = side > 0 ? 50 : 350; s.players[other].y = 530
  const go = (p, x, y) => ({down: true, dx: (x - p.x) / 40, dy: (y - p.y) / 40, strike: false}); let coiled = -1
  const tow = p => ({down: true, dx: (current(s, p.y - 60) - p.x) * 1.2 / 60, dy: p.y > 250 ? -.6 : p.y < 235 ? .4 : -.05, strike: false})
  s.hands = [1, 2].map(i => () => { const q = s.players[i], at = coiled < 0 ? -1 : (s.tick - coiled) / HZ
    if (i === other) { const c = go(q, side > 0 ? 50 : 350, 520); c.dx *= .3; return c }
    if (!tight && at >= .52) return at < .95 ? {down: false, dx: 0, dy: 0, strike: false} : go(q, s.heart.x, s.heart.y)
    return tow(q) })
  const memory = remember(s, .25), m = {s, between: 1, age: 0, time: 0, since: 0, next: 60 * HZ}, {view, show, take, follow} = createView(); follow(m); view.phase = "playing"; memory.holds = i => i === who && tight
  const river = {news: false, shown: 0, heart: {x: 0, y: 0, r: 0}, us: null, call: null, belief: createBelief(memory), step: () => view}, log = []
  return {river, view, s, memory, log, get at() { return coiled < 0 ? -9 : (s.tick - coiled) / HZ },
    /** 1/60 s. */
    run() { view.count = 0
      for (let u = 0; u < 2; u++) { const t = s.tick, me = s.players[0], q = s.players[who], h = s.heart; let a
        if (h.tower === 0) a = tow(me)
        else if (h.tower === who) { const c = crossing(s), x = q.x + c * (h.x - q.x), y = q.y + c * (h.y - q.y); a = go(me, Math.max(35, Math.min(365, x + side * 125)), y + 15); if (t >= START && coiled < 0) a = {down: true, dx: x - me.x, dy: y - me.y, strike: true} }
        else a = {down: true, dx: 0, dy: -.3, strike: false}
        m.time++; m.age++; m.since++; if (t % T === 0) m.since = 0
        take(() => step(s, [a, {...s.hands[0](s)}, {...s.hands[1](s)}], {beat: t % T === 0, opening: null})); if (coiled < 0 && me.strike >= 0) coiled = s.tick
        s.score = s.flowers.map((f, i) => f + s.rings[i] - (h.tower === i ? h.loose : 0)) }
      for (let j = 0; j < view.count; j++) log.push(view.events[j].kind + view.events[j].who); show(1 / 60); river.news = view.count > 0 }}
}
