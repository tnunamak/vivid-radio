// THE FAR: what the endless distance is made of, in every direction. Each medium has its own architecture:
//
//   night    walls of folded cloud, their crests lit, deep shadow in the folds
//   white    a white room without end: smooth halls that open into each other through round doorways
//   gold     the inside of an endless flower: great shells one within the other, lit from between them
//   violet   an open height without floor or roof: towers of many thin tiers hang in it, near, far and farther, lit from within
//
// All that is carved once, in the scene's first seconds, by a long march with real shadows, into one cube picture for each medium.
// What is kept is not colour but form: lit crest, open shade, inner light, cover. Each picture then only looks it up, so the
// distance is cheap, and the colours, the light that travels over it and its slow breath stay alive with the music.
//
// Baked, yet it moves. Beside each picture lies a small guide: for each direction, which way that spot slides when its medium's
// one number changes (pleats run on, doorways widen, a world turns, a tower rises), and a place along the form that light can
// travel by. The live lookup follows the guide by an amount the song decides, so the folds and halls themselves answer.
import * as THREE from "/vendor/three-160.module.js"
import {createPace} from "./pace.js"
import {BEATS, createFarBeat, createDistanceStroke} from "./far-beat.js"

export function createFar(water, seed, quality, renderer, patient = false, pace = createPace({phone: quality.name === "phone"}), reduced = false) {
  const hash = (a, b, c) => { let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15 | 0, 0xC2B2AE35) ^ Math.imul(c + 101 | 0, 0x27D4EB2F)
    h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39); return ((h ^ h >>> 15) >>> 0) / 4294967296 }
  const N = 32, grain = new Uint8Array(N * N * N * 4) // four independent noises in one small repeating block
  let h = 0x51ED270B; for (let i = 0; i < grain.length; i++) { h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D) + 0x9E3779B9 | 0; grain[i] = (h ^ h >>> 13) >>> 8 & 255 }
  const noise = new THREE.Data3DTexture(grain, N, N, N); noise.format = THREE.RGBAFormat; noise.minFilter = noise.magFilter = THREE.LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true
  const phone = quality.name === "phone", size = phone ? 768 : 1536, quickOpen = phone && patient
  const tile = phone ? 64 : 128, row = size / tile, all = 6 * row * row, ROUGH = 12, coarse = ROUGH + all, total = coarse + all, fineRays = 2
  const cubes = [0, 1, 2, 3].map(() => new THREE.WebGLCubeRenderTarget(size, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter}))
  const guides = [0, 1, 2, 3].map(kind => new THREE.WebGLCubeRenderTarget(phone ? 64 : 128, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter}))
  const farSeed = new THREE.Vector3(hash(seed, 1, 1), hash(seed, 1, 2), hash(seed, 1, 3)).multiplyScalar(40)
  const far = createFarBeat(), drive = createDistanceStroke(reduced), own = {uFarStroke:{value:drive.value},uGrain: {value: noise}, uFarSeed: {value: farSeed}, uFar0: {value: cubes[0].texture}, uFar1: {value: cubes[1].texture}, uFar2: {value: cubes[2].texture}, uFar3: {value: cubes[3].texture}, uFarReady: {value: new THREE.Vector4()},
    uGuide0: {value: guides[0].texture}, uGuide1: {value: guides[1].texture}, uGuide2: {value: guides[2].texture}, uGuide3: {value: guides[3].texture}, uGuideLight: {value: new THREE.Vector4()}, uFarMipOffset: {value: new THREE.Vector4()}, uFarLamp: {value: new THREE.Vector4(0, 1, 0, 0)}, uFarSong: {value: new THREE.Vector4()}, uFarBurst: {value: 0}, uFarLow: {value: new Float32Array(LAGS)}, uFarBeat: {value: far.list}}
  // A song may open where two media meet, and a half without its forms reads as a hole with a hard edge.
  // A film carves finely at once. A page carves what is in view coarsely first, one ray a
  // point, and refines (tend). The rest follows in small tiles, so many for each sixtieth of a second of the scene's own time, outward
  // from where the camera looks; after a jump in time the missing tiles come at once.
  const mat = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, defines: {STEPS: 260}, uniforms: {uGrain: own.uGrain, uFarSeed: own.uFarSeed, uSun: {value: new THREE.Vector3()}, uFace: {value: 0}, uKind: {value: 0}, uRays: {value: 1}, uSize: {value: size}, uReach: {value: null}},
    vertexShader: "varying vec2 v; void main(){v=position.xy; gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: GRAIN + carveGLSL})
  // Every medium has a small rough picture of its forms in the first second, long before its fine one: whichever comes, and whenever, it never comes empty.
  const LOW = phone ? 192 : 320, low = new THREE.WebGLCubeRenderTarget(LOW, {depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter})
  const tap = +(2 / LOW).toFixed(5)
  const maskWords = Math.ceil(row * row / 32)
  const copy = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {uLow: {value: low.texture}, uFace: mat.uniforms.uFace, uTap: {value: tap}, uKeep: {value: new Uint32Array(maskWords)}, uPatch: {value: false}}, vertexShader: mat.vertexShader,
    fragmentShader: `varying vec2 v; uniform samplerCube uLow; uniform int uFace; uniform float uTap; uniform bool uPatch; uniform uint uKeep[${maskWords}];\n` + FACE + `
    void main(){
      if(uPatch){ // preserve the 12-by-12 grid of full-size tiles that were already carved
        ivec2 at=ivec2(gl_FragCoord.xy)/${tile}; int i=at.x+${row}*at.y;
        if((uKeep[i/32]&(1u<<uint(i%32)))!=0u) discard;
      }
      vec4 s=vec4(0.); for(int i=0;i<9;i++){vec2 o=vec2(float(i%3),float(i/3))-1.; s+=textureCube(uLow,faceRay(v+o*uTap))*(2.-abs(o.x))*(2.-abs(o.y));} gl_FragColor=s/16.;
    }`}) // softly: a form that is still rough is out of focus, not cut in steps
  // How far it is to the form, once for every direction. A guide asks for that 24 times a point, over a wide patch, and its neighbour for nearly the same.
  const FAR = 96, far1 = cubes.map(() => new THREE.WebGLCubeRenderTarget(FAR, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter})), asked = [0, 0, 0, 0]
  const ask = (kind, part = -1) => { const u = mat.uniforms, a = far1[kind], half = FAR / 2; u.uFace.value = asked[kind]; u.uRays.value = -1; u.uReach.value = null; a.scissorTest = part >= 0; a.scissor.set((part & 1) * half, (part >> 1) * half, half, half); renderer.setRenderTarget(a, asked[kind]); renderer.render(quad, eye); if (part < 0 || part === 3) asked[kind]++ }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), eye = new THREE.Camera(); quad.frustumCulled = false; quad.material = copy; renderer.compile(quad, eye); quad.material = mat; renderer.compile(quad, eye)
  const THEN = phone ? 6 : 4, FINE = phone ? 1 : 1 // jobs in each sixtieth of a second
  const done = [0, 0, 0, 0], born = [-1, -1, -1, -1], ready = own.uFarReady.value; let order = null, first = -1, steps = 0
  const facing = (face, x, y) => [[1, -y, -x], [-1, -y, x], [x, 1, y], [x, -1, -y], [x, -y, 1], [-x, -y, -1]][face]
  const plan = () => { // tiles nearest the middle of the view first
    const to = water.uniforms.uHeroPos.value, from = water.eye ?? to, d = [to.x - from.x, to.y - from.y, to.z - from.z], near = i => { const n = i % (row * row), v = facing(Math.floor(i / (row * row)), (n % row + .5) / row * 2 - 1, (Math.floor(n / row) + .5) / row * 2 - 1); return (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / Math.hypot(...v) }
    order = Array.from({length: all}, (_, i) => i).map(i => [i, near(i)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => x[0])
  }
  const BIT = LOW / 6, job = kind => {
    const n = done[kind]++, u = mat.uniforms; u.uKind.value = kind; u.uSun.value.fromArray(SUNS[kind]).normalize()
    while (asked[kind] < 6) ask(kind)
    if (n < 6) { u.uReach.value = far1[kind].texture; u.uFace.value = n; u.uRays.value = 0; u.uSize.value = guides[kind].width; renderer.setRenderTarget(guides[kind], n) }
    else if (n < ROUGH) { u.uFace.value = n - 6; u.uRays.value = 1; u.uSize.value = LOW; renderer.setRenderTarget(low, n - 6)
      if (n === ROUGH - 1) { renderer.render(quad, eye); quad.material = copy; const cube = cubes[kind]; cube.scissorTest = false
        for (let f = 0; f < 6; f++) { u.uFace.value = f; cube.texture.generateMipmaps = f === 5; renderer.setRenderTarget(cube, f); renderer.render(quad, eye) }
        quad.material = mat; return } }
    else {
      const i = order[(n - ROUGH) % all], at = i % (row * row), cube = cubes[kind], face = Math.floor(i / (row * row)); cube.scissorTest = true; cube.scissor.set(at % row * tile, Math.floor(at / row) * tile, tile, tile)
      u.uFace.value = face; u.uRays.value = n < coarse ? 1 : fineRays; u.uSize.value = size; renderer.setRenderTarget(cube, face)
      cube.texture.generateMipmaps = done[kind] === coarse || done[kind] === total // the smaller copies are made once a pass
    }
    renderer.render(quad, eye)
  }
  const quick = kind => phone || kind === 3 // the violet height is the deepest and the slowest to carve: one ray a point first, on every card
  // Handed over in small parcels: one parcel that takes a small card more than two seconds makes the system reset the card.
  const jobs = (kind, count, end, now) => { while (count-- > 0 && done[kind] < end) { if (first < 0 && done[kind] === 6) done[kind] = quick(kind) ? ROUGH : coarse; job(kind); if (count % 8 === 0) renderer.getContext().flush() } if (born[kind] < 0 && done[kind] >= (first < 0 ? coarse : ROUGH)) born[kind] = now }
  const carve = now => { // one sixtieth of a second's work
    const a = water.uniforms.uShare.value[0].toArray(), b = water.uniforms.uShare.value[1].toArray(), on = water.uniforms.uPlaneOn.value, share = a.map((x, i) => Math.max(x, b[i] * on))
    const next = end => { let k = -1; for (let i = 0; i < 4; i++) if (done[i] < end && (k < 0 || share[i] > share[k])) k = i; return k }
    if (first < 0) { plan(); share.forEach((x, i) => { if (x > .03) jobs(i, total, quick(i) ? coarse : total, now) }); first = 1; return }
    // A medium that is on its way must have its forms before it is here, or it comes as an empty gradient: all are carved roughly
    // first, whichever has most of the picture before the others, and only then finely.
    const bare = next(ROUGH); if (bare >= 0) return jobs(bare, 1, ROUGH, now)
    const rough = next(coarse); if (rough >= 0) jobs(rough, THEN, coarse, now); else jobs(next(total), FINE, total, now)
  }
  // A patient sea carves only where somebody looks, so what is seen gets fine sooner and the work ends. Order: the forms in view,
  // then their fine pass, then the view of the media that are not here yet, then what lies behind. A turn of the head starts it again.
  const directions = side => {
    const face = side * side, rays = new Float32Array(6 * face * 3)
    for (let i = 0; i < 6 * face; i++) {
      const n = i % face, v = facing(Math.floor(i / face), (n % side + .5) / side * 2 - 1, (Math.floor(n / side) + .5) / side * 2 - 1), l = Math.hypot(...v)
      for (let k = 0; k < 3; k++) rays[i * 3 + k] = v[k] / l
    }
    return rays
  }
  const state = cubes.map(() => new Uint8Array(all)), copied = [-9, -9, -9, -9], stale = [0, 0, 0, 0], toward = new THREE.Vector3(), ways = directions(row) // 0 only the small rough picture, 1 carved, 2 fine
  const facesView = (rays, i) => rays[i * 3] * toward.x + rays[i * 3 + 1] * toward.y + rays[i * 3 + 2] * toward.z
  const shares = () => { const a = water.uniforms.uShare.value[0].toArray(), b = water.uniforms.uShare.value[1].toArray(), on = water.uniforms.uPlaneOn.value; return a.map((x, i) => Math.max(x, b[i] * on)) }
  const piece = (kind, i, fine, last, part = -1) => { // part: one of its four strips. Without it the whole tile
    const u = mat.uniforms, at = i % (row * row), face = Math.floor(i / (row * row)), cube = cubes[kind]; u.uKind.value = kind; u.uSun.value.fromArray(SUNS[kind]).normalize()
    u.uFace.value = face; u.uRays.value = fine ? fineRays : 1; u.uSize.value = size; cube.scissorTest = true; const x = at % row * tile, y = Math.floor(at / row) * tile, high = tile / 4; if (part < 0) cube.scissor.set(x, y, tile, tile); else cube.scissor.set(x, y + part * high, tile, high)
    cube.texture.generateMipmaps = last; renderer.setRenderTarget(cube, face); renderer.render(quad, eye); stale[kind] = +!last; if (part < 0 || part === 3) state[kind][i] = fine ? 2 : 1 }
  const refresh = (kind, now) => {
    if (state[kind].includes(2)) {
      // This cube already holds the ray results. Refresh the smaller copies directly.
      const gl = renderer.getContext(), texture = renderer.properties.get(cubes[kind].texture).__webglTexture
      renderer.state.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
      try { gl.generateMipmap(gl.TEXTURE_CUBE_MAP) } finally { renderer.state.unbindTexture() }
      stale[kind] = 0
    } else piece(kind, 0, true, true)
    copied[kind] = now
  }
  let begun = null, raw = -1, bit = 0, quota = -1 // the tile that is being carved; the medium whose rough picture is being made (they share one: it is finished, or begun anew, never handed on half done), and how far it is
  const little = kind => { // desktop: the way to its forms in quarters of a face, its guide face by face, its forms in 36ths, then the copy
    const u = mat.uniforms, n = done[kind]; u.uKind.value = kind; u.uSun.value.fromArray(SUNS[kind]).normalize()
    if (asked[kind] < 6) { ask(kind, bit); bit = bit + 1 & 3; return 3 }
    if (n < 6) { const g = guides[kind]; u.uReach.value = far1[kind].texture; u.uFace.value = n; u.uRays.value = 0; u.uSize.value = g.width; renderer.setRenderTarget(g, n); renderer.render(quad, eye); done[kind]++; return 3 }
    if (n < ROUGH - 1 || bit < 36) { u.uFace.value = n - 6; u.uRays.value = 1; u.uSize.value = LOW; low.scissorTest = true; low.scissor.set(bit % 6 * BIT, Math.floor(bit / 6) * BIT, BIT, BIT); renderer.setRenderTarget(low, n - 6); renderer.render(quad, eye); if (++bit === 36 && n < ROUGH - 1) { bit = 0; done[kind]++ } return 2 }
    const f = bit - 36; copyFace(low, cubes[kind], f, tap, f === 5)
    if (++bit === 42) { bit = 0; done[kind] = ROUGH } return 3 }
  // The phone first gets a small picture in every direction. Every rough tile then replaces a piece of this same medium.
  // Keep the original rough size, the final copy and the guide, but let the listener see and turn before all three are ready.
  const SKETCH = 48, draftWays = quickOpen ? directions(6) : null, draft = quickOpen ? cubes.map(() => ({
    sketch: null, low: null, blocks: 0, seeded: 0, tiles: new Uint8Array(draftWays.length / 3), carved: 0, copied: 0, repair: null, reach: 0, guide: 0, guidedAt: Infinity,
  })) : null
  let copying = -1, holding = -1 // only one medium may own both its full-size picture and its rough source
  const viewTiles = side => {
    const count = side * side, seen = new Uint8Array(6 * count), corners = new Float32Array(seen.length * 12)
    for (let i = 0; i < seen.length; i++) {
      const at = i % count, face = Math.floor(i / count)
      for (let j = 0; j < 4; j++) {
        const v = facing(face, 2 * (at % side + (j & 1)) / side - 1, 2 * (Math.floor(at / side) + (j >> 1)) / side - 1)
        const l = Math.hypot(...v)
        for (let k = 0; k < 3; k++) corners[i * 12 + j * 3 + k] = v[k] / l
      }
    }
    return {seen, corners}
  }
  const draftView = quickOpen ? viewTiles(6) : null, fullView = quickOpen ? viewTiles(row) : null
  const right = new THREE.Vector3(), up = new THREE.Vector3(), sides = Array.from({length: 4}, () => new THREE.Vector3())
  const markView = (camera, {seen, corners}) => {
    // A portrait view covers much less than the circle through its corners. Include tiles that touch its edges,
    // plus the lookup's small drift from the eye and the breath of the sea.
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize(); up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
    const tall = Math.tan(camera.fov * Math.PI / 360), wide = tall * camera.aspect, from = camera.position.length(), pad = .045 + from / (1500 + from)
    sides[0].copy(toward).multiplyScalar(wide).add(right).normalize(); sides[1].copy(toward).multiplyScalar(wide).sub(right).normalize()
    sides[2].copy(toward).multiplyScalar(tall).add(up).normalize(); sides[3].copy(toward).multiplyScalar(tall).sub(up).normalize()
    for (let i = 0; i < seen.length; i++) {
      let visible = true
      for (const n of sides) {
        let reaches = false
        for (let j = i * 12; j < i * 12 + 12; j += 3) {
          if (n.x * corners[j] + n.y * corners[j + 1] + n.z * corners[j + 2] >= -pad) { reaches = true; break }
        }
        if (!reaches) { visible = false; break }
      }
      seen[i] = +visible
    }
  }
  const draftCube = width => new THREE.WebGLCubeRenderTarget(width, {depthBuffer: false, generateMipmaps: false, minFilter: width === LOW ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter})
  const roughTile = (kind, target, side, index, mips) => {
    const u = mat.uniforms, at = index % (side * side), face = Math.floor(index / (side * side)), span = target.width / side
    u.uKind.value = kind; u.uSun.value.fromArray(SUNS[kind]).normalize()
    u.uFace.value = face; u.uRays.value = 1; u.uSize.value = target.width
    target.scissorTest = true; target.scissor.set(at % side * span, Math.floor(at / side) * span, span, span)
    target.texture.generateMipmaps = mips; renderer.setRenderTarget(target, face); renderer.render(quad, eye)
  }
  const copyFace = (source, target, face, distance, mips, keep = null) => {
    copy.uniforms.uLow.value = source.texture; copy.uniforms.uTap.value = distance; copy.uniforms.uFace.value = face
    copy.uniforms.uPatch.value = keep !== null
    if (keep) {
      const mask = copy.uniforms.uKeep.value, span = row * row
      mask.fill(0)
      for (let i = 0; i < span; i++) if (keep[face * span + i]) mask[i >> 5] |= 1 << (i & 31)
    }
    target.scissorTest = false; target.texture.generateMipmaps = mips
    const was = quad.material, clear = renderer.autoClear; quad.material = copy
    if (keep) renderer.autoClear = false
    try { renderer.setRenderTarget(target, face); renderer.render(quad, eye) }
    finally { quad.material = was; if (keep) renderer.autoClear = clear }
  }
  const publish = (kind, picture) => {
    own["uFar" + kind].value = picture.texture
    own.uFarMipOffset.value.setComponent(kind, Math.log2(size / picture.width))
  }
  const sketch = (kind, now) => {
    const d = draft[kind]
    if (d.blocks < 24) { d.sketch ??= draftCube(SKETCH); roughTile(kind, d.sketch, 2, d.blocks, false); d.blocks++; return 1 }
    d.low ??= draftCube(LOW)
    const last = d.seeded === 5
    copyFace(d.sketch, d.low, d.seeded, 2 / SKETCH, last); d.seeded++
    if (last) {
      publish(kind, d.low); born[kind] = now
      copy.uniforms.uLow.value = low.texture; d.sketch.dispose(); d.sketch = null
    }
    return last ? 3 : 1
  }
  const draftTile = (kind, inView) => {
    const d = draft[kind]; let best = -1, near = -2, remaining = 0
    if (d.carved === d.tiles.length) return 0
    for (let i = 0; i < d.tiles.length; i++) if (!d.tiles[i] && (!inView || draftView.seen[i])) {
      remaining++
      const x = facesView(draftWays, i); if (x > near) { near = x; best = i }
    }
    if (best < 0) return 0
    const mips = (d.carved + 1) % 12 === 0 || (inView && remaining === 1)
    roughTile(kind, d.low, 6, best, mips)
    d.tiles[best] = 1; d.carved++
    return mips ? 3 : 1
  }
  const releaseDraft = kind => {
    const d = draft[kind]
    copy.uniforms.uLow.value = low.texture; d.low.dispose(); d.low = null
    holding = -1
  }
  const holdDraft = kind => {
    if (holding === kind) return
    if (holding >= 0) {
      const previous = draft[holding]
      // A turn can leave the previous source half drawn. Its published picture stays whole.
      releaseDraft(holding); previous.tiles.fill(0); previous.carved = 0
    }
    holding = kind
  }
  const finishDraft = (kind, now, seenFirst = false) => {
    const d = draft[kind]
    if (d.copied < 6) {
      if (copying !== kind) {
        const cost = draftTile(kind, seenFirst)
        if (cost) return cost
        holdDraft(kind); copying = kind
      }
      const last = d.copied === 5, cube = cubes[kind]
      copyFace(d.low, cube, d.copied, tap, last); d.copied++
      if (last) {
        publish(kind, cube)
        if (d.carved === d.tiles.length) releaseDraft(kind)
        else d.repair = 0
        done[kind] = ROUGH; copying = -1
      }
      return 3
    }
    if (d.repair !== null) {
      // Finish the exact rough source before filtering it, since the filter can sample across cube faces.
      // Leave any already sharp pixels in place. These six draws never need the visible view's share.
      holdDraft(kind); d.low ??= draftCube(LOW)
      const cost = draftTile(kind, false)
      if (cost) return cost
      const last = d.repair === 5
      copyFace(d.low, cubes[kind], d.repair, tap, last, state[kind]); d.repair++
      if (last) { d.repair = null; releaseDraft(kind) }
      return 3
    }
    const u = mat.uniforms; u.uKind.value = kind; u.uSun.value.fromArray(SUNS[kind]).normalize()
    if (d.reach < 24) { ask(kind, d.reach & 3); d.reach++; return 3 }
    const g = guides[kind], face = d.guide
    u.uReach.value = far1[kind].texture; u.uFace.value = face; u.uRays.value = 0; u.uSize.value = g.width
    renderer.setRenderTarget(g, face); renderer.render(quad, eye)
    if (++d.guide === 6) {
      d.guidedAt = now
      u.uReach.value = null; far1[kind].dispose(); far1[kind] = null
    }
    return 1
  }
  const pending = kind => draft[kind].copied < 6 || draft[kind].guide < 6
  const AGAIN = 3, onward = now => { const {kind, i, fine, only, part} = begun, last = only && part === 3 && now - copied[kind] > AGAIN; piece(kind, i, fine, last, part); if (last) copied[kind] = now; if (++begun.part > 3) begun = null; return fine ? 2 : 1 }
  const work = (kind, level, edge, now, mask = null) => { // begin the tile of this medium that is nearest the middle of the view
    const s = state[kind]; let best = -1, near = edge, left = 0; for (let i = 0; i < all; i++) if (s[i] < level) {
      const x = facesView(ways, i)
      if (mask ? mask[i] : x > edge) { left++; if (x > near) { near = x; best = i } }
    }
    if (best < 0) return 0; begun = {kind, i: best, fine: level === 2, only: left === 1, part: 0}; return onward(now) } // the smaller copies cost more than a tile: only with the last
  const sharpen = (kind, now, seenFirst = false) => {
    const d = draft[kind]
    if (d.seeded < 6) return sketch(kind, now)
    if (d.copied < 6) return finishDraft(kind, now, seenFirst)
    return work(kind, 1, -2, now, fullView.seen)
  }
  const view = camera => { camera.getWorldDirection(toward); return Math.cos(Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)) + .25) }
  // All of this is taken from the pictures, so it is done in small pieces, and only as many in a picture as the card has time for (spare). A piece is
  // no smaller than a strip: the longest ray decides what it costs, and a sixteenth of a tile took the card as long.
  const tend = (now, edge, share, kinds, here) => { if (begun) return onward(now)
    if (quickOpen) {
      const bare = here.find(k => draft[k].seeded < 6)
      if (bare !== undefined) return sketch(bare, now)
      for (const k of here) if (draft[k].copied < 6 && k !== copying) { const cost = draftTile(k, true); if (cost) return cost }
      if (opening) { opening = false; refining = here.length > 0; return 99 }
      // Finish a full-size copy before starting another.
      if (copying >= 0) return finishDraft(copying, now)
      if (refining) {
        const lead = here[0]
        if (lead !== undefined) { const cost = sharpen(lead, now); if (cost) return cost }
        refining = false; return 99
      }
      for (const k of here) {
        if (draft[k].copied < 6) return finishDraft(k, now)
        const cost = work(k, 1, edge, now); if (cost) return cost
        if (draft[k].guide < 6) return finishDraft(k, now)
      }
      const next = kinds.find(k => draft[k].seeded < 6)
      if (next !== undefined) return sketch(next, now)
      const rest = kinds.find(pending)
      if (rest !== undefined) return finishDraft(rest, now)
    } else {
      const next = kinds.find(k => done[k] < ROUGH); if (raw >= 0 && share[raw] <= .02 && share[next] > .02) { done[raw] = Math.min(6, done[raw]); raw = -1; bit = 0 }
      const bare = raw >= 0 ? raw : next
      if (bare !== undefined && (raw >= 0 || !opening || share[bare] > .02)) { raw = bare; const cost = little(bare); if (done[bare] >= ROUGH) { raw = -1; if (born[bare] < 0) born[bare] = now } return cost }
      if (opening) { // the lens moves on meanwhile and there is always more: enough is as much as was in view when the forms were first there
        if (quota < 0) { quota = 0; for (const k of here) state[k].forEach((x, i) => { if (x < 1 && facesView(ways, i) > edge) quota++ }) }
        if (quota-- <= 0) { opening = false; return 99 }
      }
    }
    for (const [some, level, from] of opening ? [[here, 1, edge]] : phone ? [[here, 1, edge], [here, 2, edge], [kinds, 1, edge], [here, 1, -2]] : [[here, 1, edge], [kinds, 1, edge], [here, 1, -2], [kinds, 1, -2], [here, 2, edge], [here, 2, -2], [kinds, 2, -2]]) for (const k of some) { const cost = work(k, level, from, now); if (cost) return cost }
    if (opening) { opening = false; return 99 } // nothing in view is left
    const old = here.find(k => stale[k] && now - copied[k] > AGAIN); if (old !== undefined) refresh(old, now); return 99 } // what it cost, a strip that is carved once being 1; 99: nothing left to do
  const tendFor = (now, camera, earned, balance = 0) => {
    let left = Math.min(balance + earned, pace.batch)
    const canReserve = quickOpen && !opening && !refining && earned < 1
    if (left <= 0 && !canReserve) return left
    const edge = view(camera), share = shares()
    // The portal fills the other medium's rows before its room is visible. Keep its forms ready, but sharpen the camera's side first.
    const u = water.uniforms, p = u.uPlane.value, at = camera.position
    const other = u.uPlaneOn.value > 0 && (p.x * at.x + p.y * at.y + p.z * at.z + p.w < 0 || (water.portal?.cam === 1 && !water.plane?.active))
    const priority = quickOpen ? u.uShare.value[+other].toArray() : share
    const kinds = [0, 1, 2, 3].sort((a, b) => priority[b] - priority[a] || share[b] - share[a]), here = kinds.filter(k => share[k] > .02)
    const lead = here[0]
    let reserve = false
    if (canReserve && lead !== undefined) {
      reserve = draft[lead].copied < 6
      if (!reserve && state[lead].includes(0)) {
        markView(camera, fullView)
        reserve = fullView.seen.some((seen, i) => seen && state[lead][i] < 1)
      }
      // One unit a picture at most when the normal budget falls behind. Larger pieces still borrow from the next picture.
      if (reserve) left = balance + 1
    }
    if (left <= 0) return left
    const before = renderer.getRenderTarget(), face = renderer.getActiveCubeFace?.(), mip = renderer.getActiveMipmapLevel?.()
    if (quickOpen && here.some(k => draft[k].copied < 6 && draft[k].carved < draft[k].tiles.length)) markView(camera, draftView)
    if (refining) markView(camera, fullView)
    try {
      if (reserve) {
        // The rough cube already covers every direction. Copy it as soon as this view is carved,
        // so full-size tiles in the view do not wait for rough details behind the listener.
        const cost = begun ? onward(now) : copying >= 0 ? finishDraft(copying, now) : sharpen(lead, now, true)
        return left - cost
      }
      while (left > 0) { const cost = tend(now, edge, share, kinds, here); left = cost === 99 ? 0 : left - cost }
      return left
    } finally {
      renderer.setRenderTarget(before, face, mip)
    }
  }
  // What the song asks of the far: x the long climb to a release and the slow settling after it, y the singing, z the low notes
  // now. All of it eased over seconds: something this large never throbs.
  let owing = 0 // a strip that took the last fraction of a picture borrows the rest from the next
  const word = {}, over = (key, from, length) => { let sum = 0, all = 0; for (let i = 0; i < 24; i++) { const x = (i + .5) / 24, w = x * (1 - x) * (1 - x); const sample = water.pulse.at(from + x * length, word)[key]; sum += w * Math.max(0, Number.isFinite(sample) ? sample : 0); all += w } return sum / all }
  let last = 0, hush = 0, opening = false, refining = false
  const listen = t => {
    hush += ((water.stage?.focus === "wonder" ? 1 : 0) - hush) * (1 - Math.exp(-Math.max(0, t - last) / 1.2)); last = t // a wonder on stage: the distance stands a step darker
    let climb = 0; for (const c of water.cues ?? []) if (Number.isFinite(c.t) && Number.isFinite(c.size)) climb = Math.max(climb, c.size * (t < c.t ? THREE.MathUtils.smootherstep(t, c.t - 13, c.t) : 1 - THREE.MathUtils.smootherstep(t, c.t + .5, c.t + 11)))
    own.uFarBurst.value = Number.isFinite(water.burst) ? water.burst : 0; const S = water.sun; if (S) own.uFarLamp.value.set(S.x, S.y, S.z, S.shown ?? 0); const s = own.uFarSong.value, low = own.uFarLow.value
    if (!water.pulse?.at) { s.set(climb, .35, .35, hush); low.fill(.35); return }
    s.set(climb, over("sing", 0, 3.2), over("mass", 0, 2.4), hush); s.x = Math.max(s.x, .45 * s.y)
    far.listen(water.pulse.at)
    for (let i = 0; i < LAGS; i++) low[i] = 1 - Math.exp(-2.4 * over("mass", i * .4, 1))
  }
  return {
    uniforms: {...water.uniforms, ...own}, glsl: `#define FAR_FINE ${phone ? 0 : 1}\n#define FAR_QUICK_OPEN ${+quickOpen}\n#define RIM 1.6\n#define SOFT ${phone ? "3.5" : "4.5"}\n#define LAGS ${LAGS}\n#define BEATS ${BEATS}\n#define RING .7\n#define GUIDE ${phone ? .026 : .013}\n` + GRAIN + farGLSL,
    step(t,dt,music) { drive.step(t,dt,music,water.cues ?? []) },
    /** A page opens: until what is in view is carved, the pictures carve nothing else. */
    wait() { opening = true },
    get opening() { return opening },
    get refining() { return refining },
    /** alone: nobody draws meanwhile, so nothing has to be left for a picture, and the pieces are done here. */
    *open(camera, alone) {
      if (first >= 0 || !patient) return
      plan(); first = 1; steps = 1; opening = true
      while (opening) { if (alone) tendFor(last, camera, pace.batch); yield }
    },
    // Before each picture, with the scene's own time.
    // For a patient sea, what the card has time for in each picture: a slow device must not owe more work the slower it is.
    draw(t, camera) {
      const owed = Math.ceil(t * 60) + 1
      if (patient && first >= 0) owing = tendFor(t, camera, pace.strips(opening || refining), owing)
      else if (!patient && steps < owed && done.some(n => n < total)) { const before = renderer.getRenderTarget(); while (steps < owed && done.some(n => n < total)) carve(steps++ / 60); renderer.setRenderTarget(before) }
      if (quickOpen) draft.forEach((d, i) => own.uGuideLight.value.setComponent(i, THREE.MathUtils.smoothstep(t - d.guidedAt, 0, .8)))
      listen(t); born.forEach((b, i) => ready.setComponent(i, b < 0 ? -1 : Math.min(9, b < .02 ? t - b + (phone ? 1 : 1.5) : Math.min((t - b) * 4, t - b + 1.3)))) // seconds of light. All is lit after three, and half precision ends at 65504
    },
    dispose() {
      opening = refining = false // whoever waits for the visible picture is let go
      mat.dispose(); copy.dispose(); low.dispose(); quad.geometry.dispose(); noise.dispose()
      for (const c of [...cubes, ...guides, ...far1]) c?.dispose()
      for (const d of draft ?? []) { d.sketch?.dispose(); d.low?.dispose() }
    },
  }
}
const LAGS = 14
// Where the light stands in each medium, as in light-keys.js. Fixed here: the scene's sun turns while the tiles are being carved.
const SUNS = [[.58, .78, .22], [.12, .96, .24], [.82, .44, .36], [-.50, .72, .48]]

