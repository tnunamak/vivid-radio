// The guest from the shelf stands in the picture when a great moment of the song comes, and keeps away from the moments that something larger has taken.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const {createHosting, guestOf} = await import("../public/sea/guests.js"), {createAlmanac} = await import("../public/sea/almanac.js"), shelf = JSON.parse(readFileSync("public/kit/shelf.json", "utf8")).items

// One song with the real shelf. A guest takes four seconds to stand there and goes after its time.
function song({seed, cues, length = 180, fall = null, held = () => false, room = () => false, each}) {
  const almanac = createAlmanac(seed, []), water = {almanac, cues, ends: length, dive: {next: fall, plan: fall === null ? [] : [fall]}, stage: {focus: "lead"}}, choose = createHosting(water, seed), came = [], first = guestOf(shelf, createAlmanac(seed, []))
  const kit = {guests: [], heard: {loud: .5, burst: 0, gather: 0, hush: 0}, shelf: {list: shelf, of: id => shelf.find(x => x.id === id)}, ready: () => ({state: "ready"}), call(id, o) { const g = {id, o, at: now, stay: kit.shelf.of(id).lives.stay, state: "here", met: null}; kit.guests.push(g); came.push(g); return g }}; let now = 0
  for (let n = 1; n < length * 60; n++) { now = n / 60; if (fall !== null && now > fall) Object.assign(water.dive, {next: null, plan: []}); water.stage.focus = held(now) ? "wonder" : "lead"; water.portal = {cam: +room(now), lead: +room(now)}; each?.(now, water); choose({t: now}, kit); for (const g of kit.guests) if (now > g.at + 12) g.met = now; kit.guests = kit.guests.filter(g => now < g.at + g.stay) }
  return {came, first, there: t => came.some(g => t > g.at + 4 && t + 6 < g.at + g.stay)}
}
const seeds = Array.from({length: 20}, (_, i) => i * 7 + 1), moments = s => [22, 41, 63, 88, 109, 131, 158].map((t, i) => ({t: t + s % 9, size: i === 3 ? 1 : .5 + .05 * (i % 4)}))

test("every song's guest is there at a great moment, and it is the same guest as ever", () => {
  for (const seed of seeds) { const cues = moments(seed), fall = cues[3].t, {came, first, there} = song({seed, cues, fall}); assert.equal(came.length, 1); assert.equal(came[0].id, first[0])
    const met = cues.filter(c => there(c.t)); assert.ok(met.some(c => Math.abs(c.t - fall) >= 20), `seed ${seed}: came at ${came[0].at}, moments ${cues.map(c => c.t)}`) }
})
test("while a wonder holds the picture it waits, and then comes for that moment or for the next", () => {
  for (const seed of seeds) { const cues = moments(seed), fall = cues[3].t, {came, there} = song({seed, cues, fall, held: t => cues.some(c => t > c.t - 17 && t < c.t - 10)}); assert.equal(came.length, 1); assert.ok(cues.some(c => there(c.t) && Math.abs(c.t - fall) >= 20), `seed ${seed}`); assert.ok(!cues.some(c => came[0].at > c.t - 17 && came[0].at < c.t - 10)) }
})
test("it does not come while the lens is in a room, where nobody would see it, but for a moment after that", () => {
  for (const seed of seeds) { const cues = moments(seed), fall = cues[3].t, inside = t => t > 5 && t < 75, {came, there} = song({seed, cues, fall, room: inside}); assert.equal(came.length, 1); assert.ok(!inside(came[0].at), `seed ${seed}: came at ${came[0].at}`); assert.ok(cues.some(c => !inside(c.t) && there(c.t)), `seed ${seed}`) }
})
test("without a free moment it comes when it always came, and a moved song moves it too", () => {
  for (const seed of seeds) { const plain = song({seed, cues: []}), taken = song({seed, cues: [{t: 80, size: 1}], fall: 80}); assert.equal(plain.came.length, 1); assert.equal(taken.came[0].at, plain.came[0].at) }
  const moved = song({seed: 8, cues: [{t: 70, size: 1}], each: (t, water) => { if (Math.abs(t - 30) < .001) water.cues = [{t: 95, size: 1}] }}); assert.ok(moved.there(95), `came at ${moved.came[0]?.at}`)
})
