// A world that is a place in the sea. Nothing opens: it stands out there in the haze, seen by the same lens as all else, she swims to its gate and through it, and its own ground and sky close
// round her. Afterwards they open again, and it is left standing where she came out of it, with its light on.
//
// A world offers it with `place`:
//   gate             [x, y, z] in its own metres: the middle of its gate, which faces +z. One of its metres is one of ours
//   box              [x0, y0, z0, x1, y1, z1]: what of it is seen from outside
//   glow             how much of the light over its gate it wants from far off: 1 when nothing is said, 0 none. It is gone 40 m before the gate
//   stay             set here: after its great moment it holds its last picture, and does not go back to its first
//   still            seconds for which its picture may be kept while it is further off than 45 m (night-hold.js): .1 when nothing is said, less for a place in which something moves fast, 0 for never
//   see(eye, own, open, she)  the eye it is drawn with now. own: 1 as the world itself wants it, 0 as the sea's lens stands. open: 0 only its walls, 1 its ground and its sky too. she: where the jellyfish is in the world, by the sea's measure. Called before and after each picture
// This file knows where the two stand to each other, and lays the picture of the one over the other.
import {AIR_IN} from "./water.js"
import {HOLD_PLACES} from "./night-hold.js"
export const STOP = 12, WIDEN = 36, IN = 4.5, OUT = 7 // metres from the gate to the lens where she is in, and where its ground and sky begin to grow; seconds from the sea's lens to the world's own, and back

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** How much of it the haze leaves, at so many metres. */
const DIM = .3 // of that is left where it stands furthest off: first it is hardly more than a darker shape, and its lights come through one after the other
export const clear = d => (.34 + .66 * smooth(150, 38, d)) * (1 - (1 - DIM) * smooth(135, 195, d))

