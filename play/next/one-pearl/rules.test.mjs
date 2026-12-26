import test from "node:test";
import assert from "node:assert/strict";
import { dist, random, STEP, clamp } from "../../kit/run.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { K, start, step, run, launch, tight } from "./rules.mjs";

const down = (x=200,y=600) => ({down:true,x,y});
const up = {down:false};
const versus = () => start(7,{mode:"versus"});
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7, a+" differs from "+b);
function put(a,x,y) {
  Object.assign(a.h,{x,y,vx:0,vy:0});
  a.target={x,y};
}
function laidOut(distance, x, y) {
  const s=versus();
  put(s.players[0],K.x-distance,K.y);
  put(s.players[1],K.x+x,K.y+y);
  s.owner=0;
  return s;
}

test("touching a loose pearl ties it, cancellation keeps it, lifting sends it down the aim line",()=>{
  const s=versus(), a=s.players[0];
  put(a,K.x,K.y+30);
  assert.equal(step(s,down())[0].kind,"take");
  assert.equal(s.owner,0);
  step(s,{cancel:true});
  assert.equal(s.owner,0);
  step(s,down()); step(s,down(240,560));
  const aim=launch(a.h,s.p);
  step(s,up);
  assert.equal(s.shot,0); assert.equal(s.owner,null);
  close(s.p.vx*aim.vy,s.p.vy*aim.vx);
  assert.ok(s.p.vx>0 && s.p.vy<0);
});

test("the pearl coasts through its owner and the swing adds speed to the throw",()=>{
  const s=laidOut(4,120,0), a=s.players[0];
  s.p.vx=-480;
  for(let i=0;i<10;i++) step(s);
  assert.ok(s.p.x<a.h.x && launch(a.h,s.p).vx<-450);
  for(let i=0;i<30;i++) step(s);
  close(dist(a.h,s.p),K.length);
  assert.equal(s.hit,null);
});

test("crossing behind the pearl steals only when the gold section is exposed",()=>{
  for (const d of [K.length,K.taut-1]) {
    const s=laidOut(d,-38,19);
    step(s,null,down());
    assert.equal(s.owner,0); assert.equal(tight(s),d===K.length);
    step(s,null,down(200,570));
    assert.equal(s.owner,d===K.length?1:0);
  }
});

test("diving snatches a slack pearl but the same approach hits a taut shield",()=>{
  for (const d of [K.length,60]) {
    const s=laidOut(d,55,0);
    step(s,null,down()); step(s,null,up);
    for(let i=0;i<8;i++) step(s);
    assert.equal(s.owner,d===K.length?0:1);
    assert.equal(s.hit,null);
    if(d===K.length) assert.ok(s.players[1].recoil && s.players[1].h.vx>0);
  }
});

test("a timed dive takes a throw, an early one leaves a target, a dodge gets the bank",()=>{
  for (const choice of ["catch","early","dodge"]) {
    const s=laidOut(72,164,0);
    s.owner=null;
    s.shot=0; s.p.vx=350;
    step(s,null,down());
    const events=[];
    for (let i=0;i<85&&!s.hit;i++) {
      const hand=choice==="dodge" ? down(200,530) : i===(choice==="early"?0:22) ? up : null;
      for(const e of step(s,null,hand)) events.push(e.kind);
    }
    if (choice==="early") assert.equal(s.hit.who,0);
    if (choice==="catch") { assert.ok(events.includes("catch")); assert.equal(s.owner,1); }
    if (choice==="dodge") {
      assert.ok(events.includes("bank")); assert.equal(s.shot,null);
      assert.equal(s.owner,null); assert.equal(s.hit,null); assert.ok(s.p.vx<0);
    }
  }
});

test("the first bank kills a shot and either swimmer can reclaim it",()=>{
  for(const who of [0,1]) {
    const s=versus();
    s.shot=0; s.p.x=368; s.p.vx=K.fling;
    put(s.players[who],330,K.y);
    assert.ok(step(s).some(e=>e.kind==="bank"));
    assert.ok(s.p.x<367 && s.p.vx<0);
    for (let j=0;j<5;j++) step(s);
    assert.equal(s.owner,who); assert.equal(s.hit,null);
  }
});

test("a grazing shot scores even with daylight at both ends of the tick",()=>{
  const s=versus();
  s.shot=0; s.p.x=197.4; s.p.vx=K.fling;
  put(s.players[1],200,K.y+31.95);
  assert.ok(dist(s.p,s.players[1].h)>32);
  step(s);
  close(dist(s.p,s.players[1].h),32);
  assert.deepEqual(s.score,[1,0]);
});

test("heads jammed against a wall cannot freeze a free pearl",()=>{
  const s=versus();
  put(s.players[0],35,K.y); put(s.players[1],71,K.y);
  s.p.vy=300;
  step(s,null,down()); step(s,null,down(150));
  for(let i=0;i<24;i++) step(s);
  const free=start(7,{mode:"solo"}); free.p.vy=300;
  for(let i=0;i<26;i++) step(free);
  close(s.p.y,free.p.y);
});

