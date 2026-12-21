import test from "node:test";
import assert from "node:assert/strict";
import {createTideLog} from "../../public/tide-log.mjs";
import {createTideRound,pull} from "../../public/tide-round.mjs";
import {route} from "./tide-routes.mjs";

function device(next=0) {
  const storage = new Map();
  if (next) storage.set("tide-log:v1",JSON.stringify({v:1,rev:1,next,active:null,recent:[]}));
  const area = {
    getItem:key => storage.get(key) ?? null,
    setItem:(key,value) => storage.set(key,value),
    removeItem:key => storage.delete(key)
  };
  const open = () => createTideRound(createTideLog(area));
  const book = createTideLog(area);
  return {open,book};
}
const expected = r => {
  const {position,index,remaining,strokes,longest,phase,result} = r.snapshot();
  return {position,index,remaining,strokes,longest,phase,result};
};
function swim(r,shots) {
  for (const shot of shots) {
    assert.ok(r.launch(shot));
    assert.equal(r.launch(shot),false,"no second shot mid-flight");
    r.advance(0,true);
  }
  return r.snapshot();
}

test("spend the stated glow, including the final short pull, without a stranded balance",()=>{
  for (let remaining=0;remaining<501;remaining++) for (const power of [0,.00001,.24,.64,.999,1]) {
    const priced=pull(power,remaining);
    if (remaining<24) {assert.equal(priced,null);continue;}
    assert.ok(priced.power<=power && priced.power>=0);
    const left=remaining-priced.cost;
    assert.ok(left===0 || left>=24);
    assert.deepEqual(pull(priced.power,remaining),priced);
  }
  for(const invalid of [NaN,null,-.5,Infinity,1.5])assert.equal(pull(invalid,300),null);
});

test("closing the phone mid-stroke, a short frame and fast-forward all arrive at exactly the same place",()=>{
  const {open,book}=device();
  const swimA=open(), tape=route(0,"nearest").tape;
  swimA.start();
  assert.ok(swimA.launch(tape[0]));
  swimA.advance(.06);
  const reopen=open();
  reopen.start();
  for (let i=0;i<600 && swimA.phase()==="glide";i++) swimA.advance((i%3+1)/90);
  assert.deepEqual(expected(swimA),expected(reopen));
  swim(swimA,tape.slice(1,-1));
  assert.ok(swimA.launch(tape.at(-1)));
  const phone=open();
  assert.equal(phone.start().phase,"won");
  assert.equal(book.read().next,1);
  swimA.advance(0,true);
  assert.equal(book.read().next,1);
  assert.equal(phone.next().index,1);
});

test("practising an earlier pool keeps the next swim intact, improving a best without unlocking twice",()=>{
  const {open,book}=device(), r=open();
  r.start();
  const first=swim(r,route(0,"nearest").tape);
  assert.equal(first.phase,"won");
  r.next();
  swim(r,[route(1,"nearest").tape[0]]);
  const active=book.read().active, at=expected(r);
  assert.equal(r.start(0).practice,true);
  const clear=swim(r,route(0,"planned").tape);
  assert.equal(clear.won.first,false);
  assert.ok(clear.won.best.shots<first.won.best.shots);
  assert.equal(clear.won.best.chain,2);
  assert.deepEqual(book.read().active,active);
  assert.equal(book.read().next,1);
  r.next();
  assert.deepEqual(expected(r),at);
  r.start(0);
  r.retry();
  swim(r,[route(0,"nearest").tape[0]]);
  const fresh=open();
  fresh.start();
  assert.deepEqual(expected(fresh),at);
});

test("a smaller first catch can set up a stronger second shot and leave more glow",()=>{
  // Two real openings on pool 17, replayed through the same saved inputs.
  // This is a choice witness, not a claim of optimality for either route.
  function firstTwo(opening,follow) {
    const r=device(16).open();
    r.start();
    const a=swim(r,[opening]), b=swim(r,[follow]);
    return [a.result.captured,b.result.captured,b.remaining];
  }
  assert.deepEqual(firstTwo({x:-.846415,y:.532524,power:1},{x:.5,y:.866025,power:1}),[4,5,122]);
  assert.deepEqual(firstTwo({x:-.535183,y:-.844736,power:.64},{x:-.755556,y:.655084,power:1}),[3,7,149]);
});

test("a second tab with a stale aim cannot erase a newer stroke at the same pool",()=>{
  const {open,book}=device(), a=open(), b=open();
  a.start(); b.start();
  swim(a,[route(0,"nearest").tape[0]]);
  const active=book.read().active;
  assert.equal(b.launch({x:1,y:0,power:.4}),false);
  assert.deepEqual(book.read().active,active);
  assert.deepEqual(expected(a),expected(b));
});

test("without storage a long miss still offers an identical retry and no automatic progression",()=>{
  const r=createTideRound(createTideLog());
  r.start();
  swim(r,route(0,"nearest").tape);
  const before=r.next();
  const after=swim(r,route(1,"north").tape);
  assert.equal(after.phase,"spent");
  assert.equal(after.stored,false);
  assert.equal(after.remaining,0);
  assert.equal(after.next,1);
  assert.equal(r.launch({x:1,y:0,power:.1}),false);
  assert.deepEqual(r.retry(),before);
});

test("the guide uses exactly the direction, power and cost that will be saved",()=>{
  const r=device().open();
  const before=r.start();
  const shot={x:.10001137,y:.392944,power:.585526303};
  const plan=r.preview(shot);
  assert.equal(r.launch(shot),true);
  const after=r.snapshot(), other=device().open();
  other.start();
  assert.deepEqual(plan,other.preview(after.last));
  assert.equal(plan.cost,before.remaining-after.remaining);
});

test("extra glow is an explicit second chance, survives reload, and never inflates a regular best",()=>{
  const {open,book}=device(), r=open();
  const start=r.start();
  assert.equal(start.extra,false);
  assert.deepEqual(r.retry(true),start,"a fresh pool starts with its printed allowance");
  const spent=swim(r,route(0,"random").tape);
  assert.equal(spent.phase,"spent");
  assert.equal(open().start().phase,"spent");
  const boosted=r.retry(true);
  assert.equal(boosted.extra,true);
  assert.equal(boosted.limit,Math.round(1.25*start.limit));
  assert.equal(boosted.strokes,0);
  const resumed=open();
  assert.deepEqual(resumed.start(),boosted);
  const good=swim(resumed,route(0,"planned").tape);
  assert.equal(good.phase,"won");
  assert.equal(good.next,1);
  assert.equal(good.won.best.extra,true);
  const again=open();
  assert.equal(again.start().extra,false);
  assert.equal(again.start(0).extra,false);
  const clean=swim(again,route(0,"nearest").tape);
  assert.ok(clean.strokes>good.strokes);
  assert.deepEqual(book.read().recent,[{index:0,shots:clean.strokes,chain:clean.longest}]);
});

test("stale retries cannot erase someone else's fresh aim or overwrite a later pool",()=>{
  const {open}=device(), a=open(), b=open();
  a.start(); b.start();
  swim(b,[route(0,"nearest").tape[0]]);
  a.retry();
  assert.deepEqual(expected(openAfter()),expected(b));
  function openAfter() {const r=open();r.start();return r;}
  swim(b,route(0,"nearest").tape.slice(1));
  b.next();
  swim(b,[route(1,"nearest").tape[0]]);
  a.retry();
  assert.deepEqual(expected(openAfter()),expected(b));
});
