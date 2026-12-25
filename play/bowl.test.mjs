import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { play } from "./kit/mind.mjs";
import { openSession } from "./kit/session.mjs";
import { clamp, tuned } from "./kit/run.mjs";
import bowl, { clash, dash, roll, rescue, BALL, SUN, WIDE, LONG, DEEP, REACH, aim, ahead, meet, mouth, outside } from "./games/bowl.mjs";

const K = tuned(bowl);
const ready = seed => { const q = openSession(bowl, { seed }); q.send("down", 200, 560); q.pass(.8); return q; };
test("the ball answers the thumb at once, and is heavy to turn", () => {
  const q = ready(1), from = q.s.you.x; q.send("move", 200 + REACH, 560); q.pass(.1); assert.ok(q.s.you.vx > 1.5, String(q.s.you.vx)); assert.ok(q.s.you.x > from); q.pass(.6); const fast = q.s.you.vx; assert.ok(fast > 5);
  for (let n = 1; n <= 30; n++) { q.send("move", 200 + REACH - n * REACH / 15, 560); q.tick(); } assert.equal(q.s.dashes, 0); assert.ok(q.s.you.vx > 0, "it stopped dead"); q.pass(.9); assert.ok(q.s.you.vx < 0, "it never came round");
});

// ---- The flick ----
// A thumb as a phone reports it: a smooth stroke, seen every `rate` ms, handed over once a picture.
function stroke({ from = [200, 560], way = 0, far, ms, lift = null, rest = 0, held = 300, picture = 1000 / 60, rate = 4, off = 0, rough = 0 }) {
  const q = ready(2), end = held + ms, at = t => { const f = clamp((t - held) / ms, 0, 1), e = f * f * f * (10 - 15 * f + 6 * f * f); return [from[0] + Math.sin(way) * far * e + rough * Math.sin(t * 7), from[1] - Math.cos(way) * far * e + rough * Math.cos(t * 5)]; };
  q.send("move", ...from); const up = lift == null ? end + rest : held + ms * lift; let next = off, done = false; q.s.sun.z = 14; q.s.foe.z = 14; const was = q.s.dashes;
  for (let shown = picture; shown < up + 250; shown += picture) { for (; next <= shown && !done; next += rate) { if (next >= up) { q.send("up", ...at(up)); done = true; } else q.send("move", ...at(next)); } for (let n = 0; n < Math.round(picture * .12); n++) q.tick(); }
  return { dashed: q.s.dashes > was, s: q.s };
}
const PHONES = [{}, { rate: 1000 / 60 }, { rate: 8 }, { picture: 1000 / 120 }, { picture: 1000 / 30 }, { off: 9, rate: 1000 / 60 }, { rough: 1.2 }];
test("leaning at a normal speed never dashes, on any phone", () => {
  for (const phone of PHONES) for (let n = 0; n < 8; n++) for (const [far, ms] of [[30, 120], [64, 180], [64, 260], [90, 260], [128, 240], [128, 330], [170, 420]]) for (const rest of [0, 60, 400]) { const way = n * Math.PI / 4, it = { ...phone, way, far, ms, rest, from: [200 - Math.sin(way) * far / 2, 560 + Math.cos(way) * far / 2] }; assert.equal(stroke(it).dashed, false, JSON.stringify(it)); }
});
test("a quick flick always dashes, on any phone, and goes the way of the thumb", () => {
  for (const phone of PHONES) for (let n = 0; n < 8; n++) for (const [far, ms] of [[70, 90], [90, 110], [110, 120], [150, 130], [200, 160]]) for (const lift of [.6, .75]) { const way = n * Math.PI / 4, it = { ...phone, way, far, ms, lift }, { dashed, s } = stroke(it); assert.ok(dashed, JSON.stringify(it)); assert.ok(s.you.ux * Math.sin(way) + s.you.uz * Math.cos(way) > .95, JSON.stringify([it, s.you])); }
  assert.ok(stroke({ far: 150, ms: 110, rest: 400 }).dashed, "a stroke this fast needs no lift");
});
test("a finger the phone took away does not dash, and an empty charge does nothing", () => {
  const q = ready(2); q.send("move", 200, 540); q.pass(.1); for (let n = 1; n < 5; n++) { q.send("move", 200, 540 - n * 12); q.tick(); } q.send("cancel"); q.pass(.1); assert.equal(q.s.dashes, 0);
  const flick = () => { for (let n = 1; n < 7; n++) { q.send("move", 200, 560 - n * 14); q.tick(); } q.send("up", 200, 470); q.pass(.1); q.send("down", 200, 560); q.pass(.1); }; q.send("down", 200, 560); q.pass(.1); flick(); assert.equal(q.s.dashes, 1); assert.ok(q.s.you.charge < .2); flick(); assert.equal(q.s.dashes, 1);
});
test("the charge comes back in a few seconds, and sooner along the wall", () => {
  const wait = x => { const b = { x, z: 0, vx: 0, vz: 12, charge: 0, dash: 0, ux: 0, uz: 0 }; let t = 0; for (; b.charge < 1 && t < 20; t += 1 / 120) { roll(b, { x: 0, z: 0 }, K, 1 / 120); b.x = x; b.z = 0; b.vz = 12; b.vx = 0; } return t; }, middle = wait(0), wall = wait(7.4); assert.ok(middle > 3 && middle < 6, String(middle)); assert.ok(wall < middle * .5, String(wall));
});
test("two balls that meet are thrown apart, however softly", () => { const { s } = ready(1), a = { ...s.you, x: 0, z: 0, vx: .2, vz: 0 }, b = { ...s.foe, x: BALL * 2 - .05, z: 0, vx: 0, vz: 0 }; assert.ok(clash(a, b, K)); assert.ok(b.vx - a.vx > 8); });
test("a dash is a hard shot", () => { const hit = fast => { const { s } = ready(1), a = { ...s.you, x: 0, z: -5, vx: 0, vz: 10 }, b = { x: 0, z: 0, vx: 0, vz: 0 }; if (fast) dash(a, 0, 1); for (let n = 0; n < 120; n++) { roll(a, { x: 0, z: 1 }, K, 1 / 120); if (meet(a, b, 3, 1, K.spring, BALL + SUN)) break; } return b.vz; }; assert.ok(hit(true) > hit(false) * 1.5); });

