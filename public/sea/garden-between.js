// What lives between the worlds: flights of tiny creatures that give the colossal ones their size, and the threads, petals and
// light that cross the gap when two worlds meet. Every place is a function of time, so nothing here needs a memory.
import {hash} from "./garden-forms.js"
const FLIGHTS = 3, BIRDS = 64, THREADS = 28, PETALS = 300, TAU = Math.PI * 2
const BASE = `varying vec3 vP,vN,vBody,vGlow,vForm;`, HEAD = BASE + "varying float vNear;" // the shared surface code already names vNear in the fragment
const FRAGMENT = `${BASE}
void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(!gl_FrontFacing)N=-N; gl_FragColor=vec4(hazed(shaded(vBody,N,V,vP,.8,.9,1.,vForm)+vGlow,vP),1.); }`

export function createFlights(THREE, {shared, glsl, skin}) {
  // one creature: a slim body and two wings, five triangles
  const g = new THREE.InstancedBufferGeometry(), seat = new Float32Array(FLIGHTS * BIRDS * 4)
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, .55, .07, 0, 0, -.07, 0, 0, 0, 0, -.6, 1, 0, -.22, -1, 0, -.22, .45, 0, .12, -.45, 0, .12]), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 1, 6, 4, 1, 4, 3, 2, 5, 7, 2, 3, 5])
  for (let i = 0; i < FLIGHTS * BIRDS; i++) { const n = i % BIRDS, arm = n % 2 ? 1 : -1; seat.set([Math.floor(i / BIRDS), n * .52 + hash(i, 1) * .7, arm * n * .20 + (hash(i, 2) - .5) * 2.2, (hash(i, 3) - .5) * 2.4], i * 4) } // a long loose skein
  g.setAttribute("seat", new THREE.InstancedBufferAttribute(seat, 4)); g.instanceCount = FLIGHTS * BIRDS
  const stroke = new Float32Array(3), home = Array.from({length: FLIGHTS}, () => new THREE.Vector4()), tint = Array.from({length: FLIGHTS}, () => new THREE.Vector4()), held = Array(FLIGHTS).fill(null)
  const material = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...shared, uHome: {value: home}, uTint: {value: tint}, uFlightStroke:{value:stroke}}, vertexShader: glsl + HEAD + /* glsl */`
attribute vec4 seat; uniform vec4 uHome[${FLIGHTS}],uTint[${FLIGHTS}]; uniform mediump vec3 uFlightStroke;
vec3 path(vec4 h,float s,float side,float lift,float turn){ float r=h.w*1.22+2.+side+h.w*.10*sin(s*2.+turn)+h.w*(.06*uFlightStroke.x+.05*uFlightStroke.z),y=h.w*(.10+.34*sin(s+turn*2.))+lift+h.w*(.055*uFlightStroke.y+.12*uFlightStroke.z); return h.xyz+vec3(cos(s)*r,y,sin(s)*r); }
void main(){
  int f=int(seat.x); vec4 h=uHome[f],c=uTint[f]; float turn=fract(c.w)*6.28,s=(uTime*3.6-seat.y*1.15)/max(h.w*1.25,1.)+turn;
  vec3 a=path(h,s,seat.z,seat.w,turn),b=path(h,s+.02,seat.z,seat.w,turn),z=normalize(b-a),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);
  float beat=sin(uTime*(3.2+.8*fract(seat.y*7.))+seat.y*9.)*.16*smoothstep(-.4,.6,sin(uTime*.6+seat.y*3.))-.62*uFlightStroke.x,w=abs(position.x),size=.46*floor(c.w)*.01;
  vec3 q=position; q.y+=w*w*beat*.8; vN=normalize(y-x*sign(position.x)*beat*w); q*=size; vP=a+x*q.x+y*q.y+z*q.z; vBody=mix(c.rgb,c.rgb*.35,w); vGlow=vec3(0.); vNear=.6; vForm=normalize(a-h.xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: glsl + skin + FRAGMENT})
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 4; const size = new Float32Array(FLIGHTS), at = new THREE.Vector3(), lens = new THREE.Frustum(), sight = new THREE.Matrix4()
  // Each flight is a long loose skein on its way round a world: no lens sees it from the other side, and then the call gives no dot.
  const some = (time, sees) => { for (let i = 0; i < FLIGHTS; i++) { const h = home[i], grown = Math.floor(tint[i].w); if (!held[i] || grown <= 0) continue; const turn = (tint[i].w - grown) * 6.28, wide = Math.max(h.w * 1.25, 1)
    for (let n = 0; n < BIRDS; n += 8) { const s = (time * 3.6 - (n + 4) * .52 * 1.15) / wide + turn, r = h.w * 1.22 + 2 + h.w * (.1 * Math.sin(s * 2 + turn) + .06 * stroke[0] + .05 * stroke[2]), side = (n + 4) * .2; if (sees(at.set(h.x + Math.cos(s) * r, h.y + h.w * (.1 + .34 * Math.sin(s + turn * 2) + .055 * stroke[1] + .12 * stroke[2]), h.z + Math.sin(s) * r), side + 8)) return true } } return false }
  mesh.userData.sift = sees => some(shared.uTime.value, sees)
  return {mesh, look(camera) { if (!mesh.userData.up) return; lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const seen = some(shared.uTime.value, (p, r) => { for (let i = 0; i < 4; i++) if (lens.planes[i].distanceToPoint(p) < -r) return false; return true }); mesh.visible = seen || !mesh.layers.mask; mesh.userData.casting = !mesh.visible }, step(worlds, dt, colourOf, played) { // worlds: colossal ones that are up, nearest first
    if(played) stroke.set(played); else stroke.fill(0)
    for (let i = 0; i < FLIGHTS; i++) if (held[i] && (!worlds.includes(held[i]) || worlds.indexOf(held[i]) >= FLIGHTS + 1)) { size[i] = Math.max(0, size[i] - dt * .5); if (!size[i]) held[i] = null } else if (held[i]) size[i] = Math.min(1, size[i] + dt * .4)
    for (const w of worlds.slice(0, FLIGHTS)) if (!held.includes(w)) { const i = held.indexOf(null); if (i < 0) break; held[i] = w; size[i] = dt > 1 ? 1 : 0 }
    held.forEach((w, i) => { if (w) { home[i].set(w.x, w.y, w.z, w.R); tint[i].set(...colourOf(w), Math.floor(size[i] * 100) + hash(w.seed, 77) * .98) } else tint[i].w = 0 }); mesh.userData.up = mesh.visible = held.some(Boolean); if (!mesh.visible) mesh.userData.casting = false },
  dispose() { g.dispose(); material.dispose() }}
}

export function createCrossing(THREE, {shared, glsl, skin}) {
  const vec = n => Array.from({length: n}, () => new THREE.Vector3()), ends = {uA: vec(THREADS), uB: vec(THREADS), uAn: vec(THREADS), uBn: vec(THREADS)}, own = {uCrossStroke:{value:new Float32Array(3)}, uK: {value: 0}, uFat: {value: .05}, uBodyA: {value: new THREE.Vector3()}, uBodyB: {value: new THREE.Vector3()}, uLampA: {value: new THREE.Vector3()}, uLampB: {value: new THREE.Vector3()}}
  for (const k in ends) own[k] = {value: ends[k]}
  const common = glsl + HEAD + /* glsl */`
