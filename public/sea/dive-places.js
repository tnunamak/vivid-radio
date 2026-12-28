// What is inside the speck: three different places, one inside the other, each carved by rays rather than built from parts.
//   0 tissue   living cells pressed together. They divide in time with the heart. One nucleus among them is the way on
//   1 forest   the threads inside that nucleus. First velvet, then trunks that tower, with small lit towns on them. One lamp is the way on
//   2 storm    the lamp is a planet with weather. We curve over its storm and fall into the eye. The eye is the ordinary world, somewhere else
// Every place is a ball that starts at LAYERS[k]. Z is the logarithm of how far we have fallen, so the ball has radius exp(Z - LAYERS[k]) and
// the eye stands STAND from its middle. The eye does not fall straight: path(Z) says from which side it looks, and it swings round as it falls.
// Each ball has a skin with thickness, which tears open from the middle when we come near.
import * as THREE from "/vendor/three-160.module.js"
import {NOISE, SHARED, CELL_SHAPE, TRUNK_SHAPE, STORM_SHEET, STORM_SHEET_SIZE, TISSUE, FOREST, STORM} from "./dive-carve.js"
export const LAYERS = [0, 2.9, 5.7]
const FIRST_RADIUS = .004
const STAND = 2.1445, SIZE = [7.3, 40, 1], TILE = 2.3, WOOD = 7, BLOCK = 8 // points of the picture in one side of a tile that shares its first steps
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

export function path(Z, out) {
  const high = .25 + .87 * smooth(.6, 2.7, Z) - .98 * smooth(3.3, 5.3, Z) + .60 * smooth(5.7, 7.8, Z), round = .45 * (7.6 - Math.log(1 + Math.exp((7.6 - Math.max(-2, Z)) * 3)) / 3)
  return out.set(Math.sin(round) * Math.cos(high), Math.sin(high), Math.cos(round) * Math.cos(high))
}

