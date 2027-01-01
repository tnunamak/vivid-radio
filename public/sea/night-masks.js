// A wall of porcelain masks hanging in the dark, and what is inside them.
// Hundreds of blank sleeping faces hang on threads in a shallow dome that
// fills the picture. One tiny figure on a swing carries the only warm light
// before the largest mask; cold blue falls from far above. While the song
// gathers its breath the nearest masks lean back together, like grass. On
// the release they turn round in a wave running out from the middle, and
// the hollow of every mask holds a piece of one enormous warm evening sky,
// sampled by the direction of sight so the bowls join into a single picture
// of clouds and birds. At rest they turn back, one by one, from the edges.
import {faceZ, faceShade, MASK_VERT, MASK_FRAG, THREAD_VERT, THREAD_FRAG, BACK_VERT, BACK_FRAG, GLOW_VERT, GLOW_FRAG} from "./night-masks-face.js"

export const about = {name: "masks", says: "a wall of sleeping porcelain masks turns round and every hollow holds the same evening sky"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.5, Math.min(1, (quality && quality.detail) || .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 500)
  const resources = []
  const keep = o => { resources.push(o); return o }
  const u = {
    uT: {value: 0}, uTurn: {value: 0}, uLean: {value: 0}, uNote: {value: 0},
    uKick: {value: 0}, uLamp: {value: new THREE.Vector3(0, 7, -30)},
    uLampI: {value: 1.2}, uCold: {value: .7}, uSkyI: {value: .6},
    uThreadI: {value: 1}, uWarmGlow: {value: .5}, uGlowI: {value: .8},
  }

  // The dark the masks hang in: no horizon, no floor, a cold depth above.
  const back = new THREE.Mesh(keep(new THREE.SphereGeometry(230, 28, 18)),
    keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: BACK_VERT, fragmentShader: BACK_FRAG,
      side: THREE.BackSide, depthWrite: false})))
  back.frustumCulled = false
  back.renderOrder = -2
  scene.add(back)

  // One face, instanced over the whole dome.
  const segX = 18, segY = 24
  const count = Math.round(150 + 95 * detail)
  const base = new THREE.BufferGeometry()
  {
    const pos = new Float32Array((segX + 1) * (segY + 1) * 3)
    const nor = new Float32Array((segX + 1) * (segY + 1) * 3)
    const shade = new Float32Array((segX + 1) * (segY + 1))
    const idx = new Uint32Array(segX * segY * 6)
    let k = 0, q = 0
    for (let j = 0; j <= segY; j++) for (let i = 0; i <= segX; i++) {
      const x = i / segX * 2 - 1, y = j / segY * 2 - 1, e = .012
      const dzdx = (faceZ(x + e, y) - faceZ(x - e, y)) / (2 * e) / .8
      const dzdy = (faceZ(x, y + e) - faceZ(x, y - e)) / (2 * e)
      const inv = 1 / Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1)
      pos[k] = x * .8; pos[k + 1] = y; pos[k + 2] = faceZ(x, y)
      nor[k] = -dzdx * inv; nor[k + 1] = -dzdy * inv; nor[k + 2] = inv
      k += 3
      shade[q++] = faceShade(x, y)
    }
    k = 0
    for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i, b = a + segX + 1
      idx[k++] = a; idx[k++] = a + 1; idx[k++] = b
      idx[k++] = a + 1; idx[k++] = b + 1; idx[k++] = b
    }
    base.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    base.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    base.setAttribute("aShade", new THREE.BufferAttribute(shade, 1))
    base.setIndex(new THREE.BufferAttribute(idx, 1))
  }
  const geo = keep(new THREE.InstancedBufferGeometry())
  geo.index = base.index
  geo.setAttribute("position", base.getAttribute("position"))
  geo.setAttribute("normal", base.getAttribute("normal"))
  geo.setAttribute("aShade", base.getAttribute("aShade"))
  geo.instanceCount = count

  const aPos = new Float32Array(count * 4)
  const aMisc = new Float32Array(count * 4)
  const threadPos = new Float32Array(count * 6)
  const threadMisc = new Float32Array(count * 4)
  const threadSway = new Float32Array(count * 2)
  const put = (i, x, y, z, s, dist) => {
    const phase = random()
    aPos.set([x, y, z, s], i * 4)
    const note = (dist > .18 && dist < .48 && y > 2 && i % 37 === 5) ? (x < 0 ? 1 : -1) : 0
    aMisc.set([phase, -x * .007 + (random() - .5) * .34, dist, note], i * 4)
    threadPos.set([x, y + s * .99, z - .15 * s, x * 1.18, y + 42, z - 6], i * 6)
    threadMisc.set([phase, 0, phase, 1], i * 4)
    threadSway.set([s, s], i * 2)
  }
  put(0, 0, 8.5, -38, 6.2, 0)                    // the largest, upper half, house-front size
  put(1, -11.5, 13.5, -43, 3.5, .27)
  put(2, 12, 12.5, -44, 3.3, .28)
  for (let i = 3; i < count; i++) {
    const f = (i - 2) / (count - 3)
    const r = .15 + .87 * Math.sqrt(f)
    const ang = i * 2.399963 + ((seed || 0) % 13) * .21 + (random() - .5) * .35
    const x = Math.cos(ang) * r * 49
    const y = 6 + Math.sin(ang) * r * 37
    const z = -40 - r * r * 30 - Math.abs(x) * .07 + (random() - .5) * 6
    const s = .30 + 2.85 * Math.pow(Math.max(0, 1 - r), 2.4) + random() * .16
    put(i, x, y, z, s, Math.min(1, r))
  }
  geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 4))
  geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(aMisc, 4))
  const masks = new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({
    uniforms: u, vertexShader: MASK_VERT, fragmentShader: MASK_FRAG, side: THREE.DoubleSide})))
  masks.frustumCulled = false
  scene.add(masks)

  const threadGeo = keep(new THREE.BufferGeometry())
  threadGeo.setAttribute("position", new THREE.BufferAttribute(threadPos, 3))
  threadGeo.setAttribute("aThread", new THREE.BufferAttribute(threadMisc, 2))
  threadGeo.setAttribute("aSway", new THREE.BufferAttribute(threadSway, 1))
  const threads = new THREE.LineSegments(threadGeo, keep(new THREE.ShaderMaterial({
    uniforms: u, vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG})))
  threads.frustumCulled = false
  scene.add(threads)

  // The tiny figure on her swing, before the largest mask, lamp in hand.
  const dark = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.012, .014, .032)}))
  const swing = new THREE.Group()
  swing.position.set(0, 30, -30.5)
  const drop = 23.5
  for (const sx of [-.95, .95]) {
    const rope = new THREE.Mesh(keep(new THREE.CylinderGeometry(.016, .016, drop, 5)),
      keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.14, .11, .09)})))
    rope.position.set(sx, -drop / 2, 0)
    swing.add(rope)
  }
  const seat = new THREE.Group()
  seat.position.set(0, -drop, 0)
  swing.add(seat)
  const addPart = (g, x, y, z, rz, rx) => {
    const m = new THREE.Mesh(keep(g), dark)
    m.position.set(x, y, z)
    m.rotation.z = rz || 0
    m.rotation.x = rx || 0
    seat.add(m)
    return m
  }
  addPart(new THREE.BoxGeometry(2.3, .09, .55), 0, 0, 0)
  addPart(new THREE.CylinderGeometry(.17, .46, 1.15, 14), -.1, .55, 0)          // dress
  addPart(new THREE.CylinderGeometry(.155, .20, .6, 12), -.1, 1.32, 0)          // torso
  addPart(new THREE.SphereGeometry(.20, 16, 12), -.1, 1.86, 0)                  // head, bowed to the lamp
  addPart(new THREE.SphereGeometry(.215, 16, 12), -.13, 1.90, -.06).scale.set(1, 1.12, 1)  // hair
  addPart(new THREE.CylinderGeometry(.055, .045, .95, 8), .38, 1.22, .18, -1.05)  // arm to the lamp
  addPart(new THREE.CylinderGeometry(.05, .04, .8, 8), -.48, 1.18, .05, .55)      // other arm, resting
  addPart(new THREE.CylinderGeometry(.07, .05, 1.0, 8), .02, -.32, .34, 0, .5)     // legs over the edge
  addPart(new THREE.CylinderGeometry(.07, .05, 1.0, 8), -.26, -.34, .32, 0, .42)
  const lampCore = new THREE.Mesh(keep(new THREE.OctahedronGeometry(.17)),
    keep(new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.75, .68)})))
  lampCore.position.set(.88, .82, .34)
  seat.add(lampCore)
  const lampCage = new THREE.Mesh(keep(new THREE.TorusGeometry(.21, .018, 6, 20)), dark)
  lampCage.position.copy(lampCore.position)
  seat.add(lampCage)
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.6, 3.6)),
    keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})))
  glow.position.copy(lampCore.position)
  glow.renderOrder = 3
  seat.add(glow)
  scene.add(swing)

  let elapsed = 0, turn = 0, turning = false, returning = false
  let lean = 0, noteEnv = 0, kickEnv = 0, swellEnv = 0, approach = 0, afterSm = 0
  const lookTarget = new THREE.Vector3(0, 6.5, -38)
  eye.position.set(0, .5, 15)
  eye.lookAt(lookTarget)

  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(frame.dt) ? frame.dt : 0))
      const m = frame.music || {}
      elapsed += dt
      const gather = sat(m.gather), after = sat(m.after), hush = sat(m.hush)
      afterSm += (after - afterSm) * (1 - Math.exp(-dt * 1.2))
      // The one great change, driven by the song's own values, never by t.
      if (sat(m.release) > .08 || after > .5) { turning = true; returning = false }
      if (turning && turn > .97 && after < .25 && hush > .42) returning = true
      if (returning) {
        if (hush > .25) turn = Math.max(0, turn - dt * .045)   // back one by one, from the edges
        if (turn <= 0) { turning = false; returning = false }
      } else if (turning) {
        turn = Math.min(1, turn + dt * .62)                     // wave out in about a second and a half
      }
      lean += (gather - lean) * (1 - Math.exp(-dt * 2.2))
      noteEnv = Math.max(noteEnv * Math.exp(-dt * 1.6), sat(m.hitSnare) * .9, m.beat ? .55 : 0)
      kickEnv = Math.max(kickEnv * Math.exp(-dt * 3.2), sat(m.hitKick))
      swellEnv = Math.max(swellEnv * Math.exp(-dt * 1.1), sat(m.hitSwell))
      const wantApproach = Math.max(sat(m.build) * .75, gather, afterSm)
      approach += (wantApproach - approach) * (1 - Math.exp(-dt * .55))

      // The swing breathes; the lamp travels with it and lights the porcelain.
      const swingA = Math.sin(elapsed * .42) * (.035 + .02 * kickEnv + .015 * sat(m.level))
      swing.rotation.z = swingA
      swing.rotation.x = Math.sin(elapsed * .29 + 1.3) * .018
      const lx = .88, ly = -drop + .82
      u.uLamp.value.set(
        swing.position.x + lx * Math.cos(swingA) - ly * Math.sin(swingA),
        swing.position.y + lx * Math.sin(swingA) + ly * Math.cos(swingA),
        swing.position.z + .34)
      const flicker = 1 + .035 * Math.sin(elapsed * 7.3) * Math.sin(elapsed * 3.1 + 2.)
      u.uLampI.value = (1.05 + .55 * hush + .4 * sat(m.intimacy) + .55 * swellEnv) * flicker
      u.uGlowI.value = .55 + .35 * hush + .4 * swellEnv
      u.uWarmGlow.value = .35 + .4 * hush + .3 * turn
      u.uCold.value = .55 + .55 * sat(m.air) + .35 * afterSm
      u.uSkyI.value = .5 + .55 * afterSm
      u.uThreadI.value = .8 + .5 * sat(m.pres)
      u.uT.value = elapsed
      u.uTurn.value = turn
      u.uLean.value = lean
      u.uNote.value = noteEnv
      u.uKick.value = kickEnv

      // A slow camera with weight: far in the quiet, drawn in as the breath
      // gathers, then a long arc while the sky stands open. It never pops.
      const camZ = 15 - 9.5 * approach - 1.5 * turn
      const camX = Math.sin(elapsed * .05) * 1.4 + turn * 1.6 * Math.sin(elapsed * .10 + .6)
      const camY = .5 + 1.7 * approach + .8 * turn + Math.sin(elapsed * .07) * .35
      eye.position.set(camX, camY, camZ)
      lookTarget.set(camX * .25, 6.5 + 1.2 * turn, -38)
      eye.lookAt(lookTarget)
      glow.quaternion.copy(eye.quaternion)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.updateProjectionMatrix()
    },
    dispose() {
      for (const r of resources) r.dispose()
      base.dispose()
    },
  }
}