const FACE = 'vec3 faceRay(vec2 v){return uFace==0?vec3(1.,-v.y,-v.x):uFace==1?vec3(-1.,-v.y,v.x):uFace==2?vec3(v.x,1.,v.y):uFace==3?vec3(v.x,-1.,-v.y):uFace==4?vec3(v.x,-v.y,1.):vec3(-v.x,-v.y,-1.);}\n'
const GRAIN = /* glsl */`
precision highp sampler3D;
uniform sampler3D uGrain; uniform vec3 uFarSeed;
// Whole-number hashes: the same cell gives the same value at every call.
uvec3 cellOf(vec3 p){return uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U);}
vec3 h3(vec3 p){uvec3 q=cellOf(p);q=(q.x^q.y^q.z)*uvec3(1597334673U,3812015801U,2798796415U);return vec3(q^(q>>16))*2.3283064e-10;}
vec4 n4(vec3 p){vec3 i=floor(p),f=p-i; return textureLod(uGrain,(i+f*f*(3.-2.*f)+.5)/32.,0.);}
float n3(vec3 p){return n4(p).r;}
`
const carveGLSL = /* glsl */`
varying vec2 v; uniform vec3 uSun; uniform int uFace,uKind,uRays; uniform float uSize;
const mat3 TURN=mat3(0.,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float billow(float x){return abs(2.*x-1.);}
vec3 nightQ(vec3 p){vec3 s=uFarSeed; return TURN*p*1.45+.60*sin(p.yzx*1.6+s)+.20*sin(p.zxy*3.7+s.zxy)+s;}
float nightRun(vec3 q){return dot(cos(q*.71+.9),sin(q.zxy*.71+.3))+.95*dot(q,vec3(.42,-.31,.37));}
float whiteG(vec3 p){vec3 s=uFarSeed,q=TURN*p*2.7+.55*sin(p.yzx*.9+s)+s; return cos(q.x)+cos(q.y)+cos(q.z)+.38+.30*sin(p.x*.7+s.y)*sin(p.y*.8+s.z);}
vec3 goldQ(vec3 p){vec3 s=uFarSeed; return TURN*p*1.15+.70*sin(p.yzx*1.05+s)+.16*sin(p.zxy*2.9+s.yzx)+s;}
float goldL(vec3 p){vec3 q=goldQ(p); return 1.75*(sin(q.x)*cos(q.y)+sin(q.y)*cos(q.z)+sin(q.z)*cos(q.x))+.6*sin(dot(q,vec3(.5,.3,-.4)));}
float along,rimAt,nightHem; vec3 zAt; // for the skin: the hem or hole nearest, and where on its shell a point lies
float holes(vec3 z){return sin(z.x*3.1+1.3*sin(z.z*2.1))+sin(z.y*3.4+1.1*sin(z.x*1.7+1.))+sin(z.z*2.9+1.2*sin(z.y*2.3+2.));}
float waves(vec3 p){return dot(sin(p.yzx+1.3*sin(p.zxy*.83)),vec3(1.));}
float inner; // which side of its shell the last point asked about lies on, 1 = the lit inside
// Through each column of space runs one endless cord, up and down without an end, and on it hang towers: tier over tier, each a
// scalloped dish, wide or slender, close or open. The light sits at the stem and comes out between them. Nothing reaches the
// walls of its cell, so a ray need ask only the cell it is in.
const vec3 CELL=vec3(4.3,5.6,4.3);
float tower(vec3 p){
  vec3 P=p+.55*sin(p.zxy*.37+uFarSeed)+uFarSeed,c=h3(vec3(floor(P.xz/CELL.xz),7.)); P.y+=CELL.y*c.x;
  vec3 i=floor(P/CELL),a=h3(i),b=h3(i+31.),q=P-(i+.5)*CELL; vec3 w=.5*CELL-abs(q); float wall=min(w.x,w.z)+.05,far=length(p),floor_=w.y+.05;
  inner=0.; rimAt=1.; zAt=vec3(0.);
  vec2 stand=(i.xz+.5)*CELL.xz+(c.yz-.5)*.9-uFarSeed.xz; q.xz-=(c.yz-.5)*.9; if(dot(stand,stand)<3.2)return -wall; // none stands on the eye itself
  float r=length(q.xz),cord=(r-.012-.0009*far)*.9; if(a.x>.86)return -min(cord,wall);
  float wide=mix(.42,1.,b.x),S=mix(.62,1.62,b.y*b.y)*wide,H=mix(1.0,2.15,b.z)*mix(.75,1.,b.y),out_=max(r-S*1.09,abs(q.y)-H-.45*S); if(out_>.22)return -min(min(cord,out_*.9),min(wall,max(floor_,out_*.9)));
  float T=mix(.15,.42,a.y*a.y)*mix(.8,1.3,b.y),bend=(a.z<.55?-.40:.32)*r*r/S,y=q.y+bend,e=clamp(q.y/H,-1.2,1.2),ang=atan(q.z,q.x),n=floor(4.+7.*fract(b.z*7.)),k0=floor(y/T+.5),side=y>k0*T?1.:-1.,lean=(a.z-.5)*1.3;
  float d=min(cord,max((r-S*(.03+.06*max(1.-e*e,0.)))*.9,(abs(q.y)-H*1.05)*.8));
  for(int j=0;j<2;j++){
    float k=k0+side*float(j),h=k*T/H,own=h3(i+vec3(k*3.+90.,0.,0.)).x; if(abs(h)>.98)continue;
    float R=S*pow(max(1.-(h-lean)*(h-lean)/((1.+abs(lean))*(1.+abs(lean))),0.),1.2)*(.50+.50*own)*(1.+.08*sin(ang*n+k*1.9)*smoothstep(0.,.3*S,r)),thick=(.026-.016*clamp(r/max(R,.01),0.,1.))*S+.0010*far;
    vec2 g=vec2(abs(y-k*T)-thick,r-R)+.008; float dd=(length(max(g,0.))+min(max(g.x,g.y),0.)-.008)*.66; if(dd<d){d=dd;rimAt=max(R-r,0.);}
  }
  inner=exp(-r/S*3.2)*smoothstep(1.1,.7,abs(e)); zAt=vec3(ang,r/S,q.y/S); return -min(d,wall);
}
// Above 0 is matter. Roughly a distance.
float field(vec3 p){
  vec3 s=uFarSeed; float open=.15*waves(p*1.9+s); // sines, not the noise block: the card blends that in steps wide enough to notch every hem
  if(uKind==0){
    // Great hanging folds. Pleats run down each one, large, then fine, then finest, and the hem is torn into fringes.
    vec3 q=nightQ(p); float g=dot(sin(q),cos(q.yzx)),run=nightRun(q);
    float u=run*9.+.8*sin(g*2.3+q.x),big=sin(u),mid=sin(u*3.1+big*.9)*smoothstep(6.,3.2,length(p)),f=(.16+.12*open-abs(g+.30+.17*big+.045*mid))*.27;
    if(f<-.10)return f;
    float hem=(open+.015+.022*waves(q*3.1)+.05*big+.018*mid)*.55; nightHem=hem;
    float win=(1.62-holes(q*.62))*.10; hem=min(hem,win); rimAt=hem; return min(f,hem);
  }
  if(uKind==1){
    // Rooms opening into rooms through round doorways, smooth and plain, in every direction alike. A slow bend keeps no two the same.
    vec3 q=TURN*p*2.7+s; rimAt=(1.50-holes(q*.80+.35*sin(p.yzx*1.7)))*.046; float w=(.11-abs(whiteG(p)))*.21,h=clamp(.5+.5*(rimAt-w)/.03,0.,1.); return mix(rimAt,w,h)-.03*h*(1.-h);
  }
  if(uKind==2){
    // Shell after shell of one smooth swelling, each torn open in its own places so that the next shows through.
    vec3 q=goldQ(p); float L=goldL(p),n=floor(L),t=L-n-.5; vec3 z=q*.95+n*vec3(2.1,1.3,.7); float cut=sin(z.x+.8*sin(z.y*1.3))+sin(z.y*.9+z.z)+.7*(open+.2);
    inner=smoothstep(.03,-.05,t)*smoothstep(1.3,.1,cut); float rib=sin(dot(sin(q.zxy*.8+n),vec3(2.,3.,1.))*13.)*smoothstep(4.6,2.6,length(p));
    zAt=z; float sheet=(.105-abs(t)+.007*rib)*.24,rim=min((cut-.72+.012*rib)*.22,(1.58-holes(z*1.05))*.085),h=clamp(.5+.5*(rim-sheet)/.03,0.,1.); rimAt=rim; return mix(rim,sheet,h)-.03*h*(1.-h);
  }
  return tower(p);
}
// Nothing comes nearer than the rays begin: sheets end before that in a rounded rim, vessels in a point. The star keeps a clearing.
// Never by thinning a sheet: thinner than one step of a ray, it would break into dust.
float shape(vec3 p){float L=length(p),f=field(p),close=.30*smoothstep(.90,1.,dot(p,uSun)/L)*smoothstep(5.4,3.6,L)+.14*smoothstep(2.6,1.95,L+.055*waves(p*2.3)); if(uKind==3)return f-3.*close; close=.045-1.3*close; float h=clamp(.5+.5*(close-f)/.03,0.,1.); return mix(close,f,h)-.03*h*(1.-h);}
vec3 faceRay(vec2 v){return uFace==0?vec3(1.,-v.y,-v.x):uFace==1?vec3(-1.,-v.y,v.x):uFace==2?vec3(v.x,1.,v.y):uFace==3?vec3(v.x,-1.,-v.y):uFace==4?vec3(v.x,-v.y,1.):vec3(-v.x,-v.y,-1.);}
// The skin: fine veins that run and branch with the form, drawn once at the point a ray meets, always at least as wide as the
// picture can hold. x..z are places on the surface; a line lies wherever one of them passes a half.
vec3 places(vec3 p,float n){
  if(uKind==0){vec3 q=nightQ(p); float u=nightRun(q)*9.+.8*sin(dot(sin(q),cos(q.yzx))*2.3+q.x),b=u*.3183+.25*sin(q.y*5.+q.x*3.); return vec3(b,b*4.+.5*sin(q.z*9.+q.x*7.),dot(q,vec3(.9,1.7,-1.1))+.5*sin(q.x*3.+q.z*4.));}
  if(uKind==1){vec3 s=uFarSeed,q=TURN*p*2.7+.55*sin(p.yzx*.9+s)+s,c=cos(q); return vec3((c.x-c.y)*2.4,(c.y-c.z)*2.4,(c.x-c.y)*9.6+.4*c.z);}
  if(uKind==2){vec3 q=goldQ(p); float r=dot(sin(q.zxy*.8+n),vec3(2.,3.,1.))*2.6+.22*sin(q.x*7.+q.y*5.); return vec3(r,r*4.+.45*sin(q.y*11.+q.z*8.),dot(q,vec3(1.3,-.9,1.1))*1.6+.6*sin(q.z*3.1));}
  tower(p); return vec3(zAt.x*1.90986,zAt.x*5.72958+.5*sin(zAt.y*9.),zAt.y*7.); // ribs that run out from the stem, and rings
}
// A net of cells, as in a leaf between its veins: x distance to the nearest wall, y a number of the cell's own.
vec2 cells(vec3 p){
  vec3 i=floor(p),f=p-i,a=vec3(0.),b=vec3(0.); float A=9.,B=9.,own=0.;
  for(int k=0;k<27;k++){vec3 o=vec3(float(k%3),float(k/3%3),float(k/9))-1.,c=h3(i+o+50.),d=o+.1+.8*c-f; float e=dot(d,d); if(e<A){B=A;b=a;A=e;a=d;own=c.y;}else if(e<B){B=e;b=d;}}
  return vec2((B-A)*.5/max(length(b-a),1e-3),own);
}
float vein(float x,float g,float w,float px){float d=abs(fract(x)-.5)/max(g,1e-4),W=max(w,.85*px); return (1.-smoothstep(W*.45,W*1.5,d))*min(1.,1.3*w/W)*smoothstep(3.5,9.,1./max(g*px,1e-5))*smoothstep(2.,5.,g);}
vec2 skin(vec3 p,vec3 n,float px){ // x how much of the light it keeps, y its own light
  float shell=uKind==2?floor(goldL(p)):0.,rim=max(rimAt,0.),h=.003; vec3 a=normalize(cross(n,vec3(.31,.83,.46))),b=cross(n,a),c,da,db; for(int k=0;k<3;k++){vec3 x=places(k==0?p:p+(k==1?a:b)*h,shell); if(k==0)c=x; else if(k==1)da=x-c; else db=x-c;}
  da-=floor(da+.5); db-=floor(db+.5); vec3 g=sqrt(da*da+db*db)/h; vec4 z=n4(p*2.3+uFarSeed),y=n4(p*7.+uFarSeed);
  // Few strong veins, swelling and dying away along their run; between them a net of cells, and in that a finer one near the eye.
  float run=smoothstep(.22,.72,z.r),swell=.35+1.3*smoothstep(.2,.8,y.r),near=exp(-rim*20.),lip=exp(-rim*75.),dist=length(p);
  float one=vein(c.x,g.x,.0085*swell,px)*(.15+.85*smoothstep(.30,.60,z.g)),two=vein(c.y,g.y,.0030,px)*smoothstep(.45,.75,z.b);
  vec3 w=p+.16*(y.xyz-.5)+.10*(z.xyz-.5); w=TURN*w*vec3(1.,.55,.8); float s1=uKind==1?3.6:uKind==3?7.:5.2; vec2 k1,k2=vec2(1.,0.); for(int k=0;k<(dist<5.?2:1);k++){vec2 x=cells(k==0?w*s1:w*s1*2.9+7.); if(k==0)k1=x; else k2=x;}
  float W1=max(.0052,.9*px),W2=max(.0024,.8*px),n1=(1.-smoothstep(W1*.4,W1*1.6,k1.x/s1))*min(1.,.0062/W1),n2=(1.-smoothstep(W2*.4,W2*1.6,k2.x/s1/2.9))*min(1.,.0030/W2)*smoothstep(5.,2.6,dist);
  float net=n1*(.25+.75*smoothstep(.35,.65,y.b))+.45*n2*smoothstep(.4,.7,z.a),pane=(.72+.28*smoothstep(0.,.16,k1.x))*(.78+.44*k1.y);
  float silk=.5+.5*sin(c.y*6.2832); silk=mix(.5,silk,smoothstep(4.,12.,1./max(g.y*px,1e-5))*(uKind==1?.15:.32));
  if(uKind==0)return vec2((.34+.40*near)*(.72+.42*silk)*mix(1.,pane,.9)+.3*one,(.90*one+.18*two+.34*net)*(.12+.70*run+.5*near)+.85*lip+.10*near);
  if(uKind==1)return vec2((.86+.12*silk)*mix(1.,pane,.18),(.75*one*smoothstep(.35,.6,z.b)+.55*net)*(.12+.88*run)+.9*lip);
  if(uKind==2)return vec2((.20+.62*near)*(.66+.46*silk)*mix(1.,pane,.8)+.25*one,(1.*one+.16*two+.36*net)*(.14+.70*run+.6*near)+.95*lip+.16*near);
  return vec2((.66+.4*silk)*mix(1.,pane,.35)+.15*one,(.55*one+.16*net+.2*two)*(.25+.75*run)+.55*lip);
}
// One loop for all that is asked along a ray, and one place in it that asks for the form: a card's compiler copies the whole form for each place, and that was most of
// what this shader cost to build. ask: 0 a step along the ray; 1 settling on what was met; 2 the light there; 3 and 4 the same two for a guide (uRays<0), which wants only the distance.
vec4 march(vec2 v){
  vec3 rd=normalize(faceRay(v));
  vec3 L=normalize(uSun*vec3(1.,.22,1.)+vec3(.12,0.,.05)),M=normalize(cross(L,vec3(.3,.1,1.))-.55*L); float t=1.9; float own=h3(vec3(v*uSize*4.+9000.,float(uFace))).x; if(uRays>0)t+=.03*own; // each ray takes steps of its own, or the steps show as rings
  float was=t,was2=t,f=0.,f1=-1.,f2=-1.,a=0.,b=0.,fa=0.,m=0.; int ask=uRays<0?3:0,i=0,k=0;
  float deep=0.,rimHere=0.,hemHere=0.,g=0.,shade=0.,far=.035,sky=0.,near=0.; const float h=.005; vec3 p=vec3(0.),n=vec3(0.),q=p; vec2 on=vec2(0.);
  for(int all=0;all<STEPS*22;all++){
    vec3 at=rd*t;
    if(ask==1){ if(k==15){a=was;b=t;} m=k<14?mix(a,b,(k&1)==0?.4:.6):.5*(a+b); at=rd*m; }
    else if(ask==2)at=k==0?p:k<4?p+h*vec3(k==1,k==2,k==3):k==4?p+L*.022:k==5?p+M*.03:k<12?q+L*far:k<14?q+M*(k==12?.05:.16):rd*(t+.035*float(k-13));
    else if(ask==4){m=.5*(a+b); at=rd*m;}
    float s=shape(at); bool on_=false; // on_: this step is done, go on along the ray
    if(ask==0){
      f=s; k=f<=0.&&f1>f&&f1>=f2&&f1>-.02?0:f>0.?15:21; a=was2; b=t; fa=0.; if(k<21)ask=1; else on_=true;
    }else if(ask==1){ // 0..14 the last two steps may straddle something thin: look for its middle. 15..20 settle exactly on the surface, or a sheet shades itself in specks
      if(k<14){if((k&1)==0)fa=s; else if(fa>s)b=m; else a=mix(a,b,.4);}
      else if(k==14){if(s>0.){was=was2;t=m;f=s;}else on_=true;}
      else if(s>0.)b=m; else a=m;
      if(on_)ask=0; else if(++k==21){t=b; p=rd*t; q=p; k=0; ask=2;}
    }else if(ask==2){
      if(k==0){f=s;deep=inner;rimHere=rimAt;hemHere=uKind==0?nightHem:0.;}
      else if(k<4){n[k-1]=f-s; if(k==3){n/=max(length(n),1e-6); if(dot(n,rd)>0.)n-=rd*dot(n,rd)*1.05; q=p+n*.016;}}
      else if(k==4)g=clamp((f-s)/.022*1.1+.12,0.,1.); else if(k==5)near=clamp((f-s)/.03+.5,0.,1.);
      else { float solid_=smoothstep(-.003,.012,s); if(k<12){shade+=solid_*(.35+.25*float(k-6));far*=1.75;} else if(k<14)sky+=solid_*(k==12?.9:1.1); else on[k-14]=s; }
      if(++k==(uKind==0?16:14))break;
    }else if(ask==3){ // met, or passed so close that its edge may reach here
      if(s>0.){a=was2;b=t;k=0;ask=4;} else if(f1>-.012&&s<f1)return vec4(was2);
      else { f1=s; was2=t; t+=clamp(-s*.8,.006+.003*t,.10); if(t>7.||++i==160)return vec4(min(t,7.)); }
    }else{ if(s>0.)b=m; else a=m; if(++k==6)return vec4(b); }
    if(on_){
      was2=was; was=t; f2=f1; f1=f; t+=(uKind==3?clamp(-f*.76,.003+.0016*t,1.6):clamp(-f*.8,(.004+.0035*t+.004*max(t-5.,0.))*mix(.5,1.,smoothstep(2.3,2.8,t)),.13+.03*max(t-5.,0.)))*(.75+.5*fract(own+.618*float(i)));
      if(t>(uKind==3?32.:10.5)||++i==STEPS)return vec4(0.);
    }
  }
  if(ask!=2)return vec4(0.);
  float lit=g*exp(-shade*1.5),fill=(.18+.82*exp(-sky))*(.45+.55*near);
  rimAt=rimHere; vec2 look=skin(p,n,t*2./uSize); float through_=exp(-max(rimHere,0.)*16.); // light sinks into what is thin
  float glow=look.y+(uKind==3?deep*.95:uKind==2?deep*.10:0.),dim=exp(-(t-1.9)*(uKind==0?.55:uKind==3?.055:.38));
  if(uKind==3)return vec4(dim*lit*look.x,dim*(fill*(.45+.55*look.x)+.22*through_+.35*deep),exp(-(t-1.9)*.035)*glow,exp(-max(t-3.,0.)*.052)); // the height is far deeper than the others
  // A ray that barely grazes the cut softens over its footprint. A ray that goes into the fold still picks up its bright rim.
  float solid=1.;
  if(uKind==0){
    float width=clamp(t*1.1/uSize,.0015,.009);
    if(hemHere<width){
      solid=mix(.5,1.,smoothstep(-.002,width,max(hemHere,max(on.x,on.y))));
      glow*=1.+.22*(1.-solid);
    }
  }
  return vec4(dim*lit*look.x,dim*(fill*(.45+.55*look.x)+.22*through_),exp(-(t-1.9)*.17-.16*max(t-3.8,0.))*glow,exp(-max(t-4.2,0.)*.20)*solid);
}
// The guide: xyz the way this spot slides over the sky for one unit of its medium's number, w a place along the form.
float slider(vec3 p){return uKind==0?nightRun(nightQ(p)):uKind==1?whiteG(p):uKind==2?goldL(p):p.y;}
uniform highp samplerCube uReach;
vec4 guide(vec2 v){
  vec3 rd=normalize(faceRay(v)); vec2 to; float at; bool miss=false;
  { // a wall slides as one piece: its distance is taken over a wide patch, or near and far would tear apart where they overlap
    vec3 a=normalize(cross(rd,vec3(.31,.83,.46))),b=cross(rd,a); at=0.; for(int i=0;i<24;i++){float k=float(i)+.5,x=k*2.39996,y=.17*sqrt(k/24.); at+=1./textureLod(uReach,rd+y*(cos(x)*a+sin(x)*b),0.).r;} at=24./at; }
  vec3 p=rd*at,go; float w;
    { float h=.01,s0; vec3 g; for(int k=0;k<4;k++){float x=slider(p+h*vec3(k==1,k==2,k==3)); if(k==0)s0=x; else g[k-1]=x;} g=(g-s0)/h; go=g/max(dot(g,g),uKind==1?3.:.5); if(uKind==1)go=-go;
    if(miss)go*=0.; w=uKind==0?s0:uKind==1?at:uKind==2?s0/4.:rd.y*2.2+.35*sin(rd.x*3.1+rd.z*2.3); }
  go-=rd*dot(go,rd); return vec4(go/at,w);
}
void main(){ // several rays for each point of the picture, so that every edge is clean
  if(uRays==0){gl_FragColor=guide(v);return;}
  float px=2./uSize; vec4 sum=vec4(0.);
  for(int i=0;i<abs(uRays);i++)sum+=march(v+(uRays<2?vec2(0.):px*(i==0?vec2(.25):vec2(-.25))))/float(abs(uRays)); // one call: the card's compiler copies the whole march for each
  if(uRays<0){gl_FragColor=sum;return;}
  gl_FragColor=vec4(sqrt(clamp(sum.rgb,0.,1.)),sum.a);
}`

