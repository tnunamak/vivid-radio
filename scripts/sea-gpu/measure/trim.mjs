// node trim.mjs OPS.json IN.bin OUT.bin [pictures] : a recording of graphics calls, cut down to what its last pictures (16) depend on.
// Pictures older than that by 24 keep only what is drawn into things that the last ones do not draw into again: the shapes and reflections made once.
// Small tiles are left out there: they only make finer what already stands, and there are thousands.
// Walks the calls once forwards, to know what each one reads and writes, and once backwards, to keep only what is still wanted.
import {readFileSync, writeFileSync} from "node:fs"
const [opsFile, from, to, keep = 16] = process.argv.slice(2), ops = JSON.parse(readFileSync(opsFile, "utf8")), by = []; for (const [n, [k, s]] of Object.entries(ops)) by[k] = [n, s]
const b = readFileSync(from), calls = []
for (let i = 0; i < b.length;) { const at = i, [name, sig] = by[b.readInt32LE(i)]; i += 4; const a = []
  for (const c of sig) if (c === "f") { a.push(b.readFloatLE(i)); i += 4 } else if (c === "d" || c === "s") { const n = b.readInt32LE(i); i += 4; a.push(c === "s" ? b.toString("utf8", i, i + n - 1) : {at: i, n}); i += Math.max(0, n) + 3 & ~3 } else { a.push(b.readInt32LE(i)); i += 4 }
  calls.push({name, a, at, end: i}); if (name === "MARK" && a[0] < 0) break }
const marks = calls.flatMap((c, i) => c.name === "MARK" ? [i] : []), begin = marks[marks.length - 1 - keep]

// Forwards. Things are numbered through; a texture, a buffer and a renderbuffer never share a number.
const fb = new Map(), vaos = new Map(), locs = new Map(), units = new Map(), textures = {}, kindOf = {0x8b5e: "2D"}; let unit = 0, program = 0, vao = 0, draw = 0, source = 0, buffers = {}, rb = 0, scissor = false, small = false, depthTest = false, blend = false, mask = true
const SLOT = {0xde1: "2D", 0x806f: "3D", 0x8513: "Cube", 0x8c1a: "Array"}, slot = t => SLOT[t] ?? "Cube", frame = id => fb.get(id) ?? fb.set(id, {}).get(id), array = () => vaos.get(vao) ?? vaos.set(vao, {held: {}, index: 0}).get(vao), attached = id => id ? Object.values(frame(id)) : ["screen"], held = () => Object.values(array().held), shaders = new Map()
for (const [i, c] of calls.entries()) { const {name, a} = c; c.reads = []; c.writes = []
  switch (name) {
    case "createTexture": case "createBuffer": case "createRenderbuffer": case "createFramebuffer": case "createVertexArray": case "deleteTexture": case "deleteBuffer": case "deleteRenderbuffer": case "deleteFramebuffer": case "deleteVertexArray": c.always = true; break
    case "createProgram": c.program = a[0]; break; case "attachShader": c.program = a[0]; shaders.set(a[1], a[0]); break; case "bindAttribLocation": case "linkProgram": case "deleteProgram": c.program = a[0]; break; case "LOC": locs.set(a[0], {program: a[1], name: a[2], unit: 0}); c.program = a[1]; break
    case "createShader": case "shaderSource": case "compileShader": case "deleteShader": c.shader = a[0]; break
    case "useProgram": program = a[0]; c.program = program || undefined; c.always = !program; break
    case "activeTexture": unit = a[0]; c.always = true; break; case "bindTexture": units.set(unit + slot(a[0]), a[1]); c.always = true; break
    case "bindFramebuffer": if (a[0] !== 0x8ca8) draw = a[1]; if (a[0] !== 0x8ca9) source = a[1]; c.always = true; break
    case "framebufferTexture2D": case "framebufferTextureLayer": case "framebufferRenderbuffer": frame(a[0] === 0x8ca8 ? source : draw)[a[1]] = name === "framebufferTexture2D" || name === "framebufferRenderbuffer" ? a[3] : a[2]; c.always = true; break
    case "bindRenderbuffer": rb = a[1]; c.always = true; break; case "bindVertexArray": vao = a[0]; c.always = true; break
    case "bindBuffer": if (a[0] === 0x8893) array().index = a[1]; else buffers[a[0]] = a[1]; c.always = true; break
    case "vertexAttribPointer": array().held[a[0]] = buffers[0x8892]; c.always = true; break
    case "bufferData": case "bufferSubData": c.writes = [a[0] === 0x8893 ? array().index : buffers[a[0]]]; break
    case "texParameteri": case "texParameterf": case "texStorage2D": case "texStorage3D": case "renderbufferStorage": case "renderbufferStorageMultisample": c.always = true; break
    case "texImage2D": case "texImage3D": c.always = a.at(-1).n < 0; c.writes = [units.get(unit + slot(a[0]))]; break; case "texSubImage2D": case "texSubImage3D": c.writes = [units.get(unit + slot(a[0]))]; break
    case "generateMipmap": c.writes = c.reads = [units.get(unit + slot(a[0]))]; break
    case "blitFramebuffer": c.reads = attached(source); c.writes = attached(draw); c.kills = true; break
    case "invalidateFramebuffer": c.always = true; break
    case "clear": c.writes = attached(draw); c.kills = !scissor && (a[0] & 0x4100) === 0x4100 && mask; break
    case "scissor": small = a[2] <= 64 && a[3] <= 64; c.always = true; break
    case "enable": case "disable": { const on = name === "enable"; if (a[0] === 0xc11) scissor = on; if (a[0] === 0xb71) depthTest = on; if (a[0] === 0xbe2) blend = on; c.always = true; break }
    case "colorMask": mask = !!a[0]; c.always = true; break
    case "uniform1i": case "uniform1iv": { const l = locs.get(a[0]); if (l) l.unit = name === "uniform1i" ? a[1] : a[1].n >= 4 ? b.readInt32LE(a[1].at) : 0; c.program = l?.program; break }
    case "drawArrays": case "drawElements": case "drawArraysInstanced": case "drawElementsInstanced": c.program = program; c.draw = true; c.tile = scissor && small; c.writes = attached(draw); c.kills = !blend && !depthTest && !scissor && a[name.startsWith("drawEl") ? 1 : 2] <= 6 && Object.keys(frame(draw)).length === 1
      c.reads = [...held(), array().index, ...[...locs.values()].filter(l => l.program === program).flatMap(l => ["2D", "3D", "Cube", "Array"].map(k => units.get(0x84c0 + l.unit + k))).filter(Boolean)]; break
    case "MARK": c.always = true; break
    default: if (name.startsWith("uniform")) c.program = locs.get(a[0])?.program; else c.always = true
  }
  c.i = i }
