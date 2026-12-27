import test from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs"; import { mkdtemp, rm } from "node:fs/promises"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { chromium } from "playwright-core";
import { GAMES, SHOWN } from "./next/games.mjs"; import { moves } from "./next/way.mjs"; import { openPage } from "./glass.mjs"; import { createLab } from "./serve.mjs";

const close = (a, b, what) => assert.ok(Math.abs(a - b) < .01, `${what}: ${a}, not ${b}`), read = text => text.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
test("the picture leaves exactly its card, fills the place of the game, and is never squeezed on the way", () => {
  const card = { left: 14, top: 250, width: 176, height: 183 }, stage = { left: 0, top: 44, width: 390, height: 620 }, size = { width: 640, height: 917 }, at = [.5, .62];
  for (const back of [false, true]) {
    const m = moves(card, stage, size, at, back), seen = m.outer.map((outer, i) => { const [x, y, sx, sy] = read(outer), [ix, iy, jx, jy] = read(m.inner[i]); return { left: stage.left + x, top: stage.top + y, width: stage.width * sx, height: stage.height * sy, x: ix * sx, y: iy * sy, kx: jx * sx, ky: jy * sy }; }); if (back) seen.reverse();
    for (const it of seen) { close(it.kx, it.ky, "squeezed"); assert.ok(it.x < .01 && it.y < .01 && it.x + m.width * it.kx > it.width - .01 && it.y + m.height * it.ky > it.height - .01, "the picture does not fill its frame"); }
    for (const [it, box, part] of [[seen[0], card, at], [seen.at(-1), stage, [.5, .5]]]) { for (const side of ["left", "top", "width", "height"]) close(it[side], box[side], side); close(it.x, (box.width - m.width * it.kx) * part[0], "part from the left"); close(it.y, (box.height - m.height * it.ky) * part[1], "part from the top"); }
  }
});

test("on a phone without WebGL no game leaves its picture over the words that say so", async () => {
  for (const [id] of SHOWN) { const { playing } = await openPage(new URL(`next/${GAMES[id].folder}/page.mjs?blind`, import.meta.url).href, { blind: true }); assert.ok(playing === null || playing?.ready, id + " neither draws nor says that it cannot"); }
});

const browserAt = process.env.CHROME || chromium.executablePath();
test("the way into a game holds nothing up: it moves by place and size alone, lets every touch through, and goes when the game has drawn itself", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "way-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const url = "http://127.0.0.1:" + lab.address().port + "/", visit = async more => { const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, ...more })).newPage(); page.setDefaultTimeout(20000);
    // Whatever the page animates, and how long its way lay there.
    await page.addInitScript(() => { if (top !== self) return; const { animate } = Element.prototype; globalThis.moved = []; Element.prototype.animate = function (frames, how) { moved.push(...Object.keys(frames)); return animate.call(this, frames, how); }; }); await page.goto(url + "?list"); await page.waitForFunction(() => document.images.length === 6 && [...document.images].every(it => it.naturalWidth)); return page; };
  const there = page => page.evaluate(() => !!document.querySelector("#way")), ready = page => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.playing?.ready === true), clear = page => page.waitForFunction(() => !document.querySelector("#way"), null, { timeout: 3000 });
  const page = await visit();
  for (const [id] of SHOWN) {
    const [way, frame, touch] = await page.evaluate(name => { [...document.querySelectorAll("#games a")].find(it => it.textContent.includes(name)).click(); return [!!document.querySelector("#way"), !!document.querySelector("iframe"), document.elementFromPoint(195, 330)?.tagName]; }, GAMES[id].name);
    assert.deepEqual([way, frame, touch], [true, true, "IFRAME"], id + ": the game does not begin at once, or something takes its touches"); await ready(page); await clear(page);
    const back = await page.evaluate(() => { history.back(); return new Promise(done => addEventListener("popstate", () => setTimeout(() => done([!!document.querySelector("#way"), !!document.querySelector("iframe"), !!document.elementFromPoint(100, 130)?.closest("#games a")])), { once: true })); });
    assert.deepEqual(back, [true, false, true], id + ": the list is not there at once, or cannot be touched"); await clear(page);
  }
  assert.deepEqual([...new Set(await page.evaluate(() => moved))].sort(), ["opacity", "transform"]);
  // Another card is touched while the picture is still on its way back, and there is never more than one.
  await page.locator("#games a").nth(4).tap(); await ready(page); await clear(page);
  assert.deepEqual(await page.evaluate(() => { history.back(); return new Promise(done => addEventListener("popstate", () => setTimeout(() => { const was = document.querySelectorAll("#way").length; document.querySelectorAll("#games a")[1].click(); done([was, document.querySelectorAll("#way").length]); }), { once: true })); }), [1, 1]); await ready(page); await clear(page);
  // Whoever touches the game sees it. Whoever wants no motion gets none, and an address leads straight in.
  await page.goto(url + "?list"); await page.waitForFunction(() => [...document.images].every(it => it.naturalWidth)); await page.evaluate(() => { document.querySelectorAll("#games a")[4].click(); }); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing); await page.touchscreen.tap(195, 330); await clear(page);
  const calm = await visit({ reducedMotion: "reduce" }); await calm.locator("#games a").nth(4).tap(); assert.equal(await there(calm), false); await ready(calm); await calm.goBack(); await calm.waitForFunction(() => !document.querySelector("iframe")); assert.equal(await there(calm), false); assert.deepEqual(await calm.evaluate(() => moved), []);
  await calm.goto(url + "?game=hitch"); assert.equal(await there(calm), false);
  // A game that cannot start says why, and the picture does not hide it.
  const blind = await visit(); await blind.addInitScript(() => { const { getContext } = HTMLCanvasElement.prototype; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : getContext.call(this, kind, ...a); }; }); await blind.goto(url + "?list"); await blind.waitForFunction(() => document.images.length === 6 && [...document.images].every(it => it.naturalWidth));
  for (const id of ["hitch", "unfell", "takeme", "byabreath"]) { await blind.locator("#games a", { hasText: GAMES[id].name }).tap(); await blind.waitForFunction(() => /WebGL 2/.test(document.querySelector("iframe")?.contentDocument?.body?.innerText)); await clear(blind); await blind.goBack(); await blind.waitForFunction(() => !document.querySelector("iframe")); await clear(blind); }
});
