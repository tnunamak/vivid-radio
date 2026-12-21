import test from "node:test";
import assert from "node:assert/strict";
import {drawReserve,describeReserve,reserveState} from "../../public/tide-reserve.mjs";

function frame(opts){
  const trace=[],stack=[];
  const styles=["globalAlpha","globalCompositeOperation","fillStyle","strokeStyle","lineWidth","lineJoin","lineCap",
    "shadowColor","shadowBlur","shadowOffsetX","shadowOffsetY","filter","dash"];
  const c={globalAlpha:.63,lineWidth:9,shadowBlur:4,globalCompositeOperation:"screen",filter:"blur(2px)",dash:[2,4]};
  c.save=()=>{stack.push(styles.map(k=>c[k]));trace.push(["save"]);};
  c.restore=()=>{
    const saved=stack.pop();assert.ok(saved);
    for(let i=0;i<styles.length;i++)c[styles[i]]=saved[i];
    trace.push(["restore"]);
  };
  c.setLineDash=a=>{c.dash=a;trace.push(["dash",...a]);};
  for(const op of ["beginPath","moveTo","bezierCurveTo","quadraticCurveTo","lineTo","arc","rect","clip","closePath","fillRect"])
    c[op]=(...nums)=>{
      assert.ok(nums.every(Number.isFinite),op);
      if(op==="rect"||op==="fillRect")assert.ok(nums[2]>0&&nums[3]>0,op+" positive size");
      if(op==="arc")assert.ok(nums[2]>0);
      trace.push([op,...nums]);
    };
  c.fill=()=>trace.push(["fill",c.fillStyle,c.globalAlpha]);
  c.stroke=()=>trace.push(["stroke",c.strokeStyle,c.lineWidth,c.globalAlpha]);
  drawReserve(c,opts);
  assert.equal(stack.length,0);
  assert.equal(c.globalAlpha,.63);
  assert.equal(c.lineWidth,9);
  assert.equal(c.shadowBlur,4);
  assert.equal(c.filter,"blur(2px)");
  assert.deepEqual(c.dash,[2,4]);
  return trace;
}
const spans=trace=>trace.filter(op=>op[0]==="rect").map(([,x,y,w,h])=>[x,x+w,y,h]);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+" vs "+y);

test("all fractions use the full span and draw the three exact partitions",()=>{
  for(const [width,height] of [[160,18],[320,26],[9,22]]){
    const trace=frame({width,height,remaining:.62,cost:.17});
    const s=spans(trace), a=Math.min(height*.18,width*.16), b=width-a, d=b-a;
    assert.equal(s.length,3);
    near(s[0][0],a);near(s[0][1],a+.45*d);
    near(s[1][0],s[0][1]);near(s[1][1],a+.62*d);
    near(s[2][0],s[1][1]);near(s[2][1],b);
    assert.ok(s.every(([, ,y,h])=>y===0&&h===height));
    assert.ok(trace.some(t=>t[0]==="quadraticCurveTo"),"cost has crossing grain");
    assert.ok(trace.some(t=>t[0]==="arc"),"spent glass has hollow pores");
  }
});

test("overspend never paints beyond available glow or promises an impossible shot",()=>{
  const trace=frame({width:180,height:22,remaining:.24,cost:.90});
  const a=22*.18,b=180-a,s=spans(trace);
  assert.equal(s.length,2,"no retained segment");
  near(s[0][0],a);near(s[0][1],a+.24*(b-a));
  near(s[1][0],s[0][1]);near(s[1][1],b);
  assert.deepEqual(reserveState(.24,.90),
    {left:.24,asked:.90,pending:.24,retained:0,spent:.76,short:true});
  assert.equal(describeReserve({remaining:.24,cost:.90}),"24% glow left. Not enough for this shot.");
  assert.equal(describeReserve({remaining:.62,cost:.17}),"62% glow left. Shot uses 17%, leaving 45%.");
});

test("zero state, narrow shape and invalid dimensions do not introduce fake slices",()=>{
  assert.deepEqual(frame({width:0,height:22,remaining:1}),[]);
  assert.deepEqual(frame({width:22,height:0}),[]);
  assert.deepEqual(frame({width:NaN,height:22}),[]);
  assert.equal(spans(frame({width:160,height:18,remaining:NaN,cost:Infinity})).length,1);
  assert.equal(spans(frame({width:160,height:18,remaining:1,cost:-1})).length,1);
  assert.equal(spans(frame({width:1,height:1,remaining:.65,cost:.31})).length,3);
  assert.equal(describeReserve({remaining:.001,cost:0}),"less than 1% glow left.");
});

test("pulse affects only glow styling; reduced motion freezes even that",()=>{
  const config={width:210,height:20,remaining:.6,cost:.2};
  const lower=frame({...config,pulse:0}),upper=frame({...config,pulse:1});
  assert.deepEqual(spans(lower),spans(upper));
  assert.notDeepEqual(lower,upper);
  assert.deepEqual(frame({...config,pulse:0,reduced:true}),frame({...config,pulse:1,reduced:true}));
});
