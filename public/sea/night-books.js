// A canyon of bookshelves over a still, polished street. Far away at its end one reading lamp, and somebody who reads.
// On the release one book opens and flies, then ten, then thousands: a wave runs along the shelves toward us, and the flock turns
// in one great spiral up between the walls, to where the roof should be and there is an open sky of pale gold.
import {createFlock} from "./night-books-flock.js"
import {createReader} from "./night-books-reader.js"
import {createShelves} from "./night-books-shelves.js"
export const about = {name: "books", says: "a library canyon whose books rise as birds into a gold sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .2, 400), n = (v = 0) => ({value: v})
  const u = {uT: n(), uF: n(), uOpen: n(), uRest: n(), uLamp: n(1), uReach: n(), uKick: n(), uStir: n(), uSeed: n(seed % 89), uFront: n(-40), uEye: {value: new THREE.Vector3()}}
  const shelves = yield* createShelves({THREE, scene, u, random}), reader = yield* createReader({THREE, scene, u}), flock = yield* createFlock({THREE, scene, u, quality, random}), NONE = {}
  let time = 0, F = 0, flown = false, was = false, full = false, resting = false, rest = 0, open = 0, low = 0, build = 0, kick = 0, lamp = 1, first = 0, rise = 0, speed = 0, walk = 0
  return {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt
    const m = music || NONE, after = sat(m.after), gather = sat(m.gather), on = sat(m.release) > .15
    if ((on && !was || after > .6) && !flown) { flown = true; F = 0; full = resting = false }
    was = on; if (flown) F += dt; if (after > .86) full = true; if (full && after < .9) resting = true
    if (resting) rest = Math.min(1, rest + dt / 5)
    low += (sat(m.low) - low) * Math.min(1, dt * 1.6); build += (sat(m.build) - build) * Math.min(1, dt * 1.2); kick = Math.max(kick * Math.exp(-dt * 3.5), sat(m.hitKick) * .8 * sat(dt * 9 + kick))
    lamp += (.92 + .22 * low - .34 * gather * (flown ? 0 : 1) + (flown ? .12 : 0) - lamp) * Math.min(1, dt * 1.8)
    first = flown ? Math.min(1, first + dt * 2) : Math.max(first, ease((gather - .35) / .65) * .85)
    open += ((flown ? ease((F - .8) / 6) : 0) - open) * Math.min(1, dt * 3)
    u.uT.value = time; u.uF.value = F; u.uOpen.value = open; u.uRest.value = ease(rest); u.uLamp.value = lamp; u.uReach.value = .25 + .55 * low + .5 * build * (1 - gather * .7); u.uStir.value = .25 + .5 * low + 1.3 * build * (flown ? 0 : 1); u.uKick.value = kick * (flown ? .4 : 1); u.uFront.value = (F - 1.2) / .058
    // The eye: low and still; then it rises with them and looks up between the walls; at last it comes half way down again.
    const want = (flown && F > .5 ? 1 : 0) * (1 - .93 * ease(rest * 1.15)), pull = .95; speed += ((want - rise) * pull * pull - 2 * pull * speed) * dt; rise += speed * dt
    walk = Math.min(9.5, walk + dt * (.30 + .22 * build) * (flown ? .35 : 1)); const down = ease(rest)
    const y = mix(1.75, 8.6, rise) + .7 * down, pitch = mix(-.060, .64, rise) + .012 * Math.sin(time * .21), x = .22 * Math.sin(time * .09) + .5 * rise * Math.sin(time * .17), yaw = .016 * Math.sin(time * .11) + .05 * rise * Math.sin(time * .19 + 1)
    eye.position.set(x, y, 14 - walk - 1.5 * rise); u.uEye.value.copy(eye.position); eye.fov = mix(50, 60, rise); eye.updateProjectionMatrix()
    eye.lookAt(x + Math.sin(yaw), y + Math.tan(pitch), eye.position.z - Math.cos(yaw)); shelves.follow(eye)
    reader.step(flown ? ease(F / 2) : 0, flown ? ease((F - .5) / 2.5) : 0, time); flock.step(dt, F, first, time, rest)
  }, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { shelves.dispose(); reader.dispose(); flock.dispose() }}
}
