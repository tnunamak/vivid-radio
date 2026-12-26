// What comes when, in the new sea: the journal, the seasons.
import {test} from "node:test"
import assert from "node:assert/strict"
import {createAlmanac, openingsIn, SEASONS} from "../public/sea/almanac.js"

const rows = [{name: "a"}, {name: "b"}, {name: "c"}, {name: "late", from: 20}, {name: "whale", rare: 150, odds: .1}]
// A listener with so many songs a day; what was met is handed from song to song as text, the way the page keeps it.
const listen = (days, songs, table = rows) => { let kept = []; const log = []; for (let d = 0; d < days; d++) for (let s = 0; s < songs; s++) { const a = createAlmanac(d * 100 + s, ["@" + (20812 + d), ...kept]), row = a.pick(table); if (row) a.note(row.name); log.push(row?.name); kept = [a.text()] } return {log, kept} }

test("everything takes its turn, and what is rare is really rare", () => {
  const {log, kept} = listen(30, 12), at = log.flatMap((x, i) => x === "whale" ? [i] : [])
  assert.ok(at.length >= 1 && at.length <= 3, "the rare one comes once in weeks: " + at); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 150)
  assert.ok(!log.slice(0, 15).includes("whale"), "and not to somebody who has just come"); assert.equal(log.indexOf("late") >= 240, true, "some things wait for weeks")
  for (const name of ["a", "b", "c"]) { const gaps = log.flatMap((x, i) => x === name ? [i] : []).map((x, i, l) => x - (l[i - 1] ?? 0)); assert.ok(Math.max(...gaps) <= 9, name + " is not forgotten") }
  assert.ok(kept[0].length < 400); assert.deepEqual(listen(30, 12).log, log, "the same songs on the same days bring the same things")
  assert.ok(listen(30, 12, rows.map(({name}) => ({name}))).log.filter(x => x === "whale").length > 40, "this test would notice a rare thing that is not rare")
})
test("without a day there is no journal, and a damaged journal counts as none", () => {
  assert.equal(createAlmanac(5, []).kept, false); assert.equal(createAlmanac(5, []).season, createAlmanac(5, undefined).season)
  for (const bad of ["*", "*2 x", "*1 9 9 9|", "*1 20812 20812 1 5|<b>:3", "*1 a b c d|a:1"]) { const a = createAlmanac(5, ["@20812", bad]); assert.equal(a.songs, 1); assert.equal(a.days, 1) }
  assert.equal(createAlmanac(5, ["@20812", "*1 20900 20900 9 80|a:3"]).age, 0, "a clock that was set back")
  assert.deepEqual(openingsIn(["@20812", "*1 1 1 1 1|", "rooms far", 4, null]), ["rooms far"]); assert.deepEqual(openingsIn("x"), [])
})
test("the seasons go round, each with worlds that the last did not have", () => {
  const seasons = Array.from({length: 60}, (_, d) => createAlmanac(9, ["@" + (20812 + d), "*1 20812 20812 1 1|"]).season); assert.equal(new Set(seasons).size, SEASONS.length); assert.ok(new Set(seasons.slice(0, 14)).size >= 4)
  seasons.forEach((s, d) => { if (d && s !== seasons[d - 1]) assert.ok(SEASONS[s].small.filter(k => !SEASONS[seasons[d - 1]].small.includes(k)).length >= 3, SEASONS[s].name) })
  for (const s of SEASONS) for (const list of [s.small, s.vast]) { assert.equal(new Set(list).size, list.length); assert.ok(list.length >= 10) }
})
