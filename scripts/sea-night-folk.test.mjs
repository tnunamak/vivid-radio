// The small people of public/sea/night-folk.js: that they are whole, stand on the ground and cost little. What they look like is drawn by scripts/night/folk-look.mjs.
import assert from "node:assert/strict"
import test from "node:test"
import {THREE} from "./night/made.mjs"
import {laid} from "./night/folk-look.mjs"
import {ACTS, BONES, FRAME, folkBones, folkPose, strideOf} from "../public/sea/night-folk-pose.js"
import {KINDS, createFolk} from "../public/sea/night-folk.js"
const make = o => { const g = createFolk(THREE, o), ms = []; for (;;) { const t = performance.now(), r = g.next(); ms.push(performance.now() - t); if (r.done) return {folk: r.value, ms} } }
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), run = (folk, from, seconds, each) => { let t = from; for (let i = 0; i < seconds * 60; i++) { each?.(t, i); folk.step(t += 1 / 60) } return t }
const every = f => { for (let kind = 0; kind < KINDS.length; kind++) for (const act of ACTS) for (let j = 0; j < 20; j++) f(kind, act, j / 20) }

test("in every act arms and legs keep their length, hands and feet are where the pose wants them, and knees bend forward", () => every((kind, act, phase) => {
  const p = folkPose(act, phase, kind, 0, .5), joints = [], {bones} = folkBones(p, kind, undefined, undefined, joints), F = FRAME[kind], name = `${KINDS[kind]}, ${act}, ${phase}`; assert.ok(p.every(Number.isFinite) && bones.every(Number.isFinite), name); assert.equal(bones.length, BONES * 12)
  for (const i of [0, 1]) { const [sh, el, ha] = joints[i * 2], [hi, kn, an] = joints[i * 2 + 1], hand = [...p.slice(12 + i * 3, 15 + i * 3)], foot = [...p.slice(24 + i * 3, 27 + i * 3)]
    assert.ok(Math.abs(far(sh, el) - F.ua) + Math.abs(far(el, ha) - F.fa) < 1e-6, `${name}: an arm`); assert.ok(Math.abs(far(hi, kn) - F.hip + F.knee) + Math.abs(far(kn, an) - F.knee + F.ankle) < 1e-6, `${name}: a leg`)
    assert.ok(far(ha, hand) < .035, `${name}: a hand is ${far(ha, hand).toFixed(3)} short`); assert.ok(far(an, foot) < .012, `${name}: a foot is ${far(an, foot).toFixed(3)} short`)
    const k = (kn[1] - hi[1]) / (an[1] - hi[1] || 1), on = hi[2] + (an[2] - hi[2]) * k; if (act !== "kneel" && act !== "sit") assert.ok(kn[2] > on - 1e-6, `${name}: a knee bends backwards`) }
  if (act === "stand" || act === "walk") { const [hi, kn, an] = joints[1], [hi2, kn2, an2] = joints[3], bent = (a, b, c) => 180 - Math.acos(((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]) + (a[2] - b[2]) * (c[2] - b[2])) / far(a, b) / far(c, b)) * 180 / Math.PI
    const a = bent(hi, kn, an), b = bent(hi2, kn2, an2); assert.ok(Math.min(a, b) < (kind === 3 ? 32 : 24) /* age bends the knees a little */, `${name}: no leg is straight (${a.toFixed()} and ${b.toFixed()} degrees)`); if (act === "stand") assert.ok(Math.max(a, b) < 32, `${name}: stands crouching, ${Math.max(a, b).toFixed()} degrees`) } }))

test("who walks does not slide: a flat foot stays where it is", () => { let worst = 0
  for (const kind of [0, 1, 2, 3, 4, 5]) for (const pace of [.5, .9, 1.3]) { const {folk} = make({count: 1, kinds: [kind]}), tall = 1.7, held = [null, null]; folk.set(0, {at: [0, 0, 0], act: "walk", tall, pace, kind})
    run(folk, 0, 6, (t, i) => { folk.set(0, {at: [0, 0, t * pace]}); if (t < 2) return; const f = folk.people[0], d = folk.data; for (const s of [0, 1]) { const g = f.phase + s * .5, k = g - Math.floor(g), o = (13 + s) * 12, x = (s ? 1 : -1) * FRAME[kind].hipx, z = d[o + 8] * x + d[o + 9] * .045 + d[o + 11]; if (k > .13 && k < .35) { held[s] ??= z; worst = Math.max(worst, Math.abs(z - held[s])) } else held[s] = null } }); folk.dispose() }
  assert.ok(worst < .03, `${(worst * 100).toFixed(1)} cm`); assert.ok(strideOf(.5) < strideOf(1.3)) })

