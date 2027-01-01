// The jellyfish belongs in a world: where she is there, what her light does to it, her shadow, and what may pass before her.
//
// She is drawn by the sea's lens over the world's picture. So a world cannot see her, and without this part it does not know that she is there. The stage says in every step where she stands in the
// picture, how large, and how she shines (frame.her). Only the world knows its own lens, so it turns that into a place of its own, after it has set its eye:
//
//   import {HER, createHer} from "./night-her.js"
//   const her = createHer(THREE, {tall: 1.2})     she is so many metres large, and stands where that gives the size she has in the picture. Or
//   const her = createHer(THREE, {by: V3()})      she stays as near to this place as her line of sight allows, and is as large as she then looks. It may be moved.
//   uniforms: {...own, ...her.u}                  and `HER` in the shader
//   step({her: h, dt, ...}) { ... eye is set ...; her.step(h, eye, dt) }
//
//   in GLSL    vec3  her(P, n)          her light on a place P with the normal n: the light that arrives, to be multiplied with the colour of the thing
//              float herShade(P, to)    1, and less where she stands between P and a far light in the direction `to` (of length 1)
//   in JS      her.at, her.radius       her middle and half her breadth, in the world's metres
//              her.pulse                0..1: her stroke, 1 when she is drawn in. her.here 0..1: how far she is in this world (on the way in and out she is half there)
//
// Before her: what is to pass between her and the lens goes into `front` of the world, an Object3D whose shaders put `uHerView*vec4(P,1.)` into gl_Position, with depthTest off.
// It is drawn with the sea, over her, with no picture of its own. Multiply it with her.front: that is 0 as she comes in and before she leaves.

/** As the stage gives it. Without a stage (a film of the world alone, a test) she hangs still where the lens of the stage keeps her. */
export const ALONE = Object.freeze({x: .16, y: -.38, size: .16, r: 1, g: .48, b: .30, power: .8, pulse: 0, here: 1, front: 1})
const REACH = 5 // so many times her own radius away, her light is a third of what it is close by
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

export const HER = /* glsl */`uniform highp vec4 uHerAt,uHerLight;
vec3 her(highp vec3 P,vec3 n){ highp vec3 d=uHerAt.xyz-P; highp float r=dot(d,d); float k=1./(1.+r*uHerLight.w); return uHerLight.rgb*max((dot(n,d)*inversesqrt(r+1e-4)+.08)/1.08,0.)*k*sqrt(k); }
float herShade(highp vec3 P,vec3 to){ highp vec3 d=uHerAt.xyz-P; highp float s=dot(d,to); float w=uHerAt.w; return 1.-.68*step(0.,s)*(1.-smoothstep(w*.35,w*1.45+1e-4,length(d-to*s))); }
`

export function createHer(THREE, {tall = 1.2, by = null, reach = REACH} = {}) {
  const V = () => new THREE.Vector3(), u = {uHerAt: {value: new THREE.Vector4(0, 0, 0, 0)}, uHerLight: {value: new THREE.Vector4(0, 0, 0, 1)}, uHerView: {value: new THREE.Matrix4()}}
  const from = V(), ray = V(), ahead = V(); let far = 0
  const her = {
    u, at: V(), radius: 1, pulse: 0, here: 1, front: 1, tall, by, reach,
    step(h, eye, dt = 1 / 60) {
      h ??= ALONE; eye.updateMatrixWorld(); from.setFromMatrixPosition(eye.matrixWorld)
      ray.set(h.x, h.y, .5).unproject(eye).sub(from).normalize(); eye.getWorldDirection(ahead)
      const slant = Math.max(.2, ray.dot(ahead)), tan = 1 / eye.projectionMatrix.elements[5] // of half the height of the picture
      const want = clamp(her.by ? ray.dot(ahead.subVectors(her.by, from)) : her.tall / 2 / (Math.max(.005, h.size) * tan * slant), eye.near * 3, eye.far * .6)
      // The distance goes over softly, however the lens or the place leaps
      far = far ? far * Math.exp(clamp(Math.log(want / far) * (1 - Math.exp(-dt * 7)), -dt * 1.8, dt * 1.8)) : want
      her.at.copy(from).addScaledVector(ray, far); her.radius = h.size * far * slant * tan; her.pulse = h.pulse; her.here = h.here; her.front = h.front
      const bright = h.power * h.here * (.85 + .5 * h.pulse)
      u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * h.here); u.uHerLight.value.set(h.r * bright, h.g * bright, h.b * bright, 1 / (her.radius * her.reach) ** 2)
      u.uHerView.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    },
  }
  return her
}