uniform vec3 uA[${THREADS}],uB[${THREADS}],uAn[${THREADS}],uBn[${THREADS}],uBodyA,uBodyB,uLampA,uLampB; uniform float uK,uFat; uniform mediump vec3 uCrossStroke;
vec3 along(int i,float t){ // leaves one ground along its normal, comes down along the other's, and sways a little
  vec3 a=uA[i],b=uB[i]; float L=distance(a,b)*.9+.6,s=t*t*(3.-2.*t),h1=t*(1.-t)*(1.-t),h2=t*t*(1.-t),f=float(i);
  return mix(a,b,s)+uAn[i]*L*h1+uBn[i]*L*h2+sin(t*3.1416)*L*.035*vec3(sin(uTime*.31+f*2.),sin(uTime*.27+f*3.1),cos(uTime*.29+f*1.7))+sin(t*3.1416)*L*(vec3(0.,.04,0.)*uCrossStroke.x+vec3(.054,0.,.072)*uCrossStroke.z); }
float grown(int i){ return clamp(uK*1.5-.5*fract(float(i)*.618),0.,1.); }`
  // threads: from both grounds at once, meeting in the middle
  const seg = 44, sides = 6, tube = new THREE.InstancedBufferGeometry(), P = [], I = []
  for (let s = 0; s <= seg; s++) for (let j = 0; j < sides; j++) P.push(s / seg, j / sides * TAU, 0)
  for (let s = 0; s < seg; s++) for (let j = 0; j < sides; j++) { const a = s * sides + j, b = s * sides + (j + 1) % sides; I.push(a, a + sides, b, b, a + sides, b + sides) }
  tube.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); tube.setIndex(I); tube.setAttribute("nth", new THREE.InstancedBufferAttribute(new Float32Array(THREADS).map((_, i) => i), 1)); tube.instanceCount = THREADS
  const threadMaterial = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...shared, ...own}, fragmentShader: glsl + skin + FRAGMENT, vertexShader: common + /* glsl */`
