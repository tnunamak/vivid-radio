// The scene: one place, one body of water, and five parts that never import each other.
//
// Each part exports create(ctx) and returns {object?, step(frame), draw?(frame), dispose()}.
//   ctx   = {THREE, renderer, camera, water, post, quality, random, seed}
//   frame = {t, dt, n, music, life, lead, camera}
// step runs exactly 60 times per second of music, whatever the display does. It must not read a clock or
// Math.random: the same seed and music must give the same picture. draw runs once per picture, before the scene.
//
//   director.js  the dial, the music, the camera and the lead's path. Runs first and fills frame.life and frame.lead
//   hero.js      the lead jellyfish
//   garden.js    reef floor, coral, plants
//   life.js      fish and other animals
//   motes.js     particles, sun shafts, rings of light
//
// music = {kick,low,air,pres 0..1 | beat bool | hitKick,hitSnare,hitSwell 0..1 on an attack |
//          build,after,level,intimacy,harmonic,spark,airy,gather,release,hush 0..1, planned from the whole song}
// lead  = {position, velocity, forward (unit, where the bell points), pulse 0..1 (phase of the stroke), squeeze 0..1}
import * as THREE from "/vendor/three-160.module.js"
import {createHelper} from "./helper.js"
import {bare, createWarm, namesOf} from "./warm.js"
import {createAir, createCaustics, createMedium, createWater} from "./water.js"
import {createPace, createPreparation} from "./pace.js"
import {createPost} from "./post.js"
import {createFar} from "./surface.js"
import {beatsFrom, cuesFrom} from "./cues.js"
import * as director from "./director.js"
import * as hero from "./hero.js"
import * as garden from "./garden.js"
import * as life from "./life.js"
import * as motes from "./motes.js"
import * as figure from "./figure.js"
import * as geometry from "./geometry.js"
import * as light from "./light.js"
import * as dive from "./dive.js"
import * as hand from "./hand.js"
import * as pulse from "./pulse.js"
import * as morph from "./morph.js"
import * as portal from "./portal.js"
import * as dream from "./dream.js"
import * as goal from "./goal.js"
import * as song from "./song.js"
import * as kit from "./kit.js"
import * as temple from "./temple.js"
import * as answers from "./answers.js"
import * as night from "./night-stage.js"
import * as far_ from "./far-thing.js"
import * as heralds from "./way-heralds.js"

export const QUALITY = {
  strong: {name: "strong", samples: 4, glowMips: 7, amount: 1, shaftSteps: 24, detail: 1},
  phone: {name: "phone", samples: 4, glowMips: 5, amount: .4, shaftSteps: 10, detail: .55},
}
export const SILENCE = Object.freeze({kick: 0, low: 0, air: 0, pres: 0, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0,
  level: 0, intimacy: 0, harmonic: 0, spark: 0, airy: 0, gather: 0, release: 0, hush: 0})

/** The whole sea at once: films and checks. */
export function createSea(options) { const work = making(options); let r; while (!(r = work.next()).done); return r.value }
/** The same sea in small pieces, for a page that somebody is using: `breathe` is awaited between two pieces, and the page stays alive.
 * It is told true after a piece so small that several may go before a pause. Then `begin` takes the place of the first step. */