test("the same blow always does the same, and does it to both sides alike", () => {
  const hit = (way, vz = 12, x = .4) => { const a = { x: 0, z: 0, vx: 0, vz: vz * way }, b = { x: x * way, z: (BALL + SUN - .2) * way, vx: 0, vz: 0 }; meet(a, b, 3, 1, .68, BALL + SUN); return { x: b.vx * way, z: b.vz * way }; };
  assert.deepEqual(hit(1), hit(1)); assert.ok(Math.abs(hit(1).z - hit(-1).z) < 1e-9 && Math.abs(hit(1).x - hit(-1).x) < 1e-9); assert.ok(hit(1).z > 12, "a blow at speed has to be faster than the ball"); assert.ok(hit(1, 6).z < hit(1).z * .6); assert.ok(hit(1, 12, .8).x > hit(1).x * 1.4, "hitting it off centre has to turn it");
});
test("being told of the dash is true, and stops with the first one", () => {
  let told = 0; for (let seed = 1; seed < 30; seed++) play(bowl, { seed, seconds: 100, tune: { rival: .5 }, hand: (s, m) => { m.dashes = false; m.skill = .3; return bowl.bot(s, m); }, each: ({ s }) => { const cue = bowl.cue(s, 0); if (/would have/.test(cue)) { told++; assert.ok(s.goal < 0 && s.could && !s.dashes); } if (/^Flick/.test(cue)) assert.ok(s.you.charge >= 1); } }); assert.ok(told > 0);
  let saved = 0, tries = 0; for (let seed = 1; seed < 30; seed++) { let q = null; play(bowl, { seed, seconds: 100, tune: { rival: .5 }, hand: (s, m) => { m.dashes = false; m.skill = .3; return bowl.bot(s, m); }, each: ({ s }) => { if (!q && s.threat && s.could) q = structuredClone({ you: s.you, sun: s.sun, k: s.k, clock: s.clock }); } }); if (q) { tries++; saved += rescue(q); } } assert.ok(tries > 5 && saved === tries, saved + " of " + tries);
  const q = ready(1); Object.assign(q.s, { goal: -1, could: true }); assert.ok(bowl.cue(q.s, 0)); q.s.dashes = 1; assert.equal(bowl.cue(q.s, 0), undefined);
});
test("the first kick-off waits for your thumb, and not for ever", () => {
  const q = ready(3); q.pass(2); assert.equal(q.s.clock, 0); q.send("move", 200, 520); q.pass(.1); assert.ok(q.s.clock > 0); const idle = ready(3); idle.pass(6); assert.ok(idle.s.clock > 0);
});
test("the beads show where the sun really goes when the thumb stays put", () => {
  let told = 0; for (let seed = 1; seed < 14; seed++) { const q = ready(seed); q.s.foe.z = 14; q.send("move", 200 + clamp(q.s.sun.vx * 6, -40, 40), 560 - REACH); q.pass(.3); const { hit, line } = ahead(q.s, q.s.lean, .4); if (!hit || line.over) continue; const { hits, foeHits } = q.s; q.pass(hit.t + .3); if (q.s.hits !== hits + 1 || q.s.foeHits !== foeHits) continue; // The beads speak of your blow, not the rival's.
    assert.ok(line.some(p => Math.hypot(p.x - q.s.sun.x, p.z - q.s.sun.z) < .6), "seed " + seed); told++; }
  assert.ok(told > 3, "only " + told + " blows to judge by");
});
test("the beads are there from the first run at the sun", () => { const q = ready(1); assert.equal(aim(openSession(bowl, { seed: 1 }).s).hit, null); let shown = 0; for (let n = 0; n < 120; n++) { if (n % 10 === 0) q.send("move", 200 + clamp((q.s.sun.x - q.s.you.x) * 30, -60, 60), 560 - REACH); q.tick(); shown += aim(q.s).line.length > 20; } assert.ok(shown > 20, String(shown)); });
test("the sun leaves only by an open lip, whatever the thumb does", () => {
  let goals = 0, wide = 0; for (let seed = 1; seed < 9; seed++) play(bowl, { seed, seconds: 60, hand: (s, m) => { wide = mouth(s) + .01; if (!(s.tick % 24)) { m.x = m.r.in(130, 270); m.y = m.r.in(490, 630); } return { down: m.r() < .98, x: m.x ?? 200, y: m.y ?? 560 }; }, each: ({ s }, heard) => { for (const e of heard) if (e.kind === "goal") { goals++; assert.ok(Math.abs(e.x) < wide && Math.abs(e.z) > LONG * .8, JSON.stringify(e)); } if (!s.goal) assert.ok(!outside(s.sun.x * .999, s.sun.z * .999), JSON.stringify(s.sun)); for (const b of [s.you, s.foe]) assert.ok(Math.abs(b.x) < WIDE && Math.abs(b.z) < LONG); } });
  assert.ok(goals > 10);
});

