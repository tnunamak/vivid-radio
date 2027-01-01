import test from "node:test"
import assert from "node:assert/strict"
import {open, SILENCE} from "./sea-calm-kit.mjs"
const {bookDrums} = await import("../public/sea/garden-library.js")
const QUIET = {...SILENCE, beat: false, hitKick: 0, hitSnare: 0, release: 0, level: .8}
const KICKS = [35, 104, 176], SNARES = [66, 150, 208], BIG = 240
function play(reduced) {
  const drum = bookDrums()
  return Array.from({length: 420}, (_, n) => { drum.step({t: n / 60, dt: 1 / 60, life: .7, music: {...QUIET, beat: KICKS.includes(n), hitKick: +KICKS.includes(n), hitSnare: +SNARES.includes(n)}}, reduced, [{t: BIG / 60, size: 1}]); return {...drum} })
}
test("a kick opens the large books, a snare the small ones, a big moment all, and each sinks back without a jump", () => {
  const rows = play(false)
  for (const [key, hits] of [["kick", KICKS], ["snare", SNARES]]) {
    assert.ok(rows.slice(0, hits[0]).every(r => r[key] === 0), `${key}: nothing moves before the first strike`)
    for (const n of hits) { assert.ok(Math.max(...rows.slice(n, n + 8).map(r => r[key])) > .5, `${key} at ${n}`); assert.ok(rows[n + 30][key] < .2, `${key} at ${n} has sunk back`) }
  }
  assert.ok(rows.slice(0, BIG - 1).every(r => r.big === 0)); assert.ok(rows[BIG + 20].big > .75)
  for (let n = 1; n < rows.length; n++) for (const k of ["kick", "snare", "big"]) assert.ok(Math.abs(rows[n][k] - rows[n - 1][k]) < .36, `${k} jumps at ${n}`)
})
test("without added motion the books keep the opening that the song gives them", () => {
  assert.ok(play(true).every(r => r.on === 0)); assert.ok(play(false).every(r => r.on === 1))
})
test("in the sea the drums reach the books, and the text of no other plant", () => {
  const it = open(17), {sea} = it
  try {
    const plants = new Set(); sea.scene.traverse(o => { if (o.material?.uniforms?.uPaper) plants.add(o.material) })
    const books = [...plants].filter(m => m.uniforms.uBookPlay), others = [...plants].filter(m => !m.uniforms.uBookPlay)
    assert.equal(books.length, 1); assert.ok(others.length > 5); assert.match(books[0].vertexShader, /o\*=mix\([^\n]*uBookPlay/); assert.match(books[0].vertexShader, /uniform mediump vec4 uBookPlay;/)
    assert.equal(new Set(others.map(m => m.vertexShader)).size, 1); assert.ok(others.every(m => !m.vertexShader.includes("uBookPlay")))
    const value = books[0].uniforms.uBookPlay.value; let kick = 0, snare = 0
    for (let n = 0; n < 60; n++) { it.plan[n] = {...QUIET, beat: n === 20, hitKick: +(n === 20), hitSnare: +(n === 40)}; it.step(); if (n < 40) { kick = Math.max(kick, value.x); assert.equal(value.y, 0) } else snare = Math.max(snare, value.y) }
    assert.ok(kick > .5 && snare > .5, `${kick} ${snare}`)
  } finally { sea.dispose() }
})
