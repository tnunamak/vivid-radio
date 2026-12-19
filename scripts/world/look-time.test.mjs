import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"

const createLook=runInNewContext(readFileSync(new URL("../../public/look.js",import.meta.url),"utf8")+";createLook")
const view=look=>[look.yaw,look.pitch,look.camDist,look.panX,look.panY]
const near=(a,b,error=2e-10)=>assert.ok(Math.abs(a-b)<=error,`${a} vs ${b} (within ${error})`)
const compare=(a,b)=>a.forEach((x,i)=>near(x,b[i]))
const elapse=(look,parts)=>{for(const dt of parts)look.coast(false,false,false,dt)}
const frames=(time,fps)=>Array.from({length:time*fps},()=>1/fps)

test("drag release matches at 30, 60 and 120 Hz and through a quarter-second stall",()=>{
  const replay=parts=>{
    const look=createLook();
    look.takeover();look.drag(55,-20);look.drag(12,5);look.releaseDrag(650,-180)
    elapse(look,parts)
    return view(look)
  }
  const reference=replay(frames(2,60))
  assert(reference[0]<-.65,"a real flick carries on; equality of frozen cameras is not success")
  for(const parts of [frames(2,30),frames(2,120),[.25,...frames(1.75,120)]])compare(replay(parts),reference)
})

test("a coast can be caught at a quarter, half and three quarters with the next drag applied immediately",()=>{
  for(const fraction of [.25,.5,.75]){
    const look=createLook();
    look.drag(60,-40);look.releaseDrag(200,150)
    elapse(look,[fraction*2]);
    const before=view(look)
    look.takeover();
    compare(view(look),before)
    look.drag(-15,5)
    near(look.yaw,before[0]+.075);near(look.pitch,before[1]+.020)
    const caught=view(look);elapse(look,[.25])
    compare(view(look),caught)
  }
})

test("pinch follows its midpoint identically when finger moves interleave and keeps both speeds after release",()=>{
  const replay=phases=>{
    const look=createLook();
    look.takeover();
    for(const [oldDistance,newDistance,dx,dy] of phases)look.pinch(oldDistance,newDistance,dx,dy)
    return look
  }
  const leftFirst=replay([[100,110,5,4],[110,120,7,2]]);
  const rightFirst=replay([[100,107,7,2],[107,120,5,4]]);
  compare(view(leftFirst),view(rightFirst))
  near(leftFirst.camDist,10)
  near(leftFirst.panX,-12*12*.0016)
  near(leftFirst.panY,6*12*.0016)
  for(const look of [leftFirst,rightFirst])look.releasePinch(160,-40,.6);
  elapse(leftFirst,frames(2,60));elapse(rightFirst,[.25,...frames(1.75,120)])
  compare(view(leftFirst),view(rightFirst))
  assert(leftFirst.camDist<9.5&&leftFirst.panX<-.5&&leftFirst.panY<0,"lens and both pan axes glide from hand rates")
  elapse(leftFirst,[4]);const rested=view(leftFirst);
  elapse(leftFirst,[1]);compare(view(leftFirst),rested)
})

test("pinch stays midpoint- and spacing-exact even when an intermediate sample touches a bound",()=>{
  const atBoundary=()=>{
    const look=createLook();
    look.takeover();look.pinch(100,365,-1240,0);
    look.takeover();return look
  };
  const a=atBoundary(),b=atBoundary();
  a.pinch(100,130,-50,0);a.pinch(130,101,77,0)
  b.pinch(100,85,77,0);b.pinch(85,101,-50,0)
  compare(view(a),view(b))
  near(a.camDist,1200/365/1.01);
  assert(a.panX<24,"the final midpoint is back inside the pan bound")
})

test("wheel moves toward an accumulated target by time and a pointer can catch it",()=>{
  const one=createLook(), many=createLook();
  one.wheel(160); many.wheel(80);many.wheel(80)
  near(one.camDist,12);near(many.camDist,12)
  elapse(one,[.25]);elapse(many,Array(15).fill(1/60));
  near(one.camDist,many.camDist);
  assert(one.camDist>12&&one.camDist<12*Math.exp(.0013*160))
  many.takeover(); const caught=many.camDist;
  elapse(many,[.25]);near(many.camDist,caught)
})

test("steering cancels coast, but a free camera does not, and a hand catches a tour handback immediately",()=>{
  const look=createLook();
  look.drag(60,-40);look.releaseDrag(200,150)
  const held=view(look);
  look.coast(false,false,false,.25)
  assert.notEqual(look.yaw,held[0]);
  const free=view(look);
  look.coast(true,false,false,.25);compare(view(look),free)
  look.handback(true,false,.25); assert.notEqual(look.yaw,free[0]);
  const returned=view(look);
  look.takeover();
  look.drag(-15,5)
  near(look.yaw,returned[0]+.075)
  const caught=view(look);look.handback(false,false,.25)
  compare(view(look),caught)
})

test("a pinch handover starts a drag without moving the view and a snapshot keeps all remaining motion",()=>{
  const a=createLook(), b=createLook();
  a.takeover();a.pinch(100,160,20,12);a.releasePinch(240,100,1.2)
  elapse(a,[.4])
  b.restore(JSON.parse(JSON.stringify(a.snapshot())))
  elapse(a,[.25]);elapse(b,Array(30).fill(1/120));compare(view(a),view(b))
  const caught=view(a);
  a.takeover();compare(view(a),caught)
  a.drag(8,3)
  near(a.yaw,caught[0]-.04);near(a.pitch,caught[1]+.012)
  near(a.camDist,caught[2]);near(a.panX,caught[3]);near(a.panY,caught[4]);
})

test("the remaining finger holds a pinch release, then zero drag release leaves its glide intact",()=>{
  const look=createLook();
  look.takeover();look.pinch(100,120,8,4);look.releasePinch(150,20,.7)
  const held=view(look)
  look.coast(false,true,false,.12)
  compare(view(look),held)
  look.releaseDrag(0,0)
  elapse(look,[.12])
  assert(look.camDist<held[2]&&look.panX<held[3]&&look.panY>held[4])
  look.drag(3,2)
  const caught=view(look)
  elapse(look,[.25])
  compare(view(look),caught)
})
