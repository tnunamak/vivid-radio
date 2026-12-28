// A whole real match of the page (match.mjs, play) with a finger that only looks on: it swims at the side, never strikes and never takes the heart on purpose.
import {play} from "/play/heart/river/match.mjs"
import {HZ} from "/play/heart/river/rules.mjs"
import {createView} from "/play/heart/river/view.mjs"
import {createBelief} from "/s/river-belief.js"
export function look({seed, evening = 5, believes = .25}) {
  const m = play({seed, evening, teach: 0, beats: new Set(Array.from({length: 200}, (_, i) => i * 66 + 30)), openings: new Map([[26 * HZ, .6], [52 * HZ, .8], [90 * HZ, 1]]), end: 90 * HZ}), {s} = m, {view, show, take, follow} = createView(), marks = [], p = s.players[0]
  m.send("d", 200, 660); m.recall(believes); follow(m); view.phase = "playing"; const river = {news: false, shown: 0, heart: {x: 0, y: 0, r: 0}, us: null, call: null, belief: createBelief(s.memory), step: () => view}
  let frame = 0, seen = 0, was = "00"; const v = [-1, -1, -1]
  return {river, view, s, m, marks, run() {
    const h = s.heart, had = h.tower; view.count = 0
    if (frame % 6 === 3) { const side = h.x > 200 ? 70 : 330, x = side - p.x, y = Math.max(200, Math.min(600, h.y + 60)) - p.y, d = Math.hypot(x, y); m.send("m", 200 + (d > 25 ? x / d * 40 : 0), 660 + (d > 25 ? y / d * 40 : 0)) }
    m.run(1 / 60, undefined, take); show(1 / 60); river.news = view.count > 0; frame++
    for (const i of [1, 2]) { const x = s.players[i].strike; if (v[i] < 0 && x >= 0) marks.push([frame, "strike", i, h.tower]); if (v[i] >= 0 && x < 0 && v[i] < 39) marks.push([frame, "feint", i, h.tower]); v[i] = x }
    const now = [1, 2].map(i => s.memory.fooled(i)).join(""); if (now !== was) { marks.push([frame, "loops", now, was]); was = now }
    if (s.cuts > seen) { seen = s.cuts; marks.push([frame, "robbed", s.spark?.i, had]) } }}
}
