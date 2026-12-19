import assert from "node:assert/strict"
import {gamePlan, take, replay} from "./circuit.mjs"
import {model,check,recording,track,sideFor,planFor} from "./fixture.mjs"

const recordingWith = gaps => {
  let at = 0
  return track(gaps.map(gap=>at+=gap))
}
function planWith(gaps) {
  return gamePlan(model,recordingWith(gaps),"same-school",true)
}
function crossing(plan, opening, word, offsets = [], pos = 4) {
  const run = take(plan,recording,"practice","pearl",opening)
  const index = opening ? plan.times.indexOf(opening.atMs) : 0
  const cue = plan.cue(run.state,plan.times[index])
  assert.ok(run.choose(cue,plan.ring[pos]))
  for (const [i,letter] of [...word].entries()) {
    const at = plan.times[index+i] + (offsets[i] ?? 90)
    if (letter === "-") continue
    if (letter === "F") run.trim(false)
    const side = sideFor(plan.cue(run.state,at),letter === "N" ? "near" : "far")
    const proposal = plan.press(run.state,at,side,"key","practice").last
    assert.ok(run.accept(proposal))
    if (run.last.returned) break
  }
  return run
}

check("same opening, goal and school require opposite decisions after a change in music",()=>{
  const long = planWith([2800,2800,2800,2800])
  const short = planWith([2800,2200,2300,2800])
  assert.equal(long.rules,3)
  assert.deepEqual(long.ring,short.ring)
  assert.deepEqual(long.cue(long.initial,2800),short.cue(short.initial,2800))
  assert.deepEqual(long.spans,[3,3,3,3])
  assert.deepEqual(short.spans,[3,2,2,3])
  for (const [plan,first,route] of [[long,"N","NFF"],[short,"F","FFFF"]]) {
    const openings = new Set()
    for (const a of "NF") for (const b of "NF-") for (const c of "NF-") for (const d of "NF-") {
      const run = crossing(plan,null,a+b+c+d)
      if (run.last.pearl) openings.add(a)
    }
    assert.deepEqual([...openings],[first])
    // Precision may buy another way out. It never takes the ordinary one.
    for (let mask=0;mask<16;mask++) {
      const offsets = plan.times.map((_,i)=>mask & (1<<i) ? 0 : 90)
      const run = crossing(plan,null,route,offsets)
      assert.ok(run.last.pearl)
      assert.deepEqual(replay(plan,recording,run.tape()).last,run.last)
      assert.equal(replay(plan,recording,{...run.tape(),spans:[4,4,4,4]}),null)
    }
  }
})

check("a retry inherits the heading and chosen reach at departure without claiming old passes",()=>{
  const plan = planFor()
  const play = take(plan,recording,"play")
  for (const [i,reach] of ["far","near","near","near"].entries()) {
    const at = plan.times[i]
    const side = sideFor(plan.cue(play.state,at),reach)
    play.press(at,side,"key")
  }
  assert.equal(play.last.returned,true)
  play.trim(false)
  const before = play.state
  const at = plan.times[4], choice = sideFor(plan.cue(before,at),"far")
  play.press(at,choice,"touch")
  const opening = play.departure
  assert.equal(opening.state,before)
  assert.equal(opening.state.heading,-1)
  assert.equal(opening.state.extend,false)
  const practice = take(plan,recording,"practice","home",opening)
  assert.equal(practice.last,null)
  assert.equal(practice.route,null)
  practice.press(at,choice,"touch")
  assert.equal(practice.state.carrier,play.state.carrier)
  const saved = practice.tape()
  assert.equal(saved.lead.length,4)
  assert.equal(saved.steps.length,1)
  const copy = replay(plan,recording,saved)
  assert.equal(copy.results.length,1)
  assert.deepEqual(copy.last,practice.last)
  assert.equal(replay(plan,recording,{...saved,lead:saved.lead.slice(0,2)}),null)
  assert.equal(replay(plan,recording,{...saved,mode:"play"}),null)
  assert.throws(()=>take(planFor("another"),recording,"practice","home",opening),/practice start/)
})

