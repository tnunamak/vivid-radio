// The first lesson on a phone, in a real chromium: its words, the hand and the button, and the sign that stops the game.
import test from "node:test";
import assert from "node:assert/strict";
import { glassOf, LESSONS, PICTURES, real } from "./lesson-phone.mjs";

for (const id of LESSONS) test(id + " on a phone: the sign that stops the game covers nothing of the lesson, and a stopped lesson stands still", real, async t => {
  const { covered, now, open } = await glassOf(t);
  for (const viewport of [{ width: 390, height: 664 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    const { page, close } = await open(id, viewport), { found, all } = await covered(page, 2500); assert.deepEqual(found, [], "under the sign at " + viewport.width); assert.ok(all.includes(".lesson b") && all.includes(".lesson .hand-palm") && all.includes("#how"), "it was not looked at: " + all);
    const how = page.frameLocator("iframe").locator("#how"); const size = await how.boundingBox(), sign = await how.locator("svg").boundingBox(); assert.ok(size.width >= 44 && size.height >= 44, `too small for a finger at ${viewport.width}: ` + [size.width, size.height]); assert.ok(sign.width > 15 && sign.x > size.x + 30 && sign.x + sign.width <= size.x + size.width && Math.abs(sign.y + sign.height / 2 - size.y - size.height / 2) < 2, "the arrows do not stand beside the word");
    if (viewport.width !== 390) { await close(); continue; }
    await page.tap("#mark"); await page.waitForTimeout(150); const was = await now(page); await page.waitForTimeout(1200); assert.deepEqual(await now(page), was, "the lesson went on while it was stopped");
    await page.tap("#on"); await page.waitForFunction(({ time, drawn }) => { const view = document.querySelector("iframe").contentWindow; return view.performance.now() > time + 300 && view.document.querySelector(".lesson").innerHTML !== drawn; }, was);
    // Skip is one touch away. Afterwards the move is shown again from the sheet, and that is no part of the match.
    assert.equal(await how.textContent(), "Skip"); assert.equal(await page.frameLocator("iframe").getByRole("button", { name: /^Skip practice/ }).count(), 1);
    await how.tap(); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.at(-1).what === "skip"); assert.equal(await how.isVisible(), false);
    await page.tap("#mark"); await page.tap(".more:text-is('Show me the move')"); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.lesson.at(-1).what === "hand"); assert.equal(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.log.length), 0); await close();
  }
});
// All that a small phone shows of the lesson, from the goal to the hand, and after the practice how the rival scores: do two of its words lie on each other, or one on the button?
const crowd = (page, late = false) => page.evaluate(([late, PICTURES]) => new Promise((done, fail) => {
  const view = document.querySelector("iframe").contentWindow, inside = view.document, found = new Set(), all = new Set(), limit = performance.now() + 35000; let since = 0, drawn = 0;
  (function look() {
    const seen = []; for (const it of inside.querySelectorAll(".lesson b, .lesson i, .who, #how")) { const text = it.textContent, b = it.getBoundingClientRect(); if (text && b.width && it.checkVisibility({ opacityProperty: true })) { seen.push({ text, b }); all.add(text); if (it.matches(".lesson i")) all.add("sign: " + text); } }
    seen.forEach((p, i) => seen.slice(0, i).forEach(q => { if (Math.min(p.b.right, q.b.right) - Math.max(p.b.left, q.b.left) > 3 && Math.min(p.b.bottom, q.b.bottom) - Math.max(p.b.top, q.b.top) > 3) found.add(q.text + " / " + p.text); }));
    const frame = inside.querySelector(".lesson .frame"), hand = inside.querySelector(".lesson>div"); if (!since && (late ? frame.checkVisibility() && frame.dataset.is === "Your rival" : hand && hand.style.display !== "none")) since = performance.now();
    if (since && performance.now() > since + 900) done({ found: [...found], all: [...all] }); else if (++drawn > PICTURES && performance.now() > limit) fail(new Error("it never came so far: " + [...all])); else requestAnimationFrame(look);
  })();
}), [late, PICTURES]);
const NARROW = [[300, 533], [320, 460], [360, 640], [430, 800]];
for (const id of LESSONS) test(id + " on a phone: no word of the lesson lies on another or on the button, however small the glass", real, async t => {
  const { start } = await glassOf(t); for (const two of [NARROW.slice(0, 2), NARROW.slice(2)]) await Promise.all(two.map(async ([width, height]) => { // Four at once are too slow where a computer draws without a graphics chip.
    const { page, close } = await start(id, { width, height }, true); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson"));
    const first = await crowd(page); assert.deepEqual(first.found, [], `the lesson at ${width}x${height}`); assert.ok(first.all.includes("Skip") && first.all.length > 1, "it was not looked at: " + first.all);
    if (width >= 360 && id !== "unfell") assert.ok(first.all.includes("sign: You"), "nothing says which one is you, at " + width); // On a tiny glass there may be no room for it, and Unfell has nobody to name.
    await page.frameLocator("iframe").locator("#how").tap(); const then = await crowd(page, true); assert.deepEqual(then.found, [], `how the rival scores at ${width}x${height}`); await close();
  }));
});
test("the check on crowded words notices a command that lies on the button", real, async t => {
  const { start } = await glassOf(t), { page, close } = await start("hitch", { width: 390, height: 664 }); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector(".lesson"));
  await page.evaluate(() => { const inside = document.querySelector("iframe").contentWindow.document, { left, top } = inside.querySelector("#how").getBoundingClientRect(), it = inside.createElement("style"); it.textContent = `.lesson b{left:${left}px!important;top:${top}px!important;transform:none!important}`; inside.head.append(it); }); assert.ok((await crowd(page)).found.some(q => /(^|\/ )Skip($| \/)/.test(q))); await close();
});
test("the check on the phone notices a command in that corner, and a lesson that only looks stopped", real, async t => {
  const { covered, now, open } = await glassOf(t), { page, close } = await open("hitch", { width: 390, height: 664 }); await page.evaluate(() => { const view = document.querySelector("iframe").contentWindow; const it = view.document.createElement("style"); it.textContent = ".lesson b{left:0!important;top:94%!important;transform:none!important}"; view.document.head.append(it); view.still.stop = () => {}; });
  assert.deepEqual((await covered(page, 300)).found, [".lesson b"]); const was = await now(page); await page.tap("#mark"); await page.waitForTimeout(600); assert.notDeepEqual(await now(page), was); await close();
});

