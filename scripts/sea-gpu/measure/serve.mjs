// node serve.mjs PREPARED [PORT] : gives out the measuring page. Nothing leaves this computer. A phone on a cable reaches it with adb reverse.
import {createServer} from "node:http"
import {existsSync, readFileSync} from "node:fs"
import {gzipSync} from "node:zlib"
const [data, port = 8791] = process.argv.slice(2), HERE = new URL(".", import.meta.url).pathname, GPU = new URL("../../../public/sea/gpu/", import.meta.url).pathname, KIND = {html: "text/html", js: "text/javascript", json: "application/json", wasm: "application/wasm", bin: "application/octet-stream"}, kept = new Map()
const server = createServer((q, r) => { const p = new URL(q.url, "http://x").pathname, m = p === "/" ? [, "", "index.html"] : p.match(/^\/(gpu\/|tape\/|)([\w.-]+)$/), file = m && {"": HERE, "gpu/": GPU, "tape/": data + "/"}[m[1]] + m[2], kind = KIND[file?.split(".").at(-1)]
  if (!file || !kind || m[1] === "" && !["index.html", "page.js", "build.js", "player.js"].includes(m[2]) || !existsSync(file)) { r.writeHead(404); return r.end() }
  const pack = /json|js$|bin/.test(file); let body = pack && kept.get(file); if (!body) { body = readFileSync(file); if (pack) { body = gzipSync(body, {level: 1}); if (m[1] === "tape/") kept.set(file, body) } }
  r.writeHead(200, {"Content-Type": kind, "Cache-Control": "no-store", "Content-Length": body.length, ...(pack && {"Content-Encoding": "gzip"})}); r.end(body) })
server.listen(+port, "127.0.0.1", () => console.log("http://localhost:" + server.address().port + "/"))
