import test from "node:test";
import assert from "node:assert/strict";
import {bindTideHand} from "../../public/tide-hand.mjs";

function surface(size=200) {
  const target=()=>{
    const byType=new Map();
    return {
      addEventListener(type,fn){if(!byType.has(type)) byType.set(type,new Set());byType.get(type).add(fn);},
      removeEventListener(type,fn){byType.get(type)?.delete(fn);},
      fire(e){for(const fn of [...(byType.get(e.type)??[])]) fn(e);},
      count(type){return byType.get(type)?.size??0;},
    };
  };
  let rect={left:30,top:60,width:size,height:size};
  let good=true, center={x:.13,y:-.20}, owner=null, observer=null, disconnected=false, blockCapture=false;
  const aims=[], launches=[], win=target(), doc=target(), canvas=target();
  const event=(type,extra={})=>({
    type,defaultPrevented:false,stopped:false,
    preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...extra,
  });
  doc.defaultView=win;doc.visibilityState="visible";
  win.ResizeObserver=class {
    constructor(fn){observer=fn;}
    observe(el){assert.equal(el,canvas);}
    disconnect(){disconnected=true;}
  };
  Object.assign(canvas,{
    ownerDocument:doc, getBoundingClientRect:()=>({...rect}), focus(){},
    setPointerCapture(id){if(blockCapture)throw Error("cannot capture");owner=id;},
    hasPointerCapture:id=>id===owner,
    releasePointerCapture(id){assert.equal(id,owner);owner=null;canvas.fire(event("lostpointercapture",{pointerId:id}));},
  });
  const opts={aimHook:null};
  const hand=bindTideHand(canvas,{
    ready:()=>good,player:()=>center,
    aim:s=>{aims.push(s);opts.aimHook?.(s);},
    launch:s=>launches.push(s),
  });
  const send=(type,x,y,extra={},inside=true)=>{
    const e=event(type,{
      clientX:rect.left+rect.width/2+x*(.46*rect.width),
      clientY:rect.top+rect.height/2-y*(.46*rect.height),
      pointerId:1,pointerType:"touch",button:0,buttons:1,isPrimary:true,...extra,
    });
    if(type==="pointerdown") win.fire(e);
    if(inside)canvas.fire(e);
    return e;
  };
  return {aims,launches,win,doc,canvas,hand,send,opts,event,
    resize:r=>{rect={...rect,...r};},observed:()=>observer(),
    ready:v=>{good=v;},player:p=>{center=p;},refuse:()=>{blockCapture=true;},
    key:(key,opts={})=>{const e=event("keydown",{key,...opts});canvas.fire(e);return e;},
    capture:()=>owner,disconnected:()=>disconnected,
  };
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+" vs "+y);

