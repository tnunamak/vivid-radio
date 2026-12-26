
import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { GAMES } from "../games.mjs";

test("a phone without WebGL 2 gets an explanation instead of a motionless moon", async t => {
  const screen = { replaceChildren(...nodes) { this.children = nodes; } };
  const canvas = { getContext(kind) { assert.equal(kind, "webgl2"); return null; } };
  const globalPage = {
    document: {
      body: screen, querySelector: key => key === "canvas" ? canvas : {},
      createElement: () => ({}),
    },
    location: { search: "" }, matchMedia: () => ({ matches: false }),
  };
  for (const [key, value] of Object.entries(globalPage)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const before = Object.getOwnPropertyDescriptor(globalThis, "playing");
  t.after(() => before ? Object.defineProperty(globalThis, "playing", before) : delete globalThis.playing);
  delete globalThis.playing;
  await import("./page.mjs?unsupported");
  assert.equal("playing" in globalThis, false);
  assert.match(screen.children[0].textContent, /WebGL 2/);
});

test("the same climb comes back after a lost drawing surface with the hand released", async () => {
  const address = new URL("./page.mjs?interrupt", import.meta.url);
  const page = await openPage(address.href);
  const canvas = document.querySelector("canvas"), gl = canvas.getContext("webgl2");
  page.frame();
  page.down(157);
  page.frame();
  const { s, log } = page.playing;
  assert.ok(s.grip && log.every(row => row[1] === "d"));
  const at = s.tick;
  let canRestore = false;
  gl.isContextLost = () => true;
  for (const lost of canvas.told.webglcontextlost ?? []) lost({ preventDefault() { canRestore = true; } });
  assert.ok(canRestore, "the browser needs permission to restore the drawing surface");
  assert.equal(log.at(-1)[1], "c");
  page.frame(); page.down(163); page.frame();
  assert.equal(log.at(-1)[1], "c");
  assert.equal(s.tick, at);
  gl.isContextLost = () => false;
  for (const restored of canvas.told.webglcontextrestored ?? []) restored();
  page.frame();
  assert.equal(page.playing.s, s);
  assert.ok(s.tick > at && s.tick <= at + 2);
  assert.equal(s.grip, null);
  assert.equal(s.finger, null);
});

test("a hidden page releases the finger once, ignores further touches and keeps the same match", async () => {
  const page = await openPage(new URL("./page.mjs?hidden", import.meta.url).href);
  page.frame();
  page.down(100); page.frame();
  const { s, log } = page.playing, at = s.tick;
  document.hidden = true;
  document.onvisibilitychange();
  page.frame(); page.down(90); page.frame();
  document.onvisibilitychange();
  assert.equal(s.tick, at);
  assert.deepEqual(log.map(row => row[1]), ["d", "c"]);
  document.hidden = false;
  document.onvisibilitychange(); page.frame();
  assert.equal(s.tick, at + 1);
  assert.equal(s.grip, null);
  assert.equal(page.playing.s, s);
});

test("even a returning throw leaves the opening wordless, then Gold and the echo take turns", async () => {
  const page = await openPage(new URL("./page.mjs?race", import.meta.url).href);
  page.frame();
  const line = document.querySelector("#race"), echo = document.querySelector("#echo"), s = page.playing.s;
  assert.equal(line.hidden, true);
  page.down(180); page.frame(); page.up(180); page.frame();
  s.rising = { ...s.bodies[0], at: 20 * 120 };
  s.tick = 14 * 120; page.frame();
  assert.equal(line.hidden, true);
  assert.equal(echo.hidden, true);
  s.tick = 15 * 120; page.frame();
  assert.equal(line.hidden, false);
  assert.equal(echo.hidden, true);
  s.tick = 19 * 120; page.frame();
  assert.equal(line.hidden, true);
  assert.equal(echo.hidden, false);
  page.again();
  assert.equal(line.hidden, true);
  assert.equal(echo.hidden, true);
});

test("a touch lift can restart or mute on its own, and a following click cannot do it twice", async () => {
  const page = await openPage(new URL("./page.mjs?buttons", import.meta.url).href);
  const again = document.querySelector("#again"), speaker = document.querySelector("#sound");
  const release = { pointerType: "touch", timeStamp: 120, isPrimary: true, clientX: 183, clientY: 432 };
  const click = { ...release, detail: 1, timeStamp: 146 };
  page.down(205); page.frame(); page.up(205); page.frame();
  const last = page.playing.s;
  again.onpointerup({ ...release, clientX: -10 });
  assert.equal(page.playing.s, last, "a lift outside the button cancels");
  again.onpointerup(release);
  const fresh = page.playing.s;
  assert.notEqual(fresh, last);
  assert.equal(fresh.seed, last.seed);
  assert.equal(fresh.tick, 0);
  again.onclick(click);
  assert.equal(page.playing.s, fresh);
  assert.ok(page.playing.muted);
  speaker.onpointerup(release);
  speaker.onclick(click);
  assert.equal(page.playing.muted, false);
  speaker.onclick({ detail: 0 });
  assert.equal(page.playing.muted, true);
  speaker.onclick({ ...click, pointerType: "mouse" });
  assert.equal(page.playing.muted, false);
});

test("returning from another app clears frame debt, then sustained long frames lower detail", async () => {
  let draw, now = 0;
  const page = await openPage(new URL("./page.mjs?pace", import.meta.url).href, {
    requestAnimationFrame(f) { if (f.name === "frame") draw = f; },
  });
  page.down(155); draw(now);
  for (let i = 0; i < 5; i++) draw(now += 400);
  document.hidden = true; document.onvisibilitychange();
  document.hidden = false; document.onvisibilitychange();
  draw(now += 8000);
  for (let i = 0; i < 4; i++) draw(now += 400);
  assert.equal(page.playing.detail, 0);
  for (let i = 0; i < 5; i++) draw(now += 400);
  assert.equal(page.playing.detail, 1);
});

// Put a linked pair just inside the rim. The next ordinary game tick is the
// finish, and must update the stored race before even a very quick restart.
function arrive(page, winner) {
  const { s } = page.playing, actor = winner ? s.crew[0] : s;
  const p = s.bodies[actor.id ?? 0], b = s.bodies[actor.grip.id];
  Object.assign(p, { x: s.moon, y: 24, vx: 0, vy: 0 });
  Object.assign(b, { x: s.moon + 1, y: 24, vx: 0, vy: 0 });
  page.frame();
  assert.equal(s.winner, winner);
  page.up(155);
}

test("Gold climbs after a win, falls after a loss and stays put on an unfinished restart", async () => {
  const keep = new Map(), parent = { shelf: shelfOf(keep) };
  const page = await openPage(new URL("./page.mjs?gold", import.meta.url).href, { parent });
  assert.equal(page.playing.s.level, 1);
  assert.equal(page.playing.s.crew.length, 1);
  page.down(155); page.frame(); arrive(page, 0);
  assert.deepEqual(keep.get("level:takeme"), { at: 2 });
  page.down(155); page.frame();
  assert.equal(page.playing.s.level, 2);
  assert.deepEqual(GAMES.takeme.tune(page.playing), { level: 2, shared: 1 });
  page.up(155); page.again();
  assert.equal(page.playing.s.level, 2);
  page.down(155); page.frame(); arrive(page, 1);
  page.again();
  assert.equal(page.playing.s.level, 1);
  page.down(155); page.frame(); arrive(page, 1);
  page.again();
  assert.equal(page.playing.s.level, 1);
  keep.set("level:takeme", { at: 18 });
  page.again();
  assert.equal(page.playing.s.crew.length, 3);
  page.down(155); page.frame(); arrive(page, 0);
  assert.deepEqual(keep.get("level:takeme"), { at: 18 });
});

test("the first touch settles the recording choice and a private result never changes the public Gold", async () => {
  const keep = new Map([["level:takeme", { at: 4 }], ["apart:level:takeme", { at: 9 }]]);
  const parent = { shelf: shelfOf(keep) }, recording = consentOf(keep);
  const page = await openPage(new URL("./page.mjs?choice", import.meta.url).href, { parent });
  assert.equal(page.playing.s.level, 4);
  recording.turn(false);
  page.down(155);
  assert.equal(GAMES.takeme.tune(page.playing).level, 9);
  recording.turn(true);
  page.frame(); arrive(page, 0);
  assert.deepEqual(keep.get("apart:level:takeme"), { at: 10 });
  assert.deepEqual(keep.get("level:takeme"), { at: 4 });
  recording.turn(false); page.again();
  assert.equal(page.playing.s.level, 10);
  recording.turn(true); page.down(155); page.frame();
  assert.equal(page.playing.s.level, 4);
  assert.equal(page.playing.log.length, 1);
  assert.equal(page.playing.s.catches, 1);
});
