// MALIOC=the program node scripts/night/shaders.mjs [NAME...] : what the shaders of a far world cost a phone that draws nothing while it builds one, dearest world first.
// An Android phone stops for each shader it has not kept. Three things count: how long the longest takes (under 60 is good), how many there are, and the sum.
// MALIOC is Arm's free offline compiler (Mali Offline Compiler, part of Arm Performance Studio; CORE=Mali-G715 by default). Without it only the number and the length of the texts are told.
// The figure: processor time of that compiler in thousandths of a second, least of five (RUNS=15 for a closer look), less what an empty shader takes, in the measure of a yardstick.
// It ranks; it is no clock. Four shaders of the sea stopped a real phone (Mali-G715) for 1.4 to 2.4 times their figure, and one that the browser has kept still takes 20 to 100.
// --texts DIR also writes the texts there, as NAME-number.vert and .frag, the dearest first.
import {execFile} from "node:child_process"
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs"
import {availableParallelism, tmpdir} from "node:os"
import path from "node:path"
import {first} from "./first.mjs"
import {HERE, worldOf} from "./made.mjs"

const args = process.argv.slice(2), k = args.indexOf("--texts"), keep = k < 0 ? null : args.splice(k, 2)[1], tool = process.env.MALIOC, core = process.env.CORE ?? "Mali-G715", room = mkdtempSync(path.join(process.env.SCRATCH ?? tmpdir(), "shaders-"))
const names = args.length ? args : (await worldOf(HERE, "stage")).WORLDS.map(w => w.name), worlds = new Map(), all = new Map()
for (const name of names) { const own = new Map(); worlds.set(name, own); try { await first(name, undefined, {beside: false, linked(v, f) { const key = v + "\0" + f; if (!all.has(key)) all.set(key, {v, f, ms: 0}); own.set(key, all.get(key)) }}) } catch (e) { console.log("NO  ", String(e.message).slice(0, 300)) } }

// Processor time of one run, by the shell's own clock, so that a busy PC spoils it little.
const once = file => new Promise((go, no) => execFile("bash", ["-c", 'TIMEFORMAT="%3U %3S"; time "$0" -c "$1" "$2" > "$2.txt" 2>&1', tool, core, file], (e, _, err) => e ? no(Error(`${file}: ${err}`)) : go(err.trim().split(" ").reduce((a, x) => a + +x * 1000, 0))))
const RUNS = +(process.env.RUNS ?? 5)
const price = async file => { let ms = Infinity; for (let i = 0; i < RUNS; i++) ms = Math.min(ms, await once(file)); return ms }
// A yardstick of our own: a shader that is always the same, run again and again between the others. A busy PC makes it dearer too, so everything is told in its measure.
const YARD = 200, yard = "#version 300 es\nprecision highp float; uniform vec4 u[40]; in vec2 v; out vec4 o;\nfloat h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }\nfloat n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }\nvoid main(){ vec3 c=vec3(0.); vec2 p=v;\n" + Array.from({length: 40}, (_, i) => `if(p.x<u[${i}].x){ float a=n(p*${i + 3}.+u[${i}].yz),b=n(p.yx*a+u[${i}].w); c=mix(c,vec3(a,b,sin(a*b*${i + 1}.)),smoothstep(.1,.${30 + i},b)); p+=c.xy*${i % 2 ? ".1" : "-.2"}; }\n`).join("") + "o=vec4(c,1.); }\n"
try {
  if (tool) {
    const jobs = [], runs = {none: [], yard: []}, put = (name, text, then) => { const file = path.join(room, name); writeFileSync(file, text); return async () => then(await price(file)) }, mean = a => a.reduce((x, y) => x + y, 0) / a.length
    const none = put("none.frag", "#version 300 es\nprecision highp float; out vec4 o; void main(){ o=vec4(1.); }\n", ms => runs.none.push(ms)), beside = put("yard.frag", yard, ms => runs.yard.push(ms))
    let n = 0; for (const s of all.values()) { if (n++ % 6 === 0) jobs.push(none, beside); jobs.push(put(n + ".vert", s.v, ms => { s.a = ms }), put(n + ".frag", s.f, ms => { s.b = ms })) } jobs.push(none, beside)
    await Promise.all(Array.from({length: Math.min(6, availableParallelism())}, async () => { for (let job; job = jobs.shift();) await job() }))
    const nothing = mean(runs.none), scale = YARD / (mean(runs.yard) - nothing); for (const s of all.values()) s.ms = scale * (s.a - nothing + s.b - nothing); console.log(`(here an empty shader takes ${nothing.toFixed(0)} ms and the yardstick ${(YARD / scale).toFixed(0)} more, told as ${YARD})`)
  }
  const rows = [...worlds].map(([name, own]) => { const list = [...own.values()].sort((a, b) => b.ms - a.ms || b.f.length - a.f.length); return {name, list, sum: list.reduce((a, s) => a + s.ms, 0)} }).sort((a, b) => b.sum - a.sum || b.list.length - a.list.length)
  console.log(tool ? "world        shaders   sum  longest   the six longest" : "world        shaders   the six longest texts (set MALIOC for their cost)")
  for (const {name, list, sum} of rows) { console.log(tool ? `${name.padEnd(12)} ${String(list.length).padStart(6)} ${sum.toFixed(0).padStart(6)} ${(list[0]?.ms ?? 0).toFixed(0).padStart(7)}    ${list.slice(0, 6).map(s => Math.max(0, s.ms).toFixed(0)).join(" ")}` : `${name.padEnd(12)} ${String(list.length).padStart(6)}    ${list.slice(0, 6).map(s => s.v.length + s.f.length).join(" ")}`)
    if (keep) { mkdirSync(keep, {recursive: true}); list.forEach((s, i) => { writeFileSync(path.join(keep, `${name}-${i + 1}.vert`), s.v); writeFileSync(path.join(keep, `${name}-${i + 1}.frag`), s.f) }) } }
} finally { rmSync(room, {recursive: true, force: true}) }
