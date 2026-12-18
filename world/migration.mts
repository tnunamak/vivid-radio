import type {Score} from "./score.mjs"

export const APPROACH=2.4, AFTER=4.8
const RELEASE_ATTACK=9, MINOR_FLOOR=.24, MINOR_CAP=.82
export function envelopes(age:number,weight:number){
  const attack=age>0?-Math.expm1(-RELEASE_ATTACK*age):0
  const handoff=age<0?Math.max(0,1+age/APPROACH)**2:Math.exp(-RELEASE_ATTACK*age)
  // The short edge taper makes gather exactly rest at the exclusive end of the cue.
  const gather=weight*handoff*smooth((AFTER-age)/.6)
  const release=weight*attack*Math.max(0,1-age/AFTER)**2
  return {gather,release}
}

const plans=new WeakMap<Score,ReturnType<typeof arrangePlan>>()
export function arrange(sheet:Score){
  let plan=plans.get(sheet)
  if(!plan){plan=arrangePlan(sheet);plans.set(sheet,plan)}
  return plan
}

// Relative salience matters. Give a quiet recording its own high point, and
// leave space around a big arrival even when the master has repeated drops.
function arrangePlan(sheet:Score){
  let seed=2166136261
  for(const ch of sheet.recording)seed=Math.imul(seed^ch.charCodeAt(0),16777619)
  const voices=sheet.lifts.map(lift=>{
    const {weight,brilliance,attack,contrast}=lift.texture??{weight:.5,brilliance:.4,attack:.35,contrast:0}
    const force=.72*lift.strength+.16*contrast+.12*attack
    let bits=Math.imul(seed^lift.atMs,0x45d9f3b)
    bits=Math.imul(bits^(bits>>>16),0x45d9f3b)
    const variation=((bits^(bits>>>16))>>>0)/4294967296
    return {atMs:lift.atMs,force,weight,brilliance,attack,variation}
  })
  const peak=Math.max(.01,...voices.map(v=>v.force))
  const plan=new Map<number,ReturnType<typeof parts>>()
  // Give one spacious, substantial crest a visitor. An abrupt opening
  // or a short coda is too cramped for an approach and a departure.
  let crest=-1,rank=0
  for(const v of voices){
    if(v.atMs<9000||v.atMs+5000>=sheet.durationMs||v.force<.36)continue
    const score=v.force
    if(score>rank){rank=score;crest=v.atMs}
  }
  let last=-Infinity
  for(const [i,v] of voices.entries()){
    const next=voices[i+1]
    const room=v.atMs-last>15500 && !(next && next.atMs-v.atMs<14000 && next.force>v.force)
    const prominence=(v.force/peak+v.force)*.5
    const visitor=v.atMs===crest
    const open=visitor || (room && prominence>.45 && (crest<0 || Math.abs(crest-v.atMs)>15500))
    if(open)last=v.atMs
    const cueWeight=visitor?1:Math.max(MINOR_FLOOR,Math.min(MINOR_CAP,v.force/peak))
    plan.set(v.atMs,parts(v,prominence,open,visitor,cueWeight))
  }
  return plan
}

function parts(v:{weight:number,brilliance:number,attack:number,variation:number},prominence:number,open:boolean,visitor:boolean,cueWeight:number){
  // Separate continuous voices. A hand-off, a single voice or a quiet
  // response from residents all follow from the same recording.
  const {weight,brilliance,attack,variation}=v
  const balance=.5+.76*(weight-brilliance)-.28*attack+.44*(variation-.5)
  const overlap=Math.max(0,prominence-.65)
  const sails=open ? smooth((.8-balance+overlap)/.58) : 0
  const vault=open ? smooth((balance-.25+overlap)/.48) : 0
  return Object.freeze({variation,weight,brilliance,attack,prominence,cueWeight,sails,vault:visitor?Math.max(.78,vault):vault,visitor})
}
export type Parts=ReturnType<typeof parts>
function smooth(x:number){
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

export function perform(plan:ReturnType<typeof arrange>,recording:string,cue:{atMs:number,age:number,strength:number} | null){
  if(!cue)return null
  const {age,strength,atMs}=cue
  const voice=plan.get(atMs)
  if(!voice)return null
  const {cueWeight}=voice
  const presence=cueWeight*smooth((age+APPROACH)/.96)*smooth((AFTER-age)/1.35)
  const {gather,release}=envelopes(age,cueWeight)
  return Object.freeze({...voice,id:recording+"/"+atMs,age,strength,presence,gather,release})
}
