// The games at /play/. Every match there must reach the site and be the same match when it is
// played again. The page shows a list, and every way in and out of a game must lead somewhere.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OPEN, ROOT } from "./files.mjs";
import { gather, tally } from "./gather.mjs";
import { createRecorder } from "./kit/recorder.mjs";
import { rowsOf } from "./kit/tape.mjs";
import { createDesk } from "./next/desk.mjs";
import { GAMES, SHOWN } from "./next/games.mjs";
import { beforeFile } from "./phones.mjs";
import { rulesFor, stamp } from "./rules.mjs";
import { createLab } from "./serve.mjs";
import { ask } from "./theatre.mjs";
const need = createRequire(import.meta.url), { pieceOk } = need("../play-records.js"), ids = Object.keys(GAMES);
const sure = async visit => { const out = []; for (const run of visit.runs) out.push((await rulesFor(run.tape, { name: run.rules, at: run.when, deep: 1 })).sure); return out; };

test("every new game is served whole, is offered to the recorder, and is kept out of search, and each one on the list has its picture and its line", () => {
  assert.deepEqual(readdirSync(join(ROOT, "next"), { withFileTypes: true }).filter(f => f.isDirectory()).map(f => f.name).sort(), Object.values(GAMES).map(g => g.folder).sort());
  for (const { folder } of Object.values(GAMES)) {
    const page = readFileSync(join(ROOT, "next", folder, "index.html"), "utf8"), script = /src="(?:\.\/)?([a-z]+\.mjs)"/.exec(page)[1]; assert.match(page, /name="robots" content="noindex"/); assert.match(readFileSync(join(ROOT, "next", folder, script), "utf8"), /^globalThis\.playing = /m);
    // It hides the signs of the game, so it must have run before the first of them can be drawn.
    const still = page.indexOf('<script src="../../kit/still.mjs"></script>'); assert.ok(still > 0 && still < page.indexOf("<style") && still < page.indexOf("<button"), folder + " may show its own signs while it loads");
    for (const f of readdirSync(join(ROOT, "next", folder))) assert.equal(OPEN.test("next/" + folder + "/" + f), !f.includes(".test."), f);
  }
  for (const page of ["index.html", "early.html", "next/index.html"]) assert.match(readFileSync(join(ROOT, page), "utf8"), /name="robots" content="noindex"/, page);
  for (const [id, line] of SHOWN) { assert.ok(GAMES[id], id); assert.ok(line.length > 10 && line.length < 62, id); const picture = "art/" + id + ".webp", { size } = statSync(join(ROOT, picture)); assert.ok(OPEN.test(picture) && size > 5000 && size < 90000, picture + " has " + size); }
  assert.equal(new Set(SHOWN.map(([id]) => id)).size, SHOWN.length);
});

// The game's own page, without a page: its state, its log and its level.
const parts = Object.fromEntries(await Promise.all(ids.map(async id => [id, await GAMES[id].load()])));
function pageOf(id, { seed = 5, level = 3 } = {}) {
  let match, due; const page = { s: null, log: null, level, again() { const tune = GAMES[id].tune({ s: parts[id].start(seed), level }); match = GAMES[id].begin(parts[id], seed, tune); page.s = match.s; page.log = []; due = []; },
    send(...row) { page.log.push(id === "puff" ? [page.s.tick, 0, ...row] : [page.s.tick, ...row]); due.push(row); if (id === "puff") page.log.push([page.s.tick, 1, "m", 1, 1]); }, tick() { match.step(due); } };
  page.again(); return page;
}
function phone() {
  let now = 1e12; const rows = [], keep = new Map(), recorder = createRecorder({ keep, clock: () => now, wait: () => {}, every: () => {}, rules: Promise.resolve(stamp()), about: () => ({ page: "next", first: "puff", w: 390, h: 664 }), post: async text => { const body = JSON.parse(text); assert.ok(pieceOk(body), "the site would refuse this: " + text.slice(0, 300)); rows.push({ ...body, at: new Date(now).toISOString() }); return 204; } });
  const desk = createDesk({ keep, recorder }), over = page => page.s.over ?? page.s.phase === "over";
  // Waits a little, then swings a finger about until the match ends or the time is up.
  const play = (page, seconds, late = 0) => { for (let i = 0; i < seconds * 60 && !over(page); i++) { now += 1000 / 60; if (i >= 30 && i % 5 === 0) { const k = (i - 30) / 5; page.send(["d", "m", "m", "u"][k % 4], 60 + k * 37 % 280, 300 + k * 53 % 380); } page.tick(); if (!over(page)) page.tick(); desk.look(page, 1000 / 60); if (i % 300 === late) recorder.tick(); } };
  return { rows, desk, recorder, play, over, pass: ms => { now += ms; } };
}
test("matches, endings, restarts, changes of game and leaving are all recorded, and each match plays again to its mark", async t => {
  const q = phone(), cross = pageOf("doublecross"), whip = pageOf("whiptail", { seed: 11 }), pearl = pageOf("onepearl"), puff = pageOf("puff", { level: 4 }); await null; // The name of the rules is here before anybody plays.
  q.desk.open("doublecross"); q.play(cross, 60); assert.ok(q.over(cross)); q.pass(900); cross.again(); q.play(cross, 4); cross.again(); q.desk.look(cross, 16); q.play(cross, 3);
  q.desk.open("whiptail"); q.desk.look(undefined, 16); q.play(whip, 60); assert.ok(q.over(whip)); whip.again(); // Again at once, before another picture.
  q.play(whip, 2); q.desk.open("onepearl"); q.play(pearl, 3); q.desk.open("puff"); q.play(puff, 12); q.recorder.away(true); await new Promise(r => setTimeout(r, 20));
  const [visit] = gather({ trace: q.rows, play: [] }); assert.deepEqual(visit.missing, []);
  assert.deepEqual(visit.runs.map(r => [r.game, r.end?.how ?? "cut off", !!r.end?.quit]), [["doublecross", "over", false], ["doublecross", "start", true], ["doublecross", "open", true], ["whiptail", "over", false], ["whiptail", "open", true], ["onepearl", "open", true], ["puff", "cut off", false]]);
  assert.deepEqual(visit.runs.map(r => r.seed), [5, 5, 5, 11, 11, 5, 5]); assert.deepEqual(visit.runs.at(-1).tune, { house: 4 }); assert.ok(visit.runs.every(r => r.rules === stamp() && r.tape.log.length > 5)); assert.deepEqual(await sure(visit), Array(7).fill("exact"));
  assert.equal(visit.runs.at(-1).tape.log.some(([, , x]) => x === 1), false, "the rival's finger is not the person's");
  // The proof has teeth: another level or another finger is another match.
  const { tape } = visit.runs.at(-1), bent = { ...tape, log: tape.log, tune: { house: 1 } }; assert.equal((await rulesFor(bent, { deep: 1 })).sure, "differs");
  const dir = await mkdtemp(join(tmpdir(), "next-")); t.after(() => rm(dir, { recursive: true })); await writeFile(join(dir, "trace.jsonl"), q.rows.map(r => JSON.stringify(r) + "\n").join(""));
  assert.match(await ask(["visits", "--from", dir]), /doublecross \d+s, doublecross \d+s\*, doublecross \d+s\*, whiptail \d+s, whiptail \d+s\*, onepearl \d+s\*, puff \d+s\*/);
  const told = await ask(["tell", "last", "--from", dir]); for (const line of [/Opened Double Cross\./, /Match 7, Puff\. Their first time\. Played against House 4\./, /Started over at/, /Went to another game at/, /Touched it \d+ times/, /The visit stops here/, /(You|The rival) won \d+ to \d+|A draw/]) assert.match(told, line); assert.doesNotMatch(told, /unsure|may be wrong|undefined|NaN/);
  assert.match(await ask(["compare", "whiptail", "--from", dir]), /whiptail: 2 runs by 1 phone/); assert.equal(JSON.parse(await ask(["state", "last", "1", "--from", dir])).state.over, true);
});
test("whoever only leaves by a swipe over the next match has not played it again, and whoever touches it has", async t => {
  const dir = await mkdtemp(join(tmpdir(), "next-swipe-")); t.after(() => rm(dir, { recursive: true }));
  const next = async rows => {
    const q = phone(), page = pageOf("doublecross"); q.desk.open("doublecross"); q.play(page, 60); assert.ok(q.over(page)); q.pass(900); page.again(); let ticks = 0;
    for (const [wait, ...row] of rows) { for (; ticks < wait; ticks++) { page.tick(); q.pass(1000 / 120); q.desk.look(page, 1000 / 120); } page.send(...row); q.desk.look(page, 1); } page.tick(); q.desk.look(page, 1); q.desk.home(page); q.recorder.flush(); await new Promise(r => setTimeout(r, 5));
    await writeFile(join(dir, "trace.jsonl"), q.rows.map(r => JSON.stringify(r) + "\n").join("")); const all = gather({ trace: q.rows, play: [] }), told = await ask(["tell", "last", "--from", dir]); assert.equal(all[0].runs.length, 2);
    const says = [/Played it again/.test(told), /Wanted another go/.test(told), tally(all, ids).games[0].again === 1, /within 30 s 1 of 1/.test(await ask(["compare", "doublecross", "--from", dir]))]; assert.equal(new Set(says).size, 1, says.join()); return says[0];
  };
  for (const [what, rows, again] of [["taken away", [[0, "d", 398, 400], [6, "m", 340, 402], [12, "c", 300, 404]], false], ["still down", [[0, "d", 2, 400], [8, "m", 90, 402]], false], ["a tap", [[0, "d", 200, 400], [8, "u", 200, 400]], true], ["a swipe after a tap", [[0, "d", 200, 400], [8, "u", 200, 400], [40, "d", 398, 400], [52, "c", 300, 404]], true], ["a long touch that a call takes away", [[0, "d", 200, 400], [90, "m", 260, 420], [200, "c", 260, 430]], true]]) assert.equal(await next(rows), again, what);
});
test("what happened in a match after the page came back is told after it, and what came before stays before", async t => {
  const dir = await mkdtemp(join(tmpdir(), "next-away-")); t.after(() => rm(dir, { recursive: true })); let before = 0, later = 0;
  for (const stop of [6, 8, 11]) {
    const q = phone(), page = pageOf("doublecross"); q.desk.open("doublecross"); q.play(page, stop); assert.ok(!q.over(page)); const gone = page.s.tick / 120; q.recorder.away(true); q.pass(240e3); q.recorder.away(false); q.play(page, 60, 290); /* A phone writes down nothing until almost five seconds after it came back. */ q.pass(500); q.recorder.flush(); await new Promise(r => setTimeout(r, 5));
    await writeFile(join(dir, "trace.jsonl"), q.rows.map(r => JSON.stringify(r) + "\n").join("")); const { facts } = JSON.parse(await ask(["tell", "last", "--from", dir, "--json"])), at = kind => facts.findIndex(f => f.kind === kind), points = facts.map((f, i) => [f, i]).filter(([f]) => f.kind === "points"); assert.ok(at("away") > 0 && at("back") > at("away"));
    for (const [f, i] of points) { const s = Number(/at ([\d.]+) s/.exec(f.text)[1]); if (Math.abs(s - gone) < .6) continue; /* From ten seconds on they are told whole. */ if (s < gone) { before++; assert.ok(i < at("away"), f.text); } else { later++; assert.ok(i > at("back"), f.text + ", but the page went away at " + gone); } }
  }
  assert.ok(before > 1 && later > 1, before + " before, " + later + " later");
});
test("a match that just began is kept when the game is changed before the next picture", async () => {
  const q = phone(), page = pageOf("doublecross"); q.desk.open("doublecross"); q.desk.look(page, 16); page.send("d", 200, 400); q.desk.open("whiptail", page); q.recorder.flush(); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(gather({ trace: q.rows, play: [] })[0].runs.map(r => [r.game, r.end?.how, r.tape.log.length]), [["doublecross", "open", 1]]);
});
test("a page opened and never touched is a visit without a match", async () => {
  const q = phone(), page = pageOf("puff"); q.desk.open("puff"); for (let i = 0; i < 300; i++) { page.tick(); q.desk.look(page, 16); } q.recorder.flush(); await new Promise(r => setTimeout(r, 5));
  const [visit] = gather({ trace: q.rows, play: [] }); assert.equal(visit.runs.length, 0); assert.ok(visit.events.some(e => e.kind === "do" && e.game === "puff"));
});

