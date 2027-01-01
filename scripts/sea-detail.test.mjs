import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"
import * as THREE from "three"
import {clothVisibility} from "../public/sea/figure-cloth.js"

const hooks = registerHooks({resolve: (name, context, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, context)})
const {toyGrid} = await import("../public/sea/portal-toys.js")
const {aside, detailScale, forms, level, look} = await import("../public/sea/life-sight.js")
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

test("the cloth keeps its vertex IDs and triangle order as the view changes", () => {
  const camera = new THREE.PerspectiveCamera(50, .55), root = new THREE.Group(), cut = clothVisibility(THREE)
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 24).translate(.5, .5, 0), all = geometry.index.array, {whole, soft} = cut.use(geometry, 1), index = whole.index.array
  const shown = (x, y) => { const s = .8 + .3 * (x * x + y * y), r = s * Math.hypot(x, y), k = 3.45 * s * (.97 - .1 * r); return r < .92 && (r < .42 || Math.hypot(k * x + .1 * (.97 - .1 * r) + 1.55, k * y - 1.2 * (.97 - .1 * r) + 1.95) < 2.1) } // beyond that the bowl is all weather
  const look = z => { camera.position.set(.1, -1.2, z); camera.lookAt(.1, -1.2, 0); camera.updateMatrixWorld(); cut.begin(camera, root); return cut.use(geometry, 1).whole.drawRange.count }
  const near = look(3)
  assert.ok(near && soft.drawRange.count === 0, "one drawing does it all")
  const submitted = index.slice(0, near), used = new Set(submitted)
  assert.ok(submitted.length < all.length)
  let next = 0
  for (let i = 0; i < all.length && next < submitted.length; i += 3) if (all[i] === submitted[next] && all[i + 1] === submitted[next + 1] && all[i + 2] === submitted[next + 2]) next += 3
  assert.equal(next, submitted.length)
  const p = geometry.attributes.position, screen = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = 2 * p.getX(i) - 1, y = 2 * p.getY(i) - 1, s = .8 + .3 * (x * x + y * y), radius = s * Math.hypot(x, y)
    const px = 3.45 * s * x + .1, py = 3.45 * s * y - 1.2, positionZ = -1.95 + 1.55 * radius ** 3
    for (const relief of [-.235, .235]) {
      screen.set(px * (.97 - .10 * radius), py * (.97 - .10 * radius), positionZ + relief).project(camera)
      if (Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1 && shown(x, y)) assert.ok(used.has(i), "a visible vertex remains in the picture at either limit of its height")
    }
  }
  const far = look(32); assert.ok(far > near && far < all.length * .8, "what is always weather is never sent: " + far + " of " + all.length)
})

test("the light draws an animal as coarse as its shadow is, and only where it stands", () => {
  const form = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 9), 3)); g.setIndex(Array.from({length: n * 3}, (_, i) => i)); return g }, geos = [form(30), form(20), form(10)]
  const camera = new THREE.PerspectiveCamera(50, .55), all = forms(geos, new THREE.ShaderMaterial(), 8, [260, 90]); look({renderer: {domElement: {height: 819}}}, camera)
  const put = (z, long) => { all.begin(); all.put({}, 0, 0, z, 1, long, long * 1.3 + 1, 1, 0, 0, 0, 0, 0, 0, 0); all.put({}, 1, 0, z, 1, long, long * 1.3 + 1, 1, 0, 0, 0, 0, 0, 0, 0); all.end(); return all.object.children.find(m => m.visible) }
  const near = .0625, wide = .25, great = put(-20, 12); assert.equal(great.geometry, geos[0], "large in the view")
  for (const [texel, k] of [[near, 1], [wide, 2]]) { const g = great.userData.shadowForm(geos[0], texel)
    assert.equal(g.index, geos[k].index); assert.equal(g.instanceCount, 2); assert.equal(g.attributes.iPos, geos[0].attributes.iPos, "the same animals in the same places"); assert.equal(great.geometry, geos[0], "the view keeps its own") }
  const asked = []; assert.equal(great.userData.sift((at, r) => { asked.push([at.x, r]); return false }), false, "none of them stands in the light's picture"); assert.deepEqual(asked.map(a => a[0]), [0, 1]); assert.ok(asked.every(a => Math.abs(a[1] - 16.6) < 1e-6))
  assert.equal(great.userData.sift(at => at.x === 1), true, "one is enough")
  const small = put(-30, 1); assert.equal(small.geometry, geos[2]); assert.equal(small.userData.shadowForm(geos[2], near), geos[2], "never finer than in the view")
})

test("animal uploads after allocation contain only the drawn rows", () => {
  const g=new THREE.InstancedBufferGeometry(), all=forms([g],new THREE.ShaderMaterial(),8,[])
  const camera=new THREE.PerspectiveCamera(50,.55);look({renderer:{domElement:{height:819}}},camera)
  const put=x=>{all.begin();for(let i=0;i<2;i++)all.put({},x+i,0,-20,1,2,3,1,0,0,0,1,0,0,0);all.end()}
  put(0)
  const attrs=["iPos","iDir","iMove"].map(k=>g.attributes[k])
  assert.ok(attrs.every(a=>a.updateRanges.length===1&&a.updateRanges[0].start===0&&a.updateRanges[0].count===8))
  put(1)
  assert.equal(g.instanceCount,2)
  assert.ok(attrs.every(a=>a.updateRanges.length===1&&a.updateRanges[0].count===8))
  assert.deepEqual(Array.from(attrs[0].array.slice(0,8)),[1,0,-20,1,2,0,-20,1])
  all.dispose()
})

test("whoever stands where the lens flies steps aside in time and in no leap, and who only turns round may look close", async () => {
  const camera = new THREE.PerspectiveCamera(50, .46, .1, 100), ctx = {camera, renderer: {domElement: {height: 860}}, water: {uniforms: {uTime: {value: 100}}}}, p = new THREE.Vector3(), R = 1.5, run = (speed, x0) => { let least = 99, leap = 0, was = null
    for (let n = 0; n < 360; n++) { ctx.water.uniforms.uTime.value += 1 / 60; camera.position.set(0, 0, 20 - speed * n / 60); camera.updateMatrixWorld(); look(ctx, camera); aside(p.set(x0, 0, 0), R); if (n > 30) { least = Math.min(least, p.distanceTo(camera.position)); if (was) leap = Math.max(leap, was.distanceTo(p)) } (was ??= new THREE.Vector3()).copy(p) }
    return {least, leap} }
  for (const x of [0, .4, -1]) { const {least, leap} = run(7.5, x); assert.ok(least > R + .9, `${least} m from ${x}`); assert.ok(leap < .12, `${leap} m in one picture`) }
  const {least} = run(0, 0); assert.ok(least > 19)
  camera.position.set(0, 0, 2); ctx.water.uniforms.uTime.value += 9; look(ctx, camera); for (let n = 0; n < 60; n++) { ctx.water.uniforms.uTime.value += 1 / 60; camera.rotation.y += .05; look(ctx, camera) } assert.equal(aside(p.set(.2, 0, 0), R).x, .2)
})
