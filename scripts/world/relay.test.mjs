import assert from "node:assert/strict"
import {test} from "node:test"
import {relay, relayTimes, pressTimeMs, PREVIEW_MS, RECOVERY_MS} from "../../runtime/world/core/relay.mjs"

const beats=[2000,4400,6850,9400,12100,14300,16900,19300,21700]
const sheet={
  version:1,recording:"b".repeat(64),durationMs:23000,lifts:[],
  arc:Array.from({length:46},()=>[168,106,60,20]),
  hits:{low:{at:beats,strength:beats.map(()=>210)},mid:{at:[2140,2920,3370,5540],strength:[18,36,51,12]}}
}
const sideFor=(cue,reach)=>cue.left.reach===reach?"left":"right"
function passage(gaps){
  let ms=0
  const at=gaps.map(gap=>ms+=gap)
  return {...sheet,durationMs:ms+1000,hits:{low:{at,strength:at.map(()=>200)},mid:{at:[],strength:[]}}}
}

test("the optional long pass reads the previous gap in playable accents and the ordinary school stays fixed",()=>{
  const score=passage([1750,2499,2500,3499,3500,5100])
  const plain=relay(score,"shelf"), tide=relay(score,"shelf",true)
  assert.equal(plain.rules,2)
  assert.equal(plain.spans,undefined)
  assert.equal(tide.rules,3)
  assert.ok(Object.isFrozen(tide.spans))
  assert.deepEqual(tide.spans,[2,2,3,3,4,4])
  assert.deepEqual(plain.ring,tide.ring)
  assert.deepEqual(plain.times,tide.times)
  for(const [i,at] of plain.times.entries()){
    const a=plain.cue(plain.initial,at), b=tide.cue(tide.initial,at)
    const near=sideFor(a,"near"), far=sideFor(a,"far")
    assert.deepEqual(a[near],b[near])
    assert.equal(plain.ring.indexOf(a[far].to),3)
    assert.equal(tide.ring.indexOf(b[far].to),tide.spans[i])
    assert.deepEqual(tide.stage(tide.initial,at-PREVIEW_MS-50).gather,b)
    assert.deepEqual(tide.stage(tide.initial,at-600).cue,b)
  }
})

test("identical first offers can require opposite openings to visit the same swimmer and get home",()=>{
  const slow=relay(passage([3000,3000,3000,3000]),"shelf",true)
  const close=relay(passage([3000,2200,2200,3000]),"shelf",true)
  assert.deepEqual(slow.cue(slow.initial,3000),close.cue(close.initial,3000))
  function openings(p){
    const found=new Set()
    function visit(s,i,first,called){
      if(i===p.times.length)return
      if(first)visit(s,i+1,first,called)
      for(const side of ["left","right"]){
        const next=p.press(s,p.times[i]+90,side,"key","practice")
        const opening=first??next.last.cue[side].reach
        if(next.carrier!=="lead")visit(next,i+1,opening,called||next.carrier===p.ring[4])
        else if(called)found.add(opening)
      }
    }
    visit(p.initial,0,null,false)
    return [...found]
  }
  assert.deepEqual(openings(slow),["near"])
  assert.deepEqual(openings(close),["far"])
})

test("a crossing can skip the sender and keep a distinct precision option as the current changes",()=>{
  for(const first of [2100,3000,4000])for(const gap of [2100,3000,4000]){
    const p=relay(passage([first,gap]),"shelf",true)
    const state=run(p,["far"],0).state, at=p.times[1]
    const crossed=p.cue(state,at), side=sideFor(crossed,"far")
    const trimmed=p.trim(state,false), normal=p.cue(trimmed,at)
    assert.equal(new Set(["lead",state.carrier,normal[side].to,crossed[side].to]).size,4)
    assert.equal(p.stage(state,at-PREVIEW_MS-100).alternate,normal[side].to)
    assert.equal(p.stage(trimmed,at-300).alternate,crossed[side].to)
    assert.deepEqual(p.stage(state,at-300).cue,crossed)
  }
})

test("a busy main thread does not move a trusted press across the beat",()=>{
  for(const lag of [0,17,249,250,251,293,299,359,408,499,500]){
    for(const rate of [.75,1,1.25,2])assert.equal(pressTimeMs(3400+lag*rate,lag,rate),3400)
  }
  assert.equal(pressTimeMs(130.5),131)
  assert.equal(pressTimeMs(10,80),0)
  for(const [heard,lag,rate] of [[2000,501,1],[NaN,10,1],[1400,Infinity,1],[1000,7,0]])
    assert.equal(pressTimeMs(heard,lag,rate),null)
})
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

