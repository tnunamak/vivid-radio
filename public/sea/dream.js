// Ordinary things whose nature has changed, and machines that do nothing. One stands in each cell the garden leaves for dreams. Which one is
// settled when the cell is first come near: whatever this listener has not met for longest (almanac.js). It stays there as long as the sea does.
//   piano   a spiral stair of 88 keys that the song plays
//   zip     a globe of one sky, unzipped by the drums, with another sky inside
import {grain} from "./dream-kit.js"
import {createPiano} from "./dream-piano.js"
import {createLamp} from "./dream-lamp.js"
import {createCup} from "./dream-cup.js"
import {createMachines} from "./dream-machines.js"
import {createZip} from "./dream-zip.js"

const CELL = 104, RISE = 95.68, SEEN = 150, MAKERS = [createPiano, createLamp, createCup], LATER = [createZip] // LATER: after the machines, so that nobody before them draws other lots
const ONE_SIDED = {cup: 1, slabs: 1} // those that the one light of the picture models, and how much
const mod = (a, n) => ((a % n) + n) % n, hash = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }

export function create(ctx) {
  const {THREE, water, seed} = ctx, object = new THREE.Group(), share = {uGrain: {value: grain(THREE, ctx.random)}, uAt: {value: new THREE.Vector3()}, uSize: {value: 20}, uWake: {value: .5}, uPulse: {value: 0}, uAside: {value: 0}, uLamp: {value: new THREE.Vector4(0, 1, 0, 0)}, uLampHue: {value: new THREE.Vector3()}}
  const things = [...MAKERS.map(make => make(ctx, share)), ...createMachines(ctx, share), ...LATER.map(make => make(ctx, share))], NAMES = ["piano", "lamp", "cup"], rows = things.map((t, i) => ({name: t.name ??= NAMES[i], i})), stands = new Map(), at = share.uAt.value, back = new THREE.Quaternion(), v = new THREE.Vector3(), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  // The four machines are different arrangements of the same two meshes.
  // Every name for a shared object must request and wait for the same programs.
  const roots = new Set(things.map(t => t.object)), ready = new Map()
  for (const root of roots) { object.add(root); root.visible = false }
  const heard = {}; let noted = false, aside = 0, it = null, id = 0, own = 0, n = 0, far = 1e9
  // Finish one family even if the nearest cell changes during a turn.
  let building = null, seen = false
  if (ctx.prepare) for (const root of roots) ready.set(root, ctx.prepare(root, t => {
    if (building && !ready.get(building)() && building !== root) return Infinity
    if (root === it?.object && seen) return 0
    if (root === building) return 1
    if (root !== it?.object) return Infinity
    const visit = water.plan?.find(p => p.id === id && p.from <= t + 30)
    return visit ? Math.max(1, visit.from - t) : Infinity
  }, () => { building = root }))
  const enter = i => { it = things[i]; it.enter?.(own); water.dreaming = {id, name: it.name}; share.uSize.value = it.size; share.uLamp.value.w = 0; noted = false; for (const t of things) t.object.visible = false }
  object.userData = {names: rows.map(r => r.name), at, show(name) { const {position: p, quaternion: q} = it.object; enter(rows.find(r => r.name === name).i); it.object.position.copy(p); it.object.quaternion.copy(q); it.object.updateMatrixWorld(true) }} // for contact sheets
  // The nearest cell of ours: i and j are 1 and k is 0, counted in threes. They stand 312 m apart, so there is never more than one to draw.
  const survey = p => { let best = null, bd = 1e18; const J = Math.round(p.y / RISE)
    for (let j = J - 3; j <= J + 3; j++) if (mod(j, 3) === 1) { const o = (j & 1) * .5, I = Math.round(p.x / CELL - o), K = Math.round(p.z / CELL - o); for (let i = I - 2; i <= I + 2; i++) if (mod(i, 3) === 1) for (let k = K - 2; k <= K + 2; k++) if (mod(k, 3) === 0) { const x = (i + o) * CELL, y = j * RISE, z = (k + o) * CELL, d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2; if (d < bd) { bd = d; best = {i, j, k, x, y, z} } } }
    if (best && water.match?.closed(best.x, best.y, best.z)) { if (id) { id = 0; at.set(0, 1e6, 0); it.object.position.copy(at); it.object.updateMatrixWorld(true) } return } // it stays away: calm.js
    if (!best) return; const name = 3e11 + (best.i + 500) * 1e6 + (best.j + 500) * 1e3 + best.k + 500; if (name === id) return
    id = name; own = hash(best.i, best.j, best.k, seed + 11); if (!stands.has(id)) { const row = water.almanac?.pick(rows.filter(r => r.name !== it?.name), "dream" + id) ?? rows[Math.floor(hash(best.i, best.j, best.k, seed + 5) * rows.length)]; stands.set(id, row.i) }
    at.set(best.x, best.y, best.z); enter(stands.get(id)); it.object.position.copy(at); it.object.rotation.set((own - .5) * .34, own * 6.283, (hash(best.j, best.i, best.k, seed + 3) - .5) * .30); it.object.updateMatrixWorld(true); back.copy(it.object.quaternion).invert() }
  survey(ctx.camera.position)

  const clear = water.clear, places = water.places
  water.clear = (x, y, z) => { const d = clear ? clear(x, y, z) : 60; if (!it) return d; const l = Math.hypot(x - at.x, y - at.y, z - at.z) - it.size - 3; if (l >= d) return d; if (l > 6) return Math.min(d, l); v.set(x - at.x, y - at.y, z - at.z).applyQuaternion(back); return Math.min(d, it.clear(v.x, v.y, v.z)) }
  water.places = (x, y, z, reach, out) => { let count = places ? places(x, y, z, reach, out) ?? out.length : 0; if (!it) return count
    const d = Math.hypot(at.x - x, at.y - y, at.z - z); if (d > reach) return count; const o = out[count] ?? {}; o.id = id; o.x = at.x; o.y = at.y; o.z = at.z; o.radius = it.size; o.kind = "wonder"; o.seed = own; o.focus = undefined
    let i = count++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o; return count }

  return {
    object,
    step(frame) {
      if (n++ % 30 === 0) survey(frame.camera.position); far = at.distanceTo(frame.camera.position); share.uWake.value = frame.life; share.uPulse.value = water.heart?.pulse ?? frame.music.hitKick ?? 0
      // The one light of the picture (light-place.js). It may take a new place, so its way here turns slowly
      const S = water.sun, L = share.uLamp.value; if (S && far < SEEN + 40) { v.set(S.x - at.x, S.y - at.y, S.z - at.z).normalize(); const turn = L.w ? 1 - Math.exp(-frame.dt / 1.5) : 1, most = Math.max(S.r, S.g, S.b, .01)
        v.lerp(L, 1 - turn).normalize(); L.set(v.x, v.y, v.z, (ONE_SIDED[it.name] ?? 0) * (1 - water.medium.pale)); share.uLampHue.value.set(S.r, S.g, S.b).multiplyScalar(1 / most) }
      // The stage: full when it is ours, half back when the lead has it, aside for another wonder. It takes 3 s from end to end.
      const stage = water.stage; if (!noted && stage?.id === id && stage.focus !== "lead") { noted = true; water.almanac?.note(it.name) }
      const aim = !stage || stage.id === id || stage.id === undefined ? 0 : stage.focus === "lead" ? .35 : 1, most = frame.dt / 3
      aside += Math.max(-most, Math.min(most, aim - aside)); const k = share.uAside.value = aside * aside * (3 - 2 * aside); share.uPulse.value *= 1 - .7 * k
      if (it && far < SEEN + 40) { // aside, it hears the same song from further off, so it calms by its own laws
        for (const name in frame.music) { const x = frame.music[name]; heard[name] = typeof x === "number" && name !== "beat" ? x * (1 - .65 * k) : x }
        if (k > 0) heard.hush = Math.max(heard.hush ?? 0, .7 * k); it.step({...frame, music: heard}) }
    },
    draw(frame) {
      if (!it) return; const {camera} = frame; camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      far = at.distanceTo(camera.position); ball.center.copy(at); ball.radius = it.size + 6; seen = far < SEEN && lens.intersectsSphere(ball); it.object.visible = seen && ready.get(it.object)?.() !== false; if (it.object.visible) it.draw(frame, far)
    },
    dispose() { if (clear) water.clear = clear; if (places) water.places = places; for (const t of things) t.dispose(); share.uGrain.value.dispose() },
  }
}
