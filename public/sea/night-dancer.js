// A dancer on a smooth salt plain whose skirt becomes the land: on the
// release its hem runs outward and seven broad folds stand up as dunes in
// one turning spiral round her, and far away others turn their own land.
// A light world, one low sun, warm haze and violet. Second round, after
// the owner drew the first draft: no tiled plain, no dot of a dancer, no
// flat web of ribs, no banded sky. Writing only: not seen, checked by
// hand; the owner draws it in the lab (part=dancer) for a third round.
import {SKY_VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, SKIRT_VERT, SKIRT_FRAG,
  OTHER_VERT, OTHER_FRAG, DUST_VERT, DUST_FRAG} from "./night-dancer-shaders.js"

export const about = {name: "dancer",
  says: "a dancer whose skirt becomes a turning spiral of dunes, others far away"}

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
    uSpread: {value: 0}, uTurn: {value: 0}, uTravel: {value: 0},
    uPhase: {value: 0}, uAfter: {value: 0}, uHush: {value: 1},
    uKick: {value: 0}, uSnare: {value: 0}, uOpen: {value: .6},
    uLift: {value: .1}, uOthers: {value: 0}, uHem: {value: 2.1},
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

  // Sky, then the cloth plain: one polar height field dissolving in haze.
  const dome = add(new THREE.SphereGeometry(2400, 40, 24), SKY_VERT, SKY_FRAG,
    {side: THREE.BackSide, depthWrite: false})
  dome.renderOrder = -1
  add(polarGrid(THREE, Math.round(190 * detail), Math.round(170 * detail)),
    GROUND_VERT, GROUND_FRAG)

  // The far dancers, each at the heart of her own turning land.
  const others = [[-70, -330, 10], [85, -410, 12], [-140, -540, 14], [45, -660, 16]]
  const oPos = new Float32Array(others.length * 4 * 3)
  const oCenter = new Float32Array(others.length * 4 * 3)
  const oInfo = new Float32Array(others.length * 4 * 2)
  const oIx = new Uint32Array(others.length * 6)
  others.forEach((o, i) => {
    const corners = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]
    corners.forEach((c, j) => {
      const k = (i * 4 + j) * 3
      oPos[k] = c[0]; oPos[k + 1] = c[1]; oPos[k + 2] = 0
      oCenter[k] = o[0]; oCenter[k + 1] = 1; oCenter[k + 2] = o[1]
      oInfo[(i * 4 + j) * 2] = o[2]; oInfo[(i * 4 + j) * 2 + 1] = rand() * 6.28
    })
    const b = i * 4
    oIx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6)
  })
  const otherGeo = new THREE.BufferGeometry()
  otherGeo.setAttribute("position", new THREE.BufferAttribute(oPos, 3))
  otherGeo.setAttribute("aCenter", new THREE.BufferAttribute(oCenter, 3))
  otherGeo.setAttribute("aInfo", new THREE.BufferAttribute(oInfo, 2))
  otherGeo.setIndex(new THREE.BufferAttribute(oIx, 1))
  otherGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1600)
  const otherMesh = add(otherGeo, OTHER_VERT, OTHER_FRAG,
    {transparent: true, depthWrite: false})
  otherMesh.renderOrder = 2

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

  // One low sun ahead-left, violet sky fill, and a faint warm bounce from
  // our side so her shaded front still reads against the light.
  const sunLight = new THREE.DirectionalLight(0xffc98a, 3.0)
  sunLight.position.set(-18, 12, -97)
  scene.add(sunLight)
  scene.add(new THREE.HemisphereLight(0x8a86c8, 0xd8b98a, .85))
  const bounce = new THREE.DirectionalLight(0xffe0c0, .4)
  bounce.position.set(24, 18, 80)
  scene.add(bounce)

  // The dancer: one smooth swept silhouette, no face. Deep indigo bodice,
  // warm skin, dark hair in a bun, a gold sash; the white skirt is cloth.
  // She is large in the frame from the first second.
  const dancer = new THREE.Group()
  dancer.scale.setScalar(1.12)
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
  // Arms swept as smooth tubes: one raised and curved, one reaching out,
  // so the silhouette reads at a glance and keeps reading as she turns.
  const arms = []
  const armCurves = [
    [[0, 0, 0], [-.18, .16, .02], [-.30, .38, .04], [-.34, .62, .02]],
    [[0, 0, 0], [.22, -.04, .03], [.44, -.16, .06], [.62, -.34, .10]],
  ]
  armCurves.forEach((pts, i) => {
    const side = i === 0 ? -1 : 1
    const group = new THREE.Group()
    group.position.set(side * .155, 1.465, 0)
    dancer.add(group)
    const curve = new THREE.CatmullRomCurve3(
      pts.map(p => new THREE.Vector3(p[0], p[1], p[2])))
    const armGeo = new THREE.TubeGeometry(curve, 20, .040, 10, false)
    group.add(new THREE.Mesh(armGeo, skin))
    resources.push(armGeo)
    const handGeo = new THREE.SphereGeometry(.048, 14, 10)
    const hand = new THREE.Mesh(handGeo, skin)
    hand.scale.set(1.25, .62, .9)
    const end = pts[3]
    hand.position.set(end[0], end[1], end[2])
    group.add(hand)
    resources.push(handGeo)
    arms.push({group, side})
  })
  // One foot on pointe, glimpsed when the skirt closes and lifts.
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
  let phase = 0, turn = 0, landTurn = 0, travel = 0, spread = 0, after = 0
  let hush = 1, build = 0, gather = 0, low = 0, kick = 0, snare = 0
  let open = .6, flowerPhase = 0, lift = .1, armOpen = 0, bow = 0
  let approach = 0, azimuth = -.06, restK = 0, rise = 0, othersAge = 0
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
      // sinks more slowly at rest. The folds travel outward and the whole
      // spiral turns with weight while the song is full.
      spread += (after - spread) * (1 - Math.exp(-dt * (after > spread ? .34 : .11)))
      phase += dt * (.55 + .8 * after)
      travel += dt * (.04 + .11 * after) * (1 - restK * .7)
      landTurn += dt * (.010 + .045 * after + .008 * build) * (1 - restK * .6)
      // She begins turning early, slows in the breath, keeps turning at
      // the centre of her land through the full song.
      const turnRate = (.16 + .38 * build * (.4 + .6 * low)) * (1 - .88 * gather)
        + .20 * after
      turn += dt * turnRate * (1 - restK * .85)
      // The far dancers are made out only late: some seconds into the
      // full song their land and silhouettes gather out of the haze.
      if (after > .75) othersAge += dt; else othersAge = Math.max(0, othersAge - dt)
      u.uOthers.value = ease((othersAge - 4.5) / 3.5)

      // The skirt opens and closes like a flower in slow time, paced by
      // the low notes; in the breath it stands wide and still; on the
      // release it settles as the great cloth takes over.
      flowerPhase += dt * (.35 + .85 * low) * (1 - .92 * gather) * (1 - .6 * after)
      const openGoal = clamp(.48 + .52 * Math.sin(flowerPhase) * (.35 + .65 * low)
        + .22 * build + .55 * gather - .28 * after - .18 * restK, .05, 1)
      open += (openGoal - open) * (1 - Math.exp(-dt * 1.3))
      lift += (clamp(.08 + .5 * low * build + .5 * gather - .35 * after, 0, 1) - lift)
        * (1 - Math.exp(-dt * 2.2))
      armOpen += (clamp(.2 + .7 * build + .4 * gather + .3 * after - .8 * restK, 0, 1)
        - armOpen) * kSlow
      bow += ((.16 + restK * .75 + hush * .1 * (1 - build)) - bow) * kSlow
      const approachGoal = Math.max(build, gather, after)
      if (approachGoal > approach)
        approach += (approachGoal - approach) * (1 - Math.exp(-dt * .4))
      rise += (after - rise) * (1 - Math.exp(-dt * (after > rise ? .5 : .25)))
      azimuth += dt * (.004 + .016 * after + .006 * build) * (1 - restK * .5)

      u.uPhase.value = phase
      u.uTurn.value = landTurn
      u.uTravel.value = travel
      u.uSpread.value = spread
      u.uHem.value = mix(2.1, 345, Math.pow(spread, 1.55))
      u.uAfter.value = after
      u.uHush.value = hush
      u.uKick.value = kick
      u.uSnare.value = snare
      u.uOpen.value = open
      u.uLift.value = lift

      dancer.rotation.y = turn
      headGroup.rotation.x = bow * .48
      headGroup.rotation.y = .35 * Math.sin(turn * .5) * (1 - restK)
      for (const a of arms) {
        a.group.rotation.z = a.side * armOpen * .22
          + Math.sin(flowerPhase * .5) * .05 * a.side
        a.group.rotation.y = -a.side * armOpen * .18
      }

      // Camera: close from the first second, so she stands a tenth of the
      // tall frame in its upper half with her long shadow; travelling in
      // through the verse; held in the breath; on the release the eye
      // rises from low to high over about six seconds and draws back, so
      // we first stand among the folds and then see the whole turning
      // form with her still turning at its middle; settling at rest.
      // The lower middle stays deep violet shade behind our companion.
      const rEase = ease(rise)
      const dist = mix(21, 15.5, ease(approach)) + rEase * 58 - restK * 8
      const camH = mix(3.1, 2.4, ease(approach)) + rEase * 27 - restK * 6
      eye.position.set(Math.sin(azimuth) * dist, camH, Math.cos(azimuth) * dist)
      lookTarget.set(0, 1.05 - dist * mix(.135, .05, rEase) + rEase * 1.2, 0)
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
