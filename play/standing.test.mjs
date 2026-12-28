import test from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs"; import { mkdtemp, rm, readFile } from "node:fs/promises"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { chromium } from "playwright-core";
import { GAMES, SHOWN } from "./next/games.mjs"; import { shelfOf } from "./kit/shelf.mjs"; import { lit, marks, plays, standing } from "./next/standing.mjs"; import { createLab } from "./serve.mjs";

// A phone with these numbers on it, and what the page says there.
const phone = kept => { const all = { ...kept }; return shelfOf({ get: name => all[name] ?? null, set: (name, value) => (all[name] = value, true) }); };
const seen = (kept, day = "2027-01-05") => { const shelf = phone(kept); return standing(shelf(shelf.stamp()), SHOWN, day); }, of = (kept, id) => seen(kept).find(q => q.id === id), fresh = (kept, day) => seen(kept, day).filter(q => q.fresh).map(q => q.id);
const all = Object.fromEntries(SHOWN.map(([id]) => ["plays:" + id, 3]));

test("every game on the list brings what its card needs, and each number is one that the game keeps", async () => {
  for (const [id, , it] of SHOWN) {
    const words = it.brief.split(" ").length; assert.ok(words > 1 && words < 5 && it.brief.length < 30, id + " has no few words"); assert.match(it.at, /^\d+% \d+%$/);
    if (!it.sign) continue; const { mark, most, what, colours, from } = it.sign; assert.ok(marks(it.sign, 1).includes("</svg>") && !marks(it.sign, 1).includes("undefined"), id + " has an unknown mark " + mark); assert.ok(most > 1 && most < 21 && what && colours.length && from.length);
  }
  const { rolesOf } = await import("./kit/roles.mjs"), { SEASON } = await import("./next/second-splash/career.mjs"), { TIDES } = await import("./next/second-splash/ring.mjs"), rivals = rolesOf("secondsplash").who.length - 1;
  const { sign } = SHOWN.find(([id]) => id === "secondsplash")[2]; assert.equal(sign.most, rivals * TIDES); assert.equal(sign.colours.length, rivals); assert.equal(SEASON, rivals);
});
test("the page has its name in the same lettering as the radio", async () => {
  const { default: mark } = await import("./next/wordmark.mjs"), radio = await readFile(new URL("../public/index.html", import.meta.url), "utf8"), drawn = text => [...text.matchAll(/<path transform="[^"]+" d="[^"]+"/g)].map(it => it[0]);
  assert.ok(drawn(mark).length > 10); assert.deepEqual(drawn(mark), drawn(/<symbol id="jamName"[^]*?<\/symbol>/.exec(radio)[0]));
});
test("a card shows what was done, from the numbers on the phone", () => {
  for (const [kept, id, have] of [
    [{ "progress:secondsplash": { season: 1, beaten: 3 } }, "secondsplash", 3], [{ "progress:secondsplash": { season: 2, beaten: 0 } }, "secondsplash", 5], [{ "progress:secondsplash": { season: 3, beaten: 0 } }, "secondsplash", 10],
    [{ "progress:doublecross": { scars: 4 }, "level:doublecross": 2 }, "doublecross", 4], [{ "level:doublecross": 6 }, "doublecross", 5], [{ "level:takeme": { at: 7 } }, "takeme", 7], [{ "level:takeme": { at: 1 } }, "takeme", 1], [{ "progress:takeme": { won: 9 }, "level:takeme": { at: 7 } }, "takeme", 10], [{ "progress:takeme": { won: 18 }, "level:takeme": { at: 18 } }, "takeme", 19], [{ "level:unfell": 9 }, "unfell", 5],
    [{ "progress:secondsplash": "broken" }, "secondsplash", 0], [{ "progress:doublecross": { scars: "7" } }, "doublecross", 0], [{ "progress:secondsplash": null }, "secondsplash", 0],
  ]) assert.equal(of(kept, id).have, have, JSON.stringify(kept));
  assert.equal(of({}, "hitch").says, "Knot the serpent."); assert.equal(of({ "plays:hitch": 1 }, "hitch").says, "1 play"); assert.equal(of({ "plays:hitch": 12 }, "hitch").says, "12 plays"); assert.equal(of({ ...all, "progress:doublecross": { scars: 4 } }, "doublecross").tells, "4 of 7 Reds beaten.");
  // What was done in private is seen in private, and is gone from the page when recording is on again.
  const apart = { "plays:hitch": 2, "apart:plays:hitch": 6, "level:takeme": { at: 3 }, "apart:level:takeme": { at: 9 } }, own = phone({ ...apart, quiet: true }), open = phone({ ...apart, quiet: false }), view = shelf => shelf(shelf.stamp());
  assert.equal(plays(view(own), "hitch"), 6); assert.equal(plays(view(open), "hitch"), 2); const takeme = SHOWN.find(([id]) => id === "takeme")[2]; assert.equal(lit(view(own), takeme), 9); assert.equal(lit(view(open), takeme), 3);
});
test("one card at most is new: the first game never played, then today's race, then none", () => {
  assert.deepEqual(fresh({}), [], "for a newcomer everything is new"); assert.deepEqual(fresh({ "plays:hitch": 1 }), ["secondsplash"]); assert.deepEqual(fresh({ "plays:secondsplash": 1 }), ["takeme"]); assert.deepEqual(fresh({ ...all, "plays:hitch": 0 }), ["hitch"]);
  const race = (day, career = { season: 1, beaten: 1 }) => ({ ...all, "progress:secondsplash": career, "progress:secondsplash:today": { races: [{ day: "2027-01-03" }, { day }] } });
  assert.deepEqual(fresh(race("2027-01-04")), ["secondsplash"]); assert.equal(of(race("2027-01-04"), "secondsplash").says, "Today's race"); assert.deepEqual(seen(race("2027-01-04")).filter(q => q.race).map(q => q.id), ["secondsplash"]); assert.ok(!seen({ "plays:hitch": 1 }).some(q => q.race), "a game never played opens as it always does"); assert.deepEqual(fresh(race("2027-01-05")), []); assert.deepEqual(fresh(race("2027-01-04", { season: 1, beaten: 0 })), [], "its door is still shut"); assert.deepEqual(fresh({ ...race("2027-01-04"), "plays:unfell": 0 }), ["unfell"]);
  // Two games have one. The second says so when the first was raced, and a lost race counts as raced.
  const climbs = { ...race("2027-01-05"), "level:takeme": { at: 3 }, "progress:takeme": { hands: [1, 2], won: 2 } }; assert.deepEqual(fresh(climbs), ["takeme"]); assert.deepEqual(fresh({ ...climbs, ...race("2027-01-04"), "level:takeme": { at: 3 } }), ["secondsplash"]); assert.deepEqual(fresh({ ...climbs, "progress:takeme:today": { races: [{ day: "2027-01-05", won: false }] } }), []);
});

