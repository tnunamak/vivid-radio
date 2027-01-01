// Inside the fall into the jellyfish the drums play what one sees: everything waits between the beats and moves on them.
// The real places with a card that only takes what it is given, and a heart that beats unevenly, as real drums do.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createInside, LAYERS} = await import("../public/sea/dive-places.js"); hooks.deregister()
const STAND = 2.1445, PIERCE = -.30, END = 8.4, SKINS = [-.55, 2.45, 5.22, 7.75] // as in dive.js
const WAY = [-1]; for (let s = 0, Z = -1; Z < 8.3;) { let hang = 0; for (const z of SKINS) hang += Math.exp(-(((Z - z) / .30) ** 2)); s += (2.35 * .925 * (1 - .70 * Math.min(1, hang)) - s) * 4.5 / 60; WAY.push(Z += s / 60) } // it hangs before each skin, then drops
const pace = t => WAY[Math.round(t * 60)] ?? 9, passes = Z => WAY.findIndex(z => z >= Z) / 60

// Falls from the first skin to the eye of the storm. beats, snares: seconds. Gives what the three places were told at each picture.
function fall({beats = [], snares = [], reduced = false, power = .9, from = 1000, every = 1 / 60, way = pace} = {}) {
  const H = new THREE.Vector4(9, 9, 9, 9), W = new THREE.Vector4(), water = {heart: {count: 40, pulse: 0, power: 0}, pulse: {spark: 0, count: 0}, uniforms: {uHeart: {value: H}, uHeartPower: {value: W}}}
  const renderer = {extensions: {has: () => true}, getRenderTarget: () => null, setRenderTarget() {}, clear() {}, render() {}}
  const inside = createInside({renderer, post: {scene: {width: 64, height: 120}, fit(f) { f(64, 120) }}, quality: {name: "phone", detail: .55}, water, reduced}, END)
  const u = k => inside.scene.children[k].material.uniforms, out = []; inside.begin(5, 1)
  try { let b = 0, s = 0, last = 0
    for (let t = 0; way(t) < 8.3; t += every) {
      while (beats[b] <= t) { H.set(t - beats[b], H.x + beats[b] - last, H.y + beats[b] - last, H.z + beats[b] - last); W.set(power, W.x, W.y, W.z); water.heart.count++; water.heart.power = power; last = beats[b++] }
      const age = t - last; water.heart.pulse = b ? Math.exp(-age * 7) : 0; if (b) { const d = age - H.x; for (const k of "xyzw") H[k] += d }
      while (snares[s] <= t) { water.pulse.count++; water.pulse.spark = 1; s++ }
      inside.draw(way(t), from + t); water.pulse.spark *= Math.exp(-6.5 * every)
      out.push({t, Z: way(t), cells: u(0).uBeats.value, beat: u(0).uBeat.value, burst: u(0).uBurst.value, wave: u(1).uRings.value.toArray(), snare: u(0).uSnare.value, pick: u(0).uPick.value, storm: u(2).uTurn.value, open: [0, 1, 2].map(k => u(k).uOpen.value), seen: [0, 1, 2].map(k => inside.scene.children[k].visible), near: [0, 1, 2].map(k => Math.exp(way(t) - LAYERS[k]) / STAND)})
    }
  } finally { inside.dispose() }
  for (const x of out) for (const v of [x.cells, x.burst, ...x.wave, x.snare, x.pick, x.storm, ...x.open]) assert.ok(Number.isFinite(v), "a value that is no number")
  return out
}
const UNEVEN = [.52, 1.10, 1.81, 2.22, 2.93, 3.60, 4.02, 4.71, 5.40, 5.95, 6.52]
const moved = (rows, of, a, b) => { const at = t => of(rows.find(r => r.t >= t) ?? rows.at(-1)); return Math.abs(at(b) - at(a)) }

