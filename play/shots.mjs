// Records a good match of each game, and draws its cover and a contact sheet from it.
//   node shots.mjs record|sheet|art [game ...]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { load, ORIGINALS, EARLIER, CLASSICS } from "./games/index.mjs";
import { play } from "./kit/mind.mjs";
import { createLab } from "./serve.mjs";
const [mode = "sheet", ...some] = process.argv.slice(2), ids = some.length ? some : [...ORIGINALS, ...EARLIER, ...CLASSICS], here = name => new URL(name, import.meta.url);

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
  await Promise.all(ids.map(async id => {
    const page = await browser.newPage(); page.on("pageerror", e => console.error(id, e.message)); await page.goto("http://127.0.0.1:" + lab.address().port + "/app.css");
    const url = await page.evaluate(async ({ id, mode }) => {
      const [{ default: game }, { createMatch }, { createLens }, tape] = await Promise.all([import("/games/" + id + ".mjs"), import("/kit/match.mjs"), import("/kit/lens.mjs"), fetch("/demos/" + id + ".json").then(r => r.json())]);
      const art = mode === "art", moments = art ? [game.cover ?? .7] : [.04, .2, .42, .64, .86], w = art ? 400 : 300, k = w / 400, tall = Math.round((art ? 547 : 760) * k), sheet = document.createElement("canvas"), picture = document.createElement("canvas"), glass = document.createElement("canvas"), g = picture.getContext("2d"), lens = createLens(glass);
      sheet.width = w * moments.length; sheet.height = tall; picture.width = w; picture.height = tall; const match = createMatch(game, { recording: tape }); let i = 0;
      for (let t = 0; i < moments.length && t < 200; t += 1 / 60) { match.run(1 / 60); if (match.s.tick >= moments[i] * tape.ticks || match.finished) { g.setTransform(k, 0, 0, k, 0, art ? -(game.crop ?? 106) * k : 0); match.draw(g); if (lens) lens.show(picture, { bloom: game.bloom ?? .22 }); sheet.getContext("2d").drawImage(lens ? glass : picture, i++ * w, 0); } }
      return sheet.toDataURL(art ? "image/webp" : "image/png", .84);
    }, { id, mode });
    await writeFile(out + id + (mode === "art" ? ".webp" : ".png"), Buffer.from(url.split(",")[1], "base64"));
  }));
  await browser.close(); lab.close(); console.log(out);
}
