// Whoever stops a game finds it exactly as they left it: the same tick, no throw by a finger that was
// still down, no jump as it goes on, and a recording that plays again to the same end.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GAMES, rulesOf } from "./next/games.mjs";
import { createLab } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
const now = page => page.evaluate(() => { const { s, log } = globalThis.playing; return { tick: s.tick, rows: log.length, time: performance.now(), loud: heard.map(it => it.state) }; });
// While it stands, everything that could wake it is tried. Then nothing may have moved.
async function stands(page) {
  await page.evaluate(() => still.stop()); await page.waitForTimeout(150); const was = await now(page);
  await page.evaluate(() => {
    const at = { pointerId: 9, isPrimary: true, bubbles: true, clientX: 200, clientY: 300 }, it = document.querySelector("canvas");
    for (const kind of ["pointerdown", "pointermove", "pointerup"]) it.dispatchEvent(new PointerEvent(kind, at));
    dispatchEvent(new Event("resize")); document.dispatchEvent(new Event("visibilitychange")); dispatchEvent(new Event("focus")); for (const it of heard) it.resume();
  });
  await page.waitForTimeout(500); assert.deepEqual(await now(page), was); assert.ok(!was.loud.includes("running"), "the sound went on"); return was;
}
test("every game truly stops, goes on without a jump, and its recording stays the same match", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-still-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  // These phones have learnt every game. lesson.test.mjs stops a first match.
  await context.addInitScript(ids => { for (const id of ids) localStorage.setItem("lab:learnt:" + id, "1"); }, Object.keys(GAMES));
  await context.addInitScript(() => { globalThis.heard = []; const Voice = globalThis.AudioContext; globalThis.AudioContext = class extends Voice { constructor(...a) { super(...a); heard.push(this); } }; });
  async function open(id) {
    const page = await context.newPage(), hand = await context.newCDPSession(page); page.setDefaultTimeout(20000);
    const touch = (type, x, y) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await page.goto("http://127.0.0.1:" + lab.address().port + "/next/" + GAMES[id].folder + "/index.html?seed=5"); await page.waitForFunction(() => globalThis.playing?.s && globalThis.playing.ready !== false);
    // One stroke to begin, for some games wait for it, and then a finger that stays down.
    const stroke = async () => { await touch("touchStart", 195, 450); await page.waitForTimeout(120); await touch("touchMove", 230, 380); await page.waitForTimeout(120); };
    await stroke(); await touch("touchEnd"); await page.waitForTimeout(500); await stroke(); await page.waitForFunction(() => globalThis.playing.s.tick > 20);
    return { page, touch, stroke };
  }
  for (const id of Object.keys(GAMES)) await t.test(GAMES[id].name, async () => {
    const { page, touch, stroke } = await open(id), sang = (await now(page)).loud, was = await stands(page); await touch("touchEnd");
    const [ran, real] = await page.evaluate(() => new Promise(done => { const { s } = globalThis.playing, tick = s.tick, at = performance.now(); still.go(); setTimeout(() => done([s.tick - tick, performance.now() - at]), 100); }));
    assert.ok(ran <= real * .12 + 30, "it jumped " + ran + " ticks in " + Math.round(real) + " ms");
    await stroke(); await touch("touchEnd"); await page.waitForFunction(tick => globalThis.playing.s.tick > tick + 60, was.tick);
    if (sang.includes("running")) assert.ok((await now(page)).loud.includes("running"), "the sound did not come back");
    const own = await page.evaluate(async id => {
      const [{ GAMES, look }, { mark }] = await Promise.all([import("/next/games.mjs"), import("/kit/session.mjs")]), { s, log, level } = globalThis.playing;
      return { seed: s.seed ?? 5, tune: GAMES[id].tune({ s, level }), log: log.slice(), ticks: s.tick, mark: mark(look(s)) };
    }, id);
    const log = GAMES[id].own ? own.log.map(GAMES[id].own).filter(Boolean) : own.log, last = log.filter(([tick]) => tick <= was.tick + 2).at(-1);
    assert.ok(!["d", "m"].includes(last[1]), "the finger is still down: " + last);
    const again = (await rulesOf(id)).replay(null, { ...own, log });
    assert.equal(again.record().mark, own.mark, "the recording is another match"); await page.close();
  });
  // After Resume: a breath over the still picture, or until a finger is down, and that touch counts.
  for (const id of Object.keys(GAMES)) await t.test(GAMES[id].name + " takes a breath, loses no touch, and begins again with one", async () => {
    const { page, touch } = await open(id), tick = () => page.evaluate(() => globalThis.playing.s.tick), stopped = () => page.evaluate(() => still.stopped);
    // It was held by a finger, so it waits for one however long that takes.
    await page.evaluate(() => still.stop()); await touch("touchEnd"); assert.ok(await page.evaluate(() => still.held)); let was = await now(page);
    await page.evaluate(() => still.go(500)); await page.waitForTimeout(900); assert.ok(await stopped(), "it did not wait for the finger"); assert.equal(await tick(), was.tick);
    // No word of the game may ask to let go while the finger is asked for.
    const words = () => page.evaluate(() => { const say = document.querySelector("#say"); return say ? getComputedStyle(say).visibility : "none"; }); if (id === "secondsplash") assert.equal(await words(), "hidden", "the game still talks to the finger");
    await touch("touchStart", 180, 440); assert.equal(await stopped(), false); if (id === "secondsplash") assert.equal(await words(), "visible"); await page.waitForFunction(tick => globalThis.playing.s.tick > tick, was.tick);
    const row = await page.evaluate(({ rows }) => globalThis.playing.log.slice(rows).map(row => row.filter(it => typeof it === "string")[0]), was); assert.equal(row[0], "d", "the touch was lost"); await touch("touchEnd"); await page.waitForTimeout(100);
    // Nobody held it: it stands for half a second and then goes on alone.
    const [soon, late] = await page.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); still.stop(); still.go(500); await wait(250); const soon = still.stopped; await wait(600); return [soon, still.stopped]; }); assert.deepEqual([soon, late], [true, false]);
    await page.evaluate(() => { const { s } = globalThis.playing; globalThis.old = s; s.winner = 1; s.over = true; if (s.phase) s.phase = "over"; }); await page.waitForTimeout(2200);
    // An end is over when it was seen, and a slow machine shows few pictures in that time.
    await page.evaluate(async () => { for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame); });
    await page.touchscreen.tap(195, 420); await page.waitForTimeout(100); assert.ok(await page.evaluate(() => globalThis.playing.s !== globalThis.old), "one touch did not begin the next match"); await page.close();
  });
  await t.test("the check notices a game that only looks stopped", async () => {
    const { page } = await open("secondsplash"); await page.evaluate(() => { still.stop = () => {}; }); await assert.rejects(stands(page)); await page.close();
  });
});
