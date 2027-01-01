// The way home. Out of another world she comes into the sea's dark, whose forms wake only after some seconds. So that there is something to swim to,
// the light of that world comes with her: three strands of sparks, wound about each other, a river that goes on ahead into the dark. Through the
// opening it is seen from afar; she swims into it and along it; it opens and goes out as the sea's own forms come.
const LONG = 110, BACK = 12 // metres of it that are kept, and how many of them lie behind her
const VERT = `attribute vec4 a; attribute float b; uniform vec3 uFrom,uAlong,uSide,uUp,uTint; uniform float uFlow,uAge,uGain,uOpen,uPx; varying vec3 vC;
void main(){
 float band=step(1.5,b),s=mod(a.x*${LONG}.-uFlow*(.75+.5*a.w),${LONG}.)-${BACK}.; // along the river, which flows towards her
 float far=max(s,0.),th=a.y*2.0944+s*.105+uAge*.22+.35*sin(s*.05-uAge*.3),wide=(2.6+1.5*sin(s*.07+uAge*.25)+.02*far)*(1.+2.6*uOpen);
 float loose=(.13+.010*far)*(1.+5.*uOpen)*(b>.8?4.:1.)*(1.-band); vec2 o=vec2(cos(th),sin(th))*wide+loose*a.z*vec2(cos(a.w*40.),sin(a.w*40.));
 vec2 bend=vec2(sin(s*.041+.7)-.644,.8*sin(s*.053+2.1)-.69)*smoothstep(0.,60.,far)*8.; o+=bend; // it winds, the more the further off
 vec3 p=uFrom+uAlong*s+uSide*o.x+uUp*o.y; vec4 v=viewMatrix*vec4(p,1.); float z=-v.z; gl_Position=projectionMatrix*v;
 float size=mix(.045+.07*a.w*a.w*a.w,1.5+.012*far,band), px=size*uPx/max(z,.1), least=1.6; gl_PointSize=clamp(px,least,mix(20.,110.,band));
 float ends=smoothstep(${LONG - BACK}.,${LONG - BACK}.-34.,s)*smoothstep(-${BACK}.,-${BACK}.+6.,s),near=smoothstep(2.5,7.,z),dim=min(1.,px*px/(least*least)); // what is smaller than a point is fainter instead
 float glint=.72+.28*sin(uAge*(1.1+1.7*a.w)+a.x*90.);
 vC=mix(uTint,vec3(1.,.97,.92),.5*a.w*a.w*a.w)*mix(2.*glint*mix(dim,1.,.35),.03,band)*exp(-far*.007)*ends*near*uGain;
}`
const FRAG = `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; float k=exp(-r*3.2)*(1.-r); gl_FragColor=vec4(vC*k,0.); }`

export function createRiver({THREE, quality}) {
  let h = 20271; const random = () => (h = h * 16807 % 2147483647) / 2147483647 // its own, so that the sea's stays as it is
  const count = Math.round(6000 * (quality?.detail ?? .7) + 1800), a = new Float32Array(count * 4), b = new Float32Array(count), gauss = () => (random() + random() + random() + random() - 2) * 1.2
  const BAND = 130; for (let i = 0; i < BAND * 3; i++) { a.set([Math.floor(i / 3) / BAND, i % 3, 0, .5], i * 4); b[i] = 2 } // the soft light in the middle of each strand
  for (let i = BAND * 3; i < count; i++) { a.set([random(), i % 3, gauss(), random()], i * 4); b[i] = random() }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3)); geometry.setAttribute("a", new THREE.BufferAttribute(a, 4)); geometry.setAttribute("b", new THREE.BufferAttribute(b, 1))
  const V = (x = 0, y = 0, z = 0) => ({value: new THREE.Vector3(x, y, z)}), N = (value = 0) => ({value}), u = {uFrom: V(), uAlong: V(0, 0, -1), uSide: V(1), uUp: V(0, 1), uTint: V(1, 1, 1), uFlow: N(), uAge: N(), uGain: N(), uOpen: N(), uPx: N(900)}
  const object = new THREE.Points(geometry, new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}))
  object.frustumCulled = object.visible = false; object.renderOrder = 6; object.userData.shadow = false
  let on = false, age = 0, out = -1; const way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), smooth = (x, y, v) => { const k = Math.min(1, Math.max(0, (v - x) / (y - x))); return k * k * (3 - 2 * k) }
  return {
    object, get on() { return on },
    /** It begins as the opening to the sea does. tint: the light of the world she comes from. */
    begin(tint, along) { on = true; age = 0; out = -1; u.uFlow.value = 0; u.uAlong.value.copy(along); const most = Math.max(...tint); u.uTint.value.set(...tint.map(x => (x / most) ** 2)) /* clearer than the mist of it */ },
    /** She is through: from now on it goes before her wherever she swims, and after some seconds it goes out. */
    through() { if (on) out = 0 },
    step(dt, lead, height, camera) {
      if (!on) return; age += dt; if (out >= 0) out += dt; if (out > 13) { on = object.visible = false; return }
      if (out >= 0) { way.copy(lead.velocity); if (way.lengthSq() > .3) u.uAlong.value.lerp(way.normalize(), Math.min(1, dt * .45)).normalize() }
      u.uSide.value.crossVectors(u.uAlong.value, Math.abs(u.uAlong.value.y) > .95 ? way.set(1, 0, 0) : up).normalize(); u.uUp.value.crossVectors(u.uSide.value, u.uAlong.value)
      u.uFrom.value.copy(lead.position); u.uFlow.value += dt * 4.5; u.uAge.value = age; u.uGain.value = smooth(0, 3, age) * (1 - smooth(5, 13, out)); u.uOpen.value = smooth(3, 13, out); u.uPx.value = height * camera.projectionMatrix.elements[5] / 2
    },
    dispose() { on = object.visible = false; geometry.dispose(); object.material.dispose() },
  }
}
