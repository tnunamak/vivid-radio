// One game, opened out of the sea of the radio: the page of the games in a frame, with the sea around it.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { SHOWN } from "./next/games.mjs";
import { createLab } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
test("out of the sea every game opens at once, takes no step in the history, leaves its music to the radio, and leads back", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "inside-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const url = "http://127.0.0.1:" + lab.address().port + "/", page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(), wrong = []; page.setDefaultTimeout(60000); page.on("pageerror", e => wrong.push(e.message));
  // The sea, as far as the page of the games can tell.
  await page.route("**/sea", route => route.fulfill({ contentType: "text/html", body: `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style><script>
    globalThis.said = []; globalThis.seaDoor = { drawn: () => said.push("drawn"), leave: () => said.push("leave") };
    globalThis.into = where => { said.length = 0; document.querySelector("iframe")?.remove(); document.body.append(Object.assign(document.createElement("iframe"), { src: "/?" + where })); };</script><body></body>` }));
  await page.goto(url + "sea"); const steps = () => page.evaluate(() => history.length), was = await steps(), inside = page.frameLocator("body > iframe"), said = what => page.waitForFunction(what => said.at(-1) === what, what);
  for (const [id] of SHOWN) {
    await page.evaluate(id => into("game=" + id), id); await said("drawn");
    const now = await page.evaluate(() => { const view = document.querySelector("iframe").contentWindow, game = view.document.querySelector("iframe").contentWindow; return { list: !view.document.querySelector("#list").hidden, music: game.parent.music, plays: game.playing === null || game.playing.ready }; });
    assert.deepEqual(now, { list: false, music: true, plays: true }, id); assert.equal(await steps(), was, id);
    await inside.locator("#mark").tap(); assert.equal(await inside.locator("#all").textContent(), "To the sea"); await inside.locator("#all").tap(); await said("leave");
    assert.deepEqual(await page.evaluate(() => said), ["drawn", "leave"], id); assert.equal(await steps(), was, id);
    assert.equal(await page.evaluate(() => document.querySelector("iframe").contentDocument.querySelector("iframe").contentWindow.still?.stopped), true, id + " stands still");
  }
  // Somebody goes back before the game's own page has come. It comes all the same, and stands still.
  let come; const held = new Promise(r => { come = r; }); await page.route("**/next/hitch/index.html*", async route => { await held; await route.continue(); });
  await page.evaluate(() => into("game=hitch")); await inside.locator("#mark").tap(); await inside.locator("#all").tap(); await said("leave"); come();
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument.querySelector("iframe").contentWindow.playing !== undefined); await page.waitForTimeout(2000);
  assert.deepEqual(await page.evaluate(() => [said, document.querySelector("iframe").contentDocument.querySelector("iframe").contentWindow.still.stopped]), [["leave"], true]); await page.unroute("**/next/hitch/index.html*");
  // The phone takes the graphics away before the first touch: the game has no state then, and the page goes on.
  await page.evaluate(() => into("game=hitch")); await said("drawn"); await page.evaluate(() => { const game = document.querySelector("iframe").contentDocument.querySelector("iframe").contentWindow; Object.defineProperty(game, "playing", { value: { ready: true, s: null } }); }); await page.waitForTimeout(300); assert.deepEqual(wrong, []);
  // A sea older than the page may ask for a game that is gone.
  await page.evaluate(() => into("game=nothing")); await said("leave"); assert.deepEqual(await page.evaluate(() => said), ["leave"]);
  // A strange page with a frame by the name of the sea's hand is no sea.
  await page.route("**/strange", route => route.fulfill({ contentType: "text/html", body: `<!doctype html><iframe name="seaDoor"></iframe><iframe id="games" src="/?game=hitch"></iframe>` }));
  await page.goto(url + "strange"); await page.waitForFunction(() => document.querySelector("#games").contentDocument?.querySelector("iframe")); assert.deepEqual(await page.evaluate(() => { const view = document.querySelector("#games").contentWindow; return [view.music, view.document.querySelector("#all").textContent]; }), [false, "All games"]);
  // By itself the page is as ever.
  await page.goto(url + "?game=hitch"); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.playing?.ready); assert.equal(await page.evaluate(() => globalThis.music), false); assert.equal(await page.locator("#all").textContent(), "All games"); assert.deepEqual(wrong, []);
});
