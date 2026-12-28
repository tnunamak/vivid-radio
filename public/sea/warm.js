// A shader that stands is still not ready to be drawn with. The driver finishes it for the kind of picture it is first used in, and takes the
// thing's points into its memory: a gate that came into view held the page for more than a tenth of a second, and took two thousandths after.
// So each thing is drawn once before it is wanted: three of its corners, into a picture of four dots by four that is otherwise like the real one.
import * as THREE from "/vendor/three-160.module.js"

/** The text of a shader without our notes and empty lines. A browser keeps a built shader under its whole text, so one word in a note would make every phone build it again. */
export const bare = text => text.replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, " ").replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n")
/** Short names of the programs from number `had` on, made from their whole text, as the browser gets it: vertex, a zero, fragment. The same text has the same name in
 * every visit, so a stop on somebody's phone says which shader it was, and whether the browser could have kept it (scripts/sea-texts.mjs reads the names).
 * No name where the browser gives no answer: a record is never worth a picture. Ask right after the link. The browser answers from its own memory, but three.js gives the texts away at the first draw. */
export function namesOf(gl, programs, had) {
  try { return programs.slice(had).map(({vertexShader: v, fragmentShader: f}) => {
    const text = v && f && [v, f].map(s => gl.getShaderSource(s)); if (!text || text.some(t => typeof t !== "string")) return ""
    return nameOf(...text)
  }).filter(Boolean) } catch { return [] }
}
export function nameOf(vertex, fragment) { // FNV-1a
  const text = vertex + "\0" + fragment; let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, "0")
}

export function createWarm(renderer) {
  const small = new Map(), stage = new THREE.Scene(), done = new Set(); stage.matrixWorldAutoUpdate = false
  const like = target => { let t = small.get(target); if (!t) { t = target.clone(); t.setSize(4, 4); if (t.depthTexture) t.depthTexture.source = new THREE.Source({width: 4, height: 4}) /* a clone shares the memory of the real one */; small.set(target, t) } return t }
  const shader = (o, target) => { const p = renderer.properties.get(o.material).currentProgram; return p ? p.id + "/" + target.texture.id : "" }
  return {
    /** What its first picture would wait for: 2 its shader, which takes long, 1 only its points, 0 nothing. */
    cold(o, target) { const k = shader(o, target); return !k ? 0 : !done.has(k) ? 2 : done.has(o.geometry) ? 0 : 1 },
    /** Draws `o` once as `lens` would into `target`. The thing itself, and whether it shows, stay as they are. */
    draw(o, lens, target) {
      const g = o.geometry, {start, count} = g.drawRange, copies = g.instanceCount; if (!(g.attributes.position?.count > 2)) return
      const one = Object.create(o, {children: {value: []}, visible: {value: true}, frustumCulled: {value: false}, layers: {value: new THREE.Layers()}, onBeforeRender: {value() {}}, onAfterRender: {value() {}}})
      one.layers.mask = lens.layers.mask; stage.children = [one]; g.setDrawRange(0, 3); if (copies !== undefined) g.instanceCount = 1
      const before = renderer.getRenderTarget()
      try { renderer.setRenderTarget(like(target)); renderer.render(stage, lens); done.add(g).add(shader(o, target)) }
      finally { renderer.setRenderTarget(before); stage.children = []; g.setDrawRange(start, count); if (copies !== undefined) g.instanceCount = copies }
    },
    dispose() { for (const t of small.values()) t.dispose(); small.clear(); done.clear() },
  }
}
