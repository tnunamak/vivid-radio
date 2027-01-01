// The part of WebGL 2 that three.js and the sea really use, carried out on WebGPU. Whoever holds the object calls it like a WebGL
// context and need not know. What it cannot do it says at once, by throwing, so the page can go back to WebGL (open.js).
//
// Nothing is drawn when a draw is called. A pass is written down, and handed to the card when it is known how it ends: a picture with four
// samples then becomes one with one sample inside the card, and what is thrown away is never written to memory.
import {MB, createJobs} from "./jobs.js"
import {covered, filled} from "./lift.js"
import {deadline, fault} from "./wait.js"
import {FORMATS, describe, samplerOf, samplerWord, switchKey, switchWord, switches, targetKey, vertexLayout} from "./state.js"

const RING = 1 << 20, SMALL = 1024, HEAVIEST = 24e6, SAMPLER = /^([iu]?)sampler(2D|3D|Cube|2DArray)$/, VIEWS = {"2D": "2d", "3D": "3d", Cube: "cube", "2DArray": "2d-array"}
const KINDS = ["2D", "3D", "Cube", "2DArray"], kindAt = target => target === 0xde1 ? 0 : target === 0x806f ? 1 : target === 0x8513 || target >= 0x8515 && target <= 0x851a ? 2 : target === 0x8c1a ? 3 : cannot("a texture target 0x" + target.toString(16))
const TARGETS = {0xde1: "2D", 0x806f: "3D", 0x8513: "Cube", 0x8c1a: "2DArray"}
const TYPES = {float: 0x1406, vec2: 0x8b50, vec3: 0x8b51, vec4: 0x8b52, int: 0x1404, ivec2: 0x8b53, ivec3: 0x8b54, ivec4: 0x8b55, bool: 0x8b56, bvec2: 0x8b57, bvec3: 0x8b58, bvec4: 0x8b59, mat2: 0x8b5a, mat3: 0x8b5b, mat4: 0x8b5c, uint: 0x1405, uvec2: 0x8dc6, uvec3: 0x8dc7, uvec4: 0x8dc8,
  sampler2D: 0x8b5e, sampler3D: 0x8b5f, samplerCube: 0x8b60, sampler2DArray: 0x8dc1, isampler2D: 0x8dca, usampler2D: 0x8dd2}
const WIDE = {vec2: 2, vec3: 3, vec4: 4, ivec2: 2, ivec3: 3, ivec4: 4, uvec2: 2, uvec3: 3, uvec4: 4, bvec2: 2, bvec3: 3, bvec4: 4}
const cannot = what => { throw fault("call", "webgpu: " + what) }

/**
 * @param {{device: GPUDevice, canvas: HTMLCanvasElement, context: GPUCanvasContext, format: string, family?: string, attributes?: object,
 *   translate: (vertex: string, fragment: string) => object, smooth?: boolean, eager?: boolean, failed?: (why: Error) => void, lost?: (info: object) => void}} given
 * failed(error), lost(info): called when a program cannot be had, or when the device is gone and nobody asked for it.
 * translate: gives a program's parts (lift.js) and `ready`, a promise of {vertex, fragment} in WGSL, or `code` as well if it is there already.
 * patience: so long may a pipeline or a program take that somebody waits for (`most`: with all that comes before it), and so many works may wait. Then it has failed.
 *   ms: on a Pixel 8 Pro the slowest program of the sea stopped WebGL for a third of a second, and Arm's compiler promises 1.1 s for the worst. A minute is fifty times
 *   as long. Nobody loses by it: the picture moves on without the thing.
 *   still: so long may the picture stand because all of it waits, once the visitor has seen one. On that phone the sea needs about eight seconds to come back in WebGL,
 *   so whoever has waited ten has nothing to win by waiting on.
 * jobs: how large a job for the card may be, at first and at the most (jobs.js).
 * note: nothing goes to the card unless note.stands. Work waits for note.stand() (note.js). Things cannot wait, for the page wants them at once: whoever holds the layer asks for
 *   the note before it draws or builds, and what is made without it ends WebGPU.
 * eager: wait for a pipeline instead of leaving the thing out of the picture until it stands. For checks and films.
 */
