// A dome of a thousand cells: muqarnas tiers over a dark polished floor, one
// small lamp below, and on the release every cell opens like an eyelid to
// morning light while the tiers turn against each other into new stars.
import {CELL_VERT, CELL_FRAG, GLASS_FRAG, SKY_FRAG, FLOOR_FRAG, BAND_VERT,
  BAND_FRAG, PLAIN_FRAG, GLOW_FRAG, BEAM_VERT, BEAM_FRAG, BIRD_VERT,
  BIRD_FRAG} from "./night-muqarnas-shaders.js"

export const about = {name: "muqarnas",
  says: "a dome of honeycomb cells opens its thousand eyelids to the morning"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
const WORLD_VERT = `
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
void main(){
  vWorld = position; vNormal = normal; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}`

// Merge baked geometries that share position / normal / uv, with an optional
// per-vertex turn rate so ring bands can turn with their tier.
function merge(THREE, parts) {
  let verts = 0, indices = 0
  for (const part of parts) {
    verts += part.geometry.attributes.position.count
    indices += part.geometry.index.count
  }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3)
  const uv = new Float32Array(verts * 2), rate = new Float32Array(verts)
  const idx = new Uint32Array(indices)
  let vOff = 0, iOff = 0
  for (const part of parts) {
    const g = part.geometry, count = g.attributes.position.count
    pos.set(g.attributes.position.array, vOff * 3)
    nor.set(g.attributes.normal.array, vOff * 3)
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vOff * 2)
    rate.fill(part.rate || 0, vOff, vOff + count)
    const gi = g.index.array
    for (let i = 0; i < gi.length; i++) idx[iOff + i] = gi[i] + vOff
    vOff += count; iOff += gi.length
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  out.setAttribute("aTurnRate", new THREE.BufferAttribute(rate, 1))
  out.setIndex(new THREE.BufferAttribute(idx, 1))
  return out
}

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .1, 1600)
  const detail = Math.max(.4, Math.min(1, quality?.detail ?? .7))
  const lampPos = new THREE.Vector3(8.6, 1.7, 1.5)
  const u = {
    uTime: {value: 0}, uOpen: {value: 0}, uTurn: {value: 0},
    uCrown: {value: 0}, uClimb: {value: 0}, uLamp: {value: .8},
    uKick: {value: 0}, uGather: {value: 0}, uMode: {value: 0},
    uLampPos: {value: lampPos}, uColour: {value: new THREE.Color(.05, .04, .06)}
  }
  const resources = []
  const add = (geometry, vertexShader, fragmentShader, opts = {}) => {
    const material = new THREE.ShaderMaterial(
      {uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...opts})
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    scene.add(mesh)
    resources.push(geometry, material)
    return mesh
  }

  // Sky seen through the crown, and the dark polished floor.
  add(new THREE.SphereGeometry(700, 32, 20), WORLD_VERT, SKY_FRAG,
    {side: THREE.BackSide, depthWrite: false})
  const floor = new THREE.CircleGeometry(72, 72)
  floor.rotateX(-Math.PI / 2)
  add(floor, WORLD_VERT, FLOOR_FRAG)

  // Twelve tiers of cells, sixteen- and twelve-fold, leaning over each other.
  const counts = [96, 96, 80, 64, 64, 48, 48, 32, 32, 24, 16, 16]
  const tiers = []
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    tiers.push({
      radius: 8 + 44 * Math.pow(1 - t, 1.22),
      y: 19 + 59 * Math.pow(t, .92),
      count: counts[i],
      cellH: 5.4 - 1.9 * t,
      tilt: .22 + .95 * t,
      rate: (i % 2 ? -1 : 1) * (.45 + .05 * i),
      delay: (1 - t) * .6
    })
  }
  const total = counts.reduce((a, b) => a + b, 0)
  const aCell = new Float32Array(total * 4)
  const aInfo = new Float32Array(total * 4)
  const aMisc = new Float32Array(total * 4)
  let c = 0
  for (let i = 0; i < 12; i++) {
    const tier = tiers[i]
    for (let j = 0; j < tier.count; j++, c++) {
      const angle = j / tier.count * Math.PI * 2 + (i % 2) * Math.PI / tier.count
      const cellW = 2 * Math.PI * tier.radius / tier.count * .94
      aCell.set([angle, i, tier.radius, tier.y], c * 4)
      aInfo.set([cellW, tier.cellH, 1.7 - .7 * (i / 11), tier.rate], c * 4)
      aMisc.set([tier.tilt, (j + i) % 4, tier.delay,
        i >= 10 ? (i - 9) / 2 : 0], c * 4)
    }
  }
  // One cell: a true curved hollow, narrowing to an arch at the top.
  const segX = Math.max(4, Math.round(8 * detail))
  const segY = Math.max(4, Math.round(7 * detail))
  const cellPos = [], cellUv = [], cellIdx = []
  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY
    const narrow = 1 - .38 * smooth((v - .55) / .45)
    for (let ix = 0; ix <= segX; ix++) {
      const uu = ix / segX, x = (uu - .5) * narrow
      const hollow = (1 - Math.pow(uu * 2 - 1, 2)) *
        Math.pow(Math.sin(v * Math.PI), .75)
      cellPos.push(x, v, hollow)
      cellUv.push(uu, v)
    }
  }
  for (let iy = 0; iy < segY; iy++) for (let ix = 0; ix < segX; ix++) {
    const a = iy * (segX + 1) + ix, b = a + 1, d = a + segX + 1, e = d + 1
    cellIdx.push(a, d, b, b, d, e)
  }
  const cellGeo = new THREE.InstancedBufferGeometry()
  cellGeo.setAttribute("position",
    new THREE.BufferAttribute(new Float32Array(cellPos), 3))
  cellGeo.setAttribute("uv",
    new THREE.BufferAttribute(new Float32Array(cellUv), 2))
  cellGeo.setIndex(cellIdx)
  cellGeo.computeVertexNormals()
  cellGeo.setAttribute("aCell", new THREE.InstancedBufferAttribute(aCell, 4))
  cellGeo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(aInfo, 4))
  cellGeo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(aMisc, 4))
  cellGeo.instanceCount = total
  // Glass first, behind the hollow; then the glazed cell that folds open.
  const glassU = {...u, uMode: {value: 1}}
  const glassMat = new THREE.ShaderMaterial({uniforms: glassU,
    vertexShader: CELL_VERT, fragmentShader: GLASS_FRAG, toneMapped: false,
    side: THREE.DoubleSide})
  const glass = new THREE.Mesh(cellGeo, glassMat)
  glass.frustumCulled = false
  scene.add(glass)
  resources.push(glassMat)
  add(cellGeo, CELL_VERT, CELL_FRAG, {side: THREE.DoubleSide})

  // Gold ring bands between tiers, turning with their tier.
  const bandParts = tiers.map(tier => {
    const g = new THREE.CylinderGeometry(tier.radius + .55, tier.radius + .9,
      1.0, 72, 1, true)
    g.translate(0, tier.y - .55, 0)
    return {geometry: g, rate: tier.rate}
  })
  add(merge(THREE, bandParts), BAND_VERT, BAND_FRAG, {side: THREE.DoubleSide})

  // Sixteen pillars carrying the dome, and the crown star ring.
  const pillarParts = []
  for (let j = 0; j < 16; j++) {
    const a = j / 16 * Math.PI * 2
    const g = new THREE.CylinderGeometry(1.05, 1.45, 20, 10)
    g.translate(Math.cos(a) * 53.5, 10, Math.sin(a) * 53.5)
    pillarParts.push({geometry: g})
    const cap = new THREE.CylinderGeometry(1.9, 1.25, 1.6, 10)
    cap.translate(Math.cos(a) * 53.5, 20.4, Math.sin(a) * 53.5)
    pillarParts.push({geometry: cap})
  }
  const crownRing = new THREE.TorusGeometry(8.4, .55, 8, 48)
  crownRing.rotateX(Math.PI / 2)
  crownRing.translate(0, 80.5, 0)
  pillarParts.push({geometry: crownRing})
  add(merge(THREE, pillarParts), BAND_VERT, BAND_FRAG)

  // Somebody small who sits and looks up, beside the one lamp.
  const figureParts = []
  const robe = new THREE.ConeGeometry(1.05, 2.7, 14)
  robe.translate(10.4, 1.35, -.6)
  figureParts.push({geometry: robe})
  const head = new THREE.SphereGeometry(.34, 14, 10)
  head.translate(10.4, 3.05, -.6)
  figureParts.push({geometry: head})
  const shoulders = new THREE.SphereGeometry(.62, 14, 10)
  shoulders.scale(1.25, .62, .8)
  shoulders.translate(10.4, 2.45, -.6)
  figureParts.push({geometry: shoulders})
  const lampStand = new THREE.CylinderGeometry(.09, .16, 1.5, 8)
  lampStand.translate(lampPos.x, .75, lampPos.z)
  figureParts.push({geometry: lampStand})
  const lampCup = new THREE.CylinderGeometry(.34, .18, .42, 12)
  lampCup.translate(lampPos.x, 1.62, lampPos.z)
  figureParts.push({geometry: lampCup})
  add(merge(THREE, figureParts), BAND_VERT, PLAIN_FRAG)

  // The lamp's glow, always facing the eye.
  add(new THREE.PlaneGeometry(7, 7), `
    varying vec2 vUv;
    void main(){ vUv = uv;
      vec4 mv = viewMatrix * vec4(${lampPos.x.toFixed(2)},
        ${lampPos.y.toFixed(2)}, ${lampPos.z.toFixed(2)}, 1.);
      mv.xy += position.xy;
      gl_Position = projectionMatrix * mv; }`, GLOW_FRAG,
    {blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})

  // Soft beams of dusty light from the crown, once the cells open.
  const beamGeo = new THREE.InstancedBufferGeometry()
  const beamBase = new THREE.PlaneGeometry(1, 1)
  beamGeo.setAttribute("position", beamBase.attributes.position)
  beamGeo.setAttribute("uv", beamBase.attributes.uv)
  beamGeo.setIndex(beamBase.index)
  const beamData = new Float32Array(12 * 4)
  for (let j = 0; j < 12; j++)
    beamData.set([j / 12 * Math.PI * 2 + .13, .4 + random() * .6,
      5 + random() * 4, random() * 6.28], j * 4)
  beamGeo.setAttribute("aBeam", new THREE.InstancedBufferAttribute(beamData, 4))
  beamGeo.instanceCount = 12
  add(beamGeo, BEAM_VERT, BEAM_FRAG, {blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, side: THREE.DoubleSide})

  // A few white birds circling in the pale gold above the crown.
  const birdGeo = new THREE.InstancedBufferGeometry()
  birdGeo.setAttribute("position", new THREE.BufferAttribute(
    new Float32Array([0, 0, .55, -1, 0, -.15, 0, 0, -.55,
                      0, 0, .55, 0, 0, -.55, 1, 0, -.15]), 3))
  const birdData = new Float32Array(9 * 4)
  for (let j = 0; j < 9; j++)
    birdData.set([random() * 6.28, 5 + random() * 9, 84 + random() * 7,
      (j % 2 ? -1 : 1) * (.05 + random() * .04)], j * 4)
  birdGeo.setAttribute("aBird", new THREE.InstancedBufferAttribute(birdData, 4))
  birdGeo.instanceCount = 9
  add(birdGeo, BIRD_VERT, BIRD_FRAG, {side: THREE.DoubleSide})

  const state = {open: 0, turn: 0, climb: 0, lamp: .8, kick: 0, travel: 0,
    gather: 0, time: (seed % 97) * .37}
  const camFrom = new THREE.Vector3(-4, 4.5, 60)
  const camTo = new THREE.Vector3(9, 31, 27)
  const lookFrom = new THREE.Vector3(1, 36, 0)
  const lookTo = new THREE.Vector3(0, 64, 0)
  const camPos = new THREE.Vector3(), lookPos = new THREE.Vector3()

  function step(frame) {
    const music = frame.music || {}
    const dt = Math.min(.05, Math.max(0, frame.dt || 0))
    const after = sat(music.after), build = sat(music.build)
    const gather = sat(music.gather), low = sat(music.low)
    state.time += dt
    // The release opens the dome over seconds; rest closes it more slowly.
    const openRate = after > state.open ? .62 : .36
    state.open += (after - state.open) * Math.min(1, dt * openRate)
    if (after > .02) state.turn += dt * after * .021
    state.climb += ((build * .92 + low * .08) - state.climb) *
      Math.min(1, dt * 1.4)
    state.gather += (gather - state.gather) * Math.min(1, dt * 2.2)
    const lampTarget = (.82 + .3 * low) * (1 - state.gather * .88) *
      (1 - state.open * .55)
    state.lamp += (lampTarget - state.lamp) * Math.min(1, dt * 3)
    state.kick = Math.max(state.kick * Math.exp(-dt * 7),
      sat(music.hitKick) * .8)
    const travelTarget = sat(build * .3 + state.open * .85)
    state.travel += (travelTarget - state.travel) * Math.min(1, dt * .55)
    u.uTime.value = state.time
    u.uOpen.value = state.open
    u.uTurn.value = state.turn
    u.uCrown.value = smooth((state.open - .45) / .55)
    u.uClimb.value = state.climb
    u.uLamp.value = state.lamp
    u.uKick.value = state.kick
    u.uGather.value = state.gather
    // A slow rise from the floor's edge toward the crown, with weight.
    const s = smooth(state.travel)
    camPos.lerpVectors(camFrom, camTo, s)
    camPos.x += Math.sin(state.time * .07) * 1.6
    camPos.y += Math.sin(state.time * .05 + 1.3) * .8
    lookPos.lerpVectors(lookFrom, lookTo, s)
    eye.position.copy(camPos)
    eye.lookAt(lookPos)
  }

  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = eye.aspect < 1 ? 62 : 50
    eye.updateProjectionMatrix()
  }
  resize(width, height)
  step({dt: 0, music: {}})

  return {scene, eye, step, resize,
    dispose() { for (const r of resources) r.dispose() }}
}
