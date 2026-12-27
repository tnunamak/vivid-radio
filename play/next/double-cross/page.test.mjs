import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { along } from "../../kit/lesson.mjs";

// This phone has met a cut before, so its matches follow each other without a word about it.
const knows = ["lab:progress:doublecross", { cut: 1, v: 1 }].map(q => typeof q === "string" ? q : JSON.stringify(q));
const phone = (...rows) => { const kept = new Map(rows); return { kept, getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) }; };
async function open(name, disk, more = {}) {
  let clock = 0; const page = await openPage(new URL("./page.mjs?" + name, import.meta.url).href, { performance: { now: () => clock }, localStorage: disk, ...more });
  const run = ms => { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); } };
  // A short touch begins a match, and this score ends it at the next step.
  const end = (you, red) => { page.down(195, 450); page.up(195, 450); run(100); const { s } = page.playing, { level } = s; assert.ok(s.tick && !s.over, "no match"); s.score = [you, red]; run(400); assert.ok(s.over); return level; };
  run(500); return { page, run, end };
}

test("a win goes one level up, two losses in a row go one down, a draw goes nowhere, and the phone remembers it", async () => {
  const disk = phone(knows), it = await open("levels", disk), W = [21, 3], L = [3, 21], D = [21, 21];
  const levels = [W, W, L, D, L, L, W, L, W].map(q => it.end(...q)); assert.deepEqual(levels, [1, 2, 3, 3, 3, 2, 2, 3, 3]);
  assert.equal((await open("levels-later", disk)).end(...L), 4); // A loss before a win does not count any more.
  const top = await open("levels-top", phone(knows, ["lab:level:doublecross", "7"])); assert.deepEqual([W, L, L, L].map(q => top.end(...q)), [7, 7, 7, 6]);
  const low = await open("levels-low", phone(knows)); assert.deepEqual([L, L, L].map(q => low.end(...q)), [1, 1, 1]);
});

test("the best lead over each Red is kept, and a touch in the first moment of the ending starts the next match", async () => {
  const disk = phone(knows), it = await open("best", disk), best = () => [...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).best).find(q => q); // It may lie on the private shelf.
  it.end(21, 7); assert.deepEqual(best(), [14, 0, 0, 0, 0, 0, 0]); it.end(5, 21); it.end(20, 21); it.end(21, 9); assert.deepEqual(best(), [14, 0, 0, 0, 0, 0, 0], "a smaller lead took its place"); it.end(21, 2);
  assert.deepEqual(best(), [14, 19, 0, 0, 0, 0, 0]); const { page, run } = it; page.down(195, 450); run(50); const { s } = page.playing; page.up(195, 450); s.score = [21, 1]; run(17); assert.ok(s.over);
  page.down(195, 450); run(50); assert.ok(page.playing.s !== s && page.playing.s.tick > 0, "the touch had to wait"); page.up(195, 450);
});

test("at the end Restart is away, for Again stands on the water, and that the scars were told is kept", async () => {
  const disk = phone(knows), it = await open("away", disk), away = () => it.page.find("#again").classList.contains("away"), told = () => [...disk.kept].filter(([k]) => k.endsWith("progress:doublecross")).map(([, v]) => JSON.parse(v).scar).some(q => q === 1);
  assert.equal(away(), false); it.end(3, 21); assert.equal(away(), true); assert.equal(told(), false, "a loss gives no scar");
  it.page.down(195, 450); it.run(50); assert.equal(away(), false, "Restart is missing in the match"); it.page.up(195, 450); it.page.playing.s.score = [21, 3]; it.run(400); assert.equal(told(), true);
  it.page.again(); it.run(50); assert.equal(away(), false); assert.ok(!it.page.playing.s.over, "a key no longer starts a match");
});

