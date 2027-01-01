// Moonswing: a swing that hangs from the moon. A wide dark land, three bare
// trees, and far off a tiny figure on a wooden swing, swaying in the slow time
// of a very long pendulum on two threads that vanish into a pale glow in thin
// cloud. On the release the cloud opens: the threads hang from an immense
// crescent moon lying like a boat, and it is the moon that swings, in huge
// slow arcs, so the shadow of every tree, tuft and the small figure sweeps
// over the land like the hands of a clock. One light: the moon. Two colours:
// blue night and ivory. At rest the moon hangs low and warm, the swing empty.
import {SKY, GROUND_VERT, GROUND_FRAG, MOON_VERT, MOON_FRAG, DARK_VERT, DARK_FRAG,
        ROPE_VERT, ROPE_FRAG, GRASS_VERT, GRASS_FRAG, DUST_VERT, DUST_FRAG} from "./night-moonswing-shaders.js"

export const about = {name: "moonswing", says: "a swing hangs from the moon, and on the release the moon itself swings"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smoother = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10) }

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality?.detail ?? .7, .3, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 3200)
  const resources = []
  const u = {
    uT: {value: 0}, uReveal: {value: 0}, uWarm: {value: 0}, uMoonI: {value: .3},
    uKick: {value: 0}, uSnare: {value: 0}, uSwell: {value: 0}, uPx: {value: height},
    uSeed: {value: (seed % 997) * .037}, uFade: {value: 1},
    uMoonDir: {value: new THREE.Vector3(0, .6, -.8)},
    uHorn: {value: new THREE.Vector3(0, 200, -400)},
    uShadow: {value: [new THREE.Vector4(-16, -52, 9, 1.1), new THREE.Vector4(14, -72, 12, 1.4),
                      new THREE.Vector4(-32, -98, 15, 1.7), new THREE.Vector4(2.5, -34, 1.6, .55)]},
  }
  const mat = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (g, m, parent = scene) => {
    const x = new THREE.Mesh(g, m); parent.add(x); resources.push(g); return x
  }

  // sky dome
  const dome = add(new THREE.SphereGeometry(1500, 40, 24),
    mat(`varying vec3 vDir; void main(){ vDir = position;
           gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        SKY + `varying vec3 vDir; void main(){ gl_FragColor = vec4(skyCol(vDir), 1.); }`,
        {side: THREE.BackSide, depthWrite: false}))
  dome.frustumCulled = false; dome.renderOrder = -2

  // the land
  const seg = Math.round(150 * detail)
  const groundGeo = new THREE.PlaneGeometry(1100, 1100, seg, seg)
  groundGeo.rotateX(-Math.PI / 2)
  const ground = add(groundGeo, mat(GROUND_VERT, GROUND_FRAG))
  ground.position.z = -260; ground.frustumCulled = false

  // the moon: an immense crescent lying like a boat
  const moon = add(new THREE.SphereGeometry(92, 72, 48), mat(MOON_VERT, MOON_FRAG))
  moon.frustumCulled = false

  // three bare trees, grown branch by branch into one geometry each
  const darkMat = mat(DARK_VERT, DARK_FRAG)
  const landH = (x, z) => {
    const far = smoother((Math.hypot(x, z + 6) - 14) / 116)
    return far * (2.6 * Math.sin(x * .016 + 1.7) * Math.cos(z * .013 - .6)
                + 1.5 * Math.sin(x * .041 - z * .027 + 4.)
                + .55 * Math.sin(x * .11 + z * .09))
  }
  const growTree = (x, z, hgt) => {
    const pos = [], nor = [], idx = []
    const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3()
    const side = new THREE.Vector3(), side2 = new THREE.Vector3(), dir = new THREE.Vector3()
    const branch = (p, d, len, rad, depth) => {
      a.copy(p); b.copy(p).addScaledVector(d, len)
      side.crossVectors(d, up); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize()
      side2.crossVectors(d, side).normalize()
      const base = pos.length / 3, sides = 5
      for (let i = 0; i <= sides; i++) {
        const t = i / sides * Math.PI * 2, cx = Math.cos(t), sx = Math.sin(t)
        const nx = side.x * cx + side2.x * sx, ny = side.y * cx + side2.y * sx, nz = side.z * cx + side2.z * sx
        pos.push(a.x + nx * rad, a.y + ny * rad, a.z + nz * rad)
        pos.push(b.x + nx * rad * .62, b.y + ny * rad * .62, b.z + nz * rad * .62)
        nor.push(nx, ny, nz, nx, ny, nz)
      }
      for (let i = 0; i < sides; i++) {
        const k = base + i * 2
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
      if (depth <= 0) return
      const kids = depth > 3 ? 3 : 2
      for (let i = 0; i < kids; i++) {
        dir.copy(d)
        dir.x += (random() - .5) * 1.15; dir.z += (random() - .5) * 1.15
        dir.y += .25 + random() * .5; dir.normalize()
        branch(b.clone(), dir.clone(), len * (.62 + random() * .16), rad * .58, depth - 1)
      }
    }
    branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3((random() - .5) * .2, 1, (random() - .5) * .2).normalize(),
           hgt * .34, hgt * .045, 5)
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(idx)
    const tree = add(g, darkMat); tree.position.set(x, landH(x, z) - .25, z); return tree
  }
  growTree(-16, -52, 9); growTree(14, -72, 12); growTree(-32, -98, 15)

  // grass tufts near and middle: one bent blade each, instanced
  {
    const rows = 5, bp = [], bi = []
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1), w = .035 * (1 - t * .85)
      bp.push(-w, t, t * t * .22, w, t, t * t * .22)
      if (i < rows - 1) { const k = i * 2; bi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
    }
    const count = Math.round(6500 * detail)
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3))
    g.setIndex(bi)
    const off = new Float32Array(count * 3), info = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const z = -5 - Math.pow(random(), 1.6) * 95
      const x = (random() - .5) * (26 + -z * 1.5)
      off.set([x, landH(x, z) - .03, z], i * 3)
      info.set([.45 + random() * .75, random() * 6.28, random() * 6.28], i * 3)
    }
    g.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 3))
    g.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 3))
    g.instanceCount = count
    const grass = add(g, mat(GRASS_VERT, GRASS_FRAG, {side: THREE.DoubleSide}))
    grass.frustumCulled = false
  }

  // the swing and the small figure, merged from shaped parts
  const swing = new THREE.Group(); scene.add(swing)
  const mergeParts = parts => {
    const pos = [], nor = []
    for (const [geo, px, py, pz, sx, sy, sz, rz, rx] of parts) {
      const g = geo.toNonIndexed()
      const m = new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(rx || 0, 0, rz || 0))
        .premultiply(new THREE.Matrix4().makeTranslation(px, py, pz))
      m.multiply(new THREE.Matrix4().makeScale(sx, sy, sz))
      g.applyMatrix4(m)
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array)
      g.dispose(); geo.dispose()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    return g
  }
  const S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h)
  const C = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 10)
  const seat = add(mergeParts([
    [new THREE.BoxGeometry(1.25, .055, .30), 0, 0, 0, 1, 1, 1],
    [C(.016, .016, .5), -.56, .22, 0, 1, 1, 1, .18],
    [C(.016, .016, .5), .56, .22, 0, 1, 1, 1, -.18],
  ]), darkMat, swing)
  const figureMat = mat(DARK_VERT, DARK_FRAG, {transparent: true, depthWrite: false})
  const figure = add(mergeParts([
    [C(.13, .30, .52), 0, .30, -.02, 1, 1, .82],                 // dress, a bell of cloth
    [S(.30), 0, .62, -.03, .52, .95, .42, .10],                 // torso leaning a little
    [S(.115), .03, 1.02, -.02, .92, 1.08, .95],                  // head
    [S(.07), -.06, 1.10, -.10, 1, 1, 1],                         // hair gathered behind
    [C(.045, .055, .52), -.30, .66, .02, 1, 1, 1, .85],         // arms reaching out to the threads
    [C(.045, .055, .52), .34, .66, .02, 1, 1, 1, -.85],
    [C(.055, .065, .46), -.13, .16, .20, 1, 1, 1, 0, 1.25],     // legs: thighs forward
    [C(.055, .065, .46), .13, .16, .20, 1, 1, 1, 0, 1.25],
    [C(.04, .05, .44), -.14, -.10, .38, 1, 1, 1, 0, -.15],      // shins hanging, feet pointed
    [C(.04, .05, .44), .14, -.10, .38, 1, 1, 1, 0, -.15],
  ]), figureMat, swing)

  // the two threads, hair-thin, re-aimed each frame from seat to moon
  const ropeMat = mat(ROPE_VERT, ROPE_FRAG, {transparent: true, depthWrite: false,
                                             blending: THREE.AdditiveBlending})
  const ropeGeo = new THREE.CylinderGeometry(.004, .020, 1, 5, 1, true)
  ropeGeo.translate(0, .5, 0)
  const ropeL = add(ropeGeo, ropeMat), ropeR = add(ropeGeo.clone(), ropeMat)
  ropeL.frustumCulled = ropeR.frustumCulled = false

  // stardust falling from the moon's lower horn
  {
    const count = Math.round(700 * detail)
    const p = new Float32Array(count * 3), sd = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      p.set([(random() - .5) * 46, (random() - .5) * 16, (random() - .5) * 30], i * 3)
      sd.set([random(), .6 + random() * .9, .7 + random() * 1.6], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(p, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 3))
    const dust = new THREE.Points(g, mat(DUST_VERT, DUST_FRAG,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    dust.frustumCulled = false; scene.add(dust); resources.push(g)
  }

  const EMPTY = {}
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3()
  const UP = new THREE.Vector3(0, 1, 0)
  let elapsed = 0, phase = .6, amp = .016, reveal = 0, revealed = false, swingT = 0
  let low = 0, gatherS = 0, rest = 0, approach = 0, lastRelease = false, kick = 0, snare = 0, swell = 0
  const SEAT = {x: 2.5, y: 1.15 + landH(2.5, -34), z: -34}, PEND = 30

  const aimRope = (rope, fromX, fromY, fromZ, to) => {
    rope.position.set(fromX, fromY, fromZ)
    tmpA.copy(to); tmpA.x -= fromX; tmpA.y -= fromY; tmpA.z -= fromZ
    const len = Math.max(tmpA.length(), .001)
    rope.scale.set(1, len, 1)
    rope.quaternion.setFromUnitVectors(UP, tmpA.multiplyScalar(1 / len))
  }

  return {scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05); elapsed += dt
      const m = music || EMPTY
      const after = sat(m.after), build = sat(m.build), gather = sat(m.gather), hush = sat(m.hush)
      const rel = sat(m.release) > .12
      low += (sat(m.low) - low) * (1 - Math.exp(-dt * 1.4))
      gatherS += (gather - gatherS) * (1 - Math.exp(-dt * 1.1))
      kick *= Math.exp(-dt * 5); snare *= Math.exp(-dt * 6); swell *= Math.exp(-dt * 1.2)
      if (sat(m.hitKick) > .55) kick = Math.max(kick, sat(m.hitKick))
      if (sat(m.hitSnare) > .5) snare = Math.max(snare, sat(m.hitSnare))
      if (sat(m.hitSwell) > .3) swell = Math.max(swell, sat(m.hitSwell))

      // the swing: a very long pendulum, wider with the low notes,
      // standing still at its highest point in the breath
      const ampGoal = .013 + .045 * low + .022 * build
      amp += (ampGoal - amp) * (1 - Math.exp(-dt * .35))
      phase += dt * .72 * (1 - gatherS * .92)
      const hold = smoother(gatherS)
      const angle = amp * (Math.sin(phase) * (1 - hold) + hold)
      const seatX = SEAT.x + Math.sin(angle) * PEND
      const seatY = SEAT.y + (1 - Math.cos(angle)) * PEND
      swing.position.set(seatX, seatY, SEAT.z)
      swing.rotation.z = angle * .8
      u.uShadow.value[3].x = seatX

      // the release: the cloud opens over a few seconds, and the moon begins to swing
      if (rel && !lastRelease) { revealed = true; phase = Math.PI / 2 }
      lastRelease = rel
      if (revealed) { reveal = Math.min(1, reveal + dt / 4.2); swingT += dt }
      const restGoal = revealed ? hush * (1 - after * .75) : 0
      rest += (restGoal - rest) * (1 - Math.exp(-dt * .5))
      approach += (Math.max(build, after, reveal) - approach) * (1 - Math.exp(-dt * .45))

      // the moon's own swing: huge slow arcs, each calmer, then low and warm at rest
      const arcAmp = revealed ? .46 * Math.exp(-swingT / 6.5) + .045 : 0
      const az = -.10 + Math.sin(swingT * .92) * arcAmp * smoother(reveal)
      const elev = .58 - .16 * smoother(reveal) - .12 * rest
      const dist = 430
      tmpB.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev))
      moon.position.copy(tmpB).multiplyScalar(dist)
      moon.position.y += 6
      u.uMoonDir.value.copy(tmpB)
      u.uHorn.value.copy(moon.position); u.uHorn.value.x -= 34; u.uHorn.value.y -= 74
      tmpC.copy(moon.position); tmpC.x -= 26; tmpC.y -= 66   // where the threads are tied
      const ca = Math.cos(angle * .8), sa = Math.sin(angle * .8)
      aimRope(ropeL, seatX - .58 * ca, seatY + .42 + .58 * sa, SEAT.z, tmpC)
      aimRope(ropeR, seatX + .58 * ca, seatY + .42 - .58 * sa, SEAT.z, tmpC)

      u.uT.value = elapsed
      u.uReveal.value = smoother(reveal)
      u.uWarm.value = rest * .85
      u.uMoonI.value = .30 + .85 * smoother(reveal) + .25 * after - .18 * rest
      u.uFade.value = 1 - smoother(rest)          // at rest the swing is empty
      figure.visible = u.uFade.value > .01
      u.uKick.value = kick; u.uSnare.value = snare; u.uSwell.value = swell

      // camera: travels in through the verse, tilts up as the cloud opens, settles
      const camZ = 15 - 10.5 * approach
      const camY = 2.1 + 1.15 * smoother(reveal) + .25 * Math.sin(elapsed * .11)
      eye.position.set(.8 * Math.sin(elapsed * .07) - 1.6 * smoother(reveal), camY, camZ)
      tmpA.set(SEAT.x * (1 - reveal) - 5 * reveal, 3.4 + 23 * smoother(reveal), -64)
      eye.lookAt(tmpA)
      dome.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uPx.value = h },
    dispose() { for (const r of resources) r.dispose() }}
}
