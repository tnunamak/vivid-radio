import test from "node:test";
import assert from "node:assert/strict";
import {gardenFor} from "../../public/tide-gardens.mjs";

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rad=p=>Math.hypot(p.x,p.y);
const disk={x:0,y:0};
function gap(a,b,min){assert.ok(distance(a,b)>=min-1e-5,JSON.stringify({a,b,min}));}
function walkPairs(set,fn){for(let i=0;i<set.length;i++)for(let j=0;j<i;j++)fn(set[i],set[j]);}
function lineGap(p,a,b){
  const x=b.x-a.x,y=b.y-a.y;
  const k=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y)));
  return distance(p,{x:a.x+k*x,y:a.y+k*y});
}
function clear(a,b,g,margin=.07){
  return g.bumpers.every(s=>lineGap(s,a,b)>s.radius+margin);
}
test("thousands of different seeded layouts stay in the unit disc and out of occupied space",()=>{
  const kinds=new Set(), counts=new Set(), currentCounts=new Set(), bumperCounts=new Set();
  for(let index=0;index<16;index++)for(let seed=0;seed<160;seed++){
    const g=gardenFor(index,Math.imul(seed+3,0x9e3779b9));
    assert.equal(g.seed,Math.imul(seed+3,0x9e3779b9)>>>0);
    const {plankton,bumpers,currents,start}=g;
    kinds.add(g.difficulty);
    if(index>=2){counts.add(plankton.length);currentCounts.add(currents.length);bumperCounts.add(bumpers.length);}
    assert.ok(rad(start)>.20&&rad(start)<.64);
    assert.ok(plankton.length>=(index===0?3:index===1?4:5)&&plankton.length<=(index<2?4:11));
    assert.ok(bumpers.length<=4&&currents.length<=2);
    assert.ok(g.par>=3&&g.par<=10);
    for(const collection of [plankton,bumpers,currents]) collection.forEach((p,i)=>{
      assert.equal(p.id,i);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));
    });
    plankton.forEach(p=>{assert.equal(p.taken,false);assert.ok(rad(p)<.85);gap(p,start,.24);});
    walkPairs(plankton,(a,b)=>gap(a,b,.24));
    bumpers.forEach(b=>{
      assert.ok(b.radius>=.09&&b.radius<=.15);
      assert.ok(rad(b)+b.radius<.965);
      assert.ok(b.curl===1||b.curl===-1);
      gap(b,start,b.radius+.122);
      plankton.forEach(l=>gap(b,l,b.radius+.145));
    });
    walkPairs(bumpers,(a,b)=>gap(a,b,a.radius+b.radius+.05));
    currents.forEach(c=>{
      assert.equal(c.radius,.27);
      assert.ok(c.strength>=1&&c.strength<=1.3);
      assert.ok(c.swirl===1||c.swirl===-1);
      assert.ok(rad(c)+c.radius<1);
      gap(c,start,.40);
      plankton.forEach(l=>gap(c,l,c.radius+.126));
      bumpers.forEach(b=>gap(c,b,c.radius+b.radius+.029));
    });
    walkPairs(currents,(a,b)=>gap(a,b,a.radius+b.radius+.03));
    const p=plankton[0], heading=Math.atan2(p.y-start.y,p.x-start.x);
    assert.ok(Math.abs(Math.atan2(Math.sin(g.aimAngle-heading),Math.cos(g.aimAngle-heading)))<.00002);
    assert.ok(distance(start,p)>.28&&distance(start,p)<.74);
    assert.ok(clear(start,p,g));
    assert.ok(currents.every(c=>lineGap(c,start,p)>c.radius+.07));
  }
  assert.equal(kinds.size,3);
  assert.ok(counts.size>=6);
  assert.ok(currentCounts.has(0)&&currentCounts.has(1)&&currentCounts.has(2));
  assert.ok(bumperCounts.has(1)&&bumperCounts.has(3)&&bumperCounts.has(4));
});

function bankExists(g){
  // This checks geometric availability, not friction or gameplay success.
  for(const light of g.plankton){
    if(clear(g.start,light,g))continue;
    for(let i=0;i<360;i++){
      const a=i*Math.PI/180, nx=Math.cos(a),ny=Math.sin(a);
      const wall={x:.93*nx,y:.93*ny}, pre=distance(wall,g.start);
      if(!clear(g.start,wall,g))continue;
      const u=(wall.x-g.start.x)/pre,v=(wall.y-g.start.y)/pre,k=2*(u*nx+v*ny);
      const x=u-k*nx,y=v-k*ny, dx=light.x-wall.x,dy=light.y-wall.y;
      const t=x*dx+y*dy;
      if(t<.18||pre+t>2.3||Math.abs(dx*y-dy*x)>.075)continue;
      const closest={x:wall.x+t*x,y:wall.y+t*y};
      if(clear(wall,closest,g))return true;
    }
  }
  return false;
}
test("first pools are uncluttered; the next keeps a simple shot and visibly invites a bank",()=>{
  let invitation=0;
  for(let seed=0;seed<120;seed++){
    const first=gardenFor(0,seed), next=gardenFor(1,seed);
    assert.equal(first.plankton.length,3);
    assert.equal(next.plankton.length,4);
    assert.deepEqual(first.bumpers,[]);
    assert.deepEqual(next.currents,[]);
    if(bankExists(next))invitation++;
  }
  assert.ok(invitation>=114,"geometric bank is present for at least 95% of tested tutorial seeds");
});

function signature(points){
  const ranges=[];
  walkPairs(points,(a,b)=>ranges.push(Math.round(100*distance(a,b))));
  return ranges.sort((a,b)=>a-b).join(",");
}
test("same-size gardens vary their topology and starting reach, not just global angle",()=>{
  const byN=new Map(), reaches=new Set();
  for(let seed=0;seed<330;seed++){
    const g=gardenFor(9,seed), n=g.plankton.length;
    if(!byN.has(n))byN.set(n,new Set());
    byN.get(n).add(signature(g.plankton));
    reaches.add(Math.round(20*distance(g.start,disk)));
  }
  const largest=[...byN.values()].sort((a,b)=>b.size-a.size)[0];
  assert.ok(largest.size>=35);
  assert.ok(reaches.size>=7);
  const g=gardenFor(9,19).plankton;
  const rotated=g.map(({x,y})=>({x:-y+.25,y:x+.14}));
  assert.equal(signature(rotated),signature(g),"fingerprint ignores mere rigid motion");
});
test("calls are independent of order and prior board mutation",()=>{
  const before=JSON.stringify(gardenFor(13,-12));
  const g=gardenFor(13,-12);
  g.plankton[0].taken=true;g.start.x=9;
  for(let i=0;i<30;i++) gardenFor(i,0xdeadbeef);
  assert.equal(JSON.stringify(gardenFor(13,-12)),before);
  assert.equal(gardenFor(13,-12).seed,(-12>>>0));
  assert.deepEqual(gardenFor(-2,Infinity),gardenFor(0,0));
});
