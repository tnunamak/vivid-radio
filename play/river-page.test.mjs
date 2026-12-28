// The match in the sea in a real browser: real words, a real finger, a real window that changes its height. The sea round it is made up and draws nothing,
// and the test turns its clock by hand, so a minute of listening takes a moment, and pictures come exactly as often as a test wants.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath(), options = { skip: !existsSync(browserAt) && "no browser here", timeout: 240000 };
const three = join(dirname(createRequire(import.meta.url).resolve("three")), "three.module.js"), NAMES = { "/vendor/three-160.module.js": three };
const SEA = `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none}</style><canvas></canvas><script type="module">
import * as THREE from "/vendor/three-160.module.js"; import * as page from "/sea/river-page.js"; import * as sea from "/sea/river.js"; import {CALL} from "/sea/river-call.js"; import {cuesFrom} from "/sea/cues.js"; import {createVisit} from "/play/heart/river/visit.mjs"; import {createThumb} from "/play/heart/river/thumb.mjs";
const song = Array.from({length: 60 * 400}, (_, i) => ({beat: i % 30 === 0, release: i % 1800 >= 1500 && i % 1800 < 1560 ? 1 : 0, level: .5})), canvas = document.querySelector("canvas"), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .05, 220);
const lead = {position: new THREE.Vector3(5, 2, 0), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, 1)}, frame = {t: 0, dt: 1 / 60, lead, camera}, water = {uniforms: {}, glsl: "", cast: {host: 1, growth: 1}};
const match = water.match = {state: "none", ready: null, ends: 0, gone: 0, refused: false, asked: 0, eyes: null, watch(what) { match.eyes = what; return true }, get near() { return match.eyes && match.state === "none" ? .5 : null }, ask({seconds}) { match.asked++; if (match.ready) match.ready.length = Math.max(match.ready.length, match.gone + seconds * 5.2); else { match.state = "ready"; match.gone = 0; match.ready = {from: {x: 5, y: 2, z: frame.t * 3}, way: {x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2}, speed: 5.2, length: seconds * 5.2} } return true }, take() { match.state = "playing" }, give() { match.state = "none"; match.ready = null }};
const part = sea.create({camera, water}), scene = new THREE.Scene(), life = new THREE.Group(); life.userData.life = [{more: []}, {more: []}]; scene.add(life, part.object); let visit = null, real = 0, at = 0, turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const river = page.createRiver({cuesFrom, sound: null, station: () => "", now: () => real, load: async () => ({createVisit: more => visit = createVisit(more)})}); river.built({water, frame}, canvas); const layer = document.querySelector("#river"), line = layer.querySelector(".line"), thumb = createThumb("person", 7);
const box = () => canvas.getBoundingClientRect(), place = (x, y) => page.onPage(x, y, box(), sea.highOf(box().width / box().height)), send = (letter, x, y) => { const [clientX, clientY] = place(x, y); layer.dispatchEvent(new PointerEvent({d: "pointerdown", m: "pointermove", u: "pointerup"}[letter], {clientX, clientY, pointerId: 77, isPrimary: true, bubbles: true})) };
const seen = globalThis.seen = {read: 0, flown: 0, over: []}, hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
// So many seconds at so many pictures a second. The sea takes four steps of a sixtieth in one at most, as it does for listeners (world-clock.js).
globalThis.run = async (seconds, {pictures = 60, plays = false, until = ""} = {}) => {
  const long = 1 / pictures, steps = Math.max(1, Math.min(4, Math.round(60 * long)));
  for (let i = 0; i < seconds * pictures; i++) {
    real += long; at += long; frame.t += steps / 60; if (match.ready) match.ends = frame.t + (match.ready.length - match.gone) / 5.2; frame.music = song[Math.floor(at * 60) % song.length];
    camera.position.set(5, 2.6, frame.t * 3 - 9); camera.quaternion.copy(turn); camera.fov = 50; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); lead.position.set(5, 2, frame.t * 3); lead.velocity.set(0, 0, 3); lead.forward.set(0, 0, 1);
    river.hear("song", song, at, true); for (let j = 0; j < steps; j++) part.step(frame); part.draw(); river.picture(true); if (i % 30 === 0) await new Promise(done => setTimeout(done));
    const {phase} = river.view, call = water.river?.call; if (phase === "ready" || phase === "asking") if (!line.hidden && getComputedStyle(line).visibility === "visible" && line.textContent) seen.read += long;
    if (plays && phase === "playing") { const m = {s: visit.match.s, send}; thumb.look(m, 1 / 60); thumb.step(m); thumb.step({send, s: Object.create(m.s, {tick: {value: m.s.tick + 1}})})
      const numbers = [...layer.querySelectorAll(".score")].map(n => n.getBoundingClientRect()); for (const n of layer.querySelectorAll(".fly")) if (+n.style.opacity > .05) { seen.flown++; const mine = n.getBoundingClientRect(); if (numbers.some(it => hits(mine, it))) seen.over.push(n.textContent + " at " + real.toFixed(2)) } }
    if (until === "heart" && call?.can || until && until === phase) break
  }
  const call = water.river?.call; return {real, phase: river.view.phase, heart: call?.shown ? place(call.x, call.y) : null, asked: match.asked, down: visit?.match?.s.finger.down ?? null}
}; globalThis.numbers = {...CALL, PICTURES: page.PICTURES, COUNTED: page.COUNTED}; globalThis.there = true</script>`;

