// Droste: a picture in a picture without end. A quiet dark panelled wall, a
// gold-framed picture lit by its own lamp, and in it a room with a picture of
// another room: winter kitchen, green glasshouse, ship's cabin, ballroom
// under dust sheets, attic, nursery, and at the last the panelled wall again
// with a small jellyfish of light before it, looking at a picture. In the
// verse the small things move; in the breath they stop; on the release we
// fall in, frame past frame in one long glide, the spiral of frames turning
// a little as we go. At rest we drift back out and hang before the wall,
// the lamp a touch warmer and the cat's head lifted.
import {VERT, FRAG} from "./night-droste-shaders.js"

export const about = {name: "droste", says: "a picture in a picture without end, and on the release we fall through every frame"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))

export function create({THREE, quality, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .05, 100)
  eye.position.set(0, 0, 5)
  const detail = Math.max(.4, Math.min(1, quality?.detail ?? .7))
  const u = {
    uFrac: {value: 0}, uLevel: {value: 0}, uTime: {value: 0},
    uKick: {value: 0}, uGather: {value: 0}, uLow: {value: 0},
    uChanged: {value: 0}, uSway: {value: 0},
    uA: {value: width / Math.max(1, height)},
    uAA: {value: 2.4 / Math.max(1, height) / Math.max(.6, detail)},
    uSeed: {value: (seed % 997) * .013},
  }
  const geo = new THREE.PlaneGeometry(2, 2)
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false})
  const quad = new THREE.Mesh(geo, mat)
  quad.frustumCulled = false
  scene.add(quad)

  // Depth D in levels: negative is across the room from the wall, 0..1 the
  // wall and its picture, then one room per level, 6.75 before the last wall.
  let depth = -.22, pre = -.22, falling = false, changed = 0
  let move = 0, kick = 0, low = 0, gather = 0, swayPhase = 0
  const EMPTY = {}

  return {
    scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      const m = music || EMPTY
      const after = sat(m.after), build = sat(m.build), hush = sat(m.hush)
      const release = sat(m.release), hitKick = sat(m.hitKick)
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 3))
      low += (sat(m.low) - low) * (1 - Math.exp(-dt * 1.6))
      kick = Math.max(kick * Math.exp(-dt * 5.5), hitKick)
      // Small things move in the verse, stop in the breath, hurry a little
      // while full, and settle at rest. Never a clock: music time only.
      move += dt * (1 - gather) * (.35 + .45 * (1 - hush) + .5 * after)
      swayPhase += dt * (.25 + .75 * after) * (1 - gather * .8)

      if (release > .12 || after > .55) falling = true
      if (falling) {
        if (after > .18 || release > 0) {
          // Slow at first, then one long even glide with the beat, easing
          // as the last wall and the small jellyfish come into view.
          const room = Math.max(0, Math.min(1, (6.82 - depth) / .9))
          const rate = (.55 + .62 * after + .3 * hitKick) * (.25 + .75 * room)
          depth = Math.min(6.82, depth + rate * dt)
          if (depth > 6.4) changed = Math.min(1, changed + dt * .5)
        } else if (hush > .15) {
          // Rest: drift back out through the frames and hang before the wall.
          depth -= dt * (.35 + 1.5 * hush)
          if (depth <= pre) { depth = pre; falling = false }
        }
      } else {
        // Verse: travel in toward the picture as the song builds; the
        // breath holds us there, close enough to see the cat's ear.
        const target = -.22 + .52 * Math.max(build, gather)
        pre += (target - pre) * (1 - Math.exp(-dt * .55))
        depth += (pre - depth) * (1 - Math.exp(-dt * .9))
      }

      const level = Math.max(0, Math.floor(depth))
      u.uLevel.value = level
      u.uFrac.value = depth - level
      u.uTime.value = move
      u.uKick.value = kick
      u.uGather.value = gather
      u.uLow.value = low
      u.uChanged.value = changed
      // A slow drift of the eye, wider while falling, never a jump.
      u.uSway.value = .012 * Math.sin(swayPhase * .6) * (1 + 1.6 * after)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uA.value = w / Math.max(1, h)
      u.uAA.value = 2.4 / Math.max(1, h) / Math.max(.6, detail)
    },
    dispose() { geo.dispose(); mat.dispose() },
  }
}
