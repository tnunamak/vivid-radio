// The house of four dimensions is played by the drums: it rests, turns a few degrees through the fourth dimension on a kick, and on the song's big moment
// finishes its quarter turn and goes on through a whole one more. Whoever swims inside is never met by a wall that a kick throws.
import test from "node:test"
import assert from "node:assert/strict"
import {open, THREE} from "./sea-calm-kit.mjs"

const GAPS = [37, 53, 41, 67, 31, 59, 43, 71], kicks = []
for (let n = 90, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) kicks.push(n)
const turned = (a, b) => { let trace = 0; for (let i = 0; i < 16; i++) trace += a[i] * b[i]; return Math.acos(Math.min(1, Math.max(-1, trace / 2 - 1))) * 180 / Math.PI }
// The real part, with the lens and the lead held at a place seen from the house. Degrees through the fourth dimension, added up picture by picture.
const world = open(3); world.step()
const {create} = await import("../public/sea/geometry.js")
function run({drums = true, level = .8, big = 1e9, reduced = false, seconds = 12, away = 60, path} = {}) {
  const camera = new THREE.PerspectiveCamera(), water = {uniforms: world.water.uniforms, glsl: ""}, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}, found = []
  const part = create({THREE, camera, water, seed: 3, quality: {name: "phone", detail: .55}, random: () => .5, make() {}, reduced})
  const house = () => { const n = water.places(0, 0, 0, 400, found); return found.slice(0, n).find(w => w.id % 2 === 0) }
  let turn; part.object.traverse(o => { turn ??= o.material?.uniforms?.uTurn4?.value })
  const home = house(), at = [0], room = []; assert.ok(home && turn, "the house is there"); let was = [...turn.elements]
  for (let n = 0; n < seconds * 60; n++) {
    const beat = drums && kicks.includes(n), s = path ? path(n) : away
    lead.position.set(home.x + s, home.y, home.z); camera.position.copy(lead.position).y += path ? 0 : 1; camera.updateMatrixWorld()
    part.step({dt: 1 / 60, t: n / 60, n, life: .6, camera, lead, music: {beat, hitKick: beat ? 1 : 0, hitSnare: 0, kick: beat ? .9 : 0, level, low: level, gather: 0, release: n < big ? 0 : Math.max(0, 1 - (n - big) / 180)}})
    at.push(at.at(-1) + turned(was, turn.elements)); was = [...turn.elements]; if (path) room.push(water.clear(lead.position.x, lead.position.y, lead.position.z))
  }
  part.dispose(); at.room = room; return at
}
const within = (a, b) => kicks.filter(n => n > a && n < b), gone = (at, a, b) => at[b] - at[a] // at[n] is the turn before row n

test("each kick, however uneven, turns the house equally far, and it rests again", () => {
  const at = run(), hits = within(80, 690); assert.ok(hits.length >= 10)
  for (const n of hits) {
    assert.ok(gone(at, n, n + 9) > 3, `.15 s after the kick at ${n}: ${gone(at, n, n + 9)} degrees`)
    const far = gone(at, n, n + 24); assert.ok(far > 5 && far < 7, `the kick at ${n}: ${far} degrees`)
    assert.ok(gone(at, n + 27, n + 30) < .1, `at rest after the kick at ${n}: ${gone(at, n + 27, n + 30)}`)
  }
})
test("the big moment turns it far more than any kick, at once, and eases out", () => {
  for (const big of [300, 420]) { const at = run({big}), far = gone(at, big, big + 300)
    assert.ok(gone(at, big, big + 9) > 4, "it answers at once"); assert.ok(far > 90 && far < 230, `a whole quarter turn and more: ${far}`)
    assert.ok(gone(at, big, big + 90) > 3 * gone(at, big + 210, big + 300), "easing out")
    for (let n = big; n < big + 300; n++) assert.ok(gone(at, n, n + 1) < 3, `no leap at ${n}: ${gone(at, n, n + 1)}`) }
})
test("a quiet song turns it less, no drums and less motion drift, and the same song gives the same numbers", () => {
  const soft = run({level: .1}), n = within(180, 690)[1], small = gone(soft, n, n + 24); assert.ok(small > 1.5 && small < 4, `a quiet kick: ${small}`)
  for (const at of [run({drums: false}), run({reduced: true})]) for (let n = 361; n < 700; n++) { const d = gone(at, n, n + 1); assert.ok(d > 0 && d < .2, `drift at ${n}: ${d}`) }
  assert.deepEqual(run({seconds: 5}), run({seconds: 5}))
})
test("among the walls neither a kick nor the big moment throws stone: it only drifts, and no wall moves farther in a picture than it drifts", () => {
  const through = n => 45 - n * 90 / 720, at = run({path: through, big: 380}) // in at one side and out at the other, the big moment near the middle
  let near = 0; for (let n = 0; n < 720; n++) if (Math.abs(through(n)) < 27) { near++; assert.ok(gone(at, n, n + 1) < .2, `${through(n)} m from the middle: ${gone(at, n, n + 1)}`) }
  assert.ok(near > 400)
  // standing still inside: how much nearer the stone comes from one picture to the next, with every drum and the big moment, against the drift alone
  const rush = more => { const {room} = run({path: () => 9, seconds: 11, ...more}); let most = 0; for (let n = 1; n < room.length; n++) most = Math.max(most, room[n - 1] - room[n]); return most }
  const loud = rush({big: 300}), calm = rush({big: 300, reduced: true}); assert.ok(loud <= calm * 1.1 + .01, `${loud} m a picture, today ${calm}`)
})
