// Umbrellas: a lit wet street seen from above, thirty dark umbrellas walking
// in slow rows and one red one standing still. On the release the red one
// opens wide and lifts, a wave turns every umbrella inside out into colour,
// and they all rise toward and past us while the city sinks away below and
// its streets are seen to form a great shining flower. The rain stands
// still as silver threads, then falls upward with us.
import {COMMON, CANOPY_VERT_TOP, CANOPY_FRAG, PERSON_VERT, PERSON_FRAG, DOG_VERT}
  from "./night-umbrellas-shaders.js"
import {GROUND_VERT, GROUND_FRAG, SHADOW_VERT, SHADOW_FRAG, DROP_VERT, DROP_FRAG,
  RAIN_VERT, RAIN_FRAG, LAMP_VERT, LAMP_FRAG} from "./night-umbrellas-place.js"
import {canopyGeometry, personGeometry, dogGeometry, discGeometry}
  from "./night-umbrellas-geo.js"

export const about = {name: "umbrellas", says: "dark umbrellas on a lit wet street turn inside out into colour and rise past us as the city sinks into a shining flower"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

export function create({THREE, renderer, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(.008, .013, .028)
  const eye = new THREE.PerspectiveCamera(52, width / Math.max(1, height), .1, 1000)
  const detail = clamp((quality && quality.detail) || .7, .3, 1.2)
  const countScale = clamp(detail / .7, .55, 1.05)
  const midCount = Math.round(96 * countScale), farCount = Math.round(270 * countScale)
  const lamps = [[-13, -26], [12, -22], [-7, -8], [8, -4], [-15, 4], [14, 8], [-6, 14], [9, 16]]
  const u = {
    uTime: {value: 0}, uFlow: {value: 0}, uPulse: {value: 0}, uLow: {value: 0},
    uKick: {value: 0}, uGather: {value: 0}, uClock: {value: 0}, uAfter: {value: 0},
    uWarm: {value: .8}, uFogDen: {value: .0032}, uReveal: {value: 0},
    uCamPos: {value: new THREE.Vector3(0, 30, 24)},
    uFogCol: {value: new THREE.Vector3(.014, .024, .044)},
    uLamps: {value: lamps.map(([x, z]) => new THREE.Vector3(x, 3.4, z))},
    uTravel: {value: 0}, uLen: {value: 1.4}, uAlpha: {value: .2},
    uDir: {value: new THREE.Vector3(.14, -1, .04).normalize()},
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
  const topCols = [[.055, .075, .105], [.075, .085, .095], [.05, .085, .055],
                   [.07, .055, .09], [.09, .075, .065]]
  const crowd = []
  const push = (list, x, z, o = {}) => {
    const top = o.top || topCols[Math.floor(random() * topCols.length)]
    const tone = .85 + random() * .5
    const c = {
      x, z, scale: o.scale || 1.02 + random() * .28, phase: random(),
      palette: o.palette !== undefined ? o.palette : Math.floor(random() * 5),
      pattern: o.pattern !== undefined ? o.pattern : Math.floor(random() * 5),
      delay: o.delay !== undefined ? o.delay : .5 + random() * 1.2,
      heightF: o.heightF !== undefined ? o.heightF : .25 + random() * .55,
      dirx: o.dirx || 0, dirz: o.dirz || 0,
      speed: o.speed !== undefined ? o.speed : 0,
      tiltAz: o.tiltAz !== undefined ? o.tiltAz : Math.PI + (random() - .5) * 2.4,
      tilt: o.tilt !== undefined ? o.tilt : .10 + random() * .18,
      tx: o.tx !== undefined ? o.tx : x, tz: o.tz !== undefined ? o.tz : z,
      converge: o.converge || 0, dog: !!o.dog,
      top: [top[0] * tone, top[1] * tone, top[2] * tone],
    }
    list.push(c); return c
  }
  const near = [], mid = [], far = []
  // the red one, still in the upper half; it opens first and comes up close
  push(near, 2.2, -15, {palette: 9, pattern: 1, delay: 0, heightF: 1, scale: 1.28,
    tiltAz: Math.PI, tilt: .16, tx: -6.5, tz: 29, converge: 1, top: [.42, .035, .03]})
  // some thirty dark umbrellas walking in slow rows on the lit street;
  // ten of them have a dog on a lead. They rise past the eye on both sides.
  const columns = [-12.5, -6.5, 0, 6.5, 12.5]
  let walker = 0
  for (let ci = 0; ci < columns.length; ci++) {
    for (let ri = 0; ri < 6; ri++) {
      const x = columns[ci] + (random() - .5) * 1.6
      let z = -31 + ri * 7.4 + (ci % 2) * 3.4 + (random() - .5) * 2
      if (Math.abs(x) < 3 && z > 2) z -= 9            // keep the lower middle calm
      const side = x < 0 ? -1 : 1
      push(near, x, z, {
        dirz: ci % 2 ? -1 : 1, speed: .5 + random() * .22,
        delay: .35 + Math.hypot(x - 2.2, z + 15) / 46 + random() * .25,
        heightF: .82 + random() * .18, dog: walker % 3 === 0,
        tx: side * (6 + random() * 9), tz: 24 + random() * 14, converge: .95,
      })
      walker++
    }
  }
  // the middle crowd, on the avenues and rings around the flower's heart
  while (mid.length < midCount) {
    const a = random() * Math.PI * 2, r = 20 + Math.pow(random(), .7) * 46
    const x = Math.cos(a) * r, z = -34 + Math.sin(a) * r
    if (Math.abs(x) < 17 && z > -38 && z < 14) continue
    const side = x < 0 ? -1 : 1
    push(mid, x, z, {
      delay: .55 + random() * 1.15, heightF: .45 + random() * .5,
      tx: side * (10 + random() * 22), tz: -6 + random() * 26, converge: .55,
    })
  }
  // the far crowd, small in the haze out to the petal ring; hundreds rise
  while (far.length < farCount) {
    const a = random() * Math.PI * 2, r = 34 + Math.pow(random(), .8) * 76
    const x = Math.cos(a) * r, z = -34 + Math.sin(a) * r
    push(far, x, z, {
      scale: 1 + random() * .35, delay: .7 + random() * 1.05,
      heightF: .18 + random() * .55, tilt: .08 + random() * .16,
      tx: x * .82, tz: -34 + (z + 34) * .82, converge: .5,
    })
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
  const dogMat = material(COMMON + DOG_VERT, PERSON_FRAG)
  const shadowMat = material(COMMON + SHADOW_VERT, SHADOW_FRAG,
    {transparent: true, depthWrite: false})
  for (const [list, around, rings, fine] of [[near, 40, 7, true], [mid, 28, 5, false], [far, 16, 4, false]]) {
    addMesh(instanced(canopyGeometry(THREE, around, rings), list), canopyMat, 2)
    addMesh(instanced(personGeometry(THREE, fine), list), personMat, 2)
  }
  addMesh(instanced(dogGeometry(THREE), near.filter(c => c.dog)), dogMat, 2)
  addMesh(instanced(discGeometry(THREE), near.concat(mid)), shadowMat, 1)

  // ---- city, sky, lamps, rain, rim drops -----------------------------------
  const ground = addMesh(new THREE.PlaneGeometry(460, 460),
    material(GROUND_VERT, GROUND_FRAG), 0)
  ground.rotation.x = -Math.PI / 2
  ground.position.z = -30
  const sky = addMesh(new THREE.SphereGeometry(640, 24, 16), material(
    `varying vec3 vDir; void main(){ vDir=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    `varying vec3 vDir; uniform float uWarm;
     void main(){
       vec3 d=normalize(vDir);
       vec3 col=mix(vec3(.006,.010,.022),vec3(.020,.036,.068),smoothstep(-.25,.65,d.y));
       float north=exp(-pow(abs(d.z+.85)*2.4,2.))*exp(-abs(d.y-.02)*7.);
       col+=vec3(.22,.11,.04)*north*uWarm;
       col+=vec3(.05,.07,.10)*exp(-abs(d.y-.35)*4.)*.5;
       gl_FragColor=vec4(col,1.);
     }`, {side: THREE.BackSide, depthWrite: false}), -1)

  // lamps: the near street's eight, then lamps along the avenues and rings
  const lampPts = lamps.slice()
  for (let k = 0; k < 12; k++) for (const r of [24, 42, 62]) {
    const a = k / 12 * Math.PI * 2 + .13
    lampPts.push([Math.cos(a) * r, -34 + Math.sin(a) * r])
  }
  const lampGeo = new THREE.BufferGeometry()
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lampPts.flatMap(() => [0, 0, 0]), 3))
  lampGeo.setAttribute("aLamp", new THREE.Float32BufferAttribute(
    lampPts.flatMap(([x, z]) => [x, 3.4, z]), 3))
  lampGeo.setAttribute("aHash", new THREE.Float32BufferAttribute(lampPts.map(() => random()), 1))
  const lampMesh = new THREE.Points(lampGeo, material(LAMP_VERT, LAMP_FRAG,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  lampMesh.frustumCulled = false; lampMesh.renderOrder = 5
  scene.add(lampMesh); resources.push(lampGeo)

  const rainCount = Math.round(1900 * countScale)
  const rainGeo = new THREE.BufferGeometry()
  {
    const aRain = new Float32Array(rainCount * 2 * 4), aEnd = new Float32Array(rainCount * 2)
    const pos = new Float32Array(rainCount * 2 * 3)
    for (let i = 0; i < rainCount; i++) {
      const x = -58 + random() * 116, y = random() * 126, z = -82 + random() * 122, h = random()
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

  // drops at the rim of the near and middle umbrellas, eight to a canopy
  {
    const base = new THREE.BufferGeometry()
    const list = near.concat(mid)
    const n = list.length * 8
    base.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(3), 3))
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", base.attributes.position)
    const aPos = new Float32Array(n * 4), aMisc = new Float32Array(n * 4)
    const aDir = new Float32Array(n * 4), aRise = new Float32Array(n * 4)
    const aTop = new Float32Array(n * 3), aRib = new Float32Array(n)
    list.forEach((c, i) => {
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
  let kickEnv = 0, approach = 0, clock = 0, rainTravel = 0, rainSpeed = 2.4
  let aspect = width / Math.max(1, height)
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camUp = new THREE.Vector3()
  // always looking down: near the street in the quiet, then rising with the
  // umbrellas until the whole flower of streets lies small below
  const P0 = new THREE.Vector3(0, 31, 25), L0 = new THREE.Vector3(0, 0, -11)
  const P1 = new THREE.Vector3(-1.5, 27, 22), L1 = new THREE.Vector3(0, 1, -13)
  const P2 = new THREE.Vector3(7, 104, 44), L2 = new THREE.Vector3(0, 0, -36)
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
      afterSm += (sat(m.after) - afterSm) * (1 - Math.exp(-dt * 1.1))
      kickEnv = Math.max(kickEnv * Math.exp(-dt * 5), sat(m.hitKick))
      flow += dt * (1 - gatherSm) * (1 - .8 * afterSm) * 1.35
      pulse += dt * (.32 + .55 * lowSm + .25 * sat(m.build))
      const approachGoal = clamp(sat(m.build) * 1.2 + gatherSm * .35 + afterSm, 0, 1)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * .30))
      if (afterSm > .45) clock = Math.min(13, clock + dt * 1.55 * afterSm)
      else clock = Math.max(0, clock - dt * .5)
      // rain: falls in the verse, stands as silver threads in the breath,
      // falls upward on the release, and falls again at rest. Travel is
      // integrated, so every reversal is one continuous motion with weight.
      const rainGoal = gatherSm > .45 ? 0 : afterSm > .35 ? -3.1 : 2.4
      rainSpeed += (rainGoal - rainSpeed) * (1 - Math.exp(-dt * 1.05))
      rainTravel += rainSpeed * dt * 7.5
      const riseCam = smooth(.4, 7.5, clock)
      u.uTime.value = elapsed; u.uFlow.value = flow; u.uPulse.value = pulse
      u.uLow.value = lowSm; u.uKick.value = kickEnv; u.uGather.value = gatherSm
      u.uClock.value = clock; u.uAfter.value = afterSm
      u.uWarm.value = .8 + .35 * riseCam
      u.uFogDen.value = lerp(.0032, .0021, riseCam)
      u.uReveal.value = smooth(1.2, 7, clock)
      u.uTravel.value = rainTravel
      u.uLen.value = .85 + clamp(Math.abs(rainSpeed), 0, 3.1) * .55
      u.uAlpha.value = .13 + .20 * gatherSm + .16 * clamp(Math.abs(rainSpeed) / 3.1, 0, 1)
      u.uDir.value.set(.14, clamp(-rainSpeed / 3.1, -1, 1), .04).normalize()
      u.uRainFall.value = clamp(rainSpeed / 2.4, 0, 1) * (1 - gatherSm)
      camPos.lerpVectors(P0, P1, approach)
      camLook.lerpVectors(L0, L1, approach)
      camPos.lerp(P2, riseCam); camLook.lerp(L2, riseCam)
      camPos.x += Math.sin(elapsed * .06) * 3 * riseCam
      camPos.y += riseCam * 6 * smooth(7, 13, clock)
      camPos.y *= lerp(clamp(1.02 / aspect, .78, 1.14), clamp(1.15 / aspect, .82, 1.1), riseCam)
      camLook.x += Math.sin(elapsed * .045) * 3 * riseCam
      camUp.set(0, .38, -1).normalize()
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
