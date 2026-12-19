// End a passage on an actual playable attack. Favour a lift or room at
// the end of a musical line. Keep the scale small enough to read in advance.
export function phrase(times, first, lifts = []) {
  if (first < 0 || first + 3 >= times.length) return null
  let end = first + 3, best = -Infinity
  for (let i = end; i <= first + 6 && i < times.length; i++) {
    const at = times[i]
    const space = Math.min(6000, (times[i + 1] ?? at + 6000) - at)
    const lift = lifts.reduce((max, mark) => Math.max(max,
      mark.strength * Math.max(0, 1 - Math.abs(mark.atMs - at) / 1200)), 0)
    const weight = space + 4000 * lift
    if (weight > best) { best = weight; end = i }
  }
  return {first, end, firstMs: times[first], endMs: times[end]}
}

// Search the school's real graph, without a second description of its rules.
// Each precise landing keeps both the ordinary and extended long options.
// A player's choice of pearl fixes a destination, never a sequence of inputs.
export function courses(plan, initial, cue) {
  const window = phrase(plan.times, plan.times.indexOf(cue.atMs), plan.lifts)
  if (!window) return null
  const places = new Map(), path = [cue.from], atStart = new Set()
  const record = (need, firstReach) => {
    for (const id of path.slice(2)) {
      let place = places.get(id)
      if (!place) {
        place = {id, need, firstReach, steps: path.length}
        places.set(id, place)
      }
      if (need < place.need || (need === place.need && path.length < place.steps)) {
        Object.assign(place, {need, firstReach, steps: path.length})
      }
    }
  }
  function explore(state, i, need, firstReach) {
    const at = plan.times[i]
    const normal = plan.trim(state, false)
    const next = plan.cue(normal, at)
    const far = next.left.reach === "far" ? "left" : "right"
    function visit(from, side, stretch) {
      const to = plan.press(from, at, side, "key", "practice")
      const reach = to.last.cue[side].reach
      if (i === window.first) atStart.add(to.carrier)
      if (to.carrier === cue.from) {
        record(need + stretch, firstReach)
      } else if (i < window.end && !path.includes(to.carrier)) {
        path.push(to.carrier)
        explore(to, i + 1, need + stretch, firstReach ?? reach)
        path.pop()
      }
    }
    visit(normal, "left", 0)
    visit(normal, "right", 0)
    const extended = plan.trim(state, true)
    if (extended !== normal) visit(extended, far, 1)
  }
  explore(initial, window.first, 0)
  // Exclude the first neighbours. A detour should cost a real decision.
  for (const swimmer of atStart) places.delete(swimmer)
  if (!places.size) return null
  const options = [...places.values()]
  const gap = plan.times[window.first + 1] - window.firstMs
  const turn = Math.round((window.endMs - window.firstMs + gap) / 10) % options.length
  const choices = [...options.slice(turn), ...options.slice(0, turn)]
  // Start with a forgiving crossing. Offer a different opening before a
  // harder path through the same part of the school.
  choices.sort((a,b) => a.need - b.need)
  const opposite = choices.findIndex(option => option.firstReach !== choices[0].firstReach)
  if (opposite > 1) choices.splice(1, 0, ...choices.splice(opposite, 1))
  return {...window, choices}
}
