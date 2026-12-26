import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"

const hooks = registerHooks({resolve: (name, context, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, context)})
const {toyGrid} = await import("../public/sea/portal-toys.js")
const {detailScale, level} = await import("../public/sea/life-sight.js")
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

test("a more distant or smaller picture asks for less detail, with slack between levels", () => {
  const camera = {projectionMatrix: {elements: [0, 0, 0, 0, 0, 1 / Math.tan(50 * Math.PI / 360)]}}
  const scale = height => detailScale({camera, renderer: {domElement: {height}}})
  assert.equal(detailScale({camera}), 1)
  assert.equal(scale(678), 1)
  assert.equal(scale(339), .5)
  assert.equal(level(0, scale(678) * 1.05, [1]), 0)
  assert.equal(level(1, scale(678) * 1.05, [1]), 1)
  assert.equal(level(0, scale(339) * 1.05, [1]), 1)
})
