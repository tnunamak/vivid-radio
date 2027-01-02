// One other world behind the scenes: fetched, made, its shaders built one at a time, tried once, and thrown away again.
// A world is public/sea/night-NAME.js: create({THREE, renderer, quality, random, seed, width, height, plan}) -> {scene, eye, step, draw?, resize, dispose}.
// No world may stop the picture while it is made, so create may hand over its work in pieces: function* create(...) yields between them and returns the world (night-pieces.js
// helps). `yield false` says that there is nothing to do before the next picture, `yield "a shader"` that the next piece asks for one; another word, as in yield "stones", only names the piece that ends there, for the tools. Three rules:
// the random numbers come in the same order as in one piece; where it yields, the renderer has the target it had before; and whatever it draws with or into before its last yield
// (targets, geometries, materials) also goes into the list `kept` that it is given, for a song can go on without it, and then that is freed here. scripts/night/same.mjs proves all three.
// Whatever goes wrong in it is caught here. `failed` says so, and from then on it is never asked again.
import {createWarm} from "./warm.js"

const LONG = 90
const SPARE = 3 // thousandths of a second of each picture, for making a world
// Most Android phones draw nothing while they build a shader, however early it was asked for. There each is a stop of its own: one at a time, APART seconds and more between two of them
// (and after any other stop), where the picture turns least, and none in the last HUSH seconds before the opening. What is not done by then waits for the next great moment.
const APART = 1, HUSH = 10
/** When the next shader may be built. turned: how far the lens has turned since the last picture (null: there was none). left: seconds to the opening. many: so many shaders are still to come. */
export function createTurns(now) {
  let last = now(), stopped = last, own = last, usual = 0, calm = false, one = 1 / 30 // usual: how fast the lens turns as a rule; one: how long a picture takes as a rule
  return {
    picture(turned) { const t = now(), dt = t - last; last = t; if (!(dt > 0)) return
      const stop = dt > Math.max(.12, one * 2.5); one += (Math.min(dt, one * 3) - one) * .1 // a tenth of a second now and then is no stop, nor is a slow picture where all are slow
      if (stop || turned === null) { if (stop) stopped = t; calm = false; return }
      const speed = turned / dt; usual += (speed - usual) * Math.min(1, dt / 3); calm = speed <= Math.max(.02, usual * .85) },
    // A calm moment, if one comes before this shader's share of the time is over. Two shares more than shaders: one for the first look at the whole, and one to spare
    may(left, many) { return left > HUSH && last - own >= APART && (this.calm || last - own >= Math.min(4, (left - HUSH) / (many + 2))) },
    built() { own = stopped = now() }, get calm() { return calm && last - stopped >= APART },
  }
}
const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
/** What is known of the song when a world is made: its great moment, `at` seconds after the first picture. The real music comes with every step and may differ. */
export const foretold = (at, n) => { const t = n / 60, gather = t < at ? ramp(at - 4, at - .4, t) : 0, after = t < at ? 0 : 1 - ramp(at + 10, at + 16, t)
  return {kick: 0, low: .3 + .4 * after, air: .3 + .3 * after, pres: .3 + .3 * after, beat: n % 36 === 0, hitKick: 0, hitSnare: 0, hitSwell: t >= at ? Math.exp(at - t) : 0, build: t < at ? ramp(at - 12, at, t) : 0, after, level: .4 + .45 * after, intimacy: .3, harmonic: .55, spark: .2 + .4 * after, airy: .5, gather, release: t >= at ? Math.max(0, 1 - (t - at) / 1.2) : 0, hush: 0} }
export const foretell = at => Array.from({length: LONG * 60}, (_, n) => foretold(at, n))

