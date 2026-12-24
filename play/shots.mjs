// Draws the cover art and a contact sheet from real matches.  node shots.mjs [art|sheet] [game ...]
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createLab } from "./serve.mjs";
import { ORIGINALS, CLASSICS } from "./games/index.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core"), [mode = "sheet", ...some] = process.argv.slice(2), ids = some.length ? some : [...ORIGINALS, ...CLASSICS], out = process.env.OUT || (mode === "art" ? new URL("art/", import.meta.url).pathname : process.env.HOME + "/.tmp/lab-shots/"); await mkdir(out, { recursive: true });
const lab = createLab({ data: out }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }), page = await browser.newPage({ viewport: { width: 1200, height: 900 } }); page.on("pageerror", e => console.error(e.message)); await page.goto("http://127.0.0.1:" + lab.address().port + "/index.html");
const MOMENT = { rally: 23, flick: 45, echo: 48, leap: 14, lasso: 26, riposte: 21, shoal: 38, swing: 16, flush: 20, hills: 20, merge: 60, blocks: 14 };
for (const id of ids) {
  const url = await page.evaluate(async ({ id, mode, T }) => {
    const { default: game } = await import("./games/" + id + ".mjs"), { createMatch } = await import("./kit/match.mjs"), H = mode === "art" ? 640 : 860, frames = mode === "art" ? [T] : [1.6, T * .5, T], w = mode === "art" ? 400 : 300, c = document.createElement("canvas"), g = c.getContext("2d"), k = w / 400; c.width = w * frames.length; c.height = Math.round((mode === "art" ? 547 : H) * k);
    for (let seed = 5; seed < 40; seed++) { const m = createMatch(game, { seed, H, bot: .95 }); let n = 0, t = 0; for (; n < frames.length && !m.s.over; t += 1 / 60) { m.run(1 / 60); if (t >= frames[n] && (mode !== "art" || m.s.stop > 0 || t > T + 3)) { g.setTransform(k, 0, 0, k, n * w, mode === "art" ? -70 * k : 0); m.draw(g); n++; } } if (n === frames.length) break; }
    return c.toDataURL(mode === "art" ? "image/webp" : "image/png", .82);
  }, { id, mode, T: MOMENT[id] || 20 }); await writeFile(out + id + (mode === "art" ? ".webp" : ".png"), Buffer.from(url.split(",")[1], "base64"));
}
await browser.close(); lab.close(); console.log(out);
