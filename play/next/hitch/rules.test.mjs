import test from "node:test";
import assert from "node:assert/strict";
import { Math } from "../../kit/maths.mjs";
import { random } from "../../kit/run.mjs";
import { body, swim } from "./body.mjs";
import { light, stroke } from "./light.mjs";
import { diagram, gapAt, overhand } from "./knot.mjs";

test("one crossing or three at the same depth cannot tie a knot", () => {
  const a = { i:2, j:30, over:1, hand:1 }, b = { i:11, j:45, over:-1, hand:1 }, c = { i:22, j:51, over:1, hand:1 };
  assert.ok(overhand([a,b,c]));
  assert.equal(overhand([a]), null);
  assert.equal(overhand([a,{...b,over:1},c]), null);
  assert.equal(overhand([a,b,{...c,j:33}]), null);
  assert.equal(overhand([a,b,{...c,hand:-1}]), null);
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
