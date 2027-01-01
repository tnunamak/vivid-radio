// The far hanging cages, the birds, the crown and swing, and the mist for
// night-birdcage.js: the same bar profile hung in the sky and opening one
// after another; hundreds of instanced birds whose perch-to-wheel path, wing
// beat and gold rim are worked out in the vertex shader; and the tiny
// lamp-keeper swinging in the crown. Called once from the main part.
const TAU = 6.28318530718
export function addFarAndBirds(ctx) {
  const {THREE, scene, PROFILE, HAZE_FRAG, brassFrag, random, seedTurn, detail, ringS,
    keep, shader, addMesh, tubeGeo, instanced} = ctx
  // ---- far cages: the same bars, hung in the sky, opening one after another
  const farCages = []
  for (let i = 0; i < 15; i++) {
    const az = seedTurn + i / 15 * TAU + (random() - .5) * .5
    const dist = 120 + (i % 5) * 55 + random() * 45
    const scale = .55 + random() * .75 + (dist < 180 ? .25 : 0)
    farCages.push({
      x: Math.cos(az) * dist, z: Math.sin(az) * dist,
      y: 26 + random() * 78 - dist * .06, scale, delay: .12 + (i % 7) * .16 + random() * .1
    })
  }
  const FAR_VERT = PROFILE + /* glsl */`
    attribute vec4 aCage; // centre xyz, scale
    attribute vec4 aFar;  // theta, delay, phase, thickness
    uniform float uFar, uReveal;
    varying vec3 vWorld, vNorm; varying float vS, vPhase, vReveal;
    void main(){
      float s = position.x, th = aFar.x;
      float k = clamp((uFar * 1.65 - aFar.y) / .62, 0., 1.);
      float opn = k * k * (3. - 2. * k) * openLocal(th, 1.);
      vec3 c = cagePoint(s, th, opn, 0.);
      vec3 tanv = cageTangent(s, th, opn, 0.);
      vec3 radial = vec3(cos(th), 0., sin(th));
      vec3 side = normalize(cross(tanv, radial) + vec3(0., 1e-4, 0.));
      vec3 binv = normalize(cross(side, tanv));
      vec3 off = (side * normal.y + binv * normal.z) * aFar.w * (1. - .38 * s);
      vWorld = aCage.xyz + (c + off) * aCage.w;
      vNorm = normalize(side * normal.y + binv * normal.z);
      vS = s; vPhase = aFar.z;
      float dist = length(aCage.xyz - cameraPosition);
      vReveal = clamp(.10 + uReveal * 1.25 - aFar.y * .35, 0., 1.) * exp(-dist * .0011);
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`
  const FAR_FRAG = HAZE_FRAG + /* glsl */`
    uniform vec3 uLamp;
    varying vec3 vWorld, vNorm; varying float vS, vPhase, vReveal;
    void main(){
      vec3 n = normalize(vNorm);
      vec3 vd = normalize(cameraPosition - vWorld);
      float rim = pow(1. - abs(dot(n, vd)), 2.5);
      vec3 col = vec3(.020, .016, .014) + vec3(.10, .055, .020) * rim * (.4 + uAfter);
      col += vec3(.9, .48, .16) * smoothstep(.965, 1., vS) * .8;
      col = mix(hazeTone(vWorld.y), col, clamp(vReveal, 0., 1.));
      gl_FragColor = vec4(col, 1.);
    }`
  const farBarsPer = 24, farData = [], farCageData = []
  for (const cg of farCages) for (let i = 0; i < farBarsPer; i++) {
    farCageData.push(cg.x, cg.y, cg.z, cg.scale)
    farData.push(i / farBarsPer * TAU, cg.delay, random() * TAU, .11)
  }
  const farGeo = tubeGeo(16, 4)
  instanced(farGeo, "aCage", farCageData, 4)
  instanced(farGeo, "aFar", farData, 4)
  addMesh(farGeo, shader(FAR_VERT, FAR_FRAG), 1)

  // far lamp glints, one in every crown
  const lampPts = []
  for (const cg of farCages) lampPts.push(cg.x, cg.y + 24.5 * cg.scale, cg.z, cg.delay)
  const lampGeo = keep(new THREE.BufferGeometry())
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(
    lampPts.filter((_, i) => i % 4 !== 3), 3))
  lampGeo.setAttribute("aDelay", new THREE.Float32BufferAttribute(
    lampPts.filter((_, i) => i % 4 === 3), 1))
  const lampPtsMat = shader(
    `attribute float aDelay; uniform float uPx, uReveal, uT;
     varying float vA;
     void main(){
       vec4 mv = modelViewMatrix * vec4(position, 1.);
       float dist = max(-mv.z, 1.);
       gl_PointSize = clamp(uPx * 1500. / dist, 2., 30.);
       vA = clamp(.16 + uReveal * 1.2 - aDelay * .4, 0., 1.) * (.85 + .15 * sin(uT * 1.7 + aDelay * 40.));
       gl_Position = projectionMatrix * mv;
     }`,
    `varying float vA;
     void main(){
       vec2 p = gl_PointCoord - .5;
       float d = length(p) * 2.;
       float glow = exp(-d * d * 5.) + exp(-d * 3.5) * .35;
       gl_FragColor = vec4(vec3(2.6, 1.35, .45) * glow * vA, glow * vA);
     }`,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})
  const lampPoints = new THREE.Points(lampGeo, lampPtsMat)
  lampPoints.frustumCulled = false; lampPoints.renderOrder = 6; scene.add(lampPoints)

  // ---- birds: two wings and a body, instanced; perch to wheel in the shader
  function birdGeo() {
    const pos = [], nor = [], part = [], idx = []
    const tri = (a, b, c, p) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
      const base = pos.length / 3
      for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); nor.push(nx, ny, nz); part.push(p) }
      idx.push(base, base + 1, base + 2)
    }
    const quad = (a, b, c, d, p) => { tri(a, b, c, p); tri(a, c, d, p) }
    // body: a soft elongated diamond, head separate so it can lift
    const nose = [0, .03, .34], tail = [0, .05, -.36], top = [0, .15, -.02],
      bot = [0, -.12, .02], lf = [-.13, 0, .02], rt = [.13, 0, .02]
    for (const [a, b, c] of [[nose, top, lf], [nose, rt, top], [nose, lf, bot], [nose, bot, rt],
      [tail, lf, top], [tail, top, rt], [tail, bot, lf], [tail, rt, bot]]) tri(a, b, c, 0)
    const hc = [0, .10, .36], hr = .105
    const hT = [0, hc[1] + hr, hc[2]], hB = [0, hc[1] - hr, hc[2]],
      hL = [-hr, hc[1], hc[2]], hR = [hr, hc[1], hc[2]],
      hF = [0, hc[1] + .01, hc[2] + hr * 1.25], hK = [0, hc[1], hc[2] - hr]
    for (const [a, b, c] of [[hF, hT, hL], [hF, hR, hT], [hF, hL, hB], [hF, hB, hR],
      [hK, hL, hT], [hK, hT, hR], [hK, hB, hL], [hK, hR, hB]]) tri(a, b, c, 2)
    quad([-.05, .03, -.32], [.05, .03, -.32], [.16, .07, -.58], [-.16, .07, -.58], 0) // tail fan
    for (const sign of [-1, 1]) { // wings: three tapered segments each
      const xs = [.08, .42, .78, 1.12], front = [.20, .17, .10, -.02], back = [-.20, -.24, -.26, -.30]
      for (let i = 0; i < 3; i++) {
        const x0 = sign * xs[i], x1 = sign * xs[i + 1]
        const y0 = .06 + i * .015, y1 = .075 + i * .015
        if (sign > 0) quad([x0, y0, front[i]], [x1, y1, front[i + 1]], [x1, y1, back[i + 1]], [x0, y0, back[i]], 1)
        else quad([x0, y0, front[i]], [x0, y0, back[i]], [x1, y1, back[i + 1]], [x1, y1, front[i + 1]], -1)
      }
    }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1))
    g.setIndex(idx); return keep(g)
  }
  const BIRD_VERT = PROFILE + /* glsl */`
    attribute float aPart, aId;
    attribute vec4 aPerch; // theta, s, size, launch delay
    attribute vec4 aWheel; // angle offset, radius, height, phase
    uniform float uT, uWheel, uAfter;
    uniform vec2 uRuffle;
    varying vec3 vWorld, vNorm, vLocal; varying float vFly, vWing;
    void main(){
      float th = aPerch.x, s = aPerch.y, size = aPerch.z;
      float opn = openLocal(th, uOpen);
      vec3 perch = cagePoint(s, th, opn, uGather);
      perch += vec3(-cos(th), .35, -sin(th)) * .55;
      float fk = clamp(opn * 1.12 - aPerch.w * .30, 0., 1.);
      float fly = fk * fk * (3. - 2. * fk);
      float wang = th + aWheel.x + uWheel;
      vec3 wheel = vec3(cos(wang) * aWheel.y,
                        aWheel.z + sin(uT * .5 + aWheel.w) * 1.1,
                        sin(wang) * aWheel.y);
      vec3 centre = mix(perch, wheel, fly);
      centre.y += sin(3.14159265 * fly) * (3.5 + aPerch.w * 5.);
      centre = rotY(centre, sin(3.14159265 * fly) * .85);
      // local bird: wings fold, half-spread on the gather, beat in flight
      vec3 p = position, n = normal;
      float wing = step(.5, abs(aPart)) * (1. - step(1.5, abs(aPart)));
      float ruffle = (abs(aId - uRuffle.x) < .5) ? uRuffle.y : 0.;
      float beat = sin(uT * (7.5 + aWheel.w) + aWheel.w * 17.);
      float flap = mix(-.88 + uGather * .78, beat * .95, fly)
                 + ruffle * sin(uT * 34.) * .8;
      if (wing > .5) {
        float ax = abs(p.x);
        p.y += ax * sin(flap) * .9;
        p.x *= 1. - .30 * max(-flap, 0.);
        p.z -= ax * .55 * (1. - fly) * (1. - uGather * .55);
        n = normalize(vec3(n.x, n.y + sin(flap) * .8, n.z));
      }
      if (aPart > 1.5) { p.y += uGather * .07 - (1. - fly) * .03; p.z += uGather * .04; }
      float pitch = mix(.38 - uGather * .30, -.04, fly);
      float cp = cos(pitch), sp = sin(pitch);
      p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);
      n = vec3(n.x, cp * n.y - sp * n.z, sp * n.y + cp * n.z);
      // heading: inward asleep, tangent to the wheel in flight, no jumps
      vec3 perchFwd = normalize(vec3(-cos(th), .30, -sin(th)));
      vec3 wheelFwd = normalize(vec3(-sin(wang), .06, cos(wang)));
      vec3 launch = vec3(cos(th), .55, sin(th)) * sin(3.14159265 * fly) * .7;
      vec3 fwd = perchFwd * (1. - fly) + wheelFwd * fly + launch;
      fwd = fwd / max(length(fwd), 1e-4);
      vec3 right = cross(vec3(0., 1., 0.), fwd);
      right = right / max(length(right), 1e-4);
      vec3 upv = cross(fwd, right);
      vWorld = centre + (right * p.x + upv * p.y + fwd * p.z) * size;
      vNorm = normalize(right * n.x + upv * n.y + fwd * n.z);
      vLocal = position; vFly = fly; vWing = wing;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`
  const BIRD_FRAG = HAZE_FRAG + /* glsl */`
    uniform vec3 uLamp; uniform float uSnare, uGather;
    varying vec3 vWorld, vNorm, vLocal; varying float vFly, vWing;
    void main(){
      vec3 n = normalize(vNorm);
      if (!gl_FrontFacing) n = -n;
      vec3 vd = normalize(cameraPosition - vWorld);
      vec3 toLamp = uLamp - vWorld;
      float lampD = length(toLamp); vec3 ld = toLamp / max(lampD, 1e-3);
      float lampFall = 30. / (30. + lampD * lampD * .14);
      float wrap = clamp((dot(n, ld) + .6) / 1.6, 0., 1.);
      float rim = pow(1. - abs(dot(n, vd)), 2.2);
      float feather = .85 + .15 * sin(abs(vLocal.x) * 46. + vLocal.z * 9.);
      vec3 col = vec3(.007, .009, .017) * feather;
      col += vec3(.012, .020, .042) * (.5 + .5 * n.y);
      col += vec3(.85, .42, .15) * wrap * lampFall * .30 * feather;
      col += vec3(1.05, .52, .17) * rim * lampFall * .55;
      // gold at the edge, lit from beyond, once they are in the wheel
      col += vec3(1.25, .64, .18) * rim * vWing * vFly * (.35 + .85 * uAfter);
      col += vec3(.45, .30, .14) * rim * uSnare * .18;
      col = applyHaze(col, vWorld, .0095);
      gl_FragColor = vec4(col, 1.);
    }`
  const birdCount = Math.round(400 + 520 * detail)
  const perchData = [], wheelData = [], idData = []
  for (let i = 0; i < birdCount; i++) {
    const row = ringS[i % ringS.length]
    const inRow = Math.ceil(birdCount / ringS.length)
    const th = seedTurn + (Math.floor(i / ringS.length) + random() * .8) / inRow * TAU
    const s = Math.min(.965, row + (random() - .5) * .035)
    perchData.push(th, s, .62 + random() * .42, random())
    wheelData.push((random() - .5) * .9, 13 + random() * 21, 36 + random() * 19, random() * TAU)
    idData.push(i)
  }
  const bGeo = birdGeo()
  instanced(bGeo, "aPerch", perchData, 4)
  instanced(bGeo, "aWheel", wheelData, 4)
  instanced(bGeo, "aId", idData, 1)
  addMesh(bGeo, shader(BIRD_VERT, BIRD_FRAG, {side: THREE.DoubleSide}), 3)

  // ---- crown hub, swing, tiny keeper and her lamp
  const darkMat = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.016, .011, .008), toneMapped: false}))
  const brassMat = keep(new THREE.MeshBasicMaterial({color: new THREE.Color(.14, .085, .035), toneMapped: false}))
  const hub = new THREE.Group(); hub.position.set(0, 30.1, 0); scene.add(hub)
  const hubRingGeo = keep(new THREE.TorusGeometry(1.35, .17, 8, 40))
  const hubRing = new THREE.Mesh(hubRingGeo, brassMat)
  hubRing.rotation.x = Math.PI / 2; hub.add(hubRing)
  const chainGeo = keep(new THREE.CylinderGeometry(.07, .07, 90, 6))
  const chain = new THREE.Mesh(chainGeo, darkMat); chain.position.y = 45; hub.add(chain)
  // crown spikes tilt outward as it springs open (one instanced draw)
  const spikeGeo = keep(new THREE.ConeGeometry(.20, 3.4, 6)); spikeGeo.translate(0, 1.7, 0)
  const spikeInst = new THREE.InstancedBufferGeometry()
  spikeInst.index = spikeGeo.index
  spikeInst.setAttribute("position", spikeGeo.getAttribute("position"))
  spikeInst.setAttribute("normal", spikeGeo.getAttribute("normal"))
  const spikeTheta = []
  for (let i = 0; i < 16; i++) spikeTheta.push(i / 16 * TAU)
  instanced(spikeInst, "aTheta", spikeTheta, 1); keep(spikeInst)
  const spikeMat = shader(PROFILE + /* glsl */`
    attribute float aTheta;
    varying vec3 vWorld, vNorm; varying float vS, vPhase;
    void main(){
      float opn = openLocal(aTheta, uOpen);
      float tilt = .38 + opn * 1.15;
      vec3 radial = vec3(cos(aTheta), 0., sin(aTheta));
      vec3 tang = vec3(-sin(aTheta), 0., cos(aTheta));
      vec3 dirv = radial * sin(tilt) + vec3(0., cos(tilt), 0.);
      vec3 base = radial * 1.25 + vec3(0., 30.1, 0.);
      vWorld = base + tang * position.x + dirv * position.y + radial * position.z;
      vNorm = normalize(tang * normal.x + dirv * normal.y + radial * normal.z);
      vS = .98; vPhase = aTheta;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
    }`, brassFrag)
  addMesh(spikeInst, spikeMat, 2)

  const swing = new THREE.Group(); swing.position.set(0, 29.9, 0); scene.add(swing)
  const ropeGeo = keep(new THREE.CylinderGeometry(.035, .035, 4.6, 5))
  for (const sx of [-.85, .85]) {
    const rope = new THREE.Mesh(ropeGeo, darkMat)
    rope.position.set(sx, -2.3, 0); swing.add(rope)
  }
  const seatGeo = keep(new THREE.CylinderGeometry(.95, .95, .14, 20))
  const seat = new THREE.Mesh(seatGeo, brassMat); seat.position.y = -4.62; swing.add(seat)
  const cloakGeo = keep(new THREE.ConeGeometry(.46, 1.55, 14))
  const cloak = new THREE.Mesh(cloakGeo, darkMat); cloak.position.set(-.18, -3.78, 0); swing.add(cloak)
  const headGeo = keep(new THREE.SphereGeometry(.22, 14, 10))
  const head = new THREE.Mesh(headGeo, darkMat); head.position.set(-.18, -2.86, 0); swing.add(head)
  const lampGeoSmall = keep(new THREE.SphereGeometry(.30, 16, 12))
  const lampMat = keep(new THREE.MeshBasicMaterial({
    color: new THREE.Color(3.4, 1.75, .62), toneMapped: false}))
  const lampBall = new THREE.Mesh(lampGeoSmall, lampMat)
  lampBall.position.set(.72, -3.95, 0); swing.add(lampBall)
  const glowGeo = keep(new THREE.PlaneGeometry(7.5, 7.5))
  const glowMat = shader(
    `varying vec2 vP; void main(){ vP = position.xy / 3.75;
       gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    `varying vec2 vP; uniform float uAfter;
     void main(){
       float d = length(vP);
       float glow = exp(-d * d * 7.) * 1.6 + exp(-d * 3.2) * .30;
       gl_FragColor = vec4(vec3(2.4, 1.22, .42) * glow * (1. + .5 * uAfter), glow);
     }`,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide})
  const glow = new THREE.Mesh(glowGeo, glowMat)
  glow.frustumCulled = false; glow.renderOrder = 7; scene.add(glow)

  // ---- mist sheets between the rings, soft and slow
  const mistMatBase = shader(
    `varying vec2 vP; varying vec3 vWorld;
     void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.);
       vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying vec2 vP; varying vec3 vWorld;
     uniform float uT, uHush, uAfter, uSeed;
     float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
     float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
       return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                  mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
     void main(){
       float r = length(vP);
       float n = vnoise(vP * .16 + vec2(uT * .014, -uT * .009)) * .65
               + vnoise(vP * .42 - vec2(uT * .02, 0.)) * .35;
       float a = smoothstep(.30, .72, n) * (1. - smoothstep(.55, 1., r))
               * (.10 + .17 * uHush) * (1. - .55 * uAfter);
       vec3 col = mix(vec3(.030, .052, .095), vec3(.10, .075, .045), uAfter * .6);
       gl_FragColor = vec4(col, a);
     }`,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide})
  const mistGeo = keep(new THREE.CircleGeometry(1, 56))
  for (const [my, mr] of [[-7, 36], [7, 40], [19, 30]]) {
    const m = new THREE.Mesh(mistGeo, mistMatBase)
    m.rotation.x = -Math.PI / 2; m.position.y = my; m.scale.set(mr, mr, 1)
    m.frustumCulled = false; m.renderOrder = 5; scene.add(m)
  }

  return {birdCount, swing, hub, glow, lampMat}
}
