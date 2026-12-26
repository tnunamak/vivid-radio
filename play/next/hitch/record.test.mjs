import test from "node:test";
import assert from "node:assert/strict";
import { gather } from "../../gather.mjs";
import { createRecorder } from "../../kit/recorder.mjs";
import { createDesk } from "../desk.mjs";
import { GAMES, rulesOf } from "../games.mjs";
import * as rules from "./rules.mjs";

test("a finish, a restart and a last touch all replay from the shared desk", async () => {
  const keep=new Map(), trace=[];
  let clock=1e12;
  const recorder=createRecorder({
    keep, clock:()=>clock, wait:()=>{}, every:()=>{},
    post:async text=>{trace.push({...JSON.parse(text),at:new Date(clock).toISOString()});return 204;},
  });
  const desk=createDesk({keep,recorder});
  const game=GAMES.hitch;
  desk.open("hitch");
  function play(seed) {
    const {s,step}=game.begin(rules,seed,{});
    const page={s,log:[]}, due=[];
    desk.look(page);
    return {
      s,
      touch(...row) {
        page.log.push([s.tick,...row]);
        due.push(row);
        desk.look(page);
      },
      run(ticks) {
        for(let i=0;i<ticks&&!s.over;i++) {
          clock+=1000/120;
          step(due);
          if(i%2) desk.look(page,1000/60);
        }
      },
    };
  }
  const first=play(812);
  first.touch("d",204,390);
  first.run(8);
  first.touch("u",204,390);
  first.run(6000);
  assert.equal(first.s.winner,1);
  const next=play(728);
  next.touch("d",200,440);
  next.run(32);
  next.touch("m",159,481);
  next.run(110);
  next.touch("c",159,481);
  const restart=play(728);
  restart.touch("d",61,357);
  restart.run(41);
  restart.touch("u",61,357);
  recorder.away(true);
  const [visit]=gather({trace,play:[]});
  assert.deepEqual(visit.missing,[]);
  assert.deepEqual(visit.runs.map(r=>[r.game,r.seed,r.end?.how]),[
    ["hitch",812,"over"],["hitch",728,"start"],["hitch",728,undefined],
  ]);
  assert.deepEqual(visit.runs[1].tape.log.at(-1),[142,"c",159,481]);
  assert.deepEqual(visit.runs[2].tape.log.at(-1),[41,"u",61,357]);
  const simulator=await rulesOf("hitch");
  for(const {tape} of visit.runs) {
    assert.equal(tape.check.ticks,tape.ticks);
    assert.equal(simulator.replay(null,tape).record().mark,tape.check.mark);
  }
  const {tape}=visit.runs[1];
  assert.notEqual(simulator.replay(null,{...tape,log:tape.log.slice(0,1)}).record().mark,tape.check.mark);
});
