// lighthouse: a far light turning in blue-grey mist that is seen everywhere. Its beam is long and
// soft, sweeping round in about nine seconds; what it crosses appears — a leaning mast with rigging,
// a stair, a bare tree, one waiting figure — each with a dark blade of shade behind it in the lit
// mist. In the upper half, in the middle, from the first second, a huge darker shape stands against
// the sky and is taken for a cliff. In the breath the beam slows almost to a stop. On the release it
// comes round, rests on the cliff from the side and below, and the light climbs from the chin over
// the lips to the closed eyes in five seconds: it is a face, a hundred metres high, half of it in
// deep shade. Then, very slowly, she breathes out and mist flows down from her lips. The camera
// rises with the light. Blue-grey, warm white, one rust red. Nothing pops in; the middle behind
// her stays calm and rather dark, and at least a fifth of the picture reads even in the quiet.
import {buildFace, mistMaterial, breathMaterial, backdropMaterial, lampMaterial, coneMaterial, buoyMaterial, SHADOW_GLSL} from "./night-lighthouse-parts.js"
export const about = {name: "lighthouse", says: "a far light turning in mist, and the immense sleeping face it finally rests on"}

const clamp01 = x => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k
const turnTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d }

export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.min(1, Math.max(.45, (quality && quality.detail) || .7))
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(.016, .026, .045)
  const eye = new THREE.PerspectiveCamera(60, width / height, .1, 900)
  let s = (seed * 2654435761 | 0) || 17
  const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const pick = () => (random ? random() : rnd())

  // The lamp, far to the left. Everything is lit from this one place, or by the mist itself.
  const LAMP = new THREE.Vector3(-52, 36, -185)
  const FACE_AT = new THREE.Vector3(0, 66, -210) // upper half, middle, there from the first second

  const u = {
    uT: {value: 0}, uLamp: {value: LAMP}, uBeam: {value: new THREE.Vector3(-1, -.05, 0)},
    uBeamPower: {value: 1}, uMist: {value: .0017}, uKick: {value: 0}, uBreath: {value: 0},
    uHalo: {value: 0},
    // occluders for the dark blades: mast, tree, stair, figure, rock, tower (xyz centre, w radius)
    uOcc: {value: [new THREE.Vector4(-18, 18, -89, 4.2), new THREE.Vector4(20, 20, -118, 7.0),
      new THREE.Vector4(11, 10, -96, 6.0), new THREE.Vector4(-10.5, 2, -42, 1.7),
      new THREE.Vector4(-10.5, -1, -42, 4.4), new THREE.Vector4(-52, 17, -185, 5.0)]},
  }

  // One light for every solid thing, plus the mist's own blue-grey ambient so forms read in the
  // quiet as dark shapes, never as black cut-outs. Albedo rides in vertex colours.
  const solidVertex = /* glsl */`
    varying vec3 vW; varying vec3 vN; varying vec3 vC;
    void main(){
      vec4 local = vec4(position, 1.0);
      vec3 nrm = normal;
      #ifdef USE_INSTANCING
        local = instanceMatrix * local;
        nrm = mat3(instanceMatrix) * nrm;
      #endif
      vec4 wp = modelMatrix * local;
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * nrm);
      vC = color;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`
  const solidFragment = /* glsl */`
    varying vec3 vW; varying vec3 vN; varying vec3 vC;
    uniform float uT, uBeamPower, uMist, uKick;
    uniform vec3 uLamp, uBeam;
    ${SHADOW_GLSL}
    float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    void main(){
      vec3 V = cameraPosition - vW;
      float camD = length(V); V /= max(camD, .001);
      vec3 N = normalize(vN);
      if (dot(N, V) < 0.0) N = -N;
      // wet ground: small slow ripples bend the normal so light streaks on it toward us
      float flatness = smoothstep(.82, .98, N.y) * (1.0 - smoothstep(-2.6, -1.2, vW.y));
      if (flatness > .001) {
        vec2 rp = vW.xz * .5 + vec2(uT * .12, -uT * .08);
        N = normalize(N + vec3(sin(rp.x + sin(rp.y * 1.7)), 0.0, cos(rp.y + sin(rp.x * 1.3))) * .05 * flatness);
      }
      vec3 fromLamp = vW - uLamp;
      float lampD = length(fromLamp);
      vec3 beamDir = fromLamp / max(lampD, .001);
      float cosA = dot(beamDir, normalize(uBeam));
      // the cone: wide and soft, about ten degrees half-angle, with a brighter heart
      float cone = smoothstep(.9848, .9955, cosA);
      float heart = smoothstep(.9969, .99966, cosA);
      float fall = 9000.0 / (9000.0 + lampD * lampD * .9); // falls off slowly over hundreds of metres
      float beamAmt = (cone * .8 + heart * .75) * fall * uBeamPower * bladeShadow(uLamp, vW);
      vec3 L = -beamDir;
      float ndl = dot(N, L);
      float diff = clamp(ndl, 0.0, 1.0);
      float wrap = clamp((ndl + .5) / 1.5, 0.0, 1.0); // mist wraps a little light round forms
      vec3 warm = vec3(1.0, .80, .54);
      // mist ambient: blue-grey, lighter from above; this is what makes the quiet readable
      vec3 amb = mix(vec3(.045, .060, .085), vec3(.105, .14, .20), N.y * .5 + .5);
      #ifdef FACE
        amb *= .78; // the face stands darker than the sky behind her
      #endif
      vec3 col = vC * amb;
      col += vC * warm * beamAmt * (diff * 1.2 + wrap * .18); // the crossing
      // wet specular: the beam's streak, and the lamp's own long faint reflection, always there
      vec3 H = normalize(L + V);
      float spec = pow(clamp(dot(N, H), 0.0, 1.0), 60.0);
      col += warm * spec * flatness * (beamAmt * .85 + fall * .16 * uBeamPower);
      col += vec3(.30, .07, .03) * uKick * cone * fall * .10; // a breath of rust on the kick
      #ifdef FACE
        // fine cracks in old stone, seen where the light rests
        vec2 cp = vW.xy * .5 + vec2(sin(vW.y * .31), cos(vW.x * .27)) * .8;
        vec2 cell = abs(fract(cp) - .5);
        float crack = smoothstep(.47, .5, max(cell.x, cell.y));
        col *= 1.0 - crack * (.10 + .22 * clamp(beamAmt, 0.0, 1.0));
      #endif
      // mist between us and the form: blue-grey, never black; warmer inside the cone
      float fog = 1.0 - exp(-camD * uMist);
      vec3 mistCol = vec3(.038, .052, .078) + warm * beamAmt * .045;
      col = mix(col, mistCol, clamp(fog, 0.0, .93));
      col *= .96 + .08 * hash(floor(vW * 2.2)); // stone grain, far below noise-that-looks-like-noise
      gl_FragColor = vec4(col, 1.0);
    }`
  const solidMat = new THREE.ShaderMaterial({uniforms: u, vertexColors: true,
    vertexShader: solidVertex, fragmentShader: solidFragment})
  const faceMat = new THREE.ShaderMaterial({uniforms: u, vertexColors: true, defines: {FACE: 1},
    vertexShader: solidVertex, fragmentShader: solidFragment})

  const paint = (geo, fn) => {
    const p = geo.attributes.position, cols = new Float32Array(p.count * 3), c = [0, 0, 0]
    for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c); cols.set(c, i * 3) }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); return geo
  }
  const solid = (geo, x, y, z, ry, mat) => {
    const m = new THREE.Mesh(geo, mat || solidMat); m.position.set(x, y, z); if (ry) m.rotation.y = ry
    m.frustumCulled = false; scene.add(m); return m
  }

  const back = new THREE.Mesh(new THREE.PlaneGeometry(760, 420), backdropMaterial(THREE, u))
  back.position.set(0, 80, -345); back.frustumCulled = false; back.renderOrder = -2; scene.add(back)

  // Wet ground: one dark plain holding the lamp's long faint reflection and the beam's streak.
  const groundGeo = paint(new THREE.PlaneGeometry(560, 400, Math.round(56 * detail), Math.round(40 * detail)), (x, y, z, c) => {
    const k = .8 + .35 * Math.sin(x * .04 + y * .09); c[0] = .30 * k; c[1] = .38 * k; c[2] = .52 * k
  })
  const ground = solid(groundGeo, 0, -2, -150); ground.rotation.x = -Math.PI / 2
  // a low dark shore in the near foreground, so the bottom of the picture has weight
  const shoreGeo = new THREE.IcosahedronGeometry(1, 3)
  { const p = shoreGeo.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i))
      v.y *= .8 + .45 * Math.sin(v.x * 5.1 + 1.7) * Math.sin(v.z * 3.3)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    shoreGeo.computeVertexNormals() }
  paint(shoreGeo, (x, y, z, c) => { c[0] = .16; c[1] = .20; c[2] = .28 })
  const shore = solid(shoreGeo, -4, -4.6, -34); shore.scale.set(78, 5.2, 11)

  // The lighthouse: a tapered tower, one rust-red band, a gallery, the lamp. Small, far, clear.
  const towerGeo = paint(new THREE.CylinderGeometry(2.1, 4.1, 36, 24, 10), (x, y, z, c) => {
    const band = smooth(3.5, 4.5, y) * (1 - smooth(9.5, 10.5, y))
    const weather = .85 + .28 * Math.sin(Math.atan2(z, x) * 7.0 + y * .7)
    c[0] = lerp(.58, .50, band) * weather; c[1] = lerp(.62, .16, band) * weather; c[2] = lerp(.68, .10, band) * weather
  })
  solid(towerGeo, LAMP.x, 16, LAMP.z)
  const galleryGeo = paint(new THREE.CylinderGeometry(3.1, 2.4, 1.4, 24), (x, y, z, c) => { c[0] = .22; c[1] = .24; c[2] = .30 })
  solid(galleryGeo, LAMP.x, 34.6, LAMP.z)
  const capGeo = paint(new THREE.ConeGeometry(2.7, 4.2, 24), (x, y, z, c) => { c[0] = .32; c[1] = .11; c[2] = .08 })
  solid(capGeo, LAMP.x, 39.6, LAMP.z)

  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), lampMaterial(THREE, u))
  lamp.position.copy(LAMP); lamp.frustumCulled = false; lamp.renderOrder = 7; scene.add(lamp)

  // Two nested cones: the wide soft wash and the brighter heart.
  const beamGroup = new THREE.Group(); beamGroup.position.copy(LAMP); scene.add(beamGroup)
  const coneGeo = (r, len) => {
    const g = new THREE.CylinderGeometry(.8, r, len, 44, 1, true)
    g.rotateX(-Math.PI / 2); g.translate(0, 0, len / 2); return g // apex at the lamp, opening toward +Z
  }
  const coneOuter = new THREE.Mesh(coneGeo(59, 340), coneMaterial(THREE, u, .115))  // about ten degrees half-angle
  const coneInner = new THREE.Mesh(coneGeo(27, 340), coneMaterial(THREE, u, .24))   // the heart, about four and a half
  coneOuter.frustumCulled = coneInner.frustumCulled = false
  coneOuter.renderOrder = 5; coneInner.renderOrder = 6
  beamGroup.add(coneOuter, coneInner)

  // Large simple things with clear outlines, all of them there from the first second, dark
  // against the mist: a leaning mast with rigging, a stair, a bare tree. One instanced set of
  // tapered poles; each segment is placed from point to point.
  const segments = []
  const seg = (ax, ay, az, bx, by, bz, r) => segments.push([ax, ay, az, bx, by, bz, r])
  seg(-17, -2, -88, -20.5, 37, -90, .62)                       // the leaning mast
  seg(-27.5, 29.5, -89.5, -14.5, 30.8, -90.5, .30)            // yard arms
  seg(-25, 22.5, -89, -15.5, 23.6, -90, .26)
  seg(-20.5, 37, -90, -29, -2, -79, .075)                      // rigging
  seg(-20.5, 37, -90, -6, -2, -97, .075)
  seg(-27.5, 29.5, -89.5, -17, -2, -88, .06)
  seg(-14.5, 30.8, -90.5, -17, -2, -88, .06)
  seg(18.6, -2, -84, 8.6, 19, -108, .38)                       // stair stringers
  seg(13.4, -2, -82.2, 3.4, 19, -106.2, .38)
  const branch = (x, y, z, dx, dy, dz, len, r, depth) => {     // the bare tree
    const ex = x + dx * len, ey = y + dy * len, ez = z + dz * len
    seg(x, y, z, ex, ey, ez, r)
    if (depth <= 0) return
    const n = depth === 3 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const spread = .45 + pick() * .4, a = pick() * Math.PI * 2
      let vx = dx + Math.cos(a) * spread, vy = dy + .25 + pick() * .3, vz = dz + Math.sin(a) * spread
      const vl = Math.hypot(vx, vy, vz) || 1
      branch(ex, ey, ez, vx / vl, vy / vl, vz / vl, len * (.62 + pick() * .14), r * .58, depth - 1)
    }
  }
  branch(21, -2, -118, -.06, 1, -.03, 21, 1.25, 3)
  const poleGeo = paint(new THREE.CylinderGeometry(.45, 1, 1, 7), (x, y, z, c) => { c[0] = .20; c[1] = .19; c[2] = .22 })
  const poles = new THREE.InstancedMesh(poleGeo, solidMat, segments.length)
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    const from = new THREE.Vector3(), to = new THREE.Vector3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3()
    segments.forEach((sg, i) => {
      from.set(sg[0], sg[1], sg[2]); to.set(sg[3], sg[4], sg[5])
      dir.subVectors(to, from); const len = dir.length() || 1
      q.setFromUnitVectors(up, dir.normalize())
      m.compose(mid.addVectors(from, to).multiplyScalar(.5), q, sc.set(sg[6], len, sg[6]))
      poles.setMatrixAt(i, m)
    })
    poles.instanceMatrix.needsUpdate = true }
  poles.frustumCulled = false; scene.add(poles)

  // the stair itself: broad stone steps climbing out of the wet ground to nowhere
  const stepGeo = paint(new THREE.BoxGeometry(5.4, .55, 1.7), (x, y, z, c) => { c[0] = .36; c[1] = .40; c[2] = .48 })
  const stair = new THREE.InstancedMesh(stepGeo, solidMat, 16)
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, .39, 0))
    const one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3()
    for (let i = 0; i < 16; i++) {
      const k = i / 15
      m.compose(at.set(lerp(16, 6, k), lerp(-1.4, 18.6, k), lerp(-83.1, -107.1, k)), q, one)
      stair.setMatrixAt(i, m)
    }
    stair.instanceMatrix.needsUpdate = true }
  stair.frustumCulled = false; scene.add(stair)

  // one waiting figure on a wet rock, rust-red scarf: the small thing the huge face is measured by
  const rockGeo = new THREE.IcosahedronGeometry(1, 3)
  { const p = rockGeo.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i))
      const n = Math.sin(v.x * 4.1 + v.y * 5.3) * .5 + Math.sin(v.z * 6.7 - v.x * 2.9) * .35
      v.multiplyScalar(1 + n * .14); p.setXYZ(i, v.x, v.y, v.z)
    }
    rockGeo.computeVertexNormals() }
  paint(rockGeo, (x, y, z, c) => { const k = .8 + .45 * clamp01(y * .5 + .5); c[0] = .26 * k; c[1] = .32 * k; c[2] = .42 * k })
  const rock = solid(rockGeo, -10.5, -2.4, -42); rock.scale.set(6.4, 3.0, 5.2); rock.rotation.y = .7
  const bodyGeo = paint(new THREE.CylinderGeometry(.42, .85, 3.1, 14, 3), (x, y, z, c) => { c[0] = .13; c[1] = .15; c[2] = .22 })
  solid(bodyGeo, -10.5, 2.1, -42)
  const headGeo = paint(new THREE.SphereGeometry(.5, 18, 14), (x, y, z, c) => { c[0] = .52; c[1] = .42; c[2] = .36 })
  solid(headGeo, -10.5, 4.15, -42)
  const scarfGeo = paint(new THREE.TorusGeometry(.48, .17, 8, 18), (x, y, z, c) => { c[0] = .55; c[1] = .14; c[2] = .08 })
  const scarf = solid(scarfGeo, -10.5, 3.62, -42); scarf.rotation.x = Math.PI / 2.25

  const buoy = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), buoyMaterial(THREE, u))
  buoy.position.set(-15.5, .15, -50); buoy.frustumCulled = false; buoy.renderOrder = 7; scene.add(buoy)

  // THE FACE, turned a little toward us, and the breath that will flow down from her lips
  const face = solid(buildFace(THREE, detail, paint, smooth, lerp), FACE_AT.x, FACE_AT.y, FACE_AT.z, -.20, faceMat)
  face.rotation.z = .012
  const breath = new THREE.Mesh(new THREE.PlaneGeometry(52, 44), breathMaterial(THREE, u))
  breath.position.set(-3, 20, -203); breath.rotation.y = -.16
  breath.frustumCulled = false; breath.renderOrder = 4; scene.add(breath)

  // mist veils between us and everything, thicker low down, warm where the beam crosses
  ;[[-58, .16, 0], [-102, .20, 13.7], [-152, .24, 27.9]].forEach(([z, density, off]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(340, 190), mistMaterial(THREE, u, density, off))
    m.position.set(0, 26, z); m.frustumCulled = false; m.renderOrder = 3; scene.add(m)
  })

  // State, all smoothed from the music. Nothing reads t for structure, only for slow drift.
  let theta = 3.6, elev = -.05            // beam heading and tilt; starts sweeping the far left
  let level = 0, build = 0, gather = 0, after = 0, hush = 1, kick = 0, snare = 0
  let restTime = 0, resting = false, resumed = false, climb = 0, breathAmt = 0
  let travel = 0, rise = 0, halo = 0, camKick = 0
  const lookAt = new THREE.Vector3(-3, 26, -170)
  const camPos = new THREE.Vector3(0, 5, 20)

  function step(frame) {
    const dt = Math.min(frame.dt || 1 / 60, .05), m = frame.music || {}, t = frame.t || 0
    const ease = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate)
    level = ease(level, m.level || 0, 1.4); build = ease(build, m.build || 0, .8)
    gather = ease(gather, m.gather || 0, 1.2); after = ease(after, m.after || 0, .9)
    hush = ease(hush, m.hush || 0, 1.0)
    kick = Math.max(kick * Math.exp(-dt * 5.5), m.hitKick || 0)
    snare = Math.max(snare * Math.exp(-dt * 7.0), m.hitSnare || 0)
    if (m.beat) camKick = Math.min(1, camKick + .5)
    camKick *= Math.exp(-dt * 3.2)
    u.uT.value = t; u.uKick.value = kick

    // THE BEAM. It sweeps round in about nine seconds. In the breath it slows almost to a stop,
    // lifted into the mist. On the release it comes round and rests on the face, climbing from
    // the chin over the lips to the closed eyes in five seconds; then she breathes out; then,
    // very slowly, it moves on. After the release nothing stands still for long.
    if (after < .04 && gather < .04) { resting = false; resumed = false; restTime = 0; climb = 0 }
    if (after > .05 && !resumed) {
      const targetY = lerp(27, 80, climb)                       // chin, lips, closed eyes
      const dx = -9 - LAMP.x, dz = -206 - LAMP.z                // rests left of centre: half in shade
      const thetaT = Math.atan2(dx, dz)
      const elevT = Math.atan2(targetY - LAMP.y, Math.hypot(dx, dz))
      const remaining = turnTo(theta, thetaT)
      const maxStep = dt * Math.min(1.05, .22 + Math.abs(remaining) * .8) // weight: fast, then settling
      theta += Math.max(-maxStep, Math.min(maxStep, remaining))
      elev = ease(elev, elevT, 1.15)
      if (Math.abs(remaining) < .055 && after > .3) {
        resting = true; restTime += dt
        climb = smooth(.4, 5.4, restTime)                       // the five-second climb
        if (restTime > 12) { resumed = true; resting = false } // it has rested; now it may move on
      }
    } else {
      const speed = (Math.PI * 2 / 9) * (.88 + level * .24) * (1 - gather * .93) * (resumed ? .6 : 1)
      theta += dt * speed
      elev = ease(elev, -.055 + gather * .16 + Math.sin(t * .1) * .015, .8)
      if (after < .05) { resting = false; restTime = 0; climb = ease(climb, 0, .3) }
    }
    breathAmt = ease(breathAmt, resting ? smooth(6.4, 10.5, restTime) : breathAmt * .4, .55)
    u.uBreath.value = breathAmt
    const ce = Math.cos(elev)
    u.uBeam.value.set(Math.sin(theta) * ce, Math.sin(elev), Math.cos(theta) * ce).normalize()
    beamGroup.rotation.set(0, 0, 0)
    beamGroup.rotateY(theta); beamGroup.rotateX(-elev)
    u.uBeamPower.value = .78 + level * .5 + after * .55 - hush * .16 - breathAmt * .10 + kick * .04
    u.uMist.value = .0019 - build * .0003 - after * .0005 + hush * .0003 // mist thins a little as we approach

    // The halo: wide and soft when the beam points toward us, growing over seconds, never a flash.
    const toCamX = camPos.x - LAMP.x, toCamY = camPos.y - LAMP.y, toCamZ = camPos.z - LAMP.z
    const toCamLen = Math.hypot(toCamX, toCamY, toCamZ) || 1
    const toward = (u.uBeam.value.x * toCamX + u.uBeam.value.y * toCamY + u.uBeam.value.z * toCamZ) / toCamLen
    halo = ease(halo, smooth(.90, .998, toward), 1.6)
    u.uHalo.value = halo
    lamp.scale.setScalar(1 + halo * 2.6)

    // THE CAMERA. A slow travel toward what was first seen small and far; on the release it rises
    // with the light, and goes on rising a little after, so the world does not stand still.
    travel = ease(travel, clamp01(build * .4 + after * .8), .45)
    rise = ease(rise, clamp01(climb * .85 + after * .3), .5)
    camPos.set(Math.sin(t * .06) * 1.8 + travel * 3.5, 5 + rise * 6.5 + camKick * .09 + kick * .04, 20 - travel * 13)
    eye.position.copy(camPos)
    lookAt.x = ease(lookAt.x, lerp(-3, -1, after), .8)
    lookAt.y = ease(lookAt.y, lerp(26, 35, rise), .8)
    eye.lookAt(lookAt)
    lamp.lookAt(eye.position); buoy.lookAt(eye.position)
    buoy.position.y = .15 + Math.sin(t * .8) * .18 + kick * .24   // the kick moves small things
    buoy.scale.setScalar(1 + kick * .8 + snare * .25)
    scarf.rotation.z = Math.sin(t * .6) * .10 + kick * .14        // and the scarf, a little
  }

  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = eye.aspect < .8 ? 60 : eye.aspect < 1.25 ? 54 : 48 // compose for tall, stay good when wide
    eye.updateProjectionMatrix()
  }
  resize(width, height)

  function dispose() {
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
  }
  return {scene, eye, step, resize, dispose}
}