const browserAt = process.env.CHROME || chromium.executablePath();
test("all six games are on one screen, no sign runs through a name, and what a card shows is sent to nobody", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "standing-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const url = "http://127.0.0.1:" + lab.address().port + "/?list", far = { ...all, "plays:byabreath": 1284, "progress:secondsplash": { season: 2, beaten: 1 }, "progress:doublecross": { scars: 7 }, "level:takeme": { at: 18 }, "level:unfell": 4 };
  // broken: a rule of style that brings a mistake. letters: how much larger they are than here. face: another type. Every phone has one of its own.
  const WIDE = "'DejaVu Sans',Verdana,sans-serif", look = (page, broken = "", letters = 1, face = "") => page.evaluate(([broken, letters, face]) => {
    const style = document.querySelector("#proof") ?? document.head.appendChild(Object.assign(document.createElement("style"), { id: "proof" })), list = document.querySelector("#list"), found = []; style.textContent = (face && "*{font-family:" + face + "!important}") + broken;
    const text = [...document.querySelectorAll("#games b, #games i, #list nav a, #record, #off")]; for (const it of text) it.style.fontSize = ""; const sizes = text.map(it => parseFloat(getComputedStyle(it).fontSize) * letters); text.forEach((it, i) => { it.style.fontSize = sizes[i] + "px"; });
    // Whoever comes reads what is recorded before they choose, and can turn it off there.
    const line = document.querySelector("#record"), off = document.querySelector("#off"), first = document.querySelector("#games a").getBoundingClientRect(), name = document.querySelector("#title a").getBoundingClientRect(), style2 = getComputedStyle(line);
    for (const it of [line, off]) { const r = it.getBoundingClientRect(); if (!it.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || r.height < 16 || r.top < name.bottom || r.bottom > first.top) found.push("the line about recording is not between the name and the first card"); }
    if (parseFloat(style2.fontSize) < 12) found.push("the line about recording is too small"); if (name.top < 0 || name.height < 44 || !document.querySelector("#title span svg")) found.push("the page has no name");
    if (list.scrollHeight > list.clientHeight) found.push("the list has to be scrolled"); if (document.querySelectorAll("#games .new").length > 1) found.push("more than one is new");
    const ink = it => { const r = document.createRange(); r.selectNodeContents(it); return [...r.getClientRects()].filter(q => q.width); };
    for (const card of document.querySelectorAll("#games a")) { const box = card.getBoundingClientRect(), name = card.querySelector("b"), under = card.querySelector("i"), says = name.textContent + ": ", names = ink(name), words = [...ink(under), ...[...under.querySelectorAll("svg")].map(q => q.getBoundingClientRect())];
      if (box.bottom > innerHeight || box.top < 0) found.push(says + "outside the screen"); if (!words.length) found.push(says + "says nothing"); if (names.length > 2) found.push(says + "a name in three lines");
      for (const a of [...names, ...words]) if (a.left < box.left + 8 || a.right > box.right - 8 || a.bottom > box.bottom - 6 || a.top < box.top + 30) found.push(says + "runs out of its card"); for (const a of names) for (const b of words) if (b.top < a.bottom - 5 && b.bottom > a.top) found.push(says + "something runs through the name"); }
    return found;
  }, [broken, letters, face]);
  const faults = [];
  for (const kept of [{}, far]) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(), sent = []; page.on("request", r => sent.push(r.url() + (r.postData() ?? ""))); await page.addInitScript(kept => { for (const name in kept) localStorage.setItem("lab:" + name, JSON.stringify(kept[name])); localStorage.setItem("lab:quiet", "false"); }, kept);
    await page.goto(url); await page.waitForFunction(() => !document.querySelector("#list").hidden && document.querySelector("#title span svg") && document.images.length === 6 && [...document.images].every(it => it.naturalWidth));
    for (const [width, height] of [[300, 560], [360, 640], [390, 664], [430, 740]]) { await page.setViewportSize({ width, height }); for (const [letters, face] of [[1], [1.1], [1, WIDE], [1.1, WIDE]]) for (const it of await look(page, "", letters, face)) faults.push(width + " by " + height + ", letters " + letters + (face ? " wide, " : ", ") + it); }
    for (const [broken, what] of [["header{position:absolute;bottom:0}", "line about recording"], ["#record{visibility:hidden}", "line about recording"], ["#title{display:none}", "no name"], ["#games svg{margin-top:-24px!important}#games i{margin-top:-24px}", "through the name"], ["#games{grid-auto-rows:210px!important}", "scrolled"], ["#games i{white-space:nowrap;font-size:26px!important}", "out of its card"]]) assert.ok((await look(page, broken)).some(it => it.includes(what)), broken + " was not noticed");
    await page.waitForTimeout(300); const { origin } = new URL(url); assert.deepEqual(sent.filter(it => !it.startsWith(origin) || /progress|scars|1284/.test(it)), []); assert.doesNotMatch(await readFile(join(data, "trace.jsonl"), "utf8").catch(() => ""), /progress|scars|1284/);
    // The switch changes whose numbers are seen, at once.
    if (kept === far) { await page.evaluate(() => localStorage.setItem("lab:apart:plays:hitch", "77")); const hitch = () => page.locator("#games a", { hasText: "Hitch" }).locator("i").textContent(); assert.equal(await hitch(), "3 plays"); await page.locator("#off").tap(); assert.equal(await hitch(), "77 plays"); await page.locator("#off").tap(); assert.equal(await hitch(), "3 plays"); }
    await page.close();
  }
  assert.deepEqual(faults, []);
});
test("the card that says Today's race opens it, also after a reload, and the others open as ever", { skip: !existsSync(browserAt) && "no browser here" }, async t => {
  const data = await mkdtemp(join(tmpdir(), "race-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: browserAt }); t.after(async () => { await browser.close(); lab.close(); await rm(data, { recursive: true }); });
  const url = "http://127.0.0.1:" + lab.address().port + "/", page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(20000);
  await page.addInitScript(kept => { for (const name in kept) localStorage.setItem("lab:" + name, JSON.stringify(kept[name])); }, { ...all, "progress:secondsplash": { v: 2, season: 1, beaten: 2, tides: 1 } });
  const card = name => page.locator("#games a", { hasText: name }), day = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.playing?.s).then(() => page.evaluate(() => document.querySelector("iframe").contentWindow.playing.day ?? null)), at = () => page.url().replace(url, "/"), list = () => page.waitForFunction(() => !document.querySelector("#list").hidden && document.querySelector("#games a").href);
  await page.goto(url + "?list"); await list(); assert.match(await card("Second Splash").textContent(), /Today's race/); await card("Second Splash").tap(); assert.match(String(await day()), /^\d{8}$/); assert.equal(at(), "/?game=secondsplash&today");
  await page.reload(); assert.match(String(await day()), /^\d{8}$/); await page.goBack(); await list(); assert.equal(at(), "/?list"); await card("Hitch").tap(); assert.equal(at(), "/?game=hitch"); await page.goBack(); await list();
  // By a link to it the list lies behind it. The front door is the race that everybody gets.
  await page.goto("about:blank"); await page.goto(url + "?game=secondsplash&today"); assert.match(String(await day()), /^\d{8}$/); await page.goBack(); await list(); assert.equal(at(), "/?list"); await page.goto(url); assert.equal(await day(), null);
});
