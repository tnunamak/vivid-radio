import {ARC_LEVEL_DB_SPAN} from "./arc.mjs"
import {liftCues,reader,steadyBars,tapBeats,upperBound,type Hit,type Near,type Reading} from "./reading.mjs"
import type {Score} from "./score.mjs"
import {movements,type Movement} from "./movement.mjs"
import {temper} from "./temper.mjs"

export type Lead="voice"|"pulse"|"line"|null
type Timing=Readonly<{start:number,end:number,measured:boolean}>
type Section=Readonly<{kind:string,start:number,end:number,lift:number,measured?:boolean}>
export type Cast={lead:Lead,leadEvent:Hit|null,swell:number|null,presence:number|null,
  place:Hit|null,placeKind:string|null,placeReturn:boolean,rise:Hit|null,heartbeat:Hit|null,
  drive:number|null,tone:number|null,movement:Movement|null}
const blank=():Cast=>({lead:null,leadEvent:null,swell:null,presence:null,place:null,placeKind:null,placeReturn:false,rise:null,heartbeat:null,drive:null,tone:null,movement:null})
const unit=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(x:number)=>{const t=unit(x);return t*t*(3-2*t)}
const slice=500, rise=600, release=500, hold=3000
const knownLine=(t:Timing)=>t.measured===true&&Number.isFinite(t.start)&&Number.isFinite(t.end)&&t.end>t.start&&t.start>=0
const event=(lane:Near,strength=1):Hit=>({...lane,last:lane.count?strength:0,next:Number.isFinite(lane.until)?strength:0})
/** The dated event before a time and the one after it. */
const around=(at:readonly number[],t:number,strength:(i:number)=>number):Hit=>{
  const k=upperBound(at,t), since=k>0?(t-at[k-1]!)/1000:Infinity, until=k<at.length?(at[k]!-t)/1000:Infinity
  return {since,until,phase:Number.isFinite(since+until)?unit(since/(since+until)):0,count:k,last:k>0?strength(k-1):0,next:k<at.length?strength(k):0}
}

export type Beat=Readonly<{at:number,strength:number,carried:boolean}>
const KICK_REACH=50, CARRY_TAPS=2, CARRY=.5
/** The song's heartbeat: the low hit that lands on a tapped beat, at its strength within this song. A beat or two
 *  without one, between two that have one, is carried at half strength, so a running beat does not stumble.
 *  A longer gap is a rest. So is a beat in silence. */
export function heartbeatOf(sheet:Score):readonly Beat[]{
  const {pulse,hits,arc}=sheet
  if(!pulse||!hits)return []
  const taps=tapBeats(pulse), {at,strength}=hits.low
  const sounds=(t:number)=>!arc?.length||arc[Math.max(0,Math.min(arc.length-1,Math.floor(t/slice)))]![0]>0
  const kicks=taps.map(t=>{
    const i=upperBound(at,t), j=t-(at[i-1]??-Infinity)<=(at[i]??Infinity)-t?i-1:i, hit=at[j]
    return hit!==undefined&&Math.abs(hit-t)<=KICK_REACH&&sounds(hit)?{at:hit,strength:strength[j]!/255}:null
  })
  // The same kick measures stronger where a bass note lands with it. Half of each strength is the usual one around it.
  const steady=kicks.map((kick,i)=>{
    if(!kick)return 0
    const near=kicks.slice(Math.max(0,i-2),i+3).flatMap(k=>k?[k.strength]:[]).sort((a,b)=>a-b)
    return (kick.strength+(near[(near.length-1)>>1]!+near[near.length>>1]!)/2)/2
  })
  const beats:Beat[]=[]
  let last=-1
  kicks.forEach((kick,i)=>{
    if(!kick)return
    if(last>=0&&i-last-1<=CARRY_TAPS)for(let j=last+1;j<i;j++)
      if(sounds(taps[j]!))beats.push({at:taps[j]!,strength:CARRY*Math.min(steady[last]!,steady[i]!),carried:true})
    beats.push({at:kick.at,strength:steady[i]!,carried:false})
    last=i
  })
  return beats
}

