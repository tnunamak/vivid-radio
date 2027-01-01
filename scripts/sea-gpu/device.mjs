// A stand-in for a graphics card: it draws nothing and knows the few rules of WebGPU that the layer can break. Enough to run the whole sea in a test.
export const FLAGS = {GPUTextureUsage: {COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16}, GPUBufferUsage: {MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64}}

/** @param {{wrong(message: string): void, late?: number, seen?: (drawing: object) => void, sent?: (job: {texts: string[], passes: number, copies: number, thousands: number, vertices: number}) => void}} given late: how long a pipeline takes, in milliseconds at the most; busy: how long it takes for each job, one after the other; sent: hears of every job: its passes, its copies, the fragment text of each of its drawings, and how many times 1024 instances and 65536 vertices they have */
export function standIn({wrong, late = 0, busy = 0, seen, sent, random = Math.random}) {
  let free = 0; const uses = FLAGS.GPUTextureUsage, gone = t => t.dead && wrong("a destroyed thing is used"), overlaps = (a, b) => a.of === b.of && a.layer < b.layer + b.layers && b.layer < a.layer + a.layers && a.level < b.level + b.levels && b.level < a.level + a.levels
  const pipeline = d => { const slots = d.vertex.buffers ?? []; if (slots.length > 8) wrong(slots.length + " vertex buffers"); if (!d.vertex.module.code || !d.fragment.module.code) wrong("a pipeline without its text")
    if (/@builtin\(frag_depth\)/.test(d.fragment.module.code) && !d.depthStencil) wrong("a program writes its own depth and there is no depth")
    return {d, slots, word: (d.fragment.targets ?? []).map(t => t.format).join() + "|" + (d.depthStencil?.format ?? "") + "|" + (d.multisample?.count ?? 1), getBindGroupLayout: () => ({entries: null})} }
  const pass = d => { const all = [...d.colorAttachments.flatMap(c => [c.view, c.resolveTarget].filter(Boolean)), d.depthStencilAttachment?.view].filter(Boolean), word = d.colorAttachments.map(c => c.view.of.d.format).join() + "|" + (d.depthStencilAttachment?.view.of.d.format ?? "") + "|" + (all[0]?.of.d.sampleCount ?? 1); let pipe = null, group = null, index = false; const held = new Set()
    const sizeOf = v => [Math.max(1, v.of.d.size[0] >> v.level), Math.max(1, v.of.d.size[1] >> v.level)].join("x"); if (new Set(all.map(sizeOf)).size > 1) wrong("targets of different sizes in one pass: " + all.map(v => sizeOf(v) + " " + v.of.d.format).join())
    for (const v of all) { gone(v.of); if (!(v.of.d.usage & uses.RENDER_ATTACHMENT)) wrong("drawn into, but not made for it: " + v.of.d.format) }
    const draw = () => { if (!pipe) return wrong("a drawing without a pipeline"); if (pipe.word !== word) wrong(`a pipeline for ${pipe.word} in a pass of ${word}`); for (let i = 0; i < pipe.slots.length; i++) if (pipe.slots[i] && !held.has(i)) wrong("a vertex buffer is missing") }
    return {setPipeline(p) { if (!p?.d) wrong("no pipeline"); pipe = p }, setBindGroup(_, g, offsets = [], from = 0, many = offsets.length) { group = g; offsets = [...offsets].slice(from, from + many); for (const o of offsets) if (o % 256) wrong("an offset between two places"); for (const e of g.d.entries) if (e.resource.of) { gone(e.resource.of); if (all.some(v => overlaps(v, e.resource))) wrong("a picture is read while it is drawn into: " + e.resource.of.d.format + " " + e.resource.of.d.size) } },
      setVertexBuffer(i, b) { gone(b); held.add(i) }, setIndexBuffer(b) { gone(b); index = true }, setViewport() {}, setBlendConstant(v) { if (v.length !== 4 || !v.every(Number.isFinite)) wrong("a blend colour that is none") }, setScissorRect(x, y, w, h) { const t = all[0].of, [W, H] = [Math.max(1, t.d.size[0] >> all[0].level), Math.max(1, t.d.size[1] >> all[0].level)]; if (x < 0 || y < 0 || x + w > W || y + h > H) wrong("a scissor outside the picture") }, draw, drawIndexed() { if (!index) wrong("no index buffer"); draw() }, end() {}} }
  const made = {now: 0, later: 0}, told = (p, job) => { let text = ""; const {setPipeline, draw, drawIndexed} = p, add = (each, n = 1) => { job.texts.push(text); job.thousands += n >> 10; job.vertices += each * n >> 16 }; job.passes++; return Object.assign(p, {setPipeline(x) { text = x.d?.fragment.module.code; setPipeline(x) }, draw(...a) { add(a[0], a[1]); draw(...a) }, drawIndexed(...a) { add(a[0], a[1]); drawIndexed(...a) }}) }
  const device = {made, features: new Set(["float32-filterable", "float32-blendable", "rg11b10ufloat-renderable"]), limits: {minUniformBufferOffsetAlignment: 256, maxVertexBuffers: 8, maxTextureDimension2D: 8192, maxTextureDimension3D: 2048, maxTextureArrayLayers: 256, maxColorAttachments: 8}, lost: new Promise(() => {}), destroy() {}, addEventListener() {},
    queue: {writeBuffer(b, at, v, from = 0, many = v.byteLength - from) { gone(b); if (at % 4 || many % 4) wrong("a write that is not whole words"); if (at + many > b.d.size) wrong("a write past the end of a buffer") }, writeTexture(t, data, look, size) { gone(t.texture); if (data.byteLength < (look.bytesPerRow ?? 0) * (size[1] - 1)) wrong("too few numbers for a picture") }, copyExternalImageToTexture({source}, {texture, mipLevel = 0}, [w, h]) { gone(texture); if ((texture.d.usage & (uses.COPY_DST | uses.RENDER_ATTACHMENT)) !== (uses.COPY_DST | uses.RENDER_ATTACHMENT)) wrong("a photo for a picture that was not made for it"); if (w > source.width || h > source.height || w > Math.max(1, texture.d.size[0] >> mipLevel) || h > Math.max(1, texture.d.size[1] >> mipLevel)) wrong("a photo that is too small or too large") }, submit(list) { free = Math.max(free, performance.now()) + busy; for (const c of list) sent?.(c.job) }, onSubmittedWorkDone: async () => { if (busy) await new Promise(done => setTimeout(done, free - performance.now())) }},
    pushErrorScope() {}, popErrorScope: async () => null,
    createBuffer: d => ({d, destroy() { this.dead = true }}), createShaderModule: ({code}) => ({code}), createSampler: d => ({d}), createBindGroupLayout: d => ({entries: d.entries}), createPipelineLayout: d => ({d}),
    createTexture(d) { const t = {d, destroy() { this.dead = true }, createView: (v = {}) => { gone(t); return {of: t, level: v.baseMipLevel ?? 0, levels: v.mipLevelCount ?? d.mipLevelCount ?? 1, layer: v.baseArrayLayer ?? 0, layers: v.arrayLayerCount ?? (d.dimension === "3d" ? 1 : d.size[2] ?? 1)} }}; if (!d.format) wrong("a picture without a format"); return t },
    createBindGroup(d) { const want = d.layout.entries; if (want && want.length !== d.entries.length) wrong("a group that does not fit its layout"); for (const e of d.entries) if (e.resource === undefined) wrong("an empty place in a group"); return {d} },
    createRenderPipeline(d) { made.now++; return pipeline(d) }, createRenderPipelineAsync: async d => { made.later++; if (late) await new Promise(done => setTimeout(done, seen ? late : late * (.2 + .8 * random()))); return pipeline(d) },
    createCommandEncoder: () => { const job = {texts: [], passes: 0, copies: 0, thousands: 0, vertices: 0}; return {beginRenderPass: sent ? d => told(pass(d), job) : pass, finish: () => ({job}), copyTextureToTexture(a, b) { job.copies++; gone(a.texture); gone(b.texture); if (a.texture.d.format !== b.texture.d.format) wrong(`a copy from ${a.texture.d.format} to ${b.texture.d.format}`) }} }}
  if (seen) observe(device, pass, gone, wrong, seen)
  return device
}