test("an address that names a level always plays that one and keeps nothing", async () => {
  const disk = phone(["lab:level:doublecross", "3"]), it = await open("fixed", disk, { search: "?seed=5&quiet&level=5" }), before = [...disk.kept];
  assert.deepEqual([[21, 0], [0, 21], [0, 21]].map(q => it.end(...q)), [5, 5, 5]); assert.deepEqual([...disk.kept], before);
});

test("Red breaks no line of somebody who has never broken one, and the first break is remembered", async () => {
  const disk = phone(), { page, run } = await open("shy", disk); assert.equal(page.playing.s.shy, true);
  page.down(195, 450); run(50); const { s } = page.playing, [me, red] = s.needles;
  // Red has a long line across the way of this swimmer.
  const y = me.y - 60, end = me.x + 110; red.wake = Array.from({ length: 91 }, (_, i) => ({ x: end - 360 + i * 4, y, d: i * 4 })); Object.assign(red, { x: end, y, tx: end, ty: y });
  for (let i = 0; i < 40 && !s.broke; i++) { page.move(me.x, me.y - 90); run(17); }
  assert.ok(s.broke, "nothing broke"); page.up(me.x, me.y); run(400); page.again(); assert.equal(page.playing.s.shy, false);
  assert.equal((await open("shy-later", disk)).page.playing.s.shy, false);
});

test("the first visit: a ring, then a cut whose fish stay free, and after that Red may cut too", async () => {
  const disk = phone(), { page, run } = await open("teach", disk, { newcomer: true }), { picture } = await import("./page.mjs?teach"), { path } = await import("./first.mjs"), told = page.playing.lesson, right = () => told.filter(r => r.what === "right").length;
  const does = cut => { // What the hand has shown, by a finger. The practice sea is told by its lines: the match itself waits outside.
    run(3200); page.down(200); page.up(200); // The first touch puts the hand away.
    const s = { ...picture(), cut }, way = path(s); let last = way[0], t = 0; page.down(last.x, last.y); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100);
  };
  does(false); assert.equal(right(), 1, told.map(r => r.what).join()); run(1700); assert.ok([...picture().whose.values()].filter(side => side === 1).length > 2, "Red has fish to lose"); assert.equal(page.playing.s.shy, true);
  does(true); assert.equal(right(), 2, told.map(r => r.what).join()); for (let i = 0; i < 12; i++) { run(100); if (told.at(-1).what === "right") assert.equal(picture().whose.size, 0, "a fish that went free is somebody's again"); }
  run(3000); assert.equal(told.filter(r => r.what === "done").length, 1); assert.equal(page.playing.s.shy, false); assert.ok([...disk.kept].some(([k, v]) => k.endsWith("progress:doublecross") && JSON.parse(v).cut === 1));
});

test("whoever plays a whole match without any cut sees Red's before the second one, and that match waits for a touch", async () => {
  const disk = phone(), { page, run, end } = await open("second", disk), told = page.playing.lesson; end(3, 21);
  page.down(195, 450); page.up(195, 450); const { s } = page.playing; assert.ok(!s.over && !s.shy); const words = new Set();
  for (let i = 0; i < 60; i++) { run(100); for (const q of page.made) if (q.style.display !== "none" && /Red/.test(q.textContent)) words.add(q.textContent); }
  assert.ok(words.has("Red cuts too!") && words.has("Red cut your line!"), [...words].join()); assert.equal(s.tick, 0, "the match ran under it"); assert.equal(told.length, 0);
  page.down(195, 450); run(100); assert.ok(page.playing.s === s && s.tick > 0); page.up(195, 450); s.score = [3, 21]; run(400);
  page.down(195, 450); run(100); assert.ok(page.playing.s !== s && page.playing.s.tick > 0, "the third match waited too"); page.up(195, 450);
  // The button for another match shows it as well, and half way through a match it does not.
  const other = await open("second-button", phone()); other.end(3, 21); other.page.again(); assert.equal(other.page.playing.s.shy, false);
  const half = await open("second-half", phone()); half.page.down(195, 450); half.run(100); half.page.up(195, 450); half.page.again(); assert.equal(half.page.playing.s.shy, true);
});

