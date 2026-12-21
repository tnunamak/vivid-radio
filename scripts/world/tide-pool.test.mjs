import test from "node:test";
import assert from "node:assert/strict";
import {TIDE_POOL} from "../../public/tide-pool.mjs";
import {tideChallenge} from "../../public/tide-round.mjs";
import {route} from "./tide-routes.mjs";

test("a tap at the nearest star is a real, unblocked opening",()=>{
  for(let index=0;index<36;index++){
    const {pool}=tideChallenge(index), {position:p,plankton}=pool.snapshot();
    const distance=q=>Math.hypot(p.x-q.x,p.y-q.y);
    const first=plankton.sort((a,b)=>distance(a)-distance(b))[0];
    const shot={x:first.x-p.x,y:first.y-p.y};
    assert.ok(pool.shoot(shot,.64).ok);
    assert.equal(pool.shoot(shot,.64).ok,false);
    const events=pool.settle();
    assert.ok(events.some(e=>e.type==="capture"&&e.id===first.id),"pool "+(index+1));
    assert.equal(pool.drainEvents()[0].type,"shot");
  }
});

test("a preview traces exactly the live route, including a collision, and stops at the last star",()=>{
  let truncated=0, finals=0, banks=0;
  for(let index=0;index<12;index++){
    const {pool}=tideChallenge(index);
    for(const shot of route(index,"planned").tape) {
      const before=pool.snapshot();
      const pre=pool.preview(shot,shot.power);
      assert.deepEqual(pool.snapshot(),before);
      assert.ok(pre.ok);
      pool.shoot(shot,shot.power);
      let previous=before.step;
      const captured=[];
      for(const p of pre.points) {
        const events=pool.step((p.step-previous)*TIDE_POOL.fixedDt);
        previous=p.step;
        for(const e of events){
          if(e.type==="capture")captured.push(e.id);
          if(e.type==="shell"||e.type==="bumper")banks++;
        }
        const {position}=pool.snapshot();
        assert.deepEqual(position,{x:p.x,y:p.y},"the visible guide must stop at the real endpoint");
      }
      assert.deepEqual(captured,pre.captures);
      assert.equal(pre.truncated,pool.snapshot().phase==="glide");
      if(pre.truncated)truncated++;
      if(pool.result().complete)finals++;
      pool.settle();
    }
    assert.ok(pool.result().complete);
  }
  assert.ok(banks>0&&finals>0&&truncated>0);
});

test("an idle pool, a slow screen, a fast screen and a resumed stroke agree",()=>{
  const {pool}=tideChallenge(7),before=pool.snapshot();
  assert.deepEqual(pool.step(10),[]);
  assert.deepEqual(pool.snapshot(),before);
  pool.shoot({x:.44,y:-.67},.73);
  pool.step(.183);
  const clone=pool.fork();
  assert.deepEqual(clone.snapshot(),pool.snapshot());
  clone.settle();
  const outcome=clone.snapshot();
  for(const hz of [15,30,60,120]) {
    const other=pool.fork();
    for(let frame=0;frame<13*hz && other.snapshot().phase==="glide";frame++)other.step(1/hz);
    assert.deepEqual(other.snapshot(),outcome);
  }
  assert.equal(pool.snapshot().phase,"glide");
  const empty=pool.fork();empty.settle();assert.deepEqual(empty.snapshot(),outcome);
});

test("early pools admit simple taps, later ones reward adapting to the layout",()=>{
  for(const i of [0,1])assert.ok(route(i,"nearest").complete);
  const sample=[2,4,6,7,9,11,13,15,16,19,20,23,26,30,35,39];
  let fixed=0, allHard=0, allSoft=0;
  for(const i of sample) {
    assert.ok(route(i,"planned").complete,"pool "+(i+1));
    fixed+=+route(i,"north").complete;
    allHard+=+route(i,"hard").complete;
    allSoft+=+route(i,"soft").complete;
  }
  assert.ok(fixed<=2 && allHard<sample.length && allSoft<sample.length);
});
