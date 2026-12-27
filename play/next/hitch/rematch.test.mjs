import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { GAMES } from "../games.mjs";
import * as rules from "./rules.mjs";

test("a loss never promotes the next hunt, even with an old level on the phone", async () => {
  const recorded=new Map(), apart=new Map();
  let current=apart;
  const shelf=Object.assign(stamp=>stamp,{stamp:()=>current});
  const page=await openPage(new URL("./page.mjs?rematch",import.meta.url).href,{parent:{shelf}});
  const game=GAMES.hitch, {playing}=page;
  // How often a word was read is kept there too, and is no level.
  const kept=()=>[...apart.keys()].filter(key=>!key.startsWith("why:"));
  assert.equal(playing.s.newcomer,true);
  page.down(201); page.up(201);
  for(let i=0;i<2300 && !playing.s.over;i++)page.frame();
  assert.equal(playing.s.winner,1);
  assert.deepEqual(kept(),[]);
  assert.equal(recorded.size,0);

  page.again();
  assert.equal(playing.s.newcomer,true);
  const replay=game.begin(rules,playing.s.seed,game.tune(playing));
  assert.equal(replay.s.newcomer,true);
  recorded.set("level:hitch",2);
  current=recorded;
  page.down(123);
  assert.equal(playing.s.newcomer,true);
  assert.equal(playing.log[0][0],0);
  current=apart;
  page.frame();
  assert.equal(playing.s.newcomer,true);
  page.up(123);
  current=recorded;
  page.again();
  assert.equal(playing.s.newcomer,true);
  assert.equal(recorded.get("level:hitch"),2);
  assert.deepEqual(kept(),[]);
  globalThis.hitch.replay({seed:8,tune:{level:2},log:[],ticks:1},1);
  assert.equal(playing.s.newcomer,false,"a recorded harder hunt keeps its own rules");
  page.down(220);
  assert.equal(playing.s.newcomer,true);
  page.up(220);
});

test("the first hunt pulls the light under after two missed blue charges",()=>{
  // Leave a lost point with two high escapes already learnt.
  for(const [newcomer,misses] of [[true,0],[true,1],[false,2],[true,2]]) {
    const s=rules.start(2,{newcomer});
    s.score=[2,1]; s.brain.pattern=1;
    s.phase="rest"; s.last=1; s.rest=139;
    rules.step(s);
    assert.ok(s.animal.under && s.animal.twin);
    s.hunt.strikes=misses;
    while(s.roundTick<95)rules.step(s);
    assert.ok(s.sun.z>1);
    while(s.roundTick<150)rules.step(s);
    assert.equal(s.sun.down,false);
    assert.equal(s.sun.z<-.8,newcomer && misses===2);
    assert.deepEqual(s.score,[2,1],"the dive itself is worth no points");
  }
});
