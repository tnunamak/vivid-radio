import test from "node:test";
import assert from "node:assert/strict";
import { pace,viewSize } from "./pace.mjs";
import { make } from "./make.mjs";

test("an upright phone starts with a bounded drawing buffer", () => {
  assert.deepEqual(viewSize(448,819,2.25),{width:672,height:1229});
  for(const [w,h,dpr] of [[448,819,2.25],[360,705,4],[2400,1630,2],[800,400,1]]) {
    let area=Infinity;
    for(let tier=0;tier<=3;tier++) {
      const size=viewSize(w,h,dpr,tier);
      assert.ok(size.width*size.height<875000);
      assert.ok(size.width*size.height<=area);
      area=size.width*size.height;
    }
  }
});

test("isolated long frames and a return from sleep cost no detail", () => {
  const clock=pace();
  for(let i=0;i<220;i++) clock.sample(i%50===0 ? 74 : 1000/60);
  clock.sample(4000);
  for(let i=0;i<70;i++) clock.sample(1000/120);
  assert.equal(clock.tier,0);
  assert.ok(clock.report.fps>100);
});

test("a slow device drops pixels, shading and spray without bouncing back", () => {
  const clock=pace(), first=clock.mode;
  for(let i=0;i<15;i++) clock.sample(1000/30);
  assert.equal(clock.tier,1);
  assert.ok(clock.mode.density<first.density && clock.mode.dust<first.dust);
  clock.reset();
  for(let i=0;i<240;i++) clock.sample(1000/60);
  assert.equal(clock.tier,1);
  for(let i=0;i<200;i++) clock.sample(1000/41);
  assert.equal(clock.tier,3);
  assert.ok(clock.mode.sea<first.sea && clock.mode.area<first.area);
});

test("a succession of stalls also sheds work", () => {
  const clock=pace();
  clock.sample(215);
  assert.equal(clock.tier,0);
  clock.sample(196); clock.sample(309);
  assert.equal(clock.tier,1);
});

test("the second animal needs no new sound synthesis or wave tile", async () => {
  const first=await make(52,true), next=await make(80,false);
  assert.equal(first.waves.byteLength,256*256*4);
  for(const a of Object.values(first.samples)) {
    assert.ok(a.every(Number.isFinite));
    assert.ok(a.some(x=>Math.abs(x)>.08));
  }
  assert.ok(next.body.indices.length && next.reef.points.length);
  assert.equal(next.waves,undefined);
  assert.equal(next.samples,undefined);
  const shape=structuredClone(first.body,{transfer:[first.body.vertices.buffer]});
  assert.equal(first.body.vertices.byteLength,0);
  assert.ok(shape.vertices.length && shape.indices.length);
});
