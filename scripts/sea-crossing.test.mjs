import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createPlane} = await import("../public/sea/geometry-plane.js")
const {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js")
hooks.deregister()

const DT = 1 / 60
// Each stroke jumps to 1 and falls by .87 a step, as the page hears a drum.
const drum = strokes => { const at = new Set(strokes.map(t => Math.round(t / DT))); let y = 0; return n => y = at.has(n) ? 1 : y * .87 }
const every = (from, to, gap) => Array.from({length: Math.ceil((to - from) / gap)}, (_, i) => from + i * gap)

// Runs the crossing from the start and keeps what drives the picture at every step.
function run({score = [30], until = 48, kicks = [], snares = [], reduced, readyAt, booked}) {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), rows = [], clock = {t: 0}
  water.cues = score.map(t => ({t, size: 1}))
  if (booked) water.dive = {next: water.cues[0].t, plan: [water.cues[0].t]}
  const prepare = readyAt === undefined ? undefined : () => () => clock.t >= readyAt
  const plane = createPlane({THREE, water, camera, prepare, reduced, quality: {name: "phone", detail: .4}, random: () => .5, make: createHelper(false)})
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  const kick = drum(kicks), snare = drum(snares)
  let planned = null
  try {
    for (let n = 1; n <= until / DT; n++) {
      const t = clock.t = n * DT, music = {low: 0, hitKick: kick(n), hitSnare: snare(n)}
      camera.position.set(0, 0, 8); camera.quaternion.identity()
      plane.step({t, dt: DT, camera, lead, music})
      planned ??= water.plane.at
      const u = plane.object.children[0].material.uniforms
      rows.push({t, reach: u.uReach.value, press: u.uPress.value.x, beat: u.uBeat.value, grow: u.uGrow.value, tall: u.uTall.value, tear: u.uHole.value.z, ring: u.uRing.value.y})
    }
  } finally { plane.dispose() }
  const opened = rows.find(r => r.tear > 0)?.t ?? null
  return {rows, planned, opened, at: t => rows[Math.round(t / DT) - 1]}
}

test("on a release the sheet is whole until it, and torn wide just after", () => {
  const {planned, opened, rows} = run({})
  assert.equal(planned, 30)
  assert.ok(opened >= 30 - DT / 2, `torn at ${opened}`)
  assert.ok(rows.some(r => r.t <= 30.35 && r.tear > 1))
})

test("shaders that come a little late leave it on its release", () => {
  const {opened} = run({readyAt: 30 - 14 + 3})
  assert.ok(opened >= 30 - DT / 2 && opened < 30.1, `torn at ${opened}`)
})

test("shaders that come too late make it leave that release and take a later one", () => {
  const {opened} = run({score: [30, 70], readyAt: 29, until: 72})
  assert.ok(opened >= 70 - DT / 2 && opened < 70.1, `torn at ${opened}`)
})

test("away from a release it opens on a stroke of the drum, or soon without one", () => {
  const quiet = run({score: [40], booked: true})
  assert.ok(quiet.planned < 30, "the dive has the release")
  assert.ok(quiet.opened !== null && Math.abs(quiet.opened - quiet.planned) <= 1.5, `planned ${quiet.planned}, torn at ${quiet.opened}`)
  const stroke = Math.round((quiet.planned + .55) / DT) * DT
  const {opened} = run({score: [40], booked: true, kicks: [...every(stroke - 6, stroke - 1.5, .5), stroke]})
  assert.ok(opened > stroke - DT / 2 && opened < stroke + 3.5 * DT, `stroke at ${stroke}, torn at ${opened}`)
})

test("on the way a kick moves the sheet and a snare what hangs on it", () => {
  const base = run({until: 26}), moved = (hit, key, from) => Math.max(...hit.rows.slice(Math.round(from / DT) - 1, Math.round((from + .3) / DT)).map(r => Math.abs(r[key] - base.at(r.t)[key])))
  const kick = run({until: 26, kicks: [25]}), snare = run({until: 26, snares: [25]}), far = run({until: 26, kicks: [19]})
  assert.ok(moved(kick, "press", 25) > .1 && moved(kick, "beat", 25) > 1, "a kick shakes the sheet")
  assert.ok(moved(far, "reach", 19) > .01, "and pushes it on toward us")
  assert.ok(moved(kick, "grow", 25) < 1e-9, "a kick leaves what hangs")
  assert.ok(moved(snare, "grow", 25) > .1, "a snare moves it")
  for (const key of ["press", "beat", "reach"]) assert.ok(moved(snare, key, 25) < 1e-9, "a snare leaves the sheet's " + key)
})

const beat = {kicks: every(10, 48, .5), snares: every(10.25, 48, 1)}

test("through a whole crossing with a drum nothing breaks or jumps", () => {
  for (const booked of [false, true]) {
    const {rows, opened} = run({...beat, booked, score: [booked ? 40 : 30]})
    assert.ok(opened !== null)
    for (const r of rows) for (const [key, value] of Object.entries(r)) assert.ok(Number.isFinite(value), `${key} at ${r.t}`)
    for (const key of ["tear", "press", "reach", "grow"]) {
      const range = Math.max(...rows.map(r => r[key])) - Math.min(...rows.map(r => r[key]))
      for (let i = 1; i < rows.length; i++) assert.ok(Math.abs(rows[i][key] - rows[i - 1][key]) <= .2 * range, `${key} jumps at ${rows[i].t}: ${rows[i - 1][key]} to ${rows[i][key]}, range ${range}`)
    }
  }
})

test("with reduced motion the drums move nothing", () => {
  const still = run({reduced: true}), played = run({reduced: true, ...beat})
  for (const r of played.rows) for (const [key, value] of Object.entries(r)) assert.ok(Math.abs(value - still.at(r.t)[key]) < 1e-9, `${key} at ${r.t}: ${still.at(r.t)[key]} without drums, ${value} with`)
})
