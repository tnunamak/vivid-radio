import test from 'node:test';
import assert from 'node:assert/strict';
import {createHand,nearestCreature} from '../../public/hand.js';

const point=(h,kind,t,x=0,y=0,pointerId=1,pointer='touch',extra={})=>
  h.sample({kind,t,x,y,pointerId,pointer,...extra});
const kinds = acts => acts.map(a=>a.kind);

test('the down sample reports the point, before frame sampling',()=>{
  const h=createHand(), acts=point(h,'down',0,13,24,7);
  assert.deepEqual(acts,[{kind:'press',pointer:'touch',pointerId:7,x:13,y:24,t:0}]);
  assert.equal(h.active,1);
});

test('straight-line farthest slop is strict, touch ten and mouse and pen four',()=>{
  for(const [pointer,edge] of [['touch',10],['mouse',4],['pen',4]]) {
    const run=(places,up=0)=>{
      const h=createHand();
      point(h,'down',0,0,0,1,pointer);
      places.forEach(([x,y],i)=>point(h,'move',(i+1)*10,x,y,1,pointer));
      return kinds(point(h,'up',200,up,0,1,pointer));
    };
    assert.deepEqual(run(Array.from({length:12},(_,i)=>[i%2?edge-.1:0,0])),['tap','release'],pointer);
    assert.deepEqual(run([[edge,0],[0,0]]),['release'],pointer);
    assert.deepEqual(run([],edge),['drag','release'],pointer);
    assert.deepEqual(run([[edge*.6,edge*.6],[0,0]]),['tap','release'],pointer);
  }
});

test('hold progress and recognition come from time, with one hold at 390 ms',()=>{
  const h=createHand();
  point(h,'down',10);
  assert.deepEqual(h.sample({kind:'tick',t:205}).map(x=>[x.kind,x.progress]),[['hold-progress',.5]]);
  assert.deepEqual(kinds(h.sample({kind:'tick',t:399})),['hold-progress']);
  assert.deepEqual(h.sample({kind:'tick',t:400}).map(x=>[x.kind,x.progress]),[['hold',1]]);
  assert.deepEqual(h.sample({kind:'tick',t:500}),[]);
  assert.equal(point(h,'up',501).at(-1).gesture,'hold');
  const still=createHand();point(still,'down',0);assert.deepEqual(kinds(point(still,'up',390)),['hold','release']);
});

test('touch reach takes nearest bell through 24 px and never beats a direct hit',()=>{
  const edge={x:24,y:0},miss={x:24.01,y:0},near={x:6,y:4},direct={x:100,y:100};
  const finger={pointer:'touch',x:0,y:0};
  assert.equal(nearestCreature(null,[miss],finger),null);
  assert.equal(nearestCreature(null,[edge],finger),edge);
  assert.equal(nearestCreature(null,[miss,edge,near],finger),near);
  assert.equal(nearestCreature(direct,[near],finger),direct);
  for(const pointer of ['mouse','pen']) assert.equal(nearestCreature(null,[near],{...finger,pointer}),null);
});

test('release measures an 80 ms time window across sparse and dense sampling, with a vector cap',()=>{
  const flick=(n,v,halt=0)=>{
    const h=createHand();point(h,'down',0);
    for(let i=1;i<=n;i++) {const t=150*i/n;point(h,'move',t,v*t/1000,v*t/2000);}
    return point(h,'up',150+halt,v*.15,v*.075).at(-1);
  };
  assert.equal(flick(3,1000).vx,1000);
  assert.equal(flick(30,1000).vx,1000);
  assert.equal(flick(30,1000,100).vx,0);
  const cap=flick(3,9000);
  assert.ok(Math.abs(Math.hypot(cap.vx,cap.vy)-2400)<1e-9);
  assert.equal(cap.vx/cap.vy,2);
  const accelerated=createHand();point(accelerated,'down',0);point(accelerated,'move',70,40);point(accelerated,'move',110,120);
  assert.equal(point(accelerated,'up',150,200).at(-1).vx,2000,'older motion is excluded');
});

