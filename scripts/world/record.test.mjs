import assert from "node:assert/strict"
import test from "node:test"
import {normalizeCommands,dispatchCommand} from "./commands.mjs"
import {recordGestures} from "./record.mjs"

function fakeWindow(){
  const map=new Map()
  const w={innerWidth:320,innerHeight:512,
    addEventListener:(t,f)=>{(map.get(t)??map.set(t,new Set()).get(t)).add(f)},
    removeEventListener:(t,f)=>map.get(t)?.delete(f),
    dispatchEvent:e=>{for(const f of [...(map.get(e.type)??[])])f(e);return true},
    count:()=>[...map.values()].reduce((n,s)=>n+s.size,0)}
  return w
}
const ce=(type,detail)=>({type,detail})
function install(){
  const w=fakeWindow()
  const seen=[]
  const canvas={contains:()=>true,dispatchEvent(){}}
  Object.assign(globalThis,{window:w,Element:class{},performance:{now:()=>0},
    document:{querySelector:()=>canvas,getElementById:()=>canvas},
    CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail}}})
  w.addEventListener("jam:chorus",e=>seen.push(e.detail))
  return {w,seen}
}

test("records anonymous reactions and station changes, replays them, and cleans up",()=>{
  const {w,seen}=install()
  const rec=recordGestures({seed:1,recording:"a".repeat(64),seconds:10})
  w.dispatchEvent(ce("jam:chorus",{kind:"fire",group:true,name:"Ada",text:"hi"}))
  w.dispatchEvent(ce("jam:chorus",{kind:"bogus",group:true}))
  w.dispatchEvent(ce("jam:chorus",{kind:"wow",group:"yes"}))
  w.dispatchEvent(ce("jam:chorus",undefined))
  const cur={id:"abc",startedAt:111,title:"Secret",tags:"x"}
  w.dispatchEvent(ce("jam:station-state",{current:cur,history:[]}))        // baseline: suppressed
  w.dispatchEvent(ce("jam:station-state",{current:cur,history:[],listeners:[{name:"Ada"}]})) // repeated
  w.dispatchEvent(ce("jam:station-state",{current:cur,history:[{id:"h1",title:"Private"}]}))
  w.dispatchEvent(ce("jam:station-state",{current:{id:"def",startedAt:222},history:[{id:"h2"},{id:"h1"}]}))
  w.dispatchEvent(ce("jam:station-state",{current:{id:"def",startedAt:222},history:[{id:"h2"}]}))
  w.dispatchEvent(ce("jam:station-state",{current:cur,history:[{id:"h1"}]})) // back: stable numbers
  w.dispatchEvent(ce("jam:station-state",null))
  w.dispatchEvent(ce("jam:station-state",{history:"x"}))
  const tape=rec.stop()
  assert.deepEqual(tape.events.map(({atMs,...e})=>e),[
    {type:"reaction",kind:"fire",group:true},
    {type:"reaction",kind:"wow",group:false},
    {type:"station",airing:1,archive:1},
    {type:"station",airing:2,archive:2},
    {type:"station",airing:1,archive:1},
    {type:"station",airing:1,archive:0},
  ])
  const json=JSON.stringify(tape)
  for(const secret of ["Ada","Secret","Private","abc","def","h1"])assert.ok(!json.includes(secret),secret)
  assert.equal(w.count(),1) // only the test's own chorus listener remains
  const events=normalizeCommands(tape,{width:320,height:512,seconds:10,seed:1,recording:"a".repeat(64)})
  assert.equal(events.length,tape.events.length)
  seen.length=0
  dispatchCommand(events.find(e=>e.type==="reaction"))
  assert.deepEqual(seen,[{kind:"fire",group:true}])
  w.dispatchEvent(ce("jam:chorus",{kind:"heart",group:false}))
  assert.equal(rec.stop(),tape)
  assert.equal(tape.events.length,events.length)
})

test("a change before the first poll keeps the new airing separate",()=>{
  const {w}=install()
  const initialState={current:{id:"old",startedAt:20}}
  const rec=recordGestures({seconds:10,initialState})
  w.dispatchEvent(ce("jam:station-state",{current:{id:"old",startedAt:30}}))
  assert.deepEqual(rec.stop().events,[{type:"station",atMs:0,airing:2,archive:0}])
})