test("a cut never goes without a word, a crossing of a thread says why it held, and a warning ends with the danger", async () => {
  const { page, run } = await open("words", phone(knows)), said = () => page.made.filter(q => q.style.display !== "none" && q.isConnected !== false).map(q => q.textContent), lay = (y, back) => { const { s } = page.playing, [me, red] = s.needles, end = me.x + back; red.wake = Array.from({ length: 91 }, (_, i) => ({ x: end - 360 + i * 4, y, d: i * 4 })); Object.assign(red, { x: end, y, tx: end, ty: y, still: 0 }); s.cpu.plan = s.cpu.eye = null; s.cpu.until = 1e9; s.cpu.route = []; };
  page.down(195, 450); run(50); const { s } = page.playing, [me] = s.needles, all = [];
  const across = (back, kind) => { Object.assign(me, { x: 200, y: 500, tx: 200, ty: 500 }); me.wake = [{ x: 200, y: 501, d: 0 }, { x: 200, y: 500, d: 1 }]; page.move(195, 450); run(17); lay(470, back); let seen = false; const old = s.fish; s.fish = []; for (let i = 1; i < 40 && !seen; i++) { page.move(195, 450 - i * 4); run(17); seen = s.events.some(e => e.kind === kind); } s.fish = old; run(300); all.push(said()); run(3000 / 20); page.move(195, 450); };
  for (let i = 0; i < 4; i++) across(110, "snap");
  const words = page.playing.lesson; assert.ok(all.slice(0, 3).every(q => q.includes("You cut Red's line!")), JSON.stringify(all)); assert.ok(all[3].includes("Cut!"), all[3].join()); assert.ok(words);
  across(30, "hold"); assert.ok(all[4].includes("No fire, no cut!"), all[4].join()); page.up(195, 450);
  const { ideas } = await import("./first.mjs"), it = ideas.find(q => q.id === "close"), q = page.playing.s, { x, y } = q.needles[0]; assert.ok(!it.holds(q)); q.over = false;
  const ring = Array.from({ length: 58 }, (_, i) => ({ x: x + 56 * Math.cos(i / 10), y: y + 56 * Math.sin(i / 10), d: i * 5.6 })); q.fish = [{ id: 1, x, y, vx: 0, vy: 0 }]; Object.assign(q.needles[0], { wake: ring, x: ring.at(-1).x, y: ring.at(-1).y });
  q.cpu.plan = "look"; q.cpu.eye = { x: ring[30].x, y: ring[30].y, since: 0 }; assert.ok(it.when(q) && it.holds(q)); q.cpu.plan = "cut"; assert.ok(it.holds(q)); q.cpu.eye = { x: ring[30].x + 90, y: ring[30].y, since: 0 }; assert.ok(!it.holds(q), "Red looks at another place"); q.cpu.plan = q.cpu.eye = null; assert.ok(!it.holds(q));
});

test("whoever touches while the hand's cut is still seen to work is told that it is their turn", async () => {
  const { page, run } = await open("turn", phone(), { newcomer: true }), now = () => page.made.filter(q => q.style.display !== "none").map(q => q.textContent); let i = 0;
  while (!now().includes("Looped 4! +4") && i++ < 200) run(50); assert.ok(i < 200, "the hand never came"); page.down(200, 400); run(100); assert.ok(now().includes("Your turn!"), now().join()); run(1600); assert.ok(!now().includes("Your turn!")); page.up(200, 400);
});

test("\"Close it fast!\" is there while Red is after the ring, and gone as soon as that is closed", async () => {
  const { page, run } = await open("close", phone(knows)), says = () => page.made.find(q => q.className === "lesson")?.style.display !== "none" && page.made.some(q => q.style.display !== "none" && q.textContent === "Close it fast!"); let i = 0;
  page.down(150, 450); while (!says() && i++ < 60) run(50); assert.ok(i < 60 && page.playing.s.cpu.eye, "Red never came for it"); run(300); assert.ok(says());
  for (let x = 150; x < 200 && !page.playing.s.score[0]; x += 3) { page.move(x, 452); run(17); } run(200); assert.ok(page.playing.s.score[0] > 0, "it did not close"); assert.ok(!says(), "it is still said"); page.up(200, 452);
});

