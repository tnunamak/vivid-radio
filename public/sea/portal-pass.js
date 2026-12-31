// Two worlds in one picture. The outside is drawn into its own target. The main picture then starts from one full-screen pass
// that decides for every pixel which world it shows, and at what depth, by asking whether its ray goes through the opening.
// The lead, the frame and the room's things are drawn over that as solids. Nothing of the opening is a mesh, so nothing can be
// cut by the lens as it goes through.
import {sizePicture} from "./gpu-upload.js"
import {gateGLSL} from "./portal-gate.js"
import {ROOMS, roomText} from "./portal-room.js"
import {whiteGLSL} from "./portal-white.js"

/** The opening's box on a picture of W by H dots as [x, y, wide, high], null for all of it, or false when none of it can be seen. */
export function openingBox(camera, gate, W, H, v) {
  let x0 = 1, x1 = -1, y0 = 1, y1 = -1, close = 0, behind = 0; const r = gate.R * 1.35
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2
    v.copy(gate.at).addScaledVector(gate.X, Math.cos(a) * r).addScaledVector(gate.Y, Math.sin(a) * r).applyMatrix4(camera.matrixWorldInverse); if (v.z > -.3) { close++; behind += v.z > 0; continue }
    v.applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
  }
  if (close) return behind < 20 && null
  x0 = Math.max(-1, x0); x1 = Math.min(1, x1); y0 = Math.max(-1, y0); y1 = Math.min(1, y1)
  return x1 > x0 && y1 > y0 && [Math.floor((x0 + 1) / 2 * W), Math.floor((y0 + 1) / 2 * H), Math.ceil((x1 - x0) / 2 * W) + 1, Math.ceil((y1 - y0) / 2 * H) + 1]
}

