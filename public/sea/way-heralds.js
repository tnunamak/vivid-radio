// A PLACE SENDS WORD AHEAD. Some eighty seconds before she reaches a place, a door of light stands ajar far off where she is going. Out of it come messengers: folded paper,
// each with a light in its spine and a long thread of light behind it. They come towards her on one wide current, open beside her, turn round and swim ahead of her, and
// by and by they are one braided ribbon that leads to the place. As she comes near they go in, the first ones first.
//
// Where each of them is follows from how long it has been on its way, and the vertex shader reckons that: so a thread is simply where its messenger was in the last seconds.
// `along` is metres on the current: 0 beside her, uSpan at the place. All of it lies beyond her as the lens sees her, so nothing comes between the two.
// The current is led by water.night.goal (night-stage.js). Without one nothing is drawn. Nothing here hears a beat.
const COMES = 15, TURN = 4, SENT = 44, FADE = 4, LAST = 34 // seconds from the place to her, for the turn, in which all are sent, and for coming into sight or going; and before she is there, when the last has to be on its way
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

const PATH = /* glsl */`
uniform vec3 uFrom,uAxis,uSide,uUp; uniform float uT,uAge,uSpan,uSpeed,uSent,uGain,uPx,uWind;
attribute vec4 aWho; attribute vec2 aSlot; // when it is sent 0..1, strand 0 or 1, two lots; metres ahead of her that it swims in the end, and its size
float ease(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}
float ageOf(){return uAge-aWho.x*uSent;}
vec3 current(float s){ // it begins over her, its middle winds, and it is straight at both its ends
  float w=ease(4.,45.,s)*ease(0.,40.,uSpan-s);
  return uFrom+uAxis*s+uUp*2.2*ease(30.,4.,s)+(uSide*sin(s*.050-uT*.10+1.)+uUp*.6*sin(s*.041+uT*.08+.4))*w*6.*uWind;
}
vec3 pathAt(float age,float lag,out float s){ // lag: where it was so many seconds ago. She swims on meanwhile, so that was further back on the current
  float a=max(age-lag,-2.),come=clamp(a/${COMES}.,-.1,1.),near=5.+8.*aWho.z,go=max(a-${COMES}.,0.);
  s=mix(uSpan-3.,near,1.-pow(1.-come,1.6)); s+=(aSlot.x-s)*(1.-exp(-go*go*.010))*ease(0.,1.,go); float S=max(s-uSpeed*lag,1.);
  float turned=ease(${COMES}.-3.,${COMES}.+${TURN + 5}.,a),r=mix(mix(8.,3.4+2.*aWho.w,come),1.5+.045*S,turned)*mix(.2,1.,ease(0.,26.,uSpan-S)); // wide as they come; then a stair of light that winds, one behind the other, and is narrow at the door
  float th=aWho.y*3.1416+S*.075-uT*.16+(1.-turned)*(2.2+1.6*(aWho.w-.5));
  return current(S)+(uSide*cos(th)+uUp*sin(th)*.85)*r;
}
float seenAt(float age,float s){return ease(0.,${FADE}.,age)*mix(1.,ease(1.,15.,uSpan-s),ease(${COMES}.,${COMES + 2}.,age))*uGain;}
`
const BODY = PATH + /* glsl */`
varying vec2 q; varying vec3 vN,vW; varying float vSeen,vOpen;
void main(){
  q=position.xy; float age=ageOf(),s,s1; vec3 at=pathAt(age,0.,s),was=pathAt(age,.35,s1); vSeen=seenAt(age,s);
  vOpen=ease(${COMES}.-6.,${COMES}.+1.,age)*(.86+.14*sin(uT*.9+aWho.z*20.))*(1.-.72*ease(${COMES + TURN}.,${COMES + TURN + 7}.,age)); // it opens for her, and folds again to lead
  float fold=mix(1.32,.34,vOpen)+.16*vOpen*sin(uT*1.5+aWho.w*40.),L=q.y,wide=mix(.20,.50,vOpen)*(1.-abs(L+.25)/(L>-.25?1.25:.75)); // pointed at both ends, widest behind the middle
  float d=distance(at,cameraPosition),size=aSlot.y*(1.+.010*d);
  vec3 f=normalize(at-was+uAxis*.001),side=normalize(cross(f,uUp+uSide*.35*sin(aWho.w*30.+uT*.4))),up=cross(side,f); // it leans a little, each its own way
  float x=q.x*wide; vec3 local=vec3(x*cos(fold),L*1.25,abs(x)*sin(fold)+.20*L*L);
  vW=at+(side*local.x+f*local.y+up*local.z)*size;
  vN=normalize(side*(-sign(q.x+1e-4)*sin(fold))+up*cos(fold)-f*.4*L*.5);
  vSeen*=smoothstep(6.,9.5,d); gl_Position=vSeen>.002?projectionMatrix*viewMatrix*vec4(vW,1.):vec4(2.,2.,2.,1.);
}`
const BODY_ = /* glsl */`
precision highp float; uniform vec3 uTint,uDeep_,uHer,uHerGlow; varying vec2 q; varying vec3 vN,vW; varying float vSeen,vOpen;
void main(){
  vec3 V=normalize(cameraPosition-vW),N=normalize(vN); float face=abs(dot(N,V)),e=abs(q.x),d=distance(vW,uHer);
  float spine=exp(-e*e*30.)*(1.-.4*q.y*q.y),glow=exp(-e*2.2)*(.65+.35*q.y),rim=smoothstep(.86,.97,e);
  float half_=q.x>0.?1.:.62; // the two halves of the fold stand otherwise to the light
  vec3 c=uDeep_*(.5+.5*face)*half_+uTint*half_*glow*(.20+.50*vOpen)*(.5+.5*face)+uTint*rim*.5+mix(uTint,vec3(1.,.90,.70),.45)*spine*(2.2+1.6*vOpen);
  c+=uHerGlow*face*.22/(1.+d*d*.05); // and her own light, as it passes her
  gl_FragColor=vec4(c*vSeen,vSeen*.72);
}`
const THREAD = PATH + /* glsl */`
varying float vA,vX;
void main(){
  float k=position.y,age=ageOf(),s,s1,lag=k*3.6+.06; vec3 p=pathAt(age,lag,s),b=pathAt(age,lag+.12,s1); vec3 eye=p-cameraPosition; float d=length(eye);
  float w=.075*aSlot.y*(1.-.7*k),least=.9*d/uPx,wide=max(w,least); p+=normalize(cross(p-b+uAxis*.001,eye)+uSide*.0001)*position.x*wide; // never thinner than a dot: fainter instead
  vX=position.x; vA=(1.-.35*ease(18.,26.,age))*seenAt(age-lag*.3,s)*(1.-k)*(1.-k)*min(1.,w/least*1.4)*smoothstep(6.,9.5,d);
  gl_Position=vA>.002?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
}`
const THREAD_ = /* glsl */`precision mediump float; uniform vec3 uTint; varying float vA,vX; void main(){gl_FragColor=vec4(uTint*vA*1.5*(1.-vX*vX),0.);}`
const DOOR = /* glsl */`uniform vec3 uGoal; uniform float uDoor; varying vec2 q; void main(){q=position.xy; vec4 v=viewMatrix*vec4(uGoal,1.); v.xy+=q*vec2(13.,17.); gl_Position=uDoor>.002?projectionMatrix*v:vec4(2.,2.,2.,1.);}`
const DOOR_ = /* glsl */`precision highp float; uniform vec3 uTint; uniform float uDoor,uT; varying vec2 q;
uniform float uAjar;
void main(){ float r=dot(q,q); if(r>1.)discard; float tall=max(1.-q.y*q.y*(3.4-.9*uAjar),0.),bow=mix(.022,.085,uAjar)*pow(tall,1.3)*(1.+.10*sin(uT*.5)),x=abs(q.x+.03*uAjar*sin(q.y*4.)); // a door ajar: a slit, pointed above and below, that opens as she comes
  float inside=smoothstep(bow+.016,bow*.5,x)*smoothstep(0.,.3,tall)*(.30+.90*exp(-x*x/(bow*bow+1e-5)*5.)),deep=.35+.65*smoothstep(.5,-.35,q.y); // most light lies at its foot
  float mist=exp(-r*6.)*.12+exp(-x*x/(.006+.018*uAjar)-q.y*q.y*5.)*.38; gl_FragColor=vec4((mix(uTint,vec3(1.,.92,.78),.45*deep)*inside*mix(2.,2.6,uAjar)*deep+uTint*mist*(1.-r)*(1.-r))*uDoor,0.); }`

