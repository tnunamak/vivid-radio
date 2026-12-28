// WHAT STANDS IN A DOOR: one flat picture of a game, as if far behind the opening (door.js carries the lens there, doors.js brings the picture).
// It is a thing of the sea like any other. It stands in the opening, under the same water and the same light, and whatever swims in front of it
// hides it. From behind there is only the empty frame. The sea is drawn once.
//
// Nothing of it may hold up a picture of the sea: its shader waits in the sea's own queue until a door is due, and the picture goes to the card
// alone, when that picture of the sea has nothing else to send.
import * as THREE from "/vendor/three-160.module.js"
import {gateGLSL} from "./portal-gate.js"

const REACH = 1.35 // how far the outline goes out at most, in radii (portal-gate.js, rimAt)
const VERT = "varying vec2 q; varying vec3 vP; varying vec4 at; void main(){q=position.xy*uGateR*" + REACH + "; vP=(modelMatrix*vec4(position,1.)).xyz; at=projectionMatrix*viewMatrix*vec4(vP,1.); gl_Position=at;}"
const FRAG = /* glsl */`
varying vec2 q; varying vec3 vP; varying vec4 at; uniform sampler2D uStill; uniform vec4 uLay;
void main(){
  vec2 o=vec2(q.x/max(uGateOpen,.004),q.y); float deep=rimAt(atan(o.y,o.x))-length(o); if(deep<0.)discard;
  vec2 f=vec2(.5,.5)+vec2(.5,-.5)*at.xy/at.w; vec3 c=texture2D(uStill,uLay.xy+f*uLay.zw).rgb; c*=c;
  c*=mix(.25,1.,smoothstep(0.,uGateR*.3,deep)); // the lip throws its shade on what lies behind it
  vec3 d=vP-cameraPosition; float L=length(d); gl_FragColor=vec4(through(0,c,d/L,L*.8),1.);
}`

export function createStill(ctx) {
  const {renderer, water, pace} = ctx, picture = new THREE.Texture(), lay = new THREE.Vector4(0, 0, 1, 1)
  picture.flipY = false; picture.minFilter = THREE.LinearMipmapLinearFilter; picture.anisotropy = 1
  const uniforms = {...water.uniforms, uRim: {value: new THREE.Vector4()}, uGateR: {value: 1}, uGateOpen: {value: 0}, uStill: {value: picture}, uLay: {value: lay}}
  const object = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({uniforms, vertexShader: gateGLSL + VERT, fragmentShader: water.glsl + gateGLSL + FRAG}))
  object.visible = false; object.userData.shadow = false; object.renderOrder = -56
  let due = false, held = null; const axes = new THREE.Matrix4()
  ctx.prepare?.(object, () => due ? 4 : Infinity)
  return {
    object,
    /** Could it be seen now without a stop? Whoever asks has it made ready. */
    ready(still) { due = true; return !!still && held === still && !!object.layers.mask && !!renderer.properties.get(object.material).currentProgram?.isReady() },
    draw({still, view}, hall) {
      if (held && !still) { picture.dispose(); held = picture.image = null }
      if (still && still !== held && !pace.uploaded) { // it takes this picture's whole room, so that nothing else goes with it
        pace.claimUpload(pace.uploadBytes, 1); picture.dispose(); picture.image = held = still; picture.needsUpdate = true; renderer.initTexture(picture)
      }
      const gate = hall?.gate; object.visible = !!gate && hall.state !== "away" && !!hall.door && gate.open > .004 && !!view && view.still === held; if (!object.visible) return
      for (const name of ["uRim", "uGateR", "uGateOpen"]) uniforms[name].value = gate.uniforms[name].value
      object.position.copy(gate.at); object.quaternion.setFromRotationMatrix(axes.makeBasis(gate.X, gate.Y, gate.N)); object.scale.setScalar(gate.R * REACH); lay.set(...view.lay)
    },
    dispose() { picture.dispose(); object.geometry.dispose(); object.material.dispose() },
  }
}
