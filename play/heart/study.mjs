import {begin,step,HZ,DEFAULT,distance} from "./rules.mjs"
import {createHand,PLANS,TIMELINES,timeline} from "./hands.mjs"
// Two disjoint seed sets. Only train selects constants. Holdout is printed once.
export const TRAIN=[1103,2909]
export const HOLDOUT=[4001,5021,6043,7079,8089,9091]
const CANDIDATES=[{},
  {speed:130,line:50,pull:175,towSlow:.018,huntFast:.004},
  {speed:100,line:58,pull:115,towSlow:.022,huntFast:.006}]
const songs=TIMELINES.map(spec=>{const data=timeline(spec);return {spec,...data,beatTicks:[...data.beats]}})
const round=x=>Math.round(x*1000)/1000
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:0
function match(seed,plans,song,constants,ablation={}){
  const s=begin(seed,constants,ablation)
  // Rotate roles with the seed, preserving plan labels; no color is privileged.
  const offset=seed%3,order=plans.map((_,i)=>plans[(i+offset)%3])
  const hands=order.map((p,i)=>createHand(p,seed*31+i*7919,i))
  const nextReal=[...song.openings.keys()];let nextIndex=0,prevTake=0,firstTake=0,beatIndex=0
  const revised=!!constants.revised,history=revised?new Int16Array(3*(10*HZ+1)):null
  const intervals=[],ages=[],buckets=Array(8).fill(0);let sameLeader=0,certain=0,seen=0,noTower=0,opens=0
  let next=Math.min(nextReal[0]??Infinity,40*HZ),snapshot=null
  for(let t=1;t<=150*HZ;t++){
    if(revised){
      const stillNeeded=Math.max(1,32-s.rings.reduce((a,b)=>a+b,0))
      const earliestFull=song.beatTicks[beatIndex+stillNeeded-1+(s.heart.tower<0?1:0)]??Infinity
      next=Math.min(nextReal[nextIndex]??Infinity,earliestFull)
    }else if(t===next-10*HZ)snapshot=s.rings.slice()
    const inputs=hands.map(h=>h(s,next/HZ))
    const beat=song.beats.has(t),result=step(s,inputs,{beat,openingSize:song.openings.get(t)??null})
    if(beat)beatIndex++
    if(revised){const at=t%(10*HZ+1)*3;history[at]=s.rings[0];history[at+1]=s.rings[1];history[at+2]=s.rings[2]}
    if(s.takeCount>prevTake){buckets[Math.min(7,Math.floor((t-1)/(20*HZ)))]+=s.takeCount-prevTake;prevTake=s.takeCount}
    if(result){
      intervals.push(s.takeCount-firstTake);firstTake=s.takeCount;opens++
      if(result.age===null)noTower++;else ages.push(result.age)
      if(revised&&t>=10*HZ){const at=(t-10*HZ)%(10*HZ+1)*3;snapshot=[history[at],history[at+1],history[at+2]]}
      if(snapshot){
        seen++;const lead=snapshot.indexOf(Math.max(...snapshot)),largest=result.colours.indexOf(Math.max(...result.colours))
        if(snapshot.filter(n=>n===snapshot[lead]).length===1&&result.colours.filter(n=>n===result.colours[largest]).length===1&&lead===largest)sameLeader++
        // A conservative lock with the remaining beats and either final tower;
        // this assumes the leading player does not voluntarily spend its rings.
        let remaining=0;for(const b of song.beats)if(b>t-10*HZ&&b<=t)remaining++
        if(snapshot[lead]>Math.max(...snapshot.filter((_,i)=>i!==lead).map(n=>n+remaining+(ablation.noDouble?0:revised?Math.min(4,n+remaining):n+remaining))))certain++
      }
      snapshot=null;if(nextReal[nextIndex]===t)nextIndex++
      next=Math.min(nextReal[nextIndex]??Infinity,t+40*HZ)
      if(!revised&&next-t===10*HZ)snapshot=s.rings.slice() // immediately after a preceding bloom: no colour has a ring yet
    }
  }
  const score=plans.map((_,i)=>s.flowers[(i-offset+3)%3]),sum=score.reduce((a,b)=>a+b,0)
  return {score,share:score.map(n=>sum?n/sum:0),takes:s.takeCount,intervals,ages,opens,noTower,buckets,
    sameLeader,certain,seen}
}
function measure(seeds,constants,ablation={},full=false,roster=PLANS){
  const shares={},sharesBySong={},bySong={},runs=[],duels={}
  for(const p of roster){
    const own=[]
    for(const song of songs)for(const seed of seeds){
      const r=match(seed,[p,"mixed","mixed"],song,constants,ablation);own.push(r.share[0])
      runs.push({...r,name:song.spec.name,plan:p})
    }
    shares[p]=round(mean(own))
  }
  for(const song of songs){
    sharesBySong[song.spec.name]=Object.fromEntries(roster.map(p=>[p,round(mean(runs.filter(r=>r.name===song.spec.name&&r.plan===p).map(r=>r.share[0])))]))
    const list=runs.filter(r=>r.name===song.spec.name),opens=list.reduce((a,r)=>a+r.opens,0),ages=list.flatMap(r=>r.ages)
    bySong[song.spec.name]={
      takesPer20s:round(mean(list.map(r=>r.takes/7.5))),
      takesBetweenOpenings:round(mean(list.flatMap(r=>r.intervals))),
      under5s:round(ages.filter(a=>a<5).length/opens),under5sAmongHolders:round(mean(ages.map(a=>+(a<5)))),
      noTower:round(list.reduce((a,r)=>a+r.noTower,0)/opens),
      everyFull20s:round(mean(list.map(r=>+r.buckets.slice(0,7).every(n=>n>0)))),
      emptyFull20s:list.reduce((a,r)=>a+r.buckets.slice(0,7).filter(n=>n===0).length,0),
      totalFull20s:list.length*7,
      leader10s:round(list.reduce((a,r)=>a+r.sameLeader,0)/Math.max(1,list.reduce((a,r)=>a+r.seen,0))),
      certain10sWithoutOwnSpending:round(list.reduce((a,r)=>a+r.certain,0)/Math.max(1,list.reduce((a,r)=>a+r.seen,0))),
      openings:opens
    }
  }
  const pair=(a,b)=>{
    let wins=0,ties=0,n=0
    for(const song of songs)for(const seed of seeds){
      const r=match(seed,[a,b,"mixed"],song,constants,ablation);n++
      if(r.score[0]>r.score[1])wins++;else if(r.score[0]===r.score[1])ties++
    }
    return {wins,ties,losses:n-wins-ties,n,winShare:round(wins/n)}
  }
  if(full)for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++)duels[roster[i]+" / "+roster[j]]=pair(roster[i],roster[j])
  const mixedWorse=duels["mixed / mixed worse"]??pair("mixed","mixed worse"),
    thiefMixed=duels["late thief / mixed"]??pair("late thief","mixed"),
    max=Math.max(...Object.values(shares)),normal=bySong.normal,slow=bySong.slow
  const totalOpens=runs.reduce((a,r)=>a+r.opens,0),totalAges=runs.flatMap(r=>r.ages),under=totalAges.filter(a=>a<5).length,
    finalTow={under5s:round(under/totalOpens),amongHolders:round(under/Math.max(1,totalAges.length)),withoutHolder:round(1-totalAges.length/totalOpens)}
  const criteria={maxColour:max<=.55,lateThief:thiefMixed.winShare<=.5,normalTakes:normal.takesBetweenOpenings>=4&&normal.takesBetweenOpenings<=8,
    finalTow:finalTow.amongHolders<1/3,mixedWorse:mixedWorse.winShare>=.75,slowTakes:slow.emptyFull20s===0}
  return {shares,sharesBySong,bySong,finalTow,mixedWorse,thiefMixed,...(full&&{duels}),criteria}
}
const rank=r=>Object.values(r.criteria).filter(Boolean).length
// A tie is settled by closeness to the published normal transfer target, then the first candidate.
const original=process.argv.includes("--original")
const roster=original?PLANS.slice(0,8):PLANS
const train=CANDIDATES.map((constants,i)=>{
  const k=original?constants:{...constants,revised:true}
  return {i,constants:k,result:measure(TRAIN,k,{},false,roster)}
})
const winner=train.slice().sort((a,b)=>rank(b.result)-rank(a.result)||Math.abs(a.result.bySong.normal.takesBetweenOpenings-6)-Math.abs(b.result.bySong.normal.takesBetweenOpenings-6)||a.i-b.i)[0]
const seeds=original?HOLDOUT:HOLDOUT.filter((_,i)=>i%2===0)
const baseline=measure(seeds,winner.constants,{},true,roster)
const noPull=measure(seeds,winner.constants,{noPull:true},true,roster)
const noDouble=measure(seeds,winner.constants,{noDouble:true},true,roster)
// The revised comparison uses each other seed from the original fixed holdout,
// chosen before any revised score. Original full holdout remains reproducible.
const noSurge=original?null:measure(seeds,winner.constants,{noSurge:true},true,roster)
const pairedOriginal=original?null:measure(seeds,{}, {},true,PLANS.slice(0,8))
// Constant straight drag, no actual user. Two mirrored entries, both with and
// without the pull. Measure signed heading when first leaving its reach.
function exitAngles(k){
  const result=[]
  for(const side of [-1,1])for(const noPull of [false,true]){
    const s=begin(1,k,{noPull}),p=s.players[0],h=s.heart
    Object.assign(h,{x:200,y:380,vx:0,vy:0})
    Object.assign(p,{x:30,y:380+side*80,vx:k.speed??DEFAULT.speed,vy:0})
    const go={down:true,dx:1,dy:0,flick:false},idle={down:false};let entered=false,exit=null,attached=false
    for(let n=0;n<5*HZ;n++){
      step(s,[go,idle,idle]);const d=distance(p,h);if(d<s.k.reach)entered=true
      if(h.tower===0){attached=true;break}
      if(entered&&d>=s.k.reach){exit=round(Math.atan2(p.vy,p.vx)*180/Math.PI);break}
    }
    result.push({side:side<0?"above":"below",noPull,entryDegrees:0,exitDegrees:exit,attached})
  }
  return result
}
console.log(JSON.stringify({mode:original?"original":"revised",trainSeeds:TRAIN,holdoutSeeds:seeds,roster,train,winner:winner.i,constants:{...DEFAULT,...winner.constants},baseline,noPull,noDouble,...(!original&&{noSurge,pairedOriginal,exitAngles:exitAngles(winner.constants)})},null,2))
