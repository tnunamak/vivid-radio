// A measured stall buys one brief calm opening, never another one that visit.
const ease = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x))
export function createSlowOpening({cap = 6000, wait = 12000} = {}) {
  let state = "waiting", stopped = false, ran = false, reason = null, began = 0, last = 0, floor = .12, speed = 1, end = null
  return {
    get done() { return state === "done" },
    get active() { return state === "active" },
    get beganAt() { return ran ? began : null },
    get reason() { return reason },
    finish(why = "other") { if (state !== "done") reason = why; state = "done"; speed = 1 },
    next(at, {stop = false, pending = false, playing = false, hand = false, eligible = true} = {}) {
      if (!eligible || state === "waiting" && at > wait) this.finish(eligible ? "wait" : "other")
      stopped ||= stop // one stop, also in the opening shot, shows what this device does while it builds. Nobody has to see another
      if (state === "waiting" && stopped && pending && !hand) {
        state = "active"; ran = true; began = last = at; floor = playing ? .25 : .12
      }
      if (state !== "active") return {speed: 1, rush: false}
      const age = at - began, remaining = cap - age
      if (remaining <= 0) { this.finish("cap"); return {speed: 1, rush: false} }
      const target = playing ? .25 : .12
      floor += (target - floor) * Math.min(1, Math.max(0, at - last) / 180)
      last = at
      if ((hand || !pending) && !end) end = {at, speed, duration: Math.min(remaining, hand ? 100 : 450), why: hand ? "hand" : "built"}
      if (end) {
        speed = end.speed + (1 - end.speed) * ease((at - end.at) / end.duration)
        if (at - end.at >= end.duration) this.finish(end.why)
        return {speed, rush: false}
      }
      speed = 1 - (1 - floor) * ease(Math.min(age / 350, remaining / 650))
      return {speed, rush: speed <= .5}
    }
  }
}
