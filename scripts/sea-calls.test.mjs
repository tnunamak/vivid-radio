// What a picture costs a phone before the card paints a dot: how often the sea changes render target, and how much it says again
// to each program. The whole phone sea runs on a stand-in driver that only counts.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

const seen = {targets: 0, blocks: 0}
function canvas() {
  const canvas = {width: 372, height: 678, addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext: () => gl}
  const noop = () => {}, make = () => ({})
  let bound = null, worked = null
  const work = () => { if (bound !== worked) { seen.targets++; worked = bound } } // a render target changed and then painted or copied
  const gl = new Proxy({
    canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}),
    getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" || k === "OES_texture_float_linear" ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true,
    getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
    bindFramebuffer(k, to) { if (k === "FRAMEBUFFER" || k === "DRAW_FRAMEBUFFER") bound = to },
    bufferData(k) { if (k === "UNIFORM_BUFFER") seen.blocks++ },
    clear: work, blitFramebuffer: work, drawArrays: work, drawElements: work, drawArraysInstanced: work, drawElementsInstanced: work,
  }, {get(o, k) { return k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop }})
  return canvas
}

test("an ordinary picture keeps to its render targets, and says the medium once", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []}))
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {createSea} = await import("../public/sea/sea.js")
  const sea = createSea({canvas: canvas(), width: 372, height: 678, quality: "phone", seed: 23})
  t.after(() => sea.dispose())
  const pictures = []
  for (let i = 0; i < 120; i++) {
    sea.step()
    if (i < 60) continue
    seen.targets = seen.blocks = 0; sea.draw(); pictures.push({...seen})
  }
  // The fewest is a picture that redraws no shadow and nothing from far away. A higher number here costs a Pixel about
  // 0.15 ms a picture for each render target: join the new pass to one that is there, or raise this with the reason.
  const fewest = Math.min(...pictures.map(p => p.targets))
  assert.ok(fewest <= PASSES, `${fewest} render targets in an ordinary picture, ${PASSES} before`)
  assert.ok(pictures.every(p => p.blocks <= 1) && pictures.some(p => p.blocks === 1), "the changing medium's block goes to the card at most once a picture")
  const {uniforms, glsl} = sea.water
  assert.match(glsl, /layout\(std140\) uniform seaMedium \{mediump vec3 uMedium\[36\];\}/)
  assert.ok(!("uMedium" in {...uniforms}) && uniforms.uMedium.value.length === 36, "no material takes uMedium, so it is not sent once for each program")
  let lead; sea.scene.traverse(o => { if (o.userData.lead) lead = o })
  let meshes = 0; lead.traverse(o => { if (o.isMesh) meshes++ })
  assert.equal(meshes, 5, "the lead is two walls, one mesh for its five organs, the arms and the threads")
})
const PASSES = 17

test("an unchanged medium is not uploaded twice; a restored card still receives it", async t => {
  const hooks = registerHooks({resolve:(name,from,next)=>next(name==="/vendor/three-160.module.js"?"three":name,from)})
  t.after(()=>hooks.deregister())
  const {createMedium}=await import("../public/sea/water.js")
  let restore, uploads=[]
  const gl={UNIFORM_BUFFER:1,DYNAMIC_DRAW:2,createBuffer:()=>({}),bindBuffer(){},bindBufferBase(){},deleteBuffer(){},bufferData(_,data){uploads.push(Array.from(data))}}
  const renderer={getContext:()=>gl,domElement:{addEventListener(_,fn){restore=fn},removeEventListener(){}}}
  const list=Array.from({length:36},()=>({x:1,y:2,z:3})), medium=createMedium(renderer,{uniforms:{uMedium:{value:list}}})
  t.after(()=>medium.dispose())
  assert.equal(uploads.length,1); medium.draw();assert.equal(uploads.length,1)
  list[0].x=1+1e-10;medium.draw();assert.equal(uploads.length,1)
  list[3].z=4;medium.draw();assert.equal(uploads.length,2);assert.equal(uploads[1][14],4)
  restore();assert.equal(uploads.length,3);assert.deepEqual(uploads[1],uploads[2])
  medium.draw();assert.equal(uploads.length,3)
})
