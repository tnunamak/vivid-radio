import test from "node:test"
import assert from "node:assert/strict"
import {switches, switchKey, switchWord, describe, vertexLayout, samplerOf, samplerWord} from "../public/sea/gpu/state.js"

const set = patch => ({...switches(), ...patch})
const target = {colours: ["rgba8unorm"], depth: "depth24plus", samples: 4, upright: true}
const draw = (s, t = target, mode = 4) => describe(s, t, [], mode, {vertex: "v", fragment: "f"}, "layout")
const same = (actual, expected, broken) => {
  assert.deepEqual(actual, expected)
  assert.throws(() => assert.deepEqual(broken, expected), {code: "ERR_ASSERTION"})
}
function equivalent(a, b) {
  assert.deepEqual(draw(a), draw(b))
  assert.equal(switchKey(a), switchKey(b))
}

test("disabled switches and zero bias do not distinguish an otherwise identical pipeline", () => {
  const a = set()
  for (const b of [
    set({src: 0x302, dst: 0x303, srcAlpha: 0x304, dstAlpha: 0x305, equation: 0x800a, equationAlpha: 0x8008}),
    set({depthFunc: 0x207, depthMask: false}),
    set({cullFace: 0x404}),
    set({offset: true, factor: 0, units: 0}),
    set({factor: -3, units: 9})
  ]) equivalent(a, b)
  assert.throws(() => equivalent(a, set({mask: 7})), {code: "ERR_ASSERTION"})
})

function checkPair(a, b) {
  if (a.key === b.key) assert.deepEqual(a.description, b.description, "one key gives two descriptions")
}
test("equal keys imply equal full pipeline descriptions across seeded switch walks", t => {
  let seed = 395
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  const pick = a => a[Math.floor(random() * a.length)]
  const factors = [0,1,0x300,0x301,0x302,0x303,0x304,0x305,0x306,0x307,0x308,0x8001,0x8002]
  const ops = [0x8006,0x800a,0x800b,0x8007,0x8008]
  const choices = {
    blend: [true,false], src: factors, dst: factors, srcAlpha: factors, dstAlpha: factors,
    equation: ops, equationAlpha: ops, mask: [0,1,3,7,15],
    depthTest: [false,true], depthMask: [false,true], depthFunc: [0x200,0x201,0x202,0x203,0x204,0x205,0x206,0x207],
    cull: [false,true], cullFace: [0x404,0x405], frontFace: [0x900,0x901],
    offset: [false,true], factor: [-2,0,1.5], units: [-1,0,3], coverage: [false,true]
  }
  const states = [set()]
  for (let i = 0; i < 640; i++) {
    const s = {...states.at(-1)}, key = pick(Object.keys(choices))
    s[key] = pick(choices[key]); states.push(s)
    // Explicitly exercise collisions from dead switch values as well as accidental equal keys.
    if (i % 8 === 0) states.push({...s, ...(!s.blend && {src: pick(factors)}), ...(!s.cull && {cullFace: pick(choices.cullFace)}), ...(!s.depthTest && {depthFunc: pick(choices.depthFunc)})})
  }
  let pairs = 0, collisions = 0
  for (const t0 of [target, {...target, upright: false}, {...target, depth: null, samples: 1}]) for (const mode of [1,3,4,5]) {
    const rows = states.map(s => ({key: switchKey(s), description: draw(s,t0,mode)}))
    for (let i = 0; i < rows.length; i++) for (let j = i+1; j < rows.length; j++) {
      pairs++; if (rows[i].key === rows[j].key) collisions++
      checkPair(rows[i],rows[j])
    }
  }
  assert.ok(collisions > 1000)
  const a = set(), changed = set({mask:7})
  assert.throws(() => checkPair({key:switchKey(a),description:draw(a)}, {key:switchKey(a),description:draw(changed)}), /one key gives two descriptions/)
  t.diagnostic(pairs + " pairs of settings, " + collisions + " equal-key pairs")
})