export type Rise=Readonly<{at:number,size:number,to:number}>
/** `silence` is where the silence it falls into begins, or null when the music goes on at a lower level. */
export type Fall=Readonly<{at:number,to:number,silence:number|null}>
type Lane=NonNullable<Score["steps"]>["up"]
const strongestIn=(lane:Lane|undefined,from:number,to:number)=>{
  if(!lane)return undefined
  let best:number|undefined, strength=0
  for(let j=upperBound(lane.at,from-1);j<lane.at.length&&lane.at[j]!<=to;j++){
    const size=lane.size[j]!
    if(size>strength){strength=size;best=lane.at[j]}
  }
  return best
}
const RISE_WINDOW=8, RISE_STEP=.15, RISE_FULL=.6, RISE_APART=8000, RISE_BAR_REACH=750, RISE_CUE_REACH=1000, RISE_EARLY=150, RISE_LEAST_BEFORE=2, RISE_STEP_REACH=1000, ENTRY_STEP_EARLY=250, ENTRY_LEAST_AFTER=2, ENTRY_APART=2000,
  RISE_ARRIVED=.4, ARRIVAL_EARLY=150
/** Where the song steps up, found in its own level and timed by a measured step when in reach. */
export function risesOf(sheet:Score):readonly Rise[]{
  const target=levels(sheet.arc,1,[],[]).target, sounds=(sheet.arc??[]).map(row=>row[0]>0)
  const mean=(from:number,to:number)=>{let sum=0;for(let i=from;i<to;i++)sum+=target[i]!;return sum/(to-from)}
  const found:{i:number,step:number,to:number,entry:boolean}[]=[]
  for(let i=1;i+ENTRY_LEAST_AFTER<=target.length;i++){
    // Sound that enters out of a silence steps up from nothing, however loud the music before the silence.
    // Any other step up is measured from music that was sounding.
    const entry=sounds[i]!&&!sounds[i-1]
    // An entry close to the end is measured on what is left of the song. Any other step needs its whole window.
    if(!entry&&i+RISE_WINDOW>target.length)continue
    let before=0,heard=0
    for(let j=Math.max(0,i-RISE_WINDOW);j<i;j++)if(sounds[j]){before+=target[j]!;heard++}
    if(!entry&&heard<RISE_LEAST_BEFORE)continue
    const to=mean(i,Math.min(target.length,i+RISE_WINDOW)), step=entry?to:to-before/heard
    if(step>=RISE_STEP)found.push({i,step,to,entry})
  }
  // The largest step claims its stretch of the song. A slow climb is one rise, not several.
  found.sort((a,b)=>b.step-a.step||a.i-b.i)
  const kept:typeof found=[]
  // An entry is an event of its own. A larger rise soon after it does not take its landing,
  // and the entry is then as large as the sound before that rise.
  for(const f of found){
    if(!kept.every(k=>Math.abs(k.i-f.i)*slice>=(f.entry?ENTRY_APART:RISE_APART)))continue
    const next=f.entry?Math.min(...kept.filter(k=>k.i>f.i&&k.i<f.i+RISE_WINDOW).map(k=>k.i)):Infinity
    if(next===Infinity)kept.push(f)
    else{const to=mean(f.i,next);if(to>=RISE_STEP)kept.push({...f,to,step:to})}
  }
  const {pulse}=sheet, beats=pulse?.beats??[]
  const bars=pulse?steadyBars(pulse.bars,beats.length).map(i=>beats[i]!):[]
  const cues=liftCues(sheet)
  const near=(times:readonly number[],at:number,reach:number)=>{
    const i=upperBound(times,at), before=times[i-1]??-Infinity, after=times[i]??Infinity
    const best=at-before<=after-at?before:after
    return Math.abs(best-at)<=reach?best:undefined
  }
  const struck=sheet.hits?[...sheet.hits.low.at,...sheet.hits.mid.at].sort((a,b)=>a-b):[]
  // Prepared level steps take precedence; keep the previous timing when no measured step is in reach.
  const up=sheet.steps?.up
  const strongestStep=(from:number,to:number)=>strongestIn(up,from,to)
  // A pickup, or a first and lower stage, can sound before the song arrives at its level. The landing is the arrival:
  // the measured step inside the first half second that comes close to the loudest of the four seconds ahead.
  // That half second holds the step, because the one before it would be as loud if the step were earlier.
  const arrival=(from:number,entry:boolean)=>{
    const end=Math.min(target.length,from+RISE_WINDOW)
    let top=0,j=from
    for(let k=from;k<end;k++)top=Math.max(top,target[k]!)
    while(target[j]!<top-RISE_ARRIVED)j++
    // An entry that is loud at once keeps its own wider search. So does a step up out of music already that loud.
    return (entry?j>from:target[j-1]!<top-RISE_ARRIVED)?strongestStep(j*slice-ARRIVAL_EARLY,(j+1)*slice):undefined
  }
  return kept.map(({i,step,to,entry})=>{
    // An entry lands on its first hit, or where the sound begins.
    if(entry){
      const start=i*slice,end=(i+1)*slice
      const arrived=arrival(i,true)
      if(arrived!==undefined)return {at:arrived,size:unit(step/RISE_FULL),to}
      // Something faint can sound a moment before the entrance proper. The largest climb within a second is the entrance.
      const measured=strongestStep(start-ENTRY_STEP_EARLY,start+RISE_STEP_REACH)
      const first=struck[upperBound(struck,start-1)]
      const at=measured===undefined?(first!==undefined&&first<end?first:start):Math.max(start,measured)
      return {at,size:unit(step/RISE_FULL),to}
    }
    // The windows say that the song stepped up near here. The sharpest single step says where.
    let edge=i,sharpest=0
    for(let j=Math.max(1,i-RISE_WINDOW/2);j<=Math.min(target.length-1,i+RISE_WINDOW/2);j++){
      const jump=target[j]!-target[j-1]!
      if(jump>sharpest){sharpest=jump;edge=j}
    }
    if(sharpest<step/3)edge=i
    const arrived=arrival(edge,false)
    if(arrived!==undefined)return {at:arrived,size:unit(step/RISE_FULL),to}
    const at=edge*slice, measured=strongestStep(at-RISE_STEP_REACH,at+RISE_STEP_REACH)
    if(measured!==undefined)return {at:measured,size:unit(step/RISE_FULL),to}
    const placed=near(cues,at,RISE_CUE_REACH)??near(bars,at,RISE_BAR_REACH)??Math.max(0,at-RISE_EARLY)
    // Out of a silence, the landing waits for the sound.
    return {at:sounds[edge-1]?placed:Math.max(placed,at),size:unit(step/RISE_FULL),to}
  }).sort((a,b)=>a.at-b.at)
}
/** Where the song steps down or stops, found in its own level. Only a measured step down dates a fall, so a slow
 *  fade has none, and neither has a score without measured steps. */
