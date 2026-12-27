import {begin,step,HZ,DEFAULT} from "./rules.mjs"
import {createHand,PLANS,TIMELINES,timeline} from "./hands.mjs"
export const TRAIN=Array.from({length:40},(_,i)=>1103+i*7919)
export const HOLDOUT=Array.from({length:40},(_,i)=>4001+i*104729)
export function match(seed,plans,spec,constants={},ablation={},handFactory=createHand){
  const s=begin(seed,constants,ablation),{beats,openings}=timeline(spec),real=[...openings.keys()]
  const offset=seed%3,order=plans.map((_,i)=>plans[(i+offset)%3])
  const hands=order.map((p,i)=>handFactory(p,seed*31+i*7919,i))
  let previous=hands.map(()=>({down:true,dx:0,dy:1,flick:false})),lastTake=0,lastLead=-1,changes=0,opened=0,next=0,short=0,noTower=0
  const intervals=[],buckets=Array(7).fill(0),leadChanges=[]
  const event=t=>({beat:beats.has(t),openingSize:openings.get(t)??null})
  for(let t=1;t<=150*HZ;t++){
    // All decisions see the same old state and prior input, independent of evaluation order.
    const until=(real[next]??150*HZ)/HZ
    const input=hands.map(h=>h(s,until,previous,event)),before=s.takeCount
    const result=step(s,input,event(t));previous=input
    if(t<=140*HZ)buckets[Math.floor((t-1)/(20*HZ))]+=s.takeCount-before
    if(result){
      intervals.push(s.takeCount-lastTake);lastTake=s.takeCount;leadChanges.push(changes);changes=0;lastLead=-1
      opened++;if(result.age===null)noTower++;else if(result.age<5)short++
      if(real[next]===t)next++
    }else{
      const best=Math.max(...s.rings),leader=s.rings.indexOf(best)
      if(best&&s.rings.filter(n=>n===best).length===1){if(lastLead>=0&&leader!==lastLead)changes++;lastLead=leader}
    }
  }
  const unrotate=a=>plans.map((_,i)=>a[(i-offset+3)%3]),score=unrotate(s.flowers),sum=score.reduce((a,b)=>a+b,0)
  return {seed,song:spec.name,score,share:score.map(n=>sum?n/sum:0),intervals,buckets,leadChanges,opened,short,noTower,
    banked:s.banked.reduce((a,b)=>a+b,0),openedLoose:s.openedLoose??0,looted:s.looted,earned:s.earned.reduce((a,b)=>a+b,0)}
}
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0
const spread=a=>({mean:mean(a),min:Math.min(...a),max:Math.max(...a),sd:Math.sqrt(mean(a.map(x=>(x-mean(a))**2)))})
export function summarize(runs){
  const opens=runs.reduce((n,r)=>n+r.opened,0),held=opens-runs.reduce((n,r)=>n+r.noTower,0)
  return {matches:runs.length,wins:runs.filter(r=>r.score[0]>r.score[1]).length,ties:runs.filter(r=>r.score[0]===r.score[1]).length,
    share:spread(runs.map(r=>r.share[0])),takes:spread(runs.flatMap(r=>r.intervals)),leadChanges:spread(runs.flatMap(r=>r.leadChanges)),
    shortTow:runs.reduce((n,r)=>n+r.short,0)/Math.max(1,held),empty20s:runs.flatMap(r=>r.buckets).filter(n=>!n).length,total20s:7*runs.length,
    banked:runs.reduce((n,r)=>n+r.banked,0),openedLoose:runs.reduce((n,r)=>n+r.openedLoose,0),looted:runs.reduce((n,r)=>n+r.looted,0)}
}
const grid=[
  {name:"skill",plans:["balanced","worse","balanced"]},
  ...PLANS.filter(p=>p!=="worse").map(p=>({name:p,plans:[p,"balanced","balanced"]})),
  {name:"no-pull",plans:["balanced","worse","balanced"],ablation:{noPull:true}},
  {name:"no-surge",plans:["balanced","worse","balanced"],ablation:{noSurge:true}},
  ...[.006,.010,.016].flatMap(tire=>[.8,1.2,1.6].map(immune=>({name:"tire-"+tire+"-immune-"+immune,plans:["balanced","worse","balanced"],constants:{tire,immune}})))
]
if(process.argv[1]?.endsWith("/study.mjs")){
  const args=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,"").split("=")))
  if(args.list!==undefined){console.log(JSON.stringify(grid.map(c=>c.name)));process.exit(0)}
  const cell=grid.find(c=>c.name===(args.cell??"skill")),spec=TIMELINES.find(t=>t.name===(args.song??"normal"))
  if(!cell||!spec)throw Error("unknown cell/song")
  const seedSet=args.set==="train"?TRAIN:HOLDOUT,from=Number(args.from??0),count=Number(args.count??1)
  if(!Number.isInteger(from)||!Number.isInteger(count)||from<0||count<1||from+count>seedSet.length)throw Error("invalid shard")
  const constants=cell.constants??(args.tuned==="yes"?{tire:.016,immune:1.6}:{})
  const runs=[],start=performance.now()
  for(const seed of seedSet.slice(from,from+count))runs.push(match(seed,cell.plans,spec,constants,cell.ablation))
  console.log(JSON.stringify({cell:cell.name,song:spec.name,set:args.set??"holdout",from,count,constants:{...DEFAULT,...constants},ablation:cell.ablation??{},seconds:(performance.now()-start)/1000,summary:summarize(runs),runs},null,2))
}
