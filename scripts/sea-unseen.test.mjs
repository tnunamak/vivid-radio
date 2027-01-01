// What no lens can see is not sent to the card. A phone pays for every triangle, whether it gives a dot or not. And what can be seen always is sent.
import assert from "node:assert/strict"
import test from "node:test"
import {open} from "./sea-calm-kit.mjs"

const THREE = await import("three"), {carved, carving, FIST, WIDE_OPEN, PAST} = await import("../public/sea/figure-form.js"), {skinVisibility} = await import("../public/sea/figure-parts.js")
const mix = (a, b, x) => a + (b - a) * x, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

test("of the giant's head the card gets what faces the lens and is in the picture, and little else", () => {
  const form = carved("headRough", 1), g = new THREE.BufferGeometry(), group = new THREE.Group(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), cut = skinVisibility(THREE)
  g.setAttribute("position", new THREE.BufferAttribute(form.position, 3)); g.setIndex(new THREE.BufferAttribute(form.index, 1)); g.userData.parts = form.parts
  const high = new THREE.Matrix4().makeTranslation(0, 0, 5), all = g.index.array, [a, b, c, n, mid] = Array.from({length: 5}, () => new THREE.Vector3()), view = new THREE.Frustum(); let given = 0
  const key = (ix, i) => ix[i] + "," + ix[i + 1] + "," + ix[i + 2]
  for (const [x, y, z, tx, ty] of [[0, 0, 4, 0, 0], [3, .5, 1, 0, 0], [-1.5, 1, 1.6, .3, .4], [.4, -.3, 1.5, .2, .5], [0, 0, -4, 0, 0]]) {
    camera.position.set(x, y, z); camera.lookAt(tx, ty, .2); camera.updateMatrixWorld(); group.updateMatrixWorld()
    const {whole} = cut.use(g, "head", camera, group, high, false), sent = new Set(); for (let i = 0; i < whole.drawRange.count; i += 3) sent.add(key(whole.index.array, i))
    given += sent.size
    view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (let i = 0; i < all.length; i += 3) { a.fromArray(form.position, all[i] * 3); b.fromArray(form.position, all[i + 1] * 3); c.fromArray(form.position, all[i + 2] * 3); mid.copy(a).add(b).add(c).divideScalar(3)
      n.subVectors(b, a).cross(c.sub(a)); if (mid.y < .1 || n.dot(a.sub(camera.position)) >= 0 || !view.containsPoint(mid)) continue // below that it goes over into weather
      assert.ok(sent.has(key(all, i)), `from ${[x, y, z]} the triangle at ${mid.toArray().map(v => v.toFixed(2))} can be seen`) }
  }
  assert.ok(given < 5 * all.length / 3 * .75, `${given} of five times ${all.length / 3} are sent`)
  // The same patches are not sent again, and an empty picture is never the whole shape.
  assert.equal(all.constructor, Uint16Array, "no more bytes than its points need")
  const from = z => { camera.position.set(0, 0, z); camera.lookAt(0, 0, .2); camera.updateMatrixWorld(); const {whole} = cut.use(g, "head", camera, group, high, false); return [whole.index.version, whole.index.array.slice(0, whole.drawRange.count).join()] }
  const [v1, far] = from(9), [v2, same] = from(9.2), [v3, near] = from(1.2); assert.equal(same, far); assert.equal(v2, v1, "sent once"); assert.notEqual(near, far); assert.equal(v3, v2 + 1)
  const fresh = skinVisibility(THREE); camera.position.set(0, 0, 9); camera.lookAt(0, 0, 20); camera.updateMatrixWorld(); assert.equal(fresh.use(g, "head", camera, group, high, false).whole.drawRange.count, 0, "behind the lens from the first picture on")
})

