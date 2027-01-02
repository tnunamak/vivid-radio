// How a world gives way to its own outside when she leaves it, over dark water and over bright. Two things that are both half there show each other through: two suns, a roof with the floor in it.
// So never two at once. The outside comes in over the room, which stays solid; when it stands, what is left of the room grows dark and goes, all of it as one picture, without an edge.
const clamp = x => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** gone: seconds since she leaves; late: seconds the outside waits. out: how much of the outside is there, room: how much of the room, light: what is left of the room's light. */
export const leaving = (gone, late = 0) => gone < 0 ? {out: 0, room: 1, light: 1} : {out: ease(.2 + late, 1.4 + late, gone), room: 1 - ease(1.4 + late, 3.0 + late, gone), light: 1 - .72 * ease(.9 + late, 2.3 + late, gone)}

const AFTER = 100 // the outside goes after everything of the room

/** outside: the things that come in over the room. solid: those of them that hide what is behind them. cleared: false when something stands both in the room and outside, and has to keep its depth; then `order` says where the room ends.
 *  The veil is small: a world can join it with another material of its own (night-join.js), then it is no shader more. like: that one. */
export function createLeave(THREE, scene, {outside = [], solid = outside, cleared = true, order = AFTER - 1, like = {}} = {}) {
  const light = new THREE.Color(1, 1, 1)
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "void main(){gl_FragColor=vec4(0.);}", side: like.side ?? THREE.FrontSide, toneMapped: like.toneMapped ?? false, transparent: cleared, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.ConstantColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ConstantAlphaFactor, blendColor: light, blendAlpha: 1}))
  veil.frustumCulled = veil.visible = false; veil.renderOrder = order; scene.add(veil)
  if (cleared) veil.onAfterRender = renderer => { renderer.state.buffers.depth.setMask(true); renderer.clearDepth() } // what comes now stands before all of the room
  const orders = outside.map(o => o.renderOrder), twins = []
  return {
    veil,
    /** Once, when nothing of the materials changes any more: of every solid thing its depth alone, so that while it comes in it does not show its own back. The same shaders. */
    ready() {
      for (const o of solid) {
        const depth = m => { const c = m.clone(); c.uniforms = m.uniforms; c.colorWrite = false; c.depthWrite = true; c.transparent = true; return c }, m = Array.isArray(o.material) ? o.material.map(depth) : depth(o.material)
        const twin = o.isInstancedMesh ? Object.assign(new THREE.InstancedMesh(o.geometry, m, 0), {count: o.count, instanceMatrix: o.instanceMatrix}) : new THREE.Mesh(o.geometry, m)
        twin.frustumCulled = twin.visible = false; twin.renderOrder = AFTER; o.add(twin); twins.push(twin)
      }
    },
    /** room, light: what is left of the room and of its light; out: how much of the outside is there. Only while the room goes or comes; else off(). */
    on(room, light_ = 1, out = 1) {
      veil.visible = true; light.setScalar(room * light_); veil.material.blendColor.copy(light); veil.material.blendAlpha = room
      outside.forEach((o, i) => { o.renderOrder = AFTER + 1 + orders[i]; for (const m of [o.material].flat()) m.transparent = true })
      for (const o of solid) for (const m of [o.material].flat()) m.depthWrite = true
      for (const t of twins) t.visible = out > .002 && out < .998
    },
    off() { if (!veil.visible) return; veil.visible = false; outside.forEach((o, i) => { o.renderOrder = orders[i] }); for (const t of twins) t.visible = false },
    dispose() { veil.geometry.dispose(); veil.material.dispose(); for (const t of twins) for (const m of [t.material].flat()) m.dispose() },
  }
}
