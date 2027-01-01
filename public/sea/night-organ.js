// Inside an organ as large as a mountain range: hundreds of pipes in curved
// rows, a lamp walking a gangway between them, bellows behind. In the quiet
// two or three far pipes breathe pale gold. On the release a wave runs from
// the small pipes at the sides to the greatest in the middle and the whole
// forest slides upward, with enormous weight, into one great arch, breath
// joining high above into rolling vaults. At rest the pipes sink again.
import {pipeVert, pipeFrag, breathVert, breathFrag, sheetVert, sheetFrag,
  skyVert, skyFrag, solidVert, solidFrag, glowVert, glowFrag,
  ringVert, ringFrag, dustVert, dustFrag} from "./night-organ-shaders.js"
export const about = {name: "organ", says: "inside a mountain-range organ, the pipes rise into an arch"}
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.min(1, Math.max(.35, quality?.detail ?? .7))
  let s = (seed | 0) || 17
  const rnd = random || (() => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(57, width / height, .1, 900)
  const U = {uAfter: {value: 0}, uGather: {value: 0}, uClock: {value: 0}, uLow: {value: 0},
    uKick: {value: 0}, uLamp: {value: new THREE.Vector3(0, -6, 0)},
    uColor: {value: new THREE.Color(.1, .07, .05)}, uPlank: {value: 0},
    uRingA: {value: 0}, uPixel: {value: height / 800}}
  const mat = (vertexShader, fragmentShader, extra = {}) =>
    new THREE.ShaderMaterial({uniforms: U, vertexShader, fragmentShader, ...extra})
  const disposables = []
  const keep = o => { disposables.push(o); return o }

  // ---- the pipe forest -------------------------------------------------
  // Curved rows like a forest. Rank runs from the small pipes at the sides
  // to the greatest in the middle; tops end at different heights, the
  // greatest already highest, so the arch is latent in the quiet picture.
  const pipes = []
  const rows = 7
  for (let r = 0; r < rows; r++) {
    const R = 62 + r * 24, count = 30 + r * 5
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? .5 : i / (count - 1)
      const ang = (f - .5) * (1.55 - r * .07) + (rnd() - .5) * .012
      const x = Math.sin(ang) * R * 1.18
      const z = 34 - Math.cos(ang) * R - r * 4
      const centre = 1 - Math.abs(f - .5) * 2
      const rank = Math.min(1, Math.pow(centre, 1.35) * .92 + r / rows * .18 + rnd() * .05)
      const h = 52 + rank * 92 + rnd() * 14
      const top = -20 + rank * 46 + (rnd() - .5) * 9 + r * 1.6
      const kind = rnd() < .52 ? 0 : rnd() < .62 ? 1 : 2
      pipes.push({x, z, rad: .85 + rank * 2.3 + rnd() * .35, h, base: top - h,
        kind, phase: rnd() * 6.283, rank, seed: rnd(), row: r, quiet: 0})
    }
  }
  // Two or three far pipes speak in the quiet: choose three from the back rows.
  const far = pipes.filter(p => p.row >= 5 && p.rank > .45)
  for (let k = 0; k < 3 && far.length; k++)
    far.splice(Math.floor(rnd() * far.length), 1)[0].quiet = 1
  const instanced = (base, list) => {
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    for (const name of ["position", "normal", "uv"]) g.setAttribute(name, base.getAttribute(name))
    const n = list.length, aPipe = new Float32Array(n * 4), aInfo = new Float32Array(n * 4),
      aMisc = new Float32Array(n * 4)
    list.forEach((p, i) => {
      aPipe.set([p.x, p.z, p.rad, p.h], i * 4)
      aInfo.set([p.kind, p.phase, p.rank, p.seed], i * 4)
      aMisc.set([p.quiet, p.base, rnd(), p.row], i * 4)
    })
    g.setAttribute("aPipe", new THREE.InstancedBufferAttribute(aPipe, 4))
    g.setAttribute("aInfo", new THREE.InstancedBufferAttribute(aInfo, 4))
    g.setAttribute("aMisc", new THREE.InstancedBufferAttribute(aMisc, 4))
    g.instanceCount = n
    return keep(g)
  }
  const metal = pipes.filter(p => p.kind < 2), wood = pipes.filter(p => p.kind > 1.5)
  const pipeMat = keep(mat(pipeVert, pipeFrag))
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const metalMesh = new THREE.Mesh(instanced(cyl, metal), pipeMat)
  const woodMesh = new THREE.Mesh(instanced(box, wood), pipeMat)
  metalMesh.frustumCulled = woodMesh.frustumCulled = false
  scene.add(metalMesh, woodMesh)

  // Breath columns from every top, and the lit sheet at every mouth.
  const breathGeo = new THREE.PlaneGeometry(1, 1, 1, 12); breathGeo.translate(0, .5, 0)
  const addBlend = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}
  const breath = new THREE.Mesh(instanced(breathGeo, pipes), keep(mat(breathVert, breathFrag, addBlend)))
  breath.frustumCulled = false; breath.renderOrder = 6; scene.add(breath)
  const sheetGeo = new THREE.PlaneGeometry(1, 1)
  const sheet = new THREE.Mesh(instanced(sheetGeo, pipes), keep(mat(sheetVert, sheetFrag, addBlend)))
  sheet.frustumCulled = false; sheet.renderOrder = 7; scene.add(sheet)

  // ---- sky, bellows, gangway, walker -----------------------------------
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(760, 24, 16)),
    keep(mat(skyVert, skyFrag, {side: THREE.BackSide, depthWrite: false})))
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky)

  const solid = (r, g, b, plank = 0) => {
    const u = {...U, uColor: {value: new THREE.Color(r, g, b)}, uPlank: {value: plank}}
    return keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: solidVert, fragmentShader: solidFrag}))
  }
  // The great leather bellows behind the rows: house-high folds that open
  // slowly while the song draws its breath, and lean the whole forest.
  const bellows = new THREE.Group()
  const leather = solid(.13, .075, .06), timber = solid(.20, .12, .06)
  const folds = []
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(keep(new THREE.BoxGeometry(15, 78, 2.2)), i % 2 ? leather : timber)
    f.position.set((i - 4) * 15.5, 6, 0); f.rotation.y = (i % 2 ? 1 : -1) * .38
    folds.push(f); bellows.add(f)
  }
  const beamT = new THREE.Mesh(keep(new THREE.BoxGeometry(150, 4, 5)), timber)
  beamT.position.y = 47; bellows.add(beamT)
  const beamB = beamT.clone(); beamB.position.y = -35; bellows.add(beamB)
  bellows.position.set(0, 4, -238); scene.add(bellows)

  // A narrow wooden gangway between the rows, and somebody tiny walking it.
  const gangY = -9, gangZ = x => 10 - Math.pow(x / 58, 2) * 20
  const ribbon = (() => {
    const seg = 56, pos = [], uv = [], idx = []
    for (let i = 0; i <= seg; i++) {
      const x = -58 + 116 * i / seg, z = gangZ(x)
      pos.push(x, gangY, z - 1.15, x, gangY, z + 1.15, x, gangY - 1.1, z + 1.15)
      uv.push(i / seg, 0, i / seg, 1, i / seg, 1)
      if (i < seg) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    const n = new Float32Array(pos.length)
    for (let i = 0; i < pos.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0 }
    g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setIndex(idx)
    return keep(g)
  })()
  const gangway = new THREE.Mesh(ribbon, solid(.17, .105, .055, 1))
  gangway.frustumCulled = false; scene.add(gangway)
  const railPts = []
  for (let i = 0; i <= 24; i++) { const x = -58 + 116 * i / 24; railPts.push(new THREE.Vector3(x, gangY + 1.5, gangZ(x) - 1.1)) }
  const rail = new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 48, .07, 5)), timber)
  rail.frustumCulled = false; scene.add(rail)

  const walker = new THREE.Group()
  const coat = new THREE.Mesh(keep(new THREE.CylinderGeometry(.34, .62, 1.9, 10)), solid(.05, .045, .09))
  coat.position.y = .95; walker.add(coat)
  const head = new THREE.Mesh(keep(new THREE.SphereGeometry(.30, 10, 8)), solid(.30, .20, .14))
  head.position.y = 2.15; walker.add(head)
  const lampBall = new THREE.Mesh(keep(new THREE.SphereGeometry(.20, 10, 8)),
    keep(new THREE.MeshBasicMaterial({color: new THREE.Color(3.2, 1.9, .8)})))
  lampBall.position.set(.85, 1.25, .25); walker.add(lampBall)
  const lampGlow = new THREE.Mesh(keep(new THREE.PlaneGeometry(5, 5)), keep(mat(glowVert, glowFrag, addBlend)))
  lampGlow.renderOrder = 8; scene.add(lampGlow)
  scene.add(walker)

  // Rings of haze pressed outward by the low notes.
  const rings = []
  for (let i = 0; i < 6; i++) {
    const u = {...U, uRingA: {value: 0}}
    const m = new THREE.Mesh(keep(new THREE.RingGeometry(.97, 1, 72)),
      keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: ringVert, fragmentShader: ringFrag, ...addBlend})))
    m.rotation.x = -Math.PI / 2; m.position.set(0, 16, -46); m.frustumCulled = false; m.renderOrder = 5
    rings.push({mesh: m, u, phase: i / 6}); scene.add(m)
  }
  // Dust in the breath, rising when the organ speaks.
  const dustN = Math.floor(900 * detail), dustPos = new Float32Array(dustN * 3), dustSeed = new Float32Array(dustN)
  for (let i = 0; i < dustN; i++) {
    dustPos.set([(rnd() - .5) * 230, -22 + rnd() * 30, -135 + rnd() * 155], i * 3)
    dustSeed[i] = rnd()
  }
  const dustGeo = keep(new THREE.BufferGeometry())
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  const dust = new THREE.Points(dustGeo, keep(mat(dustVert, dustFrag, addBlend)))
  dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust)

  // ---- the song ----------------------------------------------------------
  let after = 0, gather = 0, build = 0, low = 0, kick = 0, clock = 0, walk = .6, ringT = 0, hush = 0
  const lampWorld = new THREE.Vector3()
  function step({dt, music}) {
    const d = Math.min(dt || 1 / 60, .05)
    const ease = (v, target, rate) => v + (target - v) * Math.min(1, d * rate)
    // The rise is carried out with weight over seconds, and sinks as slowly.
    after = ease(after, music.after || 0, after < (music.after || 0) ? .42 : .30)
    gather = ease(gather, music.gather || 0, 1.4)
    build = ease(build, music.build || 0, .8)
    hush = ease(hush, music.hush || 0, .8)
    low = ease(low, music.low || 0, 3)
    kick = Math.max(music.hitKick || 0, kick * Math.exp(-d * 5.5))
    clock += d * (.30 + .85 * (music.level || 0)) * (1 - gather * .55)
    walk += d * (.045 + .075 * build) * (1 - gather * .75) * (1 - hush * .5)
    ringT += d * (.05 + low * .16) * (.3 + after)
    U.uAfter.value = after; U.uGather.value = gather; U.uClock.value = clock
    U.uLow.value = low; U.uKick.value = kick
    // Bellows open while the breath is drawn; then they pump with the low notes.
    const open = .82 + gather * .38 + after * (.10 + low * .10)
    bellows.scale.set(open * 1.4, 1.4, 1)
    for (let i = 0; i < folds.length; i++)
      folds[i].rotation.y = (i % 2 ? 1 : -1) * (.38 - gather * .16 - after * low * .05)
    // The walker crosses and recrosses; the lamp light slides over the metal.
    const wx = Math.sin(walk) * 40
    walker.position.set(wx, gangY + Math.abs(Math.sin(walk * 22)) * .07, gangZ(wx))
    walker.rotation.y = Math.cos(walk) > 0 ? Math.PI / 2 : -Math.PI / 2
    lampWorld.set(wx + Math.cos(walker.rotation.y) * .85, gangY + 1.25, gangZ(wx) + .25)
    U.uLamp.value.copy(lampWorld)
    // Haze rings, pressed out by the low notes once the organ speaks.
    for (const r of rings) {
      const f = (ringT + r.phase) % 1
      const rad = 12 + f * 118
      r.mesh.scale.set(rad, rad, 1)
      r.mesh.position.y = 10 + f * 34
      r.u.uRingA.value = Math.pow(1 - f, 1.6) * (.015 + low * .13) * (.25 + after)
    }
    // Camera: far at first, travelling in through the verse, held in the
    // breath, rising with the arch while full, settling as the pipes sink.
    const travel = Math.min(1, build * .75 + gather * .55)
    const cx = Math.sin(clock * .045) * 7 + after * Math.sin(clock * .06) * 9
    eye.position.set(cx, 5 + travel * 6 + after * 21 - hush * 3,
      154 - travel * 56 - after * 20 + hush * 8)
    eye.lookAt(cx * .35, 15 + after * 27 + gather * 3, -58)
    lampGlow.position.copy(lampWorld); lampGlow.quaternion.copy(eye.quaternion)
  }
  step({dt: 1 / 60, music: {level: .1, low: .15, build: 0, gather: 0, after: 0, hush: .8, hitKick: 0}})
  return {scene, eye, step,
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix(); U.uPixel.value = h / 800 },
    dispose() { for (const o of disposables) o.dispose?.() }}
}