export function createLayer({device, canvas, context, format, family = "", attributes = {}, translate, failed = () => {}, lost: dropped = () => {}, patience = {ms: 60e3, most: 300e3, still: 10e3, works: 20e3}, jobs: sized = {}, note = {stands: true, stand: async () => {}}, smooth = device.features.has("float32-filterable"), eager = false}) {
  const {queue, limits} = device, jobs = createJobs({device, tooLong: ms => giveUp(`one job kept the card busy for ${ms} ms`, "busy"), silent: ms => giveUp(`the card has finished nothing for ${ms} ms`, "silent"), refused: e => gone({reason: "unknown", message: String(e?.message ?? e)}), freed: () => resume(), ...sized}), U = GPUTextureUsage, B = GPUBufferUsage
  let encoder = null, serial = 1, pass = null, lost = false, nextId = 1, pending = 0, left = false // left: whoever holds the layer is done with it
  const counts = {draws: 0, left: 0, waited: 0, passes: 0, pipelines: 0, submits: 0, binds: 0, ready: 0, programs: 0, read: 0, refused: 0}

  // Whoever draws on after the end gets things that do nothing. The card is asked for nothing any more.
  const nothingMade = {destroy() {}, createView: () => nothingMade, getBindGroupLayout: () => nothingMade}
  const card = Object.fromEntries(["Buffer", "Texture", "Sampler", "ShaderModule", "BindGroup", "BindGroupLayout", "PipelineLayout", "RenderPipeline"].map(k => [k, d => { if (left || lost) return nothingMade; if (!note.stands) throw giveUp("something was made while no note stood", "asleep"); jobs.wrote(); return device["create" + k](d) }]))

  // --- the state as WebGL holds it ------------------------------------------------------------------------------------
  let s = switches(), switched = true, stateId = 0; const stateIds = new Map(), stateWords = new Map(), idOf = (map, key) => { let id = map.get(key); if (id === undefined) map.set(key, id = map.size + 1); return id }
  const set = (k, v) => { if (s[k] !== v) { s[k] = v; switched = true } }
  const units = new Array(1024).fill(null); let unit = 0 // four kinds for each unit, as in KINDS
  let program = null, drawTo = null, readFrom = null, scissorOn = false, view = [0, 0, canvas.width, canvas.height], cut = [0, 0, canvas.width, canvas.height], clearTo = [0, 0, 0, 0], clearDepth = 1, bufferAt = {}, numbers = null, renderbuffer = null
  const unpack = {0xcf5: 4, 0xcf2: 0, 0x806e: 0, 0xcf4: 0, 0xcf3: 0, 0x806d: 0, 0x9240: 0, 0x9241: 0, 0x9243: 0x9244}, constants = new Float32Array(64); for (let i = 3; i < 64; i += 4) constants[i] = 1
  const screen = {screen: true, id: 0, colours: [], depth: null, needsDepth: false}, plainVertices = {held: Array.from({length: 16}, () => ({})), index: null, layouts: new Map()}; let vertices = plainVertices

  // --- uniform values: each draw reads its own copy from one ring, written in one go before the commands leave ------------
  // So do small vertex buffers that are written again and again (the places of a few dozen copies): thirty writes a picture cost the page more than all their numbers.
  // Such a buffer keeps its numbers here, and a draw puts them into the ring when they are new there or have changed since.
  const ring = new Uint8Array(RING), ringBuffer = card.Buffer({size: RING, usage: B.UNIFORM | B.VERTEX | B.COPY_DST}), inRing = {gpu: ringBuffer}, step = limits.minUniformBufferOffsetAlignment; let ringAt = 0, turned = 0 // turned: how many buffers have moved into the ring

  // --- sending ---------------------------------------------------------------------------------------------------------
  // Everything that reaches the card goes through run(), in the order in which it was called. As a rule it goes at once. When a pass has to be whole and a
  // pipeline of it does not stand yet, that pass waits, and so does all that comes after it, each with the values it was given: writes, copies, passes, deletions
  // and fences. WebGL would hold up the page for so long. Here the page goes on, and sees by its fences that the card is behind. A job also waits while too many are open
  // (`slot`), and everything while the note is not on the disk.
  let held = null, some = false // some: commands stand in the encoder, or will
  let shown = false, halted = null // shown: the visitor has seen a whole picture. halted: the clock of a picture that stands still meanwhile
  const slot = [{get gpu() { return jobs.free }}], flows = () => !held && note.stands && jobs.free, sleeps = () => note.asleep
  const run = (work, needs = null) => {
    if (left || lost) return; if (!held && note.stands && !needs?.some(x => !x.gpu)) return work()
    if (!note.stands) wakes()
    if (!held) { held = []; if (shown && patience.still) halted = deadline(patience.still, () => giveUp("the picture stood still for too long"), {sleeps}) } held.push({work, needs}); if (held.length > patience.works) giveUp("too much waits for a pipeline") }
  let resuming = false, waking = false
  const wakes = () => { if (waking) return; waking = true; const then = () => { waking = false; if (note.stands) resume() }; note.stand().then(then, then) } // who keeps the note tells of a failure
  function resume() { if (!held || resuming) return; if (!note.stands) return wakes(); resuming = true; const all = held; let i = 0; try { while (i < all.length && !all[i].needs?.some(x => !x.gpu)) all[i++].work() } finally { resuming = false; if (held) held = i < all.length ? all.slice(i) : null; if (!held) moves(); else if (i) halted?.again() } }
  const moves = () => { halted?.stop(); halted = null }
  // Whatever somebody waits for has its own clock: a pipeline that a drawing asked for, whether the drawing waits or was left out, and a program of which the page
  // heard that it is not ready, for then it draws nothing of it and asks again. A thing must not be missing for good. Programs are read one by one and pipelines go
  // to the card in turn (`turn`, none yet: Infinity), so the clock begins anew when something before it in the line has come. What comes behind it does not count.
  // Of a thing that has no place in the line yet nobody knows what is before it: all that comes counts, but not for ever (`most`).
  const wanted = new Set(); let turns = 0
  const want = x => { if (x.gpu || x.clock || eager || left || lost) return; x.clock = deadline(patience.ms, () => giveUp("a program or pipeline never came"), {most: patience.most, sleeps}); wanted.add(x) }
  const came = x => { x.clock?.stop(); x.clock = null; wanted.delete(x) }, moved = turn => { for (const x of wanted) if (x.turn > turn) x.clock.again() }
  const forget = () => { held = null; moves(); jobs.stop(); some = false; ringAt = load = 0; for (const x of wanted) came(x); encoder = pass = frame = torn = null }, giveUp = (why, kind = "slow") => { const e = fault(kind, "webgpu: " + why); if (left || lost) return e; left = true; forget(); failures.push(e.message); failed(e); return e }
  const commands = () => encoder ??= device.createCommandEncoder(), record = (work, needs) => { some = true; run(work, needs) }
  // With a card of which nothing is known, one upload or copy that is larger than a whole job may be is never sent. The largest of the sea on a phone holds 4 MB.
  const tooLarge = bytes => jobs.alone && bytes > jobs.load * MB && !!giveUp(`${Math.ceil(bytes / MB)} MB in one go`, "heavy")
  const store = (to, at, bytes, from, many) => { if (left || lost || tooLarge(many)) return; if (!flows()) { const own = bytes.slice(from, from + many); puts(many, () => queue.writeBuffer(to, at, own)) } else { jobs.wrote(many); queue.writeBuffer(to, at, bytes, from, many) } }
  const place = () => opened && !jobs.alone ? null : slot, puts = (bytes, work) => tooLarge(bytes) || run(() => { jobs.wrote(bytes); work() }, place()) // what is written waits for its place like a job
  const drop = thing => run(() => thing.destroy())
  // A job for the card. The system resets a card that is busy with one of them for too long, so none gets longer than jobs.js allows, whatever the scene does. Every
  // pass, drawing and copy counts one, and every 1024 copies of a thing that is drawn many times, or points, and so does every 65536 vertices.
  // A copy counts one more for every megabyte. The largest job of an ordinary picture comes to 432.
  let load = 0, used = [], cause = null // used: the programs in it. cause: which limit ends it (jobs.js)
  function send() {
    if (left || lost) { forget(); return } closePass(); if (left) return; const job = {load, programs: used.map(p => [p.limit, p.many]), full: cause}; cause = null; used = []; if (!some) { load = 0; if (ringAt) { ringAt = 0; serial++ } return } // values that no command reads are forgotten
    if (ringAt) store(ringBuffer, 0, ring, 0, ringAt)
    run(() => { if (encoder) { queue.submit([encoder.finish()]); jobs.sent(job) } encoder = null; screen.view = null }, place()); if (frame) opened = true // none when its only pass was for a canvas of another size
    some = false; ringAt = 0; serial++; load = 0; counts.submits++
  }
  const room = n => { if (load && load + n > jobs.load) { cause = "load"; send() } load += n } // for what comes next. Between two passes a job may end anywhere
  const apart = () => { if (jobs.alone && load) { cause = "load"; send() } } // before a pass: with a card of which nothing is known it gets a job to itself
  // The layer itself has to end a pass in the middle: its job is full, or something is about to be made or changed. When the drawing goes on in the
  // same picture, the second half is no pass of its own: whether things may be missing in it was settled with the first (closePass).
  let torn = null
  function tear(work = send) {
    const p = pass, laid = p && [...p.goes?.laid ?? [], ...p.draws.filter(d => d.mask === 0).map(shapeOf)]; work()
    if (p) torn = p.again === undefined ? p.goes : {f: p.f, outline: p.outline, again: p.again, laid}
  }
  // A picture for the screen is shown whole. If something ends its pass before the picture is over, that part waits here, and all after it, until the picture ends and every
  // pipeline that one of its parts needs is there. Then all of it goes to the card at once, in as many jobs as it takes. The canvas is another one in the next picture.
  // The canvas lends its memory for one turn of the page only. So the first part for the screen is written down when a job may leave, and the others follow at once, however many are open (`opened`).
  // With a card of which nothing is known no job may pass the queue. There a picture that needs a second one for the screen ends WebGPU. The sea's own needs one.
  let frame = null, ending = false, opened = false
  const framing = () => frame ??= {ended: ending, needs: [], get gpu() { return this.ended && !this.needs.some(x => !x.gpu) }}
  function submit() { // here a picture ends
    ending = true; if (frame) frame.ended = true; try { send() } finally { ending = opened = false } torn = null
    if (frame) { frame = null; picture++; resume() }
  }
  // Whoever draws on the screen and says nothing more: the picture ends with the page's turn, as in WebGL. So no part of it waits for a call that never comes.
  let ends = false
  const endsLater = () => { if (!ends) { ends = true; queueMicrotask(() => { ends = false; if (frame || pass?.f.screen) submit() }) } }
  /** Draws one picture until nothing is missing in it. What waits is drawn once: another picture of the same behind it would only pile up, and a card that gets
   * dozens in one go can lose the device. So it is drawn again only when things were left out, some of them have come, and the card is done with the last one. */
  async function whole(draw, goes = () => true) {
    const rest = () => new Promise(done => setTimeout(done, 20)), on = () => goes() && !lost && !left
    while (on()) {
      await note.stand(); if (!on()) break; const was = counts.left; draw(); submit(); while (held && on()) await rest(); if (!on()) break; if (counts.left === was) { shown = true; return true }
      let idle = false; const had = counts.ready, done = () => { idle = true }; jobs.answer().then(done, done)
      do await rest(); while (on() && (!idle || pending && counts.ready === had))
    }
    return false
  }
  // A write to memory happens before every command that has not left yet, so what those commands use must leave first.
  const copy = (from, to, w, h, d = 1, each = 4) => { const bytes = w * h * d * each; if (tooLarge(bytes)) return; room(1 + Math.floor(bytes / MB)); record(() => commands().copyTextureToTexture(from, to, [w, h, d])) }
  const settle = thing => { if (thing.used === serial) tear() }
  // A mark that a page sets behind a picture never says "done" for work that was thrown away: the card is lost then, and with it every mark, as in WebGL.
  const gone = info => { if (lost) return; lost = true; forget(); if (left) return; dropped(info); canvas.dispatchEvent(new Event("webglcontextlost", {cancelable: true})) }
  device.lost.then(gone)

  // --- textures --------------------------------------------------------------------------------------------------------
  const samplers = new Map(), samplerFor = p => { const k = samplerWord(p); let x = samplers.get(k); if (!x) samplers.set(k, x = card.Sampler(samplerOf(p, p.smooth))); return x }
  const newTexture = () => ({id: nextId++, gpu: null, kind: null, format: null, w: 0, h: 0, d: 1, levels: 0, usage: 0, used: 0, views: new Map(), look: {min: 0x2702, mag: 0x2601, s: 0x2901, t: 0x2901, r: 0x2901, anisotropy: 1, smooth: true}, sampler: null, whole: null, top: 1000}) // top: the smallest size that is made and read, in steps down from the first
  const bound = target => units[unit + kindAt(target)] ?? cannot("no texture is bound")
  const sizes = t => Math.floor(Math.log2(Math.max(t.w, t.h, t.kind === "3D" ? t.d : 1))) + 1
  let made = 0 // counts whatever gets another size, format or memory
  function allocate(t, levels, usage) { // also again, larger or for more uses, with what it held
    made++; const was = t.gpu, had = t.levels; t.levels = levels; t.usage = usage | U.TEXTURE_BINDING | U.COPY_DST | U.COPY_SRC
    t.gpu = card.Texture({size: [t.w, t.h, t.d], dimension: t.kind === "3D" ? "3d" : "2d", mipLevelCount: levels, sampleCount: t.samples ?? 1, format: t.format.name, usage: t.samples > 1 ? U.RENDER_ATTACHMENT | U.TEXTURE_BINDING : t.usage})
    t.views.clear(); t.whole = null
    if (was) { const to = t.gpu; tear(() => { closePass(); for (let l = 0; l < Math.min(had, levels); l++) copy({texture: was, mipLevel: l}, {texture: to, mipLevel: l}, Math.max(1, t.w >> l), Math.max(1, t.h >> l), t.kind === "3D" ? Math.max(1, t.d >> l) : t.d, t.format.bytes); send() }); drop(was) }
  }
  function shape(t, kind, name, w, h, d, levels) { // a texture gets its size
    const f = FORMATS[name] ?? cannot("the picture format 0x" + name.toString(16)); if (t.gpu) { settle(t); drop(t.gpu); t.gpu = null }
    t.kind = kind; t.format = f; t.w = w; t.h = h; t.d = d; t.look.smooth = !f.depth && (smooth || !/32float/.test(f.name)); t.sampler = null; allocate(t, levels, levels > 1 || f.depth ? U.RENDER_ATTACHMENT : 0)
  }
  const usable = (t, usage, levels) => { if ((t.usage & usage) !== usage || t.levels < levels) allocate(t, Math.max(t.levels, levels), t.usage | usage) }
  const viewOf = (t, level, layer) => { const k = level * 64 + layer; let v = t.views.get(k); if (!v) t.views.set(k, v = t.gpu.createView({dimension: "2d", baseMipLevel: level, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1})); return v }
  const wholeView = t => t.whole ??= t.gpu.createView({dimension: VIEWS[t.kind], mipLevelCount: Math.min(t.levels, t.top + 1), ...(t.format.depth && {aspect: "depth-only"})})
  const blanks = {}, blank = kind => blanks[kind] ??= (() => { const t = newTexture(); shape(t, kind, 0x8058, 1, 1, kind === "Cube" ? 6 : 1, 1); puts(4 * t.d, () => { for (let i = 0; i < t.d; i++) queue.writeTexture({texture: t.gpu, origin: [0, 0, i]}, new Uint8Array([0, 0, 0, 255]), {bytesPerRow: 4}, [1, 1, 1]) }); return t })()
  const still = (image, w, h) => { const c = new OffscreenCanvas(w, h); c.getContext("2d").drawImage(image, 0, 0); return c } // the page may paint over it, or close it, before its turn comes
  function fill(t, level, x, y, z, w, h, d, type, data, from = 0) {
    if (data == null || !w || !h || !d) return; settle(t)
    if (!ArrayBuffer.isView(data)) { usable(t, U.RENDER_ATTACHMENT, level + 1); if (!flows()) data = still(data, w, h); const to = t.gpu, flipY = !!unpack[0x9240], premultipliedAlpha = !!unpack[0x9241]; puts(4 * w * h, () => queue.copyExternalImageToTexture({source: data, flipY}, {texture: to, mipLevel: level, origin: [x, y, z], premultipliedAlpha}, [w, h])); return }
    if (unpack[0x9241]) cannot("numbers that are to be multiplied by their alpha")
    const {bytes, type: own} = t.format; if (type !== own) cannot(`numbers of type 0x${type.toString(16)} for ${t.format.name}`)
    const align = unpack[0xcf5], long = Math.ceil((unpack[0xcf2] || w) * bytes / align) * align, high = unpack[0x806e] || h, start = from * data.BYTES_PER_ELEMENT + unpack[0xcf4] * bytes + (unpack[0xcf3] + unpack[0x806d] * high) * long
    let all = new Uint8Array(data.buffer, data.byteOffset + start, Math.min(data.byteLength - start, long * high * d))
    if (unpack[0x9240]) { const turned = new Uint8Array(long * high * d); for (let k = 0; k < d; k++) for (let r = 0; r < h; r++) turned.set(all.subarray((k * high + r) * long, (k * high + r) * long + w * bytes), (k * high + h - 1 - r) * long); all = turned }
    const to = t.gpu; if (!flows() && all.buffer === data.buffer) all = all.slice(); puts(all.byteLength, () => queue.writeTexture({texture: to, mipLevel: level, origin: [x, y, z]}, all, {bytesPerRow: long, rowsPerImage: high}, [w, h, d]))
  }

  // --- small passes of our own: smaller sizes, one depth from four, clearing a part -----------------------------------------
  const own = new Map(), CORNER = "@vertex fn v(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,D,1.);}"
  function ownPipeline(key, code, target, more) { let p = own.get(key); if (!p) { const module = card.ShaderModule({code: code()}); own.set(key, p = {gpu: card.RenderPipeline({layout: "auto", vertex: {module}, fragment: {module, targets: target}, ...more})}) } return p }
  // They count like any program. lesser: a further step of the same chain of sizes. All of these together cost a third of the first one.
  function small(o, group, colour, depth, lesser = false) {
    const p = o.gpu; counts.passes++; apart(); room(2); o.limit ??= jobs.program(); if (o.sentWith !== serial) joins(o)
    if (!lesser && o.times >= o.limit.now) { cause = o.limit; send(); load = 2; joins(o) } if (!lesser || !o.times) o.times++; o.many = o.times; record(() => { const e = commands().beginRenderPass({colorAttachments: colour ? [{view: colour, loadOp: "clear", storeOp: "store"}] : [], ...(depth && {depthStencilAttachment: {view: depth, depthLoadOp: "clear", depthClearValue: 1, depthStoreOp: "store"}})}); e.setPipeline(p); e.setBindGroup(0, group); e.draw(3); e.end() }) }
  function shrink(t) {
    if (t.format.depth) cannot("smaller sizes of a depth"); usable(t, U.RENDER_ATTACHMENT, sizes(t)); tear(closePass)
    if (t.kind === "3D") cannot("smaller sizes of a room")
    const exact = /32float/.test(t.format.name) && !smooth
    const p = ownPipeline("shrink" + t.format.name, () => CORNER.replace("D", "0.") + (exact ? "@group(0)@binding(0) var a:texture_2d<f32>;@fragment fn f(@builtin(position) p:vec4f)->@location(0) vec4f{let m=vec2i(textureDimensions(a))-1;let q=vec2i(p.xy)*2;return .25*(textureLoad(a,min(q,m),0)+textureLoad(a,min(q+vec2i(1,0),m),0)+textureLoad(a,min(q+vec2i(0,1),m),0)+textureLoad(a,min(q+1,m),0));}"
      : "@group(0)@binding(0) var a:texture_2d<f32>;@group(0)@binding(1) var s:sampler;@fragment fn f(@builtin(position) p:vec4f)->@location(0) vec4f{let n=vec2f(max(textureDimensions(a)/2u,vec2u(1u)));return textureSampleLevel(a,s,p.xy/n,0.);}"), [{format: t.format.name}])
    const sampler = exact ? null : samplerFor({min: 0x2601, mag: 0x2601, s: 0x812f, t: 0x812f, r: 0x812f, anisotropy: 1, smooth: true})
    t.steps ??= new Map(); if (t.steps.of !== t.gpu) { t.steps = new Map(); t.steps.of = t.gpu }
    for (let layer = 0; layer < t.d; layer++) for (let l = 1; l < t.levels && l <= t.top; l++) {
      const k = l * 64 + layer; let g = t.steps.get(k); if (!g) t.steps.set(k, g = card.BindGroup({layout: p.gpu.getBindGroupLayout(0), entries: [{binding: 0, resource: viewOf(t, l - 1, layer)}, ...(sampler ? [{binding: 1, resource: sampler}] : [])]}))
      small(p, g, viewOf(t, l, layer), null, l > 1)
    }
    t.used = serial
  }
  function convert(a, b) { // WebGL copies between two kinds of numbers. Here that is a drawing
    usable(b.t, U.RENDER_ATTACHMENT, b.level + 1); const p = ownPipeline("convert" + b.t.format.name, () => CORNER.replace("D", "0.") + "@group(0)@binding(0) var a:texture_2d<f32>;@fragment fn f(@builtin(position) p:vec4f)->@location(0) vec4f{return textureLoad(a,vec2i(p.xy),0);}", [{format: b.t.format.name}])
    const g = card.BindGroup({layout: p.gpu.getBindGroupLayout(0), entries: [{binding: 0, resource: viewOf(a.t, a.level, a.layer)}]}); small(p, g, viewOf(b.t, b.level, b.layer)); a.t.used = b.t.used = serial
  }
  function oneDepth(from, to) { // the depth of the first of the four samples, as WebGL's own copy takes it
    const p = ownPipeline("depth" + to.format.name, () => CORNER.replace("D", "0.") + "@group(0)@binding(0) var a:texture_depth_multisampled_2d;@fragment fn f(@builtin(position) p:vec4f)->@builtin(frag_depth) f32{return textureLoad(a,vec2i(p.xy),0);}", [], {depthStencil: {format: to.format.name, depthCompare: "always", depthWriteEnabled: true}})
    if (from.oneOf !== from.gpu) { from.oneOf = from.gpu; from.one = card.BindGroup({layout: p.gpu.getBindGroupLayout(0), entries: [{binding: 0, resource: from.gpu.createView({aspect: "depth-only"})}]}) }
    small(p, from.one, null, viewOf(to, 0, 0)); from.used = to.used = serial
  }

  // --- what is drawn into ------------------------------------------------------------------------------------------------
  const outlines = new Map()
  /** The framebuffer as WebGPU sees it: views, sizes and the word that pipelines are chosen by. */
  function standing(f) {
    if (f === screen) { const w = canvas.width, h = canvas.height
      if (f.w !== w || f.h !== h) { if (f.depth) { settle(f.depth.t); drop(f.depth.t.gpu) } f.w = w; f.h = h; f.depth = null; f.outline = null }
      if (f.needsDepth && !f.depth) { const t = newTexture(); shape(t, "2D", 0x81a6, w, h, 1, 1); f.depth = {t, level: 0, layer: 0}; f.outline = null }
      return f.outline ??= outlineOf([format], f.depth && "depth24plus", 1, true) }
    if (f.outline && f.seen === made) return f.outline
    const parts = f.colours.filter((c, i) => c && f.draws[i] !== 0); if (f.depth) parts.push(f.depth)
    if (!parts.length) cannot("a framebuffer without a picture")
    for (const a of parts) if (!(a.t.usage & U.RENDER_ATTACHMENT) || a.t.levels <= a.level) { usable(a.t, U.RENDER_ATTACHMENT, a.level + 1) }
    const a = parts[0]; f.w = Math.max(1, a.t.w >> a.level); f.h = Math.max(1, a.t.h >> a.level)
    // three.js leaves a depth at its old size when somebody read it between the change of the size and the next drawing. WebGL draws where both are, WebGPU
    // refuses. So the depth gets the size that was meant. What it held was of another size and is of no use.
    const d = f.depth?.t; if (d && d !== a.t && (d.w !== f.w || d.h !== f.h)) { settle(d); drop(d.gpu); d.gpu = null; d.w = f.w; d.h = f.h; allocate(d, d.levels, d.usage) }
    f.seen = made
    return f.outline = outlineOf(f.colours.filter((c, i) => c && f.draws[i] !== 0).map(c => c.t.format.name), f.depth?.t.format.name ?? null, a.t.samples ?? 1, false)
  }
  function outlineOf(colours, depth, samples, upright) { const o = {colours, depth, samples, upright}, k = targetKey(o); let r = outlines.get(k); if (!r) outlines.set(k, r = {...o, id: outlines.size + 1, shown: colours.length > 0 && !colours.some(f => /32/.test(f))}); return r }
  const same = (a, b) => a === b || !a.screen && !b.screen && a.depth?.t === b.depth?.t && a.colours.length === b.colours.length && a.colours.every((c, i) => c?.t === b.colours[i]?.t && c?.level === b.colours[i]?.level && c?.layer === b.colours[i]?.layer)

  let passes = 0
  function openPass() {
    const f = drawTo ?? screen, outline = standing(f)
    if (pass && pass.f === f && pass.outline === outline && !pass.sealed) return pass
    closePass(); apart(); room(1); const goes = torn?.f === f && torn.outline === outline ? torn : null, list = f.screen ? [null] : f.colours.filter((c, i) => c && f.draws[i] !== 0)
    pass = {f, outline, w: f.w, h: f.h, colours: list.map(c => ({c, view: c && viewOf(c.t, c.level, c.layer), clear: null, store: true, into: null})), depth: f.depth && {c: f.depth, view: viewOf(f.depth.t, f.depth.level, f.depth.layer), clear: null, store: true}, draws: [], sealed: false, number: ++passes, goes, again: undefined}; torn = null; if (f.screen) endsLater()
    for (const p of [...list, f.depth]) if (p?.t) p.t.used = serial
    return pass
  }
  const NONE = []
  function closePass() {
    const p = pass; if (!p) return; pass = null
    if (!p.draws.length && !p.colours.some(c => c.clear || c.into) && p.depth?.clear == null) return
    // What cannot be drawn yet is left out only where the next picture brings it. Everywhere else the pass waits, and all after it.
    if (p.goes && (p.colours.some(c => c.clear) || p.depth && p.depth.clear !== null)) p.goes = null // it begins anew
    const again = p.again = p.goes ? p.goes.again : comesAgain(p), late = p.draws.some(d => !d.pipeline.gpu) ? p.draws.filter(d => !d.pipeline.gpu) : NONE; if (eager) for (const d of late) d.pipeline.now()
    const waits = !eager && late.length && !(again && late.length < p.draws.length && late.every(d => alone(d, p))); if (waits) counts.waited += late.length; else if (!eager) counts.left += late.length
    let needs = waits ? late.map(d => d.pipeline) : null; if (p.f.screen) { if (opened && jobs.alone) return void giveUp("a picture for the screen in more than one job", "heavy"); framing().needs.push(...needs ?? []); needs = [frame, ...place() ?? []] }
    if (!flows() || needs?.some(x => !x.gpu)) for (const d of p.draws) { d.places = d.places.map(q => ({buffer: {gpu: q.buffer.gpu}, offset: q.offset, size: q.size})); d.index &&= {gpu: d.index.gpu} } // the memory as it is now
    record(() => encode(p), needs); if (p.then) p.then()
  }
  const NO_TINT = [0, 0, 0, 0]; let tint = NO_TINT // the blend colour; a pass begins with none
  const offsets = new Uint32Array(1), full = (v, p) => v[0] === 0 && v[1] === 0 && v[2] === p.w && v[3] === p.h
  function encode(p) {
    if (p.f.screen) { const now = context.getCurrentTexture(); if (p.w !== (now.width ?? p.w) || p.h !== (now.height ?? p.h)) return; p.colours[0].view = screen.view ??= now.createView() } // it waited, and the canvas has another size meanwhile
    const e = commands().beginRenderPass({
      colorAttachments: p.colours.map(c => ({view: c.view, loadOp: c.clear ? "clear" : "load", clearValue: c.clear ?? undefined, storeOp: c.store ? "store" : "discard", ...(c.into && {resolveTarget: c.into})})),
      ...(p.depth && {depthStencilAttachment: {view: p.depth.view, depthLoadOp: p.depth.clear === null ? "load" : "clear", depthClearValue: p.depth.clear ?? 1, depthStoreOp: p.depth.store ? "store" : "discard"}})}); counts.passes++
    let pipe = null, group = null, offset = -1, places = null, index = null, wide = "", port = null, area = null, tint = NO_TINT, whole = true // whole: the pass begins with all of its target in view
    for (const d of p.draws) {
      const ready = d.pipeline.gpu; if (!ready) continue
      if (ready !== pipe) e.setPipeline(pipe = ready)
      if (d.group !== group || d.offset !== offset) { offsets[0] = offset = d.offset; e.setBindGroup(0, group = d.group, offsets, 0, 1); counts.binds++ }
      if (d.places !== places) { for (let i = 0; i < d.places.length; i++) { const q = d.places[i], o = places?.[i]; if (!o || o.buffer !== q.buffer || o.offset !== q.offset || o.gpu !== q.gpu) e.setVertexBuffer(i, q.buffer.gpu, q.offset, q.size) } places = d.places }
      if (d.port !== port || d.area !== area) { const v = port = d.port, a = area = d.area; if (!whole || !full(v, p) || !full(a, p)) { whole = false; e.setViewport(v[0], v[1], v[2], v[3], 0, 1); e.setScissorRect(a[0], a[1], a[2], a[3]) } }
      if (d.tint && d.tint !== tint) e.setBlendConstant(tint = d.tint)
      if (d.index) { if (d.index.gpu !== index || d.wide !== wide) e.setIndexBuffer(index = d.index.gpu, wide = d.wide); e.drawIndexed(d.count, d.copies, d.first) } else e.draw(d.count, d.copies, d.first)
      counts.draws++
    }
    e.end()
  }

  // Which passes are drawn again in every picture: those that begin with empty targets, each of them the same and begun so in the last three pictures too. A thing
  // that is missing there comes with the next one, and nobody keeps what was drawn without it. A target that is drawn once, now and then, or on top of what it held
  // gets all of it at once. So does one that holds numbers and no picture: a depth, or a shadow, in which a gap would light up
  // everything behind it. A shadow is known by its smaller copies, whatever its format: phones without smooth 32-bit numbers keep it in 16.
  let picture = 0; const steady = new Map()
  function comesAgain(p) {
    if (!p.outline.shown || p.colours.some(c => !c.clear || c.c?.t.levels > 1) || p.depth && p.depth.clear === null) return false
    if (p.f.screen) return run3(steady, 0, p.w * 65536 + p.h); let all = p.depth && !run3(p.depth.c.t.steady ??= new Map(), p.depth.c.level * 64 + p.depth.c.layer, p.depth.c.t.gpu) ? false : true
    for (const {c} of p.colours) if (!run3(c.t.steady ??= new Map(), c.level * 64 + c.layer, c.t.gpu)) all = false; return all
  }
  function run3(of, k, now) { let h = of.get(k); if (!h) of.set(k, h = {at: -9, run: 0, now}); if (h.now !== now) { h.now = now; h.run = 0; h.at = -9 } if (h.at !== picture) { h.run = h.at === picture - 1 ? h.run + 1 : 0; h.at = picture } return h.run > 2 }
  // What is laid down as depth alone and then drawn in colour comes as a pair or not at all: one half would leave a hole.
  const shapeOf = d => d.places[0]?.of ?? d.places[0]?.buffer, alone = (d, p) => d.mask !== 0 && !p.goes?.laid.includes(shapeOf(d)) && !p.draws.some(o => o.mask === 0 && shapeOf(o) === shapeOf(d))
  const within = (v, w, h, upright) => { const x = Math.min(w, Math.max(0, v[0])), y0 = upright ? h - v[1] - v[3] : v[1], y = Math.min(h, Math.max(0, y0)); return [x, y, Math.max(0, Math.min(w, v[0] + v[2]) - x), Math.max(0, Math.min(h, y0 + v[3]) - y)] }
  // The same numbers again and again: one list for each picture size, so that a pass sees at once that nothing changed.
  let portOf = null, areaOf = null
  const where = p => {
    if (!portOf || portOf.w !== p.w || portOf.h !== p.h || portOf.up !== p.outline.upright) { portOf = [view[0], p.outline.upright ? p.h - view[1] - view[3] : view[1], view[2], view[3]]; portOf.w = p.w; portOf.h = p.h; portOf.up = p.outline.upright; areaOf = null }
    if (!areaOf) { const v = within(view, p.w, p.h, p.outline.upright), c = scissorOn ? within(cut, p.w, p.h, p.outline.upright) : [0, 0, p.w, p.h]; const x = Math.max(v[0], c[0]), y = Math.max(v[1], c[1]); areaOf = [x, y, Math.max(0, Math.min(v[0] + v[2], c[0] + c[2]) - x), Math.max(0, Math.min(v[1] + v[3], c[1] + c[3]) - y)] }
  }

  // --- programs ----------------------------------------------------------------------------------------------------------
  const layouts = new Map(); let blockAt = null
  function partsOf(p) { // what the text says about itself. Known at once, long before the card has the program
    if (p.parts) return p.parts; const x = p.parts = p.job.parts; p.bytes = new Uint8Array(x.bytes); p.f = new Float32Array(p.bytes.buffer); p.i = new Int32Array(p.bytes.buffer)
    p.units = new Int32Array(x.samplers.length); p.kinds = x.samplers.map(a => KINDS.indexOf(a.type.match(SAMPLER)[2])); p.looks = []; p.wanted = []; p.touched = true; p.offset = -1; p.serial = 0
    // The numbers that the caller asked for stand. The rest take what is free.
    const long = a => a.type === "mat4" ? 4 : a.type === "mat3" ? 3 : 1, taken = new Set(), names = p.numbers; p.numbers = new Map()
    const seat = (a, from) => { p.numbers.set(a.name, from); for (let i = 0; i < long(a); i++) { taken.add(from + i); p.wanted.push({at: a.at + i, from: from + i}) } }
    for (const a of x.attributes) if (names.has(a.name)) seat(a, names.get(a.name))
    for (const a of x.attributes) if (!names.has(a.name)) { let n = 0; while (Array.from({length: long(a)}, (_, i) => n + i).some(i => taken.has(i))) n++; seat(a, n) }
    if (x.points) p.wanted.points = true
    return x
  }
  const layoutFor = (p, exact) => { // `exact`: a bit for each texture that may only be read dot by dot
    const k = exact + ":" + p.parts.samplers.map(s => s.type + s.vertex + s.fragment).join() + p.parts.blocks.map(b => "b" + b.vertex + b.fragment); let l = layouts.get(k)
    if (!l) { const group = card.BindGroupLayout({entries: [{binding: 0, visibility: 3, buffer: {type: "uniform", hasDynamicOffset: true}}, ...p.parts.samplers.flatMap((s, i) => { const [, sign, dim] = s.type.match(SAMPLER), only = exact & 1 << i, visibility = (s.vertex ? 1 : 0) | (s.fragment ? 2 : 0)
      return [{binding: s.texture, visibility, texture: {viewDimension: VIEWS[dim], sampleType: sign ? sign === "i" ? "sint" : "uint" : only ? "unfilterable-float" : "float"}}, {binding: s.sampler, visibility, sampler: {type: only || sign ? "non-filtering" : "filtering"}}] }), ...p.parts.blocks.map(b => ({binding: b.binding, visibility: (b.vertex ? 1 : 0) | (b.fragment ? 2 : 0), buffer: {type: "uniform", minBindingSize: b.bytes}}))]}); layouts.set(k, l = {group, pipeline: card.PipelineLayout({bindGroupLayouts: [group]})}) }
    return l }
  const layoutIds = new Map(), failures = []
  function broken(p, kind, e) { if (lost || left) return; p.failed = String(e?.message ?? e); failures.push(p.failed); failed(e?.kind ? e : fault(kind, p.failed)) }
  const built = p => { p.building--; pending--; if (!p.building) came(p) }
  /** The pipeline of one combination: at hand, on its way, or begun now. Until it stands `gpu` is null and what wants it is left out. */
  function pipelineOf(p, state, outline, id, layout, exact, mode, early = false) {
    const k = `${id}.${outline.id}.${layout.id}.${exact}.${mode}`; let x = p.pipelines.get(k); if (x) return [k, x]
    p.pipelines.set(k, x = {gpu: null, turn: Infinity}); counts.pipelines++; p.building++; pending++
    const plan = code => describe(state, outline, layout.buffers, mode, code(state.coverage && outline.samples > 1, layout.fixed), layoutFor(p, exact).pipeline)
    x.now = () => { if (!x.gpu && p.code && !lost) x.gpu = card.RenderPipeline(plan(p.code)) }
    const make = async code => { if (lost || left) return; x.turn = p.turn = ++turns; x.clock?.again(); p.clock?.again(); const gpu = await jobs.build(async () => { await note.stand(); return left || lost ? null : device.createRenderPipelineAsync(plan(code)) }); if (!gpu) return; x.gpu ??= gpu; counts.ready++; moved(x.turn); resume() }
    const done = () => { came(x); built(p) }, bad = e => { done(); broken(p, e?.reason === "internal" ? "internal" : "pipeline", e) } // internal: the driver had no memory or no luck, and the text is not to blame
    if (eager && !early && p.code) { try { x.now(); done() } catch (e) { bad(e) } } else p.standing.then(make).then(done, bad)
    return [k, x, true]
  }
  function pipelineFor(p, exact, layout, mode, outline) {
    if (switched) { switched = false; const word = switchWord(s), id = word < 0 ? undefined : stateWords.get(word); if (id === undefined) { stateId = idOf(stateIds, switchKey(s)); if (word >= 0) stateWords.set(word, stateId) } else stateId = id }
    for (const c of p.recent) if (c.state === stateId && c.outline === outline && c.layout === layout.id && c.exact === exact && c.mode === mode) return c.x
    const state = {...s}, [, x, fresh] = pipelineOf(p, state, outline, stateId, layout, exact, mode); want(x); if (fresh) p.job.learn?.({state, outline: {colours: outline.colours, depth: outline.depth, samples: outline.samples, upright: outline.upright}, layout: {key: layout.key, buffers: layout.buffers, fixed: layout.fixed}, exact, mode})
    if (p.recent.length > 7) p.recent.length = 0; p.recent.push({state: stateId, outline, layout: layout.id, exact, mode, x}); return x
  }
  const expect = (p, states) => { partsOf(p); for (const x of states ?? []) pipelineOf(p, x.state, outlineOf(x.outline.upright ? [format] : x.outline.colours, x.outline.depth, x.outline.samples, x.outline.upright), idOf(stateIds, switchKey(x.state)), {...x.layout, id: idOf(layoutIds, x.layout.key)}, x.exact, x.mode, true) }

  const seen = (p, i) => { const t = units[p.units[i] * 4 + p.kinds[i]]; return t !== null && t !== undefined && t.gpu !== null ? t : blank(KINDS[p.kinds[i]]) }
  function groupFor(p) {
    const {kinds, looks: now} = p, many = kinds.length; let exact = 0, changed = !p.group
    for (let i = 0; i < many; i++) {
      const t = seen(p, i)
      const v = t.whole ?? wholeView(t), q = t.sampler ??= samplerFor(t.look); t.used = serial
      if (!t.look.smooth) exact |= 1 << i
      if (now[i * 2] !== v || now[i * 2 + 1] !== q) { now[i * 2] = v; now[i * 2 + 1] = q; changed = true }
    }
    const shared = p.parts.blocks.length ? blockAt ?? cannot("a block of values without a buffer") : null // every block is read from place 0, as in WebGL when nobody says otherwise
    if (shared) { shared.used = serial; const k = many * 2; if (now[k] !== shared.gpu) { now[k] = shared.gpu; changed = true } }
    if (changed) { // the same few sets come back in every picture
      let g; for (const x of p.groups) { let i = 0; while (i < now.length && x.of[i] === now[i]) i++; if (i === now.length) { g = x; break } }
      if (!g) { if (p.groups.length > 63) p.groups.length = 0; p.groups.push(g = grouped(p, exact, [...now], kinds.map((_, i) => seen(p, i)))) }
      p.group = g }
    return p.group
  }

  function grouped(p, exact, now, from) {
    const g = card.BindGroup({layout: layoutFor(p, exact).group, entries: [{binding: 0, resource: {buffer: ringBuffer, size: p.parts.bytes}}, ...p.parts.samplers.flatMap((s, i) => [{binding: s.texture, resource: now[i * 2]}, {binding: s.sampler, resource: now[i * 2 + 1]}]), ...p.parts.blocks.map(b => ({binding: b.binding, resource: {buffer: now[p.parts.samplers.length * 2], size: b.bytes}}))]})
    return Object.assign(g, {exact, of: now, reads: new Set(from)}) }

  function placesOf(layout) { // where the vertex numbers lie for this draw
    let live = false, moved = false
    for (const {buffer: b} of layout.places) { if (!b.stream) { b.used = serial; continue } live = true
      if (b.placed !== serial || b.fresh) { ring.set(b.shadow, ringAt); b.at = ringAt; b.placed = serial; b.fresh = false; ringAt = Math.ceil((ringAt + b.shadow.length) / step) * step } }
    if (live) { const now = layout.now; for (let i = 0; !moved && i < layout.places.length; i++) { const b = layout.places[i].buffer; moved = !now || (b.stream ? now[i].base !== b.at || now[i].buffer !== inRing : now[i] !== layout.places[i]) }
      if (moved) layout.now = layout.places.map(q => q.buffer.stream ? {buffer: inRing, offset: q.buffer.at + q.offset, size: q.buffer.size - q.offset, base: q.buffer.at, of: q.buffer} : q) } else layout.now = layout.places
    layout.live = live; layout.used = serial; layout.turned = turned; return layout.now
  }
  // The second line of defence, for a scene that forgets to flush. A program that comes back in pass after pass of one job, or again and again in the same pass, is
  // carving something piece by piece. At first it gets one such pass for a job, or as many drawings as jobs.js says, and at the most eight times as many. Each program earns this for itself (jobs.js).
  const joins = p => { p.sentWith = serial; p.times = p.drawn = p.within = p.many = 0; used.push(p) }
  function charge(p, q, cost) {
    p.limit ??= jobs.program(); if (p.sentWith !== serial) joins(p)
    if (p.within !== q.number) { p.within = q.number; p.times++ }
    const many = Math.max(p.times, Math.ceil(++p.drawn / jobs.drawings)), again = many > p.limit.now
    if (again || load > 1 && load + cost > jobs.load) { cause = again ? p.limit : "load"; tear(); q = openPass(); joins(p); p.times = p.drawn = p.many = 1; p.within = q.number }
    else p.many = many; load += cost; return q
  }
  function draw(mode, count, first, copies, index, wide) {
    const p = program; if (!p) cannot("drawing without a program"); if (!count || !copies) return; partsOf(p)
    if (mode === 0) { if (!p.parts.points || copies > 1 || index) cannot("points of this kind") } else if (mode === 2 || mode === 6) cannot("a kind of drawing: " + mode)
    // A single drawing cannot be cut in two. The largest that the sea makes has 1.2 million vertices, all copies together; one of twenty times as many is a mistake, and
    // is not sent. Nor is one that a job of the present size could not hold for itself alone: its cost and one for its pass come to more, where the largest of the sea costs less than 20.
    const many = mode === 0 ? count : copies, all = mode === 0 ? 6 * count : count * copies, cost = 1 + Math.floor(many / 1024) + Math.floor(all / 65536) // each point is a square of its own
    if (all > HEAVIEST || cost + 1 > jobs.load) { if (!left && !lost) counts.refused++; throw giveUp(`a drawing of ${all} vertices in ${many} copies`, "heavy") }
    const f = drawTo ?? screen; if (f.screen && s.depthTest && !f.needsDepth) { closePass(); f.needsDepth = true }
    if (ringAt + p.bytes.length + 16 * (SMALL + step) + step > RING) tear()
    let q = charge(p, openPass(), cost); if (q.draws.length === 0 || portOf === null || areaOf === null || portOf.w !== q.w || portOf.h !== q.h || portOf.up !== q.outline.upright) where(q)
    if (!areaOf[2] || !areaOf[3]) return
    let group = groupFor(p); if (pass !== q) { q = charge(p, openPass(), cost); where(q); group = groupFor(p) } // something has sent what was open: this drawing belongs to the next job
    const key = p.id; let layout = vertices.layouts.get(key)
    if (!layout || layout.stamp !== vertices.stamp) { const l = vertexLayout(p.wanted, vertices.held, p.parts.points); l.fixed = l.missing.length ? Object.fromEntries(l.missing.map(({at, from}) => [at, [...constants.subarray(from * 4, from * 4 + 4)]])) : null; l.key += l.fixed ? JSON.stringify(l.fixed) : ""; l.id = idOf(layoutIds, l.key); l.stamp = vertices.stamp; if (l.places.length > limits.maxVertexBuffers) cannot(l.places.length + " vertex buffers"); vertices.layouts.set(key, layout = l) }
    const pipeline = pipelineFor(p, group.exact, layout, mode === 0 ? 4 : mode, q.outline)
    // which way up the picture lies, how high it is, and the size of the viewport (lift.js)
    const up = q.outline.upright ? -1 : 1; if (p.f[0] !== up || p.f[1] !== q.h || p.f[2] !== view[2] || p.f[3] !== view[3]) { p.f[0] = up; p.f[1] = q.h; p.f[2] = view[2]; p.f[3] = view[3]; p.touched = true }
    if (p.touched || p.serial !== serial) { ring.set(p.bytes, ringAt); p.offset = ringAt; ringAt = Math.ceil((ringAt + p.bytes.length) / step) * step; p.touched = false; p.serial = serial }
    const places = layout.live || layout.used !== serial || layout.turned !== turned ? placesOf(layout) : layout.now; if (index) index.used = serial
    q.draws.push(mode === 0 ? {program: p, pipeline, group, offset: p.offset, places, port: portOf, area: areaOf, tint, index: null, wide: "", count: 6, copies: count, first: 0, mask: s.mask} : {program: p, pipeline, group, offset: p.offset, places, port: portOf, area: areaOf, tint, index, wide, count, copies, first, mask: s.mask})
  }

  // A place knows its program, where its numbers begin, and which texture it names (or -1).
  const uniform = (wide, whole) => (l, a, b, c, d) => { if (!l) return; if (l.unit >= 0) { l.p.units[l.unit] = a; return } const to = whole ? l.p.i : l.p.f, at = l.at; to[at] = a; if (wide > 1) to[at + 1] = b; if (wide > 2) to[at + 2] = c; if (wide > 3) to[at + 3] = d; l.p.touched = true }
  const uniforms = (wide, whole) => (l, v) => { if (!l) return; const {p, at} = l
    if (l.unit >= 0) { if (v.length > 1) cannot("an array of samplers"); p.units[l.unit] = v[0]; return }
    const to = whole ? p.i : p.f, n = Math.min(l.many, v.length / wide), gap = l.gap; if (n === 1 || gap === wide) for (let i = 0; i < n * wide; i++) to[at + i] = v[i]; else for (let i = 0; i < n; i++) for (let k = 0; k < wide; k++) to[at + i * gap + k] = v[i * wide + k]; p.touched = true }
  const matrices = n => (l, turned, v) => { if (!l) return; if (turned) cannot("a turned matrix"); const {p, at} = l, to = p.f, many = Math.min(l.many, v.length / (n * n)), gap = l.gap || n * 4
    if (n === 4) for (let m = 0; m < many; m++) for (let k = 0, a = at + m * gap, b = m * 16; k < 16; k++) to[a + k] = v[b + k]
    else for (let m = 0; m < many; m++) for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) to[at + m * gap + c * 4 + r] = v[m * n * n + c * n + r]; p.touched = true }

  // The card's own process reads each text when it comes, and draws nothing meanwhile; the page itself stands still when too much waits there.
  // So programs come one by one: the next when the last has been read, and a picture can come between them.
  let line = Promise.resolve(); const inTurn = work => { if (eager) return Promise.resolve(work()); const mine = line.then(work); line = mine.then(modules => Promise.all(modules.map(m => m.getCompilationInfo?.()))).then(() => globalThis.document?.hidden ? null : new Promise(done => setTimeout(done, 4))).catch(() => {}); return mine }

  // --- framebuffers and buffers -------------------------------------------------------------------------------------------
  const framed = target => target === 0x8ca8 ? readFrom : drawTo, changed = f => { f.outline = null; if (pass?.f === f) closePass() }
  const attach = (target, where, a) => { const f = framed(target) ?? cannot("an attachment for the screen"); changed(f); if (where === 0x8d00 || where === 0x821a) f.depth = a; else if (where >= 0x8ce0 && where < 0x8cf0) f.colours[where - 0x8ce0] = a; else cannot("an attachment 0x" + where.toString(16)) }
  const holder = target => target === 0x8892 ? numbers : target === 0x8893 ? vertices.index : bufferAt[target]
  function resize(b, size, target) { const shared = target === 0x8a11; if (b.gpu) { settle(b); drop(b.gpu) } if (b.stream) turned++; b.stream = false; b.times = 0; b.wrote = 0; b.shadow = target === 0x8892 && size <= SMALL ? new Uint8Array(Math.ceil(size / 4) * 4) : null; b.size = Math.ceil(size / 4) * 4 || 4; b.length = size; b.gpu = card.Buffer({size: b.size, usage: shared ? B.UNIFORM | B.COPY_DST : B.VERTEX | B.INDEX | B.COPY_DST | B.COPY_SRC}) }
  function write(b, at, v, from = 0, many = 0) {
    const wide = v.BYTES_PER_ELEMENT ?? 1, bytes = new Uint8Array(v.buffer ?? v, (v.byteOffset ?? 0) + from * wide, many ? many * wide : v.byteLength - from * wide), end = at + bytes.length; if (!bytes.length || tooLarge(bytes.length)) return
    if (end > b.length) cannot("a write past the end of a buffer"); if (at % 4 || end % 4 && end !== b.length) cannot("a write that begins or ends inside a word") // only words can be written, and what else lies in that word is not known here
    if (b.shadow) { b.shadow.set(bytes, at); b.fresh = true; if (b.stream) return; if (b.wrote !== serial) { b.wrote = serial; if (++b.times > 3) { b.stream = true; b.placed = 0; turned++; return } } }
    settle(b); if (flows() && !left && !lost && end % 4 === 0) { jobs.wrote(bytes.length); queue.writeBuffer(b.gpu, at, bytes); return } const even = bytes.length & ~3; if (even) store(b.gpu, at, bytes, 0, even)
    if (even < bytes.length) { const tail = new Uint8Array(4); tail.set(bytes.subarray(even)); store(b.gpu, at + even, tail, 0, 4) }
  }

  const FACTS = {0x1f02: "WebGL 2.0 (WebGPU)", 0x1f01: "WebGPU " + family, 0x1f00: "WebGPU", 0x9246: "WebGPU " + family, 0x9245: "WebGPU", 0x8b8c: "WebGL GLSL ES 3.00", 0x8869: 16, 0x8872: 16, 0x8b4c: 16, 0x8b4d: 32, 0xd33: limits.maxTextureDimension2D, 0x851c: limits.maxTextureDimension2D, 0x8073: limits.maxTextureDimension3D, 0x88ff: limits.maxTextureArrayLayers, 0x84e8: limits.maxTextureDimension2D,
    0x8dfb: 1024, 0x8dfc: 15, 0x8dfd: 1024, 0x8d57: 4, 0x8a2f: 24, 0x84ff: 16, 0x8824: Math.min(8, limits.maxColorAttachments), 0x8cdf: Math.min(8, limits.maxColorAttachments), 0x8b9a: 0x1401, 0x8b9b: 0x1908}
  const EXTENSIONS = {EXT_color_buffer_float: {}, EXT_color_buffer_half_float: {}, EXT_float_blend: device.features.has("float32-blendable") ? {} : null, OES_texture_float_linear: smooth ? {} : null, EXT_texture_filter_anisotropic: {TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84ff}, KHR_parallel_shader_compile: {COMPLETION_STATUS_KHR: 0x91b1},
    WEBGL_debug_renderer_info: {UNMASKED_VENDOR_WEBGL: 0x9245, UNMASKED_RENDERER_WEBGL: 0x9246}, WEBGL_lose_context: {loseContext() { left = true; forget(); device.destroy() }, restoreContext() {}}}
  const PARAMETERS = {0x2801: "min", 0x2800: "mag", 0x2802: "s", 0x2803: "t", 0x8072: "r", 0x84fe: "anisotropy"}
  const nothing = () => {}

  const gl = {
    canvas, get drawingBufferWidth() { return canvas.width }, get drawingBufferHeight() { return canvas.height },
    getContextAttributes: () => ({alpha: false, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, ...attributes}), isContextLost: () => lost || left, getError: () => 0,
    getExtension: name => EXTENSIONS[name] ?? null, getSupportedExtensions: () => Object.keys(EXTENSIONS).filter(k => EXTENSIONS[k]), getShaderPrecisionFormat: () => ({rangeMin: 127, rangeMax: 127, precision: 23}),
    getParameter(k) { if (k in FACTS) return FACTS[k]; if (k in unpack) return unpack[k]; switch (k) { case 0xba2: return new Int32Array(view); case 0xc10: return new Int32Array(cut); case 0x8895: return vertices.index; case 0x8894: return numbers; case 0x8ca6: return drawTo; case 0x8caa: return readFrom; case 0x8b8d: return program } return cannot("the fact 0x" + k.toString(16)) },
    getInternalformatParameter: (_, name) => FORMATS[name] && !/32float$/.test(FORMATS[name].name.replace("depth", "")) ? new Int32Array([4]) : new Int32Array(0),

    enable(k) { this.turn(k, true) }, disable(k) { this.turn(k, false) },
    turn(k, on) { switch (k) { case 0xb71: if (s.depthTest !== on) { s.depthTest = on; switched = true } break; case 0xb44: set("cull", on); break; case 0xbe2: set("blend", on); break; case 0x8037: set("offset", on); break; case 0x809e: set("coverage", on); break; case 0xc11: if (scissorOn !== on) { scissorOn = on; areaOf = null } break; case 0xb90: if (on) cannot("a stencil"); break; default: if (on) cannot("the switch 0x" + k.toString(16)) } },
    blendFunc(a, b) { this.blendFuncSeparate(a, b, a, b) }, blendFuncSeparate(a, b, c, d) { set("src", a); set("dst", b); set("srcAlpha", c); set("dstAlpha", d) }, blendEquation(a) { this.blendEquationSeparate(a, a) }, blendEquationSeparate(a, b) { set("equation", a); set("equationAlpha", b) }, blendColor(...v) { if (v.some((x, i) => x !== tint[i])) tint = v },
    colorMask(r, g, b, a) { set("mask", (r ? 1 : 0) | (g ? 2 : 0) | (b ? 4 : 0) | (a ? 8 : 0)) }, depthMask(v) { v = !!v; if (s.depthMask !== v) { s.depthMask = v; switched = true } }, depthFunc(v) { set("depthFunc", v) }, cullFace(v) { set("cullFace", v) }, frontFace(v) { set("frontFace", v) }, polygonOffset(a, b) { set("factor", a); set("units", b) }, lineWidth: nothing, stencilMask: nothing, stencilFunc: nothing, stencilOp: nothing, clearStencil: nothing, hint: nothing,
    viewport(x, y, w, h) { if (view[0] !== x || view[1] !== y || view[2] !== w || view[3] !== h) { view = [x, y, w, h]; portOf = areaOf = null } }, scissor(x, y, w, h) { if (cut[0] !== x || cut[1] !== y || cut[2] !== w || cut[3] !== h) { cut = [x, y, w, h]; areaOf = null } },
    clearColor(r, g, b, a) { clearTo = [r, g, b, a] }, clearDepth(v) { clearDepth = v },
    clear(bits) {
      const f = drawTo ?? screen; let p = openPass(); const part = scissorOn && (cut[0] > 0 || cut[1] > 0 || cut[0] + cut[2] < p.w || cut[1] + cut[3] < p.h), colour = bits & 0x4000 && s.mask && p.colours.length, depth = bits & 0x100 && s.depthMask && p.depth
      if (!colour && !depth) return; if (colour && s.mask !== 15) cannot("clearing some of the colours")
      if (part) { // a corner of the picture: drawn, not cleared
        where(p); const c = within(cut, p.w, p.h, p.outline.upright); if (!c[2] || !c[3]) return
        const key = `clear${p.outline.id}${colour ? "c" : ""}${depth ? "d" + clearDepth : ""}`, code = () => CORNER.replace("D", String(clearDepth)) + `struct O{${p.colours.map((_, i) => `@location(${i}) c${i}:vec4f`)}};@group(0)@binding(0) var<uniform> a:vec4f;@fragment fn f()${p.colours.length ? `->O{return O(${p.colours.map(() => "a")});}` : "{_=a.x;}"}`
        const gpu = ownPipeline(key, code, p.outline.colours.map(format => ({format, writeMask: colour ? 15 : 0})), {layout: clearLayout().pipeline, multisample: {count: p.outline.samples}, ...(p.depth && {depthStencil: {format: p.outline.depth, depthCompare: "always", depthWriteEnabled: !!depth}})})
        if (ringAt + 512 > RING || load >= jobs.load) { if (load >= jobs.load) cause = "load"; tear(); p = openPass() } load++; new Float32Array(ring.buffer, ringAt, 4).set(clearTo); const offset = ringAt; ringAt += step
        p.draws.push({program: null, pipeline: gpu, group: clearLayout().bind, offset, places: [], port: [0, 0, p.w, p.h], area: c, index: null, wide: "", count: 3, copies: 1, first: 0, mask: 15}); return }
      if (p.draws.length) { closePass(); p = openPass() }
      if (colour) for (const c of p.colours) c.clear = {r: clearTo[0], g: clearTo[1], b: clearTo[2], a: clearTo[3]}
      if (depth) p.depth.clear = clearDepth
    },

    createTexture: newTexture, bindTexture(target, t) { const k = kindAt(target); units[unit + k] = t; if (t && t.kind === null) t.kind = KINDS[k] }, activeTexture(k) { unit = (k - 0x84c0) * 4 },
    deleteTexture(t) { if (!t || t.gone) return; t.gone = true; for (let i = 0; i < units.length; i++) if (units[i] === t) units[i] = null; if (t.gpu) { settle(t); drop(t.gpu); t.gpu = null } },
    texParameteri(target, k, v) { const t = bound(target), name = PARAMETERS[k]; if (k === 0x813d) { if (t.top !== v) { t.top = v; t.whole = null } return } if (!name) { if (k === 0x884c && v || k === 0x813c && v) cannot("the texture setting 0x" + k.toString(16)); return } if (t.look[name] !== v) { t.look[name] = v; t.sampler = null } }, texParameterf(target, k, v) { this.texParameteri(target, k, v) },
    texStorage2D(target, levels, name, w, h) { shape(bound(target), TARGETS[target], name, w, h, target === 0x8513 ? 6 : 1, levels) }, texStorage3D(target, levels, name, w, h, d) { shape(bound(target), TARGETS[target], name, w, h, d, levels) },
    texImage2D(target, level, name, w, h, edge, form, type, data, from) {
      if (h === undefined || typeof form !== "number") { data = edge; type = h; [w, h] = [data.width, data.height] } // (target, level, format, format, type, image)
      const t = bound(target), kind = target === 0xde1 ? "2D" : "Cube", f = FORMATS[name] ?? cannot("the picture format 0x" + name.toString(16))
      if (level === 0) { if (!t.gpu || t.w !== w || t.h !== h || t.format !== f) shape(t, kind, name, w, h, kind === "Cube" ? 6 : 1, t.look.min > 0x2601 ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1) } else usable(t, 0, level + 1)
      fill(t, level, 0, 0, kind === "Cube" ? target - 0x8515 : 0, w, h, 1, type, data, from) },
    texImage3D(target, level, name, w, h, d, _, form, type, data, from) { if (level) cannot("a smaller size of a room by hand"); const t = bound(target); shape(t, TARGETS[target], name, w, h, d, 1); fill(t, 0, 0, 0, 0, w, h, d, type, data, from) },
    texSubImage2D(target, level, x, y, w, h, form, type, data, from) { if (typeof type !== "number") { data = form; type = h; [w, h] = [data.width, data.height] } fill(bound(target), level, x, y, target === 0xde1 ? 0 : target - 0x8515, w, h, 1, type, data, from) },
    texSubImage3D(target, level, x, y, z, w, h, d, form, type, data, from) { fill(bound(target), level, x, y, z, w, h, d, type, data, from) },
    generateMipmap(target) { const t = bound(target); shrink(t) }, pixelStorei(k, v) { if (!(k in unpack)) { if (k === 0xd05) return; cannot("the setting 0x" + k.toString(16)) } unpack[k] = Number(v) },
    copyTexSubImage2D(target, level, x, y, fx, fy, w, h) { tear(closePass); const t = bound(target), a = readFrom?.colours[0] ?? cannot("copying from the screen"); copy({texture: a.t.gpu, mipLevel: a.level, origin: [fx, fy, a.layer]}, {texture: t.gpu, mipLevel: level, origin: [x, y, 0]}, w, h, 1, t.format.bytes); a.t.used = t.used = serial },

    createRenderbuffer: () => { const t = newTexture(); t.kind = "2D"; return t }, bindRenderbuffer(_, r) { renderbuffer = r }, deleteRenderbuffer(r) { if (r?.gpu) { settle(r); drop(r.gpu); r.gpu = null } },
    renderbufferStorage(target, name, w, h) { this.renderbufferStorageMultisample(target, 1, name, w, h) }, renderbufferStorageMultisample(_, samples, name, w, h) { const r = renderbuffer; if (samples > 1 && samples !== 4) samples = 4; r.samples = Math.max(1, samples); if (r.gpu) { settle(r); drop(r.gpu); r.gpu = null } r.usage = 0; r.format = FORMATS[name] ?? cannot("the picture format 0x" + name.toString(16)); r.w = w; r.h = h; r.d = 1; allocate(r, 1, U.RENDER_ATTACHMENT) },
    createFramebuffer: () => ({id: nextId++, colours: [], depth: null, draws: [0x8ce0], outline: null}), deleteFramebuffer(f) { if (!f) return; if (pass?.f === f) closePass(); if (drawTo === f) drawTo = null; if (readFrom === f) readFrom = null },
    bindFramebuffer(target, f) { if (target !== 0x8ca8) drawTo = f; if (target !== 0x8ca9) readFrom = f }, checkFramebufferStatus: () => 0x8cd5,
    framebufferTexture2D(target, where, kind, t, level = 0) { attach(target, where, t && {t, level, layer: kind === 0xde1 ? 0 : kind - 0x8515}) }, framebufferTextureLayer(target, where, t, level, layer) { if (t?.kind === "3D") cannot("drawing into a room"); attach(target, where, t && {t, level, layer}) }, framebufferRenderbuffer(target, where, _, r) { attach(target, where, r && {t: r, level: 0, layer: 0}) },
    drawBuffers(list) { const f = drawTo; if (!f) return; changed(f); f.draws = [...list] },
    blitFramebuffer(x0, y0, x1, y1, X0, Y0, X1, Y1, bits, filter) {
      const from = readFrom ?? cannot("a copy from the screen"), to = drawTo ?? cannot("a copy to the screen"), w = x1 - x0, h = y1 - y0; standing(from); standing(to); if (x0 || y0 || X0 || Y0 || X1 !== w || Y1 !== h || w !== from.w || h !== from.h || to.w !== w || to.h !== h) cannot("a copy that changes the size")
      const a = from.colours[0], b = to.colours[0], many = (a ?? from.depth).t.samples > 1, depth = bits & 0x100 && from.depth && to.depth
      if (many) { // the four samples of each dot become one. At the end of the pass that drew them this costs nothing more
        // (not in the pass itself when a drawing in it still reads what the picture was before)
        if (!(pass && !pass.sealed && same(pass.f, from)) || pass.draws.some(d => d.group.reads?.has(b?.t))) { closePass(); const was = drawTo; drawTo = from; openPass(); drawTo = was }
        if (bits & 0x4000) { pass.colours[0].into = viewOf(b.t, b.level, b.layer); b.t.used = serial } pass.sealed = true
        if (depth) { pass.depth.kept = true; const [one, other] = [from.depth.t, to.depth.t]; pass.then = () => oneDepth(one, other) }
        return }
      closePass(); if (bits & 0x4000 && a.t.format !== b.t.format) convert(a, b); else if (bits & 0x4000) { copy({texture: a.t.gpu, mipLevel: a.level, origin: [0, 0, a.layer]}, {texture: b.t.gpu, mipLevel: b.level, origin: [0, 0, b.layer]}, w, h, 1, a.t.format.bytes); a.t.used = b.t.used = serial }
      if (depth) { copy({texture: from.depth.t.gpu}, {texture: to.depth.t.gpu}, w, h); from.depth.t.used = to.depth.t.used = serial } },
    invalidateFramebuffer(target, list) { const f = framed(target) ?? screen; if (!pass || !same(pass.f, f)) return; for (const a of list) { if (a === 0x8d00 || a === 0x1801 || a === 0x821a) { if (pass.depth) pass.depth.store = !!pass.depth.kept } else if (a >= 0x8ce0 && a < 0x8cf0 && pass.colours[a - 0x8ce0]) pass.colours[a - 0x8ce0].store = false } pass.sealed = true },
    readPixels() { cannot("reading a picture back") },

    createBuffer: () => ({id: nextId++, gpu: null, size: 0, length: 0, used: 0, stream: false, shadow: null, fresh: false, placed: 0, at: 0, times: 0, wrote: 0}), bindBuffer(target, b) { if (target === 0x8892) numbers = b; else if (target === 0x8893) vertices.index = b; else if (target === 0x88ec) { if (b) cannot("a picture from a buffer") } else bufferAt[target] = b },
    bufferData(target, v, use, from, many) { const b = holder(target); if (typeof v === "number") { resize(b, v, target); return } const wide = v.BYTES_PER_ELEMENT ?? 1, size = many ? many * wide : v.byteLength - (from || 0) * wide; if (!b.gpu || b.length !== size) resize(b, size, target); write(b, 0, v, from, many) },
    bufferSubData(target, at, v, from, many) { write(holder(target), at, v, from, many) }, deleteBuffer(b) { if (!b?.gpu) return; if (blockAt === b) blockAt = null; settle(b); drop(b.gpu); b.gpu = null },
    bindBufferBase(target, place, b) { if (target !== 0x8a11 || place) cannot("a block at place " + place); blockAt = bufferAt[target] = b },
    createVertexArray: () => ({held: Array.from({length: 16}, () => ({})), index: null, layouts: new Map(), stamp: 0}), bindVertexArray(v) { vertices = v ?? plainVertices }, deleteVertexArray(v) { if (vertices === v) vertices = plainVertices },
    enableVertexAttribArray(i) { vertices.held[i].on = true; vertices.stamp = nextId++ }, disableVertexAttribArray(i) { vertices.held[i].on = false; vertices.stamp = nextId++ }, vertexAttribDivisor(i, n) { vertices.held[i].divisor = n; vertices.stamp = nextId++ },
    vertexAttribPointer(i, size, kind, normal, stride, offset) { Object.assign(vertices.held[i], {buffer: numbers, size, kind, normal: !!normal, stride, offset}); vertices.stamp = nextId++ }, vertexAttribIPointer(i, size, kind, stride, offset) { this.vertexAttribPointer(i, size, kind, false, stride, offset) },
    ...Object.fromEntries([1, 2, 3, 4].map(n => ["vertexAttrib" + n + "fv", (i, v) => { for (let k = 0; k < 4; k++) { const x = k < n ? v[k] : k === 3 ? 1 : 0; if (constants[i * 4 + k] !== x) { constants[i * 4 + k] = x; vertices.stamp = nextId++ } } }])),

    createShader: kind => ({kind, text: ""}), shaderSource(x, text) { x.text = text }, getShaderSource: x => x.text, compileShader: nothing, deleteShader: nothing, detachShader: nothing, getShaderParameter: () => true, getShaderInfoLog: () => "", createProgram: () => ({id: nextId++, shaders: {}, pipelines: new Map(), recent: [], groups: [], building: 0, turn: Infinity, places: new Map(), numbers: new Map()}), attachShader(p, x) { p.shaders[x.kind] = x.text }, bindAttribLocation(p, i, name) { p.numbers.set(name, i) }, isProgram: p => !!p && !p.gone,
    linkProgram(p) { p.job = translate(p.shaders[0x8b31], p.shaders[0x8b30]); p.building++; pending++; counts.programs++
      const take = code => { const modules = {}, made = (stage, text) => modules[stage] ??= card.ShaderModule({code: text}); return p.code = (cover, fixed) => ({vertex: fixed ? made(JSON.stringify(fixed), filled(code.vertex, fixed)) : made("vertex", code.vertex), fragment: cover ? made("cover", covered(code.fragment)) : made("fragment", code.fragment)}) }
      if (p.job.code) take(p.job.code)
      p.standing = p.job.ready.then(async code => { if (!p.code) await inTurn(async () => { await note.stand(); if (p.gone || lost || left) return []; const c = take(code)(false, null); return [c.vertex, c.fragment] }); return p.code ?? take(code) })
      p.standing.then(async () => { counts.read++; moved(turns); expect(p, (await p.job.ready).states); built(p) }).catch(e => { built(p); broken(p, "text", e) }) },
    useProgram(p) { program = p }, deleteProgram(p) { if (p) { p.gone = true; came(p) } }, getProgramInfoLog: p => p.failed ?? "", validateProgram: nothing,
    getProgramParameter(p, k) { switch (k) { case 0x91b1: if (!p.building || p.failed) return true; want(p); return false; case 0x8b82: return !p.failed; case 0x8b86: { const x = partsOf(p); return x.uniforms.length + x.samplers.length } case 0x8b89: return partsOf(p).attributes.length } return cannot("the program fact 0x" + k.toString(16)) },
    getActiveUniform(p, i) { const x = partsOf(p), u = x.uniforms[i] ?? x.samplers[i - x.uniforms.length]; return {name: u.name + (u.count ? "[0]" : ""), type: TYPES[u.type] ?? cannot("a value of type " + u.type), size: u.count || 1} },
    getActiveAttrib(p, i) { const a = partsOf(p).attributes[i]; return {name: a.name, type: TYPES[a.type], size: 1} }, getAttribLocation(p, name) { partsOf(p); return p.numbers.get(name) ?? -1 },
    getUniformLocation(p, name) { if (p.places.has(name)) return p.places.get(name); const x = partsOf(p), [, base, n = 0] = name.match(/^(\w+)(?:\[(\d+)\])?$/) ?? cannot("the name " + name), u = x.uniforms.find(u => u.name === base), i = x.samplers.findIndex(s => s.name === base)
      const l = u ? {p, at: (u.at + n * u.stride) / 4, unit: -1, many: (u.count || 1) - n, gap: u.stride / 4} : i >= 0 ? {p, at: 0, unit: i, many: 1, gap: 0} : null; p.places.set(name, l); return l },
    uniform1f(l, a) { if (!l) return; if (l.unit >= 0) l.p.units[l.unit] = a; else { l.p.f[l.at] = a; l.p.touched = true } }, uniform2f: uniform(2), uniform3f(l, a, b, c) { if (!l) return; const to = l.p.f, at = l.at; to[at] = a; to[at + 1] = b; to[at + 2] = c; l.p.touched = true }, uniform4f: uniform(4), uniform1i: uniform(1, true), uniform2i: uniform(2, true), uniform3i: uniform(3, true), uniform4i: uniform(4, true), uniform1ui: uniform(1, true), uniform2ui: uniform(2, true), uniform3ui: uniform(3, true), uniform4ui: uniform(4, true),
    uniform1fv: uniforms(1), uniform2fv: uniforms(2), uniform3fv: uniforms(3), uniform4fv: uniforms(4), uniform1iv: uniforms(1, true), uniform2iv: uniforms(2, true), uniform3iv: uniforms(3, true), uniform4iv: uniforms(4, true), uniform1uiv: uniforms(1, true), uniform2uiv: uniforms(2, true), uniform3uiv: uniforms(3, true), uniform4uiv: uniforms(4, true),
    uniformMatrix2fv: () => cannot("a matrix of two"), uniformMatrix3fv: matrices(3), uniformMatrix4fv: matrices(4),

    drawArrays(mode, first, count) { draw(mode, count, first, 1, null, "") }, drawArraysInstanced(mode, first, count, copies) { draw(mode, count, first, copies, null, "") },
    drawElements(mode, count, kind, at) { this.drawElementsInstanced(mode, count, kind, at, 1) }, drawElementsInstanced(mode, count, kind, at, copies) { const wide = kind === 0x1403 ? 2 : kind === 0x1405 ? 4 : cannot("an index of one byte"); draw(mode, count, at / wide, copies, vertices.index, wide === 2 ? "uint16" : "uint32") },
    // A page that has much to do flushes in the middle of it, and there a job for the card ends: a job that takes longer than two seconds makes the system reset the card.
    flush() { tear() }, finish: nothing,
    fenceSync() { if (lost || left) return null; submit(); const mark = {done: false}; run(() => jobs.answer().then(() => { mark.done = true }, () => {})); return mark },
    getSyncParameter: (mark, k) => !mark || lost || left ? null : k === 0x9114 ? mark.done ? 0x9119 : 0x9118 : 0, deleteSync: nothing, clientWaitSync: mark => !mark || lost || left ? 0x911d : mark.done ? 0x911a : 0x911b,
  }
  let clearParts = null
  const clearLayout = () => clearParts ??= (() => { const group = card.BindGroupLayout({entries: [{binding: 0, visibility: 2, buffer: {type: "uniform", hasDynamicOffset: true}}]}); return {pipeline: card.PipelineLayout({bindGroupLayouts: [group]}), bind: card.BindGroup({layout: group, entries: [{binding: 0, resource: {buffer: ringBuffer, size: 16}}]})} })()
  // three.js looks at the kind of the context, and writes older shaders for any other. What it would then inherit belongs to the browser and refuses a stranger.
  if (globalThis.WebGL2RenderingContext) { const kind = WebGL2RenderingContext.prototype
    for (let k = kind; k && k !== Object.prototype; k = Object.getPrototypeOf(k)) for (const [name, d] of Object.entries(Object.getOwnPropertyDescriptors(k))) if (name !== "constructor" && !Object.hasOwn(gl, name) && !("value" in d && typeof d.value !== "function")) Object.defineProperty(gl, name, {value: d.get || d.set ? undefined : () => cannot("the call " + name), writable: true, configurable: true})
    Object.setPrototypeOf(gl, kind) }
  if (globalThis.WebGL2RenderingContext) for (const k of Object.getOwnPropertyNames(WebGL2RenderingContext)) if (/^[A-Z][A-Z\d_]+$/.test(k)) gl[k] ??= WebGL2RenderingContext[k]
  // three.js catches whatever goes wrong while a picture is on its way to the card, writes it down and draws on without it. The page has to hear of it.
  for (const name of Object.getOwnPropertyNames(gl)) if (/^(compressedT|t)ex(Sub)?(Image|Storage)/.test(name)) { const call = gl[name]; gl[name] = function (...given) { try { return call.apply(this, given) } catch (e) { if (e.kind && !lost && !left) { failures.push(e.message); failed(e) } throw e } } }
  /** For the page and for checks: send what is written down, and tell how it stands. */
  const face = Object.create(gl)
  gl.webgpu = {device, submit, whole, counts, failures, jobs, get pending() { return pending }, get quiet() { return jobs.idle }, get held() { return held?.length ?? 0 }, screen}
  return face
}
