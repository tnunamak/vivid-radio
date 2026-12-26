import test from "node:test";
import assert from "node:assert/strict";
import { Math } from "../../kit/maths.mjs";
import { tenth } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { escape, launch, mind } from "./mind.mjs";
import { body } from "./body.mjs";
import { diagram } from "./knot.mjs";
import { opening } from "./signals.mjs";
import { move, movement } from "./motion.mjs";

// Make the same move relative to each opening. Break sideways a
// quarter second after the mouth is within reach of a short swipe.
function twice(seed, learn, until=253) {
  const s = start(seed,{learn,newcomer:false});
  const threaded = [], guess = [];
  let dodge = Infinity;
  while (s.tick < 2400 && s.round <= 2) {
    if (s.roundTick === 0) dodge = Infinity;
    const h = s.hunt, a = s.sun, p = s.animal.p[0], t = s.roundTick/120;
    if (t > 1.2 && Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z) < 2.6) dodge = Math.min(dodge,t+.25);
    const dash = (t-dodge)*348;
    const drag = 128*Math.min(1,Math.max(0,(t-.25)/.58)) - 60;
    const events = step(s,dash >= 0 ?
      { down:dash<145, x:tenth(200+dash*h.u), y:tenth(500+dash*h.v) } :
      { down:t<.83, x:tenth(200+drag*h.x), y:tenth(500+drag*h.y) });
    if (events.some(e => e.kind === "thread")) threaded.push(s.round);
    if (s.roundTick === 68) guess.push(h.look.z);
    if (s.round === 2 && s.roundTick >= until) break;
  }
  return { threaded,guess,s };
}

test("a successful exit teaches the next ambush, even from the opposite side", () => {
  for (const seed of [1,2]) {
    const cold = twice(seed,false), alive = twice(seed,true);
    assert.deepEqual(cold.threaded,[1,2]);
    assert.deepEqual(alive.threaded,[1]);
    assert.equal(alive.s.score[0],1);
    assert.ok(alive.s.brain.samples > 10);
    assert.equal(cold.s.brain.samples,0);
    assert.equal(alive.guess[0],cold.guess[0]);
    assert.ok(alive.guess[1] > cold.guess[1]+.8, "the tell should precede the dodge");
  }
});

test("the jaws can learn an alternating escape and change their mind", () => {
  const m = mind();
  for (const side of [1,-1,1]) escape(m,side);
  assert.ok(m.jaw < 0);
  escape(m,1);
  assert.ok(m.jaw > 0);
});

function trapped(direction) {
  const s = start(3,{newcomer:false});
  s.brain.jaw = .75;
  let first, chin;
  while (s.tick < 800) {
    if (!chin && s.grab) { chin = s.grab; first = s.tick; }
    const reach = chin ? Math.min(145,Math.max(0,s.tick-first-30)*2.65) : 0;
    const events = step(s,{down:direction !== "lift" || !reach,
      x:200-(chin?.y || 0)*reach*(+direction || 0), y:530+(chin?.x || 0)*reach*(+direction || 0)});
    if (events.some(e => e.kind === "slip")) return "free";
    if (s.score[1]) return "held";
  }
  return "missed";
}

test("after a late reaction only the open gill gives way", () => {
  assert.equal(trapped(-1),"free");
  assert.equal(trapped(1),"held");
  assert.equal(trapped(0),"held");
  assert.equal(trapped("lift"),"held");
});

test("an unattended light loses a complete match", () => {
  const s = start(812);
  while (!s.over && s.tick < 7200) step(s);
  assert.deepEqual(s.score,[0,3]);
  assert.equal(s.winner,1);
  const at = s.tick;
  assert.deepEqual(step(s,{down:true,x:100,y:600}),[]);
  assert.equal(s.tick,at);
});

// Begin on an outbound swim with no loop anywhere. The light waits for
// a new double loop and its first rim. The final sweep is the difference
// between getting bitten inside a loose figure-eight and pulling it tight.
function recover(sweep) {
  const s=start(2,{newcomer:false}), b=body(2,{twin:true});
  for(const [i,q] of b.p.entries()) { q.x=4.5-i*b.span; q.y=s.sun.y; q.z=-2.9; }
  b.speed=5.4; b.yaw=0;
  s.animal=b; s.score[0]=2; s.roundTick=300;
  s.hunt=launch(b,s.sun); s.hunt.mode="turn"; s.hunt.strikes=1;
  s.crossings=diagram(b.p);
  assert.equal(s.crossings.length,0);
  let ready=Infinity, lift=Infinity, pry=Infinity, x=0, y=0, px=0, py=0, threaded=false;
  while(s.tick<1900 && s.phase==="hunt") {
    const t=s.tick/120, drag=Math.min(145,Math.max(0,(t-ready-.44)*233))-62;
    if(opening(s)?.lift) lift=Math.min(lift,t+.25);
    if(s.grab && !Number.isFinite(pry)) {
      const open=(Math.sign(s.grab.closed)||1)*(sweep==="wrong" ? -1 : 1);
      pry=t+.25; px=s.grab.y*open; py=-s.grab.x*open;
    }
    const dash=Math.min(140,(t-pry)*350);
    const events=step(s,sweep && t>=pry ?
      {down:t<pry+.45,x:tenth(200+px*dash),y:tenth(510+py*dash)} :
      {down:t>=ready+.25 && t<lift,x:tenth(200+x*drag),y:tenth(510+y*drag)});
    if(events.some(e=>e.kind==="ready")) {
      ready=t;
      assert.ok(opening(s)?.outer);
      const dx=s.sun.x-b.p[0].x, dy=s.sun.y-b.p[0].y, d=Math.hypot(dx,dy);
      x=dx/d; y=dy/d;
    }
    threaded ||= !!s.knot?.d;
  }
  assert.ok(threaded && Number.isFinite(pry));
  return s.score;
}

