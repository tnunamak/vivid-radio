import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { GAMES } from "../games.mjs";
import * as rules from "./rules.mjs";

test("a private chase teaches only a private rematch", async () => {
  const recorded=new Map(), apart=new Map();
  let current=apart;
  const shelf=Object.assign(stamp=>stamp,{stamp:()=>current});
  const page=await openPage(new URL("./page.mjs?rematch",import.meta.url).href,{parent:{shelf}});
  const game=GAMES.hitch, {playing}=page;
  assert.equal(playing.s.newcomer,true);
  page.down(201); page.up(201);
  for(let i=0;i<2300 && !playing.s.over;i++)page.frame();
  assert.equal(playing.s.winner,1);
  assert.equal(apart.get("level:hitch"),2);
  assert.equal(recorded.size,0);

  page.again();
  assert.equal(playing.s.newcomer,false);
  const replay=game.begin(rules,playing.s.seed,game.tune(playing));
  assert.equal(replay.s.newcomer,false);
  current=recorded;
  page.down(123);
  assert.equal(playing.s.newcomer,true);
  assert.equal(playing.log[0][0],0);
  current=apart;
  page.frame();
  assert.equal(playing.s.newcomer,true);
  page.up(123);
  page.again();
  assert.equal(playing.s.newcomer,false);
});
