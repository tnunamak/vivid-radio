import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"

const source=readFileSync("public/world.js","utf8")
const helpers=source.slice(0,source.indexOf("async function mountWorld"))
const {createWaterTap,emitSeaAct,seaWave}=runInNewContext(helpers+";({createWaterTap,emitSeaAct,seaWave})",{
  CustomEvent:class { constructor(type,{detail}){this.type=type;this.detail=detail} },
})
const point={pointer:"touch",x:140,y:211,t:0,pointerId:7}
const empty=(t)=>({...point,t})
test("jam:act crosses the window synchronously with only the agreed fields",()=>{
  const events=[], window={dispatchEvent:e=>events.push(e)}
  emitSeaAct(window,"press",.25,{...point,item:{id:"must not cross"}})
  assert.equal(events.length,1)
  assert.equal(events[0].type,"jam:act")
  assert.deepEqual({...events[0].detail},{kind:"press",weight:.25,ok:true,pointer:"touch",x:140,y:211})
  emitSeaAct(window,"refuse",5,{pointer:"key",x:Infinity},false)
  assert.deepEqual({...events[1].detail},{kind:"refuse",weight:1,ok:false,pointer:"key",x:null,y:null})
})

test("only consecutive empty releases reset; touching creatures interrupts an empty pair",()=>{
  const tap=createWaterTap()
  assert.equal(tap.finish({},0),"creature")
  assert.equal(tap.finish({},140),"creature")
  assert.equal(tap.finish(null,200),"water")
  assert.equal(tap.finish({},260),"creature")
  assert.equal(tap.finish(null,300),"water")
  assert.equal(tap.finish(null,619),"reset")
  assert.equal(tap.finish(null,620),"water")
  assert.equal(tap.finish(null,940),"water")
  tap.clear()
  assert.equal(tap.finish(null,945),"water")
})

function effects(commands,mode={}) {
  const calls=[], item=mode.item??null
  const sample=()=>commands.shift()??[]
  const no=()=>{}, record=(kind,...args)=>calls.push([kind,...args])
  const context={hand:{sample,active:1},press:null,takingView:false,aiming:false,
    stickId:null,flying:false,pinchLens:false,explainedCoast:true,pendingHandWave:false,
    look:{takeover:()=>record("takeover"),drag:(...a)=>record("drag",...a),pinch:(...a)=>record("pinch",...a),
      releaseDrag:(...a)=>record("releaseDrag",...a),releasePinch:(...a)=>record("releasePinch",...a),stop:no},
    voyage:{toggleHover:()=>record("hover")},followed:null,
    document:{body:{classList:{contains:()=>false}}},canFly:()=>true,acceptSteering:()=>!mode.reduced,
    waterTap:createWaterTap(),hitCreature:()=>item,showPress:(_act,progress=0)=>record("wave",seaWave(.21,.25+.75*progress)),
    clearPress:()=>record("clear"),sayAct:(kind,weight,act)=>record(kind,weight,act.pointer,act.x,act.y),
    resetFlight:act=>record("reset",act.t),followJelly:(_item,act)=>record("choose",act.t),restStick:no,
  }
  const fn=runInNewContext(source.slice(source.indexOf("  function handleHand("),source.indexOf("  const inputTime"))+";handleHand",context)
  return {step:()=>fn({}),calls,wave:()=>context.pendingHandWave}
}

test("a recognised press starts the quarter-wave and picks the creature before release",()=>{
  const item={j:{id:"fixture bell"}}
  const rig=effects([[{kind:"press",...point}],[{kind:"hold-progress",...point,progress:.5}],[{kind:"tap",...point,t:90}]],{item})
  rig.step()
  assert.deepEqual(rig.calls,[["takeover"],["wave",.25],["press",.25,"touch",140,211]])
  rig.step()
  assert.deepEqual(rig.calls.at(-1),["wave",.625])
  rig.step()
  assert.deepEqual(rig.calls.at(-1),["choose",90])
  assert.equal(seaWave(.21),1)
})

test("world tap dispatches its full wave, then resets only on the second empty release",()=>{
  const rig=effects([[{kind:"press",...point}],[{kind:"tap",...empty(50)}],
    [{kind:"press",...empty(100)}],[{kind:"tap",...empty(150)}]])
  rig.step(); rig.step(); rig.step()
  assert.deepEqual(rig.calls.filter(([kind])=>kind==="reset"),[])
  assert.deepEqual(rig.calls.find(([kind])=>kind==="tap"),["tap",1,"touch",140,211])
  assert.equal(rig.wave(),true)
  rig.step()
  assert.deepEqual(rig.calls.at(-1),["reset",150])
})

test("pinch release hands its velocity to the view even when the remaining finger rebases",()=>{
  const rig=effects([[{kind:"release",gesture:"pinch",...point,vx:105,vy:-43,zoomVelocity:.24},{kind:"rebase",...point}],
    [{kind:"drag",...point,dx:4,dy:3}]])
  rig.step();rig.step()
  assert.deepEqual(rig.calls,[["releasePinch",105,-43,.24],["clear"],["clear"],["drag",4,3]])
})

test("reduced steering refuses every attempt and explains it once through the existing toast",()=>{
  let reduced=true
  const notices=[], acts=[]
  const accept=runInNewContext(source.slice(source.indexOf("  function acceptSteering("),source.indexOf("  function clearInput("))+";acceptSteering",{
    canFly:()=>true,motion:{get matches(){return reduced}}, explainedRest:false,steeringAct:null,
    jamToast:text=>notices.push(text),sayAct:(...args)=>acts.push(args),
  })
  assert.equal(accept(point),false)
  assert.equal(accept({...point,t:390}),false)
  assert.deepEqual(notices,["Steering is off while Reduce Motion is on."])
  assert.deepEqual(acts,[["refuse",.4,point,false]])
  reduced=false
  assert.equal(accept(point),true)
})

test("a direct creature ray takes precedence over nearby touch projection",()=>{
  const target={j:{group:{visible:true}},body:true}, calls=[]
  const hit=runInNewContext(source.slice(source.indexOf("  function hitCreature("),source.indexOf("  function acceptSteering("))+";hitCreature",{
    canvas:{getBoundingClientRect:()=>({width:200,height:300,left:0,top:0})},
    camera:{updateMatrixWorld:()=>calls.push("camera")},pointerNdc:{set:()=>{}},
    raycaster:{setFromCamera:()=>calls.push("ray"),intersectObjects:()=>[]},followables:[],
    voyage:{pickAnimal:()=>target},nearestCreature:()=>assert.fail("direct ray must win before proximity"),
  })
  assert.equal(hit(point),target)
  assert.deepEqual(calls,["camera","ray"])
})
