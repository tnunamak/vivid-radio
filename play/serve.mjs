// Serves the lab and writes down each match, so a run that felt good or bad can be
// played back exactly.  node serve.mjs [--port 4470] [--host 127.0.0.1] [--data dir]
import { createServer } from "node:http";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "./games/index.mjs";
import { replay } from "./kit/session.mjs";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" }, ROOT = fileURLToPath(new URL(".", import.meta.url)), OPEN = /^(index\.html|app\.(css|mjs)|manifest\.webmanifest|(kit|games)\/[a-z]+\.mjs|art\/[a-z]+\.(webp|png)|demos\/[a-z]+\.json)$/, LIMIT = 2e6;
// Did the phone play the same game these rules do? Null when a match cannot be played again.
async function same(play) {
  try { if (!Array.isArray(play.log) || !(play.ticks > 0 && play.ticks < 120 * 1200)) return null; const [game] = await load([play.game]); return replay(game, play).record().mark === play.mark; } catch { return null; }
}
export function createLab({ data = join(homedir(), ".local/share/game-lab") } = {}) {
  return createServer(async (req, res) => {
    const send = (code, body = "", head = {}) => { res.writeHead(code, { "x-content-type-options": "nosniff", ...head }); res.end(req.method === "HEAD" ? undefined : body); };
    try {
      const path = decodeURIComponent(new URL(req.url, "http://x").pathname).slice(1) || "index.html", kind = /^api\/(play|feel)$/.exec(path)?.[1];
      if (kind) {
        if (req.method !== "POST" || !/^application\/json/.test(req.headers["content-type"] || "")) return send(405); let size = 0; const parts = []; for await (const c of req) { if ((size += c.length) > LIMIT) return send(413, "", { connection: "close" }); parts.push(c); }
        const body = JSON.parse(Buffer.concat(parts)); if (!body || typeof body !== "object" || !/^[a-z]{2,12}$/.test(body.game)) return send(400); await mkdir(data, { recursive: true }); await appendFile(join(data, kind + ".jsonl"), JSON.stringify({ ...body, ...(kind === "play" && { same: await same(body) }), at: new Date().toISOString() }) + "\n"); return send(204);
      }
      if (req.method !== "GET" && req.method !== "HEAD") return send(405); const file = normalize(path); if (!OPEN.test(file)) return send(404); send(200, await readFile(join(ROOT, file)), { "content-type": TYPES[extname(file)], "cache-control": "no-cache" });
    } catch (e) { send(e.code === "ENOENT" ? 404 : e instanceof SyntaxError || e instanceof URIError ? 400 : 500); }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }; const port = +arg("port", 4470), host = arg("host", "127.0.0.1"); createLab({ data: arg("data") }).listen(port, host, () => console.log("Game Lab on http://" + host + ":" + port)); }
