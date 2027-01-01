// A small bedroom at night, seen low as by a child. In the verse its walls
// step back a hand at a time; on the release the four walls fold outward like
// the sides of a paper box and the same room stands behind it fifty times as
// large, and behind that, larger still, its wallpaper leaves grown to a forest.
// At rest the boxes close, one round the other, until we are in the small one.
import {ROOM_VERT, ROOM_FRAG, GLOW_VERT, GLOW_FRAG, WEDGE_VERT, WEDGE_FRAG,
        DUST_VERT, DUST_FRAG, LEAF_VERT, LEAF_FRAG} from "./night-dollhouse-shaders.js"
import {roomGeometry, toyGeometry} from "./night-dollhouse-room.js"
export const about = {name: "dollhouse", says: "a small bedroom whose walls fold open on the same room, fifty times as large"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const sstep = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(width / Math.max(1, height) < .8 ? 56 : 50, width / Math.max(1, height), .08, 3200)
  eye.position.set(.55, .95, 3.55); eye.lookAt(-.25, 1.35, -3)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const rand = typeof random === "function" ? random : (() => { let s = (seed | 0) || 17
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s)
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } })()
  const shared = {uTime: {value: 0}, uStir: {value: 0}, uLamp: {value: 1},
                  uCamPos: {value: new THREE.Vector3(0, 1, 4)}}
  const resources = []
  const roomGeo = roomGeometry(THREE); resources.push(roomGeo)
  const scales = [1, 16, 90]
  const rooms = scales.map((s, i) => {
    const u = {...shared,
      uFold: {value: 0}, uExpand: {value: 0},
      uFog: {value: [.0025, .0042, .0016][i]},
      uLeafGrow: {value: [0, .35, 1][i]},
      uBlue: {value: [0, .45, .9][i]},
      uHaze: {value: new THREE.Vector3(...[[.020, .030, .055], [.026, .042, .085], [.038, .058, .115]][i])}}
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: ROOM_VERT,
      fragmentShader: ROOM_FRAG, side: THREE.DoubleSide, toneMapped: false})
    const mesh = new THREE.Mesh(roomGeo, mat)
    mesh.scale.setScalar(s); mesh.position.y = -i * .035
    mesh.frustumCulled = false; scene.add(mesh); resources.push(mat)
    return {mesh, u, s}
  })
  // lamp glow and the wedge of light from the door, at each size
  const glowGeo = new THREE.PlaneGeometry(2, 2); resources.push(glowGeo)
  const glows = scales.map((s, i) => {
    const u = {uCentre: {value: new THREE.Vector3(2.45 * s, 1.56 * s - i * .035, -2.3 * s)},
               uScale: {value: .85 * s}, uGlow: {value: 1},
               uColour: {value: new THREE.Vector3(1, .55, .24)}}
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false})
    const mesh = new THREE.Mesh(glowGeo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6
    scene.add(mesh); resources.push(mat); return {mesh, u}
  })
  const wedgeGeo = (() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(
      [1.72, .015, -2.94, 2.02, .015, -2.94, 2.45, .015, -1.15, 1.30, .015, -1.15], 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
    g.setIndex([0, 1, 2, 0, 2, 3]); return g
  })(); resources.push(wedgeGeo)
  const wedges = scales.map((s, i) => {
    const u = {uGlow: {value: 1}}
    const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: WEDGE_VERT, fragmentShader: WEDGE_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      side: THREE.DoubleSide})
    const mesh = new THREE.Mesh(wedgeGeo, mat)
    mesh.scale.setScalar(s); mesh.position.y = -i * .035 + .004
    mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh); resources.push(mat)
    return {mesh, u}
  })
  // the toy bear on the rug, only in the small room; its head can look round
  const toyU = {...shared, uFold: {value: 0}, uExpand: {value: 0}, uFog: {value: .0025},
    uLeafGrow: {value: 0}, uBlue: {value: 0}, uHaze: {value: new THREE.Vector3(.02, .03, .055)}}
  const toyMat = new THREE.ShaderMaterial({uniforms: toyU, vertexShader: ROOM_VERT,
    fragmentShader: ROOM_FRAG, side: THREE.DoubleSide, toneMapped: false})
  const toyBodyGeo = toyGeometry(THREE, false), toyHeadGeo = toyGeometry(THREE, true)
  resources.push(toyMat, toyBodyGeo, toyHeadGeo)
  const toy = new THREE.Mesh(toyBodyGeo, toyMat)
  toy.position.set(.82, .012, 1.02); toy.rotation.y = -.35; toy.frustumCulled = false; scene.add(toy)
  const toyHead = new THREE.Mesh(toyHeadGeo, toyMat)
  toyHead.position.set(.82, .315, 1.02); toyHead.rotation.y = -.35; toyHead.frustumCulled = false; scene.add(toyHead)
  // dust like snow in the air of the great rooms
  const dustU = {uTime: shared.uTime, uDust: {value: 0}, uPx: {value: height * .9}}
  {
    const count = Math.floor(950 * detail), pos = new Float32Array(count * 3), sd = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const great = rand() < .45, s = great ? 90 : 16
      pos[i * 3] = (rand() * 2 - 1) * 2.9 * s
      pos[i * 3 + 1] = .2 + rand() * 2.9 * s
      pos[i * 3 + 2] = (-2.9 + rand() * 4.6) * s
      sd[i] = rand()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1))
    const mat = new THREE.ShaderMaterial({uniforms: dustU, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false})
    const points = new THREE.Points(g, mat); points.frustumCulled = false; points.renderOrder = 7
    scene.add(points); resources.push(g, mat)
  }
  // the wallpaper leaves grown into a forest on the walls of the largest room
  const leafU = {uTime: shared.uTime, uGrow: {value: 0}, uStir: shared.uStir,
                 uHaze: {value: new THREE.Vector3(.038, .058, .115)}}
  {
    const base = new THREE.BufferGeometry()
    base.setAttribute("position", new THREE.Float32BufferAttribute(
      [0, 0, 0, .17, .20, .05, .10, .42, .10, 0, .56, .12, -.10, .42, .10, -.17, .20, .05], 3))
    base.setAttribute("uv", new THREE.Float32BufferAttribute(
      [.5, 0, .85, .36, .68, .75, .5, 1, .32, .75, .15, .36], 2))
    base.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5])
    const S = 90, vines = 46, per = 30, total = vines * per
    const aPos = new Float32Array(total * 3), aData = new Float32Array(total * 4)
    let k = 0
    for (let v = 0; v < vines; v++) {
      const wall = v % 3, along = -2.9 + rand() * 5.8, phase = rand() * 9, lean = (rand() - .5) * 1.4
      for (let j = 0; j < per; j++) {
        const hgt = j / (per - 1), y = .12 + hgt * 3.0
        const sway = Math.sin(hgt * 5.2 + phase) * .34 + lean * hgt
        const off = (j % 2 ? 1 : -1) * (.10 + rand() * .16)
        let x, z
        if (wall === 0) { x = along + sway + off; z = -2.93 }
        else if (wall === 1) { x = -3.13; z = along + sway + off }
        else { x = 3.13; z = along + sway + off }
        aPos[k * 3] = x * S; aPos[k * 3 + 1] = y * S - .07; aPos[k * 3 + 2] = z * S
        aData[k * 4] = (.16 + rand() * .20) * S * (1.15 - hgt * .45)
        aData[k * 4 + 1] = wall; aData[k * 4 + 2] = rand()
        aData[k * 4 + 3] = sat(hgt * .72 + rand() * .18)
        k++
      }
    }
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute("position", base.getAttribute("position"))
    g.setAttribute("uv", base.getAttribute("uv"))
    g.setAttribute("aPos", new THREE.InstancedBufferAttribute(aPos, 3))
    g.setAttribute("aData", new THREE.InstancedBufferAttribute(aData, 4))
    g.instanceCount = Math.floor(total * Math.max(.4, detail))
    const mat = new THREE.ShaderMaterial({uniforms: leafU, vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG,
      side: THREE.DoubleSide, toneMapped: false})
    const leaves = new THREE.Mesh(g, mat); leaves.frustumCulled = false; scene.add(leaves)
    resources.push(base, g, mat)
  }
  // a deep blue void behind everything, so folded walls open on night, not black
  let domeU
  {
    const u = {uBlue: {value: 0}}
    const mat = new THREE.ShaderMaterial({uniforms: u, depthWrite: false, side: THREE.BackSide, toneMapped: false,
      vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `precision highp float; uniform float uBlue; varying vec3 vD;
        void main(){ float h = normalize(vD).y;
          vec3 col = mix(vec3(.012, .020, .042), vec3(.004, .008, .026), smoothstep(-.2, .7, h));
          col += vec3(.030, .020, .012) * exp(-abs(h + .04) * 7.) * (.4 + .6 * uBlue);
          gl_FragColor = vec4(col, 1.); }`})
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), mat)
    dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome)
    resources.push(dome.geometry, mat)
    domeU = u
  }
  const EMPTY = {}
  let elapsed = 0, build = 0, gather = 0, after = 0, low = 0, kick = 0
  let phase = 0            // 0 quiet/verse, 1 opening after the release, 2 closing at rest
  let tPhase = 0, lastRelease = false, fullSeen = false
  const camPos = new THREE.Vector3(.55, .95, 3.55), camLook = new THREE.Vector3(-.25, 1.35, -3)
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
      const m = music || EMPTY
      const ease = (cur, goal, rate) => cur + (goal - cur) * (1 - Math.exp(-dt * rate))
      build = ease(build, sat(m.build), 1.1); gather = ease(gather, sat(m.gather), 2.2)
      after = ease(after, sat(m.after), 1.4); low = ease(low, sat(m.low), 1.6)
      kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 7))
      const rel = sat(m.release) > .15 || (after > .55 && phase === 0)
      if (rel && !lastRelease && phase !== 1) { phase = 1; tPhase = 0; fullSeen = false }
      lastRelease = sat(m.release) > .15
      if (phase === 1) {
        tPhase += dt
        if (after > .8) fullSeen = true
        if ((fullSeen && after < .85 && sat(m.hush) > .38) || (tPhase > 14 && sat(m.hush) > .4)) { phase = 2; tPhase = 0 }
      } else if (phase === 2) {
        tPhase += dt
        if (tPhase > 6.5) { phase = 0; tPhase = 0; fullSeen = false }
      }
      // how far each box has opened, and how far the eye has travelled back
      let fold1 = 0, fold2 = 0, pull = 0, grow = 0
      if (phase === 1) {
        fold1 = sstep(.15, 3.6, tPhase)
        pull = sstep(1.0, 9.5, tPhase)
        fold2 = sstep(4.6, 8.8, tPhase)
        grow = sstep(4.8, 10.2, tPhase)
      } else if (phase === 2) {
        fold2 = 1 - sstep(0, 2.4, tPhase)
        grow = 1 - sstep(0, 2.0, tPhase)
        pull = 1 - sstep(.8, 5.4, tPhase)
        fold1 = 1 - sstep(2.2, 5.8, tPhase)
      }
      const expand = .34 * build * (1 - fold1)
      rooms[0].u.uFold.value = fold1; rooms[0].u.uExpand.value = expand
      rooms[1].u.uFold.value = fold2; rooms[1].u.uExpand.value = .05 * fold1
      rooms[2].u.uFold.value = 0; rooms[2].u.uExpand.value = 0
      leafU.uGrow.value = grow
      domeU.uBlue.value = Math.max(fold1, fold2)
      dustU.uDust.value = Math.max(fold1 * .8, fold2) * (phase === 2 ? 1 - sstep(2, 6, tPhase) : 1)
      // wallpaper leaves stir in the verse, still in the breath, slow air after
      shared.uStir.value = (low * .8 + build * .45) * (1 - gather) * (1 - after * .55) + after * .18
      shared.uLamp.value = .94 + .10 * low + .10 * kick
      shared.uTime.value = elapsed
      glows.forEach((g, i) => { g.u.uGlow.value = (i === 0 ? .62 : i === 1 ? .6 * fold1 : .55 * fold2)
        * (.9 + .25 * kick) })
      wedges.forEach((w, i) => { w.u.uGlow.value = (i === 0 ? .85 : i === 1 ? .85 * fold1 : .85 * fold2) * (1 + .3 * kick) })
      // the toy looks round while the sizes open, then settles
      toyHead.rotation.y = -.35 + Math.sin(elapsed * .45) * .85 * Math.max(fold1, after * .6)
      toyHead.rotation.z = Math.sin(elapsed * .3) * .08 * fold1
      // camera: low in the small room, a slow push in the verse, then back and
      // up through the sizes for ten seconds, and home again as the boxes close
      const push = build * (1 - pull)
      const px = lerp(lerp(.55, .30, push), 15, pull * pull)
      const py = lerp(lerp(.95, 1.08, push), 21, pull)
      const pz = lerp(lerp(3.55, 3.02, push), 82, pull * pull * (3 - 2 * pull))
      const drift = Math.sin(elapsed * .07) * (1.2 + 6 * pull)
      camPos.set(px + drift * .25, py + Math.sin(elapsed * .11) * .05 * (1 + 8 * pull), pz)
      camLook.set(lerp(-.25, -2, pull), lerp(1.35, 27, pull), lerp(-3, -95, pull))
      eye.position.copy(camPos); eye.lookAt(camLook)
      eye.near = Math.max(.08, pz * .012); eye.updateProjectionMatrix()
      shared.uCamPos.value.copy(camPos)
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h)
      eye.fov = eye.aspect < .8 ? 56 : 50
      eye.updateProjectionMatrix(); dustU.uPx.value = h * .9
    },
    dispose() { for (const r of resources) r.dispose() }}
}
