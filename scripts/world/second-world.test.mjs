import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {DRIVES, PATCHES} from "../../runtime/world/core/patch.mjs"
import {SOURCES,blank,check,play} from "../../runtime/world/core/table.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const dt=1/60
const names={lead:"tessera.dawn",texture:"tessera.grain",size:"tessera.width",section:"tessera.turn"}
const event={kind:"event",rest:0,channel:"motion"}
const cycle={kind:"cycle",rest:0,channel:"motion"}
const level={kind:"level",rest:0,channel:"motion"}
const drives={[names.lead]:{...event,reportsPart:true},[names.texture]:cycle,[names.size]:level,[names.section]:event}
const arrangement=[
  {drive:names.lead,from:["lead.event","bar"]},
  {drive:names.texture,from:["cycle"],sizes:["bar"],spread:"canon",land:.28,pull:16},
  {drive:names.size,from:["presence"]},
  {drive:names.section,from:["place"]},
]
const beats=Array.from({length:48},(_,i)=>500*i)
const read=reader(score("test-seam",24000,[],undefined,{pulse:{beats,bars:beats.filter((_,i)=>i%4===0).map((_,i)=>4*i)}}))
const hit={count:1,since:0,until:2,phase:0,strength:.72}
const company={lead:"line",leadEvent:hit,swell:.3,presence:.61,place:hit,placeKind:"new",placeReturn:false}
const live=(time,reset=false)=>({time,reset,playing:true,bass:.3,energy:.4,mid:.2,air:.2,
  beat:false,count:0,pulse:.1,accent:.1,kick:.1})

test("a new world reads musical material and declares which event reports the lead",()=>{
  const frame=blank(drives)
  assert.deepEqual(Object.keys(frame),Object.values(names))
  const step=play(check(arrangement,drives),drives)
  step(read(4000),null,dt,frame,null,null,company)
  assert.equal(frame[names.lead].source,"lead.event")
  assert.equal(frame[names.lead].part,"line")
  assert.equal(frame[names.lead].count,1)
  assert.equal(frame[names.texture].source,"cycle")
  assert.equal(frame[names.texture].cycles[0].id,"bar")
  assert.equal(frame[names.size].value,.61)
  assert.equal(frame[names.section].source,"place")
  step(read(6000),null,dt,frame,null,null,{...company,leadEvent:null})
  assert.equal(frame[names.lead].source,"bar")
})

const action="tessera.action",strength="tessera.gameLevel",confirm="tessera.confirm",latch="tessera.latch"
const gameDrives={...drives,[confirm]:{...event,reportsGain:true},[latch]:{...level,duckModulator:true}}
const gameRows=arrangement.map(row=>row.drive===names.size?{...row,duck:1}:row).concat([
  {drive:confirm,from:[action,"bar"],duck:.5},{drive:latch,from:[strength]},
])
const sources={
  [action]:{kind:"event",part:"pulse",rung:"note",read:({world,live})=>
    world?.actionAt!==undefined&&live.time>=world.actionAt&&live.time-world.actionAt<=.15
      ?{...hit,phase:0,since:live.time-world.actionAt}:null},
  [strength]:{kind:"level",part:"song",rung:"level",read:({world})=>world?.duck??null},
}
test("a player event is timed like music, with fallback and an independent duck level",()=>{
  const step=play(check(gameRows,gameDrives,sources),gameDrives,sources)
  const frame=blank(gameDrives), actionAt=4.233
  let first
  for(let i=0;i<51;i++){
    const s=4+i*dt
    step(read(s*1000),live(s),dt,frame,null,null,company,{actionAt,duck:.5})
    if(i===0)assert.equal(frame[confirm].source,"bar")
    if(frame[confirm].source===action && frame[confirm].fresh)first??=s
  }
  assert.ok(first>=actionAt&&first-actionAt<=dt)
  assert.equal(frame[confirm].source,"bar")
  assert.equal(frame[latch].value,.5)
  assert.equal(frame[names.size].value,.305)
  assert.equal(frame[confirm].gain,.75)
})

test("looking up an already played action after a seek shows its current frame without replaying it",()=>{
  const run=play(gameRows,gameDrives,sources), tape=blank(gameDrives)
  const t=4.3, data={actionAt:4.233,duck:.5}
  for(let i=0;i<=18;i++){const s=4+i*dt;run(read(s*1000),live(s),dt,tape,null,null,company,data)}
  const seek=blank(gameDrives)
  play(gameRows,gameDrives,sources)(read(t*1000),live(t,true),dt,seek,null,null,company,data)
  for(const field of ["source","count","strength","gain"])assert.equal(seek[confirm][field],tape[confirm][field])
  assert.ok(Math.abs(seek[confirm].since-tape[confirm].since)<1e-7)
  assert.equal(seek[names.size].value,tape[names.size].value)
  assert.equal(seek[confirm].fresh,false)
})

test("caller sources, duck ownership and source declarations cannot be ambiguous",()=>{
  assert.throws(()=>check(gameRows,gameDrives),/Unknown source/)
  assert.throws(()=>check([],gameDrives,{bar:sources[action]}),/Repeated/)
  assert.throws(()=>check([],gameDrives,{extra:{kind:"event",read:()=>null}}),/caller source/)
  assert.throws(()=>check([],{...gameDrives,other:{...level,duckModulator:true}},sources),/Multiple duck modulators/)
  assert.throws(()=>check([{drive:latch,from:[strength],duck:.5}],gameDrives,sources),/Invalid duck/)
})

