// A thread of gold sand falls through a violet desert dusk onto a low hill,
// beside a tiny tent. On the release the falling river lights the truth:
// the smooth sky is glass, and we stand in the lower bulb of an immense
// hourglass, its neck high above and a second desert dim beyond it.
// One light (the falling gold), two colours (gold and violet). The subject
// lives in the upper half; the lower middle stays calm and dark for her.
export const about = {name: "hourglass", says: "a thread of gold sand falls in a violet desert, and its light shows the sky was glass"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k

import {VERT, SKY_FRAG, GROUND_FRAG, HILL_FRAG, COLUMN_FRAG, GLASS_FRAG, UPPER_FRAG, TENT_FRAG, POINT_VERT, DUST_VERT, POINT_FRAG} from "./night-hourglass-shaders.js"

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width/Math.max(1,height), 0.1, 2200)
  const detail = clamp(quality && Number.isFinite(quality.detail) ? quality.detail : 0.7, 0.4, 1)
  let s = (seed*7919+104729)>>>0
  const rng = typeof random === "function" ? random : () => {
    s = s+0x6D2B79F5|0
    let t = Math.imul(s^s>>>15, 1|s)
    t = t+Math.imul(t^t>>>7, 61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  const ph1 = rng()*6.28, ph2 = rng()*6.28, ph3 = rng()*6.28
  const u = {
    uTime:{value:0}, uFlow:{value:0.3}, uReveal:{value:0}, uLow:{value:0},
    uKick:{value:0}, uPhase:{value:0}, uSlide:{value:0}, uSeed:{value:(seed%97)*0.37},
  }
  const resources = []
  const mat = (fs, opts, extra) => {
    const m = new THREE.ShaderMaterial(Object.assign(
      {uniforms: extra ? Object.assign({}, u, extra) : u, vertexShader: VERT, fragmentShader: fs, toneMapped: false}, opts || {}))
    resources.push(m)
    return m
  }
  const add = (geo, material, order) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.renderOrder = order || 0
    mesh.frustumCulled = false
    scene.add(mesh)
    resources.push(geo)
    return mesh
  }

  // The smooth violet sky, far beyond the glass.
  add(new THREE.SphereGeometry(950, 40, 24),
      mat(SKY_FRAG, {side: THREE.BackSide, depthWrite: false}), -2)

  // The desert: one displaced plane, dunes flattening near the hill and
  // along our path, rising a little toward the unseen wall.
  const seg = Math.round(clamp(96*detail, 48, 112))
  const groundGeo = new THREE.PlaneGeometry(500, 500, seg, seg)
  groundGeo.rotateX(-Math.PI/2)
  const gp = groundGeo.attributes.position
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i)-160
    const rd = Math.hypot(x, z+160)
    let h = 2.3*Math.sin(x*0.021+ph1)*Math.sin(z*0.017+ph2)
          + 1.15*Math.sin(x*0.052+z*0.031+ph3)
          + 0.55*Math.sin(x*0.11-z*0.07+ph1)
    const calm = clamp((rd-42)/70, 0, 1) * clamp((Math.abs(x)-16)/46, 0.25, 1)
    h = h*calm + clamp((rd-185)/55, 0, 1)*7
    gp.setY(i, h-0.4)
  }
  groundGeo.computeVertexNormals()
  const ground = add(groundGeo, mat(GROUND_FRAG), 0)
  ground.position.set(0, 0, -160)

  // The hill the sand builds, a smooth lathe mound.
  const hillPts = []
  for (let i = 0; i <= 26; i++) {
    const k = i/26, r = 30*(1-k)
    hillPts.push(new THREE.Vector2(Math.max(r, 0.01), 15*Math.pow(1-(r/30)*(r/30), 0.8)))
  }
  const hill = add(new THREE.LatheGeometry(hillPts, Math.round(72*detail)+24), mat(HILL_FRAG), 0)
  hill.position.set(0, 0, -160)

  // The falling sand: a lit core and a soft additive halo around it.
  const columnGeo = new THREE.CylinderGeometry(1, 1, 160, Math.round(40*detail)+16, 1, true)
  const uRadius = {value: 0.35}
  const core = add(columnGeo, mat(COLUMN_FRAG, {transparent: true, depthWrite: false, side: THREE.DoubleSide},
                   {uRadius, uShell: {value: 0}}), 3)
  core.position.set(0, 92, -160)
  const halo = add(columnGeo, mat(COLUMN_FRAG,
                   {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending},
                   {uRadius, uShell: {value: 1}}), 3)
  halo.position.set(0, 92, -160)
  resources.pop() // columnGeo is shared; dispose it once, via core's entry

  // The glass: lower bulb, neck, upper bulb, one surface of revolution.
  const glassPts = []
  for (let i = 0; i <= 72; i++) {
    const y = i/72*242
    let r
    if (y < 170) r = 9 + 231*Math.pow(Math.sin((1-y/170)*Math.PI/2), 1.35)
    else r = 9 + 185*Math.pow(Math.sin((y-170)/72*Math.PI/2), 1.2)
    glassPts.push(new THREE.Vector2(r, y))
  }
  const glassMat = mat(GLASS_FRAG, {transparent: true, depthWrite: false,
                                    side: THREE.DoubleSide, blending: THREE.AdditiveBlending})
  const glass = add(new THREE.LatheGeometry(glassPts, Math.round(80*detail)+24), glassMat, 5)
  glass.position.set(0, 0, -160)
  const neck = add(new THREE.TorusGeometry(10.5, 1.7, 12, 48), glassMat, 5)
  neck.position.set(0, 170, -160)
  neck.rotation.x = Math.PI/2

  // The upper desert, a funnel underside draining into the neck. It is
  // shown by the river's light on the release, so it fades with uReveal.
  const upperPts = [[8,174],[34,182],[68,190],[102,197],[124,203]]
    .map(p => new THREE.Vector2(p[0], p[1]))
  const upper = add(new THREE.LatheGeometry(upperPts, Math.round(64*detail)+20),
                    mat(UPPER_FRAG, {transparent: true, side: THREE.DoubleSide}), 2)
  upper.position.set(0, 0, -160)

  // Something tiny beside the hill: a tent, and its lamp.
  const tent = add(new THREE.ConeGeometry(3.4, 2.8, 4, 1), mat(TENT_FRAG), 0)
  tent.position.set(25+rng()*4, 1.2, -136-rng()*4)
  tent.rotation.y = 0.6+rng()*0.4
  tent.scale.set(1, 1, 1.5)

  const pointMat = (size, tint, vert) => {
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, u, {uSize:{value:size}, uAlpha:{value:0}, uTint:{value:new THREE.Vector3(tint[0],tint[1],tint[2])}}),
      vertexShader: vert || POINT_VERT, fragmentShader: POINT_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false})
    resources.push(m)
    return m
  }
  const onePoint = (x, y, z) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute([x,y,z], 3))
    resources.push(g)
    return g
  }
  const lampMat = pointMat(2.6, [2.6,1.35,0.45])
  const lamp = new THREE.Points(onePoint(tent.position.x+3.4, 1.1, tent.position.z+1.5), lampMat)
  lamp.frustumCulled = false
  lamp.renderOrder = 4
  scene.add(lamp)
  // The single grain that hangs and falls while the song breathes in.
  const grainMat = pointMat(3.4, [4.2,2.3,0.8])
  const grain = new THREE.Points(onePoint(0, 158, -160), grainMat)
  grain.frustumCulled = false
  grain.renderOrder = 4
  scene.add(grain)

  // Dust motes drifting in the gold light around the fall.
  const dustCount = Math.round(650*detail)
  const dustPos = new Float32Array(dustCount*3), dustSeed = new Float32Array(dustCount)
  for (let i = 0; i < dustCount; i++) {
    const a = rng()*6.283, r = 3+Math.pow(rng(),1.6)*46
    dustPos[i*3] = Math.cos(a)*r
    dustPos[i*3+1] = 4+rng()*120
    dustPos[i*3+2] = -160+Math.sin(a)*r
    dustSeed[i] = rng()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1))
  resources.push(dustGeo)
  const dustMat = pointMat(1.5, [0.85,0.48,0.18], DUST_VERT)
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  dust.renderOrder = 4
  scene.add(dust)

  const EMPTY = {}
  let elapsed = 0, near = 0, reveal = 0, rise = 0, flow = 0.3, low = 0
  let kick = 0, phase = 0, slide = 0, grown = 0.22, revealed = false

  return {
    scene, eye,
    step(frame) {
      const dt = clamp(Number.isFinite(frame && frame.dt) ? frame.dt : 0, 0, 0.05)
      const m = (frame && frame.music) || EMPTY
      elapsed += dt
      const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
      const release = sat(m.release), level = sat(m.level)
      low += (sat(m.low)-low)*(1-Math.exp(-dt*2.2))
      kick = Math.max(sat(m.hitKick), kick*Math.exp(-dt*3.2))

      // The fall: a thread in the hush, pulsing in the verse, thinning to
      // nothing as the breath is drawn in, a broad river on the release,
      // a thread again at rest. Driven only by the music, never by t.
      let flowGoal = 0.30+0.36*low+0.22*level
      flowGoal *= 1-0.94*gather
      flowGoal = Math.max(flowGoal, release, after*0.90)
      const rate = flowGoal > flow ? (release > 0.05 ? 2.4 : 0.9) : 0.55
      flow += (flowGoal-flow)*(1-Math.exp(-dt*rate))
      phase += dt*(1.6+30*flow*flow)
      slide += dt*(0.012+0.30*flow*after+0.10*kick*flow)
      grown = Math.min(1, grown+dt*flow*0.010)

      // The revelation latches: once the walls are known they never fully
      // vanish, even when the fall is only a thread again.
      if (release > 0.12 || after > 0.55) revealed = true
      const revealGoal = revealed ? Math.max(0.5, after) : 0
      reveal += (revealGoal-reveal)*(1-Math.exp(-dt*0.34))
      rise += (after*(0.30+0.70*reveal)-rise)*(1-Math.exp(-dt*0.26))

      // We travel to it: far in the hush, nearer through the verse and the
      // breath, close for the release, easing back a little at rest.
      const nearGoal = Math.max(build*0.72, gather*0.92, after, reveal*0.85)
      near += (nearGoal-near)*(1-Math.exp(-dt*0.30))
      const nearEase = near*near*(3-2*near)
      const dist = lerp(225, 82, nearEase)
      const az = lerp(-0.10, 0.07, nearEase)+0.018*Math.sin(elapsed*0.06)
      eye.position.set(Math.sin(az)*dist,
                       2.4+nearEase*2.6+rise*17+0.15*Math.sin(elapsed*0.11),
                       -160+Math.cos(az)*dist)
      // On the release the camera rises along the falling sand and looks up
      // to the neck, the river sliding a little left of her dark middle.
      eye.lookAt(2*nearEase+7*rise, lerp(34,30,nearEase)+rise*66, -160)

      const radius = 0.30+3.1*Math.pow(clamp((flow-0.42)/0.58,0,1), 1.6)
      uRadius.value = radius
      core.scale.set(radius, 1, radius)
      halo.scale.set(radius*2.9, 1, radius*2.9)
      const wave = after*0.028*Math.sin(elapsed*1.35)+kick*0.010
      hill.scale.set(0.82+0.34*grown, 0.72+0.58*grown+wave, 0.82+0.34*grown)

      // The single grain hangs, then falls, as the breath completes.
      const gk = clamp((gather-0.45)/0.55, 0, 1)
      grain.position.y = lerp(158, 17, Math.pow(gk, 2.4))-158
      grainMat.uniforms.uAlpha.value = gather*(1-after)*0.95
      lampMat.uniforms.uAlpha.value = 0.75+0.10*Math.sin(elapsed*2.3)+0.15*kick
      dustMat.uniforms.uAlpha.value = 0.05+0.30*flow*reveal+0.10*flow

      u.uTime.value = elapsed
      u.uFlow.value = flow
      u.uReveal.value = reveal
      u.uLow.value = low
      u.uKick.value = kick
      u.uPhase.value = phase
      u.uSlide.value = slide
    },
    resize(w, h) {
      eye.aspect = w/Math.max(1,h)
      eye.updateProjectionMatrix()
    },
    dispose() {
      for (const r of resources) r.dispose()
    },
  }
}
