import test from "node:test";
import assert from "node:assert/strict";
import { Math } from "../../kit/maths.mjs";
import { random } from "../../kit/run.mjs";
import { body, swim } from "./body.mjs";
import { light, stroke } from "./light.mjs";
import { opening } from "./signals.mjs";
import { diagram, figureEight, gapAt, holds, overhand } from "./knot.mjs";

test("one crossing or three at the same depth cannot tie a knot", () => {
  const a = { i:2, j:30, over:1, hand:1 }, b = { i:11, j:45, over:-1, hand:1 }, c = { i:22, j:51, over:1, hand:1 };
  assert.ok(overhand([a,b,c]));
  assert.equal(overhand([a]), null);
  assert.equal(overhand([a,{...b,over:1},c]), null);
  assert.equal(overhand([a,b,{...c,j:33}]), null);
  assert.equal(overhand([a,b,{...c,hand:-1}]), null);
});

test("a last return can undo an otherwise complete overhand",()=>{
  // Trace the two visits to each crossing in spine order. C D E
  // alone alternate. Flipping F lets the entire tangle pull free.
  const crossing=(i,j,over,hand)=>({i,j,over,hand,gap:0});
  const pass=[
    crossing(1,6,-1,1),crossing(2,11,-1,1),crossing(3,8,-1,-1),
    crossing(4,9,1,-1),crossing(5,10,-1,-1),
  ];
  const ends=[{x:-1,y:0},{x:1,y:0}]; // The closing bridge crosses clear water.
  const fast=[...pass,crossing(7,12,1,-1)], loose=[...pass,crossing(7,12,-1,1)];
  assert.ok(overhand(fast));
  assert.ok(overhand(loose));
  assert.ok(holds(ends,fast,false));
  assert.equal(holds(ends,loose,false),false);
});

test("contact is measured between the flanks on a tilted crossing", () => {
  const p = Array.from({length:18},(_,i)=>i<9 ?
    {x:(i-3)*.2,y:0,z:(i-3)*.2,r:.28} : {x:0,y:(i-14)*.2,z:.8,r:.28});
  // The ray at (0,0) has .24 m of clear water. Two links uphill
  // the balls are less than a centimetre apart.
  assert.ok(gapAt(p,3,14) < .01);
  for (const q of p.slice(9)) q.z+=.4;
  assert.ok(gapAt(p,3,14) > .3);
});

// The hand starts moving on seeing the charge. It lifts on seeing the
// head reach the first rim. Both reports are already 200–300 ms old.
// No umpire, pause or advantage for making a crossing. Keep swimming.
function thread(seed, action) {
  const serpent = body(seed), { p, sign, angle } = serpent, sun = light();
  const r = random(seed*281), delay = r.in(.2,.3), bearing = angle+r.in(-.30,.18);
  let lift = Infinity, hold = 0, best = 0, first = 0, last = 0, stretch = 0;
  for (let tick = 0; tick < 960; tick++) {
    const t = tick/120, u = Math.min(1,Math.max(0,(t-delay)/.59));
    if (Math.abs(sign*p[0].x*Math.cos(angle)+p[0].y*Math.sin(angle)) < 2.2 && !Number.isFinite(lift)) lift = t+delay;
    const down = action === "stay" || t < (action === "early" ? .19 : lift);
    stroke(sun,{ down, x:200+sign*(60-127*u*Math.cos(bearing)), y:528-127*u*Math.sin(bearing) },p);
    swim(serpent,sun,t<.36 ? 2.7 : 6.7,t);
    if (tick%6) continue;
    for (let i = 1; i < p.length; i++) {
      const a = p[i-1], b = p[i];
      stretch = Math.max(stretch,Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/serpent.span-1));
    }
    const knot = overhand(diagram(p));
    if (knot && !first) first = knot.span;
    if (knot && knot.gap < .2 && knot.span < 70) {
      hold += 6;
      if (hold > best) { best = hold; last = knot.span; }
    } else hold = 0;
  }
  return { best, first, last, stretch };
}

