// A published asset key names exactly one set of bytes. Reusing ?v=25 for a
// different player.css once left phones with the old stylesheet and a white
// page. This records the bytes behind each key the page and worker use, and
// refuses to rewrite a key that has already been published.
//   node scripts/asset-keys.mjs            record new keys and the worker digest
//   node scripts/asset-keys.mjs --publish  also mark every current key published
import {createHash} from "node:crypto"
import {readFileSync, writeFileSync, existsSync} from "node:fs"
import {fileURLToPath} from "node:url"
import path from "node:path"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const manifestPath = path.join(root, "asset-keys.json")
const sha = bytes => createHash("sha256").update(bytes).digest("hex")

// The page's own versioned imports and the worker's lists, as written.
export function references(html, worker) {
  const keys = new Set([...html.matchAll(/(?:src|href)="(\/[^"]+\?v=\d+)"/g)].map(m => m[1]))
  for (const m of worker.matchAll(/"(\/[^"]+\?v=\d+)"/g)) keys.add(m[1])
  const cache = worker.match(/const CACHE = "([^"]+)"/)?.[1]
  const list = name => JSON.parse(worker.match(new RegExp(`const ${name} = (\\[[^\\]]*\\])`))?.[1] || "[]")
  const listener = worker.match(/const LISTENER = "([^"]+)"/)?.[1]
  const shell = [...new Set([...list("SHELL"), ...list("OFFLINE"), ...(listener ? [listener] : [])])]
  return {keys: [...keys].sort(), cache, shell}
}
export function fileFor(key, base = root) {
  const pathname = key.split("?")[0]
  return pathname.startsWith("/vendor/") ? null : path.join(base, "public", pathname)
}
export function current(base = root) {
  const html = readFileSync(path.join(base, "public/index.html"), "utf8")
  const worker = readFileSync(path.join(base, "public/sw.js"), "utf8")
  const {keys, cache, shell} = references(html, worker)
  const bytes = key => { const file = fileFor(key, base); return file ? sha(readFileSync(file)) : "pinned" }
  // Lazy modules don't belong in the install list. Follow their local,
  // versioned imports and styles separately so they can't go stale either.
  const lazy = new Set()
  for (const [,key] of html.matchAll(/\bimport\(["'](\/[\w./-]+\.mjs\?v=\d+)["']\)/g)) lazy.add(key)
  for (const parent of lazy) {
    if (!parent.includes(".mjs?")) continue
    const source = readFileSync(fileFor(parent,base), "utf8")
    // "./part.mjs" lies beside the module that names it.
    for (const [,dot,key] of source.matchAll(/["'](\.?)(\/[\w./-]+\.(?:mjs|css)\?v=\d+)["']/g))
      lazy.add(dot ? path.posix.dirname(parent) + key : key)
  }
  const entries = Object.fromEntries([...keys,...lazy].map(key => [key, bytes(key)]))
  // One worker cache name holds one set of shell bytes, versioned or not.
  const digest = sha(shell.map(key => key + "\t" + bytes(key)).sort().join("\n"))
  return {entries, cache, digest}
}
// Problems with the page as it is now, against what was recorded.
export function check(manifest, now) {
  const problems = []
  for (const [key, hash] of Object.entries(now.entries)) {
    const known = manifest.keys?.[key]
    if (!known) problems.push(`${key} is not recorded. Run node scripts/asset-keys.mjs`)
    else if (known !== hash) problems.push(`${key} names different bytes than it did. Bump its ?v= in the files that reference it`)
  }
  const recorded = manifest.caches?.[now.cache]
  if (!recorded) problems.push(`${now.cache} is not recorded. Run node scripts/asset-keys.mjs`)
  else if (recorded !== now.digest) problems.push(`${now.cache} would hold different files than it did. Bump CACHE in sw.js`)
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {}
  manifest.keys ??= {}; manifest.caches ??= {}; manifest.published ??= []
  const now = current()
  const published = new Set(manifest.published)
  const refused = []
  for (const [key, hash] of Object.entries(now.entries)) {
    if (published.has(key) && manifest.keys[key] !== hash) refused.push(key)
    else manifest.keys[key] = hash
  }
  if (published.has(now.cache) && manifest.caches[now.cache] !== now.digest) refused.push(now.cache)
  else manifest.caches[now.cache] = now.digest
  if (refused.length) {
    console.error("Published keys cannot name new bytes. Bump:\n  " + refused.join("\n  "))
    process.exit(1)
  }
  if (process.argv.includes("--publish"))
    manifest.published = [...new Set([...manifest.published, ...Object.keys(now.entries), now.cache])].sort()
  const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(manifestPath, JSON.stringify({keys: sorted(manifest.keys), caches: sorted(manifest.caches), published: manifest.published}, null, 1) + "\n")
  console.log("Recorded", Object.keys(now.entries).length, "keys and", now.cache)
}
