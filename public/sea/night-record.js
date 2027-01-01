// A ploughed field by moonlight, somebody small with a lamp, a round town far off: and the land is a record as large as the sky, and it plays.
import * as G from "./night-record-shaders.js"
export const about = {name: "record", says: "somebody with a lamp walks along a furrow by moonlight towards a small round town: the furrows close to circles, and the whole land is a record that turns under its arm"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k

export function* create({THREE, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .25, 1200), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uK: 0, uAspect: 1, uTall: height, uLamp: 1, uLit: 0, uBend: 0, uTurn: 0, uGold: 0, uTrail: 0, uPulse: 0, uPulseLight: 0, uSwing: 0, uLabel: 0, uDawn: 1, uFog: .012, uBuild: 0, uEye: V3(), uMoonTo: V3(0, 1, 0), uMoonAt: V3(), uLampAt: V3(), uTown: V3(), uHead: V3(70, 0, 40), uPivot: V3(), uGlowAt: new THREE.Vector2(0, 9), uTurned: new THREE.Vector2(1, 0), uBack: new THREE.Matrix4()}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, light = false, test = true) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: u, side: THREE.DoubleSide, transparent: light, depthTest: test, depthWrite: !light, ...(light ? {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor} : {})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); owned.push(geometry, material); kept.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2); add(quad, G.SKY_VERT, G.SKY_FRAG, 0); yield "the night"
  { const at = [], ix = [], rows = [[0, 0]]; for (let i = 1; i <= 30; i++) rows.push([i * 99.4 / 30, 0]); rows.push([100, -.25], [100.2, -1], [99.6, -2], [80, -2.2]); const N = 144
    for (const [r, y] of rows) for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2; at.push(Math.cos(a) * r, y, Math.sin(a) * r) }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j; ix.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); add(g, G.DISC_VERT, G.DISC_FRAG, 1); yield "the land" }

  let since = -1, home = 0, was = 0, low = 0, level = 0, turn = 0, rise = 0
  const lens = () => { eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -rise; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld(); u.uBack.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse); u.uAspect.value = eye.aspect; u.uTall.value = height; u.uEye.value.copy(eye.position) }
  return {scene, eye,
    step({dt, age, music: m}) {
      if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0 } was = m.release
      if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } }
      const stay = since < 0 ? 0 : 1 - soft(0, 1, home), k = since < 0 ? 0 : soft(-.1, 2.8, since) * stay, aspect = width / Math.max(1, height), broad = ease(.7, 1.6, aspect), late = since > 0 ? ease(2, 16, since) * stay : 0
      low += ((m.low ?? 0) - low) * Math.min(1, dt * 2.5); level += ((m.level ?? 0) - level) * Math.min(1, dt * .9)
      const D = 2.3 * Math.pow(128 / 2.3, k), w = (D - 2.3) / (128 - 2.3) // the height of the lens
      turn += dt * mix(.012, .11 + .03 * level, k); u.uTurned.value.set(Math.cos(turn), Math.sin(turn)); u.uTurn.value = turn
      u.uTime.value = age; u.uK.value = k; u.uLabel.value = ease(.2, .95, k); u.uFog.value = mix(.011, .0006, ease(0, .8, k)); u.uGlowAt.value.set(mix(0, -.50, w), mix(9, 6, k)); u.uDawn.value = mix(1, .8, k)
      u.uMoonAt.value.set(-.12, .17, -1).normalize(); u.uMoonTo.value.set(mix(-.45, -.55, k), mix(.42, .55, k), mix(-.8, -.75, k)).normalize()
      eye.fov = mix(50, 52, k); eye.aspect = aspect; rise = mix(0, 0, k)
      eye.position.set(mix(-58, 0, w), D, mix(12, 118, w)); eye.rotation.set(mix(-.20, -.64, ease(0, 1, k)), 0, 0); lens()
    },
    resize(w, h) { width = w; height = h; eye.aspect = w / Math.max(1, h); lens() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
