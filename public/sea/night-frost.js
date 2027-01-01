// Frost: a light under the ice of an endless frozen lake, and what it turns out to be.
//
// One light, and it is below. For a long while it is only a dim green-gold lamp far
// under black ice, lighting the cracks as it passes; in the verse it comes nearer
// and is seen to be long; in the breath it goes dark; on the release it is before
// and below us and gigantic, a kind river of light with veil fins, swimming past
// under the ice while the camera glides with it. Its glow comes up through the
// whole lake, the ice answers with one long crack of light to the horizon, and the
// land round us is seen for the first time: mountains. At rest the glow goes on
// under the far shore, and the mountains stay, faintly, because the world is not
// what it was before.
//
// The ice has real depth: four layers (surface cracks, white cracks, two depths of
// frozen bubbles) are each offset along the eye's direction by their own depth, so
// they slide against each other as the camera glides. Nothing pops in: the being is
// first a lamp a few hundred metres off, then a long shape, then the river.
// Everything is driven by the music's values, never by t; the only clock is the
// sum of dt, slowed and quickened by the song. Linear light throughout: deep
// .002-.03, lit ice and snow .1-.6, the being and the one window 1.5-6 at source.
import {VERT_WORLD, SKY_FRAG, MOUNTAIN_FRAG, SHORE_FRAG, TREE_FRAG, HOUSE_FRAG, WINDOW_FRAG, BODY_VERT, BODY_FRAG, FIN_VERT, FIN_FRAG, HALO_FRAG, ICE_FRAG, MIST_FRAG, SNOW_VERT, SNOW_FRAG } from "./night-frost-shaders.js"

