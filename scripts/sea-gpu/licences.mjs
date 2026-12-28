// Writes public/sea/gpu/LICENSES.txt: what is inside translate.wasm, and under which terms. build.sh runs it.
import {execFileSync} from "node:child_process"
import {readFileSync, readdirSync, writeFileSync} from "node:fs"
import {dirname, join} from "node:path"
const HERE = import.meta.dirname, run = (...a) => execFileSync("cargo", a, {cwd: HERE, encoding: "utf8", maxBuffer: 1 << 26}), all = new Map(JSON.parse(run("metadata", "--locked", "--format-version", "1", "--filter-platform", "wasm32-unknown-unknown")).packages.map(p => [p.name + " " + p.version, p]))
const inside = [...new Set(run("tree", "--locked", "-e", "normal,no-proc-macro", "--prefix", "none", "--target", "wasm32-unknown-unknown", "-f", "{p}").split("\n").map(l => l.match(/^(\S+) v(\S+)/)).filter(Boolean).map(m => m[1] + " " + m[2]))].filter(k => all.get(k)?.source).sort()
const texts = new Map(), missing = []
for (const k of inside) { const p = all.get(k), dir = dirname(p.manifest_path), files = readdirSync(dir).filter(f => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f)), pick = [files.find(f => /mit/i.test(f)) ?? files.find(f => /^licen[cs]e(\.\w+)?$/i.test(f)) ?? files.find(f => /zlib|bsd|apache/i.test(f)), ...files.filter(f => /^notice/i.test(f))].filter(Boolean)
  if (!pick.length) missing.push(k + " (" + p.license + ")"); for (const f of pick) { const t = readFileSync(join(dir, f), "utf8").replace(/\r/g, "").trim(); texts.set(t, [...texts.get(t) ?? [], `${k} (${p.license})`]) } }
writeFileSync(join(HERE, "../../public/sea/gpu/LICENSES.txt"), `translate.wasm contains the Rust standard library (MIT OR Apache-2.0, https://www.rust-lang.org/policies/licenses) and the libraries below.\n\n${missing.length ? "Without a text of their own: " + missing.join(", ") + "\n\n" : ""}` + [...texts].map(([t, who]) => "=".repeat(80) + "\n" + who.join("\n") + "\n" + "=".repeat(80) + "\n\n" + t).join("\n\n") + "\n")
console.log(inside.length, "libraries,", texts.size, "texts,", missing.length ? "without a text: " + missing : "none without a text")
