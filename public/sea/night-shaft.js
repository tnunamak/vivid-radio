// A stair without end that turns: a round limestone shaft hundreds of metres
// wide, arches and galleries storey over storey, every few storeys another
// time of day. In the verse we sink and the shaft turns an arch at a time on
// the low notes. On the release the broad spiral stair comes loose from the
// wall like a peel and winds through the middle as a double screw round us,
// the storeys turning against each other while the hours glide past; at rest
// it lies against the wall again, at another hour.
import {
  WALL_VERT, WALL_FRAG, STONE_VERT, STONE_FRAG, BALUSTER_FRAG,
  PIER_VERT, PIER_FRAG, STEP_VERT, STEP_FRAG, RIBBON_VERT, RIBBON_FRAG,
  PEOPLE_VERT, PEOPLE_FRAG, LAMP_VERT, LAMP_FRAG
} from "./night-shaft-shaders.js"
import {
  wallGeometry, ledgeGeometry, balustradeGeometry, pierGeometry,
  stepGeometry, ribbonGeometry, peopleGeometry, lampGeometry
} from "./night-shaft-geo.js"

export const about = {name: "shaft", says: "an endless stair in a turning shaft, where every storey keeps a different hour"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const ARCH = Math.PI * 2 / 28

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(.004, .007, .018)
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 900)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const u = {
    uTime: {value: 0}, uPeel: {value: 0}, uCounter: {value: 0},
    uHour: {value: 0}, uKick: {value: 0}, uSnare: {value: 0},
    uSwell: {value: 0}, uHelix: {value: 0}, uPeople: {value: 0}
  }
  const world = new THREE.Group()
  scene.add(world)
  const resources = []
  const add = (geo, vs, fs, opts = {}) => {
    const {points, ...matOpts} = opts
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...matOpts})
    const mesh = points ? new THREE.Points(geo, mat) : new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    world.add(mesh)
    resources.push(geo, mat)
    return mesh
  }
  add(wallGeometry(THREE, detail), WALL_VERT, WALL_FRAG, {side: THREE.DoubleSide})
  add(ledgeGeometry(THREE, detail), STONE_VERT, STONE_FRAG, {side: THREE.DoubleSide})
  add(balustradeGeometry(THREE, detail), STONE_VERT, BALUSTER_FRAG, {side: THREE.DoubleSide})
  add(pierGeometry(THREE, random), PIER_VERT, PIER_FRAG)
  add(ribbonGeometry(THREE, detail, false), RIBBON_VERT, RIBBON_FRAG, {side: THREE.DoubleSide})
  add(stepGeometry(THREE, detail, random), STEP_VERT, STEP_FRAG)
  add(ribbonGeometry(THREE, detail, true), RIBBON_VERT, RIBBON_FRAG, {side: THREE.DoubleSide})
  add(peopleGeometry(THREE, detail, random), PEOPLE_VERT, PEOPLE_FRAG)
  const lamps = add(lampGeometry(THREE, random), LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, points: true})
  lamps.renderOrder = 3

  // State, all driven by the music values and accumulated dt, never a clock.
  let elapsed = 0, peel = 0, counterRaw = 0, hour = -10, helix = 0, people = 0
  let shaftTarget = 0, shaftTurn = 0, camY = 30, camR = 63, camTheta = .6 + (seed % 13) * .05
  let fullSeen = false, wasBeat = false
  const EMPTY = {}

  return {
    scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const after = sat(m.after), gather = sat(m.gather), build = sat(m.build)
      const low = sat(m.low), hush = sat(m.hush)
      if (after > .5) fullSeen = true

      // The peel: the stair comes loose over about six seconds, holds while
      // the song is full, and settles back against the wall in the rest.
      const peelRate = after > peel ? .42 : .20
      peel += (after - peel) * (1 - Math.exp(-dt * peelRate * 2.2))
      const peelEase = peel * peel * (3 - 2 * peel)

      // While peeled, the double screw winds slowly round us and the storeys
      // turn against each other, arch by arch, with a dwell between arches.
      helix += dt * after * peelEase * .16
      counterRaw += dt * after * peelEase * ARCH * .55
      const archCount = counterRaw / ARCH
      const archWhole = Math.floor(archCount), archFrac = archCount - archWhole
      const archStep = archWhole + sat((archFrac - .55) / .45)
      const counter = archStep * ARCH * .5

      // Hours pass: slowly in the verse, a whole passage and more while full,
      // so the rest comes at another hour than the verse did.
      hour += dt * (1.1 + 17 * after * peelEase)

      // In the verse the low notes turn the whole shaft by one arch at a time.
      const beat = !!m.beat
      if (beat && !wasBeat && build > .04 && gather < .45 && after < .08) shaftTarget += ARCH
      wasBeat = beat
      shaftTurn += (shaftTarget - shaftTurn) * (1 - Math.exp(-dt * 1.5))
      world.rotation.y = shaftTurn + low * .012

      people += dt * (1 - gather * .85) * (0.7 + after * .5)

      u.uTime.value = elapsed
      u.uPeel.value = peelEase
      u.uCounter.value = counter
      u.uHour.value = hour
      u.uHelix.value = helix
      u.uPeople.value = people
      u.uKick.value = sat(m.hitKick)
      u.uSnare.value = sat(m.hitSnare)
      u.uSwell.value = sat(m.hitSwell)

      // Camera: far from the axis at first, sinking slowly through the verse,
      // hanging still in the breath, then travelling in toward the axis as
      // the stair peels, so the screw winds round us; it rises as it goes,
      // falling upward through the hours, and draws back a little at rest.
      const sink = (0.55 + build * 1.15) * (1 - gather) * (1 - after)
      const rise = after * peelEase * 2.6
      camY += dt * (rise - sink)
      camY = Math.max(-6, Math.min(64, camY))
      const rGoal = fullSeen ? (after > .18 ? 15 : 42) : 63 - 15 * build
      camR += (rGoal - camR) * (1 - Math.exp(-dt * .34))
      camTheta += dt * (.010 + .045 * after * peelEase + .006 * low) * (1 - gather * .7)
      const cx = Math.cos(camTheta) * camR, cz = Math.sin(camTheta) * camR
      eye.position.set(cx, camY, cz)
      // Look across the axis and up: the great thing in the upper half, the
      // night storeys calm and dark below, behind her.
      const lookY = camY + 4 + 9 * peelEase - 3 * hush
      eye.lookAt(-Math.cos(camTheta) * 26, lookY, -Math.sin(camTheta) * 26)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
    },
    dispose() {
      for (const r of resources) r.dispose()
    }
  }
}
