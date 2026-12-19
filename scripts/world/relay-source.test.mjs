import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"

const source=readFileSync("public/world.js","utf8")
const createRelaySource=runInNewContext(source.slice(0,source.indexOf("async function mountWorld"))+";createRelaySource")
const a="a".repeat(16), b="b".repeat(16)
const track=(id,startedAt=1)=>({id,startedAt})
const score=id=>({id,sheet:Object.freeze({recording:(id===a?"c":"d").repeat(64)})})
const media=id=>"https://station.invalid/audio/"+id
function radio(host={}){
  const transport={track:track(a),remote:false,score:null}
  const audio={src:media(a),currentSrc:media(a)}
  const player={audio,currentTrack:()=>transport.track,remotePlayback:()=>transport.remote}
  const ro=()=>transport.score
  const key=t=>t?.id+"/"+t?.startedAt
  return {audio,transport,...createRelaySource(player,host,ro,key)}
}
test("the relay joins the song that really started, even when station and media change in opposite orders",()=>{
  const {select,read,audio,transport}=radio()
  transport.score=score(a)
  assert.equal(read(),null)
  select(a)
  const first=read()
  assert.equal(first.id,a)
  assert.ok(Object.isFrozen(first))
  assert.equal(first.sheet,transport.score.sheet)
  assert.notEqual(first.sheet.recording.slice(0,16),a)
  transport.score=score(a)
  select(a)
  assert.equal(read(),first,"resume and enrichment keep the same take")
  transport.track=track(b)
  assert.equal(read(),null)
  transport.score=score(b)
  assert.equal(read(),null)
  audio.src=media(b)
  assert.equal(read(),null)
  audio.currentSrc=media(b)
  assert.equal(read(),null)
  select(b)
  assert.equal(read().id,b)
  transport.score=score(a)
  assert.equal(read(),null,"the previous request arrived late")
  transport.score=score(b)
  audio.src=media(a)
  assert.equal(read(),null,"the new source was assigned before the player announced it")
  audio.currentSrc=audio.src
  transport.track=track(a)
  select("")
  assert.equal(read(),null)
  select(a)
  assert.equal(read(),null)
  transport.score=score(a)
  assert.equal(read().id,a)
})

test("same song, later airing waits for playback, and a remote speaker never plays the local game",()=>{
  const {select,read,transport,audio}=radio()
  transport.score=score(a)
  select(a)
  const first=read()
  transport.track=track(a,2)
  assert.equal(read(),null)
  select(a)
  assert.notEqual(read(),first)
  transport.remote=true
  assert.equal(read(),null)
  transport.remote=false
  assert.equal(read().id,a)
  transport.track=null
  assert.equal(read(),null)
  transport.track=track(a,2)
  audio.currentSrc=""
  select("")
  assert.equal(read(),null)
})

test("a bundled player owns its score and cannot fall through to a different radio sheet",()=>{
  const host={castScore:null}, {transport,select,read}=radio(host)
  transport.score=score(a)
  select(a)
  assert.equal(read(),null)
  host.castScore=score(b)
  assert.equal(read(),null)
  host.castScore=score(a)
  assert.equal(read().sheet,host.castScore.sheet)
  host.castScore=null
  assert.equal(read(),null)
})

test("a lazy installation is optional, idempotent, and leaves input alone when the game is unavailable",async()=>{
  const calls=[], bindings=[], host={relay:{lazy:true}}
  const api=source.slice(source.indexOf("  let passing=null;"),source.indexOf("  function releaseFollow("))
  const player={joined:true}, motion={matches:false}
  let ready=true
  const {enableRelay,relayInput}=await runInNewContext("(async()=>{"+api+";return {enableRelay,relayInput}})()",{
    host,player,motion,THREE:{},scene:{},followables:[],school:[],
    relaySource:{read:()=>ready?score(a):null},
    createRelaySchool:()=>{calls.push("school");return {enabled:()=>true,reset(){}}},
    audio:{addEventListener:event=>bindings.push(event)}
  })
  assert.equal(calls.length,0)
  assert.ok(!relayInput())
  assert.equal(await enableRelay({}),false)
  assert.equal(await enableRelay(),false,"an unavailable import cannot break the radio")
  assert.equal(calls.length,0)
  const model={RELAY_RULES:2,relay(){},pressTimeMs(){}}
  assert.equal(await enableRelay(model),true)
  assert.equal(await enableRelay(model),true)
  assert.equal(calls.length,1)
  assert.deepEqual(bindings,["seeking","emptied"])
  assert.ok(relayInput())
  ready=false
  assert.ok(!relayInput())
  ready=true
  motion.matches=true
  assert.ok(!relayInput())
  motion.matches=false
  player.joined=false
  assert.ok(!relayInput())
})