export function createPass(ctx, gate, own, object) {
  const {THREE, water, post, quality, camera} = ctx, u = water.uniforms
  // The same kind of picture as the main one. A driver builds every shader anew for another kind: ten at once stopped the picture for half a second as a portal opened.
  const {type, format, internalFormat} = post.scene.texture, target = new THREE.WebGLRenderTarget(post.scene.width, post.scene.height, {type, format, internalFormat, samples: post.scene.samples})
  target.depthTexture = new THREE.DepthTexture(post.scene.width, post.scene.height, THREE.UnsignedIntType); post.fit((w, h) => sizePicture(target, w, h))
  const mine = {uOut: {value: target.texture}, uOutDepth: {value: target.depthTexture}, uRay: {value: new THREE.Vector2()}, uEye: {value: new THREE.Matrix3()}, uCut: {value: new THREE.Vector4()}, uCutOn: {value: 0}, uLens: {value: new THREE.Vector2()}}
  const sheet = new THREE.PlaneGeometry(2, 2), quads = Object.fromEntries(Object.keys(ROOMS).map(as => [as, new THREE.Mesh(sheet, new THREE.ShaderMaterial({uniforms: {...u, ...gate.uniforms, ...own, ...mine}, depthFunc: THREE.AlwaysDepth,
    vertexShader: "varying vec2 q; void main(){q=position.xy; gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: water.glsl + gateGLSL + roomText(as) + whiteGLSL + /* glsl */`
varying vec2 q; uniform sampler2D uOut; uniform highp sampler2D uOutDepth; uniform vec2 uRay,uLens; uniform mat3 uEye; uniform vec4 uCut; uniform float uCutOn;
void main(){
  vec3 dir=vec3(q*uRay,-1.); float len=length(dir); vec3 rd=uEye*(dir/len); ivec2 px=ivec2(gl_FragCoord.xy); float L=gateHit(rd);
  vec3 c=texelFetch(uOut,px,0).rgb; float z=texelFetch(uOutDepth,px,0).r,n=z*2.-1.;
  float far=uLens.y,near=uLens.x,w=z>=1.?1e5:uCutOn>.5?uCut.w/min(n+1.-dot(uCut.xyz,dir),-1e-6):2.*far*near/(far+near-n*(far-near)); // metres ahead
  bool bare=uWorld>.5&&L<0.,past=uWorld<.5&&L>=0.&&w*len>L; vec3 open_=vec3(0.);
  if(bare||past)open_=uWhite>.5?whiteEndless(cameraPosition,rd,max(L,0.)):roomSky(rd); // asked for in one place: a phone copies the whole place behind for each
  if(bare){gl_FragColor=vec4(open_,1.); gl_FragDepth=1.; return;}
  if(past){c=toRoom(open_,rd,L); z=1.;}
  else if(uWorld>.5){c=roomSeen(c,rd,L); z=w>=far?1.:clamp(.5+.5*((far+near)/(far-near)-2.*far*near/((far-near)*w)),0.,1.);}
  gl_FragColor=vec4(c,1.); gl_FragDepth=z;
}`}))]))
  for (const q of Object.values(quads)) { q.frustumCulled = false; q.renderOrder = -99; q.userData.shadow = false; q.visible = false; object.add(q) }
  let quad = quads.exact
  const lens = new THREE.PerspectiveCamera(), cut = new THREE.Vector4(), plane = new THREE.Plane(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), ROW = u.uMedium.value.length / 2
  const singles = ["uDeep", "uMid", "uShallow", "uNightDeep", "uNightMid", "uNightShallow", "uSunColor", "uMoonColor", "uAbsorb", "uSunAbsorb"], mix = (a, b, k) => a + (b - a) * k
  // Which medium the plain colours speak for: k = 0 outside, 1 the room.
  const speak = k => {
    const M = u.uMedium.value
    singles.forEach((name, r) => { const a = M[r], b = M[r + ROW], t = u[name].value, x = mix(a.x, b.x, k), y = mix(a.y, b.y, k), z = mix(a.z, b.z, k); t.isColor ? t.setRGB(x, y, z) : t.set(x, y, z) })
    u.uHaze.value = mix(M[13].x, M[13 + ROW].x, k); u.uPale.value = mix(M[14].z, M[14 + ROW].z, k)
  }
  let scene = null, hook = null, busy = false, put = []
  const pass = {
    picture: target, // temple.js draws into it as well, at other times
    plan: {on: false, look: true, cross: 0, plane: false}, // set before each picture by portal.js
    of: as => quads[as],
    room(as) { quad.visible = false; quad = quads[as] },
    attach() {
      if (scene || !object.parent) return
      scene = object.parent; hook = scene.onBeforeRender; const done = scene.onAfterRender
      scene.onBeforeRender = (r, s, cam, to) => { if (cam === camera && !busy) before(r, to); else hook?.call(scene, r, s, cam, to) }
      scene.onAfterRender = (...a) => { if (a[2] === camera && !busy) after(); done?.apply(scene, a) }
    },
    dispose() { if (scene) scene.onBeforeRender = hook ?? (() => {}); target.dispose(); sheet.dispose(); for (const q of Object.values(quads)) q.material.dispose() },
  }
  function before(r, to) {
    const {plan} = pass, world = gate.uniforms.uWorld.value; after() // whatever a picture that failed left hidden comes back first
    // The background must stay in the picture until the opening's own picture can replace it.
    if (!plan.on || !quad.layers.test(camera.layers)) { if (u.uShadeOn) u.uShadeOn.value = 1; if (water.plane?.active) return; u.uPlaneOn.value = 0; speak(0); post.grade.uPale.value = water.medium.pale = u.uPale.value; return }
    const others = scene.children.filter(o => o !== object && !o.userData.lead && !o.isLight), leads = scene.children.filter(o => o.userData.lead)
    camera.updateMatrixWorld(); const box = world > .5 ? plan.look && openingBox(camera, gate, target.width, target.height, v) : null
    if (box !== false) {
      const was = leads.map(o => o.visible)
      leads.forEach(o => { o.visible = false }); object.visible = false; u.uPlaneOn.value = 0; speak(0)
      lens.copy(camera, false); lens.projectionMatrix.copy(camera.projectionMatrix); lens.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mine.uCutOn.value = 0
      if (world > .5) { // from inside, what stands between us and the opening out there must not show: the near plane becomes the opening's plane
        plane.setFromNormalAndCoplanarPoint(gate.N, gate.at).applyMatrix4(camera.matrixWorldInverse, nm.getNormalMatrix(camera.matrixWorldInverse)); cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
        if (cut.w < -1) { const e = lens.projectionMatrix.elements; e[2] = cut.x; e[6] = cut.y; e[10] = cut.z + 1; e[14] = cut.w; lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert(); mine.uCut.value.copy(cut); mine.uCutOn.value = 1 }
      }
      if (u.uShadeOn) u.uShadeOn.value = 1; target.scissorTest = !!box; if (box) target.scissor.set(...box); else target.scissor.set(0, 0, target.width, target.height)
      // Also when this picture fails: the next one must find everybody where they were
      try { busy = true; r.setRenderTarget(target); r.clear(); r.render(scene, lens) }
      finally { busy = false; r.setRenderTarget(to); leads.forEach((o, i) => { o.visible = was[i] }); object.visible = true }
    }
    others.forEach(o => { put.push([o, o.visible]); o.visible = false })
    // For the lead the medium changes at the opening's plane. Far from it there is one medium everywhere.
    const P = u.uPlane.value
    if (plan.plane) { P.set(gate.N.x, gate.N.y, gate.N.z, -gate.N.dot(gate.at)); u.uPlaneOn.value = 1 }
    else if (world > .5) { P.set(0, 1, 0, -1e6); u.uPlaneOn.value = 1 } else u.uPlaneOn.value = 0
    if (u.uShadeOn) u.uShadeOn.value = plan.cross > .5 ? 0 : 1 // nothing out there throws a shadow in here
    speak(plan.cross); post.grade.uPale.value = water.medium.pale = u.uPale.value
    const e = camera.projectionMatrix.elements; mine.uRay.value.set(1 / e[0], 1 / e[5]); mine.uEye.value.setFromMatrix4(camera.matrixWorld); mine.uLens.value.set(camera.near, camera.far); quad.visible = true
  }
  function after() { for (const [o, was] of put) o.visible = was; put = []; quad.visible = false }
  return pass
}
