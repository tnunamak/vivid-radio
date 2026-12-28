// The measure of scripts/sea-flash.mjs on made-up pictures. The runs themselves need a graphics chip and a minute each: node scripts/sea-flash.mjs
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {blind, breaks, judge, LIMIT, RATE, RUNS, turns} from "./sea-flash.mjs"
const film = (seconds, light) => Array.from({length: seconds * RATE}, (_, i) => Array.from({length: 264}, (_, b) => light(i / RATE, b))), pulse = (t, a, times) => .3 + a * (t * times % 1 < .5 ? 1 : 0)

test("a quarter that flashes is counted in rises and in falls, as often as it does so in a second", () => {
  for (const times of [1, 2, 3, 5]) { const is = judge(film(4, (t, b) => b < 66 ? pulse(t, .2, times) : .3)); assert.ok(is.rises >= times && is.rises <= times + 1 && Math.abs(is.falls - is.rises) <= 1, times + ": " + [is.rises, is.falls]); assert.equal(is.share, .25) }
})
test("less than a quarter, less than a tenth, or a slow swell is no flash", () => {
  for (const light of [(t, b) => b < 60 ? pulse(t, .5, 5) : .3, t => pulse(t, .09, 5), () => .5]) { const is = judge(film(4, light)); assert.deepEqual([is.rises, is.falls], [0, 0]) }
  const swell = judge(film(6, t => .3 + .2 * Math.sin(t * 2))); assert.ok(swell.rises <= 1 && swell.falls <= 1)
})
test("parts that flash by turns are each counted, and what one part does early and another late is not one flash", () => {
  const by = judge(film(4, (t, b) => pulse(t + (b % 3) / 6, .3, 2))); assert.ok(by.rises >= 6, "three parts, twice a second each: " + by.rises); const slow = judge(film(4, (t, b) => t * 100 > b ? .6 : .3)); assert.equal(slow.rises, 0, "a front that crosses in more than two seconds"); assert.deepEqual(turns([0, .05, .1, .2, .11, .1, .3]), [[2, 1], [5, -1], [6, 1]])
})
test("two halves that change places without a rest are as many flashes as each half has", () => {
  const is = judge(film(3, (t, b) => (Math.floor(t * 10) + (b < 132 ? 0 : 1)) % 2)); assert.ok(is.each >= 5 && breaks(is), JSON.stringify(is)); assert.ok(!breaks(judge(film(3, () => .3))))
})
test("a picture that is black, still, broken or not of the echo world proves nothing", () => {
  const live = film(1, (t, b) => .3 + .1 * Math.sin(t * 3 + b)), still = film(1, () => .3); assert.equal(blind({shown: live, without: still}), "")
  for (const given of [{shown: film(1, () => 0)}, {shown: still}, {shown: live, without: live}, {shown: live, error: 1282}, {shown: live, on: false}, {shown: film(1, () => NaN)}]) assert.notEqual(blind(given), ""); assert.equal(blind({shown: live}, ["a shader failed"]), "a shader failed")
})
test("the runs are many, over a dozen seas, and the plant still finds its place", () => {
  assert.equal(LIMIT, 2); assert.ok(RUNS.length >= 24); assert.ok(new Set(RUNS.map(r => r.seed)).size >= 12); for (const what of ["swim", "flick", "shake"]) assert.ok(RUNS.some(r => r.hand === what)); for (const around of ["enter", "page", "leave", "dive"]) assert.ok(RUNS.some(r => r.around === around)); assert.ok(RUNS.some(r => r.reduced)); assert.ok(RUNS.filter(r => r.song.startsWith("real")).length >= 2)
  assert.equal(readFileSync(new URL("../public/sea/echo.js", import.meta.url), "utf8").split("beat && may(P)").length, 2)
})
