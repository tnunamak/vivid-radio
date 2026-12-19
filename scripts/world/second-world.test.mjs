import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {DRIVES, blank, check, play} from "../../runtime/world/core/patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const dt=1/60
const names={lead:"tessera.dawn", texture:"tessera.grain", size:"tessera.width", section:"tessera.turn"}
const event={kind:"event",rest:0,channel:"motion"}
const cycle={kind:"cycle",rest:0,channel:"motion"}
const level={kind:"level",rest:0,channel:"motion"}
const drives={[names.lead]:event,[names.texture]:cycle,[names.size]:level,[names.section]:event}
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

test("a new world can already read four built-in musical drives through its own names",()=>{
  const frame=blank(drives)
  assert.deepEqual(Object.keys(frame),Object.values(names))
  const step=play(check(arrangement,drives),drives)
  step(read(4000),null,dt,frame,null,null,company)
  assert.equal(frame[names.lead].source,"lead.event")
  assert.equal(frame[names.lead].count,1)
  assert.equal(frame[names.texture].source,"cycle")
  assert.equal(frame[names.texture].cycles[0].id,"bar")
  assert.equal(frame[names.size].value,.61)
  assert.equal(frame[names.section].source,"place")
  step(read(6000),null,dt,frame,null,null,{...company,leadEvent:null})
  assert.equal(frame[names.lead].source,"bar")
})

test("an event drive with another name still needs a way to declare its leading part",{todo:"lead part is tied to a stock drive name"},()=>{
  const frame=play(arrangement,drives)(read(4000),null,dt,blank(drives),null,null,company)
  assert.equal(frame[names.lead].part,"line")
})

test("a game can supply its own event source",{todo:"there is no caller-supplied source input"},()=>{
  const gameAction="tessera.action"
  // The game owns the action. It must not have to teach the music system this name.
  const gameDrives={...drives,"tessera.confirm":event}
  const gameRows=[...arrangement,{drive:"tessera.confirm",from:[gameAction,"bar"]}]
  const start=4000
  let playerTime=null
  const liveGame={kind:"event",part:"pulse",rung:"note",
    read:()=>playerTime===start?hit:null}
  const frame=blank(gameDrives)
  const step=play(check(gameRows,gameDrives,{[gameAction]:liveGame}),gameDrives,{[gameAction]:liveGame})
  playerTime=start
  step(read(start),null,dt,frame)
  assert.equal(frame["tessera.confirm"].source,gameAction)
  assert.ok(frame["tessera.confirm"].since<=1000*dt)
  playerTime=null
  step(read(start+500),null,dt,frame)
  assert.equal(frame["tessera.confirm"].source,"bar")
})

test("a game-owned level can duck a musical drive",{todo:"the stock duck drive is the only modulator"},()=>{
  const strength="tessera.gameLevel"
  const latch="tessera.latch"
  const gameDrives={...drives,[latch]:level}
  const game={ [strength]:{kind:"level",part:"song",rung:"level",read:()=>.5}}
  const rows=arrangement.map(row=>row.drive===names.size?{...row,duck:1}:row)
  rows.push({drive:latch,from:[strength]})
  const frame=blank(gameDrives)
  play(check(rows,gameDrives,game),gameDrives,game)(read(4000),null,dt,frame,null,null,company)
  assert.equal(frame[latch].value,.5)
  assert.equal(frame[names.size].value,.305)
})

test("the engine can run without knowing the sea or orchard body's name",{todo:"stock drive names in validation, blank, projection, and play"},()=>{
  const file=readFileSync(new URL("../../world/patch.mts",import.meta.url),"utf8")
  // Exclude lists and arrangements; examine the validation and evaluator separately.
  const start=file.indexOf("export function check")
  const arranged=file.indexOf("\nconst stroke=",start)
  const frame=file.indexOf("\nconst landmarkProjection=",arranged)
  assert.ok(start>=0&&arranged>start&&frame>arranged,"could not locate engine boundaries")
  const engine=file.slice(start,arranged)+file.slice(frame)
  const stock=new Set(Object.keys(DRIVES))
  const references=[...engine.matchAll(/["']([^"'\n]+)["']/g)]
    .map(m=>m[1]).filter(value=>stock.has(value))
  assert.deepEqual([...new Set(references)].sort(),[])
})
