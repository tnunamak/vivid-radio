import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {registerHooks} from "node:module"
import test from "node:test"
import * as THREE from "three"
import {WebGLUtils} from "three/src/renderers/webgl/WebGLUtils.js"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createPost} = await import("../public/sea/post.js"); hooks.deregister()

function picture({name = "phone", colour = true, samples = [4, 2], width = 372} = {}) {
  const gl = {
    RGB: 6407, RGBA: 6408, UNSIGNED_INT_2_10_10_10_REV: 33640, HALF_FLOAT: 5131, UNSIGNED_INT_10F_11F_11F_REV: 35899, R11F_G11F_B10F: 35898,
    RENDERBUFFER: 36161, SAMPLES: 32937,
    getInternalformatParameter(target, format, ask) {
      assert.deepEqual([target, format, ask], [gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES])
      return new Int32Array(samples)
    },
  }
  const targets = [], renderer = {getContext: () => gl, extensions: {has: key => key === "EXT_color_buffer_float" && colour}, setRenderTarget(t) { targets.push(t) }, render() {}}
  const post = createPost(renderer, width, 678, {name, samples: 4, glowMips: 5})
  return {gl, post, targets, convert: WebGLUtils(gl, renderer.extensions, {isWebGL2: true}).convert}
}

test("neither the glow nor the scene needs alpha, and the scene must keep all four samples", () => {
  for (const options of [{}, {samples: [2]}, {colour: false}, {name: "strong"}]) {
    const {gl, post, targets, convert} = picture(options)
    const glow = options.name !== "strong" && options.colour !== false, opaque = glow && !options.samples
    function check({texture}, packed) {
      assert.equal(texture.internalFormat, packed ? "R11F_G11F_B10F" : null)
      assert.equal(convert(texture.format), packed ? gl.RGB : gl.RGBA)
      assert.equal(convert(texture.type), packed ? gl.UNSIGNED_INT_10F_11F_11F_REV : gl.HALF_FLOAT)
    }
    try {
      post.resize(377, 689); post.draw(1)
      check(post.scene, opaque)
      assert.equal(post.scene.samples, 4)
      assert.ok(post.scene.depthBuffer && post.scene.depthTexture.isDepthTexture)
      for (const t of targets.slice(0, -2)) if (t.width > 1) { check(t, glow); assert.equal(t.depthBuffer, false) }
      assert.equal(targets.at(-1), null)
    } finally { post.dispose() }
  }
})

test("the edge filter sees the full brightness of a drawing and returns to ordinary colour", () => {
  for (const name of ["phone", "strong"]) {
    const {gl, post, targets, convert} = picture({name}), phone = name === "phone"
    const ink = post.another({glsl: "", call: "c=vec3(1.8);", uniforms: {}})
    try {
      for (const drawing of [null, ink, null]) {
        post.drawing = drawing; post.draw(7)
        const {texture} = targets.at(-2)
        assert.equal(texture, post.last.uniforms.a.value)
        assert.equal(texture.internalFormat, phone ? "RGB10_A2" : null)
        assert.equal(convert(texture.type), phone ? gl.UNSIGNED_INT_2_10_10_10_REV : gl.HALF_FLOAT)
        assert.equal(post.last.uniforms.uRange.value, phone && drawing ? 2 : 1)
      }
      assert.equal(ink.fragmentShader.includes("c=vec3(1.8); c*=.5;"), phone)
      assert.equal(post.last.fragmentShader.includes("s.a=dot(s.rgb,"), phone, "two alpha bits cannot carry luminance")
    } finally { ink.dispose(); post.dispose() }
  }
})