export function fallsOf(sheet:Score):readonly Fall[]{
  const down=sheet.steps?.down
  if(!down?.at.length)return []
  const target=levels(sheet.arc,1,[],[]).target, sounds=(sheet.arc??[]).map(row=>row[0]>0)
  const found:{i:number,step:number,to:number,exit:boolean}[]=[]
  for(let i=1;i<target.length;i++){
    // Sound that stops falls to nothing. Any other step down is measured against the music that follows it.
    const exit=!sounds[i]&&sounds[i-1]!
    if(!exit&&i+RISE_WINDOW>target.length)continue
    let before=0,heard=0
    for(let j=Math.max(0,i-RISE_WINDOW);j<i;j++)if(sounds[j]){before+=target[j]!;heard++}
    if(heard<(exit?1:RISE_LEAST_BEFORE))continue
    let after=0
    if(!exit)for(let j=i;j<i+RISE_WINDOW;j++)after+=target[j]!
    const to=exit?0:after/RISE_WINDOW, step=before/heard-to
    if(step>=RISE_STEP)found.push({i,step,to,exit})
  }
  // The largest step claims its stretch of the song, and a stop is an event of its own.
  found.sort((a,b)=>b.step-a.step||a.i-b.i)
  const kept:typeof found=[]
  for(const f of found)if(kept.every(k=>Math.abs(k.i-f.i)*slice>=(f.exit?ENTRY_APART:RISE_APART)))kept.push(f)
  return kept.flatMap(({i,step,to,exit}):Fall[]=>{
    if(exit){
      // The sound can end a little before its silent half second begins. The picture never outlasts it.
      const start=i*slice, measured=strongestIn(down,start-RISE_STEP_REACH,start+ENTRY_STEP_EARLY)
      return measured===undefined?[]:[{at:Math.min(start,measured),to,silence:start}]
    }
    let edge=i,sharpest=0
    for(let j=Math.max(1,i-RISE_WINDOW/2);j<=Math.min(target.length-1,i+RISE_WINDOW/2);j++){
      const drop=target[j-1]!-target[j]!
      if(drop>sharpest){sharpest=drop;edge=j}
    }
    if(sharpest<step/3)edge=i
    const measured=strongestIn(down,edge*slice-RISE_STEP_REACH,edge*slice+RISE_STEP_REACH)
    return measured===undefined?[]:[{at:measured,to,silence:null}]
  }).sort((a,b)=>a.at-b.at)
}
const APPROACH_SHORT=1500, APPROACH_LONG=5000, ARRIVE=120, HOLD=1500, HANDBACK=3500
type Level=((t:number)=>number|null)&{target:readonly number[],ceiling:(t:number)=>number,quietSince:(t:number)=>number}
/** The picture breathes in before a rise and is open when it lands. It stays open until the song falls, and closes
 *  with the fall. Between these marks the slow level is untouched. */
