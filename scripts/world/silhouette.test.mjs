import test from "node:test"
import assert from "node:assert/strict"
import { IDENTITIES, compose } from "../../runtime/world/core/composition.mjs"

// A busy sky, different light angles or shuffled swarms can make every
// fingerprint unique while the same tree still dominates every approach.
function hasDistinctSubjects(plans) {
  const counts = new Map()
  for (const plan of plans) {
    const {kind} = plan.elements.find(e => e.role === "focus")
    counts.set(kind, (counts.get(kind) || 0) + 1)
  }
  return [...counts.values()].filter(n => n >= plans.length / 10).length >= 2
}

test("the default mix varies the focal form even if we ignore the lighting and all secondary motion", () => {
  for (const id of Object.keys(IDENTITIES)) {
    const plans = Array.from({length:300}, (_,seed) => compose(seed,id))
    assert.ok(hasDistinctSubjects(plans),id)
    const copies = plans.map(p => ({...p, elements:p.elements.map(e =>
      e.role === "focus" ? {...e, kind:"body"} : e)}))
    assert.equal(hasDistinctSubjects(copies),false)
  }
})
