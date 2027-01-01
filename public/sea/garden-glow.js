// A few great growths that hang free beside the path and are lit from within: a blossom, a pod wound like a shell, a fan of feathers,
// a frond that uncoils. Each stands at one edge of the picture, opens with water.burst, is left behind, and another comes at the other side.
//
// All of them are made of one thing, a blade: a thin sheet that leaves its root at an angle and bends along its length. Its closed and its
// open angles are stored, so opening is only a mix of two numbers. Every luminous line is drawn from the blade's own coordinates at the size
// of a pixel, so it stays sharp at arm's length and never shimmers far away.
const TAU = Math.PI * 2, {sin, cos, min, max, abs, sqrt, floor, hypot} = Math
const mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const BLADES = 72, PETAL = 0, FEATHER = 1, LEAF = 2, STEM = 3, THREAD = 4

// membrane, light inside, fine lines. Linear colours
const FAMILIES = { // sheet, light in the sheet, fine lines, the heart itself
  jade: [[.004, .050, .066], [.03, .66, .56], [.66, 1.30, .84], [1.60, 1.15, .34]],
  violet: [[.030, .010, .110], [.38, .13, 1.02], [1.05, .78, 1.45], [1.70, .62, .34]],
  ice: [[.005, .030, .120], [.06, .40, 1.15], [.62, 1.12, 1.50], [1.35, .55, 1.25]],
  honey: [[.100, .026, .008], [1.10, .40, .05], [1.55, 1.05, .40], [1.75, 1.30, .60]],
  plum: [[.080, .006, .060], [.88, .10, .52], [1.45, .72, .72], [1.70, .95, .30]],
}
const SUIT = {night: ["honey", "violet", "ice"], white: ["plum", "jade", "violet"], gold: ["ice", "jade", "violet"], violet: ["honey", "ice", "jade"]} // never the lead's own hot pink in front

// blade: root (angle round the axis, distance from it, height, place on the rib or -1), size (length, width, lean closed, lean open), bend (curl closed, curl open, cup, twist), look (pattern, tint, phase, eye)
const RECIPES = {
  blossom(r) {
    const n = 5 + floor(r() * 3), B = []
    for (let k = 0; k < 3; k++) for (let i = 0; i < n + (k === 0 ? 1 : 0); i++) { const m = n + (k === 0 ? 1 : 0), L = [1, .80, .56][k] * mix(.90, 1.08, r())
      B.push([(i + k * .5) / m * TAU + (r() - .5) * .16, .05, .03 * k, -1, L, L * [.40, .37, .34][k] * 7 / (n + 1.2), [.34, .24, .14][k], [1.22, .86, .48][k] + (r() - .5) * .14, -.42, [.62, .44, .22][k], .30, (r() - .5) * .5, PETAL, k / 2.6, r(), 0]) }
    for (let i = 0; i < 18; i++) B.push([i * 2.39996, .03, .06, -1, mix(.42, .72, r()), .016, .06, mix(.10, .62, sqrt(i / 18)), .1, .35, 0, 0, THREAD, 1, r(), 0])
    for (let i = 0; i < 7; i++) B.push([i * 2.39996, .05, -.02, -1, mix(1.1, 2.0, r()), .010, 2.7, 2.35, .3, .75, 0, 0, THREAD, .4, r(), 0])
    B.push([0, 0, 0, -2, 1.7, .030, 0, 0, .9, .5, 0, 0, STEM, .1, r(), 0]); return {B, rib: [0, 0, 0], heart: [.16, .52], show: .72}
  },
  pod(r) {
    const n = 9 + floor(r() * 4), B = [], turn = (r() < .5 ? -1 : 1) * mix(.9, 1.5, r())
    for (let i = 0; i < n; i++) B.push([i / n * TAU, .06, 0, -1, 1.35 * mix(.95, 1.05, r()), 2.5 / n, 1.30, 1.38, -2.75, -.75, .34, turn * .5, PETAL, .15, r(), 0])
    for (let i = 0; i < 6; i++) B.push([(i + .5) / 6 * TAU, .04, .05, -1, .80 * mix(.9, 1.1, r()), .26, .85, .80, -1.7, .1, .4, turn * .4, PETAL, .8, r(), 0])
    for (let i = 0; i < 14; i++) B.push([i * 2.39996, .02, .1, -1, mix(.4, .9, r()), .015, .05, .5 * sqrt(i / 14) + .05, .1, .3, 0, 0, THREAD, 1, r(), 0])
    for (let i = 0; i < 9; i++) B.push([i / 9 * TAU, .05, -.02, -1, mix(.8, 1.9, r()), .012, 2.95, 2.6, .1, .5, 0, 0, THREAD, .6, r(), 0])
    B.push([0, 0, 0, -2, 1.3, .034, 0, 0, -.8, -.4, 0, 0, STEM, .1, r(), 0]); return {B, rib: [0, 0, 0], heart: [.30, .60], show: .35}
  },
  fan(r) {
    const B = [], n = 11 + floor(r() * 4), eyes = r() < .6 ? 1 : 0, bow = mix(.25, .7, r())
    for (let k = 0; k < 2; k++) { const m = k ? n - 4 : n; for (let i = 0; i < m; i++) { const x = (i + .5) / m * 2 - 1, L = [1.30, .82][k] * (1 - .28 * x * x) * mix(.92, 1.06, r())
      B.push([(x < 0 ? Math.PI : 0) + (r() - .5) * .28 + k * .12, .03, .02 * k, -1, L, L * mix(.105, .135, r()), abs(x) * .30, abs(x) * 1.42, .10, bow * (.4 + abs(x)), .22, (r() - .5) * .9, FEATHER, k ? .75 : .2 + .2 * r(), r(), k ? 0 : eyes]) } }
    for (let i = 0; i < 10; i++) { const x = r() * 2 - 1; B.push([(x < 0 ? Math.PI : 0) + (r() - .5), .02, .02, -1, mix(.7, 1.5, r()), .010, abs(x) * .3, abs(x) * 1.3, .1, .9, 0, 0, THREAD, 1, r(), 0]) }
    B.push([0, 0, 0, -2, 1.2, .040, 0, 0, .7, .4, 0, 0, STEM, .1, r(), 0]); return {B, rib: [0, 0, 0], heart: [.06, .36], show: .12}
  },
  frond(r) {
    const B = [], n = 32, wide = mix(.40, .58, r())
    for (let i = 0; i < n; i++) for (const e of [0, 1]) { const s = mix(.12, .985, i / (n - 1)), L = wide * ss(-.05, .34, s) * Math.pow(max(0, 1.04 - s), .62) * mix(.94, 1.05, r()) + .03
      B.push([e * Math.PI + (r() - .5) * .12, .008, 0, s, L, L * .085 + .008, .35, 1.18 - .45 * s, -1.6 * s, .62, .30, (e ? 1 : -1) * .35, LEAF, s, r(), 0]) }
    for (let i = 0; i < 12; i++) B.push([r() * TAU, .01, 0, mix(.2, .95, r()), mix(.12, .34, r()), .008, .5, 1.2, .2, .8, 0, 0, THREAD, 1, r(), 0])
    B.push([0, 0, 0, -3, 1, .024, 0, 0, 0, 0, 0, 0, STEM, .3, r(), 0]); return {B, rib: [1.75, 9.5, mix(1.1, 2.0, r())], heart: [.9, .30], show: .30}
  },
}
const KINDS = ["blossom", "fan", "pod"]