const { chromium: plain } = need("playwright-core");
// These phones have learnt every game, so the match begins with the first touch (lesson.test.mjs has the others).
const chromium = { executablePath: () => plain.executablePath(), async launch(how) {
  const browser = await plain.launch(how), open = browser.newContext.bind(browser);
  browser.newContext = async how => { const context = await open(how); await context.addInitScript(ids => { try { for (const id of ids) localStorage.setItem("lab:learnt:" + id, "1"); } catch { /* A blank page keeps nothing. */ } }, ids); return context; }; return browser;
} };
// An error on a page names the game that was open and the line. Its files lie in the folder of the game, so the line names it too when that game has just gone.
const failed = (page, e) => "on " + page.url() + ": " + (e.stack || e.message);
const browserAt = process.env.CHROME || chromium.executablePath(), shots = process.env.SHOTS;
test("on a phone the list leads into every game, back to the list and on, and every match arrives", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "next-page-")), lab = process.env.SITE ? null : createLab({ data }); if (lab) await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const url = (process.env.SITE ?? "http://127.0.0.1:" + lab.address().port) + "/", browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab?.close(); await rm(data, { recursive: true }); });
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = []; page.setDefaultTimeout(20000);
  page.on("pageerror", e => wrong.push(failed(page, e))); page.on("console", m => m.type() === "error" && wrong.push(m.text())); page.on("response", r => r.status() >= 400 && wrong.push(r.status() + " " + r.url()));
  const hand = await context.newCDPSession(page), touch = (type, x, y) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }), playing = () => page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing?.s), state = () => page.evaluate(() => { const { s, log } = document.querySelector("iframe").contentWindow.playing; return { tick: s.tick, log: log.length }; });
  const swipe = async n => { for (let i = 0; i < n; i++) { const x = 90 + i * 67 % 200, y = 420 + i * 41 % 150; await touch("touchStart", x, y); for (let k = 1; k < 6; k++) { await touch("touchMove", x + k * 9 * (i % 2 ? 1 : -1), y - k * 14); await page.waitForTimeout(16); } await touch("touchEnd"); await page.waitForTimeout(120); } };
  const listed = () => page.waitForFunction(() => !document.querySelector("#list").hidden && !document.querySelector("iframe") && document.title === "Games");
  await page.goto(url + "?list"); await listed(); assert.deepEqual(await page.locator("#games b").allTextContents(), SHOWN.map(([id]) => GAMES[id].name));
  await page.waitForFunction(() => document.images.length === 6 && [...document.images].every(i => i.naturalWidth), null, { timeout: 8000 }).catch(() => assert.fail("a picture is missing")); if (shots) await page.screenshot({ path: join(shots, "list.png") });
  const pick = async id => { await page.locator("#games a", { hasText: GAMES[id].name }).tap(); await page.waitForFunction(name => document.title === name, GAMES[id].name); await playing(); };
  await pick("doublecross"); const out = async () => { await page.tap("#mark"); await page.tap("#all"); await listed(); };
  for (const id of ids) {
    if (id !== ids[0] && !SHOWN.some(([q]) => q === id)) await page.evaluate(id => { history.replaceState(history.state, "", "?game=" + id); dispatchEvent(new PopStateEvent("popstate")); }, id); // Off the list, by its address.
    else if (id !== ids[0]) { await out(); await pick(id); } if (id !== ids[0]) { await page.waitForFunction(name => document.title === name, GAMES[id].name); await playing(); } await page.waitForTimeout(300); if (shots) await page.screenshot({ path: join(shots, id + "-start.png") });
    await swipe(5); assert.ok((await state()).log > 10, id + " did not take the touches"); if (shots) await page.screenshot({ path: join(shots, id + "-play.png") });
  }
  await page.tap("#mark"); await page.tap("#again"); await swipe(3);
  await out(); await pick("doublecross"); await swipe(2); await page.waitForTimeout(100); await page.goBack(); await listed(); await pick("unfell"); await swipe(2); await out(); assert.equal(new URL(page.url()).search, "?list"); await page.goto("about:blank");
  const expected = [...ids.slice(0, -1).map((id, i) => [id, SHOWN.some(([q]) => q === ids[i + 1]) ? "home" : "open"]), ["puff", "start"], ["puff", "home"], ["doublecross", "home"], ["unfell", "home"]];
  if (!lab) return; let visit; for (const end = Date.now() + 10000; Date.now() < end; await new Promise(r => setTimeout(r, 100))) { visit = gather({ trace: rowsOf(await readFile(join(data, "trace.jsonl"), "utf8").catch(() => "")), play: [] })[0]; if (visit?.runs.length === expected.length) break; }
  assert.deepEqual(visit.runs.map(r => [r.game, r.end?.how]), expected); assert.deepEqual(await sure(visit), Array(expected.length).fill("exact"), "the page and the rules played different games");
  assert.deepEqual(visit.missing, []); assert.deepEqual(wrong, [], wrong.join("\n")); await context.close();
});
test("a finished match is followed by a new draw, a restart keeps its own, and turning it off sends nothing", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "next-again-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const kept = async () => rowsOf(await readFile(join(data, "trace.jsonl"), "utf8").catch(() => "")), wait = ms => new Promise(r => setTimeout(r, ms));
  const open = async (id, quick) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 } }), page = await context.newPage(); page.setDefaultTimeout(60000);
    // The games run on the time each picture is given, so five times the time is the same match sooner.
    await page.addInitScript(quick => { if (quick && parent !== self) { const real = requestAnimationFrame; globalThis.requestAnimationFrame = f => real(now => f(now * 5)); } }, quick);
    await page.goto("http://127.0.0.1:" + lab.address().port + "/?game=" + id); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing?.s && !document.querySelector("header").className);
    const swipe = async () => { await page.mouse.move(150, 480); await page.mouse.down(); await page.mouse.move(210, 420, { steps: 4 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(100); };
    return { page, swipe, seed: () => page.evaluate(() => document.querySelector("iframe").contentWindow.playing.s.seed) };
  };
  // In Double Cross the first touch after a match without a cut shows Red's cut, and the next one begins.
  await Promise.all(["doublecross", "whiptail", "onepearl"].map(async id => {
    const { page, swipe, seed } = await open(id, true), seeds = [await seed()]; await swipe(); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.s.over); await page.waitForTimeout(100);
    await swipe(); seeds.push(await seed()); if (id === "doublecross") await swipe(); await page.click("#mark"); await page.click("#again"); await swipe(); seeds.push(await seed()); assert.notEqual(seeds[1], seeds[0], id + " drew the same match again"); assert.equal(seeds[2], seeds[1], id);
    const phone = await page.evaluate(() => JSON.parse(localStorage.getItem("lab:phone"))); await page.goto("about:blank"); let visit; for (const end = Date.now() + 10000; Date.now() < end && !(visit?.runs.length === 3); await wait(100)) visit = gather({ trace: (await kept()).filter(r => r.phone === phone), play: [] })[0];
    assert.deepEqual(visit.runs.map(r => [r.seed, r.end?.how]), [[seeds[0], "over"], [seeds[1], "start"], [seeds[2], undefined]], id); assert.deepEqual(await sure(visit), Array(3).fill("exact"), id); t.diagnostic(id + ": seeds " + seeds.join(", ") + "; " + visit.runs[0].end.why + "; all exact");
  }));
  const { page, swipe } = await open("whiptail"), line = () => page.textContent("#record"), stored = name => page.evaluate(name => JSON.parse(localStorage.getItem("lab:" + name)), name);
  assert.match(await line(), /^Plays are recorded without names/); assert.ok(await page.isVisible("#record")); await swipe(); const phone = await stored("phone"); await page.click("#off"); assert.deepEqual([await line(), await page.textContent("#off"), await stored("quiet"), await stored("phone")], ["From now on, no plays are recorded.", "Turn on", true, null]);
  await wait(300); const before = (await kept()).length; await swipe(); await page.goto("about:blank"); await wait(500); assert.equal((await kept()).length, before, "something was sent after it was turned off"); assert.ok(phone);
});