function breathe(base:Level,rises:readonly Rise[],falls:readonly Fall[]){
  const riseAt=rises.map(r=>r.at), fallAt=falls.map(f=>f.at)
  // The approach is longer for a larger rise. It never starts before the latest fall ahead of the rise:
  // the picture stays open until the song drops, and draws in after it.
  const approach=rises.map(r=>{
    const whole=APPROACH_SHORT+(APPROACH_LONG-APPROACH_SHORT)*r.size, fell=fallAt[upperBound(fallAt,r.at)-1]
    return fell!==undefined&&fell>r.at-whole?{from:fell,span:Math.max(1,r.at-fell)}:{from:r.at-whole,span:whole}
  })
  // One until the approach begins, then down to its deepest at the landing.
  const drawn=(k:number,t:number)=>{
    const r=rises[k],a=approach[k]
    return r&&a?1-.7*r.size*ease((t-a.from)/a.span):1
  }
  // Every rise opens the picture, and every fall to a lower level closes it. A stop is the ceiling's work.
  const marks=[...rises.map(r=>({at:r.at,to:r.to,up:true})),
    ...falls.filter(f=>f.silence===null).map(f=>({at:f.at,to:f.to,up:false}))].sort((a,b)=>a.at-b.at)
  const markAt=marks.map(m=>m.at)
  // Once mark k has landed the picture goes there at once, holds, and is handed back to the slow level.
  // A silence since the mark ends the hold, and so does the next mark.
  const before:number[]=[]
  const settled=(k:number,t:number,value:number)=>{
    const last=marks[k]
    if(!last||t>=last.at+HOLD+HANDBACK||base.quietSince(t)>last.at)return value
    const reach=last.up?Math.max(0,last.to-value):Math.min(0,last.to-value)
    const held=value+reach*(1-ease((t-last.at-HOLD)/HANDBACK))
    return t-last.at<ARRIVE?before[k]!+(held-before[k]!)*ease((t-last.at)/ARRIVE):held
  }
  // A rise starts from the deepest point of its own approach. A fall starts from whatever is on screen.
  marks.forEach((m,k)=>before.push(settled(k-1,m.at,base(m.at)??0)*drawn(upperBound(riseAt,m.at)-(m.up?1:0),m.at)))
  return (t:number)=>{
    const value=base(t)
    if(value===null||!marks.length)return value
    // The next approach works on whatever the last mark left, so two close marks never trade places
    // with a jump. Silence itself rests, whatever came before it.
    return Math.min(base.ceiling(t),settled(upperBound(markAt,t)-1,t,value)*drawn(upperBound(riseAt,t),t))
  }
}