export async function openSea(options, breathe) {
  const owned = [], work = making({...options, patient: true, owned}); let r
  try { while (!(r = work.next()).done) await breathe("sums") }
  catch (error) { for (const thing of owned.reverse()) try { thing.dispose?.() } catch { /* the rest goes all the same */ } throw error } // nobody holds the half-made sea: its workers and pictures go with it
  return r.value
}
function* making({canvas, width, height, scale, steady, comparedMs, work, warmTime, idle, covered = () => false, quality = "strong", seed = 17, dial = .5, reduced = false, only, fixedLife, view, patient = false, plan, history = [], doors = null, owned = [], way = new URLSearchParams(globalThis.location?.search ?? "").get("way")}) {
  const q = QUALITY[quality], pace = createPace({phone: q.name === "phone", scale, steady, comparedMs})
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !patient}) // films read the canvas later. A page does not, and keeping it costs a copy of every picture
  { const gl = renderer.getContext(), send = gl.shaderSource; gl.shaderSource = (shader, text) => send.call(gl, shader, bare(text)) }
  renderer.setPixelRatio(1); renderer.setSize(width, height, false)
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.setClearAlpha(1)
  renderer.debug.checkShaderErrors = !patient // asking a phone for a shader's errors makes it wait for the answer. Films and checks ask
  // The first step can compile and draw too. Unwind once the whole pass
  // has escaped, including any nested render. resetState clears the raw
  // framebuffer and clear colour, but leaves the cached viewport stale.
  const failed = error => {
    renderer.resetState()
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(renderer.getClearAlpha())
    throw error
  }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, width / height, .05, 220)
  const water = createWater(), caustics = createCaustics(renderer, water, q.name === "phone" ? 256 : 512), post = createPost(renderer, width, height, q); owned.push(renderer, caustics, post)
  const medium = createMedium(renderer, water); owned.push(medium)
  let s = seed >>> 0
  const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const heardIn = plan => { const o = {}; for (const k of ["level", "airy", "harmonic", "low", "intimacy"]) { let sum = 0; for (const m of plan) sum += m[k] ?? 0; o[k] = sum / Math.max(1, plan.length) } return o } // the character of a song, over the whole of it: its first moment is often silence
  water.heard = plan?.length ? heardIn(plan) : undefined
  water.ends = plan?.length ? plan.length / 60 : undefined // seconds of frame.t when the song is over
  water.cues = plan ? cuesFrom(plan) : [] // [{t, size}] the song's releases, known from the start
  water.beats = doors && plan ? beatsFrom(plan) : []
  yield
  const far = createFar(water, seed, q, renderer, patient, pace, reduced); owned.push(far)
  yield
  const sky = new THREE.Mesh(new THREE.BoxGeometry(200, 200, 200), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: far.uniforms,
    vertexShader: "varying vec3 d; void main(){d=position; gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}",
    fragmentShader: water.glsl + far.glsl + "varying vec3 d; void main(){gl_FragColor=vec4(seaFar(normalize(d)),1.);}"}))
  sky.renderOrder = 1000; /* last of all that is solid, and as far as can be: painted only where nothing stands */ sky.frustumCulled = false; scene.add(sky)
  const stream = k => { let s = Math.imul(seed + 1, 0x9E3779B1) ^ Math.imul(k + 1, 0x85EBCA6B); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const named = name => stream([...name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) // a part draws lots by its name, whenever it is made
  const ctx = {THREE, renderer, camera, water, post, pace, quality: q, random, seed, reduced, patient, history, built: {whole: !patient}, make: createHelper(patient), early: [], late: [], // what is drawn aside, as [thing, lens, target]: early before the first picture, late when the world stands (whole)
    aside(list, target, materials) { const all = new THREE.Group(), plane = new THREE.PlaneGeometry(2, 2); for (const m of materials) if (m) all.add(new THREE.Mesh(plane, m)); list.push([all, camera, target]) }} // the shaders of passes that fill a picture
  // Only the progressive opening of a live page can leave work for later. A part
  // can hold an event until its meshes, shadows and offscreen passes all stand.
  const line = patient ? createPreparation() : null, queue = idle && !renderer.extensions.has("KHR_parallel_shader_compile") ? line : null // the line itself also serves the parts that join later, on every card
  const groups = new Map()
  let collecting = true
  if (queue) ctx.prepare = (root, due, start) => {
    const group = {due: hidden => due(frame.t, hidden), start, items: [], left: 0}
    // A full-screen pass is made into a mesh by aside(). Its part knows
    // the material, not that temporary mesh.
    for (const key of Array.isArray(root) ? root : [root]) if (key) {
      console.assert(!groups.has(key), "Two preparation requests for the same sea object would lose the first")
      groups.set(key, group)
    }
    return () => !collecting && !group.left
  }
  // What comes into sight goes first by itself. Until then a part can say in how many seconds its things may be needed, Infinity
  // while the journey does not lead there: what this visit never shows then never stops its picture.
  const expected = new Map()
  if (queue) {
    ctx.expect = (root, seconds) => expected.set(root, seconds)
    ctx.arrival = (at, reach) => { // until the lead can be so near to a place, at the speed of a brisk ride
      const s = (at.distanceTo(frame.lead.position) - reach) / 5; return s < 12 ? Math.max(1, s) : Infinity }
  }
  let songStart = 0
  const frame = {t: 0, songAge: 0, dt: 1 / 60, n: 0, music: SILENCE, life: dial, dial, camera,
    lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0, quick: 0 /* 0 a long glide, 1 a stroke on every second beat */}}
  owned.push({dispose: ctx.make.stop})
  const lit = !only || only.includes("light") ? light.create(ctx, scene) : null; if (lit) owned.push(lit) // before the parts: it adds its words to water.glsl
  const air = createAir(renderer, water); owned.push(air); ctx.aside(ctx.early, null, [air.material])
  const names = {director, dive, hand, ...doors, pulse, hero, far: far_, garden, life, motes, figure, geometry, morph, portal, dream, goal, song, kit, temple, answers, night, ...way === "none" ? {} : {heralds} /* on the way to a place (?way=none: without, to measure) */} // dive, the listener's hand and pulse run right after the director
  // Only names from the part list go to the page. A material or a guest can carry
  // a name from outside, and two parts can share the same material.
  const owners = new WeakMap([[sky, "sky"], [scene, "light"]])
  for (const [thing] of ctx.early) owners.set(thing, "light")
  const owner = o => { for (; o; o = o.parent) if (owners.has(o)) return owners.get(o); return "post" }
  const there = new Set(); let parts = [], touch = null, ahead = 0 // ahead: so many parts run before all that read the water
  const compile = (o, root, lens, target) => { const before = renderer.getRenderTarget(); try { renderer.setRenderTarget(target); renderer.compile({traverse: f => f(o), traverseVisible() {}}, lens, root) } finally { renderer.setRenderTarget(before) } }
  const early = function* () { // the card starts on the first picture's shaders while the rest of the world is still being worked out here
    for (const [root, target] of [[scene, null], [parts.at(-1).object, null], ...ctx.early.map(([thing, , target]) => [thing, target])]) { const all = []; root.traverse(o => { if (o.material) all.push(o) }); for (const o of all) { compile(o, root === parts.at(-1).object ? scene : root, camera, target); yield true } } }
  ctx.aside(ctx.early, post.scene, [...post.passes, post.gauge]); ctx.aside(ctx.early, null, [post.last])
  for (const [name, part] of Object.entries(names)) if (name === "director" || !only || only.includes(name)) {
    yield; const start = ctx.late.length; parts.push(part.create({...ctx, random: named(name)})); owned.push(parts.at(-1)); there.add(name); if (name === "hand") touch = parts.at(-1).hand
    if (["director", "dive", "hand"].includes(name)) ahead = parts.length
    if (parts.at(-1).object) owners.set(parts.at(-1).object, name)
    for (let i = start; i < ctx.late.length; i++) {
      const root = ctx.late[i][0], group = groups.get(parts.at(-1).object)
      owners.set(root, name); if (group) groups.set(root, group)
    }
    if (patient && name === "hero") yield* early()
  }
  yield
  for (const part of parts) if (part.object) scene.add(part.object)
  const forget = target => { // the four samples of each dot are one dot now. Unless the card is told, it writes all of them to memory after every picture
    const from = renderer.properties.get(target).__webglMultisampledFramebuffer; if (!from) return
    const gl = renderer.getContext(); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  }
  // The opening of a page. `hidden`: what stands in the scene and may not be drawn yet, with the layers it had.
  // `needs`: of what joined later and does not stand yet, those that it came with: {soon() in how many seconds somebody needs it, refused}.
  // `guests`: the materials of all that joined later.
  const hidden = new Map(), needs = new Map(), guests = new Set(), warm = createWarm(renderer); owned.push(warm); let gone = false
  const within = root => { const all = []; root.traverse(o => { if (o.material) all.push(o) }); return all }
  const sighted = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true } // some part has put it into the picture
  const drawWarm = (o, lens, target, cold, who = owner(o)) => {
    if (!warmTime) return warm.draw(o, lens, target)
    return warmTime(who, cold, () => warm.draw(o, lens, target))
  }
  const isReady = o => !o || !o.geometry.userData.uploading && [o.material].flat().every(m => renderer.properties.get(m).currentProgram?.isReady() ?? true)
  let resume, draining = false, joining = 0
  const finished = o => { if (!collecting && groups.has(o)) groups.get(o).left-- }
  const free = o => { if (!hidden.has(o)) return; o.layers.mask = hidden.get(o); hidden.delete(o); needs.delete(o); if (o.met) joining--; delete o.met; finished(o) }
  // The card will not have something that joined later. What came with it and does not stand yet stays out of the picture and is sent to the card no more, whoever brought it is told, and the sea goes on.
  const refuse = (o, error) => {
    const those = needs.get(o), all = new Set([...needs.keys()].filter(x => needs.get(x) === those)); console.warn("[jam] what joined the sea cannot be shown", error); those.refused = true
    for (const x of all) { free(x); x.layers.mask = 0 }
    for (const job of jobs) { job.items = job.items.filter(i => !all.has(i.o)); if (!job.items.length) jobs.delete(job) } }
  const gl = renderer.getContext(), broken = o => [o.material].flat().some(m => { const p = renderer.properties.get(m).currentProgram; return p && !gl.getProgramParameter(p.program, gl.LINK_STATUS) /* null: the card does not know it */ })
  // What joins is sent to the card with the next picture, and that picture waits for it: so much with one picture and no more, one new shader at most, but always something.
  let joined = -1, room = 0, fresh = 0; const weight = o => Object.values(o.geometry.attributes).reduce((n, a) => n + (a.array ?? a.data.array).byteLength, o.geometry.index?.array.byteLength ?? 0)
  const join = dark => {
    if (!joining) return
    if (draining && idle()) { joined = -1; room = fresh = Infinity } else if (joined !== pictures) { joined = pictures; room = pace.uploadBytes; fresh = pace.newShaders }
    for (const o of hidden.keys()) { const t = dark?.of.get(o), stands = o => isReady(o) && isReady(t)
      if (room > 0 && o.met && !hidden.has(o.parent) && stands(o)) try { if (needs.has(o) && broken(o)) throw Error("Its program does not link")
        const look = warm.cold(o, post.scene), cast = t ? warm.cold(t, dark.map.target) : 0
        if (look || cast) { if (Math.max(look, cast) === 2) { if (!fresh) continue; fresh-- } work?.("warm", owner(o)); if (look) drawWarm(o, camera, post.scene, look); if (cast) drawWarm(t, dark.map.cam, dark.map.target, cast, owner(o)) }
        room -= weight(o); free(o) } catch (error) { if (!needs.has(o)) throw error; refuse(o, error) } } }
  const linked = (o, had) => work?.("shader", owner(o), () => namesOf(gl, renderer.info.programs, had), renderer.info.programs.slice(had)) // whoever listens asks for the names, or does not
  const meet = async (o, dark, breathe) => { // its picture and its shadow go to the card together: two waits for each thing would let the card idle
    const had = renderer.info.programs.length, t = dark?.of.get(o); try { compile(o, scene, camera, null) } catch (error) { if (!needs.has(o)) throw error; return refuse(o, error) } if (t) compile(t, dark.all, dark.map.cam, dark.map.target)
    if (renderer.info.programs.length > had) { linked(o, had); await breathe() }
    if (!gone && hidden.has(o)) { o.met = true; joining++; join(dark) } }
  const opening = breathe => {
    const hand = async (all, root, lens, target) => { for (const o of all) { const had = renderer.info.programs.length; compile(o, root, lens, target); if (renderer.info.programs.length > had) { linked(o, had); await breathe() } } }
    const until = async (test, most = 400) => { for (let i = 0; i < most && !test(); i++) await breathe() }
    const dark = lit?.parts?.shadow?.twinned?.(), shade = async list => { if (!dark) return; for (const o of list ?? dark.of.keys()) { const t = dark.of.get(o); if (t) { owners.set(t, owner(o)); await hand([t], dark.all, dark.map.cam, dark.map.target) } } } // the same shapes as the light sees them
    const late = async () => { for (const [thing, lens, target] of ctx.late) await hand(within(thing), thing, lens, target); await until(() => renderer.info.programs.every(p => p.isReady())); ctx.built.whole = true; ctx.make.close() }
    return {hand, until, dark, shade, late}
  }
  // Group a choice once, so a family with twenty meshes only consults the plan
  // once per picture. A group leaves the queue on submission, but stands only
  // after the last mesh has joined. A hidden page may have no pictures at all.
  const jobs = new Set(); let pause = null, tending = false, rested = false, songAt = -1, hurried = false // rested: rest() is over
  // When nobody sees a stop: the lull inside a dive and the change of song, as for the rare worlds behind a gate (portal.js). A hidden page takes everything anyway.
  // A joined thing that nobody has asked for waits for one, also while the sea still makes itself ready, and rest() does not wait for it.
  const lull = () => water.dive?.slow || frame.t < songAt ? 0 : covered() ? 1 : Infinity
  const add = (o, aside) => {
    let p = o; while (p && !groups.has(p)) p = p.parent
    let group = groups.get(o.material) ?? groups.get(p)
    if (group) { groups.set(o, group); group.left++ }
    else {
      let q = o; while (q && !expected.has(q)) q = q.parent
      const usual = expected.get(q) ?? (() => owner(o) === "song" ? covered() ? 1 : 15 /* under the welcome it goes first, for every visit shows it within seconds. In the open picture it would push out a gate that is coming */ : 60)
      const need = needs.get(o), fallback = need ? () => Math.min(need.soon(), lull()) : usual
      // The stairs and garden can cast into a picture they are outside.
      group = {items: [], due: () => sighted(o) || o.userData.casting > 0 && sighted(o.parent) ? -1 : fallback()}
    }
    group.items.push({o, aside}); jobs.add(group)
  }
  const prepare = async (settled, passes = []) => {
    const {dark, hand} = opening(pause); tending = true
    try {
      for (const o of hidden.keys()) if (!o.met) add(o)
      for (const pass of passes) for (const o of within(pass[0])) add(o, pass)
      collecting = false
      let reported = false
      while (!gone && (jobs.size || hidden.size)) {
        draining = idle?.() ?? false
        join(dark)
        const job = line.next(jobs, draining, far.refining, covered(), hurried)
        if (!job) {
          if (!reported && !far.refining && !joining && job === null) { reported = rested = true; settled() }
          if (!jobs.size && !joining) break
          await new Promise(done => { resume = done }); resume = null
          continue
        }
        const {o, aside} = job.items.shift(), before = renderer.info.programs.length
        if (!job.items.length) jobs.delete(job)
        if (job.start) { job.start(); job.start = null }
        if (aside) {
          await hand([o], ...aside)
          if (gone) return
          const [, lens, target] = aside
          const cold = warm.cold(o, target); if (cold) { work?.("warm", owner(o)); drawWarm(o, lens, target, cold) }
          finished(o)
        } else await meet(o, dark, pause)
        if (renderer.info.programs.length > before) line.linked()
      }
      if (!gone && !reported) { rested = true; settled() }
    } finally { tending = false; jobs.clear() } // whoever begins again asks `hidden` for what is left
  }
  // What came after rest() was over. It runs until all of it stands. If it cannot go on, what is left stays out of the picture and the sea goes on.
  const tend = () => { if (rested && !tending && !gone && hidden.size) prepare(() => {}).catch(error => { if (!gone) for (const o of [...hidden.keys()]) if (needs.has(o)) refuse(o, error) }) }
  /** Parts for a sea that is on show, made as at the start: between two steps, right after the listener's hand, in the order given. The promise is kept when they
   * stand among the others and have taken a first step, once more the one that the sea has just done. Their shaders come later, and until then nothing of them is drawn.
   * Three words of ctx are theirs alone. frame: that step. needed(() => seconds): how soon the things of all that joined together will be wanted, Infinity while nobody
   * asks for them. stands(): may all of these things be drawn? null: never, for the card has refused one.
   * A joining part keeps one rule: of all that it shares with others it changes only its own entry of water, and what its first step does elsewhere its dispose() undoes.
   * If one fails before the promise is kept, all of them go again, and for parts that keep the rule the sea is as it was: a value inside another's entry is not brought back.
   * Whoever fills pictures of its own (ctx.early, ctx.late), prepares its first step or throws a shadow has to be there from the start.
   * What joined together also leaves together: at the first fault in a step or a picture of its own, for that fault would come again with every one, and the page gives up a sea
   * that fails so often. Other parts call it too, by its entry of water, and then the fault is theirs. So after MANY of those within 600 steps, ten seconds, half of what the page puts up with (createFaults in live.js), it goes as well, in case it was the cause. */
  const MANY = 6, company = new WeakMap(), came = new Set(), faults = []; let tries = 0 // company: whom a part came with. came: those groups that are still here. tries: steps begun, also those that failed
  const leaves = (group, error) => {
    if (!came.delete(group)) return; console.warn("[jam] what joined the sea has left it", error)
    const {made, names, roots, words, things} = group; parts = parts.filter(it => !made.includes(it)); ahead -= made.length; for (const it of made) owned.splice(owned.indexOf(it), 1); for (const name of names) there.delete(name)
    const waits = things.find(o => needs.has(o)); if (waits) refuse(waits, error)
    for (const it of [...made].reverse()) try { it.dispose?.() } catch (error) { console.warn("[jam] and not all of it could be put back", error) }
    for (const o of roots) scene.remove(o); for (const o of things) for (const m of [o.material].flat()) guests.delete(m); for (const key of words) delete water[key]
  }
  const run = (part, what) => { const group = company.get(part); if (!group) return part[what]?.(frame); if (came.has(group)) try { part[what]?.(frame) } catch (error) { leaves(group, error) } }
  const suspect = error => { if (!came.size) return; while (tries - faults[0] > 600) faults.shift(); if (faults.push(tries) >= MANY) { faults.length = 0; for (const group of [...came]) leaves(group, error) } }
  const joins = async more => {
    await null // never within a step or a picture
    if (gone) throw Error("The sea has gone")
    if (!(patient ? pictures : frame.n)) throw Error("Parts join after the first picture") // until then a step may be half done. Before it `doors` brings them
    const list = Object.entries(more), made = [], asked = [], those = {soon: () => asked.reduce((s, f) => Math.min(s, f()), Infinity), refused: false}; let all = null
    const twice = list.find(([name]) => there.has(name)); if (twice) throw Error("The sea already has " + twice[0])
    const needed = f => asked.push(f), stands = () => those.refused ? null : !!all && !all.some(o => hidden.has(o))
    const before = Object.getOwnPropertyDescriptors(water), early_ = ctx.early.length, aside = early_ + ctx.late.length, stood = scene.children.length
    try {
      for (const [name, part] of list) { const it = part.create({...ctx, frame, needed, stands, random: named(name)}); made.push(it); if (it.prepare || ctx.early.length + ctx.late.length > aside) throw Error(name + " has to be there from the start") }
      for (const it of made) if (it.object) scene.add(it.object)
      made.forEach((it, i) => { const from = scene.children.length; it.step(frame); for (const o of [it.object, ...scene.children.slice(from)]) if (o) owners.set(o, list[i][0]) }) // what a part lays into the scene in its first step belongs to it
      all = scene.children.slice(stood).flatMap(within)
      if (!patient) for (const o of all) { compile(o, scene, camera, null); if (broken(o)) throw Error("Its program does not link"); if (warm.cold(o, post.scene)) warm.draw(o, camera, post.scene) } // a film waits for it, as before its first picture
    } catch (error) {
      for (const it of made.reverse()) try { it.dispose?.() } catch { /* the rest goes all the same */ }
      for (const o of scene.children.slice(stood)) scene.remove(o)
      ctx.early.length = early_; ctx.late.length = aside - early_
      for (const key of Object.keys(water)) if (!Object.hasOwn(before, key)) delete water[key]
      Object.defineProperties(water, before); throw error
    }
    parts.splice(ahead, 0, ...made); ahead += made.length; owned.push(...made); for (const [name] of list) there.add(name)
    for (const o of all) for (const m of [o.material].flat()) guests.add(m)
    const group = {made, names: list.map(([name]) => name), roots: scene.children.slice(stood), things: all, words: Object.keys(water).filter(key => !Object.hasOwn(before, key))}; faults.length = 0; came.add(group); for (const it of made) company.set(it, group)
    if (patient) for (const o of all) { needs.set(o, those); hidden.set(o, o.layers.mask); o.layers.mask = 0; if (tending) add(o) } // held back like all that nobody has seen yet
    tend(); resume?.()
  }
  let pictures = 0, dawn = 0, reach = 11 // dawn: 0 the whole world stands there, 1 it is still being built round the lead, 2 it grows outwards. reach: how far one sees meanwhile (metres)
  // The light: it creeps while more is built, comes to all that stands, then runs out to the far in about four seconds
  const uncover = () => { if (dawn) { const d = water.uniforms.uDawn; d.value = dawn === 1 ? d.value + (reach - d.value) * .006 : d.value * 1.017 + .012; if (d.value > 260) { d.value = 1e4; dawn = 0 } } }
  // One sixtieth of a second. Only a patient sea's first one stops on the way, where a part has much to build for the first picture.
  const sound = music => { let good = music; for (const k in music) if (typeof music[k] === "number" && !Number.isFinite(music[k])) { if (good === music) good = {...music}; good[k] = 0 } return good } // one broken number would stay in every part that adds up
  function* stepping(music) {
    uncover(); music = sound(music)
    frame.music = music; frame.n++; frame.t = frame.n / 60; frame.songAge = frame.t - songStart; water.uniforms.uTime.value = frame.t; far.step(frame.t,frame.dt,music)
    const u = water.uniforms, ease = (a, b) => a + (b - a) * .25
    u.uKick.value = Math.max(u.uKick.value * .9, music.hitKick); u.uSwell.value = Math.max(u.uSwell.value * .96, music.hitSwell)
    u.uLow.value = ease(u.uLow.value, music.low); u.uAir.value = ease(u.uAir.value, music.air); u.uPres.value = ease(u.uPres.value, music.pres)
    lit?.step?.(frame) // water.burst for this step, before any part reads it
    for (const [i, part] of parts.entries()) {
      if (patient && frame.n === 1 && part.prepare) yield* part.prepare(frame)
      run(part, "step")
      if (i) continue
      if (fixedLife !== undefined) frame.life = fixedLife
      if (view) { // inspection only: look at the lead from a set distance, turn and height (metres, radians, metres)
        const [away, turn, height, lower = 0] = view, p = frame.lead.position
        camera.position.set(p.x + Math.sin(turn) * away, p.y + height - lower, p.z + Math.cos(turn) * away); camera.lookAt(p.x, p.y - lower, p.z)
      }
    }
    water.stepMedium(frame.dt, camera.position); post.grade.uPale.value = water.medium.pale; post.grade.uStand.value = 1 - .8 * water.medium.pale; u.uLife.value = post.grade.uLife.value = frame.life; u.uHeroPos.value.copy(frame.lead.position)
    if (frame.n === 1 && !patient) { lit?.parts?.shadow?.warm?.(); for (const [thing, lens, target] of ctx.early) { renderer.setRenderTarget(target); renderer.compile(thing, lens) } renderer.setRenderTarget(null); renderer.compile(scene, camera); for (const o of within(scene)) if (warm.cold(o, post.scene)) warm.draw(o, camera, post.scene) } // build every shader before the first picture, or a new thing arriving stalls the film
  }
  return {
    /** The picture in another size or shape, at once: the world stays as it is. Draw right after it, for the canvas is empty until then. */
    resize(w, h) { renderer.setSize(w, h, false); post.resize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() },
    renderer, scene, camera, water, post, frame, lit, pace,
    /** The page says how long it was from the last picture to this one (milliseconds), so that work which can wait does. */
    spare(ms, cardMs, loading = true) { line?.picture(ms); resume?.(); return pace.picture(ms, cardMs, loading, far.opening || far.refining) },
    wakePreparation(back = !idle?.()) { line?.resume(back); resume?.() },
    /** The light goes on by so many sixtieths without a step: it keeps its pace while the page lets the world drift slowly (slow-opening.js). */
    uncover(sixtieths) { for (let i = 0; i < sixtieths && dawn; i++) uncover() },
    rushPreparation(on) { if (hurried !== on) { hurried = on; resume?.() } },
    set dial(x) { frame.dial = Math.min(1, Math.max(0, x)) },
    get dial() { return frame.dial },
    shift(seconds) { for (const c of water.cues) c.t += seconds; water.beats = water.beats.map(t => t + seconds); water.pearls?.rules.shift(seconds); if (water.ends) water.ends += seconds }, // the song moved against the picture (a pause or a seek): the same releases, later or sooner
    get hand() { return touch }, // hold, move, zoom, release: the listener looks round (hand.js)
    join: joins,
    /** Has nobody but what joined later a use for this program? Two materials with the same text share one. The page leaves it to the sea if it does not link. */
    guest(p) { let n = 0; for (const m of guests) if (renderer.properties.get(m).programs?.get(p.cacheKey) === p) n++; return n > 0 && n === p.usedTimes },
    get record() { return water.record }, // {seed, history, opening, next}: keep next for this listener, there from the first step
    next(plan, history) { songStart = frame.t; frame.songAge = 0; songAt = frame.t + .5; if (history) water.history = [...history]; water.heard = plan.length ? heardIn(plan) : undefined; water.ends = plan.length ? frame.t + plan.length / 60 : undefined; water.cues = cuesFrom(plan).map(c => ({...c, t: c.t + frame.t})); if (doors) water.beats = beatsFrom(plan).map(t => t + frame.t) }, // call before the first step of the next song: the world goes on, only the releases are new
    step(music = SILENCE) { tries++; try { for (const _ of stepping(music)); } catch (error) { suspect(error); failed(error) } },
    /** The first step and all that the first picture needs, in small pieces. For openSea only. */
    async begin(music, breathe, show, say) { frame.greeting = !!show; for (const small of stepping(music)) await breathe(small); if (show) say?.("stepped"); await this.ready(breathe, show, say) },
    // A patient sea needs this between its first step and its first picture: the shaders are handed to the card one thing at a time.
    // With `show` the page need not wait for all of it. First come the light and the lead, `show` is called, and from then on the page may
    // step and draw between any two pieces. What is in sight joins when its shader stands, nearest first and still hidden in the light,
    // and then the light draws back from the lead outwards. Nothing pops, and nothing is drawn before it can be drawn quickly. What
    // nobody can see yet, such as a gate that comes with the song, is left to rest(), which the page calls next.
    // `say` hears what has just come to its end, so a slow opening on somebody's phone can be told apart from another.
    async ready(breathe, show, say = () => {}) {
      pause = () => breathe("rest"); const {hand, shade, until, late, dark} = opening(breathe), lead = parts[Object.keys(names).indexOf("hero")]?.object, everything = within(scene), standing = () => renderer.info.programs.every(p => p.isReady())
      const first = async () => { for (const [thing, lens, target] of ctx.early) await hand(within(thing), thing, lens, target); await until(standing) }
      if (show && lead) {
        const firsts = new Set([sky, ...within(lead)]), P = frame.lead.position, at = new THREE.Vector3(), far_ = o => (o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), at.copy(o.geometry.boundingSphere?.center ?? P).applyMatrix4(o.matrixWorld).distanceTo(P) - (o.geometry.boundingSphere?.radius || 0))
        dawn = 1; water.uniforms.uDawn.value = 5; far.wait()
        await hand(firsts, scene, camera, null); await shade(firsts); await first()
        const others = everything.filter(o => !firsts.has(o)); for (const o of others) { hidden.set(o, o.layers.mask); o.layers.mask = 0 }
        await show()
        const how = new Map(others.map(o => { const d = far_(o); return [o, Number.isFinite(d) ? d : 1e3] })); others.sort((a, b) => how.get(a) - how.get(b))
        const carving = far.open(camera); carving.next() // from here on every picture carves some of the far, as much as it has time for, while the parts are made ready
        const near = others.filter(sighted); for (const o of near) { if (gone) return; await meet(o, dark, breathe) }
        say("shaders", {programs: renderer.info.programs.length, waiting: hidden.size})
        await until(() => { join(dark); return !near.some(o => hidden.has(o)) }); for (const o of near) free(o)
        reach = 60; say("joined"); for (const _ of carving) await breathe()
        say("far"); await until(() => ctx.make.idle); say("helper"); dawn = 2; return
      }
      await shade(); await first(); await hand(everything, scene, camera, null); await until(standing)
      for (const o of everything) { if (warm.cold(o, post.scene)) { work?.("warm", owner(o)); warm.draw(o, camera, post.scene); await breathe() } }
      for (const _ of far.open(camera, true)) await breathe()
      await until(() => ctx.make.idle); await late(); rested = true; tend()
    },
    /** What nobody could see when the world was shown: made ready with some pictures between two things, or at once what has come into sight meanwhile. */
    async rest(breathe, settled = () => {}) {
      pause = () => breathe("rest")
      if (queue) { ctx.make.close(); ctx.built.whole = true; return prepare(settled, ctx.late) }
      // Let the visible distance sharpen before new shaders for the parts out of sight compete for those pictures.
      while (far.refining && !gone) await breathe()
      if (gone) return
      const {late, until, dark} = opening(breathe)
      while (!gone) {
        const all = [...hidden.keys()].filter(o => !o.met); if (!all.length) break
        const o = all.find(sighted) ?? all[0], from = pictures; await meet(o, dark, breathe)
        await until(() => { join(dark); return gone || pictures - from >= pace.shaderInterval || [...hidden.keys()].some(o => !o.met && sighted(o)) }, 60)
      }
      await until(() => { join(dark); return gone || !joining }); if (gone) return
      for (const o of [...hidden.keys()]) if (o.met && !needs.has(o)) free(o); await late(); if (gone) return; rested = true; settled(); tend()
    },
    draw() {
      const auto = scene.matrixWorldAutoUpdate
      try {
        pace.beginUploads(pictures > 1) // the first two draws put the lead on the page
        renderer.info.reset(); sky.position.copy(camera.position); camera.updateMatrixWorld()
        medium.draw(); caustics.draw(frame.n, lit?.parts?.shadow ? frame.n - lit.parts.shadow.maps[0].drawn >= 2 : false); air.draw(); far.draw(frame.t, camera)
        for (const part of parts) run(part, "draw")
        // The lights, the portal and the main lens change what is visible,
        // never where it stands. Walk the finished scene once for them all.
        if (auto) { scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false }
        // Count both lenses of a portal and both temple passes in the view.
        // The earlier water maps and later grading remain in the total alone,
        // and so does the inside of a dive: while it covers the picture, main can read 0.
        const render = renderer.info.render, beforeLight = render.triangles
        lit?.draw?.(frame) // the light's own view of the finished shapes
        const beforeView = render.triangles
        frame.shadowTriangles = beforeView - beforeLight
        renderer.setRenderTarget(post.scene); renderer.clear(); if (water.temple?.on) water.temple.draw(scene, forget); else renderer.render(scene, camera); forget(post.scene)
        frame.mainTriangles = render.triangles - beforeView
        lit?.after?.(frame)
        for (const part of parts) run(part, "after") // passes that need the finished depth, such as shafts
        post.smoothed() // shade and shafts, together: the dive reads them before post.draw's own work
        post.look?.({near: camera.near, far: camera.far, lead: frame.lead.position, camera, medium: water.plane?.light ?? water.medium, stage: water.stage, frame})
        post.draw(pictures); pictures++
      } catch (error) { suspect(error); failed(error) }
      finally { scene.matrixWorldAutoUpdate = auto }
    },
    dispose() { gone = true; for (const list of [jobs, needs, hidden, guests]) list.clear(); resume?.(); warm.dispose(); ctx.make.stop(); came.clear(); for (const part of parts) part.dispose?.(); lit?.dispose?.(); caustics.dispose(); medium.dispose(); air.dispose(); far.dispose(); post.dispose(); sky.geometry.dispose(); sky.material.dispose(); renderer.dispose() },
  }
}
