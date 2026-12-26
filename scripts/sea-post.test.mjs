import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"
import * as THREE from "three"
import {WebGLUtils} from "three/src/renderers/webgl/WebGLUtils.js"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createPost} = await import("../public/sea/post.js"); hooks.deregister()

function picture({name = "phone", colour = true, samples = [4, 2], door = false} = {}) {
  const gl = {
    RGB: 6407, RGBA: 6408, HALF_FLOAT: 5131, UNSIGNED_INT_10F_11F_11F_REV: 35899, R11F_G11F_B10F: 35898,
    RENDERBUFFER: 36161, SAMPLES: 32937,
    getInternalformatParameter(target, format, ask) {
      assert.deepEqual([target, format, ask], [gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES])
      return new Int32Array(samples)
    },
  }
  const targets = [], renderer = {getContext: () => gl, extensions: {has: key => key === "EXT_color_buffer_float" && colour}, setRenderTarget(t) { targets.push(t) }, render() {}}
  const post = createPost(renderer, 372, 678, {name, samples: 4, glowMips: 5}, door)
  return {gl, post, targets, convert: WebGLUtils(gl, renderer.extensions, {isWebGL2: true}).convert}
}

test("glow needs no alpha, but the page must still show through a door and the scene must keep all four samples", () => {
  for (const options of [{}, {door: true}, {samples: [2]}, {colour: false}, {name: "strong"}]) {
    const {gl, post, targets, convert} = picture(options)
    const glow = options.name !== "strong" && options.colour !== false, opaque = glow && !options.door && !options.samples
    function check({texture}, packed) {
      assert.equal(texture.internalFormat, packed ? "R11F_G11F_B10F" : null)
      assert.equal(convert(texture.format), packed ? gl.RGB : gl.RGBA)
      assert.equal(convert(texture.type), packed ? gl.UNSIGNED_INT_10F_11F_11F_REV : gl.HALF_FLOAT)
    }
    try {
      post.resize(377, 689); post.hole = !!options.door; post.draw(1)
      check(post.scene, opaque)
      assert.equal(post.scene.samples, 4)
      assert.ok(post.scene.depthBuffer && post.scene.depthTexture.isDepthTexture)
      assert.equal(post.last.uniforms.world.value, post.scene.texture)
      assert.equal(post.last.uniforms.uHole.value, +!!options.door)
      for (const t of targets.slice(0, -2)) { check(t, glow); assert.equal(t.depthBuffer, false) }
      assert.equal(targets.at(-1), null)
    } finally { post.dispose() }
  }
})