export function createPlace(THREE, water = null) {
  const V = () => new THREE.Vector3(), u = {uPicture: {value: null}, uHeld: {value: 0}, uPastPicture: {value: null}, uHoldNow: {value: new THREE.Matrix3()}, uHoldPast: {value: new THREE.Matrix3()}, uRect: {value: new THREE.Vector4()}, uPastRect: {value: new THREE.Vector4()}, uTexel: {value: new THREE.Vector2()}, uMix: {value: 1}, uSize: {value: new THREE.Vector2(1, 1)}, uBox: {value: new THREE.Vector4(-1, -1, 1, 1)}, uClear: {value: 1}, uSolid: {value: 1}, uSide: {value: 0}, uAirMap: water?.uniforms.uAirMap ?? {value: null}, uGlow: {value: new THREE.Vector4(0, 0, 1, 0)}, uTint: {value: new THREE.Color()}, uDepth: {value: .5}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "uniform vec4 uBox; uniform float uDepth; varying vec3 vRay; void main(){ vec2 e=mix(uBox.xy,uBox.zw,position.xy*.5+.5); vRay=(vec4((e+vec2(projectionMatrix[2][0],projectionMatrix[2][1]))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.,0.)*viewMatrix).xyz; gl_Position=vec4(e,uDepth*2.-1.,1.); }",
    // What the water takes of its light the water gives back in its own colour (scatterOf in water.js). It is never see-through for being far: what stands behind it stays hidden.
    fragmentShader: HOLD_PLACES ? "#define AIR_IN "+AIR_IN+"\nuniform sampler2D uPicture,uPastPicture; uniform float uHeld,uMix; uniform highp mat3 uHoldNow,uHoldPast; uniform vec4 uRect,uPastRect; uniform vec2 uTexel; uniform highp sampler2D uAirMap; varying vec3 vRay; uniform float uSolid,uSide; uniform vec2 uSize; uniform float uClear; uniform vec4 uGlow; uniform vec3 uTint; vec4 sampleHeld(sampler2D pic,highp mat3 warp,vec4 rect,vec2 v,out bool ok){ highp vec3 p=warp*vec3(v*2.-1.,1.); if(p.z<=1e-7){ok=false;return vec4(0.);} vec2 uv=p.xy/p.z*.5+.5; ok=all(greaterThanEqual(uv,rect.xy))&&all(lessThanEqual(uv,rect.zw)); if(!ok)return vec4(0.); return texture2D(pic,clamp(uv,rect.xy+uTexel*.5,rect.zw-uTexel*.5)); } void main(){ vec2 v=gl_FragCoord.xy/uSize; vec4 c; if(uHeld<.5)c=texture2D(uPicture,v); else {bool ok,was; c=sampleHeld(uPicture,uHoldNow,uRect,v,ok); if(uMix<1.){vec4 old=sampleHeld(uPastPicture,uHoldPast,uPastRect,v,was);if(was&&ok)c=mix(old,c,uMix);} } vec3 a=vRay/(abs(vRay.x)+abs(vRay.y)+abs(vRay.z)); vec2 e=a.y>=0.?a.xz:(1.-abs(a.zx))*vec2(a.x<0.?-1.:1.,a.z<0.?-1.:1.); c=vec4(c.rgb*uClear+textureLod(uAirMap,vec2((e.x*AIR_IN+.5+uSide)*.5,e.y*AIR_IN+.5),0.).rgb*c.a*(uSolid-uClear),c.a*uSolid); vec2 g=(v*2.-1.-uGlow.xy)*vec2(uSize.x/uSize.y,1.)/uGlow.z; float r=dot(g,g); c.rgb+=uTint*uGlow.w*(.34*exp(-r*3.)+.55*exp(-sqrt(r+.02)*2.6)); if(c.a+c.r+c.g+c.b<.003)discard; gl_FragColor=c; }" : "#define AIR_IN "+AIR_IN+"\nuniform sampler2D uPicture; uniform highp sampler2D uAirMap; varying vec3 vRay; uniform float uSolid,uSide; uniform vec2 uSize; uniform float uClear; uniform vec4 uGlow; uniform vec3 uTint; void main(){ vec2 v=gl_FragCoord.xy/uSize; vec4 c=texture2D(uPicture,v); vec3 a=vRay/(abs(vRay.x)+abs(vRay.y)+abs(vRay.z)); vec2 e=a.y>=0.?a.xz:(1.-abs(a.zx))*vec2(a.x<0.?-1.:1.,a.z<0.?-1.:1.); c=vec4(c.rgb*uClear+textureLod(uAirMap,vec2((e.x*AIR_IN+.5+uSide)*.5,e.y*AIR_IN+.5),0.).rgb*c.a*(uSolid-uClear),c.a*uSolid); vec2 g=(v*2.-1.-uGlow.xy)*vec2(uSize.x/uSize.y,1.)/uGlow.z; float r=dot(g,g); c.rgb+=uTint*uGlow.w*(.34*exp(-r*3.)+.55*exp(-sqrt(r+.02)*2.6)); if(c.a+c.r+c.g+c.b<.003)discard; gl_FragColor=c; }"}))
  sheet.renderOrder = -31; sheet.frustumCulled = sheet.visible = false; sheet.userData.shadow = false
  // Where its picture hides whatever is behind it, and nowhere else: unseen, nearer than everything. What is drawn after it is not painted there (rise() in night-stage.js). Only a dot that covers by 1 exactly is marked. A little less lets a trace of sky through, a little more takes one away, and at a few dots the last smoothing of the edges makes a visible step of it. And what is far below black the sheet itself leaves out (its last line but one).
  const mask = new THREE.Mesh(sheet.geometry, new THREE.ShaderMaterial({uniforms: u, colorWrite: false, depthFunc: THREE.AlwaysDepth,
    vertexShader: "uniform vec4 uBox; void main(){ gl_Position=vec4(mix(uBox.xy,uBox.zw,position.xy*.5+.5),-1.,1.); }",
    fragmentShader: "uniform sampler2D uPicture; uniform vec2 uSize; uniform float uSolid; void main(){ vec4 c=texture2D(uPicture,gl_FragCoord.xy/uSize); if(!(c.a*uSolid==1.&&c.a+c.r+c.g+c.b>=.003))discard; gl_FragColor=vec4(0.); }"}))
  mask.frustumCulled = false
  const corner = Array.from({length: 8}, V), gate = V(), at = V(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), up = V().set(0, 1, 0), a = V(), b = V(), q = new THREE.Quaternion(), own = {p: V(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), i: new THREE.Matrix4(), w: new THREE.Matrix4()}
  const now = V(), last = V(), speed = V(), from = V(), dash = V(); let known = false
  const face = yaw => { turn.setFromAxisAngle(up, yaw); back.copy(turn).invert() }, yawOf = d => Math.atan2(-d.x, -d.z)
  const over = camera => now.copy(camera.position).sub(at).applyQuaternion(back).add(gate) // where the sea's lens stands in the world
  let l=9,r=-9,d=9,h=-9, lens = null; const take=v=>{a.copy(v).applyMatrix4(lens.projectionMatrix);l=Math.min(l,a.x);r=Math.max(r,a.x);d=Math.min(d,a.y);h=Math.max(h,a.y)}
  const she = V(), place = {
    /** Where something of the sea stands in the world. The same vector each time. */
    where(p) { return she.copy(p).sub(at).applyQuaternion(back).add(gate) },
    sheet, mask, u, at, box: [0, 0, 0, 1, 1, 1],
    /** It stands at `to`, and its gate looks to where she comes from. */
    stand(world, to, along) { gate.set(...world.gate); place.box = world.box; at.copy(to); face(yawOf(along)); known = false },
    /** The lens of this step, so that it is known how fast it goes. */
    step(camera, dt) { over(camera); if (known) speed.lerp(a.subVectors(now, last).divideScalar(dt), .2); else speed.set(0, 0, 0); last.copy(now); known = true },
    /** Through the gate: from here the sea's lens goes over into the world's own. */
    enter() { from.copy(last); dash.copy(speed) },
    /** Out again: the sea is laid round the world so that nothing in the picture moves. */
    leave(eye, camera) { camera.getWorldDirection(a); eye.getWorldDirection(b); face(yawOf(a) - yawOf(b)); at.copy(camera.position).sub(a.copy(eye.position).sub(gate).applyQuaternion(turn)); known = false },
    /** The world's eye, k: 0 where the sea's lens is .. 1 its own; t: seconds since she is in, or null. Returns what puts it back. */
    look(eye, camera, k, t = null) {
      own.p.copy(eye.position); own.q.copy(eye.quaternion); own.m.copy(eye.projectionMatrix); own.i.copy(eye.projectionMatrixInverse); own.w.copy(eye.matrixWorld)
      if (k < 1) {
        over(camera); q.copy(back).multiply(camera.quaternion)
        if (t === null) eye.position.lerpVectors(now, own.p, k)
        else for (const [c, T] of [["x", IN * .5], ["y", IN * .36], ["z", IN]]) { const s = clamp(t / T), s2 = s * s, s3 = s2 * s; eye.position[c] = from[c] * (2 * s3 - 3 * s2 + 1) + dash[c] * (s3 - 2 * s2 + s) * T + own.p[c] * (3 * s2 - 2 * s3) } // it comes in with the speed it has, and comes to rest at its own
        eye.quaternion.copy(q).slerp(own.q, k); for (const i of [0, 5, 8, 9]) eye.projectionMatrix.elements[i] += (camera.projectionMatrix.elements[i] - eye.projectionMatrix.elements[i]) * (1 - k)
        // From far off the depths of its walls and of what lies behind them would fall together, if sight began right at the glass
        if (t === null) { const m = eye.projectionMatrix.elements, far = eye.far, near = Math.max(eye.near, Math.min(3, (eye.position.distanceTo(gate) - 12) * .03)); m[10] = -(far + near) / (far - near); m[14] = -2 * far * near / (far - near) }
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
      }
      return () => { eye.position.copy(own.p); eye.quaternion.copy(own.q); eye.projectionMatrix.copy(own.m); eye.projectionMatrixInverse.copy(own.i); eye.updateMatrixWorld() }
    },
    /** What of the picture it takes up: [x0, y0, x1, y1] from -1 to 1, null if it is out of it. */
    corners(out) { const box=place.box; for(let i=0;i<8;i++)out[i].set(box[i&1?3:0],box[i&2?4:1],box[i&4?5:2]).sub(gate).applyQuaternion(turn).add(at); return out },
    bounds(camera, pad = .02, out = null, wide = 1) { // wide: how far beyond the picture's edge it still counts
      l=9;r=-9;d=9;h=-9;lens=camera
      place.corners(corner);for(let i=0;i<8;i++)corner[i].applyMatrix4(camera.matrixWorldInverse)
      for (let i = 0; i < 8; i++) { const c = corner[i], front = c.z < -.5; if (front) take(c); for (let bit=1;bit<=4;bit*=2) { const e = corner[i | bit]; if (!(i & bit) && front !== e.z < -.5) take(b.lerpVectors(c, e, (-.5 - c.z) / (e.z - c.z))) } } // an edge that goes on behind the lens is cut off where it passes it
      if (r < l) return null // all of it is behind
      l = clamp(l - pad, -wide, wide); r = clamp(r + pad, -wide, wide); d = clamp(d - pad, -wide, wide); h = clamp(h + pad, -wide, wide); if(!(r-l>.002&&h-d>.002))return null;out??=[0,0,0,0];out[0]=l;out[1]=d;out[2]=r;out[3]=h;return out
    },
    dispose() { sheet.geometry.dispose(); sheet.material.dispose(); mask.material.dispose() },
  }
  return place
}
