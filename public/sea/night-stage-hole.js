// The opening between two worlds as it stands in the picture: a dark, calm, slightly irregular round hole with light in it.
// One sheet in the scene, drawn after all that is solid and before the lead, so she always swims in front of it.
//   into   the sea stands outside, the other world is seen inside. Far off it is seen whole and small, and its picture grows more slowly than
//          the hole does, as something large and far behind it would.
//   home   the other world is the picture, and inside stands the sea as the same lens sees it, with its own depth.
export function createHole(THREE, water) {
  const u = {uPicture: {value: null}, uPast: {value: null}, uMix: {value: 1}, uDepth: {value: null}, uSize: {value: new THREE.Vector2(1, 1)}, uMid: {value: new THREE.Vector2()}, uZoom: {value: 1}, uHold: {value: 0}, uHome: {value: 0}, uAll: {value: 0}, uWide: {value: 1}, uShow: {value: 0},
    uGain: {value: 1}, uHazy: {value: 0}, uLeast: {value: 0}, uClip: {value: new THREE.Vector2(.05, 220)}, uTint: {value: new THREE.Color()}, uTime: water.uniforms.uTime, uSeed: {value: 0}, uHeart: {value: new THREE.Vector2()}, uBend: {value: new THREE.Vector2()}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 p; varying float z; varying vec3 own; uniform float uWide; uniform sampler2D uPicture; void main(){ own=vec3(0.); for(int i=0;i<16;i++){float f=float(i); own+=min(textureLod(uPicture,.5+.34*sqrt((f+.5)/16.)*vec2(cos(f*2.4),sin(f*2.4)),0.).rgb,1.5)/16.;} p=position.xy*uWide; vec4 e=modelViewMatrix*vec4(position,1.); z=-e.z; gl_Position=projectionMatrix*e;}",
    fragmentShader: `varying vec2 p; varying float z; varying vec3 own; uniform sampler2D uPicture,uPast; uniform float uMix; uniform highp sampler2D uDepth; uniform vec2 uSize,uMid,uClip,uHeart,uBend; uniform float uZoom,uHold,uHome,uAll,uShow,uGain,uHazy,uLeast,uTime,uSeed; uniform vec3 uTint;
void main(){
 vec2 o=p*(1.+.055*sin(p.yx*1.5+vec2(uSeed,uSeed*1.7)+uTime*vec2(.13,.11))); float a=atan(o.y,o.x),x=length(o)/(1.+.045*sin(a*2.+uSeed+uTime*.07)+.03*sin(a*3.-uSeed*2.-uTime*.09)+.014*sin(a*5.+uSeed*3.+uTime*.12));
 float in_=max(1.-smoothstep(mix(.90,.15,uHazy),1.,x),uAll); if(x>2.9&&uAll<=0.)discard;
 vec2 at=gl_FragCoord.xy/uSize*2.-1.,w=uHome>.5?at:(at-uMid*(1.-uHold))/uZoom+uHeart*(1.-uHold); if(uHome<.5)w-=p/max(length(p),1e-3)*pow(smoothstep(.55,1.,x),2.)*uBend*(1.-uAll); // its edge bends what is seen through it
 vec2 q=clamp(w*.5+.5,.001,.999); vec3 c=texture2D(uPicture,q).rgb; if(uMix<1.)c=mix(texture2D(uPast,q).rgb,c,uMix); c*=uGain; vec3 light=uHome>.5?uTint*.05:own*.9+uTint*.12;
 c=mix(c,uTint*(2.4*exp(-x*x*6.)+.34)+own*.2,uHazy); // far off it is a small clear light in the haze. What stands in it is made out as one comes near
 float rim=(1.-uAll)*smoothstep(.55,1.,x); c*=1.-.86*rim*rim*(1.-.6*uHazy); // it is thick: its own wall shades what is behind
 float edge=(1.-smoothstep(1.02,1.55,x))*(1.-uHazy),from=(x-.94)/.085,wall=exp(-from*from)*(.55+.45*sin(a*9.+6.*sin(a*2.+uSeed)+x*14.))*(1.-uAll); // folds in the wall, touched by that light
 vec3 glow=light*(.13*wall*(1.-uHome)+.16*(1.-in_)*smoothstep(1.05,1.5,x)*exp(-(x-1.)*1.7)*(1.-smoothstep(1.7,2.9,x)))+uTint*uHazy*.42*exp(-x*1.5)*(1.-smoothstep(1.9,2.9,x)); // and its light lies in the water before it
 float cover=(1.-(1.-in_)*(1.-.97*edge))*uShow; gl_FragColor=vec4((c*in_+glow)*uShow,min(cover,1.));
 float far=max(z,uLeast),d=clamp((uClip.y/(uClip.y-uClip.x))*(1.-uClip.x/far),0.,1.);
 gl_FragDepth=uHome>.5?(in_>.5?min(texture2D(uDepth,at*.5+.5).r,.999999):.999999):d;
}`}))
  // Drawn before everything and unseen: what stands behind the opening is then never painted.
  const plug = new THREE.Mesh(new THREE.CircleGeometry(.74, 40), new THREE.MeshBasicMaterial({colorWrite: false})); plug.renderOrder = -1e4; plug.frustumCulled = plug.visible = false; plug.userData.shadow = false
  sheet.renderOrder = -31; sheet.frustumCulled = false; sheet.userData.shadow = false; sheet.visible = false
  return {sheet, plug, u, dispose() { plug.geometry.dispose(); plug.material.dispose(); sheet.geometry.dispose(); sheet.material.dispose() }}
}

