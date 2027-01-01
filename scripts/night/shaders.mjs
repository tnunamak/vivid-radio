// MALIOC=the program node scripts/night/shaders.mjs [NAME...] : what the shaders of a far world cost a phone that draws nothing while it builds one, dearest world first.
// An Android phone stops for each shader it has not kept. Three things count: how long the longest takes (under 60 is good), how many there are, and the sum.
// "stops" is how many there are, all asked for one by one before the opening; a listener with such a phone sees just so many. A browser on a Mac asked for the same number.
// MALIOC is Arm's free offline compiler (Mali Offline Compiler, part of Arm Performance Studio; CORE=Mali-G715 by default). Without it only the number and the length of the texts are told.
// The figure: how many steps the processor takes for that compiler to build the shader, less those for an empty one, where a yardstick of our own is 200. valgrind counts them (VALGRIND=the program,
// if it is not installed; VALGRIND_LIB as it wants it). Time would change with all else that the PC does; this is the same to the last step each time, so once is enough, some five seconds a shader.
// It ranks; it is no clock. Four shaders of the sea stopped a real phone (Mali-G715) for 1.4 to 2.4 times their figure in thousandths of a second, and one that the browser has kept still takes 20 to 100.
// --save puts the figures into shaders.json, from which scripts/sea-night-shaders.test.mjs knows what a world costs. Without names it measures only the worlds whose shaders have changed.
// --texts DIR also writes the texts there, as NAME-number.vert and .frag, the dearest first.
import {execFile} from "node:child_process"
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {availableParallelism, tmpdir} from "node:os"
import path from "node:path"
import {first} from "./first.mjs"
import {HERE, worldOf} from "./made.mjs"
const {bare, nameOf} = await import("../../public/sea/warm.js") // not before made.mjs, which tells node where three.js is

/** Every shader of a world, how many times the card is asked for one (stops: the same one again counts again), and a short name for all of them together: another name, other shaders. Notes and empty lines do not count. */
export async function shadersOf(name) { const own = new Map(); let stops = 0; await first(name, undefined, {beside: false, linked(v, f) { stops++; own.set(v + "\0" + f, {v, f, ms: 0}) }}); return {own, stops, print: nameOf([...own.values()].map(s => nameOf(bare(s.v).trim(), bare(s.f).trim())).sort().join(), "")} }
export const TABLE = new URL("./shaders.json", import.meta.url), table = () => existsSync(TABLE) ? JSON.parse(readFileSync(TABLE, "utf8")) : {}

if (process.argv[1]?.endsWith("shaders.mjs")) {
const args = process.argv.slice(2), s = args.indexOf("--save"), save = s >= 0 && !!args.splice(s, 1), k = args.indexOf("--texts"), keep = k < 0 ? null : args.splice(k, 2)[1], tool = process.env.MALIOC, core = process.env.CORE ?? "Mali-G715", room = mkdtempSync(path.join(process.env.SCRATCH ?? tmpdir(), "shaders-"))
const names = args.length ? args : (await worldOf(HERE, "stage")).WORLDS.map(w => w.name), rows = [], known = new Map()
const steps = text => { if (!known.has(text)) known.set(text, new Promise((go, no) => { const file = path.join(room, known.size + (/gl_Position/.test(text) ? ".vert" : ".frag")); writeFileSync(file, text)
  todo.push(() => new Promise(done => execFile(process.env.VALGRIND ?? "valgrind", ["--tool=cachegrind", "--cache-sim=no", "--cachegrind-out-file=/dev/null", tool, "-c", core, file], {maxBuffer: 1 << 26}, (e, out, err) => { const m = err.match(/I\s+refs:\s+([\d,]+)/); if (e || !m) no(Error(`${file}: ${(out + err).slice(-400)}`)); else go(+m[1].replaceAll(",", "")); done() }))); next() })); return known.get(text) }
const todo = []; let busy = 0; const next = async () => { if (busy >= Math.min(8, availableParallelism()) || !todo.length) return; busy++; await todo.shift()(); busy--; next() }
const YARD = 200, yard = "#version 300 es\nprecision highp float; uniform vec4 u[40]; in vec2 v; out vec4 o;\nfloat h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }\nfloat n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }\nvoid main(){ vec3 c=vec3(0.); vec2 p=v;\n" + Array.from({length: 40}, (_, i) => `if(p.x<u[${i}].x){ float a=n(p*${i + 3}.+u[${i}].yz),b=n(p.yx*a+u[${i}].w); c=mix(c,vec3(a,b,sin(a*b*${i + 1}.)),smoothstep(.1,.${30 + i},b)); p+=c.xy*${i % 2 ? ".1" : "-.2"}; }\n`).join("") + "o=vec4(c,1.); }\n"
try {
  const [none, most] = tool ? await Promise.all([steps("#version 300 es\nprecision highp float; out vec4 o; void main(){ o=vec4(1.); }\n"), steps(yard)]) : [], one = (most - none) / YARD
  await Promise.all(names.map(async name => { let all; try { all = await shadersOf(name) } catch (e) { console.log("NO  ", String(e.message).slice(0, 300)); return }
    const {own, stops, print} = all, list = [...own.values()]; if (save && !args.length && table()[name]?.print === print) return
    if (tool) await Promise.all(list.map(async s => { const [v, f] = await Promise.all([steps(s.v), steps(s.f)]); s.ms = (v + f - 2 * none) / one }))
    list.sort((a, b) => b.ms - a.ms || b.f.length - a.f.length); const sum = list.reduce((a, s) => a + s.ms, 0); rows.push({name, list, stops, sum})
    if (save && tool) writeFileSync(TABLE, (all => "{\n" + Object.keys(all).sort().map(n => `  ${JSON.stringify(n)}: ${JSON.stringify(all[n])}`).join(",\n") + "\n}\n")({...table(), [name]: {stops, longest: Math.round(list[0].ms), sum: Math.round(sum), print}})) // world by world: what is done is done
  }))
  console.log(tool ? "world          stops   sum  longest   the six longest" : "world          stops   the six longest texts (set MALIOC for their cost)")
  for (const {name, list, stops, sum} of rows.sort((a, b) => b.sum - a.sum || b.stops - a.stops)) { console.log(tool ? `${name.padEnd(12)} ${String(stops).padStart(6)} ${sum.toFixed(0).padStart(6)} ${list[0].ms.toFixed(0).padStart(7)}    ${list.slice(0, 6).map(s => s.ms.toFixed(0)).join(" ")}` : `${name.padEnd(12)} ${String(stops).padStart(6)}    ${list.slice(0, 6).map(s => s.v.length + s.f.length).join(" ")}`)
    if (keep) { mkdirSync(keep, {recursive: true}); list.forEach((s, i) => { writeFileSync(path.join(keep, `${name}-${i + 1}.vert`), s.v); writeFileSync(path.join(keep, `${name}-${i + 1}.frag`), s.f) }) } }
} finally { rmSync(room, {recursive: true, force: true}) }
}
