// A rolled carpet beside a lamp in a violet desert unrolls into a garden the size of the land:
// four streams, a pool holding the first star, cypresses of thread rising as the wave passes.
import {SKY, GROUND_V, GROUND_F} from "./night-carpet-shaders.js"
export const about = {name: "carpet", says: "a carpet unrolls across the desert and its pattern gets up as a garden"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const SOLID_V = `
attribute vec3 aOff; attribute vec3 aInfo;
uniform float uRise,uT,uLow,uKick;
varying vec3 vLocal; varying vec3 vInfo; varying vec3 vWorld;
void main(){
 float delay=aInfo.x, hgt=aInfo.y, kind=aInfo.z;
 float grow=clamp(uRise*1.45-delay,0.,1.);
 grow=grow*grow*(3.-2.*grow);
 vec3 p=position;
 if(kind<.5){p.xz*=mix(.15,1.,grow);p.y*=hgt*mix(.006,1.,grow);}
 else p*=grow;
 float sway=sin(uT*.7+aOff.x*.13+aOff.z*.09)*(.10+.35*uLow+.5*uKick)*grow;
 p.x+=sway*p.y*.06;
 vec3 w=vec3(aOff.x,aOff.y*(kind<.5?1.:grow),aOff.z)+p;
 vLocal=position; vInfo=aInfo; vWorld=w;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const SOLID_F = `
uniform float uT,uDusk,uKick;
varying vec3 vLocal; varying vec3 vInfo; varying vec3 vWorld;
void main(){
 float kind=vInfo.z;
 vec3 col;
 if(kind<.5){ // cypress of thread: dark teal, wound strands, gold rim to the light
   float strand=.5+.5*sin(vLocal.y*46.+atan(vLocal.z,vLocal.x)*3.);
   col=mix(vec3(.004,.030,.024),vec3(.010,.065,.045),strand);
   col+=vec3(.16,.09,.03)*pow(max(vLocal.x,0.),2.)*2.2;
   col+=vec3(.05,.03,.01)*smoothstep(.75,1.,vLocal.y);
 } else if(kind<1.5){ // blossom opened from a knot
   col=mix(vec3(.30,.07,.09),vec3(.48,.20,.10),clamp(vLocal.y*.59+.5,0.,1.));
   col+=vec3(.20,.10,.03)*uKick*.4;
 } else { // a small lamp waking along the path
   col=vec3(2.6,1.45,.55)*(0.85+.15*sin(uT*2.3+vWorld.x*.7+vWorld.z*.5));
 }
 col*=1.-.30*uDusk*(kind<1.5?1.:0.);
 gl_FragColor=vec4(col,1.);
}`
const ROLL_F = `
uniform float uT,uDusk,uLow;
varying vec3 vLocal;
void main(){
 vec3 madder=vec3(.150,.020,.014),indigo=vec3(.012,.018,.066),gold=vec3(.34,.20,.052);
 vec3 col;
 if(abs(vLocal.x)>7.35){ // the cut end: the whole garden wound into a spiral
   float r=length(vLocal.yz),a=atan(vLocal.z,vLocal.y);
   float arm=.5+.5*sin(a*3.+r*26.);
   col=mix(indigo,madder,smoothstep(.35,.65,arm));
   col=mix(col,gold,smoothstep(.12,.03,abs(arm-.5))*.8);
 } else {
   float band=.5+.5*sin(vLocal.x*2.4);
   float a=atan(vLocal.z,vLocal.y);
   float ros=.5+.5*cos(a*8.+vLocal.x*1.2);
   col=mix(indigo,madder,band*.7);
   col=mix(col,gold,smoothstep(.75,.95,ros)*.55);
 }
 float shade=.45+.55*max(vLocal.y,0.)/1.3;
 col*=shade*(1.-.3*uDusk);
 col+=vec3(.30,.14,.04)*exp(-pow((vLocal.x-6.)/3.,2.))*.5; // lamp side
 gl_FragColor=vec4(col,1.);
}`
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 4200)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const u = {uT: {value: 0}, uFrontFar: {value: -55}, uFrontNear: {value: -55}, uRollZ: {value: -55},
    uThread: {value: 0}, uRise: {value: 0}, uDusk: {value: 0}, uKick: {value: 0}, uLow: {value: 0},
    uStir: {value: 0}, uStar: {value: 0}, uSeed: {value: (seed % 997) * .041},
    uEye: {value: new THREE.Vector3()}}
  const res = []
  const mat = (vs, fs, opts = {}) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts}); res.push(m); return m }
  const mesh = (g, m, order = 0) => { const x = new THREE.Mesh(g, m); x.renderOrder = order; x.frustumCulled = false; scene.add(x); res.push(g); return x }
  const dome = mesh(new THREE.SphereGeometry(1900, 40, 24),
    mat(`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      SKY + `varying vec3 vDir;void main(){gl_FragColor=vec4(sky(vDir),1.);}`,
      {side: THREE.BackSide, depthWrite: false}), -1)
  const groundGeo = new THREE.PlaneGeometry(3000, 1900, Math.round(200 * detail) + 60, Math.round(170 * detail) + 50)
  groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, 0, -720)
  mesh(groundGeo, mat(GROUND_V, GROUND_F))
  // The roll itself, shrinking as its cloth becomes the land.
  const rollGeo = new THREE.CylinderGeometry(1.3, 1.3, 15, 44, 1, false); rollGeo.rotateZ(Math.PI / 2)
  const roll = mesh(rollGeo, mat(`varying vec3 vLocal;void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, ROLL_F))
  roll.position.set(0, 1.3, -55)
  // Someone sitting by it: a dark cloak and head, rimmed by the lamp.
  const figureMat = mat(`varying vec3 vN;void main(){vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `uniform float uDusk;varying vec3 vN;
     void main(){float rim=pow(1.-abs(normalize(vN).z),2.5);
     vec3 col=vec3(.006,.005,.016)+vec3(.38,.17,.05)*rim*.8;
     gl_FragColor=vec4(col*(1.-.3*uDusk),1.);}`)
  const cloak = mesh(new THREE.ConeGeometry(.85, 1.7, 20), figureMat); cloak.position.set(10.6, .85, -53.4)
  const head = mesh(new THREE.SphereGeometry(.30, 18, 14), figureMat); head.position.set(10.6, 1.95, -53.4)
  // The lamp: a small bright heart; the ground shader lays its pool of light.
  const lamp = mesh(new THREE.SphereGeometry(.20, 16, 12),
    mat(`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float uT;void main(){gl_FragColor=vec4(vec3(3.4,1.9,.7)*(.9+.1*sin(uT*7.)),1.);}`))
  lamp.position.set(8.8, .55, -53)
  // Merged geometry with per-instance offset/info: cypresses, blossoms, lamps.
  function merged(build, places) {
    const pos = [], off = [], info = []
    for (const pl of places) {
      const verts = build(pl)
      for (const v of verts) { pos.push(v[0], v[1], v[2]); off.push(pl.x, pl.y, pl.z); info.push(pl.delay, pl.h, pl.kind) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("aOff", new THREE.Float32BufferAttribute(off, 3))
    g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 3))
    return g
  }
  function cypress() { // a slender lathed teardrop, seven sides, six rings
    const sides = 7, rings = [[0, .55], [.14, .95], [.34, 1], [.58, .78], [.80, .45], [.94, .18], [1, .02]]
    const verts = []
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < sides; s++) {
      const a0 = s / sides * Math.PI * 2, a1 = (s + 1) / sides * Math.PI * 2
      const P = (ring, a) => [Math.cos(a) * ring[1] * 1.5, ring[0], Math.sin(a) * ring[1] * 1.5]
      const A = P(rings[r], a0), B = P(rings[r], a1), C = P(rings[r + 1], a1), D = P(rings[r + 1], a0)
      verts.push(A, B, C, A, C, D)
    }
    return verts
  }
  function ball(rad, seg) {
    const verts = []
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) {
      const P = (a, b) => [rad * Math.sin(b) * Math.cos(a), rad * Math.cos(b), rad * Math.sin(b) * Math.sin(a)]
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2
      const b0 = j / seg * Math.PI, b1 = (j + 1) / seg * Math.PI
      verts.push(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b0), P(a1, b1), P(a0, b1))
    }
    return verts
  }
  const places = []
  const delayFor = (x, z) => Math.max(0, Math.min(.92,
    (z <= -55 ? (-55 - z) / 880 : ((z + 55) / 150) / 1.6) * 1.25 - .04 + Math.abs(x) / 2400))
  // Cypress rows flanking both streams, and a farther ring of them.
  for (let z = -640; z <= 30; z += 36) for (const sx of [-26, 26])
    places.push({x: sx + (random() - .5) * 3, y: .3, z: z + (random() - .5) * 6, delay: delayFor(sx, z), h: 17 + random() * 9, kind: 0})
  for (let x = -240; x <= 240; x += 36) if (Math.abs(x) > 40)
    places.push({x: x + (random() - .5) * 3, y: .3, z: -300 + (x > 0 ? 26 : -26), delay: delayFor(x, -300), h: 15 + random() * 8, kind: 0})
  // Blossoms opening from the medallion knots of the field.
  const nb = Math.round(150 * detail)
  for (let i = 0; i < nb; i++) {
    const x = (random() - .5) * 430, z = -620 + random() * 640
    if (Math.abs(x) < 16 || Math.abs(z + 300) < 16) continue
    places.push({x, y: 1.1 + random() * 1.6, z, delay: delayFor(x, z) + .08, h: 1, kind: 1})
  }
  // Small lamps waking along the stream banks.
  for (let z = -620; z <= 20; z += 44) for (const sx of [-11.5, 11.5])
    places.push({x: sx, y: 1.0, z, delay: delayFor(sx, z) + .05, h: 1, kind: 2})
  for (let x = -220; x <= 220; x += 44) if (Math.abs(x) > 30)
    places.push({x, y: 1.0, z: -300 + (x > 0 ? 11.5 : -11.5), delay: delayFor(x, -300) + .05, h: 1, kind: 2})
  const solidGeo = merged(pl => pl.kind === 0 ? cypress() : ball(pl.kind === 1 ? .85 : .42, pl.kind === 1 ? 7 : 6), places)
  mesh(solidGeo, mat(SOLID_V, SOLID_F))
  let elapsed = 0, unroll = 0, rise = 0, thread = 0, dusk = 0, star = 0, kick = 0, low = 0
  let released = false, wasRelease = false, restSeen = false, drift = 0
  eye.position.set(0, 3.4, 26); eye.lookAt(0, -4, -124)
  return {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
    const m = music || {}, after = sat(m.after), build = sat(m.build), gather = sat(m.gather)
    const on = sat(m.release) > .15
    if (on && !wasRelease) { released = true; restSeen = false }
    wasRelease = on
    if (after > .5) released = true
    // Verse: threads creep while the low notes stir the free end; breath: still.
    if (!released) thread = Math.min(1, thread + dt * .05 * (0.3 + build) * (1 - gather) * (0.4 + sat(m.low)))
    // Release: one long rolling wave, about seven seconds to the horizon.
    if (released && unroll < 1) unroll = Math.min(1, unroll + dt / 7 * (0.35 + 0.65 * Math.max(after, .35)))
    const e = unroll * unroll * (3 - 2 * unroll)
    u.uFrontFar.value = -55 - 880 * e
    u.uFrontNear.value = -55 + 150 * Math.min(1, e * 1.6)
    // The pattern gets up behind the wave; at rest the trees lie down again.
    const riseGoal = released ? Math.min(1, Math.max(0, e * 1.25 - .12)) * (0.25 + 0.75 * Math.max(after, restSeen ? 0 : 1)) : 0
    if (released && after < .35 && unroll >= 1) restSeen = true
    rise += ((restSeen ? riseGoal * .18 : riseGoal) - rise) * (1 - Math.exp(-dt * .55))
    dusk += (Math.min(1, (released ? .55 : .15) + .45 * sat(m.hush)) - dusk) * (1 - Math.exp(-dt * .25))
    star += ((released ? 1 : .35 + .4 * gather) - star) * (1 - Math.exp(-dt * .4))
    kick += (sat(m.hitKick) - kick) * (1 - Math.exp(-dt * 9))
    low += (sat(m.low) - low) * (1 - Math.exp(-dt * 2.2))
    u.uT.value = elapsed; u.uThread.value = thread; u.uRise.value = rise
    u.uDusk.value = Math.min(1, dusk); u.uStar.value = star; u.uKick.value = kick; u.uLow.value = low
    u.uStir.value = released ? 0 : low * (1 - gather) * (0.5 + build)
    const rollScale = Math.max(.12, 1 - e * .92)
    roll.scale.set(1, rollScale, rollScale); roll.position.y = 1.3 * rollScale
    roll.rotation.x = low * .05 * (1 - gather) * (released ? 0 : 1)
    // Camera: far and still, a slow approach in the verse, then a low glide
    // above the cloth toward the pool, still travelling after the release.
    const glide = e
    if (released && unroll >= 1) drift = Math.min(38, drift + dt * 1.15)
    const camZ = 26 - 20 * build * (1 - glide) - 205 * glide - drift
    const camY = 3.4 + 1.2 * build * (1 - glide) + 8.5 * glide
    const camX = Math.sin(elapsed * .05) * 2.5 + glide * 9 * Math.sin(elapsed * .045 + 1)
    eye.position.set(camX, camY, camZ)
    // Quiet: horizon and roll in the upper middle, dark sand behind her.
    // Glide: the look settles on the pool itself, centre frame above her bell.
    eye.lookAt(camX * .4 * (1 - glide), -4 + 4 * glide, (camZ - 150) * (1 - glide) - 300 * glide)
    u.uEye.value.copy(eye.position)
    dome.position.copy(eye.position)
  }, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
  dispose() { for (const r of res) r.dispose() }}
}