test("tap aims on press in the offset Y-up CSS rect; jitter and a duplicated release do not alter it",()=>{
  for(const size of [190,412,720]){
    const s=surface(size);
    assert.ok(s.send("pointerdown",.43,.20).defaultPrevented);
    const shot=s.aims.at(-1); near(shot.x,.6);near(shot.y,.8);
    assert.equal(shot.power,.64);assert.equal(shot.pointer,"touch");
    s.send("pointermove",.435,.203);
    s.send("pointerup",.436,.204);
    s.send("pointerup",.436,.204);
    assert.deepEqual(s.launches,[shot]);
    assert.equal(s.capture(),null);
    assert.equal(s.win.count("pointerdown"),0);
    assert.equal(s.aims.at(-1),null);
    s.hand.dispose();
  }
});
test("the same scaled edge pull is opposite the drag; release can be the first moved sample",()=>{
  const shots=[];
  for(const size of [190,412,720]){
    const s=surface(size);
    s.send("pointerdown",.91,-.13,{pointerType:"pen"});
    s.send("pointerup",.59,.11,{pointerType:"pen"});
    const [shot]=s.launches; near(shot.x,.8);near(shot.y,-.6);
    assert.ok(shot.power>0&&shot.power<=1);
    shots.push(shot.power);
    s.hand.dispose();
  }
  near(shots[0],shots[1]);near(shots[1],shots[2]);
});
test("dead taps and drag-return do not spend a turn",()=>{
  const s=surface();
  s.send("pointerdown",.13,-.20);s.send("pointerup",.131,-.20);
  assert.equal(s.launches.length,0);
  s.send("pointerdown",.62,.13);
  s.send("pointermove",.38,.13);
  assert.ok(s.aims.at(-1)?.power>0);
  s.send("pointermove",.62,.13);
  assert.equal(s.aims.at(-1),null);
  s.send("pointerup",.622,.13);
  assert.equal(s.launches.length,0);
  s.hand.dispose();
});
test("a second pointer cancels even outside the canvas; simultaneous mouse input cannot replace it",()=>{
  for(const inside of [false,true]){
    const s=surface();
    s.send("pointerdown",.4,.2);
    s.send("pointerdown",.2,.3,{pointerId:2,pointerType:"mouse"},inside);
    s.send("pointerup",.4,.2);
    s.send("pointerup",.2,.3,{pointerId:2,pointerType:"mouse"});
    assert.equal(s.launches.length,0);
    assert.equal(s.capture(),null);
    assert.equal(s.aims.at(-1),null);
    s.hand.dispose();
  }
});
test("cancel, loss, blur, resize, visibility, disable, and malformed release never fire",()=>{
  const brakes=[
    s=>s.send("pointercancel",.48,.25),
    s=>s.send("lostpointercapture",.48,.25),
    s=>s.canvas.fire(s.event("blur")),
    s=>s.win.fire(s.event("blur")),
    s=>s.win.fire(s.event("resize")),
    s=>{s.resize({width:212});s.observed();},
    s=>s.resize({left:57}),
    s=>{s.doc.visibilityState="hidden";s.doc.fire(s.event("visibilitychange"));},
    s=>s.ready(false),
    s=>s.hand.cancel(),
    s=>s.send("pointerup",0,0,{clientX:NaN}),
    s=>s.send("pointermove",.4,.2,{pointerType:"mouse",buttons:0}),
  ];
  for(const [i,stop] of brakes.entries()){
    const s=surface();
    s.send("pointerdown",.4,.2,i===brakes.length-1?{pointerType:"mouse"}:{});
    stop(s);
    s.send("pointerup",.48,.25);
    assert.equal(s.launches.length,0,String(i));
    assert.equal(s.capture(),null);
    s.hand.dispose();
  }
});
test("right click, refused capture and disposing leave no residual input listeners",()=>{
  const s=surface();
  s.send("pointerdown",.4,.2,{button:2});s.send("pointerup",.4,.2,{button:2});
  s.refuse();
  s.send("pointerdown",.4,.2);s.send("pointerup",.4,.2);
  assert.deepEqual(s.aims,[]);
  assert.deepEqual(s.launches,[]);
  s.hand.dispose();s.hand.dispose();
  assert.ok(s.disconnected());
  for(const k of ["pointerdown","pointerup","lostpointercapture","keydown","keyup","blur"])
    assert.equal(s.canvas.count(k),0,k);
  for(const k of ["pointerdown","blur","resize"]) assert.equal(s.win.count(k),0,k);
  assert.equal(s.doc.count("visibilitychange"),0);
});
test("canvas arrows offer direct aim, fine heading and strength; fire is one-shot and scoped",()=>{
  const s=surface();
  assert.equal(s.key(" ").defaultPrevented,false);
  assert.equal(s.key("ArrowRight",{ctrlKey:true}).defaultPrevented,false);
  assert.ok(s.key("ArrowUp").stopped);
  near(s.aims.at(-1).y,1);
  s.key("ArrowRight",{shiftKey:true});
  near(s.aims.at(-1).x,Math.sin(Math.PI/36));
  s.key("ArrowUp",{shiftKey:true});
  near(s.aims.at(-1).power,.69);
  const shot=s.aims.at(-1);
  assert.ok(s.key(" ").defaultPrevented);
  assert.ok(s.key(" ",{repeat:true}).defaultPrevented);
  s.canvas.fire(s.event("keyup",{key:" "}));
  assert.deepEqual(s.launches,[shot]);
  assert.equal(shot.pointer,"key");
  s.key("ArrowLeft");
  s.resize({height:203});
  s.key("Enter");
  assert.equal(s.launches.length,1);
  s.hand.dispose();
});
test("synchronous owner cancellation during hint clearing revokes a pending release",()=>{
  const s=surface();
  s.send("pointerdown",.4,.2);
  s.opts.aimHook=shot=>{if(shot===null)s.hand.cancel();};
  s.send("pointerup",.4,.2);
  assert.deepEqual(s.launches,[]);
  assert.equal(s.capture(),null);
  s.hand.dispose();
});
