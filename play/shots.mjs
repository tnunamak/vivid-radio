// Records a good match of each game, and draws pictures of it.
//   node shots.mjs record|sheet|art|cost [game ...]
//   node shots.mjs film game [event or seconds] [skill] [step]
// record   keeps a match for the title screen.   sheet   five moments of it.   art   its cover.
// film     fifteen frames in a row from just before an event, such as the first "star", or
//          the last ones of a match that was over by then.
// cost     how much work one frame is to draw next to the others, before a phone finds out.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { load, ORIGINALS, EARLIER, CLASSICS } from "./games/index.mjs";
import { play } from "./kit/mind.mjs";
import { createLab } from "./serve.mjs";
const [mode = "sheet", ...some] = process.argv.slice(2), here = name => new URL(name, import.meta.url), film = mode === "film", ids = film ? some.slice(0, 1) : some.length ? some : [...ORIGINALS, ...EARLIER, ...CLASSICS];

// What to draw of each game: a recording, the ticks to stop at, and how to cut the picture.
async function shoot(id) {
  if (!film) {
    const tape = JSON.parse(await readFile(here("demos/" + id + ".json"))), [game] = await load([id]), art = mode === "art";
    return { tape, at: (art ? [game.cover ?? .7] : [.04, .2, .42, .64, .86]).map(p => p * tape.ticks), wide: art ? 400 : 300, tall: art ? 547 : 760, above: art ? game.crop ?? 106 : 0, across: 5 };
  }
  const [, what = "0", skill = "1", step = ".12"] = some, [game] = await load(ids), heard = [], who = game.players?.planner, session = play(game, { seed: 3, skill: +skill, ...(who && { hand: game.hand?.(who) ?? null, pick: who.pick ?? null }), seconds: game.ladder ? 900 : 80, each: (q, list) => { for (const e of list) heard.push([e.kind, q.s.tick]); } });
  const named = heard.filter(([kind]) => kind === what), from = Number.isFinite(+what) ? +what * 120 : named[named.length >> 1]?.[1] - 36;
  if (!(from >= 0) && !named.length) throw new Error("It has " + [...new Set(heard.map(([kind]) => kind))].join(", ") + ".");
  return { tape: session.record(), at: Array.from({ length: 15 }, (_, n) => Math.max(0, Math.min(from, session.s.tick - 15 * step * 120)) + n * step * 120), wide: 300, tall: 760, above: 0, across: 5 };
}

if (mode === "record") {
  await mkdir(here("demos/"), { recursive: true });
  for (const game of await load(ids)) {
    let best = null;
    for (let seed = 1; seed <= (game.moves ? 5 : 12); seed++) { const session = play(game, { seed, skill: game.demo ?? .7, seconds: 34 }), value = session.s.score * (session.s.over ? .5 : 1); if (!best || value > best.value) best = { value, record: session.record() }; }
    // A finger that has not moved says nothing, and tenths are finer than a thumb.
    await writeFile(here("demos/" + game.id + ".json"), JSON.stringify(best.record)); console.log(game.id, best.record.score, best.record.ticks / 120 | 0, "s");
  }
} else {
  const { chromium } = createRequire(import.meta.url)("playwright-core"), out = mode === "art" ? here("art/").pathname : (process.env.SHOTS || process.env.HOME + "/.tmp/lab-shots") + "/"; await mkdir(out, { recursive: true });
  const lab = createLab({ data: out }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const costs = [], draw = async id => {
      const page = await browser.newPage(); page.on("pageerror", e => console.error(id, e.message)); await page.goto("http://127.0.0.1:" + lab.address().port + "/app.css");
      const answer = await page.evaluate(async ({ id, mode, shot }) => {
        const [{ default: game }, { createMatch }, { createLens }] = await Promise.all([import("/games/" + id + ".mjs"), import("/kit/match.mjs"), import("/kit/lens.mjs")]), { tape, at, wide, tall, above, across } = shot;
        const k = wide / 400, high = Math.round(tall * k), make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), sheet = make(wide * Math.min(across, at.length), high * Math.ceil(at.length / across)), picture = make(wide, high), glass = make(1, 1), g = picture.getContext("2d", { willReadFrequently: mode === "cost" }), lens = mode === "cost" ? null : createLens(glass), match = createMatch(game, { recording: tape });
        if (mode === "cost") {
          // The clock depends on what else this machine is doing. The count of strokes, new blends and screens of paint does not.
          const times = [], work = { ops: [], blends: [], screens: [] }, count = { ops: 0, blends: 0, area: 0 }, size = () => { const m = g.getTransform(); return Math.abs(m.a * m.d - m.b * m.c); };
          const wrap = (name, tally) => { const real = g[name].bind(g); g[name] = (...a) => { tally(a); return real(...a); }; };
          for (const name of ["fill", "stroke", "fillText", "clip"]) wrap(name, () => count.ops++);
          for (const name of ["createRadialGradient", "createLinearGradient"]) wrap(name, () => count.blends++);
          const paint = (w, h) => { count.ops++; count.area += Math.min(Math.abs(w * h) * size(), wide * high); }; wrap("fillRect", a => paint(a[2], a[3])); wrap("drawImage", a => a.length > 5 ? paint(a[7], a[8]) : paint(a[3] ?? a[0].width, a[4] ?? a[0].height));
          while (!match.finished) {
            for (let n = 0; n < 30 && !match.finished; n++) match.run(1 / 60);
            g.setTransform(k, 0, 0, k, 0, 0); count.ops = count.blends = count.area = 0; const t = performance.now(); match.draw(g); g.getImageData(0, 0, 1, 1); times.push(performance.now() - t);
            work.ops.push(count.ops); work.blends.push(count.blends); work.screens.push(count.area / wide / high);
          }
          const at = (list, q) => list.sort((a, b) => a - b)[Math.floor(list.length * q)]; return { usual: at(times, .5), ...Object.fromEntries(Object.entries(work).flatMap(([name, list]) => [[name, at(list, .5)], [name + "Worst", at(list, .95)]])) };
        }
        for (let i = 0; i < at.length; i++) { while (match.s.tick < at[i] && !match.finished) match.run(1 / 60); g.setTransform(k, 0, 0, k, 0, -above * k); match.draw(g); if (lens) lens.show(picture, { bloom: game.bloom ?? .22, split: match.juice.force * .02 }); sheet.getContext("2d").drawImage(lens ? glass : picture, i % across * wide, Math.floor(i / across) * high); }
        return sheet.toDataURL(mode === "art" ? "image/webp" : "image/png", .84);
      }, { id, mode, shot: await shoot(id) });
      await page.close(); if (mode === "cost") costs.push([id, answer]); else await writeFile(out + id + (film ? "-film" : "") + (mode === "art" ? ".webp" : ".png"), Buffer.from(answer.split(",")[1], "base64"));
    };
    // Time them one at a time, or they slow each other down.
    if (mode === "cost") { for (const id of ids) await draw(id); for (const [id, c] of costs.sort((a, b) => b[1].ops - a[1].ops)) console.log(id.padEnd(9), c.usual.toFixed(0).padStart(4), "ms here | strokes", c.ops, "worst", c.opsWorst, "| new blends", c.blends, "worst", c.blendsWorst, "| screens painted", c.screens.toFixed(1), "worst", c.screensWorst.toFixed(1)); } else { await Promise.all(ids.map(draw)); console.log(out); }
  } finally { await browser.close(); lab.close(); }
}
