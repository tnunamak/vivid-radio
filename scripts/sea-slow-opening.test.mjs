import test from "node:test"
import assert from "node:assert/strict"
import {createSlowOpening} from "../public/sea/slow-opening.js"
import {createPreparation} from "../public/sea/pace.js"

test("calm records its first begin and completion reason without changing motion", () => {
  const built = createSlowOpening(); built.next(100, {stop: true, pending: true}); assert.equal(built.beganAt, 100)
  built.next(400, {pending: false}); built.next(850, {pending: false}); assert.equal(built.done, true); assert.equal(built.reason, "built")
  built.finish(); assert.equal(built.reason, "built")
  const cap = createSlowOpening(); cap.next(100, {stop: true, pending: true}); cap.next(6100, {pending: true}); assert.equal(cap.reason, "cap")
  const hand = createSlowOpening(); hand.next(100, {stop: true, pending: true}); hand.next(300, {pending: true, hand: true}); hand.next(400, {pending: true, hand: true}); assert.equal(hand.reason, "hand")
  const never = createSlowOpening(); never.next(13000, {pending: true}); assert.equal(never.beganAt, null); assert.equal(never.reason, "wait")
})
test("one measured stop starts one eased, bounded opening, hand ends it and no stop never starts it", () => {
  const quiet=createSlowOpening()
  assert.equal(quiet.next(1000,{pending:true}).speed,1)
  assert.equal(quiet.next(1500,{pending:true}).speed,1,"work left without a measured stop must never slow motion")
  const opening=createSlowOpening()
  assert.equal(opening.next(1000,{stop:true,pending:true}).speed,1)
  const halfway=opening.next(1175,{pending:true})
  assert.ok(halfway.speed>.12 && halfway.speed<1)
  const bottom=opening.next(1350,{pending:true})
  assert.ok(Math.abs(bottom.speed-.12)<1e-9 && bottom.rush)
  const withMusic=opening.next(1550,{pending:true,playing:true})
  assert.ok(Math.abs(withMusic.speed-.25)<1e-9)
  assert.equal(opening.next(1600,{pending:true,playing:true,hand:true}).rush,false)
  assert.equal(opening.next(1700,{pending:true,hand:true}).speed,1)
  assert.equal(opening.next(1800,{pending:true,stop:true}).speed,1)
  const capped=createSlowOpening()
  capped.next(100,{stop:true,pending:true})
  assert.equal(capped.next(6100,{pending:true}).speed,1)
  const bypass=createSlowOpening()
  assert.equal(bypass.next(500,{pending:true,stop:true,eligible:false}).speed,1)
})

test("a hand that looked round before the first stop does not cost the visitor the calm opening", () => {
  const opening=createSlowOpening()
  assert.equal(opening.next(1000,{pending:true,hand:true}).speed,1)
  assert.equal(opening.next(1100,{stop:true,pending:true,hand:true}).speed,1,"not while the hand is on it")
  assert.equal(opening.done,false)
  opening.next(2000,{stop:true,pending:true})
  assert.equal(opening.active,true)
  const late=createSlowOpening()
  late.next(12001,{stop:true,pending:true})
  assert.equal(late.done,true)
})

test("a stop in the opening shot is evidence enough: the calm begins with the first work that is left, without another stop", () => {
  const opening=createSlowOpening()
  opening.next(500,{stop:true,pending:false})
  assert.equal(opening.active,false,"the opening shot itself keeps its speed")
  opening.next(3300,{pending:true})
  assert.equal(opening.active,true)
})

test("during the slow phase only finite jobs may rush and one new picture is required after a link", () => {
  const q=createPreparation(), finite={due:()=>60,items:[1]}, never={due:()=>Infinity,items:[1]}, jobs=new Set([finite,never])
  assert.equal(q.next(jobs,false,false,false,true),undefined)
  q.picture(16)
  assert.equal(q.next(jobs,false,false,false,true),finite)
  q.linked()
  assert.equal(q.next(jobs,false,false,false,true),undefined)
  q.picture(16)
  assert.equal(q.next(new Set([never]),false,false,false,true),null)
  assert.equal(q.next(jobs,false,false,false,false),undefined)
})

function simulate(costs, listeningAt, slow) {
  const q=createPreparation(), opening=createSlowOpening(), jobs=new Set(costs.map((cost,i)=>({cost,due:()=>[8,24,15,60,60,60,60,60][i%8],items:[1]})))
  let now=0,last=0,stop=false,high=0,longest=0,lastBuild=0,started=null,ended=null
  while(jobs.size&&now<180000) {
    now+=16
    const gap=now-last; last=now
    if(now<3000)continue // preparation queue just after first picture in fake-card probe
    const move=slow?opening.next(now,{stop,pending:!!jobs.size,playing:now>=listeningAt}):{speed:1,rush:false}
    if(move.speed<.999&&started===null)started=now
    if(started!==null&&move.speed>=.999&&ended===null)ended=now
    stop=false
    q.picture(gap)
    const job=q.next(jobs,false,false,now<listeningAt,move.rush)
    if(!job)continue
    if(move.speed>.5){high+=job.cost;longest=Math.max(longest,job.cost)}
    now+=job.cost; lastBuild=now; stop=job.cost>100
    jobs.delete(job);q.linked()
  }
  if(started!==null&&ended===null) {
    while(!opening.done) { now+=16; opening.next(now,{pending:false,playing:now>=listeningAt}) }
    ended=now
  }
  return {high,longest,lastBuild,slow:started===null?0:ended-started}
}
test("synthetic low-new and all-new finite-job visit table", () => {
  const low=[300,420,500,350,800,350,450], all=[800,650,720,900,1100,820,690,770,840,550]
  for(const [label,costs] of [["low-new",low],["all-new",all]]) for(const at of [1000,4000,20000]) {
    const before=simulate(costs,at,false), after=simulate(costs,at,true)
    console.log(label, at, JSON.stringify({before,after}))
    assert.equal(before.high,costs.reduce((a,b)=>a+b,0))
    assert.ok(after.high<=before.high)
    if(label==="low-new")assert.ok(after.high<=before.high/3, "at least two thirds less high-speed stop time")
  }
})

test("the light keeps the clock's pace in the calm on every screen, and a film never sees the calm", async () => {
  const {readFileSync} = await import("node:fs"), {runInNewContext} = await import("node:vm")
  const clockFactory = runInNewContext(readFileSync("public/world-clock.js", "utf8") + "\ncreateWorldClock"), live = readFileSync("public/sea/live.js", "utf8")
  const line = live.match(/if \(calm\) (\{ unlit \+= .*?world\.uncover\(light\) \})/)[1], uncover = new Function("s", "elapsed", "steps", "HZ", `let unlit = s.unlit; const world = {uncover: n => { s.lit += n }}; ${line}; s.unlit = unlit`)
  for (const hz of [60, 90, 120]) {
    const clock = clockFactory(), s = {unlit: 0, lit: 0}; let at = 0; clock.advance(0)
    for (let i = 1; i <= hz * 6; i++) { const gap = i % 100 ? 1000 / hz : 300; at += Math.min(gap, 34) * .25; s.wall = (s.wall ?? 0) + gap; const {steps} = clock.advance(at); s.lit += steps; uncover(s, gap, steps, 60) }
    assert.ok(Math.abs(s.lit - s.wall * .06) <= 1.01, `${hz}: ${s.lit} of ${s.wall * .06}`)
  }
  assert.match(live, /eligible: [^\n]*!window\.drawJamFilm/)
})
