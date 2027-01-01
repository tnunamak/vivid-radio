// Living ink. Somebody kneels on an endless sheet of paper in the evening and sets down one stroke with a long brush; the ink does not dry, it flows and curls and wanders.
// At the great moment all of it runs together and is a horse as large as the sky, which leaps over the one who drew it, before a vermilion sun. Later it flows apart again.
import {flow} from "./night-ink-flow.js"
import {strokes} from "./night-ink-brush.js"
import {horse} from "./night-ink-horse.js"
import * as S from "./night-ink-shaders.js"
export const about = {name: "ink", says: "somebody kneels on an endless sheet and sets down one black stroke that does not dry: the ink wanders, runs together, and is a horse as large as the sky that leaps before a red sun"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const DONE = 3.1, FIRST = [-.40, .44, -.22, .74, .02, .42, .26, .66], on = (i, s) => { const k = 1 - s; return k * k * k * FIRST[i] + 3 * k * k * s * FIRST[i + 2] + 3 * k * s * s * FIRST[i + 4] + s * s * s * FIRST[i + 6] }

export function create({THREE, renderer, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w)
  const plain = (w, h, type, repeat) => new THREE.WebGLRenderTarget(w, h, {type, depthBuffer: false, generateMipmaps: repeat, minFilter: repeat ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, wrapS: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping})
  const grain = plain(512, 512, THREE.UnsignedByteType, true), drawn = plain(4, 4, THREE.UnsignedByteType, false), low = V2(), size = V2(1, 1)
  const shared = {tGrain: {value: grain.texture}, tDrawn: {value: drawn.texture}, uLow: {value: low}, uSize: {value: size}}, water = flow(THREE, renderer, shared), w = water.u
  const u = {...shared, tI: w.tI, tV: w.tV, uDisc: w.uSun, uView: {value: V4(0, 0, 1, 1)}, uLamp: {value: V4(-.73, .04, .5, .10)}, uSim: {value: water.ok ? 1 : 0}, uGreat: {value: 0}, uWarp: {value: .05}, uDawn: {value: 1}, uRise: {value: 0}, uWritten: {value: 0}, uFirst: {value: 1}, uMan: {value: V4(-.62, 0, .3, 0)}, uTip: {value: V2(.7, 1.3)}, uTurn: {value: 0}, uGlow: {value: 1}}
  const shape = (geometry, vertexShader, fragmentShader, order, transparent) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, transparent, depthTest: false, depthWrite: false, extensions: {derivatives: true}, ...(transparent ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  const square = new THREE.PlaneGeometry(2, 2), paper = shape(water.quad, S.PAPER_VERT, S.PAPER_FRAG, 1, false), man = shape(square, S.MAN_VERT, S.MAN_FRAG, 2, true), bake = shape(water.quad, S.PAPER_VERT, S.GRAIN, 0, false), pen = strokes(THREE, 80, u); bake.visible = false
  scene.add(pen.mesh); if (water.ok) scene.add(...water.meshes)
  const own = random() * 10, desk = new THREE.Scene()
  let since = -1, home = 0, was = 0, wasKick = 0, kick = 0, level = 0, lowNote = 0, clock = 0, run = 0, wind = 0, idle = 0, baked = false, first = 1, broad = null, view = 0, gather = 0, stay = 0, late = 0
  const place = () => { // where we look from: near the person at first, then far back
    const a = width / Math.max(1, height), k = view, wide = ease(.75, 1.3, a), h = mix(mix(.62 / Math.min(a, .8), 1.0 / Math.min(a, .8) * 1, k), mix(.92, 1.62, k), wide); u.uView.value.set(mix(-.25, 0, k), mix(h * .02, mix(h * .02, .50, wide), k) + .05 * late, h * a, h) }
  const room = () => { const now = width > height; if (now === broad) return; broad = now; low.set(now ? -2 : -1.15, -.6); size.set(now ? 4 : 2.3, 2.9); drawn.setSize(now ? 960 : 640, now ? 696 : 806); if (water.ok) water.size(now ? 144 : 96, now ? 104 : 120, now ? 448 : 320, now ? 324 : 404) }
  place()
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const quiet = since < 0; stay = quiet ? 0 : 1 - soft(0, 1, home); gather = quiet ? soft(0, 1, m.gather) : 0; const build = quiet ? sat(m.build) : 0
      level += ((m.level ?? 0) - level) * Math.min(1, dt * .9); lowNote += ((m.low ?? 0) - lowNote) * Math.min(1, dt * 3); if (m.hitKick > .5 && wasKick <= .5) kick = 1; wasKick = m.hitKick; kick *= Math.exp(-dt * 5)
      clock += dt * (.6 + level); idle += dt; run += dt * (.10 + .10 * level) * (quiet ? 0 : 1); wind += dt * (.8 + 1.1 * level); if (quiet) run = .50
      view = quiet ? 0 : soft(0, 2.6, since) * stay; late = quiet ? 0 : ease(3, 15, since) * stay; place()
      u.uRise.value = ease(.05, .95, view); u.uGreat.value = stay * ease(0, 2, quiet ? 0 : since); u.uWritten.value = quiet ? 0 : Math.min(since, DONE) * (1 - ease(0, .75, home)); first += Math.max(-dt * 2, Math.min(dt * 2, (quiet ? 1 - ease(.25, .95, gather) : ease(.55, 1, home)) - first)); u.uFirst.value = first; const free = quiet ? 0 : stay * (1 - ease(0, .2, home))
      w.uHold.value = quiet ? 3 * (1 - gather) : 9; w.uMid.value = quiet ? mix(.62, .44, ease(0, .3, gather)) - .08 * build : mix(.5, .66, ease(0, .25, home)); w.uDry.value = quiet ? .22 * (1 - gather) : mix(mix(.24, .75, ease(0, .2, home) * (1 - ease(.8, 1, home))), .9, free * ease(.6, 2.4, since)); w.uClean.value = quiet ? 0 : 1.6 * free * ease(.5, 2, since); w.uWander.value = mix(.35 + .5 * level + .5 * build, .25, stay); w.uCurl.value = 7; w.uClock.value = clock + own
      const pull = quiet ? gather : 1 - ease(.3, 1.2, since); w.uPull.value.set(.02, 1.10, 1.9 * pull, 4.2 * pull)
      const sun = quiet ? 0 : ease(.25, 2.3, since) * (1 - ease(.05, .8, home)); w.uSun.value.set(.06, 1.22 + .05 * late, .80 * sun - .06 * (1 - sun), own)
      // the heads of wandering ink, and what stirs the water
      const near = quiet ? 1 - gather : ease(.6, 1, home), s = .10 + .10 * Math.sin(age * .5), tx = on(0, s), ty = on(1, s); w.uDrop.value[0].set(tx, ty, .016, near > .5 ? 1 : 0); w.uPush.value[0].set(tx, ty, .9 * near, .35 * near); w.uReach.value[0] = .01
      for (let i = 1; i < 4; i++) { const a = clock * (.33 + .05 * i) + i * 2.1 + own, b = clock * (.27 + .04 * i) + i * 1.3, x = -.20 + .48 * Math.sin(a), y = .88 + .30 * Math.sin(b), live = quiet ? ease(.02, .30, build * .8 + .10 * (i === 1)) * (1 - ease(0, .4, gather)) : 0; w.uDrop.value[i].set(x, y, (.010 + .016 * build) * live, live > .05 ? 1 : 0); w.uPush.value[i].set(x, y, 1.1 * Math.cos(a) * live, .9 * Math.cos(b) * live); w.uReach.value[i] = .012 }
      if (quiet && gather > .01) { const a = clock * 2.6, r = .16 * (1 - gather); w.uDrop.value[1].set(.02 + Math.cos(a) * r, 1.10 + Math.sin(a) * r, .02 + .085 * gather, 1) } else if (!quiet) w.uDrop.value[1].w = 0
      u.uWarp.value = quiet ? .06 : mix(mix(.06, .15, ease(0, .3, since)), .018, ease(.4, 2.2, since)) + .042 * ease(0, .6, home)
      if (!quiet) { const f = ((run % 1) + 1) % 1, off = ease(.84, .92, f) * (1 - ease(.98, 1, f)) * free * ease(2.6, 3.2, since); w.uDrop.value[2].set(pen.hoofX - .03, pen.hoofY - .01, .016 * off, off > .05 ? 1 : 0); w.uPush.value[2].set(pen.hoofX - .04, pen.hoofY, -3.2 * off, 1.1 * off); w.uReach.value[2] = .012 } // drops fly off the hoof
      const c = u.uView.value; w.uPush.value[4].set(c.x, c.y - c.w * .10, 0, 3.2 * kick * (1 - stay) + .15); w.uReach.value[4] = .10; if (stay > 0) w.uPush.value[5].set(-.62, 1.0, -1.0 * stay, .3 * stay); else w.uPush.value[5].set(-.62, .14, .5 + .8 * gather, 1.0 + 1.6 * gather) /* nothing runs over the person */; w.uReach.value[5] = stay > 0 ? .10 : .035
      const q = u.uMan.value; q.z = mix(.30, .25, view); q.w = quiet ? 0 : ease(.9, 2.6, since) * stay; const up = ease(.9, 2.6, quiet ? 0 : since) * stay; u.uTip.value.set(mix((tx - q.x) / q.z, .42, up), mix((ty - q.y) / q.z, 1.55, up)); u.uTurn.value = up; u.uGlow.value = .92 + .05 * Math.sin(age * 5.1) + .04 * Math.sin(age * 8.7)
    },
    draw() {
      room(); renderer.setClearColor(0, 0)
      if (!baked) { baked = true; desk.children[0] = bake; bake.visible = true; renderer.setRenderTarget(grain); renderer.render(desk, water.cam); bake.visible = false }
      if (idle <= 0) return
      pen.begin(); if (u.uFirst.value > 0) pen.put(...FIRST, .062, .034, 2, .3, 0, 1, .55)
      if (u.uWritten.value > 0) horse(pen, .06, 1.12 + .05 * late + .03 * Math.sin(run * 6.283), .86 + .03 * late, .38 + .05 * Math.sin(run * 6.283 + .8), run, wind, 1)
      pen.end(); desk.children[0] = pen.mesh; pen.mesh.visible = true; renderer.setRenderTarget(drawn); renderer.render(desk, water.cam); pen.mesh.visible = false
      if (water.ok) { w.uDt.value = Math.max(.012, Math.min(.045, idle)); water.step() } idle = 0
    },
    resize(W, H) { width = W; height = H; place() },
    dispose() { water.dispose(); pen.dispose(); grain.dispose(); drawn.dispose(); square.dispose(); for (const o of [paper, man, bake]) o.material.dispose() }}
}
