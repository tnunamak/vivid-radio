// A round shaft without end, seen from its middle, looking up toward a far light. Every few rings of arches keep another hour of the day.
// Somebody climbs the white stair on the wall with a lamp, and we rise with them. On the release the stair comes loose step by step,
// from below to above, and floats as a great slow spiral in the middle, while the hours pour down the shaft; then the steps join as a new stair that crosses it.
import {createClock} from "./night-clock.js"
import {
  R, STOREY, ARCHES, TURN, RISE, ANGLE, WALL_VERT, WALL_FRAG, STONE_VERT, STONE_FRAG, STEP_VERT, STEP_FRAG, WALKER_VERT, WALKER_FRAG
} from "./night-shaft-shaders.js"

export const about = {name: "shaft", says: "a stair without end, in a shaft where every ring keeps another hour"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k
const heavy = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const STOREYS = 34, STEPS = 11 * TURN

export function create({THREE, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(84, width / Math.max(1, height), .5, 900), made = []
  scene.background = new THREE.Color(1.5, 1.08, .66)
  // a wide picture takes a longer lens, so that the rings beside us do not crowd in
  let tilt = 65
  const frame = (w, h) => { const k = sat((w / Math.max(1, h) - .5) / 1.1); eye.aspect = w / Math.max(1, h); eye.fov = mix(84, 62, k); tilt = mix(65, 70, k); eye.updateProjectionMatrix() }
  frame(width, height)
  const value = v => ({value: v}), u = {
    uTime: value(0), uLoose: value(-1), uCam: value(0), uSR: value(0), uSC: value(0), uSpin: value(0), uYC: value(0), uAzC: value(0), uBase: value(0), uSunAz: value(0),
    uEye: value(new THREE.Vector3()), uLamp: value(new THREE.Vector3()), uGlow: value(1), uLampI: value(1), uFoot: value(0), uFootS: value(0), uFeet: value(new THREE.Vector3()), uTall: value(3.3), uWalk: value(0), uDrift: value(0)
  }
  const add = (geometry, vertexShader, fragmentShader, more = {}) => {
    const material = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more}), mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false; scene.add(mesh); made.push(geometry, material); return mesh
  }
  const many = (base, name, size, list) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ["position", "normal"]) g.setAttribute(k, base.attributes[k])
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = list.length / size; return g
  }
  const wall = new THREE.CylinderGeometry(R, R, 720, 90, 1, true); wall.translate(0, 340, 0); add(wall, WALL_VERT, WALL_FRAG).renderOrder = 3 // after what stands before it, so that hidden stone costs nothing
  // one ring of cornice, repeated storey over storey
  const ring = new THREE.LatheGeometry([[10, 4.55], [9.62, 4.72], [9.62, 4.95], [9.25, 5.05], [9.2, 5.42], [9.32, 5.5], [10, 5.5]].map(([x, y]) => new THREE.Vector2(x, y)), 90)
  const rings = [], posts = []; for (let n = 0; n < STOREYS; n++) { rings.push(0, n, 0); if (n < 24) for (let i = 0; i < ARCHES; i++) posts.push(i / ARCHES * Math.PI * 2, n, 0) }
  add(many(ring, "aAt", 3, rings), STONE_VERT, STONE_FRAG).renderOrder = 2
  const post = new THREE.LatheGeometry([[.36, 0], [.36, .3], [.25, .42], [.22, 3.9], [.36, 4.2], [.40, 4.56]].map(([x, y]) => new THREE.Vector2(x, y)), 8, 0, Math.PI * 2); post.translate(9.9, 0, 0)
  add(many(post, "aAt", 3, posts), STONE_VERT, STONE_FRAG, {side: THREE.FrontSide}).renderOrder = 1
  const steps = []; for (let i = 0; i < STEPS; i++) steps.push(i)
  add(many(new THREE.BoxGeometry(1, 1, 1), "aS", 1, steps), STEP_VERT, STEP_FRAG)
  const quad = new THREE.PlaneGeometry(4, 4); quad.translate(.3, .8, 0)
  const walker = add(quad, WALKER_VERT, WALKER_FRAG, {transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); walker.renderOrder = 5

  let time = 0, s = 200 + (seed % 7) * 9 + random() * 4, loose = -1, lift = 39, off = .64, pull = 5.2, glow = .8, lamp = 1, az = s * ANGLE + off, spin = 0, joined = false, turn = 0, again = false
  const song = createClock()
  // the night ring is to stand behind the companion when the release comes
  u.uBase.value = (s * RISE - lift) / STOREY + 1.2
  const at = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), look = new THREE.Vector3()
  const far = y => Math.min(1.3, sat(Math.log(Math.max(y - u.uCam.value, 6) / 6) / 3 / 1.3) * 1.3)
  // the top of step i, toward the axis: the same sums as in the vertex shader
  const place = (i, to) => {
    const y = i * RISE, k = far(y), x1 = sat((loose - 1.1 * k) / 2.1), f1 = heavy(x1), f2 = heavy((loose - 6.4 - 1.2 * k) / 3), fl = f1 * (1 - f2)
    const ang = i * ANGLE + spin * f1, r = mix(9.1, 5.6 + .3 * Math.sin(i * 2.4), f1) - .7
    to.set(Math.cos(ang) * r, mix(y, u.uSR.value * RISE - 3 + (i - u.uSR.value) * RISE * 1.25, f1) - .9 * Math.sin(Math.PI * Math.min(1, x1 * 1.6)) * (1 - f1), Math.sin(ang) * r)
    if (f2 > 0) {
      const w = (i - u.uSC.value) / TURN + .24, n = Math.floor(w), f = w - n, a0 = u.uAzC.value - 1.28 + n * 2.5, a1 = a0 + 2.5
      look.set(mix(Math.cos(a0), Math.cos(a1), f) * 9.2, u.uYC.value + (i - u.uSC.value) * RISE * .68 + 2.2 * Math.sin(Math.PI * f), mix(Math.sin(a0), Math.sin(a1), f) * 9.2); to.lerp(look, f2)
    }
    return fl
  }
  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music || {}, ease = k => 1 - Math.exp(-dt * k)
      if (loose < 0 && (m.release > .3 || m.after > .5)) { loose = 0; u.uSR.value = s }
      if (loose >= 0) { loose = song.step(loose, dt, m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
        if (song.back) { again = true; if (loose < 6.3) joined = false } if (loose === 0) u.uSR.value = s }
      const gather = loose < 0 ? sat(m.gather) : 0, open = heavy(loose / 3), joinNow = heavy((loose - 7) / 3.5)
      s += dt * (.62 + .22 * sat(m.build) - .5 * gather + .9 * joinNow) * (loose >= 0 && loose < .8 ? .35 : 1)
      spin += dt * song.tempo * .17 * open * (1 - joinNow)
      u.uLoose.value = loose
      const i = Math.floor(s), f = s - i, go = f * f * (3 - 2 * f), fl = place(i, a); place(i + 1, b); at.lerpVectors(a, b, go); at.y += .9 * fl * Math.sin(Math.PI * go) + .12 * Math.sin(Math.PI * go)
      // we rise with the walker; in the spiral we come nearer to the axis and to them
      const wantLift = mix(mix(39 - 2 * sat(m.build), 34, open), 30, joinNow); lift += (wantLift - lift) * ease(.9)
      const wantY = s * RISE - 39 + (39 - lift) * .9 - open * 1; u.uCam.value = u.uCam.value ? u.uCam.value + (wantY - u.uCam.value) * ease(.8) : wantY
      if (!joined) { const walk = Math.atan2(at.z, at.x) + mix(off, -.1, heavy(loose / 8)), to = Math.atan2(Math.sin(walk - az), Math.cos(walk - az)) * .8; turn = again ? turn + (Math.max(-.2, Math.min(.2, to)) - turn) * ease(2) : to } else turn += (.018 - turn) * ease(.5)
      az += turn * dt
      if (!joined && loose > 6.3) { joined = true; u.uSC.value = s; u.uAzC.value = az; u.uYC.value = at.y - 3 }
      pull += ((loose < 0 ? 5.2 - .8 * sat(m.build) : mix(3.4, 4.2, joinNow)) - pull) * ease(.45)
      glow += ((.75 + .25 * sat(m.low) + .5 * open - .62 * joinNow - .25 * gather) - glow) * ease(1.1); u.uGlow.value = glow
      lamp += ((.95 + .25 * sat(m.hitKick) + .15 * Math.sin(time * 5.3) * .4 + .5 * gather) - lamp) * ease(6); u.uLampI.value = lamp
      u.uTime.value = time; u.uDrift.value = time * .09; u.uWalk.value = s; u.uSunAz.value = az - .16
      u.uFoot.value = Math.floor(u.uCam.value / STOREY) - 1; u.uFootS.value = Math.floor(u.uCam.value / RISE) - 40
      u.uFeet.value.copy(at); u.uLamp.value.copy(at); u.uLamp.value.y += 1.4; u.uLamp.value.x += -Math.sin(az) * 1.2; u.uLamp.value.z += Math.cos(az) * 1.2
      eye.position.set(-Math.cos(az) * pull, u.uCam.value, -Math.sin(az) * pull); u.uEye.value.copy(eye.position)
      const e = (tilt + .6 * Math.sin(time * .21)) * Math.PI / 180; look.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)).add(eye.position); eye.lookAt(look)
    },
    resize: frame,
    dispose() { for (const r of made) r.dispose() }}
}
