// Whoever asks for no open water has the very same sea, with calm.js and without it. How: sea-calm-kit.mjs. All seas and longer, before a release: SEA_CALM=all node --test scripts/sea-calm*.test.mjs
// Against another version of the whole sea, to the last digit: node scripts/sea-same.mjs REF SEEDS
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {ALL, open} from "./sea-calm-kit.mjs"

test("the sea does not know this part, and with it, whoever asks for nothing has the very same sea", () => {
  for (const name of ["sea", "early", "live"]) assert.doesNotMatch(readFileSync(new URL(`../public/sea/${name}.js`, import.meta.url), "utf8"), /calm\.js/)
  for (const seed of ALL ? [3, 8, 21, 40] : [3]) {
    const a = open(seed), b = open(seed, {}), seen = it => { const P = it.lead.position, c = it.camera, list = [], n = it.water.places(P.x, P.y, P.z, 200, list); return JSON.stringify([P, it.lead.forward, c.position, c.quaternion, c.fov, it.water.plan, list.slice(0, n), it.water.clear(P.x + 9, P.y, P.z), it.water.clear(P.x, P.y - 30, P.z + 70), it.water.sun, it.water.cast], (_, x) => typeof x === "number" ? +x.toFixed(9) : x /* the last digit of a sum depends on its order */) }
    assert.equal(b.water.match, undefined); assert.equal(b.water.atlas.hidden, null); assert.equal(a.match.state, "none")
    for (let i = 0; i < (ALL ? 220 : 60) * 60; i++) { a.step(); b.step(); if (i % 20 === 0) assert.equal(seen(a), seen(b), `seed ${seed}, second ${i / 60}`) }
    a.sea.dispose(); b.sea.dispose()
  }
})