test("five sizes of light feed both halos with one return pass on the phone", () => {
  for (const [options, sizes] of [[{}, [1, 2, 3, 4, 5, 3]], [{name: "strong"}, [1, 2, 3, 4, 5, 4, 3, 2, 1]], [{width: 140}, [1, 2, 3, 2, 1]]]) {
    const {post, targets} = picture(options), joined = sizes.length === 6
    try {
      post.resize(377, 689); post.draw(1)
      const glow = targets.slice(0, -2).filter(t => t.width > 1)
      assert.deepEqual(glow.map(t => [t.width, t.height]), sizes.map(i => [377 >> i, 689 >> i]))
      const finish = post.passes.at(-1).uniforms
      assert.equal(finish.tight.value, glow.at(joined ? 0 : -1).texture)
      assert.equal(finish.glow.value, glow.at(joined ? -1 : -2).texture)
      if (joined) {
        assert.equal(finish.quarter.value, glow[1].texture)
        assert.deepEqual(Object.values(post.passes[1].uniforms).map(u => u.value), glow.slice(2, 5).map(t => t.texture))
      }
    } finally { post.dispose() }
  }
})
test("the grading reads how far the lead stands out from the picture before, and a drawing in ink does not teach it", () => {
  const {post, targets} = picture(), {uStep, a, was} = post.gauge.uniforms, side = post.passes.at(-1).uniforms.side
  const camera = {fov: 50, aspect: .55, matrixWorldInverse: new THREE.Matrix4()}, lead = {x: 0, y: 0, z: -9}, look = t => post.look({near: .05, far: 220, lead, camera, frame: {t, lead}})
  try {
    look(1); post.draw(1); assert.ok(uStep.value < 0, "no picture has been shown yet")
    const first = targets.filter(t => t?.width === 1); assert.equal(first.length, 1); assert.equal(side.value, first[0].texture); assert.equal(a.value, targets.at(-2).texture, "it looks at the graded picture")
    look(1.02); post.draw(2); assert.equal(targets.filter(t => t?.width === 1).length, 1, "a pass costs a phone 0.15 ms, so not at every picture")
    look(1.04); post.draw(3); assert.ok(Math.abs(uStep.value - .04) < 1e-9, "and no time is lost"); assert.equal(was.value, first[0].texture); assert.notEqual(side.value, was.value, "never read and written at once")
    look(9); post.draw(6); assert.ok(uStep.value <= .1, "a long stop is no reason to jump")
    look(9.02); post.drawing = post.passes.at(-1); const seen = targets.filter(t => t?.width === 1).length; post.draw(9); assert.equal(targets.filter(t => t?.width === 1).length, seen, "ink teaches it nothing")
  } finally { post.dispose() }
})
test("the page shows the sea without a hole: whatever stands in an opening is a thing of the scene", () => {
  const made = readFileSync("public/sea/sea.js", "utf8").match(/new THREE\.WebGLRenderer\(\{[^}]*\}/g); assert.equal(made?.length, 1); assert.doesNotMatch(made[0], /alpha/)
})

test("the gauge skips ink and empty resized color without discarding owed time", () => {
  const {post, targets} = picture(), {uStep, was} = post.gauge.uniforms, side = post.passes.at(-1).uniforms.side
  const camera = {fov:50,aspect:.55,matrixWorldInverse:new THREE.Matrix4()}, lead={x:0,y:0,z:-9}
  const look=t=>post.look({near:.05,far:220,lead,camera,frame:{t,lead}})
  const measures=()=>targets.filter(t=>t?.width===1).length
  try {
    look(1); post.draw(1); assert.equal(measures(),1); const first=side.value; assert.ok(uStep.value<0)
    look(1.02); post.drawing=post.passes.at(-1); post.draw(2)
    look(1.04); post.drawing=null; post.draw(3); assert.equal(measures(),1,"prior ink must not be measured"); assert.equal(side.value,first)
    look(1.06); post.draw(6); assert.equal(measures(),2); assert.ok(Math.abs(uStep.value-.06)<1e-9); assert.equal(was.value,first)
    post.resize(377,689); const previous=side.value; look(1.08); post.draw(9); assert.equal(measures(),2,"newly allocated toned must not be measured"); assert.equal(side.value,previous)
    look(1.10); post.draw(12); assert.equal(measures(),3); assert.ok(Math.abs(uStep.value-.04)<1e-9)
  } finally {post.dispose()}
})
