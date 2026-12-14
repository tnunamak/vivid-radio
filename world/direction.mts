import type {Score} from "./score.mjs"

// Only audio time can position a shared event. A late join, seek or skipped
// render needs no catch-up loop, trigger queue or accumulated frame delta.
export function direction(sheet:Score, recording:string, timeMs:number) {
  if (recording!==sheet.recording || !Number.isFinite(timeMs) || timeMs<0)
    throw RangeError("Wrong recording or audio time")
  let lo=0, hi=sheet.lifts.length
  while (lo<hi) {
    const mid=(lo+hi)>>>1
    if (sheet.lifts[mid]!.atMs+4800<=timeMs) lo=mid+1
    else hi=mid
  }
  const cue=sheet.lifts[lo]
  if (!cue || timeMs>=sheet.durationMs || timeMs<cue.atMs-2400) return null
  const age=(timeMs-cue.atMs)/1000
  return Object.freeze({atMs:cue.atMs, age, strength:cue.strength})
}

export type Cue = ReturnType<typeof direction>

function ease(x:number) {
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

// Both mouths of the palace share this local coordinate. A listener
// approaching the other end sees the front coming toward them.
function passage(age:number,strength:number) {
  return Object.freeze({
    frontZ:18-10*age, halfWidth:4.5,
    power:strength*ease(age/.3)*ease((4.8-age)/.9),
    gather:strength*ease((age+2.4)/2.4)*ease((4.6-age)/.6),
    shade:ease((age+2.4)/1.5)*ease((4.8-age)/1.4)*Math.sqrt(strength),
    presence:ease((age+2.4)/.8)*ease((4.8-age)/1.1)
  })
}

// Local presentation policy can't move the event, change its identity,
// take the controls, or alter a different listener's simulation.
export function present(cue:Cue, policy:{reduced:boolean, manual:boolean, encounter?:"passage"|"eclipse"|null}) {
  if (!cue || policy.reduced) return rest
  const {age,strength}=cue
  const gather=age<0 ? Math.sin(Math.PI*(age+2.4)/2.4)**2*strength : 0
  const release=age>0 ? (1-Math.exp(-age*9))*(1-age/4.8)**2*strength : 0
  return Object.freeze({
    // A delayed field reaches the flock after the near light opens.
    passage:policy.encounter==="passage" ? passage(age,strength) : null,
    eclipse:policy.encounter==="eclipse" ? cue : null,
    light:release-.4*gather,
    flock:age<0 ? -gather : age<.35 ? 0 : Math.sin(Math.PI*(age-.35)/4.45)**2*strength,
    lens:policy.manual ? 0 : 3*release-2*gather
  })
}
const rest=Object.freeze({light:0,flock:0,lens:0,passage:null,eclipse:null})