function levels(arc:Score["arc"],tau:number,rises:readonly Rise[],falls:readonly Fall[]):Level{
  if(!arc?.length)return Object.assign((_t:number)=>null,{target:[] as number[],ceiling:(_t:number)=>1,quietSince:(_t:number)=>-Infinity})
  const raw=arc.map(row=>row[0]), sounding=raw.filter(x=>x>0).sort((a,b)=>a-b)
  const p=(sounding.length-1)*.95, floor=Math.floor(p)
  const loud=(sounding[floor]??0)+(p-floor)*((sounding[Math.ceil(p)]??0)-(sounding[floor]??0))
  const target=raw.map(x=>x?unit(1-(loud-x)*ARC_LEVEL_DB_SPAN/(255*18)):0)
  const values:number[]=[]
  // The slow level starts again from where a rise landed, so the open picture does not sag back.
  const landed=new Map(rises.map(r=>[Math.ceil(r.at/slice),r.to]))
  // It starts again from where a fall left it, too, so the closed picture does not linger.
  const fell=new Map(falls.filter(f=>f.silence===null).map(f=>[Math.ceil(f.at/slice),f.to]))
  let value=target[0]??0
  for(let i=0;i<target.length;i++){
    const wanted=target[i]!
    if(raw[i]===0)value=0
    else value=Math.min(Math.max(value,landed.get(i)??0),fell.get(i)??Infinity)
    values.push(value)
    value+= (wanted-value)*(-Math.expm1(-slice/tau))
  }
  // An arc zero is the analyser's floor, not a quiet section label. Ease to
  // that measured boundary ahead of time, so silence itself stays at rest.
  const silentAt:number[]=[]
  let next=Infinity
  for(let i=raw.length-1;i>=0;i--){
    if(raw[i]===0)next=i*slice
    silentAt[i]=next
  }
  // When the most recent silence ended, for a caller that must not carry anything across it.
  const quietUntil:number[]=[]
  let ended=-Infinity
  for(let i=0;i<raw.length;i++){
    if(raw[i]===0)ended=(i+1)*slice
    quietUntil[i]=ended
  }
  const at=(t:number)=>Math.min(raw.length-1,Math.max(0,Math.floor(t/slice)))
  // A silence with no measured stop is eased into ahead of time. A measured stop is not: the picture stays open
  // until the sound stops and closes with it.
  const stops=new Map(falls.flatMap(f=>f.silence===null?[]:[[f.silence,f.at] as const]))
  const ceiling=(t:number)=>{
    const i=at(t)
    if(!raw[i])return 0
    const stop=stops.get(silentAt[i]!)
    return stop===undefined?unit((silentAt[i]!-t)/tau):1-ease((t-stop)/ARRIVE)
  }
  return Object.assign((t:number)=>{
    const i=at(t)
    if(!raw[i])return 0
    const value=values[i]!, elapsed=t-i*slice
    return Math.min(value+(target[i]!-value)*(-Math.expm1(-elapsed/tau)),ceiling(t))
  },{target,ceiling,quietSince:(t:number)=>quietUntil[at(t)]!})
}

