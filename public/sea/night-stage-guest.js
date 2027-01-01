// One other world behind the scenes: fetched, made, its shaders built one at a time, tried once, and thrown away again.
// A world is public/sea/night-NAME.js: create({THREE, renderer, quality, random, seed, width, height, plan}) -> {scene, eye, step, draw?, resize, dispose}.
// Whatever goes wrong in it is caught here. `failed` says so, and from then on it is never asked again.
import {createWarm} from "./warm.js"

const LONG = 90
const ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
/** What is known of the song when a world is made: its great moment, `at` seconds after the first picture. The real music comes with every step and may differ. */
export const foretell = at => Array.from({length: LONG * 60}, (_, n) => { const t = n / 60, gather = t < at ? ramp(at - 4, at - .4, t) : 0, after = t < at ? 0 : 1 - ramp(at + 10, at + 16, t)
  return {kick: 0, low: .3 + .4 * after, air: .3 + .3 * after, pres: .3 + .3 * after, beat: n % 36 === 0, hitKick: 0, hitSnare: 0, hitSwell: t >= at ? Math.exp(at - t) : 0, build: t < at ? ramp(at - 12, at, t) : 0, after, level: .4 + .45 * after, intimacy: .3, harmonic: .55, spark: .2 + .4 * after, airy: .5, gather, release: t >= at ? Math.max(0, 1 - (t - at) / 1.2) : 0, hush: 0} })

export function createGuest(ctx, {name, load}, {seed, release, likeTarget, whole}) {
  const {THREE, renderer, post, quality} = ctx, warm = createWarm(renderer), gl = renderer.getContext(), todo = []
  let state = "loading", world = null, module = null, age = 0, size = "", gone = false, waits = 0
  const fail = error => { if (gone || guest.failed) return; guest.failed = true; console.warn(`[jam] the other world "${name}" cannot be shown`, error) }
  const safely = f => { if (guest.failed || gone) return false
    const was = [renderer.getRenderTarget(), renderer.autoClear, renderer.getClearAlpha(), renderer.getClearColor(colour)], old = was[3].getHex(THREE.LinearSRGBColorSpace)
    try { f(); return true } catch (error) { fail(error); return false } finally { renderer.autoClear = was[1]; renderer.setClearColor(colour.setHex(old, THREE.LinearSRGBColorSpace), was[2]); renderer.setRenderTarget(was[0]) } }
  const colour = new THREE.Color(), stream = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })(seed)
  // A disc nearer than everything, unseen: where the opening home covers the world already, nothing of the world is painted.
  const lid = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({uniforms: {uAt: {value: new THREE.Vector4()}}, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: "uniform vec4 uAt; void main(){ gl_Position=vec4(uAt.xy+position.xy*uAt.zw,-1.,1.); }", fragmentShader: "void main(){ gl_FragColor=vec4(0.); }"})), lids = new THREE.Scene(); lid.frustumCulled = false; lids.add(lid)
  const fits = (w, h) => { const now = w + "x" + h; if (size !== now) { size = now; world.resize?.(w, h) } }
  const guest = {
    name, failed: false, get ready() { return state === "ready" && !guest.failed }, get state() { return state }, get age() { return age / 60 }, get light() { return world?.light },
    /** A little more of what has to be done before its first picture. Once a picture, never in a step. */
    prepare() {
      if (gone || guest.failed || state === "loading" || state === "ready") return
      if (state === "fetched") return safely(() => { // in one piece, for a world is made by one call
        const {w: width, h: height} = whole; world = module.create({THREE, renderer, quality, random: stream, seed, width, height, plan: foretell(release)}); size = width + "x" + height;
        if (!world?.scene || !world.eye || !world.step) throw Error("It is no world"); world.scene.traverse(o => { if (o.material && o.geometry) todo.push(o) }); state = "building" })
      if (state === "building") return safely(() => {
        const o = todo[0]; if (!o) { state = "trying"; return }
        const all = [o.material].flat(), programs = () => all.map(m => renderer.properties.get(m).currentProgram)
        if (!waits) { renderer.setRenderTarget(post.scene); renderer.compile({traverse: f => f(o), traverseVisible() {}}, world.eye, world.scene) }
        if (programs().some(p => p && !p.isReady()) && ++waits < 600) return
        waits = 0; for (const p of programs()) if (p && gl.getProgramParameter(p.program, gl.LINK_STATUS) === false) throw Error("Its program does not link")
        todo.shift(); if (!Array.isArray(o.material) && warm.cold(o, post.scene)) warm.draw(o, world.eye, post.scene) })
      if (state === "trying") safely(() => { // the whole of it once, small and unseen, with all it draws for itself
        while (gl.getError()) if (++waits > 9) break // somebody else's
        waits = 0; world.step({t: 0, dt: 1 / 60, n: 0, age: 0, music: foretell(99)[0]}); guest.draw(likeTarget(.1), null, [0, 0, .1, .1]); const error = gl.getError(); if (error) throw Error("GL error " + error); state = "ready" })
    },
    step(music) { const n = ++age; safely(() => world.step({t: n / 60, dt: 1 / 60, n, age: n / 60, music})) },
    /** Into a target of its own, or into the one the sea is drawn in. covered: middle and half sizes of a disc, in parts of the picture, that will be painted over. */
    draw(target, cut = null, covered = null) { return safely(() => {
      fits(target.width, target.height); world.draw?.()
      renderer.autoClear = true; renderer.setClearColor(0, 1); target.scissorTest = !!cut; if (cut) target.scissor.set(...cut); else target.scissor.set(0, 0, target.width, target.height)
      try { renderer.setRenderTarget(target); if (covered) { lid.material.uniforms.uAt.value.set(...covered); renderer.render(lids, world.eye); renderer.autoClear = false } renderer.render(world.scene, world.eye) } finally { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height) } }) },
    dispose() { if (gone) return; gone = true; todo.length = 0; warm.dispose(); lid.geometry.dispose(); lid.material.dispose(); try { world?.dispose?.() } catch (error) { console.warn(`[jam] "${name}" left something behind`, error) } world = null },
  }
  Promise.resolve().then(load).then(m => { if (gone) return; if (typeof m?.create !== "function") throw Error("It is no world"); module = m; state = "fetched" }).catch(fail)
  return guest
}