export const about = {name: "frost", says: "a kind river of light swims under the frozen lake, and the mountains appear"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k
const smoother = k => { k = sat(k); return k * k * k * (k * (k * 6 - 15) + 10) }


export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .1, 2400)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : .7, .3, 1)
  let rs = (seed | 0) || 17
  const rnd = typeof random === "function" ? random : () => { rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

  const u = {
    uT: {value: 0}, uSeed: {value: (Math.abs(seed | 0) % 89) * .137},
    uGlow: {value: .3}, uBeing: {value: .25}, uReveal: {value: 0}, uDark: {value: 0},
    uKick: {value: 0}, uSnare: {value: 0}, uCrack: {value: 0}, uCrackGlow: {value: 0},
    uSigma: {value: 17}, uSwim: {value: .4}, uWindow: {value: 1}, uMist: {value: .25},
    uDetail: {value: detail},
    uHead: {value: new THREE.Vector3(-40, -16, -330)}, uTail: {value: new THREE.Vector3(110, -16, -330)},
    uBeingAz: {value: new THREE.Vector2(0, -1)},
  }
  const disposables = []
  const add = (geo, frag, opts, vert) => {
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: vert || VERT_WORLD, fragmentShader: frag, toneMapped: false, ...(opts || {})})
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    scene.add(mesh); disposables.push(geo, mat)
    return mesh
  }

  // ---- sky: no moon, a few stars, mist at the horizon lit from below ----
  const sky = add(new THREE.SphereGeometry(1100, 40, 20), SKY_FRAG, {side: THREE.BackSide, depthWrite: false})
  sky.renderOrder = 0

  // ---- mountains: two ridge rings, unseen until the glow lights their snow ----
  const ridge = (radius, base, amp, off) => {
    const n = 180, pos = new Float32Array((n + 1) * 2 * 3), nor = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx = []
    const hAt = a => {
      let h = 0, f = 3, w = 1
      for (let o = 0; o < 4; o++) { h += w * Math.abs(Math.sin(a * f + off + o * 1.7)); f = f * 2 + 1; w *= .55 }
      return base + amp * Math.pow(h / 1.9, 1.6)
    }
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, x = Math.sin(a) * radius, z = -Math.cos(a) * radius, top = hAt(a)
      pos.set([x, -4, z, x, top, z], i * 6)
      nor.set([-Math.sin(a), 0, Math.cos(a), -Math.sin(a), 0, Math.cos(a)], i * 6)
      uv.set([a * 20, 0, a * 20, 1], i * 4)
      if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
  }
  const farRidge = add(ridge(780, 26, 150, 2.1), MOUNTAIN_FRAG, {side: THREE.DoubleSide})
  const nearRidge = add(ridge(600, 10, 74, 5.7), MOUNTAIN_FRAG, {side: THREE.DoubleSide})
  farRidge.renderOrder = 1; nearRidge.renderOrder = 1

  // ---- far shore: dark land ring, bare trees, one lit window ----
  const shoreGeo = new THREE.RingGeometry(238, 760, 96, 1); shoreGeo.rotateX(-Math.PI / 2)
  const shore = add(shoreGeo, SHORE_FRAG)
  shore.position.y = .22; shore.renderOrder = 1

  // Bare trees: tapered branch quads merged into one geometry, on the far shore.
  const treePos = [], treeUv = []
  const branch = (x, y, z, ang, len, wid, depth, face) => {
    const dx = Math.sin(ang) * len, dy = Math.cos(ang) * len
    const px = Math.cos(ang) * wid, py = -Math.sin(ang) * wid
    const x2 = x + dx, y2 = y + dy
    treePos.push(x - px, y - py, z, x + px, y + py, z, x2 + px * .4, y2 + py * .4, z,
                 x - px, y - py, z, x2 + px * .4, y2 + py * .4, z, x2 - px * .4, y2 - py * .4, z)
    for (let i = 0; i < 6; i++) treeUv.push(face, depth)
    if (depth >= 4 || len < .7) return
    branch(x2, y2, z, ang + .38 + rnd() * .3, len * .72, wid * .62, depth + 1, face)
    branch(x2, y2, z, ang - .34 - rnd() * .3, len * .76, wid * .62, depth + 1, face)
    if (depth < 2) branch(x + dx * .55, y + dy * .55, z, ang + (rnd() < .5 ? -.7 : .7), len * .5, wid * .5, depth + 2, face)
  }
  for (let i = 0; i < 46; i++) {
    const a = -1.05 + rnd() * 1.9, r = 244 + rnd() * 26
    const x = Math.sin(a) * r, z = -Math.cos(a) * r
    if (Math.abs(a - .42) < .07) continue               // leave the house its clearing
    branch(x, .2, z, (rnd() - .5) * .14, 3.4 + rnd() * 3.2, .16, 0, a)
  }
  const treeGeo = new THREE.BufferGeometry()
  treeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(treePos), 3))
  treeGeo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(treePos.length).fill(0).map((_, i) => i % 3 === 2 ? 1 : 0), 3))
  treeGeo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(treeUv), 2))
  const trees = add(treeGeo, TREE_FRAG, {side: THREE.DoubleSide})
  trees.renderOrder = 1

  // The one lit window: a small dark house, warm glass, the scale-giver.
  const houseA = .42, houseR = 252
  const house = new THREE.Group()
  house.position.set(Math.sin(houseA) * houseR, .2, -Math.cos(houseA) * houseR)
  house.rotation.y = -houseA
  scene.add(house)
  const houseGeo = new THREE.BufferGeometry()
  { // walls and a pitched roof as one prism, front face toward the lake (+z local)
    const w = 3.4, d = 2.6, h = 2.4, roof = 1.5
    const v = [[-w,0,d],[w,0,d],[w,h,d],[-w,h,d],[-w,0,-d],[w,0,-d],[w,h,-d],[-w,h,-d],[0,h+roof,d],[0,h+roof,-d]]
    const faces = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,8],[6,7,9],[3,8,9,7],[2,6,9,8]]
    const p = [], nrm = [], t = []
    for (const f of faces) for (const i of (f.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3])) {
      p.push(...v[f[i]]); nrm.push(0, 0, 1); t.push(0, v[f[i]][1] / (h + roof))
    }
    houseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3))
    houseGeo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nrm), 3))
    houseGeo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(t), 2))
  }
  const houseMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT_WORLD, toneMapped: false, fragmentShader: HOUSE_FRAG})
  const houseMesh = new THREE.Mesh(houseGeo, houseMat); houseMesh.frustumCulled = false; houseMesh.renderOrder = 1
  house.add(houseMesh); disposables.push(houseGeo, houseMat)
  const winGeo = new THREE.PlaneGeometry(1.05, 1.25)
  const winMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT_WORLD, toneMapped: false, fragmentShader: WINDOW_FRAG})
  const winMesh = new THREE.Mesh(winGeo, winMat)
  winMesh.position.set(-1.1, 1.35, 2.62); winMesh.frustumCulled = false; winMesh.renderOrder = 1
  house.add(winMesh); disposables.push(winGeo, winMat)

  // ---- the being: a long smooth body with veil fins, built as a swept tube ----
  const being = new THREE.Group(); scene.add(being)
  const LEN = 240
  const tube = (along, around) => {
    const pos = new Float32Array((along + 1) * (around + 1) * 3)
    const nor = new Float32Array((along + 1) * (around + 1) * 3)
    const uvA = new Float32Array((along + 1) * (around + 1) * 2)
    const idx = []
    let k = 0, m = 0
    for (let i = 0; i <= along; i++) {
      const s = i / along                                  // 0 head, 1 tail
      const x = (s - .5) * LEN
      const r = 7.2 * Math.pow(Math.sin(Math.PI * clamp(.06 + .9 * s, 0, 1)), .62) * (1 - .34 * s) + .001
      for (let j = 0; j <= around; j++) {
        const a = j / around * Math.PI * 2
        const cy = Math.cos(a), sz = Math.sin(a)
        pos[k] = x; pos[k + 1] = cy * r * .58; pos[k + 2] = sz * r; k += 3
        nor[k - 3] = 0; nor[k - 2] = cy; nor[k - 1] = sz
        uvA[m] = s; uvA[m + 1] = j / around; m += 2
      }
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j, b = a + around + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    g.setAttribute("uv", new THREE.BufferAttribute(uvA, 2))
    g.setIndex(idx)
    return g
  }
  const bodyMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: BODY_VERT, toneMapped: false,
    transparent: true, depthWrite: false, fragmentShader: BODY_FRAG})
  const bodyGeo = tube(110, 22)
  const body = new THREE.Mesh(bodyGeo, bodyMat)
  body.frustumCulled = false; body.renderOrder = 2
  being.add(body); disposables.push(bodyGeo, bodyMat)

  // Veil fins: two long ribbons along the flanks, waving slowly.
  const fin = side => {
    const along = 90, across = 7
    const pos = new Float32Array((along + 1) * (across + 1) * 3)
    const nor = new Float32Array((along + 1) * (across + 1) * 3)
    const uvA = new Float32Array((along + 1) * (across + 1) * 2)
    const idx = []
    let k = 0, m = 0
    for (let i = 0; i <= along; i++) {
      const s = i / along, x = (s - .5) * LEN * .94
      const root = 6.4 * Math.pow(Math.sin(Math.PI * clamp(.08 + .86 * s, 0, 1)), .7) * (1 - .3 * s)
      const reach = 13 * Math.pow(Math.sin(Math.PI * clamp(.05 + .92 * s, 0, 1)), .8)
      for (let j = 0; j <= across; j++) {
        const t = j / across
        pos[k] = x; pos[k + 1] = -1.2 - t * 2.4; pos[k + 2] = side * (root + t * reach); k += 3
        nor[k - 3] = 0; nor[k - 2] = 1; nor[k - 1] = 0
        uvA[m] = s; uvA[m + 1] = t; m += 2
      }
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3))
    g.setAttribute("uv", new THREE.BufferAttribute(uvA, 2))
    g.setIndex(idx)
    return g
  }
  const finMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: FIN_VERT, toneMapped: false,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    fragmentShader: FIN_FRAG})
  for (const side of [1, -1]) {
    const g = fin(side)
    const mesh = new THREE.Mesh(g, finMat)
    mesh.frustumCulled = false; mesh.renderOrder = 2
    being.add(mesh); disposables.push(g)
  }
  disposables.push(finMat)

  // Soft halo around the being, veiled by the ice drawn over it.
  const haloGeo = new THREE.PlaneGeometry(300, 74)
  const haloMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT_WORLD, toneMapped: false,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: HALO_FRAG})
  const halo = new THREE.Mesh(haloGeo, haloMat)
  halo.frustumCulled = false; halo.renderOrder = 2
  scene.add(halo); disposables.push(haloGeo, haloMat)

  // ---- the ice: black, deep, four parallax layers, lit from below ----
  const iceGeo = new THREE.CircleGeometry(246, 96); iceGeo.rotateX(-Math.PI / 2)
  const ice = add(iceGeo, ICE_FRAG, {transparent: true, depthWrite: false})
  ice.renderOrder = 3

  // ---- mist above the ice, catching lines of light from below ----
  const mistGeo = new THREE.PlaneGeometry(560, 560); mistGeo.rotateX(-Math.PI / 2)
  const mist = add(mistGeo, MIST_FRAG, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  mist.position.set(0, 3.2, -150); mist.renderOrder = 4

  // ---- blown snow, low over the ice, gusting on the kick ----
  const snowCount = Math.round(1100 * detail)
  const snowPos = new Float32Array(snowCount * 3)
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (rnd() - .5) * 170
    snowPos[i * 3 + 1] = .15 + Math.pow(rnd(), 2) * 4.5
    snowPos[i * 3 + 2] = (rnd() - .5) * 170
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3))
  const snowMat = new THREE.ShaderMaterial({uniforms: u, toneMapped: false, transparent: true, depthWrite: false,
    vertexShader: SNOW_VERT,
    fragmentShader: SNOW_FRAG})
  const snow = new THREE.Points(snowGeo, snowMat)
  snow.frustumCulled = false; snow.renderOrder = 5
  scene.add(snow); disposables.push(snowGeo, snowMat)

  // ---- the song drives it ----
  // Key places on the being's path. It is first seen small and far, a lamp under
  // the far ice; it approaches through the verse, darkens in the breath, then
  // swims past before and below us on the release and goes on under the far shore.
  const K0 = new THREE.Vector3(38, -17, -345)     // hushed: a lamp far away
  const K1 = new THREE.Vector3(16, -13, -205)     // verse/breath: nearer, and long
  const K2 = new THREE.Vector3(-6, -7.5, -82)     // release: before and below us
  const K3 = new THREE.Vector3(-168, -12, -262)   // rest: under the far shore
  const pos = new THREE.Vector3(), target = new THREE.Vector3(), tmp = new THREE.Vector3()
  const EMPTY = {}
  let clock = 0, near = 0, dark = 0, full = 0, reveal = 0, glow = .3, beingLight = .25
  let passT = -1, pass = 0, crack = 0, crackGlow = 0, kick = 0, snare = 0, travel = 0, resetT = 0
  let wasRelease = false

  eye.position.set(0, 2.35, 9)
  eye.lookAt(0, -4, -80)

  return {
    scene, eye,
    step(frame) {
      const dt = clamp(Number.isFinite(frame.dt) ? frame.dt : 0, 0, .05)
      const m = frame.music || EMPTY
      const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
      const release = sat(m.release), hush = sat(m.hush), level = sat(m.level)

      // two clocks: the camera calm, the world quickening with the song
      clock += dt * (.55 + .8 * level + .5 * after)
      u.uT.value = clock

      // approach through the verse; the breath draws the light down and dark
      const nearGoal = Math.max(build * .85, gather, passT >= 0 ? 1 : 0)
      near += (nearGoal - near) * (1 - Math.exp(-dt * .55))
      const darkGoal = gather * (1 - after) * (passT >= 0 ? 0 : 1)
      dark += (darkGoal - dark) * (1 - Math.exp(-dt * (darkGoal > dark ? 1.5 : 2.6)))
      full += (after - full) * (1 - Math.exp(-dt * .8))

      // the release: one large change, carried with weight over the pass
      const releaseEdge = release > .18 && !wasRelease
      wasRelease = release > .18
      if (passT < 0 && (releaseEdge || after > .55)) passT = 0
      if (passT >= 0) {
        passT += dt * (.30 + .85 * Math.max(after, release)) / 10
        pass = sat(passT)
      }
      // the crack runs when the being is under us, then stays as a faint scar
      if (pass > .16 && crack < 1) crack = Math.min(1, crack + dt / 2.4)
      const crackGoal = crack >= 1 ? .16 : (crack > 0 ? 1 : 0)
      crackGlow += (crackGoal - crackGlow) * (1 - Math.exp(-dt * (crackGoal > crackGlow ? 2.2 : .35)))

      // mountains are revealed by the glow and never quite go away again
      const revealGoal = Math.max(full, passT >= 0 ? .88 : 0)
      reveal += (revealGoal - reveal) * (1 - Math.exp(-dt * (revealGoal > reveal ? .38 : .045)))

      // light strength: lamp, then river, then a glow under the far shore
      const passGlow = passT >= 0 ? Math.sin(Math.PI * clamp(.12 + .8 * pass, 0, 1)) : 0
      const glowGoal = (.30 + .55 * near + 2.5 * passGlow * Math.max(full, .35)) * (1 - .88 * dark)
      glow += (glowGoal - glow) * (1 - Math.exp(-dt * (glowGoal > glow ? .5 : .3)))
      const beingGoal = (.22 + .5 * near + 2.1 * passGlow * Math.max(full, .35)) * (1 - .9 * dark)
      beingLight += (beingGoal - beingLight) * (1 - Math.exp(-dt * (beingGoal > beingLight ? .55 : .3)))

      // beats move small things: snow gusts, bubble glints, the window breathes
      kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 5.5))
      snare = Math.max(sat(m.hitSnare), snare * Math.exp(-dt * 7))
      u.uKick.value = kick; u.uSnare.value = snare
      u.uWindow.value = .94 + .10 * kick + .05 * Math.sin(clock * 2.3)
      u.uSwim.value = .35 + .8 * full + .45 * kick
      u.uMist.value = .22 + .85 * passGlow * full + .2 * gather
      u.uGlow.value = glow; u.uBeing.value = beingLight
      u.uReveal.value = reveal; u.uDark.value = dark
      u.uCrack.value = crack; u.uCrackGlow.value = crackGlow
      u.uSigma.value = 17 + 30 * passGlow + 9 * near

      // a long hush after the rest lets the lake forget, slowly, for the next song
      if (hush > .45 && after < .08 && build < .1 && pass >= 1) {
        resetT += dt
        if (resetT > 5) { passT = Math.max(-1, passT - dt / 7); pass = sat(passT); crack = Math.max(0, crack - dt / 7); crackGlow = Math.min(crackGlow, crack) }
      } else resetT = 0

      // where the being is: far lamp, long shape, river passing, far shore
      if (passT < 0) {
        pos.lerpVectors(K0, K1, smoother(near))
        pos.x += Math.sin(clock * .11) * 9
        pos.y += Math.sin(clock * .17) * 1.2
      } else if (pass < .45) {
        pos.lerpVectors(K1, K2, smoother(pass / .45))
      } else {
        pos.lerpVectors(K2, K3, smoother((pass - .45) / .55))
      }
      being.position.copy(pos)
      // it turns as it comes: foreshortened lamp, then its whole length across us
      const turn = passT < 0 ? lerp(.62, .30, near) : lerp(.30, -.16, smoother(pass))
      being.rotation.set(0, turn + Math.sin(clock * .09) * .03, Math.sin(clock * .21) * .018)
      being.updateMatrixWorld()
      u.uHead.value.set(-LEN / 2, 0, 0); being.localToWorld(u.uHead.value)
      u.uTail.value.set(LEN / 2, 0, 0); being.localToWorld(u.uTail.value)
      halo.position.copy(pos); halo.position.y += 2
      halo.lookAt(eye.position)

      // camera: low over the ice, gliding with the being on the pass, always calm.
      // The horizon sits in the upper half; the ice before us stays dark and still
      // behind the jellyfish, and the great thing moves in the upper half.
      const travelGoal = near * 9 + smoother(pass) * 46
      travel += (travelGoal - travel) * (1 - Math.exp(-dt * .5))
      const sway = Math.sin(clock * .07) * 1.4
      eye.position.set(
        sway + clamp(pos.x * .10, -7, 5),
        2.35 + near * .5 + passGlow * 1.1 - dark * .25 + Math.sin(clock * .13) * .12 - kick * .05,
        9 - travel)
      target.set(pos.x * .22, -4.2 + reveal * 1.6 - passGlow * .8, eye.position.z - 85)
      eye.lookAt(target)
      sky.position.copy(eye.position)
      tmp.copy(pos).sub(eye.position); tmp.y = 0
      const tl = Math.max(tmp.length(), .001)
      u.uBeingAz.value.set(tmp.x / tl, tmp.z / tl)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.fov = eye.aspect < .62 ? 60 : 54
      eye.updateProjectionMatrix()
    },
    dispose() { for (const d of disposables) d.dispose() },
  }
}
