// What moves over the picture of a game moves by place, size, turn and opacity alone. A phone paints a shadow, a
// filter, a width or a place given as left and top anew for every picture. A real browser says what really moves,
// however a script or a style sheet has brought it about.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GAMES } from "./next/games.mjs";
import { createLab } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();

// Runs in the page. It gives every picture its time, so that a match goes on evenly on a slow machine too.
function watcher() {
  const FREE = new Set(["transform", "translate", "rotate", "scale", "opacity", "offset", "computedOffset", "easing", "composite", "transform-origin", "will-change", "visibility", "display"]);
  const plain = name => name.replace(/[A-Z]/g, c => "-" + c.toLowerCase()), real = performance.now.bind(performance), waits = new Map(), wrong = new Set(), counts = new Map(), moving = new Map(), scratch = [];
  let now = null, asked = 0, picture = 0, seen = null;
  performance.now = () => now ?? real();
  window.requestAnimationFrame = f => { const id = ++asked; waits.set(id, f); if (now === null) setTimeout(() => { if (now === null && waits.delete(id)) f(real()); }, 16); return id; };
  window.cancelAnimationFrame = id => waits.delete(id);
  const say = it => { for (let q = it, out = ""; ; q = q.parentElement) { if (!q || q === document.body) return out || "body"; out = (q.id ? "#" + q.id : q.tagName.toLowerCase() + (typeof q.className === "string" && q.className ? "." + q.className.trim().replace(/\s+/g, ".") : "")) + (out && " " + out); if (q.id) return out; } };
  const rules = text => { const it = scratch[0] ??= document.createElement("i"); it.style.cssText = text ?? ""; return new Map(Array.from(it.style, name => [name, it.style.getPropertyValue(name)])); };
  // Something that changes in every third picture of a short while moves. A word that is written once does not.
  const often = (key, all = counts) => { const it = all.get(key) ?? []; if (it.at(-1) !== picture) it.push(picture); while (it[0] < picture - 12) it.shift(); all.set(key, it); return it.length >= 4; };
  function look(changes) {
    const first = new Map();
    for (const { target, oldValue, attributeName } of changes) if (attributeName === "style" && !first.has(target)) first.set(target, oldValue);
    // A line drawn by numbers is painted anew by each of them. The hand that teaches a newcomer the move draws
    // lines that grow with its pull, small ones and only until the move is known. The ring of the same lesson
    // comes back in a later race for a new skill. Nothing else may.
    for (const { target: it, oldValue, attributeName: name } of changes) if (name !== "style" && it.isConnected && !it.closest(".lesson, #show, #press") && it.getAttribute(name) !== oldValue && often(say(it) + " " + name)) wrong.add(`${say(it)} changes its ${name} in every picture`);
    for (const [it, old] of first) {
      if (!it.isConnected || it.tagName === "CANVAS") continue;
      const was = rules(old), is = rules(it.getAttribute("style"));
      for (const name of new Set([...was.keys(), ...is.keys()])) {
        if (was.get(name) === is.get(name)) continue;
        if (often(it, moving)) seen.add(it);
        if (!FREE.has(name) && often(say(it) + " " + name)) wrong.add(`${say(it)} changes ${name} in every picture`);
      }
    }
    for (const a of document.getAnimations()) {
      const it = a.effect?.target; if (!it?.isConnected || a.playState === "finished") continue;
      if (a.playState === "running") seen.add(it);
      for (const frame of a.effect.getKeyframes()) for (const name of Object.keys(frame)) if (!FREE.has(name) && !FREE.has(plain(name)) && frame[name] !== null) wrong.add(`${say(it)} animates ${plain(name)}`);
    }
    // A shadow made by a filter is painted anew when anything inside it moves.
    for (const it of seen) for (let q = it.parentElement; q; q = q.parentElement) if (getComputedStyle(q).filter !== "none") wrong.add(`${say(q)} has a filter, and ${say(it)} moves in it`);
  }
  const eye = new MutationObserver(() => {});
  window.watch = {
    begin() { now = real(); seen = new Set(); eye.observe(document, { subtree: true, attributes: true, attributeFilter: ["style", "d", "points", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "width", "height"], attributeOldValue: true }); },
    step(ms) { now += ms; picture++; seen.clear(); const due = [...waits.values()]; waits.clear(); for (const f of due) f(now); look(eye.takeRecords()); },
    get wrong() { return [...wrong]; },
  };
}

