// The first lesson on a phone, in a real chromium: the frame around the rival, and what a private practice sends.
import test from "node:test";
import assert from "node:assert/strict";
import { glassOf, LESSONS, PICTURES, real } from "./lesson-phone.mjs";

// The names of the game in the framed picture of the rival, from its first moment to its last. A name lies whole inside the frame, its dark rim too, or it lies outside with the rest of the glass. In Double Cross it stands beside its score, and where that lies outside the frame the name is left out (double-cross/page.test.mjs).
const framed = page => page.evaluate(PICTURES => new Promise((done, fail) => {
  const inside = document.querySelector("iframe").contentWindow.document, frame = inside.querySelector(".lesson .frame"), cut = new Set(), names = new Set(), limit = performance.now() + 35000; let seen = 0, drawn = 0;
  // A name that belongs to a score is written by the style sheet, below the middle of it (kit/roles.mjs).
  const box = it => { const b = it.getBoundingClientRect(); if (!it.dataset.who) return b; const a = inside.defaultView.getComputedStyle(it, "::after"), width = parseFloat(a.width), height = parseFloat(a.height), left = b.left + b.width / 2 - width / 2, top = b.top + parseFloat(a.top); return { left, top, width, right: left + width, bottom: top + height }; };
  (function look() {
    const on = frame.checkVisibility() && frame.dataset.is === "Your rival", f = frame.getBoundingClientRect(), line = frame.clientLeft, rim = 2; if (on) seen++;
    if (on) for (const it of inside.querySelectorAll(".who, [data-who]")) {
      const b = box(it); if (!b.width || !it.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const name = it.dataset.who ?? it.textContent; names.add(name);
      const out = b.left - rim > f.right || b.right + rim < f.left || b.top - rim > f.bottom || b.bottom + rim < f.top, whole = b.left - rim >= f.left + line && b.right + rim <= f.right - line && b.top - rim >= f.top + line && b.bottom + rim <= f.bottom - line; if (!out && !whole) cut.add(name);
    }
    if (seen && !on) done({ cut: [...cut], names: [...names], seen }); else if (++drawn > PICTURES && performance.now() > limit) fail(new Error("the rival was never shown")); else requestAnimationFrame(look);
  })();
}), PICTURES);
const rival = async (start, id, width, height, spoil) => { const { page, close } = await start(id, { width, height }, true); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson .frame")); if (spoil) await page.evaluate(spoil); await page.frameLocator("iframe").locator("#how").tap(); const it = await framed(page); await close(); return it; };
for (const id of LESSONS) test(id + " on a phone: the frame around the rival cuts off no name", real, async t => {
  const { start } = await glassOf(t); for (const two of [[[300, 560], [360, 640]], [[390, 844]], [[412, 915]], [[844, 390]]]) await Promise.all(two.map(async ([width, height]) => { const { cut, names, seen } = await rival(start, id, width, height); assert.deepEqual(cut, [], `cut off at ${width}x${height}`); assert.ok(seen > 5, "it was not looked at: " + seen); assert.ok(names.length || id === "doublecross", `no name was seen at ${width}x${height}`); t.diagnostic(`${width}x${height}: ${names.join(", ")}, ${seen} pictures`); }));
});
test("the check on the frame notices a name that its edge cuts off, one beside a score too, and that no name was there", real, async t => {
  const { start } = await glassOf(t), look = (id, width, height, css) => rival(start, id, width, height, `{ const inside = document.querySelector("iframe").contentWindow.document, it = inside.createElement("style"); it.textContent = ${JSON.stringify(css)}; inside.head.append(it); }`);
  assert.deepEqual((await look("unfell", 300, 560, ".who{margin-left:9px}")).cut, ["Violet"]); assert.deepEqual((await look("hitch", 844, 390, "#score [data-who]::after{top:calc(100% + 2px)!important;bottom:auto!important}")).cut, ["You", "Serpent"]);
  assert.deepEqual((await look("unfell", 300, 560, ".who{visibility:hidden}")).names, []);
});
test("on a phone nothing of a first match is sent that began while recording was off, and Restart is told of again", real, async t => {
  const { open } = await glassOf(t), { page, close } = await open("hitch", { width: 390, height: 664 }), sent = []; page.on("request", r => { if (r.url().includes("api/trace")) sent.push(...JSON.parse(r.postData()).events.filter(e => e[1] === "lesson").map(e => e[2].what)); });
  const flip = async () => { await page.tap("#mark"); await page.tap("#off"); await page.tap("#on"); }, touch = () => page.touchscreen.tap(200, 300), flush = () => page.evaluate(() => dispatchEvent(new Event("pagehide")));
  await flip(); await page.waitForTimeout(200); sent.length = 0; await touch(); await page.tap("#mark"); await page.tap("#again"); await touch(); await flip(); await touch(); await page.waitForTimeout(600); await flush(); assert.deepEqual(sent, [], "private practice was sent");
  await page.tap("#mark"); await page.tap("#again"); await page.waitForTimeout(700); await touch(); await page.waitForTimeout(300); await flush(); await page.waitForTimeout(100); assert.deepEqual([sent[0], sent.includes("touch")], ["begin", true]); await close();
});
for (const id of LESSONS) test(id + " on a phone: a private practice is not sent when recording is turned on while the game loads", real, async t => {
  const { slow } = await glassOf(t), { page, sent, early } = await slow(id);
  assert.ok(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.lesson.length > 0)); if (id === "hitch") assert.ok(early, "its match was there already, so nothing was tried");
  await page.tap("#off"); await page.tap("#on"); await page.waitForFunction(() => { const { playing } = document.querySelector("iframe").contentWindow; return playing.s && playing.ready !== false; }); await page.waitForTimeout(700);
  await page.touchscreen.tap(200, 300); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.some(q => q.what === "touch")); await page.waitForTimeout(300); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(100);
  assert.deepEqual(sent, [], "a private practice was sent");
  // Restart begins one in the open, so the wire is not simply dead.
  await page.tap("#mark"); await page.tap("#again"); await page.waitForTimeout(500); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(100); assert.equal(sent[0], "begin");
});