/** The company is prepared off the frame clock; queries neither advance nor replay it. */
export function cast(sheet:Score,timings:readonly Timing[]|undefined,sections:readonly Section[]|undefined):
  (timeMs:number,reading:Reading|null,out?:Cast)=>Cast|null {
  const duration=sheet.durationMs
  const lines=(timings??[]).flatMap((line,ordinal)=>knownLine(line)&&line.start*1000<duration?
    [{start:line.start*1000,end:Math.min(duration,line.end*1000),ordinal}]:[])
  // Broken order is not evidence of silence or a timed line.
  if(lines.some((line,i)=>i>0&&line.start<lines[i-1]!.end))lines.length=0
  const starts=lines.map(line=>line.start)
  const places=(sections??[]).filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end<=1.000001&&s.end>s.start)
    .map(s=>({...s,start:s.start*duration,end:Math.min(duration,s.end*duration)}))
  if(places.some((part,i)=>i>0&&part.start<places[i-1]!.end-.001))places.length=0
  const placeStarts=places.map(part=>part.start), seen=new Set<string>()
  const returns=places.map(({kind})=>{const returning=seen.has(kind);seen.add(kind);return returning})
  const sungSpans:{start:number,end:number}[]=[]
  if(places.length){
    // Lyrics say a section was written to be sung. Only a measured line says it was.
    for(const p of places)if(lines.some(l=>l.start<p.end&&l.end>p.start))sungSpans.push(p)
  }else{
    for(const line of lines){
      const last=sungSpans.at(-1), previous=lines[upperBound(starts,line.start)-2]
      if(last&&previous?.ordinal===line.ordinal-1&&line.start-previous.end<=2500)last.end=Math.min(duration,line.end+release)
      else sungSpans.push({start:Math.max(0,line.start-rise),end:Math.min(duration,line.end+release)})
    }
  }
  const gapEdges:number[]=[]
  const gaps=lines.flatMap((line,i)=>{
    const prior=lines[i-1]
    if(!prior||prior.ordinal+1!==line.ordinal||line.start-prior.end<=6000)return []
    const left=prior.end+release,right=line.start-rise
    gapEdges.push(left,right)
    return [{start:left,end:right}]
  })
  const spanStarts=sungSpans.map(s=>s.start), gapStarts=gaps.map(g=>g.start)
  const contains=(t:number,spans:readonly {end:number}[],at:readonly number[])=>t<(spans[upperBound(at,t)-1]?.end??-Infinity)
  const voiceAt=(t:number)=>contains(t,sungSpans,spanStarts)&&!contains(t,gaps,gapStarts)
  const scan=reader(sheet)
  // The played measure changes on this grid. Lyric/section boundaries are
  // added exactly, not rounded to it; holds never depend on frame rate.
  const ticks=[...new Set([...Array.from({length:Math.ceil(duration/250)},(_,i)=>i*250),
    ...places.flatMap(p=>[p.start,p.end]),...sungSpans.flatMap(p=>[p.start,p.end]),...gapEdges])].sort((a,b)=>a-b)
  const changes:number[]=[], roles:Lead[]=[]
  let lead:Lead=null, changed=-Infinity
  for(const t of ticks){
    const r=scan(t)
    const note=r?.lead
    const line=Boolean(note&&Math.min(note.since,note.until)<=1.25)
    const voice=voiceAt(t), pulse=r?.played===true
    const want:Lead=voice?"voice":pulse?"pulse":line?"line":null
    const still=lead==="voice"?voice:lead==="pulse"?pulse&&!voice:lead==="line"?line&&!voice&&!pulse:false
    if(want!==lead&&(!still||t-changed>=hold)){
      lead=want;changed=t;changes.push(t);roles.push(lead)
    }
  }
  const rises=risesOf(sheet), riseStarts=rises.map(r=>r.at), character=temper(sheet)
  const falls=fallsOf(sheet), movementAt=movements(sheet,places,rises,falls)
  // How hard the heartbeat lands is the song's drive. A song that cannot say is held in the middle.
  const beats=heartbeatOf(sheet), beatAt=beats.map(b=>b.at), push=character.drive??.5
  const riseSize=(i:number)=>rises[i]!.size, beatStrength=(i:number)=>beats[i]!.strength*push
  const presenceAt=breathe(levels(sheet.arc,3000,rises,falls),rises,falls), energyAt=levels(sheet.arc,2000,[],[])
  return (t,reading,out=blank())=>{
    if(!Number.isFinite(t)||t<0||t>=duration)return null
    const lead=out.lead=roles[upperBound(changes,t)-1]??null
    out.presence=presenceAt(t)
    out.movement=movementAt(t)
    out.drive=character.drive;out.tone=character.tone
    out.swell=out.leadEvent=null
    if(lead==="voice"){
      const i=upperBound(starts,t), prior=lines[i-1], next=lines[i]
      const active=next&&t>=next.start-rise&&(!prior||t>=prior.end)&&
        (!prior||next.ordinal===prior.ordinal+1||t===next.start)?next:
        prior&&t<prior.end+release?prior:null
      const consecutive=prior&&next&&prior.ordinal+1===next.ordinal&&t>=prior.start&&next.start-prior.end<=6000
      if(active||consecutive){
        const previous=prior&&(active!==next||consecutive)?prior:null
        const following=next&&(active===next||consecutive)?next:null
        const since=previous?(t-previous.start)/1000:Infinity, until=following?(following.start-t)/1000:Infinity
        out.leadEvent={since,until,phase:Number.isFinite(since+until)?unit(since/(since+until)):0,
          count:previous?i:0,last:previous?1:0,next:following?1:0}
      }
      if(active){
        const tIn=t-active.start, length=active.end-active.start, third=length/3
        out.swell=tIn<0?.3*ease((tIn+rise)/rise):tIn<third?.3+.7*ease(tIn/third):
          tIn<length?1-.2*ease((tIn-third)/(length-third)):.8*(1-ease((tIn-length)/release))
      }else if(consecutive)out.swell=0
    }else if(lead){
      const lane=lead==="pulse"?reading?.bar??reading?.tap:reading?.lead
      if(lane&&(Number.isFinite(lane.since)||Number.isFinite(lane.until)))
        out.leadEvent=lead==="line"&&reading?.lead?{...reading.lead}:event(lane)
      out.swell=energyAt(t)
    }
    const i=upperBound(placeStarts,t), p=places[i-1], n=places[i]
    const since=p?(t-p.start)/1000:Infinity,until=n?(n.start-t)/1000:Infinity
    out.place=places.length?{since,until,phase:Number.isFinite(since+until)?unit(since/(since+until)):0,
      count:i,last:p?.lift??0,next:n?.lift??0}:null
    out.rise=rises.length?around(riseStarts,t,riseSize):null
    out.heartbeat=beats.length?around(beatAt,t,beatStrength):null
    out.placeKind=p?.kind??null
    out.placeReturn=returns[i-1]??false
    return out
  }
}
