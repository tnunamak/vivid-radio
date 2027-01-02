// The way home from another world costs no more than it has to (rise() in public/sea/night-stage.js), on a card that only answers and writes down what it is asked.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE, card} from "./sea-calm-kit.mjs"
const {createPlace} = await import("../public/sea/night-place.js"), {createSea} = await import("../public/sea/sea.js"), {TEST, WORLDS} = await import("../public/sea/night-stage.js")
TEST.name = null // the world of this test
const LONG = 100, RELEASE = 60, row = n => { const t = n / 60; return {...SILENCE, level: .6, low: .4, air: .4, harmonic: .5, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0, after: t >= RELEASE && t < RELEASE + 16 ? 1 : 0} }, plan = Array.from({length: LONG * 60}, (_, n) => row(n))
/** A whole visit. Every picture in which the sea comes back, as the list of what went into the sea's own target and into that of its sky. */
async function visit({refuse = () => {}} = {}) {
  const canvas = card(), gl = canvas.getContext(), pictures = []; let now = null, bound = null, from = null, unseen = false, sea
  const draws = ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]
  gl.bindFramebuffer = (where, to) => { if (where === "READ_FRAMEBUFFER") from = to; else bound = to }; gl.blitFramebuffer = (...a) => now?.push({copy: from, depth: a[8]}); for (const k of draws) gl[k] = () => now?.push({draw: bound, unseen})
  const text = new Map(), masks = new Set(); gl.shaderSource = (x, t) => text.set(x, t); gl.attachShader = (p, x) => { if (/uSolid==1\.&&/.test(text.get(x))) masks.add(p) }; gl.useProgram = p => { unseen = masks.has(p) }
  gl.clear = what => now?.push({clear: what, where: bound})
  Object.assign(gl, {DEPTH_BUFFER_BIT: 256, COLOR_BUFFER_BIT: 16384, STENCIL_BUFFER_BIT: 1024}); refuse(gl, masks); const kept = WORLDS.splice(0, WORLDS.length, {name: "trial", tint: [1, .8, .6], load: async () => ({create({THREE}) { const eye = new THREE.PerspectiveCamera(50, .46, .1, 400), scene = new THREE.Scene(); eye.position.set(0, 2, 20); eye.updateMatrixWorld()
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(9, 9, 1))); return {scene, eye, place: {gate: [0, 3, 0], box: [-28, -1, -42, 28, 52, 12], see() {}}, step() {}, resize() {}, dispose() {}} }})}), {warn} = console; console.warn = () => {}
  try {
    TEST.at = RELEASE - 40; sea = createSea({canvas, width: 412, height: 860, quality: "phone", seed: 5, plan}); await sea.step(plan[0]); if (!sea.water.night) await sea.join({night: await import("../public/sea/night-stage.js")}); let left = null
    for (let n = 1; n < LONG * 60; n++) {
      sea.step(plan[n]); const {state} = sea.water.night; if (state === "stays") left ??= n; const since = left === null ? -1 : (n - left) / 60
      if (since > 4) break; if (since < 0 ? n % 30 === 0 : n % 6 === 0) { now = since > .05 ? [] : null; sea.draw(); if (now) pictures.push({since, all: now}); now = null; await new Promise(setImmediate) }
    }
    const {__webglFramebuffer: one, __webglMultisampledFramebuffer: four} = sea.renderer.properties.get(sea.post.scene); return {pictures, one, four, samples: sea.post.scene.samples}
  } finally { TEST.at = null; WORLDS.splice(0, WORLDS.length, ...kept); sea?.dispose(); console.warn = warn }
}

test("as the sea comes back, each picture is copied out of its four samples once, and nothing is drawn beside them", async () => {
  const {pictures, one, four, samples} = await visit(); assert.equal(samples, 4, "the sea keeps its four samples for each dot"); assert.ok(pictures.length > 30 && four && one !== four)
  for (const {since, all} of pictures) {
    const copies = all.filter(x => x.copy === four); assert.equal(copies.length, 1, `${copies.length} copies of the whole picture ${since.toFixed(1)} s after she has left`)
    assert.equal(all.filter(x => x.draw === one).length, 0, "nothing goes into the copy itself"); assert.ok(all.findLastIndex(x => x.draw === four) < all.indexOf(copies[0]), "and the copy is made when all is drawn")
  }
})