async function browse(work) {
  const data = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "moves-")), lab = createLab({ data });
  await new Promise(done => lab.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch({ executablePath: browserAt, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try { await work(browser, `http://127.0.0.1:${lab.address().port}/`); } finally { await browser.close(); lab.close(); rmSync(data, { recursive: true, force: true }); }
}

test("the watcher sees every way to move what a phone must paint anew", { skip: !existsSync(browserAt) && "no browser here" }, () => browse(async (browser, url) => {
  const page = await browser.newPage(); await page.addInitScript(watcher); await page.goto(url + "kit/still.mjs");
  const wrong = await page.evaluate(() => {
    document.documentElement.innerHTML = `<head><style>@keyframes a-glow{to{box-shadow:0 0 9px red}} @keyframes fine{to{transform:scale(2);opacity:.5}} @keyframes only-large{to{filter:blur(2px)}}
      @media(min-width:1px){#media{animation:only-large 1s infinite}} #dashed{animation:a-glow 1s infinite} #fine{animation:fine 1s infinite} #fade{transition:box-shadow 1s} #shade{filter:drop-shadow(0 1px 1px red)}</style></head>
      <body>${["dashed", "media", "fade", "waapi", "set", "assign", "left", "text", "third", "fine", "place", "once"].map(id => `<p id="${id}">x</p>`).join("")}<svg><path id="line" d="M0 0"/></svg><div class="lesson"><svg><path id="taught" d="M0 0"/></svg><p id="lit">x</p></div><div id="shade"><p id="inner">x</p></div></body>`;
    const find = id => document.getElementById(id); let n = 0; getComputedStyle(find("fade")).boxShadow; find("fade").style.boxShadow = "0 0 9px red";
    find("waapi").animate([{ textShadow: "none" }, { textShadow: "0 0 9px red" }], 1000);
    const draw = () => { n++; find("set").style.setProperty("filter", `blur(${n}px)`); Object.assign(find("assign").style, { boxShadow: `0 0 ${n}px red` }); find("left").style.left = n + "px"; if (n % 3 === 0) find("third").style.top = n + "px"; for (const id of ["line", "taught"]) find(id).setAttribute("d", `M0 0L${n} 9`); find("lit").style.left = n + "px"; find("text").style.cssText = `width:${n}px`; find("place").style.transform = `translate(${n}px)`; find("place").style.opacity = 1 / n; if (n === 3) find("once").style.top = "4px"; find("inner").style.transform = `translate(${n}px)`; requestAnimationFrame(draw); };
    requestAnimationFrame(draw); watch.begin(); for (let i = 0; i < 20; i++) watch.step(16); return watch.wrong;
  });
  for (const id of ["dashed", "media", "fade", "waapi", "set", "assign", "left", "text", "third", "line", "lit", "shade"]) assert.ok(wrong.some(q => q.startsWith("#" + id + " ")), id + " was missed: " + wrong.join("; "));
  for (const id of ["fine", "place", "once", "taught"]) assert.ok(!wrong.some(q => q.startsWith("#" + id + " ")), id + " moves as it should: " + wrong.join("; "));
}));

// They stand there only while a lift would reach the gold, too rarely for the short match below. So the one who writes
// them gets a finger that moves.
test("the words at the finger follow it by place alone", { skip: !existsSync(browserAt) && "no browser here" }, () => browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 300, height: 560 } }); page.setDefaultTimeout(60000); await page.addInitScript(watcher);
  await page.goto(`${url}next/${GAMES.secondsplash.folder}/index.html?quiet&seed=3`); await page.waitForFunction(() => globalThis.playing?.s);
  // The fish and the gold are far below, for the words make way for both.
  const { places, wrong } = await page.evaluate(async () => {
    const at = location.pathname.replace(/[^/]*$/, ""), { teller } = await import(at + "tell.mjs"), { s } = playing, tell = teller({ screen: p => ({ x: 150 + p.x, y: 540 + p.y }) }), say = document.querySelector("#say"), places = new Set();
    window.requestAnimationFrame = () => 0; watch.begin();
    for (let i = 0; i < 14; i++) { tell.draw({ s, waiting: 0, word: "Let go!", pass: true, finger: { x: 100 + 6 * i, y: 300 + 4 * i } }); const r = say.getBoundingClientRect(); places.add(r.x + " " + r.y); watch.step(16); }
    return { places: places.size, wrong: watch.wrong };
  });
  assert.ok(places > 7, "the words do not follow the finger, so this shows nothing"); assert.deepEqual(wrong, []);
}));

