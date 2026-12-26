import assert from "node:assert/strict";
import test from "node:test";
import { LONG } from "./body.mjs";
import { start, step } from "./rules.mjs";
import { bones, movement, move, refit } from "./motion.mjs";
import { sculpt } from "./sculpt.mjs";
import { garden } from "./reef.mjs";

function inView(m,p) {
  const zoom=(1-p.z*.052)*m.size*.5;
  return Math.abs(p.x-m.x)<zoom && Math.abs(p.y-m.y)<zoom*m.height/m.width;
}

test("the lens keeps the light and the face at a turn of the phone", () => {
  const m=movement(390,760);
  for(const seed of [1,2,3,44,398,8457]) {
    const s=start(seed);
    for (const [w,h] of [[390,760],[320,640],[850,390],[768,1024]]) {
      refit(m,s,w,h);
      assert.ok(inView(m,s.sun) && inView(m,s.animal.p[0]));
      assert.ok(inView(m,s.animal.p[1]));
    }
  }
});

test("a facing frame stays orthonormal on a twisting spine", () => {
  const m=movement(360,690), s=start(108);
  const stride=(LONG+1)*4;
  for(let i=0;i<660;i++) {
    step(s,{down:i<100,x:231-i*1.35,y:478+i*.51});
    move(m,s,1/120);
    if(i%7)continue;
    assert.ok(inView(m,s.sun));
    const data=bones(m,s);
    for(let k=0;k<s.animal.p.length*4;k+=4) {
      const a=k+stride,b=k+stride*2;
      assert.ok(Math.abs(data[a]*data[b]+data[a+1]*data[b+1]+data[a+2]*data[b+2])<1e-5);
      assert.ok(Math.abs(Math.hypot(data[a],data[a+1],data[a+2])-1)<1e-5);
      assert.ok(Math.abs(Math.hypot(data[b],data[b+1],data[b+2])-1)<1e-5);
    }
  }
});

test("different bodies have different fins and leave different silhouettes", () => {
  const rims=new Set(), shapes=new Set(), tails=new Set();
  for (const seed of [1,2,3,4,5,6,7,8]) {
    const {vertices,indices}=sculpt(seed), reef=garden(seed);
    assert.ok(vertices.every(Number.isFinite));
    assert.ok(indices.every(i=>i<vertices.length/12));
    assert.ok(reef.points.every(Number.isFinite));
    assert.equal(reef.points.length/8,reef.cells.reduce((n,c)=>n+c.count,0));
    let high=0;
    for(let i=0;i<vertices.length;i+=12) if(vertices[i+7]===2) high=Math.max(high,vertices[i+2]);
    rims.add(high.toFixed(2));
    shapes.add(reef.points.length);
    const {p,sign,angle}=start(seed).animal, a=p.at(-1);
    tails.add(Math.sign(a.y*Math.cos(angle)-a.x*sign*Math.sin(angle)));
  }
  assert.ok(rims.size>4);
  assert.ok(shapes.size>4);
  assert.equal(tails.size,2);
});

test("pressing right on the sun leaves it above a thumb by the time it can move", () => {
  const w=390,h=760,m=movement(w,h),s=start(2);
  move(m,s,0);
  const xy=()=>[w/2+(s.sun.x-m.x)*w/(m.size*(1-s.sun.z*.052)),
    h/2+(s.sun.y-m.y)*w/(m.size*(1-s.sun.z*.052))];
  const [x,y]=xy();
  for (let i=0;i<30;i++) {
    step(s,{down:true,x:x*400/w,y:y*400/w}); move(m,s,1/120);
  }
  assert.ok(y-xy()[1]>57);
  assert.ok(inView(m,s.animal.p[0]));
});

test("late hands can follow the flare on a real underpass", () => {
  for (const delay of [24,30,36]) {
    const m=movement(390,760), s=start(delay);
    let lift=Infinity, threaded=false;
    for(let i=0;i<300;i++) {
      const along=Math.max(0,Math.min(146,(i-delay)*2))-61;
      step(s,{down:i<lift,x:200+along*s.hunt.x,y:530+along*s.hunt.y});
      move(m,s,1/120);
      if (m.gate?.lift && !Number.isFinite(lift)) {
        assert.equal(m.gate.entered.over,-1);
        assert.equal(m.gate.loop.over,1);
        lift=i+delay;
      }
      threaded ||= !!s.knot;
    }
    assert.ok(Number.isFinite(lift));
    assert.ok(threaded);
  }
});
