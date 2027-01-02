// She has left a building that stands in the sea and looks back at it: it stands still. It neither turns nor leaps nor comes nearer by itself, it only stays behind, and it does not hang on the lens of a listener who looks round.
// Every far world is reckoned here with the way that the sea's lens really went in one ride. Nothing is drawn.
import assert from "node:assert/strict"
import test from "node:test"
import {HERE, THREE, make, paper, worldOf} from "./night/made.mjs"
const {WORLDS} = await worldOf(HERE, "stage"), {createPlace} = await worldOf(HERE, "place"), V = (...a) => new THREE.Vector3(...a), clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const FROM = 15, LEFT = 15.5, END = 40, STEP = 1 / 60 // seconds after the great moment: the first place of the lens, she leaves, the end
const LENS = [ // where it is and where it looks, once a second
  [-138.69, 40.47, -165.02, -0.961, -0.0, -0.276], [-140.86, 40.4, -165.66, -0.961, -0.0, -0.276], [-142.38, 40.39, -166.18, -0.961, -0.003, -0.276], [-144.23, 40.93, -167.48, -0.959, -0.037, -0.28],
  [-145.96, 41.9, -169.77, -0.954, -0.094, -0.285], [-146.68, 42.37, -172.17, -0.952, -0.109, -0.286], [-146.62, 42.65, -174.36, -0.952, -0.111, -0.287], [-146.05, 42.91, -176.41, -0.952, -0.111, -0.287],
  [-144.76, 43.49, -179.27, -0.952, -0.111, -0.287], [-143.28, 44.09, -182.11, -0.952, -0.111, -0.287], [-141.94, 44.53, -184.45, -0.952, -0.111, -0.287], [-140.68, 44.87, -186.48, -0.952, -0.111, -0.287],
  [-139.42, 45.18, -188.41, -0.952, -0.111, -0.287], [-137.66, 45.73, -190.97, -0.947, -0.11, -0.301], [-136.61, 45.77, -192.46, -0.897, -0.103, -0.43], [-136.61, 45.42, -193.44, -0.766, -0.103, -0.634],
  [-137.29, 45.21, -194.71, -0.567, -0.14, -0.812], [-137.57, 45.46, -196.46, -0.394, -0.229, -0.89], [-136.16, 46.05, -199.13, -0.342, -0.332, -0.879], [-133.94, 46.58, -202.14, -0.343, -0.419, -0.841]]
const between = (k, n) => { const i = Math.min(LENS.length - 2, Math.floor(k)), f = Math.min(1, k - i), at = j => V(...LENS[Math.min(LENS.length - 1, Math.max(0, j))].slice(n, n + 3)), [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(at), part = (x, y) => y.clone().sub(x).multiplyScalar(.5), h = f * f * (3 - 2 * f), m = part(a, c), o = part(b, d)
  return b.clone().lerp(c, h).addScaledVector(m, f * (1 - f) ** 2).addScaledVector(o, f * f * (f - 1)) }
/** hand: 0..1, how far the listener has the lens. They swing it round her, sixty degrees to each side */
function lens(camera, t, hand) { camera.position.copy(between(t - FROM, 0)); camera.lookAt(camera.position.clone().add(between(t - FROM, 3))); camera.updateMatrixWorld()
  if (hand) { const round = camera.getWorldDirection(V()).multiplyScalar(9).add(camera.position), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 1.05 * Math.sin((t - 21) * .45) * hand); camera.position.sub(round).applyQuaternion(q).add(round); camera.quaternion.premultiply(q); camera.updateMatrixWorld() } }

/** What she sees of the building while it is in the picture. turn: how much faster the picture of it turns than the lens, in degrees a second. move: how much faster its eye goes than the lens, in metres a second. slip: degrees a second by which it turns in the sea. */
async function back(row, listener) {
  const w = make(await row.load(), paper(), {seed: 23, quality: {name: "phone", detail: .55}}).world; if (!w.place) return null; w.place.stay = true
  const site = createPlace(THREE), camera = new THREE.PerspectiveCamera(50, 412 / 892, .1, 220), e = w.eye, s = {turn: 0, move: 0, slip: 0, last: 0, near: Infinity}, past = []; let left = false
  for (let t = -14, dt = .05; t < END; t += dt) { if (t > LEFT - .2) dt = STEP
    w.step({dt, t: t + 62, age: t + 11, her: null, music: {level: .45, low: .3, air: .4, pres: .4, harmonic: .5, hitKick: 0, hitSnare: 0, hitSwell: 0, kick: 0, beat: false, spark: .3, airy: .5, intimacy: .3, build: t < 0 ? smooth(-14, -.4, t) : 0, gather: t < 0 ? smooth(-4, -.4, t) : 0, release: t >= 0 && t < 1.2 ? 1 - t / 1.2 : 0, after: smooth(0, .15, t) * (1 - smooth(11, 17, t))}}); if (t < LEFT) continue
    const hand = listener ? smooth(21, 24, t) : 0; lens(camera, t, hand); if (!left) { left = true; site.stand(w.place, V(), V(0, 0, -1)); site.leave(e, camera) }
    const own = 1 - smooth(0, 7, t - LEFT), undo = site.look(e, camera, own); e.updateMatrixWorld(); const now = {t, sea: e.position.clone(), look: e.quaternion.clone()}; e.userData.free = listener ? clamp((t - 21) * 3) : 0
    w.place.see(e, own, 1 - smooth(.3, 6, t - LEFT), site.where(camera.getWorldDirection(V()).multiplyScalar(9).add(camera.position))); e.updateMatrixWorld(); Object.assign(now, {at: e.position.clone(), to: e.quaternion.clone(), seen: !!site.bounds(camera)}); undo(); w.place.see(e, 1, 1)
    past.push(now); const was = past.length > 6 ? past.shift() : null; if (now.seen) s.last = t; if (!was || t < 22 || !now.seen) continue
    const d = now.t - was.t, deg = (a, b) => a.angleTo(b) * 180 / Math.PI / d, way = x => x.to.clone().multiply(x.look.clone().invert())
    s.turn = Math.max(s.turn, deg(was.to, now.to) - deg(was.look, now.look)); s.move = Math.max(s.move, (was.at.distanceTo(now.at) - was.sea.distanceTo(now.sea)) / d); if (t > (listener ? 22.3 : 24.1)) s.slip = Math.max(s.slip, deg(way(was), way(now))) }
  w.dispose?.(); return s
}
const all = async listener => { const out = []; for (const row of WORLDS) { const s = await back(row, listener); if (s) out.push({name: row.name, ...s}) } return out }, wrong = (list, bad) => list.filter(bad).map(s => `${s.name}: turns ${s.turn.toFixed(1)}, moves ${s.move.toFixed(1)}, slips ${s.slip.toFixed(1)}, last seen at ${s.last.toFixed(1)}`).join("\n")

test("she looks back, and every building stands still until it has left the picture", async () => {
  const list = await all(false); assert.ok(list.length > 40, `${list.length} worlds stand in the sea`)
  assert.equal(wrong(list, s => s.turn > 2 || s.move > 6 || s.slip > 2 || s.last > 32), "", "in degrees and metres a second")
})
test("a listener who takes the lens and looks round does not take the building along", async () => {
  assert.equal(wrong(await all(true), s => s.slip > 2), "", "in degrees a second")
})
