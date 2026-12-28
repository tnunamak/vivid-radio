// The last pieces of a visit are the ones worth most and the easiest to lose. A real browser
// with real touches is closed, cut off, crashed and told to be quiet, and the site is asked
// what it holds.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { get } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./games/index.mjs";
import { replay } from "./kit/session.mjs";
import { tapeOf, visits } from "./kit/tape.mjs";
import { stamp } from "./rules.mjs";
import { createLab } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath(), wait = ms => new Promise(r => setTimeout(r, ms));
test("a visit reaches the site however it ends", { skip: !existsSync(browserAt) && "no browser here", concurrency: 3 }, async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-close-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }), url = "http://127.0.0.1:" + lab.address().port + "/", games = Object.fromEntries((await load()).map(g => [g.id, g]));
  t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const kept = async () => visits((await readFile(join(data, "trace.jsonl"), "utf8").catch(() => "")).split("\n").filter(Boolean).map(line => JSON.parse(line)));
  const until = async (ask, why) => { for (const end = Date.now() + 9000; Date.now() < end; await wait(80)) { const answer = await ask(); if (answer) return answer; } assert.fail(why); };
  const visit = async (page, more = "") => { await page.goto(url + "early.html" + more); await page.waitForFunction(() => globalThis.lab); };
  const phone = async () => { const context = await browser.newContext({ viewport: { width: 412, height: 785 }, hasTouch: true, isMobile: true }), page = await context.newPage(); await visit(page); return { context, page }; };
  const play = async ({ context, page }, game, ms = 1500) => {
    await page.tap('[data-game="' + game + '"]'); await page.tap("#title"); const hand = await context.newCDPSession(page), touch = (type, x, y) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    for (const end = Date.now() + ms; Date.now() < end;) { await touch("touchStart", 200, 500); for (let k = 1; k < 5; k++) await touch("touchMove", 200 + k * 9, 500 - k * 12); await touch("touchEnd"); await wait(40); }
    return page.evaluate(() => ({ visit: lab.recorder.visit, tick: lab.desk.match.s.tick }));
  };
  const proven = (run, tick) => { const tape = tapeOf(run); assert.ok(tape.whole && tape.log.length > 10 && tape.check.ticks >= tick, "it stops at " + tape.check?.ticks + " and the match had reached " + tick); assert.equal(replay(games[run.game], { ...tape, ticks: tape.check.ticks }).record().mark, tape.check.mark); };
  await t.test("closed in the middle of a run", async () => {
    for (const [game, leave] of [["leap", q => q.page.close()], ["root", q => q.page.goto("about:blank")]]) {
      const q = await phone(), was = await play(q, game); await leave(q);
      const visit = await until(async () => (await kept()).find(v => v.visit === was.visit && v.events.some(e => e.kind === "hidden" || e.kind === "pause")), "the end of the visit never came"); proven(visit.runs[0], was.tick);
      assert.equal(visit.events.find(e => e.kind === "rules").name, stamp()); const { w, lens, touch } = visit.events.find(e => e.kind === "visit"); assert.deepEqual([w, typeof lens, touch], [412, "boolean", true]); await q.context.close();
    }
  });
  await t.test("another app comes to the front, then the page is picked up again", async () => {
    // This browser never hides a page by itself, so the page is told what a phone would tell it.
    const q = await phone(), was = await play(q, "leap"), hide = hidden => q.page.evaluate(h => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, hidden);
    await hide(true); proven((await until(async () => (await kept()).find(v => v.visit === was.visit && v.events.some(e => e.kind === "hidden")), "nothing came when the phone was locked")).runs[0], was.tick);
    await hide(false); await q.page.tap("#pause .again"); await until(async () => (await kept()).find(v => v.visit === was.visit && v.events.some(e => e.kind === "resume")), "it did not go on"); await q.context.close();
  });
  await t.test("no signal, then a new visit", async () => {
    const q = await phone(); await q.page.evaluate(() => { globalThis.fetch = () => Promise.reject(new TypeError("no signal")); navigator.sendBeacon = () => false; }); const was = await play(q, "leap"); await q.page.close(); await wait(300); assert.equal((await kept()).some(v => v.visit === was.visit), false);
    q.page = await q.context.newPage(); await visit(q.page); proven((await until(async () => (await kept()).find(v => v.visit === was.visit && v.runs.length), "the lost visit never came")).runs[0], was.tick);
    await until(async () => await q.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("lab:trace:")).length) === 0, "what was sent is still on the phone"); await q.context.close();
  });
  await t.test("the page dies without a word", async () => {
    const q = await phone(), was = await play(q, "leap", 6500), hand = await q.context.newCDPSession(q.page); hand.send("Page.crash").catch(() => {}); await wait(500);
    const next = await q.context.newPage(); await visit(next); proven((await until(async () => (await kept()).find(v => v.visit === was.visit && v.runs[0]?.checks.length), "nothing of it was kept")).runs[0], was.tick - 6 * 120); await q.context.close();
  });
  await t.test("told to be quiet", async () => {
    const q = await phone(), sent = []; await q.page.waitForTimeout(300); assert.match(await q.page.textContent("#record"), /recorded without names/); await q.page.tap("#record button"); assert.match(await q.page.textContent("#record"), /no plays are recorded/);
    q.page.on("request", r => r.method() === "POST" && sent.push(r.url())); await play(q, "leap"); await q.page.tap("#leave"); await q.page.tap("#pause .restart"); await q.page.evaluate(() => lab.desk.match.s.end("Test")); await q.page.waitForSelector("#over:not([hidden])"); await q.page.tap("[data-feel=fine]");
    await visit(q.page, "?again"); await play(q, "leap", 5500); await q.page.evaluate(() => lab.recorder.away(true)); await wait(300); assert.deepEqual(sent, []);
    assert.deepEqual(await q.page.evaluate(() => [Object.keys(localStorage).filter(k => k.startsWith("lab:trace:")).length, JSON.parse(localStorage.getItem("lab:phone"))]), [0, null]); await q.context.close();
  });
  await t.test("a match can be watched here, and only here", async () => {
    const q = await phone(); await play(q, "leap"); await q.page.close(); await wait(500); const page = await q.context.newPage(), wrong = [], sent = []; page.on("pageerror", e => wrong.push(e.message)); page.on("request", r => r.method() === "POST" && !/late/.test(r.url()) && sent.push(r.url())); await visit(page, "?watch#watch");
    await page.waitForSelector("#watch nav button:not(:disabled)"); await page.click("#watch nav button:not(:disabled)"); await page.waitForFunction(() => lab.viewer?.show?.match.s.tick > 20); assert.equal(await page.evaluate(() => lab.viewer.show.exact), true);
    await page.click("#watch .moments button:last-child"); await page.evaluate(() => { lab.viewer.seek(10); }); assert.ok(await page.evaluate(() => lab.viewer.show.match.s.tick) < 60); if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "watch.png") }); assert.deepEqual([wrong, sent], [[], []]); await q.context.close();
    const at = (path, host) => new Promise((done, fail) => get({ port: lab.address().port, host: "127.0.0.1", path, headers: { host } }, r => { r.resume(); done(r.statusCode); }).on("error", fail)); assert.deepEqual([await at("/api/trace", "127.0.0.1"), await at("/api/trace", "lab.example"), await at("/at/" + stamp() + "/kit/run.mjs", "localhost:1"), await at("/at/..%2f..%2f/kit/run.mjs", "localhost")], [200, 404, 200, 404]);
  });
  await t.test("a site that refuses or breaks is never noticed in the game", async () => {
    const q = await phone(), wrong = []; q.page.on("pageerror", e => wrong.push(e.message)); await q.context.route("**/kit/recorder.mjs", route => route.fulfill({ status: 500 })); await q.context.route("**/api/**", route => route.fulfill({ status: 503 })); await visit(q.page, "?again");
    assert.equal(await q.page.evaluate(() => lab.recorder), null); await q.page.tap('[data-game="leap"]'); await q.page.tap("#title"); await q.page.evaluate(() => lab.desk.match.s.end("Test")); await q.page.waitForSelector("#over:not([hidden])"); assert.deepEqual(wrong, []); await q.context.close();
  });
});
