import test from "node:test"
import assert from "node:assert/strict"
import {createPreparation} from "../public/sea/pace.js"

const job = (due, count = 1) => ({items: Array(count).fill(null), due: typeof due === "function" ? due : () => due})
const pictures = (queue, n, ms = 25) => { for (let i = 0; i < n; i++) queue.picture(ms) }

test("no positive foreground link before a picture; missing, waiting, hidden and return retain their precedence", () => {
  const q = createPreparation(), unchosen = job(Infinity), later = job(20), waiting = job(0), missing = job(-1), forecast = job(hidden => hidden ? -2 : Infinity)
  const jobs = new Set([unchosen, later, waiting, missing, forecast])
  assert.equal(q.next(jobs, false, false, true), undefined)
  q.picture(25)
  assert.equal(q.next(jobs, false, false, true), missing)
  jobs.delete(missing)
  assert.equal(q.next(jobs, false, false, true), waiting)
  q.linked()
  assert.equal(q.next(jobs, false, false, true), undefined)
  assert.equal(q.next(jobs, true, true, true), forecast)
  q.resume(true); pictures(q, 2)
  assert.equal(q.next(jobs, true, true, true), undefined)
  assert.equal(q.next(jobs, false, false, true), undefined)
  q.picture(25)
  assert.equal(q.next(jobs, false, false, true), waiting)
  q.resume(false)
  assert.equal(q.next(new Set([unchosen]), true, false, true), unchosen)
})

test("under the welcome a link that stopped nothing makes room for the next at once, one that stopped the picture does not", () => {
  const q = createPreparation(), jobs = new Set([job(4), job(4)])
  pictures(q, 20)
  q.linked(); pictures(q, 3)
  assert.equal(q.next(jobs, false, true, true), undefined, "a late picture may still be on its way")
  q.picture(60)
  assert.ok(q.next(jobs, false, true, true), "60 ms stop nothing")
  q.linked(); q.picture(230); pictures(q, 19)
  assert.equal(q.next(jobs, false, true, true), undefined, "half a second of quiet after each stop")
  pictures(q, 1)
  assert.ok(q.next(jobs, false, true, true))
  q.linked(); pictures(q, 4)
  assert.equal(q.next(jobs, false, true), undefined, "in the open picture nothing changes")
})

test("covered water starts a finite job at 500 ordinary ms or 1000 elapsed ms, even while refining", () => {
  const q = createPreparation(), first = job(80), tied = job(80), farther = job(90), unchosen = job(Infinity)
  const jobs = new Set([unchosen, farther, first, tied])
  pictures(q, 19)
  assert.equal(q.next(jobs, false, true, true), undefined)
  pictures(q, 1)
  assert.equal(q.next(jobs, false, true, true), first)
  q.linked(); pictures(q, 12, 100)
  assert.equal(q.next(jobs, false, true, true), undefined)
  q.picture(100)
  assert.equal(q.next(jobs, false, true, true), first)
  assert.equal(q.next(new Set([unchosen]), false, true, true), null)
})

test("later large families make the nearest finite job urgent by cumulative remaining links, not insertion order", () => {
  const q = createPreparation(), later = job(23, 12), nearer = job(14, 2), far = job(100, 20)
  const jobs = new Set([far, later, nearer])
  pictures(q, 39)
  assert.equal(q.next(jobs, false, true), undefined)
  pictures(q, 1)
  assert.equal(q.next(jobs, false, true), nearer, "23 <= 2 + 1.6*(2+12): the later family needs the same runway")
  q.linked(); later.items.length = 1; pictures(q, 40)
  assert.equal(q.next(jobs, false, false), undefined, "only remaining links count, not the old family size")
  pictures(q, 200)
  assert.equal(q.next(jobs, false, false), nearer)
})

