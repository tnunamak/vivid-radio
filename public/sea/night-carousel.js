// A round house of lamps stands in the sea on the point of a great top. Inside, under its roof, carved animals go round, and a child with a lantern stands among them. On the release the roof opens like a flower,
// the animals leave their poles and gallop up in a whirl of glass and gold, and we go back through the gate and see it from its foot to its stars. The child stands at the gate and holds the last rein.
// Afterwards the sea comes back, and it stays there, lit and turning. The house is in night-carousel-build.js, the animals in -animals.js. All is measured in carousel metres, BIG of ours each.
import {share} from "./night-join.js"
import {HER, createHer} from "./night-her.js"
import {ahead, createClock} from "./night-clock.js"
import {SKIN, makeKinds, gallop} from "./night-carousel-animals.js"
import {BIG, PLACES, SMALL, SEEN, buildCarousel} from "./night-carousel-build.js"
export const about = {name: "carousel", says: "a round house of lamps in the sea: inside carved animals go round a child with a lantern; then it opens like a flower, and they gallop up into the night in a whirl as high as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2, soft = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
// The air: the colour of the night in a direction, and how things far away sink into it. From outside it has none of its own: there the sea gives the distance
const AIR = `uniform float uBulb,uSpin,uGlow,uHaze; uniform vec3 uCar,uEye;
vec3 air(vec3 d){ float h=max(d.y,0.),c=1.-dot(d,uCar);
  vec3 a=mix(vec3(.017,.036,.098),vec3(.0045,.010,.040),smoothstep(0.,.60,h))+vec3(.026,.042,.100)*exp(-h*8.);
  return a+vec3(.34,.155,.052)*uGlow*exp(-c*230.)+vec3(.060,.030,.052)*uGlow*exp(-c*34.); }
vec3 mist(vec3 c,float far,vec3 d){ return mix(air(d),c,exp(-far*uHaze)); }
`
const NEAR = 4.3, AWAY = 66, HALF_NEAR = .78, HALF_AWAY = .62, HAZE = .0085, GATE = 7.3
// The whirl: p is the way up it, 0 at the roof and 1 over our heads. HERO is the place of the large horse in front.
const TURNS = 2.5, HERO = .80, LOW = .035, TOP = 1.16, tallAt = p => 9 + 20.5 * Math.pow(p, 1.35), wideAt = (p, fit) => (4.5 + 20 * Math.pow(p, .92)) * fit, turnAt = p => Math.PI / 2 - .16 + TAU * TURNS * (p - HERO), sizeAt = p => .95 + 3.1 * Math.pow(p / HERO, 1.5)

export function* create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.35, Math.min(1, quality?.detail ?? .7)), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .1, 900), own = [], V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  const u = {uT: {value: 0}, uSpin: {value: 0}, uBulb: {value: .7}, uUnfold: {value: 0}, uShaft: {value: 0}, uRest: {value: 0}, uGlow: {value: .5}, uSeed: {value: seed % 89 * .37}, uOpen: {value: 1}, uHaze: {value: HAZE}, uEye: {value: V3()}, uFit: {value: 1}, uRun: {value: 0}, uRein: {value: 0}, uSink: {value: 1}, uHand: {value: V3()}, uMouth: {value: V3()}, uCar: {value: V3(0, 0, -1)}}, by = V3(), her = createHer(THREE, {by, reach: 3}); Object.assign(u, her.u)
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor} // it only adds light, and hides nothing of the sea behind it
  const material = (vertexShader, fragmentShader, more) => { const glow = more?.blending === THREE.AdditiveBlending, m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more, ...(glow ? light : {})}); m.userData.glow = glow; own.push(m); return m }
  const add = (g, m, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; own.push(g); scene.add(x); return x }

  yield "air"; const sky = add(new THREE.SphereGeometry(520, 32, 20), material(`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.); }`, `${AIR}${NOISE} varying vec3 vD; uniform float uT,uSeed,uOpen;
    void main(){ vec3 d=normalize(vD); float az=atan(d.x,-d.z); vec3 c=air(d);
      float bank=noise(vec2(az*5.+uSeed+uT*.006,d.y*22.))*.6+noise(vec2(az*13.-uT*.010,d.y*50.+3.))*.4; c+=vec3(.020,.032,.070)*(bank-.35)*exp(-abs(d.y-.05)*13.);
      float hill=.016+.010*sin(az*4.+uSeed)+.006*noise(vec2(az*40.,1.)); c=mix(c,c*.50,(1.-smoothstep(-.002,.006,d.y-hill))*.8); // low far woods
      for(int i=0;i<2;i++){ vec2 g=vec2(az,asin(clamp(d.y,-1.,1.)))*(i==0?46.:88.); vec2 id=floor(g)+float(i)*17.,f=fract(g),s=vec2(hash(id+uSeed),hash(id+19.7)); float star=1.-smoothstep(.0,i==0?.085:.10,length(f-mix(vec2(.2),vec2(.8),s))); c+=vec3(.34,.44,.66)*star*step(i==0?.955:.93,hash(id+5.1))*smoothstep(.07,.30,d.y)*(i==0?1.5:.55); }
      gl_FragColor=vec4(c,1.)*uOpen; }`, {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), -5)

  // Still dark water round its foot. The house stands in it once more, upside down. From outside there is none of it: it gives way to the sea from its edge inwards, and who is under it does not see it
  yield "sky"; add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), material(`varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*${SEEN("position")}; }`, `${AIR}${NOISE}${HER} varying vec3 vW; uniform float uT,uSeed,uOpen,uShaft;
    void main(){ vec3 away=vW-uEye; float far=length(away),r=length(vW.xz),shore=12.+420.*uOpen*uOpen*uOpen,a=max(uOpen*uOpen*uOpen,(1.-smoothstep(shore*.15,shore,r))*uOpen)*mix(smoothstep(.1,1.2,uEye.y),1.,step(1.,uOpen)); if(a<.004) discard;
      vec3 d=away/far,R=vec3(d.x,max(abs(d.y),.002),d.z); float calm=exp(-far*.02),n=noise(vec2(vW.x*1.1+uT*.10,vW.z*.42-uT*.16)+uSeed)*.6+noise(vec2(vW.x*3.1-uT*.15,vW.z*1.1+uT*.2))*.4-.5; R=normalize(R+vec3(n*.10*calm,0.,0.));
      vec3 c=air(R)*mix(.62,.30,exp(-far*.03))+vec3(.0015,.004,.011);
      float flat_=max(dot(R.xz,R.xz),1e-4),t=-dot(vW.xz,R.xz)/flat_,side=length(vW.xz+R.xz*t),y=vW.y+R.y*(t-5.),on=step(0.,t)*(1.-smoothstep(5.2,9.4,side)); float lamps=.7*exp(-(y-6.)*(y-6.)*.8)+.30*(1.-smoothstep(4.8,6.2,y))+.16*exp(-max(y-6.,0.)*.5)+uShaft*.20*exp(-max(y-7.,0.)*.09);
      c+=vec3(1.9,.86,.30)*uBulb*mix(.03,.20,smoothstep(8.,40.,far))*on*lamps*(.72+1.1*n);
      float pool=exp(-max(r-8.,0.)*.34); c+=vec3(.62,.27,.082)*uBulb*pool*(.05+.14*(n+.5));
      c+=her(vW*${BIG.toFixed(2)},vec3(0.,1.,0.))*vec3(.042,.038,.050)*(.8+.9*n);
      gl_FragColor=vec4(mist(c,far*1.2,normalize(vec3(d.x,max(d.y,.004),d.z))),1.)*a; }`, {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide}), -4)

  yield "water"; const carousel = yield* buildCarousel(THREE, {material, scene, AIR})
  // The light that stands out of the open roof. Who passes before it is a dark shape.
  add(new THREE.PlaneGeometry(70, 50).translate(0, 31, 0), material(`varying vec2 vP; uniform vec3 uEye; void main(){ vP=position.xy; vec3 side=normalize(vec3(uEye.z,0.,-uEye.x)+1e-4); gl_Position=projectionMatrix*${SEEN("side*position.x+vec3(0.,position.y,0.)")}; }`, `${NOISE} varying vec2 vP; uniform float uT,uShaft,uSpin,uBulb,uSink;
    void main(){ float y=(vP.y-6.)/uSink,w=(4.2+y*.20)*mix(.6,1.,uSink),x=vP.x/w,front=uShaft*70.; float q=.72+.56*noise(vec2(x*2.6+uSpin*1.5,y*.022-uT*.10))*(.6+.8*noise(vec2(vP.x*.10-uT*.05,y*.09-uT*.22)));
      float a=(exp(-x*x*1.5)+.35*exp(-x*x*.35))*q*(1.-smoothstep(front-26.,front,y))*smoothstep(0.,2.5,y)*min(1.,uShaft*3.); vec3 c=vec3(.46,.205,.052)*exp(-y*.16)+vec3(.034,.030,.046)*exp(-y*.040); gl_FragColor=vec4(c*a*uBulb*(1.-smoothstep(22.,33.,y)),1.); }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 2)
  // The path of mist that they run on, from the roof up into the night
  { const p = [], id = [], n = 260; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
    add(g, material(`varying vec2 vP; uniform float uFit,uSink; void main(){ float p=position.x*${TOP.toFixed(2)},a=1.5708-.16+${(TAU * TURNS).toFixed(4)}*(p-${HERO}),r=(4.5+20.*pow(max(p,0.),.92))*uFit*uSink,s=(.95+3.1*pow(max(p/${HERO},0.),1.5))*uSink; vP=vec2(p,position.y); r+=position.y*s*.75; gl_Position=projectionMatrix*${SEEN("vec3(cos(a)*r,9.+20.5*uSink*pow(max(p,0.),1.35)-s*(1.25-.25*position.y),sin(a)*r)")}; }`, `${NOISE} varying vec2 vP; uniform float uT,uRun,uBulb;
    void main(){ float e=1.-vP.y*vP.y,q=noise(vec2(vP.x*34.-uT*.5,vP.y*1.6))*.6+noise(vec2(vP.x*90.-uT*.9,vP.y*3.))*.4; float a=e*e*smoothstep(.25,.85,q)*(1.-smoothstep(uRun-.10,uRun,vP.x))*smoothstep(0.,.05,vP.x)*(1.-smoothstep(.9,1.14,vP.x)); gl_FragColor=vec4(mix(vec3(.62,.27,.075),vec3(.045,.075,.19),smoothstep(.05,.75,vP.x))*a*uBulb,1.); }`, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}), 2) }

  // The last rein: from the hand of the child to the last of them
  { const p = [], id = []; for (let i = 0; i <= 24; i++) { p.push(i / 24, -1, 0, i / 24, 1, 0); if (i < 24) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
    add(g, material(`varying vec2 vP; uniform vec3 uHand,uMouth; void main(){ float s=position.x; vec3 p=mix(uHand,uMouth,s); p.y-=s*(1.-s)*3.2; vP=position.xy; vec4 v=${SEEN("p")}; vec3 way=uMouth-uHand; way.y-=(1.-2.*s)*3.2; vec2 t=(viewMatrix*vec4(way,0.)).xy; v.xy+=vec2(-t.y,t.x)/max(length(t),1e-3)*position.y*(-v.z)*.0022; gl_Position=projectionMatrix*v; }`, `varying vec2 vP; uniform float uRein; void main(){ gl_FragColor=vec4(vec3(1.9,1.15,.52)*pow(max(0.,1.-abs(vP.y)),1.5)*uRein*.8,1.); }`, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}), 4) }

  yield "mist"; const kinds = yield* makeKinds(THREE, detail * .7); for (const k of kinds) own.push(k.body, k.sky)
  // who runs: the large ones far up, close to each other; the small ones near the roof. The first of them stand on the carousel until then.
  const herd = []; { let p = HERO; while (p < TOP - .07) { herd.unshift({p}); p += sizeAt(p) * 4.3 / (TAU * TURNS * wideAt(p, 1)) } p = HERO; for (;;) { p -= sizeAt(p) * 4.3 / (TAU * TURNS * wideAt(p, 1)); if (p < LOW + .03) break; herd.push({p}) } }
  const KIND = [0, 0, 1, 0, 2, 0, 1, 0, 0, 2, 0, 1, 0, 0]; herd.forEach((h, i) => { h.kind = KIND[i % KIND.length]; h.herd = i * 3 % 8; h.own = random(); h.ring = i < PLACES ? 5.1 : 2.5; h.high = i < PLACES ? 3.02 : 4.05; h.big = i < PLACES ? .98 : .50; h.slot = i < PLACES ? i / PLACES * TAU : i < PLACES + SMALL ? (i - PLACES + .5) / SMALL * TAU : -1; h.leave = .10 + .95 * i / herd.length; h.side = (random() - .5) * .10; h.hand = 1; h.was = 0; h.nod = 0 })
  const steps = Array.from({length: 32}, () => new THREE.Vector4()), backs = Array.from({length: 8}, () => new THREE.Vector4()), hair = new THREE.Vector2(0, .45), four = Array.from({length: 8}, (_, i) => steps.slice(i * 4, i * 4 + 4))
  const troops = kinds.map((k, kind) => {
    const who = herd.filter(h => h.kind === kind), J = []; for (let j = 0; j < 8; j++) J.push(new THREE.Vector4(k.J[j * 4], k.J[j * 4 + 1], k.J[j * 4 + 2], k.J[j * 4 + 3]))
    const o = {uBulb: u.uBulb, uSpin: u.uSpin, uGlow: u.uGlow, uCar: u.uCar, uHaze: u.uHaze, uEye: u.uEye, uHerAt: u.uHerAt, uHerLight: u.uHerLight, uJ: {value: J}, uStep: {value: steps}, uBack: {value: backs}, uHair: {value: hair}, uNeck: {value: new THREE.Vector2(...k.neck)}, uKind: {value: kind}}
    const rows = ["iAt", "iTurn", "iLook"].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4).setUsage(THREE.DynamicDrawUsage); return [name, a] })
    const many = g => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); for (const [n, a] of rows) q.setAttribute(n, a); q.instanceCount = who.length; own.push(q); return q }
    const body = new THREE.ShaderMaterial({uniforms: o, side: THREE.DoubleSide, toneMapped: false, vertexShader: `${SKIN} varying vec3 vN,vW,vL; varying float vG; varying vec4 vI; void main(){ vL=position; vG=aM.y; vI=iLook; vec3 p=position,n=normal; skin(p,n); vW=p; vN=n; gl_Position=projectionMatrix*${SEEN("p")}; }`,
      fragmentShader: `${AIR}${HER} uniform float uKind; varying vec3 vN,vW,vL; varying float vG; varying vec4 vI;
      float band(float x,float w){ return 1.-smoothstep(w*.6,w,abs(x)); }
      void main(){ vec3 away=vW-uEye; float far=length(away); vec3 d=away/far,V=-d,N=normalize(vN); if(dot(N,V)<0.) N=-N;
        float gold=vG; if(uKind<.5){ gold=max(gold,max(band(vL.x-.24,.035),band(length(vL.xy-vec2(.66,.14))-.40,.030)*step(.3,vL.x))*step(-.45,vL.y)*(1.-step(.5,vL.x-.5))); gold=max(gold,band(vL.y-1.02+(vL.x-1.5)*.55,.022)*step(1.3,vL.x)); }
        vec3 L=vec3(0.,5.2,0.)-vW; float r=length(L); L/=r; float face=dot(N,L),thin=1.-abs(dot(N,V)),edge=pow(max(thin,0.),2.6)*mix(1.,.30,smoothstep(8.,26.,far)*(1.-vI.y)); vec2 rim=normalize(vW.xz+1e-4)*7.5; vec3 E=vec3(rim.x,6.,rim.y)-vW; float e=dot(E,E);
        vec3 warm=vec3(1.9,.86,.30)*uBulb,lamp=warm*(14./(r*r+14.)*1.5+.25),wood=mix(mix(vec3(.115,.088,.078),mix(vec3(.105,.046,.046),vec3(.040,.052,.100),step(.72,vI.w)),step(.42,vI.w)),vec3(.42,.22,.075),gold),c=wood*(vec3(.10,.17,.36)*(.5+.5*N.y)+lamp*max(0.,face*.7+.34)+warm*max(0.,dot(N,E/sqrt(e))*.7+.3)*1.5/(1.+e*.12));
        c+=lamp*edge*smoothstep(-.05,.75,face)*mix(1.5,1.1,gold);
        vec3 near_=her(vW*${BIG.toFixed(2)},N); c+=near_*(wood*1.4+.02)+near_*edge*.25;
        // glass: the light of the carousel comes up through it, gold below and the blue of the night above
        float up=vI.x,below=1.-smoothstep(-.85,.75,N.y+vL.y*.35); vec3 fire=warm*mix(.62,.30,smoothstep(0.,1.,up)),ice=vec3(.20,.34,.80);
        vec3 glass=mix(ice*.10,fire*mix(.42,.30,gold),below)+fire*edge*(.35+1.1*below)+ice*edge*(1.-below)*.75+gold*fire*(.05+.60*thin*thin)*mix(1.,.35,smoothstep(.6,1.,up));
        glass=mix(glass,ice*(.05+.75*edge)+gold*ice*.16,vI.z*.80); c=mix(c,glass,vI.y);
        gl_FragColor=vec4(mix(air(d),c,exp(-max(0.,far-12.)*uHaze*mix(.92,.38,vI.y))),1.); }`})
    const lines = new THREE.ShaderMaterial({uniforms: o, toneMapped: false, ...light, vertexShader: `${SKIN} attribute vec3 aK; uniform vec3 uEye; varying float vF; varying vec3 vC; void main(){ vec3 p=position,n=normal; skin(p,n); float far=length(p-uEye); if(aK.x<.01) p+=normalize(n)*far*.00085; p+=normalize(uEye-p)*.4*iAt.w; vec4 v=${SEEN("p")}; v.xy+=aK.yz*iAt.w*.27*sqrt(max(aK.x,0.)); vC=vec3(aK.yz,aK.x); vF=iLook.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying float vF; varying vec3 vC; void main(){ vec3 c; if(vC.z<.01) c=vec3(.060,.090,.175); else { float r=dot(vC.xy,vC.xy); c=vec3(2.6,2.5,2.7)*(1.-smoothstep(.0,.045,r))+vec3(.22,.28,.52)*pow(max(0.,1.-r),4.); } gl_FragColor=vec4(c*vF,1.); }`})
    lines.userData.glow = true; own.push(body, lines); const a = add(many(k.body), body), b = add(many(k.sky), lines, 5)
    return {who, rows, lines: b, J: k}
  })

  const glows = []; scene.traverse(o => { if (o.material?.userData.glow) glows.push(o.material) }); yield "glows"; share([...new Set(glows)], THREE.DoubleSide); yield "glows" // one shader for all that only glows, for most phones stop for every one
  const EMPTY = {}, tail = herd[herd.length - 1], lastOf = troops[tail.kind], FRONT = Math.PI / 2, near = a => { a = (a - FRONT) % TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a }
  let sink = 1, settle = 0, now = 0, spin = 0, pace = .1, bulb = .6, low = 0, since = -1, home = 0, last = false, flow = 0, beat = 0, go = .34, gate = 0, lean = 0, part = 0, ask = 0, guest = 99, mine = null, song = createClock(), half = HALF_NEAR, shift = -.12
  // the picture is shifted and not tilted: what stands upright stays upright. Also in resize, which the stage calls between two steps
  const lens = () => { eye.aspect = width / Math.max(1, height); eye.fov = Math.atan(half) * 360 / Math.PI; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = shift; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() }
  const look = e => { u.uEye.value.copy(e.position).divideScalar(BIG); u.uCar.value.set(0, 5.5, 0).sub(u.uEye.value).normalize() }
  const HOUSE = [-8.1, -5.7, -8.1, 8.1, 11.6, 8.1].map(x => x * BIG) // and with the whirl over it, as large as that is now: what is seen must lie in the box, or the sea takes it away
  const site = {gate: [0, 2.3 * BIG, GATE * BIG], box: HOUSE.slice(), stay: false,
    see(e, own_, open, she) { if (!mine) return; look(e); { const c = u.uHerAt.value; if (she) c.set(mix(she.x, her.at.x, own_), mix(she.y, her.at.y, own_), mix(she.z, her.at.z, own_), mix(1.15, her.radius, own_)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (Math.max(.05, she ? c.w : her.radius) * her.reach) ** 2 } u.uOpen.value = open; sky.visible = open > 0; u.uHaze.value = mix(.0006, HAZE, own_ * open); u.uGlow.value = mine.glow * open; if (own_ < 1) guest = Math.hypot(u.uEye.value.x, u.uEye.value.z) }}
  const api = {scene, eye, place: site, step({dt, music, her: h}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); now += dt; const m = music || EMPTY, gather = sat(m.gather), build = sat(m.build), ease = s => 1 - Math.exp(-dt * s), on = sat(m.release) > .05
    if (on && !last && since < 0) { since = 0; home = 0; flow = 0; if (part < .05) for (const h of herd) h.hand = Math.sign(near(spin + h.slot)) || 1 } last = on
    // if the song is taken back while we are here, all runs back softly, and the animals stand on their poles again until the next release
    if (since >= 0) { const back = !site.stay && ahead(m, since); since = back || song.tempo < .999 ? song.step(since, dt, m) : since + dt; if (back) { home = Math.max(0, home - dt / 2); if (since <= 0) { since = -1; home = 0; song.tempo = 1 } } else if (since > 4 && !site.stay) { const back = 1 - smooth((sat(m.after) - .02) / .92); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && sat(m.after) < .01) { since = -1; home = 0 } } }
    const stay = since < 0 ? 0 : 1 - soft(home), t = since < 0 ? 0 : since / 2.9, k = mix(soft(t), smooth(t), .55) * stay, late = since < 0 ? 0 : smooth((since - 3) / 12) * stay
    low += (sat(m.low) - low) * ease(1.6); gate += (gather - gate) * ease(1.8); lean += ((since < 0 ? .4 * build + .6 * gather : 0) - lean) * ease(.9)
    // The animals make way: for her when she comes in, and for us when we go back out. Then the floor stands still
    const coming = guest > 3.2 && guest < 21, leaving_ = since >= 0 && since < 2.4 && song.tempo > 0; guest = 99; ask = coming || leaving_ ? 1 : 0; if (ask && part < .002 && !leaving_) for (const h of herd) h.hand = Math.sign(near(spin + h.slot)) || 1
    part += (ask - part) * ease(ask ? leaving_ ? 5 : 1.6 : .9); const way = .84 * part, turned = a => { const q = near(a); return q * (1 - way / Math.PI) + FRONT }
    pace += ((ask ? 0 : since < 0 ? .16 + .18 * low - .10 * gate : .20) - pace) * ease(ask ? 2.2 : .9); spin += pace * dt * (1 - smooth(part * 6) * ask); for (const h of herd) { const q = near(spin + h.slot); if (Math.abs(q - h.was) > Math.PI) h.hand = Math.sign(q); h.was = q } // who passes the back of the house comes round on the other side
    const poleAt = h => h.ring < 4 ? spin * 1.25 + h.slot : turned(spin + h.slot) + h.hand * way
    carousel.poles.forEach((q, i) => { const a = poleAt(herd[i]); q.position.x = Math.cos(a) * herd[i].ring; q.position.z = Math.sin(a) * herd[i].ring })
    bulb += ((since < 0 ? .52 + .26 * low - .24 * gate : mix(.62, 1.0, stay) + .2 * low) - bulb) * ease(1.5)
    const open = (since < 0 ? 0 : smooth(since / 1.9)) * (1 - smooth(home * 1.1)), aspect = width / Math.max(1, height), fit = Math.pow(Math.max(1, Math.min(2.4, aspect / .462)), .32), D = (NEAR - .5 * lean) * Math.pow(AWAY * (1 + .62 * (fit - 1)) * (1 + .05 * late) / NEAR, k)
    // when the sea has come back, the whirl sinks slowly down to the roof, and goes round over it as a wreath
    settle = site.stay && since >= 0 ? Math.min(1, settle + dt / 12) : since < 0 ? 0 : settle; sink = u.uSink.value = mix(1, .36, soft(settle))
    u.uT.value = now; u.uSpin.value = spin; u.uBulb.value = bulb; u.uUnfold.value = open; u.uShaft.value = .62 * smooth((since - .3) / 3) * stay; u.uGlow.value = bulb * mix(.50, .60, k); u.uFit.value = fit; u.uRun.value = since < 0 ? 0 : 1.3 * smooth(since / 2.8) * (1 - smooth(home * 1.6))
    // as long as the whirl goes round, we go round it the other way, in a slow arc, and rise a little over the water and sink again; the house keeps its place in the picture
    const round = since < 0 ? 0 : smooth((since - 2.2) / 5) * stay, arc = Math.sin(Math.max(0, since - 2.2) * .18), turn = .42 * round * arc, rise = 4.2 * round * arc * arc, high = mix(1.74 + .03 * Math.sin(now * .31), 1.9, smooth(k * 1.4)) + rise, aside = mix(.18 + .10 * Math.sin(now * .13), 0, k), sn = Math.sin(turn), cs = Math.cos(turn)
    eye.position.set(aside * cs + D * sn, high, D * cs - aside * sn).multiplyScalar(BIG); eye.rotation.set(0, turn, 0)
    half = mix(HALF_NEAR, HALF_AWAY, k); shift = mix(-.12, .02, k) - .8 * rise / D / half; lens(); eye.updateMatrixWorld(); look(eye); u.uHaze.value = HAZE; u.uOpen.value = 1; mine = {glow: u.uGlow.value}
    // she swims low over the boards, among the animals; and outside low over the water before us
    { const off = mix(.45, .8, k), to = D - mix(2.2, (high - .95) / .206, k); by.set(off * cs + to * sn, .95, to * cs - off * sn).multiplyScalar(BIG) } her.step(h, eye, dt)
    { const wide = Math.max(13.5, 34 * fit * sink) * BIG, over = since > .05 && home < .6; for (const i of [0, 2, 3, 5]) site.box[i] = over ? Math.sign(HOUSE[i]) * Math.max(HOUSE[3], wide) : HOUSE[i]; site.box[4] = over ? Math.max(HOUSE[4] + 4 * BIG, (9 + 31 * sink) * BIG) : HOUSE[4] }
    // the child: in the middle among the animals; while we go back it comes out into the gate
    { const c = carousel.child, out = smooth((k - .42) / .5), big = mix(.86, 1.7, out); c.scale.setScalar(big); c.position.set(mix(-.72, -1.9, out), .62, mix(-.2, 7.05, out)); c.rotation.y = mix(.25 + .2 * Math.sin(now * .21), -.3, out); u.uHand.value.set(c.position.x + .42 * big, .62 + .50 * big, c.position.z); u.uRein.value = smooth((since - 1.9) / 1.2) * (1 - smooth(home * 3)) * .9 }

    flow += dt * (since < 0 ? 0 : (.012 + .016 * low) * smooth((since - 2) / 1.5) + .10 * smooth(home * 2)); go += ((since < 0 ? .34 : mix(.34, 1, stay)) - go) * ease(2); beat += dt * (since < 0 ? pace * .35 : mix(pace * .35, mix(1.5, .72, smooth(since / 4)) + .25 * low, stay)); hair.set(beat * TAU, mix(.45, 1, go)); for (let i = 0; i < 8; i++) gallop(kinds[0], beat + i / 8, go, four[i], backs[i])
    const leaving = smooth(home * 2.05), standing = since < 0 ? 1 : smooth(home * 2 - 1); carousel.hang(since < 0 ? 1 : Math.max(standing, 1 - smooth((since - .5) / 1.5)))
    for (const troop of troops) { const [A, T, L] = troop.rows.map(r => r[1].array); troop.who.forEach((h, n) => {
      const j = n * 4, a = h.slot >= 0 ? poleAt(h) : 0, k = since < 0 ? 0 : smooth(Math.pow(sat((since - h.leave) / (3.0 - h.leave)), h.slot < 0 ? .72 : 1)), bob = h.high + .22 * h.big * Math.sin(spin * 2.2 + h.slot * 3); let p = h.p * mix(k, k * k, .35) + flow * k; while (p > TOP) p -= TOP - LOW
      const grow = smooth((p - LOW) / .05) * smooth((TOP - p) / .09) * (1 - leaving), R = wideAt(p, fit) * sink, free = h.slot >= 0 && home < .5 ? smooth(k * 3) : 1, c = Math.cos(turnAt(p)), q = Math.sin(turnAt(p)); let x = c * R, z = q * R, y = 9 + (tallAt(p) - 9) * sink + h.side * sizeAt(p) * 6 * sink, size = sizeAt(p) * grow * sink, tx = -q, tz = c, lay = 1
      if (free < 1) { const g = a + free * 2, r = h.ring * (1 - .25 * free); x = mix(Math.cos(g) * r, x, free); y = mix(bob, y, free); z = mix(Math.sin(g) * r, z, free); tx = mix(-Math.sin(g), tx, free); tz = mix(Math.cos(g), tz, free); size = mix(h.big, sizeAt(p) * sink, free); lay = free }
      if (h.slot >= 0 && since >= 0 && home >= .5) { x = Math.cos(a) * h.ring; z = Math.sin(a) * h.ring; y = bob; tx = -Math.sin(a); tz = Math.cos(a); size = h.big * standing; lay = 0 } else if (h.slot < 0 && since < 0) size = 0
      // the animal that is next to her rises with every stroke of hers
      if (h.slot >= 0) { const far = Math.hypot(x - her.at.x / BIG, z - her.at.z / BIG); h.nod += (her.here * her.pulse * (1 - smooth((far - 2.4) / 2.6)) * (1 - lay) - h.nod) * ease(4); y += .30 * h.nod }
      A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = size; T[j] = Math.atan2(-tz, tx); T[j + 1] = .30 * p * (1 - .4 * p) * lay + .20 * h.nod; T[j + 2] = .16 * lay; T[j + 3] = h.herd; L[j] = p; L[j + 1] = lay; L[j + 2] = lay * Math.max(smooth((p - .80) / .25) * smooth((since - 1.5) / 2), smooth((since - 5 - h.own * 3) / 6) * .85 * smooth(p * 1.6)) * (1 - leaving); L[j + 3] = h.own })
      if (troop === lastOf) { const n = troop.who.indexOf(tail) * 4; u.uMouth.value.set(A[n] + 1.5 * A[n + 3] * Math.cos(T[n]), A[n + 1] + .9 * A[n + 3], A[n + 2] - 1.5 * A[n + 3] * Math.sin(T[n])) }
      for (const r of troop.rows) r[1].needsUpdate = true; troop.lines.visible = since > 1.4 && home < .6 }
  },
  resize(w, h) { width = w; height = h; lens() }, dispose() { carousel.dispose(); for (const r of own) r.dispose() }}
  api.step({dt: 0, music: EMPTY}); return api
}
