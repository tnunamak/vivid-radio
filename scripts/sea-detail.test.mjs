import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"

const hooks = registerHooks({resolve: (name, context, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, context)})
const {toyGrid} = await import("../public/sea/portal-toys.js")
hooks.deregister()

test("the portal grid submits each triangle around its closed rim once", () => {
  for (const [step, caps, bend] of [[1, [0, .5, .8, .96], [1, .66, .33, 0]], [2, [0, .5, .9], [1, .5, 0]], [2, [0, .55, .92], [1, .5, 0]], [4, [0], [1, 0]]]) {
    const {p, ix} = toyGrid(step, caps, bend), n = 96 / step
    const rows = caps.length * 2 + bend.length * 2 - 1
    const positions = Array.from({length: p.length / 3}, (_, i) => p.slice(i * 3, i * 3 + 3).join(","))
    assert.equal(positions.length, rows * n)
    assert.equal(new Set(positions).size, positions.length)
    assert.equal(ix.length, 6 * n * (rows - 1))
    for (let r = 0; r < rows - 1; r++) {
      const end = r * n + n - 1
      assert.deepEqual(ix.slice(end * 6, end * 6 + 6), [end, r * n, end + n, end + n, r * n, (r + 1) * n])
    }
  }
})
