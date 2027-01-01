// An old carousel stands alone with its bulbs alight on a misty meadow at night, and turns. On the release its
// striped roof opens like a flower and the carved animals leave their poles, gallop up round its axis in a rising
// circle until they are as large as clouds, and stay in the sky as constellations over the empty carousel.
// One light, the carousel's own amber, which the mist soon swallows; everything else is deep blue night.
import {share} from "./night-join.js"
import {Numbers} from "./night-pieces.js"
import {SKIN, makeKinds, gallop} from "./night-carousel-animals.js"
import {buildCarousel} from "./night-carousel-build.js"
export const about = {name: "carousel", says: "a carousel in the mist opens like a flower, and its carved animals gallop up into the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k, smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }, TAU = Math.PI * 2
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
const ORDER = [0, 1, 2, 0, 3, 4], SIZE = [3.25, 3.1, 3.5, 3.2, 3.6], LIFT = [1.6, -3.4, 3.4, -4.0, 2.6, -3.8]
const FAR = 112, NEAR = 47, AWAY = 64

export function* create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.35, Math.min(1, quality?.detail ?? .7)), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 900), own = []
  const u = {uT: {value: 0}, uSpin: {value: 0}, uBulb: {value: .7}, uOpen: {value: 0}, uShaft: {value: 0}, uRest: {value: 0}, uGlow: {value: .5}, uSeed: {value: seed % 89 * .37}, uLook: {value: 0}, uSpots: {value: .5}, uCar: {value: new THREE.Vector3(0, 0, -1)}}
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

  yield "mist"; const kinds = yield* makeKinds(THREE, detail); for (const k of kinds) own.push(k.body, k.sky)
  const animals = ORDER.map((kind, i) => {
    const k = kinds[kind], J = []; for (let j = 0; j < 8; j++) J.push(new THREE.Vector4(k.J[j * 4], k.J[j * 4 + 1], k.J[j * 4 + 2], k.J[j * 4 + 3]))
    const o = {uBulb: u.uBulb, uSpin: u.uSpin, uGlow: u.uGlow, uCar: u.uCar, uT: u.uT, uJ: {value: J}, uA: {value: Array.from({length: 4}, () => new THREE.Vector4())}, uPose: {value: new THREE.Vector4()}, uWave: {value: new THREE.Vector4()}, uNeck: {value: new THREE.Vector2(...k.neck)}, uNight: {value: 0}, uKind: {value: kind}, uSize: {value: 1}}
    const body = new THREE.ShaderMaterial({uniforms: o, side: THREE.DoubleSide, toneMapped: false, vertexShader: `${SKIN} varying vec3 vN,vW,vL; varying float vG; void main(){ vL=position; vG=aM.y; vec3 p=position,n=normal; skin(p,n); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${AIR} uniform float uNight,uKind; varying vec3 vN,vW,vL; varying float vG;
      float band(float x,float w){ return 1.-smoothstep(w*.6,w,abs(x)); }
      void main(){ vec3 away=vW-cameraPosition; float far=length(away); vec3 d=away/far,V=-d,N=normalize(vN); if(dot(N,V)<0.) N=-N;
        float gold=vG; if(uKind<.5){ gold=max(gold,max(band(vL.x-.24,.035),band(length(vL.xy-vec2(.66,.14))-.40,.030)*step(.3,vL.x))*step(-.45,vL.y)*(1.-step(.5,vL.x-.5))); gold=max(gold,band(vL.y-1.02+(vL.x-1.5)*.55,.022)*step(1.3,vL.x)); }
        vec3 L=vec3(0.,5.2,0.)-vW; float r=length(L); L/=r; float near=14./(r*r+14.),reach=mix(near*2.2,.62/(1.+r*.022),smoothstep(7.,16.,r));
        vec3 warm=vec3(1.9,.86,.30)*uBulb*reach; float face=dot(N,L),edge=pow(abs(1.-abs(dot(N,V))),2.6);
        vec3 wood=mix(vec3(.050,.022,.016),vec3(.40,.215,.070),gold),c=wood*(vec3(.06,.10,.22)*(.5+.5*N.y)+warm*max(0.,face*.75+.25));
        c+=warm*edge*smoothstep(-.05,.75,face)*mix(1.5,1.1,gold); c+=warm*gold*.35*pow(max(0.,dot(reflect(d,N),L)),9.);
        vec3 night=air(d),glass=night*.34+vec3(.010,.020,.052)*(.35+1.5*edge)+warm*edge*smoothstep(0.,.8,face)*.80+gold*warm*.030; c=mix(c,glass,uNight);
        gl_FragColor=vec4(mix(night,c,exp(-max(0.,far-20.)*.0078)),1.); }`})
    const lines = new THREE.ShaderMaterial({uniforms: o, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${SKIN} attribute vec3 aK; uniform float uSize; varying float vF; varying vec3 vC; void main(){ vec3 p=position,n=normal; skin(p,n); vec4 w=modelMatrix*vec4(p,1.); float far=length(w.xyz-cameraPosition); if(aK.x<.01) w.xyz+=normalize(mat3(modelMatrix)*n)*far*.00085; w.xyz+=normalize(cameraPosition-w.xyz)*.55*uSize; vec4 v=viewMatrix*w; v.xy+=aK.yz*mix(.45,min(far,48.)*.0135,.85)*mix(1.,far/60.,.35)*sqrt(aK.x); vC=vec3(aK.yz,aK.x); vF=1.-.62*smoothstep(46.,82.,far); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform float uNight; varying float vF; varying vec3 vC; void main(){ vec3 c; if(vC.z<.01) c=vec3(.060,.090,.175); else { float r=dot(vC.xy,vC.xy); c=vec3(2.6,2.5,2.7)*(1.-smoothstep(.0,.045,r))+vec3(.22,.28,.52)*pow(max(0.,1.-r),4.); } gl_FragColor=vec4(c*uNight*vF,1.); }`})
    const holder = new THREE.Group(); holder.rotation.order = "YXZ"; const a = new THREE.Mesh(k.body, body), b = new THREE.Mesh(k.sky, lines); a.frustumCulled = b.frustumCulled = false; b.renderOrder = 5; holder.add(a, b); scene.add(holder); own.push(body, lines)
    return {o, k, kind, holder, lines: b, slot: i / 6 * TAU, leave: .20 + i * .40, turns: null, angle: 0, phase: i * .37, go: 0, wing: 0}
  })

  const glows = []; scene.traverse(o => { if (o.material?.blending === THREE.AdditiveBlending) glows.push(o.material) }); yield "glows"; share(glows); yield "glows" // one shader for all that only glows, for most phones stop for every one
  const EMPTY = {}; let now = 0, spin = 0, pace = .1, bulb = .6, low = 0, near = 0, since = -1, full = 0, rest = 0, lift = 0, wait = 0, gate = 0
  const fit = () => Math.max(1, Math.min(2.4, eye.aspect / .462))
  const api = {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); now += dt; const m = music || EMPTY, after = sat(m.after), gather = sat(m.gather), build = sat(m.build), hush = sat(m.hush), ease = s => 1 - Math.exp(-dt * s)
    if (since < 0 && (sat(m.release) > .15 || after > .5)) since = 0
    if (since >= 0) since += dt * mix(.55, 1, sat(Math.max(after, sat(m.release)) * 1.5))
    if (since > 20 && after < .03 && build > .02 && build < .25) { wait += dt; if (wait > 3) { since = -1; wait = 0; for (const a of animals) a.turns = null } } else wait = 0 // a new song: they are back on their poles
    full += (after - full) * ease(.9); low += (sat(m.low) - low) * ease(1.6); rest += ((since > 9 ? Math.max(hush, sat(1 - after * 1.3)) : 0) - rest) * ease(.5); gate += (gather - gate) * ease(1.8)
    near += ((since >= 0 ? 1 : Math.max(build, gather) * 1.04) - near) * ease(.55); near = Math.min(1, near); lift += ((since >= 0 ? 1 : 0) - lift) * ease(.55)
    pace += ((since < 0 ? .16 + .22 * low - .15 * gate : .26 * (1 - .6 * rest)) - pace) * ease(.9); spin += pace * dt; carousel.group.rotation.y = -spin
    bulb += ((since < 0 ? .62 + .34 * low - .44 * gate : .95 + .25 * full - .58 * rest) - bulb) * ease(1.5)
    const open = smooth(since / 3.6), D = mix(mix(FAR, NEAR, smooth(near)), AWAY, smooth(lift)) + 6 * rest, sway = Math.sin(now * .09) * 1.6
    u.uT.value = now; u.uSpin.value = spin; u.uBulb.value = bulb; u.uOpen.value = open; u.uShaft.value = smooth((since - .5) / 4.5) * (1 - .66 * rest); u.uRest.value = rest; u.uGlow.value = bulb * mix(.62, .95, lift); u.uLook.value = smooth((since - 1.2) / 2.2); u.uSpots.value = .55 + .35 * low + .3 * full
    eye.position.set(sway, 2.0 + .25 * Math.sin(now * .13) + .5 * lift, D); const fov = mix(52, 60, smooth(lift)); if (Math.abs(fov - eye.fov) > .002) { eye.fov = fov; eye.updateProjectionMatrix() }
    eye.lookAt(sway * .6, eye.position.y + mix(.2, 3.2, smooth(lift)), 0); sky.position.copy(eye.position); u.uCar.value.set(0, 5.5, 0).sub(eye.position).normalize()

    const s = Math.max(0, since), circle = Math.PI / 2 + .30 * (s - 4.0) + .55 * (1 - Math.exp(-Math.max(0, s - 1) * .5)) - .427, Rx = 12.5 * fit(), Rz = 23
    for (let i = 0; i < animals.length; i++) { const a = animals[i], o = a.o, pole = spin + a.slot, goal = circle - a.slot, k = smooth((s - a.leave) / 4.4), grow = k * sat(.55 + s * .05)
      if (a.turns === null && since > a.leave) { let way = goal - pole; while (way < 1.4) way += TAU; while (way > 1.4 + TAU) way -= TAU; a.turns = way - (goal - pole) }
      let angle = pole + (a.turns === null ? 0 : (goal + a.turns - pole) * k); angle += .05 * Math.sin(2 * angle) * k // a little quicker round the sides
      const c = Math.cos(angle), q = Math.sin(angle), rise = Math.pow(k, 1.45), out = smooth(k * 1.25)
      const x = c * mix(5.1, Rx, out), z = q * mix(5.1, Rz, out), y = mix(3.02 + .22 * Math.sin(spin * 2.2 + i * 2.4), 22 - 1.2 * q + LIFT[i] + .7 * Math.sin(now * .31 + i * 1.7), rise)
      const tx = -q * mix(1, Rx / Rz, k), tz = c * mix(1, .42, k), size = mix(a.kind === 2 ? .82 : a.kind === 4 ? 1.05 : .98, SIZE[a.kind], Math.pow(k, 1.35)), h = a.holder
      h.position.set(x, y, z); h.rotation.y = Math.atan2(-tz, tx); h.rotation.z = (since < 0 ? 0 : .42 * k * (1 - k) * 2.4 * (1 - .4 * k)) + (a.kind === 2 ? .05 * Math.sin(now * .5) : 0); h.scale.setScalar(size)
      a.go += ((k > 0 ? mix(1, .62, rest) : .34) - a.go) * ease(1.5); a.phase += dt * (k > 0 ? mix(1.25, .50, smooth(s / 9)) * (1 - .45 * rest) : pace * .35)
      o.uNight.value = smooth((s - 5.5 - a.leave * .6) / 7); a.lines.visible = o.uNight.value > .004; o.uSize.value = size
      if (a.k.J[0]) gallop(a.k, a.phase, a.go, o.uA.value, o.uPose.value)
      const t = a.phase * TAU; a.wing += ((k > 0 ? 1 : 0) - a.wing) * ease(.9); o.uWave.value.set(a.k.J[0] ? t : t * (a.kind === 2 ? .42 : .55), mix(.45, 1, a.wing), a.kind === 3 ? mix(.25, .18 + .62 * Math.sin(t * .55), a.wing) : 0, a.wing)
    } },
  resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { carousel.dispose(); for (const r of own) r.dispose() }}
  api.step({dt: 0, music: EMPTY}); return api
}
