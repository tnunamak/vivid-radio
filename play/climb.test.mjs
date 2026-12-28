// The page of numbers: is it up to date, does it say what was measured, and does it keep real plays private?
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ORIGINALS, EARLIER, CLASSICS, load } from "./games/index.mjs";
import { gather, tally } from "./gather.mjs";
import { current, measured, middle, read, sum } from "./measure.mjs";
import { createLab } from "./serve.mjs";
import { GAMES, SHOWN } from "./next/games.mjs";
import * as told from "./steps.mjs";

const data = read(), ALL = [...ORIGINALS, ...EARLIER, ...CLASSICS];
test("every game was measured with the rules it has now", () => {
  for (const id of ALL) assert.equal(measured(data, id).at(-1)?.rules, current(id), id + " changed: run node play/measure.mjs, and say in climb.json under tries what you tried and what came of it");
});
const log = told.read(), listed = SHOWN.map(([id]) => id), marked = [...listed, "river"];
test("every game on the games page is told here, and no change of one went out without a line", () => {
  assert.equal(told.lacking(log).join("\n"), ""); const copy = () => structuredClone(log);
  // Each of these must be noticed, or the test proves nothing.
  assert.match(told.lacking(log, [...listed, "puff"])[0], /puff is on the games page and has no hands, no sheets, no steps/);
  assert.deepEqual(told.lacking(log, listed, id => id === "hitch" ? "changed" : told.sealOf(id)).map(l => /\n  (node play\/steps\.mjs hitch "What changed\.")\n/.exec(l)?.[1]), ['node play/steps.mjs hitch "What changed."'], "it does not say which command helps");
  const refused = copy(); refused.steps.push({ ...refused.steps.find(s => s.seal), at: "2099-01-01T00:00Z", end: "refused", seal: "other" }); assert.deepEqual(told.lacking(refused), [], "a refused idea hid the version that is live");
  const unsealed = copy(); delete told.newest(unsealed, "unfell").seal; assert.equal(told.lacking(unsealed).length, 1);
});
test("a line waits without a time until its release, and says live only from then on", () => {
  const seal = "now", old = { at: "2026-12-01T10:00Z", game: "hitch", end: "live", what: "Old.", seal: "then" }, waits = { at: "2026-12-02T10:00Z", game: "hitch", end: "waiting", what: "New.", seal };
  const other = { ...waits, game: "unfell" }, no = { ...waits, end: "refused", what: "No." }, of = (...steps) => structuredClone({ hands: { hitch: {} }, sheets: [{ game: "hitch" }], steps });
  const ready = of(old, waits, other, no); assert.deepEqual(told.lacking(ready, ["hitch"], () => seal), [], "a line that waits does not count as a line");
  assert.deepEqual(told.release(ready, "hitch", "2026-12-03T10:00Z", [old], seal).map(s => s.what), ["New."]);
  assert.deepEqual(ready.steps.map(s => [s.end, s.at.slice(8, 10)]), [["live", "01"], ["live", "03"], ["waiting", "02"], ["refused", "02"]]);
  // That release failed, so main does not have it. The next one gives it the new time, and after that it keeps it.
  told.release(ready, "hitch", "2026-12-04T10:00Z", [old], seal); assert.equal(ready.steps[1].at, "2026-12-04T10:00Z");
  assert.throws(() => told.release(ready, "hitch", "2026-12-05T10:00Z", ready.steps, seal), /no line of hitch waits/);
  const two = of(old, { ...waits, what: "Sooner." }, waits); told.release(two, "hitch", "2026-12-03T10:00Z", [old], seal, "Soon"); assert.deepEqual(two.steps.map(s => s.end), ["live", "live", "waiting"]); assert.equal(told.newest(two, "hitch").what, "New.", "a line that went live lately hides the one that still waits");
  for (const at of ["2099-01-01T00:00Z", "soon"]) assert.throws(() => told.release(of(old, waits), "hitch", at, [old], seal), /not a time that has been/);
  // Its change may still be on the way. Then the game is as before, and nobody can call the line live.
  assert.deepEqual(told.lacking(of(old, waits), ["hitch"], () => "then"), []); assert.equal(told.lacking(of(old, waits), ["hitch"], () => "neither").length, 1);
  assert.throws(() => told.release(of(old, waits), "hitch", "2026-12-03T10:00Z", [old], "then"), /not here yet: New\./);
  assert.throws(() => told.release(of(old, waits), "hitch", "2026-12-03T10:00Z", [old], "later"), /node play\/steps\.mjs hitch "What changed\."/);
});
test("every mark and every step is whole, and gives nobody away", () => {
  assert.equal(Object.values(log.weights).reduce((a, b) => a + b), 100); assert.deepEqual(Object.keys(log.checks), ["Game feel", "Replayability"]);
  for (const s of log.sheets) { assert.ok(Date.parse(s.at) > 0 && s.holds && s.lift); assert.deepEqual(Object.keys(s.marks), Object.keys(log.weights)); for (const [part, m] of Object.entries(s.marks)) assert.ok((m.mark === null || (Number.isInteger(m.mark) && m.mark >= 0 && m.mark <= 5 && (s.one ? m.other === undefined : m.other >= m.mark))) && m.why.length > 20 && (m.mark === null) === part in log.checks, s.game + ": " + part); assert.deepEqual(Object.keys(s.gate), ["goal", "move", "confirmation"]); for (const g of Object.values(s.gate)) assert.ok(["missed", "not yet shown", "shown"].includes(g.state) && g.why); }
  for (const s of log.steps) { assert.ok(Date.parse(s.at) > 0 && log.hands[s.game] && s.what && ["live", "refused", "rests", "waiting"].includes(s.end), s.what); assert.ok(["live", "waiting"].includes(s.end) || s.why, "nothing says why this was refused: " + s.what); assert.ok(s.end === "waiting" || Date.parse(s.at) <= Date.now(), "it has a time that has not come yet: " + s.what); }
  assert.equal(told.text(log), readFileSync(new URL("steps.json", import.meta.url), "utf8"), "one record on a line, as steps.mjs writes it");
  assert.doesNotMatch(told.text(log), /\/home\/|https?:|\.mjs|@|\bvisits?\b|\b(claude|gpt|codex|gemini)\b/i);
});
test("every kept number can be drawn", async () => {
  const names = (await load()).map(g => g.id); assert.deepEqual(new Set(data.measured.map(m => m.game)), new Set(names));
  for (const m of data.measured) { assert.ok(Date.parse(m.live) > 0); assert.ok(m.habit.name && m.habit.share >= 0 && m.habit.sure[0] <= m.habit.sure[1], m.game); for (const list of [m.score, m.seconds]) assert.ok(["beginner", "ordinary", "strong"].every(k => Number.isFinite(list[k])), m.game); }
  for (const t of data.tries) assert.ok(Date.parse(t.at) > 0 && t.game && t.what && t.found && ["live", "dropped", "paused", "beside"].includes(t.end), t.what);
});
test("the best habit is found, and a sure answer has a narrow range", () => {
  const runs = (...values) => values.map(value => ({ value, seconds: 60, quiet: 2 })), who = { beginner: runs(5, 5, 5), ordinary: runs(10, 10, 10), strong: runs(20, 20, 20), scrub: runs(1, 1, 1), tap: runs(6, 6, 6) };
  assert.deepEqual(sum("moon", who).habit, { name: "tap", share: .6, sure: [.6, .6] }); assert.equal(middle([4, 1, 3, 2]), 2.5);
  const { sure } = sum("moon", { ...who, tap: runs(1, 6, 30) }).habit; assert.ok(sure[1] - sure[0] > .5, "three wild runs prove little");
});
test("real plays are counted by game, without our own test phones", () => {
  const visit = (id, phone, runs) => ({ v: 1, visit: id.repeat(8), phone, n: 0, at: "2026-12-25T13:00:00.000Z", events: [[0, "visit", { w: 400 }], ...runs.flatMap(([game, from, to, quit], run) => [[from, "start", { run, game, seed: 1, height: 780, level: 0 }], [to, "end", { run, tick: (to - from) * .12, score: 5, ...(quit && { quit: true }) }]])] });
  // Made-up records: a name that every object has, a hand that says no time, and a clock from 2099.
  const made = [visit("12", "22".repeat(8), [["constructor", 0, 5000]]), { ...visit("34", "22".repeat(8), []), events: [[0, "start", { run: 0, game: "sun", seed: 1, height: 780, level: 0 }], [9, "hand", { run: 0 }]] }], late = visit("56", "33".repeat(8), [["sun", 0, 20000]]); late.events[0][2].clock = Date.parse("2099-01-01");
  assert.equal(tally(gather({ play: [], trace: [late] }), ALL).visits[0].began, Date.parse(late.at));
  const { games, visits } = tally(gather({ play: [], trace: [...made, visit("ab", "11".repeat(8), [["sun", 0, 20000], ["sun", 22000, 42000], ["bowl", 90000, 130000, true]]), visit("cd", "0c25dd" + "0".repeat(10), [["sun", 0, 6000]])] }), ALL);
  assert.equal(visits.length, 1); assert.deepEqual(games, [{ game: "sun", plays: 2, seconds: 40, left: 0, again: 1, usual: 20, phones: 1 }, { game: "bowl", plays: 1, seconds: 40, left: 1, again: 0, usual: 40, phones: 1 }]);
});

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
test("the page draws every game on a phone, and asks for real plays only with a key", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const dir = mkdtempSync(join(tmpdir(), "climb-")); writeFileSync(join(dir, "play.jsonl"), JSON.stringify({ game: "sun", seed: 1, height: 780, ticks: 2400, score: 5, at: "2026-12-25T13:00:00.000Z" }) + "\n"); writeFileSync(join(dir, "trace.jsonl"), "");
  const lab = createLab({ data: dir }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); rmSync(dir, { recursive: true }); });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } }), wrong = [], asked = [], url = "http://127.0.0.1:" + lab.address().port + "/climb.html"; page.on("pageerror", e => wrong.push(e.message)); page.on("request", r => /\/api\//.test(r.url()) && asked.push(r.headers().authorization)); const pictures = new Set(); page.on("request", r => /\/art\/\w+\.webp/.test(r.url()) && pictures.add(r.url()));
  const open = async at => { await page.goto("about:blank"); await page.goto(at); await page.waitForSelector("body[data-ready]"); };
  await open(url); await page.waitForTimeout(300); console.log("pictures loaded at the top: " + pictures.size); assert.ok(pictures.size < marked.length, "the pictures far down were loaded with the page");
  for (const id of marked) await page.locator("#" + id).scrollIntoViewIfNeeded(); await page.waitForFunction(() => [...document.querySelectorAll(".game img")].every(it => it.complete && it.naturalWidth)); assert.equal(pictures.size, marked.length); await page.evaluate(() => scrollTo(0, 0));
  assert.equal(await page.locator(".bar").count(), ALL.length); assert.deepEqual(asked, []); assert.equal(await page.locator("#plays table").count(), 0);
  assert.deepEqual(await page.locator(".game").evaluateAll(all => all.map(g => g.id)).then(all => all.sort()), [...marked].sort());
  const totals = await page.locator("#totals b").allInnerTexts(), sums = marked.map(id => { const { marks } = log.sheets.filter(s => s.game === id).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]; return Math.round(Object.entries(marks).reduce((n, [part, m]) => n + log.weights[part] * m.mark, 0) / 5); }); const last = sums.pop(); assert.deepEqual(totals.map(Number), [...sums.sort((a, b) => b - a), last], "the totals, highest first, and the match in the sea behind them");
  // One reader who had worked on it is not two who had not. The page says so wherever its marks stand.
  assert.deepEqual(log.sheets.filter(s => s.one).map(s => s.game), ["river"]); assert.equal(await page.locator("#totals .one").count(), 1); assert.equal(await page.locator("#marks thead th").last().innerText(), "In the sea\none reader"); assert.match(await page.locator("#totals li").last().innerText(), /^In the sea[^]*one AI reader who had worked on it/); assert.match(await page.locator("#marksabout").innerText(), /In the sea had only one reader/); assert.match(await page.locator("#river").innerText(), /by one AI reader who had worked on it/); assert.doesNotMatch(await page.locator("#river").innerText(), /Both readers|other reader/); assert.match(await page.locator("#marksend").innerText(), new RegExp(" of " + 11 * listed.length + " marks"));
  // What pictures cannot show has a ? for a mark, is left out of the total, and names its next check.
  assert.ok(await page.locator("#totals small").allInnerTexts().then(all => all.every(it => /^of the 79 points that could be judged$/.test(it.trim())))); assert.equal(await page.locator("td.m").evaluateAll(all => all.filter(it => it.textContent === "?").length), 2 * marked.length); assert.equal(await page.locator("#marksnot li").count(), 2); assert.match(await page.locator("#marksnot").innerText(), /Next check: /); assert.match(await page.locator("#totals").locator("xpath=..").innerText(), /under about ten points means nothing/); assert.equal(await page.locator("td.m").count(), marked.length * Object.keys(log.weights).length); assert.equal(await page.locator(".game .tries li").count(), log.steps.length);
  // The newest three of a game stand open, also for whoever comes by its address.
  const seen = id => page.locator("#" + id + " .tries li").evaluateAll(all => all.filter(it => it.checkVisibility()).length); for (const id of marked) assert.equal(await seen(id), Math.min(3, log.steps.filter(s => s.game === id).length), id);
  await open(url + "#doublecross"); assert.equal(await seen("doublecross"), 3); await page.locator("#doublecross summary", { hasText: "steps before" }).click(); assert.equal(await seen("doublecross"), log.steps.filter(s => s.game === "doublecross").length); await open(url);
  assert.equal(await page.locator(".end.waiting").count(), log.steps.filter(s => s.end === "waiting").length); assert.equal(await page.locator(".tries li:has(.end.waiting) time").count(), 0, "a line that waits shows a time"); assert.match(await page.locator("#last").innerText(), new RegExp("So far " + log.steps.filter(s => s.end === "live").length + " steps went live"));
  assert.ok(await page.locator("#marks").evaluate(it => it.scrollWidth <= it.clientWidth), "a game is cut off the table");
  await page.setViewportSize({ width: 320, height: 640 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "it scrolls sideways on a narrow phone"); await page.setViewportSize({ width: 390, height: 780 });
  await page.locator("td.m").first().focus(); assert.match(await page.locator("#tip").innerText(), /core enjoyment: \d/);
  for (const n of ["1", "2", "3"]) { await page.selectOption("#which", n); assert.ok(!/NaN|undefined|Infinity/.test(await page.locator("main").innerText())); }
  await page.locator(".bar").first().focus(); assert.ok(await page.locator("#tip").isVisible()); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "it scrolls sideways");
  await open(url + "#k=" + "ab".repeat(32)); assert.equal(await page.locator("#olderplays tbody tr").count(), 1); assert.equal(page.url(), url, "the key stays in the address"); assert.ok(asked.every(a => a === "Bearer " + "ab".repeat(32)));
  await open(url); assert.equal(await page.locator("#olderplays tbody tr").count(), 1, "this browser forgot the key"); assert.deepEqual(wrong, []);
  // Without the newer games the page still shows the earlier ones, and says what is missing.
  for (const lost of [r => r.abort(), r => r.fulfill({ status: 404, body: "{}" }), r => r.fulfill({ body: '{"steps": [' })]) {
    await page.route("**/steps.json", lost); await open(url + "#hitch"); assert.match(await page.locator("#last").innerText(), /newer games are missing/); assert.equal(await page.locator(".bar").count(), ALL.length); assert.ok(await page.locator("#tries li").count());
    assert.deepEqual(await page.locator("section:visible h2").allInnerTexts().then(all => all.filter(it => /^(Design marks|Where the marks|How to read this)/.test(it))), [], "a card stands empty"); await page.unroute("**/steps.json");
  }
  assert.deepEqual(wrong, []);
});