const VERT = /* glsl */`
attribute vec4 aRoot,aSize,aBend,aLook; uniform vec3 uAt,uRib; uniform vec4 uTurn; uniform float uScale,uOpen;
varying vec3 vP,vN; varying vec4 vB; flat varying vec4 vLook; varying vec3 vMore;
vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
// the rib of a frond: shut it is a tight coil, open it is one long bow
float ribTurn(float s,vec2 coil,float o){return mix(coil.x*pow(s,1.9),coil.y*s*s,o)+.05*sin(uTime*.5-s*3.);}
vec3 rib(float s,float len,vec2 coil,float o,out float a){vec3 p=vec3(0.); const int N=16; float d=s/float(N); for(int i=0;i<N;i++){a=ribTurn((float(i)+.5)*d,coil,o); p+=vec3(0.,cos(a),sin(a))*d*len;} a=ribTurn(s,coil,o); return p;}
void main(){
  float u=position.x,s=position.y,kind=aLook.x,ph=aLook.z,az=aRoot.x,o=uOpen,w,a; vec3 X=vec3(1.,0.,0.),T=vec3(0.,1.,0.),B=vec3(0.,0.,1.),at=vec3(0.),p,n;
  if(kind==3.){ // a stem: the sheet closes round into a tube
    bool own=aRoot.w<-2.5; p=own?rib(s,uRib.x,uRib.yz,o,a):rib(s,aSize.x,aBend.xy,o,a); vec3 b=vec3(0.,-sin(a),cos(a)); if(!own){p.y=-p.y; b.y=-b.y;}
    w=aSize.y*mix(1.15,.10,pow(s,1.3))*(1.+.25*exp(-s*30.)); n=X*cos(u*3.14159)+b*sin(u*3.14159); p+=n*w;
  } else {
    if(aRoot.w>=0.){ at=rib(aRoot.w,uRib.x,uRib.yz,o,a); T=vec3(0.,cos(a),sin(a)); B=vec3(0.,-sin(a),cos(a)); o=clamp(o*1.5-aRoot.w*.5,0.,1.1); }
    vec3 R=X*cos(az)+B*sin(az),W=-X*sin(az)+B*cos(az); p=at+R*aRoot.y+T*aRoot.z;
    float lean=mix(aSize.z,aSize.w,o),curl=mix(aBend.x,aBend.y,o),sway=.055*sin(uTime*(.42+.2*ph)+ph*40.); const int N=11; float d=s/float(N);
    #define ANGLE(x) (lean+curl*(x)*(.35+.65*(x))+(sway+.05*sin(uTime*.7-(x)*4.+ph*17.)*(x))*(x)*(kind==4.?3.4:1.))
    for(int i=0;i<N;i++){ float x=(float(i)+.5)*d; a=ANGLE(x); p+=(R*sin(a)+T*cos(a))*d*aSize.x; }
    a=ANGLE(s); vec3 t=R*sin(a)+T*cos(a); n=R*cos(a)-T*sin(a);
    float f; // the outline
    if(kind==0.) f=pow(max(sin(3.14159*min(.035+.965*pow(s,.86),1.)),0.),.62)*(1.+.05*sin(s*17.+ph*30.));
    else if(kind==1.) f=(.10+.90*smoothstep(.06,.34,s))*sqrt(max(1.-pow(s,5.),0.))*mix(1.,.72,s);
    else if(kind==2.) f=pow(max(sin(3.14159*min(.05+.95*pow(s,.8),1.)),0.),.75);
    else f=.45*(1.-.6*s)+1.0*exp(-pow(abs((s-.975)/.016),2.));
    w=aSize.y*f; float tw=aBend.w*s*(1.6-.6*min(o,1.))+(kind==4.?s*3.:0.),ct=cos(tw),st=sin(tw); vec3 W2=W*ct+n*st; n=n*ct-W*st;
    float cup=aBend.z*(kind==0.?mix(1.5,1.,min(o,1.)):1.); p+=W2*u*w-n*cup*u*u*w; n=normalize(n+2.*cup*u*W2);
    if(kind==0.){ float e=u*u*smoothstep(.25,.9,s); p+=n*e*w*.13*sin(s*15.+ph*20.+u*1.5+uTime*.35); n=normalize(n-t*e*.35*cos(s*15.+ph*20.+u*1.5+uTime*.35)); }
  }
  vP=uAt+spin(p,uTurn)*uScale; vN=spin(n,uTurn); vB=vec4(u,s,w*uScale,length(p)); vLook=aLook; vMore=vec3(aSize.x*uScale,aRoot.w,o);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`
