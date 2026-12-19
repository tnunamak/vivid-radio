import {courses} from "./course.mjs"

// The school owns timing, reach and contact. This module owns a listener's
// route. A saved take is the decisions since the last transport reset.
const sides = ["left", "right"]
const inputs = ["key", "touch", "mouse", "pen"]
const modes = ["play", "practice"]
const version = 2

export function gamePlan(model, track, layout, tide = false) {
  const plan = model.relay(track.sheet, layout, tide)
  return {...plan, score: track.score, lifts: track.sheet.lifts}
}

function agrees(event, actual) {
  const a = event.cue, b = actual.cue
  return event.mode === actual.mode && event.outcome === actual.outcome &&
    event.offsetMs === actual.offsetMs && event.extend === actual.extend &&
    a?.id === b.id && a.recording === b.recording &&
    a.atMs === b.atMs && a.from === b.from && a.preciseMs === b.preciseMs &&
    sides.every(side => a[side]?.to === b[side].to && a[side].reach === b[side].reach &&
      a[side].windowMs === b[side].windowMs)
}

export function take(plan, recording, mode, aim = "home", opening = null) {
  if (!modes.includes(mode) || !["home", "pearl"].includes(aim)) throw RangeError("Invalid take")
  if (opening && (mode !== "practice" || opening.plan !== plan)) throw RangeError("Invalid practice start")
  const lead = opening?.lead ?? []
  let state = opening?.state ?? plan.initial, route = null, last = null, offerId, offer
  let preferred = opening?.star, departure = opening
  const steps = []
  function setup(cue, from = state) {
    return {plan, state: from, atMs:cue.atMs, star:target(cue), lead:lead.concat(steps)}
  }
  function options(cue) {
    if (aim !== "pearl" || route || !cue) return null
    if (cue.id !== offerId) {
      offer = courses(plan, state, cue)
      offerId = cue.id
    }
    return offer
  }
  function target(cue) {
    if (route) return route.visited || cue?.atMs > route.endMs ? null : route.star
    const choices = options(cue)?.choices
    return choices?.find(o => o.id === preferred)?.id ?? choices?.[0].id ?? null
  }
  function choose(cue, swimmer) {
    if (!options(cue)?.choices.some(o => o.id === swimmer)) return false
    preferred = swimmer
    departure = setup(cue)
    return true
  }
  function trim(extend) {
    if (typeof extend !== "boolean" || state.last?.outcome !== "precise") return false
    state = plan.trim(state, extend)
    return true
  }
  function press(atMs, side, input, extend = state.extend, reported) {
    if (!Number.isSafeInteger(atMs) || !sides.includes(side) || !inputs.includes(input) ||
        typeof extend !== "boolean" || atMs <= (state.last?.atMs ?? -1) ||
        lead.length + steps.length >= plan.times.length) return null
    const from = plan.trim(state, extend)
    const next = plan.press(from, atMs, side, input, mode)
    if (next === from || from.extend !== extend) return null
    const event = next.last, {cue, outcome} = event
    if (cue.recording !== recording || (reported && !agrees(reported, event))) return null

    if (!route) departure = setup(cue, from)
    const start = route ?? {
      home: cue.from, star: departure.star, endMs: options(cue)?.endMs ?? null,
      visited: false, firstMs: cue.atMs, firstReach: cue[side].reach,
      passes: 0, trail: [cue.from]
    }
    steps.push([atMs, side, input, extend, route ? null : start.star])
    state = next
    preferred = offerId = null
    if (outcome === "miss") {
      route = null
      return last = {event, firstMs: start.firstMs, passes: start.passes, returned: false}
    }
    const turned = !!start.turned || cue[side].reach !== start.firstReach
    const precise = !!start.precise || outcome === "precise"
    const inTime = start.endMs !== null && cue.atMs <= start.endMs
    const visited = start.visited || (inTime && next.carrier === start.star)
    const returned = next.carrier === start.home
    const trail = [...start.trail, next.carrier]
    const complete = {...start, passes: start.passes + 1, visited, turned, precise, trail}
    route = returned ? null : complete
    return last = {...complete, event, returned, found: visited && !start.visited,
      crossing: returned && turned && precise, pearl: returned && visited && inTime}
  }
  return {
    get state() { return state },
    get route() { return route },
    get last() { return last },
    get departure() { return departure },
    options, target, choose, trim, press,
    accept: event => press(event.atMs, event.side, event.input, event.extend, event),
    tape: () => ({
      version, recording, rules: plan.rules, score: plan.score ?? null, layout: plan.layout,
      times: plan.times, ring: plan.ring, mode, aim, steps: steps.slice(),
      ...plan.spans && {spans:plan.spans}, ...lead.length && {lead:lead.slice()}
    })
  }
}

// Compare the actual geometry and targets too. A recording hash alone does
// not identify a layout, analysis or version of the rules. A stale take is
// never reinterpreted as a win or a miss on a newer chart.
const same = (a,b) => Array.isArray(a) && a.length === b.length && a.every((v,i) => v === b[i])
export function replay(plan, recording, tape) {
  if (tape?.version !== version || tape.recording !== recording || tape.rules !== plan.rules ||
      tape.layout !== plan.layout || tape.score !== (plan.score ?? null) ||
      (plan.spans ? !same(tape.spans,plan.spans) : tape.spans !== undefined) ||
      !same(tape.times, plan.times) || !same(tape.ring, plan.ring) || !modes.includes(tape.mode) ||
      !["home", "pearl"].includes(tape.aim) || !Array.isArray(tape.steps) ||
      !tape.steps.length || tape.steps.length > plan.times.length) return null
  const lead = tape.lead ?? []
  if (!Array.isArray(lead) || (lead.length && tape.mode !== "practice") ||
      lead.length + tape.steps.length > plan.times.length) return null
  let run = take(plan, recording, tape.mode, tape.aim)
  const results = []
  for (const [i,step] of lead.concat(tape.steps).entries()) {
    if (lead.length && i === lead.length) {
      // Reconstruct the true sender, direction and previous contact without
      // giving practice credit for anything that happened before the retry.
      if (run.route) return null
      run = take(plan, recording, tape.mode, tape.aim, {plan, state:run.state, lead})
    }
    if (!Array.isArray(step) || step.length !== 5) return null
    const [at, side, input, extend, star] = step
    if (typeof extend !== "boolean" || !Number.isSafeInteger(at)) return null
    const cue = plan.cue(run.state, at)
    if (!cue || (star !== null && !run.choose(cue, star)) ||
        (!run.route && star !== run.target(cue))) return null
    const result = run.press(at, side, input, extend)
    if (!result) return null
    if (i >= lead.length) results.push(result)
  }
  return {tape: run.tape(), results, last: run.last}
}

// Start on a real attack with time for the same approach to be seen again.
export function approach(times, atMs, previewMs) {
  if (!times.length) return null
  const target = times.find(t => t >= atMs) ?? times.at(-1)
  return {target, startMs: Math.max(0, target - previewMs - 500)}
}