const lab = async t => { const data = await mkdtemp(join(tmpdir(), "next-lab-")), site = createLab({ data }); await new Promise(r => site.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); site.close(); await rm(data, { recursive: true }); }); return { browser, url: "http://127.0.0.1:" + site.address().port + "/", kept: async kind => rowsOf(await readFile(join(data, kind + ".jsonl"), "utf8").catch(() => "")) }; };
test("turned off on one page and on again there, no page ever sends what was played between, not even in the next visit", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), context = await browser.newContext({ viewport: { width: 412, height: 785 } }), next = await context.newPage(), live = await context.newPage(), wait = ms => new Promise(r => setTimeout(r, ms));
  const swipe = async () => { await live.mouse.move(150, 500); await live.mouse.down(); await live.mouse.move(210, 430, { steps: 4 }); await live.mouse.up(); await wait(60); }, seed = () => live.evaluate(() => globalThis.lab.desk.match.session.seed), quiet = async want => { await next.click("#off"); await live.waitForFunction(want => globalThis.lab.recorder.on === want, !want); };
  await next.goto(url); await next.waitForFunction(() => !document.querySelector("header").className); await live.goto(url + "early.html"); await live.waitForFunction(() => globalThis.lab);
  const start = async game => {
    await live.evaluate(game => { globalThis.lab.go("home"); globalThis.lab.go("open", { game }); globalThis.lab.go("start"); }, game);
    await swipe();
    // On a slow phone the first swipe may still be waiting for a picture.
    // Leaving before the game took it would leave no run to carry on.
    await live.waitForFunction(() => globalThis.lab.desk.match.session.s.woke);
    return seed();
  }, go = name => live.evaluate(name => globalThis.lab.go(name), name);
  // Pieces that cannot leave wait on the phone until it is told to be quiet.
  await context.route("**/api/**", route => route.abort()); const off = [await start("leap")]; await live.evaluate(() => globalThis.lab.recorder.tick()); await wait(100); const waited = await live.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("lab:trace:")).length); assert.ok(waited > 0);
  await quiet(true); await context.unroute("**/api/**"); off.push(await start("root")); await go("home"); off.push(await start("leap")); await go("pause"); await quiet(false);
  await go("resume"); await swipe(); await live.evaluate(() => globalThis.lab.desk.match.s.end("Test")); await live.waitForFunction(() => globalThis.lab.desk.screen === "over"); await live.evaluate(() => globalThis.lab.go("rate", { feel: "fine" })); await live.waitForFunction(() => localStorage.getItem("lab:said") === "[]");
  // The next visit: the page is loaded again, a long run is carried on, and a new match is played.
  await live.goto("about:blank"); await live.goto(url + "early.html"); await live.waitForFunction(() => globalThis.lab); await live.evaluate(() => { globalThis.lab.go("open", { game: "root" }); globalThis.lab.go("carry"); });
  assert.equal(await seed(), off[1], "the private run was not carried on");
  await swipe(); await go("home"); await wait(2300);
  const fresh = await start("leap"); await go("home"); await live.goto("about:blank"); await wait(600);
  const trace = await kept("trace"), runs = gather({ trace, play: [] }).flatMap(v => v.runs), rows = await kept("play"), feel = await kept("feel");
  assert.deepEqual(runs.map(r => r.seed), [fresh], "a match from before came"); assert.deepEqual(rows.map(r => r.seed), [fresh], "a finished match from before came"); assert.ok(off.every(seed => !JSON.stringify([trace, rows, feel]).includes(String(seed)))); assert.deepEqual(feel.map(f => [f.score, f.plays]), [[undefined, undefined]]);
});
test("doublecross: a private loss and a private cut do not show in the match that is touched after recording is switched on", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), context = await browser.newContext({ viewport: { width: 390, height: 664 } }), page = await context.newPage(), wait = ms => new Promise(r => setTimeout(r, ms)); page.setDefaultTimeout(60000);
  await context.addInitScript(() => { try { if (!localStorage.getItem("lab:quiet")) for (const [k, v] of Object.entries({ quiet: true, notice: true, "level:doublecross": 4 })) localStorage.setItem("lab:" + k, JSON.stringify(v)); } catch { /* A blank page keeps nothing. */ } });
  const now = () => page.evaluate(() => { const { s, log } = document.querySelector("iframe").contentWindow.playing; return { level: s.level, force: s.force, shy: s.shy, touches: log.length }; }), swipe = async () => { await page.mouse.move(150, 480); await page.mouse.down(); await page.mouse.move(210, 420, { steps: 4 }); await wait(150); await page.mouse.up(); await wait(100); };
  await page.goto(url + "?game=doublecross"); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing?.s && !document.querySelector("header").className); const open = await now(); assert.deepEqual([open.level, open.shy], [4, true]);
  await swipe(); await page.evaluate(() => { document.querySelector("iframe").contentWindow.playing.s.score = [3, 21]; }); await page.waitForFunction(() => document.querySelector("iframe").contentWindow.playing.s.over); await wait(300);
  await page.evaluate(() => { const name = "lab:apart:progress:doublecross"; localStorage.setItem(name, JSON.stringify({ ...JSON.parse(localStorage.getItem(name)), cut: 1 })); }); await page.click("#mark"); await page.click("#again"); await wait(300);
  const own = await now(); assert.equal(own.level, 4); assert.ok(own.force < open.force && !own.shy, "in private it has to count, or this sees nothing");
  await page.click("#mark"); await page.click("#off"); await page.click("#on"); await wait(900); await swipe(); assert.ok((await now()).touches > 2); await page.goto("about:blank"); await wait(800);
  assert.deepEqual(gather({ trace: await kept("trace"), play: [] }).flatMap(v => v.runs).map(r => r.tape.tune), [{ snap: 2, level: 4, force: open.force, shy: 1 }]);
});
test("recording is judged at the touch, also while the recorder loads, and a game changed at once keeps its match", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), wait = ms => new Promise(r => setTimeout(r, ms)), fingers = async phone => gather({ trace: (await kept("trace")).filter(r => !phone || r.phone === phone), play: [] }).flatMap(v => v.runs).map(r => [r.game, r.tape.log.length > 0]);
  // A tap and then a button of the page, with no picture between them.
  const tap = (page, q) => page.evaluate(q => { const view = document.querySelector("iframe").contentWindow, canvas = view.document.querySelector("canvas"); for (const type of ["pointerdown", "pointerup"]) canvas.dispatchEvent(new view.PointerEvent(type, { pointerId: 1, button: 0, clientX: 150, clientY: 400, bubbles: true })); if (q) [...document.querySelectorAll("button")].find(b => b.id === q || b.textContent === q).click(); }, q);
  const open = async (context, id) => { const page = await context.newPage(); await page.goto(url + "?game=" + id); await page.waitForFunction(() => document.querySelector("iframe").contentWindow?.playing?.s); return page; }, shown = page => page.waitForFunction(() => !document.querySelector("header").className);
  await Promise.all([["onepearl", "again"], ["whiptail", "all"], ["puff", "again"], ["doublecross", "all"]].map(async ([id, other]) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 664 } }); await context.addInitScript(() => { try { localStorage.getItem("lab:quiet") ?? localStorage.setItem("lab:quiet", "true"); } catch { /* A blank page keeps nothing. */ } });
    const page = await open(context, id); await shown(page); await tap(page, "off"); assert.equal(await page.textContent("#off"), "Turn off"); await wait(200); await tap(page); await wait(100); const phone = await page.evaluate(() => JSON.parse(localStorage.getItem("lab:phone")));
    await page.evaluate(() => { const view = document.querySelector("iframe").contentWindow; [...view.document.querySelectorAll("button")].find(b => /Restart|↺/.test(b.textContent)).click(); }); await wait(100); await tap(page, other); await page.goto("about:blank"); await wait(400);
    assert.deepEqual(await fingers(phone), [[id, true]], id + ": only the match touched after it was switched on"); await context.close();
  }));
  const context = await browser.newContext({ viewport: { width: 390, height: 664 } }), side = await context.newPage(); await side.goto(url + "early.html"); await side.waitForFunction(() => globalThis.lab); await side.click("#record button"); await wait(100); const before = (await kept("trace")).length;
  let go; const held = new Promise(r => { go = r; }); await context.route("**/kit/recorder.mjs", async route => { await held; await route.continue(); }); const page = await open(context, "onepearl"); await tap(page); await wait(150); await side.click("#record button"); await wait(100); go(); await shown(page); await tap(page); await wait(100); await page.goto("about:blank"); await wait(400);
  assert.deepEqual(gather({ trace: (await kept("trace")).slice(before), play: [] }).flatMap(v => v.runs), [], "a match from while the recorder was loading was sent"); await context.close();
});
test("a rating that waits outlives late news of a switch, one from before the switch does not, and a choice between private games stays here", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), context = await browser.newContext({ viewport: { width: 412, height: 785 } }), page = await context.newPage(); await context.route("**/api/feel", route => route.abort()); await page.goto(url + "early.html"); await page.waitForFunction(() => globalThis.lab);
  const play = game => page.evaluate(async game => { const { go, desk } = globalThis.lab; go("home"); go("open", { game }); go("start"); desk.do("touch", { type: "down", x: 200, y: 500 }); desk.match.s.end("Test"); desk.settle(); }, game), rate = feel => page.evaluate(feel => globalThis.lab.go("rate", { feel }), feel), waits = () => page.evaluate(() => (JSON.parse(localStorage.getItem("lab:said")) ?? []).map(q => q.feel)), turn = async () => { await page.evaluate(() => globalThis.lab.go("home")); await page.click("#record button"); };
  await play("leap"); await rate("no"); assert.deepEqual(await waits(), ["no"]); await turn(); await turn(); assert.deepEqual(await waits(), []);
  await play("leap"); await rate("hooked"); await page.evaluate(() => { for (const newValue of ["true", "false"]) dispatchEvent(new StorageEvent("storage", { key: "lab:quiet", newValue })); }); assert.deepEqual(await waits(), ["hooked"], "it was thrown away");
  await turn(); await play("leap"); await play("moon"); await turn(); await rate("fine").catch(() => {}); await page.click("#pair button"); assert.deepEqual(await waits(), []);
  await play("leap"); const failed = page.waitForEvent("requestfailed", r => r.url().endsWith("api/feel")); await rate("fine"); await failed; await context.unroute("**/api/feel"); await page.goto("about:blank"); await page.goto(url + "early.html"); await page.waitForFunction(() => localStorage.getItem("lab:said") === "[]"); assert.deepEqual((await kept("feel")).map(f => [f.game, f.feel, "stamp" in f, "id" in f]), [["leap", "fine", false, false]]);
});
// The edges, on the real pages: an old page still open, storage that fails, a page back from sleep.
test("recording stays off where it is unclear, beside an old page and on a failing phone, and the page says what it does", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), wait = ms => new Promise(r => setTimeout(r, ms)), has = { hasTouch: true, viewport: { width: 412, height: 785 } }, ready = page => page.waitForFunction(() => globalThis.lab?.recorder), line = page => page.textContent("#record button"), home = page => page.evaluate(() => globalThis.lab.go("home")), flip = async page => { await home(page); await page.click("#record button"); };
  const start = (page, game) => page.evaluate(game => { const { go, desk } = globalThis.lab; go("open", { game }); go("start"); desk.do("touch", { type: "down", x: 200, y: 500 }); return desk.match.session.seed; }, game), woke = page => page.waitForFunction(() => globalThis.lab.desk.match.s.woke), all = async () => JSON.stringify([await kept("trace"), await kept("play")]), live = async context => { const page = await context.newPage(); await page.goto(url + "early.html"); await ready(page); return page; };
  // A page of the version before: every file but the site's own answers comes from git.
  const old = async context => { const page = await context.newPage(); await page.route(q => /\.(mjs|css|webp|json)$|\/$/.test(q.pathname) && !/stamp|vendor/.test(q.pathname), route => { const name = new URL(route.request().url()).pathname.slice(1) || "index.html"; route.fulfill({ body: beforeFile(name), contentType: { mjs: "text/javascript", css: "text/css", html: "text/html", json: "application/json", webp: "image/webp" }[name.split(".").pop()] }); }); await page.goto(url); await ready(page); assert.equal(await page.evaluate(() => "stamp" in (globalThis.lab.desk)), false); return page; };
  const part = (name, work) => t.test(name, async () => { const context = await browser.newContext(has); try { await work(context); } finally { await context.close(); } });
  const before = beforeFile("app.mjs") ? {} : { skip: "the version before is not in this copy of git" };
  await t.test("beside the version before", before, async () => {
    const context = await browser.newContext(has), was = await old(context); await flip(was); const first = await start(was, "root"); await woke(was); await home(was); await flip(was); await wait(100); assert.ok(await was.evaluate(() => Object.keys(localStorage).some(k => k.startsWith("lab:run:root") && localStorage.getItem(k).includes("log"))), "the old page saved the run");
    const page = await live(context); await page.evaluate(() => { globalThis.lab.go("open", { game: "root" }); globalThis.lab.go("carry"); globalThis.lab.desk.do("touch", { type: "down", x: 100, y: 400 }); }); await wait(200); await home(page);
    const second = await start(page, "leap"); await woke(page); await was.bringToFront(); await flip(was); await page.bringToFront(); await page.evaluate(() => globalThis.lab.desk.do("touch", { type: "move", x: 111, y: 480 })); await flip(was); await wait(200); await home(page);
    await flip(page); const third = await start(page, "root"); await woke(page); await home(page); await flip(page); await wait(200); assert.equal(await was.evaluate(() => { globalThis.lab.go("open", { game: "root" }); globalThis.lab.go("carry"); return globalThis.lab.desk.screen; }), "title", "the old page finds the private run");
    const numbers = new Set(); for (let i = 0; i < 8; i++) { numbers.add(await page.evaluate(() => localStorage.getItem("lab:phone"))); await wait(50); } assert.equal(numbers.size, 1, "the two pages answer each other for ever");
    const last = await start(page, "leap"); await woke(page); await home(page); await was.goto("about:blank"); await page.goto("about:blank"); await wait(500); const sent = await all(); assert.ok(sent.includes(last)); for (const seed of [first, third]) assert.equal(sent.includes(seed), false); assert.equal((await kept("play")).some(r => r.seed === second), false); await context.close();
  });
  await part("a phone that can no longer be read", async context => {
    const page = await live(context); await flip(page); await page.evaluate(() => { Storage.prototype.getItem = () => { throw new DOMException("no", "SecurityError"); }; }); const before = await all(), posts = []; page.on("request", r => r.method() === "POST" && posts.push(r.url())); await start(page, "leap"); await woke(page); await home(page); assert.equal(await line(page), "Turn on"); await page.evaluate(() => { globalThis.fetch = () => { throw new TypeError("no"); }; }); await start(page, "leap"); await page.goto("about:blank"); await wait(400); assert.deepEqual([posts, await all()], [[], before]);
  });
  await part("a phone that takes nothing more", async context => {
    const page = await live(context), came = []; let free; const held = new Promise(r => { free = r; }); await page.route("**/api/feel", async route => { came.push(route.request().postDataJSON().feel); if (came.length === 1) await held; await route.fulfill({ status: 204 }); }); const rate = async feel => { await start(page, "leap"); await page.evaluate(feel => { globalThis.lab.desk.match.s.end("Test"); globalThis.lab.desk.settle(); globalThis.lab.go("rate", { feel }); }, feel); };
    await rate("fine"); await rate("no"); await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; }); await flip(page); free(); await wait(300); assert.deepEqual(came, ["fine"], "a rating was posted after it was turned off"); assert.equal(await line(page), "Turn on");
    await page.click("#record button"); await page.evaluate(() => { for (const name of ["unsent", "said"]) Storage.prototype.removeItem.call(localStorage, "lab:" + name); const real = Storage.prototype.getItem; Storage.prototype.getItem = function (name) { return /lab:(unsent|said)/.test(name) ? "[]" : real.call(this, name); }; }); await rate("hooked"); await wait(300); assert.deepEqual(came, ["fine", "hooked"], "a full phone ate a rating");
  });
  await part("a page that comes back from sleep", async context => {
    for (const next of [false, true]) { const page = await context.newPage(); await page.goto(url + (next ? "" : "early.html")); const button = next ? "#off" : "#record button"; await page.waitForFunction(b => document.querySelector(b)?.textContent === "Turn off" && !document.querySelector("header.without"), button);
      for (const [quiet, says] of [["true", "Turn on"], ["false", "Turn off"]]) { await page.evaluate(quiet => { localStorage.setItem("lab:quiet", quiet); localStorage.setItem("lab:phone", quiet === "true" ? "null" : JSON.stringify(crypto.randomUUID().replaceAll("-", "").slice(16))); dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); }, quiet); assert.equal(await page.textContent(button), says); } await page.close(); }
  });
  // Another page switches it on in the same moment as somebody switches it off here. And a phone that cannot write "off" down.
  await part("what the page says is what is so, also right after a tap", async context => {
    for (const at of ["early.html", "", "sea"]) {
      const page = await context.newPage(); await page.goto(url + (at === "sea" ? "" : at)); if (at === "sea") await page.evaluate(() => { document.body.innerHTML = '<iframe src="./?inside" style="width:400px;height:700px"></iframe>'; });
      const [line, button] = at === "" ? ["#record", "#off"] : at === "sea" ? ["#told", "#told button"] : ["#record", "#record button"], frame = at === "sea" ? await (await page.waitForSelector("iframe")).contentFrame() : page; await frame.waitForFunction(b => document.querySelector(b)?.textContent === "Turn off" && !document.querySelector("header.without"), button);
      if (at === "sea") await frame.evaluate(() => globalThis.lab.enter());
      await frame.evaluate(b => { document.querySelector(b).click(); localStorage.setItem("lab:phone", JSON.stringify(crypto.randomUUID().replaceAll("-", "").slice(16))); localStorage.setItem("lab:quiet", "false"); }, button); await frame.waitForFunction(b => document.querySelector(b).textContent === "Turn off", button, { timeout: 8000 }).catch(() => assert.fail("another page switched it on: /" + at));
      await frame.evaluate(b => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; document.querySelector(b).click(); }, button); await wait(100); assert.match(await frame.textContent(line), /could not save your choice, so look again/); assert.equal(await frame.textContent(button), "Turn on");
      if (at !== "sea") { await page.reload(); await page.waitForFunction(b => document.querySelector(b)?.textContent === "Turn off", button); assert.match(await page.textContent(line), /^Plays are recorded/); } await page.close();
    }
  });
  await part("the game a page opened with in private", async context => {
    for (const link of ["", "?game=puff"]) { await context.clearCookies(); const page = await context.newPage(); await page.goto(url + "early.html"); await ready(page); if (await line(page) === "Turn off") await page.click("#record button"); const from = (await kept("trace")).length; await page.goto(url + link); await page.waitForFunction(() => document.querySelector("#off").textContent === "Turn on" && !document.querySelector("header").className); await page.click("#off"); await wait(100); await page.goto("about:blank"); await wait(200); await page.goto(url); await page.waitForFunction(() => !document.querySelector("header").className); await wait(100); await page.goto("about:blank"); await wait(400);
      const opened = (await kept("trace")).slice(from).flatMap(r => r.events).filter(e => e[1] === "visit"); assert.ok(opened.length >= 1); assert.deepEqual(opened.filter(e => e[2].first), [], "it was named"); await page.close(); }
  });
});
test("starting Puff over at any moment, an older phone, and one bad picture leave every game going", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), open = async (path, script) => { const page = await browser.newPage({ viewport: { width: 390, height: 640 } }), wrong = []; page.on("pageerror", e => wrong.push(failed(page, e))); if (script) await page.addInitScript(script); await page.goto(url + "next/" + path + "/index.html?seed=5"); await page.waitForFunction(() => globalThis.playing?.s); return { page, wrong }; };
  await t.test("Puff starts over while the house aims", async () => { const { page, wrong } = await open("puff"); for (const ms of [300, 150, 500, 700, 900]) { await page.waitForTimeout(ms); await page.click("button"); } await page.waitForTimeout(200); const tick = await page.evaluate(() => globalThis.playing.s.tick); await page.waitForTimeout(200); assert.deepEqual(wrong, [], wrong.join("\n")); assert.ok(await page.evaluate(() => globalThis.playing.s.tick) > tick, "it froze"); });
  for (const { folder } of Object.values(GAMES)) await t.test(folder, async t => {
    const { page, wrong } = await open(folder, () => { delete CanvasRenderingContext2D.prototype.roundRect; }), tick = () => page.evaluate(() => globalThis.playing.s.tick), swipe = async () => { await page.mouse.move(150, 480); await page.mouse.down(); await page.mouse.move(210, 420, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400); };
    t.after(() => page.close()); // Pages left open slow down the next game.
    await swipe(); assert.deepEqual(wrong, [], "it needs a brush an older phone has not got"); await page.waitForFunction(() => globalThis.playing.s.tick > 0, null, { timeout: 20000 }).catch(() => assert.fail("the first touch never started the game"));
    await page.evaluate(() => {
      const ways = [[CanvasRenderingContext2D, "arc"], ...["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"].map(name => [WebGL2RenderingContext, name])].map(([{ prototype }, name]) => [prototype, name, prototype[name]]);
      for (const [brush, name] of ways) brush[name] = () => { for (const [brush, name, real] of ways) brush[name] = real; throw new Error("one bad picture"); }; // Whichever comes first.
    }); for (let i = 0; !wrong.length && i < 100; i++) await page.waitForTimeout(50); assert.equal(wrong.length, 1, wrong.join("\n") || "the bad picture never came"); // Only what moves after it counts.
    const was = await tick(); await page.waitForFunction(was => globalThis.playing.s.tick > was, was, { timeout: 5000 }).catch(() => assert.fail("one bad picture ended the game")); assert.equal(wrong.length, 1, wrong.join("\n")); assert.match(wrong[0], new RegExp("^on \\S+/next/" + folder + "/\\S*: Error: one bad picture\n *at "), "an error on a page does not say where it came from");
  });
  for (const folder of ["whiptail", "one-pearl"]) await t.test("a file dropped on " + folder + " is not a match", async () => {
    const { page } = await open(folder); const same = await page.evaluate(async () => { const was = globalThis.playing.s, data = new DataTransfer(); data.items.add(new File([JSON.stringify({ seed: 1, ticks: 9, mode: "rival", log: [[0, "d", 1, 1]] })], "a.json")); const e = new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }); document.querySelector("canvas").dispatchEvent(e); await new Promise(r => setTimeout(r, 200)); return [globalThis.playing.s === was, globalThis.playing.log.length, e.defaultPrevented]; }); assert.deepEqual(same, [true, 0, true]);
  });
});
test("a button and the recording switch answer the lift of a finger once, with a click after it, without one, and by key", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(); await page.goto(url + "?game=puff"); await page.waitForFunction(() => !document.querySelector("header").className);
  const off = () => page.textContent("#off"), held = () => page.isVisible("#sheet"), act = (find, kinds) => page.evaluate(([find, kinds]) => {
    const it = document.getElementById(find), { x, y, width, height } = it.getBoundingClientRect(), at = { bubbles: true, isPrimary: true, button: 0, clientX: x + width / 2, clientY: y + height / 2 };
    for (const kind of kinds) (kind === "click" && document.elementFromPoint(at.clientX, at.clientY) || it).dispatchEvent(new (kind === "click" ? MouseEvent : PointerEvent)(kind, { ...at, detail: +(kind === "click") }));
  }, [find, kinds]);
  assert.equal(await off(), "Turn off"); await act("off", ["pointerdown", "pointerup"]); assert.equal(await off(), "Turn on", "no click came"); await act("off", ["pointerdown", "pointerup", "click"]); assert.equal(await off(), "Turn off", "a click came too");
  await act("off", ["pointerdown", "pointercancel"]); await act("off", ["pointerup"]); assert.equal(await off(), "Turn off", "a finger that scrolls presses nothing");
  // After the lift another button may lie where the finger was. The click must not press that one too.
  await act("mark", ["pointerdown", "pointerup", "click"]); assert.equal(await held(), true); await act("on", ["pointerdown", "pointerup", "click"]); assert.equal(await held(), false);
  await act("mark", ["pointerdown", "pointerup"]); await page.evaluate(() => document.querySelector("#on").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }))); assert.equal(await held(), true, "the click of the sign let the game go on");
  // By key at once after a tap. And a click that comes a second late still belongs to its lift.
  await page.focus("#off"); await page.keyboard.press("Enter"); assert.equal(await off(), "Turn on", "by key");
  await act("off", ["pointerdown", "pointerup"]); await page.waitForTimeout(1000); await act("off", ["click"]); assert.equal(await off(), "Turn off", "a late click");
});
test("old addresses still lead to their games, and every way out leads to the list", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(), at = () => page.url().replace(url, "/"), list = () => page.waitForFunction(() => document.title === "Games" && document.querySelector("#list")?.hidden === false), out = async () => { await page.tap("#mark"); await page.tap("#all"); await list(); }, game = name => page.waitForFunction(name => document.title === name && document.querySelector("iframe"), name);
  await page.goto(url + "next/?game=hitch"); await game("Hitch"); assert.equal(at(), "/?game=hitch"); await out(); assert.equal(at(), "/?list");
  // Somebody who came by a link finds the list with Back too, also from behind the sign.
  for (const held of [false, true]) { await page.goto(url + "?game=hitch"); await game("Hitch"); await page.touchscreen.tap(195, 300); if (held) await page.tap("#mark"); await page.goBack(); await list(); assert.equal(at(), "/?list"); assert.equal(await page.isVisible("#sheet"), false); await page.evaluate(() => localStorage.clear()); }
  // The click of the finger that lifted from All games may land on the link that is now under it.
  const click = detail => page.evaluate(detail => { document.querySelector("#list a").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail })); }, detail);
  await page.goto(url + "?game=hitch"); await game("Hitch"); await page.evaluate(() => { for (const kind of ["pointerdown", "pointerup"]) document.querySelector("#all").dispatchEvent(new PointerEvent(kind, { bubbles: true, isPrimary: true, button: 0 })); }); await list(); await click(1); await page.waitForTimeout(300); assert.equal(at(), "/?list", "a late click left the page");
  await page.goto(url + "next/?list"); await list(); assert.equal(at(), "/?list"); await page.goto(url + "?game=nosuch"); await list(); await page.goto("about:blank");
  await page.goto(url + "#root"); await page.waitForFunction(() => globalThis.lab?.desk.game?.id === "root"); assert.equal(at(), "/early.html#root"); await page.goto(url + "?inside"); await page.waitForFunction(() => globalThis.lab); await page.goto("about:blank");
  // From the list into a game and back with the phone: the list is where it was left. Only a low screen has to scroll.
  await page.setViewportSize({ width: 568, height: 320 }); await page.goto(url + "?list"); await list(); await page.evaluate(() => { document.querySelector("#list").scrollTop = 50; }); await page.locator("#games a", { hasText: "Hitch" }).tap(); await game("Hitch"); await page.goBack(); await list(); assert.ok(await page.evaluate(() => document.querySelector("#list").scrollTop) > 40); await page.setViewportSize({ width: 390, height: 664 });
  await page.goForward(); await game("Hitch"); await out(); assert.equal(at(), "/?list");
  await page.goto("about:blank"); await page.goto(url + "?list"); await list(); await page.locator("#list a", { hasText: "Swallow Me" }).tap(); await page.waitForFunction(() => globalThis.lab?.desk.game?.id === "swallow"); await page.evaluate(() => { setTimeout(() => globalThis.lab.go("home"), 50); }); await list(); assert.equal(at(), "/?list"); await page.evaluate(() => { setTimeout(() => history.back(), 50); }); await page.waitForURL("about:blank"); // Not a second list, and not the earlier page.
  await page.goto(url + "early.html?alone#swallow"); await page.waitForFunction(() => globalThis.lab?.desk.game?.id === "swallow"); await page.evaluate(() => { setTimeout(() => globalThis.lab.go("home"), 50); }); await list(); assert.equal(at(), "/?list");
});
// What a player may count on while a game runs. It throws when the line about recording cannot be read
// in full, or its switch cannot be touched or does not switch, one touch away from the game.
async function reach(page) {
  const clear = q => page.evaluate(q => { const it = document.querySelector(q), { x, y, width, height } = it.getBoundingClientRect(), seen = [[.5, .5], [.1, .3], [.9, .7]].every(([a, b]) => { const top = document.elementFromPoint(x + width * a, y + height * b); return top && (it === top || it.contains(top)); }); return { seen, width, height, inside: x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight, shown: it.checkVisibility({ opacityProperty: true, visibilityProperty: true }) }; }, q);
  const ready = async q => { const at = await clear(q); assert.ok(at.seen && at.inside && at.shown, q + " cannot be reached: " + JSON.stringify(at)); return at; }, big = async q => { const at = await ready(q); assert.ok(at.width >= 44 && at.height >= 44, q + " is too small to touch"); };
  await big("#mark"); await page.touchscreen.tap(...await page.evaluate(() => { const { x, y, width, height } = document.querySelector("#mark").getBoundingClientRect(); return [x + width / 2, y + height / 2]; }));
  await ready("#record"); assert.equal(await page.textContent("#record"), "Plays are recorded without names, to make the games better."); await big("#off");
  const quiet = () => page.evaluate(() => [localStorage.getItem("lab:quiet"), localStorage.getItem("lab:phone")]);
  await page.locator("#off").tap({ timeout: 2000 }); assert.deepEqual(await quiet(), ["true", "null"]); assert.equal(await page.textContent("#record"), "From now on, no plays are recorded."); await page.locator("#off").tap({ timeout: 2000 }); assert.equal((await quiet())[0], "false");
}
test("while a game runs there is one sign over it, and the line about recording and its switch are one touch away in every game", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), page = await context.newPage(), ready = () => page.waitForFunction(() => !document.querySelector("header").className && document.querySelector("iframe")?.contentWindow.playing?.s);
  const over = () => page.evaluate(() => [...document.querySelectorAll("body *")].filter(it => !it.closest("svg") && it.checkVisibility({ visibilityProperty: true }) && it.getBoundingClientRect().height && !["MAIN", "IFRAME"].includes(it.tagName)).map(it => it.id));
  // The first game on a phone, opened by a link, stands under the line until it was read or a match was played.
  await page.goto(url + "?game=doublecross"); await ready(); assert.deepEqual(await over(), ["", "told", "record", "off", "fine", "mark"]); await page.tap("#fine"); assert.deepEqual(await over(), ["mark"]);
  // Nobody who came by the list sees it again, for it stood over the list.
  await page.evaluate(() => localStorage.clear()); await page.goto(url + "?list"); await page.waitForFunction(() => !document.querySelector("header").className); assert.ok(await page.isVisible("#record") && await page.isVisible("#off")); await page.locator("#games a").first().tap(); await ready(); await page.waitForFunction(() => !document.querySelector("#way")); assert.deepEqual(await over(), ["mark"]);
  const places = new Set();
  for (const [id, { name }] of Object.entries(GAMES)) {
    await page.goto(url + "?game=" + id); await ready(); assert.deepEqual(await over(), ["mark"], id);
    const { mark, frame, own } = await page.evaluate(() => { const box = it => { const { x, y, width, height } = it.getBoundingClientRect(); return [x, y, width, height]; }, view = document.querySelector("iframe").contentWindow, mark = box(document.querySelector("#mark")); return { mark, frame: box(document.querySelector("iframe")), own: [...view.document.querySelectorAll("button")].filter(it => it.checkVisibility({ visibilityProperty: true })).map(it => it.id) }; });
    places.add(String(mark)); assert.deepEqual(frame, [0, 0, 390, 664], id + " does not have the whole screen"); assert.deepEqual(own, [], id + " shows signs of its own during play");
    await reach(page); assert.equal(await page.textContent("#name"), name);
    const tick = () => page.evaluate(() => document.querySelector("iframe").contentWindow.playing.s.tick), was = await tick(); await page.waitForTimeout(150); assert.equal(await tick(), was, id + " ran on behind the sheet");
    const loud = () => page.textContent("#sound"); assert.equal(await loud(), "Sound on", id); await page.tap("#sound"); assert.equal(await loud(), "Sound off", id + " cannot be made quiet"); assert.ok(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.muted)); await page.tap("#on"); assert.deepEqual(await over(), ["mark"], id);
  }
  assert.equal(places.size, 1, "the sign is not at the same place in every game");
  // What only one game has stands behind the sign too, and one touch does it, also in the middle of a match.
  const wide = () => page.evaluate(() => { const [on, off] = ["#on", "#off"].map(q => { const { x, width } = document.querySelector(q).getBoundingClientRect(); return x + width / 2; }); return Math.abs(on - off); });
  await page.goto(url + "?game=unfell"); await ready(); await page.touchscreen.tap(195, 300); await page.waitForTimeout(400); await page.tap("#mark"); assert.ok(await wide() < 1, "the switch stands beside the middle");
  assert.deepEqual(await page.locator("#sheet .more").allTextContents(), ["Show me the move", "New game for two", "Share this fall"]); await page.locator("#sheet .more").nth(1).tap();
  assert.ok(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.s.pair)); assert.deepEqual(await over(), ["mark"]);
  await page.tap("#mark"); assert.equal(await page.locator("#sheet .more").nth(1).textContent(), "New game against Violet"); await page.tap("#on");
  for (const id of ["whiptail", "onepearl"]) for (const [says, mode] of [["Empty pool", "solo"], ["Face rival", "rival"]]) {
    if (mode === "solo") { await page.goto(url + "?game=" + id); await ready(); } await page.tap("#mark"); assert.deepEqual(await page.locator("#sheet .more").allTextContents(), [says], id);
    await page.locator("#sheet .more").tap(); assert.equal(await page.evaluate(() => document.querySelector("iframe").contentWindow.playing.s.mode), mode, id);
  }
  // The check has teeth. Each of these takes the line, the switch or the way to them.
  for (const broken of ["#told{display:none!important}", "#record{visibility:hidden}", "#sheet #told{transform:translateY(900px)}", "#off{pointer-events:none}", "#mark{display:none}", "#off{min-height:0!important;height:20px!important}", "iframe{z-index:2}"]) {
    await page.goto(url + "?game=onepearl"); await ready(); await page.addStyleTag({ content: broken }); await assert.rejects(reach(page), undefined, broken + " was not noticed");
  }
});
test("the radio's links say what they open: the games open the front door, and All games the list", () => {
  const radio = readFileSync(new URL("../public/index.html", import.meta.url), "utf8"), links = Object.fromEntries([...radio.matchAll(/<a [^>]*href="(\/play\/[^".]*)"[^>]*>([^<]+)</g)].map(([, to, says]) => [says, to]));
  assert.deepEqual(links, { "Phone games": "/play/", "All games": "/play/?list" });
});
test("the bare address is the front door: Second Splash under the line about recording, the list behind it, and Back leaves", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url, kept } = await lab(t), phone = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, wait = ms => new Promise(r => setTimeout(r, ms)); let before;
  // One lagoon at a time: those of the parts before would take the pictures from this one.
  const visit = async script => { await before?.close(); const context = before = await browser.newContext(phone), page = await context.newPage(), asked = []; page.setDefaultTimeout(20000); if (script) await page.addInitScript(script); page.on("request", r => asked.push(new URL(r.url()).pathname));
    return { page, asked, at: () => page.url().replace(url, "/"), lagoon: () => page.waitForFunction(() => document.title === "Second Splash" && document.querySelector("iframe")?.contentWindow.playing?.s && !document.querySelector("header").className), list: () => page.waitForFunction(() => document.title === "Games" && !document.querySelector("#list").hidden && !document.querySelector("iframe")) }; };
  await t.test("the way in, through the list and out again", async () => {
    // Somebody comes from another page, as from the radio's own link. That one has pictures of its own, which do not count.
    const { page, asked, at, lagoon, list } = await visit(); await page.goto(url + "climb.html"); await page.waitForSelector("body[data-ready]"); asked.length = 0; const steps = await page.evaluate(() => history.length); await page.evaluate(() => { const it = document.createElement("a"); it.href = "/"; document.body.append(it); it.click(); });
    await lagoon(); assert.equal(at(), "/"); assert.equal(await page.isVisible("#list"), false); assert.ok(await page.isVisible("#record") && await page.isVisible("#off"), "nobody was told of the recording"); assert.equal(await page.isVisible("#others"), false); assert.deepEqual(asked.filter(q => /art\/[a-z]+\.webp/.test(q)), [], "the pictures of a list that nobody sees were loaded");
    await reach(page); await page.tap("#on"); for (let i = 0; i < 3; i++) { await page.tap("#mark"); await page.tap("#all"); await list(); assert.equal(at(), "/?list"); await page.goBack(); await lagoon(); assert.equal(at(), "/"); }
    // From the list into a game: Back and All games lead to the list, and the list to the door.
    await page.tap("#mark"); await page.tap("#all"); await list(); await page.locator("#games a", { hasText: "Unfell" }).tap(); await page.waitForFunction(() => document.title === "Unfell"); assert.equal(at(), "/?game=unfell"); await page.tap("#mark"); await page.tap("#all"); await list(); assert.equal(at(), "/?list");
    assert.equal(await page.evaluate(() => history.length), steps + 3, "each turn left another step behind"); await page.goBack(); await lagoon(); await page.goBack(); await page.waitForURL(url + "climb.html");
  });
  await t.test("somebody who follows the serpent finds the race behind them, and the list where it was", async () => {
    const { page, asked, at, lagoon, list } = await visit(), hitch = () => page.waitForFunction(() => document.title === "Hitch" && document.querySelector("iframe")?.contentWindow.playing?.s);
    await page.goto(url); await lagoon(); const steps = await page.evaluate(() => history.length); assert.ok(!asked.some(q => q.includes("/hitch/")), "Hitch was loaded before anybody followed");
    const follow = async () => { await page.evaluate(() => { const game = document.querySelector("iframe").contentWindow; game.setTimeout(() => game.parent.trail.follow("hitch")); }); await hitch(); assert.equal(at(), "/?game=hitch"); };
    await follow(); await page.goBack(); await lagoon(); assert.equal(at(), "/"); await follow(); assert.equal(await page.evaluate(() => history.length), steps + 1);
    await page.tap("#mark"); await page.tap("#all"); await list(); assert.equal(at(), "/?list"); await page.goBack(); await lagoon(); assert.equal(at(), "/");
  });
  await t.test("a reload keeps the place, and a link to one game never meets the door", async () => {
    const { page, at, lagoon, list } = await visit(); await page.goto(url); await lagoon(); await page.reload(); await lagoon(); await page.goto(url + "next/"); await lagoon(); assert.equal(at(), "/"); await page.goto(url + "?list"); await list(); await page.reload(); await list();
    await page.goto("about:blank"); await page.goto(url + "?game=unfell"); await page.waitForFunction(() => document.title === "Unfell"); await page.touchscreen.tap(195, 300); await page.goBack(); await list(); assert.equal(at(), "/?list"); await page.goBack(); await page.waitForURL("about:blank");
  });
  // Pictures come five times as fast here once the game has begun, so 25 seconds are five.
  const quick = () => { const real = requestAnimationFrame.bind(globalThis); let more = 0, was = 0; globalThis.requestAnimationFrame = f => real(now => { if (now > was) { if (globalThis.document.querySelector("iframe")?.contentWindow.playing?.ready) { more += 4 * (now - was); globalThis.drawn = (globalThis.drawn ?? 0) + Math.min(1000, 5 * (now - was)); } was = now; } f(now + more); }); };
  await t.test("the way to the other games comes after a race, and to somebody who gets nothing right", async () => {
    const { page, lagoon, list } = await visit(quick), shown = () => page.isVisible("#others"), set = work => page.evaluate(work), here = () => page.waitForFunction(() => !document.querySelector("#others").hidden, null, { timeout: 15000 });
    await page.goto(url); await lagoon(); await wait(1000); assert.equal(await shown(), false); await here(); const { width, height } = await page.locator("#others").boundingBox(); assert.ok(width >= 44 && height >= 44); await reach(page); assert.equal(await shown(), false, "it stands over the sheet"); await page.tap("#on");
    await set(() => { document.querySelector("iframe").contentWindow.playing.s.score[0] = 1; }); await wait(300); assert.equal(await shown(), false, "it stays for somebody who can play"); await wait(1500); assert.equal(await shown(), false);
    await set(() => { document.querySelector("iframe").contentWindow.playing.s.over = true; }); await here(); await page.tap("#others"); await list();
    // Not in a game that somebody chose.
    await page.goto(url + "?game=secondsplash"); await lagoon(); await wait(7500); assert.equal(await shown(), false);
  });
  await t.test("somebody who puts the phone away starts from nothing", async () => {
    // The door counts pictures, so this does too: a slow machine draws fewer in the same time.
    const { page, lagoon } = await visit(quick), shown = () => page.isVisible("#others"); await page.goto(url); await lagoon();
    const draws = async ms => { const from = await page.evaluate(() => globalThis.drawn ?? 0); await page.waitForFunction(to => globalThis.drawn >= to, from + ms, { polling: 50, timeout: 30000 }); };
    await draws(15000); assert.equal(await shown(), false);
    // Some browsers go on drawing a page that nobody sees, so the pictures do not stop here either.
    const away = gone => page.evaluate(gone => { Object.defineProperty(document, "hidden", { configurable: true, value: gone }); document.dispatchEvent(new Event("visibilitychange")); }, gone);
    await away(true); await draws(30000); assert.equal(await shown(), false, "the time in the pocket counts");
    await away(false); await draws(15000); assert.equal(await shown(), false, "the time from before still counts"); await draws(12000); assert.equal(await shown(), true);
  });
  // Another page is behind the door, so Back shows whether the dead game left a step.
  const shut = async (prepare, script) => { const it = await visit(script); await prepare?.(it.page); await it.page.goto(url + "climb.html"); await it.page.evaluate(() => { location.href = "/"; }); await it.page.waitForFunction(() => document.querySelector("iframe") || document.title === "Games"); return it; };
  const past = async ({ page, at, list }) => {
    await list(); assert.equal(at(), "/?list"); await page.locator("#games a", { hasText: "Unfell" }).tap(); await page.waitForFunction(() => document.title === "Unfell"); await page.goBack(); await list();
    await page.evaluate(() => { history.pushState(null, "", "/"); dispatchEvent(new PopStateEvent("popstate")); }); await list(); assert.equal(at(), "/?list", "the dead game is in the door again"); await page.goBack(); await list(); await page.goBack(); await page.waitForURL(url + "climb.html");
  };
  await t.test("a phone without WebGL gets the list at once", async () => {
    const it = await shut(null, () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : real.call(this, kind, ...a); }; }); await it.page.waitForFunction(() => document.title === "Games", null, { timeout: 6000 }); await past(it);
  });
  await t.test("a game that never comes makes room for the list after eight seconds", async () => {
    const it = await shut(page => page.route("**/second-splash/page.mjs", r => r.abort())); await wait(6000); assert.equal(await it.page.title(), "Second Splash"); await past(it);
  });
  await t.test("a game that is only slow is never taken away", async () => {
    const it = await shut(page => page.route("**/second-splash/page.mjs", async r => { const got = await r.fetch(), text = await got.text(), slow = text.replace("get ready() { return ", "get ready() { return performance.now() > 6000 && "); assert.notEqual(slow, text); await r.fulfill({ response: got, body: slow }); }));
    await it.page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.playing?.ready, null, { timeout: 12000 }); await wait(4000); assert.equal(await it.page.title(), "Second Splash"); assert.equal(it.at(), "/");
  });
  await t.test("the records tell a visit by the front door", async () => {
    const { page, lagoon } = await visit(); await page.goto(url); await lagoon(); await page.touchscreen.tap(195, 500); await wait(600); await page.goto("about:blank"); await wait(600);
    const [it] = gather({ trace: (await kept("trace")).slice(-6), play: [] }).slice(-1), events = it.events.filter(e => e.kind === "do"); assert.equal(events[0].name, "open"); assert.equal(events[0].game, "secondsplash");
  });
});
test("a second finger on the sign stops the game at once, and no finger that lifts presses what lies under it", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), wait = ms => new Promise(r => setTimeout(r, ms));
  const open = async id => {
    const page = await context.newPage(), cdp = await context.newCDPSession(page); page.setDefaultTimeout(20000); await page.goto(url + "?game=" + id); await page.waitForFunction(() => !document.querySelector("header").className && document.querySelector("iframe")?.contentWindow.playing?.s);
    // The fingers that are down after this, each [id, x, y]. One that is missing has lifted.
    let down = []; const hands = async (...points) => { const gone = down.filter(([id]) => !points.some(p => p[0] === id)); await cdp.send("Input.dispatchTouchEvent", { type: gone.length ? "touchEnd" : points.length > down.length ? "touchStart" : "touchMove", touchPoints: (gone.length ? gone : points).map(([id, x, y]) => ({ id, x, y })) }); down = points; await wait(60); };
    const middle = q => page.evaluate(q => { const { x, y, width, height } = document.querySelector(q).getBoundingClientRect(); return [x + width / 2, y + height / 2]; }, q), game = work => page.evaluate(work => { const { s, log } = document.querySelector("iframe").contentWindow.playing; return work === "tick" ? s.tick : work === "log" ? log.map(row => row.find(it => typeof it === "string")) : null; }, work);
    return { page, hands, middle, game };
  };
  for (const id of ["doublecross", "unfell", "puff"]) await t.test(GAMES[id].name, async () => {
    const { page, hands, middle, game } = await open(id); if (await page.isVisible("#fine")) await page.tap("#fine");
    await page.tap("#mark"); const all = await middle("#all"), sign = await middle("#mark"); await page.tap("#on"); await page.touchscreen.tap(195, 300); await wait(700);
    // The first finger holds the game exactly where All games will lie.
    const a = [1, all[0], all[1]], pulled = [1, all[0] + 8, all[1] + 4]; await hands(a); await hands(pulled); await wait(150); const rows = (await game("log")).length; assert.ok(rows, "the finger did not hold the game");
    await hands(pulled, [2, ...sign]); assert.ok(await page.isVisible("#sheet"), "the second finger did not stop it"); const last = (await game("log")).at(-1), was = await game("tick"); assert.ok(!["u", "up"].includes(last), "the held finger threw: " + last);
    await hands(pulled); assert.ok(await page.isVisible("#sheet"), "the lift from the sign closed the sheet"); await hands(); await wait(400); assert.ok(await page.isVisible("#sheet"), "the lift of the held finger pressed a button"); assert.equal(await page.title(), GAMES[id].name); assert.equal(await game("tick"), was);
    await page.tap("#on"); assert.ok(await page.isVisible("#ring")); await wait(700); assert.equal(await game("tick"), was, "it did not wait for the finger"); await hands([1, 195, 400]); await wait(300); assert.ok(await game("tick") > was); assert.equal(await page.isVisible("#ring"), false); await hands();
    // One quick tap alone does it too, and a click that comes after it presses nothing.
    await page.touchscreen.tap(...sign); assert.ok(await page.isVisible("#sheet")); await page.evaluate(() => document.querySelector("#all").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }))); await wait(200); assert.ok(await page.isVisible("#sheet"), "a late click pressed All games");
    // A click without a finger, by key or by a screen reader, does.
    await page.evaluate(() => document.querySelector("#on").click()); assert.equal(await page.isVisible("#sheet"), false); await page.close();
  });
  await t.test("the line about recording leaves after a whole match, and never while a finger is on the game", async () => {
    await context.clearCookies(); const { page, hands, middle } = await open("doublecross"); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => !document.querySelector("header").className && document.querySelector("iframe")?.contentWindow.playing?.s);
    const there = () => page.isVisible("#record"), high = () => page.evaluate(() => document.querySelector("iframe").getBoundingClientRect().y); const top = await high(); assert.ok(top >= 44);
    const a = [1, 195, 420]; await hands(a); await hands([1, 215, 400]); assert.ok(await there()); await page.evaluate(() => { const { s } = document.querySelector("iframe").contentWindow.playing; s.winner = 1; s.over = true; }); await wait(300); assert.equal(await high(), top, "the game jumped under the finger");
    await hands(); await wait(300); assert.equal(await there(), false); assert.equal(await high(), 0);
    // OK while the game is held: it is taken, and the line goes as the finger lifts.
    await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => !document.querySelector("header").className && document.querySelector("iframe")?.contentWindow.playing?.s);
    const fine = await middle("#fine"); await hands(a); await hands(a, [2, ...fine]); await hands(a); await wait(200); assert.equal(await page.evaluate(() => localStorage.getItem("lab:notice")), "true"); assert.equal(await high(), top); await hands(); await wait(200); assert.equal(await high(), 0); await page.close();
  });
});

