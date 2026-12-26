import test from "node:test";
import assert from "node:assert/strict";
import { dist, random, STEP, tenth } from "../../kit/run.mjs";
import { pack, unpack } from "../../kit/tape.mjs";
import { K, start, step, run } from "./rules.mjs";

const versus = options => start(7, { mode: "versus", ...options });
const down = (x=200,y=600) => ({ down:true,x,y });
const up = { down:false };
function put(body,x,y,vx=0,vy=0) { Object.assign(body,{x,y,vx,vy}); }
function close(a,b) { assert.ok(Math.abs(a-b)<1e-7, a+" differs from "+b); }

test("a written kit tape replays the whole duel, including the delayed rival", () => {
  const seed = 11, s = start(seed), log = [];
  let hand;
  while (!s.over) {
    if (s.tick%2===0) {
      const i=s.tick/2, angle=i/60*2*Math.PI;
      const x=tenth(200-62*Math.sin(angle*.72)), y=tenth(640+48*(Math.cos(angle*.72)-1)-Math.min(i,28));
      const held=i<116 || i>=120;
      if (held || hand?.down) log.push([s.tick,held ? hand?.down ? "m":"d" : "u",x,y]);
      hand=held ? down(x,y) : up;
    }
    step(s,hand);
  }
  const replay=run({seed,log:unpack(pack(log))});
  assert.deepEqual(replay,s);
  assert.ok(s.tick<=K.seconds/STEP);
});

test("a full-speed graze scores even with daylight at both ends of the tick", () => {
  const s=versus(), [a,b]=s.players;
  put(a.h,140,300); put(a.p,197.4,300,K.fling);
  put(b.h,200,331.95); put(b.p,250,360);
  assert.ok(dist(a.p,b.h)>32);
  step(s);
  assert.ok(dist(a.p,b.h)>32);
  assert.deepEqual(s.score,[1,0]);
});

test("a taut line cannot score past its actual reach", () => {
  const s=versus(), [a,b]=s.players;
  put(a.h,100,260); put(a.p,190,260,K.fling);
  put(b.h,225,260); put(b.p,300,260);
  step(s);
  close(dist(a.h,a.p),K.length);
  assert.equal(s.hit,null);
});

test("full-speed pearls glance off each other between samples", () => {
  const s=versus(), [a,b]=s.players;
  put(a.h,135,250); put(a.p,197.4,260,K.fling);
  put(b.h,265,305); put(b.p,202.6,287.8,-K.fling);
  assert.ok(dist(a.p,b.p)>2*K.pearl);
  assert.ok(step(s).some(e=>e.kind==="block"));
  assert.ok(a.p.vy<0 && b.p.vy>0);
  assert.ok(dist(a.p,b.p)>2*K.pearl);
});

test("a bank spends the rest of the tick going the other way", () => {
  const s=start(1,{mode:"solo"}), [a]=s.players;
  put(a.h,300,K.y); put(a.p,365,K.y,K.fling);
  assert.ok(step(s).some(e=>e.kind==="bank"));
  assert.ok(a.p.vx < -500 && a.p.x<364);
});

test("a pearl skims the rim even from an exact tangent", () => {
  const s=start(1,{mode:"solo"}), [a]=s.players;
  put(a.h,320,K.y); put(a.p,366,K.y,0,K.fling);
  for (let i=0;i<10;i++) step(s);
  assert.ok(a.p.y>K.y+45);
  assert.ok(dist(a.p,K)<=K.pool-K.pearl+1e-7);
});

test("a plant kills a swing once, while a normal block reflects it", () => {
  for (const parry of [true,false]) {
    const s=versus({parry}), [a,b]=s.players;
    put(a.h,130,286); put(a.p,194,286,K.fling);
    put(b.h,285,286); put(b.p,225,286); b.planted=true;
    const events=step(s);
    assert.deepEqual(events.map(e=>e.kind),[parry?"parry":"block"]);
    assert.equal(b.p.x,225);
    if (!parry) { assert.ok(a.p.vx < -500); continue; }
    close(a.p.vx,0);
    assert.equal(a.spent,K.recover);
    for (let i=0;i<K.recover;i++) assert.ok(!step(s).some(e=>e.kind==="parry"));
    assert.equal(a.spent,0);
  }
});

test("pulling taut against the same plant cannot renew a parry", () => {
  const s=versus(), [a,b]=s.players;
  put(a.h,197,376); put(a.p,197,286,K.fling);
  put(b.p,225,286); put(b.h,300,286); b.planted=true;
  a.target={x:197,y:376};
  assert.equal(step(s,down()).filter(e=>e.kind==="parry").length,1);
  for (let i=0;i<K.recover+10;i++) {
    assert.ok(!step(s,down(260,660)).some(e=>e.kind==="parry"));
  }
  assert.equal(a.spent,0);
  assert.ok(dist(a.p,b.p)>2*K.pearl);
});