async function visit(t, width, height) {
  const browser = await chromium.launch({ executablePath: browserAt }); t.after(() => browser.close());
  return async (wide = width, high = height) => {
    const context = await browser.newContext({ viewport: { width: wide, height: high }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = []; page.on("pageerror", e => wrong.push(e.message)); page.setDefaultTimeout(60000);
    await page.route("**/*", route => {
      const { pathname } = new URL(route.request().url()); if (pathname === "/") return route.fulfill({ contentType: "text/html", body: SEA }); if (route.request().method() !== "GET") return route.fulfill({ status: 204, body: "" });
      const file = NAMES[pathname] ?? (pathname.startsWith("/play/") ? pathname.slice(1) : "public" + pathname); return existsSync(file) ? route.fulfill({ contentType: "text/javascript", body: readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
    });
    await page.goto("http://localhost/"); await page.waitForFunction(() => globalThis.there); const cdp = await context.newCDPSession(page);
    return { page, wrong, run: (seconds, more) => page.evaluate(([seconds, more]) => run(seconds, more), [seconds, more]), touch: (type, ...at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.length ? [{ x: at[0], y: at[1], id: 1 }] : [] }), close: () => context.close() };
  };
}

test("the heart comes by the listener's own seconds, however few pictures there are, and below twenty a second it does not come", options, async t => {
  const open = await visit(t, 390, 664);
  for (const pictures of [60, 20]) { const s = await open(), { first } = await s.page.evaluate(() => numbers), came = await s.run(200, { pictures, until: "heart" }); assert.ok(came.heart && came.real >= first && came.real < first + 5, `at ${pictures} pictures a second after ${came.real} s`); assert.deepEqual(s.wrong, []); await s.close(); }
  const s = await open(), slow = await s.run(200, { pictures: 12, until: "heart" }); assert.equal(slow.heart, null); assert.equal(slow.asked, 0, "the sea is not even asked for water"); assert.ok((await s.run(20, { until: "heart" })).heart, "but once the pictures are quick again it comes"); assert.deepEqual(s.wrong, []);
});
test("the first way in lasts until the line about the recording has stood for three seconds, and the finger stays on the heart while the browser's bar comes or goes", options, async t => {
  const open = await visit(t, 412, 780);
  for (const high of [848, 712]) {
    const s = await open(), { heart } = await s.run(200, { until: "heart" }); await s.touch("touchStart", ...heart); await s.page.waitForFunction(() => document.body.classList.contains("atDoor"));
    await s.run(1); await s.page.setViewportSize({ width: 412, height: high }); await s.page.waitForFunction(high => innerHeight === high, high); const { phase } = await s.run(6, { until: "playing" }), { read } = await s.page.evaluate(() => seen);
    assert.equal(phase, "playing", "no second touch is needed"); assert.equal((await s.run(.1)).down, true, "the finger is still on the heart"); assert.ok(read >= 2.95 && read < 5, `the line stood ${read} s`); assert.deepEqual(s.wrong, []); await s.close();
  }
});
test("points rise beside the numbers and never lie on one, on a narrow phone and on a wide one", options, async t => {
  const open = await visit(t); await Promise.all([[300, 640], [360, 640], [412, 860]].map(async ([wide, high]) => {
    const s = await open(wide, high), { heart } = await s.run(200, { until: "heart" }); await s.touch("touchStart", ...heart); await s.run(6, { until: "playing" }); await s.touch("touchEnd"); await s.run(60, { plays: true });
    const { flown, over } = await s.page.evaluate(() => seen); assert.ok(flown > 200, `${flown} pictures with points at ${wide}`); assert.deepEqual(over.slice(0, 5), [], `${over.length} of ${flown} at ${wide}x${high}`); assert.deepEqual(s.wrong, []); await s.close();
  }));
});
test("keys find a button on the heart and play with it, and a mouse sees that the heart can be taken", options, async t => {
  const open = await visit(t, 900, 700), s = await open(), { page } = s, cursor = () => page.evaluate(() => document.querySelector("canvas").style.cursor);
  assert.equal(await page.getByRole("button", { name: "Take the beating heart and play" }).count(), 0, "nothing to find before the heart is there"); await s.run(200, { until: "heart" }); const { heart } = await s.run(.5), button = page.getByRole("button", { name: "Take the beating heart and play" });
  await page.mouse.move(heart[0] + 150, heart[1]); await s.run(.05); assert.equal(await cursor(), ""); await page.mouse.move(...heart); await s.run(.05); assert.equal(await cursor(), "pointer", "the button lies over the heart and takes no touch from it");
  const at = await button.boundingBox(); assert.ok(Math.hypot(at.x + at.width / 2 - heart[0], at.y + at.height / 2 - heart[1]) < 12); await page.keyboard.press("Tab"); assert.equal(await page.evaluate(() => document.activeElement.id), "riverTake"); assert.equal(await button.evaluate(b => getComputedStyle(b).opacity), "1", "whoever comes by keys sees where they are");
  await page.keyboard.press("Enter"); assert.equal((await s.run(.1)).phase, "asking"); assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "To the sea"); assert.equal(await button.count(), 0); assert.equal(await cursor(), ""); await page.keyboard.press("Enter"); assert.equal((await s.run(.1)).phase, "off", "and out again"); assert.deepEqual(s.wrong, []); await s.close();
});
test("during a match nothing of the radio stands over the sea and no key reaches it, also where there are no openings to games", options, async t => {
  const open = await visit(t, 390, 844), s = await open(), { page } = s;
  await page.evaluate(() => { const radio = document.createElement("div"); radio.innerHTML = '<section class="welcome"><button>Listen</button></section><div class="shell"><h2>A song</h2><button>Play</button></div><div id="rising">.</div>'; document.body.prepend(radio); const sheet = document.createElement("style"); sheet.textContent = ":root{--lift:40px}#abyss{position:fixed;top:calc(-1 * var(--lift))}"; document.head.prepend(sheet); const sea = document.createElement("div"); sea.id = "abyss"; document.body.prepend(sea); });
  const glides = () => page.evaluate(() => getComputedStyle(document.querySelector("#abyss")).transitionDuration);
  const seen = () => page.evaluate(() => [...[".welcome", ".shell", "#rising"].map(name => getComputedStyle(document.querySelector(name)).visibility), getComputedStyle(document.body).getPropertyValue("--lift")]), reached = async () => { const names = []; for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); names.push(await page.evaluate(() => document.activeElement.textContent || document.activeElement.tagName)); } return names; };
  assert.deepEqual(await seen(), ["visible", "visible", "visible", "40px"]); assert.equal(await glides(), "0s", "the radio hides and shows itself as ever"); assert.ok((await reached()).includes("Play"));
  const { heart } = await s.run(200, { until: "heart" }); await s.touch("touchStart", ...heart); await s.page.waitForFunction(() => document.body.classList.contains("atDoor")); await s.run(1);
  assert.deepEqual(await seen(), ["hidden", "hidden", "hidden", "0px"]); assert.equal(await glides(), "0.9s"); await page.emulateMedia({ reducedMotion: "reduce" }); assert.equal(await glides(), "0s", "less motion"); await page.emulateMedia({ reducedMotion: "no-preference" }); const names = await reached(); assert.ok(names.includes("×") && !names.includes("Play") && !names.includes("Listen"), names.join());
  await s.touch("touchEnd"); await page.getByRole("button", { name: "To the sea" }).click(); await page.waitForFunction(() => !document.body.classList.contains("atDoor")); assert.deepEqual(await seen(), ["visible", "visible", "visible", "40px"], "and the radio is back"); assert.equal(await glides(), "0.9s", "and home"); await page.waitForFunction(() => getComputedStyle(document.querySelector("#abyss")).transitionDuration === "0s"); assert.deepEqual(s.wrong, []); await s.close();
});
