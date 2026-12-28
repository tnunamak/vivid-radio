import test from "node:test";
import assert from "node:assert/strict";
import { prepare, voice } from "./voice.mjs";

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

test("the animal is heard as soon as it calls, and does not click",()=>{
  const call=prepare().throat, n=88, loud=[];
  for(let i=0;i+n<=.3*44100;i+=n) loud.push(Math.hypot(...call.subarray(i,i+n)));
  const heard=loud.findIndex(v=>v>=Math.max(...loud)/4)*n/44100;
  // The lowest call plays at .61 of this speed.
  assert.ok(heard/.61<.03,"heard after "+Math.round(1000*heard/.61)+" ms");
  assert.equal(call[0],0);
  for(let i=1;i<130;i++) assert.ok(Math.abs(call[i]-call[i-1])<.05,"a click at "+i);
});
