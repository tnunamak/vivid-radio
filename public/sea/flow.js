// Matter that flows: now and then the whole picture is one colossal slow body of luminous stuff, 160 m long. It gathers out of the far, is swum
// up to, opens from inside on the song's great moment, and is swum through: it parts round the jellyfish and closes behind it.
//
// How it is made is in flow-matter.js. Here is when it comes, where it is, what it hears, what colour it has, and how it gets into the picture.
// It offers itself to the ride as a wonder that comes (water.places), so the lens holds it. And stuff can drift, so it is the body that sees to it
// that the lead is before it when the moment comes, and in it afterwards.
//   water.flow = {shown 0..1, x, y, z, far, until, moment, opens}     until: seconds to the next one. The other parts read it, nobody writes
import {createMatter} from "./flow-matter.js"

export const COMES = 30, AFTER = 34, FAR = 165, BESIDE = 88, UNIT = 40 // seconds before and after the moment; metres off when it gathers and at the moment itself; metres in one length of the body
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const ID = 6e11, SHAPES = [3, 7, 42, 11, 77]

/** The moments of a song that get a body: the greatest that is free, and one more a good while from it. None in the first breaths of a song, none
 * round the fall (dive.js) or the crossing into other colours (geometry-plane.js), which have moments of their own. Where the plan knows of no free one, a quiet minute gets it. */
export function momentsFor(cues, from, ends = Infinity, fall = null, crossing = null) {
  const free = t => t > from + 34 && t < ends - 14 && !(fall !== null && t > fall - 32 && t < fall + 36) && !(crossing !== null && Math.abs(t - crossing) < 34), may = cues.filter(c => free(c.t)).sort((a, b) => b.size - a.size || a.t - b.t).map(c => c.t)
  const first = may[0] ?? [60, 82, 104, 126, 148].map(x => x + from).find(free); if (first === undefined) return []
  const second = may.find(t => Math.abs(t - first) > 85) ?? [first + 105, first - 105].find(free); return [first, second].filter(t => t !== undefined).sort((a, b) => a - b)
}
/** How far the body wants to stand from the lead, s seconds after the moment: nearer and nearer, and then the lead goes through it. */
export const distanceAt = s => s < 0 ? BESIDE + (FAR - BESIDE) * ss(0, COMES, -s) : BESIDE - 6.4 * Math.max(0, s - 4)
export const openAt = s => .9 * ss(0, 4.5, s) * (1 - .6 * ss(12, 26, s)), glowAt = s => ss(-.3, 1.6, s) * (1 - ss(7, 22, s))
export const shownAt = s => ss(-COMES, -COMES + 7, s) * (1 - ss(AFTER - 7, AFTER, s))

