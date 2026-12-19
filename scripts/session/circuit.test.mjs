import test from "node:test"
import assert from "node:assert/strict"
import {model, check, recording, beats, track, planFor, sideFor} from "./fixture.mjs"
import {approach, gamePlan, replay, take} from "./circuit.mjs"
import {phrase} from "./course.mjs"
import {defaultKeys, memory} from "./memory.mjs"
import {helm} from "./helm.mjs"

function pass(plan, run, i, reach, {offset = 0, extend = true, input = "key"} = {}) {
  const at = plan.times[i] + offset
  const from = plan.trim(run.state,extend)
  const side = sideFor(plan.cue(from,at),reach)
  const event = plan.press(from,at,side,input,run.tape().mode).last
  const result = run.accept(event)
  assert.ok(result)
  return result
}

test("retry starts before a real attack, including near either end of a song",()=>{
  assert.deepEqual(approach(beats, 3800, 1350),{target:4600,startMs:2750})
  assert.deepEqual(approach([1450],1600,1350),{target:1450,startMs:0})
  assert.equal(approach([],0,1350),null)
  assert.equal(phrase(beats,0).endMs,12000)
  assert.equal(phrase(beats,0,[{atMs:18000,strength:1}]).endMs,18000)
  assert.equal(phrase(beats,beats.length-3),null)
})

test("blocked storage still supports independent, valid left and right remaps",()=>{
  const store = memory(()=>{throw Error("denied")})
  assert.equal(store.local,false)
  assert.deepEqual(store.keys,defaultKeys)
  assert.equal(store.setKeys(["KeyJ","KeyJ"]),false)
  assert.equal(store.setKeys(["Escape","ArrowUp"]),false)
  assert.equal(store.setKeys(["Digit1","ArrowUp"]),true)
  assert.deepEqual(store.keys,["Digit1","ArrowUp"])
})

check("the first deliberate sender is home, rests are free and one press consumes a cue",()=>{
  const plan = planFor()
  const run = take(plan,recording,"play")
  assert.equal(run.press(0,"left","key"),null)
  const first = pass(plan,run,1,"far")
  assert.equal(run.route.home,first.event.cue.from)
  assert.equal(run.route.passes,1)
  assert.equal(run.press(beats[1]+20,"left","key"),null)
  const receiver = run.state.carrier
  const second = pass(plan,run,3,"near",{input:"touch"})
  assert.equal(second.event.cue.from,receiver)
  pass(plan,run,4,"near")
  const home = pass(plan,run,5,"near")
  assert.equal(home.returned,true)
  assert.equal(home.crossing,true)
  assert.equal(home.passes,4)
  assert.equal(run.route,null)
  assert.deepEqual(replay(plan,recording,run.tape()).last,home)
})

check("early and late misses lose only the route, never the next sender or the song",()=>{
  const plan = planFor()
  const run = take(plan,recording,"practice")
  pass(plan,run,0,"near")
  const home = run.state.carrier
  for (const [i,offset] of [[1,-237],[2,224]]) {
    const miss = pass(plan,run,i,"near",{offset})
    assert.equal(miss.event.outcome,"miss")
    assert.equal(miss.event.offsetMs,offset)
    assert.equal(run.route,null)
    assert.equal(run.state.carrier,home)
  }
  assert.equal(pass(plan,run,4,"far",{offset:100}).home,home)
  assert.equal(replay(plan,recording,run.tape()).results.length,4)
})

check("the physical inside receiver after a precise catch survives acceptance and replay",()=>{
  const plan = planFor()
  const run = take(plan,recording,"play")
  pass(plan,run,0,"near")
  const outside = plan.cue(run.state,beats[1])
  const side = sideFor(outside,"far")
  const before = plan.trim(run.state,false)
  const event = plan.press(before,beats[1],side,"touch","play").last
  assert.notEqual(event.cue[side].to,outside[side].to)
  assert.equal(run.accept({...event,extend:true}),null)
  assert.equal(run.accept({...event,extend:undefined}),null)
  assert.equal(run.accept(event).event.extend,false)
  assert.equal(run.state.carrier,event.cue[side].to)
  const tape = run.tape()
  assert.equal(tape.steps[1][3],false)
  assert.deepEqual(replay(plan,recording,tape).last,run.last)
  const [at,direction,input] = tape.steps[0]
  for (const bad of [[at,direction,input],[at,direction,input,false,null],[at,"x",input,true,null],
    [at,direction,"robot",true,null],[NaN,direction,input,true,null]]) {
    assert.equal(replay(plan,recording,{...tape,steps:[bad]}),null)
  }
  assert.equal(replay(plan,recording,{...tape,steps:tape.steps.concat(tape.steps)}),null)
})