test("same equations min and max ignore the blend factors in the described pipeline", () => {
  for (const [eq,operation] of [[0x8007,"min"],[0x8008,"max"]]) {
    const result = draw(set({blend:true,src:0x302,dst:0x303,srcAlpha:0x304,dstAlpha:0x305,equation:eq,equationAlpha:eq}))
    const component = {operation,srcFactor:"one",dstFactor:"one"}
    same(result.fragment.targets[0].blend, {color:component,alpha:component}, {color:{...component,srcFactor:"src-alpha"},alpha:component})
  }
})
test("equal min/max pipeline descriptions should have equal keys", () => {
  const a = set({blend:true,equation:0x8007,equationAlpha:0x8008}), b = {...a,src:0x302,dstAlpha:0x305}
  equivalent(a,b)
})

test("depth, winding, and triangle-only offset have concrete descriptions", () => {
  const s = set({depthMask:true,depthTest:false,depthFunc:0x203,offset:true,factor:1.5,units:2})
  same(draw(s).depthStencil,{format:"depth24plus",depthCompare:"always",depthWriteEnabled:false},{format:"depth24plus",depthCompare:"always",depthWriteEnabled:false,depthBias:2,depthBiasSlopeScale:1.5}) // no test, no writing: nothing that an offset could change
  same(draw({...s,depthTest:true}).depthStencil,{format:"depth24plus",depthCompare:"less-equal",depthWriteEnabled:true,depthBias:2,depthBiasSlopeScale:1.5},{format:"depth24plus",depthCompare:"less-equal",depthWriteEnabled:true})
  equivalent(s,{...s,offset:false})
  same(draw({...s,depthTest:true}).depthStencil.depthCompare,"less-equal","always")
  same(draw({...s,depthTest:true}).depthStencil.depthWriteEnabled,true,false)
  same(draw({...s,depthTest:true,depthMask:false}).depthStencil.depthWriteEnabled,false,true)
  same(draw(s,{...target,depth:null}).depthStencil,undefined,{})
  same(draw(s,target,1).depthStencil,{format:"depth24plus",depthCompare:"always",depthWriteEnabled:false},{format:"depth24plus",depthCompare:"always",depthWriteEnabled:false,depthBias:2})
  for (const [front,upright,want] of [[0x901,true,"ccw"],[0x901,false,"cw"],[0x900,true,"cw"],[0x900,false,"ccw"]])
    same(draw({...s,frontFace:front},{...target,upright}).primitive.frontFace,want,want==="cw"?"ccw":"cw")
})

test("unsupported compared WebGL values throw and identify the number", () => {
  assert.throws(() => draw(set({blend:true,equation:0xdead})), /blend equation 0xdead/)
  assert.throws(() => draw(set({blend:true,src:0xdead})), /blend factor 0xdead/)
  assert.throws(() => draw(set({depthTest:true,depthFunc:0xdead})), /depth test 0xdead/)
  assert.doesNotThrow(() => draw(set({blend:true,src:0x302})))
})
test("unknown topology throws even when polygon offset is off", () => {
  assert.throws(() => draw(set(),target,0xdead), /0xdead/)
})