test("the whole rim is seen between the score and the thumb on every phone", async () => {
  const at = p => new URL(p, import.meta.url).href, three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace(/three\.cjs$/, "three.module.js")).href;
  const code = (await readFile(new URL("space/bowl.mjs", import.meta.url), "utf8")).replace("/vendor/three-160.module.js", three).replace("../games/bowl.mjs", at("games/bowl.mjs"));
  const { fit } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64")), { PerspectiveCamera, Vector3 } = await import(three);
  for (const [w, h] of [[360, 640], [375, 667], [390, 844], [412, 785], [430, 932], [844, 390], [740, 360]]) {
    const camera = new PerspectiveCamera(36, w / h, 1, 300); fit(camera, w, h); const down = z => (1 - new Vector3(0, DEEP, z).project(camera).y) / 2 * h;
    assert.ok(down(LONG) > 90, w + "x" + h + ": the score covers the far lip at " + down(LONG)); assert.ok(down(-LONG) < h * .93, w + "x" + h + ": the near lip is at " + down(-LONG));
  }
});

test("a goal that ends the match leaves the sun gone", () => {
  const q = ready(1); Object.assign(q.s, { clock: 200, mine: 1, goal: 1, pause: .01 }); q.pass(.1); assert.ok(q.s.over && q.s.won); assert.equal(q.s.goal, 1);
});
