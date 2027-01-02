// Orrery: one copper observatory with a slit, a refractor and the same star dial beneath it.
// Light climbs the night to reveal three immense brass rims and two worlds; the closed dome stays behind her.
import {sharing} from "./night-join.js"
import {built} from "./night-pieces.js"
import {AIR, BODY_VERT, RING_FRAG, WORLD_VERT, worldFrag, DUST_FRAG, ringGeometry, perforatedRim} from "./night-orrery-kit.js"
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
 float hills=ridge(az);c=mix(c,vec3(.014,.024,.056)+vec3(.05,.022,.008)*uOpen*exp(-az*az*6.),(1.-smoothstep(hills-.002,hills+.002,e))*.75);
 gl_FragColor=vec4(c*uPlace,uPlace);}`
const FAN_VERT = `varying vec2 vQ;uniform vec3 uLens,uBeamDir;void main(){
 float d=position.y*440.,wide=2.+d*.102;vec2 q=vec2(position.x*wide,d);vQ=q;
 vec3 V=normalize(cameraPosition-uLens*.35),right=normalize(cross(uBeamDir,V)+vec3(.001,0.,0.));
 gl_Position=projectionMatrix*viewMatrix*vec4((uLens+uBeamDir*q.y+right*q.x)*.35,1.);
}`
const FAN_FRAG = AIR + `varying vec2 vQ;void main(){
 float d=max(vQ.y,0.),wide=2.+d*.102,a=vQ.x/wide;
 float core=exp(-sq(a*5.)),halo=exp(-sq(a*2.0)),dust=.7+.3*noise(vec2(vQ.x*.2+uT*.025,d*.08-uT*.10));
 float reveal=1.-smoothstep(uFront*420.-35.,uFront*420.+30.,d);
 float k=(core*.6+halo*.13)*dust*reveal*uFire*exp(-d/210.)*smoothstep(0.,2.,d)*(1.-smoothstep(350.,435.,d))*uOwn*uPlace;
 gl_FragColor=vec4(vec3(1.,.58,.24)*k,0.);
}`
const MOTE_VERT = `attribute vec3 aSeed;uniform vec3 uLens,uBeamDir;uniform float uT,uOpen,uTall,uFront,uPlace;varying float vA;void main(){
 float k=fract(aSeed.x+uT*(.010+.014*aSeed.z)),d=5.+220.*k*k,wide=1.+d*.07;
 vec3 p=uLens+uBeamDir*d+vec3((aSeed.y-.5)*wide,.3*sin(uT*.5+aSeed.x*50.),(aSeed.z-.5)*wide);
 vec4 v=viewMatrix*vec4(p*.35,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uTall*.045/max(1.,-v.z)*(1.+1.6*aSeed.z),1.,max(1.,uTall*.005));
 vA=uOpen*uPlace*smoothstep(0.,.05,k)*(1.-smoothstep(.6,1.,k))*(.35+.65*aSeed.z)*step(d,uFront*420.)*(.6+.4*sin(uT*(1.+aSeed.y)+aSeed.x*60.));
}`
const MOTE_FRAG = `varying float vA; void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(vec3(1.,.62,.28)*a*vA*.9,0.);}`
export function* create({THREE, renderer, quality, random, seed, width, height, kept = []}) {
  const detail = Math.max(.5, Math.min(.63, quality?.detail ?? .7)), scene = new THREE.Scene(), root = new THREE.Group(), eye = new THREE.PerspectiveCamera(62, width / Math.max(1, height), .3, 1250), made = [], V3 = THREE.Vector3
  root.scale.setScalar(.35); scene.add(root) // one scale round the whole of it, eye and lights included in step and see
  const u = {uT: {value: 0}, uFront: {value: -.2}, uOpen: {value: 0}, uFire: {value: 0}, uSeed: {value: seed % 97}, uLamp: {value: new V3()}, uLow: {value: 0}, uTall: {value: height}, uShell: {value: new THREE.Matrix3()}, uLean: {value: .16}, uSlit: {value: 0}, uEbb: {value: 0}, uOwn: {value: 1}, uPlace: {value: 1}, uShow: {value: 0}, uPlanet:{value:new THREE.Vector4()},uOccult:{value:new THREE.Vector4()},uLens:{value:new V3()},uBeamDir:{value:new V3(0,.55,-.83)}}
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
  const rings = []
  function* ring({at, turn, late = 0, haze = .00052, speed, leanSpeed = 0, count, ...g}) { const frame = new THREE.Group(); frame.position.copy(at); frame.quaternion.copy(turn); machine.add(frame)
    const uShow = {value: 0}, body = mesh(yield* (g.braces?perforatedRim(THREE,g):ringGeometry(THREE,g)), BODY_VERT, RING_FRAG, {parent: frame, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, own: {uCount: {value: count}, uArc: {value: Math.PI * 2 * g.radius / count}, uLate: {value: late}, uHaze: {value: haze}, uNear: {value: late>0?.8:1}, uShow}}); const r = {frame, body, speed, home: turn.clone(), leanSpeed, swing: 0, uShow, at0: at.clone(), radius: g.radius}; rings.push(r); return r }
  // Three great rims, seen from under their near edges, not one beam cutting the view.
  const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z))
  const roadCount=72, secondCount=96
  // Two parallel pitch circles meet high over the telescope. Their tooth
  // pitch radii (284 and 378) differ in exactly the 72:96 count ratio.
  const road=yield* ring({at:new V3(-10,-65,-370),turn:q(0,0,0),radius:225,tall:32,deep:82,segments:120,teeth:roadCount,tooth:36,onRim:true,braces:36,count:roadCount,speed:.050,haze:.00036})
  road.body.name="near pierced bronze wheel";road.body.renderOrder=-1
  const second=yield* ring({at:new V3(-10,597,-390),turn:q(0,0,0),radius:330,tall:30,deep:60,segments:128,teeth:secondCount,tooth:36,onRim:true,braces:48,count:secondCount,speed:-.050*roadCount/secondCount,late:.22,haze:.00085})
  second.body.name="second meshing blue wheel";second.body.rotation.z=Math.PI/secondCount
  const third=yield* ring({at:new V3(-130,-270,-900),turn:q(.13,-.13,0),radius:650,tall:18,deep:36,segments:112,teeth:96,tooth:24,onRim:true,count:96,speed:.040,late:.4,haze:.0011})
  third.body.name="far mist wheel"
  yield "three great rims"
  const worlds=[
    {kind:0,size:65,at:[24,80,-500],spin:.025,light:[-.38,-.34,.86],haze:.00018},
    {kind:3,size:32,at:[115,95,-410],spin:.027,light:[-.38,-.34,.86],haze:.0002}
  ]
  const sphere=new THREE.SphereGeometry(1,44,28);made.push(sphere)
  for(const w of worlds){
    w.pos=new V3(...w.at);w.uSpin={value:0};w.uShow={value:0}
    w.own={uKind:{value:w.kind},uSpin:w.uSpin,uShow:w.uShow,uHaze:{value:w.haze},uLit:w.uLit={value:0},uLight:{value:new V3(...w.light).normalize()},uRingN:{value:new V3(.34,.88,.32).normalize()}}
    w.body=mesh(sphere,WORLD_VERT,worldFrag(w.kind),{own:w.own,parent:machine,order:-2,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})
    w.body.name=w.kind===0?"great rose planet":"ringed travelling planet";w.body.scale.setScalar(w.size);w.body.rotation.z=-.22;w.body.visible=false
  }
  const gold=worlds[1],dust=mesh(new THREE.RingGeometry(1.25,2.4,64,1),WORLD_VERT,DUST_FRAG,{parent:machine,own:{uCentre:{value:gold.pos},uLight:gold.own.uLight,uBall:{value:gold.size},uLit:gold.uLit,uShow:gold.uShow},transparent:true,depthWrite:false,side:THREE.DoubleSide,order:3})
  dust.name="ringed planet rings";dust.scale.setScalar(gold.size);dust.quaternion.setFromUnitVectors(new V3(0,0,1),gold.own.uRingN.value)
  // --- light: the planets as stars, the fan, its dust ---
  const points = (attributes, vertexShader, fragmentShader, order, more) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(attributes)) g.setAttribute(k, new THREE.BufferAttribute(a, n)); const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more}), x = new THREE.Points(g, m); x.frustumCulled = false; x.renderOrder = order; root.add(x); made.push(g, m); return x }
  const MOTES = Math.round(200 * detail), seeds = new Float32Array(MOTES * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = random()
  const fan = mesh(new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), FAN_VERT, FAN_FRAG, {own: {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, order: 5}), motes = points({position: [new Float32Array(MOTES * 3), 3], aSeed: [seeds, 3]}, MOTE_VERT, MOTE_FRAG, 6)
  // All that only glows needs one shader, for most phones stop for every one; seen from behind, none of it ever is
  const leave=createLeave(THREE,scene,{outside:hill.outside,like:fan.material})
  yield "glows"; yield* sharing([fan.material, motes.material, dust.material,leave.veil.material], THREE.DoubleSide) // only what only glows, as before: the walls are transparent now too, for the place
  yield* leave.prepare()
  // --- what the music moves; nothing here knows the time of the song ---
  const quat=new THREE.Quaternion(), Z=new V3(0,0,1),look=new V3(),pole=new V3(.35,.62,-.70).normalize(),shell4=new THREE.Matrix4(),toPole=new THREE.Quaternion().setFromUnitVectors(pole,Z)
  let releaseAt=0, time = 0, hold = 0, last = false, full = false, fullT = 0, retreatFrom = null, closing = false, open = 0, front = -.16, fire = 0, rise = 0, low = 0, way = .0, pace = 0, gap = 0, slit = 0, tip = 0, shell = 0, notch = 0, notchAt = 0, notchV = 0, rest = 9, wasHit = false, drift = 0, entered = false, entryT = 0, retreatT = 0, placeOpen = 1, machineOn = false, fanOn = false, motesOn = false, released = false
  const exit = makeReturn(THREE)
  const smooth01 = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k, startEye = new V3(0, 4, 2), quietBy = new V3(-1.5, 2.2, -14), greatBy = new V3(-3.5, 7, -20), retreatBy = new V3(0, 10, 18), retreatEye = new V3(0, 14, 40), eyeN = new V3(), pos = new V3(), gaze = new V3(), back = new V3(0, 0, -1)
  // As a place in the sea: the copper dome as large as a hill, its slit the gate. Own 0 is the sea's lens outside it, 1 the eye in here; place-open 0 is only its walls, 1 its ground and sky too
  const site = {gate: [0, 3.5, 5.6], box: SHUT.slice(), stay: true, // box holds only what stays: dome, gallery, drum, rock, steps
    see(e, own, openPlace, she) { if (own > 0 && own < 1) entered = true; const v=exit.see(e,own,she,site.box,released),left=own<1&&exit.gone>=0,go=leaving(left?exit.gone:-1,.5),inside=left?(go.room>.002?1:0):openPlace,outer=left?go.out:1-v.own; placeOpen = inside; u.uOwn.value = left?1:v.own; u.uPlace.value = inside; hill.hu.uShellGap.value=mix(1.08,1.30,v.own*v.own); hill.shell.visible = left?outer>.002:v.own<.995;
      hill.exterior(v.own,inside,v.k,v.scale,time,outer,left);if(left&&go.room>.002)leave.on(go.room,go.light,go.out);else leave.off();dome.visible = inside > .004; machine.visible = machineOn && inside > .004; fan.visible=fanOn&&inside>.004; motes.visible = motesOn && inside > .004;
      if (she) { const c = u.uHerAt.value, r = mix(1.15, her.radius, own); c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), r * her.here); u.uHerLight.value.w = 1 / (Math.max(.01,r)*her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (Math.max(.01,her.radius) * her.reach) ** 2 } }}
  const hint = {t: 0, dt: 0, gap: 0, tip: 0, turn: 0, way: 0, pace: 0,seat:0,charge:0,liftLamp:0}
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
      if (on && !last) { if(!released)releaseAt=time; hold = 1; full = false; closing = false; released=true } last = on; hold *= Math.exp(-dt * .16);exit.tick(dt)
      if (after > .86) {if(!released)releaseAt=time;full = true;released=true} fullT = full ? fullT + dt : 0
      if (full && after < .62 && hold < .55 && !site.stay) closing = true
      // Nothing of the great picture folds while she remains inside. The borrowed lens flies back in see(), and the small solid machine stands outside.
      const want = closing ? 0 : site.stay && (full||released) ? 1 : Math.max(after, hold > .25 ? 1 : 0)
      // the halves first, then the light, then ring after ring from the horizon to the height, in about three seconds
      gap += (want * 4.1 + gather * .05 - gap) * (1 - Math.exp(-dt * (want ? 1.5 : .55))); slit = gather * .16 * Math.max(0, 1 - open / .16); open += ease(want - open, want ? 1.5 : .42, dt)
      const driftTime=released?Math.max(0,time-releaseAt):0
      // The charge reaches the lens before the release; the optical beam
      // travels outward, then the three pieces of machine emerge in depth.
      front=released?1.25*smooth01(driftTime/2.5):-.16
      fire+=ease((released&&driftTime<2.7?1:0)-fire,released?5:1.2,dt)
      rise+=ease(want-rise,want?.34:.22,dt);low+=ease(sat(m.low)-low,1.6,dt)
      // Meshed wheels advance in opposite directions with their pitch ratio
      // intact. A gentle shared acceleration preserves tooth-to-gap alignment.
      const going=released?(.90+.10*smooth01(driftTime/2.5))*(.97+.03*Math.sin(driftTime*.57)):0
      for(let i=0;i<rings.length;i++){
        const r=rings[i],a=i===0?.05:i===1?.50:1.25,b=i===0?1.65:i===1?2.1:2.5
        r.uShow.value=released?smooth01((driftTime-a)/(b-a)):0
        r.body.rotation.z+=dt*r.speed*going;r.body.visible=r.uShow.value>.001
      }
      machineOn=released&&driftTime>.03;machine.visible=machineOn&&placeOpen>.004
      const P=worlds[0],S=worlds[1],climb=smooth01((driftTime-1.3)/7.7)
      P.pos.set(24+15*Math.sin(driftTime*.12),80+218*climb+7*Math.sin(driftTime*.25),-500)
      const cross=smooth01((driftTime-7.5)/5),nearer=smooth01((driftTime-6)/3.5),away=smooth01((driftTime-12)/4)
      const z=-570+160*nearer-125*away;S.pos.set(96-133*cross-35*away,P.pos.y*(-z/500)+38*(1-nearer)+7*Math.sin(driftTime*.35),z)
      for(let i=0;i<worlds.length;i++){
        const w=worlds[i],start=i?1.25:.55,arrive=smooth01((driftTime-start)/1.5),show=released&&arrive>.001
        w.body.position.copy(w.pos);w.uSpin.value+=released?dt*w.spin:0;w.body.visible=show;w.uLit.value=show?arrive:0
        if(i===1){dust.position.copy(w.pos);dust.visible=show}
        else u.uPlanet.value.set(w.pos.x,w.pos.y,w.pos.z,show?w.size:0)
      }
      u.uOccult.value.set(S.pos.x,S.pos.y,S.pos.z,S.uLit.value>.9?S.size:0)
      // somebody small goes up, and is at the door just before
      const goal = Math.max(way, sat(.06 + build * .80 + gather * .22)), was = way; way = closing || want ? Math.min(1, way + dt * .30) /* the last steps to the door are quick */ : Math.min(goal, way + Math.min(dt * .085, ease(goal - way, .9, dt))); pace += ease((way - was) / Math.max(dt, 1e-4) * 50 / 1.6 - pace, 3, dt)
      tip += ease(want * .16 - tip, .25, dt); hint.t = time; hint.dt = dt; hint.gap = gap; hint.tip = tip + .03 * Math.sin(time * .2) * open; hint.turn = 0; hint.way = way; hint.pace = pace;
      hint.seat=smooth01(entryT/3.3);hint.liftLamp=released?1:smooth01((entryT-3.8)/1.2);hint.charge=released?1:smooth01((entryT-4.0)/5.3);hill.step(hint)
      shell += dt * (.0035+.016*hint.liftLamp+.028*hint.charge+.008*open); shell4.makeRotationFromQuaternion(quat.setFromAxisAngle(Z, shell).multiply(toPole)); u.uShell.value.setFromMatrix4(shell4)
      u.uT.value = time; u.uFront.value = front; u.uOpen.value = open; u.uFire.value = fire; u.uEbb.value = want ? 0 : 1; u.uLow.value = low; u.uSlit.value = slit; u.uLean.value = -.30 + .03 * Math.sin(time * .11); fanOn = released&&front>.005&&fire>.01; motesOn = released&&open>.02; fan.visible = fanOn; motes.visible = motesOn && placeOpen > .004
      // the eye: low on the hill, slowly nearer; with the light it rises a little and looks up. It begins just behind the gate, looking along -z, and drifts to that seat over the first seconds in here
      drift = Math.min(1, drift + dt * (.012 + .02 * build)); if (entered) entryT += dt
      pos.set(.28 * Math.sin(time * .07), 4.62 + 1.26 * rise, 1.4 + 1.4*drift + 1.2*rise)
      const up = .055 + .12 * rise, yaw = -.008 + .025 * rise + .012 * Math.sin(time * .09); gaze.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), -Math.cos(yaw) * Math.cos(up))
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
