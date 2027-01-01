// The opening between two worlds as it stands in the picture: a dark, calm, slightly irregular round hole with light in it.
// One sheet in the scene, drawn after all that is solid and before the lead, so she always swims in front of it.
//   into   the sea stands outside, the other world is seen inside. Far off it is seen whole and small, and its picture grows more slowly than
//          the hole does, as something large and far behind it would.
//   home   the other world is the picture, and inside stands the sea as the same lens sees it, with its own depth.
export function createHole(THREE, water) {
  const u = {uPicture: {value: null}, uDepth: {value: null}, uSize: {value: new THREE.Vector2(1, 1)}, uMid: {value: new THREE.Vector2()}, uZoom: {value: 1}, uHold: {value: 0}, uHome: {value: 0}, uAll: {value: 0}, uWide: {value: 1}, uShow: {value: 0},
    uGain: {value: 1}, uHazy: {value: 0}, uLeast: {value: 0}, uClip: {value: new THREE.Vector2(.05, 220)}, uTint: {value: new THREE.Color()}, uAirNow: {value: new THREE.Color()}, uTime: water.uniforms.uTime, uSeed: {value: 0}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({uniforms: u, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 p; varying float z; uniform float uWide; void main(){p=position.xy*uWide; vec4 e=modelViewMatrix*vec4(position,1.); z=-e.z; gl_Position=projectionMatrix*e;}",
    fragmentShader: `varying vec2 p; varying float z; uniform sampler2D uPicture; uniform highp sampler2D uDepth; uniform vec2 uSize,uMid,uClip; uniform float uZoom,uHold,uHome,uAll,uShow,uGain,uHazy,uLeast,uTime,uSeed; uniform vec3 uTint,uAirNow;
void main(){
 float a=atan(p.y,p.x),lip=1.+.040*sin(a*2.+uSeed+uTime*.11)+.026*sin(a*3.-uSeed*2.-uTime*.17)+.012*sin(a*7.+uTime*.23),x=length(p)/lip;
 float in_=max(1.-smoothstep(.965,1.,x),uAll); if(x>1.9&&uAll<=0.)discard;
 vec2 at=gl_FragCoord.xy/uSize*2.-1.,w=uHome>.5?at:(at-uMid*(1.-uHold))/uZoom;
 vec3 c=texture2D(uPicture,clamp(w*.5+.5,.001,.999)).rgb*uGain; c=mix(c,uAirNow,uHazy);
 float rim=(1.-uAll)*smoothstep(.70,1.,x); c*=1.-.72*rim*rim; // it is thick: its own wall shades what is behind
 float out_=(1.-in_)*(1.-smoothstep(1.,1.42,x)),thread=exp(-pow((x-.972)/.016,2.))*(1.-uAll);
 vec3 glow=uTint*(.16*thread+.045*(1.-in_)*exp(-(x-1.)*3.4)*(1.-smoothstep(1.5,1.9,x)));
 float cover=(in_+.90*out_*out_)*uShow; gl_FragColor=vec4((c*in_+uTint*.004*out_)*uShow+glow*uShow,cover);
 float far=max(z,uLeast),d=clamp((uClip.y/(uClip.y-uClip.x))*(1.-uClip.x/far),0.,1.);
 gl_FragDepth=uHome>.5?(in_>.5?min(texture2D(uDepth,at*.5+.5).r,.999999):.999999):d;
}`}))
  sheet.renderOrder = -31; sheet.frustumCulled = false; sheet.userData.shadow = false; sheet.visible = false
  return {sheet, u, dispose() { sheet.geometry.dispose(); sheet.material.dispose() }}
}

// A picture of light, weakened: the shafts of the sea step back as another world comes, and are not cut off.
export function createDim(THREE, renderer) {
  const u = {a: {value: null}, k: {value: 1}}, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: "varying vec2 v; uniform sampler2D a; uniform float k; void main(){vec4 c=texture2D(a,v); gl_FragColor=vec4(c.rgb*k,c.a);}"})), lens = new THREE.Camera()
  quad.frustumCulled = false; let target = null
  return {
    of(texture, k) {
      if (!texture || k >= 1) return texture; if (k <= 0) return null
      const {width, height} = texture.image; target ??= new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, depthBuffer: false}); if (target.width !== width || target.height !== height) target.setSize(width, height)
      target.texture.minFilter = texture.minFilter; target.texture.magFilter = texture.magFilter; u.a.value = texture; u.k.value = k; renderer.setRenderTarget(target); renderer.render(quad, lens); return target.texture
    },
    dispose() { target?.dispose(); quad.geometry.dispose(); quad.material.dispose() },
  }
}
