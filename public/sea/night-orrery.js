// Orrery: a tiny observatory with one lit door on a long dark hill. Its dome slides apart, a fan of warm light climbs the night,
// and what it touches shows itself: the sky is the inside of an immense brass machine, and its planets are worlds on long arms.
// As a place in the sea it stands at .35 of its own measure, no turn, inside the same copper dome made as large as a hill (night-orrery-hill.js):
// she comes in by its slit, which stands open with light in it, and the halves slide apart and are gone as she enters.
import {share} from "./night-join.js"
import {built} from "./night-pieces.js"
import {AIR, BODY_VERT, RING_FRAG, PART_VERT, PART_FRAG, WORLD_VERT, worldFrag, DUST_FRAG, ringGeometry, wheelGeometry} from "./night-orrery-kit.js"
import {createHill} from "./night-orrery-hill.js"
import {createHer} from "./night-her.js"
import {createLeave,leaving} from "./night-leave.js"
import {makeReturn,SHUT} from "./night-orrery-place.js"
export const about = {name: "orrery", says: "the dome opens and the night sky is the inside of an immense brass machine, turning"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (x, rate, dt) => x * (1 - Math.exp(-dt * rate)), EMPTY = {}
const SKY = AIR + `varying vec3 vO; uniform mat3 uShell;
void main(){vec3 d=normalize(vO);vec3 c=air(d);float e=d.y,az=atan(d.x,-d.z);
 // long thin veils of weather, and far hills in the haze
 float v=noise(vec2(az*3.-uT*.012,e*13.+uT*.006)),v2=noise(vec2(az*8.-uT*.021,e*37.+v*3.));
 c+=vec3(.016,.026,.056)*smoothstep(.35,.95,v*.65+v2*.35)*exp(-e*2.6);
 // a few stars that turn together
 vec3 s=uShell*d;vec2 g=vec2(atan(s.x,-s.z),s.y)*vec2(26.,28.),id=floor(g),f=fract(g);float k=hash(id),k2=hash(id+19.7);
 float r=length((f-vec2(.2+.6*k2,.2+.6*fract(k*37.)))*vec2(sqrt(max(.02,1.-s.y*s.y)),1.));
 float star=exp(-r*r*900.)*step(.66,k)*(.25+.75*k2*k2);
 c+=mix(vec3(.55,.70,1.),vec3(1.,.82,.60),step(.8,k2))*star*.80*smoothstep(.03,.22,e);
 // the innermost secret: the shell of the sky is made too, in plates with thin seams of brass
 float on=reached(e+.10,.20);if(on>.002){vec2 m=vec2(atan(s.y,s.x)/6.2831853*24.,acos(clamp(s.z,-1.,1.))/3.14159*12.),w=fwidth(m);w.x=min(w.x,.2);vec2 q=abs(fract(m+.5)-.5)/max(w,vec2(1e-4));
  float line=max(1.-smoothstep(.2,1.2,q.x),1.-smoothstep(.2,1.2,q.y)),stud=exp(-dot(q,q)*.12);
  c+=vec3(.30,.165,.060)*(line*.30+stud*.9)*on*(.25+.9*exp(-e*2.4))*smoothstep(.02,.12,e);}
 float hills=ridge(az);c=mix(c,vec3(.014,.024,.056)+vec3(.05,.022,.008)*uOpen*exp(-az*az*6.),(1.-smoothstep(hills-.002,hills+.002,e))*.75);
 gl_FragColor=vec4(c*uPlace,uPlace);}`
const FAN_VERT = `varying vec2 vQ; uniform vec3 uLamp; uniform float uLean; void main(){vec2 q=vec2(position.x*330.,-7.+position.y*520.);vQ=q;vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 up=normalize(vec3(0.,1.,0.)-right*right.y);
 vec3 a=right*cos(uLean)+up*sin(-uLean),b=up*cos(uLean)+right*sin(uLean);gl_Position=projectionMatrix*viewMatrix*vec4((uLamp+a*q.x+b*q.y)*.35,1.);}`
const FAN_FRAG = AIR + `varying vec2 vQ; uniform float uSlit;
void main(){float y=vQ.y+4.5,r=length(vec2(vQ.x,y)),a=atan(vQ.x,y),wide=.10+.30*smoothstep(0.,1.,uOpen);
 float core=exp(-sq(a/wide)),soft=exp(-sq(a/(wide*1.75)));
 float fall=1.25*exp(-r/7.5)+.32*exp(-r/36.)+.050*exp(-r/140.);
 float climb=1.-smoothstep(uFront*420.-60.,uFront*420.+40.,r);
 float all=fall*smoothstep(-3.,3.5,vQ.y)*climb*max(uOpen,uSlit)*(1.-smoothstep(.72,1.,abs(vQ.x)/330.))*(1.-smoothstep(330.,513.,vQ.y))*mix(.55,1.,uPlace)*uOwn*uOwn;
 if((core*.84+soft*.32)*1.45*all<.0004){gl_FragColor=vec4(0.);return;} // most of this sheet is so faint that no eye and no screen shows it
 float ray=.62+.38*noise(vec2(a*11.+uT*.035,uT*.06))+.22*(noise(vec2(a*37.-uT*.05,3.+uT*.04))-.5);
 float mist=.55+.9*noise(vec2(vQ.x*.030+uT*.03,vQ.y*.022-uT*.10))*noise(vec2(vQ.x*.011-uT*.02,vQ.y*.013-uT*.045)+5.);
 float i=(core*ray*.75+soft*.32)*mist*all;
 gl_FragColor=vec4(vec3(1.,.50+.06*core,.165+.03*core)*i,0.);}`
const MOTE_VERT = `attribute vec3 aSeed; uniform vec3 uLamp; uniform float uT,uOpen,uLean,uTall,uFront,uPlace; varying float vA; void main(){float k=fract(aSeed.x+uT*(.010+.014*aSeed.z)),r=4.+150.*k*k,a=(aSeed.y-.5)*.85+uLean+.05*sin(uT*.3+aSeed.z*40.);
 vec3 p=uLamp+vec3(sin(a)*r,cos(a)*r,(aSeed.z-.5)*(6.+r*.3)+.1*r);p.x+=.8*sin(uT*.5+aSeed.x*50.);vec4 v=viewMatrix*vec4(p*.35,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uTall*.056/-v.z*(1.+1.6*aSeed.z),1.,uTall*.006);
 vA=uOpen*uPlace*smoothstep(0.,.05,k)*(1.-smoothstep(.6,1.,k))*(.35+.65*aSeed.z)*step(r,uFront*420.)*(.6+.4*sin(uT*(1.+aSeed.y)+aSeed.x*60.));}`
const MOTE_FRAG = `varying float vA; void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(1.,.62,.28)*a*vA*.9,0.);}`
const STAR_VERT = `attribute float aSize; attribute vec4 aTint; attribute float aLit; uniform float uTall,uPlace; varying vec3 vC; varying float vS; void main(){vec4 v=viewMatrix*vec4(position*.35,1.);v.xyz*=1.-aTint.w*.3675/length(v.xyz);gl_Position=projectionMatrix*v;vS=aSize;gl_PointSize=uTall*aSize;vC=aTint.xyz*aLit*uPlace;}`
const STAR_FRAG = `varying vec3 vC; void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=length(p),e=max(0.,1.-r);gl_FragColor=vec4(vC*(exp(-r*r*190.)*2.6+exp(-r*9.)*.22*e+(exp(-abs(p.x)*60.-abs(p.y)*6.)+exp(-abs(p.y)*60.-abs(p.x)*6.))*.20*e),0.);}`
export function* create({THREE, renderer, quality, random, seed, width, height, kept = []}) {
  const detail = Math.max(.5, Math.min(.63, quality?.detail ?? .7)), scene = new THREE.Scene(), root = new THREE.Group(), eye = new THREE.PerspectiveCamera(62, width / Math.max(1, height), .3, 1250), made = [], V3 = THREE.Vector3
  root.scale.setScalar(.35); scene.add(root) // one scale round the whole of it, eye and lights included in step and see
  const u = {uT: {value: 0}, uFront: {value: -.2}, uOpen: {value: 0}, uFire: {value: 0}, uSeed: {value: seed % 97}, uLamp: {value: new V3()}, uLow: {value: 0}, uTall: {value: height}, uShell: {value: new THREE.Matrix3()}, uLean: {value: .16}, uSlit: {value: 0}, uEbb: {value: 0}, uOwn: {value: 1}, uPlace: {value: 1}, uShow: {value: 0}}
  // Sample one field of noise everywhere. Its own stream keeps all the stars in place.
  const bytes = new Uint8Array(256 * 256)
  let state = seed | 0
  for (let i = 0; i < bytes.length; i++) {
    state = Math.imul(state, 1664525) + 1013904223 | 0
    bytes[i] = state >>> 24
    if (i % 4096 === 4095) yield "grain"
  }
  const grain = new THREE.DataTexture(bytes, 256, 256, THREE.RedFormat)
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.magFilter = grain.minFilter = THREE.LinearFilter
  grain.needsUpdate = true
  made.push(grain)
  u.uGrain = {value: grain}
  const by = new V3(-1.5, 2.2, -14), her = createHer(THREE, {by, reach: 4.5}); Object.assign(u, her.u)
  const mesh = (g, vertexShader, fragmentShader, {own = {}, parent = root, order = 0, ...more} = {}) => { const m = new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, ...more}), x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; parent.add(x); made.push(g, m); return x }
  const dome = mesh(new THREE.SphereGeometry(3000, 32, 20), `varying vec3 vO; void main(){vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, SKY, {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, order: 2})
  yield; const hill = yield* createHill({THREE, scene: root, u, detail}); u.uLamp.value.copy(hill.lampAt)
  const machine = new THREE.Group(); root.add(machine); machine.visible = false // nothing of it is there until the light finds it
  // --- the rings ---
  const HUB = new V3(95, 345, -1150), rings = []
  function* ring({at, turn, late = 0, haze = .00052, speed, leanSpeed = 0, count, ...g}) { const frame = new THREE.Group(); frame.position.copy(at); frame.quaternion.copy(turn); machine.add(frame)
    const uShow = {value: 0}, body = mesh(yield* ringGeometry(THREE, g), BODY_VERT, RING_FRAG, {parent: frame, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, own: {uCount: {value: count}, uArc: {value: Math.PI * 2 * g.radius / count}, uLate: {value: late}, uHaze: {value: haze}, uNear: {value: 1}, uShow}}); const r = {frame, body, speed, home: turn.clone(), leanSpeed, swing: 0, uShow, at0: at.clone(), radius: g.radius}; rings.push(r); return r }
  // The road of brass: the circle through three places, a far foot behind the observatory, a height, and a place nearly over us.
  const A = new V3(-120, -6, -980), B = new V3(-10, 178, -470), C = new V3(38, 152, -150), ab = B.clone().sub(A), ac = C.clone().sub(A), nn = ab.clone().cross(ac), centre = nn.clone().cross(ab).multiplyScalar(ac.lengthSq()).add(ac.clone().cross(nn).multiplyScalar(ab.lengthSq())).divideScalar(2 * nn.lengthSq()).add(A), axis = nn.clone().normalize(), ex = A.clone().sub(centre).normalize()
  const R = A.distanceTo(centre), face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, axis.clone().cross(ex), axis)), roadCount = Math.round(Math.PI * 2 * R / 7.2 / 10) * 10
  const road = yield* ring({at: centre, turn: face, radius: R, tall: 46, deep: 9, segments: Math.round(420 * detail), teeth: roadCount, tooth: 4.2, count: roadCount, speed: .0022, haze: .00042}); road.body.renderOrder = -1 // near things first, the sky last: what is hidden costs nothing
  const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), seg = Math.round(190 * detail)
  yield* ring({at: HUB, turn: q(1.15, .32, 0), radius: 250, tall: 9, deep: 34, segments: seg, teeth: 150, tooth: 7, onRim: true, count: 300, speed: -.060, late: .03, leanSpeed: .075})
  yield* ring({at: HUB, turn: q(.35, .95, 0), radius: 345, tall: 36, deep: 10, segments: seg, teeth: 0, count: 360, speed: .042, late: .05, leanSpeed: -.055})
  yield* ring({at: HUB, turn: q(1.32, -.42, 0), radius: 450, tall: 12, deep: 46, segments: seg, teeth: 240, tooth: 8, onRim: true, count: 400, speed: .028, late: .01, leanSpeed: .042})
  yield* ring({at: HUB, turn: q(.25, -.80, 0), radius: 590, tall: 60, deep: 14, segments: seg, teeth: 300, tooth: 7, count: 480, speed: -.020, late: .07, haze: .0006, leanSpeed: .032})
  yield* ring({at: new V3(-60, 420, -1900), turn: q(1.02, .22, 0), radius: 900, tall: 22, deep: 52, segments: seg, teeth: 0, count: 480, speed: .012, late: .09, haze: .00074, leanSpeed: .024})
  yield "rings" // --- copies: arms and small rods, toothed wheels, balls ---
  const copies = (g, n, moons) => { g.setAttribute("aMoon", new THREE.InstancedBufferAttribute(new Float32Array(moons), 1)); const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: PART_VERT, fragmentShader: PART_FRAG, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; machine.add(x); made.push(g, m, x); return x }
  yield; const MOONS = 6, rods = copies(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateZ(Math.PI / 2).translate(.5, 0, 0), 4 + MOONS, new Array(4 + MOONS).fill(0)); yield "copies"; const wheels = copies(wheelGeometry(THREE, 22), 6 + MOONS, new Array(6 + MOONS).fill(0)); yield "copies"; const balls = copies(new THREE.SphereGeometry(1, 24, 16), 1 + 4 + MOONS, [0, 0, 0, 0, 0, ...new Array(MOONS).fill(1)])
  yield "copies" // --- the worlds ---
  const worlds = [
    {kind: 0, size: 25, at: [-45, 99, -192], go: [1, .15, 0], slow: .25, fast: 5.2, spin: .035, light: [.36, -.88, .14], rod: 3.0, haze: .00012, star: .050, tint: [1.0, .80, .55]},
    {kind: 3, size: 40, at: [150, 330, -760], go: [-1, .25, .1], slow: .9, fast: 4.2, spin: .06, light: [-.55, -.74, .30], rod: 3.6, haze: .00030, star: .040, tint: [1, .88, .66]},
    {kind: 1, size: 27, at: [-158, 176, -830], go: [.6, .45, .2], slow: 1.1, fast: 5.0, spin: .09, light: [.25, -.82, .36], rod: 3.0, haze: .00026, star: .034, tint: [.62, .82, 1.15]},
    {kind: 2, size: 11, at: [62, 118, -480], go: [-1, .10, 0], slow: .7, fast: 3.4, spin: .05, light: [-.42, -.78, .36], rod: 1.5, haze: .00026, star: .022, tint: [.9, .92, 1]},
  ]
  const sphere = new THREE.SphereGeometry(1, Math.round(84 * detail), Math.round(56 * detail)); made.push(sphere)
  const starAt = new Float32Array(12), starLit = new Float32Array(4)
  for (const w of worlds) { w.arm = new V3(...w.at).sub(HUB); w.far = w.arm.length(); w.axis = w.arm.clone().cross(new V3(...w.go).normalize()).normalize(); w.home = w.arm.clone(); w.angle = 0; w.pos = new V3(); w.full = new V3(); w.k = 1; w.uSpin = {value: 0}; w.uShow = {value: 0}
    w.own = {uKind:{value:w.kind},uSpin: w.uSpin, uShow: w.uShow, uHaze: {value: w.haze}, uLit: w.uLit = {value: 0}, uLight: {value: new V3(...w.light).normalize()}, uRingN: {value: new V3(.34, .88, .32).normalize()}}
    w.body = mesh(sphere, WORLD_VERT, worldFrag(w.kind), {own: w.own, parent: machine, order: -2, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); w.body.scale.setScalar(w.size); w.body.rotation.set(.12, 0, w.kind === 0 ? -.30 : .22) }
  const gold = worlds[1], dust = mesh(new THREE.RingGeometry(1.25, 2.4, Math.round(120 * detail), 1), WORLD_VERT, DUST_FRAG, {parent: machine, own: {uCentre: {value: gold.pos}, uLight: gold.own.uLight, uBall: {value: gold.size}, uLit: gold.uLit, uShow: gold.uShow}, transparent: true, depthWrite: false, side: THREE.DoubleSide, order: 3})
  dust.scale.setScalar(gold.size); dust.quaternion.setFromUnitVectors(new V3(0, 0, 1), gold.own.uRingN.value)
  const moons = [[0, 1.55, .15, .42, 0], [0, 2.05, .095, -.27, 2.4], [1, 2.95, .13, .22, 1.1], [2, 1.9, .22, .50, 4.0], [2, 2.7, .13, -.33, .6], [3, 2.3, .26, .6, 2.]].map(([world, reach, size, speed, phase]) => ({w: worlds[world], reach, size, speed, phase: phase + random() * .6, tilt: 1.15 + random() * .35}))
  // --- light: the planets as stars, the fan, its dust ---
  const points = (attributes, vertexShader, fragmentShader, order, more) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(attributes)) g.setAttribute(k, new THREE.BufferAttribute(a, n)); const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more}), x = new THREE.Points(g, m); x.frustumCulled = false; x.renderOrder = order; root.add(x); made.push(g, m); return x }
  const stars = points({position: [starAt, 3], aSize: [new Float32Array(worlds.map(w => w.star)), 1], aTint: [new Float32Array(worlds.flatMap(w => [...w.tint, w.size])), 4], aLit: [starLit, 1]}, STAR_VERT, STAR_FRAG, 4)
  const MOTES = Math.round(200 * detail), seeds = new Float32Array(MOTES * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  const fan = mesh(new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), FAN_VERT, FAN_FRAG, {own: {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, order: 5}), motes = points({position: [new Float32Array(MOTES * 3), 3], aSeed: [seeds, 3]}, MOTE_VERT, MOTE_FRAG, 6)
  stars.renderOrder = -4 // behind the hill and the house
  // All that only glows needs one shader, for most phones stop for every one; seen from behind, none of it ever is
  const leave=createLeave(THREE,scene,{outside:hill.outside,like:fan.material})
  yield "glows"; share([fan.material, motes.material, stars.material, dust.material, hill.halo.material,leave.veil.material], THREE.DoubleSide) // only what only glows, as before: the walls are transparent now too, for the place
  leave.ready()
  // Once the outside is solid it goes first, in the near half of the depth: what it hides of the room is not painted at all. The veil darkens the rest of the room and not the outside: it lies between the two halves.
  let first=false; const veil=leave.veil,clears=veil.onAfterRender,depths=(r,a,b)=>{if(first)r.getContext().depthRange(a,b)},orders=hill.outside.map(o=>o.renderOrder-20)
  for(const o of hill.outside){o.onBeforeRender=r=>depths(r,0,.5);o.onAfterRender=r=>depths(r,.5,1)}veil.onBeforeRender=r=>depths(r,.5,.5);veil.onAfterRender=r=>{if(first)depths(r,0,1);else clears(r)}
  // --- what the music moves; nothing here knows the time of the song ---
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), q2 = new THREE.Quaternion(), sc = new V3(), p0 = new V3(), dir = new V3(), side = new V3(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), look = new V3(), pole = new V3(.35, .62, -.70).normalize(), shell4 = new THREE.Matrix4(), toPole = new THREE.Quaternion().setFromUnitVectors(pole, Z)
  const put = (mesh_, i, at, turn, x, y, z) => mesh_.setMatrixAt(i, m4.compose(at, turn, sc.set(x, y, z)))
  let time = 0, hold = 0, last = false, full = false, fullT = 0, retreatFrom = null, closing = false, open = 0, front = -.16, fire = 0, rise = 0, low = 0, way = .0, pace = 0, gap = 0, slit = 0, tip = 0, shell = 0, notch = 0, notchAt = 0, notchV = 0, rest = 9, wasHit = false, drift = 0, entered = false, entryT = 0, retreatT = 0, placeOpen = 1, machineOn = false, fanOn = false, motesOn = false, released = false
  const exit = makeReturn(THREE)
  const smooth01 = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k, startEye = new V3(0, 4, 2), quietBy = new V3(-1.5, 2.2, -14), greatBy = new V3(-4.5, 11, -38), retreatBy = new V3(0, 10, 18), retreatEye = new V3(0, 14, 40), eyeN = new V3(), pos = new V3(), gaze = new V3(), back = new V3(0, 0, -1)
  // As a place in the sea: the copper dome as large as a hill, its slit the gate. Own 0 is the sea's lens outside it, 1 the eye in here; place-open 0 is only its walls, 1 its ground and sky too
  const site = {gate: [0, 3.5, 5.6], box: SHUT.slice(), stay: true, // box holds only what stays: dome, gallery, drum, rock, steps
    see(e, own, openPlace, she) { if (own > 0 && own < 1) entered = true; const v=exit.see(e,own,she,site.box,released),left=own<1&&exit.gone>=0,go=leaving(left?exit.gone:-1,.5),inside=left?(go.room>.002?1:0):openPlace,outer=left?go.out:1-v.own; placeOpen = inside; u.uOwn.value = left?1:v.own; u.uPlace.value = inside; hill.hu.uShellGap.value=mix(mix(1.08,1.30,v.own*v.own),3.15,v.k); hill.shell.visible = left?outer>.002:v.own<.995;
      hill.exterior(v.own,inside,v.k,v.scale,time,outer,left);if(left&&go.room>.002)leave.on(go.room,go.light,go.out);else leave.off();first=left&&go.room>.002&&outer>=1;veil.material.depthTest=first;if(first)hill.outside.forEach((o,i)=>{o.renderOrder=orders[i]});dome.visible = stars.visible = inside > .004; machine.visible = machineOn && inside > .004; fan.visible=fanOn&&inside>.004; motes.visible = motesOn && inside > .004;
      if (she) { const c = u.uHerAt.value, r = mix(1.15, her.radius, own); c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), r * her.here); u.uHerLight.value.w = 1 / (Math.max(.01,r)*her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (Math.max(.01,her.radius) * her.reach) ** 2 } }}
  const hint = {t: 0, dt: 0, gap: 0, tip: 0, turn: 0, way: 0, pace: 0}
  eye.position.copy(startEye);eye.lookAt(look.copy(startEye).add(back));eye.updateMatrixWorld();site.see(eye,1,1)
  // The road and copper shell each exceed the one-picture upload budget. Keep the real geometry, index,
  // material and pass order intact; offer its attributes in two tiny unseen draws, one per picture.
  if (renderer) {
    const tiny = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4}), stage = new THREE.Scene()
    stage.matrixWorldAutoUpdate = false
    kept.push(tiny, grain, road.body.geometry, road.body.material, hill.shell.geometry, hill.shell.material)
    scene.updateMatrixWorld(true)
    try {
      for (const o of [road.body, hill.shell]) {
        const g = o.geometry, all = g.attributes, {start, count} = g.drawRange
        // Like warm.js, use the real object state but no children and no visibility/culling gate.
        const one = Object.create(o, {children: {value: []}, visible: {value: true}, frustumCulled: {value: false}, layers: {value: new THREE.Layers()}})
        one.layers.mask = eye.layers.mask; stage.children = [one]
        yield* built(renderer, stage, eye, tiny)
        for (const attributes of [{position: all.position, normal: all.normal}, all]) {
          yield false
          const was = renderer.getRenderTarget()
          try {
            g.attributes = attributes; g.setDrawRange(0, 3)
            renderer.setRenderTarget(tiny); renderer.render(stage, eye)
          } finally {
            renderer.setRenderTarget(was); g.attributes = all; g.setDrawRange(start, count)
          }
        }
        yield false
      }
    } finally {
      stage.children = []; tiny.dispose(); kept.splice(kept.indexOf(tiny), 1)
    }
  }
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt
      const m = music || EMPTY, after = sat(m.after), build = sat(m.build), gather = sat(m.gather), on = sat(m.release) > .15
      if (on && !last) { hold = 1; full = false; closing = false; released=true } last = on; hold *= Math.exp(-dt * .16);exit.tick(dt)
      if (after > .86) {full = true;released=true} fullT = full ? fullT + dt : 0
      if (full && after < .62 && hold < .55 && !site.stay) closing = true
      // Nothing of the great picture folds while she remains inside. The borrowed lens flies back in see(), and the small solid machine stands outside.
      const want = closing ? 0 : site.stay && (full||released) ? 1 : Math.max(after, hold > .25 ? 1 : 0)
      // the halves first, then the light, then ring after ring from the horizon to the height, in about three seconds
      gap += (want * 4.1 + gather * .05 - gap) * (1 - Math.exp(-dt * (want ? 1.5 : .55))); slit = gather * .16 * Math.max(0, 1 - open / .16); open += ease(want - open, want ? 1.5 : .42, dt)
      if (want && gap > .35) front = Math.min(1.25, front + dt * (.22 + .24 * sat((front + .16) / .5) + .5 * sat((front - .55) / .4))); else if (!want) front = Math.max(-.16, front - dt * (.06 + .24 * sat((front + .1) / .5)))
      fire += ease((want && front < 1.2 ? 1 : 0) - fire, want ? 5 : 1.2, dt); rise += ease(want - rise, want ? .34 : .22, dt); low += ease(sat(m.low) - low, 1.6, dt)
      // the great ring goes on by one tooth with the low notes, swings a little over, and settles
      rest += dt; const hit = m.beat && (m.low ?? 0) > .3 || (m.hitKick ?? 0) > .6; if (hit && !wasHit && rest > 1.05) { notch += Math.PI * 2 / roadCount; rest = 0 } wasHit = hit
      notchV += ((notch - notchAt) * 95 - notchV * 11) * dt; notchAt += notchV * dt
      const going = .35 + .65 * open
      // The fold: before entry the road arch and the first planet stand folded in the slit, dim, and unfold as own rises;
      // on the way back everything folds into the dome one after another. fold 0 is in the slit, 1 is the whole machine.
      const ownNow = 1, preview = 1 - ownNow, folding = false, FOLD = new V3(0, 25.7, -51.4) // sea (0, 9, -18), the dome's heart
      const worldFold = worlds.map((w, i) => folding ? 1 - smooth01((retreatT - [4.2, 2.8, 1.4, 0][i]) / 3.2) : i === 0 ? ownNow : smooth01((ownNow - .5) / .5))
      const ringFold = rings.map((r, j) => folding ? 1 - smooth01((retreatT - (.6 + j * .7)) / 4) : j === 0 ? ownNow : smooth01((ownNow - .5) / .5))
      u.uShow.value = folding ? .8 : 0
      rings.forEach((r, j) => { const f = ringFold[j]; r.uShow.value = j === 0 ? .55 * (1 - f) : folding ? .30 * (1 - f) : 0
        r.frame.position.lerpVectors(FOLD, r.at0, f); r.frame.scale.setScalar(mix((j === 0 ? 46 : 38) / r.radius, 1, f)) })
      for (const r of rings) { r.body.rotation.z += dt * r.speed * going; if (r.leanSpeed) { r.swing += dt * r.leanSpeed * going; r.frame.quaternion.copy(r.home).premultiply(q2.setFromAxisAngle(Y, r.swing)) } }
      road.body.rotation.z += notchV * dt
      machineOn = front > -.12 || preview > .004 || folding; machine.visible = machineOn && (placeOpen > .004 || preview > .004 || folding); eyeN.copy(eye.position).multiplyScalar(2.8571)
      // worlds on their arms
      worlds.forEach((w, i) => { // The arms ease towards the middle of the view. Spin and moons keep going on long holds.
        const travel = w.angle * w.far, reach = i === 0 ? 56 : 82
        w.angle += dt * mix(w.slow, w.fast, open) * (1 - smooth01((travel - reach * .55) / (reach * .45))) / w.far; w.uSpin.value += dt * w.spin * (.4 + .6 * open)
        w.full.copy(w.home).applyAxisAngle(w.axis, w.angle).add(HUB)
        const f = worldFold[i]; w.k = mix(i === 0 ? .24 : .001, 1, f) // the first planet folded is 2.1 sea m in the slit; the others shrink behind the drum
        w.pos.lerpVectors(i === 0 ? FOLD : new V3(FOLD.x - 30 + i * 20, FOLD.y - 34, FOLD.z - 14), w.full, f)
        w.body.position.copy(w.pos); w.body.scale.setScalar(w.size * w.k); if (i === 1) { dust.position.copy(w.pos); dust.scale.setScalar(w.size * w.k) }
        w.uShow.value = i === 0 ? .9 * (1 - f) : folding ? .5 * (1 - f) : 0
        starAt[i * 3] = w.pos.x; starAt[i * 3 + 1] = w.pos.y; starAt[i * 3 + 2] = w.pos.z
        const e = (w.full.y - eyeN.y) / w.full.distanceTo(eyeN), lit = 1 - sat((front - e + .02) / .12); starLit[i] += ease(lit - starLit[i], 4, dt); w.uLit.value += Math.max(-dt * .6, Math.min(dt * .75, 1 - lit - w.uLit.value))
        if (i === 0) w.uLit.value = Math.max(w.uLit.value, (1 - f) * .6) // warm-lit in the slit, before entry and after the fold
        if (!machine.visible) return
        const hub = new V3().lerpVectors(FOLD, HUB, f); dir.subVectors(w.pos, hub).normalize()
        quat.setFromUnitVectors(X, dir); put(rods, i, hub, quat, Math.max(.01, hub.distanceTo(w.pos) - w.size * w.k * .9), w.rod * w.k, w.rod * w.k)
        p0.copy(w.pos).addScaledVector(dir, -w.size * w.k * 1.25); quat.setFromUnitVectors(Z, dir).multiply(q2.setFromAxisAngle(Z, w.angle * 40)); put(wheels, i, p0, quat, w.size * w.k * .55, w.size * w.k * .55, w.size * w.k * .8)
        p0.copy(hub).addScaledVector(dir, -95 * mix(.2, 1, f)); put(balls, 1 + i, p0, quat, 15 * mix(.2, 1, f), 15 * mix(.2, 1, f), 15 * mix(.2, 1, f)) })
      if (machine.visible) {
        const hf = Math.max(...worldFold), hub = new V3().lerpVectors(FOLD, HUB, hf), hk = mix(.15, 1, hf)
        quat.setFromAxisAngle(X, -.25); put(balls, 0, hub, quat, 40 * hk, 40 * hk, 40 * hk); q2.setFromAxisAngle(Z, time * .05); quat.multiply(q2); put(wheels, 4, hub, quat, 92 * hk, 92 * hk, 90 * hk); p0.copy(hub); p0.x -= 118 * hk; p0.y -= 20 * hk; quat.setFromAxisAngle(X, -.25).multiply(q2.setFromAxisAngle(Z, -time * .135 + .07)); put(wheels, 5, p0, quat, 35 * hk, 35 * hk, 80 * hk)
        moons.forEach((n, i) => { n.phase += dt * n.speed * going; const s = n.w.size * n.w.k; side.set(Math.cos(n.phase), Math.sin(n.phase) * Math.cos(n.tilt), Math.sin(n.phase) * Math.sin(n.tilt))
          quat.setFromUnitVectors(X, side); put(rods, 4 + i, n.w.pos, quat, s * n.reach, s * .020, s * .020); p0.copy(n.w.pos).addScaledVector(side, s * n.reach); put(balls, 5 + i, p0, quat, s * n.size, s * n.size, s * n.size)
          p0.copy(n.w.pos).addScaledVector(side, s * (n.reach - n.size * 1.9)); quat.multiply(q2.setFromAxisAngle(X, n.phase * 3)); quat.multiply(q2.setFromAxisAngle(Y, Math.PI / 2)); put(wheels, 6 + i, p0, quat, s * .13, s * .13, s * .2) })
        rods.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = balls.instanceMatrix.needsUpdate = true
      }
      stars.geometry.attributes.position.needsUpdate = stars.geometry.attributes.aLit.needsUpdate = true
      // somebody small goes up, and is at the door just before
      const goal = Math.max(way, sat(.06 + build * .80 + gather * .22)), was = way; way = closing || want ? Math.min(1, way + dt * .30) /* the last steps to the door are quick */ : Math.min(goal, way + Math.min(dt * .085, ease(goal - way, .9, dt))); pace += ease((way - was) / Math.max(dt, 1e-4) * 50 / 1.6 - pace, 3, dt)
      tip += ease(want * .16 - tip, .25, dt); hint.t = time; hint.dt = dt; hint.gap = gap; hint.tip = tip + .03 * Math.sin(time * .2) * open; hint.turn = 0; hint.way = way; hint.pace = pace; hill.step(hint)
      shell += dt * (.0035 + .006 * open); shell4.makeRotationFromQuaternion(quat.setFromAxisAngle(Z, shell).multiply(toPole)); u.uShell.value.setFromMatrix4(shell4)
      u.uT.value = time; u.uFront.value = front; u.uOpen.value = open; u.uFire.value = fire; u.uEbb.value = want ? 0 : 1; u.uLow.value = low; u.uSlit.value = slit; u.uLean.value = .15 + .03 * Math.sin(time * .11); fanOn = Math.max(open, slit) > .004; motesOn = open > .02; fan.visible = fanOn; motes.visible = motesOn && placeOpen > .004
      // the eye: low on the hill, slowly nearer; with the light it rises a little and looks up. It begins just behind the gate, looking along -z, and drifts to that seat over the first seconds in here
      drift = Math.min(1, drift + dt * (.012 + .02 * build)); if (entered) entryT += dt
      pos.set(.28 * Math.sin(time * .07), 4.62 + 1.26 * rise, 1.4 - 2.45 * drift - 1.4 * rise)
      const up = .060 + .155 * rise, yaw = -.035 + .03 * rise + .012 * Math.sin(time * .09); gaze.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up))
      const entry = smooth01(entryT / 8); pos.lerpVectors(startEye, pos, entry); gaze.lerpVectors(back, gaze, entry).normalize()
      const retreat = smooth01(retreatT / 14); if (retreat > 0) { retreatFrom ??= pos.clone() // out by the slit: great eye -> gate -> whole dome in the sea, settled 14 s after the fold begins
        const a1 = (1 - retreat) ** 2, b1 = 2 * (1 - retreat) * retreat, c1 = retreat ** 2
        pos.set(a1 * retreatFrom.x + b1 * 0 + c1 * 0, a1 * retreatFrom.y + b1 * 3.5 + c1 * 11, a1 * retreatFrom.z + b1 * 5.6 + c1 * 96)
        gaze.lerp(look.set(0 - pos.x, 9 - pos.y, -18 - pos.z).normalize(), retreat).normalize() }
      eye.position.copy(pos); eye.lookAt(look.copy(pos).add(gaze)); dome.position.copy(pos).multiplyScalar(2.8571)
      // she swims low over the path in the quiet, and up by the dome in the great picture, at a quarter of her strength there; her light falls on the shell, the observatory and the hill
      by.lerpVectors(quietBy, greatBy, open); if (retreat > 0) by.lerp(retreatBy, retreat); her.step(h, eye, dt); const quarter = 1 - .75 * open; u.uHerLight.value.x *= quarter; u.uHerLight.value.y *= quarter; u.uHerLight.value.z *= quarter; site.see(eye,1,1)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uTall.value = h },
    dispose() { leave.dispose(); hill.dispose(); for (const x of made) x.dispose() }}
}