test("a delayed lift can pull a loose overhand tight and hold it for three seconds", t => {
  const count = process.env.HITCH_TRIALS ? 50 : 4;
  let held = 0;
  for (let seed = 1; seed <= count; seed++) {
    const result = thread(seed,"lift");
    if (result.best >= 360 && result.last < result.first*.75) held++;
    assert.ok(result.stretch < .15, JSON.stringify(result));
  }
  t.diagnostic(held+" of "+count+" different animals stayed tied under their own power.");
  assert.ok(held >= count*.6);
  for (const action of ["early","stay"]) assert.equal(thread(1,action).best, 0,action);
});

test("a figure-eight needs both lobes, opposite twists and four alternating passes", () => {
  const a = { i:1, j:4, over:1, hand:-1, gap:.11 };
  const b = { i:2, j:7, over:-1, hand:1, gap:.07 };
  const c = { i:3, j:6, over:1, hand:1, gap:.21 };
  const d = { i:5, j:8, over:1, hand:-1, gap:0 };
  assert.equal(figureEight([a,b,c,d]).gap,.21);
  const spare={...d,i:4.5,j:20,gap:.9};
  assert.equal(figureEight([a,b,c,spare,d]).d,d);
  assert.equal(figureEight([a,b,c]),null);
  assert.equal(figureEight([a,b,c,{...d,over:-1}]),null);
  assert.equal(figureEight([a,b,c,{...d,hand:1}]),null);
  assert.equal(figureEight([a,b,c,{...d,j:6.5}]),null);
  // Start reading one pass later, and reflect the entire animal.
  const next = [{...a,j:6},{...b,j:5,hand:-1},{...c,j:8},{...d,i:4,j:7,hand:1,over:-1}];
  assert.ok(figureEight(next.map(q=>({...q,hand:-q.hand}))));
});

function throughBoth(seed,action) {
  const animal=body(seed,{twin:true}), {p}=animal, sun=light();
  sun.x=animal.sx; sun.y=animal.sy;
  const r=random(412*seed), delay=r.in(.20,.30);
  const way=Math.atan2(sun.y-p[0].y,sun.x-p[0].x)+r.in(-.18,.18);
  const s={animal,sun,phase:"hunt",hunt:{mode:"wind"},crossings:diagram(p)};
  let lift=Infinity, first=0, best=0, hold=0;
  assert.equal(figureEight(s.crossings),null);
  for(let i=0;i<1020;i++) {
    const t=i/120;
    if(t>.36) s.hunt.mode="charge";
    if(opening(s)?.lift) lift=Math.min(lift,t+delay);
    const drag=Math.min(146,Math.max(0,(t-delay)*236))-62;
    const down=action==="hold" || t<(action==="early" ? .2 : lift);
    stroke(sun,{down,x:200+drag*Math.cos(way),y:510+drag*Math.sin(way)},p);
    swim(animal,sun,t<.36 ? 2.7 : 6.7,t);
    if(i%4)continue;
    s.crossings=diagram(p);
    const knot=figureEight(s.crossings);
    if(knot && !first) first=knot.span;
    if(knot && knot.gap<.20 && knot.span<99) {
      hold+=4;
      best=Math.max(best,hold);
    } else hold=0;
  }
  return {first,best,lift};
}

test("a thumb can read the first rim in time to rise through the second", t => {
  const count=process.env.HITCH_TRIALS ? 30 : 4;
  let held=0;
  for(let seed=1;seed<=count;seed++) {
    const result=throughBoth(seed,"read");
    assert.ok(Number.isFinite(result.lift));
    if(result.best>=360 && result.first>110) held++;
  }
  t.diagnostic(held+" of "+count+" four-crossing knots held for three seconds.");
  assert.ok(held>=count*.6);
  for(const action of ["early","hold"]) assert.equal(throughBoth(1,action).best,0);
});

// The third and fourth passes are next to each other on both strands.
// A loose overhand appears if the second of those passes is ignored.
test("a loop that doubles straight back over the neck can slide off", () => {
  const a={i:4,j:49,hand:1,over:1};
  const b={i:14,j:64,hand:1,over:-1};
  const c={i:22,j:72,hand:1,over:1};
  const back={i:26,j:77,hand:-1,over:1};
  assert.ok(overhand([a,b,c]));
  assert.equal(overhand([a,b,c,back]),null);
  const other={...back,over:-1};
  assert.ok(overhand([a,b,c,other]));
});
