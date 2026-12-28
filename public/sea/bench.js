// Small pictures that are made, blurred across and blurred down: contact shade and light shafts. The first two steps of all of
// them are painted side by side into two shared targets, so two of them change target four times, not six. A phone's card
// pays the processor for each change of target, about 0.15 ms, whatever is painted into it.
const VERT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"
// beside(i): the texel i places along the blur from this one, in this picture's own part of the shared target, its edge repeating.
const BESIDE = "uniform sampler2D a; uniform vec2 uFrom,uTo,uLast,uStep;\nvec4 beside(int i){return texelFetch(a,ivec2(uFrom)+clamp(ivec2(gl_FragCoord.xy)-ivec2(uTo)+ivec2(uStep)*i,ivec2(0),ivec2(uLast)),0);}\n"

/** A blur along one way, for a job of the bench: `body` is its GLSL, and reads with beside(i). */
export function blurPass(THREE, body) {
  const uniforms = {a: {value: null}, uFrom: {value: new THREE.Vector2()}, uTo: {value: new THREE.Vector2()}, uLast: {value: new THREE.Vector2()}, uStep: {value: new THREE.Vector2()}}
  return new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: BESIDE + body, uniforms, depthTest: false, depthWrite: false})
}

export function createBench(THREE, renderer) {
  const shared = () => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false})
  const made = shared(), across = shared(), jobs = new Map() // by the target a job ends in, so a picture that failed leaves no second job behind
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const paint = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(quad, cam) }
  const blur = (job, from, x, to, down) => {
    const u = job.blur.uniforms
    u.a.value = from.texture; u.uFrom.value.set(job.x, 0); u.uTo.value.set(x, 0); u.uStep.value.set(down ? 0 : 1, down ? 1 : 0); u.uLast.value.set(job.out.width - 1, job.out.height - 1)
    paint(job.blur, to)
  }
  return {
    /** For this picture. `make` paints the thing (its uAt, if it has one, is where its part begins), `blur` comes from blurPass,
     * `out` is where it ends, at the size it is made. `then` is called after it. */
    add(job) { jobs.set(job.out, job) },
    run() {
      if (!jobs.size) return
      let width = 0, height = 0
      for (const job of jobs.values()) { job.x = width; width += job.out.width; height = Math.max(height, job.out.height) }
      const clear = renderer.autoClear
      try {
        for (const target of [made, across]) {
          target.setSize(width, height); target.viewport.set(0, 0, width, height)
          renderer.setRenderTarget(target); renderer.clear(); renderer.autoClear = false // once, or each part would wipe the one before
          for (const job of jobs.values()) {
            target.viewport.set(job.x, 0, job.out.width, job.out.height)
            if (target === made) { job.make.uniforms.uAt?.value.set(job.x, 0); paint(job.make, made) }
            else blur(job, made, job.x, across, false)
          }
          renderer.autoClear = clear
        }
        for (const job of jobs.values()) { blur(job, across, 0, job.out, true); job.then?.() }
      } finally { renderer.autoClear = clear; jobs.clear() }
    },
    dispose() { made.dispose(); across.dispose(); quad.geometry.dispose() },
  }
}
