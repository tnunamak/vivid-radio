// Lays the inside of the speck over the ordinary picture, and the ordinary picture into the last speck. Works on the resolved picture, before
// the glow, so both halves share one exposure, one bloom and one curve. It writes distance too, because the curve grades near and far apart.
import * as THREE from "/vendor/three-160.module.js"
import {ARMS} from "./hero-strands.js"

export const FULL_VIEW = 2.4, VISIBLE_WINDOW = .02

export function createLens({renderer, post, camera, water, quality}) {
  const {width: W, height: H} = post.scene
  const target = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType}); target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType)
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true
  const u = {a: {value: post.scene.texture}, d: {value: post.scene.depthTexture}, b: {value: null}, e: {value: null}, uReach: {value: 7}, layer: {value: black}, shade: {value: white}, uAt: {value: new THREE.Vector2()}, uWinAt: {value: new THREE.Vector2()}, uAspect: {value: W / H}, uPx: {value: 2 / H},
    uH0: {value: 0}, uH1: {value: 0}, uClip: {value: new THREE.Vector2(camera.near, camera.far)}, uDepth: {value: 1}, uGlow: {value: 0}, uEmber: {value: new THREE.Color()}, uPale: water.uniforms.uPale}
  post.fit((w, h) => { target.setSize(w, h); u.uAspect.value = w / h; u.uPx.value = 2 / h })
  // A float mix can retain rounding from the ordinary depth even when its weight has reached zero.
  const lensDepth = quality?.name === "phone" ? "uH0>=.3?w:mix(z,w,smoothstep(.05,.3,uH0))" : `mix(z,w,uH0>${FULL_VIEW}?1.:smoothstep(.05,.3,uH0))`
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
  vec3 c=vec3(0.); float deep=z,what=1.; // what this dot shows: 1 the ordinary sea, 2 a place in the fall, 3 the sea through the window. ink.js reads it from the fourth value; for all others that is full
  if(m<1.){ c=scene(p)*mix(1.,.30,smoothstep(.36,.86,uH0/sqrt(uH0*uH0+4.599))); float halo=max(uH0,uPx*1.6); // it shines on what is round it
    c+=uEmber*uGlow*seen*.20*halo*halo/(l*l+halo*halo*.6)*smoothstep(.9,.1,l)*(1.-.6*uPale); }
  if(m>0.){
    vec2 s=q,s1=q-uWinAt*vec2(uAspect,1.);
    vec2 at=s/vec2(uAspect,1.)*.5+.5; vec4 t=texture2D(b,at); vec3 i=t.rgb; float y=max(dot(i,vec3(.2126,.7152,.0722)),1e-4); i*=pow(min(y,.6)/.13,.34*(1.-uPale))/(1.+3.*y); // the places keep their depth of tone in a dark medium, and their brightest walls are held back: they pass so fast that the whole picture would flicker
    if(t.a<.999&&uH1>${VISIBLE_WINDOW})i+=window(s1)*(1.-t.a);
    if(uH0<.09)i=mix(uEmber*1.6,i,smoothstep(.018,.09,uH0)); // too small to look into: a light
    float w=texture2D(e,at).r,near=max(2.*w/max(1.-w,1e-4)*uReach/1.9,.06); w=(f-n*f/min(near,f*.98))/(f-n); if(t.a<.5&&uH1>${VISIBLE_WINDOW})w=texture2D(d,inwards(s1)).r;
    if(m>.5){deep=${lensDepth}; what=t.a<.5&&uH1>${VISIBLE_WINDOW}?3.:2.;}
    c=mix(c,i,m);
  }
  gl_FragColor=vec4(c,what); gl_FragDepth=deep;
}`})
  if (post.contact) { Object.assign(mat.uniforms, post.contact.uniforms); mat.fragmentShader = mat.fragmentShader.replace("vec3 scene(vec2 p)", post.contact.glsl + "\nvec3 scene(vec2 p)").replace("texture2D(shade,s).rgb", "contactAt(s)") }
  const cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false
  return {
    pass: mat, shown: target.texture, // the lens's own picture, which always has its fourth value: the one it goes back into may be packed without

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

// The ordinary scene can use early depth rejection inside the part of the dive that the lens will replace.

const BLEND_END = .0201
const CLOSE = .4
const MAX_DEPTH = .15 // The shortcut only replaces depth in the thin space just in front of the lens.

export function discDepth(depth, near) {
  const end = depth + BLEND_END
  return Number.isFinite(end) && end >= near && end < MAX_DEPTH ? end : null
}

const axisGap = (at, a, b, c, d) => {
  const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d), bend = (hi - lo) / 6
  return Math.max(0, lo - bend - at, at - hi - bend)
}

function clearLead(lead, eye, u) {
  const bell = u?.uProfile?.value.image, bend = u?.uBend?.value, flick = u?.uFlick?.value
  const strands = u?.uStrands?.value.image, base = u?.uStrandBase?.value
  if (!lead || !bell?.width || !bend || !Number.isFinite(flick) || strands?.width < 2 || !strands?.height || strands.height % 2 || !base) return false
  if ((bell.data?.length ?? 0) < bell.width * 4 || (strands.data?.length ?? 0) < strands.width * strands.height * 4) return false
  let body = 0
  for (let i = 0; i < bell.width * 4; i += 4) body = Math.max(body, Math.hypot(bell.data[i], bell.data[i + 1]))
  if (!(eye.distanceTo(lead) > CLOSE + Math.max(1.05, body + .09 + .11 * Math.abs(flick) + bend.length()))) return false
  // The strand's Bézier controls extend by at most a sixth of the spread of its four nearby nodes.
  const {data, width, height} = strands, x = eye.x - base.x, y = eye.y - base.y, z = eye.z - base.z
  for (let row = 0; row < height; row += 2) {
    const start = row * width * 4, last = start + (width - 1) * 4, room = CLOSE + (row < ARMS * 2 ? .7 : .14)
    for (let b = start; b < last; b += 4) {
      const a = Math.max(start, b - 4), c = b + 4, d = Math.min(last, b + 8)
      const dx = axisGap(x, data[a], data[b], data[c], data[d])
      const dy = axisGap(y, data[a + 1], data[b + 1], data[c + 1], data[d + 1])
      const dz = axisGap(z, data[a + 2], data[b + 2], data[c + 2], data[d + 2])
      if (!(dx * dx + dy * dy + dz * dz > room * room)) return false
    }
  }
  return true
}

export function clearForDisc(water, eye, lead, material) {
  if (water.looks || (water.free ?? 0) > .02 || water.plane?.active || (water.portal && water.portal.state !== "away")) return false
  const clearance = water.clear?.(eye.x, eye.y, eye.z)
  if (!Number.isFinite(clearance) || clearance <= CLOSE || !clearLead(lead, eye, material?.uniforms)) return false
  for (const guest of water.kit?.guests ?? []) {
    if (guest.state === "making" || guest.state === "gone") continue
    const reach = guest.dish?.got?.reach
    if (!guest.copies || !Number.isFinite(reach)) return false
    for (const c of guest.copies) {
      const size = c.size * c.show
      if (!Number.isFinite(size) || (size > .001 && !(eye.distanceTo(c.pos) > CLOSE + size * reach * 1.6))) return false
    }
  }
  return true
}

export function createDiveDepth({THREE, renderer, camera, post, water}, object) {
  const uDisc = {value: new THREE.Vector4()}, uDiscDepth = {value: 0}
  const material = new THREE.ShaderMaterial({uniforms: {uDisc, uDiscDepth}, colorWrite: false, depthFunc: THREE.AlwaysDepth,
    vertexShader: "uniform vec4 uDisc; uniform float uDiscDepth; void main(){gl_Position=vec4(uDisc.xy+position.xy*uDisc.zw,uDiscDepth,1.);}",
    fragmentShader: "void main(){}"})
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), material), at = new THREE.Vector3()
  disc.visible = disc.frustumCulled = false; disc.userData.shadow = false; disc.renderOrder = -2000
  object.add(disc)
  let needsRestore = false, rx = 0, ry = 0
  const restore = () => {
    if (!needsRestore) return
    needsRestore = false
    renderer.state.buffers.color.setMask(true)
    renderer.state.buffers.depth.setFunc(THREE.LessEqualDepth)
  }
  disc.onBeforeRender = (r, scene, eye) => {
    uDisc.value.z = uDisc.value.w = 0; needsRestore = true
    if (eye !== camera || r.getRenderTarget() !== post.scene) return
    // These are the shape and strand samples the lead has just prepared for this picture.
    let skin
    const lead = scene.children.find(o => o.userData.lead)
    lead?.traverse(o => { if (!skin && o.material?.uniforms?.uProfile) skin = o.material })
    let clear = false
    try { clear = clearForDisc(water, camera.position, water.uniforms.uHeroPos.value, skin) } catch { /* a failed clearance leaves the ordinary picture */ }
    if (clear) {
      uDisc.value.z = rx; uDisc.value.w = ry
    }
  }
  disc.onAfterRender = restore
  return {
    hide() { restore(); disc.visible = false },
    draw(speck, h0, metres) {
      const {width, height} = post.scene, {near, far} = camera, end = discDepth(metres, near)
      // Leave the soft edge plus the reach of the contact gather, blur and lift around any visible sea.
      const radius = h0 - (Math.ceil(.16 * height) + 22.5) * 2 / height
      if (end === null || !(radius > .03 && width > 0 && height > 0 && near > 0 && far > near && Number.isFinite(far))) return
      at.copy(speck).project(camera)
      if (!Number.isFinite(at.x + at.y)) return
      rx = radius * height / width; ry = radius
      uDisc.value.x = at.x; uDisc.value.y = at.y
      uDiscDepth.value = (far + near - 2 * near * far / end) / (far - near)
      disc.visible = true
    },
    dispose() { restore(); disc.geometry.dispose(); material.dispose() },
  }
}
