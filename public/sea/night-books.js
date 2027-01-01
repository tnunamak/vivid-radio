// A canyon of bookshelves over a still, polished street. Far away at its end one reading lamp, and somebody who reads. It is a place in the sea: two cliffs of books with the canyon between them,
// closed at the far end and on both outer sides by books, a facade of books over its gate. She sees it dark from far off, with light in the gate, and swims in under the facade.
// On the release one book opens and flies, then ten, then thousands: a wave runs along the shelves toward us, and the flock turns
// in one great spiral up between the walls, to where the roof should be and there is an open sky of pale gold.
import {createFlock} from "./night-books-flock.js"
import {createReader} from "./night-books-reader.js"
import {createShelves} from "./night-books-shelves.js"
import {createHer} from "./night-her.js"
export const about = {name: "books", says: "a library canyon whose books rise as birds into a gold sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .2, 400), n = (v = 0) => ({value: v})
  const u = {uT: n(), uF: n(), uOpen: n(), uRest: n(), uLamp: n(1), uReach: n(), uKick: n(), uStir: n(), uSeed: n(seed % 89), uFront: n(-40), uOwn: n(1), uPlace: n(1), uGate: n(), uEye: {value: new THREE.Vector3()}}
  const by = new THREE.Vector3(.18, .51, 5.36), ray = new THREE.Vector3(), look = new THREE.Vector3(), outAt = new THREE.Vector3(0, 24, 95), outLook = new THREE.Vector3(0, 22, -18), her = createHer(THREE, {by, reach: 5}); Object.assign(u, her.u)
  const shelves = yield* createShelves({THREE, scene, u, random}), reader = yield* createReader({THREE, scene, u}), flock = yield* createFlock({THREE, scene, u, quality, random}), NONE = {}
  let time = 0, F = 0, flown = false, was = false, full = false, resting = false, rest = 0, open = 0, low = 0, build = 0, kick = 0, lamp = 1, first = 0, rise = 0, speed = 0, walk = 0, out = 0, mine = null
  // As a place in the sea. From outside it is a dark cliff of books with light in its gate; its own haze is almost nothing there, and her light falls on the facade as she comes to it.
  const site = {gate: [0, 3.4, 18], box: [-4.85, -.7, -54.45, 4.85, 64.4, 18.45], stay: false,
    see(e, own, open, she) {
      if (!mine) return; u.uEye.value.copy(e.position); u.uOwn.value = own; u.uPlace.value = open; u.uGate.value = (1 - own) * .55; u.uLamp.value = mix(mine.lamp * 1.2, mine.lamp, own); shelves.sky.visible = open > 0
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  return {scene, eye, place: site, step({dt, music, her: h}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt
    const m = music || NONE, after = sat(m.after), gather = sat(m.gather), on = sat(m.release) > .15
    if ((on && !was || after > .6) && !flown) { flown = true; F = 0; full = resting = false }
    was = on; if (flown) F += dt; if (after > .86) full = true; if (full && after < .9 && !site.stay) resting = true // while it stands in the sea the great picture is held, and nothing goes back to the first
    if (resting) rest = Math.min(1, rest + dt / 5)
    low += (sat(m.low) - low) * Math.min(1, dt * 1.6); build += (sat(m.build) - build) * Math.min(1, dt * 1.2); kick = Math.max(kick * Math.exp(-dt * 3.5), sat(m.hitKick) * .8 * sat(dt * 9 + kick))
    lamp += (.92 + .22 * low - .34 * gather * (flown ? 0 : 1) + (flown ? .12 : 0) - lamp) * Math.min(1, dt * 1.8)
    first = flown ? Math.min(1, first + dt * 2) : Math.max(first, ease((gather - .35) / .65) * .85)
    open += ((flown ? ease((F - .8) / 6) : 0) - open) * Math.min(1, dt * 3)
    u.uT.value = time; u.uF.value = F; u.uOpen.value = open; u.uRest.value = ease(rest); u.uLamp.value = lamp; u.uReach.value = .25 + .55 * low + .5 * build * (1 - gather * .7); u.uStir.value = .25 + .5 * low + 1.3 * build * (flown ? 0 : 1); u.uKick.value = kick * (flown ? .4 : 1); u.uFront.value = (F - 1.2) / .058
    // The eye: low and still; then it rises with them and looks up between the walls; at last it comes half way down again.
    const want = (flown && F > .5 ? 1 : 0) * (1 - .93 * ease(rest * 1.15)), pull = .95; speed += ((want - rise) * pull * pull - 2 * pull * speed) * dt; rise += speed * dt
    walk = Math.min(9.5, walk + dt * (.30 + .22 * build) * (flown ? .35 : 1) * ease((time - 19) / 11)); const down = ease(rest) // the eye waits behind the gate while she swims to it, then walks in
    if (site.stay && flown && F > 8) out = Math.min(1, out + dt / 9); else if (!site.stay) out = Math.max(0, out - dt / 3) // at the end, while it stands, the eye goes back out of the gate and sees the whole cliff from the front
    const y = mix(1.75, 8.6, rise) + .7 * down, pitch = mix(-.060, .64, rise) + .012 * Math.sin(time * .21), x = .22 * Math.sin(time * .09) + .5 * rise * Math.sin(time * .17), yaw = .016 * Math.sin(time * .11) + .05 * rise * Math.sin(time * .19 + 1)
    eye.position.set(x, y, 14 - walk - 1.5 * rise); look.set(x + Math.sin(yaw), y + Math.tan(pitch), eye.position.z - Math.cos(yaw)); eye.fov = mix(50, 60, rise)
    if (out > 0) { const e = ease(out); eye.position.lerp(outAt, e); look.lerp(outLook, e); eye.fov = mix(eye.fov, 55, e) }
    u.uEye.value.copy(eye.position); eye.updateProjectionMatrix(); eye.lookAt(look); shelves.follow(eye)
    const t = Math.tan(eye.fov * Math.PI / 360); by.copy(eye.position).addScaledVector(ray.set(.16 * t * eye.aspect, -.38 * t, -1).applyQuaternion(eye.quaternion).normalize(), mix(mix(5.3, 11, Math.max(rise, down)), 16, out)); her.step(h, eye, dt)
    const dim = 1 - .75 * ease(rise); u.uHerLight.value.x *= dim; u.uHerLight.value.y *= dim; u.uHerLight.value.z *= dim // high in the great picture she shines at a quarter, on the wall beside her
    mine = {lamp: u.uLamp.value}; u.uOwn.value = u.uPlace.value = 1; u.uGate.value = 0; shelves.sky.visible = true
    reader.step(flown ? ease(F / 2) : 0, flown ? ease((F - .5) / 2.5) : 0, time); flock.step(dt, F, first, time, rest)
  }, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { shelves.dispose(); reader.dispose(); flock.dispose() }}
}