test("a touch counts from the first moment that \"Your turn!\" stands there, for the ring and for the cut", async () => {
  const { page, run } = await open("counts", phone(), { newcomer: true }), now = () => page.made.filter(q => q.style.display !== "none").map(q => q.textContent), { path } = await import("./first.mjs"), { picture } = await import("./page.mjs?counts"), told = page.playing.lesson, right = () => told.filter(r => r.what === "right");
  for (const cut of [false, true]) {
    let ms = 0; while (!now().includes("Your turn!") && ms < 12000) { run(50); ms += 50; } assert.ok(ms < 6000, "it came after " + ms + " ms"); const way = path({ ...picture(), cut }); let last = way[0], t = 0; page.down(last.x, last.y);
    for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100); assert.equal(right().length, 1 + cut, told.map(r => r.what).join()); run(1700);
  }
  assert.ok(right()[0].ms < 6000, "the first right move came after " + right()[0].ms + " ms");
});

test("while the rival is shown, a name is there only where its number is, too", async () => {
  // Here the score always stands 34 from the top, and the frame begins at 9 hundredths of the glass.
  for (const [height, there] of [[300, true], [760, false]]) {
    const { page, run, end } = await open("names" + height, phone(), { innerHeight: height }), shown = name => page.made.filter(q => q.className === name && q.style.display !== "none").length; assert.equal(shown("who"), 2);
    end(3, 21); page.down(195, 450); page.up(195, 450); let i = 0; while (!shown("frame") && i++ < 200) run(50); assert.ok(i < 200, "the rival was never shown"); run(100); assert.equal(shown("who"), there ? 2 : 0, "glass of " + height);
  }
});

test("a match begun by the button while Red's cut is shown is recorded with all its touches, after the first lesson and before the second match", async () => {
  const { createDesk } = await import("../desk.mjs"), { path } = await import("./first.mjs");
  for (const newcomer of [true, false]) {
    const name = "recorded" + newcomer, { page, run, end } = await open(name, phone(), { newcomer }), { picture } = await import("./page.mjs?" + name), keep = new Map(), starts = [];
    const desk = createDesk({ keep, recorder: { frame() {}, see(desk, what) { if (what === "start") starts.push(desk.match); } } }), goes = ms => { for (let i = 0; i < ms; i += 17) { run(17); desk.look(page.playing); } }; desk.open("doublecross", page.playing);
    if (newcomer) for (const cut of [false, true]) { goes(3200); page.down(200); page.up(200); const way = path({ ...picture(), cut }); let last = way[0], t = 0; page.down(last.x, last.y); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); goes(1800); }
    else { end(3, 21); desk.look(page.playing); page.down(195, 450); page.up(195, 450); }
    const shown = () => page.made.find(q => q.className === "lesson")?.style.display !== "none" && page.made.some(q => q.className === "frame" && q.style.display !== "none"), before = starts.length, waits = page.playing.s;
    let i = 0; while (!shown() && i++ < 400) goes(17); assert.ok(i < 400, "Red's cut was never shown"); goes(300); page.again(); desk.look(page.playing); goes(50); assert.ok(!shown());
    page.down(195, 450); page.move(205, 440); goes(100); page.move(215, 430); page.up(215, 430); goes(100); assert.equal(starts.length, before + 1, "nobody recorded it, " + (newcomer ? "after the first lesson" : "before the second match"));
    const { match } = desk; assert.equal(match.seed, waits.seed); assert.deepEqual(match.log.map(row => row[1]), ["d", "m", "m", "u"]); assert.equal(match.log, page.playing.log); assert.ok(match.s.tick > 0);
  }
});
