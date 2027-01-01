import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, existsSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), kit = await import("../public/sea/kit.js"); hooks.deregister()
const load = f => JSON.parse(readFileSync(f, "utf8")), shelf = load("public/kit/shelf.json").items.filter(x => x.kind !== "material" && existsSync(`public/kit/${x.id}.json`)), TAU = Math.PI * 2

// The real part with a real guest from the shelf and a card that only answers, as in kit-guests.test.mjs. The song is ours: at(t) gives what differs from silence
const stage = (id, at, {reduced = false, cues = [], ask = 0} = {}) => {
  const gl = new Proxy({}, {get: (_, k) => typeof k !== "string" ? undefined : /^[A-Z]/.test(k) ? k : () => ({})}), kept = new Map(), renderer = {getContext: () => gl, domElement: {height: 678}, state: {bindTexture() {}}, properties: {get: o => kept.get(o) ?? kept.set(o, {}).get(o)}}
  const camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220); camera.position.z = 7; camera.updateMatrixWorld()
  const water = {almanac: {songs: 1}, glsl: "", uniforms: {}, clear: () => 60, ends: 200, cues, stage: {focus: "lead"}}, part = kit.create({THREE, renderer, camera, water, seed: 11, quality: {name: "phone", detail: .55, amount: .4}, patient: false, reduced}), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1)}, still = Object.fromEntries("kick low air pres hitKick hitSnare hitSwell build after level gather release hush".split(" ").map(k => [k, 0]))
  water.kit.choose = null; water.kit.shelf.offer(load(`public/kit/${id}.json`), true, shelf.find(x => x.id === id).mark); for (let i = 0; i < ask; i++) water.kit.call("nobody"); const g = water.kit.call(id, {stay: 30}); let n = 0
<<<<<<< ours
  return {g, lead, camera, step() { n++; lead.position.z -= 1 / 60; camera.position.z -= 1 / 60; camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music: {...still, beat: false, ...at(n)}, life: .5, lead, camera}); return n }}
=======
  return {g, lead, water, part, step() { n++; lead.position.z -= 1 / 60; camera.position.z -= 1 / 60; camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music: {...still, beat: false, ...at(n)}, life: .5, lead, camera}); return n }}
>>>>>>> theirs
}
// Two of the same guest, one in silence and one with drums: what differs is the dance
const dance = (id, song, seconds, o) => { const a = stage(id, song, o), b = stage(id, () => ({}), o), out = []; while (a.step() && b.step() < seconds * 60) out.push(a.g.copies ? a.g.copies.map((c, i) => { const q = b.g.copies[i]; return {y: c.pos.distanceTo(q.pos) * Math.sign(c.pos.y - q.pos.y) / (a.g.dish.got.reach * q.size), roll: c.roll - q.roll, size: q.size, high: c.pos.clone().project(a.camera).y} }) : null), assert.ok(a.g.pos.equals(b.g.pos), id + ": the drums moved its way"); return {out, g: a.g, lead: a.lead} }
const KICKS = [6, 6.72, 7.35, 8.3, 8.95, 10.1].map(t => Math.round(t * 60)), SNARES = [12, 12.6, 13.5, 14].map(t => Math.round(t * 60)), BIG = 17 * 60
const song = n => ({...KICKS.includes(n) && {beat: true, hitKick: .9}, ...SNARES.includes(n) && {hitSnare: .9}, ...n >= BIG && {release: Math.max(0, .9 - (n - BIG) / 240)}})
const top = (out, from, to, i = 0) => Math.max(...out.slice(from, to).map(c => c[i].y))