test("the cells and the storm stand ready between the kicks and go a whole stroke on each", () => {
  const rows = fall({beats: UNEVEN})
  for (const [name, of, whole] of [["cells", r => r.cells, 1], ["storm", r => r.storm, .26]]) for (let i = 1; UNEVEN[i + 1] < 5.4; i++) {
    const t = UNEVEN[i]; assert.ok(moved(rows, of, t, t + .16) > whole * .8, `${name}: the kick at ${t} s is not seen at once`)
    if (UNEVEN[i + 1] - t > .5) assert.ok(moved(rows, of, t + .45, UNEVEN[i + 1] - .02) < whole * .1, `${name}: they wander before the kick at ${UNEVEN[i + 1]} s`)
  }
})
test("nothing jumps, however close or far apart the kicks are", () => {
  const rows = fall({beats: [.5, .91, 1.32, 1.73, 4, 4.41, 5.9]})
  for (let i = 1; i < rows.length; i++) { const a = rows[i - 1], b = rows[i]
    assert.ok(Math.abs(b.cells - a.cells) < .22 && Math.abs(b.storm - a.storm) < .06 && Math.abs(b.burst - a.burst) < .22, "a jump at " + b.t)
    for (const k of [0, 1, 2]) if (a.seen[k] && b.near[k] < .95) assert.ok(Math.abs(b.open[k] - a.open[k]) < .5, `skin ${k} jumps at ${b.t}`) }
})
test("the two inner skins crack, hold, and are torn by a drum when one is hit before they fill the picture", () => {
  let torn = 0
  for (const snare of [false, true]) for (const k of [1, 2]) for (let hit = .18; hit < .32; hit += .02) {
    const at = passes(LAYERS[k] + Math.log(hit * STAND)) + .004, rows = fall(snare ? {snares: [at]} : {beats: [at]}), open = t => rows.find(r => r.t >= t).open[k], none = fall().find(r => r.t >= at + .17).open[k]
    assert.ok(open(at + .17) - open(at - .02) > .8, `skin ${k} waits after the hit at ${hit.toFixed(2)}`); assert.ok(open(at + .17) > none + .15, "it would have opened as far without the drum"); torn++
  }
  assert.ok(torn > 25)
  for (const k of [1, 2]) for (const hit of [.2, .3]) { const rows = fall({beats: [passes(LAYERS[k] + Math.log(hit * STAND))]})
    for (const r of rows.filter(r => r.open[k] < 1.6)) { const next = rows.find(x => x.t >= r.t + 1 / 15); if (next) assert.ok(next.open[k] - r.open[k] < .65, `skin ${k} is gone at once: the whole picture changes its light`) } }
  for (const k of [1, 2]) { const held = fall().filter(r => r.near[k] > .26 && r.near[k] < .32); assert.ok(held.length > 2 && held.every(r => r.open[k] < (k === 1 ? -.2 : .1) && r.open[k] > -.6), "it shows cracks, no more") }
})
test("without drums the skins open by themselves, in time", () => {
  for (const beats of [[], [.2]]) for (const k of [1, 2]) assert.ok(fall({beats}).filter(r => r.near[k] > .95).every(r => r.open[k] > 2))
})
test("all cells part together with the great moment and at no other time", () => {
  const rows = fall({beats: UNEVEN}), at = passes(PIERCE)
  assert.ok(rows.filter(r => r.t < at - .02 || r.t > at + 2).every(r => r.burst === 0)); assert.ok(rows.find(r => r.t > at + .5).burst > .9)
})
test("each kick runs out from the lamp, and has gone before it ends", () => {
  const rows = fall({beats: UNEVEN}); for (const t of UNEVEN.filter(t => t > .6 && t < 5)) { const r = rows.filter(x => x.t > t + .06 && x.t < t + .38); assert.ok(r.every(x => x.wave[2] > (x.Z > 7.1 ? .15 : .5))); assert.ok(r.at(-1).wave[0] > r[0].wave[0] + .8) }
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].wave[3] === 0 || rows[i].wave[1] >= rows[i - 1].wave[1] || rows[i].wave[1] >= rows[i - 1].wave[0], "a wave runs back")
  assert.ok(fall({}).every(r => r.wave[2] === 0), "without a beat nothing runs")
})
test("the last hits before the end do not flash, for the eye's wall is then the whole picture", () => {
  const at = passes(7.72), most = (rows, of) => Math.max(...rows.map(of)); for (const v of [most(fall({beats: [at]}), r => r.wave[2]), most(fall({snares: [at]}), r => r.snare)]) assert.ok(v > .2 && v < .45)
})
test("a snare picks others each time", () => {
  const rows = fall({beats: UNEVEN, snares: [1.4, 2.6, 3.9]}), at = t => rows.find(r => r.t >= t); assert.equal(new Set([1.5, 2.7, 4].map(t => at(t).pick.toFixed(3))).size, 3); assert.ok(at(1.45).snare > .6 && at(1.35).snare === 0 && at(2.5).snare < .01)
})
test("who wants less motion gets none of it, and a fall late in a long day is the same fall", () => {
  const calm = fall({beats: UNEVEN, snares: [2], reduced: true}); assert.ok(calm.every(r => r.burst === 0 && r.snare === 0 && r.wave[2] === 0 && r.wave[3] === 0 && r.storm < .2))
  const quiet = fall({reduced:true}); assert.deepEqual(calm.map(r=>[r.cells,r.beat]),quiet.map(r=>[r.cells,r.beat]))
  assert.ok(calm.every(r=>r.beat===0))
  const early = fall({beats: UNEVEN, from: 64}), late = fall({beats: UNEVEN, from: 599}); early.forEach((r, i) => assert.ok(Math.abs(r.cells - late[i].cells) < 1e-6 && Math.abs(r.storm - late[i].storm) < 1e-6))
})

test("after a context restoration the fallen world's two cached sheets are drawn again",t=>{
  const domElement=new EventTarget(), seen=[]
  const renderer={domElement,extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},clear(){},render(o){seen.push(o.material)}}
  const inside=createInside({renderer,post:{scene:{width:64,height:120},fit(f){f(64,120)}},quality:{name:"phone",detail:.55},water:{uniforms:{}}},END)
  t.after(()=>inside.dispose());inside.begin(5,1)
  const sheets=inside.passes.slice(1,3);assert.ok(sheets.every(Boolean))
  const draw=()=>{seen.length=0;inside.draw(5.2,1000);return sheets.map(s=>seen.filter(m=>m===s).length)}
  assert.deepEqual(draw(),[1,1]);assert.deepEqual(draw(),[0,0])
  domElement.dispatchEvent(new Event("webglcontextrestored"))
  assert.deepEqual(draw(),[1,1]);assert.deepEqual(draw(),[0,0])
})