test("every shader of a race in Second Splash has reached a dot of the glass before the first touch, by day and at night", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  // Some phones finish a shader only when it reaches a dot for the first time.
  const { browser, url } = await lab(t);
  for (const tide of [1, 2]) {
    const page = await (await browser.newContext({ viewport: { width: 195, height: 350 } })).newPage(); page.setDefaultTimeout(60000);
    await page.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype, { useProgram, linkProgram } = P, all = window.shaders = []; let now = null;
      P.linkProgram = function (it) { all.push(Object.assign(it, { asked: [], card: this })); linkProgram.call(this, it); }; P.useProgram = function (it) { now = it; useProgram.call(this, it); };
      for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) { const draw = P[f]; P[f] = function (...a) {
        if (!now || now.asked.length > 59) return draw.apply(this, a); const q = this.createQuery(); this.beginQuery(this.ANY_SAMPLES_PASSED, q); draw.apply(this, a); this.endQuery(this.ANY_SAMPLES_PASSED); now.asked.push(q);
      }; }
    });
    await page.goto(url + "next/second-splash/index.html?seed=5&quiet&level=4&tide=" + tide); await page.waitForFunction(() => document.body.classList.contains("ready") && shaders.filter(it => it.asked.length).length > 20);
    await page.waitForFunction(() => { const { length } = shaders.filter(it => it.asked.length), was = window.was; window.was = length; return was === length; }, null, { polling: 4000 });
    const dry = await page.evaluate(() => shaders.filter(it => it.asked.length && !it.asked.some(q => it.card.getQueryParameter(q, it.card.QUERY_RESULT))).length); assert.equal(dry, 0, dry + " reached none in tide " + tide); await page.close();
  }
});

