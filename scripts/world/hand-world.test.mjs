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
  const context={hand:{sample,active:1},press:null,viewDirty:false,takingView:false,aiming:false,
    stickId:null,flying:false,pinchLens:false,explainedCoast:true,pendingHandWave:false,
    look:{takeover:()=>record("takeover"),drag:(...a)=>record("drag",...a),pinch:(...a)=>record("pinch",...a),
      releaseDrag:(...a)=>record("releaseDrag",...a),releasePinch:(...a)=>record("releasePinch",...a),stop:no},
    voyage:{toggleHover:()=>record("hover")},followed:null,
    document:{body:{classList:{contains:()=>!!mode.immersive}}},canFly:()=>!mode.blocked,acceptSteering:()=>!mode.reduced&&!mode.blocked,setImmersive:on=>record("immersive",on),
    waterTap:createWaterTap(),hitCreature:a=>mode.hit?mode.hit(a):item,showPress:(_act,progress=0)=>record("wave",seaWave(.21,.25+.75*progress)),
    clearPress:()=>record("clear"),sayAct:(kind,act,ok=true)=>record(kind,act.pointer,act.x,act.y,ok),
    resetFlight:act=>record("reset",act.t),followJelly:(_item,act)=>record("choose",act.t),restStick:no,
  }
  const fn=runInNewContext(source.slice(source.indexOf("  function handleHand("),source.indexOf("  const inputTime"))+";handleHand",context)
  return {step:()=>fn({}),calls,wave:()=>context.pendingHandWave}
}

test("a recognised press starts the quarter-wave and picks the creature before release",()=>{
  const item={j:{id:"fixture bell"}}
  const rig=effects([[{kind:"press",...point}],[{kind:"hold-progress",...point,progress:.5}],[{kind:"tap",...point,t:90}]],{item})
  rig.step()
  assert.deepEqual(rig.calls,[["takeover"],["wave",.25],["press","touch",140,211,true]])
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
  assert.deepEqual(rig.calls.find(([kind])=>kind==="tap"),["tap","touch",140,211,true])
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
  assert.deepEqual(acts,[],"recognition, not the explanatory helper, owns the outcome")
  reduced=false
  assert.equal(accept(point),true)
})

test("a direct creature ray takes precedence over nearby touch projection",()=>{
  const target={j:{group:{visible:true}},body:true}, calls=[], host={}
  const hit=runInNewContext(source.slice(source.indexOf("  function hitCreature("),source.indexOf("  function acceptSteering("))+";hitCreature",{
    host,canvas:{getBoundingClientRect:()=>({width:200,height:300,left:0,top:-28})},
    camera:{updateMatrixWorld:()=>calls.push("camera")},pointerNdc:{set:()=>{}},
    raycaster:{setFromCamera:()=>calls.push("ray"),intersectObjects:()=>[]},followables:[],
    voyage:{pickAnimal:()=>target},nearestCreature:()=>assert.fail("direct ray must win before proximity"),
  })
  assert.equal(hit(point),target)
  assert.deepEqual(calls,["camera","ray"])
  host.tide={hit:(x,y)=>x===point.x && y===point.y+28}
  assert.equal(hit(point),host.tide)
  assert.deepEqual(calls,["camera","ray"])
  assert.equal(hit({...point,x:0}),target)
})

test("the world uses the stored down hit and answers immersive, refused and acquired gestures exactly once",()=>{
  const tap={...point,kind:"tap",x:149,t:70};
  const water=effects([[{...point,kind:"press"}],[tap]],{hit:a=>a.x===149?{}:null});
  water.step();water.step();
  assert.equal(water.calls.at(-1)[0],"tap");
  for(const [mode,commands,expected] of [
    [{blocked:true},[tap],["refuse","touch",149,211,false]],
    [{immersive:true},[tap],["leave","touch",149,211,true]],
    [{reduced:true},[{...point,kind:"hold"}],["refuse","touch",140,211,false]],
  ]){
    const rig=effects([[{...point,kind:"press"}],commands],mode);
    rig.step();rig.step();
    assert.deepEqual(rig.calls.at(-1),expected);
  }
  const orbit=effects([[{...point,kind:"press"}],[{...point,kind:"drag",dx:15,dy:5,outcome:true}],
    [{...point,kind:"drag",dx:5,dy:3}]]);
  orbit.step();orbit.step();orbit.step();
  assert.deepEqual(orbit.calls.filter(c=>c[0]==="orbit"),[["orbit","touch",140,211,true]]);
  const pinch=effects([[{...point,kind:"press"}],[{...point,kind:"pinch-start",outcomes:[point,{...point,pointerId:8}]}]]);
  pinch.step();pinch.step();
  assert.equal(pinch.calls.filter(c=>c[0]==="pinch").length,2);
});

