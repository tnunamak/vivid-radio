import test from "node:test";
import assert from "node:assert/strict";
import { voice } from "./voice.mjs";

test("a first press can sound even before the device finishes going to sleep",()=>{
  const calls=[];
  const open=()=>{
    calls.push("open");
    return {
      state:"running", currentTime:0,
      async suspend(){calls.push("sleep");},
      async resume(){calls.push("wake");},
      async close(){calls.push("close");},
    };
  };
  const instrument=voice({open});
  instrument.on(false);
  instrument.prime();
  assert.deepEqual(calls,[]);
  instrument.on(true);
  instrument.prime(); instrument.prime();
  instrument.on(false); instrument.on(true);
  assert.deepEqual(calls,["open","sleep"]);
  instrument.ready();
  instrument.close();
  assert.deepEqual(calls,["open","sleep","wake","close"]);
});

test("a browser that needs a touch before opening gets another chance",()=>{
  let tries=0, awake=0;
  const instrument=voice({open(){
    if(!tries++)throw new Error("No gesture");
    return {state:"suspended",async resume(){awake++;}};
  }});
  instrument.prime();
  assert.equal(awake,0);
  instrument.ready();
  assert.equal(awake,1);
  assert.equal(tries,2);
});
