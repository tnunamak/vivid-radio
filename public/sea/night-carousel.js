// An old carousel stands alone with its bulbs alight on a misty meadow at night, and turns. On the release its
// striped roof opens like a flower and the carved animals leave their poles, gallop up round its axis in a rising
// whirl, glass and gold, lit from below, growing as they come over us; at its top they become constellations that gallop on.
// One light, the carousel's own amber, which the mist soon swallows; everything else is deep blue night.
import {share} from "./night-join.js"
import {Numbers} from "./night-pieces.js"
import {SKIN, makeKinds, gallop} from "./night-carousel-animals.js"
import {buildCarousel} from "./night-carousel-build.js"
export const about = {name: "carousel", says: "a carousel in the mist opens like a flower, and its carved animals gallop up into the night in a whirl as high as the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2, soft = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`
// The air: the colour of the night in a direction, and how things far away sink into it.
const AIR = `uniform float uBulb,uSpin,uGlow; uniform vec3 uCar;
vec3 air(vec3 d){ float h=max(d.y,0.),c=1.-dot(d,uCar);
  vec3 a=mix(vec3(.017,.036,.098),vec3(.0045,.010,.040),smoothstep(0.,.60,h))+vec3(.026,.042,.100)*exp(-h*8.);
  return a+vec3(.34,.155,.052)*uGlow*exp(-c*230.)+vec3(.060,.030,.052)*uGlow*exp(-c*34.); }
vec3 mist(vec3 c,float far,vec3 d){ return mix(air(d),c,exp(-far*.0085)); }
`
const FAR = 112, NEAR = 47, AWAY = 104
// The whirl: p is the way up it, 0 at the roof of the carousel and 1 over our heads. HERO is the place of the large horse in front.
const TURNS = 2.5, HERO = .80, LOW = .035, TOP = 1.16, tallAt = p => 8.5 + 35.5 * Math.pow(p, 1.35), wideAt = (p, fit) => (4.5 + 31 * Math.pow(p, .92)) * fit, turnAt = p => Math.PI / 2 - .16 + TAU * TURNS * (p - HERO), sizeAt = p => .95 + 4.9 * Math.pow(p / HERO, 1.5)

export function* create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.35, Math.min(1, quality?.detail ?? .7)), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 900), own = []
  const u = {uT: {value: 0}, uSpin: {value: 0}, uBulb: {value: .7}, uOpen: {value: 0}, uShaft: {value: 0}, uRest: {value: 0}, uGlow: {value: .5}, uSeed: {value: seed % 89 * .37}, uLook: {value: 0}, uSpots: {value: .5}, uFit: {value: 1}, uRun: {value: 0}, uRein: {value: 0}, uHand: {value: new THREE.Vector3(-5.0, 1.9, 12)}, uMouth: {value: new THREE.Vector3(0, 9, 5)}, uCar: {value: new THREE.Vector3(0, 0, -1)}}
  const material = (vertexShader, fragmentShader, more) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more}); own.push(m); return m }
  const add = (g, m, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; own.push(g); scene.add(x); return x }

  const sky = add(new THREE.SphereGeometry(800, 32, 20), material("varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", `${AIR}${NOISE} varying vec3 vD; uniform float uT,uSeed,uRest;
    void main(){ vec3 d=normalize(vD); float az=atan(d.x,-d.z); vec3 c=air(d);
      float bank=noise(vec2(az*5.+uSeed+uT*.006,d.y*22.))*.6+noise(vec2(az*13.-uT*.010,d.y*50.+3.))*.4; c+=vec3(.020,.032,.070)*(bank-.35)*exp(-abs(d.y-.05)*13.);
      float hill=.016+.010*sin(az*4.+uSeed)+.006*noise(vec2(az*40.,1.)); c=mix(c,c*.50,(1.-smoothstep(-.002,.006,d.y-hill))*.8); // low far woods
      for(int i=0;i<2;i++){ vec2 g=vec2(az,asin(clamp(d.y,-1.,1.)))*(i==0?46.:88.); vec2 id=floor(g)+float(i)*17.,f=fract(g),s=vec2(hash(id+uSeed),hash(id+19.7)); float star=1.-smoothstep(.0,i==0?.085:.10,length(f-mix(vec2(.2),vec2(.8),s))); c+=vec3(.34,.44,.66)*star*step(i==0?.955:.93,hash(id+5.1))*smoothstep(.07,.30,d.y)*(i==0?1.5:.55); }
      gl_FragColor=vec4(c,1.); }`, {side: THREE.BackSide, depthWrite: false}), -5)

  add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), material("varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }", `${AIR}${NOISE} varying vec3 vW; uniform float uT,uSeed,uSpots;
    void main(){ vec3 away=vW-cameraPosition; float far=length(away); vec3 d=away/far; float r=length(vW.xz),near=exp(-far*.035);
      float blade=noise(vec2(vW.x*7.,vW.z*1.6))*.55+noise(vec2(vW.x*17.,vW.z*3.))*.45,tuft=noise(vW.xz*.45+uSeed); float grass=mix(.5,blade,near)*.6+tuft*.4;
      vec3 c=vec3(.0035,.0085,.020)+vec3(.007,.016,.032)*grass;
      float pool=exp(-max(r-7.,0.)*.17)*1.0+exp(-max(r-7.,0.)*.060)*.16; // its light on the grass, soon swallowed
      float path=exp(-vW.x*vW.x/(10.+.10*max(vW.z,0.)*max(vW.z,0.)*.12))*smoothstep(4.,12.,vW.z)*exp(-max(vW.z-9.,0.)*.088); // wet, toward us
      c+=vec3(.62,.27,.082)*uBulb*(pool*(.35+.65*grass)+path*.50*(.12+1.25*grass*grass));
      float an=atan(vW.z,vW.x)-uSpin*.6,ring=log(max(r,8.)/8.)*3.4; vec2 g=vec2(an/6.2831853*18.,ring),id=vec2(mod(floor(g.x),18.),floor(g.y)),f=fract(g)-.5; float spot=exp(-dot(f*vec2(1.,1.05),f*vec2(1.,1.05))*16.)*step(.45,hash(id+3.3)); // thrown by the mirrors
      c+=vec3(.60,.33,.14)*spot*uSpots*uBulb*exp(-r*.040)*smoothstep(8.5,11.,r)*(1.-smoothstep(24.,36.,r))*(.35+.65*grass);
      vec2 kid=vW.xz-vec2(-4.9,12.1); c+=vec3(.42,.19,.058)*exp(-dot(kid,kid)*.9);
      float drift=noise(vW.xz*.05+vec2(uT*.03,uSeed))*noise(vW.xz*.12-uT*.02); c+=vec3(.014,.025,.058)*drift*(1.-near);
      gl_FragColor=vec4(mist(c,far*1.25,normalize(vec3(d.x,max(d.y,.004),d.z))),1.); }`), -4)

  { // wet blades of grass between it and us: dark, their tips catch its light
    const n = Math.round(15000 * detail), p = new Numbers(), k = new Numbers(), id = []; for (let i = 0, cx = 0, cz = 0; i < n; i++) { if (i % 384 === 0) yield "grass"; if (i % 24 === 0) { cx = (random() - .5) * 40; cz = 13 + random() * 62 } const x = cx + (random() + random() - 1) * 1.3, z = cz + (random() + random() - 1) * 1.3, h = .16 + .40 * random() * random(), lean = (random() - .5) * .7, w = .006 + .007 * random(), f = i * 5
      for (const [y, e] of [[0, -1], [0, 1], [.55, -.8], [.55, .8], [1, 0]]) { p.push(x + e * w + lean * h * y * y, h * y, z); k.push(y, lean * 9 + x, h) } id.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f + 2, f + 3, f + 4) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "grass"; g.setAttribute("aK", new THREE.BufferAttribute(yield* k.array(), 3)); yield "grass"; g.setIndex(id); yield "grass"
    add(g, material("attribute vec3 aK; uniform float uT; varying vec3 vW; varying float vY; void main(){ vY=aK.x; vec3 p=position; p.x+=sin(uT*.9+p.x*.5+p.z*.3+aK.y*.2)*.10*aK.x*aK.x*aK.z*2.; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }", `${AIR} varying vec3 vW; varying float vY; uniform float uSpots;
      void main(){ vec3 a=vW-cameraPosition; float far=length(a),path=exp(-vW.x*vW.x/(9.+.016*vW.z*vW.z))*exp(-max(vW.z-9.,0.)*.030)+exp(-max(length(vW.xz)-7.,0.)*.10); vec3 c=mix(vec3(.0022,.0050,.013),vec3(.012,.024,.058),vY*vY)+vec3(.62,.28,.085)*uBulb*path*pow(max(vY,0.),2.5)*.62;
        float show=(1.-smoothstep(24.,40.,far))*smoothstep(8.,15.,far)*smoothstep(0.,.45,vY); gl_FragColor=vec4(mist(c,far*1.25,normalize(vec3(a.x,max(a.y,.004),a.z))),show); }`, {side: THREE.DoubleSide, transparent: true, depthWrite: false}), -3) }

  const carousel = yield* buildCarousel(THREE, {u, material, scene, random, AIR})
  // The light that stands out of the open roof in the mist. Who passes before it is a dark shape.
  add(new THREE.PlaneGeometry(90, 74).translate(0, 42.5, 0), material("varying vec2 vP; void main(){ vP=position.xy; vec3 side=normalize(vec3(cameraPosition.z,0.,-cameraPosition.x)); gl_Position=projectionMatrix*viewMatrix*vec4(side*position.x+vec3(0.,position.y,0.),1.); }", `${NOISE} varying vec2 vP; uniform float uT,uShaft,uSpin,uBulb;
    void main(){ float y=vP.y-6.,w=4.2+y*.20,x=vP.x/w,front=uShaft*85.; float q=.72+.56*noise(vec2(x*2.6+uSpin*1.5,y*.022-uT*.10))*(.6+.8*noise(vec2(vP.x*.10-uT*.05,y*.09-uT*.22)));
      float a=(exp(-x*x*1.5)+.35*exp(-x*x*.35))*q*(1.-smoothstep(front-26.,front,y))*smoothstep(0.,2.5,y)*min(1.,uShaft*3.); vec3 c=vec3(.46,.205,.052)*exp(-y*.125)+vec3(.034,.030,.046)*exp(-y*.030); gl_FragColor=vec4(c*a*uBulb*(1.-smoothstep(56.,72.,y)),1.); }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 2)
  // A low bank of mist before its feet, lit by it.
  add(new THREE.PlaneGeometry(120, 7).translate(0, 2.4, 0), material("varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,position.y,10.5,1.); }", `${NOISE} varying vec3 vP; uniform float uT,uBulb,uSeed;
    void main(){ float n=noise(vec2(vP.x*.10+uT*.05+uSeed,vP.y*.35))*.6+noise(vec2(vP.x*.27-uT*.06,vP.y*.8+4.))*.4,y=vP.y+1.1; float a=smoothstep(.25,.85,n)*smoothstep(0.,1.6,y)*exp(-y*.62)*(1.-smoothstep(30.,58.,abs(vP.x))); vec3 c=vec3(.030,.050,.115)+vec3(.50,.215,.066)*uBulb*exp(-vP.x*vP.x*.014); gl_FragColor=vec4(c*a*.55,1.); }`, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 3)

  // The path of mist that they run on, from the roof up into the night
  { const p = [], id = [], n = 260; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
    add(g, material(`varying vec2 vP; uniform float uFit; void main(){ float p=position.x*${TOP.toFixed(2)},a=1.5708-.16+${(TAU * TURNS).toFixed(4)}*(p-${HERO}),r=(4.5+31.*pow(max(p,0.),.92))*uFit,s=.95+4.9*pow(max(p/${HERO},0.),1.5); vP=vec2(p,position.y); r+=position.y*s*.75; gl_Position=projectionMatrix*viewMatrix*vec4(cos(a)*r,8.5+35.5*pow(max(p,0.),1.35)-s*(1.25-.25*position.y),sin(a)*r,1.); }`, `${NOISE} varying vec2 vP; uniform float uT,uRun,uBulb;
    void main(){ float e=1.-vP.y*vP.y,q=noise(vec2(vP.x*34.-uT*.5,vP.y*1.6))*.6+noise(vec2(vP.x*90.-uT*.9,vP.y*3.))*.4; float a=e*e*smoothstep(.25,.85,q)*(1.-smoothstep(uRun-.10,uRun,vP.x))*smoothstep(0.,.05,vP.x)*(1.-smoothstep(.9,1.14,vP.x)); gl_FragColor=vec4(mix(vec3(.62,.27,.075),vec3(.045,.075,.19),smoothstep(.05,.75,vP.x))*a*uBulb,1.); }`, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}), 2) }

  // The last rein: from the hand of the child to the last of them
  { const p = [], id = []; for (let i = 0; i <= 24; i++) { p.push(i / 24, -1, 0, i / 24, 1, 0); if (i < 24) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
    add(g, material(`varying vec2 vP; uniform vec3 uHand,uMouth; void main(){ float s=position.x; vec3 p=mix(uHand,uMouth,s); p.y-=s*(1.-s)*3.2; vP=position.xy; vec4 v=viewMatrix*vec4(p,1.); v.xy+=vec2(-.6,.8)*position.y*(-v.z)*.0017; gl_Position=projectionMatrix*v; }`, `varying vec2 vP; uniform float uRein; void main(){ gl_FragColor=vec4(vec3(1.9,1.15,.52)*(1.-abs(vP.y))*uRein,1.); }`, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending}), 4) }

  yield "mist"; const kinds = yield* makeKinds(THREE, detail * .7); for (const k of kinds) own.push(k.body, k.sky)
  // who runs: the large ones far up, close to each other; the small ones near the roof. The first six stand on the carousel until then.
  const herd = []; { let p = HERO; while (p < TOP - .07) { herd.unshift({p}); p += sizeAt(p) * 4.3 / (TAU * TURNS * wideAt(p, 1)) } p = HERO; for (;;) { p -= sizeAt(p) * 4.3 / (TAU * TURNS * wideAt(p, 1)); if (p < LOW + .03) break; herd.push({p}) } }
  const KIND = [0, 0, 1, 0, 2, 0, 1, 0, 0, 2, 0, 1, 0, 0]; herd.forEach((h, i) => { h.kind = KIND[i % KIND.length]; h.herd = i * 3 % 8; h.own = random(); h.slot = i < 6 ? i / 6 * TAU : -1; h.leave = .10 + .95 * i / herd.length; h.side = (random() - .5) * .10; h.extra = null; h.at = 0 })
  const steps = Array.from({length: 32}, () => new THREE.Vector4()), backs = Array.from({length: 8}, () => new THREE.Vector4()), hair = new THREE.Vector2(0, .45), four = Array.from({length: 8}, (_, i) => steps.slice(i * 4, i * 4 + 4))
  const troops = kinds.map((k, kind) => {
    const who = herd.filter(h => h.kind === kind), J = []; for (let j = 0; j < 8; j++) J.push(new THREE.Vector4(k.J[j * 4], k.J[j * 4 + 1], k.J[j * 4 + 2], k.J[j * 4 + 3]))
    const o = {uBulb: u.uBulb, uSpin: u.uSpin, uGlow: u.uGlow, uCar: u.uCar, uJ: {value: J}, uStep: {value: steps}, uBack: {value: backs}, uHair: {value: hair}, uNeck: {value: new THREE.Vector2(...k.neck)}, uKind: {value: kind}}
    const rows = ["iAt", "iTurn", "iLook"].map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4).setUsage(THREE.DynamicDrawUsage); return [name, a] })
    const many = g => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); for (const [n, a] of rows) q.setAttribute(n, a); q.instanceCount = who.length; own.push(q); return q }
    const body = new THREE.ShaderMaterial({uniforms: o, side: THREE.DoubleSide, toneMapped: false, vertexShader: `${SKIN} varying vec3 vN,vW,vL; varying float vG; varying vec4 vI; void main(){ vL=position; vG=aM.y; vI=iLook; vec3 p=position,n=normal; skin(p,n); vW=p; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${AIR} uniform float uKind; varying vec3 vN,vW,vL; varying float vG; varying vec4 vI;
      float band(float x,float w){ return 1.-smoothstep(w*.6,w,abs(x)); }
      void main(){ vec3 away=vW-cameraPosition; float far=length(away); vec3 d=away/far,V=-d,N=normalize(vN); if(dot(N,V)<0.) N=-N;
        float gold=vG; if(uKind<.5){ gold=max(gold,max(band(vL.x-.24,.035),band(length(vL.xy-vec2(.66,.14))-.40,.030)*step(.3,vL.x))*step(-.45,vL.y)*(1.-step(.5,vL.x-.5))); gold=max(gold,band(vL.y-1.02+(vL.x-1.5)*.55,.022)*step(1.3,vL.x)); }
        vec3 L=vec3(0.,5.2,0.)-vW; float r=length(L); L/=r; float face=dot(N,L),thin=1.-abs(dot(N,V)),edge=pow(max(thin,0.),2.6);
        vec3 warm=vec3(1.9,.86,.30)*uBulb,lamp=warm*14./(r*r+14.)*2.2,wood=mix(vec3(.050,.022,.016),vec3(.40,.215,.070),gold),c=wood*(vec3(.06,.10,.22)*(.5+.5*N.y)+lamp*max(0.,face*.75+.25));
        c+=lamp*edge*smoothstep(-.05,.75,face)*mix(1.5,1.1,gold);
        // glass: the light of the carousel comes up through it, gold below and the blue of the night above
        float up=vI.x,below=1.-smoothstep(-.85,.75,N.y+vL.y*.35); vec3 fire=warm*mix(.62,.30,smoothstep(0.,1.,up)),ice=vec3(.20,.34,.80);
        vec3 glass=mix(ice*.10,fire*mix(.42,.30,gold),below)+fire*edge*(.35+1.1*below)+ice*edge*(1.-below)*.75+gold*fire*(.05+.60*thin*thin)*mix(1.,.35,smoothstep(.6,1.,up));
        glass=mix(glass,ice*(.05+.75*edge)+gold*ice*.16,vI.z*.80); c=mix(c,glass,vI.y);
        gl_FragColor=vec4(mix(air(d),c,exp(-max(0.,far-20.)*mix(.0078,.0030,vI.y))),1.); }`})
    const lines = new THREE.ShaderMaterial({uniforms: o, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${SKIN} attribute vec3 aK; varying float vF; varying vec3 vC; void main(){ vec3 p=position,n=normal; skin(p,n); float far=length(p-cameraPosition); if(aK.x<.01) p+=normalize(n)*far*.00085; p+=normalize(cameraPosition-p)*.4*iAt.w; vec4 v=viewMatrix*vec4(p,1.); v.xy+=aK.yz*iAt.w*.17*sqrt(max(aK.x,0.)); vC=vec3(aK.yz,aK.x); vF=iLook.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying float vF; varying vec3 vC; void main(){ vec3 c; if(vC.z<.01) c=vec3(.060,.090,.175); else { float r=dot(vC.xy,vC.xy); c=vec3(2.6,2.5,2.7)*(1.-smoothstep(.0,.045,r))+vec3(.22,.28,.52)*pow(max(0.,1.-r),4.); } gl_FragColor=vec4(c*vF,1.); }`})
    own.push(body, lines); const a = add(many(k.body), body), b = add(many(k.sky), lines, 5)
    return {who, rows, lines: b, J: k}
  })

  const glows = []; scene.traverse(o => { if (o.material?.blending === THREE.AdditiveBlending) glows.push(o.material) }); yield "glows"; share(glows, THREE.DoubleSide); yield "glows" // one shader for all that only glows, for most phones stop for every one
  const EMPTY = {}, tail = herd[herd.length - 1], lastOf = troops[tail.kind]; let now = 0, spin = 0, pace = .1, bulb = .6, low = 0, near = 0, since = -1, home = 0, last = false, flow = 0, beat = 0, go = .34, gate = 0
  const api = {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); now += dt; const m = music || EMPTY, gather = sat(m.gather), build = sat(m.build), ease = s => 1 - Math.exp(-dt * s), on = sat(m.release) > .05
    if (on && !last && since < 0) { since = 0; home = 0; flow = 0; for (const h of herd) h.extra = null } last = on
    if (since >= 0) { since += dt; if (since > 4) { const back = 1 - (x => x * x * (3 - 2 * x))(sat((sat(m.after) - .02) / .92)); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && sat(m.after) < .01) { since = -1; home = 0 } } }
    const stay = since < 0 ? 0 : 1 - soft(home), lift = since < 0 ? 0 : soft(since / 2.7) * stay, late = since < 0 ? 0 : smooth((since - 3) / 9) * stay
    low += (sat(m.low) - low) * ease(1.6); gate += (gather - gate) * ease(1.8); if (since < 0 || home > .5) near += (Math.max(build, gather) * (since < 0 ? 1.04 : 0) - near) * ease(.55); near = Math.min(1, near)
    pace += ((since < 0 ? .16 + .22 * low - .15 * gate : .26) - pace) * ease(.9); spin += pace * dt; carousel.group.rotation.y = -spin
    bulb += ((since < 0 ? .62 + .34 * low - .44 * gate : mix(.62, 1.0, stay) + .2 * low) - bulb) * ease(1.5)
    const open = (since < 0 ? 0 : smooth(since / 1.9)) * (1 - smooth(home * 1.1)), fit = Math.pow(Math.max(1, Math.min(2.4, eye.aspect / .462)), .32), D = mix(mix(FAR, NEAR, smooth(near)), AWAY * (1 + .62 * (fit - 1)), lift), sway = Math.sin(now * .09) * 1.6
    u.uT.value = now; u.uSpin.value = spin; u.uBulb.value = bulb; u.uOpen.value = open; u.uShaft.value = .62 * smooth((since - .3) / 3) * stay; u.uGlow.value = bulb * mix(.62, .60, lift); u.uLook.value = smooth((since - 1.2) / 2.2) * stay; u.uSpots.value = .55 + .35 * low; u.uFit.value = fit; { const c = carousel.child, big = 1.12 * (1 + .75 * lift); c.scale.setScalar(big); c.position.x = -5.4 - 2.2 * lift; u.uHand.value.set(c.position.x + .35 * big, 1.35 * big, 12) } u.uRein.value = smooth((since - 1.9) / 1.2) * (1 - smooth(home * 3)) * .9; u.uRun.value = since < 0 ? 0 : 1.3 * smooth(since / 2.8) * (1 - smooth(home * 1.6))
    eye.position.set(sway, 2.0 + .25 * Math.sin(now * .13) - .6 * lift, D); const fov = mix(52, 62, lift); if (Math.abs(fov - eye.fov) > .002) { eye.fov = fov; eye.updateProjectionMatrix() }
    eye.lookAt(sway * .6, eye.position.y + mix(.2, 2.0, lift), 0); sky.position.copy(eye.position); u.uCar.value.set(0, 5.5, 0).sub(eye.position).normalize()

    flow += dt * (since < 0 ? 0 : (.012 + .016 * low) * smooth((since - 2) / 1.5) + .10 * smooth(home * 2)); go += ((since < 0 ? .34 : mix(.34, 1, stay)) - go) * ease(2); beat += dt * (since < 0 ? pace * .35 : mix(pace * .35, mix(1.5, .72, smooth(since / 4)) + .25 * low, stay)); hair.set(beat * TAU, mix(.45, 1, go)); for (let i = 0; i < 8; i++) gallop(kinds[0], beat + i / 8, go, four[i], backs[i])
    const leaving = smooth(home * 2.05), standing = since < 0 ? 1 : smooth(home * 2 - 1)
    for (const troop of troops) { const [A, T, L] = troop.rows.map(r => r[1].array); troop.who.forEach((h, n) => {
      const j = n * 4, pole = spin + h.slot, k = since < 0 ? 0 : 1 - Math.pow(1 - sat((since - h.leave) / (3.0 - h.leave)), 2.2); let p = h.p * mix(k, k * k, .35) + flow * k; while (p > TOP) p -= TOP - LOW
      let angle = turnAt(p), x, y, z, size, grow = smooth((p - LOW) / .05) * smooth((TOP - p) / .09) * (1 - leaving), lay = 1, R = wideAt(p, fit)
      const upon = h.slot >= 0 && home < .5, free = upon ? smooth(k * 4) : 1, c = Math.cos(angle), q = Math.sin(angle); x = c * R; z = q * R; y = tallAt(p) + h.side * sizeAt(p) * 6; size = sizeAt(p) * grow; let tx = -q, tz = c, ahead = .30 * p * (1 - .4 * p)
      if (free < 1) { const a = pole + free * 2, px = Math.cos(a) * 5.1, pz = Math.sin(a) * 5.1, py = 3.02 + .22 * Math.sin(spin * 2.2 + n * 2.4); x = mix(px, x, free); y = mix(py, y, free); z = mix(pz, z, free); tx = mix(-Math.sin(a), tx, free); tz = mix(Math.cos(a), tz, free); size = mix(.98, sizeAt(p), free); lay = free }
      if (h.slot >= 0 && since >= 0 && home >= .5) { const a = pole; x = Math.cos(a) * 5.1; z = Math.sin(a) * 5.1; y = 3.02 + .22 * Math.sin(spin * 2.2 + n * 2.4); tx = -Math.sin(a); tz = Math.cos(a); size = .98 * standing; lay = 0 } else if (h.slot < 0 && since < 0) size = 0
      A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = size; T[j] = Math.atan2(-tz, tx); T[j + 1] = ahead * lay; T[j + 2] = .16 * lay; T[j + 3] = h.herd; L[j] = p; L[j + 1] = lay; L[j + 2] = lay * Math.max(smooth((p - .80) / .25) * smooth((since - 1.5) / 2), smooth((since - 5 - h.own * 3) / 6) * .85 * smooth(p * 1.6)) * (1 - leaving); L[j + 3] = h.own })
      if (troop === lastOf) { const n = troop.who.indexOf(tail) * 4; u.uMouth.value.set(A[n] + 1.5 * A[n + 3] * Math.cos(T[n]), A[n + 1] + .9 * A[n + 3], A[n + 2] - 1.5 * A[n + 3] * Math.sin(T[n])) }
      for (const r of troop.rows) r[1].needsUpdate = true; troop.lines.visible = since > 1.4 && home < .6 }
    },
  resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { carousel.dispose(); for (const r of own) r.dispose() }}
  api.step({dt: 0, music: EMPTY}); return api
}