test("the table evaluator does not name stock bodies or arrangements, or import their module",()=>{
  const engine=readFileSync(new URL("../../world/table.mts",import.meta.url),"utf8")
  const words=new Set(Object.keys(DRIVES))
  const references=[...engine.matchAll(/["']([^"'\n]+)["']/g)]
    .map(m=>m[1]).filter(value=>words.has(value))
  assert.deepEqual([...new Set(references)].sort(),[])
  assert.doesNotMatch(engine,/\b(?:DEFAULT|CALM|BUSY|LEGACY|UNISON|SEA|PATCHES)\b/)
  assert.doesNotMatch(engine,/["'][^"']*\/patch\.m[jt]s["']/)
  const reserved=new Set(Object.keys(PATCHES).filter(name=>name!=="unison"))
  const named=[...engine.matchAll(/["']([^"'\n]+)["']/g)].map(m=>m[1]).filter(value=>reserved.has(value))
  assert.deepEqual(named,[])
})

// Nobody wrote these bodies. A rule makes each one and its link to the music from a seed.
const links=[["event",["lead.event","bar"]],["cycle",["cycle"]],["level",["presence"]],["event",["place"]],["level",["bass","presence"]],["event",["low","bar"]]]
function grow(seed,index){
  const [kind,from]=links[(seed*7+index*5)%links.length], id="grown."+seed+"."+index
  const row=kind==="cycle"?{drive:id,from,sizes:[index%2?"bar":"tap"],spread:"canon",land:.28,pull:16}:{drive:id,from}
  return {id,drives:{[id]:{kind,rest:0,channel:"motion"}},rows:[row]}
}
const moving=ms=>({...company,leadEvent:read(ms).bar,place:read(ms).bar})
const unlocked=frame=>JSON.stringify(frame,(key,value)=>key==="lock"?undefined:value)

test("bodies made by a rule from a seed run with no hand-written list",()=>{
  for(const seed of [1,2,3,4,5])for(const count of [1,5,12]){
    const made=Array.from({length:count},(_,i)=>grow(seed,i))
    const drives=Object.assign({},...made.map(b=>b.drives)), rows=made.flatMap(b=>b.rows)
    const step=play(check(rows,drives),drives), frame=blank(drives)
    for(let i=0;i<600;i++){const s=2+i*dt;step(read(s*1000),live(s,i===0),dt,frame,null,null,moving(s*1000))}
    for(const {id} of made)assert.notEqual(frame[id].source,null,id)
  }
})

test("a body that appears part way through a song joins in step and disturbs nothing already there",()=>{
  // Each body carries its own small table, so adding one rebuilds nothing.
  const body=index=>{const b=grow(3,index);return {...b,step:play(check(b.rows,b.drives),b.drives),frame:blank(b.drives)}}
  const alone=[0,1,2,3,4,5].map(body), crowd=[0,1,2,3,4,5].map(body), late=[], early=[6,7,8,9,10,11].map(body)
  for(let i=0;i<900;i++){
    const s=2+i*dt, args=[read(s*1000),live(s,i===0),dt]
    if(i===450)late.push(...[6,7,8,9,10,11].map(body))
    for(const group of [alone,crowd,early,late])for(const b of group)b.step(...args,b.frame,null,null,moving(s*1000))
    // The bodies that were already there are untouched by the arrivals.
    for(let k=0;k<6;k++)assert.equal(JSON.stringify(crowd[k].frame),JSON.stringify(alone[k].frame))
    // A late body is in step with the song on its first frame. Nothing it shows was built up over time,
    // except how firmly a stroke holds the beat, which fades in within three quarters of a second.
    if(i>=450)for(let k=0;k<6;k++){
      const mine=late[k].frame[late[k].id], theirs=early[k].frame[early[k].id]
      assert.equal(unlocked(late[k].frame),unlocked(early[k].frame),late[k].id+" frame "+i)
      if("lock" in theirs){
        assert.ok(mine.lock<=theirs.lock+1e-12,late[k].id+" frame "+i)
        if(i===450)assert.ok(mine.lock<.2)
        if(i>=495)assert.ok(theirs.lock-mine.lock<1e-3,late[k].id+" frame "+i)
      }
    }
  }
})

test("a rule that knows only a source's kind, part and rung can link a body to any of them",()=>{
  // The rule never reads a source's name. It asks for a part of the music at a rung and takes what is there.
  const offered=Object.entries(SOURCES).map(([name,{kind,part,rung}])=>({name,kind,part,rung}))
  const wants=new Map()
  for(const s of offered)wants.set(s.part+"/"+s.rung+"/"+s.kind,[...(wants.get(s.part+"/"+s.rung+"/"+s.kind)??[]),s.name])
  for(const part of ["pulse","low","line","voice","air","song"])
    assert.ok(offered.some(s=>s.part===part),"nothing offers the "+part)
  let index=0
  for(const [want,from] of wants){
    const kind=want.split("/")[2], id="asked."+index++
    const drives={[id]:{kind,rest:0,channel:"motion"}}
    const row=kind==="cycle"?{drive:id,from,sizes:["tap"],spread:"unison",land:.28,pull:16}:{drive:id,from}
    const step=play(check([row],drives),drives), frame=blank(drives)
    for(let i=0;i<300;i++){const s=2+i*dt;step(read(s*1000),live(s,i===0),dt,frame,null,null,moving(s*1000))}
    for(const value of Object.values(frame[id]))if(typeof value==="number")assert.ok(!Number.isNaN(value),want)
  }
  assert.ok(wants.size>=15)
})