export function createInside({renderer, post, quality, water}, END) {
  const strong = quality.name === "strong", SHARE = strong ? 1 : .7, small = n => Math.max(1, Math.round(n * SHARE)), W = small(post.scene.width), H = small(post.scene.height) // a phone needs 28 ms for the whole storm, so it draws half the dots; the lens lays them over the picture smoothly
  const target = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType}); target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType)
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, W / H, .03, 90), ember = new THREE.Color(1, .7, .4), V = () => new THREE.Vector3()
  const E = path(0, V()), axis = path(END, V()).normalize(), tmp = V(), beats = {now: 0, seen: 0}

  const cells = new THREE.Data3DTexture(new Float32Array(16 * 16 * 16 * 4), 16, 16, 16); cells.format = THREE.RGBAFormat; cells.type = THREE.FloatType
  const trunks = new THREE.DataTexture(new Float32Array(32 * 32 * 4), 32, 32, THREE.RGBAFormat, THREE.FloatType)
  const all = {uEye: {value: E}, uCam: {value: new THREE.Matrix3()}, uAspect: {value: W / H}, uT: {value: 0}, uBeats: {value: 0}, uBeat: {value: 0}, uE: {value: V()}, uAxis: {value: axis}, uCells: {value: cells}, uTrunks: {value: trunks}, uTall: {value: H}, uTowns: {value: .25}, uWin: {value: V().set(.3, .7, 1.3)}, uSeed: {value: 0}}
  const quad = new THREE.PlaneGeometry(2, 2), steps = strong ? [54, 96, 64] : [34, 56, 36]
  const canDrawFloats = renderer.extensions.has("EXT_color_buffer_float")
  function shapeSheet(w, h, name, fragmentShader) {
    if (!canDrawFloats) return null
    const target = new THREE.WebGLRenderTarget(w, h, {type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false})
    const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({uniforms: all, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader}))
    mesh.frustumCulled = false; all[name] = {value: target.texture}
    return {target, mesh}
  }
  // Every ray in the tissue sees the same division of a cell. Work it out once per cell for this beat.
  const divide = shapeSheet(256, 16, "uCellShape", CELL_SHAPE + /* glsl */`
precision highp sampler3D;
uniform sampler3D uCells; uniform float uBeats;
void main(){ivec2 p=ivec2(gl_FragCoord.xy); gl_FragColor=cellShape(texelFetch(uCells,ivec3(p.x&15,p.x>>4,p.y),0),uBeats);}
`)
  // How a trunk sways and where its town starts come from the same seed throughout the fall.
  const trunksBase = shapeSheet(32, 32, "uTrunkShape", TRUNK_SHAPE + /* glsl */`
uniform highp sampler2D uTrunks;
void main(){gl_FragColor=trunkShape(texelFetch(uTrunks,ivec2(gl_FragCoord.xy),0));}
`)
  const stormSheet = quality.name === "phone" ? shapeSheet(STORM_SHEET_SIZE, STORM_SHEET_SIZE, "uStormSheet", STORM_SHEET) : null
  const fitted = f => post.fit((w, h) => f(small(w), small(h)))
  // three.js gives a depth its new size only when its target is next drawn into. The lens reads this one before that, and it would keep the old size
  // for the whole fall: WebGL draws nothing into a target whose parts differ in size, and the fall would be black.
  const sized = (w, h) => { const other = target.width !== w || target.height !== h; target.setSize(w, h); if (other) { target.depthTexture.dispose(); Object.assign(target.depthTexture.image, {width: w, height: h}) } }
  fitted((w, h) => { sized(w, h); eye.aspect = all.uAspect.value = w / h; eye.updateProjectionMatrix(); all.uTall.value = h })
  const places = [TISSUE, FOREST, STORM].map((body, k) => {
    const own = {uR: {value: 1}, uScale: {value: 1}, uIn: {value: 0}, uH: {value: 0}, uNextH: {value: 0}, uNext: {value: SIZE[k] * Math.exp((LAYERS[k]) - (LAYERS[k + 1] ?? END))}, ...Object.fromEntries(["uDark", "uMid", "uLit", "uLamp", "uOuter", "uNextC"].map(n => [n, {value: V()}]))}
    const shape = k === 0 && divide ? {CELL_SHEET: 1} : k === 1 && trunksBase ? {TRUNK_SHEET: 1} : k === 2 && stormSheet ? {STORM_SHEET: 1} : {}
    let first = null, scout = null
    if (k < 2) {
      first = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false})
      scout = new THREE.Mesh(quad, new THREE.ShaderMaterial({defines: {K: k, STEPS: 1, FIRST: 1, ...shape}, uniforms: {...all, ...own, uGrid: {value: new THREE.Vector2()}, uCone: {value: 0}}, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: NOISE + SHARED + body, blending: THREE.NoBlending, depthTest: false, depthWrite: false}))
      scout.frustumCulled = false; fitted((w, h) => { first.setSize(Math.ceil(w / BLOCK), Math.ceil(h / BLOCK)); const u = scout.material.uniforms; u.uGrid.value.set(BLOCK / w, BLOCK / h); u.uCone.value = BLOCK * Math.SQRT2 * .4663 / h }); own.uFirst = {value: first.texture}
    }
    const mat = new THREE.ShaderMaterial({defines: {K: k, STEPS: steps[k], TILE: BLOCK, ...shape}, uniforms: {...all, ...own}, vertexShader: "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: NOISE + SHARED + body, blending: THREE.NoBlending, depthFunc: THREE.LessEqualDepth})
    const mesh = new THREE.Mesh(quad, mat); mesh.frustumCulled = false; mesh.renderOrder = k; scene.add(mesh)
    return {own, mesh, mat, first, scout, at: LAYERS[k], next: LAYERS[k + 1] ?? END}
  })

  // The finest dust, spread evenly over the scales. It shows the speed and the bends.
  const GRIT = strong ? 2200 : 900, gg = new THREE.BufferGeometry(), gp = new Float32Array(GRIT * 3), gs = new Float32Array(GRIT * 2)
  gg.setAttribute("position", new THREE.BufferAttribute(gp, 3)); gg.setAttribute("more", new THREE.BufferAttribute(gs, 2))
  const glow = {uZ: {value: 0}, uEnd: {value: END}, uGrit: {value: [V(), V(), V()]}}
  const dust = new THREE.Points(gg, new THREE.ShaderMaterial({uniforms: {...all, ...glow}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`attribute vec2 more; varying vec3 vC; varying vec2 vA; uniform float uTall,uZ,uEnd; uniform vec3 uGrit[3];
void main(){float span=6.,z=mod(position.z*span-uZ,span)+uZ-1.1; float r=exp(uZ-z); vec3 p=r*vec3(position.xy,more.x); vec4 e=viewMatrix*vec4(p,1.); float d=-e.z; gl_Position=projectionMatrix*e;
  float s=r*(.002+.007*more.y*more.y*more.y)*uTall/max(d,.02); gl_PointSize=clamp(s,1.3,uTall*.02); int k=z<2.9?0:z<5.7?1:2; vA=vec2(min(1.,s*s/1.7)*smoothstep(.10,.35,d)*step(0.,z)*step(z,uEnd)*exp(-.12*d)*(z<5.7?1.:.35),length(e.xyz)); vC=uGrit[k];}`,
    fragmentShader: `varying vec3 vC; varying vec2 vA; void main(){float r=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.1,r)*vA.x; if(a<.004)discard; gl_FragColor=vec4(vC*a*.7,a*.5); gl_FragDepth=vA.y/(vA.y+2.);}`}))
  dust.frustumCulled = false; dust.renderOrder = 30; scene.add(dust)

  // Colours: every place has its own, and the song's seed picks which.
  const RED = [
    {dark: [.020, .002, .010], mid: [.42, .035, .075], lit: [1.50, .52, .30], lamp: [1.9, .85, .32]},  // wine, coral, gold
    {dark: [.022, .004, .002], mid: [.46, .090, .030], lit: [1.60, .72, .34], lamp: [1.8, .55, .75]},  // ember, apricot, rose
    {dark: [.012, .002, .022], mid: [.30, .030, .230], lit: [1.40, .50, .95], lamp: [1.9, .80, .40]},  // plum, orchid, gold
  ], COLD = [
    {dark: [.0015, .009, .020], mid: [.012, .110, .150], lit: [.32, .95, .92], lamp: [2.3, 1.15, .36]}, // teal night, amber windows
    {dark: [.0030, .005, .026], mid: [.030, .060, .230], lit: [.45, .70, 1.45], lamp: [2.3, .95, .42]}, // blue night
    {dark: [.0015, .011, .008], mid: [.020, .125, .070], lit: [.55, 1.10, .55], lamp: [2.2, 1.25, .45]}, // moss night
  ], SKY = [
    {dark: [.007, .005, .030], mid: [.075, .070, .280], lit: [1.62, 1.22, .86], lamp: [2.0, .95, .40]}, // violet shade, gold tops
    {dark: [.012, .006, .022], mid: [.150, .065, .230], lit: [1.70, 1.16, .92], lamp: [1.9, 1.1, .45]}, // rose shade, pearl tops
    {dark: [.004, .010, .026], mid: [.050, .110, .250], lit: [1.70, 1.30, .92], lamp: [2.1, .90, .35]}, // blue shade, cream tops
  ]

  let warm = false, trunksReady = false, stormReady = false, readySeed, readyDive
  const lensPath = k => Array.from({length: 60}, (_, i) => { const Z = LAYERS[k] + i * .06; return path(Z, V()).multiplyScalar(STAND * SIZE[k] * Math.exp(LAYERS[k] - Z)) })
  const tissuePath = lensPath(0).map(at => ({at, pad: .12 * at.length()})), forestPath = lensPath(1)
  return {
    target, ember, scene, eye, passes: [divide?.mesh.material, trunksBase?.mesh.material, stormSheet?.mesh.material, ...places.map(p => p.scout?.material)],
    approach: [divide?.mesh.material, places[0].scout.material, places[0].mat, dust.material],
    beforeForest: LAYERS[1] + Math.log(FIRST_RADIUS) - .001,
    window(r, g, b) { all.uWin.value.set(r, g, b) },
    begin(seed, n) {
      if (seed === readySeed && n === readyDive) return
      let s = (seed * 7919 + n * 104729) >>> 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
      all.uSeed.value = random() * 40; const pick = [RED, COLD, SKY].map(list => list[Math.floor(random() * list.length)])
      places.forEach(({own}, k) => { const c = pick[k]; own.uDark.value.set(...c.dark); own.uMid.value.set(...c.mid); own.uLit.value.set(...c.lit); own.uLamp.value.set(...c.lamp); own.uOuter.value.set(...(k ? pick[k - 1] : c).lit); glow.uGrit.value[k].set(...c.lit) })
      places[0].own.uNextC.value.set(...pick[0].lamp); places[1].own.uNextC.value.set(...pick[1].lamp).multiplyScalar(1.5); ember.setRGB(...pick[0].lit)
      // The way through each place stays clear: what would stand on the eye's own path is left out.
      const cellData = cells.image.data, trunkData = trunks.image.data
      for (let z = -8; z < 8; z++) for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) {
        const jx = random() * .5 - .25, jy = random() * .5 - .25, jz = random() * .5 - .25, r = .86 + .36 * random()
        tmp.set(x + jx, y + jy, z + jz).multiplyScalar(TILE)
        const far = tmp.length(), clear = far > 1.9 && far < SIZE[0] - r - .5 && tissuePath.every(e => tmp.distanceTo(e.at) > r + .42 + e.pad)
        const i = (((z + 16) % 16) * 256 + ((y + 16) % 16) * 16 + (x + 16) % 16) * 4
        cellData[i] = jx; cellData[i + 1] = jy; cellData[i + 2] = jz; cellData[i + 3] = clear ? r : 0
      }
      for (let z = -16; z < 16; z++) for (let x = -16; x < 16; x++) {
        const jx = random() * .5 - .25, jz = random() * .5 - .25, r = .75 + 1.0 * random() * random() + .2, top = 3 + 13 * random(), X = (x + jx) * WOOD, Y = (z + jz) * WOOD
        const clear = Math.hypot(X, Y) > 5.2 && forestPath.every(e => e.y > top + 3 || Math.hypot(X - e.x, Y - e.z) > r * 2 + 1.9)
        const i = (((z + 32) % 32) * 32 + (x + 32) % 32) * 4
        trunkData[i] = jx; trunkData[i + 1] = jz; trunkData[i + 2] = clear ? r : 0; trunkData[i + 3] = top
      }
      cells.needsUpdate = trunks.needsUpdate = true
      trunksReady = false
      for (let i = 0; i < GRIT; i++) { const c = 1 - 2 * random(), h = random() * 6.283, q = Math.sqrt(1 - c * c); gp.set([Math.cos(h) * q, Math.sin(h) * q, random()], i * 3); gs.set([c, random()], i * 2) }
      gg.attributes.position.needsUpdate = gg.attributes.more.needsUpdate = true
      readySeed = seed; readyDive = n
    },
    // Prepare the places for the first fall after the sea has finished opening.
    warm(seed) { if (warm) return; warm = true; this.begin(seed, 1); target.scissorTest = true; target.scissor.set(0, 0, 4, 4)
      try { for (const Z of [2.4, 5.2]) this.draw(Z, 0) } finally { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height) } }, // tried once: if the card refuses, the fall itself builds them
    // turned: how far the listener has turned the camera since it was set, so that looking round works in here too. Gives back where the middle is seen.
    dial(x) { all.uTowns.value = x < .5 ? .62 - .74 * x : .25 - .34 * (x - .5) }, // how many fibres carry no town
    draw(Z, t, turned) {
      const heart = water.heart, count = heart?.count ?? t * 1.6; if (t < beats.at || !(beats.at >= 0)) beats.now = count
      beats.now += (count - beats.now) * (1 - Math.exp(-Math.min(.2, t - (beats.at ?? t)) * 5)); beats.at = t
      all.uT.value = t % 600; all.uBeats.value = beats.now % 1024; all.uBeat.value = heart?.pulse ?? 0; glow.uZ.value = Z
      path(Z, E); all.uE.value.copy(E); E.multiplyScalar(STAND)
      // It looks where it is going, and past it while there is time to look around. At each skin it has turned back to the way on.
      const look = smooth(.35, 1.0, Z) * smooth(2.45, 1.5, Z), look2 = smooth(3.3, 3.9, Z) * smooth(5.1, 4.2, Z), look3 = smooth(6.0, 6.5, Z) * smooth(7.4, 6.8, Z)
      eye.position.copy(E); eye.up.set(0, 1, 0); eye.lookAt(0, 0, 0)
      eye.rotateY((.26 * look - .30 * look2 + .22 * look3) * Math.min(1, all.uAspect.value / 1.3)); eye.rotateX(.13 * look + .20 * look2 - .10 * look3); eye.rotateZ(.20 * look - .24 * look2 + .28 * look3); if (turned) eye.quaternion.multiply(turned); eye.updateMatrixWorld()
      all.uCam.value.setFromMatrix4(eye.matrixWorld)
      const outline = r => r < STAND * .999 ? r / Math.sqrt(STAND * STAND - r * r) * STAND : 99
      places.forEach((p, k) => {
        const R = Math.exp(Z - p.at), N = Math.exp(Z - p.next), o = p.own
        p.mesh.visible = R > FIRST_RADIUS && !(k < 2 && N > STAND * .985); if (!p.mesh.visible) return
        o.uR.value = R; o.uScale.value = SIZE[k] / R; o.uIn.value = R > STAND * .999 ? 1 : 0; o.uH.value = outline(R); o.uNextH.value = outline(N)
      })
      const old = renderer.getRenderTarget()
      try {
      if (divide && places[0].mesh.visible) { renderer.setRenderTarget(divide.target); renderer.render(divide.mesh, eye) }
      if (trunksBase && !trunksReady && places[1].mesh.visible) {
        renderer.setRenderTarget(trunksBase.target); renderer.render(trunksBase.mesh, eye); trunksReady = true
      }
      if (stormSheet && !stormReady && places[2].mesh.visible) {
        renderer.setRenderTarget(stormSheet.target); renderer.render(stormSheet.mesh, eye); stormReady = true
      }
      for (const q of places) if (q.scout && q.mesh.visible) { renderer.setRenderTarget(q.first); renderer.render(q.scout, eye) }
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye)
      } finally { renderer.setRenderTarget(old) }
      return tmp.set(0, 0, 0).project(eye)
    },
    dispose() { target.depthTexture.dispose(); target.dispose(); for (const sheet of [divide, trunksBase, stormSheet]) if (sheet) { sheet.target.dispose(); sheet.mesh.material.dispose() } quad.dispose(); gg.dispose(); dust.material.dispose(); cells.dispose(); trunks.dispose(); for (const p of places) { p.mat.dispose(); p.scout?.material.dispose(); p.first?.dispose() } },
  }
}
