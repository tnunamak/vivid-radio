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
  const water = {glsl: "", uniforms: {}, clear: () => 60, ends: 200, cues, stage: {focus: "lead"}}, part = kit.create({THREE, renderer, camera, water, seed: 11, quality: {name: "phone", detail: .55, amount: .4}, patient: false, reduced}), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1)}, still = Object.fromEntries("kick low air pres hitKick hitSnare hitSwell build after level gather release hush".split(" ").map(k => [k, 0]))
  water.kit.choose = null; water.kit.shelf.offer(load(`public/kit/${id}.json`), true, shelf.find(x => x.id === id).mark); for (let i = 0; i < ask; i++) water.kit.call("nobody"); const g = water.kit.call(id, {stay: 30}); let n = 0
  return {g, lead, step() { n++; lead.position.z -= 1 / 60; camera.position.z -= 1 / 60; camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, n, music: {...still, beat: false, ...at(n)}, life: .5, lead, camera}); return n }}
}
// Two of the same guest, one in silence and one with drums: what differs is the dance
const dance = (id, song, seconds, o) => { const a = stage(id, song, o), b = stage(id, () => ({}), o), out = []; while (a.step() && b.step() < seconds * 60) out.push(a.g.copies ? a.g.copies.map((c, i) => { const q = b.g.copies[i]; return {y: c.pos.distanceTo(q.pos) * Math.sign(c.pos.y - q.pos.y) / (a.g.dish.got.reach * q.size), roll: c.roll - q.roll, size: q.size} }) : null), assert.ok(a.g.pos.equals(b.g.pos), id + ": the drums moved its way"); return {out, g: a.g, lead: a.lead} }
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
    assert.ok(top(out, BIG, BIG + 20) > 1.8 * .38 - .1, `${id}: leaps ${top(out, BIG, BIG + 20)}`) }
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