test("how far the song can carry a form in one direction is never said too small, and mostly far less than the most it can do anywhere", () => {
  const it = open(3), {water} = it.sea, u = water.uniforms, V = THREE.Vector3; let asked = 0, told = 0
  const carried = p => { // pulse.js, CARRY
    const d = p.clone().sub(u.uHeroPos.value), r = d.length(), near = smooth(4, 12, r), s = water.pulse.at(Math.max(.04, water.pulse.late(r))), q = p.clone().multiplyScalar(.021), n = d.clone().divideScalar(r)
    const way = new V(Math.sin(q.y * 1.9 + q.z + .7), Math.sin(q.z * 1.7 - q.x * 1.3 + 2.4), Math.sin(q.x * 2.1 + q.y * .8 + 4.1)); way.addScaledVector(n, -way.dot(n) * .7); const up = new V(.35 * Math.sin(q.z * 2.3 + 1), 1, .35 * Math.sin(q.x * 2.7)).normalize(); up.addScaledVector(n, -up.dot(n) * .8)
    return up.multiplyScalar(Math.min(r * .085, 7) * (s.lift ?? s.mass) * u.uBuoy.value).addScaledVector(way, Math.min(r * .017, 1.7) * mix(s.sway, s.heave, smooth(20, 90, r))).add(u.uSun.value.clone().cross(d).multiplyScalar(.045).addScaledVector(d, -.05).multiplyScalar(s.breath * Math.min(1, 60 / r))).multiplyScalar(near * u.uCarry.value) }
  for (let k = 0; k < 900; k++) { const drum = k % 29 === 0, i = it.plan.length > k ? k : 0; it.plan[i] = {...it.plan[i], beat: drum, hitKick: drum ? 1 : 0, kick: drum ? .9 : 0, low: .9, level: .9}; it.step(); if (k < 300 || k % 40) continue
    for (let j = 0; j < 12; j++) { const at = new V(Math.sin(j * 2.4 + k) * (12 + j * 7), Math.sin(j * 1.3) * 20, Math.cos(j * 2.4 + k) * (12 + j * 7)).add(u.uHeroPos.value), box = [], inner = []
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { box.push(new V(x * 3, y * 2, z * 3).add(at)); inner.push(new V(x * 1.7, y * .6, z * 2.2).add(at), new V(x * 3, y * 2, z * .2).add(at)) }
      const most = water.pulse.around(box), far = at.distanceTo(u.uHeroPos.value), anywhere = water.pulse.reach(Math.max(0, far - 5), far + 5)
      for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [.6, .5, -.62]]) { const way = new V(...n).normalize(), say = most(way); asked += anywhere; told += say
        for (const p of [...box, ...inner]) { const real = carried(p).dot(way); assert.ok(real <= say + 1e-6, `step ${k}, ${far.toFixed()} m from the lead: carried ${real.toFixed(2)} m, said ${say.toFixed(2)}`) } } } }
  assert.ok(asked > 0 && told < asked * .6, `${told.toFixed()} of ${asked.toFixed()} m`); it.sea.dispose?.()
})

test("the pattern of light on the ground is drawn every second step, and again at once when it was interrupted or the card came back", async () => {
  const {createCaustics} = await import("../public/sea/water.js"), canvas = new EventTarget(); let drawn = 0, fail = false
  const renderer = {domElement: canvas, extensions: {has: () => true}, getRenderTarget: () => null, setRenderTarget() {}, clear() {}, render() { if (fail) throw Error("interrupted"); drawn++ }}
  const light = createCaustics(renderer, {uniforms: {uTime: {value: 0}, uCaustic: {value: null}}}, 16), times = (n, busy) => { const was = drawn; light.draw(n, busy); return drawn - was }
  assert.deepEqual([1, 2, 3, 4, 5].map(n => times(n)), [1, 0, 1, 0, 1]); assert.deepEqual([times(7, true), times(8, true)], [0, 1], "it waits one step for the light's own picture, not longer")
  fail = true; assert.throws(() => light.draw(10)); fail = false; assert.equal(times(10), 1); assert.equal(times(10), 0)
  canvas.dispatchEvent(new Event("webglcontextrestored")); assert.equal(times(10), 1, "though the music stands still"); light.dispose()
})

