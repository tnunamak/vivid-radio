import type {Score} from "./score.mjs"

// Relative salience matters. Give a quiet recording its own high point, and
// leave space around a big arrival even when the master has repeated drops.
export function arrange(sheet:Score){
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
    const score=v.force*(.75+.25*v.weight)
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
    plan.set(v.atMs,parts(v,prominence,open,visitor))
  }
  return plan
}

function parts(v:{weight:number,brilliance:number,attack:number,variation:number},prominence:number,open:boolean,visitor:boolean){
  // Separate continuous voices. A hand-off, a single voice or a quiet
  // response from residents all follow from the same recording.
  const {weight,brilliance,attack,variation}=v
  const balance=.5+.76*(weight-brilliance)-.28*attack+.44*(variation-.5)
  const overlap=Math.max(0,prominence-.65)
  const sails=open ? smooth((.8-balance+overlap)/.58) : 0
  const vault=open ? smooth((balance-.25+overlap)/.48) : 0
  return Object.freeze({variation,weight,brilliance,attack,prominence,sails,vault:visitor?Math.max(.78,vault):vault,visitor})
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
  const {attack,weight,brilliance}=voice
  const rise=.65+1.75*(1-attack)
  const fall=2.1+2.7*(1-brilliance*.65)
  const presence=smooth((age+2.4)/.96)*smooth((4.8-age)/1.35)
  const gather=smooth((age+rise)/rise)*(1-smooth(age/(.45+weight)))
  const release=smooth(age/(.13+.48*(1-attack)))*smooth((fall-age)/(fall*.79))
  return Object.freeze({...voice,id:recording+"/"+atMs,age,strength,presence,gather,release})
}
