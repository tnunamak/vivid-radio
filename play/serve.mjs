// Serves the lab and writes down each match, so a run that felt good or bad can be
// played back exactly.  node serve.mjs [--port 4470] [--host 127.0.0.1] [--data dir]
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN, ROOT } from "./files.mjs";
import { replay } from "./kit/session.mjs";
import { unpack } from "./kit/tape.mjs";
import { find, stamp } from "./rules.mjs";
import { gameOf, rules } from "./versions/pairs.mjs";
// What a piece of a visit may hold is said once, by the site.
const { pieceOk, watcher } = createRequire(import.meta.url)("../play-records.js");
const THREE = join(dirname(createRequire(import.meta.url).resolve("three")), "three.module.min.js"); // Wherever it is installed, also above a worktree.
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" }, LIMIT = 2e6;
// Two versions of a game are named by their files. ../play-records.js asks the same.
const named = body => ["version", "chosen", "other", "first", "second"].map(q => body[q]).every(name => name == null || typeof name === "string" && /^[a-z]{2,12}(-[a-z]{2,12})?$/.test(name) && gameOf(name) === body.game && existsSync(join(ROOT, name.includes("-") ? "versions" : "games", name + ".mjs")));
const counted = ({ edition }) => edition == null || Number.isInteger(edition) && edition >= 1 && edition <= 99;
// Did the phone play the same game these rules do? Null when a match cannot be played again,
// or was played by an older edition, on a page that was open before the rules changed.
async function same(row) {
  try { const play = { ...row, log: unpack(row.log) }; if (!Array.isArray(play.log) || !(play.ticks > 0 && play.ticks < 120 * 1200)) return null; const game = await rules(play.version ?? play.game); if (!play.version && (play.edition ?? 1) !== (game.edition ?? 1)) return null; return replay(game, play).record().mark === play.mark; } catch { return null; }
}
// `read` gives the records to watch when they are not the ones being kept here.
export function createLab({ data = join(homedir(), ".local/share/game-lab"), read = kind => readFile(join(data, kind + ".jsonl")) } = {}) {
  const players = watcher(Date.now), rules = stamp();
  // Reading is for this computer only, asked for by its own name, so no page elsewhere can do it.
  const near = req => /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress ?? "") && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? "");
  return createServer(async (req, res) => {
    const send = (code, body = "", head = {}) => { const small = /gzip/.test(req.headers["accept-encoding"]) && /text|json/.test(head["content-type"]) && body.length > 1000; if (small) body = gzipSync(body); res.writeHead(code, { "x-content-type-options": "nosniff", ...(small && { "content-encoding": "gzip", vary: "accept-encoding" }), ...head }); res.end(req.method === "HEAD" ? undefined : body); };
    try {
      const path = decodeURIComponent(new URL(req.url, "http://x").pathname).slice(1).replace(/^(next\/)?$/, new URL(req.url, "http://x").searchParams.has("inside") ? "early.html" : "$1index.html"), kind = /^api\/(play|feel|trace)$/.exec(path)?.[1];
      if (path === "api/now") return send(200, JSON.stringify(players.count()), { "content-type": TYPES[".json"], "cache-control": "no-store" });
      if (path === "stamp.json") return send(200, JSON.stringify({ rules }), { "content-type": TYPES[".json"], "cache-control": "no-store" });
      // Old rules, taken from git, so an old match is watched in the game it was played in.
      const past = /^at\/([0-9a-f]{16})\/((kit|games|versions|next(\/[a-z-]+)?|heart\/river)\/[a-z-]+\.mjs)$/.exec(path); if (past) { const dir = near(req) && find(past[1]); return dir ? send(200, await readFile(join(dir, past[2])), { "content-type": TYPES[".mjs"] }) : send(404); }
      if (kind && req.method === "GET") return near(req) ? send(200, await read(kind).catch(() => ""), { "content-type": "text/plain", "cache-control": "no-store" }) : send(404);
      if (kind) {
        if (req.method !== "POST" || !/^application\/json/.test(req.headers["content-type"] || "")) return send(405); let size = 0; const parts = []; for await (const c of req) { if ((size += c.length) > LIMIT) return send(413, "", { connection: "close" }); parts.push(c); }
        const body = JSON.parse(Buffer.concat(parts));
        if (kind === "trace") { if (size > 65536) return send(413); if (!pieceOk(body)) return send(400); if (body.events.some(e => e[1] === "hand") && !/\?late/.test(req.url)) players.saw(body.phone); await mkdir(data, { recursive: true }); await appendFile(join(data, "trace.jsonl"), JSON.stringify({ ...body, at: new Date().toISOString() }) + "\n"); return send(204); }
        if (!body || typeof body !== "object" || !/^[a-z]{2,12}$/.test(body.game) || !named(body) || !counted(body)) return send(400); await mkdir(data, { recursive: true }); await appendFile(join(data, kind + ".jsonl"), JSON.stringify({ ...body, ...(kind === "play" && { same: await same(body) }), at: new Date().toISOString() }) + "\n"); return send(204);
      }
      if (req.method !== "GET" && req.method !== "HEAD") return send(405); if (path === "vendor/three-160.module.js") return send(200, await readFile(THREE), { "content-type": TYPES[".mjs"], "cache-control": "max-age=31536000, immutable" }); // The station serves it here too.
      const file = normalize(path); if (!OPEN.test(file)) return send(404); send(200, await readFile(join(ROOT, file)), { "content-type": TYPES[extname(file)], "cache-control": "no-cache" });
    } catch (e) { send(e.code === "ENOENT" ? 404 : e instanceof SyntaxError || e instanceof URIError ? 400 : 500); }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }; const port = +arg("port", 4470), host = arg("host", "127.0.0.1"); createLab({ data: arg("data") }).listen(port, host, () => console.log("Game Lab on http://" + host + ":" + port)); }