test("the walls of the house of four dimensions are the same walls when only those in the picture are sent", async () => {
  const {createRooms} = await import("../public/sea/geometry-rooms.js"), {MAKE} = await import("../public/sea/maker.js"), water = {uniforms: {uHeroPos: {value: new THREE.Vector3()}}, glsl: ""}, camera = new THREE.PerspectiveCamera(50, .48, .05, 220)
  const rooms = createRooms({THREE, quality: {name: "phone", detail: .55}, water, random: () => .5, make: (name, asked, then) => { then(MAKE[name](...asked)) }}), wall = rooms.object.children[0], whole = wall.geometry, all = whole.index.array, own = new Set(); for (let i = 0; i < all.length; i += 3) own.add(all[i] + "," + all[i + 1] + "," + all[i + 2])
  rooms.place(0, 0, 0, new THREE.Quaternion()); const sent = (x, z, back = false) => { camera.position.set(x, 0, z); camera.rotation.y = back ? Math.PI : 0; camera.updateMatrixWorld(); rooms.far(false, true, new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))); rooms.trim(camera); return wall.geometry }
  const far = sent(0, 170); assert.notEqual(far, whole); assert.equal(far.drawRange.count, all.length, "from afar all of it is in the picture")
  const {version} = far.index; sent(1, 172); assert.equal(far.index.version, version, "the same patches from a step aside are not sent again"); sent(0, -170, true); assert.equal(far.index.version, version + 1, "from behind, the same ones in another order: the near first")
  const near = sent(20, 24); assert.ok(near.drawRange.count > 0 && near.drawRange.count < all.length * .9, `${near.drawRange.count} of ${all.length}`)
  for (let i = 0; i < near.drawRange.count; i += 3) assert.ok(own.has(near.index.array[i] + "," + near.index.array[i + 1] + "," + near.index.array[i + 2]), "a triangle that the wall does not have")
  const list = near.index.array.slice(0, near.drawRange.count); sent(-20, -24, true); assert.ok(near.drawRange.count > 0)
  assert.notDeepEqual(near.index.array.slice(0, near.drawRange.count), list, "from the other side others come, and the near ones first")
  rooms.dispose()
})

test("the giant's fingers never bend farther than its skin was measured for, also on the big moments of a loud song", async () => {
  const {sleep} = await import("../public/sea/figure-place.js"), it = sleep(), low = WIDE_OPEN.map(() => 9), high = WIDE_OPEN.map(() => -9), cues = [9, 21, 26, 40].map(t => ({t, size: 1}))
  for (let n = 0; n < 3000; n++) { const t = n / 60; it.step({t, dt: 1 / 60, life: 1, music: {beat: n % 29 === 0, hitKick: n % 29 === 0 ? 1 : 0, hitSnare: n % 29 === 14 ? 1 : 0, release: cues.some(c => t >= c.t && t < c.t + 1) ? 1 : 0, level: 1}, cues}); it.curls.forEach((c, f) => { low[f] = Math.min(low[f], c); high[f] = Math.max(high[f], c) }) }
  low.forEach((c, f) => { assert.ok(c >= WIDE_OPEN[f] - PAST && high[f] <= FIST[f] + .04, `finger ${f}: ${c.toFixed(3)} to ${high[f].toFixed(3)}`); assert.ok(high[f] - c > .5, "it does clench and open") })
})

test("where the page itself carves the giant's hand, between two pictures, no single piece of the work holds the picture up", () => {
  const work = carving("handRough", 1.5), POSES = 15; let whole = null, pieces = 0, r // the many poses are looked at after the outline stands
  const shading = carving("handRough", 1.5, a => { whole = a }); while (!whole) shading.next(); const shades = Math.ceil(whole.position.length / 480)
  let outline = 0, stands = false; const again = carving("handRough", 1.5, () => { stands = true }); while (!stands) { again.next(); outline++ }
  while (!(r = work.next()).done) pieces++
  const corners = r.value.index.length * POSES, each = corners / (pieces - outline - shades); assert.ok(each > 0 && each < 9000, `${Math.round(each)} corners in one piece`)
})