const SOME = ["budhouse", "horns", "fans", "foldbirds", "sewing-machine-of-water", "shards", "stilt-chairs", "walking-metronome"] // one that stands, passes or goes with the lead, alone and in company, facing us, its way or outwards
test("a guest hangs still until the kick, is thrown up by it and is back before the next", () => {
  for (const id of SOME) { const {out} = dance(id, song, 11), many = out[KICKS[0]].length
    for (const [q, k] of KICKS.entries()) for (const i of [0, many - 1]) { const rest = out[k - 1][i].y, up = top(out, k, k + 17, i) - rest // .12 s late at the most, .14 s to rise
      if (i === 0) assert.ok(top(out, k, k + 12) - rest >= .3, `${id}, kick ${q}: up by ${(top(out, k, k + 12) - rest).toFixed(2)} of its reach`); else assert.ok(up >= .3, `${id}, kick ${q}, the last one: ${up.toFixed(2)}`)
      if (q) assert.ok(rest < .03 && rest > -.12, `${id}: not back before kick ${q}, ${rest.toFixed(2)}`) }
    for (let n = KICKS[0]; n < KICKS[5]; n++) assert.ok(Math.abs(out[n][0].roll) < 1e-6, id + " turns with a kick") }
})
test("the snare rocks it to one side and then the other, less than the kick, and only the big moment turns it over, once", () => {
  for (const id of ["knot", "peel", "shards"]) { const {out} = dance(id, song, 24, {cues: [{t: BIG / 60, size: 1}]}), rocks = SNARES.map(k => out.slice(k, k + 16).map(c => c[0].roll).reduce((a, x) => Math.abs(x) > Math.abs(a) ? x : a))
    rocks.forEach((x, i) => assert.ok(Math.abs(x) > .1 && Math.abs(x) < .3 && (!i || Math.sign(x) !== Math.sign(rocks[i - 1])), `${id}: rocks by ${rocks.map(x => x.toFixed(2))}`))
    const roll = n => out[n][0].roll; assert.ok(Math.abs(roll(BIG - 2)) < 1e-6); assert.ok(Math.abs(Math.abs(roll(BIG + 130)) - TAU) < 1e-6, `${id}: turned by ${roll(BIG + 130)}`); assert.ok(Math.abs(roll(BIG + 30)) > TAU * .4, id + " starts late"); assert.equal(roll(out.length - 1), roll(BIG + 130))
    assert.ok(top(out, BIG, BIG + 20) > 1.8 * .38 - .1 || Math.max(...out.slice(BIG, BIG + 20).map(c => c[0].high)) > .6 /* no room above it in the picture */, `${id}: leaps ${top(out, BIG, BIG + 20)}`) }
})
test("a small release that is none of the song's big moments turns nobody over, and without drums or with less motion nobody hops", () => {
  const small = dance("teapot", n => ({release: n > 600 ? .15 : 0}), 14, {cues: [{t: 30, size: 1}]}).out; assert.ok(small.every(c => !c || Math.abs(c[0].roll) + Math.abs(c[0].y) < 1e-9))
  for (const id of ["teapot", "fans"]) assert.ok(dance(id, song, 20, {reduced: true}).out.every(c => !c || c.every(x => Math.abs(x.roll) + Math.abs(x.y) < 1e-9)), id)
})
test("no throw carries a guest through the jellyfish or makes it jump", () => {
  const drum = n => ({...n % 28 === 0 && {beat: true, hitKick: 1}, ...n % 400 === 0 && {release: 1}})
  for (const id of ["knot", "foldbirds"]) for (let ask = 0; ask < 4; ask++) { const s = stage(id, drum, {ask}), q = stage(id, () => ({}), {ask}), was = new THREE.Vector3(); let near = 99, calm = 99, step = 0
    while (s.step() && q.step() < 26 * 60) { if (!s.g.copies || s.g.age < 3) continue; const c = s.g.copies[0], r = s.g.dish.got.reach * c.size; near = Math.min(near, c.pos.distanceTo(s.lead.position)); calm = Math.min(calm, q.g.copies[0].pos.distanceTo(q.lead.position)); if (s.g.age > 3.1) step = Math.max(step, c.pos.distanceTo(was) / r); was.copy(c.pos) }
    if (process.env.SAY) console.log(id, ask, "nearest", near.toFixed(2), "calm", calm.toFixed(2), "wide", s.g.wide.toFixed(2), "largest step", step.toFixed(3)); assert.ok(near >= Math.min(calm - .15, s.g.wide * .45 + .9), `${id} ${ask}: ${near} from the lead`); assert.ok(step < .16, `${id} ${ask}: a step of ${step}`) }
})
<<<<<<< ours
test("rocked and turned over, a guest keeps the middle of what one sees of it in its place, wherever its origin lies", async () => {
  const {standing} = await import("../public/sea/kit-check.js"), up = new THREE.Vector3(0, 1, 0)
  for (const id of ["teapot", "moons", "soft-traffic-cone"]) { const s = stage(id, song, {cues: [{t: BIG / 60, size: 1}]}), q = stage(id, n => ({...song(n), hitSnare: 0, release: 0})); let most = 0, off = 0, M = null // the same kicks, but neither snare nor great moment: it only hops
    const mid = g => { const c = g.copies[0], R = new THREE.Vector3().crossVectors(c.dir, up).normalize(), U = new THREE.Vector3().crossVectors(R, c.dir), a = Math.cos(c.roll), b = Math.sin(c.roll); M ??= (() => { const P = standing(g.dish.got, 0, 0), I = g.dish.got.index[0], A = new THREE.Vector3(), B = A.clone(), C = A.clone(), sum = A.clone(); let all = 0; for (let i = 0; i < I.length; i += 3) { A.fromArray(P, I[i] * 3); B.fromArray(P, I[i + 1] * 3); C.fromArray(P, I[i + 2] * 3); const m = A.clone().add(B).add(C).divideScalar(3), w = B.sub(A).cross(C.sub(A)).length(); sum.addScaledVector(m, w); all += w } return sum.divideScalar(all) })()
      return c.pos.clone().addScaledVector(U, (M.y * a - M.z * b) * c.size).addScaledVector(R, (M.y * b + M.z * a) * c.size) }
    while (s.step() && q.step() < BIG + 200) { if (!s.g.copies || s.g.age < 4) continue; if (Math.abs(s.g.copies[0].roll - q.g.copies[0].roll) < 1e-6) continue; most = Math.max(most, Math.abs(s.g.copies[0].roll - q.g.copies[0].roll)); const d = mid(s.g).sub(mid(q.g)); off = Math.max(off, Math.hypot(d.x, d.z) / (s.g.dish.got.reach * s.g.copies[0].size)) }
    if (process.env.SAY) console.log(id, "turned", most.toFixed(2), "aside", off.toFixed(3)); assert.ok(most > 6 && off < .06, `${id}: its middle swings aside by ${off.toFixed(2)} of its reach`) }
})
test("what stands behind the jellyfish stands beside it in the picture", () => {
  const p = new THREE.Vector3(), l = new THREE.Vector3(); let hid = 0, all = 0
  for (const id of ["teapot", "knot", "budhouse", "moons"]) for (let ask = 0; ask < 2; ask++) { const s = stage(id, () => ({}), {ask}); while (s.step() < 28 * 60) { const g = s.g; if (!g.copies || g.age < 5 || g.age > 24) continue
    l.copy(s.lead.position).sub(s.camera.position); const away = l.length(); l.divideScalar(away); p.copy(g.copies[0].pos).sub(s.camera.position); const deep = p.dot(l); if (deep < away) continue; all++; if (p.addScaledVector(l, -deep).length() < 1.1 * deep / away + .15 * g.wide) hid++ } }
  if (process.env.SAY) console.log("hidden", hid, "of", all); assert.ok(all > 1000 && hid < all * .04, `behind the jellyfish ${hid} times of ${all}`)
})
test("on the great moment a guest near the upper edge turns over in the picture and does not leap out of it", () => {
  for (const id of ["teapot", "budhouse"]) { const s = stage(id, song, {cues: [{t: BIG / 60, size: 1}]}); let n = 0; while ((n = s.step()) < BIG - 1); const g = s.g, eye = s.camera.position, deep = eye.z - g.pos.z; g.pos.y = eye.y + deep * .466 * .7; g.high = g.wantHigh = .7 * .466 // it stands high in the picture
    let most = -9; while ((n = s.step()) < BIG + 40) { const c = g.copies[0], p = c.pos.clone().project(s.camera); most = Math.max(most, p.y) }
    if (process.env.SAY) console.log(id, "highest", most.toFixed(2)); assert.ok(g.turns === 1 && most < 1, `${id}: its middle goes up to ${most.toFixed(2)}, the edge is 1`) }
=======

test("a new song drops unused cooked guests but keeps the one already here", t => {
  const scene=stage("knot",()=>({}));t.after(()=>scene.part.dispose())
  const kit=scene.water.kit
  kit.shelf.offer(load("public/kit/peel.json"),true,shelf.find(x=>x.id==="peel").mark)
  const unused=kit.ready("peel"), active=scene.g.dish
  assert.equal(unused.state,"ready");assert.equal(active.state,"ready")
  assert.equal(kit.ready("peel"),unused)
  scene.water.almanac.songs++;scene.step()
  assert.equal(kit.ready("knot"),active)
  assert.notEqual(kit.ready("peel"),unused)
>>>>>>> theirs
})
