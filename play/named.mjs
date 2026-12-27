// A page knows its first file, that one names the next, and so on: each step is one more journey to the station, and
// a game is up to ten steps deep. So every page names all the files it needs at its start, and the phone fetches them at once.
//
//   node play/named.mjs   writes the names into the games page and each game's page. The test fails when they are not true.
//
// What a page only asks for later (import()) is not named: it may never be needed.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const OUTSIDE = /^\/vendor\//; // It comes from the station and imports nothing.
const imports = text => [...text.matchAll(/^\s*(?:(?:import|export)\b[\w\s$*{},]*?\bfrom|import)\s*["']([^"']+)["']/gm)].map(m => m[1]);

// Every file that a page needs before it can begin, as the page itself would write it.
export function needs(page, html = readFileSync(page, "utf8")) {
  const met = new Set(), at = dirname(page);
  const ask = (name, from) => {
    if (OUTSIDE.test(name)) return met.add(name);
    const file = join(from, name); if (met.has(file)) return; met.add(file);
    for (const next of imports(readFileSync(file, "utf8"))) ask(next, dirname(file));
  };
  for (const [, tag, own] of html.matchAll(/<script type="module"([^>]*)>([^]*?)<\/script>/g)) {
    const src = /src="([^"]+)"/.exec(tag)?.[1]; if (src) ask(src, at); else for (const name of imports(own)) ask(name, at);
  }
  return [...met].map(f => OUTSIDE.test(f) ? f : relative(at, f).split("\\").join(posix.sep)).sort();
}
const LINKS = /(?:<link rel="modulepreload" href="[^"]+">\n)+/;
const lines = page => needs(page).map(f => `<link rel="modulepreload" href="${f}">\n`).join("");
export const named = html => [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
export const pages = () => [join(ROOT, "index.html"), ...readdirSync(join(ROOT, "next")).map(d => join(ROOT, "next", d, "index.html")).filter(existsSync)];
export function write(page) {
  const html = readFileSync(page, "utf8"), bare = html.replace(LINKS, ""), next = bare.replace(/(<\/title>\n)/, (_, end) => end + lines(page));
  if (next === bare) throw Error("no title in " + page); if (next !== html) writeFileSync(page, next); return next !== html;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const page of pages()) console.log(write(page) ? "written" : "as it was", relative(ROOT, page), named(readFileSync(page, "utf8")).length);
