
import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { altitude } from "./meeting.mjs";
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
  assert.equal(globalThis.playing, null);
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

test("a returning throw leaves the whole flight wordless, including a long first race", async () => {
  const page = await openPage(new URL("./page.mjs?race", import.meta.url).href);
  page.frame();
  const line = document.querySelector("#missing"), end = document.querySelector("#arrival"), s = page.playing.s;
  page.down(180); page.frame(); page.up(180); page.frame();
  s.rising = { ...s.bodies[0], rows: [[0, 0, 0], [19, 1, 0]], at: 20 * 120 };
  for (const seconds of [2, 14, 15, 19, 20, 50]) {
    s.tick = seconds * 120; page.frame();
    assert.equal(line.hidden, true);
    assert.equal(end.hidden, true);
  }
  page.again();
  assert.equal(line.hidden, true);
  assert.equal(end.hidden, true);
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
  Object.assign(p, { x: s.moon, y: altitude(s), vx: 0, vy: 0 });
  Object.assign(b, { x: s.moon + 1, y: altitude(s), vx: 0, vy: 0 });
  page.frame();
  assert.equal(s.winner, winner);
  page.up(155);
}

test("a late reach and a stalled picture leave the finish in view for eight tenths of a second", async () => {
  let draw, now = 0;
  const page = await openPage(new URL("./page.mjs?finish", import.meta.url).href, {
    requestAnimationFrame(f) { if (f.name === "frame") draw = f; },
  });
  page.frame = (ms = 17) => draw(now += ms);
  page.down(155); page.frame(); arrive(page, 1);
  const { s, log } = page.playing, touches = log.length;
  const tap = () => { page.down(180); page.up(180); };
  tap();
  assert.ok(page.playing.s === s);
  page.frame(8000);
  for (let i = 0; i < 6; i++) page.frame(100);
  page.frame(99); tap();
  assert.ok(page.playing.s === s);
  assert.equal(log.length, touches);
  document.hidden = true; document.onvisibilitychange();
  page.frame(8000);
  document.hidden = false; document.onvisibilitychange();
  page.frame(8000); tap();
  assert.ok(page.playing.s === s, "the first picture back has no visible time before it");
  page.frame(2); tap();
  assert.ok(page.playing.s !== s);
  assert.deepEqual(page.playing.log.map(row => row[1]), ["d", "u"]);
});

test("Gold climbs after a win, falls after a loss and stays put on an unfinished restart", async () => {
  const keep = new Map(), parent = { shelf: shelfOf(keep) };
  const page = await openPage(new URL("./page.mjs?gold", import.meta.url).href, { parent });
  assert.equal(page.playing.s.level, 1);
  assert.equal(page.playing.s.crew.length, 1);
  page.down(155); page.frame(); arrive(page, 0);
  assert.deepEqual(keep.get("level:takeme"), { at: 2 });
  for (let i = 0; i < 50; i++) page.frame();
  page.down(155); page.frame();
  assert.equal(page.playing.s.level, 2);
  assert.deepEqual(GAMES.takeme.tune(page.playing), { level: 2, shared: 4 });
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

test("the metres of everybody stay above the buttons and the lowest word, one under the other, when the pair fly high over a low moon", async () => {
  const page = await openPage(new URL("./page.mjs?high", import.meta.url).href), word = innerHeight - 80 - 18 - 24;
  page.down(200); page.frame(); const s = page.playing.s; let low = 0;
  for (const y of [3, 9, 16, 21]) {
    Object.assign(s.bodies[0], { x: s.moon, y, vy: 0 }); page.frame();
    const at = page.made.filter(it => it.className === "who" && it.style.display !== "none").map(it => +it.style.transform.match(/,([-\d.]+)px/)[1]);
    assert.equal(at.length, 1 + s.crew.length); assert.ok(at.every(y => y < word), y + " m: " + at); assert.ok(at[1] - at[0] >= 17, y + " m: " + at); low = Math.max(low, ...at);
  }
  assert.ok(low > 0);
});

const BEFORE = ["progress:takeme", { v: 1, tried: ["alone"] }]; // The first time the moon says it without a word (./today.test.mjs).
for (const [from, level] of [[30, 1], [3, 1], [30, 5], [3, 5]]) test("the word for the empty place never lies on the metres while the lone diver flies up from a low moon and it floats away, the next hand at " + from + " m in race " + level, async () => {
  const page = await openPage(new URL("./page.mjs?alone" + from + level, import.meta.url).href, { parent: { shelf: shelfOf(new Map([["level:takeme", { at: level }], BEFORE])) } }), y = it => +it.style.transform.match(/,([-\d.]+)px/)[1];
  page.down(200); page.frame(); const s = page.playing.s, red = s.bodies[0]; let seen = 0, under = 0;
  for (let i = 0; i < 90; i++) {
    s.grip = null; for (const b of s.bodies.slice(1)) if (b.link == null) b.y = from; // Where the next hand comes from.
    Object.assign(red, { x: s.moon, y: altitude(s) + i / 5, vy: 0, link: null }); page.frame(); if (s.over) break;
    const word = page.made.find(it => it.textContent === "Bring a hand!" && it.parent !== null), tags = page.made.filter(it => it.className === "who" && it.style.display !== "none").map(y);
    if (word && word.style.transform) { seen++; under += y(word) > tags[0]; assert.ok(y(word) - Math.max(...tags) >= 30 || Math.min(...tags) - y(word) >= 30, i + ": " + y(word) + " and " + tags); }
  }
  assert.ok(seen > 60, seen + " pictures"); assert.ok(from > 9 ? under > 60 : !under, under + " under");
});

test("in the framed picture of the rival both names stand whole inside its line, one under the other, wherever the moon is", async () => {
  const sides = new Set();
  for (const [innerWidth, innerHeight, seed] of [[300, 500, 5], [360, 580, 5], [390, 784, 1], [430, 932, 2], [300, 500, 3], [844, 390, 4]]) {
    let clock = 0; const page = await openPage(new URL("./page.mjs?framed" + innerWidth + seed, import.meta.url).href, { newcomer: true, innerWidth, innerHeight, search: "?quiet&seed=" + seed, performance: { now: () => clock }, parent: { shelf: shelfOf(new Map()) } });
    const [wide, high] = [33, 7], on = { left: innerWidth * .06 + 5, right: innerWidth * .94 - 5, top: innerHeight * .09 + 5, bottom: innerHeight * .85 - 5 }; let seen = 0; // Half a name, and the line of the frame (kit/lesson.mjs).
    for (let i = 0; i < 900; i++) {
      if (i === 500) page.find("#how").onclick({}); // Until then the lesson looks for the moment of the rival.
      clock += 1000 / 60; for (const it of page.made) if (it.className === "who") Object.assign(it, { offsetWidth: 2 * wide, offsetHeight: 2 * high, half: 0 }); page.frame(); const frame = page.made.find(it => it.className === "frame"); if (!frame || frame.style.display === "none" || frame.dataset.is !== "Your rival") continue;
      const tags = page.made.filter(it => it.className === "who" && it.style.display !== "none").map(it => it.style.transform.match(/\(([-\d.]+)px,([-\d.]+)px/).slice(1).map(Number)); if (!tags.length) continue; assert.equal(tags.length, 2); if (seen++ < 1) continue; // The first picture still measures with the letters of this test.
      for (const [x, y] of tags) assert.ok(x - wide >= on.left && x + wide <= on.right && y - high >= on.top && y + high <= on.bottom, [x, y] + " at " + innerWidth + "x" + innerHeight); assert.ok(tags[1][1] - tags[0][1] >= 17, "on each other: " + tags); sides.add(Math.sign(tags[0][0] - innerWidth / 2));
    }
    assert.ok(seen > 30, "the rival was seen in " + seen + " pictures at " + innerWidth + ", sea " + seed);
  }
  assert.equal(sides.size, 2);
});

test("the metres of the last throw leave the glass when the empty place asks for a hand", async () => {
  const page = await openPage(new URL("./page.mjs?last", import.meta.url).href, { parent: { shelf: shelfOf(new Map([["level:takeme", { at: 1 }], BEFORE])) } }), s = page.playing.s, red = s.bodies[0], says = text => page.made.find(it => it.textContent?.endsWith(text));
  page.down(200); for (let i = 0; i < 300 && !(s.grip?.loaded > 0); i++) page.frame();
  for (let y = 400; y <= 530; y += 10) { page.move(200, y); page.frame(); } for (let i = 0; i < 12; i++) page.frame(); page.up(200, 530); page.frame();
  const metres = says(" m closer"); assert.ok(metres, "the throw was worth nothing"); let gone = false; metres.remove = () => { gone = true; };
  assert.equal(s.grip, null); Object.assign(red, { x: s.moon, y: altitude(s), vy: 0 }); page.frame(); page.frame();
  assert.ok(says("Bring a hand!")); assert.ok(gone, "both stand there");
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