test("real plays name the sea and every game on the games page, in its order, and say so where nobody has played", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const dir = mkdtempSync(join(tmpdir(), "climb-real-")), lab = createLab({ data: dir }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); rmSync(dir, { recursive: true }); });
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } }), url = "http://127.0.0.1:" + lab.address().port + "/climb.html", empty = listed.at(-1), hidden = Object.keys(GAMES).find(id => !listed.includes(id)), names = ["In the sea", ...listed.map(id => GAMES[id].name)];
  // Made up: two short matches of each game but one, one of a game that is off the list, and one of an earlier game.
  const visit = (id, game, n) => ({ v: 1, visit: id.toString(16).padStart(16, "a"), phone: "5".repeat(16), n: 0, at: new Date(Date.UTC(2027, 0, 1, id)).toISOString(), events: [[0, "visit", { w: 400 }], ...Array.from({ length: n }, (_, run) => [[run * 25e3, "start", { run, game, seed: 1, height: 760, level: 0 }], [run * 25e3 + 2e4, "end", { run, tick: 2400, score: 5 }]]).flat()] });
  const show = async rows => { writeFileSync(join(dir, "trace.jsonl"), rows.map(r => JSON.stringify(r) + "\n").join("")); await page.goto("about:blank"); await page.goto(url + "#k=" + "ab".repeat(32)); await page.waitForSelector("body[data-ready]"); }, rows = at => page.locator(at + " tbody tr").evaluateAll(all => all.map(tr => [...tr.cells].map(c => c.textContent)));
  await show([...["river", ...listed].filter(id => id !== empty).map((game, i) => visit(i + 1, game, 2)), visit(20, hidden, 1), visit(21, "sun", 1)]);
  const played = ["2", "40 s", "20 s", "0", "1", "1"]; assert.deepEqual(await rows("#plays"), names.map(name => name === GAMES[empty].name ? [name, "no plays yet"] : [name, ...played]));
  assert.deepEqual((await rows("#olderplays")).map(r => r[0]).sort(), [GAMES[hidden].name, "Little Sun"].sort()); assert.equal(await page.locator("#olderplays").isVisible(), false, "the other games are not folded away");
  const seen = await rows("#visits"); assert.equal(seen.length, 1, "a single visit to a newer game is told"); assert.equal(seen[0][2], "Little Sun"); await page.locator("#older summary").click(); assert.ok(await page.locator("#olderplays").isVisible()); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "it scrolls sideways");
  await show([]); assert.deepEqual(await rows("#plays"), names.map(name => [name, "no plays yet"])); assert.equal(await page.locator("#olderplays").textContent(), "No plays yet."); assert.doesNotMatch(await page.locator("#real").innerText(), /NaN|undefined|\?/);
});

test("every idea that was kept says how high it stands, and the best of them is the height of its climb", () => {
  for (const c of data.climbs) { const kept = c.tries.filter(t => t.end === "kept"), where = c.game + " " + c.at; for (const t of c.tries) { assert.ok(t.name && t.idea && ["kept", "liked", "little", "worse", "lost", "fell", "broken"].includes(t.end), where); if (t.end === "kept") assert.ok(Number.isFinite(t.height), where + ": " + t.name); } assert.equal(Math.max(0, ...kept.map(t => t.height)), c.height, where); }
});