const hiding = pictures => pictures.filter(x => x.all.some(y => y.unseen && y.draw)).length
test("where the place hides the sky, the sky is not painted, and nothing else of the sea is held back", async () => {
  const {pictures, four} = await visit(); assert.ok(hiding(pictures) >= 30, `in ${hiding(pictures)} pictures of ${pictures.length}`); let straight = 0, apart = 0
  for (const {since, all} of pictures.filter(x => x.since < 3)) {
    const at = all.findIndex(x => x.unseen && x.draw), rest = all.slice(at + 1); assert.ok(at >= 0, `${since}`); assert.ok(all.slice(0, at).some(x => x.clear && x.where === all[at].draw), "first the target is empty")
    assert.ok(rest[0].draw === all[at].draw && !rest[0].unseen, "then comes the sky"); assert.equal(all.filter(x => x.unseen && x.draw).length, 1, "the mask is drawn once")
    if (all[at].draw === four) { straight++; assert.deepEqual([rest[1].clear, rest[1].where], [256, four], "and before anything else is drawn, the depth of the mask is gone, and the picture stays") } else apart++
  }
  assert.ok(straight > 5 && apart > 5, "both ways of painting the sky are seen")
})

test("a card that refuses a depth for the sky's picture, or the mask itself, gets the whole sky as before", async () => {
  const depth = gl => { const has = new Set(); let to; const bind = gl.bindFramebuffer; gl.bindFramebuffer = (where, x) => { if (where !== "READ_FRAMEBUFFER") to = x; bind(where, x) }; gl.framebufferRenderbuffer = (_, what) => { if (/^DEPTH/.test(what)) has.add(to) }; gl.checkFramebufferStatus = () => has.has(to) ? "FRAMEBUFFER_UNSUPPORTED" : "FRAMEBUFFER_COMPLETE" }
  const link = (gl, masks) => { gl.getProgramParameter = (p, k) => k === "LINK_STATUS" && !masks.has(p) }
  for (const [what, refuse] of [["depth", depth], ["mask", link]]) {
    const {pictures, one, four} = await visit({refuse}); assert.equal(hiding(pictures), 0, `${what}: no mask`); assert.ok(pictures.length > 30, `${what}: she comes home`)
    for (const {all} of pictures) { const into = all.filter(x => x.draw); assert.ok(into.length > 2 && into.every(x => x.draw !== one)); assert.equal(all.filter(x => x.copy === four).length, 1) }
  }
})

// What the card does with the two texts, done here: the sheet over the sky, with the sky painted everywhere and with the sky left out where the mask lies.
test("the picture with the mask is the picture without it, at soft edges, thin bars and glass too", () => {
  const site = createPlace(THREE), rule = /vec4 c=texture2D\(uPicture,gl_FragCoord\.xy\/uSize\); if\(!\(c\.a\*uSolid(>=|==)([.\d]+)&&c\.a\+c\.r\+c\.g\+c\.b>=([.\d]+)\)\)discard/.exec(site.mask.material.fragmentShader); assert.ok(rule, "the mask looks at the place's picture, and at nothing else")
  const left = /if\(c\.a\+c\.r\+c\.g\+c\.b<([.\d]+)\)discard/.exec(site.sheet.material.fragmentShader); assert.equal(+rule[3], +left[1], "what the sheet leaves out (a dot far below black) the mask does not mark: it would be black")
  assert.match(site.sheet.material.fragmentShader, /c\.a\*uSolid\);/, "and the sheet lies over the sea just as solid"); assert.equal(site.mask.geometry, site.sheet.geometry); assert.equal(site.mask.material.uniforms, site.sheet.material.uniforms, "both are where the place is")
  // between two dots of the picture the card mixes, so there is every value up to 1, not only those of a half float
  const half = x => THREE.DataUtils.fromHalfFloat(THREE.DataUtils.toHalfFloat(x)), SKY = [0, .02, .4, 1, 4], most = (how, limit) => { let worst = 0; for (const pic of Object.values(pictures)) for (const a of pic) for (const mixed of [half(a), a]) for (const solid of [1, .9999, .97, .4]) for (const sky of SKY) { const shown = mixed * solid, lost = (how === "==" ? shown === limit : shown >= limit) ? sky * Math.abs(1 - shown) : 0; worst = Math.max(worst, lost) } return worst }
  const row = f => Array.from({length: 4097}, (_, i) => f(i / 4096)), pictures = {empty: [0], hole: [1, 0], edge: row(x => x), glow: row(x => Math.exp(-9 * x * x)), glass: row(x => .9 + .1 * x), bars: row(x => 1 - Math.max(0, x - .98) * 2), over: [1.0005, 1.001, 1.02]}
  // The edges are smoothed last of all, by yes or no: even the smallest step of light turned single dots over by 40 of 255. So nothing at all may be lost.
  assert.equal(most(rule[1], +rule[2]), 0, `it changes the sky by ${most(rule[1], +rule[2]) * 255} of 255`); assert.ok(most(">=", 1) > 0 && most(">=", .9998) > 0, "and this would see a mask that marks the next softer dot"); site.dispose()
})