export function create(ctx) {
  const {THREE, water, camera, random, quality} = ctx, N = Math.round(28 + 40 * quality.amount), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group(), owned = []; object.visible = false
  const who = new Float32Array(N * 4), slot = new Float32Array(N * 2)
  for (let i = 0; i < N; i++) { const k = i / (N - 1); who.set([k ** .8, i % 2, random(), random()], i * 4); slot.set([92 - 80 * k, .56 + .22 * random()], i * 2) } // the first to come are the furthest ahead in the end
  const aWho = new THREE.InstancedBufferAttribute(who, 4), aSlot = new THREE.InstancedBufferAttribute(slot, 2)
  const grid = (nx, ny, x0, y0, instanced) => { const g = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), p = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(x0 + (1 - x0) * i / nx, y0 + (1 - y0) * j / ny, 0)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; ix.push(a, a + 1, c, c, a + 1, c + 1) } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); if (instanced) { g.instanceCount = N; g.setAttribute("aWho", aWho); g.setAttribute("aSlot", aSlot) } owned.push(g); return g }
  const n = (value = 0) => ({value}), u = {uFrom: n(V()), uAxis: n(V(0, 0, -1)), uSide: n(V(1)), uUp: n(V(0, 1)), uGoal: n(V()), uTint: n(new THREE.Color()), uDeep_: n(new THREE.Color()), uHer: water.uniforms.uHeroPos, uHerGlow: water.uniforms.uHeroGlow, uT: n(), uAge: n(), uSpan: n(120), uSpeed: n(), uSent: n(SENT), uGain: n(), uDoor: n(), uAjar: n(), uPx: n(900), uWind: n(1)}
  const add = (geometry, vertexShader, fragmentShader, order, solid) => { const material = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: solid ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor}), mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.shadow = false; object.add(mesh); owned.push(material) }
  add(grid(1, 1, -1, -1), DOOR, DOOR_, 40); add(grid(1, 22, -1, 0, true), THREAD, THREAD_, 41); add(grid(4, 8, -1, -1, true), BODY, BODY_, 42, true)

  let on = false, gain = 0, late = 1; const from = u.uFrom.value, axis = u.uAxis.value, vel = V(), a = V(), up = V(0, 1, 0), violet = new THREE.Color(.10, .07, .34)
  return {
    object,
    step({t, dt, lead}) {
      const goal = water.night?.goal ?? null
      if (!on) { if (!goal || goal.left < LAST + COMES) return; on = object.visible = true; u.uAge.value = gain = 0; u.uSent.value = Math.min(SENT, goal.left - LAST); from.copy(lead.position); vel.copy(lead.velocity); const most = Math.max(...goal.tint); u.uTint.value.setRGB(...goal.tint.map(x => (x / most) ** 1.7)); u.uDeep_.value.copy(u.uTint.value).lerp(violet, .72).multiplyScalar(.34) }
      gain = clamp(gain + (goal ? dt : -dt) / FADE); if (!goal && gain <= 0) { on = object.visible = false; return }
      vel.lerp(lead.velocity, 1 - Math.exp(-dt * .8)); from.addScaledVector(vel, dt).lerp(lead.position, 1 - Math.exp(-dt * .9)) // her strokes are not theirs
      if (goal) { u.uGoal.value.copy(goal.position); u.uDoor.value = smooth(0, 5, u.uAge.value) * smooth(23, 29, goal.left); u.uAjar.value = smooth(85, 30, goal.left); u.uWind.value = smooth(14, 32, goal.left) } // then the place itself stands there
      a.subVectors(u.uGoal.value, from); u.uSpan.value = Math.max(4, a.length()); axis.copy(a).normalize(); u.uSide.value.crossVectors(axis, up).normalize(); u.uUp.value.crossVectors(u.uSide.value, axis)
      u.uSpeed.value = Math.max(0, vel.dot(axis)); u.uT.value = t; u.uAge.value += dt; if (goal) late = smooth(1, 5.5, goal.left); u.uGain.value = smooth(0, 1, gain) * late /* when she is there it is the place's moment */; if (!goal) u.uDoor.value = Math.min(u.uDoor.value, smooth(0, 1, gain))
    },
    draw() { u.uPx.value = (ctx.post.scene?.height ?? 900) * camera.projectionMatrix.elements[5] / 2 },
    dispose() { for (const x of owned) x.dispose(); object.removeFromParent() },
  }
}
