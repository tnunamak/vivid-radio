// At a song's big moment the lead darts off (public/sea/moment.js), and an opening (public/sea/portal.js) may lie on that way. Each side of it has its own solid things. She goes through
// once, or stays before it; she is never thrown to and fro between the two. Made-up music and made-up walls, and no picture.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createPost} = await import("../public/sea/post.js"), portal = await import("../public/sea/portal.js"), {createMoment} = await import("../public/sea/moment.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dt = 1 / 60, BREATH = 126 // steps for which the song draws its breath

// ahead: metres before the opening at which the song lets go. As in the director, whoever is through an opening has no big moment any more.
function dash(ahead, seed) {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), lead = {position: V(), velocity: V(0, 0, -4), forward: V(0, 0, -1)}
  water.clear = () => 60
  const it = portal.create({THREE, water, camera, post, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare: () => () => true}), hall = water.portal, moment = createMoment({THREE, camera, water, quality: {name: "phone", amount: .3, detail: .4}, seed, reduced: false})
  hall.mood = "exact"; hall.call(); const P = V(), v = V(0, 0, -4), her = V(), was = V(), got = {form: null, turns: 0, worst: 0, through: false}; let let_go = -1, last = 0, before = null, ready = false
  for (let n = 1; n < 60 * 90; n++) {
    const t = n * dt, gate = hall.gate; if (gate && hall.state === "open") { gate.local(P, her); if (let_go < 0) { v.copy(gate.at).sub(P).setLength(her.z > ahead + 3 ? 4 : 1); ready = gate.open > .95 } }
    if (let_go < 0 && ready && her.z < ahead + 2) let_go = n
    const into = let_go < 0 ? -999 : n - let_go - BREATH, m = {gather: into >= -BREATH && into < 0 ? Math.min(.9, (into + BREATH) / 60) : 0, release: into >= 0 && into < 90 ? .9 * (1 - into / 90) : 0}
    P.addScaledVector(v, dt); lead.position.copy(P); lead.velocity.copy(v); lead.forward.copy(v).normalize(); camera.position.copy(P).addScaledVector(v, -9 / v.length()).add(V(0, 1, 0)); camera.lookAt(P); camera.fov = 50; camera.updateProjectionMatrix()
    moment.hear(m, dt, !hall.lead && !hall.cam, lead); moment.show(lead, dt); camera.updateMatrixWorld(); it.step({dt, t, music: {hitKick: 0, level: .6, release: m.release, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t})
    if (into >= 0) { if (into === 0) got.form = water.moment.form; if (hall.lead !== last) got.turns++; if (before) got.worst = Math.max(got.worst, V().copy(lead.position).sub(was).sub(before).length()); before = V().copy(lead.position).sub(was); got.through ||= hall.lead === 1; if (into > 60 * 8) break }
    last = hall.lead; was.copy(lead.position)
  }
  it.dispose(); moment.dispose(); return got
}

test("who darts off before an opening is not thrown to and fro in it", () => {
  const all = []; for (const ahead of [5, 9]) for (let seed = 1; seed < 9; seed++) all.push({ahead, seed, ...dash(ahead, seed)})
  if (process.env.SAY) console.log(JSON.stringify(all)); assert.ok(all.every(x => x.form), "every song lets go"); assert.ok(new Set(all.map(x => x.form)).size > 2, "in several forms")
  for (const x of all) { assert.ok(x.turns <= 2, `seed ${x.seed}, ${x.form}: ${x.turns} times from one side to the other`); assert.ok(x.worst < .3, `seed ${x.seed}, ${x.form}: her step changes by ${x.worst.toFixed(2)} m at once`) }
})
