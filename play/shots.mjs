// Records a good match of each game, and draws pictures of it.
//   node shots.mjs record|sheet|art|cost [game ...]
//   node shots.mjs film game [event or seconds] [skill] [step]
// record   keeps a match for the title screen.   sheet   five moments of it.   art   its cover.
// film     fifteen frames in a row from just before an event, such as the first "star".
// cost     how long one frame takes to draw next to the others, before a phone finds out.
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
  const [, what = "0", skill = "1", step = ".12"] = some, [game] = await load(ids), heard = [], session = play(game, { seed: 3, skill: +skill, seconds: 80, each: (q, list) => { for (const e of list) heard.push([e.kind, q.s.tick]); } });
  const named = heard.filter(([kind]) => kind === what), from = Number.isFinite(+what) ? +what * 120 : named[named.length >> 1]?.[1] - 36;
  if (!(from >= 0) && !named.length) throw new Error("It has " + [...new Set(heard.map(([kind]) => kind))].join(", ") + ".");
  return { tape: session.record(), at: Array.from({ length: 15 }, (_, n) => Math.max(0, from) + n * step * 120), wide: 300, tall: 760, above: 0, across: 5 };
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
  const { chromium } = createRequire(import.meta.url)("playwright-core"), out = mode === "art" ? here("art/").pathname : process.env.HOME + "/.tmp/lab-shots/"; await mkdir(out, { recursive: true });
  const lab = createLab({ data: out }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const costs = [], draw = async id => {
      const page = await browser.newPage(); page.on("pageerror", e => console.error(id, e.message)); await page.goto("http://127.0.0.1:" + lab.address().port + "/app.css");
      const answer = await page.evaluate(async ({ id, mode, shot }) => {
        const [{ default: game }, { createMatch }, { createLens }] = await Promise.all([import("/games/" + id + ".mjs"), import("/kit/match.mjs"), import("/kit/lens.mjs")]), { tape, at, wide, tall, above, across } = shot;
        const k = wide / 400, high = Math.round(tall * k), make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), sheet = make(wide * Math.min(across, at.length), high * Math.ceil(at.length / across)), picture = make(wide, high), glass = make(1, 1), g = picture.getContext("2d", { willReadFrequently: mode === "cost" }), lens = mode === "cost" ? null : createLens(glass), match = createMatch(game, { recording: tape });
        if (mode === "cost") { const times = []; while (!match.finished) { for (let n = 0; n < 30 && !match.finished; n++) match.run(1 / 60); g.setTransform(k, 0, 0, k, 0, 0); const t = performance.now(); match.draw(g); g.getImageData(0, 0, 1, 1); times.push(performance.now() - t); } times.sort((a, b) => a - b); return { usual: times[times.length >> 1], worst: times[Math.floor(times.length * .95)] }; }
        for (let i = 0; i < at.length; i++) { while (match.s.tick < at[i] && !match.finished) match.run(1 / 60); g.setTransform(k, 0, 0, k, 0, -above * k); match.draw(g); if (lens) lens.show(picture, { bloom: game.bloom ?? .22, split: match.juice.force * .02 }); sheet.getContext("2d").drawImage(lens ? glass : picture, i % across * wide, Math.floor(i / across) * high); }
        return sheet.toDataURL(mode === "art" ? "image/webp" : "image/png", .84);
      }, { id, mode, shot: await shoot(id) });
      await page.close(); if (mode === "cost") costs.push([id, answer]); else await writeFile(out + id + (film ? "-film" : "") + (mode === "art" ? ".webp" : ".png"), Buffer.from(answer.split(",")[1], "base64"));
    };
    // Time them one at a time, or they slow each other down.
    if (mode === "cost") { for (const id of ids) await draw(id); for (const [id, c] of costs.sort((a, b) => b[1].usual - a[1].usual)) console.log(id.padEnd(9), "usual", c.usual.toFixed(1), "ms  worst", c.worst.toFixed(1), "ms"); } else { await Promise.all(ids.map(draw)); console.log(out); }
  } finally { await browser.close(); lab.close(); }
}
