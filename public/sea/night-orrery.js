// Orrery: a tiny observatory on a dark hill; when its dome parts, the night
// itself is the inside of an immense brass orrery, lit by the dome's one lamp.
import {VERT, BRASS_FRAG, PLANET_FRAG, ringGeometry, ENV} from "./night-orrery-kit.js"
export const about = {name: "orrery", says: "the dome opens and the sky is a brass machine turning over the hill"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp01 = sat
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.45, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 1600)
  const lampPos = new THREE.Vector3(-16, 26, -78) // the dome's lamp: the one light
  const u = {
    uReveal: {value: 0}, uRest: {value: 0}, uSlit: {value: 0}, uLow: {value: 0},
    uGlint: {value: 0}, uStarTurn: {value: 0}, uSeed: {value: (seed % 89) * .37},
    uLampPos: {value: lampPos}, uFlicker: {value: 1},
  }
  const resources = []
  const mat = (frag, extra, opts) => {
    const m = new THREE.ShaderMaterial(Object.assign({
      uniforms: Object.assign({}, u, extra || {}), vertexShader: VERT, fragmentShader: frag,
    }, opts || {}))
    resources.push(m); return m
  }
  const mesh = (geo, material, parent) => {
    const m = new THREE.Mesh(geo, material); (parent || scene).add(m); resources.push(geo); return m
  }
  // ---- sky: thick night, a few stars moving a little too evenly ----
  const sky = mesh(new THREE.SphereGeometry(900, 40, 24), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uReveal, uRest, uStarTurn, uSeed;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)) + uSeed) * 43758.5453); }
    void main(){
      vec3 d = normalize(vL);
      float h = clamp(d.y, -1., 1.);
      vec3 col = mix(vec3(.016,.020,.045), vec3(.002,.005,.020), smoothstep(-.08,.75,h));
      col += vec3(.05,.035,.02) * exp(-abs(h + .02) * 9.) * (.5 + .5 * uReveal); // warm breath at the horizon
      col += vec3(.012,.02,.05) * exp(-pow((h - .42) * 2.6, 2.));                 // soft high night
      // Stars on a turning lattice: even, mechanical, already hinting at the machine.
      float ca = cos(uStarTurn), sa = sin(uStarTurn);
      vec3 sd = vec3(ca * d.x - sa * d.z, d.y, sa * d.x + ca * d.z);
      vec2 g = vec2(atan(sd.x, -sd.z), asin(clamp(sd.y, -1., 1.))) * 46.;
      vec2 id = floor(g), f = fract(g);
      vec2 k = vec2(hash(id), hash(id + 19.7));
      float star = 1. - smoothstep(.02, .10, length(f - mix(vec2(.25), vec2(.75), k)));
      float starAmt = step(.93, k.x) * smoothstep(.02, .22, d.y);
      col += vec3(.55,.65,.85) * star * starAmt * (.16 + .5 * uRest) * (1. - .55 * uReveal);
      gl_FragColor = vec4(col, 1.);
    }`, null, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2
  // ---- the long dark hill ----
  const hillY = (x, z) => {
    const crest = 15 * Math.exp(-Math.pow((z + 86 + x * .22) / 46, 2))
    const fall = 9 * Math.exp(-Math.pow((x + 30) / 90, 2)) * Math.exp(-Math.pow((z + 40) / 90, 2))
    return crest + fall - 4 + 1.6 * Math.sin(x * .045 + z * .03) + .8 * Math.sin(x * .13 - z * .07)
  }
  const hillGeo = new THREE.PlaneGeometry(560, 420, Math.round(110 * detail), Math.round(80 * detail))
  hillGeo.rotateX(-Math.PI / 2)
  {
    const p = hillGeo.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, hillY(p.getX(i), p.getZ(i) - 60))
    hillGeo.computeVertexNormals()
  }
  const hill = mesh(hillGeo, mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform vec3 uLampPos; uniform float uReveal;
    void main(){
      vec3 N = normalize(vN);
      vec3 toLamp = uLampPos - vP; float lampDist = length(toLamp);
      vec3 L = toLamp / max(lampDist, .001);
      float warm = max(dot(N, L), 0.) * (140. / (140. + lampDist * lampDist)) * (.35 + 1.5 * uReveal);
      float slope = 1. - N.y;
      vec3 col = mix(vec3(.006,.010,.028), vec3(.014,.022,.045), smoothstep(-4., 16., vP.y));
      col = mix(col, vec3(.020,.026,.040), smoothstep(.04,.30,slope) * .6);   // bare shoulder of the hill
      col += vec3(.85,.45,.16) * warm * .16;                                  // lamp light spilling down
      float haze = 1. - exp(-max(length(cameraPosition - vP) - 60., 0.) * .0045);
      col = mix(col, vec3(.014,.020,.042), haze * .75);
      gl_FragColor = vec4(col, 1.);
    }`))
  hill.position.z = -60
  // ---- observatory: round wall, lit door, dome in two halves ----
  const obs = new THREE.Group(); obs.position.set(-16, hillY(-16, -78), -78); scene.add(obs)
  const stone = mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform vec3 uLampPos; uniform float uReveal, uFlicker;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      vec3 toLamp = uLampPos - vP; float lampDist = length(toLamp);
      vec3 L = toLamp / max(lampDist, .001);
      float warm = max(dot(N, L), 0.) * (60. / (60. + lampDist * lampDist)) * (.4 + 1.8 * uReveal) * uFlicker;
      float rim = pow(1. - max(dot(N, V), 0.), 3.);
      vec3 col = vec3(.018,.024,.045) * (.55 + .45 * N.y) + vec3(.9,.5,.2) * warm * .22;
      col += vec3(.10,.16,.32) * rim * .35;
      col *= .85 + .15 * sin(vL.y * 6.2831);   // courses of stone
      gl_FragColor = vec4(col, 1.);
    }`)
  const wall = mesh(new THREE.CylinderGeometry(6.4, 7.0, 6, 40, 1), stone, obs); wall.position.y = 3
  const cornice = mesh(new THREE.TorusGeometry(6.55, .32, 8, 44), stone, obs)
  cornice.rotation.x = Math.PI / 2; cornice.position.y = 6.05
  const door = mesh(new THREE.PlaneGeometry(1.7, 3.1), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uFlicker;
    void main(){
      vec2 q = vL.xy / vec2(.85, 1.55);
      float arch = step(abs(q.x), 1.) * step(q.y, .45 + .55 * sqrt(max(1. - q.x * q.x, 0.)));
      if(arch < .5) discard;
      float frame = smoothstep(.78,.95,abs(q.x)) + smoothstep(.82,.98,q.y);
      vec3 col = mix(vec3(2.6,1.35,.45) * uFlicker, vec3(.10,.06,.03), clamp(frame,0.,1.));
      col *= .8 + .2 * sin(q.y * 9.);          // planks in the lit door
      gl_FragColor = vec4(col, 1.);
    }`), obs)
  door.position.set(2.4, 1.55, 6.15); door.rotation.y = .36
  const domeMat = mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform vec3 uLampPos; uniform float uReveal, uSlit;
    ${ENV}
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      if(dot(N, V) < 0.) N = -N;
      vec3 toLamp = uLampPos - vP; float lampDist = length(toLamp);
      vec3 L = toLamp / max(lampDist, .001);
      vec3 R = reflect(-V, N);
      vec3 col = vec3(.05,.07,.11) * envLight(R, L, .4 + 2. * uReveal) * 3.4;
      col += vec3(.9,.5,.2) * max(dot(N, L), 0.) * (.10 + .8 * uReveal) * 22. / (22. + lampDist * lampDist);
      col += vec3(.35,.5,.85) * pow(1. - max(dot(N, V), 0.), 3.) * .10;  // cold rim against the sky
      float ribs = .82 + .18 * sin(atan(vL.z, vL.x) * 24.);
      gl_FragColor = vec4(col * ribs, 1.);
    }`, null, {side: THREE.DoubleSide})
  const domeGroup = new THREE.Group(); domeGroup.position.y = 6.1; obs.add(domeGroup)
  const halves = []
  for (let s = 0; s < 2; s++) {
    const g = new THREE.SphereGeometry(6.5, 36, 18, s * Math.PI, Math.PI, 0, Math.PI / 2)
    g.rotateY(Math.PI / 2) // halves become left and right
    const half = mesh(g, domeMat, domeGroup)
    half.userData.side = s === 0 ? -1 : 1
    halves.push(half)
  }
  // The gold slit and the lamp itself, inside the dome.
  const slitGlow = mesh(new THREE.BoxGeometry(.16, 6.2, .16), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uSlit, uReveal, uFlicker;
    void main(){ gl_FragColor = vec4(vec3(3.2,1.7,.55) * (uSlit + uReveal) * uFlicker, 1.); }`), domeGroup)
  slitGlow.position.y = 3
  const lampCore = mesh(new THREE.SphereGeometry(1.15, 20, 14), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uReveal, uSlit, uFlicker;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      float core = pow(max(dot(N, V), 0.), 1.5);
      gl_FragColor = vec4(vec3(3.4,1.8,.6) * core * (.25 + uSlit + 2.2 * uReveal) * uFlicker, 1.);
    }`), domeGroup)
  lampCore.position.y = 2.2
  // Broad soft fan of warm light going up from the parted dome.
  const fan = mesh(new THREE.CylinderGeometry(75, 3.5, 300, 40, 1, true), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uReveal, uFlicker;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      float edge = pow(abs(dot(N, V)), 1.6);          // soft silhouette, no hard cone edge
      float along = clamp(vL.y / 300. + .5, 0., 1.);
      float fade = pow(1. - along, 1.7) * smoothstep(0., .10, along);
      vec3 col = vec3(1.0,.55,.20) * edge * fade * uReveal * .34 * uFlicker;
      gl_FragColor = vec4(col, 1.);
    }`, null, {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}))
  fan.position.set(-14, obs.position.y + 122, -160); fan.rotation.x = -.62; fan.rotation.z = -.08; fan.renderOrder = 6; fan.frustumCulled = false
  // ---- path of three lamps, and somebody small going up it ----
  const pathPts = []
  for (let i = 0; i <= 10; i++) {
    const k = i / 10, x = 14 - 27 * k + 5 * Math.sin(k * 4.2), z = -6 - 66 * k
    pathPts.push(new THREE.Vector3(x, hillY(x, z), z))
  }
  const lampMat = mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uFlicker;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      float core = pow(max(dot(N, V), 0.), 1.4);
      gl_FragColor = vec4(vec3(3.0,1.55,.5) * core * uFlicker + vec3(.25,.12,.03), 1.);
    }`)
  const postMat = mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    void main(){ gl_FragColor = vec4(vec3(.008,.010,.022), 1.); }`)
  const poolMat = mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uFlicker;
    void main(){
      float r = length(vL.xy) / 4.2;
      float pool = exp(-r * r * 2.6);
      gl_FragColor = vec4(vec3(.9,.45,.14) * pool * .30 * uFlicker, 1.);
    }`, null, {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})
  for (const k of [.18, .5, .82]) {
    const p = pathPts[Math.round(k * 10)]
    const post = mesh(new THREE.CylinderGeometry(.07, .09, 2.3, 6), postMat)
    post.position.set(p.x + 1.1, p.y + 1.15, p.z)
    const bulb = mesh(new THREE.SphereGeometry(.34, 14, 10), lampMat)
    bulb.position.set(p.x + 1.1, p.y + 2.45, p.z)
    const pool = mesh(new THREE.CircleGeometry(4.2, 26), poolMat)
    pool.rotation.x = -Math.PI / 2; pool.position.set(p.x + 1.1, p.y + .12, p.z); pool.renderOrder = 3
  }
  const person = new THREE.Group(); scene.add(person)
  const body = mesh(new THREE.CapsuleGeometry(.30, .85, 4, 10), postMat, person); body.position.y = .95
  const head = mesh(new THREE.SphereGeometry(.24, 12, 9), postMat, person); head.position.y = 1.78
  // ---- the orrery: concentric brass rings, arms, planets, moons ----
  const orrery = new THREE.Group(); orrery.position.set(8, 92, -300); scene.add(orrery)
  const ringSeg = Math.round(200 * detail)
  const rings = [
    {radius: 50, width: 2.8, thick: 1.0, teeth: 200},
    {radius: 78, width: 3.8, thick: 1.3, teeth: 270},
    {radius: 112, width: 5.2, thick: 1.8, teeth: 340},
    {radius: 158, width: 7.4, thick: 2.4, teeth: 420},
  ]
  const ringMats = []
  for (const r of rings) {
    const m = mat(BRASS_FRAG, {uTeeth: {value: r.teeth}, uShadowAng: {value: 0}, uShadowAmt: {value: 0}})
    ringMats.push(m)
    mesh(ringGeometry(THREE, r.radius, r.width, r.thick, ringSeg), m, orrery)
  }
  // Central hub and spokes' root: a dark brass sun-wheel the arms turn about.
  const hubMat = mat(BRASS_FRAG, {uTeeth: {value: 90}, uShadowAng: {value: 0}, uShadowAmt: {value: 0}})
  const hub = mesh(new THREE.TorusGeometry(11, 2.6, 12, 64), hubMat, orrery)
  const hubCore = mesh(new THREE.SphereGeometry(5.2, 24, 16), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform vec3 uLampPos; uniform float uReveal, uRest;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      vec3 L = normalize(uLampPos - vP);
      float lit = max(dot(N, L), 0.);
      vec3 col = vec3(.30,.18,.07) * (.05 + lit * (0.2 + 1.6 * uReveal));
      col += vec3(1.0,.6,.25) * pow(1. - max(dot(N, V), 0.), 3.) * (.08 + .8 * uReveal);
      gl_FragColor = vec4(col * (1. - .8 * uRest), 1.);
    }`), orrery)
  hubCore.scale.z = .55
  const glowMat = () => mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform float uRest, uReveal;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      float glow = pow(max(dot(N, V), 0.), 3.5);
      gl_FragColor = vec4(vec3(.75,.82,1.0) * glow * (.06 + 1.5 * uRest) * (1. - .4 * uReveal), 1.);
    }`, null, {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false})
  const planets = []
  const makePlanet = (orbit, size, kind, speed, startAng, moonCount) => {
    const armGroup = new THREE.Group(); orrery.add(armGroup)
    const armMat = mat(BRASS_FRAG, {uTeeth: {value: 40}, uShadowAng: {value: 0}, uShadowAmt: {value: 0}})
    const arm = mesh(new THREE.BoxGeometry(orbit, .85, .55), armMat, armGroup)
    arm.position.x = orbit / 2
    const counter = mesh(new THREE.SphereGeometry(2.2, 14, 10), armMat, armGroup)
    counter.position.x = -13
    const holder = new THREE.Group(); holder.position.x = orbit; armGroup.add(holder)
    const ball = mesh(new THREE.SphereGeometry(size, 40, 28),
      mat(PLANET_FRAG, {uKind: {value: kind}}), holder)
    const glow = mesh(new THREE.SphereGeometry(size * 1.75, 24, 16), glowMat(), holder)
    glow.renderOrder = 8
    const moons = []
    for (let i = 0; i < moonCount; i++) {
      const moonArm = new THREE.Group(); holder.add(moonArm)
      const rod = mesh(new THREE.BoxGeometry(size * 1.9, .22, .18), armMat, moonArm)
      rod.position.x = size * .95
      const moon = mesh(new THREE.SphereGeometry(size * .20, 18, 12),
        mat(PLANET_FRAG, {uKind: {value: 2}}), moonArm)
      moon.position.x = size * 1.9
      moons.push({arm: moonArm, speed: .55 - i * .17, phase: random() * 6.283})
    }
    const p = {armGroup, holder, ball, glow, moons, speed, ang: startAng, size}
    planets.push(p); return p
  }
  const blue = makePlanet(50, 5.8, 1, -.052, 3.6, 1)
  const ringed = makePlanet(78, 7.6, 3, -.034, .95, 2)
  const banded = makePlanet(112, 12.5, 0, -.016, 2.45, 2)
  // The ringed planet's wide thin ring of dust, shadowed by its own ball.
  const dust = mesh(ringGeometry(THREE, 15.5, 9.5, .22, Math.round(140 * detail)), mat(`
    varying vec3 vP; varying vec3 vN; varying vec3 vL;
    uniform vec3 uLampPos; uniform float uReveal, uRest;
    void main(){
      vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vP);
      if(dot(N, V) < 0.) N = -N;
      vec3 L = normalize(uLampPos - vP);
      float rad = length(vL.xy);
      float lanes = .45 + .55 * sin(rad * 4.2 + sin(atan(vL.y, vL.x) * 2.) * .8);
      float edge = smoothstep(10.6, 12.2, rad) * (1. - smoothstep(19.2, 20.4, rad));
      float lit = .25 + .75 * max(dot(N, L), 0.);
      vec3 col = vec3(.62,.48,.30) * lanes * lit * (.08 + 1.5 * uReveal);
      col += vec3(1.0,.65,.3) * pow(1. - max(dot(N, V), 0.), 3.) * .25 * uReveal;
      float ballShadow = exp(-pow(vL.y / 6., 2.)) * smoothstep(6., 14., vL.x);
      gl_FragColor = vec4(col * (1. - .65 * ballShadow * uReveal) * (1. - .7 * uRest), edge * .92);
    }`, null, {transparent: true, side: THREE.DoubleSide, depthWrite: false}), ringed.holder)
  dust.rotation.x = 1.12; dust.rotation.y = .35; dust.renderOrder = 4
  orrery.rotation.set(1.0, 0, -.16)
  // ---- song-driven state; nothing reads a clock, everything integrates music ----
  let elapsed = 0, reveal = 0, rest = 0, slit = 0, low = 0, glint = 0, approach = 0
  let domeTurn = 0, starTurn = 0, walk = .08, bobPhase = 0, sweep = 0
  let hold = 0, lastRelease = false, fullSeen = false, closing = 0
  const lookTarget = new THREE.Vector3()
  const flickerPhase = random() * 20
  return {
    scene, eye,
    step(frame) {
      const dt = Math.min(.05, Math.max(0, Number.isFinite(frame.dt) ? frame.dt : 0))
      const m = frame.music || {}
      elapsed += dt
      const after = sat(m.after), gather = sat(m.gather), build = sat(m.build)
      const hush = sat(m.hush), level = sat(m.level)
      const releaseOn = sat(m.release) > .15
      if (releaseOn && !lastRelease) { hold = 1; fullSeen = false; closing = 0 }
      lastRelease = releaseOn
      hold *= Math.exp(-dt * .10)
      if (after > .85) fullSeen = true
      if (fullSeen && after < .62) closing = Math.min(1, closing + dt * .14)
      const revealGoal = Math.max(hold, after) * (1 - closing)
      reveal += (revealGoal - reveal) * (1 - Math.exp(-dt * (revealGoal > reveal ? .42 : .30)))
      rest += ((closing > .25 ? 1 : 0) - rest) * (1 - Math.exp(-dt * .35))
      if (releaseOn) rest = 0
      low += (sat(m.low) - low) * (1 - Math.exp(-dt * 2.2))
      // Verse: dome turns with the low notes, gold slit opens; breath: it shuts.
      const verse = clamp01(build * 1.4 + level * .5) * (1 - gather) * (1 - reveal)
      slit += (verse * (.35 + .65 * low) - slit) * (1 - Math.exp(-dt * 2.6))
      domeTurn += dt * low * .22 * (1 - reveal * .7)
      starTurn += dt * .0045 * (1 + build * .6)       // even, mechanical turning
      glint = Math.max(glint * Math.exp(-dt * 5.5), sat(m.hitKick) * .8, sat(m.hitSwell) * .6)
      approach += ((build * .55 + reveal * .45) - approach) * (1 - Math.exp(-dt * .30))
      sweep += dt * reveal * (1 - closing * .6)       // nearest ring comes over us, ~10 s
      u.uReveal.value = reveal; u.uRest.value = rest; u.uSlit.value = slit
      u.uLow.value = low; u.uGlint.value = glint; u.uStarTurn.value = starTurn
      u.uFlicker.value = .92 + .08 * Math.sin(elapsed * 11 + flickerPhase) * Math.sin(elapsed * 3.7)
      // Dome halves: a slit in the verse, parting wide on the release, closing at rest.
      const part = slit * .22 + reveal * 4.6
      for (const half of halves) {
        half.position.x = half.userData.side * part
        half.rotation.z = -half.userData.side * reveal * .38
      }
      domeGroup.rotation.y = domeTurn
      lampPos.set(-16, obs.position.y + 8.2 + reveal * 1.5, -78)
      fan.material.uniforms.uReveal.value = reveal
      // Planets turn at their true different speeds; the banded one is carried
      // through the upper half while the song is full.
      for (const p of planets) {
        p.ang += dt * p.speed * (1 + build * .5)
        p.armGroup.rotation.z = p.ang
        p.ball.rotation.y += dt * .05
        for (const moon of p.moons) {
          moon.phase += dt * moon.speed * (1 + reveal * .4)
          moon.arm.rotation.z = moon.phase
          moon.arm.rotation.x = .5
        }
      }
      banded.ang -= dt * reveal * .052 * (1 - closing)  // the great pass, upper half
      ringMats[2].uniforms.uShadowAng.value = banded.ang
      ringMats[2].uniforms.uShadowAmt.value = reveal
      // The whole machine settles lower and nearer as the nearest ring rises over us.
      const sweepK = clamp01(sweep / 10)
      orrery.position.set(8 - 4 * sweepK, 92 + 34 * sweepK, -300 + 62 * sweepK)
      orrery.rotation.x = 1.0 - .26 * sweepK
      orrery.rotation.z = -.16 + .05 * Math.sin(elapsed * .05)
      // Somebody small goes up the path while the verse builds.
      walk += (clamp01(.08 + build * .8 + reveal * .12) - walk) * (1 - Math.exp(-dt * .25))
      bobPhase += dt * (2.2 + level * 3) * (build > .05 && reveal < .8 ? 1 : .25)
      const fi = Math.min(9.999, walk * 10), i0 = Math.floor(fi), fr = fi - i0
      const pa = pathPts[i0], pb = pathPts[i0 + 1]
      person.position.set(
        pa.x + (pb.x - pa.x) * fr,
        pa.y + (pb.y - pa.y) * fr + Math.abs(Math.sin(bobPhase)) * .07,
        pa.z + (pb.z - pa.z) * fr)
      person.rotation.y = Math.atan2(pb.x - pa.x, pb.z - pa.z)
      // Camera: far and low, travelling up the hill; on the release it rises
      // and tilts up under the nearest ring, then rests. Lower middle stays dark.
      const camX = 7 - 5.5 * approach + 1.2 * Math.sin(elapsed * .06)
      const camY = 6.5 + 5.5 * approach + 13 * reveal * (1 - closing * .45)
      const camZ = 42 - 34 * approach
      eye.position.set(camX, camY, camZ)
      lookTarget.set(-6 + 4 * reveal, 17 + 38 * reveal * (1 - closing * .4) + 6 * approach, -120)
      eye.lookAt(lookTarget)
      sky.position.copy(eye.position)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() },
  }
}