check("a missed route can be retried from a displaced sender with the same selected pearl",()=>{
  const plan = gamePlan(model,track(),"return",true)
  const run = take(plan,recording,"play","pearl")
  run.press(plan.times[0],"left","touch")
  run.press(plan.times[1]-410,"right","touch")
  const before = run.state
  assert.notEqual(before.carrier,plan.initial.carrier)
  assert.equal(run.route,null)
  const cue = plan.cue(before,plan.times[2])
  const star = run.options(cue).choices.at(-1).id
  assert.ok(run.choose(cue,star))
  run.press(cue.atMs,"left","touch")
  const retry = take(plan,recording,"practice","pearl",run.departure)
  assert.equal(retry.state,before)
  assert.equal(retry.target(cue),star)
  retry.press(cue.atMs,"left","touch")
  const copy = replay(plan,recording,retry.tape())
  assert.equal(copy.last.star,star)
  assert.equal(copy.last.home,before.carrier)
  assert.equal(copy.results.length,1)
})

check("an identical precise crossing counts even when every offered pass is on the left",()=>{
  const plan = gamePlan(model,recordingWith([2800,2800,2800,2800,2800]),"loop0",true)
  const direct = crossing(plan,null,"NFF",[0,0,0])
  const rest = crossing(plan,null,"NF-F",[0,0,0,0])
  assert.deepEqual(direct.last.trail,rest.last.trail)
  assert.ok(direct.last.pearl && rest.last.pearl)
  assert.equal(new Set(direct.tape().steps.map(step=>step[1])).size,2)
  assert.equal(new Set(rest.tape().steps.map(step=>step[1])).size,1)
  assert.ok(direct.last.crossing && rest.last.crossing)
})

// A player who learned six short routes by the position of the pearl
// could sweep the steady school without attending to a single musical gap.
// Keep that strategy as a control. Its timing never earns an extended reach.
function memorized(plan, rate, chooseSecond) {
  const run = take(plan,recording,"play","pearl")
  const slots = id => ((plan.ring.indexOf(id) - plan.ring.indexOf(run.state.carrier)) *
    run.state.heading + plan.ring.length) % plan.ring.length
  const words = {2:"FNFN",3:"FNF",4:"NFF",5:"NNFFFF",8:"FFFFFFF",9:"FNNFNN",10:"FNFN"}
  let word = "", openings = 0, wins = 0
  for (const at of plan.times) {
    const cue = plan.cue(run.state,at)
    if (!run.route) {
      const goal = run.target(cue)
      if (!goal) continue
      if (chooseSecond) {
        if (!run.choose(cue,plan.ring.find(id=>slots(id)===2))) continue
        word = "FNNN"
      } else {
        const k = slots(goal)
        word = words[k] ?? ""
        if ([2,9,10].includes(k) && slots(cue[sideFor(cue,"far")].to) === 4) {
          word = "FN" + word.slice(1)
        }
      }
      openings++
    }
    const reach = word.startsWith("F") ? "far" : "near"
    const visible = Math.ceil((at - Math.min(cue.left.windowMs,cue.right.windowMs)) * rate / 1000)
    const result = run.press(Math.round(visible * 1000 / rate + 205),sideFor(cue,reach),"key")
    assert.equal(result.event.outcome,"catch")
    if (result.pearl && word) wins++
    word = word.slice(1)
  }
  assert.ok(openings > 0)
  assert.deepEqual(replay(plan,recording,run.tape()).last,run.last)
  return {openings,wins}
}

check("the position-only strategy sweeps steady crossings but cannot ignore a changing phrase",()=>{
  const gaps = [2200,2660,3170,4260,2210,3360,2300,2700,3800,3100,2710,2360]
  const song = recordingWith(Array.from({length:48},(_,i)=>gaps[i % gaps.length]))
  song.sheet.durationMs = song.sheet.hits.low.at.at(-1) + 1500
  for (const layout of ["coast","channel"]) {
    const steady = gamePlan(model,song,layout)
    const tide = gamePlan(model,song,layout,true)
    for (const rate of [30,60]) {
      for (const second of [false,true]) {
        const control = memorized(steady,rate,second)
        assert.equal(control.openings,control.wins)
      }
      const crossing = memorized(tide,rate,false)
      assert.ok(crossing.wins < crossing.openings)
    }
  }
})
