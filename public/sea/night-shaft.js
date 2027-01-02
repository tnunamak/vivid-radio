// A round tower stands in the sea with lit windows, a crown of open arches and a lamp over its door; in the door somebody holds up a lantern. Inside it is a shaft without end: every few rings of arches keep another hour of the day,
// and somebody climbs the white stair on its wall with a light. On the release the stair comes loose step by step and winds as a great slow spiral in the middle, while the hours pour down the shaft.
// Then we glide back out of the door, and there it stands in the night with every window alight, and the stair winds up out of its crown into the sky.
import {createClock} from "./night-clock.js"
import {createHer} from "./night-her.js"
import {
  R, STOREY, ARCHES, TURN, RISE, ANGLE, TALL, ROOF, DOOR, SPRING, FRAME, LAMP, COIL, CLOSE, WALL_VERT, WALL_FRAG, STONE_VERT, STONE_FRAG, STEP_VERT, STEP_FRAG, WALKER_VERT, WALKER_FRAG, TOWER_VERT, TOWER_FRAG, YARD_FRAG, SKY_FRAG
} from "./night-shaft-shaders.js"

export const about = {name: "shaft", says: "a tower of lit windows in the sea; inside, a stair without end, in a shaft where every ring keeps another hour; and then the stair winds up out of its crown into the night"}

const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), mix = (a, b, k) => a + (b - a) * k
const heavy = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const STOREYS = 34, STEPS = 11 * TURN, GROUND = 15 * STOREY // its foot is where a storey of the shaft begins, and the stair reaches it just across from the door
const OUT = 6.9, WAY = 6.9, FAR = 80, SKY = 33 // seconds after the release when we begin to go out, and how long that takes; metres to the tower then; and how far the stair winds up over its roof

