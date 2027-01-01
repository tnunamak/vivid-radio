// node scripts/night/same.mjs NAME... [--from REF] : does a far world that is now made in pieces look the same as before, to the last bit? No browser, some seconds a world.
// The world public/sea/night-NAME.js of this folder and the one of REF (the last state in which every world was made in one piece) are made with the same seed and led through the same
// song, with drums, a release, a jump back and a second release. At twelve moments everything that reaches a picture is compared: the tree of things in its order, places, points,
// counts, pictures, uniforms, shader texts, and whatever the world draws for itself. Then how many pieces there are, and how long the longest is. Exit 1 if anything differs,
// if a rule of the agreement (night-stage-guest.js) is broken, or if a piece is too long. --list [NAME...] : only the pieces, of all worlds, the slowest first.
import {execFileSync} from "node:child_process"
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs"
import {homedir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import {HERE, RELEASE, THREE, facts, make, paper, pieces, worldOf} from "./made.mjs"
const args = process.argv.slice(2), take = n => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1] }, flag = n => { const i = args.indexOf(n); return i >= 0 && !!args.splice(i, 1) }
const from = take("--from") ?? "efb7d5c8", list = flag("--list"), LIMIT = 4
const {QUALITY: {phone: PHONE, strong: STRONG}} = await import(pathToFileURL(join(HERE, "public/sea/sea.js")).href)
const say = p => `${p.longest.toFixed(1).padStart(6)} ms the longest of ${p.count} pieces${p.count > 1 ? ` (number ${p.at}${p.label ? `, ${p.label}` : ""})` : ""}, ${p.whole.toFixed(1)} ms in all`
if (list) {
  const names = args.length ? args : (await worldOf(HERE, "stage")).WORLDS.map(w => w.name), all = [], left = [...names], lane = async () => { for (let n; (n = left.shift());) try { all.push(await pieces(n, PHONE)) } catch (e) { console.log("NO  ", e.message) } }; await Promise.all(Array.from({length: 6}, lane))
  for (const p of all.sort((a, b) => b.longest - a.longest)) console.log(p.name.padEnd(12), say(p)); process.exit(0)
}
if (!args.length) { console.log("node scripts/night/same.mjs NAME... [--from REF] | --list [NAME...]"); process.exit(1) }
const {foretell} = await worldOf(HERE, "stage-guest"), plan = foretell(RELEASE), row = (t, n) => { const r = plan[Math.round(t * 60)], on = n % 36, off = (n + 18) % 36; return {...r, kick: on < 4 ? .8 : .1, beat: on === 0, hitKick: Math.exp(-on / 6), hitSnare: .8 * Math.exp(-off / 5)} }
// what is given back: three.js tells it to whoever listens
let freed = new Set(); { const tell = THREE.EventDispatcher.prototype.dispatchEvent; THREE.EventDispatcher.prototype.dispatchEvent = function (e) { if (e.type === "dispose") freed.add(this); return tell.call(this, e) } }
const kinds = set => { const n = {}; for (const o of set) { const k = o.isTexture ? "texture" : o.isMaterial ? "material" : o.isBufferGeometry ? "geometry" : o.isRenderTarget || o.isWebGLRenderTarget ? "target" : o.type ?? "thing"; n[k] = (n[k] ?? 0) + 1 } return Object.entries(n).sort().map(([k, v]) => `${v} ${k}`).join(", ") || "nothing" }
const old = (mkdirSync(join(homedir(), ".tmp"), {recursive: true}), mkdtempSync(join(homedir(), ".tmp", "night-same-"))); let wrong = 0

