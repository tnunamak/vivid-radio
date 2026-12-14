// Rehearse the Palace passage on fixed frames: a neutral null control, then each
// cue age, from both mouths and from inside. Fails on page or shader errors,
// on a neutral frame that matches its peak, on more than five draws, on meshes
// left behind by dispose, and on tier 0 not being cheaper than tier 2.
import { chromium } from "playwright-core"
import assert from "node:assert/strict"
import { mkdirSync, writeFileSync } from "node:fs"
import { present } from "../../runtime/world/core/direction.mjs"

const OUT = "runtime/world/passage"
const AGES = [-1.2, .6, 1.8, 3, 4.6]
const T = 10
const MUSIC = { bass: .3, mid: .3, air: .3, energy: .4, pulse: 0 }
const SIZE = 480
const VIEWS = [
  { name: "mouth-plus-z", camera: [0, 0, 45], target: [0, 0, 0] },
  { name: "mouth-minus-z", camera: [0, 0, -45], target: [0, 0, 0] },
  { name: "interior", camera: [0, 0, 0], target: [0, 0, -1] }
]

const frames = AGES.map(age => present({ age, strength: 1, atMs: 3000 }, { manual: false, reduced: false, encounter:"passage" }))
const peakIndex = AGES.indexOf(.6)
const states = [{label:"null",passage:null}, ...frames.map((f,i)=>({label:"age"+AGES[i],passage:f.passage}))]
assert.equal(states[peakIndex+1].passage.frontZ,12)

// Runs in the page. Everything it needs comes through `args`.
function renderAll({ views, states, music, t, size, peak }) {
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(size, size)
  renderer.setClearColor(0x05060a, 1)
  const scene = new THREE.Scene()
  const root = new THREE.Group()
  scene.add(root)
  const palace = makePalace(THREE, root, 30)
  const camera = new THREE.PerspectiveCamera(58, 1, .1, 400)
  const probe = document.createElement("canvas")
  probe.width = probe.height = size
  const ctx = probe.getContext("2d", { willReadFrequently: true })

  function shot(view, passage, tier) {
    camera.position.set(...view.camera)
    camera.lookAt(...view.target)
    camera.updateMatrixWorld()
    palace(t, music, new THREE.Vector3(...view.camera), passage, tier)
    renderer.render(scene, camera)
    const info = renderer.info.render
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(renderer.domElement, 0, 0)
    const px = ctx.getImageData(0, 0, size, size).data
    let hash = 2166136261
    for (let i = 0; i < px.length; i++) hash = Math.imul(hash ^ px[i], 16777619) >>> 0
    return {
      hash,
      draws: info.calls,
      triangles: info.triangles,
      dataUrl: probe.toDataURL("image/png")
    }
  }

  const grid = views.map(view => states.map((s, i) => ({
    view: view.name, index: i, label: s.label, ...shot(view, s.passage, 2)
  })))
  const front = views[0]
  const peakPassage = states[peak + 1].passage
  const tier0 = shot(front, peakPassage, 0).triangles
  const tier2 = shot(front, peakPassage, 2).triangles
  palace.dispose()
  const leftover = root.children.length
  renderer.dispose()
  return { grid, tier0, tier2, leftover }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--enable-gpu", "--use-angle=gl"]
})
try {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } })
  const errors = []
  page.on("pageerror", e => errors.push(String(e)))
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()) })
  await page.setContent("<!doctype html><body style='margin:0;background:#05060a'></body>")
  const scripts = ["node_modules/three/build/three.min.js","public/passage-school.js","public/palace.js"]
  for (const path of scripts) await page.addScriptTag({ path })

  const result = await page.evaluate(renderAll, {
    views: VIEWS, states, music: MUSIC, t: T, size: SIZE, peak: peakIndex
  })
  assert.deepEqual(errors, [])

  mkdirSync(OUT, { recursive: true })
  for (const row of result.grid) for (const shot of row) {
    const file = `${OUT}/${shot.view}-${String(shot.index).padStart(2, "0")}-${shot.label}.png`
    writeFileSync(file, Buffer.from(shot.dataUrl.split(",")[1], "base64"))
  }

  for (const row of result.grid) for (const shot of row)
    assert.ok(shot.draws <= 5, `${shot.view} ${shot.label} made ${shot.draws} draws`)
  assert.equal(result.leftover, 0, "meshes remained in parent after dispose")
  for (const row of result.grid.slice(0, 2)) {
    const [neutral] = row
    const near = row[peakIndex+1], far = row[AGES.indexOf(3)+1]
    assert.equal(new Set([neutral.hash,near.hash,far.hash]).size,3,near.view+" must show distinct near and far banks")
  }
  assert.ok(result.tier0 < result.tier2, `tier0 ${result.tier0} triangles, tier2 ${result.tier2}`)
  console.log("Passage triangles", result.tier0, result.tier2, "Frames in", OUT)
} finally { await browser.close() }