export function* create({THREE, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(84, width / Math.max(1, height), .5, 900), made = [], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  // a wide picture takes a longer lens, so that the rings beside us do not crowd in
  let wide = 0, out = 0
  const lens = () => { eye.fov = mix(mix(84, 62, wide), mix(58, 50, wide), heavy((out - .30) / .7)); eye.updateProjectionMatrix() }
  const frame = (w, h) => { wide = sat((w / Math.max(1, h) - .5) / 1.1); eye.aspect = w / Math.max(1, h); lens() }
  frame(width, height)
  let time = random() * 9, s = (GROUND + 41) / RISE, loose = -1, lift = 39, off = .64, pull = 5.2, glow = .8, lamp = 1, az = s * ANGLE + off, spin = 0, turn = 0, again = false
  const by = V(0, GROUND + 12, 0), her = createHer(THREE, {by, reach: 3})
  const value = v => ({value: v}), u = {
    uTime: value(0), uLoose: value(-1), uCam: value(0), uSR: value(0), uSpin: value(0), uBase: value(0), uSunAz: value(0),
    uEye: value(V()), uLamp: value(V()), uKeep: value(V()), uGlow: value(1), uLampI: value(1), uFoot: value(0), uFootS: value(0), uFeet: value(V()), uDoor: value(V()), uTall: value(3.3), uWalk: value(0), uDrift: value(0),
    uOpen: value(1), uOwn: value(1), uGround: value(GROUND), uCrown: value(0), uTop: value(800), uRise: value(800), uNight: value(0), uDim: value(1)
  }
  Object.assign(u, her.u)
  const over = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const stuff = (vertexShader, fragmentShader, more = {}) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more}); made.push(m); return m }
  const add = (geometry, material, order) => { const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); made.push(geometry); return mesh }
  const yard = stuff(TOWER_VERT, YARD_FRAG, {...over, transparent: false, depthWrite: true}), heaven = stuff(TOWER_VERT, SKY_FRAG, {...over, transparent: false}), stone = stuff(STONE_VERT, STONE_FRAG)
  const many = (base, name, size, list) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ["position", "normal"]) g.setAttribute(k, base.attributes[k])
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = list.length / size; return g
  }
  const kind = (geometry, k) => { const n = geometry.attributes.position.count; geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(new Float32Array(n).fill(k), 1)); return geometry }
  const turned = (points, n) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y + GROUND)), n), flat = (r, n, y, up) => { const g = new THREE.CircleGeometry(r, n); g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); g.translate(0, y, 0); return g }

  const sky = add(kind(flat(90, 48, GROUND + 170, false), 0), heaven, -5), night = add(kind(new THREE.SphereGeometry(420, 24, 16).translate(0, GROUND, 0), 1), heaven, -5)
  // the tower first, so that the shaft behind its wall costs nothing from outside
  const tower = add(kind(turned([[12.25, 0], [11.95, 8], [11.5, 20], [11.15, 30], [11.1, 32.9], [11.45, 33.5], [11.5, 34.1], [12, 34.8], [12.05, 35.2], [11.95, TALL]], 90), 0), stuff(TOWER_VERT, TOWER_FRAG), -2)
  yield "tower"
  // the stones of the door: from inside the hall, through the wall, and round the arch on both sides
  add(kind(door(THREE), 2), yard, -3)
  const rock = turned([[0, -13], [2.2, -12], [4.6, -9.2], [8.2, -6.4], [11.2, -3.6], [13.7, -1.5], [13.9, -.7], [13.2, -.16], [12.0, -.14]], 54); rough(rock); add(kind(rock, 3), yard, -1)
  yield "gate"
  add(kind(flat(96, 72, GROUND, true), 1), yard, -.5) // after the rock, which is seen through it as long as it is thin
  const hung = new THREE.SphereGeometry(.34, 12, 8); hung.scale(1, 1.35, 1); hung.translate(LAMP[0], LAMP[1] + GROUND, LAMP[2]); add(kind(hung, 4), yard, -1)
  add(kind(bracket(THREE), 3), yard, -1)
  const beam = new THREE.CylinderGeometry(7.5, 10.6, 36, 48, 8, true); beam.translate(0, GROUND + 55, 0); const gold = add(kind(beam, 2), heaven, 4)
  yield "lantern"
  const wall = new THREE.CylinderGeometry(R, R, 720, 90, 1, true); wall.translate(0, 340, 0); const walls = add(wall, stuff(WALL_VERT, WALL_FRAG), 3) // after what stands before it, so that hidden stone costs nothing
  yield "wall"
  // one ring of cornice, repeated storey over storey
  const ring = new THREE.LatheGeometry([[10, 4.55], [9.62, 4.72], [9.62, 4.95], [9.25, 5.05], [9.2, 5.42], [9.32, 5.5], [10, 5.5]].map(([x, y]) => new THREE.Vector2(x, y)), 90)
  const rings = [], posts = []; for (let n = 0; n < STOREYS; n++) { rings.push(0, n, 0); if (n < 24) for (let i = 0; i < ARCHES; i++) posts.push(i / ARCHES * Math.PI * 2, n, 0) }
  const cornice = add(many(ring, "aAt", 3, rings), stone, 2)
  yield "rings"
  const post = new THREE.LatheGeometry([[.36, 0], [.36, .3], [.25, .42], [.22, 3.9], [.36, 4.2], [.40, 4.56]].map(([x, y]) => new THREE.Vector2(x, y)), 8, 0, Math.PI * 2); post.translate(9.9, 0, 0)
  const columns = add(many(post, "aAt", 3, posts), stone, 1)
  yield "posts"
  const steps = []; for (let i = 0; i < STEPS; i++) steps.push(i)
  add(many(new THREE.BoxGeometry(1, 1, 1), "aS", 1, steps), stuff(STEP_VERT, STEP_FRAG), 0)
  yield "stair"
  const quad = new THREE.PlaneGeometry(3.4, 3.2); quad.translate(.3, .7, 0)
  const people = add(many(quad, "aWho", 3, [1, 0, 0, 0, 0, 0]), stuff(WALKER_VERT, WALKER_FRAG, over), 5)
  yield "people"

  const song = createClock()
  // the night ring is to stand behind the companion when the release comes
  u.uBase.value = (s * RISE - lift) / STOREY + 1.2
  const at = V(), a = V(), b = V(), eyeAt = V(), target = V(), KEEP = V(-1.7, GROUND, 2.6)
  u.uDoor.value.copy(KEEP); u.uKeep.value.set(KEEP.x - .66, GROUND + 2.05, KEEP.z + .5)
  let enteredAt = null, asked = false, mine = 1, left = false, gone = 0
  const far = y => Math.min(1.3, sat(Math.log(Math.max(y - u.uCam.value, 6) / 6) / 3 / 1.3) * 1.3)
  // the top of step i, toward the axis: the same sums as in the vertex shader
  const place = (i, to) => {
    const y = i * RISE, x1 = sat((loose - 1.1 * far(y)) / 2.1), fl = heavy(x1), ang = i * ANGLE + spin * fl, r = mix(9.1, 5.6 + .3 * Math.sin(i * 2.4), fl) - .7 * (1 - fl)
    to.set(Math.cos(ang) * r, mix(y, u.uSR.value * RISE - 3 + (i - u.uSR.value) * RISE * 1.25, fl) - .9 * Math.sin(Math.PI * Math.min(1, x1 * 1.6)) * (1 - fl), Math.sin(ang) * r); const over = to.y - GROUND - COIL; if (out > DOORWAY && over > 0) to.y -= over * (1 - CLOSE); return fl
  }
  /** What depends on whose eye it is drawn with. own: 1 the world's, 0 the sea's. */
  const see = (e, own, open, she) => {
    mine = own; const outside = out > DOORWAY, k = outside ? 0 : own; u.uEye.value.copy(e.position); u.uOpen.value = open; u.uOwn.value = own * (1 - heavy((out - .1) / .3)); u.uNight.value = outside ? 1 : 0; u.uDim.value = 1
    u.uTop.value = outside ? ROOF : ROOF + 760 * own * own; u.uRise.value = outside ? TALL + (SKY - 7 * wide) * (1 - gone) - 4 : 800 * own * own + ROOF - 2
    const before = Math.hypot(e.position.x, e.position.z) > 9.5; night.visible = before && open > 0; sky.visible = !before && open > 0 && own > 0; // the night as soon as we stand before the wall, also on the way in gold.visible = outside
    const climbs = outside ? 1 - heavy((at.y - GROUND - u.uRise.value + 9) / 7) : heavy((own - .45) * 2.2); u.uTall.value = 3.3 * climbs; people.geometry.instanceCount = climbs > .01 ? 2 : 1
    // nothing of the shaft that the wall of the tower hides
    columns.geometry.instanceCount = outside || own <= 0 ? ARCHES * 9 : 24 * ARCHES; cornice.geometry.instanceCount = outside || own <= 0 ? 9 : STOREYS
    if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
    else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 }
  }
  const DOORWAY = .42 // the part of the way out at which we stand in the door
  // As a place in the sea: one of its metres is one of ours; its door looks to +z
  const site = {glow: .4, gate: [0, GROUND + 3.5, 12.4], box: [-15, GROUND - 13, -15, 15, GROUND + TALL + 1, 15], stay: false,
    see(e, own, open, she) { if (she) { asked = true; if (own > 0 && own < 1) { if (loose < 0) enteredAt ??= time; else if (loose > OUT) left = true } } see(e, own, open, she) }}
  return {scene, eye, place: site,
    step({dt, music, her: h}) {
      dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; const m = music || {}, ease = k => 1 - Math.exp(-dt * k)
      if (loose < 0 && (m.release > .3 || m.after > .5)) { loose = 0; u.uSR.value = s }
      if (loose >= 0) { loose = left ? loose + dt : song.step(loose, dt, m) // once she has left, the stair goes on winding whatever the song does
        if (song.back) again = true; if (loose === 0) u.uSR.value = s }
      gone = left ? sat(gone + dt / 13) : 0; site.box[4] = GROUND + TALL + 1 + (out > DOORWAY ? SKY * (1 - gone) : 0) // left behind, the stair draws in again down to the crown
      out = sat((loose - OUT) / WAY)
      const gather = loose < 0 ? sat(m.gather) : 0, open = heavy(loose / 3)
      s += dt * (.62 + .22 * sat(m.build) - .5 * gather) * (loose >= 0 && loose < .8 ? .35 : 1)
      spin += dt * (left ? 1 : song.tempo) * .17 * open
      u.uLoose.value = loose; u.uSpin.value = spin; u.uCrown.value = loose < 0 ? 0 : heavy((loose - 9) / 6)
      const i = Math.floor(s), f = s - i, go = f * f * (3 - 2 * f), fl = place(i, a); place(i + 1, b); at.lerpVectors(a, b, go); at.y += .9 * fl * Math.sin(Math.PI * go) + .12 * Math.sin(Math.PI * go)
      // we rise with the walker; in the spiral we come nearer to the axis and to them
      const wantLift = mix(39 - 2 * sat(m.build), 34, open); lift += (wantLift - lift) * ease(.9)
      const wantY = s * RISE - 39 + (39 - lift) * .9 - open * 1; u.uCam.value = u.uCam.value ? u.uCam.value + (wantY - u.uCam.value) * ease(.8) : wantY
      const walk = Math.atan2(at.z, at.x) + mix(off, -.1, heavy(loose / 8)), to = Math.atan2(Math.sin(walk - az), Math.cos(walk - az)) * .8; turn = again ? turn + (Math.max(-.2, Math.min(.2, to)) - turn) * ease(2) : to
      az += turn * dt
      pull += ((loose < 0 ? 5.2 - .8 * sat(m.build) : 3.4) - pull) * ease(.45)
      glow += ((.75 + .25 * sat(m.low) + .5 * open - .25 * gather) - glow) * ease(1.1); u.uGlow.value = glow
      lamp += ((.95 + .25 * sat(m.hitKick) + .06 * Math.sin(time * 5.3) + .5 * gather) - lamp) * ease(6); u.uLampI.value = lamp
      u.uTime.value = time; u.uDrift.value = time * .09; u.uWalk.value = s; u.uSunAz.value = az - .16
      u.uFoot.value = Math.max(GROUND / STOREY, Math.floor(u.uCam.value / STOREY) - 1); u.uFootS.value = Math.floor(u.uCam.value / RISE) - 40
      u.uFeet.value.copy(at); u.uLamp.value.copy(at); u.uLamp.value.y += 1.9; u.uLamp.value.x += -Math.sin(az) * 1.05; u.uLamp.value.z += Math.cos(az) * 1.05
      // where we look from, and how: yaw from the far wall (-z), and up
      const tilt = (mix(65, 70, wide) + .6 * Math.sin(time * .21)) * Math.PI / 180, in_ = heavy(enteredAt !== null ? (time - enteredAt) / 9 : asked ? 0 : (time - 1.5) / 9); let yaw = Math.atan2(Math.cos(az), -Math.sin(az)), pitch = tilt
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * in_; pitch = mix(.03, tilt, heavy(in_ * 1.02)); eyeAt.set(mix(0, -Math.cos(az) * pull, in_), mix(GROUND + 3.3, u.uCam.value, in_), mix(8.5, -Math.sin(az) * pull, in_))
      if (out > 0) { // back out of the door: first down to its height and before its middle, then away, and round it as long as it sounds
        const low = heavy(out / .40), k = heavy(out), behind = eyeAt.z - 7, D = behind + 7 * Math.exp(Math.log((FAR - 8 * wide - behind) / 7) * k), rest = heavy((out - .45) / .55), swing = Math.sin(Math.max(0, loose - OUT - WAY * .7) * .16) * sat((loose - OUT - WAY * .7) / 5), round = .40 * swing * rest
        eyeAt.x = mix(eyeAt.x, 0, low); eyeAt.y = mix(mix(eyeAt.y, GROUND + 3.4, low), GROUND + 13 - 7 * swing * swing, rest); eyeAt.z = D
        target.set(0, GROUND + mix(23, 29, wide), 0); if (round) { eyeAt.x = Math.sin(round) * D; eyeAt.z = Math.cos(round) * D }
        const last = Math.atan2(target.y - eyeAt.y, Math.hypot(eyeAt.x, eyeAt.z)); yaw = mix(yaw, 0, low) - round; pitch = mix(mix(pitch, .05, low), last, rest)
      }
      lens(); eye.position.copy(eyeAt); eye.lookAt(a.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(eyeAt))
      // inside she swims nine metres before the lens and her light falls there; outside over the ground before the door
      const k = heavy((out - .5) / .5); by.copy(a).sub(eyeAt).multiplyScalar(9).add(eyeAt); if (k > 0) by.lerp(b.set(0, GROUND + 6, 36), k)
      her.step(h, eye, dt); see(eye, 1, 1)
    },
    resize: frame,
    dispose() { for (const r of made) r.dispose() }}
}

