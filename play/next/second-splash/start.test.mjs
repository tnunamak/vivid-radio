import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLab } from "../../serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core"), browserAt = process.env.CHROME || chromium.executablePath();
const swum = { season: 1, beaten: 3, feats: ["row"], skills: ["own", "knock", "ring"] };
// Who comes to a start, and whether the hand is shown to him.
const STARTS = [
  ["with the hand", { season: 1, beaten: 1, feats: ["row"], skills: [] }, 1, "", true],
  ["with a season half won", swum, 4, "", false],
  ["on the first night", { ...swum, season: 2, beaten: 0 }, 1, "", false],
  ["in today's water", swum, 4, "&today", false],
];

test("on a short phone the words of a start lie on nothing else, with and without the hand", { skip: !existsSync(browserAt) && "no browser here" }, async () => {
  const data = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "second-splash-start-")), lab = createLab({ data });
  await new Promise(done => lab.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch({ executablePath: browserAt, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const url = `http://127.0.0.1:${lab.address().port}/next/second-splash/index.html?quiet`;
    for (const [name, career, level, more, hand] of STARTS) {
      const context = await browser.newContext({ viewport: { width: 300, height: 533 } }), page = await context.newPage();
      const ready = () => page.waitForFunction(() => globalThis.secondSplash && document.body.classList.contains("ready"), null, { timeout: 120000, polling: 200 });
      await page.goto(url); await ready();
      await page.evaluate(async ([career, level]) => {
        const { careers, read } = await import("./career.mjs"), { ladder } = await import("../../kit/shelf.mjs");
        const kept = careers("secondsplash"), levels = ladder("secondsplash", { from: 0, most: 5, falls: true });
        kept.load(1); kept.save(read({ tides: 2, ...career })); levels.anew(); levels.reach(level);
      }, [career, level]);
      await page.goto(url + more); await ready();
      for (const [width, height] of [[300, 533], [300, 560], [360, 640]]) {
        await page.setViewportSize({ width, height });
        const { brief, lines, things } = await page.evaluate(async () => {
          const T = await import("/vendor/three-160.module.js"), { lens } = await import("./lens.mjs"), { shoal } = await import("./shoal.mjs");
          const { s } = playing, w = innerWidth, h = innerHeight, camera = new T.PerspectiveCamera(75, 1, .1, 240), box = r => [r.left, r.top, r.right, r.bottom];
          lens(camera, null, s.players[0].x, s.players[0].y, w / h, h); camera.updateMatrixWorld();
          // What the sea shows there, about as large as it is drawn.
          const drawn = ({ x, y }, [l, t, r, b]) => { const p = new T.Vector3(x, -y, 0).project(camera), at = [(1 + p.x) * w / 2, (1 - p.y) * h / 2]; return [at[0] - l * h, at[1] - t * h, at[0] + r * h, at[1] + b * h]; };
          const wide = Math.min(.961 * w, .648 * h), high = wide * 148 / 216;
          const things = { "your fish": drawn(s.players[0], [.08, .034, .08, .05]), "the gold": drawn(shoal(s), [.04, .024, .04, .024]), "the name": [(w - wide) / 2, .425 * h - .47 * high, (w + wide) / 2, .425 * h + .47 * high] };
          for (const q of ["#daily", "#coat", "#speaker", "#restart", "#white svg", ".lead svg"]) { const e = document.querySelector(q); if (e?.getClientRects().length) things[q] = box(e.getBoundingClientRect()); }
          const lines = [...document.querySelectorAll("#home p")].filter(p => p.getClientRects().length).map(p => { const r = document.createRange(); r.selectNodeContents(p); return [p.textContent.trim(), box(r.getBoundingClientRect())]; });
          return { brief: document.querySelector("#home").classList.contains("brief"), lines, things };
        });
        assert.equal(brief, hand, `${name}: whether the hand is shown`);
        assert(lines.length && Object.keys(things).length > 6, `${name}: there are words, and things to lie on`);
        for (const [text, [l, t, r, b]] of lines) {
          assert(l >= 0 && r <= width && t >= 0 && b <= height, `${name}, ${width}x${height}: "${text}" stands on the glass`);
          for (const [what, [L, T, R, B]] of Object.entries(things)) assert(r <= L + 1 || l >= R - 1 || b <= T + 1 || t >= B - 1, `${name}, ${width}x${height}: "${text}" lies on ${what}`);
        }
      }
      await context.close();
    }
  } finally { await browser.close(); lab.close(); rmSync(data, { recursive: true, force: true }); }
});
