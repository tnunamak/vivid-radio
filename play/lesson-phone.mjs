// For the tests of a first lesson in a real browser: the site on this computer, a phone in it, and which games have a lesson.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GAMES } from "./next/games.mjs";
import { createLab } from "./serve.mjs";

// Every page that has a lesson, also one that nobody has written yet.
export const LESSONS = Object.keys(GAMES).filter(id => { const at = new URL("./next/" + GAMES[id].folder + "/", import.meta.url); return readdirSync(at).some(name => name.endsWith(".mjs") && /createLesson.*kit\/lesson\.mjs/.test(readFileSync(new URL(name, at), "utf8"))); });

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
// How the rival scores is looked for in small pieces, a few milliseconds in each picture, and a phone too slow for it goes without (lesson.test.mjs holds it to that). A computer that draws without a graphics chip
// shows so few pictures that it is often too slow. So where a test looks at the rival, only that one deadline is moved out of the way, in the file as the page gets it. The search and its time in each picture stay as they are.
const DEADLINE = /\bPATIENCE = \d+\b/g;
async function patient(route) {
  const it = await route.fetch(), text = await it.text(); assert.equal(text.match(DEADLINE)?.length, 1, "the deadline of the search has another name now");
  await route.fulfill({ response: it, body: text.replace(DEADLINE, "PATIENCE = 1e9") });
}
// A page is given up only after so many pictures, too: a lesson goes on by at most a tenth of a second in each, however long that took to draw.
export const PICTURES = 250;
export async function glassOf(t) {
  const data = await mkdtemp(join(tmpdir(), "lab-lesson-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  // Everything of the lesson that can be seen, looked at in every picture for a while: what lies under the sign?
  const covered = (page, ms) => page.evaluate(ms => new Promise(done => {
    const view = document.querySelector("iframe").contentWindow, inside = view.document, found = new Set(), all = new Set(), end = performance.now() + ms, frame = document.querySelector("iframe").getBoundingClientRect(), sign = document.querySelector("#mark").getBoundingClientRect();
    (function look() {
      for (const q of [".lesson b", ".lesson i", ".lesson .hand-palm", ".lesson .hand-hold", "#how"]) for (const it of inside.querySelectorAll(q)) {
        const b = it.getBoundingClientRect(); if (!b.width || !it.checkVisibility({ opacityProperty: true }) || q === ".lesson b" && !it.textContent) continue; all.add(q);
        if (b.left + frame.left < sign.right && b.right + frame.left > sign.left && b.top + frame.top < sign.bottom && b.bottom + frame.top > sign.top) found.add(q);
      }
      if (performance.now() < end) requestAnimationFrame(look); else done({ found: [...found], all: [...all] });
    })();
  }), ms);
  const now = page => page.evaluate(() => { const view = document.querySelector("iframe").contentWindow, root = view.document.querySelector(".lesson"); return { time: view.performance.now(), rows: view.playing.lesson.length, tick: view.playing.s.tick, drawn: root.innerHTML + [...root.children].map(it => it.style.cssText).join() }; });
  const start = async (id, viewport, rival = false) => { const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true }); if (rival) await context.route("**/kit/lesson.mjs", patient); await context.addInitScript(sea => { const chance = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = all => all instanceof Uint32Array ? all.fill(sea) : chance(all); }, SEA[id] ?? 5); const page = await context.newPage(); page.setDefaultTimeout(40000); await page.goto("http://127.0.0.1:" + lab.address().port + "/?game=" + id); return { page, close: () => context.close() }; };
  const open = async (id, viewport) => { const { page, close } = await start(id, viewport); await page.waitForFunction(() => { const view = document.querySelector("iframe")?.contentWindow, hand = view?.document.querySelector(".lesson>div"); return hand && hand.style.display !== "none" && +hand.style.opacity > .9; }); return { page, close }; };
  // A phone with recording off, on a slow line. The sheet is open as soon as the practice has begun.
  const slow = async id => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), page = await context.newPage(), sent = [], at = "http://127.0.0.1:" + lab.address().port + "/"; page.setDefaultTimeout(40000);
    page.on("request", r => { if (r.url().includes("api/trace")) sent.push(...JSON.parse(r.postData()).events.filter(e => e[1] === "lesson").map(e => e[2].what)); });
    const begun = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.playing?.lesson.length > 0);
    await page.goto(at + "?game=" + id); await begun(); await page.tap("#mark"); await page.tap("#off"); assert.equal(await page.textContent("#off"), "Turn on"); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); await page.waitForTimeout(200);
    await context.route(/\/make\.mjs|\.(png|jpg|webp|mp3|ogg|wav|m4a)(\?|$)/, async route => { await new Promise(r => setTimeout(r, 4000)); await route.continue().catch(() => {}); });
    await page.goto(at + "?game=" + id); await begun(); const early = await page.evaluate(() => !document.querySelector("iframe").contentWindow.playing.s); sent.length = 0; await page.tap("#mark");
    return { page, sent, early };
  };
  return { covered, now, start, open, slow };
}
export const real = { skip: !existsSync(browserAt) && "no browser here" };
// Always the same sea (the numbers of a phone and a visit stay random), so that a run says the same as the last one. In these two the hand lay under the sign once; hand.test.mjs tries many more.
const SEA = { hitch: 1322474, unfell: 79191 };