/** The frame of the door, one profile led along its arch: out of the wall of the hall, through the thickness of the tower, and out before it. */
function door(THREE) {
  const line = [], at = [], n = [], ix = [], T = FRAME, section = [[9.75, T], [9.05, T], [9.05, .12], [9.2, 0], [12.55, 0], [12.72, .14], [12.72, T - .12], [12.55, T], [11.7, T]] // how far from the axis, how far out from the opening
  for (let i = 0; i <= 5; i++) line.push([-DOOR, SPRING * i / 5, -1, 0]); for (let i = 1; i < 18; i++) { const w = Math.PI * (1 - i / 18); line.push([Math.cos(w) * DOOR, SPRING + Math.sin(w) * DOOR, Math.cos(w), Math.sin(w)]) } for (let i = 5; i >= 0; i--) line.push([DOOR, SPRING * i / 5, 1, 0])
  const point = ([x, y, ox, oy], [far, o]) => { const X = x + ox * o; return [X, GROUND + y + oy * o, Math.sqrt(Math.max(0, far * far - X * X))] }
  for (let j = 0; j < section.length - 1; j++) { const from = at.length / 3, [r0, o0] = section[j], [r1, o1] = section[j + 1], l = Math.hypot(r1 - r0, o1 - o0), nz = (o1 - o0) / l, no = -(r1 - r0) / l // each face of the profile by itself, so that its edges are edges
    for (const p of line) for (const c of [section[j], section[j + 1]]) { at.push(...point(p, c)); n.push(p[2] * no, p[3] * no, nz) }
    for (let i = 0; i < line.length - 1; i++) { const k = from + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g
}
/** The iron arm that holds the lantern over the door. */
function bracket(THREE) {
  const path = new THREE.CatmullRomCurve3([[0, 8.0, 11.7], [0, 9.0, 12.5], [0, 9.45, 13.4], [0, 9.25, 14.0], [0, 8.75, 14.1]].map(p => new THREE.Vector3(p[0], p[1] + GROUND, p[2]))); return new THREE.TubeGeometry(path, 14, .075, 6)
}
/** Rock: the smooth turned form is pushed in and out, the same way each time. Its upper rim stays round. */
function rough(g) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - GROUND, z = p.getZ(i), w = Math.atan2(z, x), k = Math.min(1, -y / 2), d = 1 + k * (.11 * Math.sin(w * 3 + y * .5) + .09 * Math.sin(w * 7 - y * .9 + 1) + .05 * Math.sin(w * 13 + y * 1.7)); p.setXYZ(i, x * d, y + GROUND + k * .7 * Math.sin(w * 5 + 2), z * d) } g.computeVertexNormals()
}
