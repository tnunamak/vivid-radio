// The way home from another world costs no more than it has to (rise() in public/sea/night-stage.js), on a card that only answers and writes down what it is asked.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE, card} from "./sea-calm-kit.mjs"
const {createSea} = await import("../public/sea/sea.js"), {TEST, WORLDS} = await import("../public/sea/night-stage.js")
TEST.name = null // the world of this test
const LONG = 100, RELEASE = 60, row = n => { const t = n / 60; return {...SILENCE, level: .6, low: .4, air: .4, harmonic: .5, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0, after: t >= RELEASE && t < RELEASE + 16 ? 1 : 0} }, plan = Array.from({length: LONG * 60}, (_, n) => row(n))
/** A whole visit. Every picture in which the sea comes back, as the list of what went into the sea's own target and into that of its sky. */
async function visit({refuse = () => {}} = {}) {
  const canvas = card(), gl = canvas.getContext(), pictures = []; let now = null, bound = null, from = null, unseen = false, sea
  const draws = ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]
  gl.bindFramebuffer = (where, to) => { if (where === "READ_FRAMEBUFFER") from = to; else bound = to }; gl.blitFramebuffer = (...a) => now?.push({copy: from, depth: a[8]}); for (const k of draws) gl[k] = () => now?.push({draw: bound, unseen})
  const text = new Map(), masks = new Set(); gl.shaderSource = (x, t) => text.set(x, t); gl.attachShader = (p, x) => { if (/uSolid<\.9998/.test(text.get(x))) masks.add(p) }; gl.useProgram = p => { unseen = masks.has(p) }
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
