// A round brass box as large as a house stands in the sea, its lid a hand wide open, golden light in the gap, a keyhole in its front higher than a house door.
// She goes in by the keyhole, between the turning wheels. Inside a music box: an old brass drum turns like a hill under the closed lid, somebody tiny walks on it with a lamp, always in the same place. On the release the lid opens, light falls in as a wedge,
// and what the box was made for rises: a dancer of porcelain and gold, as tall as a tower, and the mirrors around her show her again and again, without end.
import {share} from "./night-join.js"
import {createHer} from "./night-her.js"
import {dancer} from "./night-musicbox-dancer.js"
import {Numbers, built} from "./night-pieces.js"
import {TALL, EYE_Y, EYE_Z, hallGeometry, HALL_V, HALL_F, COVER_V, COVER_F, BEAM_F} from "./night-musicbox-hall.js"
import {R, AXIS_Z, TEETH, GAP, DRUM_V, DRUM_F, PIN_V, PIN_F, TOOTH_V, TOOTH_F, WHEEL_V, WHEEL_F, WALK_V, WALK_F, GLOW_V, GLOW_F, DUST_V, DUST_F, SHADE_V, SHADE_F} from "./night-musicbox-brass.js"
import {BOX_RX, BOX_RIM, BOX_Z, HINGE_Z, boxGeometry, lidGeometry, keyGeometry, SHELL_V, SHELL_F} from "./night-musicbox-box.js"
import {createLookBack} from "./night-leave.js"
export const about = {name: "musicbox", says: "the lid of a music box opens over an old brass drum, and a dancer as tall as a tower rises into a ballroom of mirrors without end"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const YAW = .40, SHE_W = 256, SHE_H = 352

export function* create({THREE, renderer, random, width, height, kept}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), 1, 9000), things = [], v = x => ({value: x})
  const by = new THREE.Vector3(0, 13, 44), her = createHer(THREE, {by, reach: 6})
  const u = {uClip: v(99), uAside: v(1), uSink: v(1), uArt: v(0), uSeaOwn: v(1), uSeaOpen: v(1), uHall: v(1), uTime: v(0), uRoll: v(0), uDown: v(0), uSky: v(1), uDay: v(0), uLamp: v(.8), uLampAt: v(new THREE.Vector3()), uFeet: v(new THREE.Vector3()), uBig: v(1.75), uStep: v(0), uLook: v(0), uShow: v(.3), uPix: v(.001),
    uScroll: v(0), uWake: v(0), uLow: v(0), uPulse: v(0), uShe: v(null), uOpen: v(0), uLine: v(.84), uAspect: v(1), uGlow: v(1), uSlit: v(1), uFall: v(0)}; Object.assign(u, her.u)
  const add = (g, vs, fs, order, more = {}, to = scene) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, transparent: true, blending: THREE.NoBlending, ...more}), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; to.add(mesh); things.push(g, m); return mesh }
  const light = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false}, over = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false}
  const many = (base, sets, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) if (k !== "uv") g.setAttribute(k, base.attributes[k]); for (const k in sets) g.setAttribute(k, sets[k]); g.instanceCount = count; things.push(base); return g }
  const inst = (a, n) => new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)

  const hall = add(yield* hallGeometry(THREE), HALL_V, HALL_F, .5, {...over, side: THREE.DoubleSide}); yield "hall"; const page = new THREE.PlaneGeometry(2, 2), cover = add(page, COVER_V, COVER_F, 1, {depthWrite: false, blending: THREE.NormalBlending})
  const beam = add(page, COVER_V, BEAM_F, 9, {...light, depthTest: false}); yield "lid"

  // ---- she, and the four pictures of her that hang in all the mirrors
  const she = yield* dancer(THREE, 1); yield "dancer"; const tower = new THREE.Group(); she.u.uLit.value = 1.16; she.group.children.forEach((m, i) => { m.renderOrder = 2 + i }); tower.add(she.group); tower.scale.setScalar(TALL); scene.add(tower)
  const stemRows = [[0, .10], [.02, .30], [.5, .62], [.9, .66], [1.1, .50], [1.5, .9], [2.0, 4.2], [2.5, 4.9], [2.9, 4.9], [3.2, 4.5], [3.6, 1.6], [5, 1.15], [46, 1.15]].map(([y, r]) => new THREE.Vector2(r, -y)), stem = new THREE.LatheGeometry(stemRows, 40); stem.scale(1 / TALL, 1 / TALL, 1 / TALL)
  const stemMesh = add(stem, `varying vec3 vN,vE,vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normal; vE=cameraPosition-w.xyz; vP=position*30.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    `precision highp float; varying vec3 vN,vE,vP; uniform float uScroll; void main(){ vec3 n=normalize(vN), e=normalize(vE); if(dot(n,e)<0.) n=-n; float a=atan(vP.x,vP.z), r=length(vP.xz), tw=sin(a*3.+vP.y*2.2-uScroll*9.), cut=r>4.3?smoothstep(-.2,.2,sin(a*36.-uScroll*7.)):1.; n=normalize(n+vec3(cos(a),0.,-sin(a))*tw*.25*step(r,1.3)); float k=clamp(dot(n,normalize(vec3(-.55,.62,-.18)))*.6+.4,0.,1.), rim=pow(max(1.-clamp(dot(n,e),0.,1.),0.),2.5); vec3 h=normalize(normalize(vec3(-.55,.62,.30))+e); gl_FragColor=vec4(vec3(.62,.27,.085)*(k*k*.30+.06+rim*.5+pow(clamp(dot(n,h),0.,1.),30.)*1.5)*(.45+.55*cut)*(r>4.3?.55:1.),1.); }`, 2, {side: THREE.DoubleSide}, tower)
  yield "stem"; const small = yield* dancer(THREE, .5); yield "dancer"; const shots = new THREE.Scene(), shot = new THREE.OrthographicCamera(-.38, .38, .52, -.52, .1, 10); shots.add(small.group); shot.position.set(0, .5 - .30, 3); shot.lookAt(0, .5, 0)
  const target = new THREE.WebGLRenderTarget(SHE_W * 4, SHE_H, {type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true}); u.uShe.value = target.texture; let turn = .2, seen = false, round = 0
  // her pictures in the mirrors are drawn in draw(), so their shaders are built here, while the sea goes on
  if (renderer) { kept?.push(target, small.body.geometry, small.body.material, small.skirt.geometry, small.skirt.material); yield* built(renderer, shots, shot, target) }; she.shape = [she.body.geometry, she.skirt.geometry]; small.shape = [small.body.geometry, small.skirt.geometry]; const she0 = she /* in see() `she` is the jellyfish */; yield "mirrors"

  // ---- the land of brass
  const land = new THREE.Group(); land.position.set(0, 0, AXIS_Z); land.rotation.y = YAW; scene.add(land); const far = new THREE.Group(); scene.add(far)
  const barrel = new THREE.CylinderGeometry(R, R, 110, 120, 1, true); barrel.rotateZ(Math.PI / 2); const drumM = add(barrel, DRUM_V, DRUM_F, 0, {}, land); yield "drum"
  const pins = new Numbers(); for (let i = 0; i < 109; i++) { if (i % 8 === 7) yield "pins"; const x = (i + 1 >> 1) * (i % 2 ? 1 : -1); let a = random() * .3; while (a < 6.283) { pins.push(x * GAP, a, .50 + .55 * random() * random()); a += .075 + .24 * random() * random() + (random() < .15 ? .22 : 0) } }
  const post = new THREE.CylinderGeometry(.095, .135, 1, 6, 1); post.setIndex([...post.index.array].slice(0, 54)); post.translate(0, .5, 0); const aPin = inst(yield* pins.array(), 3), pegs = many(post, {aPin}, pins.length / 3), shades = many(page, {aPin}, pins.length / 3); const shadesM = add(shades, SHADE_V, SHADE_F, .1, {blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}, land); const pegsM = add(pegs, PIN_V, PIN_F, .2, {}, land); yield "pins"
  const play = new Float32Array(TEETH), shine = new Float32Array(TEETH), age = new Float32Array(TEETH).fill(99), teeth = []; for (let i = 0; i < TEETH; i++) { const x = (i - TEETH / 2 + .5) * GAP; teeth.push(x, mix(20, 9, sat(i / TEETH)) + 3.2 * Math.sin(i * .21), random()) }
  const blade = new THREE.BoxGeometry(1, 1, 1, 1, 1, 8); blade.translate(0, 0, .5); const aPlay = inst(play, 1), aShine = inst(shine, 1); aPlay.setUsage(THREE.DynamicDrawUsage); aShine.setUsage(THREE.DynamicDrawUsage); const comb = add(many(blade, {aTooth: inst(teeth, 3), aPlay, aShine}, TEETH), TOOTH_V, TOOTH_F, .3, {}, land); yield "comb"
  const wheels = [[-9, 9, -6, 11, 44, 1], [11.5, 13, -14, 9.5, 34, -1.3], [2, 3, -20, 15, 60, .7], [-25, 8, -18, 12, 48, -.9], [29, 7, -10, 13, 50, .8], [-8.5, 13.5, 49, 5.5, 28, 1], [8.5, 13.5, 49, 5.5, 28, -1]]; // the last two flank the keyhole, behind the eye inside
  const wheel = add(many(page, {aWheel: inst(wheels.flatMap(w => w.slice(0, 4)), 4), aTeeth: inst(wheels.flatMap(w => w.slice(4)), 2)}, wheels.length), WHEEL_V, WHEEL_F, 1.5, over, far)
  yield "wheels"; const walkM = add(page, WALK_V, WALK_F, 7, over); const glowM = add(page, GLOW_V, GLOW_F, 6.5, light); yield "lamp"; const dustAt = new Numbers(); for (let i = 0; i < 260 * 4; i++) { dustAt.push(random()); if (i % 256 === 255) yield "dust" } const dustM = add(many(page, {aDust: inst(yield* dustAt.array(), 4)}, 260), DUST_V, DUST_F, 10, light); yield "dust"

  // The box in the sea: drawn first, so what it hides costs nothing; through its keyhole the wheels and the lamp are seen
  const shellM = add(yield* boxGeometry(THREE), SHELL_V, SHELL_F, -2, {side: THREE.FrontSide}); yield "box"
const lid = new THREE.Group(); lid.position.set(0, BOX_RIM, HINGE_Z); shellM.add(lid)
  const lidM = add(yield* lidGeometry(THREE), SHELL_V, SHELL_F, -1.9, {side: THREE.FrontSide}, lid); yield "lid"
  const keyM = add(yield* keyGeometry(THREE), SHELL_V, SHELL_F, -1.8, {side: THREE.FrontSide}, shellM); keyM.position.set(BOX_RX * .96, 5, BOX_Z); yield "key"
  // Eight shader programs for the whole place, for most phones stop for every one
  const of = (...texts) => things.filter(m => texts.includes(m.fragmentShader)); share(of(BEAM_F, WHEEL_F, GLOW_F, DUST_F, WALK_F)); share([stemMesh.material, ...of(SHADE_F)]); share([shellM.material, lidM.material, keyM.material]); share([drumM.material, pegsM.material, comb.material])
  let footY = 0, T = 0, clock = -1, rest = 0, hush = 0, build = 0, low = 0, pulse = 0, wasKick = 0, wasSnare = 0, wasAir = 0, note = 7, aspect = width / Math.max(1, height), open = 0, gone = -1 /* seconds since she left */, seenOwn = 0, show = .3, glow = 1, ready = false, towerY = -34, upVal = 0, hallOn = false, beamOn = false, pinCount = 0
  const at = new THREE.Vector3(), feet = new THREE.Vector3(), lean = new THREE.Matrix4()
  const pluck = far => { note = (note * 7 + 11) % 23; const i = Math.round(TEETH / 2 - .5 + (note - 11) * (aspect > 1 ? 1.9 : .8) + far); if (i >= 0 && i < TEETH && age[i] > 1.2 /* nearly still again: no tooth jumps */) age[i] = 0 }
  const place = () => { const k = Math.max(0, clock), back = 1 - ease(0, 1, rest); open = ease(0., 1.7, k) * back; const go = ease(0., 2.0, k) * ease(0, 1, 1 - rest * .9), up = (0.42 * (1 - Math.pow(1 - sat(k / 0.5), 3)) + 0.58 * ease(0, 2.1, k)) * back // on the release itself she comes up out of the light to the waist, and as the eye draws back she rises to her full height
    const drift = Math.max(0, k - 2.5); at.set(Math.sin(T * .11) * mix(.5, 1.6, go), mix(15.6 - .5 * build, EYE_Y, go), mix(51.5 - 2.5 * build, EYE_Z - .22 * Math.min(14, drift), go)); const pitch = mix(-.30, .068, go), turnBy = at.x * mix(.02, .016, go)
    eye.position.copy(at); eye.rotation.set(pitch, turnBy, 0, "YXZ"); eye.updateMatrixWorld(); u.uOpen.value = open * open * .35 + open * .65; u.uLine.value = mix(.84, .62, go)
    towerY = mix(-34, EYE_Y - .4, up); upVal = up; tower.position.set(0, towerY, 0); tower.scale.setScalar(TALL); tower.visible = stemMesh.visible = up > .002; hallOn = k > 0 && open > 0; hall.visible = hallOn; cover.visible = open < .995; comb.visible = wheel.visible = u.uDown.value < 10.9; u.uWake.value = ease(0, .22, open); u.uDown.value = 11 * ease(0., 1.3, k) * back
    u.uDay.value = ease(.1, 1, open) * .8; u.uSky.value = (.85 + .25 * build + .1 * low) * (1 - .72 * open); u.uSlit.value = 1 + 2.2 * build + .5 * low; glow = 1 + .25 * low + .5 * build; u.uFall.value = .55 * ease(0, .5, open) * (1 - .62 * ease(1.8, 5, k)) * back; beamOn = u.uFall.value > .002; beam.visible = beamOn; show = mix(.30, 1.3, ease(0, .6, open))
    // he keeps his place in the picture, on the crest of the drum
    const side = mix(-.30, -.60, go), reach = Math.tan(25 * Math.PI / 180) * Math.min(aspect, .8), xAt = z => at.x + side * reach * (at.z - z) - turnBy * (at.z - z), onto = x => AXIS_Z + (1.5 - x * Math.sin(YAW)) / Math.cos(YAW); let z = onto(xAt(AXIS_Z)); z = onto(xAt(z)); z = onto(xAt(z)); const x = xAt(z); feet.set(x, 0, z); const lz = (z - AXIS_Z) * Math.cos(YAW) + x * Math.sin(YAW); u.uFeet.value.set(x, Math.sqrt(Math.max(1, R * R - lz * lz)) - .02, z); footY = u.uFeet.value.y; u.uLampAt.value.set(x + .29 * u.uBig.value, u.uFeet.value.y + .52 * u.uBig.value, z + .12) }
  const resize = (w, h) => { eye.aspect = aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = aspect; pinCount = Math.round(pins.length / 3 * Math.min(1, .16 + .46 * aspect)); shades.instanceCount = pegs.instanceCount = pinCount /* the middle first; what nobody sees at the sides is not drawn */; u.uPix.value = 2 * Math.tan(25 * Math.PI / 180) / h }; yield "ready"; resize(width, height); yield "ready"

  // As a place in the sea: the keyhole is the gate, the eye begins just behind it; the great picture is not touched by the clock, only by her leaving.
  // Then the eye flies back as far as it came from, the box rises round the dancer, and behind her, like a moon, comes the open lid with the ballroom in it.
  const AWAY = 98, STANDS = 20, SHUT = [-25, -17, 5, 30, 34, 57], WIDE = [-27, -18, -2, 30, 74, 58] // metres back; her height on the box; what is seen of it
  const lookBack = createLookBack(THREE)
  const site = {gate: [0, 14, 55], box: SHUT.slice(), stay: false, glow: .15,
    see(e, own, openSea, she) {
      if (!ready) return; const mine = own < 1, t = gone, k = gone < 0 ? 0 : ease(.3, 3.8, t), dist = e.position.z - 55
      if (mine && gone < 0) { if (own < seenOwn - 1e-5 && seenOwn > .5) gone = 0; seenOwn = own }
      if (mine && gone >= 0) { // the sea's lens goes sideways with her, past the box
        lookBack.from(e, gone); const fly = soft(0, 5.6, t); e.position.x *= 1 - ease(0, 3, t); e.position.y += 5 * fly; e.position.z += AWAY * fly; const {x: dx, y: dy, z: dz} = lookBack.to(e); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz } }
      const shut = gone < 0
      u.uClip.value = shut ? mix(1.0, 30, own * own) : mix(30, .9, ease(.2, 2.4, t)); u.uSeaOwn.value = own; u.uSeaOpen.value = openSea; u.uAside.value = shut ? Math.max(own, ease(36, 15, dist)) : 1
      u.uSink.value = shut ? ease(.3, .95, own) : 0; u.uArt.value = shut ? 0 : 1; u.uGlow.value = mix(shut ? mix(1.1, 2.1, ease(22, 75, dist)) : 1.2, glow, own)
      // Leaving, the field of pins sinks with its walker while the ballroom goes, in one piece: no dark floor is left on the water.
      const sunk = shut || !mine ? 0 : 26 * ease(.15, 1.5, t), field = shut || !mine || t < 1.5; land.position.y = -sunk; u.uFeet.value.y = footY - sunk; u.uLampAt.value.y = footY + .52 * u.uBig.value - sunk; land.visible = walkM.visible = glowM.visible = field
      shellM.visible = lid.visible = keyM.visible = own < .995 || !shut && mine; shellM.position.y = shut ? 0 : -40 * (1 - ease(.5, 3.6, t))
      lid.rotation.x = shut ? -.060 - .008 * Math.sin(T * .5) - .6 * ease(.3, .95, own) : -mix(3.5, 1.74, ease(.8, 4.8, t)); keyM.rotation.x = -u.uRoll.value * 2.2
      cover.visible = own > .4 && open < .995;
      // Leave the far mirror rows behind before the brighter sea can stand behind them.
      // A long held picture is unchanged until the lens actually starts to leave.
      const fade = gone < 0 ? 1 : 1 - ease(0, Math.max(.35, Math.min(1.5, 17 - clock + gone)), gone)
      u.uHall.value = openSea * fade; hall.visible = hallOn && u.uHall.value > .002; beam.visible = beamOn && own > .6
      dustM.visible = openSea > .02 && own > .02; u.uShow.value = show * own
      shades.instanceCount = pegs.instanceCount = Math.round(pinCount * mix(.35, 1, own)) // from outside, only what the keyhole shows is drawn in full
      const few = mine && !shut && t > 3.9 ? small : she0; if (she0.body.geometry !== few.shape[0]) { she0.body.geometry = few.shape[0]; she0.skirt.geometry = few.shape[1] } // far off on her box she is no larger than in a mirror
      tower.position.set(0, mix(towerY, BOX_RIM + 1.2, k), BOX_Z * k); tower.scale.setScalar(mix(TALL, STANDS, k)); tower.visible = stemMesh.visible = upVal > .002 || k > .01
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
    }}
  place(); ready = true; site.see(eye, 1, 1)
  return {scene, eye, place: site, resize,
    step({dt, music: m, her: h}) { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after); low += (sat(m.low) - low) * Math.min(1, dt * 2); hush += (sat(m.gather) - hush) * Math.min(1, dt * 2.5); build += (sat(m.build) * (clock < 0 ? 1 : 0) - build) * Math.min(1, dt * .9); pulse += (sat(m.hitKick) - pulse) * Math.min(1, dt * 9)
      if (clock < 0 && (m.release > .15 || full > .5)) { clock = 0; for (let i = 0; i < TEETH; i++) age[i] = -.012 * Math.abs(i - TEETH / 2) } if (clock >= 0) { clock += dt; if (clock > 4 && !site.stay && gone < 0) rest += (sat(1.02 - full * 1.1) - rest) * Math.min(1, dt * .9) } // in the sea it holds its great picture until she leaves, however long the song sounds
      if (gone >= 0) gone += dt
      if (m.hitKick > .35 && wasKick <= .35) pluck(0); if (m.hitSnare > .3 && wasSnare <= .3) pluck(3); const air = Math.floor(T * (1.1 + 2.2 * sat(m.level))); if (air !== wasAir && hush < .5) pluck(-2); wasKick = m.hitKick; wasSnare = m.hitSnare; wasAir = air
      for (let i = 0; i < TEETH; i++) { age[i] += dt; const a = age[i]; play[i] = a < 0 || a > 4 ? 0 : a < .14 ? ease(0, .14, a) * .30 : Math.cos((a - .14) * 42) * Math.exp(-(a - .14) * 3.2) * .30; shine[i] = a < 0 || a > 4 ? 0 : ease(0, .12, a) * Math.exp(-Math.max(0, a - .14) * 1.9) } aPlay.needsUpdate = aShine.needsUpdate = true
      const roll = dt * (.050 + .035 * low) * (1 - .85 * hush) * (clock > 0 ? .6 : 1); u.uRoll.value += roll; u.uStep.value += roll * 44; u.uTime.value = T; u.uLow.value = low; u.uPulse.value = pulse * .6; const look = clock > 0 ? ease(1.2, 2.4, clock) * (1 - rest) : 0; u.uLook.value = look
      if (clock > 0) { turn += dt * (.42 + .25 * low) * (1 - .7 * rest); u.uScroll.value += dt * (.055 + .05 * low) * (1 - .7 * rest) } const fly = clock > 0 ? .55 + .35 * low : 0
      for (const d of [she, small]) { d.u.uTime.value = T; d.u.uFly.value += (fly - d.u.uFly.value) * Math.min(1, dt * 2) } lean.makeRotationZ(.022 * Math.sin(T * .8)); she.u.uTurn.value.makeRotationY(turn).premultiply(lean); place(); her.step(h, eye, dt); site.see(eye, 1, 1) }, // see() is not called while she is inside, so step leaves everything as the inside picture needs it
    draw() { if (!(hallOn && u.uSeaOpen.value > .002) && seen) return; seen = true; const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; const a = renderer.getClearAlpha(); renderer.setClearAlpha(0); 
      round++; const some = round < 2 ? 1 : gone < 1 ? 2 : 4 /* once the mirrors are far off, one of the four at a time */; for (let i = round % some; i < 4; i += some) { target.viewport.set(i * SHE_W, 0, SHE_W, SHE_H); target.scissor.copy(target.viewport); target.scissorTest = true; renderer.setRenderTarget(target); renderer.clear(); small.u.uTurn.value.makeRotationY(turn + i * 1.5708); renderer.render(shots, shot) } target.scissorTest = false; target.viewport.set(0, 0, SHE_W * 4, SHE_H); renderer.setClearAlpha(a); renderer.autoClear = auto; renderer.setRenderTarget(was) },
    dispose() { for (const t of things) t.dispose(); she.dispose(); small.dispose(); target.dispose() }}
}