const attr = (buffer, patch = {}) => ({on:true,buffer,size:2,kind:0x1406,normal:false,stride:16,offset:0,divisor:0,...patch})
const wants = (...locations) => locations.map(at => ({at,type:"vec2"}))
test("vertex layouts share one step and preserve relative and absolute binding offsets", () => {
  const a = {}, b = {}, held = [
    attr(a), attr(a,{offset:8}), attr(a,{offset:16}),
    attr(a,{offset:0,divisor:1}), attr(b,{offset:0}), {on:false}
  ]
  const r = vertexLayout(wants(0,1,2,3,4,5,6),held)
  const expected = [
    {arrayStride:16,stepMode:"vertex",attributes:[{shaderLocation:0,offset:0,format:"float32x2"},{shaderLocation:1,offset:8,format:"float32x2"}]},
    {arrayStride:16,stepMode:"vertex",attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},
    {arrayStride:16,stepMode:"instance",attributes:[{shaderLocation:3,offset:0,format:"float32x2"}]},
    {arrayStride:16,stepMode:"vertex",attributes:[{shaderLocation:4,offset:0,format:"float32x2"}]}
  ]
  same(r.buffers,expected,[{...expected[0],attributes:expected[0].attributes.slice(0,1)},...expected.slice(1)])
  same(r.places,[{buffer:a,offset:0},{buffer:a,offset:16},{buffer:a,offset:0},{buffer:b,offset:0}],[{buffer:a,offset:0}])
  same(r.missing,[{at:5,from:5},{at:6,from:6}],[{at:5,from:5}])
  // The shader's place and WebGL's number for one attribute can differ: a caller may have asked for a number.
  const moved = vertexLayout([{at:0,from:3}],held); same([moved.buffers[0].stepMode,moved.buffers[0].attributes[0].shaderLocation],["instance",0],["vertex",0])
  const shifted = held.map(x => x?.on?{...x,offset:x.offset+x.stride}:x)
  assert.equal(vertexLayout(wants(0,1,2,3,4,5,6),shifted).key,r.key)
  for (const alternate of [
    held.map((x,i)=>i===1?{...x,offset:4}:x),
    held.map((x,i)=>i===1?{...x,stride:20}:x),
    held.map((x,i)=>i===3?{...x,divisor:0}:x),
    held.map((x,i)=>i===1?{...x,size:1}:x),
    held.map((x,i)=>i===1?{...x,on:false}:x)
  ]) assert.notEqual(vertexLayout(wants(0,1,2,3,4,5,6),alternate).key,r.key)
  assert.throws(() => assert.notEqual(vertexLayout(wants(0,1,2,3,4,5,6),shifted).key,r.key),{code:"ERR_ASSERTION"})
})

test("float and normalized byte vertex formats, stride and copy errors", () => {
  const b = {}, held = [
    attr(b,{size:3,stride:12}), attr(b,{kind:0x1400,normal:true,size:4,stride:4}),
    attr(b,{kind:0x1401,normal:true,size:2,stride:4}), attr(b,{kind:0x1401,size:2,stride:4})
  ]
  same(vertexLayout(wants(0,1,2,3),held).buffers.flatMap(x=>x.attributes.map(a=>a.format)),["float32x3","snorm8x4","unorm8x2","uint8x2"],["float32x3","int8x4","uint8x2","uint8x2"])
  assert.throws(()=>vertexLayout(wants(0),[attr(b,{stride:10})]),/steps of 10/)
  assert.throws(()=>vertexLayout(wants(0),[attr(b,{divisor:2})]),/copy in 2 steps/)
  assert.throws(()=>vertexLayout(wants(0),[attr(b,{kind:0xdead})]),/vertex number 0xdead/)
  assert.doesNotThrow(()=>vertexLayout(wants(0),[attr(b,{stride:12})]))
})

test("sampling never chooses smaller sizes without mips; anisotropy needs all linear filters", () => {
  const p = {s:0x2901,t:0x812f,r:0x8370,mag:0x2601,min:0x2601,anisotropy:8}
  const check = (r, filters, mip, aniso) => {
    const actual = [r.minFilter,r.magFilter,r.mipmapFilter,r.lodMaxClamp,r.maxAnisotropy], expected = [...filters,mip,aniso]
    same(actual,expected,[...filters,32-mip,aniso])
    for (let i=0;i<3;i++) same(actual,expected,expected.map((v,j)=>j===i?(v==="linear"?"nearest":"linear"):v))
    same(actual,expected,[...filters,mip,aniso===1?8:1])
  }
  check(samplerOf(p),["linear","linear","nearest"],.25,1)
  check(samplerOf({...p,min:0x2703}),["linear","linear","linear"],32,8)
  for (const [min,mag,filters] of [[0x2701,0x2601,["linear","linear","nearest"]],[0x2702,0x2601,["nearest","linear","linear"]],[0x2703,0x2600,["linear","nearest","linear"]]])
    check(samplerOf({...p,min,mag}),filters,32,1)
  check(samplerOf({...p,min:0x2703},false),["nearest","nearest","nearest"],32,1)
  assert.throws(()=>samplerOf({...p,s:0xdead}),/wrap 0xdead/)
})