test('true two-finger midpoint and distance are independent of arrival order; the third finger is ignored',()=>{
  const run=reverse=>{
    const h=createHand(), as=[];
    point(h,'down',0,0,0,1);assert.deepEqual(kinds(point(h,'down',0,100,0,2)),['press','pinch-start']);
    assert.deepEqual(point(h,'down',1,1000,900,3),[]);
    for(let t=20;t<=100;t+=20){
      const a=[h,'move',t,0+t*.2,t*.3,1],b=[h,'move',t,100+t*.5,t*.3,2];
      for(const args of reverse?[b,a]:[a,b])as.push(...point(...args));
      assert.deepEqual(point(h,'move',t,900-t,400,3),[]);
    }
    assert.deepEqual(point(h,'cancel',100,0,0,3),[]);
    const out=point(h,'up',100,20,30,1);
    const release=out.find(a=>a.kind==='release');
    assert.deepEqual(kinds(out),['release','rebase']);
    assert.equal(h.active,1);
    assert.equal(out[1].pointerId,2);
    assert.deepEqual(point(h,'move',101,150,30,2),[]);
    const drag=point(h,'move',111,153,28,2)[0];
    assert.deepEqual([drag.kind,drag.dx,drag.dy],['drag',3,-2]);
    return {dx:as.reduce((n,a)=>n+a.dx,0),dy:as.reduce((n,a)=>n+a.dy,0),zoom:as.reduce((n,a)=>n*a.scale,1),release};
  };
  const a=run(false),b=run(true);
  for(const s of [a,b]){
    assert.equal(s.dx,35);assert.equal(s.dy,30);assert.ok(Math.abs(s.zoom-1.3)<1e-12);
    assert.equal(s.release.vx,350);assert.equal(s.release.vy,300);
    assert.ok(Math.abs(s.release.zoomVelocity-Math.log(130/106)/.08)<1e-12);
  }
});

test('left stick keeps the other finger available to aim; reset discards both',()=>{
  const h=createHand();point(h,'down',0,20,30,1,'touch',{stick:true});
  const stick=point(h,'move',20,32,30,1)[0];
  assert.deepEqual([stick.kind,stick.startX,stick.startY,stick.dx,stick.dy],['stick',20,30,12,0]);
  assert.deepEqual(kinds(point(h,'down',25,80,30,2)),['press']);
  assert.deepEqual(kinds(point(h,'move',40,84,30,2)),['drag']);
  assert.deepEqual(kinds(h.sample({kind:'reset',t:50})),['cancel','cancel']);
  assert.equal(h.active,0);assert.deepEqual(point(h,'up',70,84,30,2),[]);
});

test('wheel and keyboard remain timed acts, control-wheel pinch uses the same zoom, and key chords remain untouched',()=>{
  const h=createHand();
  assert.equal(h.sample({kind:'wheel',t:10,dy:20,ctrlKey:true})[0].dy,20);
  assert.deepEqual(h.sample({kind:'wheel',t:10,dy:20,x:4,y:7}),[{kind:'wheel',pointer:'mouse',x:4,y:7,t:10,dy:20}]);
  assert.deepEqual(h.sample({kind:'key',t:20,key:'KeyW',down:true,metaKey:true}),[]);
  assert.deepEqual(h.sample({kind:'key',t:30,key:'KeyW',down:false,ctrlKey:true}),
    [{kind:'key',pointer:'key',x:null,y:null,t:30,key:'KeyW',down:false}]);
});

test('the exact press coordinates win over a short release slide, and a nearly full hold is forgiven',()=>{
  const h=createHand();
  point(h,'down',0,10,20);
  assert.deepEqual(point(h,'up',349,19,20).map(a=>[a.kind,a.x]),[['tap',10],['release',19]]);
  point(h,'down',400,10,20);
  assert.deepEqual(kinds(point(h,'up',750,10,20)),['hold','release']);
});

test('seeded pointer streams give each press exactly one outcome before its next press',()=>{
  let rng=0x31415926;
  const next=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return (rng>>>8)%n;};
  for(let seed=0;seed<72;seed++){
    const h=createHand(), outstanding=new Set();
    const consume=acts=>{
      for(const a of acts){
        if(a.kind==='press'){
          assert(!outstanding.has(a.pointerId),'the prior press lacked an outcome');
          outstanding.add(a.pointerId);
        }
        for(const end of [...(a.outcomes??[]),...(a.outcome?[a]:[])])
          assert(outstanding.delete(end.pointerId),'unpaired or duplicate outcome');
      }
    };
    let t=0;
    for(let i=0;i<180;i++){
      t+=next(60);
      const k=['down','up','move','move','cancel','tick','down'][next(7)];
      const id=next(3)+1;
      consume(point(h,k,t,next(60),next(60),id,['touch','pen','mouse'][next(3)],{stick:next(2)===0}));
    }
    consume(h.sample({kind:'reset',t:t+1}));
    assert.equal(outstanding.size,0);
  }
});
