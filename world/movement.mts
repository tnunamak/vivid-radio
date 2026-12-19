import type {Score} from "./score.mjs"
import type {Rise,Fall} from "./cast.mjs"
import {arrange,APPROACH,AFTER} from "./migration.mjs"
import {liftCues,nearest,upperBound,type Hit} from "./reading.mjs"

const LAND_REACH_MS=1500, MS=1000
export type Moment=Readonly<{atMs:number,cueMs:number,strength:number,weight:number,crest:boolean}>
/** A single landing date for the director, the traveller and the company. */
export function timedLifts(sheet:Score,changes:readonly Rise[]):readonly Moment[]{
  const plan=arrange(sheet), cues=liftCues(sheet), apart=(APPROACH+AFTER)*MS
  for(let i=1;i<cues.length;i++)if(cues[i]!-cues[i-1]!<apart)throw RangeError("Snapped cue windows overlap")
  // The director lands with the company. A lift takes the date of the rise the company found within a second and
  // a half of it, so the camera, the light and the open frame answer the same step in the sound. It keeps its own
  // cue where there is no such rise, or where the move would run its window into a neighbour's.
  // The rise is the company's date, measured or placed, so the open frame and the camera never answer two dates.
  // An older score with no lane of steps keeps its cue.
  const rises=sheet.steps?changes.map(r=>r.at):[]
  const placed:Moment[]=[]
  sheet.lifts.forEach(({atMs,strength},i)=>{
    const voice=plan.get(atMs)!, rise=nearest(rises,atMs,LAND_REACH_MS)
    const clear=rise!==undefined&&rise-(placed[i-1]?.cueMs??-Infinity)>=apart&&(cues[i+1]??Infinity)-rise>=apart
    placed.push(Object.freeze({atMs,strength,cueMs:clear?rise:cues[i]!,weight:voice.cueWeight,crest:voice.visitor}))
  })
  return Object.freeze(placed)
}

type Part=Readonly<{start:number,kind:string,lift:number,measured?:boolean}>
type Mark={at:number,strength:number}
export type Movement=Readonly<{arrival:Hit,draw:number,register:number}>

const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const ease=(v:number)=>{const u=clamp(v);return u*u*(3-2*u)}
const ROOM=8000, OVERTURE=1500, SETTLE=1700

// Only a timed part can name a place. In a recording with no such map let
// sustained changes of level or texture name stretches of their own. A fall
// changes the register but cannot launch an entrance. Keep the largest answer
// for the same one substantial, spacious change that brings the visitor.
function marksOf(sheet:Score,anchored:readonly Part[],rises:readonly Rise[],falls:readonly Fall[]){
  const moments=timedLifts(sheet,rises)
  const crest=moments.find(m=>m.crest)
  const marks:Mark[]=[]
  if(crest)marks.push({at:crest.cueMs,strength:1})
  if(anchored.length){
    for(const p of anchored){
      const at=Math.round(p.start)
      if(crest&&Math.abs(crest.cueMs-at)<LAND_REACH_MS)continue
      marks.push({at,strength:clamp(.38+.31*p.lift)})
    }
  }else{
    const candidates:Mark[]=[
      ...rises.map(r=>({at:r.at,strength:.18+.51*r.size})),
      ...falls.filter(f=>f.to<.55).map(f=>({at:f.at,strength:0})),
      ...moments.filter(m=>m.strength>=.55).map(m=>({at:m.cueMs,strength:.46*m.weight}))
    ]
    candidates.sort((a,b)=>b.strength-a.strength||a.at-b.at)
    for(const mark of candidates){
      if(mark.at<OVERTURE||mark.at>=sheet.durationMs-1200)continue
      if(marks.every(m=>Math.abs(mark.at-m.at)>=ROOM))marks.push(mark)
    }
  }
  return marks.sort((a,b)=>a.at-b.at)
}

// Measure a passage over its first few seconds. Bright, high phrases sit
// above bass-heavy ones. The same sung part remembers the range it entered
// in, including after a seek that skips the first visit.
function registerOf(sheet:Score,from:number,end:number){
  let sum=0,weight=0
  for(let i=Math.floor(from/500);i*500<Math.min(from+6000,end);i++){
    const row=sheet.arc?.[i], tone=sheet.tone?.[i]
    if(!row||!row[0])continue
    const high=tone?.[1]??row[1], low=tone?.[0]??128
    sum+=row[0]*clamp(.5+(high-72)/220+(row[1]-84)/240-(low-135)/300)
    weight+=row[0]
  }
  return weight?sum/weight:.5
}

/** The whole performance depends on recorded time, never on a previous frame. */
export function movements(sheet:Score,parts:readonly Part[],rises:readonly Rise[],falls:readonly Fall[]){
  if(!sheet.arc?.some(row=>row[0]>0))return ()=>null
  const anchored=parts.filter(p=>p.measured)
  const marks=marksOf(sheet,anchored,rises,falls), starts=marks.map(m=>m.at)
  // An accent can fall in the middle of a place. A measured place keeps
  // its own boundaries even when the visitor arrives slightly before it.
  const edges=anchored.length?anchored.map(p=>Math.round(p.start)):starts
  const opening=registerOf(sheet,0,edges[0]??sheet.durationMs)
  const memory=new Map<string,number>()
  const places=edges.map((at,i)=>{
    const kind=anchored[i]?.kind
    const value=kind?memory.get(kind):undefined
    const register=value??registerOf(sheet,at,edges[i+1]??sheet.durationMs)
    if(kind)memory.set(kind,register)
    return register
  })
  const dropped=falls.map(f=>f.at)
  const spans=marks.map((m,i)=>{
    const lastDrop=dropped[upperBound(dropped,m.at)-1]??0
    return Math.max(1,Math.min(1200+4400*m.strength,m.at-lastDrop,(m.at-(starts[i-1]??0))*.8))
  })
  return (ms:number):Movement=>{
    const i=upperBound(starts,ms), prev=marks[i-1], next=marks[i]
    const ago=prev?ms-prev.at:Infinity, soon=next?next.at-ms:Infinity
    const since=ago/MS, until=soon/MS, last=prev?.strength??0
    const arrival={since,until,count:i,last,next:next?.strength??0,phase:prev&&next?ago/(ago+soon):0}
    const pull=next?next.strength*ease(1-soon/spans[i]!):0
    const draw=Math.max(pull,last*(1-ease(ago/320)))
    const j=edges===starts?i:upperBound(edges,ms)
    const before=places[j-2]??opening, after=places[j-1]??opening
    const entry=edges[j-1]??0, settle=Math.min(SETTLE,(edges[j]??Infinity)-entry)
    const register=j?before+(after-before)*ease((ms-entry)/settle):opening
    return {arrival,draw,register}
  }
}
