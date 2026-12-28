// A whole real match of the page (match.mjs, play) with a finger on the glass: it hunts the rival that holds the heart, feints while its thread is loose and strikes in earnest when it is tight.
import {play} from "/play/heart/river/match.mjs"
import {HZ, reaches, crossing} from "/play/heart/river/rules.mjs"
import {createView} from "/play/heart/river/view.mjs"
import {createBelief} from "/s/river-belief.js"
export function real({seed, evening = 5, believes = .25}) {
  const m = play({seed, evening, teach: 0, beats: new Set(Array.from({length: 200}, (_, i) => i * 66 + 30)), openings: new Map([[26 * HZ, .6], [52 * HZ, .8], [90 * HZ, 1]]), end: 90 * HZ}), {s} = m, {view, show, take, follow} = createView(), marks = [], p = s.players[0]
  m.send("d", 200, 660); m.recall(believes); follow(m); view.phase = "playing"; const river = {news: false, shown: 0, heart: {x: 0, y: 0, r: 0}, us: null, call: null, belief: createBelief(s.memory), step: () => view}
  let frame = 0, back = 0, rest = 60, seen = 0, was = 0, meant = 0; const put = (x, y, far) => { const d = Math.hypot(x, y) || 1; m.send("m", 200 + x / d * far, 660 + y / d * far) }
  return {river, view, s, m, marks, run() {
    const h = s.heart, t = h.tower, tight = t > 0 && s.memory.holds(t); view.count = 0
    if (back && frame === back) { back = 0; m.send("d", 200, 660); put(p.x - p.ax, p.y - p.ay, 90) }
    else if (!back && frame >= rest && t > 0 && p.strike < 0 && !p.tumble && !p.tired) { const q = s.players[t], u = crossing(s), x = q.x + u * (h.x - q.x) - p.x, y = q.y + u * (h.y - q.y) - p.y
      if (reaches(s, 0, x, y)) { m.send("d", 200, 660); put(x, y, 90); if (!tight) { back = frame + 13; marks.push([frame, "feint at rival " + t]) } else { meant = 1; marks.push([frame, "strike at rival " + t]) } rest = frame + 65 } else if (frame % 6 === 3) put(x, y, 40) }
    else if (!back && p.strike < 0 && frame % 6 === 3) t === 0 ? put(200 - p.x, 250 - p.y, 40) : put(h.x - p.x, h.y - p.y, 40)
    m.run(1 / 60, undefined, take); show(1 / 60); river.news = view.count > 0; frame++
    const now = [1, 2].map(i => +s.memory.holds(i)).join(""); if (now !== was) { marks.push([frame, "holds on: " + now]); was = now }
    if (s.cuts > seen) { seen = s.cuts; marks.push([frame, "robbed by " + s.spark?.i + " from " + s.spark?.from]) } }}
}
