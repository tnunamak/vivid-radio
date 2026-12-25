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
import {createCaustics, createWater} from "./water.js"
import {createPost} from "./post.js"
import {createFar} from "./surface.js"
import {cuesFrom} from "./cues.js"
import * as director from "./director.js"
import * as hero from "./hero.js"
import * as garden from "./garden.js"
import * as life from "./life.js"
import * as motes from "./motes.js"
import * as figure from "./figure.js"
import * as geometry from "./geometry.js"
import * as light from "./light.js"
import * as dive from "./dive.js"
import * as pulse from "./pulse.js"
import * as morph from "./morph.js"
import * as portal from "./portal.js"
import * as dream from "./dream.js"
import * as song from "./song.js"

export const QUALITY = {
  strong: {name: "strong", samples: 4, glowMips: 7, amount: 1, shaftSteps: 24, detail: 1},
  phone: {name: "phone", samples: 4, glowMips: 5, amount: .4, shaftSteps: 10, detail: .55},
}
export const SILENCE = Object.freeze({kick: 0, low: 0, air: 0, pres: 0, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0,
  level: 0, intimacy: 0, harmonic: 0, spark: 0, airy: 0, gather: 0, release: 0, hush: 0})

export function createSea({canvas, width, height, quality = "strong", seed = 17, dial = .5, reduced = false, only, fixedLife, view, plan}) {
  const q = QUALITY[quality]
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true})
  renderer.setPixelRatio(1); renderer.setSize(width, height, false)
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, width / height, .05, 220)
  const water = createWater(), caustics = createCaustics(renderer, water, q.name === "phone" ? 256 : 512), post = createPost(renderer, width, height, q)
  let s = seed >>> 0
  const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  water.cues = plan ? cuesFrom(plan) : [] // [{t, size}] the song's releases, known from the start
  const far = createFar(water, seed, q, renderer)
  const sky = new THREE.Mesh(new THREE.BoxGeometry(200, 200, 200), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: far.uniforms,
    vertexShader: "varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: water.glsl + far.glsl + "varying vec3 d; void main(){gl_FragColor=vec4(seaFar(normalize(d)),1.);}"}))
  sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky)
  const stream = k => { let s = Math.imul(seed + 1, 0x9E3779B1) ^ Math.imul(k + 1, 0x85EBCA6B); return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const ctx = {THREE, renderer, camera, water, post, quality: q, random, seed, reduced}
  const frame = {t: 0, dt: 1 / 60, n: 0, music: SILENCE, life: dial, dial, camera,
    lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  const lit = !only || only.includes("light") ? light.create(ctx, scene) : null // before the parts: it adds its words to water.glsl
  const names = {director, dive, pulse, hero, garden, life, motes, figure, geometry, morph, portal, dream, song} // dive and pulse run right after the director
  const parts = Object.entries(names).filter(([name]) => name === "director" || !only || only.includes(name)).map(([name, part]) => part.create({...ctx, random: stream([...name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7))}))
  for (const part of parts) if (part.object) scene.add(part.object)
  let pictures = 0
  return {
    renderer, scene, camera, water, post, frame, lit,
    set dial(x) { frame.dial = Math.min(1, Math.max(0, x)) },
    get dial() { return frame.dial },
    shift(seconds) { for (const c of water.cues) c.t += seconds }, // the song moved against the picture (a pause or a seek): the same releases, later or sooner
    next(plan) { water.cues = cuesFrom(plan).map(c => ({...c, t: c.t + frame.t})) }, // call before the first step of the next song: the world goes on, only the releases are new
    step(music = SILENCE) {
      frame.music = music; frame.n++; frame.t = frame.n / 60; water.uniforms.uTime.value = frame.t
      const u = water.uniforms, ease = (a, b) => a + (b - a) * .25
      u.uKick.value = Math.max(u.uKick.value * .9, music.hitKick); u.uSwell.value = Math.max(u.uSwell.value * .96, music.hitSwell)
      u.uLow.value = ease(u.uLow.value, music.low); u.uAir.value = ease(u.uAir.value, music.air); u.uPres.value = ease(u.uPres.value, music.pres)
      lit?.step?.(frame) // water.burst for this step, before any part reads it
      parts.forEach((part, i) => {
        part.step(frame)
        if (i) return
        if (fixedLife !== undefined) frame.life = fixedLife
        if (view) { // inspection only: look at the lead from a set distance, turn and height (metres, radians, metres)
          const [away, turn, height, lower = 0] = view, p = frame.lead.position
          camera.position.set(p.x + Math.sin(turn) * away, p.y + height - lower, p.z + Math.cos(turn) * away); camera.lookAt(p.x, p.y - lower, p.z)
        }
      })
      water.stepMedium(frame.dt, camera.position); post.grade.uPale.value = water.medium.pale; u.uLife.value = post.grade.uLife.value = frame.life; u.uHeroPos.value.copy(frame.lead.position)
      if (frame.n === 1) { lit?.parts?.shadow?.warm?.(); renderer.compile(scene, camera) } // build every shader before the first picture, or a new thing arriving stalls the film
    },
    draw() {
      renderer.info.reset(); sky.position.copy(camera.position); camera.updateMatrixWorld()
      caustics.draw(); far.draw(frame.t)
      for (const part of parts) part.draw?.(frame)
      lit?.draw?.(frame) // the light's own view of the finished shapes
      renderer.setRenderTarget(post.scene); renderer.clear(); renderer.render(scene, camera)
      lit?.after?.(frame)
      for (const part of parts) part.after?.(frame) // passes that need the finished depth, such as shafts
      post.look?.({near: camera.near, far: camera.far, lead: frame.lead.position, camera, medium: water.medium, stage: water.stage, frame})
      post.draw(pictures++)
    },
    dispose() { for (const part of parts) part.dispose?.(); lit?.dispose?.(); caustics.dispose(); far.dispose(); post.dispose(); sky.geometry.dispose(); sky.material.dispose(); renderer.dispose() },
  }
}
