// Umbrellas: a wet dark square seen from a tower, hundreds of dark umbrellas
// moving in slow streams under falling rain, one red and still. On the
// release the rain falls upward and the umbrellas lift, turn, and rise past
// us full of colour, somebody hanging calm under each.
import {COMMON, CANOPY_VERT_TOP, CANOPY_FRAG, PERSON_VERT, PERSON_FRAG} from "./night-umbrellas-shaders.js"
import {GROUND_VERT, GROUND_FRAG, SHADOW_VERT, SHADOW_FRAG, DROP_VERT, DROP_FRAG,
  RAIN_VERT, RAIN_FRAG, LAMP_VERT, LAMP_FRAG} from "./night-umbrellas-place.js"
import {canopyGeometry, personGeometry, discGeometry} from "./night-umbrellas-geo.js"

export const about = {name: "umbrellas", says: "hundreds of dark umbrellas on a wet square lift into the upward rain and turn their coloured linings to us"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(.006, .010, .022)
  const eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .1, 900)
  const detail = clamp((quality && quality.detail) || .7, .3, 1.2)
  const countScale = clamp(detail / .7, .55, 1.05)
  const nearCount = Math.round(120 * countScale), farCount = Math.round(260 * countScale)
  const lamps = [[-26, -38], [24, -34], [-14, -12], [16, -8], [-30, 8], [28, 14], [-10, 30], [18, 34]]
  const u = {
    uTime: {value: 0}, uFlow: {value: 0}, uPulse: {value: 0}, uLow: {value: 0},
    uKick: {value: 0}, uGather: {value: 0}, uClock: {value: 0}, uAfter: {value: 0},
    uWarm: {value: .55}, uFogDen: {value: .0038},
    uCamPos: {value: new THREE.Vector3(0, 92, 14)},
    uFogCol: {value: new THREE.Vector3(.010, .019, .036)},
    uLamps: {value: lamps.map(([x, z]) => new THREE.Vector3(x, 3.2, z))},
    uTravel: {value: 0}, uLen: {value: 1.6}, uAlpha: {value: .4},
    uDir: {value: new THREE.Vector3(.16, -1, .05).normalize()},
    uRainFall: {value: 1}, uPx: {value: 900},
  }
  const resources = []
  const material = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const addMesh = (geo, mat, order) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false; mesh.renderOrder = order
    scene.add(mesh); resources.push(geo); return mesh
  }

  // ---- the crowd -----------------------------------------------------------
  const topCols = [[.035, .050, .075], [.050, .060, .070], [.035, .060, .040],
                   [.045, .040, .060], [.060, .055, .050]]
  const crowd = []
  const push = (x, z, o = {}) => {
    const top = o.top || topCols[Math.floor(random() * topCols.length)]
    const tone = .8 + random() * .45
    crowd.push({
      x, z, scale: o.scale || .95 + random() * .3, phase: random(),
      palette: o.palette !== undefined ? o.palette : Math.floor(random() * 4),
      pattern: o.pattern !== undefined ? o.pattern : Math.floor(random() * 5),
      delay: o.delay !== undefined ? o.delay : random() * 4.2,
      heightF: o.heightF !== undefined ? o.heightF : .2 + random() * .6,
      dirx: o.dirx || 0, dirz: o.dirz !== undefined ? o.dirz : (random() < .72 ? 1 : -1),
      speed: o.speed !== undefined ? o.speed : .35 + random() * .45,
      tiltAz: o.tiltAz !== undefined ? o.tiltAz : Math.PI + (random() - .5) * 2.2,
      tilt: o.tilt !== undefined ? o.tilt : .45 + random() * .6,
      tx: o.tx !== undefined ? o.tx : x, tz: o.tz !== undefined ? o.tz : z,
      converge: o.converge || 0,
      top: [top[0] * tone, top[1] * tone, top[2] * tone],
    })
  }
  // the red one, still in the upper half; it comes up last and close
  push(2.5, -17, {palette: 9, pattern: 1, delay: 5.6, heightF: .62, scale: 1.18,
    speed: 0, dirz: 0, tiltAz: Math.PI, tilt: 1.05, tx: 2.8, tz: 6.5, converge: 1,
    top: [.34, .030, .025]})
  // hero risers: first seen small in the crowd, then they pass close by us
  for (let i = 0; i < 16; i++) {
    const a = -1.25 + i / 15 * 2.5 + (random() - .5) * .15
    const r0 = 20 + random() * 26, r1 = 6 + random() * 9
    push(Math.sin(a) * r0, 8 - Math.cos(a) * r0, {
      delay: .3 + random() * 2.9, heightF: .58 + random() * .42,
      tilt: .80 + random() * .3, tiltAz: Math.PI + (random() - .5) * 1.1,
      tx: Math.sin(a) * r1, tz: 17 - Math.cos(a) * r1, converge: .92, speed: .18})
  }
  // near streams, stepping aside from the calm dark behind the companion
  while (crowd.length < nearCount) {
    let x, z, o = {}
    if (random() < .78) { x = -40 + random() * 80; z = -72 + random() * 112 }
    else { x = -55 + random() * 110; z = -52 + random() * 74; o = {dirx: random() < .5 ? 1 : -1, dirz: 0} }
    const calm = Math.hypot(x / 16, (z - 26) / 19)
    if (calm < 1) { x += x < 0 ? -14 : 14; z -= 10 }
    push(x, z, o)
  }
  const near = crowd.slice()
  // far carpet, smaller in the haze, out to the edge of the square
  const far = []
  while (far.length < farCount) {
    const x = -98 + random() * 196, z = -112 + random() * 168
    if (Math.abs(x) < 42 && z > -74 && z < 42 && random() < .75) continue
    const before = crowd.length
    push(x, z, {scale: 1 + random() * .35, heightF: .08 + random() * .5,
      delay: random() * 5, tilt: .3 + random() * .55})
    far.push(crowd[before]); crowd.length = before
  }

  function instanced(base, list) {
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    for (const name of ["position", "normal", "uv"])
      if (base.attributes[name]) g.setAttribute(name, base.attributes[name])
    const n = list.length
    const aPos = new Float32Array(n * 4), aMisc = new Float32Array(n * 4)
    const aDir = new Float32Array(n * 4), aRise = new Float32Array(n * 4)
    const aTop = new Float32Array(n * 3)
    list.forEach((c, i) => {
      aPos.set([c.x, c.z, c.scale, c.phase], i * 4)
      aMisc.set([c.palette, c.pattern, c.delay, c.heightF], i * 4)
      aDir.set([c.dirx, c.dirz, c.speed, c.tiltAz], i * 4)
      aRise.set([c.tx, c.tz, c.tilt, c.converge], i * 4)
      aTop.set(c.top, i * 3)
    })
    const inst = (arr, size) => new THREE.InstancedBufferAttribute(arr, size)
    g.setAttribute("aPos", inst(aPos, 4)); g.setAttribute("aMisc", inst(aMisc, 4))
    g.setAttribute("aDir", inst(aDir, 4)); g.setAttribute("aRise", inst(aRise, 4))
    g.setAttribute("aTop", inst(aTop, 3))
    g.instanceCount = n
    resources.push(g, base)
    return g
  }
  const canopyMat = material(COMMON + CANOPY_VERT_TOP, CANOPY_FRAG, {side: THREE.DoubleSide})
  const personMat = material(COMMON + PERSON_VERT, PERSON_FRAG)
  const shadowMat = material(COMMON + SHADOW_VERT, SHADOW_FRAG,
    {transparent: true, depthWrite: false})
  for (const [list, around, rings, fine] of [[near, 40, 7, true], [far, 24, 4, false]]) {
    addMesh(instanced(canopyGeometry(THREE, around, rings), list), canopyMat, 2)
    addMesh(instanced(personGeometry(THREE, fine), list), personMat, 2)
    addMesh(instanced(discGeometry(THREE), list), shadowMat, 1)
  }

  // ---- square, sky, lamps, rain, rim drops ---------------------------------
  const ground = addMesh(new THREE.PlaneGeometry(380, 380),
    material(GROUND_VERT, GROUND_FRAG), 0)
  ground.rotation.x = -Math.PI / 2
  const sky = addMesh(new THREE.SphereGeometry(420, 24, 16), material(
    `varying vec3 vDir; void main(){ vDir=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    `varying vec3 vDir; uniform float uWarm;
     void main(){
       vec3 d=normalize(vDir);
       vec3 col=mix(vec3(.004,.007,.016),vec3(.016,.030,.058),smoothstep(-.25,.65,d.y));
       float north=exp(-pow(abs(d.z+.85)*2.4,2.))*exp(-abs(d.y-.02)*7.);
       col+=vec3(.20,.10,.035)*north*uWarm;              // lamp glow over the square
       col+=vec3(.05,.07,.10)*exp(-abs(d.y-.35)*4.)*.5;  // a band of lit rain cloud
       gl_FragColor=vec4(col,1.);
     }`, {side: THREE.BackSide, depthWrite: false}), -1)

  const lampPts = lamps.concat([[-48, -62], [44, -58], [-52, -6], [50, 2]])
  const lampGeo = new THREE.BufferGeometry()
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lampPts.flatMap(() => [0, 0, 0]), 3))
  lampGeo.setAttribute("aLamp", new THREE.Float32BufferAttribute(
    lampPts.flatMap(([x, z]) => [x, 3.2, z]), 3))
  lampGeo.setAttribute("aHash", new THREE.Float32BufferAttribute(lampPts.map(() => random()), 1))
  const lampMesh = new THREE.Points(lampGeo, material(LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  lampMesh.frustumCulled = false; lampMesh.renderOrder = 5
  scene.add(lampMesh); resources.push(lampGeo)

  const rainCount = Math.round(2400 * countScale)
  const rainGeo = new THREE.BufferGeometry()
  {
    const aRain = new Float32Array(rainCount * 2 * 4), aEnd = new Float32Array(rainCount * 2)
    const pos = new Float32Array(rainCount * 2 * 3)
    for (let i = 0; i < rainCount; i++) {
      const x = -62 + random() * 124, y = random() * 84, z = -78 + random() * 128, h = random()
      aRain.set([x, y, z, h], i * 8); aRain.set([x, y, z, h], i * 8 + 4)
      aEnd[i * 2] = -1; aEnd[i * 2 + 1] = 1
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    rainGeo.setAttribute("aRain", new THREE.BufferAttribute(aRain, 4))
    rainGeo.setAttribute("aEnd", new THREE.BufferAttribute(aEnd, 1))
  }
  const rain = new THREE.LineSegments(rainGeo, material(RAIN_VERT, RAIN_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  rain.frustumCulled = false; rain.renderOrder = 3
  scene.add(rain); resources.push(rainGeo)

  // drops at the rim of the near umbrellas, eight to a canopy
  {
    const base = new THREE.BufferGeometry()
    const n = near.length * 8
    base.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(3), 3))
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", base.attributes.position)
    const aPos = new Float32Array(n * 4), aMisc = new Float32Array(n * 4)
    const aDir = new Float32Array(n * 4), aRise = new Float32Array(n * 4)
    const aTop = new Float32Array(n * 3), aRib = new Float32Array(n)
    near.forEach((c, i) => {
      for (let k = 0; k < 8; k++) {
        const j = i * 8 + k
        aPos.set([c.x, c.z, c.scale, c.phase], j * 4)
        aMisc.set([c.palette, c.pattern, c.delay, c.heightF], j * 4)
        aDir.set([c.dirx, c.dirz, c.speed, c.tiltAz], j * 4)
        aRise.set([c.tx, c.tz, c.tilt, c.converge], j * 4)
        aTop.set(c.top, j * 3); aRib[j] = k
      }
    })
    const inst = (arr, size) => new THREE.InstancedBufferAttribute(arr, size)
    g.setAttribute("aPos", inst(aPos, 4)); g.setAttribute("aMisc", inst(aMisc, 4))
    g.setAttribute("aDir", inst(aDir, 4)); g.setAttribute("aRise", inst(aRise, 4))
    g.setAttribute("aTop", inst(aTop, 3)); g.setAttribute("aRib", inst(aRib, 1))
    g.instanceCount = n
    const drops = new THREE.Points(g, material(COMMON + DROP_VERT, DROP_FRAG,
      {transparent: true, depthWrite: false}))
    drops.frustumCulled = false; drops.renderOrder = 4
    scene.add(drops); resources.push(g, base)
  }

  // ---- the song drives it ----------------------------------------------------
  let elapsed = 0, flow = 0, pulse = 0, lowSm = 0, gatherSm = 0, afterSm = 0
  let kickEnv = 0, approach = 0, clock = 0, rainTravel = 0, rainSpeed = 2.2
  let aspect = width / Math.max(1, height)
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camUp = new THREE.Vector3()
  const P0 = new THREE.Vector3(0, 92, 14), L0 = new THREE.Vector3(0, 0, -4)
  const P1 = new THREE.Vector3(-2, 57, 15), L1 = new THREE.Vector3(0, 0, -3)
  const P2 = new THREE.Vector3(0, 27, 17), L2 = new THREE.Vector3(1, 48, -32)
  const setPx = h => {
    const pr = renderer && renderer.getPixelRatio ? renderer.getPixelRatio() : 1
    u.uPx.value = h * pr / (2 * Math.tan(eye.fov * Math.PI / 360))
  }
  setPx(height)
  return {
    scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05)
      const m = music || {}
      elapsed += dt
      lowSm += (sat(m.low) - lowSm) * (1 - Math.exp(-dt * 1.6))
      gatherSm += (sat(m.gather) - gatherSm) * (1 - Math.exp(-dt * 2.2))
      afterSm += (sat(m.after) - afterSm) * (1 - Math.exp(-dt * 1.4))
      kickEnv = Math.max(kickEnv * Math.exp(-dt * 5), sat(m.hitKick))
      flow += dt * (1 - gatherSm) * (1 - .75 * afterSm) * .9
      pulse += dt * (.32 + .55 * lowSm + .25 * sat(m.build))
      const approachGoal = clamp(sat(m.build) * 1.2 + gatherSm * .35 + afterSm, 0, 1)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * .30))
      if (afterSm > .5) clock = Math.min(11, clock + dt * 1.7 * afterSm)
      else if (afterSm < .5) clock = Math.max(0, clock - dt * (.5 + 2.8 * (.5 - afterSm)))
      // rain: falls in the verse, stops in the breath, falls upward on the
      // release, and falls again at rest. Travel is integrated, so the
      // reversal is one continuous motion with weight.
      const rainGoal = gatherSm > .5 ? 0 : afterSm > .35 ? -2.6 : 2.2
      rainSpeed += (rainGoal - rainSpeed) * (1 - Math.exp(-dt * 1.15))
      rainTravel += rainSpeed * dt * 7
      const riseCam = smooth(0, 7, clock)
      u.uTime.value = elapsed; u.uFlow.value = flow; u.uPulse.value = pulse
      u.uLow.value = lowSm; u.uKick.value = kickEnv; u.uGather.value = gatherSm
      u.uClock.value = clock; u.uAfter.value = afterSm
      u.uWarm.value = .55 + .65 * riseCam
      u.uFogDen.value = lerp(.0038, .0028, riseCam)
      u.uTravel.value = rainTravel
      u.uLen.value = clamp(Math.abs(rainSpeed) * .75, .10, 2.0)
      u.uAlpha.value = .10 + .30 * Math.min(1, Math.abs(rainSpeed) / 2.2)
      u.uDir.value.set(.16, clamp(-rainSpeed / 2.6, -1, 1), .05).normalize()
      u.uRainFall.value = clamp(rainSpeed / 2.2, 0, 1) * (1 - gatherSm)
      // camera: high over the square, travelling in through the verse, held
      // in the breath; then it sinks as the crowd rises past it and tilts up
      // to float among the linings, still drifting while full.
      camPos.lerpVectors(P0, P1, approach)
      camLook.lerpVectors(L0, L1, approach)
      camPos.lerp(P2, riseCam); camLook.lerp(L2, riseCam)
      camPos.x += Math.sin(elapsed * .07) * 2.5 * riseCam
      camPos.y += riseCam * 4 * smooth(7, 13, clock)
      camPos.y *= lerp(clamp(.95 / aspect, .72, 1.12), 1, riseCam)
      camLook.x += Math.sin(elapsed * .05) * 3 * riseCam
      camUp.set(0, riseCam, -(1 - riseCam) - .12 * riseCam).normalize()
      eye.position.copy(camPos); eye.up.copy(camUp); eye.lookAt(camLook)
      u.uCamPos.value.copy(camPos)
      sky.position.copy(camPos)
    },
    resize(w, h) {
      aspect = w / Math.max(1, h)
      eye.aspect = aspect; eye.updateProjectionMatrix(); setPx(h)
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