const FRAG = /* glsl */`
uniform vec3 uBody,uGlow,uLine,uCore; uniform vec4 uHeart; uniform mediump vec4 uLampWay; uniform float uShine,uSeed; varying vec3 vP,vN; varying vec4 vB; flat varying vec4 vLook; varying vec3 vMore;
float hash1(float x){return fract(sin(x*127.1+uSeed)*43758.5);}
// a luminous line at every whole x, w wide. Finer than a pixel it melts into its own mean.
float ln(float x,float w){float e=fwidth(x),f=abs(fract(x-.5)-.5); return mix(smoothstep(w+e*.75,max(w-e*.75,0.),f)*min(1.,w/max(e*.5,1e-4)+.35),w*2.,smoothstep(.35,.9,e));}
float at0(float x,float w){float e=fwidth(x); return smoothstep(w+e,max(w-e,0.),abs(x));}
void main(){
  float u=vB.x,s=vB.y,kind=vLook.x,ph=vLook.z,A=abs(u),alpha=1.,lines=0.,fine=0.,edge=0.,eye=0.,thin=.8; vec3 V=normalize(cameraPosition-vP),N=normalize(vN); if(!gl_FrontFacing)N=-N;
  if(kind==0.){ // a petal: lines run from the root to the tip, fork half way, and a fine net joins them
    float q=pow(A,.88)*5.,k=q+.10*sin(s*9.+ph*20.+floor(q)*2.),fork=smoothstep(.26,.42,s);
    lines=max(ln(k,.055*(1.25-.75*s)),fork*ln(k*2.,.050*(1.2-.7*s))*.75); lines=max(lines,at0(u,.030*(1.2-s)));
    float cross=s*vMore.x*9.+.55*sin(k*6.283*1.)+hash1(floor(k*2.)+ph*9.)*3.; fine=ln(cross,.045)*.5+ln(cross*2.+k*3.,.05)*.25; edge=smoothstep(.90,.985,A); }
  else if(kind==1.){ // a feather: a bright shaft and slanting barbs that part here and there
    float b=s*54.-A*7.5*(1.1-.5*s),tuft=floor(b/6.+ph*7.),gap=abs(fract(b/6.+ph*7.)-.5),h=hash1(tuft+ph*31.+step(0.,u)*17.),open=smoothstep(.40+.45*h,1.,A);
    lines=max(at0(u,.045*(1.15-s)+.006),ln(b,.13)*.62*smoothstep(.02,.12,A)); fine=ln(b*2.,.12)*.35; edge=smoothstep(.86,.98,A)*.8;
    float slit=(gap-(.5-.17*open))/max(fwidth(b/6.),1e-3); alpha=mix(1.,clamp(.5-slit,0.,1.),step(.001,open)); alpha*=smoothstep(1.,.90+.08*h,A+.06*sin(b*6.283));
    if(vLook.w>.5){ float d=length(vec2(u*.62*(1.+.3*s),(s-.83)*5.6)),e=fwidth(d); eye=smoothstep(.20+e,.20-e,d)+smoothstep(.05+e,.03,abs(d-.34))*.8+smoothstep(.03+e,.012,abs(d-.50))*.6; } }
  else if(kind==2.){ float b=s*vMore.x*13.-A*1.7; lines=max(at0(u,.07*(1.2-s)),ln(b,.085)*.7); fine=ln(b*3.+A*3.,.09)*.35; edge=smoothstep(.80,.97,A); }
  else if(kind==3.){ lines=ln(u*4.+s*2.5,.09)*.55*smoothstep(1.,.5,s); fine=ln(s*vMore.x*4.+u,.05)*.4; thin=.3; }
  else { lines=.45+1.6*smoothstep(.94,.975,s); thin=1.; }
  alpha*=smoothstep(.45,1.7,distance(vP,cameraPosition)); if(alpha<.02) discard;
  // The light sits in the heart of the growth and travels out along the blades, so it is strongest at the root.
  float r2=vB.w*vB.w,core=exp(-r2*mix(16.,7.5,uShine)),near=exp(-r2*mix(5.,2.0,uShine)),nv=abs(dot(N,V)),veil=1.-nv; if(kind==2.||kind==3.){ core*=.4; near=max(near,.32+.28*sin(vMore.y*5.-uTime*.6)); }
  float run=.72+.28*sin(s*5.-uTime*1.1+ph*6.283)+.35*uLow*sin(s*4.-uTime*2.+ph*3.),wash=.62+.55*sin(s*7.+ph*33.+2.*sin(u*2.2+ph*9.)); // the sheet is not equally thick everywhere
  vec3 line=mix(mix(uLine,uGlow*1.5,.40*s),uCore*1.1,core*.8),glow=mix(uGlow,uCore,min(core*1.15,1.));
  float ao=mix(.35,1.,smoothstep(0.,.35,s)),pale=uPale;
  vec3 body=mix(uBody*mix(1.,2.2,pale),uGlow*.30,.08+.22*s*s); body*=1.-.30*lines*pale;
  vec3 c=seaLight(body*(.86+.14*fine),N,V,vP,thin,ao);
  mediump float facing=dot(N,uLampWay.xyz),side=mix(1.,mix(.14,1.25,smoothstep(-.1,.75,mix(facing,abs(facing),.35*thin))),uLampWay.w); c*=side; // lit from the one side everything is lit from; its own light is a small lamp beside that
  float power=mix(.26,1.,uShine)*mix(.28,.9,min(side,1.));
  c+=glow*power*(core*1.25+near*.62+.07+.30*veil*veil+.16*pow(s,3.))*(.45+.55*nv)*wash*run*(kind==3.?.3:kind==1.?2.2:1.)*mix(1.,.45,pale);
  c+=line*power*(lines*(.46+1.30*near)+fine*(.16+.46*near)+edge*(.60+.9*veil))*(kind==1.?1.9:1.)*run*mix(1.,.62,pale);
  c+=mix(uLine,uGlow.brg*1.3,step(.6,eye))*eye*power*.8;
  gl_FragColor=vec4(max(seaFog(c,vP),0.),alpha);
}`
const HALO_V = `uniform vec3 uAt; uniform vec4 uTurn,uHeart; uniform float uScale; varying vec2 q; varying vec3 vP;
vec3 spin(vec3 v,vec4 r){return v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}
void main(){ q=position.xy; vec3 c=uAt+spin(vec3(0.,uHeart.x,0.),uTurn)*uScale,d=normalize(cameraPosition-c); vec4 v=viewMatrix*vec4(c+d*uScale*.12,1.); v.xy+=q*uScale*uHeart.y*1.7; vP=c; gl_Position=projectionMatrix*v; }`
const HALO_F = `uniform vec3 uGlow,uLine,uCore; uniform float uShine; varying vec2 q; varying vec3 vP;
void main(){ float r=length(q),e=max(1.-r,0.); e*=e; float k=exp(-r*r*90.); vec3 c=(mix(uGlow,uCore,.6)*(e*e*.60)+mix(uCore,vec3(1.3),.4)*k*1.4)*mix(.25,1.,uShine)*smoothstep(1.5,4.,distance(vP,cameraPosition))*mix(.25,1.,smoothstep(34.,12.,distance(vP,cameraPosition))); gl_FragColor=seaGlow(seaFade(c,vP)); }`

