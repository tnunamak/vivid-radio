// Droste: a gold-framed picture hangs on a dark green wall under its lamp. In it is a wood that stands in a room, and there hangs a picture, and in it a theatre,
// and in that a sky with somebody's bed, and in that a stairwell, and at its bottom lies the picture of this wall. While the song builds we lean toward it; on the release
// we fall, place after place, turning as we fall, and at the end stand before the first wall again. Somebody small with a lantern walks in every one, always nearer to the next
// picture, and in the last they turn round and look at us.
import {FRAGS, GILDED, GROW, VERT} from "./night-droste-shaders.js"

export const about = {name: "droste", says: "a picture in a picture without end, and on the release we fall through every frame"}
const PLACES = 5, AFAR = -.42, LEAN = .30 // in pictures: how far back we stand while it is quiet, and how close we lean before the fall
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = x => { const k = sat(x); return k * k * (3 - 2 * k) }

export function create({THREE, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .05, 100)
  const u = {uT: {value: 0}, uKick: {value: 0}, uLow: {value: 0}, uA: {value: 1}, uPx: {value: 0}, uSeed: {value: (seed ?? 17) % 29}, uDepth: {value: 0}, uHere: {value: 0}, uLamp: {value: .8}, uTurn: {value: 0}, uHalf: {value: new THREE.Vector2()}, uRoll: {value: new THREE.Vector2(1, 0)}}
  const plane = new THREE.PlaneGeometry(2, 2), sheets = [...FRAGS, GILDED, GILDED].map((fragmentShader, i) => { const sheet = new THREE.Mesh(plane, new THREE.ShaderMaterial({uniforms: {...u, uGold: {value: i > FRAGS.length ? 1 : 0}}, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, transparent: fragmentShader === GILDED})); sheet.frustumCulled = false; sheet.renderOrder = i; scene.add(sheet); return sheet }) // each paints the pixels of its own place, and the last the gold over them
  function resize(w, h) { const a = w / Math.max(1, h), half = Math.min(1.15, Math.max(.62, .3 + .7 * a)); eye.aspect = a; eye.updateProjectionMatrix(); u.uA.value = a; u.uPx.value = 1.3 / Math.max(1, h); u.uHalf.value.set(half * GROW, GROW) }
  resize(width, height)
  // depth: how many pictures we have gone through. from and to: the fall that is on
  let depth = AFAR, from = 0, to = 0, fell = 0, age = 0, speed = 0, lean = AFAR, seen = false
  return {
    scene, eye, resize,
    step({dt, music: m}) {
      age += dt; u.uT.value = age; u.uKick.value = Math.max(u.uKick.value * Math.exp(-dt * 6), sat(m.hitKick)); u.uLow.value += (sat(m.low) - u.uLow.value) * dt * 2
      const go = m.release > .05 || m.after > .5
      if (go && !seen) { seen = true; from = depth; to = PLACES * (Math.floor(Math.max(0, depth) / PLACES) + 1); fell = 0 }
      if (!go && m.after < .1) seen = false
      if (to > from) { // the fall: heavy at first, then faster and faster, and a long soft landing
        fell += dt; const want = .16 + .5 * ease(fell / 1.6) + .28 * ease((fell - 2) / 3), left = to - .13 + .011 * fell - depth; speed += (Math.min(want, left * 1.05) - speed) * Math.min(1, dt * 7); depth += Math.max(0, speed) * dt
        u.uTurn.value += (ease((depth - to + .36) / .22) - u.uTurn.value) * Math.min(1, dt * 1.4)
      } else { const want = AFAR + (.07 - AFAR) * sat(m.build) + (LEAN - .07) * ease(m.gather); lean += (want - lean) * Math.min(1, dt * 2.2); depth = lean + .012 * Math.sin(age * .23) }
      u.uDepth.value = depth; u.uLamp.value += (.72 + .22 * sat(m.level) + .2 * u.uTurn.value - u.uLamp.value) * dt * 1.5
      const k = to > from ? sat((depth - from) / (to - .11 - from)) : 0, roll = 2 * Math.PI * ease((k - .18) / .82) + .012 * Math.sin(age * .31) * (1 - k); u.uRoll.value.set(Math.cos(roll), Math.sin(roll))
    },
    dispose() { plane.dispose(); for (const sheet of sheets) sheet.material.dispose() },
  }
}