// Backwards.
const near = marks[Math.max(0, marks.length - 1 - keep - 24)], again = new Set(calls.slice(near).flatMap(c => c.draw || c.kills ? c.writes : []))
const live = new Set(["screen"]), programs = new Set()
for (let i = calls.length - 1; i >= 0; i--) { const c = calls[i], late = i >= begin; if (i < near && (c.tile || (c.draw || c.kills) && c.writes.every(w => again.has(w)))) { c.keep = false; continue } c.keep = late || !!c.always
  if (c.writes.length || c.draw) { const wanted = late || c.writes.some(w => live.has(w)); c.keep ||= wanted; if (!wanted) continue; if (c.kills && !late) for (const w of c.writes) live.delete(w); for (const r of c.reads) live.add(r); if (c.draw) programs.add(c.program) } }
// A number or a buffer that is set again before anything reads it is not wanted either.
const drawn = new Map(), read = new Map(), set = new Map(), never = Infinity
for (let i = calls.length - 1; i >= 0; i--) { const c = calls[i]; if (c.dead) continue
  if (c.draw) { if (!c.keep) continue; drawn.set(c.program, i); for (const r of c.reads) read.set(r, i) }
  else if (i < begin && c.name.startsWith("uniform") && programs.has(c.program)) { const l = c.a[0]; if ((drawn.get(c.program) ?? never) >= (set.get(l) ?? never)) c.dead = true; else set.set(l, i) }
  else if (i < begin && c.name === "bufferData") { const t = c.writes[0]; if ((read.get(t) ?? never) > (set.get("b" + t) ?? never)) c.dead = true; else set.set("b" + t, i) }
  else if (i < begin && c.name === "bufferSubData") { const t = c.writes[0]; if ((read.get(t) ?? never) > (set.get("b" + t) ?? never)) c.dead = true } }
for (const c of calls) {  if (c.shader !== undefined) c.keep = programs.has(shaders.get(c.shader)); else if (c.program !== undefined && !c.draw) c.keep = programs.has(c.program); if (c.name === "MARK" && c.i < begin && c.a[0] > 0) c.keep = false }
const out = calls.filter(c => c.keep && !c.dead); writeFileSync(to, Buffer.concat(out.map(c => b.subarray(c.at, c.end))))
const n = f => [calls.filter(f).length, out.filter(f).length].join(" -> "); console.log(`${(b.length / 1e6).toFixed(1)} MB -> ${(out.reduce((s, c) => s + c.end - c.at, 0) / 1e6).toFixed(1)} MB; programs ${n(c => c.name === "linkProgram")}; draws ${n(c => c.draw)}; pictures ${n(c => c.name === "MARK")}`)
