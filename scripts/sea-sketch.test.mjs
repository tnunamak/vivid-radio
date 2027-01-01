// The first drawing of a visit (public/sea/sketch.js): what it guesses before there is a sea has to be what the sea then is, and it hands over to it without a jump.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {card, SILENCE, THREE} from "./sea-calm-kit.mjs"
const {createSea} = await import("../public/sea/sea.js"), {createSketch, openingOf, tableOf} = await import("../public/sea/sketch.js"), {createSketchLink, sizeOf} = await import("../public/sea/sketch-world.js"), {createShape, ROWS} = await import("../public/sea/hero-shape.js"), {depthOf, linesOf} = await import("../public/sea/sketch-trace.js")
const W = 448, H = 819, quietly = f => { const {error, warn} = console; console.error = console.warn = () => {}; try { return f() } finally { console.error = error; console.warn = warn } }
const near = (a, b, d, what) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < d, `${what}: ${a} is not ${b}`))

/** A canvas that keeps where every stroke went and how much of the picture is covered. */
function paper(seed, more) {
  let path = [], picture; const g = new Proxy({beginPath() { path = [] }, moveTo: (x, y) => path.push([x, y]), lineTo: (x, y) => path.push([x, y]), quadraticCurveTo: (a, b, x, y) => path.push([x, y]),
    stroke() { picture.strokes.push({path, ink: g.strokeStyle, wide: g.lineWidth}) }, fill() {}, fillRect() { if (g.globalCompositeOperation === "copy") picture.ground = Number(g.fillStyle.match(/([\d.]+)\)$/)[1]) }, drawImage() {},
    createRadialGradient: () => ({addColorStop() {}}), createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData() {}}, {get: (o, k) => o[k], set: (o, k, v) => { o[k] = v; return true }})
  const canvas = {getContext: () => g}, sketch = createSketch({canvas, sheet: () => canvas, seed, ...more}); sketch.size(W, H); let n = 0
  return {sketch, run(seconds) { for (const end = n + Math.round(seconds * 60); n < end;) { picture = {strokes: [], ground: 1}; picture.any = sketch.picture(5 + n++ / 60) } return picture }}
}

test("the drawing opens in the colours that the sea of the same visit then has", () => {
  for (const seed of [17, 991, 4242, 5, 123456789, 4294967295]) {
    const said = [], canvas = {style: {}}, dawn = {style: {}, querySelector: () => canvas, remove() {}}, had = [globalThis.addEventListener, globalThis.removeEventListener]; globalThis.addEventListener = globalThis.removeEventListener = () => {}
    const sea = quietly(() => createSea({canvas: card(), width: W, height: H, quality: "phone", seed, only: ["director", "dive", "hand", "pulse", "hero"]})); sea.frame.greeting = true; sea.step(SILENCE)
    const link = createSketchLink({dawn, sketch: {drawn: true, postMessage: m => said.push(m), terminate() {}}}); link.stepped(sea)
    const {look, hub} = said.find(m => m.word === "look").more, first = openingOf(seed); assert.equal(look.dark, first.dark, "seed " + seed); near(look.share, first.share, .02, "the share of the four media")
    tableOf(first.dark).forEach((medium, m) => { for (const [row, c] of Object.entries(medium)) near(look.table[m][row], c, .03, `medium ${m}, ${row}`) })
    near(hub, [0, 0, -26.1], 1.2, "the jellyfish is where it is drawn"); link.leave(); sea.dispose(); [globalThis.addEventListener, globalThis.removeEventListener] = had
  }
})

test("a jellyfish swims in the middle within half a second, and it goes on where the real one is", () => {
  const {sketch, run} = paper(17), middle = p => { const all = p.strokes.flatMap(s => s.path); return [0, 1].map(k => all.reduce((a, x) => a + x[k], 0) / all.length) }
  const early = run(.4), [x, y] = middle(early); assert.ok(early.strokes.length > 20 && Math.hypot(x - W / 2, y - H / 2) < 30, `${early.strokes.length} strokes about ${x}, ${y}`)
  const later = run(2); assert.ok(later.strokes.length > 150 && later.ground === 1); assert.notDeepEqual(run(.1).strokes[0].path, later.strokes[0].path, "it stands still")
  // the real one: another place in the picture, and the drawn one goes there within the time in which both are seen
  const turn = [1, 0, 0, 0, 1, 0, 0, 0, 1], camera = {view: new THREE.Matrix4().elements, lens: [2.1445 * H / W, 2.1445]}; sketch.tell("open"); sketch.tell("pose", {hub: [3, 2, -20], turn, camera, profile: createShape(THREE).texture.image.data.slice(0, ROWS * 8)}); sketch.tell("close")
  const want = [W / 2 + 3 / 20 * 2.1445 * H / 2, H / 2 - 2 / 20 * 2.1445 * H / 2], there = p => p.strokes.filter(s => s.path.every(([x, y]) => Math.hypot(x - want[0], y - want[1]) < 110)).length
  const grounds = [], bells = Array.from({length: 60}, () => { const p = run(1 / 60); grounds.push(p.ground); return there(p) }); assert.ok(bells[0] < 90 && bells[30] > 120, `strokes about the real one: ${bells}`)
  assert.ok(grounds.every((g, i) => !i || g <= grounds[i - 1] && grounds[i - 1] - g < .1), "the ground goes smoothly: " + grounds); assert.equal(grounds.at(-1), 0, "nothing lies before the real picture")
  assert.equal(run(4).any, false, "and in the end there is nothing left of it")
})

test("of what will stand there the edges are drawn, and not the seams between its triangles", () => {
  const box = new THREE.BoxGeometry(4, 8, 4, 6, 12, 6), camera = new THREE.PerspectiveCamera(50, W / H, .1, 200); camera.position.set(0, 0, 24); camera.updateMatrixWorld(); const w = 152, h = Math.round(w * H / W)
  const it = depthOf([{id: 7, p: box.attributes.position.array, i: box.index.array, m: new THREE.Matrix4().elements, each: null}], camera.matrixWorldInverse.elements, camera.projectionMatrix.elements, w, h); let r; while (!(r = it.next()).done); const lines = linesOf(r.value, w, h)
  assert.ok(lines.length > 0 && lines.every(l => l.id === 7)); const at = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera); return [p.x / 2 + .5, .5 - p.y / 2] }, [left, top] = at(-2, 4, 2), [right, low] = at(2, -4, 2)
  for (const {line} of lines) for (let i = 0; i < line.length; i += 3) { const x = line[i], y = line[i + 1], off = Math.min(Math.abs(x - left), Math.abs(x - right), Math.abs(y - top) * H / W, Math.abs(y - low) * H / W); assert.ok(off < .03, `a line at ${x}, ${y} inside the box`) }
})

test("the page has the drawing at work before any file of the sea, and no words over it", () => {
  const page = readFileSync("public/index.html", "utf8"), start = page.slice(page.indexOf("/* ?sea=new"), page.indexOf("/sea/early.js")); assert.match(start, /transferControlToOffscreen\(\)/); assert.match(start, /new Worker\("\/sea\/sketch\.js"/)
  assert.doesNotMatch(readFileSync("public/sea/live.js", "utf8"), /Opening the new sea/); for (const s of [[448, 819, 3], [1920, 1080, 1]]) { const [w, h] = sizeOf(...s); assert.ok(w * h < 561000 && Math.abs(w / h - s[0] / s[1]) < .01) }
})