test("three.js takes the layer for WebGL 2", async () => { // it asks for the kind of the context, and writes older shaders and formats for any other
  const {createLayer} = await import("../public/sea/gpu/layer.js"), had = ["WebGL2RenderingContext", "GPUTextureUsage", "GPUBufferUsage"].map(k => [k, globalThis[k]])
  Object.assign(globalThis, {WebGL2RenderingContext: class WebGL2RenderingContext {}, GPUTextureUsage: {}, GPUBufferUsage: {}})
  try { const device = {features: new Set(), limits: {minUniformBufferOffsetAlignment: 256}, queue: {onSubmittedWorkDone: async () => {}}, lost: new Promise(() => {}), createBuffer: () => ({})}, gl = createLayer({device, canvas: Object.assign(new EventTarget(), {width: 1, height: 1}), context: {}, format: "rgba8unorm", translate: () => ({})})
    assert.equal(gl.constructor.name, "WebGL2RenderingContext"); assert.ok(gl instanceof WebGL2RenderingContext) }
  finally { for (const [k, v] of had) if (v === undefined) delete globalThis[k]; else globalThis[k] = v }
})

test("the quick words for switches and samplers never stand for two different things", () => {
  const FACTORS = [0, 1, 0x300, 0x301, 0x302, 0x303, 0x304, 0x305, 0x306, 0x307, 0x308, 0x8001, 0x8002, 0x8003, 0x8004], EQUATIONS = [0x8006, 0x8007, 0x8008, 0x800a, 0x800b], both = [false, true]
  const all = {blend: both, src: FACTORS, dst: FACTORS, srcAlpha: FACTORS, dstAlpha: FACTORS, equation: EQUATIONS, equationAlpha: EQUATIONS, mask: Array.from({length: 16}, (_, i) => i), depthTest: both, depthMask: both, depthFunc: Array.from({length: 8}, (_, i) => 0x200 + i), cull: both, cullFace: [0x404, 0x405, 0x408], frontFace: [0x900, 0x901], coverage: both}
  // Every switch by itself, on two grounds, gives as many words as it has values. Each has its own bits, so this holds for all of them together.
  for (const ground of [switches(), Object.assign(switches(), Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.at(-1)])))]) for (const [k, values] of Object.entries(all)) { const words = values.map(v => switchWord({...ground, [k]: v})); assert.equal(new Set(words).size, values.length, k); assert.ok(words.every(w => Number.isSafeInteger(w) && w >= 0), k) }
  let seed = 9; const pick = v => v[(seed = seed * 48271 % 0x7fffffff) % v.length], keys = new Map(); for (let i = 0; i < 20000; i++) { const s = Object.assign(switches(), Object.fromEntries(Object.entries(all).map(([k, v]) => [k, pick(v)]))), w = switchWord(s), key = JSON.stringify(s); assert.equal(keys.get(w) ?? key, key); keys.set(w, key) }
  assert.equal(switchWord({...switches(), offset: true, factor: 1.5}), -1, "a shift is any number and gets no word"); assert.ok(switchWord({...switches(), offset: true}) >= 0)
  const looks = {min: [0x2600, 0x2601, 0x2700, 0x2701, 0x2702, 0x2703], mag: [0x2600, 0x2601], s: [0x2901, 0x812f, 0x8370], t: [0x2901, 0x812f, 0x8370], r: [0x2901, 0x812f, 0x8370], anisotropy: [1, 2, 4, 16], smooth: both}, seen = new Map()
  for (const min of looks.min) for (const mag of looks.mag) for (const s of looks.s) for (const t of looks.t) for (const r of looks.r) for (const anisotropy of looks.anisotropy) for (const smooth of both) { const p = {min, mag, s, t, r, anisotropy, smooth}, w = samplerWord(p); assert.ok(!seen.has(w)); seen.set(w, p) }
  assert.throws(() => samplerWord({...looks, min: 0x2601, mag: 0x2601, s: 0xdead, t: 0x2901, r: 0x2901, anisotropy: 1, smooth: true}), /wrap 0xdead/)
})
