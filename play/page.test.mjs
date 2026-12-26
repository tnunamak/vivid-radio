// The phone page and the bare rules must be the same game. Real touches in a real browser
// play each one, and the match they made must come out the same with no browser at all.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./games/index.mjs";
import { replay } from "./kit/session.mjs";
import { createLab } from "./serve.mjs";
import { loadPairs } from "./versions/pairs.mjs";

// If the runner is stopped, stop too. Otherwise the browser plays on with nobody watching.
const runner = process.ppid; setInterval(() => { if (process.ppid !== runner) process.exit(1); }, 1000).unref();
const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
const only = process.env.GAMES?.split(","), games = await load(only), shots = process.env.SHOTS;
test("every game on the phone page", { skip: !existsSync(browserAt) && "no browser here", concurrency: 3 }, async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-page-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }), url = "http://127.0.0.1:" + lab.address().port + "/";
  t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  await t.test("every demo ends the same here as with no browser", async () => {
    const page = await browser.newPage(); await page.goto(url + "early.html");
    for (const game of games) {
      const demo = JSON.parse(await readFile(new URL("demos/" + game.id + ".json", import.meta.url), "utf8"));
      const there = await page.evaluate(async ([id, demo]) => { const { load } = await import("/games/index.mjs"), { replay } = await import("/kit/session.mjs"), [game] = await load([id]); return replay(game, demo).record().mark; }, [game.id, demo]);
      assert.equal(there, replay(game, demo).record().mark, game.name);
    }
    await page.close();
  });
  await Promise.all(games.map(game => t.test(game.name, async () => {
    const context = await browser.newContext({ viewport: { width: 412, height: 785 }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = []; page.setDefaultTimeout(30000);
    page.on("pageerror", e => wrong.push(e.message)); page.on("console", m => m.type() === "error" && wrong.push(m.text())); page.on("response", r => r.status() >= 400 && wrong.push(r.status() + " " + r.url()));
    const screen = () => page.evaluate(() => lab.desk.screen), shoot = name => shots && page.screenshot({ path: join(shots, game.id + "-" + name + ".png") });
    await page.goto(url + "early.html"); await page.tap('[data-game="' + game.id + '"]'); assert.equal(await screen(), "title"); await page.waitForTimeout(900); await shoot("title");
    await page.tap("#title"); assert.equal(await screen(), "play"); await page.waitForTimeout(700); assert.equal(await page.evaluate(() => lab.desk.match.s.woke), false, "it began before anyone touched it"); await shoot("start");
    const hand = await context.newCDPSession(page), touch = (type, x, y) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    for (let n = 0, until = Date.now() + 6000; Date.now() < until && await screen() === "play"; n++) {
      const x = 60 + n * 97 % 300, y = 260 + n * 61 % 380, way = n % 2 ? 1 : -1; await touch("touchStart", x, y);
      for (let k = 1; k < 5; k++) await touch("touchMove", x + k * 16 * way, y - k * 18); await touch("touchEnd"); await page.waitForTimeout(50);
    }
    if (await screen() === "play") { await shoot("play"); // The match may end by itself just now, and then there is nothing left to pause.
      const paused = await page.tap("#leave", { timeout: 5000 }).then(() => true, async e => { if (await screen() !== "over") throw e; return false; });
      if (paused && await screen() !== "over") { assert.equal(await screen(), "pause"); await shoot("pause"); await page.tap("#pause .again"); assert.equal(await screen(), "play"); } }
    const played = await page.evaluate(() => (lab.desk.last ?? lab.desk.match.session.record())), again = replay(game, played);
    assert.equal(again.record().mark, played.mark, "the page and the rules played different games"); assert.equal(Math.round(again.s.score), played.score);
    await page.evaluate(body => fetch("api/play", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), { ...played, edition: game.edition ?? 1 }); // As the phone does, or the server cannot know which rules to play it by.
    await page.evaluate(() => lab.desk.match?.s.end("Test")); await page.waitForFunction(() => lab.desk.screen === "over", null, { timeout: 40000 }); await shoot("over");
    await page.tap("[data-feel=hooked]"); await page.tap("#over .again"); assert.equal(await screen(), "play"); assert.deepEqual(wrong, []); await context.close();
  })));
  if (games.length > 1) await t.test("after two games it asks which to play again, once", async () => {
    const context = await browser.newContext({ viewport: { width: 412, height: 785 }, hasTouch: true, isMobile: true }), page = await context.newPage(), two = games.slice(0, 2).map(g => g.id); await page.goto(url + "early.html"); assert.equal(await page.isVisible("#pair"), false);
    for (const id of two) { await page.tap('[data-game="' + id + '"]'); await page.tap("#title"); await page.evaluate(() => lab.desk.match.s.end("Test")); await page.waitForFunction(() => lab.desk.screen === "over"); await page.tap("#over .home"); await page.waitForSelector("#home:not([hidden])"); }
    if (shots) await page.screenshot({ path: join(shots, "pair.png") });
    await page.tap("#pair button:last-child"); assert.equal(await page.evaluate(() => lab.desk.game.id + lab.desk.screen), two[1] + "title"); await page.evaluate(() => lab.go("home")); assert.equal(await page.isVisible("#pair"), false); await context.close();
  });
  const deep = games.find(g => g.space);
  if (deep) await t.test("a browser that cannot draw 3D says so and never starts the match", async () => {
    const page = await browser.newPage(); await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return kind === "webgl2" ? null : real.call(this, kind, ...more); }; });
    await page.goto(url + "early.html#" + deep.id); await page.waitForFunction(() => /cannot do that/.test(document.querySelector("#title small").textContent)); await page.click("#title"); assert.equal(await page.evaluate(() => lab.desk.screen), "title"); await page.close();
  });
  const pair3 = games.filter(g => g.space).slice(0, 2);
  if (pair3.length > 1) await t.test("two 3D games in turn both draw on the whole screen, whatever its size became", async () => {
    const page = await browser.newPage({ viewport: { width: 412, height: 785 } }); await page.goto(url + "early.html"); await page.waitForFunction(() => globalThis.lab);
    const drawn = async (id, height) => { await page.setViewportSize({ width: 412, height }); await page.evaluate(id => { lab.go("home"); lab.go("open", { game: id }); }, id); await page.waitForFunction(() => document.querySelector("#title em").textContent === "Tap to play"); await page.waitForTimeout(300);
      const [seen, whole] = await page.evaluate(() => { const c = document.querySelector("#space"), gl = c.getContext("webgl2"); return [[...gl.getParameter(gl.VIEWPORT)], [0, 0, c.width, c.height]]; }); assert.deepEqual(seen, whole, id + " at " + height); };
    const [a, b] = pair3.map(g => g.id); await drawn(a, 785); await drawn(b, 785); await page.setViewportSize({ width: 412, height: 841 }); await page.waitForTimeout(200); await page.evaluate(id => { lab.go("home"); lab.go("open", { game: id }); }, games.find(g => !g.space).id); await drawn(a, 785); await page.close();
  });
  if (deep) await t.test("a 3D game waits for its picture, says when it did not arrive, and takes touches everywhere on a wide phone", async () => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } }), small = () => page.textContent("#title em"); let answer; await page.route("**/vendor/three*", route => new Promise(done => { answer = way => { route[way](); done(); }; }));
    await page.goto(url + "early.html#" + deep.id); await page.waitForFunction(() => globalThis.lab); assert.equal(await small(), "Getting it ready"); assert.equal(await page.isDisabled("#title"), true); await page.evaluate(() => document.querySelector("#title").onclick()); assert.equal(await page.evaluate(() => lab.desk.screen), "title");
    while (!answer) await page.waitForTimeout(20); answer("abort"); await page.waitForFunction(() => document.querySelector("#title em").textContent === "Try again"); await page.unroute("**/vendor/three*"); await page.click("#title");
    await page.waitForFunction(() => globalThis.lab && document.querySelector("#title em").textContent === "Tap to play"); await page.click("#title"); await page.mouse.move(60, 200); await page.mouse.down(); await page.waitForFunction(() => lab.desk.match.s.woke); await page.close();
  });
  const [pair] = (await loadPairs()).filter(q => games.some(g => g.id === q.game));
  if (pair) await t.test("two versions are played blind and one is chosen", async () => {
    const context = await browser.newContext({ viewport: { width: 412, height: 785 }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = [], shoot = name => shots && page.screenshot({ path: join(shots, "choose-" + name + ".png") }); page.on("pageerror", e => wrong.push(e.message));
    const words = () => page.evaluate(() => [...document.querySelectorAll("#choose,#stage")].map(q => q.innerText).join(" ")), blind = async () => { const seen = await words(); for (const name of Object.keys(pair.rules)) if (name.includes("-")) assert.ok(!seen.includes(name)); };
    const begin = async () => { await page.tap("#title"); await page.evaluate(() => lab.desk.do("touch", { type: "down", x: 200, y: 600 })); await page.waitForFunction(() => lab.desk.match.s.woke); };
    await page.goto(url + "early.html"); await page.tap("#blind"); await page.waitForTimeout(500); await blind(); await shoot("pair");
    await page.tap("[data-side=first]"); await page.waitForTimeout(300); await blind(); await shoot("title"); await begin(); const seed = await page.evaluate(() => lab.desk.match.session.seed); await page.goBack(); await page.waitForSelector("#home:not([hidden])");
    await page.goto(url + "early.html?again#choose"); await page.waitForFunction(() => globalThis.lab); await page.waitForTimeout(500); await page.tap("[data-side=first]"); assert.equal(await page.textContent("#title em"), "Carry on"); await page.tap("#title"); assert.equal(await page.evaluate(() => lab.desk.match.session.seed), seed);
    await page.evaluate(() => lab.desk.match.s.end("Test")); await page.waitForSelector("#over:not([hidden])"); await blind(); await shoot("over"); assert.equal(await page.isVisible("#over .feel"), false);
    await page.tap("#over .onward"); await begin(); await page.tap("#leave"); await shoot("pause"); await page.tap("#pause .enough"); await page.waitForTimeout(500); await blind(); await shoot("ask"); assert.match(await words(), /Which would you play again/);
    await page.tap("[data-side=second]"); await page.waitForTimeout(300); await shoot("next"); assert.equal(await page.evaluate(id => localStorage.getItem("lab:best:" + id), pair.game), null);
    await page.waitForTimeout(500); const read = async kind => (await readFile(join(data, kind + ".jsonl"), "utf8")).trim().split("\n").map(JSON.parse), answer = (await read("feel")).find(q => q.feel === "version"), runs = (await read("play")).filter(q => q.version);
    assert.deepEqual([answer.chosen, answer.other], [answer.second, answer.first]); assert.deepEqual(runs.map(q => [q.version, q.same]), [[answer.first, true], [answer.first, false], [answer.second, true]]); // It was put down, carried on, and then ended by hand and not by its rules.
    assert.deepEqual(wrong, []); await context.close();
  });
  const long = games.find(g => g.ladder);
  if (long) await t.test("the phone's Back button keeps a long run, and one tap carries it on", async () => {
    const context = await browser.newContext({ viewport: { width: 412, height: 785 }, hasTouch: true, isMobile: true }), page = await context.newPage(); await page.goto(url + "early.html");
    await page.tap('[data-game="' + long.id + '"]'); await page.tap("#title"); const seed = await page.evaluate(() => { lab.desk.do("touch", { type: "down", x: 200, y: 600 }); return lab.desk.match.session.seed; });
    await page.waitForFunction(() => lab.desk.match.s.woke); await page.goBack(); await page.waitForSelector("#home:not([hidden])");
    await page.tap('[data-game="' + long.id + '"]'); assert.equal(await page.textContent("#title em"), "Carry on"); if (shots) await page.screenshot({ path: join(shots, "carry.png") });
    await page.tap("#title"); assert.equal(await page.evaluate(() => lab.desk.match.session.seed), seed); await context.close();
  });
  const kept = (await readFile(join(data, "play.jsonl"), "utf8")).trim().split("\n").map(JSON.parse); assert.equal(new Set(kept.map(k => k.game)).size, games.length); assert.ok(kept.some(k => k.fps > 0)); assert.deepEqual(games.map(g => g.id).filter(id => !kept.some(k => k.game === id && k.same)), [], "the server could not play these again to the same end"); assert.equal((await readFile(join(data, "feel.jsonl"), "utf8")).trim().split("\n").length, games.length + (games.length > 1 ? 1 : 0) + (pair ? 1 : 0));
});