// A picture of light, weakened: the shafts of the sea step back as another world comes, and are not cut off.
export function createDim(THREE, renderer) {
  const u = {a: {value: null}, k: {value: 1}}, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 6, 12), /* in fields, so that what lies on it can be turned with a lens (turn) */ new THREE.ShaderMaterial({uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "varying vec2 v; uniform sampler2D a; uniform float k; void main(){vec4 c=texture2D(a,v); gl_FragColor=vec4(c.rgb*k,c.a);}"})), lens = new THREE.Camera()
  quad.frustumCulled = false; let target = null
  const corners = quad.geometry.attributes.position, on = quad.geometry.attributes.uv, flat = on.array.slice(), d = new THREE.Vector3(), q = new THREE.Quaternion()
  const turn = (from, eye) => { if (!from) on.array.set(flat); else { q.copy(from.q).invert().multiply(eye.q); const a = from.p.elements, b = eye.p.elements
    for (let i = 0; i < corners.count; i++) { d.set((corners.getX(i) + b[8]) / b[0], (corners.getY(i) + b[9]) / b[5], -1).applyQuaternion(q); const z = Math.max(.05, -d.z); on.setXY(i, (a[0] * d.x / z - a[8]) * .5 + .5, (a[5] * d.y / z - a[9]) * .5 + .5) } }
    on.needsUpdate = true }
  return {
    of(texture, k) {
      if (!texture || k >= 1) return texture; if (k <= 0) return null
      const {width, height} = texture.image; target ??= new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, depthBuffer: false}); if (target.width !== width || target.height !== height) target.setSize(width, height)
      target.texture.minFilter = texture.minFilter; target.texture.magFilter = texture.magFilter; u.a.value = texture; u.k.value = k; renderer.setRenderTarget(target); renderer.render(quad, lens); return target.texture
    },
    /** Before anybody waits for it: the card's memory for that target, the program, and the quad itself, by drawing it once where nobody looks. False if the card refuses such a target. */
    ready(to) { const was = renderer.getRenderTarget(), gl = renderer.getContext(); renderer.setRenderTarget(to); const state = gl.checkFramebufferStatus(gl.FRAMEBUFFER), good = !state || state === gl.FRAMEBUFFER_COMPLETE; renderer.compile(quad, lens); if (good) { u.a.value = null; renderer.render(quad, lens) } renderer.setRenderTarget(was); return good },
    /** A picture laid over what stands in the target now. k: 0 nothing of it .. 1 it alone. light: how much of its own light it has. from, eye: the lens it was taken with and the one
     *  that looks now ({q: its turn, p: its projection}), for a picture of what is very far off: it stays where it was in the world while the lens turns. What lies beyond its border is for the texture to say (wrapS, wrapT). */
    over(texture, k, light = 1, from = null, eye = null) {
      const m = quad.material, {blending, blendSrc, blendDst, blendAlpha} = m; u.a.value = texture; u.k.value = light
      if (k < 1) Object.assign(m, {blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: k})
      if (from) turn(from, eye)
      try { renderer.render(quad, lens) } finally { Object.assign(m, {blending, blendSrc, blendDst, blendAlpha}); if (from) turn(null) }
    },
    dispose() { target?.dispose(); quad.geometry.dispose(); quad.material.dispose() },
  }
}