test("a planned tuck can interrupt only in the interruptible version", () => {
  for (const interrupt of [true,false]) {
    const s=start(1,{mode:"solo",interrupt}), [a]=s.players;
    step(s,down()); step(s,up);
    const afterLift=dist(a.h,a.p);
    close(afterLift,K.length-s.reel*STEP);
    step(s,down(13,140));
    assert.equal(a.reeling,!interrupt);
    if (interrupt) close(dist(a.h,a.p),afterLift);
    else {
      for (let i=0;i<18;i++) step(s,down(13,140));
      close(dist(a.h,a.p),K.tuck);
      assert.ok(a.hand && !a.planted);
    }
    const before=a.h.x;
    step(s,down(23,140));
    assert.ok(a.h.x>before);
    assert.ok(!step(s,{cancel:true}).some(e=>e.kind==="reel"));
    assert.ok(!a.reeling && !a.planted);
  }
});

test("either side can score at rest, and simultaneous hits replay the point", () => {
  for (const who of [0,1,-1]) {
    const s=versus(), [a,b]=s.players;
    put(a.h,160,286); put(b.h,240,286);
    put(a.p,who===1?120:210,286); put(b.p,who===0?280:190,286);
    if (who===-1) { put(a.p,226,265); put(b.p,174,307); }
    step(s);
    assert.equal(s.hit.who,who);
    assert.deepEqual(s.score,[+(who===0),+(who===1)]);
    for (let i=1;i<K.freeze+K.aftermath;i++) step(s);
    assert.equal(s.round,0);
    step(s);
    assert.equal(s.round,1);
    assert.equal(s.hit,null);
  }
});

test("swapping both fingers and bodies swaps the outcome", () => {
  const s=versus(), mirror=versus();
  mirror.players.reverse();
  const r=random(19);
  for (let t=0;t<850&&!s.hit;t++) {
    const a=t%18 ? undefined : down(r.in(130,270),r.in(460,610));
    const b=t%24 ? undefined : down(r.in(130,270),r.in(480,640));
    step(s,a,b); step(mirror,b,a);
    assert.deepEqual(s.players[0],mirror.players[1]);
    assert.deepEqual(s.players[1],mirror.players[0]);
    assert.deepEqual(s.score,mirror.score.slice().reverse());
  }
});

test("two held plants cannot stall the clock, and the first to three ends early", () => {
  const log=[[0,"d",200,500],[1,"u",200,500]];
  const waiting=run({mode:"versus",log,other:log});
  assert.ok(waiting.over && waiting.winner===-1);
  assert.equal(waiting.tick,K.seconds/STEP);
  const s=versus();
  for (let i=0;i<K.win;i++) {
    while (s.hit) step(s);
    const [a,b]=s.players;
    put(a.h,130,286); put(a.p,210,286); put(b.h,240,286); put(b.p,300,286);
    step(s);
  }
  assert.ok(s.over && s.winner===0 && s.tick<K.seconds/STEP);
});

test("the rival cannot see a change until the delayed picture arrives", () => {
  const a=start(8), b=start(8);
  for (let i=0;i<K.delay;i++) {
    step(a,down(200+i*2)); step(b,down(200-i*2));
    assert.deepEqual(a.brain,b.brain);
    assert.deepEqual(a.players[1],b.players[1]);
  }
  assert.notDeepEqual(a.players[0].h,b.players[0].h);
});

test("hard turns, regrips and pushes stay inside the pool, every match ends", () => {
  for (let seed=1;seed<=32;seed++) {
    const r=random(seed), s=start(seed,{mode:seed%4===0?"rival":"versus",interrupt:seed%3===1,parry:seed%5!==2});
    function turn(u) {
      if (r()<.02) return {down:!u.down,x:200,y:500};
      return r()<.09 ? down(r.in(40,360),r.in(350,690)) : u;
    }
    let first=down(200,520), second=down(200,520);
    while (!s.over && s.tick<K.seconds/STEP) {
      first=turn(first); second=turn(second);
      step(s,first,second);
      const [a,b]=s.players;
      for (const {h,p} of s.players) {
        assert.ok(dist(h,p)<=K.length+1e-7);
        assert.ok(dist(h,K)<=K.pool-K.head+1e-7);
        assert.ok(dist(p,K)<=K.pool-K.pearl+1e-7);
        assert.ok(Math.hypot(p.vx,p.vy)<=K.fling+1e-7);
      }
      assert.ok(dist(a.h,b.h)>=2*K.head-1e-7);
      assert.ok(dist(a.p,b.p)>=2*K.pearl-1e-7);
    }
    assert.ok(s.over);
  }
});