test("zero-step displays draw an active or gliding view, not an idle or host view",()=>{
  const body=source.slice(source.indexOf("  function frame(now)"),source.indexOf("  function drawWorld()"));
  const run=(handActive,gliding,hostInput)=>{
    const calls=[];
    const state={frameId:1,document:{hidden:false},lost:false,clock:{advance:()=>({steps:0,dt:1/60,elapsed:8,dropped:0})},
      dropped:0,nowMs:()=>8,host:{fixedTier:0,input:hostInput},hand:{active:handActive},handleHand(){},motion:{matches:false},
      viewDirty:false,look:{gliding,handback(){}},lastView:{},takingView:false,
      drawWorld:()=>calls.push("draw"),displayView:(_reduced,dt)=>calls.push(dt),requestWorld:()=>calls.push("request")};
    runInNewContext(body+";frame(8)",state);
    return calls;
  };
  assert.deepEqual(run(1,false,null),[.008,"draw","request"]);
  assert.deepEqual(run(0,true,null),[.008,"draw","request"]);
  assert.deepEqual(run(0,false,null),["request"]);
  assert.deepEqual(run(1,true,()=>null),["request"]);
});

test("control-wheel prevents page zoom and the installed hand module shares the shell version",()=>{
  const code=source.slice(source.indexOf('  canvas.addEventListener("wheel"'),source.indexOf('  const scales'));
  const seen=[];
  const canvas={addEventListener:(kind,fn,opt)=>{
    assert.equal(kind,"wheel");assert.equal(opt.passive,false);
    fn({ctrlKey:true,deltaY:6,deltaMode:0,preventDefault:()=>seen.push("prevented")});
  }};
  runInNewContext(code,{canvas,canFly:()=>true,handleHand:a=>seen.push(a.dy),eventPoint:()=>({}),inputTime:()=>1});
  assert.deepEqual(seen,["prevented",6]);
  assert.match(source,/import\("\/hand\.js\?v=55"\)/);
  assert.match(readFileSync("public/sw.js","utf8"),/"\/hand\.js\?v=55"/);
});

test("the water accepts an edge tap after a scrub without stealing a focused range's keys",()=>{
  const events=new Map(),passes=[]
  const listen=(name,fn)=>events.set(name,fn)
  const canvas={addEventListener:listen,getBoundingClientRect:()=>({left:17,width:360})}
  const audio={currentTime:2.2,paused:false,seeking:false}
  let modal=false,focused="range",on=true,paired=false
  const world={audio,document:{querySelector:()=>modal,activeElement:{matches:s=>s==="input[type=range]"?focused==="range":!!focused}},
    window:{addEventListener:listen},player:{joined:true},$:()=>({hidden:true}),
    canvas,clock:{audioTime:t=>t},lost:false,viewDirty:false,host:{relay:{steeringTouch:()=>paired}},
    pointSample:(_kind,e)=>({pointer:e.pointerType}),relayInput:()=>on,
    relaySource:{read:()=>({sheet:{recording:"known"}})},passing:{recording:()=>"known",
      press:(side,input)=>{passes.push([side,input]);return true}}}
  const focus=source.slice(source.indexOf("  function canFly("),source.indexOf("  function eventPoint("))
  const input=source.slice(source.indexOf("  function passLight("),source.indexOf('  window.addEventListener("keyup"'))
  runInNewContext(focus+input,world)
  const tap=(x,primary=true)=>events.get("pointerdown")({type:"pointerdown",target:canvas,clientX:x,pointerType:"touch",button:0,isPrimary:primary})
  const key=()=>events.get("keydown")({type:"keydown",code:"KeyJ",preventDefault(){}})
  tap(18);key()
  assert.deepEqual(passes,[["left","touch"]])
  modal=true;tap(376);modal=false
  focused="text";tap(376)
  focused="range";on=false;tap(376);on=true
  audio.seeking=true;tap(376);audio.seeking=false
  tap(376,false)
  assert.equal(passes.length,1)
  paired=true;tap(376,false)
  focused=null;key()
  assert.deepEqual(passes,[["left","touch"],["right","touch"],["left","key"]])
})