check("a changed layout, rule, analysis or 181 ms shift cannot reinterpret a saved take",()=>{
  const plan = planFor()
  const run = take(plan,recording,"play")
  pass(plan,run,0,"far")
  const tape = run.tape()
  const shifted = gamePlan(model,track(beats.map(t=>t+181)))
  assert.equal(replay(shifted,recording,tape),null)
  assert.equal(replay(planFor("different-school"),recording,tape),null)
  for (const change of [{rules:1},{score:"another"},{layout:"x"},{ring:[...plan.ring].reverse()}]) {
    assert.equal(replay({...plan,...change},recording,tape),null)
  }
  assert.equal(replay(plan,recording,{...tape,version:1}),null)
  assert.equal(replay(plan,"a".repeat(64),tape),null)
})

check("players can choose a reachable detour, then keep playing if the phrase passes",()=>{
  const plan = planFor()
  for (const late of [false,true]) {
    const run = take(plan,recording,"play","pearl")
    const cue = plan.cue(run.state,beats[0])
    const offer = run.options(cue)
    assert.equal(new Set(offer.choices.map(o => o.firstReach)).size,2)
    assert.equal(run.choose(cue,cue.from),false)
    assert.equal(run.choose(cue,plan.ring[2]),true)
    pass(plan,run,0,"far")
    assert.equal(run.choose(cue,plan.ring[4]),false)
    assert.equal(pass(plan,run,1,"near").found,true)
    pass(plan,run,2,"near")
    const home = pass(plan,run,late ? 4 : 3,"near")
    assert.equal(home.returned,true)
    assert.equal(home.pearl,!late)
    assert.deepEqual(replay(plan,recording,run.tape()).last,home)
  }
})

check("reload verifies claims, leaves old takes intact and keeps practice separate",()=>{
  const plan = planFor()
  const rows = new Map([["jj-light-v1",'{"keys":["KeyQ","KeyE"]}']])
  const get = () => ({getItem:key=>rows.get(key),setItem:(key,value)=>rows.set(key,value)})
  const store = memory(get)
  assert.deepEqual(store.keys,["KeyQ","KeyE"])
  const run = take(plan,recording,"play")
  for (const [i,reach] of ["far","near","near","near"].entries()) {
    pass(plan,run,i,reach)
    store.keep(plan,run)
  }
  const reload = memory(get)
  const saved = reload.read(plan,recording,"play")
  assert.equal(saved.first.steps.length,1)
  assert.equal(saved.home.steps.length,4)
  assert.deepEqual(reload.read(plan,recording,"practice"),{})
  const address = [...rows.keys()].find(k=>k.startsWith("jj-light-v2/"))
  rows.set(address,JSON.stringify({pearl:saved.home,home:saved.first,first:saved.first}))
  assert.deepEqual(memory(get).read(plan,recording,"play"),{first:saved.first})
  assert.equal(rows.get("jj-light-v1"),'{"keys":["KeyQ","KeyE"]}')
  const full = memory(()=>({getItem:()=>null,setItem:()=>{throw Error("full")}}))
  full.keep(plan,run)
  assert.equal(full.local,false)
  assert.deepEqual(full.read(plan,recording,"play").home,run.tape())
})

check("steering can ride or oppose the same pass, with no extra claim on its beat",()=>{
  const plan = planFor()
  const run = take(plan,recording,"play")
  const {event} = pass(plan,run,0,"near")
  const now = () => event.atMs
  const pilot = helm({sheet:track().sheet,ring:plan.ring},now)
  const rest = {x:0,y:0,drive:0}
  pilot.key("KeyW",true)
  pilot.key("ArrowDown",true)
  assert.deepEqual(pilot.sample(event.atMs + 300),rest)
  pilot.clear()
  const dir = event.side === "left" ? -1 : 1
  pilot.stick({x:dir,y:0})
  pilot.accept(event)
  const ride = pilot.sample(event.atMs + 330)
  pilot.clear()
  pilot.accept(event)
  pilot.stick({x:-dir,y:0})
  const oppose = pilot.sample(event.atMs + 330)
  assert.ok(dir * (ride.x - oppose.x) > 1)
  assert.ok(ride.drive > oppose.drive)
  assert.equal(run.route.passes,1)
  pilot.clear()
  assert.deepEqual(pilot.sample(event.atMs + 330),rest)
})

check("moving the pearl alone reverses the winning opening on the same four accents",()=>{
  for (const layout of [recording,"opposite","return","other-school"]) {
    const plan = planFor(layout)
    const cue = plan.cue(plan.initial,beats[0])
    const routes = [
      {goal:2,path:["far","near","near","near"]},
      {goal:4,path:["near","far","far"]}
    ]
    for (const {goal,path} of routes) {
      for (const offset of [0,90]) {
        const tapes = []
        for (const pos of [2,4]) {
          const run = take(plan,recording,"play","pearl")
          assert.ok(run.choose(cue,plan.ring[pos]))
          for (const [i,reach] of path.entries()) pass(plan,run,i,reach,{offset,extend:false})
          assert.equal(run.last.returned,true)
          assert.equal(run.last.pearl,pos===goal)
          assert.deepEqual(replay(plan,recording,run.tape()).last,run.last)
          tapes.push(run.tape().steps.map(step=>step.slice(0,4)))
        }
        assert.deepEqual(tapes[0],tapes[1])
      }
    }
  }
})