/** How much of a drum stroke a growth of this size may show so many metres before the lens. Right at the glass its leaves would cross half the picture from one picture to the next. */
export const calmNear = (ahead, size) => ss(1.3, 3, ahead / size)
export function createGlow({THREE, water, camera, quality, seed, lampWay}) {
  let state = Math.imul(seed + 7, 0x9E3779B1) >>> 0
  const random = () => { state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const object = new THREE.Group(), strong = quality.name !== "phone", grid = (nu, nv) => { const p = [], I = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(i / nu * 2 - 1, 1 - (1 - j / nv) ** 1.25, 0)
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b) }
    return {p: new THREE.Float32BufferAttribute(p, 3), I} }
  const sheet = strong ? grid(10, 28) : grid(6, 16), quad = new THREE.PlaneGeometry(2, 2)
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), aim = new THREE.Vector3(), M = new THREE.Matrix4(), S1 = new THREE.Vector3(), Q = new THREE.Quaternion(), T4 = new THREE.Quaternion(), S = new THREE.Vector3()
  const slots = [0, 1, 2, 3].map(index => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", sheet.p); g.setIndex(sheet.I); g.instanceCount = 0
    const sets = ["aRoot", "aSize", "aBend", "aLook"].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(BLADES * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a })
    const own = {uAt: {value: new THREE.Vector3()}, uTurn: {value: new THREE.Vector4(0, 0, 0, 1)}, uScale: {value: 0}, uOpen: {value: 0}, uShine: {value: 0}, uSeed: {value: index * 3.7}, uRib: {value: new THREE.Vector3()}, uHeart: {value: new THREE.Vector4()},
      uBody: {value: new THREE.Vector3()}, uGlow: {value: new THREE.Vector3()}, uLine: {value: new THREE.Vector3()}, uCore: {value: new THREE.Vector3()}}, uniforms = {...water.uniforms, ...own, uLampWay: lampWay}
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, vertexShader: water.glsl + VERT, fragmentShader: water.glsl + FRAG, side: THREE.DoubleSide, alphaToCoverage: true}))
    const halo = new THREE.Mesh(quad, new THREE.ShaderMaterial({uniforms, vertexShader: water.glsl + HALO_V /* so that it is carried with the body */, fragmentShader: water.glsl + HALO_F, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}))
    mesh.frustumCulled = halo.frustumCulled = false; mesh.userData.shadow = halo.userData.shadow = false; mesh.renderOrder = 4; halo.renderOrder = 60; object.add(mesh, halo)
    return {index, mesh, halo, g, sets, own, live: false, at: own.uAt.value, vel: new THREE.Vector3(), flow: new THREE.Vector3(), last: new THREE.Vector3(), turn: new THREE.Quaternion(), place: null, size: 1, grow: 0, open: 0, rush: 0, age: 0, gone: 0, wait: 0, kind: "", family: ""}
  })
  // Where each one stands: depth in metres, length of a blade there, and how long it stays with us. Only the first and last are near.
  const ROLE = [{deep: [6.5, 8.5], size: [3.0, 3.9], stay: [5, 7.5]}, {deep: [15, 20], size: [5.0, 6.6], stay: [12, 17]}, {deep: [30, 40], size: [9, 13], stay: [16, 22]}, {deep: [7.5, 10], size: [2.8, 3.6], stay: [7, 10]}]
  const past = new Float32Array(48); let tick = 0, own = 0, lastKind = "", lastSide = 1, started = false
  const basis = () => { X.set(1, 0, 0).applyQuaternion(camera.quaternion); Y.set(0, 1, 0).applyQuaternion(camera.quaternion); Z.set(0, 0, -1).applyQuaternion(camera.quaternion) }
  const goal = (g, out) => { const p = g.place, h = Math.tan(camera.fov * Math.PI / 360) * p.deep, w = h * camera.aspect; return out.copy(camera.position).addScaledVector(Z, p.deep).addScaledVector(X, p.x * w).addScaledVector(Y, p.y * h) }
  // The frame a growth wants: its axis leans into the picture and, by p.show, toward the lens.
  const face = (g, out) => { const p = g.place; U.copy(X).multiplyScalar(p.ax).addScaledVector(Y, p.ay).normalize().multiplyScalar(1 - p.show * .45).addScaledVector(Z, -p.show).normalize()
    F.copy(Z).negate(); F.addScaledVector(U, -F.dot(U)).normalize(); R.crossVectors(U, F); M.makeBasis(R, U, F); return out.setFromRotationMatrix(M).multiply(Q.setFromAxisAngle(S.set(0, 1, 0), p.roll)) }
  const songOf = () => (water.opening ?? 0) * 7 + (water.cues ?? []).reduce((a, c) => a + Math.round(c.t * 10), 0)
  // How far a new growth would stand in front of the others, in half heights of the picture.
  const crowded = (g, deep, x, y, tan) => slots.reduce((a, o) => { if (o === g || !o.live) return a; S.copy(o.at).sub(camera.position); const z = S.dot(Z); if (z < 2) return a
    return a + max(0, (g.size / deep + o.size / z) * .7 / tan - hypot(x * camera.aspect - S.dot(X) / z / tan, y - S.dot(Y) / z / tan)) }, 0)
  const word = {}; let hot = 0 // how far the last one asked about reaches over the lead
  // How much of the lead, the wonder on stage or the burning body a growth covers, in half heights of the picture, seen from (px, py) at this depth.
  const cover = (g, lead, px, py, deep, tan) => {
    const p = g.place, l = hypot(p.ax, p.ay) || 1, r = g.size / (deep * tan), reach = r * .45 * (1 - min(1, p.show)); let own = r * mix(.42, .66, min(1, p.show)); px += p.ax / l * reach; py += p.ay / l * reach
    const over = (x, y, z, radius, part, behind) => { S.set(x, y, z).sub(camera.position); const d = S.dot(Z); if (d < 1 || !behind && d < deep) return 0; return max(0, own + min(1.15, radius / (d * tan)) * part - hypot(px - S.dot(X) / (d * tan), py - S.dot(Y) / (d * tan))) }
    const stage = water.stage, sun = water.sun
    const wonder = max( stage?.id >= 0 && stage.radius > 1.5 ? over(stage.x, stage.y, stage.z, stage.radius, .85) : 0, sun?.power > .05 ? over(sun.x, sun.y, sun.z, sun.radius, .8) * .8 : 0)
    px -= p.ax / l * reach * .5; py -= p.ay / l * reach * .5; own = r * .95; return max(wonder, (hot = over(lead.x, lead.y, lead.z, camera.aspect < 1 ? 3.2 : 1.9, 1, true)) * 3) // toward the lead every kind counts at its full spread
  }
  function plant(g, lead, first) {
    if (first && g.index === 0) state = Math.imul(state ^ songOf() + 1, 0x85EBCA6B) >>> 0
    const role = ROLE[g.index], opening = songOf(); basis(); S.copy(lead).sub(camera.position); const off = S.dot(X) / max(1, S.dot(Z)) / Math.tan(camera.fov * Math.PI / 360) / camera.aspect, offY = S.dot(Y) / max(1, S.dot(Z)) / Math.tan(camera.fov * Math.PI / 360)
    let side = g.index === 0 ? (abs(off) > .06 ? -Math.sign(off) : -lastSide) : g.index === 1 ? -(slots[0].place?.side ?? 1) : random() < .5 ? -1 : 1; if (g.index === 0) lastSide = side
    let kinds = KINDS.filter(k => k !== lastKind && !slots.some(o => o !== g && o.live && o.kind === k)); g.kind = first ? KINDS[(opening + seed + g.index) % KINDS.length] : kinds[floor(random() * kinds.length)] ?? KINDS.find(k => k !== lastKind); lastKind = g.kind
    const m = water.medium, medium = ["night", "white", "gold", "violet"].reduce((a, b) => m[b] > m[a] ? b : a), suits = SUIT[medium].filter(f => (medium !== "violet" || f !== "honey" || g.index === 2) && !slots.some(o => o !== g && o.live && o.family === f)); g.family = suits[floor(random() * suits.length)] ?? "jade"
    g.size = mix(...role.size, random()) * (g.kind === "frond" ? 1.15 : 1) * (camera.aspect < 1 ? .68 : 1); const {B, rib, heart, show} = RECIPES[g.kind](random)
    const near0 = g.index === 0 || g.index === 3, tan = Math.tan(camera.fov * Math.PI / 360); let best = null, hides = 0; const spare = near0 ? .30 : .06; for (let n = 0; n < 28; n++) { const deep = mix(...role.deep, random()), s = n % 3 === 2 ? -side : side, near = g.index === 0 || g.index === 3, y = near ? (camera.aspect < 1 ? (random() < .5 ? -1 : 1) * mix(.72, 1, random()) : mix(-.85, .85, random())) : mix(-.8, .8, random()), x = s * (near ? mix(.86, 1.02, random()) : g.index === 1 ? mix(.45, .80 + n * .012, random()) : mix(.3, .95, random()))
      g.place = {deep, x, y, side: s, ax: -s * (near ? 1 : .6), ay: near ? -y * .7 + (random() - .5) * .5 : mix(-.7, 1, random()), show: show * mix(.8, 1.1, random()), roll: g.kind === "fan" ? (random() - .5) * .5 : g.kind === "frond" ? mix(.5, 1.0, random()) * (random() < .5 ? -1 : 1) : random() * TAU}
      goal(g, aim); const room = (water.clear?.(aim.x, aim.y, aim.z) ?? 60) - g.size * .8 - (n % 3 === 2 ? .5 : 0) - 40 * (hides = max(0, cover(g, lead, g.place.x * camera.aspect, y, deep, tan) - (hot > 0 ? 0 : spare))) - 16 * crowded(g, deep, g.place.x, y, tan); if (!best || room > best.room) best = {room, hides, place: g.place}; if (room > 0) break }
    g.place = best.place; if (best.hides > .12) { g.live = false; g.wait = .7; return } // no free place in this picture: none is better than one in the way
    goal(g, g.at); if (!first) g.at.addScaledVector(X, g.place.side * g.size * .9) // it comes in from beyond the edge
    g.place.side = Math.sign(g.place.x) || 1; face(g, g.turn); g.vel.set(0, 0, 0); g.flow.set(0, 0, 0); g.live = true; g.off = false; g.over = 0; g.unasked = 0; g.age = 0; g.gone = 0; g.grow = first ? 1 : 0; g.open = first ? .42 : .05; g.own.uShine.value = first ? .42 : .15; g.rush = 0; g.stay = mix(...role.stay, random())
    const [body, glow, line, core] = FAMILIES[g.family]; g.own.uBody.value.set(...body); g.own.uGlow.value.set(...glow); g.own.uLine.value.set(...line); g.own.uCore.value.set(...core); g.own.uRib.value.set(...rib); g.own.uHeart.value.set(heart[0], heart[1], 0, 0); g.own.uSeed.value = random() * 9
    B.slice(0, BLADES).forEach((b, i) => { for (let k = 0; k < 4; k++) g.sets[k].array.set(b.slice(k * 4, k * 4 + 4), i * 4) }); g.sets.forEach(a => { a.needsUpdate = true }); g.g.instanceCount = min(BLADES, B.length)
  }
  return {
    object, slots,
    step(frame) {
      const {dt, music: m, lead} = frame, L = lead.position, stage = water.stage
      own += ((max(m.release, ss(.5, .85, m.level) * .8) * (1 - .8 * max(m.gather, m.hush * (m.release > .05 ? 0 : 1)))) - own) * (1 - Math.exp(-dt * (own < m.release ? 5 : .8)))
      const burst = clamp(water.burst ?? own * mix(.35, 1, frame.life)); past[tick++ % past.length] = burst
      const rest = !!stage && stage.crowd < .2 && frame.t > 3 && m.release < .5, cast = clamp(water.cast?.growth ?? 1)
      const going = (water.night?.state ?? "away") !== "away" || water.night?.soon || water.far?.holds // she is on her way to something: nothing hangs before it
      const one = !going && (water.turn?.kind === "flower" || cast > .12 && water.turn?.kind !== "guest") // the director casts the picture, and a flower also has turns of its own (garden-turn.js). One at most, near the lens: it frames the picture and everything else stands behind it
      basis()
      for (const g of slots) {
        const near = g.index === 0 || g.index === 3, wanted = g.index === 0 && one
        if (!g.live) { g.wait -= dt; if (wanted && !rest && (g.wait <= 0 || !started)) plant(g, L, !started); if (!g.live) { g.mesh.visible = g.halo.visible = false; continue } }
        g.age += dt; const held = g.age < g.stay && !rest && wanted; g.unasked = wanted ? 0 : g.unasked + dt; if (g.unasked > 1.6) g.off = true
        goal(g, aim); if (g.age <= dt * 1.5) g.last.copy(aim); g.flow.lerp(S.copy(aim).sub(g.last).multiplyScalar(1 / dt).clampLength(0, 16), 1 - Math.exp(-dt * 3)); g.last.copy(aim); S.copy(aim).sub(g.at); const away = S.length(), pull = held ? min(g.age < 4 ? 8 : near ? 4.5 : 6, away * (g.age < 4 ? 1.4 : .9)) / max(away, .01) : 0; S.multiplyScalar(pull).addScaledVector(g.flow, mix(1, near ? .80 : .62, ss(2, 5, g.age))); if (!held) S.copy(g.flow).multiplyScalar(.8).addScaledVector(X, g.place.side * (g.off || !wanted ? going ? 7 : 3.2 : near ? .9 : .5)).addScaledVector(Y, .15)
        aim.copy(g.at).sub(L); const d = aim.length(), tight = g.size * .75 + 2.2; if (d < tight) S.addScaledVector(aim, (tight - d) * 1.2 / max(d, .01)) // it keeps clear of the lead
        aim.copy(g.at).sub(camera.position); const D = aim.length(), ahead = aim.dot(Z); { const lz = max(1, S1.copy(L).sub(camera.position).dot(Z)), k = D / lz, dx = aim.dot(X) - S1.dot(X) * k, dy = aim.dot(Y) - S1.dot(Y) * k, r = hypot(dx, dy), clear = g.size * .85 + D * (near ? .10 : .17); if (ahead > 0 && r < clear) S.addScaledVector(X, (dx < 0 ? -1 : 1) * (clear - r) * (near ? .5 : .8)).addScaledVector(Y, (dy < 0 ? -1 : 1) * (clear - r) * .4) } // nor does it stand behind the lead
        if (stage && stage.id >= 0 && stage.radius > 1.5) { const z = S1.set(stage.x, stage.y, stage.z).sub(camera.position).dot(Z); if (z > (near ? ahead : 1)) { const k = D / z, dx = aim.dot(X) - S1.dot(X) * k, dy = aim.dot(Y) - S1.dot(Y) * k, q = hypot(dx, dy), clear = g.size * (near ? .55 : .7) + min(stage.radius * k, D * .5) * (near ? .7 : 1); if (q < clear) S.addScaledVector(X, dx / max(q, .1) * (clear - q) * .5).addScaledVector(Y, dy / max(q, .1) * (clear - q) * .5) } } // or across the wonder on stage

        if (D < g.size * .9 + 1) S.addScaledVector(X, g.place.side * (g.size * .9 + 1 - D) * 1.4)
        g.vel.lerp(S, 1 - Math.exp(-dt * 2.2)); g.at.addScaledVector(g.vel, dt)
        if (held) g.turn.slerp(face(g, T4), 1 - Math.exp(-dt * .22)); g.turn.multiply(Q.setFromAxisAngle(S.set(0, 1, 0), g.kind === "fan" || g.kind === "frond" ? 0 : dt * .05))
        const h = Math.tan(camera.fov * Math.PI / 360) * max(ahead, .1), out = ahead < -g.size || abs(aim.dot(X)) > h * camera.aspect + g.size * 1.5 || abs(aim.dot(Y)) > h + g.size * 1.5 || D > 62; g.gone = out && g.age > 3 ? g.gone + dt : 0
        const room = water.clear?.(g.at.x, g.at.y, g.at.z) ?? 60, tan = Math.tan(camera.fov * Math.PI / 360), hides = ahead > 1 ? cover(g, L, aim.dot(X) / (ahead * tan), aim.dot(Y) / (ahead * tan), ahead, tan) : 0
        g.over = hides > (near ? .26 : .12) ? g.over + dt : max(0, g.over - dt); if (g.over > .15 || hides > 0 && hot > .05) g.off = true // in the way: it folds and goes
        const ends = g.off || g.age > g.stay + 9 || rest && g.age > 1
        g.grow = clamp(g.grow + dt * (g.off ? hot > 0 ? -2.6 : -1.1 : ends ? -.42 : .62)); if (g.gone > .25 || ends && g.grow <= 0) { g.live = false; g.wait = near ? .1 : .8 + random(); g.mesh.visible = g.halo.visible = false; continue }
        // The burst reaches the near ones first and the far ones up to half a second later.
        const b = past[(tick - 1 - floor(min(46, D * .8)) + past.length * 4) % past.length], want = rest || g.off ? .10 : mix(.16 + .20 * frame.life, 1, b)
        g.rush += ((want - g.open) * 26 - g.rush * 6.6) * dt; g.open += clamp(g.rush, -1.4, 1.7) * dt
        // The drums: each waits half shut, and the kick springs it open. A fan answers a snare that stands alone as well.
        const hit = (water.pulse?.at?.(water.pulse.late(d), word)[g.kind === "fan" ? "snap" : "bow"] ?? 0) * (g.off ? 0 : 1) * calmNear(ahead, g.size), sprung = hit > 0 ? .42 * hit : .30 * hit
        const u = g.own; u.uTurn.value.set(g.turn.x, g.turn.y, g.turn.z, g.turn.w); u.uScale.value = g.size * (1 + .10 * hit) * ss(0, 1, g.grow) * ss(-.6, .6, room + g.size * .1); u.uOpen.value = clamp(g.open + sprung, 0, 1.1); u.uShine.value += (clamp(rest ? .16 : .30 + .16 * frame.life + .60 * b) - u.uShine.value) * (1 - Math.exp(-dt * 5))
        g.mesh.visible = g.halo.visible = !out && u.uScale.value > .02
      }
      started = true
    },
    dispose() { for (const g of slots) { g.g.dispose(); g.mesh.material.dispose(); g.halo.material.dispose() } quad.dispose() },
  }
}