attribute float nth;
void main(){
  int i=int(nth); float g=grown(i),u=position.x,t=u<.5?u*g:1.-(1.-u)*g; vec3 c=along(i,t),d=normalize(along(i,t+.01)-along(i,t-.01)),x=normalize(cross(d,vec3(.31,.9,.2))),y=cross(d,x);
  float r=uFat*(.55+.9*fract(nth*.37))*(1.+1.6*pow(abs(t*2.-1.),8.))*mix(smoothstep(0.,.05,abs(u-.5)),1.,step(.999,g))*step(.001,g); vN=x*cos(position.y)+y*sin(position.y); vP=c+vN*r;
  vBody=mix(uBodyA,uBodyB,smoothstep(.25,.75,t+.2*sin(nth*4.))); float run=pow(max(0.,sin(t*7.-uTime*.9*(mod(nth,2.)<1.?1.:-1.)+nth*2.)),14.); vGlow=mix(uLampA,uLampB,t)*(.05+.55*run)*g; vForm=vN; vNear=.7;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`})
  // petals: they travel the same ways, loose and turning
  const leaf = new THREE.InstancedBufferGeometry(), Q = [], J = [], nv = 4, seats = new Float32Array(PETALS * 4)
  for (let j = 0; j <= nv; j++) for (let i = -1; i <= 1; i++) { const y = j / nv; Q.push(i * .36 * Math.sin((.06 + .88 * y) * Math.PI) ** .8, y - .5, .22 * Math.sin(y * 2.6) + .1 * i * i) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; J.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) }
  for (let i = 0; i < PETALS; i++) seats.set([i % THREADS, hash(i, 1, 4), hash(i, 2, 4), hash(i, 3, 4)], i * 4)
  leaf.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Q), 3)); leaf.setIndex(J); leaf.computeVertexNormals(); leaf.setAttribute("seat", new THREE.InstancedBufferAttribute(seats, 4)); leaf.instanceCount = PETALS
  const petalMaterial = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {...shared, ...own}, fragmentShader: glsl + skin + FRAGMENT, vertexShader: common + /* glsl */`
attribute vec4 seat;
void main(){
  int i=int(seat.x); bool back=seat.z>.5; float p=fract(seat.y+uTime*(.018+.014*seat.w)),t=back?1.-p:p,g=grown(i),show=smoothstep(0.,.08,p)*smoothstep(1.,.9,p)*smoothstep(p-.05,p+.05,g*1.1);
  vec3 off=(vec3(fract(seat.y*17.),fract(seat.z*23.),fract(seat.w*31.))-.5)*(.5+distance(uA[i],uB[i])*.22)*2.*sin(p*3.1416)*(1.+.4*uCrossStroke.y); float a=uTime*(.5+.5*seat.w)+seat.y*40.,b=uTime*.37+seat.z*30.;
  mat3 m=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)); float size=uFat*(5.+11.*seat.w*seat.w)*show;
  vP=along(i,t)+off+m*position*size; vN=m*normal; vBody=(back?uBodyB:uBodyA)*(.75+.5*fract(seat.w*9.)); vGlow=vBody*.05; vForm=vN; vNear=.7; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`})
  const object = new THREE.Group(); for (const [g, m] of [[tube, threadMaterial], [leaf, petalMaterial]]) { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; object.add(mesh) } object.visible = false
  return {object, ends, own, THREADS, step(played){own.uCrossStroke.value.set(played)}, dispose() { tube.dispose(); leaf.dispose(); threadMaterial.dispose(); petalMaterial.dispose() }}
}
