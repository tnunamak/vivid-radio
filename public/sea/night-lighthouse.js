// lighthouse: one far light turning in thick night mist. Only what its cone crosses exists, for the moment it is
// crossed: a wet rock, a forest of masts, a stair to nowhere, one waiting figure, each throwing a dark blade
// through the lit mist. In the breath the beam stops, pointing away. On the release it comes round to us, does
// not pass, and rests on what had been standing beside us in the dark the whole time: a face of carved stone a
// hundred metres high, calm and kind, eyes closed. The beam climbs it slowly. Then it moves on.
// Blue-black, warm white, one rust red. Nothing pops in: the face is a clear dark shape in the haze from the
// first second, far to the right, and we travel toward it all song. The middle stays calm and dark for her.
import {buildFace, mistMaterial} from "./night-lighthouse-parts.js"
export const about = {name: "lighthouse", says: "a far light turning in mist, and the immense face it finally rests on"}

const clamp01 = x => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k
// shortest signed turn from a to b, in radians
const turnTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d }

export function create({THREE, renderer, quality, random, seed, width, height, plan}) {
  const detail = Math.min(1, Math.max(.45, (quality && quality.detail) || .7))
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(.002, .004, .010)
  const eye = new THREE.PerspectiveCamera(56, width / height, .1, 420)
  // deterministic stream from seed and the given random; never Math.random, never a clock
  let s = (seed * 2654435761 | 0) || 17
  const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const pick = () => (random ? random() : rnd())

  // The lamp, far off to the left and high. Everything is lit from this one place, or not lit at all.
  const LAMP = new THREE.Vector3(-27, 29, -128)
  const FACE_AT = new THREE.Vector3(37, 20, -104) // beside us, immense, there from the first second
  const faceAngle = Math.atan2(FACE_AT.x - LAMP.x, FACE_AT.z - LAMP.z) // beam heading that rests on the face

  const u = {
    uT: {value: 0}, uLamp: {value: LAMP}, uBeam: {value: new THREE.Vector3(0, -.05, 1)},
    uBeamPower: {value: 1}, uMist: {value: .011}, uKick: {value: 0}, uAfter: {value: 0},
    // occluders for the dark blades: xyz centre, w radius. A fragment behind one, seen from the lamp, is in shadow.
    uOcc: {value: [new THREE.Vector4(-15, 1, -58, 5.2), new THREE.Vector4(13, 9, -76, 4.6),
      new THREE.Vector4(20, 11, -86, 4.2), new THREE.Vector4(-4, 6, -72, 3.4),
      new THREE.Vector4(-8.5, 1.2, -47, 1.1), new THREE.Vector4(-27, 14, -128, 3.2)]},
  }

  // One light for every solid thing. Albedo rides in vertex colours; the beam, the mist and the shadow blades
  // are computed here, exactly, for every fragment.
  const solidMat = new THREE.ShaderMaterial({uniforms: u, vertexColors: true,
    vertexShader: /* glsl */`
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
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vC;
      uniform float uT, uBeamPower, uMist, uKick, uAfter;
      uniform vec3 uLamp, uBeam;
      uniform vec4 uOcc[6];
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 V = cameraPosition - vW;
        float camD = length(V); V /= max(camD, .001);
        vec3 N = normalize(vN);
        if (dot(N, V) < 0.0) N = -N;
        // wet ground: small slow ripples bend the normal so the beam streaks on it
        float flatness = smoothstep(.82, .98, N.y) * (1.0 - smoothstep(-2.0, -.5, vW.y));
        if (flatness > .001) {
          vec2 rp = vW.xz * .55 + vec2(uT * .14, -uT * .09);
          N = normalize(N + vec3(sin(rp.x + sin(rp.y * 1.7)) , 0.0, cos(rp.y + sin(rp.x * 1.3))) * .055 * flatness);
        }
        vec3 fromLamp = vW - uLamp;
        float lampD = length(fromLamp);
        vec3 beamDir = fromLamp / max(lampD, .001);
        float cosA = dot(beamDir, normalize(uBeam));
        // the cone: a soft-edged hand of light, about seven degrees half-angle, with a brighter heart
        float cone = smoothstep(.9905, .9965, cosA);
        float heart = smoothstep(.9975, .9993, cosA);
        // dark blades: shadow of each simple form, cast through the mist away from the lamp
        float shadow = 1.0;
        for (int i = 0; i < 6; i++) {
          vec3 oc = uOcc[i].xyz - uLamp;
          float along = dot(fromLamp, oc) / max(dot(oc, oc), .001);
          if (along > 1.02) {
            vec3 closest = uLamp + fromLamp / max(along, .001);
            float miss = length(closest - uOcc[i].xyz);
            float soft = uOcc[i].w * (0.55 + 0.45 * along);
            shadow *= smoothstep(soft * .72, soft * 1.25, miss) * .92 + .08;
          }
        }
        float fall = 2600.0 / (2600.0 + lampD * lampD * .55); // light that falls off with distance
        float beamAmt = (cone * .85 + heart * .9) * fall * uBeamPower * shadow;
        vec3 L = -beamDir;
        float diff = clamp(dot(N, L), 0.0, 1.0);
        float wrap = clamp((dot(N, L) + .45) / 1.45, 0.0, 1.0); // mist wraps a little light round forms
        vec3 warm = vec3(1.0, .82, .58);
        vec3 col = vC * vec3(.010, .016, .034);                    // blue-black ambient, almost nothing
        col += vC * warm * beamAmt * (diff * 1.15 + wrap * .16);   // the crossing
        // wet specular: the sea and the rock shine back along the beam
        vec3 H = normalize(L + V);
        float spec = pow(clamp(dot(N, H), 0.0, 1.0), 46.0) * beamAmt;
        col += warm * spec * (.25 + .75 * flatness) * .8;
        // a breath of rust where the kick lands, only on things already near the light
        col += vec3(.30, .07, .03) * uKick * cone * fall * .12;
        // mist: distance eats the form into blue-black; inside the cone the mist itself glows faintly
        float fog = 1.0 - exp(-camD * uMist);
        vec3 mistCol = vec3(.004, .008, .020) + warm * beamAmt * .05;
        col = mix(col, mistCol, clamp(fog, 0.0, .97));
        // grain of stone and water, far below noise-that-looks-like-noise
        col *= .94 + .12 * hash(floor(vW * 2.6));
        gl_FragColor = vec4(col, 1.0);
      }`})

  const paint = (geo, fn) => { // vertex colours by rule
    const p = geo.attributes.position, cols = new Float32Array(p.count * 3), c = [0, 0, 0]
    for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c); cols.set(c, i * 3) }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); return geo
  }
  const solid = (geo, x, y, z, ry) => {
    const m = new THREE.Mesh(geo, solidMat); m.position.set(x, y, z); if (ry) m.rotation.y = ry
    m.frustumCulled = false; scene.add(m); return m
  }

  // backdrop: the far dark, a shade lighter at the horizon so silhouettes can stand against it
  const backMat = new THREE.ShaderMaterial({uniforms: u, depthWrite: false,
    vertexShader: "varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }",
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform vec3 uLamp, uBeam; uniform float uBeamPower;
      void main(){
        float h = clamp(vW.y / 90.0 + .18, 0.0, 1.0);
        vec3 col = mix(vec3(.006, .011, .026), vec3(.001, .002, .007), h);
        vec3 d = normalize(vW - uLamp);
        float glow = pow(clamp(dot(d, normalize(uBeam)), 0.0, 1.0), 90.0);
        col += vec3(1.0, .80, .55) * glow * .10 * uBeamPower; // where the beam is pointing, far away
        gl_FragColor = vec4(col, 1.0);
      }`})
  const back = new THREE.Mesh(new THREE.PlaneGeometry(520, 240), backMat)
  back.position.set(0, 42, -205); back.frustumCulled = false; back.renderOrder = -2; scene.add(back)

  // the sea: one dark plane, wet, mostly black, holding the beam's streak when it crosses
  const seaGeo = paint(new THREE.PlaneGeometry(420, 300, 48, 32), (x, y, z, c) => {
    const k = .8 + .35 * Math.sin(x * .05 + y * .11); c[0] = .16 * k; c[1] = .24 * k; c[2] = .42 * k
  })
  const sea = solid(seaGeo, 0, -2.6, -95); sea.rotation.x = -Math.PI / 2

  // the lighthouse itself: a tapered tower, one rust-red band, a gallery, the lamp. Small, far, clear in haze.
  const towerGeo = paint(new THREE.CylinderGeometry(1.15, 2.3, 30, 26, 12), (x, y, z, c) => {
    const band = smooth(2.2, 3.0, y) * (1 - smooth(6.4, 7.2, y)) // one rust-red band, high up
    const weather = .82 + .3 * Math.sin(Math.atan2(z, x) * 7.0 + y * .8)
    c[0] = lerp(.62, .52, band) * weather; c[1] = lerp(.66, .16, band) * weather; c[2] = lerp(.72, .10, band) * weather
  })
  solid(towerGeo, LAMP.x, 12.4, LAMP.z)
  const galleryGeo = paint(new THREE.CylinderGeometry(2.0, 1.5, 1.1, 26), (x, y, z, c) => { c[0] = .20; c[1] = .22; c[2] = .28 })
  solid(galleryGeo, LAMP.x, 27.6, LAMP.z)
  const capGeo = paint(new THREE.ConeGeometry(1.7, 2.6, 26), (x, y, z, c) => { c[0] = .30; c[1] = .10; c[2] = .07 })
  solid(capGeo, LAMP.x, 31.6, LAMP.z)

  // the lamp: a small warm source, 1.5 to 6 in linear light, with a soft halo that never flashes
  const lampMat = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uBeamPower, uKick;
      void main(){
        float r = length(vUv - .5) * 2.0;
        float core = smoothstep(.30, .05, r);
        float halo = pow(clamp(1.0 - r, 0.0, 1.0), 3.0);
        vec3 col = vec3(1.0, .84, .60) * (core * 4.6 + halo * .55) * uBeamPower * (1.0 + uKick * .18);
        gl_FragColor = vec4(col, 1.0);
      }`})
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), lampMat)
  lamp.position.copy(LAMP); lamp.frustumCulled = false; lamp.renderOrder = 6; scene.add(lamp)

  // the beam: two nested cones, additive, soft at the edge, fading with length. It is the subject.
  const coneMat = strength => new THREE.ShaderMaterial({uniforms: {...u, uStrength: {value: strength}},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying float vAlong;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vAlong = clamp(position.z / 175.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying vec3 vN; varying float vAlong;
      uniform float uT, uBeamPower, uStrength;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float through = pow(abs(dot(normalize(vN), V)), 1.6); // thick through the middle, gone at the edge
        float fade = (1.0 - vAlong) * (1.0 - vAlong);
        float drift = .88 + .12 * sin(vAlong * 26.0 - uT * .7 + sin(atan(vW.y, vW.x) * 3.0));
        float a = through * fade * drift * uStrength * uBeamPower;
        gl_FragColor = vec4(vec3(1.0, .83, .59) * a, 1.0);
      }`})
  const beamGroup = new THREE.Group(); beamGroup.position.copy(LAMP); scene.add(beamGroup)
  const coneGeo = (r, len) => {
    const g = new THREE.CylinderGeometry(.55, r, len, 40, 1, true)
    g.rotateX(-Math.PI / 2); g.translate(0, 0, len / 2); return g // apex at the lamp, opening toward +Z
  }
  const coneOuter = new THREE.Mesh(coneGeo(15.5, 175), coneMat(.16))
  const coneInner = new THREE.Mesh(coneGeo(8.5, 175), coneMat(.30))
  coneOuter.frustumCulled = coneInner.frustumCulled = false
  coneOuter.renderOrder = 4; coneInner.renderOrder = 5
  beamGroup.add(coneOuter, coneInner)

  // a wet rock, left of middle, near enough to feel its size against the figure
  const rockGeo = new THREE.IcosahedronGeometry(5.4, 4)
  { const p = rockGeo.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i))
      const n = Math.sin(v.x * 1.7 + v.y * 2.3) * .5 + Math.sin(v.z * 2.9 - v.x * 1.1) * .35 + Math.sin(v.y * 4.1 + v.z * 1.9) * .25
      v.multiplyScalar(1 + n * .16); v.y *= .62; p.setXYZ(i, v.x, v.y, v.z)
    }
    rockGeo.computeVertexNormals() }
  paint(rockGeo, (x, y, z, c) => { const k = .75 + .4 * clamp01(y / 4 + .5); c[0] = .30 * k; c[1] = .36 * k; c[2] = .46 * k })
  solid(rockGeo, -15, -1.4, -58, .7)

  // a forest of masts, right of middle: bare poles and spars of ships that are not there any more
  const mastGeo = paint(new THREE.CylinderGeometry(.09, .17, 1, 7), (x, y, z, c) => { c[0] = .34; c[1] = .30; c[2] = .30 })
  const masts = new THREE.InstancedMesh(mastGeo, solidMat, 16)
  const sparGeo = paint(new THREE.CylinderGeometry(.05, .05, 1, 5), (x, y, z, c) => { c[0] = .30; c[1] = .27; c[2] = .27 })
  const spars = new THREE.InstancedMesh(sparGeo, solidMat, 26)
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3()
    let si = 0
    for (let i = 0; i < 16; i++) {
      const x = 7 + pick() * 19, z = -66 - pick() * 26, h = 13 + pick() * 13, lean = (pick() - .5) * .07
      e.set(lean, pick() * 3.1, lean * 1.6); q.setFromEuler(e)
      m.compose(at.set(x, h / 2 - 2.4, z), q, sc.set(1, h, 1)); masts.setMatrixAt(i, m)
      const nSpar = i % 3 === 0 ? 1 : 2
      for (let k = 0; k < nSpar && si < 26; k++) {
        const sy = h * (.55 + .3 * k) - 2.4, w = 2.6 + pick() * 3.4
        e.set(0, pick() * 3.1, Math.PI / 2 + (pick() - .5) * .12); q.setFromEuler(e)
        m.compose(at.set(x, sy, z), q, sc.set(1, w, 1)); spars.setMatrixAt(si++, m)
      }
    }
    while (si < 26) { m.makeScale(0, 0, 0); spars.setMatrixAt(si++, m) }
    masts.instanceMatrix.needsUpdate = spars.instanceMatrix.needsUpdate = true }
  masts.frustumCulled = spars.frustumCulled = false; scene.add(masts, spars)

  // a stair climbing out of the sea to nowhere, left of the masts
  const stepGeo = paint(new THREE.BoxGeometry(3.4, .55, 1.5), (x, y, z, c) => { c[0] = .42; c[1] = .46; c[2] = .54 })
  const stair = new THREE.InstancedMesh(stepGeo, solidMat, 15)
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, .5, 0)
    q.setFromEuler(e)
    for (let i = 0; i < 15; i++) {
      const along = i * 1.35
      m.compose(new THREE.Vector3(-9.5 + Math.sin(.5) * along, -2.2 + i * .78, -66 - Math.cos(.5) * along), q, new THREE.Vector3(1, 1, 1))
      stair.setMatrixAt(i, m)
    }
    stair.instanceMatrix.needsUpdate = true }
  stair.frustumCulled = false; scene.add(stair)

  // one waiting figure, small beside the rock, rust-red scarf: the scale the whole picture is measured by
  const bodyGeo = paint(new THREE.CylinderGeometry(.34, .62, 2.5, 14, 4), (x, y, z, c) => { c[0] = .16; c[1] = .18; c[2] = .26 })
  solid(bodyGeo, -8.5, .2, -47)
  const headGeo = paint(new THREE.SphereGeometry(.42, 18, 14), (x, y, z, c) => { c[0] = .55; c[1] = .44; c[2] = .38 })
  solid(headGeo, -8.5, 1.95, -47)
  const scarfGeo = paint(new THREE.TorusGeometry(.40, .14, 8, 18), (x, y, z, c) => { c[0] = .55; c[1] = .14; c[2] = .08 })
  const scarf = solid(scarfGeo, -8.5, 1.55, -47); scarf.rotation.x = Math.PI / 2.25

  // a small rust-red buoy lamp near the rock: the one small thing the kick is allowed to move
  const buoyMat = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uKick, uT;
      void main(){
        float r = length(vUv - .5) * 2.0;
        float a = pow(clamp(1.0 - r, 0.0, 1.0), 2.4) * (.35 + uKick * 1.5);
        gl_FragColor = vec4(vec3(.85, .16, .07) * a * 1.8, 1.0);
      }`})
  const buoy = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), buoyMat)
  buoy.position.set(-11.5, -.6, -52); buoy.frustumCulled = false; buoy.renderOrder = 6; scene.add(buoy)

  const face = solid(buildFace(THREE, detail, paint, smooth, lerp), FACE_AT.x, FACE_AT.y, FACE_AT.z, -.40)
  face.rotation.z = .015

  // thick mist: three great veils, dark where the beam is not, warm where it crosses
  const mistPlanes = []
  ;[[-38, .20, 0], [-64, .26, 13.7], [-96, .32, 27.9]].forEach(([z, density, off]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(300, 150), mistMaterial(THREE, u, density, off))
    m.position.set(2, 16, z); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); mistPlanes.push(m)
  })

  // state, all smoothed from the music; nothing here reads t for structure, only for slow drift
  let theta = 2.35, elev = -.055           // beam heading and tilt; starts pointing off to the left, far away
  let level = 0, build = 0, gather = 0, after = 0, hush = 1, intimacy = 0, kick = 0, snare = 0
  let restTime = 0, rested = false, travel = 0, camKick = 0
  const lookAt = new THREE.Vector3(-6, 8, -90)
  const camPos = new THREE.Vector3(0, 3.4, 20)

  function step(frame) {
    const dt = Math.min(frame.dt || 1 / 60, .05), m = frame.music || {}
    const ease = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate)
    level = ease(level, m.level || 0, 1.4); build = ease(build, m.build || 0, .8)
    gather = ease(gather, m.gather || 0, 1.1); after = ease(after, m.after || 0, .9)
    hush = ease(hush, m.hush || 0, 1.0); intimacy = ease(intimacy, m.intimacy || 0, .8)
    kick = Math.max(kick * Math.exp(-dt * 5.5), m.hitKick || 0)
    snare = Math.max(snare * Math.exp(-dt * 7.0), m.hitSnare || 0)
    if (m.beat) camKick = Math.min(1, camKick + .5)
    camKick *= Math.exp(-dt * 3.2)
    u.uT.value = frame.t || 0
    u.uKick.value = kick; u.uAfter.value = after

    // THE BEAM. Quiet: one slow turn, very far. Verse: a little nearer, showing more. Breath: it stops,
    // pointing away. Release: it comes round to us and rests on the face, climbing it. Then it moves on.
    const away = Math.PI
    if (after < .04 && gather < .04) { rested = false; restTime = 0 }
    if (gather > .06 && after < .3) {
      theta += turnTo(theta, away) * Math.min(1, dt * (0.25 + gather * 1.15)) // drawn to a stop, pointing away
      elev = ease(elev, .10, .7)                                              // lifted into the mist, showing nothing
    } else if (after > .05 && !rested) {
      theta += turnTo(theta, faceAngle) * Math.min(1, dt * (0.35 + after * 1.25)) // comes round, with weight
      restTime += dt * after
      const climb = smooth(1.2, 6.5, restTime)                                // then slowly up along the face
      elev = ease(elev, lerp(-.20, .34, climb), 1.1)
      if (restTime > 8.5) rested = true                                       // it has rested; now it may move on
    } else {
      const speed = .10 + level * .14 + build * .05 - hush * .045             // the song brings it nearer
      theta += dt * Math.max(.035, speed) * (rested ? .55 : 1)
      elev = ease(elev, -.055 + Math.sin((frame.t || 0) * .11) * .018, .8)
    }
    const ce = Math.cos(elev)
    u.uBeam.value.set(Math.sin(theta) * ce, Math.sin(elev), Math.cos(theta) * ce).normalize()
    beamGroup.rotation.set(0, 0, 0)
    beamGroup.rotateY(theta); beamGroup.rotateX(-elev)
    // beam strength: held back while quiet, overwhelming after the release, never flashing
    u.uBeamPower.value = .55 + level * .55 + after * .85 - hush * .18 + kick * .05
    u.uMist.value = .0135 - build * .0022 - after * .0035 + hush * .0016     // the mist thins as we approach

    // THE CAMERA. A slow travel toward what was first seen small and far; a pan to the face on the release.
    travel = ease(travel, clamp01(build * .45 + after * .85), .45)
    const sway = Math.sin((frame.t || 0) * .07) * 1.5
    camPos.set(sway + travel * 7.5, 3.4 + travel * 3.2 + camKick * .10 + kick * .05, 20 - travel * 34)
    eye.position.copy(camPos)
    const lookX = lerp(-7, 26, smooth(.15, .9, after)), lookY = lerp(7.5, 17, smooth(.1, .95, after))
    lookAt.x = ease(lookAt.x, lookX, .8); lookAt.y = ease(lookAt.y, lookY, .8); lookAt.z = -95
    eye.lookAt(lookAt)
    lamp.lookAt(eye.position); buoy.lookAt(eye.position)
    buoy.position.y = -.6 + Math.sin((frame.t || 0) * .8) * .16 + kick * .22  // the kick moves small things
    buoy.scale.setScalar(1 + kick * .8 + snare * .25)
    scarf.rotation.z = Math.sin((frame.t || 0) * .6) * .10 + kick * .14      // and the scarf, a little
  }

  function resize(w, h) {
    eye.aspect = w / h
    eye.fov = eye.aspect < .8 ? 58 : 47 // compose for tall, stay good when wide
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