export function createGuest(ctx, {name, load}, {seed, release, likeTarget, whole, mask = null}) { // mask: a thing of the stage that is built with a place's own. The place does not need it: if the card refuses it, it is left out
  const {THREE, renderer, post, quality} = ctx, warm = createWarm(renderer), gl = renderer.getContext(), todo = []
  let state = "loading", world = null, module = null, age = 0, size = "", gone = false, waits = 0
  const fail = error => { if (gone || guest.failed) return; guest.failed = true; console.warn(`[jam] the other world "${name}" cannot be shown`, error) }
  const safely = f => { if (guest.failed || gone) return false
    const was = [renderer.getRenderTarget(), renderer.autoClear, renderer.getClearAlpha(), renderer.getClearColor(colour)], old = was[3].getHex(THREE.LinearSRGBColorSpace)
    try { f(); return true } catch (error) { fail(error); return false } finally { renderer.autoClear = was[1]; renderer.setClearColor(colour.setHex(old, THREE.LinearSRGBColorSpace), was[2]); renderer.setRenderTarget(was[0]) } }
  const colour = new THREE.Color(), stream = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })(seed)
  // A disc nearer than everything, unseen: where the opening home covers the world already, nothing of the world is painted.
  const lid = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({uniforms: {uAt: {value: new THREE.Vector4()}}, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: "uniform vec4 uAt; void main(){ gl_Position=vec4(uAt.xy+position.xy*uAt.zw,-1.,1.); }", fragmentShader: "void main(){ gl_FragColor=vec4(0.); }"})), lids = new THREE.Scene(); lid.frustumCulled = false; lids.add(lid)
  const kept = []; let work = null, asks = false, turns = null
  const dear = !gl.getExtension("KHR_parallel_shader_compile"), looked = new THREE.Quaternion(0, 0, 0, 0), count = () => renderer.info.programs?.length ?? 0, known = new Set()
  const fresh = o => { const key = [o.material].flat().map(m => [!!o.isInstancedMesh, !!o.instanceColor, m.side, m.transparent, m.blending, m.alphaTest, m.vertexColors, m.fog, JSON.stringify(m.defines ?? ""), m.isShaderMaterial ? m.vertexShader + m.fragmentShader : m.uuid].join()).join(); return known.has(key) ? null : key }
  function* make() {
    const plan = [], {w: width, h: height} = whole; for (let n = 0; n < LONG * 60; n++) { plan.push(foretold(release, n)); if (n % 600 === 599) yield }
    size = width + "x" + height; const made = module.create({THREE, renderer, quality, random: stream, seed, width, height, plan, kept}); world = typeof made?.next === "function" ? yield* made : made; yield
    if (!world?.scene || !world.eye || !world.step) throw Error("It is no world"); for (const part of [world.scene, world.front]) part?.traverse(o => { if (o.material && o.geometry) todo.push(o) }); todo.push(lid); if (mask && world.place && !mask.userData.ready) todo.push(mask)
  }
  const fits = (w, h) => { const now = w + "x" + h; if (size !== now) { size = now; world.resize?.(w, h) } }
  const guest = {
    name, failed: false, dear /* on a phone that stops for each of its shaders: made once, it is kept until it is seen */, missed: 0, get ready() { return state === "ready" && !guest.failed }, get state() { return state }, get age() { return age / 60 }, get turns() { return turns }, get light() { return world?.light }, /** what passes between her and the lens (night-her.js) */ get front() { return gone || guest.failed ? null : world?.front ?? null }, get place() { return world?.place ?? null }, get eye() { return world?.eye },
    /** A little more of what has to be done before its first picture. Once a picture, never in a step. left: seconds to the opening; without it there is no regard for a phone that stops, and everything comes at once, as the tools want it. */
    prepare(left = null) {
      if (gone || guest.failed || state === "loading" || state === "ready") return
      const slow = dear && left !== null ? turns ??= createTurns(() => ctx.water.uniforms.uTime.value) : null; if (slow) { turns.picture(looked.lengthSq() ? looked.angleTo(ctx.camera.quaternion) : null); looked.copy(ctx.camera.quaternion) }
      if (state === "fetched") { work = make(); state = "making" }
      if (state === "making") return safely(() => { // at least one piece, and another only if one as long as those before it still fits
        if (asks && slow && !slow.may(left, 12)) return
        const began = performance.now(); let n = 0, spent = 0; while (!n || spent + spent / n < SPARE) { const had = count(), r = work.next(); if (slow && count() > had) slow.built(); asks = r.value === "a shader"; if (asks && slow) return; if (r.done) { work = null; state = "building" } if (r.done || r.value === false) return; n++; spent = performance.now() - began } })
      if (state === "building") return safely(() => {
        const o = todo[0]; if (!o) { state = "trying"; return }
        const key = slow && fresh(o); if (key && !slow.may(left, new Set(todo.map(fresh).filter(Boolean)).size)) return
        const had = count(), all = [o.material].flat(), programs = () => all.map(m => renderer.properties.get(m).currentProgram)
        if (!waits) { renderer.setRenderTarget(post.scene); renderer.compile({traverse: f => f(o), traverseVisible() {}}, world.eye, world.scene) }
        if (programs().some(p => p && !p.isReady()) && ++waits < 600) return
        waits = 0; const broken = programs().some(p => p && gl.getProgramParameter(p.program, gl.LINK_STATUS) === false); if (broken && o !== mask) throw Error("Its program does not link")
        todo.shift(); if (o === mask) { mask.userData.ready = !broken; if (broken) return } if (!Array.isArray(o.material) && warm.cold(o, post.scene)) warm.draw(o, world.eye, post.scene); if (slow) { if (count() > had) slow.built(); known.add(key) } })
      if (state === "trying" && (!slow || slow.may(left, 1))) safely(() => { // the whole of it once, small and unseen, with all it draws for itself
        while (gl.getError()) if (++waits > 9) break // somebody else's
        waits = 0; world.step({t: 0, dt: 1 / 60, n: 0, age: 0, music: foretold(99, 0)}); guest.draw(likeTarget(.1), null, [0, 0, .1, .1]); const error = gl.getError(); if (error) throw Error("GL error " + error); state = "ready" })
    },
    /** her: where the jellyfish stands in the picture and how she shines, for a world that answers her (night-her.js). */
    step(music, her) { const n = ++age; safely(() => world.step({t: n / 60, dt: 1 / 60, n, age: n / 60, music, her})) },
    /** Into a target of its own, or into the one the sea is drawn in. covered: middle and half sizes of a disc, in parts of the picture, that will be painted over.
     *  clear: how solid the picture is where nothing stands. eye: called before, to lend the world another eye; it returns what gives it back. under: called first of all, to draw what shows wherever the world leaves the picture free. */
    draw(target, cut = null, covered = null, {clear = 1, eye = null, under = null} = {}) { return safely(() => {
      fits(target.width, target.height); world.draw?.()
      const back = eye?.(); renderer.autoClear = true; renderer.setClearColor(0, clear); target.scissorTest = !!cut; if (cut) target.scissor.set(...cut); else target.scissor.set(0, 0, target.width, target.height)
      try { renderer.setRenderTarget(target); if (under) { renderer.clear(); renderer.autoClear = false; under(); renderer.setRenderTarget(target); renderer.clearDepth() } if (covered) { lid.material.uniforms.uAt.value.set(...covered); renderer.render(lids, world.eye); renderer.autoClear = false } renderer.render(world.scene, world.eye) } finally { back?.(); target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height) } }) },
    dispose() { if (gone) return; gone = true; todo.length = 0; warm.dispose(); lid.geometry.dispose(); lid.material.dispose(); try { if (work) { work.return(); for (const o of kept) o.dispose() } world?.dispose?.() } catch (error) { console.warn(`[jam] "${name}" left something behind`, error) } world = work = null },
  }
  Promise.resolve().then(load).then(m => { if (gone) return; if (typeof m?.create !== "function") throw Error("It is no world"); module = m; state = "fetched" }).catch(fail)
  return guest
}
