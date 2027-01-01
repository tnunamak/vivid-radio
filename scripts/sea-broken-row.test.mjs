// One broken number in the song's data must not stay in the picture. Parts add up what they hear, so a single NaN would keep the piano, the
// toys or the temple away for the rest of a visit. The sea hands every part a clean row.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"
const {SILENCE} = await import("../public/sea/sea.js"), {bookDrums} = await import("../public/sea/garden-library.js")

test("every part hears a clean row, and a good row is passed on as it is", () => {
  const {sea, water} = open(7), bad = Object.fromEntries(Object.entries(SILENCE).map(([k, v]) => [k, typeof v === "number" ? NaN : v]))
  for (let n = 0; n < 30; n++) sea.step(SILENCE)
  sea.step({...SILENCE, ...bad}); for (const [k, v] of Object.entries(sea.frame.music)) assert.ok(typeof v !== "number" || Number.isFinite(v), k)
  const good = {...SILENCE, level: .5}; sea.step(good); assert.equal(sea.frame.music, good); for (const k of ["uKick", "uSwell", "uLow", "uAir", "uPres"]) assert.ok(Number.isFinite(water.uniforms[k].value), k)
  sea.dispose()
})
test("the books open for whoever comes into the middle of a big moment, and once for one that is planned", () => {
  const go = (cues, from, release) => { const it = bookDrums(); let most = 0, ups = 0, up = false, was = 0; for (let n = 0; n < 240; n++) { const t = from + n / 60; it.step({t, dt: 1 / 60, life: 1, music: {beat: false, hitKick: 0, hitSnare: 0, release: release(t)}}, false, cues); const more = it.big > was + 1e-4; if (more && !up) ups++; up = more; was = it.big; most = Math.max(most, it.big) } return {most, ups} }
  assert.ok(go([{t: 10}], 10.2, t => Math.max(0, .9 - (t - 10) / 3)).most > .5, "come late"); assert.equal(go([{t: 10}], 9, t => t < 9.9 ? 0 : Math.max(0, .9 - (t - 9.9) / 3)).ups, 1)
})
