import test from "node:test";
import assert from "node:assert/strict";
import { tenth } from "../../kit/run.mjs";
import { start,step } from "./rules.mjs";
import { move,movement } from "./motion.mjs";

const { sin,cos,min,max,atan2,PI }=Math;

// Read the school, the colour of the fins and the pulse on the
// light. Make decisions from an old picture at 60 Hz. The hand
// never gets to see a crossing, the predicted path or a future cue.
function chase(seed,lag) {
  const s=start(seed), m=movement(448,819), seen=[];
  move(m,s,0);
  let mode="wait", startAt=0, angle=0, last, answers=0, calls=0;
  let f={down:false,x:200,y:485};
  const change=(modeNow,heading=angle)=>{
    mode=modeNow; angle=heading; startAt=s.tick;
  };
  function picture() {
    const screen=p=>[(p.x-m.x)/(1-p.z*.052),(p.y-m.y)/(1-p.z*.052)];
    const [x,y]=screen(s.sun), [a,b]=screen(m.rim||s.sun);
    const [i,j]=screen(s.animal.p[0]), [u,v]=screen(s.animal.p[1]);
    return {live:s.phase==="hunt",bite:!!s.grab,signal:m.signal>.19,
      splash:!!m.rim,blue:s.animal.under,heading:atan2(b-y,a-x),
      exit:atan2(j-v,i-u)-(Math.sign(m.closed)||1)*PI/2};
  }
  while(!s.over && s.tick<7200) {
    seen.push(picture());
    if(s.tick%2===0) {
      const q=seen[max(0,s.tick-lag)], age=(s.tick-startAt)/120;
      if(!q.live)change("rest");
      else if(q.bite && !last?.bite)change("pull",q.exit);
      else if(q.splash && !last?.splash && mode!=="pull") {
        change(q.blue ? "wait" : "drag",q.heading);
        calls++;
      } else if(mode==="wait" && q.signal) {
        change("dive");
        answers++;
      } else if(mode==="drag" && q.signal || mode==="dive" && age>.64 || mode==="pull" && age>.46)change("glide");
      last=q;
      const at=(s.tick-startAt)/120;
      const wait=mode!=="drag" ? 0 : calls===1 ? lag/120 : calls===2 ? .095 : .19;
      const d=min(148,max(0,at-wait)*(mode==="pull" ? 331 : 218))-63;
      f={down:mode==="drag" || mode==="pull" || mode==="dive",
        x:tenth(199+d*cos(angle)),y:tenth(480+d*sin(angle))};
    }
    step(s,f);
    move(m,s,1/120);
  }
  return {score:s.score,winner:s.winner,answers};
}

test("after two lifts a delayed hand can still dive to tie the double loop",()=>{
  for(const lag of [30,51]) for(const seed of [1,2]) {
    const result=chase(seed,lag);
    assert.ok(result.answers>0);
    assert.deepEqual(result.score,[3,0]);
    assert.equal(result.winner,0);
  }
});

test("the same cheek glows before the bite and guards the teeth",()=>{
  for(const seed of [1,2,7,12,18,20]) {
    const s=start(seed,{newcomer:false}), m=movement(448,819);
    let seen, warned=0;
    while(!s.grab && s.tick<600) {
      step(s,{down:true,x:205,y:487});
      move(m,s,1/120);
      if(!s.grab && m.warning>.26) {
        seen ??= Math.sign(m.closed);
        assert.equal(Math.sign(m.closed),seen);
        warned++;
      }
    }
    assert.ok(s.grab);
    assert.ok(seen);
    assert.equal(seen,Math.sign(s.grab.closed));
    assert.ok(warned>=27,`only ${warned} ticks before contact`);
  }
});
