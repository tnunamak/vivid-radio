// The threads of fire whip and the fire runs along them on each kick, and the rays of the corona run outward on each snare, however unevenly the
// drums come. Between them, and with less motion, all of it runs on slower than before; the light the body throws does not change with the drums.
import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {createSunBody} from "../public/sea/light-sun.js"

// Beats as drums play them: no two gaps in a row are alike. The snare falls between the kicks, late and unevenly.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], kicks = new Set(), snares = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { kicks.add(n); if (i % 2) snares.add(n + 11 + i % 5) }
function sun({reduced = false} = {}) {
  const camera = new THREE.PerspectiveCamera(62, .48, .1, 500), water = {glsl: "", uniforms: {}}, body = {x: 0, y: 20, z: -70, power: 1, radius: 12.5, grown: 1, born: 0, kind: 0}
  const fire = createSunBody({THREE, camera, water, reduced, quality: {name: "phone"}, seed: 23}, new THREE.Scene(), {sun: body, fire: {core: new THREE.Vector3(3, 3, 2), flame: new THREE.Vector3(2, 1.6, 1), crust: new THREE.Vector3(.1, .05, .05)}, state: {}})
  const [skin, corona, threads] = fire.group.children
  return {fire, water, at: n => ({threads: threads.material.uniforms.uClock.value, rays: corona.material.uniforms.uClock.value, skin: skin.material.uniforms.uClock.value, open: skin.material.uniforms.uOpen.value, power: skin.material.uniforms.uPower.value}),
    frame(n, music = {}) { fire.step({t: n / 60, dt: 1 / 60, music}); return this.at(n) }}
}
const drums = (n, on = true) => ({beat: on && kicks.has(n), hitKick: on && kicks.has(n) ? 1 : 0, hitSnare: on && snares.has(n) ? 1 : 0})
const run = (how = {}, song = n => drums(n), seconds = 20) => { const s = sun(how), seen = []; for (let n = 0; n < seconds * 60; n++) seen.push(s.frame(n, song(n))); s.fire.dispose(); return seen }

test("on each kick the threads whip within .12 s, and before it they only drift", () => {
  const seen = run(), step = (a, b) => seen[b].threads - seen[a].threads
  for (const n of [...kicks].filter(n => n > 60 && n < 1150)) { assert.ok(step(n - 8, n - 1) < .1, `drift before the kick at ${n}: ${step(n - 8, n - 1)}`); assert.ok(step(n - 1, n + 7) > 2, `whip after the kick at ${n}: ${step(n - 1, n + 7)}`) }
})
test("on each snare the rays of the corona run out within .12 s; the threads do not", () => {
  const seen = run(), rays = (a, b) => seen[b].rays - seen[a].rays
  for (const n of [...snares].filter(n => n > 60 && n < 1150 && ![...kicks].some(k => k > n - 8 && k <= n + 7))) { assert.ok(rays(n - 1, n + 7) > 1.4, `rays after the snare at ${n}`); assert.ok(seen[n + 7].threads - seen[n - 1].threads < .1, `threads still at the snare at ${n}`) }
})
test("the song's big moment opens the body and lengthens its threads, and only then", () => {
  const s = sun(); for (let n = 0; n < 60; n++) s.frame(n); assert.equal(s.at(60).open, 0); s.water.burst = 1; assert.equal(s.frame(61).open, 1); s.fire.dispose()
})
test("no drums, or less motion even with drums: the fire runs on evenly, slower than the clock", () => {
  for (const [how, song] of [[{}, () => ({})], [{reduced: true}, n => drums(n)]]) {
    const seen = run(how, song, 10), d = seen.slice(1).map((x, i) => [x.threads - seen[i].threads, x.rays - seen[i].rays]).flat()
    assert.ok(Math.max(...d) < .012 && Math.min(...d) > .009, `${JSON.stringify(how)} ${Math.min(...d)} ${Math.max(...d)}`) }
})
test("the drums change nothing in the light the body throws or in its crust", () => {
  const a = run({}, n => drums(n), 8), b = run({}, () => ({}), 8)
  a.forEach((x, i) => { assert.equal(x.skin, b[i].skin); assert.equal(x.power, b[i].power) })
})
test("music values that are no number stop nothing for good", () => {
  const s = sun(); for (let n = 0; n < 60; n++) s.frame(n, {beat: true, hitKick: NaN, hitSnare: NaN}); const x = s.at(60); assert.ok(Number.isFinite(x.threads) && Number.isFinite(x.rays))
  s.frame(61, {beat: true, hitKick: 1}); for (let n = 62; n < 69; n++) s.frame(n); assert.ok(s.at(68).threads - x.threads > 2); s.fire.dispose()
})
