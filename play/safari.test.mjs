// The same games in the engine of every iPhone. A match must end the same there, a visit must
// arrive however it is left, and nothing the page uses may be missing.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./games/index.mjs";
import { replay } from "./kit/session.mjs";
import { tapeOf, visits } from "./kit/tape.mjs";
import { createLab } from "./serve.mjs";

const { webkit, devices } = createRequire(import.meta.url)("playwright-core"), games = await load(), wait = ms => new Promise(r => setTimeout(r, ms));
test("every game in the engine of the iPhone", { skip: !existsSync(webkit.executablePath()) && "no webkit here", concurrency: 3 }, async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-safari-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await webkit.launch(), url = "http://127.0.0.1:" + lab.address().port + "/", { defaultBrowserType: _, ...phone } = devices["iPhone 14"];
  t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const kept = async kind => (await readFile(join(data, kind + ".jsonl"), "utf8").catch(() => "")).split("\n").filter(Boolean).map(line => JSON.parse(line));
  const until = async (ask, why) => { for (const end = Date.now() + 15000; Date.now() < end; await wait(100)) { const answer = await ask(); if (answer) return answer; } assert.fail(why); };
  await t.test("every demo ends the same there as with no browser", async () => {
    const page = await browser.newPage(); await page.goto(url + "early.html");
    for (const game of games) {
      const demo = JSON.parse(await readFile(new URL("demos/" + game.id + ".json", import.meta.url), "utf8"));
      const there = await page.evaluate(async ([id, demo]) => { const { load } = await import("/games/index.mjs"), { replay } = await import("/kit/session.mjs"), [game] = await load([id]); return replay(game, demo).record().mark; }, [game.id, demo]);
      assert.equal(there, replay(game, demo).record().mark, game.name);
    }
    t.diagnostic("webgl2: " + await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))); await page.close();
  });
  // A busy machine draws a few pictures in this time, and each moves a game ten steps at most: go on until it was played.
  const more = async (page, end) => { const { playing, tick } = await page.evaluate(() => ({ playing: lab.desk.screen === "play", tick: lab.desk.match?.session.s.tick })); return playing && (Date.now() < end || tick <= 60 && Date.now() < end + 20000); };
  const swipe = async (page, ms) => { for (let n = 0, end = Date.now() + ms; await more(page, end); n++) { const x = 70 + n * 97 % 240, y = 260 + n * 61 % 300, way = n % 2 ? 1 : -1; await page.mouse.move(x, y); await page.mouse.down(); for (let k = 1; k < 5; k++) await page.mouse.move(x + k * 14 * way, y - k * 16); await page.mouse.up(); await wait(40); } };
  await Promise.all(games.map(game => t.test(game.name, async () => {
    const context = await browser.newContext(phone), page = await context.newPage(), wrong = []; page.setDefaultTimeout(30000); page.on("pageerror", e => wrong.push(e.message)); page.on("response", r => r.status() >= 400 && wrong.push(r.status() + " " + r.url()));
    await page.goto(url + "early.html"); await page.tap('[data-game="' + game.id + '"]');
    if (game.space) { const ready = await page.waitForFunction(() => /Tap to play|Try again/.exec(document.querySelector("#title em").textContent)?.[0] || /cannot do that/.exec(document.querySelector("#title small").textContent)?.[0]).then(q => q.jsonValue()); assert.equal(ready, "Tap to play"); }
    await page.tap("#title"); assert.equal(await page.evaluate(() => lab.desk.screen), "play"); await swipe(page, 3500);
    const { visit, tape } = await page.evaluate(() => ({ visit: lab.recorder.visit, tape: lab.desk.last ?? lab.desk.match.session.record() })); assert.equal(replay(game, tape).record().mark, tape.mark, "the page and the rules played different games");
    // Left as a person leaves it: the page simply goes. Pieces also come during play, so only
    // one that reaches the moment of leaving shows that the last of it was sent.
    let left = null; assert.ok(tape.ticks > 60, "it hardly played: " + tape.ticks); await page.goto("about:blank");
    await until(async () => { const run = visits(await kept("trace")).find(v => v.visit === visit)?.runs[0]; left = run && tapeOf(run); return left?.check?.ticks >= tape.ticks; }, "the end of the visit never came").catch(e => { e.message += ": " + left?.check?.ticks + " of " + tape.ticks; throw e; });
    assert.ok(left.whole); assert.equal(replay(game, { ...left, ticks: left.check.ticks }).record().mark, left.check.mark); assert.deepEqual(wrong, []); await context.close();
  })));
});