function differs(a, b, when) { // the first places where two lists of facts part
  const A = facts(a), B = facts(b), n = Math.max(A.length, B.length), out = []; for (let i = 0; i < n && out.length < 4; i++) if (A[i]?.[0] !== B[i]?.[0]) { out.push(`${when}: before there was ${A[i]?.[0] ?? "nothing more"}, now ${B[i]?.[0] ?? "nothing more"}`); break } else if (A[i][1] !== B[i][1]) out.push(`${when}: ${A[i][0] || "the whole"} was ${A[i][1].slice(0, 90)}, is ${B[i][1].slice(0, 90)}`)
  return {out, count: A.length}
}
function compare(was, is, more) {
  const sides = [was, is].map(module => ({module, seen: []})); for (const s of sides) s.renderer = paper(x => s.seen.push(facts(x)))
  const pairs = (a, b, when) => { if (a.length !== b.length) return [`${when}: it drew ${a.length} pictures for itself, now ${b.length}`]; for (let i = 0; i < a.length; i++) { const k = a[i].findIndex((f, j) => f[0] !== b[i][j]?.[0] || f[1] !== b[i][j][1]); if (k >= 0 || a[i].length !== b[i].length) return [`${when}: picture ${i + 1} that it draws for itself: ${a[i][k]?.join(" was ").slice(0, 160)}, is ${b[i][k]?.[1].slice(0, 90)}`] } return [] }
  for (const s of sides) Object.assign(s, make(s.module, s.renderer, {...more, plan: foretell(RELEASE), each: n => { if (s.renderer.getRenderTarget()) s.loose ??= n }}))
  const [A, B] = sides, out = [], result = {pieces: B.pieces, count: 0, out}; if (B.loose) out.push(`after piece ${B.loose} the renderer still has the world's own target`)
  if (A.random.drawn !== B.random.drawn) out.push(`${A.random.drawn} random numbers were drawn, now ${B.random.drawn}`)
  const look = when => { for (const s of sides) { s.renderer.see = x => s.seen.push(facts(x)); s.world.draw?.(); s.renderer.see = null; s.renderer.render(s.world.scene, s.world.eye) }
    out.push(...pairs(A.seen, B.seen, when)); A.seen.length = B.seen.length = 0; const d = differs(A.world, B.world, when); result.count = Math.max(result.count, d.count); out.push(...d.out); const k = A.renderer.log.findIndex((l, i) => l !== B.renderer.log[i]); if (k >= 0 || A.renderer.log.length !== B.renderer.log.length) out.push(`${when}: the renderer was asked "${A.renderer.log[k]}", now "${B.renderer.log[k]}"`); A.renderer.log.length = B.renderer.log.length = 0 }
  const moments = new Set([0, 1, 300, 1500, 2150, 2251, 2280, 2400, 2700, 3300, 3700, 4100]); let t = 0; for (const s of sides) s.renderer.see = null
  if (!out.length) { out.push(...pairs(A.seen, B.seen, "while it was made")); const d = differs(A.world, B.world, "just made"); result.count = d.count; out.push(...d.out); A.seen.length = B.seen.length = 0 }
  for (let n = 0; n <= 4100 && !out.length; n++, t += 1 / 60) { if (n === 3350) t = 31; /* a jump back in the song */ if (n === 2600) for (const s of sides) s.world.resize?.(more.height, more.width)
    const music = row(t, n); for (const s of sides) { s.world.step({t: n / 60, dt: 1 / 60, n, age: n / 60, music: {...music}}); if (!moments.has(n) && s.world.draw) s.world.draw() } if (moments.has(n)) look(`at ${(n / 60).toFixed(1)} s`) }
  const gone = sides.map(s => { freed = new Set(); s.world.dispose?.(); return kinds(freed) }); if (gone[0] !== gone[1]) out.push(`at the end it gave back ${gone[0]}, now ${gone[1]}`)
  return result
}
// Stopped after any of its pieces, it has given back what it drew with.
function stopped(module, more) {
  const left = stop => { freed = new Set(); const renderer = paper(), {world, pieces} = make(module, renderer, {...more, plan: foretell(RELEASE), stop}); world?.dispose?.(); return {pieces, left: new Set([...renderer.used].filter(o => !freed.has(o) && !freed.has(o.texture)))} }
  const whole = left(Infinity), n = whole.pieces; for (let i = 1; i < n; i += Math.max(1, Math.floor(n / 30))) { const now = left(i).left; if (now.size > whole.left.size) return [`stopped after piece ${i} of ${n} it keeps ${kinds(now)}`] } return []
}
try {
  execFileSync("sh", ["-c", `git -C "$1" archive "$2" public/sea | tar -x -C "$3"`, "sh", HERE, from, old]); writeFileSync(join(old, "package.json"), '{"type": "module"}')
  for (const name of args) try {
    const was = await worldOf(old, name), is = await worldOf(HERE, name), out = []; let count = 0
    for (const more of [{seed: 17, quality: PHONE, width: 412, height: 892}, {seed: 40523, quality: STRONG, width: 1280, height: 720}]) { const r = compare(was, is, more); count += r.count; out.push(...r.out.map(l => `seed ${more.seed}, ${l}`)) }
    if (!out.length) out.push(...stopped(is, {quality: PHONE}))
    const p = await pieces(name, PHONE); for (const l of out.slice(0, 6)) console.log("NO  ", name, l)
    if (!out.length) console.log("ok  ", name, `the same as in ${from}: ${count} facts at each of twelve moments`)
    const long = p.longest >= LIMIT; console.log(long ? "NO  " : "ok  ", name, say(p)); if (p.count > 1) console.log("     the five longest:", p.ms.map((ms, i) => [ms, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([ms, i]) => `${ms.toFixed(1)} (${i + 1}${p.labels[i] ? " " + p.labels[i] : ""})`).join(", "))
    wrong += out.length > 0 || long
  } catch (e) { wrong++; console.log("NO  ", name, e.stack.split("\n").slice(0, 3).join(" ")) }
} finally { rmSync(old, {recursive: true}) }
process.exit(wrong ? 1 : 0)