test("on the end card of Second Splash nothing that can be touched reaches another, with every rival and with the serpent there", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const { browser, url } = await lab(t), page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(30000);
  await page.goto(url + "?game=secondsplash"); await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.playing?.s && document.querySelector("iframe").contentDocument.body.classList.contains("ready"));
  // The card as it stands when everything has come. broken: a rule of style that brings an old mistake back.
  // letters: how much wider and higher than the type of this machine. face: another type. Every phone has a type of its own.
  // BROAD makes the words equally broad on every machine: "Touch to race" of 100 pixels in height comes to ACROSS.
  const BROAD = "broad", ACROSS = 867;
  // signs: the words on the way out, which are others for whoever came out of the sea. The place of both together is measured.
  const clash = (broken = "", letters = 1, face = "", signs = ["All games", "To the sea"]) => page.evaluate(async ([broken, letters, face, BROAD, ACROSS, signs]) => {
    const frame = document.querySelector("iframe"), inner = frame.contentDocument, q = s => inner.querySelector(s), find = id => document.querySelector(id), was = inner.querySelector("#proof"), style = was ?? inner.head.appendChild(Object.assign(inner.createElement("style"), { id: "proof" })), found = [];
    const at = name => import(new URL(name, frame.src).href), { nose, head } = await at("closing.mjs"), { next, target, again, feat } = await at("card.mjs"), { RIVALS } = await at("career.mjs");
    style.textContent = "*{animation:none!important;transition:none!important}" + (face && "*{font-family:" + face + "!important}") + broken; find("#others").style.fontFamily = face; inner.body.classList.add("over", "told"); q("#end").hidden = find("#others").hidden = false; q("#end").className = "scored settled"; q("#daily").hidden = q("#coat").hidden = false;
    if (letters === BROAD) { const { fontWeight, fontFamily } = getComputedStyle(q("#next small")), pen = document.createElement("canvas").getContext("2d"); pen.font = fontWeight + " 100px " + fontFamily; letters = Math.max(1.1, ACROSS / pen.measureText(q("#next small").textContent).width); }
    q("strong").textContent = "Caught and home in one leap"; q("#feat").innerHTML = feat({ name: "Two second splashes in one race", need: 2, have: 0 }); q("#follow").className = "here open said";
    const cards = [...RIVALS.flatMap((name, i) => [["", name, next({ beaten: i }, 0)], ["", "again " + name, again({}, i + 1)]]), ...[null, { won: true, time: "1:23.4" }, { score: 3 }].flatMap(best => ["onward", "today"].map(state => [state, state + " " + JSON.stringify(best), target(best)]))];
    for (const [state, name, words] of cards) {
      for (const it of ["onward", "today"]) inner.body.classList.toggle(it, it === state); q("#who").innerHTML = words;
      const texts = [find("#others"), ...["#end", "#daily", "#follow"].flatMap(id => [...q(id).querySelectorAll("*")])]; for (const it of texts) it.style.fontSize = "";
      const sizes = texts.map(it => parseFloat(getComputedStyle(it).fontSize) * letters); if (letters !== 1) texts.forEach((it, i) => { it.style.fontSize = sizes[i] + "px"; });
      const a = q("#hero").getBoundingClientRect(), place = head(nose({ x: a.x + a.width / 2, y: a.y + a.height / 2, w: a.width, h: a.height })); for (const side in place) q("#follow").style[side] = place[side] + "px";
      // The game begins below the line about recording, so what is measured in it lies that much lower on the glass.
      const down = frame.getBoundingClientRect().top, box = (name, it) => { const r = it.getBoundingClientRect(), y = it.ownerDocument === inner ? down : 0; return { name, left: r.left, right: r.right, top: r.top + y, bottom: r.bottom + y, width: r.width }; };
      // What can be touched of the serpent may be larger than its head.
      const serpent = box("serpent", q("#follow")), room = getComputedStyle(q("#follow"), "::before"), [left, top] = room.content === "none" ? [0, 0] : [parseFloat(room.left), parseFloat(room.top)];
      Object.assign(serpent, { left: serpent.left + left, right: serpent.right - left, top: serpent.top + top, bottom: serpent.bottom - top }); if (Math.min(serpent.right - serpent.left, serpent.bottom - serpent.top) < 43.9) say("serpent is too small for a finger");
      const ways = signs.map(words => { find("#others").textContent = words; return box("All games", find("#others")); }), way = { ...ways[0], left: Math.min(...ways.map(it => it.left)), right: Math.max(...ways.map(it => it.right)), top: Math.min(...ways.map(it => it.top)), bottom: Math.max(...ways.map(it => it.bottom)) };
      const touch = [way, box("pause", find("#mark")), box("today", q("#daily")), box("coat", q("#coat")), box("race", q("#next small")), box("follow", q("#follow b")), serpent], card = [box("feat", q("#feat")), box("who", q("#who")), box("rival", q("#port"))].filter(it => it.width);
      const GAP = 6, meet = (a, b, gap) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap, say = what => found.push(name + ": " + what);
      for (const it of touch) { if (!it.width) say(it.name + " is missing"); if (it.name !== "serpent" && (it.left < 0 || it.right > innerWidth || it.top < 0 || it.bottom > innerHeight)) say(it.name + " leaves the glass"); }
      // The word of the serpent belongs to its head, and the two signs of the list are neighbours.
      touch.forEach((a, i) => { for (const b of touch.slice(i + 1)) if (!(a.name === "follow" && b.name === "serpent") && meet(a, b, a.name === "All games" && b.name === "pause" ? 0 : GAP)) say(a.name + " reaches " + b.name); });
      if (!state && !(q("#port").getBoundingClientRect().width >= 40)) say("rival has no picture");
      for (const a of card) for (const b of touch.slice(0, 4)) if (meet(a, b, 0)) say(a.name + " under " + b.name);
    }
    return found;
  }, [broken, letters, face, BROAD, ACROSS, signs]);
  const WIDE = "'DejaVu Sans',Verdana,sans-serif", faults = [];
  for (const [width, height] of [[300, 650], [300, 540], [360, 640], [360, 780], [390, 664], [390, 844], [568, 320]]) {
    await page.setViewportSize({ width, height });
    // The last two are broader than any type a phone has. On its side the title alone is then higher than the glass.
    for (const [letters, face] of [[1], [1.1], [1, WIDE], [1.1, WIDE], ...width < height ? [[BROAD], [BROAD, WIDE]] : []]) for (const it of await clash("", letters, face)) faults.push(width + " by " + height + ", letters " + letters + (face ? " wide, " : ", ") + it);
    // On its side the phone has the card at the left and All games far from it.
    if (width < height) assert.ok((await clash(".framed #end{padding-bottom:18px!important}")).some(it => it.endsWith("All games reaches race")), "it does not see a card that hangs too low");
  }
  assert.deepEqual(faults, []);
  await page.setViewportSize({ width: 300, height: 650 }); assert.ok((await clash("", 1.1, WIDE, ["Back to the sea"])).some(it => it.endsWith("All games reaches coat")), "it does not see words that are too long");
  assert.ok((await clash("#next{max-width:none!important;padding-right:44px!important}#port{flex:none!important;width:29vw!important}#next small{padding:7px 14px!important;font-size:15px!important}")).includes("Violet: today reaches race"), "it does not see the button under today's water");
  assert.ok((await clash("#port{width:auto!important}")).includes("Violet: rival has no picture"), "it does not see that the picture is gone");
});
