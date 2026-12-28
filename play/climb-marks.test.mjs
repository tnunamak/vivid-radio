// A mark that nobody could give is shown as "not known" and counts on neither side of the total.
// This has a file of its own: once the page and climb.test.mjs fell back together, and every test stayed green.
import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { tmpdir } from "node:os"; import test from "node:test";
import { createLab } from "./serve.mjs";
const log = JSON.parse(readFileSync(new URL("steps.json", import.meta.url), "utf8")), OPEN = ["Game feel", "Replayability"];
const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();

test("pictures give no mark for how a game feels or whether somebody plays it again", () => {
  for (const s of log.sheets) for (const part of OPEN) assert.equal(s.marks[part].mark, null, s.game + ": " + part);
});
test("the page says not known where nobody judged, and leaves it out of the total", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const lab = createLab({ data: tmpdir() }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); });
  // One more part of one game is taken away, so the check does not lean on today's two.
  const told = structuredClone(log), sheet = told.sheets.filter(s => s.game === "hitch").sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0], gone = Object.keys(told.weights).find(part => sheet.marks[part].mark > 0); sheet.marks[gone].mark = null; told.checks[gone] = "Ask somebody.";
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } }); await page.route("**/steps.json", r => r.fulfill({ json: told })); await page.goto("http://127.0.0.1:" + lab.address().port + "/climb.html"); await page.waitForSelector("body[data-ready]");
  const known = Object.entries(sheet.marks).filter(([, m]) => m.mark !== null), most = known.reduce((n, [part]) => n + told.weights[part], 0), got = Math.round(known.reduce((n, [part, m]) => n + told.weights[part] * m.mark / 5, 0));
  assert.equal(known.length, Object.keys(told.weights).length - 3); assert.match(await page.locator("#totals li", { has: page.locator('a[href="#hitch"]') }).innerText(), new RegExp("\\b" + got + "\\s+of the " + most + " points that could be judged"));
  const row = Object.keys(told.weights).indexOf(gone), column = await page.locator("#marks thead th a").evaluateAll(all => all.findIndex(a => a.hash === "#hitch")), cell = page.locator("#marks tbody tr").nth(row).locator("td.m").nth(column);
  assert.equal(await cell.innerText(), "?"); await cell.focus(); assert.match(await page.locator("#tip").innerText(), /: not known\nNext check: Ask somebody\./);
  // An older steps.json names no checks. The page still shows everything.
  delete told.checks; await page.reload(); await page.waitForSelector("body[data-ready]"); assert.equal(await page.locator(".game").count(), new Set(log.sheets.map(s => s.game)).size); assert.doesNotMatch(await page.locator("main").innerText(), /undefined/); await cell.focus(); assert.match(await page.locator("#tip").innerText(), /: not known\nNobody could judge it yet\./);
});
