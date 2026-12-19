import type {Score} from "./score.mjs"
import {arrange, APPROACH, AFTER, envelopes} from "./migration.mjs"
import {liftCues,nearest} from "./reading.mjs"
import {risesOf} from "./cast.mjs"

const LAND_REACH_MS=1500, MS=1000

// The cache is a derivation of a validated, immutable score, never playback history.
const moments=new WeakMap<Score,readonly Moment[]>()
type Moment=Readonly<{atMs:number,cueMs:number,strength:number,weight:number,crest:boolean}>
export function momentsFor(sheet:Score){
  const found=moments.get(sheet)
  if(found)return found
  const plan=arrange(sheet), cues=liftCues(sheet), apart=(APPROACH+AFTER)*MS
  for(let i=1;i<cues.length;i++)if(cues[i]!-cues[i-1]!<apart)throw RangeError("Snapped cue windows overlap")
  // The director lands with the company. A lift takes the date of the rise the company found within a second and
  // a half of it, so the camera, the light and the open frame answer the same step in the sound. It keeps its own
  // cue where there is no such rise, or where the move would run its window into a neighbour's.
  // The rise is the company's date, measured or placed, so the open frame and the camera never answer two dates.
  // An older score with no lane of steps keeps its cue.
  const rises=sheet.steps?risesOf(sheet).map(r=>r.at):[]
  const placed:Moment[]=[]
  sheet.lifts.forEach(({atMs,strength},i)=>{
    const voice=plan.get(atMs)!, rise=nearest(rises,atMs,LAND_REACH_MS)
    const clear=rise!==undefined&&rise-(placed[i-1]?.cueMs??-Infinity)>=apart&&(cues[i+1]??Infinity)-rise>=apart
    placed.push(Object.freeze({atMs,strength,cueMs:clear?rise:cues[i]!,weight:voice.cueWeight,crest:voice.visitor}))
  })
  Object.freeze(placed)
  moments.set(sheet,placed)
  return placed
}

// Only audio time positions the moment. The original atMs still names it.
export function direction(sheet:Score, recording:string, timeMs:number) {
  if (recording!==sheet.recording || !Number.isFinite(timeMs) || timeMs<0)
    throw RangeError("Wrong recording or audio time")
  const placed=momentsFor(sheet)
  let lo=0, hi=placed.length
  while (lo<hi) {
    const mid=(lo+hi)>>>1
    if (placed[mid]!.cueMs+AFTER*MS<=timeMs) lo=mid+1
    else hi=mid
  }
  const cue=placed[lo]
  if (!cue || timeMs>=sheet.durationMs || timeMs<cue.cueMs-APPROACH*MS) return null
  return Object.freeze({...cue,age:(timeMs-cue.cueMs)/MS})
}

export type Cue = ReturnType<typeof direction>

function ease(x:number) {
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

const HUSH_HOLD=1, HUSH_RETURN=3, FLOCK_DELAY=.35
function passage(age:number, weight:number, gather:number) {
  return Object.freeze({
    frontZ:18-10*age, halfWidth:4.5,
    power:weight*ease(age/.3)*ease((AFTER-age)/.9),
    gather,
    shade:ease((age+APPROACH)/1.5)*ease((AFTER-age)/1.4)*weight,
    presence:ease((age+APPROACH)/.8)*ease((AFTER-age)/1.1)*weight
  })
}

// Presentation cannot change the event's time or take the controls.
export function present(moment:Cue, policy:{reduced:boolean, manual:boolean, encounter?:"passage"|"eclipse"|null}) {
  if (!moment || policy.reduced) return rest
  const {age,weight=moment.strength,crest}=moment
  const {gather,release}=envelopes(age,weight)
  const hush=age<0?gather:weight*(1-ease((age-HUSH_HOLD)/(HUSH_RETURN-HUSH_HOLD)))
  const cue=Object.freeze({gather,release,hush,peak:crest?release:0})
  const fan=age<FLOCK_DELAY || age>=AFTER ? 0 : Math.sin(Math.PI*(age-FLOCK_DELAY)/(AFTER-FLOCK_DELAY))**2*weight
  return Object.freeze({
    cue,
    passage:policy.encounter==="passage" ? passage(age,weight,gather) : null,
    // Weather takes the square root of eclipse strength; scale its light linearly.
    eclipse:policy.encounter==="eclipse" ? Object.freeze({...moment,strength:weight**2}) : null,
    light:release-.4*gather,
    flock:fan-gather,
    lens:policy.manual ? 0 : 3*release-2*gather
  })
}
const rest=Object.freeze({cue:null,light:0,flock:0,lens:0,passage:null,eclipse:null})