test("it can swim two fresh loops and catch the light even while threaded", () => {
  assert.deepEqual(recover(false),[2,1]);
  assert.deepEqual(recover(true),[3,0]);
  assert.deepEqual(recover("wrong"),[2,1]);
});

test("touching the light cannot cancel a knot that closes before the jaws hold", () => {
  const s=start(1,{newcomer:false}), {x,y}=s.hunt;
  let lift=Infinity, clamped=0, free=false;
  while(s.phase==="hunt" && s.tick<850) {
    if(opening(s)?.lift) lift=Math.min(lift,s.tick+30);
    const drag=Math.min(147,Math.max(0,(s.tick/120-.22)*236))-63;
    const events=step(s,{down:s.tick<lift,x:tenth(200+x*drag),y:tenth(493+y*drag)});
    if(s.grab)clamped++;
    if(events.some(e=>e.kind==="slip"))free=true;
  }
  assert.ok(free && clamped>0 && clamped<174);
  assert.deepEqual(s.score,[1,0]);
  assert.equal(s.grab,null);
});

// Take a first point, then lead the same animal into a second turn.
// Once the flank goes blue, a brief flick and a dive answer the reversed
// arch. The fish crossing the rim give both a bearing and the dive cue.
function lure(s,deep,answer,bank=0) {
  const {x,y}=s.hunt, m=movement(448,819);
  move(m,s,0);
  let begin=Infinity, charge=Infinity, flare=Infinity, turn, arch, ux,uy;
  let passed=false, threaded=false;
  while(s.roundTick<1420 && s.phase==="hunt") {
    const t=s.roundTick;
    const away=Math.min(142,Math.max(0,(Math.min(t,bank ? 90 : 1000)-30)*1.84))-65;
    const across=bank*Math.max(0,t-90)*2;
    let f={down:t<(bank ? 147 : 98),x:tenth(200+away*x-across*y),y:tenth(465+away*y+across*x)};
    if(t>=begin) f={down:deep && t<begin+211,x:197,y:508};
    if(t>=charge) {
      const drag=t<flare ? Math.min(36,2*(t-charge)) : (t-flare)*1.9;
      const d=Math.min(148,drag)-61;
      const down=t<charge+17 || (answer && t>=flare && t<flare+142);
      f={down,x:tenth(205+ux*d),y:tenth(465+uy*d)};
    }
    const events=step(s,f);
    move(m,s,1/120);
    if(events.some(e=>e.kind==="cast") && !Number.isFinite(begin)) {
      turn=s.hunt.cast.sign;
      if(bank)return {turn};
      begin=t+52;
    }
    if(events.some(e=>e.kind==="ready") && !Number.isFinite(charge)) {
      arch=m.gate?.loop.over;
      if(!deep)return {arch};
      assert.ok(m.rim);
      const angle=Math.atan2(m.rim.y-s.sun.y,m.rim.x-s.sun.x);
      ux=Math.cos(angle); uy=Math.sin(angle);
      charge=t+30;
    }
    if(t>=charge && m.signal>.21) flare=Math.min(flare,t+30);
    passed ||= !!m.gate?.plunge;
    threaded ||= !!s.knot;
  }
  return {arch,passed,threaded,won:s.last===0};
}

test("the same quarry can draw a clockwise or counterclockwise turn", () => {
  const {s}=twice(2,true,0);
  assert.equal(lure(structuredClone(s),false,false,1).turn,-1);
  assert.equal(lure(structuredClone(s),false,false,-1).turn,1);
});

test("a dive as the trap forms reverses the crossing and the way out", () => {
  const {s}=twice(2,true,0);
  assert.equal(lure(structuredClone(s),false,false).arch,1);
  const held=lure(structuredClone(s),true,false);
  const dive=lure(s,true,true);
  assert.equal(held.arch,-1);
  assert.ok(held.passed && !held.won);
  assert.equal(dive.arch,-1);
  assert.ok(dive.passed && dive.threaded && dive.won);
});
