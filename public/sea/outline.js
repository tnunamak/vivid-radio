// A form that covers itself many times over is drawn twice: first only how near it is, then its colour. The card then colours each
// point of the picture once, for whatever stands in front, and not for everything behind it. The picture stays the same but for rounding at a few edges.
// Only for shaders that never discard, and whose vertex shader starts with FIRM, so that both drawings agree on every depth.
import * as THREE from "/vendor/three-160.module.js"

export const FIRM = "invariant gl_Position;\n"
const outlines = new WeakMap()
export function outline(mesh) {
  let m = outlines.get(mesh.material)
  if (!m) outlines.set(mesh.material, m = new THREE.ShaderMaterial({uniforms: mesh.material.uniforms, side: mesh.material.side, vertexShader: mesh.material.vertexShader, fragmentShader: "void main(){}", colorWrite: false}))
  const first = new THREE.Mesh(mesh.geometry, m); first.frustumCulled = false; first.renderOrder = mesh.renderOrder - 1; first.userData.shadow = false
  Object.defineProperty(first, "geometry", {get: () => mesh.geometry}) // also when the form is exchanged for a finer one
  mesh.add(first); return mesh // shown and hidden with it, and the same copies
}
