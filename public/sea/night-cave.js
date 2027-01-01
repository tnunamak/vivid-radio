// The painted animals that wake: a tiny lamp-bearer before a huge curved
// wall of pale stone, horses and aurochs and deer in ochre and charcoal.
// On the release the herd runs along the wall, over the ceiling, past us,
// and the rock thins into a plain at red-gold sunrise.
import {NOISE_GLSL, ANIMAL_GLSL} from "./night-cave-animals.js"
import {SKY, PLAIN, WALL, FIGURE, GLOW, ROCK, DUST_VERT, DUST_FRAG} from "./night-cave-place.js"
export const about = {name: "cave", says: "the painted herd wakes and runs out of the stone into sunrise"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const sstep = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const mix = (a, b, k) => a + (b - a) * k

const VERT = `varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;
 vNorm=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*w;}`

const HERD_VERT = `
attribute vec3 aHome; attribute vec4 aData; attribute vec2 aLane;
uniform float uT,uRun;
varying vec2 vP; varying vec3 vWorld; varying vec4 vInfo;
vec3 herdPos(float s,vec3 home,vec4 data,vec2 lane){
 vec3 p0=home;
 vec3 p1=vec3(home.x+15.,home.y+1.2,home.z+2.2);
 vec3 p2=vec3(home.x+21.+lane.x*5.,21.5+lane.y*3.2,3.);
 vec3 p3=vec3(lane.x*(11.+abs(lane.y)*7.),4.2+lane.y*2.4,13.);
 vec3 p4=vec3(lane.x*46.+(data.x-.5)*70.,2.4+lane.y*1.5,-165.-data.x*95.);
 vec3 a=mix(p0,p1,smoothstep(0.,.30,s));
 a=mix(a,p2,smoothstep(.26,.52,s));
 a=mix(a,p3,smoothstep(.50,.72,s));
 a=mix(a,p4,smoothstep(.70,1.,s));
 return a;
}
void main(){
 float delay=aData.w;
 float s=clamp((uRun*1.28-delay*.30),0.,1.);
 s=s*s*(3.-2.*s)*.25+s*.75;
 float gallop=smoothstep(.015,.12,s)*(1.-smoothstep(.93,1.,s)*.35);
 float phase=uT*1.55+aData.x*7.31;
 vec3 centre=herdPos(s,aHome,aData,aLane);
 vec3 ahead=herdPos(min(s+.012,1.),aHome,aData,aLane);
 vec3 fwd=ahead-centre;
 fwd=mix(vec3(1.,0.,0.),normalize(fwd+vec3(1e-4)),step(.0001,length(fwd)));
 vec3 up0=vec3(0.,1.,0.);
 vec3 up=normalize(up0-fwd*dot(up0,fwd)+vec3(0.,1e-4,0.));
 float grow=1.+3.1*smoothstep(.38,.68,s);
 float scale=aData.z*grow;
 float pitch=sin(phase*6.2831+1.1)*.055*gallop;
 float cp=cos(pitch),sp=sin(pitch);
 vec2 lp=vec2(position.x*cp-position.y*sp,position.x*sp+position.y*cp);
 centre.y+=sin(phase*6.2831)*.10*scale*gallop;
 vec3 world=centre+fwd*(lp.x*scale)+up*(lp.y*scale);
 vP=position.xy; vWorld=world;
 vInfo=vec4(aData.x,aData.y,gallop,s);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const HERD_FRAG = NOISE_GLSL + ANIMAL_GLSL + `
uniform float uT,uOpen,uLampI,uReturn,uSeed; uniform vec3 uLamp;
varying vec2 vP; varying vec3 vWorld; varying vec4 vInfo;
void main(){
 float seed=vInfo.x,kind=vInfo.y,gallop=vInfo.z,s=vInfo.w;
 float breathe=sin(uT*.85+seed*43.)*(1.-gallop);
 float air=smoothstep(.45,.85,s);
 vec2 p=vP*vec2(1.,1.28);
 float d=animal(p,kind,uT*1.55+seed*7.31,gallop,breathe,0.,0.);
 d+=(cnoise(p*34.+seed*61.)-.5)*.020*(1.-air*.8);       // blown pigment edge
 float alpha=1.-smoothstep(-.007,.009,d);
 if(alpha<.004) discard;
 float pick=fract(seed*7.13);
 vec3 pigment=pick<.45?vec3(.44,.155,.06):(pick<.78?vec3(.52,.30,.10):vec3(.085,.075,.065));
 float mottle=.72+.55*cfbm(p*7.+seed*29.);
 float belly=smoothstep(.12,-.25,p.y);
 pigment*=mottle*(.82+.30*belly);
 float ld=length(vWorld-uLamp);
 float pool=uLampI/(1.+ld*ld*.016);
 vec3 col=pigment*(vec3(.085,.075,.07)+vec3(1.05,.58,.26)*pool*1.15);
 // half paint, half air: sunrise through the body, rim burning
 col=mix(col,pigment*vec3(1.5,.72,.34)+vec3(.34,.12,.03),air*uOpen);
 float rim=exp(-abs(d)*34.);
 col+=vec3(1.3,.48,.14)*rim*air*uOpen*.85;
 col+=vec3(.9,.42,.16)*rim*(1.-air)*pool*.35;
 alpha*=mix(1.,.86,air)* (1.-uReturn);
 gl_FragColor=vec4(col,alpha);
}`

const HORSE_FRAG = NOISE_GLSL + ANIMAL_GLSL + `
uniform float uT,uOpen,uLampI,uLook,uSeed; uniform vec3 uLamp;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNorm;
void main(){
 vec2 p=(vUv-.5)*vec2(1.,1.28);
 float ear=pow(.5+.5*sin(uT*.7),18.)*uLook;
 float d=animal(p,0.,0.,0.,sin(uT*.8),uLook,ear);
 d+=(cnoise(p*34.+3.)-.5)*.020;
 float alpha=1.-smoothstep(-.007,.009,d);
 if(alpha<.004) discard;
 float ld=length(vWorld-uLamp);
 float pool=uLampI/(1.+ld*ld*.016);
 vec3 pigment=vec3(.46,.16,.065)*(.72+.55*cfbm(p*7.+3.));
 vec3 col=pigment*(vec3(.085,.075,.07)+vec3(1.05,.58,.26)*pool*1.2);
 col+=vec3(.9,.42,.16)*exp(-abs(d)*34.)*pool*.4;
 // one dark eye, placed for the turned head
 vec2 eye=mix(vec2(.505,.385),vec2(.16,.47),uLook);
 col*=1.-.75*(1.-smoothstep(.008,.02,length(p-eye)));
 alpha*=1.-uOpen*.96;
 gl_FragColor=vec4(col,alpha);
}`

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 900)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const rnd = typeof random === "function" ? random : (() => { let s = (seed || 17) >>> 0; return () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296 } })()
  const u = {uT: {value: 0}, uOpen: {value: 0}, uRun: {value: 0}, uLow: {value: 0},
    uLampI: {value: 1}, uKick: {value: 0}, uLook: {value: 0}, uReturn: {value: 0},
    uSeed: {value: ((seed || 17) % 997) * .037}, uLamp: {value: new THREE.Vector3(-4.6, 1.7, -6.8)}}
  const resources = []
  const mat = (vs, fs, opts = {}) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts}); resources.push(m); return m }
  const add = (geo, material, order) => { const m = new THREE.Mesh(geo, material); m.renderOrder = order; m.frustumCulled = false; scene.add(m); resources.push(geo); return m }

  const sky = add(new THREE.SphereGeometry(700, 32, 20),
    mat(`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      SKY, {side: THREE.BackSide, depthWrite: false}), 0)

  const plain = add(new THREE.PlaneGeometry(560, 560, 1, 1), mat(VERT, PLAIN), 1)
  plain.rotation.x = -Math.PI / 2; plain.position.set(0, -.02, -150)

  // the curved wall, bending over into a ceiling above the paintings
  const segX = Math.round(56 * detail) + 16, segY = 34
  const wallGeo = new THREE.PlaneGeometry(68, 30, segX, segY)
  const wp = wallGeo.attributes.position
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i), y = wp.getY(i) + 15
    const z = -17 + Math.pow(Math.abs(x) / 34, 2) * 11 + sstep(19, 30, y) * 17
      + Math.sin(x * .55 + y * .3) * .35 + Math.sin(x * 1.7 - y * .8) * .16
    wp.setXYZ(i, x, y, z)
  }
  wallGeo.computeVertexNormals()
  add(wallGeo, mat(VERT, WALL, {side: THREE.DoubleSide}), 2)

  // stalactites and side pillars: the cave mouth framing the picture
  const rockMat = mat(VERT, ROCK)
  for (let i = 0; i < 13; i++) {
    const len = 5 + rnd() * 9, rad = .8 + rnd() * 1.7
    const cone = add(new THREE.ConeGeometry(rad, len, 7, 2), rockMat, 3)
    cone.rotation.x = Math.PI + (rnd() - .5) * .16
    cone.rotation.z = (rnd() - .5) * .2
    cone.position.set(-26 + i * 4.4 + (rnd() - .5) * 3, 25.5 - len / 2 + rnd() * 2, -4 + rnd() * 13)
  }
  for (const sx of [-1, 1]) {
    const pillar = add(new THREE.CylinderGeometry(2.2, 4.2, 30, 8, 3), rockMat, 3)
    pillar.position.set(sx * (21 + rnd() * 3), 12, 2 + rnd() * 4)
    pillar.rotation.z = sx * .07
  }

  // the herd: paintings on the wall that become the running herd
  const count = Math.round(44 + 66 * detail)
  const herdGeo = new THREE.InstancedBufferGeometry()
  const base = new THREE.PlaneGeometry(1, .78)
  herdGeo.index = base.index; herdGeo.attributes.position = base.attributes.position
  herdGeo.attributes.uv = base.attributes.uv
  const home = new Float32Array(count * 3), data = new Float32Array(count * 4), lane = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const row = rnd(), x = -23 + rnd() * 46
    const y = 5.5 + Math.pow(row, 1.25) * 13.5
    const z = -17 + Math.pow(Math.abs(x) / 34, 2) * 11 + sstep(19, 30, y) * 17 + .55
    home.set([x, y, z], i * 3)
    const kind = rnd() < .52 ? 0 : (rnd() < .55 ? 1 : 2)
    data.set([rnd(), kind, 2.7 + rnd() * 3.1, rnd()], i * 4)
    lane.set([(rnd() < .5 ? -1 : 1) * (.55 + rnd() * .8), rnd() * 2 - 1], i * 2)
  }
  herdGeo.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 3))
  herdGeo.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4))
  herdGeo.setAttribute("aLane", new THREE.InstancedBufferAttribute(lane, 2))
  herdGeo.instanceCount = count
  add(herdGeo, mat(HERD_VERT, HERD_FRAG, {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 4)

  // the one horse that stays, and looks round at rest
  const horse = add(new THREE.PlaneGeometry(7.6, 5.9),
    mat(VERT, HORSE_FRAG, {transparent: true, depthWrite: false}), 4)
  horse.position.set(11.5, 8.6, -14.9); horse.rotation.y = -.1

  const figure = add(new THREE.PlaneGeometry(1.15, 1.95),
    mat(VERT, FIGURE, {transparent: true, depthWrite: false}), 5)
  figure.position.set(-5.1, .98, -7)
  const glow = add(new THREE.PlaneGeometry(3.4, 3.4),
    mat(VERT, GLOW, {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), 7)
  glow.position.copy(u.uLamp.value)

  const dustCount = Math.round(1300 * detail)
  const dustGeo = new THREE.BufferGeometry()
  const dPos = new Float32Array(dustCount * 3), dSeed = new Float32Array(dustCount * 4)
  for (let i = 0; i < dustCount; i++) { dSeed.set([rnd(), rnd(), rnd(), rnd()], i * 4) }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3))
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 4))
  const dust = new THREE.Points(dustGeo,
    mat(DUST_VERT, DUST_FRAG, {transparent: true, depthWrite: false}))
  dust.renderOrder = 6; dust.frustumCulled = false; scene.add(dust); resources.push(dustGeo)

  let elapsed = 0, lowS = 0, buildS = 0, gatherS = 0, afterS = 0, hushS = 0
  let run = 0, open = 0, look = 0, returnFade = 0, running = false, fullSeen = false, prevRelease = 0
  const EMPTY = {}
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
      const m = music || EMPTY, k = 1 - Math.exp(-dt * 1.6)
      lowS += (sat(m.low) - lowS) * k; buildS += (sat(m.build) - buildS) * k
      gatherS += (sat(m.gather) - gatherS) * (1 - Math.exp(-dt * 2.2))
      afterS += (sat(m.after) - afterS) * (1 - Math.exp(-dt * 1.1))
      hushS += (sat(m.hush) - hushS) * k
      const rel = sat(m.release)
      if (rel > .4 && prevRelease <= .4) { running = true; fullSeen = false; returnFade = 0 }
      prevRelease = rel
      if (afterS > .55) { running = true; fullSeen = true }
      if (running) run = Math.min(1, run + dt / 11.5 * (.45 + .75 * afterS))
      if (run >= 1 && afterS < .3) running = false
      // rock thins as the herd runs; it knits back together in the rest
      const openGoal = running || fullSeen ? sstep(.10, .52, run) : open
      if (afterS > .25 || running) open += (openGoal - open) * (1 - Math.exp(-dt * 1.4))
      else open = Math.max(0, open - dt * .10 * (.4 + hushS))
      // late rest: the far herd fades, the paintings return for the next song
      if (!running && afterS < .2 && hushS > .45 && run > .9) {
        returnFade = Math.min(1, returnFade + dt * .22)
        if (returnFade >= 1) { run = 0; open = 0; fullSeen = false }
      } else if (run < .05) returnFade = Math.max(0, returnFade - dt * .3)
      const lookGoal = fullSeen && afterS < .45 && open < .55 ? 1 : 0
      look += (lookGoal - look) * (1 - Math.exp(-dt * .9))
      // the lamp: sways with the low notes, sinks in the breath, flickers
      const flicker = .90 + .06 * Math.sin(elapsed * 12.7) + .04 * Math.sin(elapsed * 29.3 + 1.7)
      const lampI = (0.62 + .55 * lowS) * (1 - .58 * gatherS) * flicker + .25 * open
      u.uT.value = elapsed; u.uOpen.value = open; u.uRun.value = run
      u.uLow.value = lowS; u.uLampI.value = lampI; u.uLook.value = look
      u.uReturn.value = returnFade; u.uKick.value = sat(m.hitKick)
      const sway = Math.sin(elapsed * .65) * (.45 + 1.45 * lowS) * (1 - gatherS * .7)
      u.uLamp.value.set(-4.6 + sway, 1.7 + Math.sin(elapsed * 1.9) * .05 * (1 + lowS), -6.8 + sway * .2)
      glow.position.copy(u.uLamp.value); figure.position.x = -5.1 + sway * .92
      const gs = 3.1 + .5 * lampI; glow.scale.set(gs / 3.4, gs / 3.4, 1)
      // camera: far through the cave mouth, travelling in through the verse,
      // pushed through the opening with the herd, drawn back at rest
      const approach = Math.max(buildS * .75, gatherS)
      let camZ = mix(31, 13.5, approach); camZ = mix(camZ, 2.5, open * .88)
      const camY = mix(4.4, 6.8, open) + Math.sin(elapsed * .21) * .35
      const camX = Math.sin(elapsed * .16) * 1.1 + open * 3.2
      eye.position.set(camX, camY, camZ)
      eye.lookAt(mix(-.5, 7, open), mix(8.8, 7.2, open), -34)
      sky.position.copy(eye.position)
      figure.rotation.y = Math.atan2(eye.position.x - figure.position.x, eye.position.z - figure.position.z)
      glow.rotation.y = figure.rotation.y
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() }}
}