const farGLSL = /* glsl */`
uniform mediump vec3 uFarStroke; uniform highp vec4 uFarLamp; uniform samplerCube uFar0,uFar1,uFar2,uFar3; uniform highp samplerCube uGuide0,uGuide1,uGuide2,uGuide3; uniform mediump vec4 uFarReady,uFarSong,uGuideLight,uFarMipOffset; uniform mediump float uFarBurst,uFarLow[LAGS],uFarBeat[BEATS];
mediump float beatPast(float late){late=clamp(late/.1+2.5,0.,float(BEATS)-1.01); int i=int(late); return mix(uFarBeat[i],uFarBeat[i+1],fract(late));}
mediump float lowPast(float late){late=clamp(late/.4,0.,float(LAGS)-1.01); int i=int(late); return mix(uFarLow[i],uFarLow[i+1],smoothstep(0.,1.,fract(late)));}
// Read softly, between its points, or its small squares show at every edge.
vec4 guideAt(samplerCube G,vec3 v,float ready){
#if FAR_QUICK_OPEN
  if(ready<=0.)return vec4(0.);
#else
  ready=1.;
#endif
  vec3 a=normalize(cross(v,vec3(.31,.83,.46))),b=cross(v,a); a*=GUIDE;b*=GUIDE;
  return .25*(textureLod(G,v+a+.4*b,0.)+textureLod(G,v-.4*a+b,0.)+textureLod(G,v-a-.4*b,0.)+textureLod(G,v+.4*a-b,0.))*ready;
}
// The soft lookups cover the same angle in the rough picture and the full one.
mediump float farMip(mediump float mip,int kind){
#if FAR_QUICK_OPEN
  if(uFarMipOffset[kind]>0.)return max(1.,mip-uFarMipOffset[kind]);
#endif
  return mip;
}
mediump vec4 soft(samplerCube F,vec3 v,float mip){vec3 a=normalize(cross(v,vec3(.31,.83,.46)))*.012,b=cross(normalize(v),a); return .25*(textureLod(F,v+a+.4*b,mip)+textureLod(F,v-.4*a+b,mip)+textureLod(F,v-a-.4*b,mip)+textureLod(F,v+.4*a-b,mip));}
mediump vec4 formsAt(samplerCube F,vec3 v,vec3 dx,vec3 dy,int kind){
#if FAR_QUICK_OPEN
  // The rough rays used to be softened by the copy to the full cube. While reading them directly, start one mip softer.
  if(uFarMipOffset[kind]>0.)return textureLod(F,v,1.);
#endif
#if !FAR_FINE
  // The night cuts need a wider footprint on a phone. The cube projects the same derivatives against a shorter ray.
  if(kind==0)return textureGrad(F,v/2.25,dx,dy);
#endif
  return textureGrad(F,v,dx,dy);
}
vec3 follow(vec3 v,vec3 go,float by){go*=by; return normalize(v-go*(.22/(.22+length(go))));}
// The far is lit by the medium its view ray ends up in, so the painting changes hands smoothly as the camera passes a plane.
int farSide=0; mediump float farOver=0.; mediump vec4 farMix;
mediump vec3 far_(int row){return rowOf(row,farMix);}
void farAim(vec3 rd){farSide=sideOf(cameraPosition); farOver=beyondPlane(farSide,rd); farMix=frontOf(farSide,rd); if(farOver>0.)farMix=mix(farMix,frontOf(1-farSide,rd),farOver);}
// Tiny lights at a true distance: the shell of view slides through a fixed field, so nearer ones pass sooner, for ever.
const mat3 TILT=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);
mediump vec3 lights(vec3 rd,float S,float reach,mediump float pix,mediump float amount,float day){
  rd=TILT*rd; vec3 o=TILT*cameraPosition*(S/reach)+uFarSeed,p=rd*S+o,i=floor(p),r=h3(i);
  mediump float drift=n3(p*4./S+7.)*.55+n3(p*11./S)*.30+n3(p*29./S+2.)*.15; drift=smoothstep(.50,.80,drift);
  if(r.x>amount*(.012+1.5*drift*drift))return vec3(0.);      // crowded in the drifts, almost none between
  vec3 q=i+.1+.8*h3(i+19.)-o; float L=length(q),near=smoothstep(.48,.25,abs(L-S)); if(near<=0.)return vec3(0.);
  float big=pow(r.y,40.),w=max(pix*S*.95,.014+.075*big),e=length(cross(rd,q))/w;
  mediump float beat=.75+.25*sin(uTime*(.25+.5*r.z)+r.y*40.);
  mediump vec3 tint=r.z<.66?vec3(.50,.78,1.25):r.z<.9?vec3(1.25,.84,.50):vec3(1.2,.42,.62);
  return mix(vec3(.45,.65,1.2),tint,.25+.75*day)*((exp(-e*e*1.6)+.10*big*exp(-e*.7))*(.035+.5*pow(r.y,9.)+4.5*big)*near*beat);
}

// The living star. Its filaments sway like an anemone's.
mediump vec3 farLight(vec3 rd,float day){
  mediump float c=dot(rd,uSun); if(c<.5)return vec3(0.);
  vec3 s=normalize(cross(uSun,vec3(0.,0.,1.))),u=cross(s,uSun); vec2 q=vec2(dot(rd,s),dot(rd,u)); float r=length(q); vec2 dir=q/max(r,1e-4);
  float sway=.5*sin(r*9.-uTime*.18),cs=cos(sway),sn=sin(sway); dir=mat2(cs,-sn,sn,cs)*dir;
  float f=n3(vec3(dir*6.,r*3.-uTime*.05)),g=n3(vec3(dir*17.,r*7.-uTime*.09+4.));
  float R=.040*(1.+.05*uLow),body=exp(-r*r/(R*R)*1.1),arm=pow(f,3.)*(.35+.9*g)*exp(-r*8.)*smoothstep(.95,.35,r);
  mediump vec3 warm=mix(far_(M_moon)*1.15,far_(M_sun)*vec3(.62,.52,.36),day),edge=mix(far_(M_moon)*vec3(.5,.7,1.1),far_(M_beam)*vec3(.35,.48,.62),day);
  return warm*(body*(2.2+1.6*day)+arm*1.5+exp(-r*20.)*.6)+edge*arm*.9;
}


mediump vec3 seaFar(vec3 rd){
  farAim(rd); mediump float day=smoothstep(0.,.85,uLife),pix=length(fwidth(rd))*.75; mediump vec3 water=seaScatter(rd),how=far_(M_far); mediump float pale=how.z,toward=dot(rd,uSun),flank=0.;
  // No sun burns in a white world. Its light falls in from the side of the picture that lies toward the star, wherever the lens points, and the other side rests in deep blue and plum.
  if(pale>.002){vec3 back=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z),across=uSun-back*dot(back,uSun); flank=smoothstep(-.35,.62,dot(rd,across)/max(length(across),.3)+.15*toward);}
  // Behind the lead the painting rests: less light on it, and a plain value set against the lead. In a pale medium that is a deeper blue.
  mediump float calm=exp(-pow(acos(clamp(dot(rd,normalize(uHeroPos-cameraPosition)),-1.,1.))/.36,2.));
  // The far slides a little as we travel, and breathes: a slow swell bends it, wider when the music swells.
  vec3 v=normalize(rd+cameraPosition/(1500.+length(cameraPosition))+.011*(1.+uFarSong.y)*sin(rd.yzx*3.1+uTime*vec3(.07,.05,.06))+vec3(.018*uFarStroke.x*sin(rd.y*5.+rd.z),.015*uFarStroke.y*sin(rd.x*5.-rd.z),0.)+.027*uFarStroke.z*vec3(sin(rd.y*3.),sin(rd.x*3.),sin(rd.z*3.)));
  vec3 dx=dFdx(v),dy=dFdy(v); mediump vec4 own=farMix*farMix; own*=own; own/=own.x+own.y+own.z+own.w; mediump vec4 m=vec4(0.),o; highp vec4 g; mediump float beam=0.,lamp=0.; mediump vec4 rings=vec4(0.); // where two media meet, one form gives way to the other
  // Light finds the far: it spreads from the star, and forms stand dark against it a moment before they are lit.
  mediump float from=acos(clamp(toward,-1.,1.))+.55*(n3(v*2.3+9.)-.5); mediump vec4 cover=smoothstep(-.15,.75,uFarReady*1.9-from),shine=smoothstep(.05,1.5,uFarReady*1.9-from); cover*=step(0.,uFarReady); shine*=cover;
#if FAR_QUICK_OPEN
  // There is already a shape in every direction while the light finds the crests.
  mediump vec4 dim=smoothstep(0.,.8,uFarReady); cover=max(cover,.28*dim); shine=max(shine,.22*dim);
#endif
#define FAR(k,F,LIT) if(own[k]*cover[k]>.004){o=vec4(vec3(shine[k]),cover[k])*formsAt(F,g.xyz,dx,dy,k); form[k]=o; if(shared){mediump vec4 l=soft(F,g.xyz,farMip(SOFT,k))+dither; own[k]*=exp(4.5*(l.r+.5*l.b+.5*o.a));} lift[k]=LIT; path[k]=g.w;} else own[k]*=1.;
  mediump float dither=(h3(vec3(floor(gl_FragCoord.xy),3.)).x-.5)*.005,spill=0.,inside=0.; bool shared=max(max(own.x,own.y),max(own.z,own.w))<.985; mediump mat4 form=mat4(0.); mediump vec4 lift=vec4(0.),path=vec4(0.);
  if(own.x>.01){g=guideAt(uGuide0,v,uGuideLight.x); mediump float w=g.w; g.xyz=follow(v,g.xyz,uFarSong.x*(.14+.34*sin(w*1.1+uFarSeed.x))+.07*sin(w*.8+uTime*.13)); FAR(0,uFar0,1.+(.18+.42*uFarSong.x)*sin(w*2.1-uTime*.42)) rings.x=.5*beatPast(.6*abs(w)+1.2*(1.+v.y));}
  if(own.y>.01){g=guideAt(uGuide1,v,uGuideLight.y); mediump float w=g.w; g.xyz=follow(v,g.xyz,.95*uFarSong.y+.08*sin(uTime*.17-w)); spill=1.-textureLod(uFar1,g.xyz,farMip(5.,1)).a; inside=1.-textureLod(uFar1,g.xyz,farMip(3.5,1)).a; FAR(1,uFar1,1.+.16*uFarSong.y*sin(w*2.-uTime*.5))
#if !FAR_FINE
  if(own.y*cover.y>.004){vec4 r=vec4(vec3(shine.y),cover.y)*textureLod(uFar1,g.xyz,farMip(RIM,1)); vec4 e=abs(o-r); r.b=o.b; form[1]=mix(o,r,smoothstep(.03,.14,max(max(e.x,e.y),e.w)));} // a rim of light shows the grid of a small painting: there, and only there, it is read soft. The veins stay fine
#endif
  }
  if(own.z>.01){g=guideAt(uGuide2,v,uGuideLight.z); mediump float w=g.w; g.xyz=follow(v,g.xyz,.16*sin(uTime*.12-w*2.)+.62*uFarSong.x); mediump float up=smoothstep(.12,-.12,w+1.05-2.3*uFarSong.x); lamp=up; rings.z=.55*beatPast(1.4*abs(w)+1.5*(1.+v.y)); FAR(2,uFar2,.82+.42*up)} // walls this wide would flash if they took it: only their veins do
  if(own.w>.01){g=guideAt(uGuide3,v,uGuideLight.w); mediump float past=lowPast(2.4+1.1*g.w); g.xyz=follow(v,g.xyz,.085*past-.015); rings.w=beatPast(1.15*(g.w+1.25)); FAR(3,uFar3,(.80+.80*past)*(1.+RING*rings.w))} // each beat climbs the towers, tier by tier
  // Where two media meet, whichever form is brighter there stands in front, so the border is made of whole crests and hems, not of blur.
  own/=max(max(own.x,own.y),max(own.z,own.w)); own=smoothstep(.42,1.,own); /* against the strongest, which stays 1 */ own/=own.x+own.y+own.z+own.w; m=form*own; beam=dot(lift,own); farMix=mix(farMix,own,m.a);
  m.rgb*=m.rgb; m*=how.x;
#if FAR_FINE
  g=n4(v*95.); mediump vec4 g2=n4(v*230.); m.r*=(.30+.75*m.r)*mix(.95+.07*g.r+.03*g2.g,1.,pale); // grain finer than the picture holds
#endif
  // Light crosses the far slowly, as cloud shadow crosses hills, and lifts a little with the low notes.
  mediump float sweep=.62+.38*sin(dot(v,vec3(2.3,-1.7,2.9))+1.4*sin(v.y*2.+uTime*.05)-uTime*.16); sweep*=1.+.55*uFarSong.z;
  mediump vec3 wall=far_(M_wall),crest=far_(M_crest),sun=mix(far_(M_moon)*2.1,far_(M_sun)*.95,day),fill=mix(far_(M_nightBright)*.55,far_(M_high)+far_(M_low),day);
  // A second hue lies over some of the folds, and the third waits in the depth: what stands far behind a hole turns to it.
  mediump vec3 heart=far_(M_heart); mediump float deepIn=smoothstep(.22,.66,1.-m.a)*(1.-farMix.w),other=smoothstep(.50,.68,n3(v*1.9+uFarSeed.zxy+3.))*(1.-pale);
  crest=mix(crest,heart*.75,max(.85*deepIn,.42*other)*(1.-pale)); wall=mix(wall,heart*.22,max(.8*deepIn,.55*other)*(1.-pale));
  // White is mother-of-pearl where the star meets it: cream, blush and lilac slide over it, and the song brings them out.
  float turn=dot(path,own)*1.6+dot(v,vec3(3.1,-2.3,2.7))+2.2*m.r+uTime*.05; mediump vec3 pearl=mix(mix(vec3(.83,.76,1.04),vec3(1.06,.79,.80),.5+.5*sin(turn)),vec3(1.05,.96,.80),smoothstep(.2,.9,sin(turn*1.7+1.)));
  crest*=mix(vec3(1.),pearl*.94,pale*min(1.,.62+.38*uFarSong.y+.3*uFarBurst));
  // Its shade is stained light, aqua on one flank and rose on the next, as white walls take the colour of what they face. Neutral shade is concrete.
  wall*=mix(vec3(1.),mix(vec3(.52,1.16,1.52),vec3(1.60,.70,1.16),smoothstep(-.5,.5,sin(dot(v,vec3(2.1,2.9,-1.7))+.8*sin(turn*.6)+uFarSeed.y)))*1.15,pale);
  // One great light stands in the white room. Whole halls turn toward it or away: cream and gold there, deep stained colour here, and beams cross between.
  mediump float faces=smoothstep(-.35,.75,toward+.55*(m.r-.45)+.22*sin(dot(v,vec3(2.7,1.9,-3.1))+uFarSeed.z)),shaft=smoothstep(.55,.95,.5+.5*sin(atan(dot(v,cross(uSun,normalize(vec3(.31,.83,.47)))),dot(v,normalize(vec3(.31,.83,.47))))*9.+1.5*n3(v*3.+uTime*.02)))*smoothstep(-.3,.8,toward);
  wall*=mix(vec3(1.),mix(vec3(.24,.19,.56),vec3(.82,.70,.74),faces),pale); crest*=mix(vec3(1.),mix(vec3(.42,.36,.70),vec3(1.22,1.08,.90),faces)*(1.+.55*shaft),pale);
  mediump vec3 lit=crest*sun*m.r*beam*mix(sweep,.75+.25*sweep,pale)*(1.-.70*calm),shade=wall*fill*m.g*mix(.16+.90*m.g,.46+.54*m.g,pale)*(.5+.5*beam);
  // Behind the white halls burns the light itself. Windows on its side blaze gold and pour over the wall round them; the others stand open on deep violet and blue.
  if(pale>.002){ // elsewhere there are no white halls to light
  mediump float burns=pale*smoothstep(-.12,.16,toward*.45+.9*(n3(v*1.7+uFarSeed.yzx)-.42))*smoothstep(.30,.70,flank),open=smoothstep(.15,.75,1.-m.a);
  water*=mix(vec3(1.),mix(vec3(.10,.16,.62),vec3(.34,.09,.52),.5+.5*sin(dot(v,vec3(1.9,-2.4,2.2))+uFarSeed.x)),pale*open*.9);
  mediump float fierce=burns*(.62+.30*day)*(.75+.40*uFarSong.y+.7*uFarBurst)*(1.-.75*calm); mediump vec3 blaze=mix(vec3(5.6,2.9,.62),vec3(11.,8.8,4.8),smoothstep(.40,.92,inside)*(.6+.4*n3(v*5.+uTime*.03)));
  water=mix(water,blaze*fierce,open*burns); mediump vec3 poured=vec3(3.6,1.75,.52)*fierce*pow(smoothstep(.02,.80,spill),1.7)*3.2; lit+=poured*wall*(.35+m.g+m.r)*m.a; }
  mediump vec3 c=water*(1.-m.a)+heart*(1.-pale)*(1.-m.a)*(.018+.13*smoothstep(.40,.75,n3(v*1.3+uFarSeed+uTime*.01)))*(.6+.4*day)+water*m.a*mix(.05,.12,pale)+shade+lit; // The seams: fine light of its own, that runs along the form, rises with the singing, and spreads outward from the star when the song comes back.
  mediump float woken=smoothstep(0.,.55,1.7*uFarBurst-.40*from),run=.62+.38*dot(sin(path*3.1-uTime*.55+from*2.),own); // each form its own wave: a blended place would race through many of them at a border
  mediump vec3 seam=far_(M_bright); seam=mix(seam,seam*seam/max(max(seam.r,max(seam.g,seam.b)),1e-3),.35); seam=mix(seam,heart,max(.7*deepIn+.35*other*(1.-deepIn),.9*farMix.w));
  seam=mix(crest*1.35+wall*.6,seam,smoothstep(.10,.55,m.b)); // the wide glow round a seam is the fold's own colour, only the thin core burns in the other
  seam+=vec3(.75,.80,.85)*m.r*smoothstep(.05,.4,m.b); // hotter where the star already lights the skin, or they would drown in it
  mediump float power=m.b*(run*(.56+.45*uFarSong.y+.50*lamp*own.z+1.15*woken)+2.6*dot(rings,own))*(1.-.62*calm); // a beat on its way through lights them from inside
  c+=seam*power*(1.-pale); c=mix(c,vec3(.92,.42,.20)*(.55+.45*day),clamp(m.b*(.50+.35*run)*(1.-.5*calm),0.,.85)*pale); // on white they are inlaid copper
  c*=mix(vec3(1.),mix(vec3(.60,.60,.66),vec3(.70,.78,.94),pale),calm*.8);
  // Behind a warm lead a warm medium steps back into its own shadow, plum, so the lead never swims on its own colour.
  mediump float behind=exp(-pow(acos(clamp(dot(rd,normalize(uHeroPos-cameraPosition)),-1.,1.))/.46,2.))*farMix.z; c=mix(c,dot(c,vec3(.30,.55,.15))*vec3(.62,.30,1.35),.82*behind);
  mediump vec3 st=lights(v,44.,1700.,pix,.75,day)+lights(v,15.,520.,pix,.16,day)*1.5;
#if FAR_FINE
  st+=lights(v,120.,5200.,pix,1.,day)*.75;
#endif
  st*=(1.-m.a)*how.x*(1.-.8*calm)*(1.-.6*smoothstep(.72,1.,.5+.5*toward)*day); mediump float most=max(st.r,max(st.g,st.b));
  c+=st*(1.-pale)-c*(1.-st/max(most,1e-4)*.8)*min(most,1.)*pale*.6; // on white they are specks of colour
  c*=1.-.34*uFarSong.w*mix(1.,.35,pale);
  // A white world has no dark to rest in, so its far dissolves into its own light, and what is near and alive stands clear of it.
  if(pale>.002){mediump vec3 mist=seaScatter(rd),eye=vec3(.3,.5,.2),shade=mix(vec3(.15,.21,.56),vec3(.34,.13,.47),.5+.5*sin(uFarSeed.x*2.3+1.4*v.y)); c=mix(c,mist*shade*(.08+1.15*min(dot(c,eye)/(dot(mist,eye)+.01),1.6)),.85*(1.-.7*smoothstep(.45,1.,flank))*(1.-.8*smoothstep(.05,.9,c.r-c.b))*pale); // what glows warm goes on glowing
  // The light follows the painting, or it lies over it as grey haze: strong where a form is bright, weak in its hollows, and rose before it is gold.
  mediump float form_=min(dot(c,eye)/(dot(mist*shade,eye)+.01),1.5); mediump vec3 dusk=mix(vec3(.26,.30,.84),vec3(.54,.22,.68),.5+.5*sin(uFarSeed.y*2.1+1.7*v.x));
  c*=mix(vec3(1.),mix(dusk,vec3(1.18,1.08,.98),smoothstep(0.,.85,flank)),pale);
  c+=mix(vec3(1.25,.48,.52),vec3(1.40,.98,.50),smoothstep(.55,1.,flank))*(.45*pow(flank,4.)*(.15+1.25*form_)*(1.-.8*calm)*pale);}
  // The burning body is the one light of the picture. While it is in sight, what lies away from it goes dark, and its own side glows wide.
  mediump float facing=dot(rd,normalize(uFarLamp.xyz-cameraPosition)),lamp_=uFarLamp.w*(1.-pale); c*=1.-.80*lamp_*(1.-smoothstep(.10,.90,facing)); c+=far_(M_bright)*lamp_*(.20*pow(max(facing,0.),22.)+.04*pow(max(facing,0.),5.));
  return c+farLight(rd,day)*mix(1.,.16,pale);
}
`