test("Rip swims around a camper holding the pearl against the wall",()=>{
  for(const gap of [0,20,50,80,90]) {
    const s=start(7);
    s.owner=0; s.p.x=31;
    put(s.players[0],Math.max(35,31+gap),K.y);
    put(s.players[1],300,K.y);
    while(s.tick<360&&s.owner===0) step(s,down());
    assert.equal(s.owner,1);
  }
});

test("Rip can slide off a shoulder at the rim and chase the loose pearl",()=>{
  for(const [seed,x,y] of [[11,300,480],[57,220,460]]) {
    const s=run({seed,log:[[0,"d",160,550],[6,"m",x,y]],ticks:90/STEP});
    assert.equal(s.winner,1);
  }
});

test("first to three, no time awarded for hiding and no movement from a held finger on reset",()=>{
  const s=versus();
  for(let j=0;j<6000;j++) step(s);
  assert.ok(!s.over);
  for(let j=0;j<K.win;j++) {
    while(s.hit) step(s,down(110,500));
    close(dist(s.players[0].h,K),K.startGap);
    s.shot=1; put(s.players[0],K.x-32,K.y);
    step(s,down(110,500));
    assert.equal(s.score[1],j+1);
  }
  assert.ok(s.over && s.winner===1);
});

test("Rip sees only delayed bodies",()=>{
  const a=start(8),b=start(8);
  for (let i=0;i<K.delay;i++) {
    step(a,down(200+i*2)); step(b,down(200-i*2));
    assert.deepEqual(a.brain,b.brain);
  }
  assert.notDeepEqual(a.players[0].h,b.players[0].h);
});

test("a packed recording replays the opening catch, counter-catch and return point",()=>{
  const log=[[0,"d",180,670],[5,"m",235,550],[46,"u",235,550],[91,"d",150,660],
    [96,"m",192,622],[133,"m",267,638],[148,"u",267,638],[162,"d",142,655],
    [166,"m",204,672],[176,"u",204,672]];
  const s=start(7), events=[];
  for (const [tick,key,x,y] of log) {
    while (s.tick<tick) for (const e of step(s)) events.push(e.kind);
    for (const e of step(s,key==="u"?up:down(x,y))) events.push(e.kind);
  }
  while (s.tick<202) for (const e of step(s)) events.push(e.kind);
  assert.equal(events.filter(e=>e==="catch").length,2);
  assert.deepEqual(s.score,[1,0]);
  assert.deepEqual(s,run({seed:7,log:unpack(pack(log)),ticks:s.tick}));
});

test("two sparse logs reproduce simultaneous gestures and a long practice run",()=>{
  const log=[[0,"d",180,610],[1,"m",214,540],[48,"u",214,540]];
  const other=[[0,"d",180,610],[1,"m",155,673],[48,"u",155,673]];
  const s=versus();
  step(s,down(180,610),down(180,610));
  step(s,down(214,540),down(155,673));
  while(s.tick<48) step(s);
  step(s,up,up);
  assert.deepEqual(s,run({seed:7,mode:"versus",log,other,ticks:49}));
  const solo=run({seed:7,mode:"solo",log,ticks:7500});
  assert.equal(solo.players.length,1); assert.ok(!solo.over);
});

test("hard turns, regrips and pushes keep every body in the stadium",()=>{
  const radius=b=>Math.hypot(b.x-K.x,b.y-clamp(b.y,K.y-K.straight,K.y+K.straight));
  for(let seed=1;seed<=26;seed++) {
    const r=random(seed), s=start(seed,{mode:seed%3?"versus":"rival"});
    const turn=()=>r()<.025 ? up : r()<.12 ? down(r.in(40,360),r.in(310,695)) : null;
    while(!s.over && s.tick<30/STEP) {
      step(s,turn(),turn());
      for(const {h} of s.players) assert.ok(radius(h)<=K.pool-K.head+1e-7);
      assert.ok(dist(s.players[0].h,s.players[1].h)>=2*K.head-1e-7);
      assert.ok(radius(s.p)<=K.pool-K.pearl+1e-7);
      assert.ok(Math.hypot(s.p.vx,s.p.vy)<=K.fling+1e-7);
      if(s.owner!==null) {
        assert.equal(s.shot,null);
        assert.ok(dist(s.p,s.players[s.owner].h)<=K.length+1e-7);
      }
    }
  }
});

test("a wide hook draws Rip into a dive that misses, then the bank goes to Rip",()=>{
  const log=[[0,"d",180,670],[5,"m",216,598],[42,"m",160,604],[82,"m",154,529],
    [103,"m",245,505],[130,"u",245,505],[142,"d",200,640],[153,"m",275,610],
    [197,"m",234,654],[222,"u",234,654]];
  const at=ticks=>run({seed:7,log,ticks});
  assert.equal(at(120).owner,0);
  assert.ok(at(120).players[1].dive);
  assert.equal(at(146).shot,0);
  assert.ok(at(146).players[1].recovery);
  assert.equal(at(180).shot,null);
  assert.equal(at(180).owner,null);
  assert.equal(at(320).owner,1);
});
