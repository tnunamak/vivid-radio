import test from "node:test";
import assert from "node:assert/strict";
import {drawTide} from "../../public/tide-art.mjs";

// Record CSS-space paint commands. No DOM, pixel effects or transforms
// hidden in the fake. A caller already applied the DPR transform.
function record() {
  const tape=[], stack=[];
  let transform=[3,0,0,3,0,0];
  const ctx={globalAlpha:.6,globalCompositeOperation:"screen",lineJoin:"bevel",lineWidth:22};
  const styles=["globalAlpha","globalCompositeOperation","lineJoin","lineCap","fillStyle","strokeStyle","lineWidth"];
  ctx.save=()=>{stack.push(styles.map(key=>ctx[key]));tape.push(["save"]);};
  ctx.restore=()=>{
    const s=stack.pop(); assert.ok(s);
    for(let i=0;i<styles.length;i++) ctx[styles[i]]=s[i];
    tape.push(["restore"]);
  };
  for(const op of ["clearRect","beginPath","closePath","arc","moveTo","lineTo","quadraticCurveTo",
    "bezierCurveTo","clip","translate","rotate"]){
    ctx[op]=(...values)=>{
      assert.ok(values.every(Number.isFinite),op);
      if(op==="arc") assert.ok(values[2]>=0,"nonnegative arc radius");
      tape.push([op,...values]);
    };
  }
  ctx.fill=()=>tape.push(["fill",ctx.fillStyle?.tag ?? ctx.fillStyle,ctx.globalAlpha]);
  ctx.stroke=()=>tape.push(["stroke",ctx.strokeStyle,ctx.lineWidth,ctx.globalAlpha]);
  ctx.createRadialGradient=(...values)=>{
    assert.ok(values.every(Number.isFinite));
    tape.push(["gradient",...values]);
    return {tag:"radial", addColorStop:(...stop)=>tape.push(["stop",...stop])};
  };
  ctx.getTransform=()=>transform;
  ctx.setTransform=(...m)=>{transform=m;};
  return {ctx,tape,stack};
}
const view={
  time:1, size:190, seed:42, power:.56, pulse:.14, progress:.21, won:false, reduced:false,
  player:{x:-.13,y:-.24,r:.117},
  lights:[{x:.24,y:.47,r:.038}],
  bumpers:[{x:.52,y:-.27,r:.12}],
  trail:[{x:-.23,y:-.31},{x:-.16,y:-.28}],
  preview:[{x:-.13,y:-.24},{x:.1,y:.48},{x:.1,y:.48},{x:.54,y:.19}],
  hits:[],
};
function frame(v){
  const out=record();
  drawTide(out.ctx,v);
  assert.equal(out.stack.length,0);
  assert.deepEqual(out.ctx.getTransform(),[3,0,0,3,0,0]);
  assert.equal(out.ctx.globalAlpha,.6);
  assert.equal(out.ctx.globalCompositeOperation,"screen");
  assert.equal(out.ctx.lineWidth,22);
  return out.tape;
}
function around(p,size){
  const m=size*.5,r=size*.46;
  return [m+p.x*r,m-p.y*r];
}
test("a grazing catch gets a ring, with no mark on another star or after release",()=>{
  const lights=[{id:7,x:.3,y:-.6,r:.066},{id:4,x:-.28,y:.3,r:.066}];
  const ring=(ops,p)=>ops.filter(op=>op[0]==="arc"&&op[1]===around(p,view.size)[0]&&
    op[2]===around(p,view.size)[1]&&op[3]>view.size*.46*p.r);
  const aimed=frame({...view,lights,captures:[4]});
  assert.equal(ring(aimed,lights[1]).length,1);
  assert.equal(ring(aimed,lights[0]).length,0);
  assert.equal(ring(frame({...view,lights,preview:[]}),lights[1]).length,0);
});

test("the centered membrane and game contacts use the same Y-up CSS-space map", ()=>{
  for(const size of [190,375,720]){
    const ops=frame({...view,size});
    const m=size*.5,r=size*.46;
    assert.deepEqual(ops[1],["clearRect",0,0,size,size]);
    // The filled cup, its outline and the playfield clip share one boundary.
    const edges=ops.filter(x=>x[0]==="arc"&&x[1]===m&&x[2]===m&&x[4]===0&&x[5]===2*Math.PI);
    assert.deepEqual(edges.map(x=>x[3]),[r,r,r]);
    assert.deepEqual(ops.filter(x=>x[0]==="translate").map(x=>x.slice(1)),
      [...view.bumpers,...view.lights,view.player].map(p=>around(p,size)));
    assert.equal(ops.filter(x=>x[0]==="clip").length,2);
    assert.notDeepEqual(frame({...view,size,seed:43}),ops);
  }
});
test("only a real corner gets the first rebound gem; the arrow lands at the supplied endpoint", ()=>{
  const rebound=ops=>ops.filter(x=>x[0]==="stroke"&&x[1]==="#ffcf83");
  const tape=frame(view);
  assert.equal(rebound(tape).length,1,"a duplicated contact sample does not count as another rebound");
  const arrow=tape.findIndex(x=>x[0]==="stroke"&&x[1]==="#eafff1");
  assert.deepEqual(tape[arrow-2],["lineTo",...around(view.preview.at(-1),view.size)]);
  const straight=[{x:0,y:0},{x:.2,y:.2},{x:.5,y:.5}];
  assert.equal(rebound(frame({...view,preview:straight})).length,0);
});
test("a hit starts on its first frame at the supplied contact and fades inside 0.4 seconds", ()=>{
  const hit={x:.55,y:.26,age:0}, [x,y]=around(hit,view.size);
  const shape=tape=>tape.find(o=>o[0]==="arc"&&o[1]===x&&o[2]===y);
  const glow=tape=>tape.find(o=>o[0]==="fill"&&o[1]==="#fff4d8");
  const now=frame({...view,hits:[hit]});
  const later=frame({...view,hits:[{...hit,age:.21}]});
  assert.ok(shape(now)); assert.ok(shape(later));
  assert.equal(glow(now)[2],1);
  assert.ok(glow(later)[2]<.25);
  assert.ok(!shape(frame({...view,hits:[{...hit,age:.4}]})));
});
test("reduced motion freezes ornament and pulse, not controls or collisions", ()=>{
  const still={...view,reduced:true};
  assert.deepEqual(frame(still),frame({...still,time:999,pulse:1}));
  assert.notDeepEqual(frame(view),frame({...view,time:10,pulse:1}));
  assert.notDeepEqual(frame(still),frame({...still,power:1}));
  assert.notDeepEqual(frame(still),frame({...still,hits:[{x:0,y:0,age:0}]}));
  assert.notDeepEqual(frame(still),frame({...still,won:true}));
});
test("oversize input histories and malformed samples do not turn into unbounded paint", ()=>{
  const p={x:.1,y:.1,r:.04,age:.2};
  const crowd=Array(8000).fill(p), trace=Array.from({length:8000},(_,i)=>({x:i%2?.9:-.9,y:.25}));
  const ops=frame({...view,lights:crowd,bumpers:crowd,hits:crowd,trail:trace,preview:trace,player:{x:NaN,y:0,r:.2}});
  assert.ok(ops.length<5000);
});
