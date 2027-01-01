// A dancer on a white salt plain whose skirt becomes the land: on the
// release its hem runs outward and the folds stand up as dunes in one
// immense turning spiral round her. A light world, one low sun, pale gold
// and grey-violet. Writing only: not seen, checked by hand; the owner
// draws it in the lab (part=dancer) for a second round.
import {SKY_VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, SKIRT_VERT, SKIRT_FRAG,
  DUST_VERT, DUST_FRAG} from "./night-dancer-shaders.js"

export const about = {name: "dancer",
  says: "a dancer on a salt plain whose skirt becomes a spiral of dunes"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const mix = (a, b, k) => a + (b - a) * k
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }

// A grid whose x runs across and y runs round, for the polar cloth and the
// skirt. The seam column is duplicated; the shaders are periodic in it.
function polarGrid(THREE, across, round) {
  const pos = new Float32Array((across + 1) * (round + 1) * 3)
  const ix = new Uint32Array(across * round * 6)
  let k = 0
  for (let i = 0; i <= across; i++)
    for (let j = 0; j <= round; j++) { pos[k++] = i / across; pos[k++] = j / round; pos[k++] = 0 }
  k = 0
  for (let i = 0; i < across; i++)
    for (let j = 0; j < round; j++) {
      const a = i * (round + 1) + j, b = a + round + 1
      ix[k++] = a; ix[k++] = a + 1; ix[k++] = b
      ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  g.setIndex(new THREE.BufferAttribute(ix, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1600)
  return g
}

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality?.detail ?? .7, .35, 1)
  const rand = typeof random === "function" ? random
    : (() => { let s = (seed | 0) || 17
        return () => { s = s + 0x6D2B79F5 | 0
          let t = Math.imul(s ^ s >>> 15, 1 | s)
          t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
          return ((t ^ t >>> 14) >>> 0) / 4294967296 } })()
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 4200)
  const resources = []
  const u = {
    uSeed: {value: (seed % 997) * .041},
    uSpread: {value: 0}, uTurn: {value: 0}, uPhase: {value: 0},
    uAfter: {value: 0}, uHush: {value: 1}, uKick: {value: 0},
    uSnare: {value: 0}, uSkirtR: {value: .95}, uLift: {value: .08},
    uRes: {value: new THREE.Vector2(width, height)},
    uResY: {value: height},
  }
  const add = (geo, vs, fs, opts = {}) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs,
      fragmentShader: fs, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    scene.add(mesh)
    resources.push(geo, mat)
    return mesh
  }

  // Sky, then the cloth plain: one polar height field out to the horizon.
  const dome = add(new THREE.SphereGeometry(2400, 40, 24), SKY_VERT, SKY_FRAG,
    {side: THREE.BackSide, depthWrite: false})
  dome.renderOrder = -1
  const groundSegA = Math.round(340 * detail), groundSegR = Math.round(230 * detail)
  add(polarGrid(THREE, groundSegR, groundSegA), GROUND_VERT, GROUND_FRAG)

  // Salt dust smoking from the crests, only while the cloth is out.
  const dustCount = Math.round(2600 * detail)
  const dustSeeds = new Float32Array(dustCount * 4)
  for (let i = 0; i < dustCount * 4; i++) dustSeeds[i] = rand()
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeeds, 4))
  dustGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1600)
  const dustMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG, transparent: true, depthWrite: false,
    blending: THREE.NormalBlending, toneMapped: false})
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  dust.renderOrder = 3
  scene.add(dust)
  resources.push(dustGeo, dustMat)

  // One low sun and a violet sky for the figure; the land shades itself.
  const sunLight = new THREE.DirectionalLight(0xffc98a, 2.4)
  sunLight.position.set(-43, 15, -89)
  scene.add(sunLight)
  scene.add(new THREE.HemisphereLight(0x8a86c8, 0xd8b98a, .9))

  // The dancer: one swept body of grace, no face. Deep indigo bodice, warm
  // skin, dark hair in a bun, a gold sash; the white skirt is the cloth.
  const dancer = new THREE.Group()
  scene.add(dancer)
  const std = (color, rough = .85) => {
    const m = new THREE.MeshStandardMaterial({color, roughness: rough, metalness: 0})
    resources.push(m)
    return m
  }
  const skin = std(0x9a6a48, .7), bodice = std(0x2c2440, .9)
  const hairMat = std(0x1d1712, .95), sashMat = std(0xc9973f, .55)
  const part = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    dancer.add(m)
    resources.push(geo)
    return m
  }
  const torsoPts = [[.001, .94], [.155, .98], [.165, 1.10], [.185, 1.28],
    [.175, 1.40], [.145, 1.50], [.060, 1.57], [.052, 1.62]]
    .map(p => new THREE.Vector2(p[0], p[1]))
  part(new THREE.LatheGeometry(torsoPts, 28), bodice, 0, 0, 0)
  const sash = part(new THREE.TorusGeometry(.168, .026, 10, 36), sashMat, 0, 1.02, 0)
  sash.rotation.x = Math.PI / 2
  const headGroup = new THREE.Group()
  headGroup.position.set(0, 1.58, 0)
  dancer.add(headGroup)
  const head = new THREE.Mesh(new THREE.SphereGeometry(.108, 24, 18), skin)
  head.scale.set(.92, 1.16, .98)
  head.position.set(0, .115, 0)
  headGroup.add(head)
  resources.push(head.geometry)
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.112, 24, 18), hairMat)
  hair.scale.set(.98, 1.08, 1.02)
  hair.position.set(0, .145, -.028)
  headGroup.add(hair)
  resources.push(hair.geometry)
  const bun = new THREE.Mesh(new THREE.SphereGeometry(.058, 16, 12), hairMat)
  bun.position.set(0, .235, -.085)
  headGroup.add(bun)
  resources.push(bun.geometry)
  // Arms swept as smooth tubes, opening from the shoulder in the verse.
  const arms = []
  for (const side of [-1, 1]) {
    const group = new THREE.Group()
    group.position.set(side * .155, 1.465, 0)
    dancer.add(group)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * .20, -.10, .015),
      new THREE.Vector3(side * .40, -.26, .05),
      new THREE.Vector3(side * .58, -.44, .10),
    ])
    const armGeo = new THREE.TubeGeometry(curve, 20, .040, 10, false)
    group.add(new THREE.Mesh(armGeo, skin))
    resources.push(armGeo)
    const handGeo = new THREE.SphereGeometry(.048, 14, 10)
    const hand = new THREE.Mesh(handGeo, skin)
    hand.scale.set(1.25, .62, .9)
    hand.position.set(side * .60, -.455, .105)
    group.add(hand)
    resources.push(handGeo)
    arms.push({group, side})
  }
  // One foot on pointe, glimpsed when the skirt lifts.
  const foot = part(new THREE.SphereGeometry(.055, 14, 10), skin, .10, .045, .30)
  foot.scale.set(.75, .55, 2.1)
  foot.rotation.x = .5
  // The skirt itself, turning with her.
  const skirtGeo = polarGrid(THREE, 26, 110)
  const skirtMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: SKIRT_VERT,
    fragmentShader: SKIRT_FRAG, side: THREE.DoubleSide, toneMapped: false})
  const skirt = new THREE.Mesh(skirtGeo, skirtMat)
  skirt.frustumCulled = false
  dancer.add(skirt)
  resources.push(skirtGeo, skirtMat)

  // Song state, all smoothed; everything is driven by music values and by
  // time accumulated here, never by a clock.
  let phase = 0, turn = 0, spiralTurn = 0, spread = 0, after = 0, hush = 1
  let build = 0, gather = 0, low = 0, kick = 0, snare = 0, lift = .08
  let armOpen = 0, bow = 0, approach = 0, azimuth = -.14, restK = 0
  let seenFull = false, restAge = 0
  const lookTarget = new THREE.Vector3()
  const EMPTY = {}

  return {scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05)
      const m = music || EMPTY
      const kFast = 1 - Math.exp(-dt * 2.2), kSlow = 1 - Math.exp(-dt * .55)
      after += (sat(m.after) - after) * (1 - Math.exp(-dt * .8))
      hush += (sat(m.hush) - hush) * kSlow
      build += (sat(m.build) - build) * kSlow
      gather += (sat(m.gather) - gather) * (1 - Math.exp(-dt * 1.4))
      low += (sat(m.low) - low) * kFast
      kick = Math.max(kick * Math.exp(-dt * 5.5), sat(m.hitKick))
      snare = Math.max(snare * Math.exp(-dt * 6.5), sat(m.hitSnare))
      if (after > .85) seenFull = true
      if (seenFull && after < .4) restAge += dt; else if (after >= .4) restAge = 0
      restK += (ease(restAge / 7) - restK) * kSlow

      // The hem runs outward over about seven seconds on the release and
      // sinks more slowly at rest. The spiral keeps turning while full.
      const spreadRate = after > spread ? .40 : .14
      spread += (after - spread) * (1 - Math.exp(-dt * spreadRate))
      phase += dt * (.55 + .8 * after)
      const turnRate = (.05 + .38 * build) * (1 - .93 * gather) * (1 - .55 * after)
        + .07 * after
      turn += dt * turnRate * (1 - restK * .85)
      spiralTurn += dt * (.012 * build + .05 * after) * (1 - restK * .6)

      // Skirt: lifts a little with each low note, stands flat in the
      // breath, settles as the great cloth takes over, falls at rest.
      const liftGoal = clamp(.10 + .42 * build * (.35 + .65 * low)
        + .85 * gather - .45 * after - .12 * restK, .03, 1)
      lift += (liftGoal - lift) * (1 - Math.exp(-dt * 2.6))
      const armGoal = clamp(.15 + .75 * build + .45 * gather + .25 * after
        - .85 * restK, 0, 1)
      armOpen += (armGoal - armOpen) * kSlow
      bow += ((restK * .9 + hush * .12 * (1 - build)) - bow) * kSlow
      const approachGoal = Math.max(build, gather, after)
      if (approachGoal > approach)
        approach += (approachGoal - approach) * (1 - Math.exp(-dt * .4))
      azimuth += dt * (.006 + .030 * after + .010 * build) * (1 - restK * .5)

      u.uPhase.value = phase
      u.uTurn.value = spiralTurn
      u.uSpread.value = spread
      u.uAfter.value = after
      u.uHush.value = hush
      u.uKick.value = kick
      u.uSnare.value = snare
      u.uLift.value = lift
      u.uSkirtR.value = mix(.95, 1.78, ease(lift)) * (1 - .18 * after)

      dancer.rotation.y = turn
      headGroup.rotation.x = bow * .48
      headGroup.rotation.y = .35 * Math.sin(turn * .5) * (1 - restK)
      for (const a of arms) {
        a.group.rotation.z = a.side * armOpen * .78
        a.group.rotation.y = -a.side * armOpen * .30
      }

      // Camera: far and still at first, so she is small and exact in the
      // middle distance with her long shadow; travelling in through the
      // verse; held in the breath; then rising over the spiral for as long
      // as the song is full, still drifting; settling nearer at rest, with
      // her lowered head readable. She stays in the upper half; the lower
      // middle is the calm blue shadow pool.
      const aEase = ease(after)
      const dist = mix(108, 30, ease(approach)) + aEase * 160 + restK * 6
      const camH = mix(7.5, 3.4, ease(approach)) + Math.pow(aEase, 1.25) * 58
        + restK * 2.
      const cx = Math.sin(azimuth) * dist, cz = Math.cos(azimuth) * dist
      eye.position.set(cx, camH, cz)
      const toward = 4 + aEase * 22 + restK * 2
      lookTarget.set(Math.sin(azimuth) * toward, mix(.25, .2, aEase),
        Math.cos(azimuth) * toward)
      eye.lookAt(lookTarget)
      dome.position.copy(eye.position)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
      u.uRes.value.set(w, h)
      u.uResY.value = h
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