export function create(ctx) {
  const {THREE, renderer, water, post, quality, random, seed} = ctx, phone = quality.name === "phone", V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group()
  const n = 32 ** 3, M = createMatter({THREE, renderer, seed: SHAPES[Math.floor(random() * SHAPES.length)], noise: {flow: new Uint8Array(n * 4), lumps: new Uint8Array(n * 2)}, size: phone ? {x: 72, y: 48, z: 48, across: 8} : {x: 96, y: 64, z: 72, across: 9}, steps: phone ? 30 : 52})
  let filled = false; ctx.make("flow", [11], noise => { M.fill(noise); filled = true })
  const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false}); post.fit((w, h) => target.setSize(Math.max(1, Math.round(w / (phone ? 4 : 2))), Math.max(1, Math.round(h / (phone ? 4 : 2)))))
  // Laid over all that is solid, before all glass, just beyond the lead, so its outline is never the small picture's.
  const own = {uBody: {value: target.texture}, uDeep: {value: .9}, uOne: {value: 1}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: own, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "uniform float uDeep; varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,uDeep,1.);}",
    fragmentShader: "uniform sampler2D uBody; varying vec2 v; void main(){ vec2 e=.5/vec2(textureSize(uBody,0)),f=vec2(e.x,-e.y); gl_FragColor=.25*(texture2D(uBody,v+e)+texture2D(uBody,v-e)+texture2D(uBody,v+f)+texture2D(uBody,v-f)); }"}))
  sheet.frustumCulled = false; sheet.renderOrder = -62; sheet.userData.shadow = false; sheet.visible = false; object.add(sheet)
  ctx.aside(ctx.late, target, M.passes)

  const state = water.flow = {shown: 0, x: 0, y: 0, z: 0, far: 1e3, until: Infinity, moment: null, opens: 0}, at = V(), want = V(), way = V(0, 0, 1), toward = V(), sun = V(0, 1, 0), lamp = V(), past = V(), trail = Array.from({length: 24}, () => V()), turn = new THREE.Matrix4(), back = new THREE.Matrix4(), m4 = new THREE.Matrix4()
  const L = M.look, F = M.fold, tone = new THREE.Color(), cast = new THREE.Color(), other = new THREE.Color()
  let cues = null, from = 0, next = null, last = -1e3, looked = 0, on = false, t = 0, gone = -1, swell = 0, steps = 0, dim = 1, visits = 0, begun = 0, asked = false
  const busy = () => !!(water.match?.on || water.dive?.active || water.plane?.active || water.portal?.lead || water.portal?.cam)
  const stands = ctx.prepare?.(object, () => on ? 0 : Number.isFinite(state.until) ? Math.max(1, state.until) : Infinity)
  // Strong colours of the same hue: what is half lit is deeper, never greyer
  const deep = (v, c, k) => { const top = Math.max(c.r, c.g, c.b, 1e-4); v.set((c.r / top) ** 2 * k, (c.g / top) ** 2 * k, (c.b / top) ** 2 * k) }, light = (v, c, k) => { const top = Math.max(c.r, c.g, c.b, 1e-4); v.set(c.r / top * k, c.g / top * k, c.b / top * k) }
  const paint = () => { const u = water.uniforms, S = water.sun, pale = water.medium?.pale ?? 0
    cast.setRGB(S?.r ?? 1, S?.g ?? .8, S?.b ?? .6); tone.copy(u.uShallow.value).lerp(u.uNightShallow.value, .5); const top = Math.max(cast.r, cast.g, cast.b), t2 = Math.max(tone.r, tone.g, tone.b, 1e-4); cast.setRGB(Math.pow(cast.r / top, 1.4), Math.pow(cast.g / top, 1.4), Math.pow(cast.b / top, 1.4)); other.setRGB(Math.pow(tone.r / t2, .7), Math.pow(tone.g / t2, .7), Math.pow(tone.b / t2, .7))
    light(L.uLit.value, cast, 1.25); deep(L.uMid.value, cast, .26); L.uMid.value.x += .05; L.uMid.value.z += .09; light(L.uLitB.value, other, .95); deep(L.uMidB.value, other, .20); light(L.uRim.value, cast, .7); light(L.uInner.value, cast, 2.1); L.uInner.value.x += .5; L.uInner.value.y += .3
    light(L.uShade.value, u.uNightDeep.value, .016 + .10 * pale) }
  // The next moment: the one the song's arc names, or the greatest that the plan knows.
  const choose = () => { if (water.flowTest) return last < 0 ? water.flowTest : null // inspection: a body at a set second
    const arc = water.arc?.moment; if (arc && arc.in > COMES * .6 && arc.in < COMES + 4) return t + arc.in
    if (looked++ % 30 === 0) next = momentsFor(water.cues ?? [], from, water.ends, water.dive?.next ?? null, water.plane?.at ?? null).find(m => m - COMES > t - 9 && m > last + 75) ?? null
    return next }
  const appear = (moment, lead, camera) => { on = true; visits++; asked = false; state.moment = moment; begun = t; camera.getWorldDirection(way); way.y *= .25; way.addScaledVector(lead.velocity, .08).normalize(); at.copy(lead.position).addScaledVector(way, distanceAt(t - moment)); at.y += 8
    turn.makeRotationY(Math.atan2(way.x, way.z) + (random() < .5 ? .35 : 2.79)); back.copy(turn).invert(); for (const p of trail) p.copy(lead.position); steps = 0; dim = 1; lampAt(1) }
  const lampAt = k => { const S = water.sun; if (S && S.power > 0) lamp.set(S.x, S.y, S.z).sub(at).normalize(); else lamp.copy(water.uniforms.uSun.value); sun.lerp(lamp, k).normalize() }

  // Open water for it. Small worlds in its room and on the way to it are left out of the sea while it is here, as calm.js does it: each from a moment when
  // no lens has it, and it comes back the same way. Those that are in the picture stay, and stand before it as dark outlines.
  const out = new Map(), lens = new THREE.Frustum(), ball = new THREE.Sphere(), mid = V()
  const unseen = (w, camera) => { ball.center.set(w.x, w.y, w.z); ball.radius = w.R * 1.7 + 12; return ball.center.distanceTo(camera.position) - w.R * 1.4 > (w.vast ? 126 : 86) || !lens.intersectsSphere(ball) }
  const clearing = (camera, lead) => { const {atlas} = water; if (!atlas?.centres || water.match?.on) return; camera.updateMatrixWorld(); lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let changed = false
    if (on && t - state.moment < 14) { const leave = w => { if (w.id !== water.stage?.id && !out.has(w.id) && unseen(w, camera)) { (atlas.hidden ??= new Set()).add(w.id); out.set(w.id, w); changed = true } }
      atlas.centres(at.x, at.y, at.z, 58, t, leave); mid.lerpVectors(lead.position, at, .5); atlas.centres(mid.x, mid.y, mid.z, 46, t, leave) }
    else for (const [id, w] of out) if (unseen(w, camera)) { atlas.hidden?.delete(id); out.delete(id); changed = true }
    if (changed) atlas.changes++ }
  const places = water.places
  water.places = (x, y, z, reach, out) => { let count = places ? places(x, y, z, reach, out) ?? out.length : 0, s = t - state.moment; if (!on || dim < .5 || s > 22) return count
    const d = Math.hypot(at.x - x, at.y - y, at.z - z); if (d > reach) return count; const o = out[count] ?? {}, open = ss(3, 8, s); o.id = ID + visits; o.x = at.x; o.y = at.y; o.z = at.z; o.radius = 36 - 24 * open; o.kind = "wonder"; o.seed = .61; o.focus = undefined; o.through = undefined; o.comes = s < 2; o.hold = (BESIDE - 4) * (1 - open) + 13 * open
    o.changeFrom = state.moment - 20; o.changeTo = state.moment + 12 // the ride stays for the moment, and for the way in
    let i = count++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o; return count }

  return {
    object,
    step({t: now, dt, music, lead, camera}) {
      t = now; if (water.cues !== cues) { from = cues ? t : 0; cues = water.cues; looked = 0 }
      const moment = on ? state.moment : choose(); state.until = on ? 0 : moment === null ? Infinity : moment - COMES - t
      if ((on || out.size) && steps++ % 40 === 0) clearing(camera, lead)
      if (!on) { state.shown = 0; if (moment === null || t < moment - COMES || !filled || busy()) return
        appear(moment, lead, camera) }
      const s = t - state.moment; if (s > -24 && s < 0 && !asked) asked = water.arc?.claim?.("flow", state.shown) === true
      dim += ((busy() ? 0 : 1) - dim) * Math.min(1, dt * 2.5); state.shown = shownAt(s) * dim * ss(1.6, 7, t - begun)
      if (s > AFTER) { on = false; last = state.moment; looked = 0; state.shown = 0; state.moment = null; return }
      // It keeps its place by drifting. Once the lead is in it, it lies still and is swum through.
      const D = distanceAt(s); if (D > 20) { camera.getWorldDirection(toward); toward.y *= .25; way.addScaledVector(toward.normalize(), dt * .55 * ss(0, 20, D - 20)).normalize() }
      want.copy(lead.position).lerp(camera.position, ss(20, 60, D)).addScaledVector(way, D + 7 * ss(20, 60, D)); want.y += 5 * ss(20, 60, D); want.sub(at); const d = want.length(), most = (3 + 15 * ss(4, 40, d) * ss(20, 60, D)) * (s > 3 ? ss(-60, 30, D) : 1); if (d > 1e-3) at.addScaledVector(want, Math.min(most * dt, d * dt * .9) / d)
      swell += ((music.low ?? 0) * .9 - .25 + .25 * (music.hitSwell ?? 0) - swell) * Math.min(1, dt * .9); lampAt(Math.min(1, dt * .5))
      if (steps % 10 === 0) { trail.unshift(trail.pop().copy(lead.position)) } past.copy(trail[23])
      if (water.stage && state.shown > .3) water.stage.crowd += (Math.min(water.stage.crowd, .28) - water.stage.crowd) * Math.min(1, dt * 2) // the rest of the world holds back
      state.x = at.x; state.y = at.y; state.z = at.z; state.far = at.distanceTo(camera.position); state.opens = openAt(s)
    },
    draw({camera, lead}) {
      sheet.visible = false; if (!on || stands && !stands()) return
      const moment = state.moment; F.uSun.value.copy(sun).transformDirection(back)
      M.at(t, when => { const s = when - moment; F.uOpen.value = openAt(s); F.uGlow.value = glowAt(s); F.uSwell.value = swell - 2.4 * (1 - ss(-COMES, -COMES + 13, s)) - 1.2 * ss(AFTER - 9, AFTER, s) }, gone !== moment) // it gathers out of nothing and thins away again
      gone = moment; if (state.shown < .004) return
      paint(); const inside = (v, p) => v.copy(p).sub(at).applyMatrix4(back).divideScalar(UNIT); inside(L.uEye.value, camera.position); inside(L.uLead.value, lead.position); inside(L.uTrail.value, past)
      L.uRay.value.multiplyMatrices(m4.multiplyMatrices(back, camera.matrixWorld).setPosition(0, 0, 0), camera.projectionMatrixInverse); camera.getWorldDirection(toward); L.uFore.value.copy(toward).transformDirection(back)
      L.uUnit.value = UNIT; L.uGlow.value = glowAt(t - moment); L.uShown.value = state.shown; L.uDepth.value = post.scene.depthTexture; L.uSolid.value = 1; L.uLens.value.set(camera.near, camera.far); L.uDusk.value = .9; L.uDuskFrom.value = (camera.position.distanceTo(lead.position) + 4) / UNIT; M.draw(target)
      const z = Math.max(6, toward.dot(past.copy(lead.position).sub(camera.position)) + 3), e = camera.projectionMatrix.elements; own.uDeep.value = (e[10] * -z + e[14]) / z; sheet.visible = true
    },
    dispose() { for (const id of out.keys()) water.atlas?.hidden?.delete(id); if (places) water.places = places; M.dispose(); target.dispose(); sheet.geometry.dispose(); sheet.material.dispose() },
  }
}
