import test from "node:test";
import assert from "node:assert/strict";
import { Math } from "../../kit/maths.mjs";
import { tenth } from "../../kit/run.mjs";
import { start,step } from "./rules.mjs";
import { show } from "./show.mjs";
import { movement,move } from "./motion.mjs";
import { diagram,overhand } from "./knot.mjs";

function pull(seed,style) {
  const s=start(seed),{x,y,u,v}=s.hunt,m=movement(448,819);
  move(m,s,0);
  let flash=Infinity,grip=0,surface=Infinity,sweep,closed=false,enter=0,held=0;
  while(s.tick<2200 && s.phase==="hunt"){
    const t=s.tick;
    if(m.signal>.2)flash=Math.min(flash,t);
    if(m.gate?.entered && !enter)enter=t;
    const wait=51;
    const distance=Math.min(style==="short" ? 24:124,Math.max(0,t-wait)*1.88);
    const side=style==="left" ? 1 : style==="right" ? -1 : 0;
    const forward=style==="toward" ? -1 : side ? 0 : 1;
    const down=style==="short" ? t<wait+16 : style==="hold" ? true : t<flash+51;
    step(s,{down,x:tenth(203+distance*(x*forward+u*side)),y:tenth(489+distance*(y*forward+v*side))});
    move(m,s,1/120);
    if(s.tick===103)sweep={x:s.sun.x,y:s.sun.y};
    if(enter && s.sun.z>.67)surface=Math.min(surface,s.tick);
    if(s.knot)grip=Math.max(grip,s.tight);
    if(s.events.some(e=>e.kind==="knot")){
      closed=!!overhand(diagram(s.animal.p));
      held=s.animal.strain;
    }
  }
  return {s,flash,enter,surface,sweep,closed,grip,held};
}

test("the light can show a complete pull without moving the waiting player", () => {
  for(const seed of [2,7,111]){
    const live=start(seed), sample=show(seed);
    let end=false, under=false, breach=false, free=false;
    while(!end) {
      end=sample.next();
      const a=sample.s.sun;
      if(a.z<-.86)under=true;
      if(under && !a.down)free=true;
      if(free && a.z>.9)breach=true;
    }
    assert.ok(under&&free&&breach);
    assert.equal(sample.s.last,0);
    assert.ok(sample.s.tight>=48);
    assert.deepEqual(live,start(seed));
  }
});

test("a rough swipe still has to pull an actual overhand shut", () => {
  for(const [seed,style] of [[2,"short"],[1,"toward"],[7,"hold"],[3,"away"]]) {
    const q=pull(seed,style);
    assert.ok(q.enter && q.surface>q.enter && q.surface<268,style);
    assert.ok(q.closed && q.grip>=48 && q.held>6,style);
    assert.deepEqual(q.s.score,[1,0]);
    assert.ok(q.s.tick<2400);
  }
});

test("the current keeps a hand's direction and lets it answer after 420 ms", () => {
  const left=pull(2,"left"),right=pull(2,"right");
  assert.ok(Math.hypot(left.sweep.x-right.sweep.x,left.sweep.y-right.sweep.y)>.7);
  for(const q of [left,right]){
    assert.ok(q.flash>=q.enter);
    assert.ok(q.s.wave.rise>=q.flash+51);
    assert.equal(q.s.last,0);
  }
});

test("a tap alone gets one reprieve and never a free knot", () => {
  const s=start(812);
  let bites=0,spit=0;
  while(!s.over && s.tick<7200) {
    const events=step(s,{down:s.tick<11,x:213,y:484});
    if(events.some(e=>e.kind==="grab"))bites++;
    if(events.some(e=>e.kind==="spit")){
      assert.equal(bites,1);
      assert.equal(s.grab,null);
      assert.ok(s.hunt.safe>0 && Math.hypot(s.sun.vx,s.sun.vy)>7);
      spit++;
    }
  }
  assert.equal(spit,1);
  assert.deepEqual(s.score,[0,3]);
  assert.equal(s.winner,1);
});
