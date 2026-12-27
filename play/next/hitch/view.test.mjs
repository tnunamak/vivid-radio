import assert from "node:assert/strict";
import test from "node:test";
import { LONG } from "./body.mjs";
import { diagram, overhand, seeming } from "./knot.mjs";
import { start, step } from "./rules.mjs";
import { bones, movement, move, refit } from "./motion.mjs";
import { sculpt } from "./sculpt.mjs";
import { garden } from "./reef.mjs";
import { out, tied } from "./signals.mjs";

function inView(m,p) {
  const zoom=(1-p.z*.052)*m.size*.5;
  const dx=p.x-m.x, dy=p.y-m.y, c=Math.cos(m.tilt), r=Math.sin(m.tilt);
  return Math.abs(dx*c-dy*r)<zoom && Math.abs(dx*r+dy*c)<zoom*m.height/m.width;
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

test("the school points across the water to a real scale away from the snout", () => {
  for(const seed of [1,2,3,4,5,108,642,8472]) {
    const s=start(seed), m=movement(448,819);
    move(m,s,0);
    const {gate,rim}=m;
    const p=s.animal.p[rim.i];
    assert.ok(rim.i>gate.loop.i && rim.i<gate.loop.j);
    assert.deepEqual([rim.x,rim.y,rim.z],[p.x,p.y,p.z]);
    const x=rim.x-s.sun.x, y=rim.y-s.sun.y;
    const along=x*s.hunt.x+y*s.hunt.y;
    assert.ok(along>1.56 && along/Math.hypot(x,y)>.95);
    assert.ok(inView(m,rim));
    assert.equal(gate.lift,false);
  }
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

test("the view can turn to keep the face and knot together after a point", () => {
  for(const stroke of [false,true]) {
    const s=start(2), m=movement(390,760);
    let dodge=Infinity, heaves=0, loose=0, held=0, tilt=0;
    while(s.tick<1650 && s.round===1) {
      const {hunt:h,sun:a,animal:{p}}=s, t=s.roundTick/120;
      if(t>1.2 && Math.hypot(a.x-p[0].x,a.y-p[0].y,a.z-p[0].z)<2.6) dodge=Math.min(dodge,t+.25);
      const run=128*Math.min(1,Math.max(0,(t-.25)/.58))-60, dash=(t-dodge)*348;
      const action=s.finish ? {down:stroke && s.rest>=116,x:105+Math.max(0,s.rest-116)*2,y:484} :
        dash>=0 ? {down:dash<145,x:200+dash*h.u,y:500+dash*h.v} :
        {down:t<.83,x:200+run*h.x,y:500+run*h.y};
      const events=step(s,action);
      move(m,s,1/120);
      for(const e of events) {
        if(e.kind==="heave")heaves++;
        if(e.kind==="loosen")loose++;
      }
      if(s.phase==="hunt") assert.equal(m.tilt,0);
      if(!s.finish)continue;
      assert.ok(inView(m,s.animal.p[1]) && inView(m,s.sun));
      tilt=Math.max(tilt,Math.abs(m.tilt));
      if(s.rest%12===0 && overhand(diagram(s.animal.p)))held++;
    }
    assert.equal(s.round,2);
    assert.equal(loose,Number(stroke));
    assert.equal(heaves,stroke ? 2 : 3);
    assert.ok(held>10 && tilt>.22);
  }
});

test("the old loop travels with a blocking lunge until the new one comes into view", () => {
  const s=start(2), m=movement(448,819);
  Object.assign(s.brain,{caution:.55,exits:1,ahead:4.7,high:1.32});
  let swimming=0, aperture=0;
  move(m,s,0);
  for(let i=0;i<900 && s.phase==="hunt";i++) {
    const drag=Math.max(0,Math.min(145,(i-30)*1.9))-62;
    step(s,{down:i<98,x:200+drag*s.hunt.x,y:510+drag*s.hunt.y});
    move(m,s,1/120);
    if(s.events.some(e=>e.kind==="ready"))break;
    if(i%12 || s.hunt.mode!=="cast")continue;
    assert.ok(inView(m,s.sun) && inView(m,s.animal.p[1]));
    swimming++;
    if(s.crossings.some(q=>{
      if(q.j-q.i<16)return false;
      let area=0,x=q.x,y=q.y,seen=0;
      for(let j=Math.ceil(q.i);j<q.j;j++) {
        const p=s.animal.p[j];
        area+=p.y*x-p.x*y; x=p.x; y=p.y;
        if(inView(m,p))seen++;
      }
      area=Math.abs(area+x*q.y-y*q.x)*.5;
      return area>2.5 && seen>.7*(q.j-q.i);
    })) aperture++;
  }
  assert.ok(swimming>18 && aperture>=swimming*.65,aperture+" open snapshots during "+swimming+" turns");
});

test("being swallowed keeps the face in view until the light goes out", () => {
  const s=start(851), m=movement(320,560);
  let samples=0;
  while(s.tick<1400 && s.round===1) {
    step(s,{down:true,x:162,y:430}); move(m,s,1/120);
    if(s.phase!=="rest")continue;
    samples++;
    assert.ok(inView(m,s.animal.p[0]));
    if(s.rest>4)assert.ok(inView(m,s.sun));
  }
  assert.ok(samples>100);
});

test("the eye light follows the present pose even on the first frame", () => {
  const s=start(2), m=movement(448,819);
  move(m,s,0);
  for (const roll of [-.89,.82,-.4]) {
    m.roll=roll;
    bones(m,s);
    const first={...m.iris};
    bones(m,s);
    assert.deepEqual(m.iris,first);
    const [x,y,z]=m.spine;
    const r=Math.hypot(m.iris.x-x,m.iris.y-y,m.iris.z-z)*.263/s.animal.radius;
    assert.ok(Math.abs(r-Math.hypot(.288,.37,.295))<1e-5);
  }
});

// Every knot that forms while the light swims about, up to its end. After it formed the light swims on by its own plan (way).
function* knots(way,most=12) {
  for(let seed=1;most>0 && seed<60;seed++) {
    const s=start(500+seed*31), m=movement(390,760); let x=200,y=460,q=null; move(m,s,0);
    for(let t=0;t<1500 && !s.over && most>0;t++) {
      const [h]=s.animal.p, a=s.sun, l=Math.hypot(a.x-h.x,a.y-h.y)||1, k=s.knot && !s.grab ? way*1.5/l : 0, u=t%240;
      if(!s.knot && u<60) { if(!u) { x=200;y=460; } x+=1.5*Math.cos(seed+Math.floor(t/240)*2); y+=1.5*Math.sin(seed+Math.floor(t/240)*2); }
      x+=(a.x-h.x)*k; y+=(a.y-h.y)*k;
      step(s,{down:s.knot || u<150,x,y}); move(m,s,1/120);
      if(s.knot && s.phase==="hunt")(q??=[]).push(tied(s));
      const made=s.events.some(e=>e.kind==="knot");
      if(q && (made || m.opened || s.phase!=="hunt")) { yield {values:q,made,opened:m.opened,round:m.hold}; q=null; most--; }
    }
  }
}

test("the ring on the knot meets the small one only when it is a knot, and flies apart when it opens", () => {
  let made=0, opened=0;
  for(const way of [1,-1]) for(const q of knots(way)) {
    const from=q.values[0], end=q.values.at(-1);
    assert.ok(q.values.every(v=>v>=0 && v<=1));
    if(q.made) { made++; assert.ok(end>.9 && end>from+.25,"it closes: "+from+" to "+end); assert.equal(q.opened,null,"a knot was called loose"); assert.equal(q.round,null); }
    else if(q.opened && !q.opened.eaten) { opened++; assert.ok(end<.62,"it was nearly closed when it opened: "+end); }
  }
  assert.ok(made>=8 && opened>=4,made+" knots, "+opened+" that opened");
});

test("what looks like a knot and is none keeps an open ring for as long as it does, and a knot never has one", () => {
  let open=0, longest=0;
  for(let seed=1;seed<16;seed++) {
    const s=start(seed*13,{newcomer:true}), m=movement(400,720); let run=0;
    for(let t=0;t<4000 && !s.over;t++) {
      const a=t/40+seed; step(s,{down:t%90<70,x:200+90*Math.cos(a),y:380+90*Math.sin(a)}); move(m,s,1/120);
      if(m.slack) { run++; assert.ok(!s.grab || m.time-m.slack.at<.5); assert.ok(s.phase==="hunt" && !s.knot,"an open ring on a knot that counts"); }
      else { if(run>30)open++; longest=Math.max(longest,run); run=0; }
      if(s.phase==="hunt" && !s.grab && !s.knot && seeming(s.crossings))assert.ok(m.slack,"it looks like a knot and has no ring");
    }
  }
  assert.ok(open>=3,open+" open rings, the longest "+longest);
});

test("the arrow points where the light gets out of the jaws", () => {
  let shut=0;
  for(let seed=1;seed<30;seed++) for(const newcomer of [true,false]) {
    const s=start(seed*13,{newcomer}); while(!s.grab && s.tick<1500)step(s,{down:false,x:200,y:460});
    if(!s.grab)continue;
    if(s.grab.closed)shut++;
    const frees=way=>{ const c=structuredClone(s), to=out(c); let x=200,y=460;
      for(let t=0;t<174 && c.grab;t++) { x+=way*to.x*4; y+=way*to.y*4; step(c,{down:t<45,x,y}); if(c.events.some(e=>e.kind==="slip"))return c.events.some(e=>e.kind==="spit") ? 999 : t; } return 999; };
    const there=frees(1); assert.ok(there<60,"it does not get out there, seed "+seed);
    if(Math.abs(s.grab.closed)>.34)assert.ok(frees(-1)>there,"the other side is the better one, seed "+seed);
  }
  assert.ok(shut>4);
});
