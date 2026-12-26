import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { GAMES } from "../games.mjs";
import * as rules from "./rules.mjs";

test("a swipe on the opening light survives a slow first picture", async ()=>{
  const early={};
  // Hold off the specimen until a finger has crossed the pool.
  class Slow {
    postMessage({world}) {
      queueMicrotask(()=>{
        if(!world)return this.onerror({preventDefault(){}});
        const {playing,document}=globalThis;
        const canvas=document.querySelector("canvas");
        early.advertised=!!playing?.s;
        early.visible=document.body.classList.contains("awake");
        function touch(type,x) {
          for(const send of canvas.told[type])send({pointerId:7,clientX:x,clientY:420,button:0});
        }
        touch("pointerdown",120);
        touch("pointermove",164);
        touch("pointerup",186);
        early.log=playing.log.slice();
        early.tick=playing.s?.tick ?? 0;
        this.onerror({preventDefault(){}});
      });
    }
    terminate() {}
  }
  const page=await openPage(new URL("./page.mjs?slow",import.meta.url).href,{Worker:Slow});
  const {playing}=page;
  assert.equal(early.advertised,false,"the first picture had not been drawn");
  assert.equal(early.visible,false);
  assert.deepEqual(early.log.map(q=>q.slice(1)),[["d",120,420],["m",164,420],["u",186,420]]);
  assert.equal(early.tick,1,"a real press takes its first step at once");
  assert.equal(playing.s.tick,early.tick,"the serpent waited for the picture");
  assert.ok(playing.ready);
  for(let i=0;i<12;i++)page.frame();
  assert.ok(playing.s.tick>early.tick);
  assert.ok(playing.s.wave.pull);
  assert.equal(playing.showing,false);
  const replay=GAMES.hitch.begin(rules,playing.s.seed,GAMES.hitch.tune(playing));
  const due=[], log=playing.log.slice();
  while(replay.s.tick<playing.s.tick) {
    while(log.length && log[0][0]===replay.s.tick)due.push(log.shift().slice(1));
    replay.step(due);
  }
  assert.deepEqual(replay.s,playing.s);
});
