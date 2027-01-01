// Droste: a picture in a picture without end. We stand still before a
// dark panelled wall and its gold-framed picture, lit by its own lamp;
// something very small moves in the innermost picture, a light. As the
// song builds we lean toward it, and on the release we fall: frame past
// frame, each world turning a sixth of a turn as we pass, a study, a
// greenhouse, a bed of clouds, a corridor, a theatre, the study again
// with the cat awake, and at last the first wall again, the lamp warmer
// and the cat sitting before it. We are inside it.
import {VERT, FRAG} from "./night-droste-shaders.js"

export const about = {name: "droste", says: "a picture in a picture without end, and on the release we fall through every frame"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const smooth = x => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }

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
    uAA: {value: 2.6 / Math.max(1, height) / Math.max(.6, detail)},
    uSeed: {value: (seed % 997) * .013},
  }
  const geo = new THREE.PlaneGeometry(2, 2)
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false})
  const quad = new THREE.Mesh(geo, mat)
  quad.frustumCulled = false
  scene.add(quad)

  // Depth D in levels. Seven worlds to a turn of the spiral: the wall at
  // every multiple of seven, the fall ending just before the next wall.
  // Quiet we stand at wall - .12; the build and the breath lean us to
  // wall + .38, close to the painting; the release falls seven levels.
  let depth = -.12, wall = 0, target = 7.08
  let falling = false, armed = true, fallT = 0, changed = 0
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
      // Small things move in the verse, stop in the breath, hurry a
      // little while full, and settle at rest. Music time only.
      move += dt * (1 - gather) * (.3 + .5 * (1 - hush) + .45 * after)
      swayPhase += dt * (.22 + .8 * after) * (1 - gather * .85)

      if (after < .3 && release < .05) armed = true
      if (armed && (release > .12 || after > .55) && depth < target - .05) {
        falling = true; armed = false; fallT = 0
      }
      if (falling) {
        if (after > .14 || release > 0) {
          // The fall: about a level a second at first, then faster, the
          // zoom exponential in time and exactly self-similar at each
          // frame, easing only as the last wall comes into view. Seven
          // frames in about eight seconds, no jump, no visible reset.
          fallT += dt
          const hurry = smooth(fallT / 3.6)
          const remain = Math.max(0, target - depth)
          const ease = .22 + .78 * smooth(remain / 1.15)
          const rate = (.74 + .52 * hurry + .14 * hitKick) * ease
          depth = Math.min(target, depth + rate * dt)
          if (depth > wall + 6.15) changed = Math.min(1, changed + dt * .45)
        } else if (hush > .45 && after < .12) {
          // Rest: we stand before the first wall again. The next song
          // leans and falls from here, seven levels further in.
          falling = false
          wall += 7
          target = wall + 7.08
        }
      } else {
        // Quiet: stand still. Build, then the breath, lean us in.
        const lean = wall - .12 + .5 * Math.max(build * .55, gather)
        depth += (lean - depth) * (1 - Math.exp(-dt * (.5 + 1.1 * gather)))
      }

      const level = depth < 0 ? 0 : Math.floor(depth)
      u.uLevel.value = level
      u.uFrac.value = depth - level
      u.uTime.value = move
      u.uKick.value = kick
      u.uGather.value = gather
      u.uLow.value = low
      u.uChanged.value = changed
      // A slow drift of the eye, wider while falling, never a jump.
      u.uSway.value = .01 * Math.sin(swayPhase * .55) * (1 + 1.8 * after)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uA.value = w / Math.max(1, h)
      u.uAA.value = 2.6 / Math.max(1, h) / Math.max(.6, detail)
    },
    dispose() { geo.dispose(); mat.dispose() },
  }
}