test("the school layout can be held steady across music or varied over identical music",()=>{
  const alt={...sheet,recording:"7".repeat(64),hits:{...sheet.hits,low:{...sheet.hits.low,at:beats.map(t=>t+140)}}}
  const a=relay(sheet,"shelf"), b=relay(sheet,"arch"), c=relay(alt,"shelf")
  assert.ok(Object.isFrozen(a.ring))
  assert.equal(a.rules,2)
  assert.equal(a.layout,"shelf")
  assert.equal(relay(sheet).layout,sheet.recording)
  assert.notDeepEqual(a.ring,b.ring)
  assert.deepEqual(a.times,b.times)
  assert.deepEqual(a.ring,c.ring)
  assert.notDeepEqual(a.times,c.times)
  const route=p=>run(p,["near","far","far","near"]).log.map(({cue})=>[cue.from,cue.left,cue.right])
  assert.deepEqual(route(a),route(c))
  assert.notDeepEqual(route(a),route(b))
  assert.deepEqual(route(relay(sheet)),route(relay(sheet,sheet.recording)))
})

test("each committed press records the effective extension needed to reconstruct both offered paths",()=>{
  const p=relay(sheet,"shelf")
  let live=p.initial, replay=p.initial, blind=p.initial
  const trace=[]
  for(const [i,at] of p.times.entries()){
    const choice=p.trim(live,i%2===0)
    const side=sideFor(p.cue(choice,at),i%3?"far":"near")
    live=p.press(choice,at+(i===5?-375:0),side,"touch","play")
    const e=live.last
    assert.equal(e.extend,choice.extend)
    trace.push(e.extend)
    replay=p.press(p.trim(replay,e.extend),e.atMs,e.side,e.input,e.mode)
    blind=p.press(blind,e.atMs,e.side,e.input,e.mode)
    assert.deepEqual(replay,live)
    if(i===1)assert.notEqual(blind.carrier,live.carrier)
  }
  assert.deepEqual(trace,[true,false,true,false,true,false,true,false,true])
})

test("precision buys an optional detour, never takes the ordinary long pass away",()=>{
  const p=relay(sheet), exact=run(p,["near"],0), ordinary=run(p,["near"],80)
  assert.equal(p.trim(ordinary.state,false),ordinary.state)
  assert.equal(p.trim(p.initial,false),p.initial)
  assert.equal(p.trim(exact.state,true),exact.state)
  const short=p.trim(exact.state,false)
  assert.equal(short.last,exact.state.last)
  assert.deepEqual(p.cue(short,beats[1]),ordinary.next)
  assert.deepEqual(p.cue(p.trim(short,true),beats[1]),exact.next)
  const side=sideFor(exact.next,"far")
  assert.equal(p.stage(exact.state,beats[1]).alternate,ordinary.next[side].to)
  assert.equal(p.stage(short,beats[1]).alternate,exact.next[side].to)
  for(const state of [short,exact.state]){
    const choice=p.cue(state,beats[1])[side]
    const next=p.press(state,beats[1],side,"key","play")
    assert.equal(next.carrier,choice.to)
    assert.equal(next.last.cue[side].to,choice.to)
    assert.equal(p.trim(next,true),next)
  }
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
        assert.deepEqual(last,{cue,side,mode:"practice",input:"touch",atMs:at+sign*offset,offsetMs:sign*offset,outcome,extend:true})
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

test("the light stays with its sender until contact, and the visible offered paths match every accepted press",()=>{
  const p=relay(sheet)
  let s=p.initial
  for(const [index,at] of beats.entries()){
    const side=index%2?"left":"right", preview=p.stage(s,at-800)
    assert.deepEqual(preview.cue,p.cue(s,at))
    assert.equal(preview.carrier,preview.cue.from)
    assert.equal(preview.action,null)
    const actionTime=at+(index%3===0?-80:index%3===1?30:-500)
    s=p.press(s,actionTime,side,"key","play")
    const after=p.stage(s,actionTime)
    assert.equal(after.carrier,preview.carrier)
    assert.deepEqual(after.cue,preview.cue)
    assert.equal(after.action,s.last)
    const received=p.stage(s,at+280)
    assert.equal(received.carrier,s.last.outcome==="miss"?preview.carrier:preview.cue[side].to)
    assert.equal(received.action,s.last)
    assert.equal(p.stage(s,at+RECOVERY_MS+1).action,null)
  }
})

test("a player can intentionally bring the light home via either first path and rehearse the same circuit",()=>{
  const p=relay(sheet)
  for(const timing of [0,90]){
    for(const route of [["near","far","far"],["far","near","near","near"]]){
      const {state,log}=run(p,route,timing)
      assert.equal(state.carrier,"lead")
      assert.equal(new Set(log.map(a=>a.cue.from)).size,route.length)
    }
  }
})