// The ordinary tests need only validation. When somebody watches a drawing,
// keep memory and command order too: writes happen now, encoders run at submit.
function observe(device, validatePass, gone, wrong, seen) {
  const old = {...device.queue}, makeBuffer = device.createBuffer, makeTexture = device.createTexture, makeEncoder = device.createCommandEncoder
  let version = 0, number = 0
  const changed = (texture, from) => { gone(texture); texture.version = ++version; texture.sourceVersion = from?.sourceVersion ?? texture.version }
  device.createBuffer = d => Object.assign(makeBuffer(d), {bytes: new Uint8Array(d.size)})
  device.createTexture = d => Object.assign(makeTexture(d), {version: 0, sourceVersion: 0})
  const bytes = (b, at = 0, size = b.d.size - at) => {
    gone(b)
    if (at < 0 || size < 0 || at + size > b.d.size) wrong("a read past the end of a buffer")
    return b.bytes.slice(at, at + size)
  }
  const target = v => v && {texture: v.of, level: v.level, layer: v.layer, width: Math.max(1, v.of.d.size[0] >> v.level), height: Math.max(1, v.of.d.size[1] >> v.level), samples: v.of.d.sampleCount ?? 1}
  device.queue.writeBuffer = (b, at, v, from = 0, many = v.byteLength - from) => {
    old.writeBuffer(b, at, v, from, many)
    const a = ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint8Array(v)
    if (from < 0 || many < 0 || from + many > a.length) wrong("a write past the end of the source")
    b.bytes.set(a.subarray(from, from + many), at)
  }
  device.queue.writeTexture = (t, data, look, size) => { old.writeTexture(t, data, look, size); changed(t.texture) }
  device.queue.copyExternalImageToTexture = (a, b, size) => { old.copyExternalImageToTexture(a, b, size); changed(b.texture) }
  device.queue.submit = list => { for (const command of list) for (const run of command.commands) run() }
  device.createCommandEncoder = () => {
    const commands = []
    return {
      copyTextureToTexture(a, b, size) { commands.push(() => { makeEncoder().copyTextureToTexture(a, b, size); changed(b.texture, a.texture) }) },
      beginRenderPass(d) {
        const order = []
        commands.push(() => {
          const checked = validatePass(d), pass = ++number, colours = d.colorAttachments.map(c => target(c.view)), depth = target(d.depthStencilAttachment?.view), first = colours[0] ?? depth
          for (const t of [...colours, depth].filter(Boolean)) if (t.width !== first.width || t.height !== first.height || t.samples !== first.samples) wrong("different sizes in one pass")
          for (const c of d.colorAttachments) if (c.loadOp === "clear") changed(c.view.of)
          if (d.depthStencilAttachment?.depthLoadOp === "clear") changed(depth.texture)
          let pipeline, group, offsets = [], index = null, viewport = [0, 0, first.width, first.height, 0, 1], scissor = [0, 0, first.width, first.height] // as a pass begins
          const vertices = []
          const drawing = (count, copies = 1, indexed = false) => {
            const uniforms = [], textures = []
            let i = 0
            for (const e of group?.d.entries ?? []) {
              const r = e.resource
              if (r.buffer) {
                const dynamic = group.d.layout.entries?.find(x => x.binding === e.binding)?.buffer?.hasDynamicOffset
                const at = (r.offset ?? 0) + (dynamic ? offsets[i++] ?? 0 : 0)
                uniforms.push(bytes(r.buffer, at, r.size ?? r.buffer.d.size - at))
              } else if (r.of) { gone(r.of); textures.push({texture: r.of, version: r.of.version, sourceVersion: r.of.sourceVersion}) }
            }
            const data = vertices.map(v => v && bytes(v.buffer, v.at, v.size))
            const indices = indexed && index ? bytes(index.buffer, index.at, index.size) : null
            seen({pass, target: first, targets: colours, depth, pipeline, vertices: data, index: indices, uniforms: uniforms[0] ?? new Uint8Array(), textures, viewport: viewport?.slice(), scissor: scissor?.slice(), count, copies})
            for (const c of colours) changed(c.texture)
            if (depth) changed(depth.texture)
          }
          for (const fn of order) fn(checked, {
            setPipeline(p) { pipeline = p },
            setBindGroup(_, g, o = [], from = 0, many = o.length) { group = g; offsets = o.slice(from, from + many) },
            setVertexBuffer(i, b, at = 0, size = b.d.size - at) { vertices[i] = {buffer: b, at, size} },
            setIndexBuffer(b, _, at = 0, size = b.d.size - at) { index = {buffer: b, at, size} },
            setViewport(...v) { viewport = v },
            setBlendConstant() {}, setScissorRect(...v) { scissor = v },
            draw(count, copies) { drawing(count, copies) },
            drawIndexed(count, copies) { drawing(count, copies, true) },
            end() { for (const c of d.colorAttachments) if (c.resolveTarget) changed(c.resolveTarget.of, c.view.of) },
          })
        })
        return Object.fromEntries(["setPipeline", "setBindGroup", "setVertexBuffer", "setIndexBuffer", "setViewport", "setBlendConstant", "setScissorRect", "draw", "drawIndexed", "end"].map(name => [name, (...given) => { const args = given.map(a => ArrayBuffer.isView(a) ? a.slice() : a); order.push((checked, held) => { checked[name](...args); held[name](...args) }) }]))
      },
      finish: () => ({commands}),
    }
  }
}
