// Matter that flows: now and then one colossal slow body of glowing gas stands behind everything, 160 m long. It gathers out of the far, is swum
// up to, opens from inside on the song's great moment, and is swum through: it parts round the jellyfish and closes behind it.
//
// How it is made is in flow-matter.js. Here is when it comes, where it is, what it hears, what colour it has, and how it gets into the picture.
// The ride, the worlds and their light stay as they are: when it pulled the ride to itself and darkened the rest, people missed what it replaced. Stuff
// can drift, so it is the body that sees to it that the lead is before it when the moment comes, and in it afterwards.
//   water.flow = {shown 0..1, x, y, z, far, until, moment, opens}     until: seconds to the next one. The other parts read it, nobody writes
import {createMatter} from "./flow-matter.js"

export const COMES = 30, AFTER = 34, FAR = 165, BESIDE = 88, UNIT = 40 // seconds before and after the moment; metres off when it gathers and at the moment itself; metres in one length of the body
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const SHAPES = [3, 7, 42, 11, 77]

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
  const n = 32 ** 3, M = createMatter({THREE, renderer, seed: SHAPES[Math.floor(random() * SHAPES.length)], noise: {flow: new Uint8Array(n * 4), lumps: new Uint8Array(n * 2)}, size: phone ? {x: 72, y: 48, z: 48, across: 8} : {x: 96, y: 64, z: 72, across: 9}, steps: phone ? 30 : 76})
  let filled = false; ctx.make("flow", [11], noise => { M.fill(noise); filled = true })
  const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false}); post.fit((w, h) => target.setSize(Math.max(1, Math.round(w / (phone ? 4 : 1))), Math.max(1, Math.round(h / (phone ? 4 : 1)))))
  // Laid over all that is solid, before all glass, just beyond the lead, so its outline is never the small picture's.
  const own = {uBody: {value: target.texture}, uDeep: {value: .9}, uOne: {value: 1}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: own, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "uniform float uDeep; varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,uDeep,1.);}",
    fragmentShader: "uniform sampler2D uBody; varying vec2 v; void main(){ vec2 e=.5/vec2(textureSize(uBody,0)),f=vec2(e.x,-e.y); gl_FragColor=.25*(texture2D(uBody,v+e)+texture2D(uBody,v-e)+texture2D(uBody,v+f)+texture2D(uBody,v-f)); }"}))
  sheet.frustumCulled = false; sheet.renderOrder = -62; sheet.userData.shadow = false; sheet.visible = false; object.add(sheet)
  // Small stars that hang in it: sharp points near and far, which give the soft stuff its size
  const many = phone ? 260 : 520, spots = new Float32Array(many * 3), size = new Float32Array(many); for (let i = 0; i < many; i++) { const a = random() * 6.283, h = random() * 2 - 1, q = Math.sqrt(1 - h * h), r = Math.cbrt(random()); spots.set([Math.cos(a) * q * r * M.half.x * .95, h * r * M.half.y * .95, Math.sin(a) * q * r * M.half.z * .95], i * 3); size[i] = .35 + 1.3 * random() ** 5 }
  const sky = new THREE.BufferGeometry(); sky.setAttribute("position", new THREE.BufferAttribute(spots, 3)); sky.setAttribute("size", new THREE.BufferAttribute(size, 1))
  const shine = {uShown: own.uOne, uTall: {value: 540}, uT: {value: 0}, uTint: {value: V(1, .8, .6)}, uCold: {value: V(.6, .8, 1.3)}, uHeart: {value: M.look.uHeart.value}}
  const stars = new THREE.Points(sky, new THREE.ShaderMaterial({uniforms: shine, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float size; uniform float uShown,uTall,uT; uniform vec3 uTint,uCold,uHeart; varying vec3 c; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float d=-p.z,w=size*uTall*.55/max(d,8.); gl_PointSize=clamp(w,1.6,uTall*.02); float r=distance(position,uHeart); c=mix(uTint,uCold,smoothstep(.4,1.5,r))*uShown*min(w*w/2.56,3.)*(.75+.25*sin(uT*.7+size*91.))*smoothstep(8.,22.,d)*1.6; }",
    fragmentShader: "varying vec3 c; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; gl_FragColor=vec4(c*(1.-r)*(1.-r),1.); }"})); stars.frustumCulled = false; stars.renderOrder = -61.5; stars.userData.shadow = false; stars.visible = false; stars.matrixAutoUpdate = false; object.add(stars)
  ctx.aside(ctx.late, target, M.passes)

  const state = water.flow = {shown: 0, x: 0, y: 0, z: 0, far: 1e3, until: Infinity, moment: null, opens: 0}, at = V(), want = V(), way = V(0, 0, 1), toward = V(), sun = V(0, 1, 0), lamp = V(), past = V(), trail = Array.from({length: 24}, () => V()), turn = new THREE.Matrix4(), back = new THREE.Matrix4(), m4 = new THREE.Matrix4()
  const L = M.look, F = M.fold, tone = new THREE.Color(), cast = new THREE.Color()
  let cues = null, from = 0, next = null, last = -1e3, looked = 0, on = false, t = 0, gone = -1, swell = 0, steps = 0, dim = 1, begun = 0, asked = false
  const busy = () => !!(water.match?.on || water.dive?.active || water.plane?.active || water.portal?.lead || water.portal?.cam)
  const stands = ctx.prepare?.(object, () => on ? 0 : Number.isFinite(state.until) ? Math.max(1, state.until) : Infinity)
  // Strong colours of the same hue: what is half lit is deeper, never greyer
  const deep = (v, c, k) => { const top = Math.max(c.r, c.g, c.b, 1e-4); v.set((c.r / top) ** 2 * k, (c.g / top) ** 2 * k, (c.b / top) ** 2 * k) }, light = (v, c, k) => { const top = Math.max(c.r, c.g, c.b, 1e-4); v.set(c.r / top * k, c.g / top * k, c.b / top * k) }
  const ember = {core: V(3.2, 2.2, 1.25), lit: V(2.1, .95, .55), mid: V(.55, .16, .80), midB: V(.06, .40, .85), rim: V(1.6, 1.0, .8)}
  const pure = (c, k) => { const low = Math.min(c.r, c.g, c.b) * k; c.r -= low; c.g -= low; c.b -= low }
  const paint = () => { const u = water.uniforms, S = water.sun, pale = water.medium?.pale ?? 0
    // The light is the sun's with its grey taken out, so a pearl sun is a rose one here; and a yellow is never let turn to green on a cloud.
    cast.setRGB(S?.r ?? 1, S?.g ?? .8, S?.b ?? .6); pure(cast, .74); if (cast.b < cast.r) cast.g = Math.min(cast.g, cast.r * .70); tone.copy(u.uMid.value).lerp(u.uNightShallow.value, .5); pure(tone, .6)
    // Cream at the heart, rose round it, violet and then the blue of open water outside: each leans towards the light and the medium of this world
    L.uInner.value.copy(ember.core); light(L.uLit.value, cast, 1.7); L.uLit.value.lerp(ember.lit, .65); deep(L.uMid.value, cast, .6); L.uMid.value.lerp(ember.mid, .85); light(L.uMidB.value, tone, .8); L.uMidB.value.lerp(ember.midB, .6); light(L.uRim.value, cast, 1.4); L.uRim.value.lerp(ember.rim, .5)
    deep(L.uShade.value, tone, .012 + .16 * pale); L.uAir.value.copy(L.uMidB.value).multiplyScalar(.12) }
  // The next moment: the one the song's arc names, or the greatest that the plan knows.
  const choose = () => { if (water.flowTest) return last < 0 ? water.flowTest.at : null // inspection: {at: a set second, tune(uniforms) before each picture}
    const arc = water.arc?.moment; if (arc && arc.in > COMES * .6 && arc.in < COMES + 4) return t + arc.in
    if (looked++ % 30 === 0) next = momentsFor(water.cues ?? [], from, water.ends, water.dive?.next ?? null, water.plane?.at ?? null).find(m => m - COMES > t - 9 && m > last + 75) ?? null
    return next }
  const appear = (moment, lead, camera) => { on = true; asked = false; state.moment = moment; begun = t; camera.getWorldDirection(way); way.y *= .25; way.addScaledVector(lead.velocity, .08).normalize(); at.copy(lead.position).addScaledVector(way, distanceAt(t - moment)); at.y += 8
    turn.makeRotationY(Math.atan2(way.x, way.z) + (random() < .5 ? .35 : 2.79)); back.copy(turn).invert(); at.sub(heart(camera)); for (const p of trail) p.copy(lead.position); steps = 0; dim = 1; lampAt(1) }
  // Its heart, not its middle, is what stands before the lens: all of the way in an upright picture, which is narrow, and half of it in a wide one.
  const core = V(), heart = camera => core.copy(L.uHeart.value).applyMatrix4(turn).multiplyScalar(UNIT * (camera.aspect < 1 ? .95 : .5))
  const lampAt = k => { const S = water.sun; if (S && S.power > 0) lamp.set(S.x, S.y, S.z).sub(at).normalize(); else lamp.copy(water.uniforms.uSun.value); // From its own side, but always across the picture, so that one half is lit and the other lies in shade
    lamp.addScaledVector(way, -lamp.dot(way)); if (lamp.lengthSq() < .05) lamp.set(way.z, .2, -way.x); lamp.normalize().addScaledVector(way, -.38); lamp.y += .22; lamp.normalize(); sun.lerp(lamp, k).normalize() }

  return {
    object,
    step({t: now, dt, music, lead, camera}) {
      t = now; if (water.cues !== cues) { from = cues ? t : 0; cues = water.cues; looked = 0 }
      const moment = on ? state.moment : choose(); state.until = on ? 0 : moment === null ? Infinity : moment - COMES - t
      if (on) steps++
      if (!on) { state.shown = 0; if (moment === null || t < moment - COMES || !filled || busy()) return
        appear(moment, lead, camera) }
      const s = t - state.moment; if (s > -24 && s < 0 && !asked) asked = water.arc?.claim?.("flow", state.shown) === true
      dim += ((busy() ? 0 : 1) - dim) * Math.min(1, dt * 2.5); state.shown = shownAt(s) * dim * ss(1.6, 7, t - begun)
      if (dim < .02 && state.far > FAR * 1.4) { on = false; looked = 0; state.shown = 0; state.moment = null; return } // another part has taken the lead far away: it lets go, and does not trail after
      if (s > AFTER) { on = false; last = state.moment; looked = 0; state.shown = 0; state.moment = null; return }
      // It keeps its place by drifting. Once the lead is in it, it lies still and is swum through.
      const D = distanceAt(s); if (D > 20) { camera.getWorldDirection(toward); toward.y *= .25; way.addScaledVector(toward.normalize(), dt * .55 * ss(0, 20, D - 20)).normalize() }
      want.copy(lead.position).lerp(camera.position, ss(20, 60, D)).addScaledVector(way, D + 7 * ss(20, 60, D)); want.y += 5 * ss(20, 60, D); want.sub(heart(camera)); want.sub(at); const d = want.length(), most = (3 + 15 * ss(4, 40, d) * ss(20, 60, D)) * (s > 3 ? ss(-60, 30, D) : 1); if (d > 1e-3) at.addScaledVector(want, Math.min(most * dt, d * dt * .9) / d)
      swell += ((music.low ?? 0) * .9 - .25 + .25 * (music.hitSwell ?? 0) - swell) * Math.min(1, dt * .9); lampAt(Math.min(1, dt * .5))
      if (steps % 10 === 0) { trail.unshift(trail.pop().copy(lead.position)) } past.copy(trail[23])
      state.x = at.x; state.y = at.y; state.z = at.z; state.far = at.distanceTo(camera.position); state.opens = openAt(s)
    },
    draw({camera, lead}) {
      sheet.visible = stars.visible = false; if (!on || stands && !stands()) return
      const moment = state.moment; F.uSun.value.copy(sun).transformDirection(back)
      M.at(t, when => { const s = when - moment; F.uOpen.value = openAt(s); F.uGlow.value = .72 + .5 * glowAt(s); F.uSwell.value = swell - 2.4 * (1 - ss(-COMES, -COMES + 13, s)) - 1.2 * ss(AFTER - 9, AFTER, s) }, gone !== moment) // it gathers out of nothing and thins away again
      gone = moment; if (state.shown < .004) return
      paint(); const inside = (v, p) => v.copy(p).sub(at).applyMatrix4(back).divideScalar(UNIT); inside(L.uEye.value, camera.position); inside(L.uLead.value, lead.position); inside(L.uTrail.value, past)
      L.uRay.value.multiplyMatrices(m4.multiplyMatrices(back, camera.matrixWorld).setPosition(0, 0, 0), camera.projectionMatrixInverse); camera.getWorldDirection(toward); L.uFore.value.copy(toward).transformDirection(back)
      L.uUnit.value = UNIT; L.uGlow.value = .16 + 1.1 * glowAt(t - moment); L.uShown.value = state.shown; L.uDepth.value = post.scene.depthTexture; L.uSolid.value = 1; L.uLens.value.set(camera.near, camera.far); water.flowTest?.tune?.(L); M.draw(target)
      const z = Math.max(6, toward.dot(past.copy(lead.position).sub(camera.position)) + 3), e = camera.projectionMatrix.elements; own.uDeep.value = (e[10] * -z + e[14]) / z; sheet.visible = stars.visible = true; own.uOne.value = state.shown; shine.uTall.value = post.scene.height; shine.uT.value = t; stars.matrix.copy(turn).scale(toward.setScalar(UNIT)).setPosition(at); stars.matrixWorldNeedsUpdate = true
    },
    dispose() { M.dispose(); target.dispose(); sheet.geometry.dispose(); sheet.material.dispose(); sky.dispose(); stars.material.dispose() },
  }
}