// A finger that holds a button for a moment, close to each edge of it. What is under it when it leaves the glass gets the click. The clicks are only counted, so that one page is enough for all.
async function rims(page, frame, buttons) {
  const line = await page.context().newCDPSession(page), missed = []; await frame.evaluate(() => { globalThis.clicks = []; addEventListener("click", e => { clicks.push(e.target); e.preventDefault(); e.stopImmediatePropagation(); }, true); });
  for (const button of buttons) { const it = frame.locator(button).first(), { x, y, width, height } = await it.boundingBox();
    for (const [side, at] of Object.entries({ left: [x + 2, y + height / 2], right: [x + width - 2, y + height / 2], top: [x + width / 2, y + 2], bottom: [x + width / 2, y + height - 2] })) {
      await line.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] }); await page.waitForTimeout(100); await line.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(300);
      if (!await it.evaluate(it => { const hit = clicks.length === 1 && it.contains(clicks[0]); clicks.length = 0; return hit; })) missed.push(button + " " + side);
    } }
  return missed;
}
const inside = page => page.frames().find(q => q !== page.mainFrame());
test("a finger that holds Skip 2 px inside any edge of it presses it, in every game", real, async t => {
  const { start } = await glassOf(t), missed = {}; await Promise.all(LESSONS.map(async id => { const { page, close } = await start(id, { width: 390, height: 664 }); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector("#how")?.textContent === "Skip"); const all = await rims(page, inside(page), ["#how"]); if (all.length) missed[id] = all; await close(); })); assert.deepEqual(missed, {});
});
test("hitch: a finger that holds the rim of Skip skips the practice, and the other buttons of the page keep their rims, too", real, async t => {
  const { start } = await glassOf(t), { page, close } = await start("hitch", { width: 390, height: 664 }), how = page.frameLocator("iframe").locator("#how"), what = () => page.evaluate(() => document.querySelector("iframe").contentWindow.playing.lesson.at(-1)?.what); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.document.querySelector("#how")?.textContent === "Skip");
  const { x, y, width, height } = await how.boundingBox(), line = await page.context().newCDPSession(page); await line.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x + width / 2, y: y + height - 3 }] }); await page.waitForTimeout(100); await line.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(300); assert.equal(await what(), "skip");
  const at = new URL(page.url()).origin; await page.goto(at + "/next/hitch/index.html"); await page.waitForFunction(() => document.querySelector("#restart").checkVisibility()); assert.deepEqual(await rims(page, page.mainFrame(), ["#restart", "#sound"]), []); await close();
});