// The words for a cause come late in these two, so they are played on until one stands there, and while it fades. In Unfell it takes a rally of good pulls until no trail is left.
const CAUSE = { doublecross: { says: "Big school!", seed: 3 }, unfell: { says: "No trail left!", seed: 1, rally: true } };
// Unfell: the pull that the game itself would show, as points on the glass. No: it is not the player's turn.
const pull = () => import(new URL("invite.mjs", location.href).href).then(({ invitation, arc }) => {
  const { s } = playing, it = document.querySelector("canvas"); if (s.phase !== "ready" || s.turn) return null;
  const g = invitation(s), k = it.clientHeight / 760; return [0, .25, .5, .75, 1].map(u => [it.clientWidth / 2 + (g.x + g.dx * u - 200) * k, (g.y + arc(g.dy, u)) * k]);
});

for (const [id, { folder, name }] of Object.entries(GAMES)) test(name + " moves nothing over its picture that a phone must paint anew", { skip: !existsSync(browserAt) && "no browser here" }, () => browse(async (browser, url) => {
  const wrong = new Set();
  // The first match of a newcomer, with the lesson, and one of somebody who knows the game.
  for (const learnt of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 300, height: 560 } }), page = await context.newPage(); page.setDefaultTimeout(120000);
    await page.addInitScript(watcher); if (learnt) await page.addInitScript(id => localStorage.setItem("lab:learnt:" + id, "1"), id);
    await page.goto(`${url}next/${folder}/index.html?quiet&seed=${learnt && CAUSE[id]?.seed || 3}`); await page.waitForFunction(() => globalThis.playing?.s && playing.ready !== false && playing.lit !== false); await page.waitForTimeout(300); // lit: a slow machine has prepared the picture. Until then a simple drawing stands in for it.
    await page.evaluate(() => watch.begin());
    const pass = n => page.evaluate(n => { for (let i = 0; i < n; i++) watch.step(1000 / 30); return globalThis.playing.s.tick; }, n);
    await pass(75); const before = await pass(1);
    for (let i = 0; i < (learnt && CAUSE[id]?.rally ? 1 : 9); i++) { // The first touch only starts the match.
      const x = 80 + i * 67 % 140, y = 300 + i * 41 % 120;
      await page.mouse.move(x, y); await page.mouse.down(); await pass(3); await page.mouse.move(x + 50 * (i % 2 ? 1 : -1), y - 60, { steps: 3 }); await pass(9); await page.mouse.up(); await pass(10);
    }
    if (learnt) assert.ok(await pass(1) > before, "nobody played");
    // One catch from the end its number beats.
    if (id === "secondsplash" && learnt) { await page.evaluate(() => document.querySelector("#white").classList.add("near")); await page.evaluate(() => watch.step(16)); }
    if (CAUSE[id] && learnt) {
      const cause = () => page.evaluate(q => [...document.querySelectorAll(".lesson i")].some(it => it.textContent.endsWith(q) && it.checkVisibility()), CAUSE[id].says); let there = false;
      for (let i = 0; i < 300 && !(there = await cause()); i++) {
        const way = CAUSE[id].rally && await page.evaluate(pull); if (!way) { await pass(6); continue; }
        await page.mouse.move(...way[0]); await page.mouse.down(); await pass(1); for (const p of way.slice(1)) { await page.mouse.move(...p); await pass(4); } await page.mouse.up(); await pass(1);
      }
      assert.ok(there, "no cause was said, so nobody looked at one"); await pass(60);
    }
    for (const it of await page.evaluate(() => watch.wrong)) wrong.add(it);
    await context.close();
  }
  assert.deepEqual([...wrong], []);
}));
