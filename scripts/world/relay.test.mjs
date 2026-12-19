import assert from "node:assert/strict"
import {test} from "node:test"
import {relay, relayTimes, PREVIEW_MS, RECOVERY_MS} from "../../runtime/world/core/relay.mjs"

const beats=[2000,4400,6850,9400,12100,14300,16900,19300,21700]
const sheet={
  version:1,recording:"b".repeat(64),durationMs:23000,lifts:[],
  arc:Array.from({length:46},()=>[168,106,60,20]),
  hits:{low:{at:beats,strength:beats.map(()=>210)},mid:{at:[2140,2920,3370,5540],strength:[18,36,51,12]}}
}
const sideFor=(cue,reach)=>cue.left.reach===reach?"left":"right"
function run(plan,route,ms=80){
  let state=plan.initial
  const log=route.map((reach,i)=>{
    const at=plan.times[i], cue=plan.cue(state,at)
    state=plan.press(state,at+ms,sideFor(cue,reach),"key","play")
    return state.last
  })
  return {log,state,next:plan.cue(state,plan.times[route.length])}
}

test("the practice addresses are frozen recorded attacks, with room to read and recover",()=>{
  assert.deepEqual(relayTimes(sheet),beats)
  assert.ok(Object.isFrozen(relayTimes(sheet)))
  for(const quiet of [{hits:undefined},{arc:sheet.arc.map(()=>[0,0,0,0])}])
    assert.deepEqual(relayTimes({...sheet,...quiet}),[])
  const dense={...sheet,hits:{...sheet.hits,mid:{at:Array.from({length:230},(_,i)=>100*i),strength:Array(230).fill(255)}}}
  const times=relayTimes(dense)
  assert.ok(times.length>6)
  assert.ok(times[0]>=PREVIEW_MS && times.at(-1)+RECOVERY_MS<sheet.durationMs)
  for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=PREVIEW_MS+RECOVERY_MS)
})

test("quiet phrases have local accents even when the loudest part is much louder",()=>{
  const hits={low:{at:beats,strength:[8,11,10,13,255,177,200,96,110]},mid:{at:[],strength:[]}}
  assert.deepEqual(relayTimes({...sheet,hits}),beats)
  const hush={...sheet,hits,arc:sheet.arc.map((row,i)=>i>=8&&i<14?[0,0,0,0]:row)}
  assert.deepEqual(relayTimes(hush),beats.filter(t=>t<4000||t>=7000))
})

test("the exact same player decisions reproduce the whole route independently of how many frames were seen",()=>{
  const plan=relay(sheet), original=plan.initial
  for(let t=0;t<sheet.durationMs;t+=5)plan.cue(original,t)
  assert.equal(original.last,null)
  assert.deepEqual(run(plan,["near","far","far"]),run(relay(structuredClone(sheet)),["near","far","far"]))
  const a=run(plan,["near","far"]), b=run(plan,["far","near"])
  assert.deepEqual(a.log.map(a=>a.cue.id),b.log.map(b=>b.cue.id))
  assert.notEqual(a.log[1].cue.from,b.log[1].cue.from)
  assert.notEqual(a.next.from,b.next.from)
  assert.notDeepEqual([a.next.left.to,a.next.right.to],[b.next.left.to,b.next.right.to])
  for(const trial of [a,b]){
    const [first,second]=trial.log
    assert.equal(second.cue.from,first.cue[first.side].to)
    assert.equal(trial.next.from,second.cue[second.side].to)
    assert.equal(first.cue.id,sheet.recording+":"+beats[0])
    assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.cue)&&Object.isFrozen(first.cue.left))
  }
})

test("the first press commits, a miss returns to its carrier and a precise catch opens a different long path",()=>{
  const p=relay(sheet), at=p.times[0], cue=p.cue(p.initial,at)
  const near=sideFor(cue,"near"), far=sideFor(cue,"far")
  const attempt=(side,ms)=>p.press(p.initial,at+ms,side,"touch","practice")
  for(const sign of [-1,1]){
    for(const side of [near,far]){
      for(const [offset,outcome] of [[cue.preciseMs,"precise"],[cue.preciseMs+1,"catch"],
        [cue[side].windowMs,"catch"],[cue[side].windowMs+1,"miss"]]){
        const {last}=attempt(side,sign*offset)
        assert.deepEqual(last,{cue,side,mode:"practice",input:"touch",atMs:at+sign*offset,offsetMs:sign*offset,outcome})
      }
    }
    assert.equal(attempt(far,sign*cue[near].windowMs).last.outcome,"miss")
  }
  const missed=attempt(far,-PREVIEW_MS+1)
  assert.equal(missed.last.outcome,"miss")
  for(let ms=-700;ms<=350;ms+=10)assert.equal(p.press(missed,at+ms,near,"key","play"),missed)
  assert.equal(p.cue(missed,at),null)
  const retry=p.cue(missed,p.times[1])
  assert.equal(retry.from,cue.from)
  assert.equal(p.press(missed,p.times[1],"left","key","practice").last.outcome,"precise")
  const precise=p.cue(attempt(near,0),p.times[1]), ordinary=p.cue(attempt(near,100),p.times[1])
  assert.equal(precise.from,ordinary.from)
  assert.notEqual(precise[sideFor(precise,"far")].to,ordinary[sideFor(ordinary,"far")].to)
  assert.equal(p.press(p.initial,at-PREVIEW_MS-1,near,"touch","play"),p.initial)
  assert.equal(p.press(p.initial,NaN,near,"touch","play"),p.initial)
  assert.equal(p.press(p.initial,at,near,"key","off"),p.initial)
})

test("different recordings change the school itself, never award an automatic pass or strand its carrier",()=>{
  const arrangements=new Set()
  for(let seed=0;seed<48;seed++){
    const p=relay({...sheet,recording:seed.toString(16).padStart(64,"0")})
    let s=p.initial
    const route=[]
    for(const t of p.times){
      const c=p.cue(s,t)
      assert.equal(new Set([c.from,c.left.to,c.right.to]).size,3)
      assert.notEqual(c.left.reach,c.right.reach)
      assert.equal(c.atMs,t)
      route.push([c.left.to,c.right.to])
      s=p.press(s,t,"left","mouse","play")
    }
    arrangements.add(JSON.stringify(route))
  }
  assert.ok(arrangements.size>44)
})
