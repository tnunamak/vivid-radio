// The petals of light of a song's big moments (moment.js): one mesh of one leaf, drawn some hundred times with one call. Where each of them is, is worked
// out on the card from the time alone, so they cost the processor nothing and replay exactly. Its colour is worked out at its corners, so a dot costs nothing either.
const FORMS = ["bloom", "leap", "away", "ring", "wheel"], LIVES = 4.6
const COLOURS = [[[.03, .85, .80], [1.35, .98, .10]], [[.06, .20, 1.45], [.30, 1.25, .72]], [[1.45, 1.10, .55], [.02, .70, .95]], [[.55, 1.25, .08], [.05, .30, 1.35]]]

const WHERE = /* glsl */`attribute vec4 aS; uniform vec3 uAt,uFrom,uE1,uE2,uN,uA,uB; uniform vec4 uGo; uniform float uSpin,uBig; varying mediump vec3 vC;
vec3 around(float a){return uE1*cos(a)+uE2*sin(a);}
// Drawn in from everywhere, they stand round the lead like the clock of a dandelion. h: how far the breath is drawn, 0..1
vec3 ball(float h,float time){
  float e=smoothstep(aS.w*.4,.55+aS.w*.4,h),R=mix(13.+14.*aS.x,3.1+.5*step(.5,aS.w),e),a=6.2832*aS.y+uSpin*(2.6*(1.-e)+time*.22),q=sqrt(1.-aS.z*aS.z); return vec3(cos(a)*q,aS.z,sin(a)*q)*R; }
// And where the moment sends them, u seconds after it. The first leap is wide, and then they travel on, so that the form is seen to grow.
vec3 sent(vec3 b,float u){
  float a=6.2832*aS.y,x=aS.x;
  if(uGo.z<.5)return normalize(b)*(6.+9.*x+(2.+6.*x)*u);
  if(uGo.z<1.5)return uN*(22.*x-3.)+around(a+uSpin*(4.*x+.7*u))*(1.2+3.*x*x+(.4+2.6*x*x)*u)-vec3(0.,.7*u*u*x,0.);
  if(uGo.z<2.5)return uN*(48.*x-8.+4.*u)+around(a+uSpin*(3.*x+.5*u))*(2.6+.9*aS.w+.5*u);
  if(uGo.z<3.5){float two=step(.6,x); return around(a+uSpin*(.3*u*(1.-2.*two)))*(mix(6.5,3.6,two)+(aS.w-.5)*1.1+mix(4.6,2.4,two)*u+mix(1.6,.7,two)*u*u)+uN*aS.z*.7;}
  float r=2.4+(9.+1.6*u)*sqrt(x),arm=floor(aS.w*2.999)*2.0944; return around(arm+(aS.y-.5)*.8-uSpin*r*.24+uSpin*3.4*(1.-exp(-.6*u)))*r+uN*aS.z*.8; }
vec3 where(float h,float u,float time){
  vec3 b=ball(h,time); if(u<=0.)return uAt+b; float w=u*(6.4-1.6*aS.w); return uFrom+mix(b,sent(b,u),1.-(1.+w)*exp(-w)); }
`
export function createPetals({THREE, water, quality, seed}) {
  const count = quality?.detail < 1 ? 420 : 760, v = () => ({value: new THREE.Vector3()}), own = {uAt: v(), uFrom: v(), uE1: v(), uE2: v(), uN: v(), uA: v(), uB: v(), uGo: {value: new THREE.Vector4(0, -1, 0, 1)}, uSpin: {value: 1}, uBig: {value: 1}}
  const P = [], I = [], S = [], LONG = 4 // one leaf, folded along its middle
  for (let i = 0; i <= LONG; i++) { const x = i / LONG, w = .23 * Math.sin(Math.PI * x ** .8) ** .8; for (const y of [-1, 0, 1]) P.push(x - .5, y * w, Math.abs(y) * w * .55 - .22 * (x - .5) ** 2); if (i < LONG) for (const j of [0, 1]) { const a = i * 3 + j; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4) } }
  let s = seed ^ 0x51f15e; const random = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; let h = Math.imul(s ^ s >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 2 ** 32 }
  for (let i = 0; i < count; i++) { const j = i * 263 % count; S.push((i + random()) / count, j * .618034 % 1, 1 - 2 * (j + .5) / count, random()) } // evenly over a ball, and in no order from the inside out
  const leaf = new THREE.InstancedBufferGeometry(); leaf.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); leaf.setIndex(I); leaf.setAttribute("aS", new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); leaf.instanceCount = count
  const stuff = new THREE.ShaderMaterial({name: "moment", side: THREE.DoubleSide, uniforms: {...water.uniforms, ...own}, vertexShader: water.glsl + WHERE + /* glsl */`
void main(){
  float h=uGo.x,u=uGo.y; vec3 c=where(h,u,uTime),v=where(min(1.,h+.02),u>0.?u+.04:u,uTime+.04)-c; float fast=length(v)*25.;
  vec3 X=normalize(mix(normalize(v+vec3(1e-4,2e-4,0.)),normalize(c-uAt),u>0.?1.-smoothstep(0.,.18,u):smoothstep(.45,.95,h))+vec3(1e-3)),Y=normalize(cross(X,vec3(.31,.9,.29))),Z=cross(X,Y); float roll=6.2832*aS.w+uTime*(.6+1.6*aS.y),cr=cos(roll),sr=sin(roll); vec3 y=Y*cr+Z*sr,z=Z*cr-Y*sr;
  float big=u>0.?smoothstep(0.,.8,u):0.,size=mix(.55,mix(.9,1.9,aS.w*aS.w),big)*uBig*smoothstep(aS.w*.3,.3+aS.w*.3,h+step(0.,u))*(1.-smoothstep(2.4+1.*aS.y,3.6+1.*aS.y,u))*smoothstep(1.4,5.,distance(c,cameraPosition))*uGo.w;
  vec3 p=c+size*(X*position.x*(1.+min(fast*.05,1.6)*step(0.,u))+y*position.y+z*position.z),N=normalize(z+y*sign(position.y)*-.5);
  mediump float lit=.5+.5*dot(N,uSun),k=clamp(position.x+.5+.5*(aS.y-.5),0.,1.);
  vC=seaFog(mix(uA,uB,k*k*(3.-2.*k))*(.42+.85*lit*lit+.25*uLife),p); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`, fragmentShader: "varying mediump vec3 vC; void main(){gl_FragColor=vec4(vC,1.);}"})
  const object = new THREE.Mesh(leaf, stuff), e = new THREE.Vector3(); object.name = "moment"; object.frustumCulled = object.userData.shadow = false; object.visible = false; let shown = false
  return {
    object,
    gather(n, ready, share = 1) { shown = ready; leaf.instanceCount = Math.round(count * share); const [a, b] = COLOURS[((seed >>> 0) + n) % COLOURS.length]; own.uA.value.set(...a); own.uB.value.set(...b); own.uSpin.value = (seed + n) % 2 ? 1 : -1 },
    free(form, from, normal, side, size) { const N = own.uN.value.copy(normal).normalize(); e.set(0, 1, 0); if (Math.abs(N.y) > .9) e.set(1, 0, 0)
      own.uE1.value.crossVectors(N, e).normalize(); own.uE2.value.crossVectors(N, own.uE1.value); own.uFrom.value.copy(from); own.uGo.value.z = FORMS.indexOf(form); own.uBig.value = size },
    step(at, hold, age, hand) { object.visible = shown && age < LIVES && hand > .01; if (age < 0) own.uAt.value.copy(at); own.uGo.value.set(age < 0 ? hold : 1, age, own.uGo.value.z, hand) },
    hide() { object.visible = false },
    dispose() { leaf.dispose(); stuff.dispose() },
  }
}
