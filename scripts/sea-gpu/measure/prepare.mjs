// WEBGPU=.../webgpu/index.js node prepare.mjs OUT OPS.json TIMES.txt NAME=RECORDING.bin.. : what page.js reads, from recordings of the sea's graphics calls.
// TIMES has a line "link PROGRAM MS" for each program of the last recording, measured on the device in question: its ten slowest are built one by one.
// The pipelines each scene wants are found by playing it once without a card.
import {execFileSync} from "node:child_process"
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from "node:fs"
import {fileURLToPath, pathToFileURL} from "node:url"
import {player, reader} from "./player.js"
const [out, opsFile, times, ...tapes] = process.argv.slice(2), GPU = new URL("../../../public/sea/gpu/", import.meta.url), ops = JSON.parse(readFileSync(opsFile, "utf8")); mkdirSync(out, {recursive: true}); copyFileSync(opsFile, out + "/ops.json")
globalThis.WebGL2RenderingContext ??= class WebGL2RenderingContext {}; for (const [, k, v] of readFileSync(new URL(import.meta.resolve("typescript/lib/lib.dom.d.ts")), "utf8").matchAll(/readonly ([A-Z][A-Z\d_]+): (0x[\dA-F]+|\d+);/g)) WebGL2RenderingContext[k] ??= +v
const {create, globals} = await import(pathToFileURL(process.env.WEBGPU)); Object.assign(globalThis, globals); globalThis.CustomEvent ??= class extends Event {}
const gpu = globalThis.gpu_ = create(["backend=null"]) // held, or it is swept away with everything under it
const {createLayer} = await import(new URL("layer.js", GPU)), {translateWith} = await import(new URL("translate.js", GPU)), one = translateWith((await WebAssembly.instantiate(readFileSync(new URL("translate.wasm", GPU)), {})).instance.exports)
const open = file => { const b = readFileSync(file); return reader(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ops) }, scenes = []; let last
for (const pair of tapes) { const [name, file] = pair.split("="), tape = name.replace(/\W/g, ""); last = file
  console.log(name, execFileSync(process.execPath, [fileURLToPath(new URL("trim.mjs", import.meta.url)), opsFile, file, `${out}/${tape}.bin`], {encoding: "utf8"}).trim())
  const read = open(`${out}/${tape}.bin`), adapter = await gpu.requestAdapter(), device = await adapter.requestDevice({requiredFeatures: ["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]}); let errors = 0; device.addEventListener("uncapturederror", e => { if (!errors++) console.log(e.error.message.slice(0, 500)) })
  const canvas = Object.assign(new EventTarget(), {width: 526, height: 960}), screen = device.createTexture({size: [526, 960], format: "bgra8unorm", usage: 16}), byText = new Map(), states = {}
  const translate = (v, f) => { const x = one(v, f), id = byText.get(v + "\0" + f); return {...x, ready: Promise.resolve(x.code), learn: s => (states[id] ??= []).push(s)} }
  const gl = createLayer({device, canvas, context: {getCurrentTexture: () => screen}, format: "bgra8unorm", translate, eager: true}), p = player(gl, read), rest = async () => { gl.webgpu.submit(); await new Promise(r => setTimeout(r)) }
  for (const [id, {vertex, fragment}] of Object.entries(p.texts)) byText.set(vertex + "\0" + fragment, id)
  await p.programs(rest); await p.rest(rest); for (let i = 1; i < p.pictures; i++) { p.picture(i); await rest() }
  scenes.push({name, tape, states}); console.log("  ", p.pictures - 1, "pictures,", Object.values(states).flat().length, "pipelines,", errors, "errors,", gl.webgpu.counts.left, "left out"); if (errors || gl.webgpu.counts.left) process.exitCode = 1 }
const slow = [...readFileSync(times, "utf8").matchAll(/^link (\d+) (\d+)/gm)].map(m => [m[1], +m[2]]).sort((a, b) => b[1] - a[1]).slice(0, 10), {texts} = player(null, open(last))
writeFileSync(out + "/ten.json", JSON.stringify(slow.map(([id, ms]) => ({id: +id, ms, ...texts[id]})))); writeFileSync(out + "/scenes.json", JSON.stringify(scenes)); console.log("the ten:", slow.map(x => x.join(":")).join(" ")); process.exit()