test("everybody is between the ground and a little over their height, near and far bodies fill the same place, and two dancers hold each other", () => {
  const {folk} = make({count: 1}); let t = 0; const size = () => { const b = laid(folk)[0]; let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < b.P.length; i++) { if (b.C[(i / 3 | 0) * 5 + 4] > 1) continue; assert.ok(Number.isFinite(b.P[i])); lo[i % 3] = Math.min(lo[i % 3], b.P[i]); hi[i % 3] = Math.max(hi[i % 3], b.P[i]) } return [...lo, ...hi] }
  for (let kind = 0; kind < 6; kind++) for (const act of ACTS) { folk.set(0, {at: [0, 0, 0], tall: 1, kind, act, pixels: 200, pace: .6}); t = run(folk, t, 1.6); const a = size(); folk.step(t += 1e-4); folk.set(0, {pixels: 30}); folk.people[0].now.pixels = 30; folk.step(t += 1e-4); const b = size(), name = `${KINDS[kind]}, ${act}`
    assert.ok(a[1] >= -.001 && a[4] < (act === "climb" ? 1.18 : act === "wave" ? 1.12 : 1.05), `${name}: from ${a[1].toFixed(3)} to ${a[4].toFixed(3)}`); for (let j = 0; j < 6; j++) assert.ok(Math.abs(a[j] - b[j]) < .06, `${name}: far body ${j} is off by ${Math.abs(a[j] - b[j]).toFixed(3)}`); folk.people[0].now.pixels = 200 } folk.dispose()
  const two = make({count: 2, kinds: [4, 1]}).folk; two.set(0, {at: [-.4, 0, 0], act: "dance", partner: 1, tall: 1.75}); two.set(1, {at: [.4, 0, 0], act: "dance", partner: 0, tall: 1.62}); let worst = 0, c = run(two, 0, 2); run(two, c, 8, () => { const at = (i, s) => { const o = i * (two.data.length / 2) + (7 + s) * 12, k = two.people[i].kind, F = FRAME[k], x = (s ? 1 : -1) * F.shx, y = F.sh - F.ua - F.fa, d = two.data; return [0, 4, 8].map(r => d[o + r] * x + d[o + r + 1] * y + d[o + r + 3]) }; worst = Math.max(worst, far(at(0, 1), at(1, 0))) }); assert.ok(worst < .09, `their hands are ${(worst * 100).toFixed(1)} cm apart`); two.dispose() })

test("going from one act to another is smooth, and who is not shown is not drawn", () => { const {folk} = make({count: 1, kinds: [0]}); folk.set(0, {at: [0, 0, 0], act: "stand"}); let t = run(folk, 0, 1), was = null, worst = 0, who = ""
  for (const act of [...ACTS, "stand"]) { folk.set(0, {act}); t = run(folk, t, 1.5, () => { const d = folk.data, now = [0, 1, 2, 7, 8, 13, 14].map(k => [d[k * 12 + 1] * .5 + d[k * 12 + 3], d[k * 12 + 5] * .5 + d[k * 12 + 7], d[k * 12 + 9] * .5 + d[k * 12 + 11]]); if (was) now.forEach((p, i) => { const s = far(p, was[i]); if (s > worst) { worst = s; who = act } }); was = now }) }
  assert.ok(worst < .08, `${(worst * 100).toFixed(1)} cm in one picture (${who})`); folk.set(0, {show: 0}); run(folk, t, 2); assert.ok(folk.group.children.every(o => !o.visible)); folk.dispose() })

test("it costs little: one shader for all bodies, twelve near people under 20,000 triangles, short pieces", () => { let ms = null; for (let i = 0; i < 4; i++) { const m = make({count: 12}); ms = ms ? ms.map((x, j) => Math.min(x, m.ms[j])) : m.ms; const {folk} = m; assert.equal(new Set(folk.parts.map(p => p.mesh.material)).size, 1); for (const p of folk.parts) assert.ok(p.g.index.count / 3 * 12 < (p.fine ? 20000 : 8800), `${KINDS[p.kind]}: ${p.g.index.count / 3} triangles`); folk.dispose() }
  assert.ok(Math.max(...ms) < 4, `${Math.max(...ms).toFixed(1)} ms in one piece`); console.log("longest piece", Math.max(...ms).toFixed(2), "ms of", ms.length) })
