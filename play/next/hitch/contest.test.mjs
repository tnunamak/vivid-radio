import test from "node:test";
import assert from "node:assert/strict";
import { Math } from "../../kit/maths.mjs";
import { tenth } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { escape, mind } from "./mind.mjs";

// Make the same move relative to each opening. Break sideways a
// quarter second after the mouth is within reach of a short swipe.
function twice(seed, learn) {
  const s = start(seed,{learn});
  const threaded = [], guess = [];
  let dodge = Infinity;
  while (s.tick < 2400 && s.round <= 2) {
    if (s.roundTick === 0) dodge = Infinity;
    const h = s.hunt, a = s.sun, p = s.animal.p[0], t = s.roundTick/120;
    if (t > 1.2 && Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z) < 2.6) dodge = Math.min(dodge,t+.25);
    const dash = (t-dodge)*348;
    const drag = 128*Math.min(1,Math.max(0,(t-.25)/.58)) - 60;
    const events = step(s,dash >= 0 ?
      { down:dash<145, x:tenth(200+dash*h.u), y:tenth(500+dash*h.v) } :
      { down:t<.83, x:tenth(200+drag*h.x), y:tenth(500+drag*h.y) });
    if (events.some(e => e.kind === "thread")) threaded.push(s.round);
    if (s.roundTick === 68) guess.push(h.look.z);
    if (s.round === 2 && s.roundTick > 252) break;
  }
  return { threaded,guess,s };
}

test("a successful exit teaches the next ambush, even from the opposite side", () => {
  for (const seed of [1,2]) {
    const cold = twice(seed,false), alive = twice(seed,true);
    assert.deepEqual(cold.threaded,[1,2]);
    assert.deepEqual(alive.threaded,[1]);
    assert.equal(alive.s.score[0],1);
    assert.ok(alive.s.brain.samples > 10);
    assert.equal(cold.s.brain.samples,0);
    assert.equal(alive.guess[0],cold.guess[0]);
    assert.ok(alive.guess[1] > cold.guess[1]+.8, "the tell should precede the dodge");
  }
});

test("the jaws can learn an alternating escape and change their mind", () => {
  const m = mind();
  for (const side of [1,-1,1]) escape(m,side);
  assert.ok(m.jaw < 0);
  escape(m,1);
  assert.ok(m.jaw > 0);
});

function trapped(direction) {
  const s = start(3);
  s.brain.jaw = .75;
  let first, chin;
  while (s.tick < 800) {
    if (!chin && s.grab) { chin = s.grab; first = s.tick; }
    const reach = chin ? Math.min(145,Math.max(0,s.tick-first-30)*2.65) : 0;
    const events = step(s,{down:direction !== "lift" || !reach,
      x:200-(chin?.y || 0)*reach*(+direction || 0), y:530+(chin?.x || 0)*reach*(+direction || 0)});
    if (events.some(e => e.kind === "slip")) return "free";
    if (s.score[1]) return "held";
  }
  return "missed";
}

test("after a late reaction only the open gill gives way", () => {
  assert.equal(trapped(-1),"free");
  assert.equal(trapped(1),"held");
  assert.equal(trapped(0),"held");
  assert.equal(trapped("lift"),"held");
});

test("an unattended light loses a complete match", () => {
  const s = start(812);
  while (!s.over && s.tick < 7200) step(s);
  assert.deepEqual(s.score,[0,3]);
  assert.equal(s.winner,1);
  const at = s.tick;
  assert.deepEqual(step(s,{down:true,x:100,y:600}),[]);
  assert.equal(s.tick,at);
});
