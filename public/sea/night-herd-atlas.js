// The star atlas of the old globe: every animal of the herd is drawn once from the side, as a master would with a fine pen: its edge, its folds, a few hairs.
// The globe lays these drawings on its enamel, and because the joints come from the same pose, the stars and threads lie exactly on them.
import {KINDS} from "./night-herd-animals.js"
import {carried, createGlide, createWalk} from "./night-herd-walk.js"
import {built} from "./night-pieces.js"
// half: half the width of the field it is drawn in, about mid. turn: the swan is seen from above, with open wings
const SHEET = [
  {kind: "bear", mid: [.02, .62], half: 1.02}, {kind: "stag", mid: [.14, 1.02], half: 1.16}, {kind: "bull", mid: [.10, .70], half: 1.10},
  {kind: "horse", mid: [.08, .72], half: .98}, {kind: "swan", mid: [.10, 0], half: 1.72, turn: [Math.PI / 2, 0, .0]}]
const ACROSS = 3, DOWN = 2

export function* atlas(THREE, renderer, bodies, wings, stars, lines, wide) {
  const cell = Math.floor(wide / ACROSS), target = new THREE.WebGLRenderTarget(cell * ACROSS, cell * DOWN, {generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true}), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80), drawn = {}, pens = [], point = new THREE.Vector3(), value = value => ({value})
  const pen = (of, more) => { const m = new THREE.Mesh(of.geometry, new THREE.ShaderMaterial({uniforms: {...of.material.uniforms, uSeaFade: value(1), uShow: value(1), uSwell: value(1), uFar: value(0), ...more}, vertexShader: of.material.vertexShader, fragmentShader: of.material.fragmentShader, toneMapped: false, side: of.material.side, transparent: true, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})); m.frustumCulled = false; pens.push(m); return m }
  eye.position.z = 40; eye.updateMatrixWorld()
  for (let n = 0; n < SHEET.length; n++) {
    const {kind, mid, half, turn} = SHEET[n], walk = kind === "swan" ? createGlide() : createWalk(kind), page = new THREE.Scene(), x = n % ACROSS, y = Math.floor(n / ACROSS)
    if (kind === "swan") walk.pose(0, 0, .5); else walk.pose(.30, 1, 0, 0)
    const body = pen(bodies[kind], {uBone: value(walk.bones), uSkin: value(4)}); page.add(body); if (turn) { body.rotation.set(...turn); const w = pen(wings, {uOpen: value(1), uFlap: value(0), uStream: value(0)}); w.rotation.set(...turn); page.add(w) } body.updateMatrixWorld()
    eye.left = mid[0] - half; eye.right = mid[0] + half; eye.top = mid[1] + half; eye.bottom = mid[1] - half; eye.updateProjectionMatrix(); target.viewport.set(x * cell, y * cell, cell, cell); target.scissor.copy(target.viewport); target.scissorTest = true
    yield* built(renderer, page, eye, target); { const was = renderer.getRenderTarget(), clear = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(target); if (!n) { target.scissorTest = false; renderer.setRenderTarget(target); const c = new THREE.Color(), a = renderer.getClearAlpha(); renderer.getClearColor(c); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(c, a) } renderer.render(page, eye); renderer.setRenderTarget(was); renderer.autoClear = clear } yield "a page of the atlas"
    // its stars, in the same field from -1 to 1; only the side that we see
    const own = stars.filter(s => s.b.kind === kind && !s.b.like), near = own.filter(s => kind === "swan" || s.z >= 0), at = near.map(s => { carried(point, walk.bones, s.bone, s.x, s.y, s.z); point.applyMatrix4(body.matrixWorld); return [(point.x - mid[0]) / half, (point.y - mid[1]) / half] })
    drawn[kind] = {at, links: lines.filter(l => near.includes(l.a) && near.includes(l.b)).map(l => [near.indexOf(l.a), near.indexOf(l.b)]), uv: (a, b) => [(x + .5 + .5 * a) / ACROSS, (y + .5 + .5 * b) / DOWN]}
  }
  return {texture: target.texture, drawn, dispose() { for (const m of pens) m.material.dispose(); target.dispose() }}
}