test("each eligible due is read once, ties retain insertion order and legacy single near and far waits remain", () => {
  const q = createPreparation(), seen = []
  const first = job(h => {seen.push(["first",h]); return 12}), second = job(h => {seen.push(["second",h]); return 12}), never = job(h => {seen.push(["never",h]); return Infinity})
  const jobs = new Set([first, never, second])
  pictures(q, 39)
  assert.equal(q.next(jobs, false, true), undefined)
  assert.deepEqual(seen.splice(0), [["first",false],["never",false],["second",false]])
  pictures(q, 1)
  assert.equal(q.next(jobs, false, true), first)
  assert.deepEqual(seen.splice(0), [["first",false],["never",false],["second",false]])
  q.linked(); const far = new Set([job(60)])
  pictures(q, 239)
  assert.equal(q.next(far, false, false), undefined)
  pictures(q, 1)
  assert.equal(q.next(far, false, true), undefined)
  assert.ok(q.next(far, false, false))
})

test("a recurring stall can trigger only the elapsed fallback, not the ordinary-clock rule", () => {
  const q = createPreparation(), near = job(12), far = job(60)
  // 80 ms is counted toward elapsed on a 100 ms frame; ordinary resets.
  pictures(q, 24, 100)
  assert.equal(q.next(new Set([near]), false, true), undefined)
  q.picture(100)
  assert.equal(q.next(new Set([near]), false, true), near)
  q.linked(); pictures(q, 99, 100)
  assert.equal(q.next(new Set([far]), false, false), undefined)
  q.picture(100)
  assert.equal(q.next(new Set([far]), false, true), undefined)
  assert.equal(q.next(new Set([far]), false, false), far)
})

test("feasible seeded 60Hz queues meet deadlines without shortening ordinary near pauses", t => {
  let n = 0x5eed389
  const random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  const ms = 1000 / 60
  let links = 0, nearLinks = 0
  for (let trial = 0; trial < 120; trial++) {
    const q = createPreparation(), jobs = new Set(), all = []
    let cumulative = 0, time = 0, last = null, lastEnd = 0
    const families = 2 + Math.floor(random() * 7)
    // Deadlines leave enough time for 1000 ms ordinary + at most 400 ms linking.
    // Absolute due rises with total earlier work: feasible even for one serial card.
    for (let i = 0; i < families; i++) {
      const count = 1 + Math.floor(random() * 7); cumulative += count
      const absolute = 2000 + 1600 * cumulative + 700 * random()
      const j = job(() => (absolute - time) / 1000, count)
      all.push({j, absolute})
    }
    // Deliberately scramble insertion order, but keep the deadlines unchanged.
    const shuffled = all.slice()
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]] }
    for (const entry of shuffled) jobs.add(entry.j)
    const unchosen = job(Infinity); jobs.add(unchosen)
    for (let ticks = 0; jobs.size > 1 && ticks < 15000; ticks++) {
      time += ms; q.picture(ms)
      const chosen = q.next(jobs, false, false)
      if (!chosen) continue
      assert.notEqual(chosen, unchosen)
      const entry = all.find(x => x.j === chosen)
      assert.ok(time < entry.absolute, "link starts after deadline in trial " + trial + ": " + time + " >= " + entry.absolute)
      if (last !== null) {
        const pause = time - lastEnd
        // This run is all ordinary frames, not the elapsed fallback or waiting/missing.
        assert.ok(pause >= 1000 - 1e-7, "ordinary pause shorter than 1000ms")
        nearLinks++
      }
      links++
      chosen.items.pop()
      if (!chosen.items.length) jobs.delete(chosen)
      last = time; time += 100 + 300 * random(); lastEnd = time
      q.linked()
    }
    assert.deepEqual([...jobs], [unchosen], "finite work did not finish")
    assert.equal(q.next(jobs, false, false), undefined, "no new link until a picture")
    q.picture(ms)
    assert.equal(q.next(jobs, false, false), null)
  }
  t.diagnostic(links + " links in 120 queues, " + nearLinks + " ordinary intervals")
})
