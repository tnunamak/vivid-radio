// Lays the inside of the speck over the ordinary picture, and the ordinary picture into the last speck. Works on the resolved picture, before
// the glow, so both halves share one exposure, one bloom and one curve. It writes distance too, because the curve grades near and far apart.
import * as THREE from "/vendor/three-160.module.js"

export const FULL_VIEW = 2.4, VISIBLE_WINDOW = .02

export function createLens({renderer, post, camera, water}) {
  const {width: W, height: H} = post.scene
  const target = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType}); target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType)
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true
  const u = {a: {value: post.scene.texture}, d: {value: post.scene.depthTexture}, b: {value: null}, e: {value: null}, uReach: {value: 7}, layer: {value: black}, shade: {value: white}, uAt: {value: new THREE.Vector2()}, uWinAt: {value: new THREE.Vector2()}, uAspect: {value: W / H}, uPx: {value: 2 / H},
    uH0: {value: 0}, uH1: {value: 0}, uClip: {value: new THREE.Vector2(camera.near, camera.far)}, uDepth: {value: 1}, uGlow: {value: 0}, uEmber: {value: new THREE.Color()}, uPale: water.uniforms.uPale}
  post.fit((w, h) => { target.setSize(w, h); u.uAspect.value = w / h; u.uPx.value = 2 / h })
  const mat = new THREE.ShaderMaterial({uniforms: u, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, vertexShader: "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: /* glsl */`
varying vec2 v; uniform sampler2D a,b,layer,shade; uniform highp sampler2D d,e; uniform float uReach; uniform vec2 uAt,uWinAt,uClip; uniform float uAspect,uPx,uH0,uH1,uDepth,uGlow,uPale; uniform vec3 uEmber;
vec3 soft(vec3 c){return c/(1.+3.5*max(c.r,max(c.g,c.b)));}
vec3 scene(vec2 p){vec2 s=clamp(p/vec2(uAspect,1.)*.5+.5,.001,.999); return min(texture2D(a,s).rgb*texture2D(shade,s).rgb+soft(texture2D(layer,s).rgb)*(1.-.85*uPale),vec3(40.));}
// The ordinary picture as a ball of glass shows it: the whole of it, small, bent in at the edge. As the ball fills the view the bend and the smallness both go.
vec2 inwards(vec2 q){float h=uH1,M=h/pow(1.+h*h*h*h,.25),r=min(length(q)/h,1.); return clamp(q/M*(1.-.2*r*r*r*r)/vec2(uAspect,1.)*.5+.5,.001,.999);}
vec3 window(vec2 q){
  float h=uH1,M=h/pow(1.+h*h*h*h,.25),r=length(q)/h; vec2 s=q/M*(1.-.2*r*r*r*r); float fat=max(1./M-1.,0.)*.5*uPx;
  if(fat<uPx*.08)return scene(s);
  vec3 c=vec3(0.); for(int i=0;i<12;i++){float t=float(i)*2.399963,e=sqrt((float(i)+.5)/12.)*1.5; c+=scene(s+vec2(cos(t),sin(t))*e*fat);} return c/12.;
}
void main(){
  vec2 p=(v*2.-1.)*vec2(uAspect,1.),q=p-uAt*vec2(uAspect,1.); float l=length(q);
  float z=texture2D(d,v).r,n=uClip.x,f=uClip.y,far=n*f/(f-z*(f-n)); // metres to what stands here in the ordinary picture
  float seen=smoothstep(-.02,.02,far-uDepth),m=uH0>${FULL_VIEW}?1.:clamp((uH0-l)/uPx+.5,0.,1.)*seen;
  vec3 c=vec3(0.); float deep=z;
  if(m<1.){ c=scene(p)*mix(1.,.30,smoothstep(.36,.86,uH0/sqrt(uH0*uH0+4.599))); float halo=max(uH0,uPx*1.6); // it shines on what is round it
    c+=uEmber*uGlow*seen*.20*halo*halo/(l*l+halo*halo*.6)*smoothstep(.9,.1,l)*(1.-.6*uPale); }
  if(m>0.){
    vec2 s=q,s1=q-uWinAt*vec2(uAspect,1.);
    vec2 at=s/vec2(uAspect,1.)*.5+.5; vec4 t=texture2D(b,at); vec3 i=t.rgb; float y=max(dot(i,vec3(.2126,.7152,.0722)),1e-4); i*=pow(min(y,.6)/.13,.34*(1.-uPale)); // the places keep their depth of tone in a dark medium
    if(t.a<.999&&uH1>${VISIBLE_WINDOW})i+=window(s1)*(1.-t.a);
    if(uH0<.09)i=mix(uEmber*1.6,i,smoothstep(.018,.09,uH0)); // too small to look into: a light
    float w=texture2D(e,at).r,near=max(2.*w/max(1.-w,1e-4)*uReach/1.9,.06); w=(f-n*f/min(near,f*.98))/(f-n); if(t.a<.5&&uH1>${VISIBLE_WINDOW})w=texture2D(d,inwards(s1)).r;
    if(m>.5)deep=mix(z,w,uH0>${FULL_VIEW}?1.:smoothstep(.05,.3,uH0));
    c=mix(c,i,m);
  }
  gl_FragColor=vec4(c,1.); gl_FragDepth=deep;
}`})
  if (post.contact) { Object.assign(mat.uniforms, post.contact.uniforms); mat.fragmentShader = mat.fragmentShader.replace("vec3 scene(vec2 p)", post.contact.glsl + "\nvec3 scene(vec2 p)").replace("texture2D(shade,s).rgb", "contactAt(s)") }
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false
  return {
    pass: mat,
    draw({x, y, wx, wy, depth, h0, h1, glow, picture, reach, ember}) {
      u.uAt.value.set(x, y); u.uWinAt.value.set(wx, wy); u.uDepth.value = depth; u.uH0.value = h0; u.uH1.value = h1; u.uGlow.value = glow; u.b.value = picture.texture; u.e.value = picture.depthTexture; u.uReach.value = reach; u.uEmber.value.copy(ember); u.layer.value = post.layer ?? black; u.shade.value = post.shade ?? white
      if (post.contact) post.contact.uniforms.uContactOn.value = post.shade ? 1 : 0
      renderer.setRenderTarget(target); renderer.render(quad, cam)
      // back into the ordinary picture, where the glow and the curve will find it
      const gl = renderer.getContext(), of = t => renderer.properties.get(t).__webglFramebuffer
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, of(target)); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, of(post.scene))
      const {width: w, height: h} = post.scene; gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); renderer.setRenderTarget(null)
    },
    dispose() { target.depthTexture.dispose(); target.dispose(); mat.dispose(); quad.geometry.dispose(); white.dispose(); black.dispose() },
  }
}
