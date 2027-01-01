// A procession of invented beings carrying lights through a pillar forest,
// kilometres long; on the release the forest lifts its head and walks with them.
import {clothMaterial, lampMaterial, skyMaterial, groundMaterial, merge, M4, lathe} from "./night-procession-kit.js"
export const about = {name: "procession", says: "an endless line of tall gentle beings carrying lights, and the forest walking with them"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const pathX = z => 14 * Math.sin(z * 0.011 + 1.7) + 7 * Math.sin(z * 0.0043)
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 2600)
  const detail = Math.max(0.45, Math.min(1, quality?.detail ?? 0.7))
  const u = {uT: {value: 0}, uRise: {value: 0}, uGlow: {value: 0.9}, uWalk: {value: 0}, uSeed: {value: (seed % 997) * 0.041}}
  const resources = []
  const keep = (...rs) => { resources.push(...rs); return rs[0] }
  // Sky and wet ground.
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(1500, 36, 22)), keep(skyMaterial(THREE, u)))
  sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky)
  const groundGeo = keep(new THREE.PlaneGeometry(900, 1500, 72, 110))
  groundGeo.rotateX(-Math.PI / 2)
  const ground = new THREE.Mesh(groundGeo, keep(groundMaterial(THREE, u)))
  ground.position.z = -620; ground.frustumCulled = false; scene.add(ground)
  // ---- The kit of curved parts, one instanced mesh per part. ----
  const N = Math.round(66 + 48 * detail), SPACING = 7, LENGTH = N * SPACING
  const veilGeo = keep(lathe(THREE, [[1.55, 0], [1.42, 0.7], [1.05, 1.9], [0.72, 3.1], [0.56, 4.0], [0.42, 4.7], [0.34, 5.15], [0.16, 5.5], [0.02, 5.65]], 30))
  const bellGeo = keep(lathe(THREE, [[1.65, 0], [1.58, 0.35], [1.25, 1.1], [0.95, 2.0], [0.78, 2.8], [0.55, 3.4], [0.30, 3.85], [0.10, 4.1], [0.02, 4.25]], 30))
  const capGeo = keep(lathe(THREE, [[0.95, 0], [0.80, 0.45], [0.45, 1.0], [0.16, 1.45], [0.02, 1.65]], 24))
  const houseGeo = keep(merge(THREE, [
    {geo: new THREE.BoxGeometry(2.6, 2.5, 3.4), m: M4(THREE, 0, 1.55, 0)},
    {geo: new THREE.ConeGeometry(2.25, 1.5, 4), m: M4(THREE, 0, 3.55, 0, 0, Math.PI / 4, 0, 1, 1, 1.25)},
    {geo: new THREE.CylinderGeometry(0.16, 0.22, 1.3, 8), m: M4(THREE, 0.7, 4.35, 0.8)},
  ]))
  const legGeo = keep(new THREE.CylinderGeometry(0.13, 0.06, 1, 9, 3)); legGeo.translate(0, -0.5, 0)
  const poleGeo = keep(new THREE.CylinderGeometry(0.045, 0.06, 1, 7)); poleGeo.translate(0, 0.5, 0)
  const wheelGeo = keep(new THREE.TorusGeometry(0.95, 0.13, 9, 26))
  const orbGeo = keep(new THREE.SphereGeometry(0.34, 18, 14))
  const haloGeo = keep(new THREE.PlaneGeometry(2.6, 2.6))
  const pillarGeo = keep(new THREE.CylinderGeometry(0.9, 2.6, 96, 11, 5)); pillarGeo.translate(0, 48, 0)
  const archGeo = keep(new THREE.TorusGeometry(15, 1.15, 9, 30, 2.15))
  const archGeo2 = keep(new THREE.TorusGeometry(12, 0.95, 9, 26, 1.35))
  const parts = []
  function instanced(geo, mat, count, order = 0) {
    const tint = new Float32Array(count * 3), lamp = new Float32Array(count * 3), sd = new Float32Array(count)
    const aTint = new THREE.InstancedBufferAttribute(tint, 3)
    const aLamp = new THREE.InstancedBufferAttribute(lamp, 3)
    const aSeed = new THREE.InstancedBufferAttribute(sd, 1)
    geo.setAttribute('aTint', aTint); geo.setAttribute('aLamp', aLamp); geo.setAttribute('aSeed', aSeed)
    const mesh = new THREE.InstancedMesh(geo, mat, count)
    mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh)
    const part = {mesh, tint, lamp, sd, aTint, aLamp, aSeed, count}
    parts.push(part); return part
  }
  const veilMat = keep(clothMaterial(THREE, u, [0.55, 0.58, 0.72], {inst: true, folds: true, rim: 0.8}))
  const bellMat = keep(clothMaterial(THREE, u, [0.62, 0.52, 0.34], {inst: true, rim: 0.6}))
  const woodMat = keep(clothMaterial(THREE, u, [0.42, 0.30, 0.20], {inst: true, wood: true, rim: 0.35}))
  const houseMat = keep(clothMaterial(THREE, u, [0.50, 0.42, 0.36], {inst: true, windows: true, rim: 0.4}))
  const stoneMat = keep(clothMaterial(THREE, u, [0.30, 0.36, 0.46], {inst: true, rim: 0.9}))
  const veils = instanced(veilGeo, veilMat, N)
  const bells = instanced(bellGeo, bellMat, N)
  const caps = instanced(capGeo, veilMat, N)
  const houses = instanced(houseGeo, houseMat, N)
  const legs = instanced(legGeo, woodMat, N * 2)
  const poles = instanced(poleGeo, woodMat, N)
  const wheels = instanced(wheelGeo, woodMat, N * 2)
  const orbs = instanced(orbGeo, keep(lampMaterial(THREE, u, false)), N, 4)
  const halos = instanced(haloGeo, keep(lampMaterial(THREE, u, true)), N, 5)
  // The pillar forest and broken arches, standing still all song.
  const pillars = instanced(pillarGeo, stoneMat, 34)
  const arches = instanced(archGeo, stoneMat, 5)
  const arches2 = instanced(archGeo2, stoneMat, 4)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(),
    P = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3()
  const setInst = (part, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
    E.set(rx, ry, rz); Q.setFromEuler(E); P.set(x, y, z); S.set(sx, sy, sz)
    M.compose(P, Q, S); part.mesh.setMatrixAt(i, M)
  }
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1, z = 50 - Math.floor(i / 2) * 58 - random() * 22
    const x = pathX(z) + side * (19 + random() * 20)
    setInst(pillars, i, x, -2, z, (random() - 0.5) * 0.05, random() * 3, (random() - 0.5) * 0.07, 0.8 + random() * 1.1, 0.85 + random() * 0.7)
    pillars.tint.set([0.75 + random() * 0.4, 0.8 + random() * 0.35, 0.95 + random() * 0.4], i * 3)
    pillars.lamp.set([0, -100, 0], i * 3); pillars.sd[i] = random()
  }
  const archZ = [-95, -230, -390, -560, -720], arch2Z = [-165, -310, -475, -645]
  archZ.forEach((z, i) => {
    setInst(arches, i, pathX(z), 1.5, z, 0, (random() - 0.5) * 0.24, 0.5 + (random() - 0.5) * 0.1, 1)
    arches.tint.set([0.8, 0.85, 1.0], i * 3); arches.lamp.set([0, -100, 0], i * 3); arches.sd[i] = random()
  })
  arch2Z.forEach((z, i) => {
    setInst(arches2, i, pathX(z) + 3, 0.5, z, 0, (random() - 0.5) * 0.3, 1.15, 1)
    arches2.tint.set([0.7, 0.78, 0.95], i * 3); arches2.lamp.set([0, -100, 0], i * 3); arches2.sd[i] = random()
  })
  // ---- The giant: two of the pillars are its legs. ----
  const giantMat = keep(clothMaterial(THREE, u, [0.16, 0.20, 0.34], {stars: true, rim: 1.4}))
  const giant = new THREE.Group(); scene.add(giant)
  const gAdd = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(keep(geo), giantMat)
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz)
    m.frustumCulled = false; giant.add(m); return m
  }
  const torsoGeo = lathe(THREE, [[30, 0], [34, 26], [30, 55], [23, 82], [15, 100], [7, 110], [2, 114]], 36)
  gAdd(torsoGeo, 0, 138, 0)
  const headGeo = new THREE.SphereGeometry(24, 32, 24)
  gAdd(headGeo, 0, 272, -4, 0.18, 0, 0, 0.82, 1.08, 0.9)
  const armGeo = new THREE.CylinderGeometry(4.5, 9, 150, 14, 4); armGeo.translate(0, -75, 0)
  gAdd(armGeo, -30, 232, 2, 0.06, 0, 0.16)
  gAdd(armGeo.clone(), 30, 232, 2, -0.04, 0, -0.13)
  const handGeo = lathe(THREE, [[1, 0], [6.5, 4], [7.5, 11], [4.5, 19], [1.2, 24]], 20)
  gAdd(handGeo, -54, 62, 8, Math.PI, 0, 0.2)
  gAdd(handGeo.clone(), 50, 68, -2, Math.PI, 0, -0.18)
  const gLegGeo = new THREE.CylinderGeometry(7, 13, 150, 16, 5); gLegGeo.translate(0, 75, 0)
  const legL = gAdd(gLegGeo, -24, -4, 6, 0, 0, 0.05)
  const legR = gAdd(gLegGeo.clone(), 24, -4, -14, 0, 0, -0.05)
  const giantZ = -175
  giant.position.set(pathX(giantZ), 0, giantZ)
  // ---- The beings: kind, size and colours fixed by seed. ----
  const KINDS = [0, 1, 2, 0, 3, 1, 0, 2] // veil, bell, lamp, house
  const VEIL_TINTS = [[0.42, 0.48, 0.78], [0.30, 0.62, 0.62], [0.58, 0.42, 0.72], [0.78, 0.72, 0.60], [0.36, 0.44, 0.66]]
  const beings = []
  for (let i = 0; i < N; i++) {
    const kind = KINDS[i % 8], scale = (kind === 3 ? 0.95 : 0.85) + random() * 0.45
    beings.push({kind, scale, seed: random(), sway: 0.7 + random() * 0.6,
      legLen: (kind === 0 ? 3.1 : kind === 1 ? 2.1 : kind === 2 ? 4.3 : 0) * scale})
    const vt = VEIL_TINTS[Math.floor(random() * VEIL_TINTS.length)]
    veils.tint.set(vt, i * 3); caps.tint.set(vt, i * 3)
    bells.tint.set([0.9 + random() * 0.35, 0.78 + random() * 0.3, 0.55 + random() * 0.3], i * 3)
    houses.tint.set([0.85 + random() * 0.3, 0.8 + random() * 0.25, 0.75 + random() * 0.25], i * 3)
    const rose = i % 5 === 3
    const lampTint = rose ? [1.0, 0.42, 0.45] : [1.0, 0.58 + random() * 0.14, 0.24]
    orbs.tint.set(lampTint, i * 3); halos.tint.set(lampTint, i * 3)
    for (const part of [veils, bells, caps, houses, poles, orbs, halos]) part.sd[i] = beings[i].seed
    legs.sd[i * 2] = legs.sd[i * 2 + 1] = beings[i].seed
    wheels.sd[i * 2] = wheels.sd[i * 2 + 1] = beings[i].seed
    legs.tint.set([0.8, 0.72, 0.62], i * 6); legs.tint.set([0.8, 0.72, 0.62], i * 6 + 3)
    wheels.tint.set([0.75, 0.68, 0.6], i * 6); wheels.tint.set([0.75, 0.68, 0.6], i * 6 + 3)
    poles.tint.set([0.8, 0.72, 0.62], i * 3)
  }
  for (const part of parts) { part.aTint.needsUpdate = true; part.aSeed.needsUpdate = true }
  let elapsed = 0, walk = 0, speed = 0, rise = 0, gatherS = 0, buildS = 0, glowS = 0.9, camZ = 42
  const EMPTY = {}
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
      const m = music || EMPTY
      const build = sat(m.build), gather = sat(m.gather), after = sat(m.after), hush = sat(m.hush)
      buildS += (build - buildS) * (1 - Math.exp(-dt * 0.8))
      gatherS += (gather - gatherS) * (1 - Math.exp(-dt * (gather > gatherS ? 3.2 : 0.9)))
      // They walk in step with the song; in the breath, all stand still at once.
      const wantSpeed = (0.85 + buildS * 1.5 + after * 1.1) * (1 - gatherS) * (1 - hush * 0.3)
      speed += (wantSpeed - speed) * (1 - Math.exp(-dt * (wantSpeed < speed ? 3.0 : 0.7)))
      walk += speed * dt
      // The release is a latch: once risen, the world stays risen.
      if (after > 0.02 || sat(m.release) > 0.1) rise = Math.min(1, rise + dt / 7.5 * (0.35 + after))
      const r = rise * rise * (3 - 2 * rise)
      glowS += ((0.72 + 0.5 * sat(m.level) + 0.22 * sat(m.hitKick) + 0.3 * after - 0.25 * gatherS) - glowS) * (1 - Math.exp(-dt * 5))
      u.uT.value = elapsed; u.uRise.value = r; u.uGlow.value = glowS; u.uWalk.value = walk
      // Place every being on the winding path.
      for (let i = 0; i < N; i++) {
        const b = beings[i]
        const s = ((i * SPACING + walk) % LENGTH + LENGTH) % LENGTH
        const z = 46 - s, x = pathX(z)
        const dxdz = 14 * 0.011 * Math.cos(z * 0.011 + 1.7) + 7 * 0.0043 * Math.cos(z * 0.0043)
        const yaw = Math.atan2(dxdz, 1) // forward is -Z, walking toward -Z
        const stride = Math.max(0.8, 0.81 * b.legLen)
        const phase = (walk + i * SPACING) / stride * Math.PI
        const bob = Math.abs(Math.sin(phase)) * 0.13 * b.scale * Math.min(1, speed)
        const sway = Math.sin(phase) * 0.035 * b.sway * Math.min(1, speed)
        const baseY = b.legLen * 0.97 + bob - 0.4
        const lampLocal = b.kind === 3 ? [1.7, 3.1, -2.0] : b.kind === 2 ? [0, 5.1, 0] : [1.05, 3.3, -1.15]
        const lx = x + (lampLocal[0] * Math.cos(yaw) + lampLocal[2] * Math.sin(yaw)) * b.scale
        const lz = z + (-lampLocal[0] * Math.sin(yaw) + lampLocal[2] * Math.cos(yaw)) * b.scale
        const ly = baseY + lampLocal[1] * b.scale
        for (const part of [veils, bells, caps, houses, poles, orbs, halos]) part.lamp.set([lx, ly, lz], i * 3)
        legs.lamp.set([lx, ly, lz], i * 6); legs.lamp.set([lx, ly, lz], i * 6 + 3)
        wheels.lamp.set([lx, ly, lz], i * 6); wheels.lamp.set([lx, ly, lz], i * 6 + 3)
        const hide = 0.0001
        setInst(veils, i, x, baseY, z, 0, yaw, sway, b.kind === 0 ? b.scale : hide)
        setInst(bells, i, x, baseY, z, Math.sin(phase * 0.5) * 0.02, yaw, sway * 1.4, b.kind === 1 ? b.scale : hide)
        setInst(caps, i, x, baseY + 5.55 * b.scale, z, 0, yaw, sway, b.kind === 2 ? b.scale : hide)
        setInst(houses, i, x, -0.4 + Math.sin(phase * 2) * 0.03, z, 0, yaw, Math.sin(phase) * 0.012, b.kind === 3 ? b.scale : hide)
        // Legs swing from the hip; stride and phase are matched so feet plant.
        for (let side = 0; side < 2; side++) {
          const swing = Math.sin(phase + side * Math.PI) * 0.42 * Math.min(1, speed * 1.4)
          const hipX = (side ? 0.42 : -0.42) * b.scale
          const hx = x + hipX * Math.cos(yaw), hz = z - hipX * Math.sin(yaw)
          setInst(legs, i * 2 + side, hx, baseY + 0.25 * b.scale, hz, swing, yaw, 0,
            b.kind === 3 ? hide : b.scale, b.kind === 3 ? hide : b.legLen + 0.3 * b.scale, b.kind === 3 ? hide : b.scale)
          const wx = x + (side ? 1.45 : -1.45) * b.scale * Math.cos(yaw)
          const wz = z - (side ? 1.45 : -1.45) * b.scale * Math.sin(yaw)
          setInst(wheels, i * 2 + side, wx, 0.55 * b.scale, wz, (walk + i * SPACING) / 0.95, yaw + Math.PI / 2, 0,
            b.kind === 3 ? b.scale : hide)
        }
        // The lamp pole, angled from the shoulder to the light.
        const px = x + 0.55 * b.scale * Math.cos(yaw), pz = z - 0.55 * b.scale * Math.sin(yaw)
        setInst(poles, i, px, baseY + 3.9 * b.scale, pz, -0.85, yaw, -0.5,
          b.kind === 2 || b.kind === 3 ? hide : b.scale, 2.1 * b.scale, b.scale)
        const orbScale = b.scale * (b.kind === 2 ? 1.9 : 1)
        setInst(orbs, i, lx, ly, lz, 0, 0, 0, orbScale)
        setInst(halos, i, lx, ly, lz, 0, 0, 0, b.scale)
      }
      for (const part of parts) { part.mesh.instanceMatrix.needsUpdate = true; part.aLamp.needsUpdate = true }
      // The giant takes one slow step as we rise, and keeps walking after.
      const stepLift = Math.sin(Math.min(1, r * 1.15) * Math.PI)
      legR.position.y = -4 + stepLift * 7; legR.position.z = -14 - r * 26
      legR.rotation.x = -stepLift * 0.10
      legL.rotation.x = r * 0.045
      giant.position.y = Math.sin(elapsed * 0.11) * 1.6 * r
      giant.rotation.z = Math.sin(elapsed * 0.07) * 0.006 * (0.3 + r)
      // Camera: far from the thread in the quiet, drawn near as it builds,
      // still in the breath, then rising along the giant on the release.
      camZ += ((42 - buildS * 24 - r * 6) - camZ) * (1 - Math.exp(-dt * 0.55))
      const nearX = pathX(camZ) + 27 - buildS * 19
      const camX = nearX * (1 - r) + (pathX(giantZ) + 58) * r
      const camY = (2.6 + buildS * 2.2) * (1 - r) + 86 * r + Math.sin(elapsed * 0.09) * 0.5
      eye.position.set(camX, camY, camZ + r * 55)
      T.set(
        (pathX(-80)) * (1 - r) + pathX(giantZ) * r,
        (6 + buildS * 3) * (1 - r) + 150 * r,
        -80 * (1 - r) + giantZ * r)
      eye.lookAt(T)
      sky.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const part of parts) part.mesh.dispose(); for (const res of resources) res.dispose() },
  }
}
