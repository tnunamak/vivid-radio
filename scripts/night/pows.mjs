// node scripts/night/pows.mjs [FILE ...] [--write] : every pow() in a shader of the far worlds whose base is not plainly zero or more.
// GLSL leaves pow() of a base below zero undefined: one chip gives the right square, another one nothing, and a phone draws black or white there. Also .5+.5*sin(a) and 1.-dot(n,v) can slip below zero
// by a rounding error. --write puts max(...,0.) round such a base. A square of something that is meant to go below zero has to be written as a product, by hand. sea-night-pieces.test.mjs keeps it so.
import fs from "node:fs"
import path from "node:path"
import {fileURLToPath} from "node:url"

const SEA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/sea")
/** Where the argument that begins at i ends. */
const end = (text, i) => { for (let deep = 0; i < text.length; i++) { const c = text[i]; if ("([".includes(c)) deep++; else if (")]".includes(c)) { if (!deep--) return i } else if (c === "," && !deep) return i } return i }
/** One call of a function that never gives less than zero, perhaps times or over a plain number; or a plain number. */
const plain = base => { const m = base.match(/^(max|abs|sat|clamp|exp|exp2|length|ss|smoothstep|step|fract|sqrt)\(/); if (!m) return /^\d*\.?\d+$|^\d+\.$/.test(base); let i = m[0].length; while (base[i = end(base, i)] === ",") i++
  const inside = base.slice(m[0].length, i); if (m[1] === "max" && !/(^|,)\s*(0?\.0*|0\.?|1e-\d+|\.\d+|\d+\.\d*)\s*(,|$)/.test(inside)) return false; if (m[1] === "clamp" && !/,\s*(0?\.\d*|0\.?|1e-\d+|\d+\.\d*)\s*,[^,]+$/.test(inside)) return false
  return /^\s*([*/]\s*(\d*\.?\d+|\d+\.))?$/.test(base.slice(i + 1)) }
export const pows = text => [...text.matchAll(/(?<![.\w])pow\(/g)].map(m => { const from = m.index + m[0].length, to = end(text, from); return {line: text.slice(0, from).split("\n").length, from, to, base: text.slice(from, to).trim()} }).filter(p => !plain(p.base))
export const worlds = () => fs.readdirSync(SEA).filter(f => /^night-.*\.js$/.test(f)).map(f => path.join(SEA, f))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes("--write"), given = process.argv.slice(2).filter(a => a !== "--write")
  for (const file of given.length ? given : worlds()) { let text = fs.readFileSync(file, "utf8"); const all = pows(text)
    for (const p of all) console.log(`${path.basename(file)}:${p.line} pow(${p.base.slice(0, 110)}`)
    if (write && all.length) { for (let p; (p = pows(text).at(-1));) text = `${text.slice(0, p.from)}max(${p.base},0.)${text.slice(p.to)}`; fs.writeFileSync(file, text) } }
}
