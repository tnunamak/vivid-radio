import assert from "node:assert/strict";
import test from "node:test";
import { race } from "./race.mjs";

for (const never of [false, true]) test("the first touch is recorded while the picture waits without advancing the race" + (never ? ", and a card that never says it is ready is not waited for for ever" : ""), async () => {
  const listeners = new Map(), frames = [];
  let complete = false, checked = 0, pictures = 0;
  const noop = () => {};
  const constants = new Map();
  const gl = new Proxy({
    getExtension: () => ({ COMPLETION_STATUS_KHR: 987654 }),
    getProgramParameter: (_, query) => {
      if (query === 987654) return complete;
      checked++;
      return true;
    },
    checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE,
    getUniformLocation: (_, name) => name,
    drawArrays: () => pictures++,
    drawElements: () => pictures++,
    drawArraysInstanced: () => pictures++,
  }, { get(target, key) {
    if (key in target) return target[key];
    if (/^[A-Z]/.test(key)) return constants.get(key) ?? constants.set(key, constants.size+1).get(key);
    if (key.startsWith("create")) return () => ({});
    return noop;
  }});
  const canvas = { className:"", width:0, height:0, getContext:()=>gl, setPointerCapture:noop,
    classList:{ remove(){ canvas.className=""; } },
    addEventListener(name,fn){ listeners.set(name,fn); },
  };
  const problem = {}, result = {className:""}, button = {setAttribute:noop};
  // What the lesson lays over the picture is its own affair, and tested there.
  const part = () => ({ style:{ setProperty:noop }, dataset:{}, classList:{ toggle:noop, add:noop, remove:noop }, setAttribute:noop, removeAttribute:noop, append:noop, remove:noop, querySelector:part, animate:noop });
  const old = new Map();
  const globals = {
    document:{ hidden:false, createElement:part, createElementNS:part, head:{ append:noop }, body:{ append:noop }, querySelector:q=>q==="canvas"?canvas:q==="#problem"?problem:q==="output"?result:button, addEventListener:noop },
    location:{search:"?seed=23&quiet"},
    // Somebody who knows the game, for the first race that teaches is not recorded.
    localStorage:{getItem:k=>k.startsWith("lab:learnt:") ? "1" : null,setItem:noop,removeItem:noop},
    innerWidth:400,innerHeight:760,devicePixelRatio:1,
    matchMedia:()=>({matches:false}), addEventListener:noop, requestAnimationFrame:fn=>frames.push(fn),
  };
  for(const [key,value] of Object.entries(globals)) {
    old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  }
  const frame = at => { const next=frames.shift(); assert.ok(next); next(at); };
  try {
    await import("./page.mjs?never=" + never);
    assert.ok(globalThis.playing);
    assert.equal(checked,0);
    assert.equal(pictures,0);
    assert.equal(problem.hidden,true);
    const model = race(23);
    listeners.get("pointerdown")({button:0,pointerId:4,clientX:200,clientY:425});
    listeners.get("pointerup")({pointerId:4,clientX:200,clientY:425});
    model.send("d",200,425);model.send("u",200,425);
    assert.deepEqual(globalThis.playing.log,model.log);
    for(let i=1;i<=4;i++) frame(performance.now()+i*16);
    assert.equal(globalThis.playing.s.tick,0);
    assert.equal(checked,0);
    assert.equal(pictures,0);
    let at=performance.now()+100;
    for(let i=0;i<15;i++)frame(at+=100);
    assert.equal(problem.hidden,false); // Who waits longer than a second is told so.
    assert.equal(globalThis.playing.s.tick,0);
    complete=!never;
    if(never)for(let i=0;i<120&&!canvas.className;i++)frame(at+=100);
    for(let i=0;i<30&&!canvas.className;i++)frame(at+=16);
    assert.equal(canvas.className,"ready");
    assert.equal(globalThis.playing.s.tick,0);
    assert.deepEqual(globalThis.playing.log,model.log);
    assert.equal(problem.hidden,true);
    assert.ok(pictures>0);
    frame(at+=1000/120);
    model.tick();
    assert.equal(globalThis.playing.s.tick,1);
    assert.deepEqual(globalThis.playing.log,model.log);
    assert.deepEqual(globalThis.playing.s,model.s);
  } finally {
    delete globalThis.playing;
    for(const [key,descriptor] of old) {
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});
